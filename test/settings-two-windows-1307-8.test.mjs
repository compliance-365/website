// Settings saved from two windows (1.307.8).
// Found 24 Dec 2026: when a setting had never been saved, one window saved it, and a second window that
// opened before that then saved it too, the second window's change was silently dropped. The app puts the
// new value in memory before it calls the store, so the store took that as "nothing changed here" and kept
// the other window's copy. This holds for the live 1.281.1 too.
// Rules now: a setting's entries (by id or key) from both windows are kept; an entry both windows changed
// differently, or one changed and the other removed, is refused (nothing saved); an entry removed in one
// window stays removed; a plain value is still last write wins.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import CheckpointLib from '../public/checkpoint/lib.js';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows } from './helpers/robot-user.mjs';

const L = CheckpointLib; const j = JSON.stringify;

describe('settingMergeConflicts (pure)', () => {
  test('different entries changed in each window: no clash', () => {
    assert.deepEqual(L.settingMergeConflicts(j({ a: 1, b: 1 }), j({ a: 2, b: 1 }), j({ a: 1, b: 5 })), []);
    assert.deepEqual(L.settingMergeConflicts(j([{ id: 1, s: 'x' }, { id: 2 }]), j([{ id: 1, s: 'y' }, { id: 2 }]), j([{ id: 1, s: 'x' }, { id: 2, n: 1 }])), []);
  });
  test('the same entry changed to different results: a clash, named', () => {
    assert.deepEqual(L.settingMergeConflicts(j({ a: 1 }), j({ a: 2 }), j({ a: 3 })), ['a']);
    assert.deepEqual(L.settingMergeConflicts(j([{ id: 'SR-1', s: 'x' }]), j([{ id: 'SR-1', s: 'y' }]), j([{ id: 'SR-1', s: 'z' }])), ['SR-1']);
  });
  test('both changed it to the same result: no clash', () => {
    assert.deepEqual(L.settingMergeConflicts(j({ a: 1 }), j({ a: 2 }), j({ a: 2 })), []);
  });
  test('one removed an entry the other changed: a clash, both ways', () => {
    assert.deepEqual(L.settingMergeConflicts(j({ a: 1, b: 1 }), j({ b: 1 }), j({ a: 9, b: 1 })), ['a']);
    assert.deepEqual(L.settingMergeConflicts(j({ a: 1, b: 1 }), j({ a: 9, b: 1 }), j({ b: 1 })), ['a']);
  });
  test('one removed an entry the other left alone: no clash, and the merge keeps it removed', () => {
    const base = j({ a: 1, b: 1 }), server = j({ b: 1 }), mine = j({ a: 1, b: 7 });
    assert.deepEqual(L.settingMergeConflicts(base, server, mine), []);
    assert.deepEqual(JSON.parse(L.mergeSettingValue(base, server, mine)), { b: 7 });
    const lb = j([{ id: 1 }, { id: 2 }]);
    assert.deepEqual(JSON.parse(L.mergeSettingValue(lb, j([{ id: 2 }]), j([{ id: 1 }, { id: 2, n: 1 }]))), [{ id: 2, n: 1 }]);
  });
  test('no earlier copy: an entry both hold with different contents clashes; different entries do not', () => {
    assert.deepEqual(L.settingMergeConflicts(undefined, j([{ id: 'SR-1', s: 'x' }]), j([{ id: 'SR-1', s: 'z' }])), ['SR-1']);
    assert.deepEqual(L.settingMergeConflicts(undefined, j([{ id: 'SR-1' }]), j([{ id: 'SR-9' }])), []);
    assert.deepEqual(L.settingMergeConflicts(undefined, j([{ id: 'SR-1', s: 'x' }]), j([{ id: 'SR-1', s: 'x' }])), []);
  });
  test('plain values and unparseable text never clash (last write wins, as before)', () => {
    assert.deepEqual(L.settingMergeConflicts('30', '60', '90'), []);
    assert.deepEqual(L.settingMergeConflicts('a', 'not json', '{'), []);
    assert.deepEqual(L.settingMergeConflicts(undefined, undefined, j({ a: 1 })), []);
  });
});

describe('settingDecisionClash (pure)', () => {
  test('a decision or approval value changed by another window clashes; a preference does not', () => {
    assert.equal(L.settingDecisionClash('riskAppetite', 'Medium', 'High', 'Low'), true);
    assert.equal(L.settingDecisionClash('topManagementApprover', undefined, 'sam@x.com', 'pat@x.com'), true, 'no earlier copy and a different value');
    assert.equal(L.settingDecisionClash('scanCadenceDays', '30', '60', '90'), false, 'a preference is last write wins');
  });
  test('nothing changed elsewhere, or the same value, is fine', () => {
    assert.equal(L.settingDecisionClash('riskAppetite', 'Medium', 'Medium', 'Low'), false);
    assert.equal(L.settingDecisionClash('riskAppetite', 'Medium', 'Low', 'Low'), false);
    assert.equal(L.settingDecisionClash('riskAppetite', undefined, undefined, 'Low'), false);
  });
  test('a decision stored as a list or object is merged by entry instead', () => {
    assert.equal(L.settingDecisionClash('regReviewed', '{"a":1}', '{"b":2}', '{"a":1,"c":3}'), false);
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let browser = null; const servers = [], dirs = [];
async function serve(dir) { const s = await startStaticServer(dir); servers.push(s); return s.baseUrl; }
if (!skipReason) {
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
const nowBuild = skipReason ? null : await serve();
const OLD = { '1.281.1': 'ac87ab1a', '1.307.5': '9fb1e26' };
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
after(async () => { if (browser) await browser.close(); servers.forEach((s) => s.server.close()); dirs.forEach((d) => rmSync(d, { recursive: true, force: true })); });

const until = async (fn, ms) => { for (let i = 0; i < (ms || 8000) / 50 && !(await fn()); i++) await new Promise((r) => setTimeout(r, 50)); };
const closeModal = (p) => p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
const settingRows = (robot, key) => robot.items('Settings').filter((f) => f.SettingKey === key);
const value = (robot, key) => { const r = settingRows(robot, key); return r.length ? JSON.parse(r[0].SettingValue) : undefined; };
async function openAll(robot) { for (const p of robot.pages) { await robot.open(p); await robot.ready(p); } await until(() => false, 1200); for (const p of robot.pages) await closeModal(p); }
const save = (page, key, v) => page.evaluate(async ([key, v]) => { try { await window.SpStore.setSetting(key, JSON.stringify(v)); return 'saved'; } catch (e) { return 'refused: ' + (e && e.message || e); } }, [key, v]);
const feed = ['CVE-1', 'CVE-4'].map((c, i) => ({ cveId: c, vendor: 'Mitel', product: 'P' + i, name: 'F', description: 'd', dateAdded: '2026-12-0' + (i + 1), dueDate: '2026-12-20', tags: ['general'], url: '' }));
async function assessInApp(page, cve, note) {
  const row = page.locator('.ti-row', { hasText: cve });
  await row.locator('button', { hasText: 'Assess' }).click();
  const box = page.locator('#modalBox.open'); await box.waitFor();
  await box.locator('select').selectOption('na'); await box.locator('input').first().fill(note);
  await box.locator('.m-btns .btn:not(.ghost)').click();
}
async function openThreat(robot, page) {
  await page.route(/Compliance365_Threat_Intel/, (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: j({ updatedAt: '2026-12-24T01:00:00Z', items: feed }) }));
  await robot.open(page); await robot.ready(page); await until(() => false, 1200); await closeModal(page);
  await page.evaluate(() => window.App.go('threatintel')); await page.locator('.ti-row').first().waitFor();
}

describe('Settings from two windows', { skip: skipReason || false }, () => {
  for (const [first, second] of [['a', 'b'], ['b', 'a']]) {
    test('a setting that did not exist yet, saved from the app in two windows (' + first + ' first): both decisions are kept', async () => {
      const robot = await openRobotWindows(browser, nowBuild, { count: 2 });
      const w = { a: robot.pages[0], b: robot.pages[1] };
      await openThreat(robot, w.a); await openThreat(robot, w.b);
      await assessInApp(w[first], 'CVE-4', 'first window decision');
      await until(() => !!settingRows(robot, 'threatIntelTriage').length);
      await assessInApp(w[second], 'CVE-1', 'second window decision');
      await until(() => Object.keys(value(robot, 'threatIntelTriage') || {}).length === 2);
      const v = value(robot, 'threatIntelTriage');
      assert.deepEqual(Object.keys(v).sort(), ['CVE-1', 'CVE-4']);
      assert.equal(v['CVE-4'].note, 'first window decision'); assert.equal(v['CVE-1'].note, 'second window decision');
      assert.equal(settingRows(robot, 'threatIntelTriage').length, 1, 'one row for the setting');
      assert.deepEqual([w.a._errors, w.b._errors], [[], []]);
      await robot.close();
    });
  }

  test('a setting that did not exist: the same entry made differently in both windows is refused, nothing is lost or overwritten', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 2 });
    await openAll(robot); const [a, b] = robot.pages;
    assert.equal(await save(b, 'securityReviews', [{ id: 'SR-001', status: 'Held' }, { id: 'SR-002' }]), 'saved');
    const r = await save(a, 'securityReviews', [{ id: 'SR-001', status: 'Prepared' }, { id: 'SR-009' }]);
    assert.match(r, /^refused: .*changed in another window.*SR-001/);
    assert.deepEqual(value(robot, 'securityReviews'), [{ id: 'SR-001', status: 'Held' }, { id: 'SR-002' }], 'the first window\'s record is untouched');
    // The same entry made the same way, plus a different one, is fine.
    assert.equal(await save(a, 'securityReviews', [{ id: 'SR-001', status: 'Held' }, { id: 'SR-009' }]), 'saved');
    assert.deepEqual(value(robot, 'securityReviews').map((x) => x.id).sort(), ['SR-001', 'SR-002', 'SR-009']);
    await robot.close();
  });

  test('a setting both windows have loaded: different entries both survive, the same entry is refused, a removed entry stays removed', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 2 });
    await openAll(robot);
    await save(robot.pages[0], 'auditorAccess', [{ id: 'A1', n: 1 }, { id: 'A2', n: 1 }, { id: 'A3', n: 1 }]);
    await openAll(robot); const [a, b] = robot.pages;
    assert.equal(await save(a, 'auditorAccess', [{ id: 'A1', n: 2 }, { id: 'A2', n: 1 }, { id: 'A3', n: 1 }]), 'saved');
    assert.equal(await save(b, 'auditorAccess', [{ id: 'A1', n: 1 }, { id: 'A2', n: 5 }, { id: 'A3', n: 1 }]), 'saved');
    assert.deepEqual(value(robot, 'auditorAccess'), [{ id: 'A1', n: 2 }, { id: 'A2', n: 5 }, { id: 'A3', n: 1 }], 'both changes kept');
    // b (stale: still sees A1 n=2? no, b reloaded its copy on save) — make a real clash from fresh loads.
    await openAll(robot);
    assert.equal(await save(robot.pages[0], 'auditorAccess', [{ id: 'A1', n: 3 }, { id: 'A2', n: 5 }, { id: 'A3', n: 1 }]), 'saved');
    const clash = await save(robot.pages[1], 'auditorAccess', [{ id: 'A1', n: 4 }, { id: 'A2', n: 5 }, { id: 'A3', n: 1 }]);
    // robot.pages[1] was opened before the save above, so it holds A1 n=2 and now changes it to 4 while the server has 3.
    assert.match(clash, /^refused: .*A1/);
    assert.equal(value(robot, 'auditorAccess').find((x) => x.id === 'A1').n, 3, 'the first save stands');
    // Removed in one window, left alone in the other: stays removed.
    await openAll(robot);
    assert.equal(await save(robot.pages[0], 'auditorAccess', [{ id: 'A1', n: 3 }, { id: 'A2', n: 5 }]), 'saved');
    assert.equal(await save(robot.pages[1], 'auditorAccess', [{ id: 'A1', n: 3 }, { id: 'A2', n: 5 }, { id: 'A3', n: 1 }, { id: 'A4', n: 1 }]), 'saved');
    assert.deepEqual(value(robot, 'auditorAccess').map((x) => x.id), ['A1', 'A2', 'A4'], 'A3 stays removed, A4 is added');
    // Removed in one window, changed in the other: refused.
    await openAll(robot);
    await save(robot.pages[0], 'auditorAccess', [{ id: 'A1', n: 3 }, { id: 'A4', n: 1 }]);
    const gone = await save(robot.pages[1], 'auditorAccess', [{ id: 'A1', n: 3 }, { id: 'A2', n: 99 }, { id: 'A4', n: 1 }]);
    assert.match(gone, /^refused: .*A2/);
    assert.deepEqual(value(robot, 'auditorAccess').map((x) => x.id), ['A1', 'A4']);
    await robot.close();
  });

  test('a decision value changed in another window since this one opened is refused; a preference is not', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 2 });
    await openAll(robot);
    const set = (page, k, v) => page.evaluate(async ([k, v]) => { try { await window.SpStore.setSetting(k, v); return 'saved'; } catch (e) { return 'refused: ' + (e && e.message || e); } }, [k, v]);
    // Never saved: the second window may not overwrite the first window's decision.
    assert.equal(await set(robot.pages[1], 'topManagementApprover', 'sam@contoso.com'), 'saved');
    assert.match(await set(robot.pages[0], 'topManagementApprover', 'pat@contoso.com'), /^refused: .*changed in another window/);
    assert.equal(settingRows(robot, 'topManagementApprover')[0].SettingValue, 'sam@contoso.com');
    // Saved, both windows load it, one changes it, the other (stale) tries to change it too.
    assert.equal(await set(robot.pages[1], 'riskAppetite', 'High'), 'saved');
    await openAll(robot);
    assert.equal(await set(robot.pages[1], 'riskAppetite', 'Low'), 'saved');
    assert.match(await set(robot.pages[0], 'riskAppetite', 'Medium'), /^refused/);
    assert.equal(settingRows(robot, 'riskAppetite')[0].SettingValue, 'Low');
    // After a reload the window may change it.
    await openAll(robot);
    assert.equal(await set(robot.pages[0], 'riskAppetite', 'Medium'), 'saved');
    assert.equal(settingRows(robot, 'riskAppetite')[0].SettingValue, 'Medium');
    // The same decision made in both windows is not a clash.
    assert.equal(await set(robot.pages[0], 'riskAppetiteAgreed', 'agreed'), 'saved');
    assert.equal(await set(robot.pages[1], 'riskAppetiteAgreed', 'agreed'), 'saved');
    await robot.close();
  });

  test('a plain value is still last write wins', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 2 });
    await openAll(robot); const [a, b] = robot.pages;
    await a.evaluate(() => window.SpStore.setSetting('scanCadenceDays', '30'));
    await b.evaluate(() => window.SpStore.setSetting('scanCadenceDays', '14'));
    assert.equal(settingRows(robot, 'scanCadenceDays')[0].SettingValue, '14'); assert.equal(settingRows(robot, 'scanCadenceDays').length, 1);
    await robot.close();
  });

  test('a refused save (503) writes nothing and the retry works', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 2 });
    await openAll(robot); const [a, b] = robot.pages;
    await save(b, 'riskAcceptRequests', [{ id: 'RA-1' }]);
    const real = robot.T.route; const sid = robot.list('Settings').id;
    robot.T.route = (m, u, bd) => { if ((m === 'PATCH' || m === 'POST') && u.includes('/lists/' + sid + '/items')) { const e = new Error('503'); e.status = 503; throw e; } return real(m, u, bd); };
    assert.match(await save(a, 'riskAcceptRequests', [{ id: 'RA-2' }]), /^refused/);
    robot.T.route = real;
    assert.deepEqual(value(robot, 'riskAcceptRequests'), [{ id: 'RA-1' }]);
    assert.equal(await save(a, 'riskAcceptRequests', [{ id: 'RA-2' }]), 'saved');
    assert.deepEqual(value(robot, 'riskAcceptRequests').map((x) => x.id).sort(), ['RA-1', 'RA-2']);
    await robot.close();
  });
});

for (const ver of Object.keys(OLD)) {
  describe('Settings: a tenant built on ' + ver, { skip: skipReason || false }, () => {
    test('opening writes no setting, this build merges two windows, and the old build reads the result and writes nothing', async (t) => {
      if (!oldBase[ver]) return t.skip('git cannot find ' + OLD[ver] + ' here');
      const old = await openRobotWindows(browser, oldBase[ver], { count: 1 });
      await openAll(old);
      await old.pages[0].evaluate(async () => { await window.SpStore.setSetting('auditorAccess', JSON.stringify([{ id: 'A1', n: 1 }])); await window.SpStore.setSetting('scanCadenceDays', '30'); });
      const before = old.items('Settings').map((f) => JSON.stringify(f)).sort();
      const T = old.T; await old.close();
      const mark = T.writes.length;
      const robot = await openRobotWindows(browser, nowBuild, { count: 2, tenant: T });
      await openAll(robot); await until(() => false, 800);
      assert.deepEqual(T.writes.slice(mark).filter((w) => /Settings/.test(w.list)), [], 'opening wrote a setting');
      assert.deepEqual(robot.items('Settings').map((f) => JSON.stringify(f)).sort(), before, 'every setting row is unchanged');
      const [a, b] = robot.pages;
      assert.equal(await save(a, 'auditorAccess', [{ id: 'A1', n: 1 }, { id: 'A2', n: 1 }]), 'saved');
      assert.equal(await save(b, 'auditorAccess', [{ id: 'A1', n: 1 }, { id: 'A3', n: 1 }]), 'saved');
      assert.deepEqual(value(robot, 'auditorAccess').map((x) => x.id).sort(), ['A1', 'A2', 'A3']);
      assert.equal(await save(a, 'trustCenterDocuments', [{ id: 'x' }]), 'saved');
      assert.equal(await save(b, 'trustCenterDocuments', [{ id: 'y' }]), 'saved');
      assert.deepEqual(value(robot, 'trustCenterDocuments'), [{ id: 'x' }, { id: 'y' }], 'a setting that did not exist: both kept');
      const mid = robot.items('Settings').map((f) => JSON.stringify(f)).sort();
      await robot.close();
      const back = await openRobotWindows(browser, oldBase[ver], { count: 1, tenant: T });
      const m3 = T.writes.length; await openAll(back);
      assert.deepEqual(T.writes.slice(m3).filter((w) => /Settings/.test(w.list)), [], ver + ' wrote a setting just by opening');
      assert.deepEqual(back.items('Settings').map((f) => JSON.stringify(f)).sort(), mid);
      assert.deepEqual(back.pages[0]._errors, []);
      await back.close();
    });
  });
}
