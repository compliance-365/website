// The robot user (1.247.0).
//
// Opens the whole Checkpoint app (not just the store) in two or three
// browser windows at once, all signed in to one fake SharePoint tenant
// held here in Node, then clicks around fast and at random the way a
// person with an AI browser agent does: before data has loaded, in two
// windows at once, pasting long text, accepting every suggestion and
// every "Are you sure?". Every bug MineGuard found between 4 and 8 Dec
// 2026 came from that kind of use.
//
// After the run, inspect() reports what a client would have seen or
// lost:
//   errors      uncaught errors, and every error report the app tried
//               to email to Compliance365
//   duplicates  two rows with the same ID in one register
//   problems    writes to a column or list that does not exist
//   unlogged    a saved change to a control or clause with no audit
//               entry, or a row saved with no audit entry at all
//   wiped       a field that had a value and was emptied with no
//               audit entry saying so
//
// The run is driven by a seed, so a failure can be replayed exactly:
//   ROBOT_SEED=1234 ROBOT_STEPS=400 npm run test:robot
import { fakeTenant } from './two-windows.mjs';
import CheckpointLib from '../../public/checkpoint/lib.js';
import { readFileSync } from 'node:fs';

/* The actions app.js marks as writing data (MUTATING_ACTIONS). The
   robot favours these, then finishes whatever form or dialog they open. */
export const MUTATING = (() => {
  const src = readFileSync(new URL('../../public/checkpoint/app.js', import.meta.url), 'utf8');
  const start = src.indexOf('var MUTATING_ACTIONS = new Set([');
  const body = src.slice(start, src.indexOf(']);', start)).replace(/\/\*[\s\S]*?\*\//g, '');
  return Array.from(body.matchAll(/'([A-Za-z0-9_]+)'/g), (m) => m[1]);
})();

/* Small seeded random number generator (mulberry32). */
export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Buttons the robot never presses: they leave the app, sign out, wipe
   the tenant, or reach a service outside the fake tenant (email, Teams,
   Slack, AI, Azure, payments). Everything else is fair game. */
export const ROBOT_SKIP = /signOut|signIn|startDemo|resetDemo|deleteAllData|wipe|print|Print|download|Download|export|Export|openExternal|copy|Copy|Paddle|checkout|buy|Buy|connectAzure|azure|Azure|teams|Teams|slack|Slack|sendDigest|sendMail|email|Email|ai[A-Z]|Ai[A-Z]|askAi|upload|Upload|reload|Reload|activate|Activate|wizard|Wizard|startTour|tour|Tour|switchTenant|clientTenant|otherAccount|selftest/;

/* Text a person (or an agent) pastes: long, with line breaks, quotes and
   characters SharePoint and HTML both care about. */
function pasteText(r, n) {
  const words = ['MFA', 'offshore', 'access', 'review', '"quoted"', "it's", '<b>bold</b>', '&', 'Ekin', 'A.5.15', 'finding:', 'é', '—', '\n', 'patch', 'supplier'];
  let s = '';
  while (s.length < n) s += words[Math.floor(r() * words.length)] + ' ';
  return s.slice(0, n);
}

const LONG = [12, 80, 300, 1200];

/* The tenant's document library, shared by every window: folders by
   path, files in them. Enough for the evidence-folder sync and the
   scan's evidence files (1.249.0). */
export function fakeDrive() {
  const items = { root: { id: 'root', name: '', path: '', folder: true, children: [] } };
  let seq = 1;
  const url = (path) => 'https://contoso.sharepoint.com/sites/compliance/Shared%20Documents/' + path.split('/').map(encodeURIComponent).join('/');
  const view = (it) => ({ id: it.id, name: it.name, webUrl: url(it.path), lastModifiedDateTime: it.modified || '', folder: it.folder ? { childCount: it.children.length } : undefined, file: it.folder ? undefined : {} });
  function child(parentId, name, folder) {
    const p = items[parentId];
    let it = p.children.map((id) => items[id]).find((x) => x.name === name);
    if (!it) {
      it = { id: 'd' + seq++, name, path: (p.path ? p.path + '/' : '') + name, folder: !!folder, children: [], modified: new Date().toISOString(), fields: {} };
      items[it.id] = it; p.children.push(it.id);
    }
    return it;
  }
  function ensure(segments) { let id = 'root'; for (const s of segments) id = child(id, s, true).id; return items[id]; }
  return {
    items,
    ensure,
    /* What a person does in SharePoint or Teams: drops a file in. */
    addFile(segments, name) { const f = child(ensure(segments).id, name, false); f.modified = new Date().toISOString(); return view(f); },
    find(path) { return Object.values(items).find((x) => x.path === path) || null; },
    op(name, args) {
      if (name === 'ensureFolderPath') { const f = ensure(args[1]); return { id: f.id, webUrl: url(f.path) }; }
      if (name === 'listChildFolders') return (items[args[1]] ? items[args[1]].children : []).map((id) => items[id]).filter((x) => x.folder).map((x) => ({ id: x.id, name: x.name, webUrl: url(x.path), childCount: x.children.length }));
      if (name === 'createChildFolders') { const out = {}; for (const n of args[2]) { const f = child(args[1], n, true); out[n] = { id: f.id, webUrl: url(f.path) }; } return out; }
      if (name === 'listChildrenMany') { const out = {}; for (const id of args[1]) out[id] = (items[id] ? items[id].children : []).map((c) => { const v = view(items[c]); return { id: v.id, name: v.name, webUrl: v.webUrl, lastModifiedDateTime: v.lastModifiedDateTime, folder: !!items[c].folder }; }); return out; }
      if (name === 'uploadSmallFile') { const f = child(ensure([args[1] || 'Other']).id, args[2], false); f.modified = new Date().toISOString(); return { id: f.id, name: f.name, webUrl: url(f.path) }; }
      if (name === 'uploadSmallFileTo') { const f = child(args[1], args[2], false); f.modified = new Date().toISOString(); return { id: f.id, name: f.name, webUrl: url(f.path) }; }
      if (name === 'setDriveItemFields') { if (items[args[1]]) Object.assign(items[args[1]].fields, args[2]); return {}; }
      if (name === 'listDriveFiles') {
        /* The Documents register: files in the library's top-level folders, as graph.js lists them (not the evidence, backup or Copilot folders). */
        const out = [];
        for (const fid of items.root.children) {
          const f = items[fid];
          if (!f.folder || ['Evidence', 'Checkpoint backups', 'Copilot briefing'].includes(f.name)) continue;
          for (const cid of f.children) { const c = items[cid]; if (!c.folder) out.push({ id: c.id, name: c.name, url: url(c.path), size: 0, modified: (c.modified || '').slice(0, 10), category: f.name, fields: Object.assign({}, c.fields) }); }
        }
        return out;
      }
      if (name === 'listChildrenOf') return [];
      return {};
    }
  };
}

/* Installs the fake tenant into a page before any of its scripts run:
   Graph talks to the fake SharePoint, and ?demo=1 opens the live store
   (SpStore) instead of the demo's sample data. */
async function wireWindow(page, T, name, realScan) {
  page._errors = []; page._reports = [];
  await page.exposeFunction('__fakeDrive', (op, args) => {
    try { return { ok: T.drive.op(op, args) }; } catch (e) { return { err: String(e && e.message || e) }; }
  });
  page.on('pageerror', (e) => page._errors.push({ window: name, message: String(e && e.message || e), stack: String(e && e.stack || '').split('\n').slice(0, 4).join(' | ') }));
  page.on('dialog', (d) => d.accept().catch(() => {}));
  page.on('popup', (p) => p.close().catch(() => {}));
  /* ROBOT_SLOW=1: every SharePoint call waits a random 0 to 120 ms before it is answered, so replies arrive late and out of
     order, as on a busy network. Found needed on 26 Dec 2026: a slow look-up for an earlier pick overwrote a later one. */
  const slow = !!process.env.ROBOT_SLOW;
  await page.exposeFunction('__fakeSp', async (method, url, body) => {
    if (slow) await new Promise((r) => setTimeout(r, Math.random() * 120));
    try { return { ok: T.route(method, url, body) }; } catch (e) { return { err: e && e.status ? e.status : String(e) }; }
  });
  // Error reports the app would email to Compliance365.
  await page.route(/execute-api/, async (route) => {
    if (/Checkpoint-Error/.test(route.request().url())) try { const b = JSON.parse(route.request().postData() || '{}'); /* health pings share the endpoint */ if (b.message || b.stack) page._reports.push({ window: name, message: b.message, source: b.source, stack: String(b.stack || '').split('\n').slice(0, 4).join(' | '), context: b.context }); } catch (e) { /* not JSON */ }
    await route.fulfill({ status: 200, body: '{}' });
  });
  // Graph calls made inside graph.js itself (probes, the scan, the
  // audit-gap check) reach the fake tenant too.
  await page.route(/graph\.microsoft\.com\/(v1\.0|beta)\//, async (route) => {
    const req = route.request();
    const url = req.url().replace(/^https:\/\/graph\.microsoft\.com\/(v1\.0|beta)/, '');
    let body = null; try { body = JSON.parse(req.postData() || 'null'); } catch (e) { body = null; }
    const one = (method, u, b) => { try { return { status: 200, body: T.route(method, u, b) }; } catch (e) { return { status: (e && e.status) || 500, body: { error: { code: 'robot', message: String(e && e.message || e) } } }; } };
    let res;
    if (url.split('?')[0] === '/$batch') res = { status: 200, body: { responses: ((body && body.requests) || []).map((q) => Object.assign({ id: q.id }, one((q.method || 'GET').toUpperCase(), q.url.charAt(0) === '/' ? q.url : '/' + q.url, q.body))) } };
    else res = one(req.method(), url, body);
    await route.fulfill({ status: res.status, contentType: 'application/json', body: JSON.stringify(res.body == null ? {} : res.body) });
  });
  // Anything else outside the fake tenant is refused, as a tenant
  // without that permission or licence would.
  await page.route(/management\.azure\.com|login\.microsoftonline|cloudflare-dns|clarity\.ms|paddle/, (route) => route.fulfill({ status: 403, contentType: 'application/json', body: '{"error":{"code":"Authorization_RequestDenied","message":"robot: outside the fake tenant"}}' }));
  await page.addInitScript((opts) => {
    const call = async (method, url, body) => {
      const r = await window.__fakeSp(method, url, body === undefined ? null : body);
      if (r.err) { const e = new Error('Graph ' + r.err); e.status = r.err; throw e; }
      return r.ok;
    };
    const patch = (G) => {
      G.g = (url, opts) => { opts = opts || {}; return call((opts.method || 'GET').toUpperCase(), url, opts.body); };
      G.gAll = async (url) => { const r = await call('GET', url); return (r && r.value) || []; };
      G.batch = async (reqs) => Promise.all(reqs.map(async (r) => { try { return { id: r.id, status: 200, body: await call((r.method || 'GET').toUpperCase(), r.url, r.body) }; } catch (e) { return { id: r.id, status: e.status || 500, body: {} }; } }));
      /* Files: the tenant's one document library (fakeDrive). A File
         travels as its name only. */
      for (const k of ['ensureFolderPath', 'createChildFolders', 'listChildFolders', 'listChildrenMany', 'listDriveFiles', 'setDriveItemFields', 'uploadSmallFile', 'uploadSmallFileTo'])
        if (G[k]) G[k] = async (...args) => {
          const r = await window.__fakeDrive(k, args.map((a) => (a instanceof Blob ? { name: a.name, size: a.size } : a)));
          if (r.err) throw new Error(r.err);
          return r.ok;
        };
      if (G.uploadFileToPath) G.uploadFileToPath = async () => ({ id: 'f1', webUrl: 'https://contoso.sharepoint.com/f1' });
      window.__robotInit = G.init().catch(() => false);
      G.tenantInfo = async () => ({ id: 't-robot', name: 'Contoso Robot', domain: 'contoso.com', displayName: 'Contoso Robot' });
      G.tenantName = async () => 'Contoso Robot';
      G.myAddresses = async () => window.__robotAddrs || [];
      G.detectRole = async () => ({ readOnly: false, detected: true, restricted: !!window.__robotRestricted, roles: ['Global Administrator'] });
      /* realScan: the real posture scan runs against the fake tenant,
         which answers its Graph calls with a client's probe data. */
      if (!opts.realScan) {
        G.detectCapabilities = async () => ({});
        G.runPostureChecks = async () => [];
      }
    };
    // A signed-in Microsoft session for this window's person.
    const who = opts.who;
    const msalAcct = { name: who, username: who.toLowerCase().replace(/\W+/g, '.') + '@contoso.com', tenantId: 't-robot', homeAccountId: 'h-' + who, localAccountId: 'u-' + who, idTokenClaims: { tid: 't-robot', oid: 'u-' + who } };
    class FakeMsal {
      async initialize() {} async handleRedirectPromise() { return null; }
      getAllAccounts() { return [msalAcct]; } getActiveAccount() { return msalAcct; } setActiveAccount() {}
      async acquireTokenSilent() { return { accessToken: 'robot', idToken: 'robot', account: msalAcct, idTokenClaims: msalAcct.idTokenClaims, scopes: ['Sites.Manage.All'] }; }
      async acquireTokenRedirect() { throw new Error('robot: no redirect'); } async loginRedirect() { throw new Error('robot: no redirect'); } async logoutRedirect() {}
    }
    const fakeMsal = { PublicClientApplication: FakeMsal, InteractionRequiredAuthError: Error, BrowserAuthError: Error };
    Object.defineProperty(window, 'msal', { configurable: true, get: () => fakeMsal, set: () => {} });
    let G = null, DS = null, CFG = null;
    Object.defineProperty(window, 'Graph', { configurable: true, get: () => G, set: (v) => { G = v; try { patch(G); } catch (e) { /* keep going */ } } });
    Object.defineProperty(window, 'DemoStore', { configurable: true, get: () => (window.SpStore || DS), set: (v) => { DS = v; window.__demoStore = v; } });
    Object.defineProperty(window, 'CHECKPOINT_CONFIG', { configurable: true, get: () => CFG, set: (v) => { CFG = v; if (CFG) { CFG.site = '/sites/compliance'; } } });
    window.CHECKPOINT_ACTIVATION = { verified: true };
    try { localStorage.setItem('cpSignedInBefore', '1'); } catch (e) { /* ignore */ }
  }, { who: name, realScan: !!realScan });
}

/* Opens `count` windows (default 3) on one fake tenant. The first opens
   and provisions the lists; the rest open while the robot is already
   clicking, so their first clicks land before their data has loaded. */
export async function openRobotWindows(browser, baseUrl, opts) {
  opts = opts || {};
  /* opts.tenant: open more windows, perhaps on another build of
     Checkpoint, on a tenant an earlier call already filled. */
  const T = opts.tenant || fakeTenant({ realClock: true });
  if (!T.drive) T.drive = fakeDrive();
  const names = ['Ekin', 'Agent browser', 'Cem'].slice(0, opts.count || 3);
  const pages = [];
  for (const name of names) {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 860 } });
    const page = await ctx.newPage();
    page._name = name;
    await wireWindow(page, T, name, opts.realScan);
    pages.push(page);
  }
  const list = (n) => Object.values(T.lists).find((l) => l.name === 'Checkpoint ' + n);
  return {
    T, pages, list,
    items: (n) => (list(n) ? Object.values(list(n).items).map((i) => i.fields) : []),
    open: (page, wait) => page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: wait || 'networkidle' }),
    /* Waits until the window has loaded its records (the SoA has drawn
       its status menus), as a person would before working. On a slow
       machine networkidle can come first. */
    ready: async (page) => {
      /* A staff session loads only My tasks, policies and training (1.310.5), so it has no SoA to wait for. */
      await page.waitForFunction(() => {
        if (window.SpStore && window.SpStore.isStaffMode && window.SpStore.isStaffMode()) { const b = document.getElementById('myTasksBody'); return !!(b && b.innerText.length > 0); }
        if (window.App && window.App.go) window.App.go('soa');
        return !!document.querySelector('select[data-change-action="App.setSt"]');
      }, null, { timeout: 30000, polling: 200 });
    },
    close: async () => { for (const p of pages) await p.context().close().catch(() => {}); }
  };
}

/* Copies the demo's sample registers into the fake tenant through the
   live store, so the robot has real records to edit, close and delete.
   Runs in the first window once it has loaded. */
export async function seedFromDemo(page) {
  return page.evaluate(async () => {
    const D = await window.__demoStore.load();
    const SP = window.SpStore;
    const n = {};
    const put = async (key, fn) => { for (const x of (D[key] || []).slice(0, 25)) { const c = JSON.parse(JSON.stringify(x)); delete c._sp; try { await SP[fn](c); n[key] = (n[key] || 0) + 1; } catch (e) { n[key + '!'] = String(e.message || e).slice(0, 80); } } };
    await put('risks', 'addRisk'); await put('actions', 'addAction'); await put('objectives', 'addObjective');
    await put('vendors', 'addVendor'); await put('incidents', 'addIncident'); await put('assets', 'addAsset');
    await put('legal', 'addLegal'); await put('privacyRequests', 'addPrivacyRequest'); await put('audits', 'addAudit');
    // Controls: copy the demo's statuses, owners and notes onto the seeded rows.
    const L = await SP.load();
    for (const c of (L.controls || []).slice(0, 60)) {
      const d = (D.controls || []).find((x) => x.id === c.id && (x.fw || 'iso27001') === (c.fw || 'iso27001'));
      if (!d) continue;
      ['st', 'own', 'evidenceUrl', 'incl', 'just', 'app', 'verified', 'verifiedBy'].forEach((k) => { if (d[k] !== undefined) c[k] = d[k]; });
      try { await SP.updateControl(c); n.controls = (n.controls || 0) + 1; } catch (e) { n['controls!'] = String(e.message || e).slice(0, 80); }
    }
    return n;
  });
}

/* Seeding saves without audit entries on purpose: forget the version
   history up to now, so inspect() judges only what happens next. */
export function startHistoryHere(robot) {
  for (const L of Object.values(robot.T.lists)) for (const it of Object.values(L.items)) it.versions = (it.versions || []).slice(-1);
}

/* The registers whose rows carry a RefId that must be unique. */
const ID_LISTS = ['Risks', 'Actions', 'Objectives', 'Incidents', 'Suppliers', 'Assets', 'Updates', 'Exceptions', 'Nonconformities', 'Changes', 'Reviews', 'Requests', 'People', 'Training', 'Findings', 'Meetings', 'Evidence'];
/* Lists that are records of their own (no audit entry per row). */
const NOT_AUDITED = /AuditLog|Settings|Health|Answers|Entitlements|Documents|PolicyDrafts|Reports|Snapshots|Digest|Scan|Probe/;

function rowKey(listShort, f) {
  if (listShort === 'Controls') return (f.Framework || 'iso27001') + '|' + f.Code;
  if (listShort === 'Clauses') return (f.Framework && f.Framework !== 'iso27001' ? f.Framework + ' ' : '') + 'Clause ' + f.Code;
  return f.RefId || f.Title || '';
}

/* Fields Checkpoint keeps for itself, not part of the record an auditor
   reads: when a synced asset was last seen, a "ready to close" prompt
   the person waved away (reset by each scan), a calendar item's next
   date moved by its own schedule. */
const BOOKKEEPING = /^(Assets\.LastSynced|Risks\.ResolutionDismissed|Calendar\.NextDue)$/;

/* What a client would have seen or lost. */
export function inspect(robot) {
  const T = robot.T;
  const out = { errors: [], duplicates: [], problems: T.problems.slice(), unlogged: [], wiped: [], unauditedSaves: [], phantom: [] };
  for (const p of robot.pages) out.errors.push(...p._errors, ...p._reports.map((r) => Object.assign({ reported: true }, r)));
  const audit = robot.items('AuditLog').map((f) => ({ action: f.Action || f.Title, targetId: f.TargetId, targetType: f.TargetType, entryDateTime: f.EntryDateTime, before: f.Before, after: f.After }));
  const near = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) <= 15 * 60000;
  for (const L of Object.values(T.lists)) {
    const short = L.name.replace(/^Checkpoint /, '');
    const rows = Object.values(L.items);
    // Duplicate IDs.
    if (ID_LISTS.includes(short) || short === 'Controls' || short === 'Clauses') {
      const seen = {};
      for (const it of rows) {
        const k = rowKey(short, it.fields);
        if (!k || k === 'undefined|undefined') continue;
        if (seen[k]) out.duplicates.push(short + ' ' + k); else seen[k] = 1;
      }
    }
    if (NOT_AUDITED.test(short)) continue;
    // Controls and clauses: the app's own audit-gap check, field by field.
    if (short === 'Controls' || short === 'Clauses') {
      const nameOf = (fw) => (robot.fwNames || {})[fw] || fw;
      const records = rows.map((it) => ({ key: rowKey(short, it.fields), auditKey: short === 'Clauses' ? (it.fields.Framework && it.fields.Framework !== 'iso27001' ? nameOf(it.fields.Framework) + ' ' : '') + 'Clause ' + it.fields.Code : rowKey(short, it.fields), kind: short === 'Controls' ? 'Control' : 'Clause', title: it.fields.Title, versions: (it.versions || []).map((v) => ({ at: v.lastModifiedDateTime, by: v.lastModifiedBy.user.displayName, fields: v.fields })) }));
      out.unlogged.push(...CheckpointLib.unloggedFieldChanges(records, audit, {}).map((u) => short + ' ' + u.key + ' ' + u.label + ': "' + u.before.slice(0, 40) + '" -> "' + u.after.slice(0, 40) + '"'));
    }
    // Every register: a field that had a value and was emptied, and any
    // save (after the first) with no audit entry for that row at all.
    for (const it of rows) {
      const k = rowKey(short, it.fields);
      const vs = it.versions || [];
      for (let i = 1; i < vs.length; i++) {
        const prev = vs[i - 1].fields, cur = vs[i].fields, at = vs[i].lastModifiedDateTime;
        const ak = short === 'Clauses' && it.fields.Framework && it.fields.Framework !== 'iso27001' ? ((robot.fwNames || {})[it.fields.Framework] || it.fields.Framework) + ' Clause ' + it.fields.Code : k;
        const hasEntry = audit.some((e) => near(e.entryDateTime, at) && (e.targetId === k || String(e.targetId || '').toLowerCase() === String(ak).toLowerCase() || (k && String(e.after || '').includes(k)) || (k && String(e.targetId || '').endsWith(k)))) ||
          // Recording a certificate or a certification audit retitles the
          // calendar entries it scheduled (syncCertCalendar). One audit
          // entry, "Certificate recorded" / "Certification audit
          // recorded", covers them, against the framework not each row.
          // Only a calendar entry that carries a cert: marker qualifies.
          (short === 'Calendar' && /cert:[a-z0-9]+:/.test(String(cur.Notes || '')) && audit.some((e) => near(e.entryDateTime, at) && e.targetType === 'Certification'));
        if (!hasEntry) {
          const changed = Object.keys(cur).filter((f) => !/^(id|Modified|Created|_)/.test(f) && !BOOKKEEPING.test(short + '.' + f) && CheckpointLib.normFieldValue(prev[f]) !== CheckpointLib.normFieldValue(cur[f]));
          if (changed.length) out.unauditedSaves.push(short + ' ' + (k || it.id) + ' [' + changed.join(', ') + ']');
        }
        for (const f of Object.keys(prev)) {
          if (/^(id|Modified|Created)$/.test(f)) continue;
          const a = CheckpointLib.normFieldValue(prev[f]), b = CheckpointLib.normFieldValue(cur[f]);
          if (a && !b && !hasEntry && !BOOKKEEPING.test(short + '.' + f)) out.wiped.push(short + ' ' + (k || it.id) + ' ' + f + ' (was "' + a.slice(0, 40) + '")');
        }
      }
    }
  }
  // The reverse: an audit entry saying a control or clause changed
  // status when SharePoint never saved that status (1.247.0: a save
  // refused because another window got there first was still logged).
  for (const short of ['Controls', 'Clauses']) {
    const L = robot.list(short);
    if (!L) continue;
    const byKey = {};
    for (const it of Object.values(L.items)) byKey[rowKey(short, it.fields)] = it;
    for (const e of audit) {
      if (!/status changed/i.test(e.action || '') || !e.after) continue;
      const it = byKey[e.targetId];
      if (!it) continue;
      const want = String(e.after).replace(/ \(.*$/, '');
      if (want === 'Not applicable') continue;
      const saved = (it.versions || []).some((v) => near(v.lastModifiedDateTime, e.entryDateTime) && CheckpointLib.normFieldValue(v.fields.Status) === want);
      if (!saved) out.phantom.push(short + ' ' + e.targetId + ': audit says "' + e.before + '" -> "' + e.after + '" but SharePoint never saved it');
    }
  }
  out.unlogged = [...new Set(out.unlogged)];
  out.unauditedSaves = [...new Set(out.unauditedSaves)];
  return out;
}

const REGISTER_VIEWS = ['risks', 'actions', 'soa', 'objectives', 'vendors', 'incidents', 'assets', 'clauses', 'audits', 'legal', 'privacy', 'reviews', 'training', 'documents', 'attestations', 'calendar', 'start', 'dash', 'whodoes', 'mytasks', 'sharedevidence', 'certification', 'aisystems', 'quantrisk'];

/* One robot step in one window. Returns a short description. */
async function step(page, r, views) {
  const roll = r();
  try {
    if (roll < 0.18 && views.length) {
      // Mostly the registers, where the records are.
      const pool = r() < 0.75 ? views.filter((v) => REGISTER_VIEWS.includes(v)) : views;
      const v = (pool.length ? pool : views)[Math.floor(r() * (pool.length ? pool : views).length)];
      await page.evaluate((v) => window.App && window.App.go && window.App.go(v), v);
      return 'go ' + v;
    }
    // Fill something in an open dialog, or on the page.
    if (roll < 0.40) {
      const field = await page.evaluate((x) => {
        const scope = document.querySelector('#modalBox.open') || document.querySelector('.view.on') || document;
        const els = Array.from(scope.querySelectorAll('input[type=text],input:not([type]),input[type=search],input[type=date],input[type=number],textarea,select'))
          .filter((e) => e.offsetParent && !e.disabled && !e.readOnly && !/token|secret|webhook|url|endpoint|key|tenant/i.test((e.id || '') + (e.name || '')));
        if (!els.length) return null;
        const el = els[Math.floor(x * els.length)];
        if (!el.id) el.id = 'robot-' + Math.random().toString(36).slice(2);
        return { id: el.id, tag: el.tagName, type: el.type, n: el.tagName === 'SELECT' ? el.options.length : 0 };
      }, r());
      if (!field) return 'nothing to fill';
      const sel = '#' + CSS_escape(field.id);
      if (field.tag === 'SELECT') {
        if (!field.n) return 'empty select';
        await page.evaluate(({ id, i }) => { const el = document.getElementById(id); el.selectedIndex = i; el.dispatchEvent(new Event('change', { bubbles: true })); el.dispatchEvent(new Event('input', { bubbles: true })); }, { id: field.id, i: Math.floor(r() * field.n) });
        return 'select ' + field.id;
      }
      let v;
      if (field.type === 'date') v = '2026-12-' + String(1 + Math.floor(r() * 28)).padStart(2, '0');
      else if (field.type === 'number') v = String(Math.floor(r() * 200) - 20);
      else v = pasteText(r, LONG[Math.floor(r() * LONG.length)]);
      await page.fill(sel, v, { timeout: 500 }).catch(() => {});
      return 'fill ' + field.id + ' (' + v.length + ')';
    }
    // Do a piece of real work: press a button that writes, then fill in
    // and confirm whatever it opens, as an agent finishing a task would.
    if (roll < 0.70) return await doTask(page, r);
    // Press a button: in the dialog if one is open, else on the page.
    const action = await page.evaluate(({ x, skip, preferModal }) => {
      const modal = document.querySelector('#modalBox.open');
      // While a dialog is open only it can be clicked, as for a person.
      const scope = modal ? (preferModal ? modal : document) : document;
      const re = new RegExp(skip);
      const els = Array.from(scope.querySelectorAll('[data-action],#modalBox button')).filter((e) => e.offsetParent && !e.disabled && !re.test(e.getAttribute('data-action') || '') && !re.test(e.textContent || ''));
      if (!els.length) return null;
      const el = els[Math.floor(x * els.length)];
      if (!el.id) el.id = 'robot-' + Math.random().toString(36).slice(2);
      return { id: el.id, label: (el.getAttribute('data-action') || '') + ' "' + (el.textContent || '').trim().slice(0, 30) + '"' };
    }, { x: r(), skip: ROBOT_SKIP.source, preferModal: r() < 0.8 });
    if (!action) return 'nothing to press';
    await page.click('#' + CSS_escape(action.id), { timeout: 600, noWaitAfter: true }).catch(() => {});
    return 'press ' + action.label;
  } catch (e) {
    return 'step failed: ' + String(e.message || e).slice(0, 80);
  }
}

const CONFIRM = /^(save|add|confirm|apply|yes|ok|delete|accept|record|create|done|approve|close|update|mark|submit|log|raise|restore|fix|renumber|continue|next|keep|use)/i;

async function fillVisible(page, r, scopeSel) {
  return page.evaluate(({ scopeSel, x, texts }) => {
    const scope = document.querySelector(scopeSel) || document;
    let n = 0, i = 0;
    for (const el of scope.querySelectorAll('input,textarea,select')) {
      if (!el.offsetParent || el.disabled || el.readOnly) continue;
      if (/token|secret|webhook|url|endpoint|key|tenant|email|password/i.test((el.id || '') + (el.name || '') + (el.type || ''))) continue;
      const pick = x[(i++) % x.length];
      if (el.tagName === 'SELECT') { if (el.options.length) { el.selectedIndex = Math.floor(pick * el.options.length); } }
      else if (el.type === 'checkbox' || el.type === 'radio') { if (pick < 0.5) el.checked = !el.checked; else continue; }
      else if (el.type === 'date') el.value = '2026-12-' + String(1 + Math.floor(pick * 28)).padStart(2, '0');
      else if (el.type === 'number' || el.type === 'range') el.value = String(Math.max(Number(el.min) || 0, Math.floor(pick * 6)));
      else if (el.type === 'file' || el.type === 'hidden' || el.type === 'color') continue;
      else el.value = texts[Math.floor(pick * texts.length)];
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      n++;
    }
    return n;
  }, { scopeSel, x: Array.from({ length: 12 }, () => r()), texts: [pasteText(r, 12), pasteText(r, 60), pasteText(r, 400), pasteText(r, 1500), 'Ekin', 'Cem'] });
}

async function doTask(page, r) {
  const modalOpen = await page.evaluate(() => !!document.querySelector('#modalBox.open'));
  if (modalOpen) return 'finish dialog' + await finishDialog(page, r);
  const pick = await page.evaluate(({ x, names, skip }) => {
    const re = new RegExp(skip);
    const els = Array.from(document.querySelectorAll('[data-action]')).filter((e) => {
      const a = (e.getAttribute('data-action') || '').replace(/^App\./, '');
      // The scan button is on every page; press it now and then only.
      if (/^runScan/.test(a) && x > 0.1) return false;
      return e.offsetParent && !e.disabled && names.includes(a) && !re.test(a);
    });
    if (!els.length) return null;
    // Each kind of action equally likely, however many buttons it has.
    const kinds = Array.from(new Set(els.map((e) => e.getAttribute('data-action'))));
    const kind = kinds[Math.floor(x * kinds.length)];
    const same = els.filter((e) => e.getAttribute('data-action') === kind);
    const el = same[Math.floor(((x * 7919) % 1) * same.length)];
    if (!el.id) el.id = 'robot-' + Math.random().toString(36).slice(2);
    return { id: el.id, label: el.getAttribute('data-action') + ' "' + (el.textContent || '').trim().slice(0, 30) + '"' };
  }, { x: r(), names: MUTATING, skip: ROBOT_SKIP.source });
  if (!pick) return 'no task here';
  // Fill the row's own inputs first (inline edits read them on click).
  await page.evaluate((id) => { const b = document.getElementById(id); const row = b && b.closest('tr,.card,form,details'); if (row && !row.id) row.id = 'robot-row-' + Math.random().toString(36).slice(2); return row && row.id; }, pick.id).then((rowId) => (rowId && r() < 0.6 ? fillVisible(page, r, '#' + rowId) : 0));
  await page.click('#' + CSS_escape(pick.id), { timeout: 600, noWaitAfter: true }).catch(() => {});
  return 'task ' + pick.label + await finishDialog(page, r);
}

async function finishDialog(page, r) {
  let done = '';
  for (let round = 0; round < 3; round++) {
    await page.waitForTimeout(40 + Math.floor(r() * 120));
    const open = await page.evaluate(() => { const m = document.querySelector('#modalBox'); return !!(m && m.classList.contains('open')); });
    if (!open) break;
    if (r() < 0.85) await fillVisible(page, r, '#modalBox');
    const btn = await page.evaluate(({ re, x }) => {
      const rx = new RegExp(re, 'i');
      const bs = Array.from(document.querySelectorAll('#modalBox button')).filter((b) => b.offsetParent && !b.disabled && rx.test((b.textContent || '').trim()));
      if (!bs.length) return null;
      const b = bs[Math.floor(x * bs.length)];
      if (!b.id) b.id = 'robot-' + Math.random().toString(36).slice(2);
      return { id: b.id, t: (b.textContent || '').trim().slice(0, 20) };
    }, { re: CONFIRM.source, x: r() });
    if (!btn) break;
    await page.click('#' + CSS_escape(btn.id), { timeout: 600, noWaitAfter: true }).catch(() => {});
    done += ' > ' + btn.t;
  }
  return done;
}

function CSS_escape(id) { return String(id).replace(/([^a-zA-Z0-9_-])/g, '\\$1'); }

/* Runs the robot: `steps` actions shared out at random across the open
   windows, several at once. Windows after the first are opened part-way
   through and pressed before they finish loading. */
export async function runRobot(robot, opts) {
  opts = opts || {};
  const r = rng(opts.seed || 1);
  const trail = [];
  const steps = opts.steps || 200;
  const [first, ...rest] = robot.pages;
  await robot.open(first);
  await robot.ready(first);
  if (opts.sample !== false) {
    trail.push('seeded ' + JSON.stringify(await seedFromDemo(first)));
    await robot.open(first);
    await robot.ready(first);
    startHistoryHere(robot);
  }
  const views = await first.evaluate(() => Array.from(document.querySelectorAll('.view')).map((v) => v.id.replace(/^v-?/, '').replace(/^view-?/, '')).filter((v) => v && v !== 'selftest'));
  const opened = [first];
  for (let i = 0; i < steps; i++) {
    if (rest.length && i === Math.floor(steps / (rest.length + 2)) * (opened.length)) {
      const p = rest.shift();
      // Do not wait for the data: start pressing straight away.
      await robot.open(p, 'domcontentloaded');
      opened.push(p);
      for (let k = 0; k < 4; k++) trail.push(p._name + ' (loading): ' + await step(p, r, views));
    }
    // Two windows act at the same moment now and then.
    if (opened.length > 1 && r() < 0.3) {
      const a = opened[Math.floor(r() * opened.length)], b = opened[Math.floor(r() * opened.length)];
      const [x, y] = await Promise.all([step(a, r, views), step(b, r, views)]);
      trail.push(a._name + ' + ' + b._name + ': ' + x + ' | ' + y);
    } else {
      const p = opened[Math.floor(r() * opened.length)];
      trail.push(p._name + ': ' + await step(p, r, views));
    }
    if (opts.pauseMs) await new Promise((res) => setTimeout(res, opts.pauseMs));
  }
  // Let saves that are still in flight land.
  for (const p of opened) await p.waitForLoadState('networkidle').catch(() => {});
  await new Promise((res) => setTimeout(res, 1500));
  /* The framework names as the screen spells them, so inspect() can match
     a clause to the audit line written for it (1.308.5). */
  robot.fwNames = await robot.pages[0].evaluate(() => Object.fromEntries(Object.entries(window.FRAMEWORKS || {}).map(([k, v]) => [k, (v && v.name) || k]))).catch(() => ({}));
  return trail;
}
