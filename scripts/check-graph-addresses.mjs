#!/usr/bin/env node
/* Checks every Microsoft Graph address Checkpoint calls against
 * Microsoft's own published description of Graph (the msgraph-metadata
 * CSDL files, which the docs and SDKs are generated from), for the API version Checkpoint calls it on.
 *
 * Why: Checkpoint's tests use pretend Graph answers, so a wrong address
 * passes them. In Dec 2026 the sensitivity labels check called
 * /me/security/informationProtection/sensitivityLabels on v1.0, which
 * Microsoft only serves on beta; MineGuard saw "Not licensed". This
 * check would have failed that change in CI.
 *
 * It reads the source files below, finds every call to g(), gAll(),
 * gCapped() and every capability probe path:, works out the address
 * (a value filled in at run time becomes {}), and looks it up. Calls
 * prefixed with GRAPH_BETA are looked up in beta; everything else in
 * v1.0. Addresses that cannot be worked out from the source (a whole
 * URL held in a variable) are skipped and listed.
 *
 * Usage:
 *   node scripts/check-graph-addresses.mjs            downloads the metadata
 *   GRAPH_METADATA_DIR=/tmp/mg node scripts/...      uses v1.xml / beta.xml there
 * Exit code 1 when any address is not in Microsoft's list.
 */
import { readFileSync, existsSync, mkdirSync, writeFileSync, appendFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const SOURCES = [
  'public/checkpoint/graph.js',
  'public/checkpoint/store.js',
  'public/checkpoint/app.js',
  'public/checkpoint/azure/PostureMonitor/index.js',
  'public/checkpoint/azure/EvidenceSubmit/index.js',
  'public/checkpoint/azure/VendorQuestionnaireSubmit/index.js'
];

/* Addresses Microsoft serves but leaves out of its OpenAPI files. Each
   needs a reason and a link; keep this list short. */
export const KNOWN_GOOD = {
  '/$batch': 'JSON batching endpoint, not a resource path (https://learn.microsoft.com/graph/json-batching)',
  '/search/query': 'Microsoft Search API action (https://learn.microsoft.com/graph/api/search-query)'
};

/* Every Graph call in one source file: [{ path, beta, line, raw, prefix }]. */
export function extractCalls(src) {
  const out = [];
  const re = /\b(?:g|gAll|gCapped)\(\s*(GRAPH_BETA\s*\+\s*)?(['`])(\/[^'`]*)\2|\bpath:\s*(GRAPH_BETA\s*\+\s*)?'(\/[^']*)'/g;
  let m;
  while ((m = re.exec(src))) {
    const beta = !!(m[1] || m[4]);
    const quote = m[2] || "'";
    let raw = m[3] || m[5];
    const line = src.slice(0, m.index).split('\n').length;
    /* A single-quoted string followed by "+ something" is a prefix whose
       next segment is filled in at run time. */
    const after = src.slice(re.lastIndex, re.lastIndex + 6);
    const concatenated = quote === "'" && /^\s*\+/.test(after);
    out.push({ raw, beta, line, prefix: concatenated });
  }
  return out;
}

/* The address with values filled in at run time as {} and the query removed. */
export function normalise(raw) {
  let p = raw.replace(/\$\{[^}]*\}/g, '{}');
  p = p.split('?')[0];
  p = p.replace(/microsoft\.graph\./g, 'graph.');
  if (p.length > 1) p = p.replace(/\/$/, '/{}');
  return p;
}

/* Microsoft's published service description (CSDL $metadata, from
   msgraph-metadata), reduced to what is needed to walk an address:
   types with their base type and navigation properties, the entity sets
   and singletons at the root, and actions/functions bound to each type. */
export function parseCsdl(xml) {
  const types = new Map();       // 'ns.Name' -> { base, nav: Map(name -> { type, many }) }
  const ops = new Map();         // 'ns.Name' or 'Collection(ns.Name)' -> Set(opName)
  const roots = new Map();       // name -> { type, many }
  const schemaRe = /<Schema Namespace="([^"]+)"(?: Alias="([^"]+)")?[^>]*>([\s\S]*?)<\/Schema>/g;
  const schemas = [];
  let m;
  while ((m = schemaRe.exec(xml))) schemas.push({ ns: m[1], alias: m[2] || '', body: m[3] });
  const globalAlias = {};
  schemas.forEach((x) => { if (x.alias) globalAlias[x.alias] = x.ns; });
  for (const sc of schemas) {
    const full = (ref) => {
      if (!ref) return ref;
      const coll = /^Collection\((.*)\)$/.exec(ref);
      const inner = coll ? coll[1] : ref;
      const dot = inner.lastIndexOf('.');
      const pre = inner.slice(0, dot), name = inner.slice(dot + 1);
      const ns = pre === sc.alias ? sc.ns : (globalAlias[pre] || pre);
      return { type: ns + '.' + name, many: !!coll };
    };
    const typeRe = /<(EntityType|ComplexType) Name="([^"]+)"([^>]*?)(\/>|>([\s\S]*?)<\/\1>)/g;
    let t;
    while ((t = typeRe.exec(sc.body))) {
      const baseM = /BaseType="([^"]+)"/.exec(t[3]);
      const nav = new Map();
      const props = new Set();
      const allPropRe = /<Property Name="([^"]+)"/g;
      let ap;
      while ((ap = allPropRe.exec(t[5] || ''))) props.add(ap[1]);
      const navRe = /<NavigationProperty Name="([^"]+)" Type="([^"]+)"/g;
      let n;
      while ((n = navRe.exec(t[5] || ''))) nav.set(n[1], full(n[2]));
      /* Complex-typed properties can be addressed too (e.g. /me/mailboxSettings). */
      const propRe = /<Property Name="([^"]+)" Type="([^"]+)"/g;
      while ((n = propRe.exec(t[5] || ''))) if (!/^(Collection\()?Edm\./.test(n[2]) && !nav.has(n[1])) nav.set(n[1], full(n[2]));
      const navNames = new Set(); { const nn = /<NavigationProperty Name="([^"]+)"/g; let q; while ((q = nn.exec(t[5] || ''))) navNames.add(q[1]); }
      types.set(sc.ns + '.' + t[2], { base: baseM ? full(baseM[1]).type : null, nav, props, navNames });
    }
    const opRe = /<(Action|Function) Name="([^"]+)" IsBound="true"[^>]*>\s*<Parameter Name="[^"]+" Type="([^"]+)"/g;
    let o;
    while ((o = opRe.exec(sc.body))) {
      const b = full(o[3]);
      const key = (b.many ? 'Collection(' : '') + b.type + (b.many ? ')' : '');
      if (!ops.has(key)) ops.set(key, new Set());
      ops.get(key).add(o[2]);
    }
    const cont = /<EntityContainer[^>]*>([\s\S]*?)<\/EntityContainer>/.exec(sc.body);
    if (cont) {
      const rRe = /<(EntitySet|Singleton) Name="([^"]+)" (?:EntityType|Type)="([^"]+)"/g;
      let r;
      while ((r = rRe.exec(cont[1]))) roots.set(r[2], { type: full(r[3]).type, many: r[1] === 'EntitySet' });
    }
  }
  return { types, ops, roots };
}

function chain(model, type) {
  const out = [];
  for (let t = type, i = 0; t && i < 30; i++) { out.push(t); t = model.types.get(t) && model.types.get(t).base; }
  return out;
}
function navOf(model, type, name) {
  for (const t of chain(model, type)) { const x = model.types.get(t); if (x && x.nav.has(name)) return x.nav.get(name); }
  return null;
}
function hasOp(model, type, many, name) {
  for (const t of chain(model, type)) {
    const s = model.ops.get(many ? 'Collection(' + t + ')' : t);
    if (s && s.has(name)) return true;
  }
  return false;
}
function castTo(model, seg) {
  const name = seg.replace(/^graph\./, 'microsoft.graph.');
  return model.types.has(name) ? name : null;
}

/* True when Microsoft's description has the address. Values filled in
   at run time are {} and treated as keys. */
export function addressExists(model, path) {
  const segs = path.replace(/^\//, '').split('/').filter(Boolean);
  if (!segs.length) return false;
  let cur = model.roots.get(segs[0]);
  if (!cur) return false;
  for (let i = 1; i < segs.length; i++) {
    const seg = segs[i].replace(/\(.*\)$/, '');
    const opName = seg.slice(seg.lastIndexOf('.') + 1);
    if (seg === '$count' || seg === '$value' || seg === '$ref') return true;
    const cast = seg.includes('.') ? castTo(model, seg) : null;
    if (cast) { cur = { type: cast, many: cur.many }; continue; }
    if (hasOp(model, cur.type, cur.many, opName)) return true;
    if (cur.many) { cur = { type: cur.type, many: false }; continue; }   // a key
    const nav = navOf(model, cur.type, seg);
    if (!nav) return false;
    cur = nav;
  }
  return true;
}


/* The type an address ends on, or null when it ends on an action, a count
   or something that cannot be worked out (those are not checked). */
export function resolveType(model, path) {
  const segs = path.replace(/^\//, '').split('/').filter(Boolean);
  let cur = model.roots.get(segs[0]);
  if (!cur) return null;
  for (let i = 1; i < segs.length; i++) {
    const seg = segs[i].replace(/\(.*\)$/, '');
    if (seg === '$count' || seg === '$value' || seg === '$ref') return null;
    const cast = seg.includes('.') ? castTo(model, seg) : null;
    if (cast) { cur = { type: cast, many: cur.many }; continue; }
    if (hasOp(model, cur.type, cur.many, seg.slice(seg.lastIndexOf('.') + 1))) return null;
    if (cur.many) { cur = { type: cur.type, many: false }; continue; }
    const nav = navOf(model, cur.type, seg);
    if (!nav) return null;
    cur = nav;
  }
  return cur;
}
/* Is `name` a property or navigation property of the type (or a base)? */
export function hasMember(model, type, name) {
  if (name === 'id') return true;
  for (const t of chain(model, type)) {
    const x = model.types.get(t);
    if (x && (x.props.has(name) || x.navNames.has(name) || x.nav.has(name))) return true;
  }
  return false;
}
/* Properties named in $select (and $expand) that Microsoft's description
   does not have on the type the address returns: Microsoft rejects the
   whole call with "Parsing OData Select and Expand failed" (1.267.0). */
export function badSelects(model, raw) {
  const q = raw.split('?')[1];
  if (!q || /\$\{/.test(q.split('$select=')[1] ? q.split('$select=')[1].split('&')[0] : '')) return [];
  const cur = resolveType(model, normalise(raw));
  if (!cur) return [];
  const out = [];
  const sel = /\$select=([^&]*)/.exec(q);
  if (sel) sel[1].split(',').map((x) => x.trim()).filter((x) => /^\w+$/.test(x)).forEach((n) => { if (!hasMember(model, cur.type, n)) out.push(n); });
  return out;
}

export function isPublished(path, model) {
  return !!KNOWN_GOOD[path] || addressExists(model, path);
}

export function checkAll(files, v1, beta) {
  const problems = [], skipped = [];
  let count = 0;
  for (const [file, src] of files) {
    for (const c of extractCalls(src)) {
      if (/:\//.test(c.raw) || /:$/.test(c.raw.split('?')[0])) { skipped.push({ file, line: c.line, raw: c.raw, why: 'drive path addressing (root:/path:)' }); continue; }
      const path = normalise(c.raw);
      count++;
      if (!isPublished(path, c.beta ? beta : v1)) {
        const elsewhere = !c.beta && isPublished(path, beta) ? 'beta only' : c.beta && isPublished(path, v1) ? 'v1.0 (beta not needed)' : '';
        problems.push({ file, line: c.line, path, version: c.beta ? 'beta' : 'v1.0', elsewhere });
      } else {
        const bad = badSelects(c.beta ? beta : v1, c.raw);
        if (bad.length) problems.push({ file, line: c.line, path, version: c.beta ? 'beta' : 'v1.0', elsewhere: '', badSelect: bad });
      }
    }
  }
  return { count, problems, skipped };
}

async function loadMetadata() {
  const dir = process.env.GRAPH_METADATA_DIR || join(ROOT, '.graph-metadata');
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  const get = async (name, url) => {
    const f = join(dir, name);
    if (!existsSync(f)) {
      let lastErr;
      for (let i = 0; i < 4; i++) {
        try {
          const res = await fetch(url);
          if (!res.ok) throw new Error(url + ' answered ' + res.status);
          writeFileSync(f, await res.text());
          lastErr = null; break;
        } catch (e) { lastErr = e; await new Promise((r) => setTimeout(r, 2000 * (i + 1))); }
      }
      if (lastErr) throw lastErr;
    }
    return readFileSync(f, 'utf8');
  };
  const base = 'https://raw.githubusercontent.com/microsoftgraph/msgraph-metadata/master/';
  return {
    v1: parseCsdl(await get('v1.xml', base + 'clean_v10_metadata/cleanMetadataWithDescriptionsv1.0.xml')),
    beta: parseCsdl(await get('beta.xml', base + 'clean_beta_metadata/cleanMetadataWithDescriptionsbeta.xml'))
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { v1, beta } = await loadMetadata();
  if (v1.roots.size < 50 || beta.roots.size < 50) { console.error('Microsoft metadata looks incomplete (' + v1.roots.size + ' v1.0 / ' + beta.roots.size + ' beta roots).'); process.exit(1); }
  const files = SOURCES.map((f) => [f, readFileSync(join(ROOT, f), 'utf8')]);
  const { count, problems, skipped } = checkAll(files, v1, beta);
  const lines = ['## Microsoft Graph address check', '', count + ' addresses checked against Microsoft\'s published v1.0 and beta lists.', ''];
  if (problems.length) {
    lines.push('### Not in Microsoft\'s list', '');
    problems.forEach((p) => lines.push('- `' + p.path + '` on ' + p.version + ' (' + p.file + ':' + p.line + ')' + (p.badSelect ? ': $select names properties Microsoft does not list on this type: ' + p.badSelect.join(', ') : '') + (p.elsewhere ? ': published on ' + p.elsewhere : '')));
  } else lines.push('Every address is published by Microsoft for the version Checkpoint calls it on.');
  if (skipped.length) lines.push('', 'Not checked (' + skipped.length + '): ' + skipped.map((s) => s.file + ':' + s.line).join(', '));
  const md = lines.join('\n') + '\n';
  console.log(md);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  if (problems.length) process.exitCode = 1;
}
