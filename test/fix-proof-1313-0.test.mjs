// Fix proof (1.313.0): a fix is not finished while the scan still finds the problem.
//
// Matt, 29 Dec 2026: nobody should be able to mark a fix done while the scan
// still shows it. This checks, against a fake SharePoint with the real app:
//   1. Pressing Complete with a failing scan check: the person is told, a note
//      is required, the action shows "Done, waiting for scan", and the risk
//      rating and status do not move.
//   2. A later scan at least a day on: passes confirm it, a failing scan
//      reopens the same action and risk. A same-day scan, a scan that could
//      not measure the check, and a risk rating a person set change nothing.
//   3. Nothing is blank-completed: an action the scan cannot test needs a note.
//   4. Upgrade from live 1.281.1: opening this build writes nothing and reads
//      every action as before; the list of older Done actions changes nothing
//      until a person presses Reopen, and that changes only Status.
//   5. A refused save is reported and nothing is lost; two windows; going back.
// The old build is made from git; where git cannot find it the upgrade tests
// are skipped and say so.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows } from './helpers/robot-user.mjs';

const lib = (() => { const w = {}; new Function('window', readFileSync(new URL('../public/checkpoint/lib.js', import.meta.url), 'utf8'))(w); return w.CheckpointLib; })();

describe('Fix proof: the rules', () => {
  const risk = { id: 'R-1', tpl: 'mfa-priv', actions: ['A-1'], status: 'In treatment', L: 4, I: 4 };
  const act = (o) => Object.assign({ id: 'A-1', risk: 'R-1', control: 'A.8.5', status: 'Open' }, o);
  const ev = (results) => ({ results, labels: { 'mfa-priv': 'Admin MFA' }, checkControls: { 'mfa-priv': ['A.8.5'] }, toCheck: (f) => f });
  test('gate: failing, passing, untested', () => {
    assert.equal(lib.completionGate(act(), risk, ev({ 'mfa-priv': 'fail' })).kind, 'failing');
    assert.equal(lib.completionGate(act(), risk, ev({ 'mfa-priv': 'pass' })).kind, 'passing');
    for (const r of ['manual', 'review', null, undefined]) assert.equal(lib.completionGate(act(), risk, ev({ 'mfa-priv': r })).kind, 'untested', String(r));
    assert.equal(lib.completionGate(act(), null, ev({ 'mfa-priv': 'fail' })).kind, 'untested', 'no risk, nothing to test');
  });
  test('several findings on one risk: only the check that matches the action control counts', () => {
    const biz = { id: 'R-2', findings: ['mfa-priv', 'mailbox-audit'], actions: ['A-1'] };
    const e = { results: { 'mfa-priv': 'pass', 'mailbox-audit': 'fail' }, labels: {}, checkControls: { 'mfa-priv': ['A.8.5'], 'mailbox-audit': ['A.8.15'] }, toCheck: (f) => f };
    assert.equal(lib.completionGate(act({ risk: 'R-2' }), biz, e).kind, 'passing', 'an unrelated failure never holds this action');
    assert.equal(lib.completionGate(act({ risk: 'R-2', control: 'A.8.15' }), biz, e).kind, 'failing');
    assert.equal(lib.completionGate(act({ risk: 'R-2', control: 'A.9.9' }), biz, e).kind, 'untested', 'no matching check: needs a note');
  });
  test('residual: a waiting action does not lower the rating; everything else reads as before', () => {
    const r = { id: 'R-1', L: 4, I: 4, actions: ['A-1'] };
    assert.deepEqual(lib.residual(r, [act({ status: 'Done' })]), { L: 3, I: 3, derived: true });
    assert.deepEqual(lib.residual(r, [act({ status: 'Done', verify: { st: 'waiting', on: '2026-12-29', chk: ['mfa-priv'] } })]), { L: 4, I: 4, derived: true });
    assert.deepEqual(lib.residual(r, [act({ status: 'Done', verify: { st: 'confirmed', on: '2026-12-29', chk: ['mfa-priv'] } })]), { L: 3, I: 3, derived: true });
    assert.deepEqual(lib.residual(Object.assign({}, r, { resL: 2, resI: 2 }), [act({ status: 'Done', verify: { st: 'waiting' } })]), { L: 2, I: 2, derived: false }, 'a rating a person set is never touched');
  });
  test('review: needs a scan a day later; only exact fail reopens; manual or missing changes nothing', () => {
    const w = act({ status: 'Done', verify: { st: 'waiting', on: '2026-12-29', chk: ['mfa-priv'] } });
    const rev = (res, d) => lib.scanProofReview([w], ev({ 'mfa-priv': res }), d).map((x) => x.to);
    assert.deepEqual(rev('fail', '2026-12-29'), [], 'same day');
    assert.deepEqual(rev('pass', '2026-12-29'), []);
    assert.deepEqual(rev('fail', '2026-12-30'), ['reopened']);
    assert.deepEqual(rev('pass', '2026-12-30'), ['confirmed']);
    for (const r of ['manual', 'review', null, undefined]) assert.deepEqual(rev(r, '2027-01-10'), [], String(r));
    assert.deepEqual(lib.scanProofReview([act({ status: 'Open', verify: w.verify })], ev({ 'mfa-priv': 'fail' }), '2027-01-10'), [], 'an action a person already reopened is left alone');
    const c = act({ status: 'Done', verify: { st: 'confirmed', on: '2026-12-29', scan: '2026-12-30', chk: ['mfa-priv'] } });
    assert.deepEqual(lib.scanProofReview([c], ev({ 'mfa-priv': 'fail' }), '2026-12-30'), [], 'confirmed, same day');
    assert.deepEqual(lib.scanProofReview([c], ev({ 'mfa-priv': 'fail' }), '2026-12-31').map((x) => x.to), ['reopened'], 'a confirmed fix that stops holding');
  });
  test('older Done actions with no proof are only listed, never changed', () => {
    const old = act({ status: 'Done' }); const copy = JSON.stringify(old);
    const list = lib.doneButFailing([old, act({ id: 'A-2', status: 'Open' }), act({ id: 'A-3', status: 'Done', verify: { st: 'waiting', chk: ['mfa-priv'], on: 'x' } })], [risk], ev({ 'mfa-priv': 'fail' }));
    assert.deepEqual(list.map((x) => x.action.id), ['A-1']);
    assert.equal(JSON.stringify(old), copy);
  });
  test('stored proof: bad text reads as none', () => {
    assert.equal(lib.parseScanProof(''), null); assert.equal(lib.parseScanProof('not json'), null); assert.equal(lib.parseScanProof('[1]'), null);
    assert.deepEqual(lib.parseScanProof('{"st":"waiting"}'), { st: 'waiting' });
  });
});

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
let oldBuild = null, oldSkip = 'git cannot find 1.281.1 (shallow clone)';
if (!skipReason) {
  try {
    const dir = mkdtempSync(join(tmpdir(), 'cp-1281-')); dirs.push(dir);
    execFileSync('sh', ['-c', 'git archive ac87ab1a public | tar -x -C ' + dir], { stdio: 'pipe' });
    oldBuild = await serve(join(dir, 'public')); oldSkip = false;
  } catch (e) { oldBuild = null; }
}
after(async () => { if (browser) await browser.close(); servers.forEach((s) => s.server.close()); dirs.forEach((d) => rmSync(d, { recursive: true, force: true })); });

const until = async (fn, ms) => { for (let i = 0; i < (ms || 8000) / 50 && !(await fn()); i++) await new Promise((r) => setTimeout(r, 50)); };
const clone = (x) => JSON.parse(JSON.stringify(x));
const rows = (robot, name) => Object.fromEntries(robot.items(name || 'Actions').map((f) => [f.RefId || f.Title, clone(f)]));
function diffRows(before, after) {
  const out = [];
  for (const id of new Set(Object.keys(before).concat(Object.keys(after)))) {
    if (!before[id]) { out.push(id + ' appeared'); continue; }
    if (!after[id]) { out.push(id + ' is gone'); continue; }
    for (const k of new Set(Object.keys(before[id]).concat(Object.keys(after[id])))) if (JSON.stringify(before[id][k]) !== JSON.stringify(after[id][k])) out.push(id + '.' + k + ': ' + JSON.stringify(before[id][k]) + ' -> ' + JSON.stringify(after[id][k]));
  }
  return out;
}
const day = (n) => new Date(Date.now() + n * 86400000 + 10 * 3600000).toISOString().slice(0, 10);
const loadedActions = (page) => page.evaluate(async () => (await window.SpStore.load()).actions.map((a) => { const c = JSON.parse(JSON.stringify(a)); delete c._sp; return c; }));
const closeModal = (p) => p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
const reload = async (robot, page) => { await robot.open(page); await robot.ready(page); await closeModal(page); };

/* A risk, three actions and a scan. */
async function seed(page, results, scanDate, extra) {
  await page.evaluate(async ({ results, scanDate, extra }) => {
    const SP = window.SpStore;
    await SP.addRisk(Object.assign({ id: 'R-901', title: 'Admins can be phished', cat: 'Technical', cia: ['C'], src: 'Posture scan', L: 4, I: 4, controls: ['A.8.5'], owner: 'Matt', status: 'In treatment', treat: 'Treat', actions: ['ACT-901'], tpl: 'mfa-priv' }, (extra && extra.risk) || {}));
    await SP.addAction({ id: 'ACT-901', title: 'Enforce phishing-resistant MFA for admins', risk: 'R-901', control: 'A.8.5', pr: 'High', owner: 'Matt', due: '2027-01-30', status: 'Open', src: 'Posture scan', type: 'Action' });
    await SP.addAction({ id: 'ACT-902', title: 'Write the visitor policy', risk: '', control: 'A.7.2', pr: 'Low', owner: 'Matt', due: '2027-02-28', status: 'Open', src: 'Gap analysis', type: 'Action' });
    await SP.addScan({ date: scanDate, score: 40, readiness: 10, source: 'automated', detail: JSON.stringify({ results, readiness: 10, source: 'automated' }) });
  }, { results, scanDate, extra: extra || null });
}
const addScan = (page, date, results) => page.evaluate(async ({ date, results }) => { await window.SpStore.addScan({ date, score: 40, readiness: 10, source: 'manual', detail: JSON.stringify({ results }) }); }, { date, results });
async function complete(page, id, note) {
  await page.evaluate((i) => { window.App.complete(i); }, id);
  await page.locator('#modalBox.open').waitFor();
  if (note) await page.locator('#modalBox textarea').fill(note);
  await page.locator('#modalBox .m-btns .btn:not(.ghost)').click();
}
const act = (robot, id) => robot.items('Actions').find((f) => f.RefId === id);
const risk = (robot, id) => robot.items('Risks').find((f) => f.RefId === id);
const ratingOf = (page) => page.evaluate(async () => { const S = await window.SpStore.load(); const r = S.risks.find((x) => x.id === 'R-901'); const q = window.CheckpointLib.residual(r, S.actions); return q.L * q.I; });
async function fresh(results, scanDate, extra) {
  const robot = await openRobotWindows(browser, nowBuild, { count: 2 });
  const [a, b] = robot.pages;
  await robot.open(a); await robot.ready(a); await seed(a, results, scanDate || '2026-12-28', extra);
  await reload(robot, a);
  return { robot, a, b };
}

describe('Fix proof: Complete', { skip: skipReason || false }, () => {
  test('failing check: told plainly, note required, shown as waiting, rating and risk status unchanged', async () => {
    const { robot, a } = await fresh({ 'mfa-priv': 'fail' });
    const before = await ratingOf(a);
    await a.evaluate(() => { window.App.complete('ACT-901'); });
    await a.locator('#modalBox.open').waitFor();
    assert.match(await a.locator('#modalBox h3').innerText(), /scan still finds this problem/);
    assert.match(await a.locator('#modalBox').innerText(), /Phishing-resistant MFA/);
    await a.locator('#modalBox .m-btns .btn:not(.ghost)').click();
    assert.match(await a.locator('#modalBox').innerText(), /Say what was done/, 'blank is refused');
    assert.equal(act(robot, 'ACT-901').Status, 'Open');
    await a.locator('#modalBox textarea').fill('Enabled the authentication strength policy');
    await a.locator('#modalBox .m-btns .btn:not(.ghost)').click();
    await until(() => act(robot, 'ACT-901').ScanProof);
    assert.equal(act(robot, 'ACT-901').Status, 'Done');
    const p = JSON.parse(act(robot, 'ACT-901').ScanProof);
    assert.deepEqual([p.st, p.on, p.chk], ['waiting', day(0), ['mfa-priv']]);
    const note = robot.items('ActionUpdates').map((u) => u.Note).join('|');
    assert.match(note, /Enabled the authentication strength policy/); assert.match(note, /still failed/);
    await until(() => false, 600);
    assert.equal(risk(robot, 'R-901').Status, 'In treatment');
    assert.equal(risk(robot, 'R-901').ResidualL, null);
    await reload(robot, a);
    assert.equal(await ratingOf(a), before, 'the rating did not drop');
    await a.evaluate(() => window.App.go('actions'));
    await a.locator('#actFilters [data-id="Done"]').click();
    assert.match(await a.locator('#actRows tr[data-id="ACT-901"]').innerText(), /Done, waiting for scan/);
    assert.deepEqual(a._errors, []);
    await robot.close();
  });

  test('a fix the scan cannot test needs a note; one the scan passes does not', async () => {
    const { robot, a } = await fresh({ 'mfa-priv': 'manual' });
    await a.evaluate(() => { window.App.complete('ACT-902'); });
    await a.locator('#modalBox.open').waitFor();
    await a.locator('#modalBox .m-btns .btn:not(.ghost)').click();
    assert.match(await a.locator('#modalBox').innerText(), /Say what was done/);
    assert.equal(act(robot, 'ACT-902').Status, 'Open');
    assert.equal(await a.locator('#modalBox textarea').inputValue(), '', 'no pre-filled wording');
    await a.locator('#modalBox textarea').fill('Policy approved on 20 Dec');
    await a.locator('#modalBox .m-btns .btn:not(.ghost)').click();
    await until(() => act(robot, 'ACT-902').Status === 'Done');
    assert.equal(act(robot, 'ACT-902').ScanProof, '');
    await robot.close();
    const p = await fresh({ 'mfa-priv': 'pass' });
    await complete(p.a, 'ACT-901', '');
    await until(() => act(p.robot, 'ACT-901').Status === 'Done');
    assert.equal(JSON.parse(act(p.robot, 'ACT-901').ScanProof).st, 'confirmed');
    await until(() => risk(p.robot, 'R-901').Status === 'Monitored');
    await p.robot.close();
  });

  test('the same fix through Edit or the progress update is held the same way', async () => {
    const { robot, a } = await fresh({ 'mfa-priv': 'fail' });
    await a.evaluate(() => { window.App.addActionUpdate('ACT-901'); });
    await a.locator('#modalBox.open').waitFor();
    await a.locator('#modalBox textarea').fill('Did it');
    await a.locator('#modalBox select').selectOption('Done');
    await a.locator('#modalBox .m-btns .btn:not(.ghost)').click();
    await until(() => act(robot, 'ACT-901').ScanProof);
    assert.equal(JSON.parse(act(robot, 'ACT-901').ScanProof).st, 'waiting');
    await until(() => false, 500);
    assert.equal(risk(robot, 'R-901').Status, 'In treatment');
    await robot.close();
  });

  test('closing a risk whose check still fails asks first and is recorded', async () => {
    const { robot, a } = await fresh({ 'mfa-priv': 'fail' });
    await a.evaluate(() => { window.App.editRisk('R-901'); });
    await a.locator('#modalBox.open').waitFor();
    const sel = a.locator('#modalBox select').filter({ has: a.locator('option[value="Closed"]') }).first();
    await sel.selectOption('Closed');
    await a.locator('#modalBox .m-btns .btn:not(.ghost)').click();
    await a.locator('#modalBox h3', { hasText: 'scan still finds this problem' }).waitFor();
    await a.locator('#modalBox .m-btns .btn.ghost').click();
    await until(() => false, 500);
    assert.equal(risk(robot, 'R-901').Status, 'In treatment', 'keeping it open changes nothing');
    await robot.close();
  });
});

describe('Fix proof: the next scan', { skip: skipReason || false }, () => {
  async function waiting(results) {
    const c = await fresh(results);
    await complete(c.a, 'ACT-901', 'Enabled the policy');
    await until(() => act(c.robot, 'ACT-901').ScanProof);
    return c;
  }
  const settle = async (c, date, results) => { await addScan(c.a, date, results); await reload(c.robot, c.a); await c.a.evaluate((d) => window.App.reviewFixesAgainstScan(d), date); await until(() => false, 1200); };

  test('same-day scan, an unmeasured check and a partial scan change nothing', async () => {
    const c = await waiting({ 'mfa-priv': 'fail' });
    const snap = rows(c.robot), rsnap = rows(c.robot, 'Risks'), usnap = rows(c.robot, 'ActionUpdates');
    await settle(c, day(0), { 'mfa-priv': 'fail' });
    await settle(c, day(1), { 'mfa-priv': 'manual' });
    await settle(c, day(2), {});
    assert.deepEqual(diffRows(snap, rows(c.robot)), []); assert.deepEqual(diffRows(rsnap, rows(c.robot, 'Risks')), []); assert.deepEqual(diffRows(usnap, rows(c.robot, 'ActionUpdates')), []);
    await c.robot.close();
  });

  test('a passing scan a day later confirms it: rating drops, risk Monitored, scan date recorded', async () => {
    const c = await waiting({ 'mfa-priv': 'fail' });
    await settle(c, day(1), { 'mfa-priv': 'pass' });
    assert.equal(JSON.parse(act(c.robot, 'ACT-901').ScanProof).st, 'confirmed');
    assert.equal(JSON.parse(act(c.robot, 'ACT-901').ScanProof).scan, day(1));
    assert.equal(act(c.robot, 'ACT-901').Status, 'Done');
    await until(() => risk(c.robot, 'R-901').Status === 'Monitored');
    assert.equal(await ratingOf(c.a), 9);
    assert.match(c.robot.items('ActionUpdates').map((u) => u.Note).join('|'), /Confirmed by the scan/);
    assert.ok(c.robot.items('AuditLog').some((e) => e.Action === 'Fix confirmed by scan' && e.TargetId === 'ACT-901'));
    await c.robot.close();
  });

  test('a failing scan a day later reopens the same action and risk, and never overwrites a rating a person set', async () => {
    const c = await fresh({ 'mfa-priv': 'fail' }, '2026-12-28', { risk: { resL: 2, resI: 3, status: 'Monitored' } });
    await complete(c.a, 'ACT-901', 'Enabled the policy');
    await until(() => act(c.robot, 'ACT-901').ScanProof);
    const n = Object.keys(rows(c.robot)).length, nr = Object.keys(rows(c.robot, 'Risks')).length;
    await settle(c, day(1), { 'mfa-priv': 'fail' });
    assert.equal(act(c.robot, 'ACT-901').Status, 'Open');
    assert.equal(JSON.parse(act(c.robot, 'ACT-901').ScanProof).st, 'reopened');
    assert.equal(risk(c.robot, 'R-901').Status, 'In treatment');
    assert.deepEqual([risk(c.robot, 'R-901').ResidualL, risk(c.robot, 'R-901').ResidualI], [2, 3], 'the rating a person set is untouched');
    assert.equal(Object.keys(rows(c.robot)).length, n, 'no duplicate action'); assert.equal(Object.keys(rows(c.robot, 'Risks')).length, nr, 'no duplicate risk');
    assert.match(c.robot.items('ActionUpdates').map((u) => u.Note).join('|'), /Reopened: the scan of .* still fails/);
    assert.ok(c.robot.items('AuditLog').some((e) => e.Action === 'Fix reopened by scan' && e.TargetId === 'ACT-901'));
    await c.a.evaluate(() => window.App.go('actions'));
    await c.a.locator('#actFilters [data-id="Open"]').click();
    assert.match(await c.a.locator('#actRows tr[data-id="ACT-901"]').innerText(), /Reopened: the scan still fails/);
    assert.deepEqual(c.a._errors, []);
    await c.robot.close();
  });

  test('two windows reviewing the same scan leave one reopened action and lose nothing', async () => {
    const c = await waiting({ 'mfa-priv': 'fail' });
    await addScan(c.a, day(1), { 'mfa-priv': 'fail' });
    await reload(c.robot, c.a); await reload(c.robot, c.b);
    const n = Object.keys(rows(c.robot)).length;
    await Promise.all([c.a, c.b].map((p) => p.evaluate((d) => window.App.reviewFixesAgainstScan(d), day(1))));
    await until(() => false, 2000);
    assert.equal(act(c.robot, 'ACT-901').Status, 'Open');
    assert.equal(JSON.parse(act(c.robot, 'ACT-901').ScanProof).st, 'reopened');
    assert.equal(Object.keys(rows(c.robot)).length, n);
    assert.equal(risk(c.robot, 'R-901').Status, 'In treatment');
    await c.robot.close();
  });
});

describe('Fix proof: a refused save', { skip: skipReason || false }, () => {
  test('the person is told, SharePoint keeps the old action, and Retry saves it', async () => {
    const { robot, a } = await fresh({ 'mfa-priv': 'fail' });
    const before = rows(robot);
    const real = robot.T.route; const id = robot.list('Actions').id; let on = true;
    robot.T.route = (method, url, body) => { if (on && method === 'PATCH' && url.includes('/lists/' + id + '/items')) { const e = new Error('503'); e.status = 503; throw e; } return real(method, url, body); };
    await complete(a, 'ACT-901', 'Enabled the policy');
    await a.locator('#saveFailBanner').waitFor({ state: 'visible', timeout: 15000 });
    assert.deepEqual(diffRows(before, rows(robot)), [], 'nothing reached SharePoint');
    on = false;
    await a.locator('#saveFailBanner button[data-action="App.retryUnsaved"]').click();
    await until(() => act(robot, 'ACT-901').ScanProof, 10000);
    assert.equal(act(robot, 'ACT-901').Status, 'Done');
    assert.equal(JSON.parse(act(robot, 'ACT-901').ScanProof).st, 'waiting');
    assert.equal(Object.keys(rows(robot)).length, Object.keys(before).length);
    await robot.close();
  });
});

describe('Fix proof: upgrade from live 1.281.1, and going back', { skip: skipReason || oldSkip }, () => {
  test('opening writes nothing, reads every action as before, lists the older Done action, and Reopen changes only Status', async () => {
    const robot = await openRobotWindows(browser, oldBuild, { count: 1 });
    const [a] = robot.pages;
    await robot.open(a); await robot.ready(a);
    await seed(a, { 'mfa-priv': 'fail' }, '2026-12-28');
    await a.evaluate(async () => {
      const SP = window.SpStore; const S = await SP.load();
      const x = S.actions.find((q) => q.id === 'ACT-901'); x.status = 'Done'; x.evidence = 'Old evidence'; await SP.updateAction(x);
      await SP.addActionUpdate({ id: 'UPD-901', action: 'ACT-901', date: '2026-12-20', note: 'Configuration export captured to Evidence library', evidenceUrl: '', status: 'Done', author: 'Matt' });
    });
    const oldRead = await loadedActions(a);
    const before = rows(robot), rb = rows(robot, 'Risks'), ub = rows(robot, 'ActionUpdates');
    await robot.close();
    const T = robot.T;
    const now = await openRobotWindows(browser, nowBuild, { count: 1, tenant: T });
    const p = now.pages[0];
    const mark = T.writes.length;
    await reload(now, p);
    await p.evaluate(() => window.App.go('actions'));
    await p.locator('#actProof').waitFor();
    await until(() => false, 1500);
    assert.deepEqual(T.writes.slice(mark).filter((w) => /Actions|ActionUpdates|Risks/.test(w.list) && !/_columns|columns/.test(w.list)), [], 'opening wrote to a register');
    assert.deepEqual(diffRows(before, rows(now)).filter((d) => !/ScanProof/.test(d)), [], 'every action field is unchanged');
    assert.deepEqual(diffRows(rb, rows(now, 'Risks')), []); assert.deepEqual(diffRows(ub, rows(now, 'ActionUpdates')), []);
    assert.deepEqual(await loadedActions(p), oldRead, 'this build reads every action exactly as 1.281.1 did');
    assert.match(await p.locator('#actProof').innerText(), /Done, but the scan still fails \(1\)/);
    assert.match(await p.locator('#actProof').innerText(), /ACT-901/);
    assert.equal(act(now, 'ACT-901').Status, 'Done', 'listing it changed nothing');
    const snap = rows(now);
    await p.locator('#actProof button[data-action="App.reopenAction"]').click();
    await until(() => act(now, 'ACT-901').Status === 'Open');
    await until(() => false, 600);
    assert.deepEqual(diffRows(snap, rows(now)), ['ACT-901.Status: "Done" -> "Open"']);
    assert.deepEqual(p._errors, []);
    // Going back: 1.281.1 reads what this build saved.
    const mid = rows(now); const nowRead = await loadedActions(p);
    await now.close();
    const back = await openRobotWindows(browser, oldBuild, { count: 1, tenant: T });
    await back.open(back.pages[0]); await back.ready(back.pages[0]);
    assert.deepEqual(await loadedActions(back.pages[0]), nowRead);
    assert.deepEqual(diffRows(mid, rows(back)), []);
    await back.close();
  });

  test('a fix recorded in this build is read, and left whole, by 1.281.1', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 1 });
    const [a] = robot.pages;
    await robot.open(a); await robot.ready(a); await seed(a, { 'mfa-priv': 'fail' }, '2026-12-28'); await reload(robot, a);
    await complete(a, 'ACT-901', 'Enabled the policy');
    await until(() => act(robot, 'ACT-901').ScanProof);
    await until(() => false, 500);
    const mid = rows(robot); const nowRead = await loadedActions(a);
    await robot.close();
    const back = await openRobotWindows(browser, oldBuild, { count: 1, tenant: robot.T });
    await back.open(back.pages[0]); await back.ready(back.pages[0]);
    const oldRead = await loadedActions(back.pages[0]);
    const strip = (xs) => xs.map((x) => { const c = Object.assign({}, x); delete c.verify; return c; });
    assert.deepEqual(oldRead, strip(nowRead), '1.281.1 reads the same action, status Done included');
    assert.deepEqual(diffRows(mid, rows(back)), [], 'opening it there changes nothing');
    await back.close();
  });
});
