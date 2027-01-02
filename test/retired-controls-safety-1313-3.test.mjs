// 1.313.3 go-back test for retired controls (Matt, 24 Dec 2026: "no data is deleted or lost").
// A made-up tenant holds both ISO 42001 control sets and the retiredControls setting. It is opened in this
// build, in 1.312.5 (what clients get on Monday) and in live 1.281.1, then in this build again. Every Controls row and
// the setting row must be identical each time, nothing deleted, nothing written by merely opening, no page errors.
// Also: a refused save of the setting, and the setting saved from two windows.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows, seedFromDemo } from './helpers/robot-user.mjs';

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let browser = null;
const servers = [], dirs = [];
async function serve(dir) { const s = await startStaticServer(dir); servers.push(s); return s.baseUrl; }
if (!skipReason) {
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
const nowBuild = skipReason ? null : await serve();
let oldBase = null, midBase = null;
if (!skipReason) {
  try {
    const dir = mkdtempSync(join(tmpdir(), 'cp-1281-')); dirs.push(dir);
    execFileSync('sh', ['-c', 'git archive ac87ab1a public | tar -x -C ' + dir], { stdio: 'pipe' });
    oldBase = await serve(join(dir, 'public'));
  } catch (e) { oldBase = null; }
  try {
    const dir = mkdtempSync(join(tmpdir(), 'cp-1312-5-')); dirs.push(dir);
    execFileSync('sh', ['-c', 'git archive c146e719 public | tar -x -C ' + dir], { stdio: 'pipe' });
    midBase = await serve(join(dir, 'public'));
  } catch (e) { midBase = null; }
}
after(async () => {
  if (browser) await browser.close();
  servers.forEach((s) => s.server.close());
  dirs.forEach((d) => rmSync(d, { recursive: true, force: true }));
});

const until = async (fn, ms) => { for (let i = 0; i < (ms || 30000) / 50 && !(await fn()); i++) await new Promise((r) => setTimeout(r, 50)); };
const closeModal = (p) => p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
const seen = (pg) => pg.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).indexOf('cpWelcomeSeen') === 0 ? '1' : g.call(this, k); }; });
const clone = (x) => JSON.parse(JSON.stringify(x));

/* Every row of every list, as SharePoint holds it: { list: { rowId: fields } }. */
function snapshot(T) {
  const out = {};
  /* progressSnapshot is a bookkeeping setting the app rewrites for the owner console; it is not a record. */
  for (const L of Object.values(T.lists)) out[L.name] = Object.fromEntries(Object.entries(L.items).filter(([, it]) => it.fields.SettingKey !== 'progressSnapshot').map(([id, it]) => [id, clone(it.fields)]));
  return out;
}
/* What differs, field by field. Lists named in `ignore` are skipped (the audit log and activity feed grow). */
function diff(before, after, ignore) {
  const out = [];
  for (const name of Object.keys(before)) {
    if ((ignore || []).some((r) => r.test(name))) continue;
    const b = before[name], a = after[name] || {};
    for (const id of new Set(Object.keys(b).concat(Object.keys(a)))) {
      if (!b[id]) { out.push(name + ' ' + id + ' appeared'); continue; }
      if (!a[id]) { out.push(name + ' ' + id + ' is gone'); continue; }
      for (const k of new Set(Object.keys(b[id]).concat(Object.keys(a[id])))) {
        if (JSON.stringify(b[id][k]) !== JSON.stringify(a[id][k])) out.push(name + ' ' + id + '.' + k + ': ' + JSON.stringify(b[id][k]) + ' -> ' + JSON.stringify(a[id][k]));
      }
    }
  }
  return out;
}
const GROWS = [/AuditLog$/, /Activity$/];
function watchDeletes(T) { const w = { deletes: [], real: T.route }; T.route = (m, u, b) => { if (m === 'DELETE') w.deletes.push(u); return w.real(m, u, b); }; return w; }


const RET = JSON.stringify({ 'iso42001|A.2.2': 'Replaced by AI.2.2', 'iso42001|A.3.3': 'Replaced by AI.3.3' });
const ctrlList = (T) => Object.values(T.lists).find((l) => l.name === 'Checkpoint Controls');
const settingRow = (T, key) => Object.values(Object.values(T.lists).find((l) => l.name === 'Checkpoint Settings').items).find((i) => i.fields.SettingKey === key);

async function buildClient() {
  const robot = await openRobotWindows(browser, oldBase || nowBuild, { count: 1 });
  const [a] = robot.pages;
  await seen(a);
  await robot.open(a); await robot.ready(a);
  await seedFromDemo(a);
  const L = ctrlList(robot.T);
  const tpl = Object.values(L.items)[0];
  let n = 9000;
  const add = (code, title, st) => { const id = String(n++); L.items[id] = clone(Object.assign({}, tpl, { id, fields: Object.assign({}, tpl.fields, { Title: title, Code: code, Framework: 'iso42001', Applicable: true, Status: st, Owner: '', MapsTo: '', EvidenceUrl: '', Justification: '' }) })); };
  add('A.2.2', 'Policy for responsible development & use of AI', 'Not started');
  add('A.3.3', 'Reporting of concerns about AI systems', 'Implemented');
  return robot;
}
async function openBuild(base, T, opts) {
  const robot = await openRobotWindows(browser, base, Object.assign({ count: 1, tenant: T }, opts || {}));
  const [a] = robot.pages;
  const errs = []; a.on('pageerror', (e) => errs.push(String(e)));
  robot.errs = errs;
  await seen(a);
  await robot.open(a); await robot.ready(a); await closeModal(a);
  return robot;
}
const ctrlSnap = (T) => { const s = snapshot(T); return { c: s['Checkpoint Controls'], s: (settingRow(T, 'retiredControls') || { fields: null }).fields }; };

describe('retired controls: going back and forward', { skip: skipReason || false }, () => {
  test('1.313.3 -> 1.312.5 -> 1.281.1 -> 1.313.3: every Controls row and the setting stay identical', async (t) => {
    if (!oldBase || !midBase) return t.skip('git cannot find 1.281.1 or 1.312.5 here');
    const old = await buildClient();
    const T = old.T; await old.close();
    // 1. This build saves the retired list.
    let r = await openBuild(nowBuild, T);
    await r.pages[0].evaluate(async (v) => { await window.SpStore.setSetting('retiredControls', v); }, RET);
    await until(() => !!settingRow(T, 'retiredControls'));
    await until(() => false, 800);
    const base0 = ctrlSnap(T);
    assert.equal(Object.keys(base0.c).length > 100, true);
    base0.n42 = Object.values(base0.c).filter((f) => f.Framework === 'iso42001').length;
    assert.ok(base0.s, 'setting saved');
    assert.equal(JSON.parse(base0.s.SettingValue || base0.s.Value || '{}')['iso42001|A.2.2'], 'Replaced by AI.2.2');
    await r.close();
    const del = watchDeletes(T);
    // 2-4. Open in the other builds, then back.
    for (const [label, base] of [['1.312.5', midBase], ['1.281.1', oldBase], ['1.313.3', nowBuild]]) {
      const mark = T.writes.length;
      r = await openBuild(base, T);
      await until(() => false, 1500);
      const [a] = r.pages;
      const rows = await a.evaluate(async () => { const S = await window.SpStore.load(); return S.controls.filter((c) => c.fw === 'iso42001').map((c) => c.id).sort(); });
      assert.ok(rows.includes('A.2.2') && rows.includes('A.3.3'), label + ' reads the retired rows');
      assert.equal(rows.length, base0.n42, label + ' reads every ISO 42001 row');
      const written = T.writes.slice(mark).filter((w) => /Controls|Settings/.test(w.list));
      assert.deepEqual(written.filter((w) => /Controls/.test(w.list)), [], label + ' wrote to Controls');
      const now = ctrlSnap(T);
      assert.deepEqual(diff({ x: base0.c }, { x: now.c }), [], label + ' changed a Controls row');
      assert.deepEqual(now.s, base0.s, label + ' changed the setting row');
      assert.deepEqual(r.errs, [], label + ' page errors');
      await r.close();
    }
    assert.deepEqual(del.deletes, []);
  });

  test('a refused save of the setting changes nothing, and a retry saves it', async () => {
    const old = await buildClient();
    const T = old.T; await old.close();
    const before = ctrlSnap(T);
    const r = await openBuild(nowBuild, T);
    const [a] = r.pages;
    const real = T.route; let refuse = true;
    T.route = (m, u, b) => { if (refuse && m !== 'GET' && b && JSON.stringify(b).includes('retiredControls')) { const e = new Error('refused'); e.status = 403; throw e; } return real(m, u, b); };
    const res = await a.evaluate(async (v) => { try { await window.SpStore.setSetting('retiredControls', v); return 'ok'; } catch (e) { return 'failed'; } }, RET);
    await until(() => false, 800);
    assert.equal(settingRow(T, 'retiredControls'), undefined, 'nothing saved (' + res + ')');
    assert.deepEqual(diff({ x: before.c }, { x: ctrlSnap(T).c }), []);
    refuse = false;
    await a.evaluate(async (v) => { await window.SpStore.setSetting('retiredControls', v); }, RET);
    await until(() => !!settingRow(T, 'retiredControls'));
    assert.ok(settingRow(T, 'retiredControls'));
    assert.deepEqual(diff({ x: before.c }, { x: ctrlSnap(T).c }), []);
    await r.close();
  });

  test('two windows each retire a different control: both entries are kept', async () => {
    const old = await buildClient();
    const T = old.T; await old.close();
    const n0 = Object.values(ctrlList(T).items).filter((i) => i.fields.Framework === 'iso42001').length;
    const r = await openBuild(nowBuild, T, { count: 2 });
    const [a, b] = r.pages;
    await seen(b); await r.open(b); await r.ready(b); await closeModal(b);
    await a.evaluate(async () => { await window.SpStore.setSetting('retiredControls', JSON.stringify({ 'iso42001|A.2.2': 'one' })); });
    await until(() => !!settingRow(T, 'retiredControls'));
    await b.evaluate(async () => { await window.SpStore.setSetting('retiredControls', JSON.stringify({ 'iso42001|A.3.3': 'two' })); });
    await until(() => false, 1200);
    const kept = JSON.parse(settingRow(T, 'retiredControls').fields.SettingValue || settingRow(T, 'retiredControls').fields.Value || '{}');
    console.log('two-window result:', JSON.stringify(kept));
    assert.deepEqual(kept, { 'iso42001|A.2.2': 'one', 'iso42001|A.3.3': 'two' }, 'both windows entries kept');
    assert.equal(Object.values(ctrlList(T).items).filter((i) => i.fields.Framework === 'iso42001').length, n0, 'no Controls row lost');
    await r.close();
  });
});
