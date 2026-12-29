// Actions register safety (1.307.1): no action is ever lost, changed or
// deleted by anything but a clear, confirmed press.
//
// Matt, 24 Dec 2026: "no data is deleted or lost, this is my reputation on
// the line". These tests run the whole app against a fake SharePoint
// (test/helpers/robot-user.mjs) and compare every field of every action as
// SharePoint holds it:
//   1. Upgrade: a register written by live 1.281.1, by 1.307.0 and by 1.309.1 is opened
//      in this build. Nothing is written just by opening it, and every
//      field reads the same.
//   2. One edit changes one field of one action and nothing else.
//   3. Failures: a refused save, a lost connection, an expired sign-in, a
//      lost reply, a page closed mid-save, two windows. The person is told,
//      and nothing is lost silently.
//   4. Going back: the older builds read what this build saved.
//   5. Delete happens only on a confirmed press; reopen, complete, filters,
//      grouping and bulk changes never send a DELETE.
// The two older builds are built from git (git archive). Where git cannot
// find them (a shallow clone), those tests are skipped and say so.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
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
/* Older builds, from git. */
const OLD = { '1.281.1': 'ac87ab1a', '1.307.0': 'fb4af87b', '1.309.1': '006c173a' };
const oldBase = {};
if (!skipReason) {
  for (const [ver, ref] of Object.entries(OLD)) {
    try {
      const dir = mkdtempSync(join(tmpdir(), 'cp-' + ver + '-')); dirs.push(dir);
      execFileSync('sh', ['-c', 'git archive ' + ref + ' public | tar -x -C ' + dir], { stdio: 'pipe' });
      oldBase[ver] = await serve(join(dir, 'public'));
    } catch (e) { oldBase[ver] = null; }
  }
}
after(async () => {
  if (browser) await browser.close();
  servers.forEach((s) => s.server.close());
  dirs.forEach((d) => rmSync(d, { recursive: true, force: true }));
});

const until = async (fn, ms) => { for (let i = 0; i < (ms || 8000) / 50 && !(await fn()); i++) await new Promise((r) => setTimeout(r, 50)); };
const closeModal = (p) => p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
const clone = (x) => JSON.parse(JSON.stringify(x));
/* Every action row as SharePoint holds it, by RefId. */
const rows = (robot, name) => Object.fromEntries(robot.items(name || 'Actions').map((f) => [f.RefId || f.Title, clone(f)]));
/* Counts every DELETE the page sends. */
function watchDeletes(T) {
  const seen = { deletes: [], real: T.route };
  T.route = (method, url, body) => { if (method === 'DELETE') seen.deletes.push(url); return seen.real(method, url, body); };
  return seen;
}
function diffRows(before, after) {
  const out = [];
  for (const id of new Set(Object.keys(before).concat(Object.keys(after)))) {
    if (!before[id]) { out.push(id + ' appeared'); continue; }
    if (!after[id]) { out.push(id + ' is gone'); continue; }
    for (const k of new Set(Object.keys(before[id]).concat(Object.keys(after[id])))) {
      if (JSON.stringify(before[id][k]) !== JSON.stringify(after[id][k])) out.push(id + '.' + k + ': ' + JSON.stringify(before[id][k]) + ' -> ' + JSON.stringify(after[id][k]));
    }
  }
  return out;
}
const loadedActions = (page) => page.evaluate(async () => (await window.SpStore.load()).actions.map((a) => { const c = JSON.parse(JSON.stringify(a)); delete c._sp; return c; }));

/* A register as a real client has it: long and odd titles, missing owner
   and date, links to risks, a finding and a supplier, completed, overdue
   and cancelled items, evidence links and a corrective-action record. */
const LONG = 'Review every supplier contract for security, privacy and breach-notification clauses, record the outcome against each supplier, and report exceptions to the ISMS manager ' + 'and top management. '.repeat(3);
const REGISTER = [
  { id: 'ACT-101', title: LONG.slice(0, 250), risk: 'R-001', control: 'A.5.19', pr: 'High', owner: 'Alexandria Montgomery-Van Der Westhuizen', due: '2027-02-01', status: 'Open', src: 'Supplier review VEN-003', type: 'Action', ownerEmail: 'alexandria@contoso.com' },
  { id: 'ACT-102', title: 'Quotes "quoted", it\'s <b>bold</b> & é — dash', risk: 'R-002', control: 'A.8.13', pr: 'Medium', owner: 'Matt Nicholas', due: '2026-11-30', status: 'In progress', src: 'Audit finding AF-12', type: 'Non-conformity (Minor)', correction: 'Restored from backup', rootCause: 'No restore test' },
  { id: 'ACT-103', title: 'Completed with evidence', risk: 'R-001', control: 'A.5.1', pr: 'Low', owner: 'Sam Okafor', due: '2026-10-01', status: 'Done', src: 'Gap analysis', type: 'Action', evidence: 'Policy approved', evidenceUrl: 'https://contoso.sharepoint.com/evidence.pdf' },
  { id: 'ACT-104', title: 'No owner, no date, no risk', risk: '', control: '', pr: 'Critical', owner: '', due: '', status: 'Open', src: '', type: 'Action' },
  { id: 'ACT-105', title: 'Cancelled item', risk: '', control: 'A.5.9', pr: 'Low', owner: 'Kim Patel', due: '2026-09-15', status: 'Cancelled', src: 'Incident INC-0002', type: 'Action' },
  { id: 'ACT-106', title: 'Overdue and owned by two names', risk: 'R-002', control: 'A.6.3', pr: 'High', owner: 'Kim Patel / Sam Okafor', due: '2026-06-30', status: 'Open', src: 'Posture scan', type: 'Action' }
];
/* Rows as an older build or SharePoint itself can hold them. */
const LEGACY = [
  { RefId: 'ACT-107', Title: 'Old status word and ISO date', Status: 'Closed', DueDate: '2026-11-30T00:00:00Z', Owner: 'Kim Patel', Priority: 'Medium' },
  { RefId: 'ACT-108', Title: 'Only a title and an ID', Status: '', Priority: '' }
];

async function buildClient(ver) {
  const robot = await openRobotWindows(browser, oldBase[ver], { count: 1 });
  const [a] = robot.pages;
  await robot.open(a); await robot.ready(a);
  await seedFromDemo(a);
  await a.evaluate(async (reg) => { const S = await window.SpStore.load(); for (const x of reg) await window.SpStore.addAction(Object.assign({ pr: 'Medium', owner: '', due: '', status: 'Open', src: '', type: 'Action', control: '', risk: '' }, x)); }, REGISTER);
  await a.evaluate(async () => {
    await window.SpStore.addActionUpdate({ id: 'UPD-901', action: 'ACT-102', date: '2026-12-01', note: 'Half done', evidenceUrl: '', status: 'In progress', author: 'Matt Nicholas' });
    await window.SpStore.addActionUpdate({ id: 'UPD-902', action: 'ACT-103', date: '2026-10-01', note: 'Finished', evidenceUrl: 'https://contoso.sharepoint.com/evidence.pdf', status: 'Done', author: 'Sam Okafor' });
  });
  LEGACY.forEach((f, i) => { const L = robot.list('Actions'); const id = String(9000 + i); L.items[id] = { id, createdDateTime: '2026-01-01T00:00:00Z', fields: Object.assign({ id }, f) }; robot.T.saveVersion(L.items[id]); });
  return robot;
}
const openRegister = async (robot, page) => {
  await robot.open(page); await robot.ready(page); await closeModal(page);
  await page.evaluate(() => { window.App.go('actions'); });
  await page.waitForSelector('#actRows tr[data-id]');
  /* A "what's new" or welcome dialog can open late, after the first close. */
  for (let i = 0; i < 6; i++) {
    await closeModal(page);
    try { await page.locator('#actFilters [data-id="All"]').click({ timeout: 4000 }); break; } catch (e) { if (i === 5) throw e; }
  }
};

for (const ver of Object.keys(OLD)) {
  describe('Actions register: a client built on ' + ver + ' opens in this build', { skip: skipReason || false }, () => {
    test('nothing is written by opening it, every field reads the same, then one edit changes one field only', async (t) => {
      if (!oldBase[ver]) return t.skip('git cannot find ' + OLD[ver] + ' here');
      const old = await buildClient(ver);
      const before = { actions: rows(old), updates: rows(old, 'ActionUpdates'), risks: rows(old, 'Risks') };
      assert.ok(Object.keys(before.actions).length >= REGISTER.length + LEGACY.length, 'the register was built: ' + Object.keys(before.actions).length + ' actions');
      const oldRead = await loadedActions(old.pages[0]);
      const T = old.T;
      await old.close();
      const del = watchDeletes(T);
      const mark = T.writes.length;
      const robot = await openRobotWindows(browser, nowBuild, { count: 1, tenant: T });
      const [a] = robot.pages;
      await openRegister(robot, a);
      await until(() => false, 1500);
      const opened = T.writes.slice(mark).filter((w) => /Actions|ActionUpdates|Risks/.test(w.list));
      assert.deepEqual(opened, [], 'opening the register wrote to SharePoint: ' + JSON.stringify(opened).slice(0, 400));
      assert.deepEqual(del.deletes, []);
      assert.deepEqual(diffRows(before.actions, rows(robot)), [], 'every action field is unchanged');
      assert.deepEqual(diffRows(before.updates, rows(robot, 'ActionUpdates')), []);
      assert.deepEqual(diffRows(before.risks, rows(robot, 'Risks')), []);
      const newRead = await loadedActions(a);
      assert.deepEqual(newRead, oldRead, 'this build reads every action exactly as ' + ver + ' did');
      const shown = await a.locator('#actRows tr[data-id]').evaluateAll((els) => els.map((e) => e.dataset.id));
      assert.equal(shown.length, Object.keys(before.actions).length, 'every action is on the screen: ' + shown.length);
      // One field of one action.
      const snap = rows(robot);
      const m2 = T.writes.length;
      const own = a.locator('#actRows tr[data-id="ACT-102"] input[aria-label="Owner of ACT-102"]');
      await own.fill('Someone Else'); await own.press('Tab');
      await until(() => rows(robot)['ACT-102'].Owner === 'Someone Else');
      await until(() => false, 600);
      assert.deepEqual(diffRows(snap, rows(robot)), ['ACT-102.Owner: "Matt Nicholas" -> "Someone Else"']);
      const sent = T.writes.slice(m2).filter((w) => w.list.endsWith('Actions'));
      assert.deepEqual(sent.map((w) => w.body), [{ Owner: 'Someone Else' }], 'only the changed field was sent');
      // Complete, with the dialog.
      const snap2 = rows(robot);
      await a.evaluate(() => { window.App.complete('ACT-104'); });
      await a.locator('#modalBox.open').waitFor();
      /* 1.313.0: an action cannot be completed blank. */
      await a.locator('#modalBox textarea').fill('Checked and done');
      await a.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Complete' }).click();
      await until(() => rows(robot)['ACT-104'].Status === 'Done');
      const d2 = diffRows(snap2, rows(robot));
      assert.ok(d2.length >= 1 && d2.every((x) => x.startsWith('ACT-104.')), 'only ACT-104 changed: ' + d2.join('; '));
      assert.deepEqual(del.deletes, [], 'nothing was deleted');
      // Reopen with the button: one field, one audit entry, nothing deleted.
      const snapR = rows(robot);
      await a.locator('#actRows tr[data-id="ACT-104"] button[data-action="App.reopenAction"]').click();
      await until(() => rows(robot)['ACT-104'].Status === 'Open');
      assert.deepEqual(diffRows(snapR, rows(robot)), ['ACT-104.Status: "Done" -> "Open"']);
      const reopenedRows = () => robot.items('AuditLog').filter((e) => e.TargetId === 'ACT-104' && e.Action === 'Action updated');
      await until(() => reopenedRows().length > 0);
      const reopened = reopenedRows();
      assert.equal(reopened.length, 1, 'one audit line for the reopen: ' + JSON.stringify(robot.items('AuditLog').slice(-4).map((e) => [e.Action, e.TargetId, e.After])));
      assert.match(reopened[0].After, /^Open/);
      assert.deepEqual(del.deletes, []);
      // Delete: cancel first (nothing happens), then confirm.
      const snap3 = rows(robot);
      await a.evaluate(() => { window.App.deleteAction('ACT-105'); });
      await a.locator('#modalBox.open').waitFor();
      await a.locator('#modalBox .m-btns .btn.ghost').first().click();
      await until(() => false, 500);
      assert.deepEqual(diffRows(snap3, rows(robot)), [], 'cancelling a delete deletes nothing');
      assert.deepEqual(del.deletes, []);
      await a.evaluate(() => { window.App.deleteAction('ACT-105'); });
      await a.locator('#modalBox.open').waitFor();
      await a.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Delete' }).click();
      await until(() => !rows(robot)['ACT-105']);
      assert.deepEqual(diffRows(snap3, rows(robot)), ['ACT-105 is gone'], 'exactly the confirmed action went');
      assert.equal(del.deletes.length, 1);
      // The deleted action's progress rows stay as history.
      const upd = diffRows(before.updates, rows(robot, 'ActionUpdates'));
      assert.deepEqual(upd.map((x) => x.replace(/^UPD-\d+/, 'UPD')), ['UPD appeared'], 'the only change to progress history is the one entry for the completed action; no row was removed');
      assert.deepEqual(a._errors, []);
      // Going back: the older build reads what this build saved.
      const mid = rows(robot); const nowRead = await loadedActions(a);
      await robot.close();
      const back = await openRobotWindows(browser, oldBase[ver], { count: 1, tenant: T });
      await back.open(back.pages[0]); await back.ready(back.pages[0]);
      const backRead = await loadedActions(back.pages[0]);
      assert.deepEqual(backRead, nowRead, ver + ' reads this build\'s saved register exactly as this build does');
      assert.deepEqual(diffRows(mid, rows(back)), [], 'opening it in ' + ver + ' changes nothing');
      await back.close();
    });
  });
}

describe('Actions register: filters, grouping, sorting, bulk changes, reopen and complete never delete', { skip: skipReason || false }, () => {
  test('a long click-through sends no DELETE and loses no action', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 1 });
    const [a] = robot.pages;
    await robot.open(a); await robot.ready(a); await seedFromDemo(a);
    await openRegister(robot, a);
    const del = watchDeletes(robot.T);
    const ids = Object.keys(rows(robot));
    for (const f of ['Overdue', 'Done', 'Cancelled', 'Open', 'All']) { await a.locator('#actFilters [data-id="' + f + '"]').click(); await until(() => false, 100); }
    for (const g of ['Owner', 'Risk', 'None']) { await a.locator('#actGroupBy [data-id="' + g + '"], #actGroupBy [data-id="' + g.toLowerCase() + '"]').first().click().catch(() => {}); }
    await a.locator('#actRows input.act-sel').nth(0).check(); await a.locator('#actRows input.act-sel').nth(1).check();
    await a.locator('#actBulkBar select').nth(1).selectOption('Low').catch(() => {});
    await until(() => false, 800);
    assert.deepEqual(del.deletes, []);
    assert.deepEqual(Object.keys(rows(robot)).sort(), ids.sort(), 'the same actions are still there');
    assert.deepEqual(a._errors, []);
    await robot.close();
  });
});

describe('Actions register: failures', { skip: skipReason || false }, () => {
  /* Makes the fake SharePoint fail on writes to the Actions list. */
  function faulty(robot, mode) {
    const real = robot.T.route; const id = robot.list('Actions').id; const state = { mode, hits: 0, real };
    robot.T.route = (method, url, body) => {
      const writes = method === 'PATCH' || method === 'POST' || method === 'DELETE';
      if (state.mode && writes && url.includes('/lists/' + id + '/items')) {
        state.hits++;
        if (state.mode === '503') { const e = new Error('503'); e.status = 503; throw e; }
        if (state.mode === '401') { const e = new Error('401'); e.status = 401; throw e; }
        if (state.mode === 'lostReply') { real(method, url, body); const e = new Error('503'); e.status = 503; throw e; }
      }
      return real(method, url, body);
    };
    return state;
  }
  async function fresh() {
    const robot = await openRobotWindows(browser, nowBuild, { count: 2 });
    const [a, b] = robot.pages;
    await robot.open(a); await robot.ready(a); await seedFromDemo(a);
    await openRegister(robot, a);
    return { robot, a, b };
  }
  const setOwner = async (page, id, v) => { const o = page.locator('#actRows tr[data-id="' + id + '"] input[aria-label="Owner of ' + id + '"]'); await o.fill(v); await o.press('Tab'); };

  for (const mode of ['503', '401']) {
    test('a ' + (mode === '503' ? 'failed connection' : 'refused (expired sign-in)') + ' save: the person is told, SharePoint is unchanged, and Retry saves it', async () => {
      const { robot, a } = await fresh();
      const before = rows(robot);
      const f = faulty(robot, mode);
      await setOwner(a, 'ACT-001', 'Typed While Offline');
      await a.locator('#saveFailBanner').waitFor({ state: 'visible', timeout: 15000 });
      assert.match(await a.locator('#saveFailBanner').innerText(), /not saved to SharePoint/);
      assert.deepEqual(diffRows(before, rows(robot)), [], 'nothing reached SharePoint');
      f.mode = null;
      await a.locator('#saveFailBanner button[data-action="App.retryUnsaved"]').click();
      await until(() => rows(robot)['ACT-001'].Owner === 'Typed While Offline', 10000);
      assert.deepEqual(diffRows(before, rows(robot)), ['ACT-001.Owner: ' + JSON.stringify(before['ACT-001'].Owner) + ' -> "Typed While Offline"']);
      await robot.close();
    });
  }

  test('a save that landed but whose reply was lost is not duplicated or lost on retry', async () => {
    const { robot, a } = await fresh();
    const before = rows(robot);
    const f = faulty(robot, 'lostReply');
    await setOwner(a, 'ACT-002', 'Lost Reply Owner');
    await a.locator('#saveFailBanner').waitFor({ state: 'visible', timeout: 15000 });
    f.mode = null;
    await a.locator('#saveFailBanner button[data-action="App.retryUnsaved"]').click();
    await until(async () => (await a.locator('#saveFailBanner').isHidden()), 10000);
    const after = rows(robot);
    assert.deepEqual(diffRows(before, after), ['ACT-002.Owner: ' + JSON.stringify(before['ACT-002'].Owner) + ' -> "Lost Reply Owner"']);
    assert.equal(Object.keys(after).length, Object.keys(before).length);
    await robot.close();
  });

  test('a page closed in the middle of a save leaves the action whole: old or new, never half', async () => {
    const { robot, a } = await fresh();
    const before = rows(robot);
    let started = false;
    const real = robot.T.route; const id = robot.list('Actions').id;
    robot.T.route = (method, url, body) => { if (method === 'PATCH' && url.includes('/lists/' + id + '/items')) { started = true; const e = new Error('closed'); e.status = 503; throw e; } return real(method, url, body); };
    await setOwner(a, 'ACT-003', 'Closed Mid Save');
    await until(() => started);
    await a.context().close();
    assert.ok(started);
    assert.deepEqual(diffRows(before, rows(robot)), [], 'the half-sent save changed nothing');
    robot.T.route = real;
    // Open again: the register is whole.
    const again = await openRobotWindows(browser, nowBuild, { count: 1, tenant: robot.T });
    await openRegister(again, again.pages[0]);
    assert.equal(await again.pages[0].locator('#actRows tr[data-id]').count(), Object.keys(before).length);
    await again.close();
  });

  test('two windows: a stale window cannot overwrite or delete what the other changed, and says so', async () => {
    const { robot, a, b } = await fresh();
    await openRegister(robot, b);
    const before = rows(robot);
    await setOwner(a, 'ACT-001', 'Window A Owner');
    await until(() => rows(robot)['ACT-001'].Owner === 'Window A Owner');
    // B still shows the old owner. Different field: both survive.
    const due = b.locator('#actRows tr[data-id="ACT-001"] input[aria-label="Due date of ACT-001"]');
    await due.fill('2027-05-05'); await due.press('Tab');
    await until(() => rows(robot)['ACT-001'].DueDate === '2027-05-05');
    assert.equal(rows(robot)['ACT-001'].Owner, 'Window A Owner');
    // Same field from the stale window: refused with a message.
    await setOwner(a, 'ACT-004', 'A Wins');
    await until(() => rows(robot)['ACT-004'].Owner === 'A Wins');
    await setOwner(b, 'ACT-004', 'B Stale');
    await b.locator('#saveFailBanner').waitFor({ state: 'visible', timeout: 15000 });
    assert.match(await b.locator('#saveFailBanner').innerText(), /out of date|changed in another window/);
    assert.equal(rows(robot)['ACT-004'].Owner, 'A Wins');
    // A deletes an action B still shows; B tries to delete it too.
    const del = watchDeletes(robot.T);
    await a.evaluate(() => { window.App.deleteAction('ACT-005'); });
    await a.locator('#modalBox.open').waitFor();
    await a.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Delete' }).click();
    await until(() => !rows(robot)['ACT-005']);
    await b.evaluate(() => { window.App.deleteAction('ACT-005'); });
    await b.locator('#modalBox.open').waitFor();
    await b.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Delete' }).click();
    await until(() => false, 800);
    const gone = Object.keys(before).filter((k) => !rows(robot)[k]);
    assert.deepEqual(gone, ['ACT-005'], 'only the one confirmed action is gone');
    // B deletes an action A changed after B loaded it: refused, the row and A's change stay.
    await setOwner(a, 'ACT-006', 'A Changed It');
    await until(() => rows(robot)['ACT-006'].Owner === 'A Changed It');
    await b.evaluate(() => { window.App.deleteAction('ACT-006'); });
    await b.locator('#modalBox.open').waitFor();
    await b.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Delete' }).click();
    await until(() => false, 800);
    assert.equal(rows(robot)['ACT-006'].Owner, 'A Changed It', 'the other window\'s change was not deleted with the row');
    assert.deepEqual(robot.pages.flatMap((p) => p._errors), []);
    await robot.close();
  });
});
