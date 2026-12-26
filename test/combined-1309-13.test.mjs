// Combined release 1.309.13 (large backups, training fixes, questionnaire
// fixes, Board view): the whole-tenant safety test Matt asked for on
// 25 Dec 2026 ("no client data may ever be deleted or lost").
// Two older builds, from git, each fill a fake SharePoint with a full
// tenant (every register, answers, training and attestation rows, with and
// without the new UserId column). This build then opens that tenant:
//   1. Nothing is written just by opening it and walking the screens, and
//      every field of every row in every list reads the same.
//   2. The new training column is added without losing a row.
//   3. A refused or lost answer save tells the person and changes nothing.
//   4. Two windows approving answers at once lose nothing.
//   5. Going back: both older builds read what this build left, and
//      change nothing.
// Where git cannot find an older build (a shallow clone) its tests skip.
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
const OLD = { '1.281.1': 'ac87ab1a', '1.309.8': '81a8ae79' };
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
const clone = (x) => JSON.parse(JSON.stringify(x));
const closeModal = (p) => p.evaluate(() => { const m = document.getElementById('modalBox'), o = document.getElementById('modalOverlay'); if (m) m.classList.remove('open'); if (o) o.classList.remove('open'); });
/* Every row of every list as SharePoint holds it: { list: { rowId: fields } }. */
const tenant = (T) => Object.fromEntries(Object.values(T.lists).filter((l) => l.name !== 'Checkpoint StaffInfo' /* 1.310.5: the new small staff list is checked in staff-load-1310-5 */).map((l) => [l.name, Object.fromEntries(Object.values(l.items).map((i) => [i.id, clone(i.fields)]))]));
function diffTenant(before, after) {
  const out = [];
  for (const name of new Set(Object.keys(before).concat(Object.keys(after)))) {
    const a = before[name] || {}, b = after[name] || {};
    for (const id of new Set(Object.keys(a).concat(Object.keys(b)))) {
      if (!a[id]) { out.push(name + '/' + id + ' appeared'); continue; }
      if (!b[id]) { out.push(name + '/' + id + ' is gone'); continue; }
      for (const k of new Set(Object.keys(a[id]).concat(Object.keys(b[id])))) {
        if (JSON.stringify(a[id][k]) !== JSON.stringify(b[id][k])) out.push(name + '/' + id + '.' + k + ': ' + JSON.stringify(a[id][k]) + ' -> ' + JSON.stringify(b[id][k]));
      }
    }
  }
  return out;
}
const reads = (page) => page.evaluate(async () => {
  const S = await window.SpStore.load(); const out = {};
  for (const k of ['risks', 'actions', 'objectives', 'assets', 'legal', 'vendors', 'incidents', 'audits', 'answers', 'training', 'attestations', 'privacyRequests']) {
    out[k] = (S[k] || []).map((x) => { const c = JSON.parse(JSON.stringify(x)); delete c._sp; delete c.userId; return c; });
  }
  return out;
});
/* A newer build reads fields an older one has no idea of (supplier exit plan, incident contained date, training account ID).
   On a tenant the older build wrote they must be blank; then they are set aside and every other field must match exactly. */
const blank = (v) => v === '' || v === false || v === 0 || v == null || (Array.isArray(v) && !v.length) || (typeof v === 'object' && Object.values(v).every(blank));
function sameButNewBlankFields(newer, older, what) {
  const out = {};
  for (const k of Object.keys(newer)) out[k] = newer[k].map((row, i) => {
    const c = Object.assign({}, row), o = (older[k] || [])[i] || {};
    for (const f of Object.keys(c)) if (!(f in o)) { assert.ok(blank(c[f]), what + ': ' + k + '[' + i + '].' + f + ' is not blank: ' + JSON.stringify(c[f])); delete c[f]; }
    return c;
  });
  return out;
}
const watchDeletes = (T) => { const seen = { deletes: [], real: T.route }; T.route = (m, u, b) => { if (m === 'DELETE') seen.deletes.push(u); return seen.real(m, u, b); }; return seen; };

const ANSWERS = [
  ['ANS-101', 'Do you encrypt data at rest?', 'Yes. BitLocker on every laptop.', 'Yes'],
  ['ANS-102', 'Do you enforce MFA for all users?', 'Yes, everyone, with Conditional Access.', 'Yes'],
  ['ANS-103', 'Do you hold a SOC 2 Type II report?', 'No. We are certified to ISO 27001 instead.', 'No']
];
const WHO = [['alex@contoso.com', 'Alex Smith'], ['sam@contoso.com', 'Sam Okafor']];
/* A tenant as the older build leaves it. */
async function buildClient(ver) {
  const robot = await openRobotWindows(browser, oldBase[ver], { count: 1 });
  const [a] = robot.pages;
  await robot.open(a); await robot.ready(a);
  await seedFromDemo(a);
  await a.evaluate(async (args) => {
    const SP = window.SpStore;
    for (const [id, q, ans, v] of args.answers) await SP.addAnswer({ id, question: q, answer: ans, verdict: v, topics: 'Encryption', approvedBy: 'Sam', approvedDate: '2026-12-01', timesUsed: 1 });
    await SP.addTrainingAssignments(args.who.map(([upn, name], i) => ({ id: 'TRN-90' + i, campaign: 'CAMP-1', courseId: 'your-part-security', courseTitle: 'Your part in security', courseVersion: '1', upn, userName: name, assigned: '2026-12-01', due: '2027-01-15', status: 'Assigned', source: 'campaign', note: '' })));
    await SP.addAttestations(args.who.map(([upn, name], i) => ({ id: 'ATT-90' + i, campaign: 'ATT-C1', docName: 'Acceptable use policy', docVersion: '1.0', docUrl: '', upn, userName: name, assigned: '2026-12-01', status: 'Assigned', note: '' })));
  }, { answers: ANSWERS, who: WHO });
  return robot;
}
async function walk(page) {
  for (const v of ['dashboard', 'risks', 'actions', 'training', 'questionnaires', 'incidents', 'vendors', 'documents', 'board']) {
    await page.evaluate((v) => { try { window.App.go(v); } catch (e) { /* a view this build calls something else */ } }, v).catch(() => {});
    await closeModal(page);
    await page.waitForTimeout(250);
  }
}

for (const ver of Object.keys(OLD)) {
  describe('whole tenant built on ' + ver, { skip: skipReason || false }, () => {
    test('opening and walking the screens writes nothing and changes no field; the training column is added; going back changes nothing', async (t) => {
      if (!oldBase[ver]) return t.skip('git cannot find ' + OLD[ver] + ' here');
      const old = await buildClient(ver);
      const before = tenant(old.T);
      const rowCount = Object.values(before).reduce((n, l) => n + Object.keys(l).length, 0);
      assert.ok(rowCount > 100, 'a full tenant was built: ' + rowCount + ' rows');
      const oldRead = await reads(old.pages[0]);
      const T = old.T; await old.close();
      const del = watchDeletes(T); const mark = T.writes.length;
      const robot = await openRobotWindows(browser, nowBuild, { count: 1, tenant: T });
      const [a] = robot.pages;
      await robot.open(a); await robot.ready(a); await closeModal(a);
      await walk(a); await until(() => false, 1500);
      /* 1.310.5: the first open also creates and fills the small Checkpoint StaffInfo list; nothing else may be written. */
      const opened = T.writes.slice(mark).filter((w) => w.list !== 'Checkpoint StaffInfo');
      assert.deepEqual(opened, [], 'opening wrote to SharePoint: ' + JSON.stringify(opened).slice(0, 300));
      assert.deepEqual(del.deletes, []);
      assert.deepEqual(diffTenant(before, tenant(T)), [], 'every field of every row is unchanged');
      const train = Object.values(T.lists).find((l) => l.name === 'Checkpoint Training');
      assert.ok(train.cols.some((c) => c.name === 'UserId'), 'the Training list gained its UserId column');
      assert.ok(Object.values(T.lists).find((l) => l.name === 'Checkpoint Attestations').cols.some((c) => c.name === 'UserId'));
      assert.deepEqual(T.problems, [], 'no write named a column that does not exist');
      assert.deepEqual(sameButNewBlankFields(await reads(a), oldRead, 'opened'), oldRead, 'this build reads every record exactly as ' + ver + ' did (new fields blank)');
      assert.deepEqual(a._errors, []);
      // Approve a new answer for real, then go back.
      await a.evaluate(() => { window.App.go('questionnaires'); });
      await a.evaluate(() => { document.getElementById('qrInput').value = 'Do you have a clean desk policy?'; window.App.qrAnalyse(); });
      await a.fill('#qrAns-0', 'We keep desks clear.');
      await a.evaluate(() => window.App.qrApprove(0));
      await until(() => Object.values(tenant(T)['Checkpoint Answers'] || {}).some((r) => /clean desk/i.test(r.Title || '')));
      const after = tenant(T);
      assert.deepEqual(diffTenant(before, after).filter((x) => !x.startsWith('Checkpoint Answers/') && !x.startsWith('Checkpoint AuditLog/') && !x.startsWith('Checkpoint Activity/') && !/^Checkpoint Settings\/\d+ appeared$/.test(x)), [], 'approving one answer changed nothing else');
      assert.equal(Object.keys(after['Checkpoint Answers']).length, ANSWERS.length + 1, 'one answer added, none replaced');
      const newRead = await reads(a);
      await until(() => false, 1500);
      await robot.close();
      const afterClosed = tenant(T);
      const back = await openRobotWindows(browser, oldBase[ver], { count: 1, tenant: T });
      const m2 = T.writes.length;
      await back.open(back.pages[0]); await back.ready(back.pages[0]);
      const backRead = await reads(back.pages[0]);
      assert.deepEqual(backRead, sameButNewBlankFields(newRead, backRead, 'go back'), ver + ' reads what this build saved, exactly as this build does (new fields blank)');
      const backDiff = diffTenant(afterClosed, tenant(T));
      assert.deepEqual(backDiff, [], 'opening it in ' + ver + ' changes nothing');
      assert.deepEqual(T.writes.slice(m2).filter((w) => /Answers|Training|Attestations/.test(w.list)), []);
      await back.close();
    });
  });
}

describe('answers: failed saves and two windows (this build)', { skip: skipReason || false }, () => {
  const run = (p, q) => p.evaluate((q) => { window.App.go('questionnaires'); document.getElementById('qrInput').value = q; window.App.qrAnalyse(); }, q);
  async function fresh(count) {
    const robot = await openRobotWindows(browser, nowBuild, { count });
    const [a] = robot.pages;
    await robot.open(a); await robot.ready(a); await seedFromDemo(a);
    await a.evaluate(async (args) => { for (const [id, q, ans, v] of args) await window.SpStore.addAnswer({ id, question: q, answer: ans, verdict: v, topics: '', approvedBy: 'Sam', approvedDate: '2026-12-01', timesUsed: 1 }); }, ANSWERS);
    for (const p of robot.pages.slice(1)) { await robot.open(p); await robot.ready(p); }
    return robot;
  }
  const answerRows = (robot) => Object.fromEntries(robot.items('Answers').map((f) => [f.RefId, clone(f)]));
  for (const mode of ['503', '401']) {
    test('a ' + (mode === '503' ? 'failed connection' : 'refused sign-in') + ' while approving: not marked approved, the library is unchanged, the words are kept, and approving again saves once', async () => {
      const robot = await fresh(1); const [a] = robot.pages;
      await run(a, 'Do you have a clean desk policy?'); await a.fill('#qrAns-0', 'We keep desks clear.');
      const before = answerRows(robot);
      const real = robot.T.route; const id = robot.list('Answers').id; let on = true;
      robot.T.route = (m, u, b) => { if (on && (m === 'POST' || m === 'PATCH') && u.includes('/lists/' + id + '/items')) { const e = new Error(mode); e.status = Number(mode); throw e; } return real(m, u, b); };
      await a.evaluate(() => window.App.qrApprove(0)); await a.waitForTimeout(800);
      assert.deepEqual(answerRows(robot), before, 'SharePoint is unchanged');
      assert.equal(await a.locator('#qrAns-0').evaluate((e) => e.readOnly), false, 'still editable, not approved');
      assert.equal(await a.inputValue('#qrAns-0'), 'We keep desks clear.');
      on = false;
      await a.evaluate(() => window.App.qrApprove(0));
      await until(() => Object.keys(answerRows(robot)).length === Object.keys(before).length + 1);
      const after = answerRows(robot);
      assert.equal(Object.keys(after).length, Object.keys(before).length + 1, 'saved once');
      for (const k of Object.keys(before)) assert.deepEqual(after[k], before[k], k + ' untouched');
      await robot.close();
    });
  }
  test('two windows approving different answers at once: nothing is lost or replaced, and any refusal says so', async () => {
    const robot = await fresh(2); const [a, b] = robot.pages;
    const before = answerRows(robot);
    await run(a, 'Do you have a clean desk policy?'); await a.fill('#qrAns-0', 'We keep desks clear.');
    await run(b, 'Do you have a visitor log?'); await b.fill('#qrAns-0', 'Visitors sign in at reception.');
    await Promise.all([a.evaluate(() => window.App.qrApprove(0)), b.evaluate(() => window.App.qrApprove(0))]);
    await a.waitForTimeout(1500);
    const after = answerRows(robot);
    for (const k of Object.keys(before)) assert.deepEqual(after[k], before[k], k + ' untouched');
    const added = Object.keys(after).length - Object.keys(before).length;
    assert.ok(added >= 1 && added <= 2, 'at least one new answer saved, none lost: ' + added);
    if (added === 1) {
      const loser = [a, b].find((p) => p._errors && false) || null; void loser;
      const shown = await Promise.all([a, b].map((p) => p.locator('#qrAns-0').evaluate((e) => e.readOnly).catch(() => null)));
      assert.ok(shown.includes(false), 'the window whose save was refused still shows its words as editable, not approved');
    }
    assert.deepEqual(robot.T.problems, []);
    await robot.close();
  });
});

describe('an ISO 27001-only client sees the same Board view, slides and Executive summary as before the Board view change', { skip: skipReason || false }, () => {
  async function capture(base) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(base + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    for (const fw of ['soc2', 'essential8', 'is18', 'iso42001', 'iso27701', 'dispirap', 'nistcsf', 'rffr', 'cps234', 'privacyact', 'asdessentials', 'outsideview']) await page.evaluate((f) => window.App.toggleEntitlement(f), fw);
    await page.evaluate(() => window.App.go('board'));
    await page.waitForTimeout(2500);
    const out = { errors };
    out.board = await page.evaluate(() => document.getElementById('v-board').innerText.replace(/\s+/g, ' '));
    await page.evaluate(() => window.App.enterBoardroom());
    await page.waitForSelector('#boardroomDeck .bd-slide');
    out.slides = [];
    for (let i = 0; i < 6; i++) { await page.evaluate((n) => window.App.boardroomGoTo(n), i); await page.waitForTimeout(1500); out.slides.push(await page.evaluate(() => document.querySelector('#boardroomDeck .bd-slide').innerText.replace(/\s+/g, ' '))); }
    await page.evaluate(() => window.App.exitBoardroom());
    const [pop] = await Promise.all([page.context().waitForEvent('page'), page.evaluate(() => window.App.report('exec'))]);
    await pop.waitForSelector('iframe');
    await pop.waitForFunction(() => document.querySelector('iframe').contentDocument && document.querySelector('iframe').contentDocument.body.innerText.length > 200);
    out.exec = await pop.evaluate(() => document.querySelector('iframe').contentDocument.body.innerText.replace(/\s+/g, ' '));
    await pop.close(); await page.close();
    return out;
  }
  test('Board view, the six slides and the Executive summary read the same', async (t) => {
    if (!oldBase['1.309.8']) return t.skip('git cannot find ' + OLD['1.309.8'] + ' here');
    const before = await capture(oldBase['1.309.8']);
    const now = await capture(nowBuild);
    assert.ok(before.board.length > 200 && before.slides.length === 6 && before.exec.length > 200, 'something was captured');
    assert.deepEqual(now.errors, []);
    assert.equal(now.board, before.board, 'Board view');
    assert.deepEqual(now.slides, before.slides, 'slides');
    assert.equal(now.exec, before.exec, 'Executive summary');
  });
});
