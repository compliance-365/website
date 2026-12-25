// 1.307.2: a number is never handed out twice.
//
// Before, the next number was the highest one still held, so deleting the
// newest record (ACT-011) meant the next action was called ACT-011 as well,
// and the audit log held lines about two different actions under one ID
// (found on Matt's tenant, 24 Dec 2026). Seven registers could be deleted
// from: risks, actions, assets, records of processing, legal requirements,
// the answer library and objectives. All of them number through the same
// floor, so one fix covers them.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import CheckpointLib from '../public/checkpoint/lib.js';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows, seedFromDemo } from './helpers/robot-user.mjs';

const L = CheckpointLib;

describe('retired numbers (pure logic)', () => {
  test('the audit log, progress rows and the retired notes all raise the floor', () => {
    const f = L.retiredIdFloors(
      [{ targetId: 'ACT-011' }, { targetId: 'R-007' }, { targetId: 'iso27001|A.5.3' }, { targetId: '' }, null],
      [{ action: 'ACT-014' }, { action: '' }],
      { 'idRetired:VEN-009': '1', 'idRetired:bad': '1', riskAppetite: 'x', 'idRetired:ACT-002': '1' },
      { 'ACT-': 3 });
    assert.deepEqual(f, { 'ACT-': 14, 'R-': 7, 'VEN-': 9 });
  });
  test('missing or odd input changes nothing and does not throw', () => {
    assert.deepEqual(L.retiredIdFloors([], [], undefined, {}), {});
    assert.deepEqual(L.retiredIdFloors(null, null, null, { 'R-': 2 }), { 'R-': 2 });
    assert.deepEqual(L.retiredIdFloors(null, null, ['idRetired:INC-0004'], {}), { 'INC-': 4 });
  });
  test('the note for a number is one setting per number, keeping its width', () => {
    assert.equal(L.retiredKey('ACT-011'), 'idRetired:ACT-011');
    assert.equal(L.retiredKey('INC-0004'), 'idRetired:INC-0004');
    assert.equal(L.retiredKey('not an id'), null);
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let browser = null, srv = null;
if (!skipReason) {
  srv = await startStaticServer();
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });

const until = async (fn, ms) => { for (let i = 0; i < (ms || 8000) / 50 && !(await fn()); i++) await new Promise((r) => setTimeout(r, 50)); };
const closeModal = (p) => p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
const ids = (robot, name) => robot.items(name).map((f) => f.RefId).filter(Boolean);
const num = (id) => parseInt(String(id).replace(/\D/g, ''), 10);
const highest = (list) => list.slice().sort((a, b) => num(a) - num(b)).pop();

async function setup(count) {
  const robot = await openRobotWindows(browser, srv.baseUrl, { count: count || 1 });
  /* The Welcome tour opens 400 ms after a window's first full render (maybeWelcome), which can be after a test has
     closed its dialogs and then it blocks the next click. These tests are not about the tour: every window here
     is one that has already seen it. */
  for (const pg of robot.pages) await pg.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).indexOf('cpWelcomeSeen') === 0 ? '1' : g.call(this, k); }; });
  const [a] = robot.pages;
  await robot.open(a); await robot.ready(a); await seedFromDemo(a);
  await robot.open(a); await robot.ready(a); await closeModal(a);
  return robot;
}
async function confirmDelete(page, fn, arg) {
  await page.evaluate(([f, x]) => { window.App[f](x); }, [fn, arg]);
  await page.locator('#modalBox.open').waitFor();
  await page.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Delete' }).click();
}
/* A new action through the real "Add action" panel. Returns its ID. */
async function addAction(robot, page, title) {
  await page.evaluate(() => { window.App.go('actions'); });
  await page.waitForSelector('#actRows tr[data-id]');
  const before = ids(robot, 'Actions');
  /* A dialog still open would block the click: say which one, rather than time out. */
  const blocked = await page.waitForFunction(() => !document.getElementById('modalOverlay').classList.contains('open'), null, { timeout: 5000 }).then(() => '', () => page.evaluate(() => document.getElementById('modalBox').innerText.slice(0, 300)));
  if (blocked) throw new Error('a dialog is open and blocks the Add action button: ' + blocked);
  await page.click('#v-actions button[data-action="App.toggleAddAction"]:visible');
  await page.fill('#naTitle', title);
  await page.fill('#naOwner', 'Sam Okafor');
  await page.fill('#naDue', '2027-03-01');
  await page.click('#addActionPanel button[data-action="App.addManualAction"]');
  await until(() => ids(robot, 'Actions').length > before.length);
  return ids(robot, 'Actions').filter((i) => !before.includes(i))[0];
}
const retire = (robot) => {
  /* The three places a deleted number is remembered. */
  return {
    audit: () => { const L2 = robot.list('AuditLog'); Object.keys(L2.items).forEach((k) => { delete L2.items[k]; }); },
    note: () => { const S2 = robot.list('Settings'); Object.values(S2.items).filter((i) => /^idRetired:/.test(i.fields.SettingKey)).forEach((i) => { delete S2.items[i.id]; }); },
    updates: () => { const U = robot.list('ActionUpdates'); Object.keys(U.items).forEach((k) => { delete U.items[k]; }); }
  };
};

describe('a deleted action\'s number is not handed out again', { skip: skipReason || false }, () => {
  test('delete the newest action, add another: it gets the next number, in the same window and after a reload', async () => {
    const robot = await setup();
    const [a] = robot.pages;
    const top = highest(ids(robot, 'Actions'));
    const keepOthers = ids(robot, 'Actions').filter((i) => i !== top).sort();
    await confirmDelete(a, 'deleteAction', top);
    await until(() => !ids(robot, 'Actions').includes(top));
    // A window that opens straight after the delete, as after a reload, before anything else is added.
    await robot.open(a); await robot.ready(a); await closeModal(a);
    const first = await addAction(robot, a, 'Added after the delete');
    assert.equal(num(first), num(top) + 1, top + ' deleted, so the next is ' + (num(top) + 1) + ', not ' + top + ' (got ' + first + ')');
    const second = await addAction(robot, a, 'Added after a reload');
    assert.equal(num(second), num(first) + 1);
    assert.deepEqual(ids(robot, 'Actions').filter((i) => keepOthers.includes(i)).sort(), keepOthers, 'no other action changed number');
    const all = ids(robot, 'Actions'); assert.equal(new Set(all).size, all.length, 'no duplicate IDs');
    assert.deepEqual(a._errors, []);
    await robot.close();
  });

  for (const [source, wipe] of [['the retired note alone', ['audit', 'updates']], ['the audit log alone', ['note', 'updates']], ['an action\'s progress rows alone', ['note', 'audit']]]) {
    test('each record of a number is enough on its own: ' + source, async () => {
      const robot = await setup();
      const [a] = robot.pages;
      // Give the highest action a progress row, as a real one has.
      const top = highest(ids(robot, 'Actions'));
      await a.evaluate(async (id) => { await window.SpStore.addActionUpdate({ id: 'UPD-0900', action: id, date: '2026-12-01', note: 'Half done', evidenceUrl: '', status: 'In progress', author: 'Matt' }); }, top);
      await confirmDelete(a, 'deleteAction', top);
      await until(() => !ids(robot, 'Actions').includes(top));
      await until(() => robot.items('AuditLog').some((e) => e.TargetId === top));
      await until(() => robot.items('Settings').some((s) => s.SettingKey === 'idRetired:' + top));
      const r = retire(robot); wipe.forEach((w) => r[w]());
      await robot.open(a); await robot.ready(a); await closeModal(a);
      const fresh = await addAction(robot, a, 'After wiping the other records');
      assert.ok(num(fresh) > num(top), fresh + ' must come after ' + top);
      await robot.close();
    });
  }

  test('the progress rows of a deleted action stay, and never show under a new action', async () => {
    const robot = await setup();
    const [a] = robot.pages;
    const top = highest(ids(robot, 'Actions'));
    await a.evaluate(async (id) => { await window.SpStore.addActionUpdate({ id: 'UPD-0901', action: id, date: '2026-12-01', note: 'History of the old one', evidenceUrl: '', status: 'In progress', author: 'Matt' }); }, top);
    await confirmDelete(a, 'deleteAction', top);
    await until(() => !ids(robot, 'Actions').includes(top));
    const rowsBefore = robot.items('ActionUpdates').filter((u) => u.ActionRef === top);
    assert.equal(rowsBefore.length, 1, 'the history row is kept');
    await robot.open(a); await robot.ready(a); await closeModal(a);
    const fresh = await addAction(robot, a, 'A different action');
    assert.notEqual(fresh, top);
    await a.locator('#actFilters [data-id="All"]').click();
    const rowText = await a.locator('#actRows tr[data-id="' + fresh + '"]').innerText();
    assert.ok(!/update/.test(rowText), 'the new action shows no progress updates: ' + rowText.slice(0, 80));
    const mine = await a.evaluate(async (id) => (await window.SpStore.load()).actionUpdates.filter((u) => u.action === id).length, fresh);
    assert.equal(mine, 0, 'no progress row points at the new action');
    assert.equal(robot.items('ActionUpdates').filter((u) => u.ActionRef === top).length, 1, 'the history row is still there');
    await robot.close();
  });

  test('two windows: a window open before the delete, and one opened after, both carry on past it', async () => {
    const robot = await setup(2);
    const [a, b] = robot.pages;
    await robot.open(b); await robot.ready(b); await closeModal(b);
    const top = highest(ids(robot, 'Actions'));
    await confirmDelete(a, 'deleteAction', top);
    await until(() => !ids(robot, 'Actions').includes(top));
    const fromStale = await addAction(robot, b, 'Added in the older window');
    assert.ok(num(fromStale) > num(top), 'the older window did not reuse ' + top + ' (' + fromStale + ')');
    const fromA = await addAction(robot, a, 'Added in the window that deleted');
    assert.ok(num(fromA) > num(fromStale) || num(fromA) !== num(fromStale), 'no two actions share a number');
    const all = ids(robot, 'Actions'); assert.equal(new Set(all).size, all.length, 'no duplicate IDs');
    assert.deepEqual(a._errors.concat(b._errors), []);
    await robot.close();
  });
});

describe('two deletes at the same moment', { skip: skipReason || false }, () => {
  test('two windows delete the two newest actions together: each number is noted', async () => {
    const robot = await setup(2);
    const [a, b] = robot.pages;
    await robot.open(b); await robot.ready(b); await closeModal(b);
    const sorted = ids(robot, 'Actions').sort((x, y) => num(x) - num(y));
    const [top, second] = [sorted[sorted.length - 1], sorted[sorted.length - 2]];
    await a.evaluate(([f, x]) => { window.App[f](x); }, ['deleteAction', top]);
    await b.evaluate(([f, x]) => { window.App[f](x); }, ['deleteAction', second]);
    /* Wait for each window's own confirm box (its title names the action), not just any open
       box: a slow window can still be showing something else when the other is ready. */
    await a.locator('#modalBox.open h3', { hasText: 'Delete ' + top + '?' }).waitFor();
    await b.locator('#modalBox.open h3', { hasText: 'Delete ' + second + '?' }).waitFor();
    await Promise.all([
      a.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Delete' }).click(),
      b.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Delete' }).click()
    ]);
    await until(() => !ids(robot, 'Actions').includes(top) && !ids(robot, 'Actions').includes(second));
    await until(() => false, 800);
    retire(robot).audit();
    /* Each number has its own note, so neither window can overwrite the other's. */
    const keys = robot.items('Settings').map((x) => x.SettingKey).filter((k) => /^idRetired:/.test(k)).sort();
    assert.deepEqual(keys, ['idRetired:' + second, 'idRetired:' + top].sort(), 'one note for each deleted number');
    await robot.open(a); await robot.ready(a); await closeModal(a);
    const made = await addAction(robot, a, 'After two deletes');
    assert.ok(num(made) > num(top), made + ' must come after ' + top + '; floor ' + await a.evaluate(() => window.SpStore.idFloor('ACT-')));
    await robot.close();
  });
});

describe('the other registers you can delete from behave the same', { skip: skipReason || false }, () => {
  const cases = [
    ['risks', 'Risks', 'R-', 'deleteRisk'], ['assets', 'Assets', 'AST-', 'deleteAsset'], ['legal', 'LegalRegister', 'LEG-', 'deleteLegal'],
    ['objectives', 'Objectives', 'OBJ-', 'deleteObjective']
  ];
  for (const [key, list, prefix, del] of cases) {
    test(list + ': after the highest ' + prefix + ' number is deleted, a window opened later counts it', async () => {
      const robot = await setup();
      const [a] = robot.pages;
      const have = ids(robot, list).filter((i) => i.startsWith(prefix));
      assert.ok(have.length, 'the seeded tenant holds some ' + list);
      const top = highest(have);
      await a.evaluate(async ([key, del, id]) => { const S = await window.SpStore.load(); const rec = S[key].find((x) => x.id === id); await window.SpStore[del](rec); }, [key, del, top]);
      await until(() => !ids(robot, list).includes(top));
      await robot.open(a); await robot.ready(a); await closeModal(a);
      const floor = await a.evaluate((p) => window.SpStore.idFloor(p), prefix);
      assert.ok(floor >= num(top), list + ': floor ' + floor + ' must count deleted ' + top);
      await robot.close();
    });
  }
});

describe('the demo keeps the same rule', { skip: skipReason || false }, () => {
  test('delete the newest action, add another: a new number', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    await page.goto(srv.baseUrl + '/checkpoint/index.html?demo=1&view=actions', { waitUntil: 'networkidle' });
    await page.waitForSelector('#actRows tr[data-id]');
    const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('checkpoint-demo-v8')));
    const top = highest((await state()).actions.map((x) => x.id));
    await confirmDelete(page, 'deleteAction', top);
    await page.waitForFunction((id) => !JSON.parse(localStorage.getItem('checkpoint-demo-v8')).actions.some((a) => a.id === id), top);
    await page.click('#v-actions button[data-action="App.toggleAddAction"]:visible');
    await page.fill('#naTitle', 'Added in the demo after a delete');
    await page.fill('#naOwner', 'Zed'); await page.fill('#naDue', '2027-02-01');
    await page.click('#addActionPanel button[data-action="App.addManualAction"]');
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('checkpoint-demo-v8')).actions.some((a) => /after a delete/.test(a.title)));
    const made = (await state()).actions.find((a) => /after a delete/.test(a.title));
    assert.equal(num(made.id), num(top) + 1);
    await ctx.close();
  });
});
