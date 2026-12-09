// Checkpoint 1.235.0: the posture scan cleared control owners and SoA
// notes (MineGuard, 6 Dec 2026). Store.updateControl() sent every field
// from the in-memory copy, so a scan in a window opened before the
// owners were set wrote the old blanks back, and the scan logged
// nothing. Now a control or clause save sends only what changed, every
// scan change is audit-logged, and values cleared that way can be put
// back from the audit log.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import CheckpointLib from '../public/checkpoint/lib.js';

const { changedFields, auditRestoreCandidates } = CheckpointLib;
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
const store = readFileSync(new URL('../public/checkpoint/store.js', import.meta.url), 'utf8');

describe('changedFields', () => {
  test('sends only fields that differ from what was last read', () => {
    const base = { Owner: 'Cem', InclusionNote: 'Note', EvidenceUrl: '', LastVerified: '', VerifiedBy: '', Applicable: true };
    const next = { Owner: '', InclusionNote: '', EvidenceUrl: 'https://x/a.json', LastVerified: '2026-12-06', VerifiedBy: 'Auto-capture (posture scan)', Applicable: true };
    // A stale copy's blanks are only sent if the copy itself changed them:
    // compare against the stale copy's own base, which also had blanks.
    const staleBase = Object.assign({}, base, { Owner: '', InclusionNote: '' });
    assert.deepEqual(changedFields(staleBase, next), { EvidenceUrl: 'https://x/a.json', LastVerified: '2026-12-06', VerifiedBy: 'Auto-capture (posture scan)' });
    assert.deepEqual(changedFields(base, base), {});
  });
  test('no base sends everything (a row created this session)', () => {
    assert.deepEqual(changedFields(undefined, { a: 1, b: '' }), { a: 1, b: '' });
  });
  test('treats a missing value and an empty string as the same', () => {
    assert.deepEqual(changedFields({ a: null }, { a: '' }), {});
    assert.deepEqual(changedFields({ a: '' }, { a: undefined }), {});
  });
});

describe('auditRestoreCandidates', () => {
  const log = [
    { action: 'Control owner changed', targetType: 'Control', targetId: 'iso27001|A.5.15', before: '(none)', after: 'Cem Caglar', entryDateTime: '2026-12-06T08:05:00Z', actor: 'Ekin' },
    { action: 'Inclusion justification changed', targetType: 'Control', targetId: 'iso27001|A.5.15', before: '(none)', after: 'Entra ID is the single identity source.', entryDateTime: '2026-12-06T08:11:00Z', actor: 'Ekin' },
    { action: 'Control owner changed', targetType: 'Control', targetId: 'iso27001|A.8.1', before: '(none)', after: 'Ekin', entryDateTime: '2026-12-06T08:05:00Z' },
    { action: 'Control owner changed', targetType: 'Control', targetId: 'iso27001|A.8.1', before: 'Ekin', after: '(none)', entryDateTime: '2026-12-06T09:00:00Z' },
    { action: 'Control owner changed', targetType: 'Control', targetId: 'iso27001|A.8.2', before: '(none)', after: 'Old', entryDateTime: '2026-12-01T00:00:00Z' },
    { action: 'Control owner changed', targetType: 'Control', targetId: 'iso27001|A.8.2', before: 'Old', after: 'New', entryDateTime: '2026-12-02T00:00:00Z' },
    { action: 'Control owner changed', targetType: 'Clause', targetId: 'iso27001|A.8.3', before: '(none)', after: 'X', entryDateTime: '2026-12-02T00:00:00Z' }
  ];
  const controls = [
    { fw: 'iso27001', id: 'A.5.15', own: '', incl: '' },
    { fw: 'iso27001', id: 'A.8.1', own: '' },
    { fw: 'iso27001', id: 'A.8.2', own: '' },
    { fw: 'iso27001', id: 'A.8.3', own: '' },
    { fw: 'iso27001', id: 'A.5.10', own: 'Someone' }
  ];
  const out = auditRestoreCandidates(controls, log);
  test('offers the newest logged owner and SoA note for a blank control', () => {
    const a = out.filter((x) => x.id === 'A.5.15');
    assert.deepEqual(a.map((x) => [x.field, x.value]).sort(), [['incl', 'Entra ID is the single identity source.'], ['own', 'Cem Caglar']]);
    assert.equal(out.find((x) => x.id === 'A.8.2').value, 'New');
  });
  test('never offers a value someone cleared on purpose (logged as none)', () => {
    assert.equal(out.some((x) => x.id === 'A.8.1'), false);
  });
  test('never replaces a value that is there now, and ignores other entity types', () => {
    assert.equal(out.some((x) => x.id === 'A.5.10' || x.id === 'A.8.3'), false);
  });
  test('nothing to offer when nothing was lost', () => {
    assert.deepEqual(auditRestoreCandidates([{ fw: 'iso27001', id: 'A.5.15', own: 'Cem Caglar', incl: 'x' }], log), []);
    assert.deepEqual(auditRestoreCandidates([], []), []);
  });
});

describe('the scan and the store', () => {
  test('updateControl and updateClause send only changed fields', () => {
    assert.match(store, /updateControl: async function \(c\) \{\s*await patchChanged\('Controls'/);
    assert.match(store, /updateClause: async function \(c\) \{\s*await patchChanged\('Clauses'/);
  });
  test('the scan audit-logs every control it changes', () => {
    const fn = app.slice(app.indexOf('async function captureAutoEvidence'), app.indexOf('/* ================= Evidence folders'));
    // 1.246.0: one entry per control per scan, naming the old and new evidence link.
    assert.match(fn, /audit\('Control verified', 'Control', key,/);
    assert.match(fn, /'; evidence ' \+ \(prev\.evidenceUrl \|\| '\(none\)'\)/);
  });
  test('restoreFromAuditLog is a mutating action', () => {
    assert.match(app, /'setControlInclusionNote', 'restoreFromAuditLog',/);
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
const PUBLIC_DIR = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
let server = null, baseUrl = '', browser = null;
if (!skipReason) {
  server = createServer(async (req, res) => {
    const root = resolve(PUBLIC_DIR);
    const filePath = resolve(root, '.' + decodeURIComponent(req.url.split('?')[0]));
    if (!filePath.startsWith(root + sep)) { res.writeHead(403); res.end(); return; }
    const st = await stat(filePath).catch(() => null);
    if (!st || !st.isFile()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'application/octet-stream' });
    res.end(await readFile(filePath));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  baseUrl = 'http://127.0.0.1:' + server.address().port;
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

describe('in the browser', { skip: skipReason || false }, () => {
  test('a stale window saving scan evidence keeps the owner and SoA note set elsewhere', async () => {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html', { waitUntil: 'networkidle' });
    const r = await page.evaluate(async () => {
  const problems = [], unknown = [], calls = {};
  const DEFS = window.SpStore._defs;
  const lists = {}; let seq = 1, itemSeq = 1;
  const typeOf = (c) => Object.keys(c).find((x) => !['name', 'indexed', 'required', 'displayName', 'description', 'enforceUniqueValues', 'hidden'].includes(x));
  const colsFor = (cols) => [{ name: 'Title', text: {} }].concat(JSON.parse(JSON.stringify(cols || [])));
  function validate(id, fields, how) {
    const L = lists[id]; if (!L) { problems.push(`${how} to unknown list id ${id}`); return; }
    for (const [f, v] of Object.entries(fields || {})) {
      if (v === undefined || v === null) continue;
      const col = L.cols.find((c) => c.name === f);
      if (!col) { problems.push(`${how} ${L.name}: field "${f}" is not a column`); continue; }
      const t = typeOf(col);
      if (t === 'text' && typeof v !== 'string') problems.push(`${how} ${L.name}.${f}: text column given ${typeof v} (${JSON.stringify(v).slice(0, 40)})`);
      if (t === 'number' && typeof v !== 'number') problems.push(`${how} ${L.name}.${f}: number column given ${typeof v} (${JSON.stringify(v).slice(0, 40)})`);
      if (t === 'boolean' && typeof v !== 'boolean') problems.push(`${how} ${L.name}.${f}: yes/no column given ${typeof v} (${JSON.stringify(v).slice(0, 40)})`);
      if (t === 'text' && typeof v === 'string' && !(col.text && col.text.allowMultipleLines) && v.length > 255) problems.push(`${how} ${L.name}.${f}: ${v.length} characters into a single-line text column (limit 255)`);
    }
  }
  const patches = [];
  function route(method, url, body) {
    calls[method] = (calls[method] || 0) + 1;
    const u = url.split('?')[0];
    let m;
    if (u === '/sites/root') return { id: 'site1', webUrl: 'https://contoso.sharepoint.com', siteCollection: { hostname: 'contoso.sharepoint.com' } };
    if (/^\/sites\/contoso\.sharepoint\.com:/.test(u)) return { id: 'site1' };
    if (u === '/sites/site1/lists' && method === 'POST') { const id = 'L' + seq++; lists[id] = { id, name: body.displayName, cols: colsFor(body.columns), items: {} }; return { id }; }
    if (u === '/sites/site1/lists') return { value: Object.values(lists).map((l) => ({ id: l.id, displayName: l.name })) };
    if ((m = u.match(/^\/sites\/site1\/lists\/([^/]+)$/))) return { id: m[1], drive: { id: 'drive1' } };
    if ((m = u.match(/^\/sites\/site1\/lists\/([^/]+)\/columns$/))) {
      if (method === 'POST') { lists[m[1]].cols.push(body); return body; }
      return { value: lists[m[1]].cols };
    }
    if ((m = u.match(/^\/sites\/site1\/lists\/([^/]+)\/items$/))) {
      const L = lists[m[1]];
      if (method === 'POST') { validate(m[1], body.fields, 'add'); const id = String(itemSeq++); L.items[id] = { id, fields: Object.assign({ id }, body.fields) }; return { id, fields: L.items[id].fields }; }
      return { value: Object.values(L.items) };
    }
    if ((m = u.match(/^\/sites\/site1\/lists\/([^/]+)\/items\/([^/]+)\/fields$/))) {
      validate(m[1], body, 'update'); patches.push({ list: lists[m[1]].name, id: m[2], body: JSON.parse(JSON.stringify(body)) }); const it = lists[m[1]].items[m[2]];
      if (!it) problems.push(`update ${lists[m[1]].name}: item "${m[2]}" does not exist`); else Object.assign(it.fields, body);
      return body;
    }
    if ((m = u.match(/^\/sites\/site1\/lists\/([^/]+)\/items\/([^/]+)$/)) && method === 'DELETE') {
      if (!lists[m[1]].items[m[2]]) problems.push(`delete ${lists[m[1]].name}: item "${m[2]}" does not exist`);
      delete lists[m[1]].items[m[2]]; return {};
    }
    unknown.push(method + ' ' + url.slice(0, 120));
    return { value: [] };
  }
  const G = window.Graph;
  G.g = async (url, opts) => { opts = opts || {}; return route((opts.method || 'GET').toUpperCase(), url, opts.body); };
  G.gAll = async (url) => { const r = route('GET', url); return r.value || []; };
  G.batch = async (reqs) => reqs.map((r) => ({ status: 200, body: route((r.method || 'GET').toUpperCase(), r.url, r.body) }));
  for (const k of ['ensureFolderPath', 'createChildFolders', 'listChildFolders', 'listChildrenMany', 'listDriveFiles', 'setDriveItemFields', 'uploadFileToPath', 'uploadSmallFile', 'uploadSmallFileTo'])
    G[k] = async () => { unknown.push('drive: ' + k); return k.startsWith('list') ? [] : { id: 'f1', webUrl: 'https://x' }; };
  window.CHECKPOINT_CONFIG.site = '/sites/compliance';
  // Learn the list names the store uses from checkSetup (all missing at first).
  let names = [];
  try { const cs = await window.SpStore.checkSetup(); names = cs.listsMissing || cs.missingLists || cs.missing || []; if (!names.length) problems.push('checkSetup shape: ' + JSON.stringify(Object.keys(cs))); } catch (e) { problems.push('checkSetup threw: ' + e.message); }
  Object.keys(DEFS).forEach((k, i) => { const id = 'L' + seq++; lists[id] = { id, name: names[i] || k, cols: colsFor(DEFS[k]), items: {} }; });
  const docName = (names[0] || '').replace(/[^ ]+$/, 'Documents');
  const docId = 'L' + seq++; lists[docId] = { id: docId, name: docName, cols: colsFor([]), items: {} };
  let S;
  try { S = await window.SpStore.load(); } catch (e) { return { fatal: 'load threw: ' + e.stack, problems, unknown, names }; }
  const ctlList = Object.values(lists).find((l) => /Controls$/.test(l.name));
  const c = S.controls.find((x) => x.fw === 'iso27001' && x.app) || S.controls[0];
  // Another window sets the owner and SoA note after this one loaded.
  Object.assign(ctlList.items[c._sp].fields, { Owner: 'Cem Caglar', InclusionNote: 'Entra ID is the single identity source.' });
  patches.length = 0;
  // This window's posture scan attaches evidence.
  c.evidenceUrl = 'https://contoso.sharepoint.com/auto/x.json'; c.verified = '2026-12-06'; c.verifiedBy = 'Auto-capture (posture scan)';
  await window.SpStore.updateControl(c);
  const scanPatch = patches.slice();
  patches.length = 0;
  await window.SpStore.updateControl(c);
  const repeatPatches = patches.length;
  // A person's own change in this window still saves.
  c.own = 'Ekin';
  await window.SpStore.updateControl(c);
  const ownPatch = patches.slice();
  const cl = S.clauses[0]; patches.length = 0;
  cl.verified = '2026-12-06'; cl.verifiedBy = 'Checkpoint (automated)';
  await window.SpStore.updateClause(cl);
  return { problems, scanPatch, repeatPatches, ownPatch, clausePatch: patches.slice(), after: ctlList.items[c._sp].fields };
});
    assert.equal(r.fatal, undefined, r.fatal);
    assert.deepEqual(r.problems, [], r.problems.join('\n'));
    assert.equal(r.scanPatch.length, 1);
    assert.deepEqual(Object.keys(r.scanPatch[0].body).sort(), ['EvidenceUrl', 'LastVerified', 'VerifiedBy']);
    assert.equal(r.repeatPatches, 0, 'nothing changed, nothing sent');
    assert.deepEqual(r.ownPatch.map((p) => p.body), [{ Owner: 'Ekin' }]);
    assert.deepEqual(Object.keys(r.clausePatch[0].body).sort(), ['LastVerified', 'VerifiedBy']);
    assert.equal(r.after.InclusionNote, 'Entra ID is the single identity source.', 'the SoA note set elsewhere survives the scan');
    assert.equal(r.after.EvidenceUrl, 'https://contoso.sharepoint.com/auto/x.json');
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('restore owners and SoA notes from the audit log in the SoA', async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.evaluate(() => window.App.go('soa'));
    assert.equal(await page.locator('#soaRestore .proposed-card').count(), 0, 'no card when nothing was lost');
    // Simulate the bug: an owner and SoA note were logged, then cleared with no entry.
    const KEY = 'checkpoint-demo-v8';
    await page.evaluate((k) => {
      const S = JSON.parse(localStorage.getItem(k));
      const c = S.controls.find((x) => x.fw === 'iso27001' && x.id === 'A.8.15');
      c.own = ''; c.incl = '';
      S.auditLog.unshift(
        { actor: 'Ekin', action: 'Inclusion justification changed', targetType: 'Control', targetId: 'iso27001|A.8.15', before: '(none)', after: 'Logs from Entra and GitHub go to the SIEM.', entryDateTime: '2026-12-06T08:11:00.000Z' },
        { actor: 'Ekin', action: 'Control owner changed', targetType: 'Control', targetId: 'iso27001|A.8.15', before: '(none)', after: 'Cem Caglar', entryDateTime: '2026-12-06T08:05:00.000Z' }
      );
      localStorage.setItem(k, JSON.stringify(S));
    }, KEY);
    await page.reload({ waitUntil: 'networkidle' });
    await page.evaluate(() => window.App.go('soa'));
    const card = page.locator('#soaRestore .proposed-card');
    await card.waitFor();
    assert.match(await card.innerText(), /2 values to put back from the audit log/);
    assert.match(await card.innerText(), /A\.8\.15/);
    await card.locator('button[data-action="App.restoreFromAuditLog"]').click();
    await page.waitForSelector('#modalBox table');
    assert.match(await page.locator('#modalBox').innerText(), /Cem Caglar/);
    await page.locator('#modalBox').getByRole('button', { name: 'Restore 2', exact: true }).click();
    await page.waitForFunction(() => !document.querySelector('#soaRestore .proposed-card'));
    const s2 = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
    const c2 = s2.controls.find((x) => x.fw === 'iso27001' && x.id === 'A.8.15');
    assert.equal(c2.own, 'Cem Caglar');
    assert.equal(c2.incl, 'Logs from Entra and GitHub go to the SIEM.');
    const restored = s2.auditLog.filter((e) => e.targetId === 'iso27001|A.8.15' && /restored from audit log/.test(e.after));
    assert.deepEqual(restored.map((e) => e.action).sort(), ['Control owner changed', 'Inclusion justification changed']);
    assert.deepEqual(errors, []);
    await page.close();
  });
});
