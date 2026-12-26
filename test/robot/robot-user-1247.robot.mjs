// Checkpoint 1.247.0: the robot user, and what it found.
//
// Every bug MineGuard reported between 4 and 8 Dec 2026 came from the
// way Ekin works: his own browser and an AI agent's browser open on
// Checkpoint at once, clicking fast, sometimes before the data had
// loaded, pasting long findings and accepting every suggestion. Each
// release fixed the bug in front of it. This test does that kind of
// use on every release instead (test/helpers/robot-user.mjs): the
// whole app in three windows on one fake SharePoint tenant, seeded
// with the demo's records, then checks what a client would have seen
// or lost.
//
// What the robot and the write-path review found, fixed here:
// 1. A save refused because another window changed the record first
//    (1.246.0) was still written to the audit log as if it had
//    happened, and the screen kept showing it as saved.
// 2. A delete from an out-of-date window went ahead over the other
//    window's change.
// 3. A risk's status moving with its treatment actions, or an action
//    being deleted or moved off it, changed the risk with no entry
//    against the risk.
// 4. Internal audit results and notes, and three settings (risk
//    appetite, scan reminder, automatic overdue scan), changed with no
//    audit entry.
// 5. Assets, the legal register, the answer library, reviews and audit
//    requests had no "not saved" banner when a save failed.
//
// Replay a robot run: ROBOT_SEED=7 ROBOT_STEPS=400 npm run test:robot
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import CheckpointLib from '../../public/checkpoint/lib.js';
import { startStaticServer } from '../helpers/two-windows.mjs';
import { openRobotWindows, runRobot, inspect, seedFromDemo, MUTATING, ROBOT_SKIP } from '../helpers/robot-user.mjs';

const L = CheckpointLib;
const read = (f) => readFileSync(new URL('../../public/checkpoint/' + f, import.meta.url), 'utf8');
const app = read('app.js'), store = read('store.js');

describe('write guard: a refused save is not an unsaved change', () => {
  const stale = () => { const e = new Error('A.5.3 was changed in another window'); e.userFacing = true; e.staleWindow = true; return e; };
  test('refused: not queued for retry, onRefused told which record', async () => {
    const seen = [];
    const g = L.createWriteGuard({ methods: ['updateControl'], retryDelayMs: 0, onRefused: (e, m, args) => seen.push([m, args[0].id]) });
    const store = g.wrap({ updateControl: async () => { throw stale(); } });
    await assert.rejects(store.updateControl({ id: 'A.5.3' }), /another window/);
    assert.equal(g.count(), 0, 'retrying could never succeed from this window');
    assert.deepEqual(seen, [['updateControl', 'A.5.3']]);
  });
  test('saved: onSaved runs; other failures still queue as before', async () => {
    const saved = [];
    let fail = true;
    const g = L.createWriteGuard({ methods: ['updateRisk'], retryDelayMs: 0, onSaved: (m, args) => saved.push(args[0].id) });
    const store = g.wrap({ updateRisk: async () => { if (fail) { const e = new Error('Graph 503'); e.status = 503; throw e; } } });
    await assert.rejects(store.updateRisk({ id: 'R-001' }));
    assert.equal(g.count(), 1);
    fail = false;
    await g.retryAll();
    assert.equal(g.count(), 0);
    assert.deepEqual(saved, ['R-001']);
  });
  test('without onRefused the old behaviour stands', async () => {
    const g = L.createWriteGuard({ methods: ['updateControl'], retryDelayMs: 0 });
    const store = g.wrap({ updateControl: async () => { throw stale(); } });
    await assert.rejects(store.updateControl({ id: 'A.5.3' }));
    assert.equal(g.count(), 1);
  });
});

describe('in the code', () => {
  test('the audit entry for a refused save is not written, and the window says it is out of date', () => {
    assert.match(app, /function audit\(action, targetType, targetId, before, after\) \{\s*\/\*[\s\S]*?\*\/\s*if \(auditTargetRefused\(targetId\)\)/);
    assert.match(app, /onRefused: function \(e, method, args\) \{ noteRefusedSave\(e, method, args\[0\]\);/);
    assert.match(app, /This window is out of date\.<\/b>/);
    assert.match(app, /reloadStaleWindow: function \(\) \{ location\.reload\(\); \}/);
  });
  test('every register delete checks for a newer change first', () => {
    assert.equal((store.match(/await deleteRow\('/g) || []).length, 7);
    assert.doesNotMatch(store, /lists\.(Risks|Actions|Assets|ProcessingActivities|LegalRegister|Answers|Objectives) \+ '\/items\/' \+ \w+\._sp, \{ method: 'DELETE'/);
    assert.match(store, /Nothing was ' \+ \(verb \|\| 'saved'\)/);
  });
  test('the unsaved banner covers the registers it missed', () => {
    for (const m of ['updateAuditRequest', 'updateReview', 'updateAsset', 'deleteAsset', 'deleteRopa', 'updateLegal', 'deleteLegal', 'updateAnswer', 'deleteAnswer'])
      assert.match(app.slice(app.indexOf('var STORE_WRITE_METHODS'), app.indexOf('var WRITE_GUARD')), new RegExp("'" + m + "'"), m);
  });
  test('internal audit results and notes, and three settings, are logged', () => {
    assert.match(app, /audit\('Audit result recorded', 'Audit', a\.id/);
    assert.match(app, /audit\('Audit result recorded', 'Audit', b\.id/);
    assert.match(app, /audit\('Audit note changed', 'Audit', a\.id/);
    for (const k of ['riskAppetite', 'autoScanOverdue', 'scanCadenceDays']) assert.match(app, new RegExp("audit\\('Setting changed', 'Setting', '" + k + "'"), k);
  });
  test('a risk changed by its actions gets its own entry, after it saves', () => {
    assert.match(app, /noteAfterSave\(r, 'Risk status changed', prev, r\.status \+ ' \(follows its treatment actions\)'\)/);
    assert.match(app, /noteAfterSave\(r, 'Risk treatment changed', id \+ ' linked', id \+ ' removed \(action deleted\)'\)/);
    assert.match(app, /onSaved: function \(method, args\) \{ clearRefusedSave\(method, args\[0\]\); flushAfterSave\(method, args\[0\], true\); \}/);
    assert.match(app, /recomputeRiskStatus\(r, true\);\s*await Store\.updateRisk\(r\);\s*audit\('Risk reopened'/);
  });
  test('the robot knows which buttons write, and leaves the dangerous ones alone', () => {
    assert.ok(MUTATING.length > 100, 'parsed MUTATING_ACTIONS from app.js');
    assert.ok(MUTATING.includes('setSt') && MUTATING.includes('deleteRisk'));
    for (const a of ['signOut', 'resetDemo', 'exportCsv', 'sendDigestNow', 'connectAzure']) assert.match(a, ROBOT_SKIP);
    assert.doesNotMatch('setSt', ROBOT_SKIP);
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let srv = null, browser = null;
if (!skipReason) {
  srv = await startStaticServer();
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });

const closeModal = (p) => p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });

/* The Welcome tour opens 400 ms after the first render, once per person per
   browser, and can cover a dialog the test has just opened (the click then
   finds it detached). These tests are about saving, so mark it as seen. */
const welcomeSeen = async (robot) => { for (const pg of robot.pages) await pg.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).indexOf('cpWelcomeSeen') === 0 ? '1' : g.call(this, k); }; }); };

describe('two windows, in the app itself', { skip: skipReason || false }, () => {
  test('a status change refused in the older window leaves no audit entry and says reload', async () => {
    const robot = await openRobotWindows(browser, srv.baseUrl, { count: 2 });
    await welcomeSeen(robot);
    const [a, b] = robot.pages;
    // One window sets the tenant up first, as in real life; the second
    // opens once it exists (two first-ever loads at once would each
    // create the lists in this fake tenant).
    await robot.open(a); await robot.ready(a);
    await robot.open(b); await robot.ready(b);
    await closeModal(a); await closeModal(b);
    const statusEntries = () => robot.items('AuditLog').filter((e) => e.TargetId === 'iso27001|A.5.3' && /status changed/.test(e.Action));
    const until = async (fn) => { for (let i = 0; i < 400 && !fn(); i++) await new Promise((r) => setTimeout(r, 50)); };
    // Started, not awaited: a dialog opened by anything else on the page
    // (a welcome tip, a what's-new note) would leave the call waiting.
    await a.evaluate(() => { window.App.setSt('iso27001|A.5.3', 'In progress'); });
    // The audit entry is written in the background; wait for it.
    await until(() => statusEntries().length === 1);
    assert.equal(statusEntries().length, 1, 'window A logged its change: ' + JSON.stringify(robot.items('AuditLog').map((e) => [e.Action, e.TargetId])) + ' errors ' + JSON.stringify(a._errors.concat(a._reports)));
    // Window B still thinks A.5.3 is Not started.
    await b.evaluate(() => { window.App.setSt('iso27001|A.5.3', 'Implemented'); });
    await b.locator('#modalBox.open button', { hasText: 'Mark Implemented' }).click();
    await b.locator('#saveFailBanner', { hasText: 'out of date' }).waitFor();
    await new Promise((r) => setTimeout(r, 500));
    const row = robot.items('Controls').find((f) => f.Code === 'A.5.3' && (f.Framework || 'iso27001') === 'iso27001');
    assert.equal(row.Status, 'In progress', 'SharePoint keeps window A\'s change');
    const entries = statusEntries();
    assert.deepEqual(entries.map((e) => e.After), ['In progress'], 'only the save that happened is logged');
    const banner = await b.locator('#saveFailBanner').innerText();
    assert.match(banner, /This window is out of date\..*another window.*Nothing was saved/s);
    assert.match(banner, /Reload now/);
    assert.deepEqual(a._errors.concat(b._errors), []);
    await robot.close();
  });

  test('an older window cannot delete a record another window has just changed', async () => {
    const robot = await openRobotWindows(browser, srv.baseUrl, { count: 2 });
    await welcomeSeen(robot);
    const [a, b] = robot.pages;
    await robot.open(a); await robot.ready(a);
    await seedFromDemo(a);
    await robot.open(a); await robot.open(b);
    await robot.ready(a); await robot.ready(b);
    // B reads the objectives, then A changes one: B's copy is now out of date.
    const outcome = await b.evaluate(async () => {
      window.__S = await window.SpStore.load(); return window.__S.objectives[0].id;
    });
    await a.evaluate(async () => { const S = await window.SpStore.load(); const o = S.objectives[0]; o.status = 'At risk'; await window.SpStore.updateObjective(o); });
    const del = await b.evaluate(async () => {
      try { await window.SpStore.deleteObjective(window.__S.objectives[0]); return 'deleted'; } catch (e) { return e.staleWindow ? 'refused: ' + e.message : 'error: ' + e.message; }
    });
    assert.match(del, /^refused: .*changed in another window.*Nothing was deleted/);
    assert.ok(robot.items('Objectives').some((f) => f.RefId === outcome && f.Status === 'At risk'));
    await robot.close();
  });

  test('deleting an action records the change on its risk too', async () => {
    const robot = await openRobotWindows(browser, srv.baseUrl, { count: 1 });
    await welcomeSeen(robot);
    const [a] = robot.pages;
    await robot.open(a); await robot.ready(a); await seedFromDemo(a); await robot.open(a); await robot.ready(a); await closeModal(a);
    const linked = robot.items('Actions').find((f) => f.RiskRef && robot.items('Risks').some((r) => r.RefId === f.RiskRef && String(r.ActionRefs || '').includes(f.RefId)));
    assert.ok(linked, 'the demo has an action treating a risk');
    await a.evaluate((id) => { window.App.deleteAction(id); }, linked.RefId);
    await a.locator('#modalBox.open button', { hasText: 'Delete' }).click();
    for (let i = 0; i < 100 && !(robot.items('AuditLog').some((e) => e.Action === 'Risk treatment changed') && robot.items('AuditLog').some((e) => e.Action === 'Action deleted')); i++) await a.waitForTimeout(50);
    const log = robot.items('AuditLog');
    assert.ok(log.some((e) => e.Action === 'Action deleted' && e.TargetId === linked.RefId));
    assert.ok(log.some((e) => e.Action === 'Risk treatment changed' && e.TargetId === linked.RiskRef && /removed \(action deleted\)/.test(e.After)), 'the risk has its own entry');
    await robot.close();
  });
});

describe('the robot user', { skip: skipReason || false, timeout: 600000 }, () => {
  const seeds = process.env.ROBOT_SEED ? [Number(process.env.ROBOT_SEED)] : [6, 10];
  for (const seed of seeds) {
    test('three windows, ' + (process.env.ROBOT_STEPS || 150) + ' fast steps (seed ' + seed + '): nothing lost, nothing unlogged, no errors', async () => {
      const robot = await openRobotWindows(browser, srv.baseUrl, { count: 3 });
      const trail = await runRobot(robot, { seed, steps: Number(process.env.ROBOT_STEPS || 150) });
      const res = inspect(robot);
      const tasks = trail.filter((t) => / task App\./.test(t)).length;
      const show = (k) => k + ':\n  ' + res[k].map((x) => typeof x === 'string' ? x : JSON.stringify(x)).join('\n  ') + '\n\nLast steps:\n  ' + trail.slice(-25).join('\n  ');
      assert.ok(tasks >= 15, 'the robot did real work (' + tasks + ' tasks)');
      assert.ok(robot.items('AuditLog').length > 0, 'something was saved and logged');
      assert.deepEqual(res.errors, [], show('errors'));
      assert.deepEqual(res.duplicates, [], show('duplicates'));
      assert.deepEqual([...new Set(res.problems)], [], show('problems'));
      assert.deepEqual(res.unlogged, [], show('unlogged'));
      assert.deepEqual(res.phantom, [], show('phantom'));
      assert.deepEqual(res.wiped, [], show('wiped'));
      assert.deepEqual(res.unauditedSaves, [], show('unauditedSaves'));
      await robot.close();
    });
  }
});
