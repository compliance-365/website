// A fake SharePoint shared by two Checkpoint windows (1.245.0).
//
// Two browser pages load the live store (SpStore) against the same fake
// tenant, held here in Node. Each page keeps its own in-memory copy of
// the registers, exactly as two real windows do: a person's browser and
// an AI agent's browser, or two tabs. Use it to test that a window
// opened before another window saved can't overwrite or duplicate that
// work (MineGuard, 6 and 7 Dec 2026).
//
//   const t = await openTwoWindows(browser, baseUrl);
//   await t.a.evaluate(() => window.SpStore.addAction({...}));
//   t.items('Actions')   // what SharePoint holds now
//   t.problems           // writes to unknown lists or columns
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const PUBLIC_DIR = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };

export async function startStaticServer(dir) {
  const server = createServer(async (req, res) => {
    const root = resolve(dir || PUBLIC_DIR);
    const filePath = resolve(root, '.' + decodeURIComponent(req.url.split('?')[0]));
    if (!filePath.startsWith(root + sep)) { res.writeHead(403); res.end(); return; }
    const st = await stat(filePath).catch(() => null);
    if (!st || !st.isFile()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'application/octet-stream' });
    res.end(await readFile(filePath));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, baseUrl: 'http://127.0.0.1:' + server.address().port };
}

export function fakeTenant(opts) {
  opts = opts || {};
  const lists = {}; const problems = []; const writes = [];
  let seq = 1, itemSeq = 1, clock = Date.parse('2026-12-06T00:00:00Z');
  /* realClock: version times follow the real clock (never going
     backwards), so they can be compared with the audit log's own
     times, as the robot user does. */
  const now = () => new Date(clock = opts.realClock ? Math.max(clock + 1, Date.now()) : clock + 1000).toISOString();
  let who = 'Window user';
  // SharePoint keeps a version of a row each time it is saved (1.246.0).
  function saveVersion(it) {
    it.versions = it.versions || [];
    it.versions.push({ id: (it.versions.length + 1) + '.0', lastModifiedDateTime: now(), lastModifiedBy: { user: { displayName: who } }, fields: JSON.parse(JSON.stringify(it.fields)) });
  }
  const colsFor = (cols) => [{ name: 'Title', text: {} }].concat(JSON.parse(JSON.stringify(cols || [])));
  function check(id, fields, how) {
    const L = lists[id];
    if (!L) { problems.push(`${how} to unknown list ${id}`); return; }
    for (const f of Object.keys(fields || {})) if (!L.cols.find((c) => c.name === f)) problems.push(`${how} ${L.name}: "${f}" is not a column`);
  }
  function route(method, url, body) {
    const u = url.split('?')[0];
    let m;
    if (u === '/sites/root') return { id: 'site1', webUrl: 'https://contoso.sharepoint.com', siteCollection: { hostname: 'contoso.sharepoint.com' } };
    if (/^\/sites\/contoso\.sharepoint\.com:/.test(u)) return { id: 'site1' };
    if (u === '/sites/site1/lists' && method === 'POST') { const id = 'L' + seq++; lists[id] = { id, name: body.displayName, cols: colsFor(body.columns), items: {} }; return { id }; }
    if (u === '/sites/site1/lists') return { value: Object.values(lists).map((l) => ({ id: l.id, displayName: l.name })) };
    if ((m = u.match(/^\/sites\/site1\/lists\/([^/]+)$/))) return { id: m[1], drive: { id: 'drive1' } };
    if ((m = u.match(/^\/sites\/site1\/lists\/([^/]+)\/columns$/))) {
      if (method === 'POST') { lists[m[1]].cols.push(body); return body; }
      return { value: lists[m[1]] ? lists[m[1]].cols : [] };
    }
    if ((m = u.match(/^\/sites\/site1\/lists\/([^/]+)\/items$/))) {
      const L = lists[m[1]];
      if (method === 'POST') {
        check(m[1], body.fields, 'add');
        const id = String(itemSeq++);
        L.items[id] = { id, createdDateTime: now(), fields: Object.assign({ id }, body.fields) };
        saveVersion(L.items[id]);
        writes.push({ method, list: L.name, id, body: JSON.parse(JSON.stringify(body.fields)) });
        return JSON.parse(JSON.stringify(L.items[id]));
      }
      return { value: JSON.parse(JSON.stringify(Object.values(L ? L.items : {}))) };
    }
    if ((m = u.match(/^\/sites\/site1\/lists\/([^/]+)\/items\/([^/]+)\/versions$/))) {
      const it = lists[m[1]] && lists[m[1]].items[m[2]];
      if (!it) { const e = { status: 404 }; throw e; }
      // Newest first, as Graph returns them.
      return { value: JSON.parse(JSON.stringify((it.versions || []).slice().reverse())) };
    }
    if ((m = u.match(/^\/sites\/site1\/lists\/([^/]+)\/items\/([^/]+)\/fields$/))) {
      const it = lists[m[1]] && lists[m[1]].items[m[2]];
      if (method === 'GET') {
        if (!it) { const e = { status: 404 }; throw e; }
        return JSON.parse(JSON.stringify(it.fields));
      }
      check(m[1], body, 'update');
      writes.push({ method, list: lists[m[1]].name, id: m[2], body: JSON.parse(JSON.stringify(body)) });
      if (!it) { const e = { status: 404 }; throw e; }
      Object.assign(it.fields, body);
      saveVersion(it);
      return body;
    }
    if ((m = u.match(/^\/sites\/site1\/lists\/([^/]+)\/items\/([^/]+)$/))) {
      const it = lists[m[1]] && lists[m[1]].items[m[2]];
      if (method === 'DELETE') { delete lists[m[1]].items[m[2]]; return {}; }
      return it ? JSON.parse(JSON.stringify(it)) : null;
    }
    return { value: [] };
  }
  return { lists, problems, writes, route, setWho: (n) => { who = n; }, saveVersion };
}

/* Opens two pages on the same fake tenant and loads the live store in
   both. Returns { a, b, items(name), list(name), problems, writes, close }. */
export async function openTwoWindows(browser, baseUrl) {
  const T = fakeTenant();
  const pages = [];
  for (let n = 0; n < 2; n++) {
    const page = await browser.newPage();
    page._errors = [];
    page.on('pageerror', (e) => page._errors.push(String(e)));
    await page.exposeFunction('__fakeSp', (method, url, body) => {
      try { return { ok: T.route(method, url, body) }; } catch (e) { return { err: e && e.status ? e.status : String(e) }; }
    });
    await page.goto(baseUrl + '/checkpoint/index.html', { waitUntil: 'networkidle' });
    await page.evaluate(() => {
      const call = async (method, url, body) => {
        const r = await window.__fakeSp(method, url, body === undefined ? null : body);
        if (r.err) { const e = new Error('Graph ' + r.err); e.status = r.err; throw e; }
        return r.ok;
      };
      const G = window.Graph;
      G.g = (url, opts) => { opts = opts || {}; return call((opts.method || 'GET').toUpperCase(), url, opts.body); };
      G.gAll = async (url) => { const r = await call('GET', url); return (r && r.value) || []; };
      G.batch = async (reqs) => Promise.all(reqs.map(async (r) => ({ status: 200, body: await call((r.method || 'GET').toUpperCase(), r.url, r.body) })));
      for (const k of ['ensureFolderPath', 'createChildFolders', 'listChildFolders', 'listChildrenMany', 'listDriveFiles', 'setDriveItemFields', 'uploadFileToPath', 'uploadSmallFile', 'uploadSmallFileTo'])
        G[k] = async () => (k.startsWith('list') ? [] : { id: 'f1', webUrl: 'https://x' });
      window.CHECKPOINT_CONFIG.site = '/sites/compliance';
    });
    if (n === 0) {
      // Provision every list once, named the way the store names them.
      const defs = await page.evaluate(async () => {
        const cs = await window.SpStore.checkSetup();
        return { names: cs.listsMissing || cs.missingLists || cs.missing || [], defs: window.SpStore._defs };
      });
      let seq = 900;
      Object.keys(defs.defs).forEach((k, i) => {
        const id = 'L' + seq++;
        T.lists[id] = { id, name: defs.names[i] || k, cols: [{ name: 'Title', text: {} }].concat(JSON.parse(JSON.stringify(defs.defs[k] || []))), items: {} };
      });
      const docName = (defs.names[0] || '').replace(/[^ ]+$/, 'Documents');
      T.lists.L899 = { id: 'L899', name: docName, cols: [{ name: 'Title', text: {} }], items: {} };
    }
    pages.push(page);
  }
  let seedSeq = 5000;
  const list = (name) => Object.values(T.lists).find((l) => l.name.endsWith(' ' + name) || l.name === name);
  const t = {
    a: pages[0], b: pages[1], problems: T.problems, writes: T.writes, list,
    items: (name) => Object.values(list(name).items).map((i) => i.fields),
    /* Puts rows straight into SharePoint, e.g. duplicates saved before 1.245.0. */
    seed: (name, rows, createdAt) => rows.forEach((f, i) => {
      const L = list(name); const id = String(seedSeq++);
      L.items[id] = { id, createdDateTime: createdAt ? createdAt(i) : new Date(Date.parse('2026-12-05T00:00:00Z') + i * 60000).toISOString(), fields: Object.assign({ id }, f) };
      T.saveVersion(L.items[id]);
    }),
    /* Who the fake SharePoint records as saving the next versions. */
    setWho: T.setWho,
    /* Changes a row in SharePoint directly, as another person or window would. */
    edit: (name, match, fields) => {
      const it = Object.values(list(name).items).find((i) => Object.keys(match).every((k) => i.fields[k] === match[k]));
      if (!it) throw new Error('no row in ' + name + ' matching ' + JSON.stringify(match));
      Object.assign(it.fields, fields); T.saveVersion(it);
    },
    load: (page) => page.evaluate(async () => { window.__S = await window.SpStore.load(); return true; }),
    close: async () => { for (const p of pages) await p.close(); }
  };
  return t;
}
