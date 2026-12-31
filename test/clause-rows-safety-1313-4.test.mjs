// 1.313.4 data-safety tests (Matt, 24 Dec 2026: "no client data may ever be deleted or lost").
// The clause rows now schedule an ISO 27701 audit, skip people who already acknowledged a policy version, and redraw
// after a click. Every one of those touches a register, so:
//  1. upgrade: a tenant built on live 1.281.1, opened here and the clauses screen visited: nothing written, nothing
//     deleted, every field of every row the same;
//  2. failed save: a save that stops partway (training, audits) and is pressed again adds only what is missing;
//  3. two windows: the second window, opened before the first finished, presses the same buttons: nobody gets two records
//     (found: the audit programme was scheduled twice from an out-of-date window; it now re-reads the register first);
//  4. go back: after this build has run every button, 1.312.5 and live 1.281.1 open the same tenant, read every row,
//     write nothing, and this build opens it again unchanged.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, cpSync, readFileSync, writeFileSync } from 'node:fs';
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
let nowBuild = null, oldBase = null, midBase = null;
if (!skipReason) {
  /* This build, with a way to reach the app's state for the test. */
  const dir0 = mkdtempSync(join(tmpdir(), 'cp-rows-now-')); dirs.push(dir0);
  cpSync(new URL('../public', import.meta.url).pathname, join(dir0, 'public'), { recursive: true });
  const f = join(dir0, 'public/checkpoint/app.js');
  const src = readFileSync(f, 'utf8');
  assert.ok(src.includes('  function orgProfileValue(key) {'));
  writeFileSync(f, src.replace('  function orgProfileValue(key) {', '  window.__S = function () { return S; };\n  function orgProfileValue(key) {'));
  nowBuild = await serve(join(dir0, 'public'));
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
  for (const L of Object.values(T.lists)) out[L.name] = Object.fromEntries(Object.entries(L.items).filter(([, it]) => it.fields.SettingKey !== 'progressSnapshot').map(([id, it]) => [id, clone(it.fields)]));
  return out;
}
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
const GROWS = [/AuditLog$/, /Activity$/, /Settings$/];
/* Visiting the Audits page keeps its "what the radar has shown" note (the auditRadar setting) in step, on every build. */
const isRecordWrite = (w) => !/AuditLog|Activity/.test(w.list) && !(/Settings/.test(w.list) && /seen\\?":\{/.test(JSON.stringify(w.body)));
function watchDeletes(T) { const w = { deletes: [], real: T.route }; T.route = (m, u, b) => { if (m === 'DELETE') w.deletes.push(u); return w.real(m, u, b); }; return w; }
const listRows = (T, name) => Object.values((Object.values(T.lists).find((l) => l.name === 'Checkpoint ' + name) || { items: {} }).items).map((i) => i.fields);

const fakeDirectory = () => { window.Graph.listTenantUsers = async () => ['one', 'two', 'three', 'four', 'five', 'six'].map((n) => ({ id: 'oid-' + n, upn: n + '@x.com', name: n, mail: n + '@x.com' })); window.__mails = []; window.Graph.sendMail = async (to) => { window.__mails.push(to); }; };

/* A client as live 1.281.1 leaves it: demo registers, plus training, a policy sent out, legal rows and a calendar. */
async function buildClient() {
  const robot = await openRobotWindows(browser, oldBase || nowBuild, { count: 1 });
  const [a] = robot.pages;
  await seen(a);
  await robot.open(a); await robot.ready(a);
  await seedFromDemo(a);
  await a.evaluate(async () => {
    const SP = window.SpStore;
    await SP.addAttestations([
      { id: 'ATT-0001', campaign: 'CAMP-0001', docName: 'Information Security Policy', docVersion: '1.0', docUrl: '', upn: 'one@x.com', userName: 'one', userId: 'oid-one', assigned: '2026-11-01', acknowledged: '2026-11-02', status: 'Acknowledged', note: '' },
      { id: 'ATT-0002', campaign: 'CAMP-0001', docName: 'Information Security Policy', docVersion: '1.0', docUrl: '', upn: 'two@x.com', userName: 'two', userId: 'oid-two', assigned: '2026-11-01', acknowledged: '', status: 'Assigned', note: 'a note' }
    ]);
    await SP.addTrainingAssignments([
      { id: 'TRN-0001', campaign: 'TCAMP-0001', courseId: 'security-awareness', courseTitle: 'Security Awareness', courseVersion: '1.0', upn: 'one@x.com', userName: 'one', userId: 'oid-one', assigned: '2026-11-01', due: '2026-12-01', completed: '2026-11-20', status: 'Completed', score: '90', attempts: 1, source: 'campaign', note: '' },
      { id: 'TRN-0002', campaign: 'TCAMP-0001', courseId: 'security-awareness', courseTitle: 'Security Awareness', courseVersion: '1.0', upn: 'two@x.com', userName: 'two', userId: 'oid-two', assigned: '2026-11-01', due: '2026-12-01', completed: '', status: 'Assigned', score: '', attempts: 0, source: 'campaign', note: '' }
    ]);
    await SP.addLegal({ id: 'LEG-900', title: 'Privacy Act 1988', type: 'Legislation', jurisdiction: 'Commonwealth', requirement: 'x', applies: 'Yes', owner: 'Matt', controls: ['A.5.34'], lastReviewed: '2026-11-01', notes: '' });
  });
  return robot;
}
async function openBuild(base, T, opts) {
  const robot = await openRobotWindows(browser, base, Object.assign({ count: 1, tenant: T }, opts || {}));
  const errs = [];
  for (const a of robot.pages) { a.on('pageerror', (e) => errs.push(String(e))); await seen(a); }
  robot.errs = errs;
  const [a] = robot.pages;
  await robot.open(a); await robot.ready(a); await closeModal(a);
  for (const p of robot.pages.slice(1)) { await robot.open(p); await robot.ready(p); await closeModal(p); }
  return robot;
}
const dirOn = (pages) => Promise.all(pages.map((p) => p.evaluate(fakeDirectory)));
async function modalPress(p, re) { await p.locator('#modalBox.open').waitFor(); await p.locator('#modalBox .m-btns .btn', { hasText: re }).first().click(); }
async function visit(p, view) { await p.evaluate((v) => window.App.go(v), view); await p.waitForTimeout(400); }

describe('a tenant built on live 1.281.1, opened in this build', { skip: skipReason || false }, () => {
  test('upgrade: opening and visiting the clauses screen writes nothing, deletes nothing, changes no field', async (t) => {
    if (!oldBase) return t.skip('git cannot find 1.281.1 here');
    const old = await buildClient();
    const before = snapshot(old.T);
    assert.equal(Object.keys(before['Checkpoint Attestations']).length, 2);
    assert.equal(Object.keys(before['Checkpoint Training']).length, 2);
    const T = old.T; await old.close();
    const del = watchDeletes(T); const mark = T.writes.length;
    const robot = await openBuild(nowBuild, T);
    const [a] = robot.pages;
    await visit(a, 'clauses'); await visit(a, 'audits'); await visit(a, 'training'); await visit(a, 'attestations'); await visit(a, 'legal');
    await visit(a, 'clauses');
    await until(() => false, 1500);
    const written = T.writes.slice(mark).filter(isRecordWrite);
    assert.deepEqual(written, [], 'opening wrote to SharePoint: ' + JSON.stringify(written).slice(0, 300));
    assert.deepEqual(del.deletes, []);
    assert.deepEqual(diff(before, snapshot(T), GROWS), []);
    assert.deepEqual(robot.errs, []);
    await robot.close();
  });
});

describe('failed saves, then pressed again', { skip: skipReason || false }, () => {
  test('training: a save that stops partway, pressed again, adds only the missing records', async () => {
    const robot = await openBuild(nowBuild, undefined);
    const [a] = robot.pages;
    await dirOn([a]);
    await visit(a, 'clauses');
    await a.evaluate(() => {
      const real = window.Graph.g; window.__fail = true; let posts = 0;
      window.Graph.g = (url, o) => { if (window.__fail && o && String(o.method).toUpperCase() === 'POST' && /\/items$/.test(String(url)) && o.body && o.body.fields && /^TRN-/.test(o.body.fields.RefId || '') && ++posts >= 4) { const e = new Error('Graph 500'); e.status = 500; return Promise.reject(e); } return real(url, o); };
    });
    const press = async () => { await a.evaluate(() => { window.App.assignInductionTraining(); }); await modalPress(a, /^Assign/); await a.waitForTimeout(2500); };
    await press();
    const n1 = listRows(robot.T, 'Training').length;
    assert.ok(n1 >= 1, 'the records saved before the fault are kept: ' + n1);
    await a.evaluate(() => { window.__fail = false; });
    await press();
    const rows = listRows(robot.T, 'Training');
    const keys = rows.map((f) => (f.UserUpn || f.Upn || '') + '|' + (f.CourseId || ''));
    assert.equal(new Set(keys).size, keys.length, 'nobody has the same course twice: ' + keys.length + ' rows, ' + new Set(keys).size + ' different');
    assert.equal(new Set(rows.map((f) => f.RefId)).size, rows.length, 'every record number is its own');
    assert.deepEqual(robot.errs, []);
    await robot.close();
  });

  test('audit programme: a save that stops partway, pressed again, adds only the missing audits, ISO 27701 included', async () => {
    const robot = await openBuild(nowBuild, undefined);
    const [a] = robot.pages;
    await a.evaluate(() => { const S = window.__S(); Object.keys(S.entitlements).forEach((k) => { S.entitlements[k] = k === 'iso27001' || k === 'iso42001' || k === 'iso27701'; }); });
    await visit(a, 'clauses');
    await a.evaluate(() => {
      const real = window.Graph.g; window.__fail = true; let posts = 0;
      window.Graph.g = (url, o) => { if (window.__fail && o && String(o.method).toUpperCase() === 'POST' && /\/items$/.test(String(url)) && o.body && o.body.fields && /^AUD-/.test(o.body.fields.RefId || '') && ++posts >= 3) { const e = new Error('Graph 500'); e.status = 500; return Promise.reject(e); } return real(url, o); };
    });
    const press = async () => { await a.evaluate(() => { window.App.planAuditProgramme(); }); await a.locator('#modalBox.open').waitFor().catch(() => {}); if (await a.locator('#modalBox.open').count()) await modalPress(a, /^Schedule/); await a.waitForTimeout(2500); };
    await press();
    assert.ok(listRows(robot.T, 'Audits').length >= 2, 'the audits saved before the fault are kept');
    await a.evaluate(() => { window.__fail = false; });
    await press();
    const rows = listRows(robot.T, 'Audits');
    const keys = rows.map((f) => (f.Framework || 'iso27001') + '|' + f.Scope);
    assert.equal(new Set(keys).size, keys.length, 'no audit twice: ' + keys.join(' ; '));
    assert.equal(rows.length, 6, 'two for each of the three frameworks');
    assert.equal(rows.filter((f) => f.Framework === 'iso27701').length, 2, 'ISO 27701 has its own two');
    assert.equal(new Set(rows.map((f) => f.RefId)).size, rows.length, 'every record number is its own');
    assert.deepEqual(robot.errs, []);
    await robot.close();
  });
});

describe('a window opened before the other one finished', { skip: skipReason || false }, () => {
  test('training and audits pressed from the out-of-date window: nobody gets a second record', async () => {
    const robot = await openBuild(nowBuild, undefined, { count: 2 });
    const [a, b] = robot.pages;
    await dirOn([a, b]);
    for (const p of [a, b]) await p.evaluate(() => { const S = window.__S(); Object.keys(S.entitlements).forEach((k) => { S.entitlements[k] = k === 'iso27001' || k === 'iso27701'; }); window.App.go('clauses'); });
    // Window a finishes both steps. Window b has not seen any of it.
    await a.evaluate(() => { window.App.assignInductionTraining(); }); await modalPress(a, /^Assign/); await a.waitForTimeout(5000);
    await a.evaluate(() => { window.App.planAuditProgramme(); }); await a.locator('#modalBox.open').waitFor(); await modalPress(a, /^Schedule/); await a.waitForTimeout(3000);
    const nTrain = listRows(robot.T, 'Training').length, nAud = listRows(robot.T, 'Audits').length;
    assert.ok(nTrain > 0 && nAud === 4, 'window a did it: ' + nTrain + ' training, ' + nAud + ' audits');
    // Window b presses the same buttons from its out-of-date copy.
    await b.evaluate(() => { window.App.assignInductionTraining(); });
    await b.waitForTimeout(1500);
    if (await b.locator('#modalBox.open').count()) await modalPress(b, /^Assign/);
    await b.waitForTimeout(5000);
    await b.evaluate(() => { window.App.planAuditProgramme(); });
    await b.waitForTimeout(1500);
    if (await b.locator('#modalBox.open').count()) await modalPress(b, /^Schedule/);
    await b.waitForTimeout(3000);
    const tr = listRows(robot.T, 'Training'), au = listRows(robot.T, 'Audits');
    const tk = tr.map((f) => (f.UserUpn || '') + '|' + (f.CourseId || '')), ak = au.map((f) => (f.Framework || 'iso27001') + '|' + f.Scope);
    assert.equal(new Set(tr.map((f) => f.RefId)).size, tr.length, 'training: every record number is its own');
    assert.equal(new Set(tk).size, tk.length, 'training: nobody has the same course twice (' + tr.length + ' rows, ' + nTrain + ' before)');
    assert.equal(new Set(au.map((f) => f.RefId)).size, au.length, 'audits: every record number is its own');
    assert.equal(new Set(ak).size, ak.length, 'audits: none twice (' + au.length + ' rows, ' + nAud + ' before)');
    await robot.close();
  });
});

describe('going back', { skip: skipReason || false }, () => {
  test('1.313.4 runs every button; 1.312.5 and 1.281.1 read the tenant and change nothing; this build opens it again unchanged', async (t) => {
    if (!oldBase || !midBase) return t.skip('git cannot find 1.281.1 or 1.312.5 here');
    const old = await buildClient();
    const T = old.T; await old.close();
    let r = await openBuild(nowBuild, T);
    const [a] = r.pages;
    await dirOn([a]);
    await a.evaluate(() => { const S = window.__S(); Object.keys(S.entitlements).forEach((k) => { S.entitlements[k] = k === 'iso27001' || k === 'iso42001' || k === 'iso27701'; }); window.App.go('clauses'); });
    await a.evaluate(() => { window.App.assignInductionTraining(); }); await modalPress(a, /^Assign/); await a.waitForTimeout(3000);
    await a.evaluate(() => { window.App.planAuditProgramme(); }); await a.locator('#modalBox.open').waitFor(); await modalPress(a, /^Schedule/); await a.waitForTimeout(2500);
    await a.evaluate(() => { window.App.seedLegalBaseline(); }); await modalPress(a, /^Add/); await a.waitForTimeout(2500);
    await a.evaluate(() => { window._docs = [{ id: 'D-1', name: 'Information Security Policy', version: '1.0' }]; window.App.go('attestations'); window.App.toggleNewCampaign(); });
    await a.evaluate(() => { document.getElementById('campaignDoc').innerHTML = '<option value="D-1">Information Security Policy</option>'; document.getElementById('campaignNotify').checked = false; window.App.launchCampaign(); });
    await a.locator('#modalBox.open').waitFor();
    const ask = await a.locator('#modalBox').innerText();
    assert.match(ask, /2 more already have a request for this version \(1 already acknowledged it\)/, 'one acknowledged and one open in 1.281.1: neither is asked again');
    await a.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Launch' }).click();
    await a.waitForTimeout(2500);
    assert.deepEqual(r.errs, []);
    await r.close();
    const au = listRows(T, 'Audits').filter((f) => f.Framework === 'iso27701');
    assert.equal(au.length, 2, 'two ISO 27701 audits were written');
    const base = snapshot(T);
    const del = watchDeletes(T);
    for (const [label, build] of [['1.312.5', midBase], ['1.281.1', oldBase], ['1.313.4', nowBuild]]) {
      const mark = T.writes.length;
      r = await openBuild(build, T);
      const [p] = r.pages;
      for (const v of ['clauses', 'audits', 'training', 'attestations', 'legal']) await visit(p, v);
      await until(() => false, 1200);
      const rows = await p.evaluate(async () => { const S = await window.SpStore.load(); return { audits: S.audits.map((x) => x.id + '|' + (x.fw || '')).sort(), training: S.training.length, legal: S.legal.length }; });
      assert.equal(rows.audits.length, listRows(T, 'Audits').length, label + ' reads every audit, ISO 27701 ones included');
      assert.equal(rows.training, listRows(T, 'Training').length, label + ' reads every training record');
      const written = T.writes.slice(mark).filter(isRecordWrite);
      assert.deepEqual(written, [], label + ' wrote: ' + JSON.stringify(written).slice(0, 300));
      assert.deepEqual(diff(base, snapshot(T), GROWS), [], label + ' changed a row');
      assert.deepEqual(r.errs, [], label + ' page errors');
      await r.close();
    }
    assert.deepEqual(del.deletes, []);
  });
});
