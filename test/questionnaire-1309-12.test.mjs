// Checkpoint 1.309.12: the security questionnaire's wrong-answer and
// lost-work faults found in the 25 Dec 2026 review.
//  - a merely similar library answer is a suggestion, never the answer
//  - an existing library answer is never overwritten or removed
//  - a Yes needs evidence (fresh scan, linked evidence or a record); no
//    draft is ever written for a pen test or an audit/certification claim
//  - typed answers survive leaving the page and a reload
//  - the CSV export cannot run as an Excel formula
// Browser tests run the demo; the saving tests use the fake SharePoint.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import CheckpointLib from '../public/checkpoint/lib.js';
import { startStaticServer, openTwoWindows } from './helpers/two-windows.mjs';

const L = CheckpointLib;
const ctl = (id, st, over) => Object.assign({ id, t: 'Control ' + id, app: true, st }, over);
const lib1 = (id, question, answer, verdict, approvedDate) => ({ id, question, answer, verdict: verdict || 'Yes', approvedBy: 'A', approvedDate: approvedDate || '2026-12-01', timesUsed: 1 });
const strict = (o) => Object.assign({ requireEvidence: true, today: '2026-12-25', answerMaxAgeDays: 360, registers: { risks: 0, aiSystems: 0 } }, o);

describe('reuse is only for the same question', () => {
  const library = [lib1('ANS-001', 'Do you encrypt data at rest?', 'Yes. BitLocker on every laptop.')];
  test('"at rest" is not "in transit": suggestion only, nothing drafted', () => {
    const r = L.assessQuestion('Do you encrypt data in transit?', strict({ library, controls: [] }));
    assert.equal(r.source, 'none'); assert.equal(r.draft, ''); assert.equal(r.libraryId, null);
    assert.equal(r.suggestion.id, 'ANS-001');
  });
  test('"all users" is not "administrators"', () => {
    const r = L.assessQuestion('Do you enforce MFA for administrators?', strict({ library: [lib1('ANS-002', 'Do you enforce MFA for all users?', 'Yes, everyone.')], controls: [] }));
    assert.equal(r.source, 'none'); assert.ok(r.suggestion);
  });
  test('the same question in other case and punctuation is reused', () => {
    const r = L.assessQuestion('DO YOU ENCRYPT DATA AT REST', strict({ library, controls: [] }));
    assert.equal(r.source, 'library'); assert.equal(r.libraryId, 'ANS-001'); assert.equal(r.suggestion, null);
  });
  test('a reused answer approved on Partial evidence, or past the review interval, carries a warning', () => {
    const p = L.assessQuestion('Do you encrypt data at rest?', strict({ library: [lib1('ANS-9', 'Do you encrypt data at rest?', 'Yes.', 'Partial')], controls: [] }));
    assert.match(p.reuseWarnings.join(' '), /only said Partial/); assert.notEqual(p.confidence, 'High');
    const old = L.assessQuestion('Do you encrypt data at rest?', strict({ library: [lib1('ANS-9', 'Do you encrypt data at rest?', 'Yes.', 'Yes', '2025-01-01')], controls: [] }));
    assert.match(old.reuseWarnings.join(' '), /2025-01-01/);
    const fresh = L.assessQuestion('Do you encrypt data at rest?', strict({ library, controls: [] }));
    assert.deepEqual(fresh.reuseWarnings, []);
  });
});

describe('a Yes needs evidence', () => {
  const mfa = [ctl('A.8.5', 'Implemented'), ctl('A.5.17', 'Implemented')];
  test('Implemented with nothing linked, scanned or recorded is Partial', () => {
    const r = L.assessQuestion('Do you enforce MFA?', strict({ controls: mfa, results: {} }));
    assert.equal(r.verdict, 'Partial'); assert.equal(r.draft, ''); assert.deepEqual(r.needsEvidence.sort(), ['A.5.17', 'A.8.5']);
    assert.match(r.evidence.join('|'), /no evidence linked/);
  });
  test('linked evidence, or a passing scan, makes it a Yes', () => {
    const linked = L.assessQuestion('Do you enforce MFA?', strict({ controls: mfa.map((c) => ({ ...c, evidenceUrl: 'https://x/e' })), results: {} }));
    assert.equal(linked.verdict, 'Yes');
    const scanned = L.assessQuestion('Do you enforce MFA?', strict({ controls: mfa, results: { 'mfa-all': 'pass' } }));
    assert.equal(scanned.verdict, 'Yes');
  });
  test('the Trust Center keeps its own rule (not strict)', () => {
    const r = L.assessQuestion('x', { controls: mfa, results: {}, topicKeys: ['mfa'], library: [] });
    assert.equal(r.verdict, 'Yes');
  });
  test('a pen test, a SOC 2 report or a certificate is never drafted as a Yes', () => {
    const c = strict({ controls: ['A.8.8', 'A.8.29', 'A.5.35', 'A.5.36'].map((i) => ctl(i, 'Implemented', { evidenceUrl: 'https://x' })) });
    for (const q of ['Do you perform independent penetration testing?', 'Do you hold a SOC 2 Type II report?', 'Are you ISO 27001 certified?']) {
      const r = L.assessQuestion(q, c);
      assert.equal(r.draft, '', q); assert.equal(r.verdict, 'Not evidenced', q); assert.ok(r.cautions.length, q);
    }
  });
  test('"TLS certificates" is a TLS question, not a certification question', () => {
    assert.deepEqual(L.matchQuestionTopics('Do you use valid TLS certificates?').map((t) => t.key), ['encrypttransit']);
  });
});

describe('export cannot run as a formula', () => {
  test('cells that start with = + - @ are neutralised', () => {
    const rows = L.csvSafeRows([['#', 'Question', 'Answer'], [1, '=HYPERLINK("http://x")', '-1+1'], [2, '@SUM(A1)', 'Yes.']]);
    assert.equal(rows[1][1][0], "'"); assert.equal(rows[1][2][0], "'"); assert.equal(rows[2][1][0], "'"); assert.equal(rows[2][2], 'Yes.');
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let server, baseUrl, browser;
if (!skipReason) {
  ({ server, baseUrl } = await startStaticServer());
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

async function demo() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page._errors = []; page.on('pageerror', (e) => page._errors.push(String(e)));
  await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.App.go('questionnaires'));
  await page.waitForSelector('#qrInput', { state: 'attached' });
  return page;
}
const run = async (page, q) => { await page.evaluate((q) => { document.getElementById('qrInput').value = q; window.App.qrAnalyse(); }, q); };
const libRows = (page) => page.evaluate(() => [...document.querySelectorAll('#ansRows tr')].map((r) => r.innerText.replace(/\s+/g, ' ')));

describe('questionnaire screen (demo)', { skip: skipReason || false }, () => {
  test('go back: a typed answer survives leaving the page and a reload', async () => {
    const page = await demo();
    await run(page, 'Do you have a clean desk policy?');
    await page.fill('#qrAns-0', 'My typed answer');
    await page.evaluate(() => window.App.go('risks')); await page.evaluate(() => window.App.go('questionnaires'));
    assert.equal(await page.inputValue('#qrAns-0'), 'My typed answer');
    await page.evaluate(() => window.App.go('questionnaires'));
    assert.equal(await page.inputValue('#qrAns-0'), 'My typed answer', 'a redraw keeps it');
    await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(1500); await page.keyboard.press('Escape');
    await page.evaluate(() => window.App.go('questionnaires')); await page.waitForTimeout(300);
    assert.equal(await page.inputValue('#qrAns-0'), 'My typed answer', 'and so does a reload');
    await page.evaluate(() => window.App.qrClear());
    await page.evaluate(() => window.App.go('questionnaires'));
    assert.equal(await page.locator('#qrAns-0').count(), 0, 'Clear removes the kept draft');
    assert.deepEqual(page._errors, []); await page.close();
  });

  test('approving a different question never changes an existing library answer', async () => {
    const page = await demo();
    await run(page, 'Do you encrypt data at rest?');
    await page.fill('#qrAns-0', 'Yes. All laptops use BitLocker.');
    await page.evaluate(() => window.App.qrApprove(0)); await page.waitForTimeout(300);
    const before = await libRows(page);
    await run(page, 'Do you encrypt data in transit?');
    assert.equal(await page.inputValue('#qrAns-0'), '', 'the at-rest answer is not filled in');
    assert.match(await page.locator('#qrWorkspace').innerText(), /similar question is in your library/);
    await page.fill('#qrAns-0', 'Yes. TLS 1.2 or higher is required.');
    await page.evaluate(() => window.App.qrApprove(0)); await page.waitForTimeout(300);
    const after = await libRows(page);
    assert.equal(after.length, before.length + 1, 'a new answer was added');
    for (const row of before) assert.ok(after.includes(row), 'unchanged: ' + row.slice(0, 60));
    assert.equal(await page.locator('#qrAns-0').evaluate((e) => e.readOnly), true, 'approved text is locked');
    await page.close();
  });

  test('the suggestion is used only when asked for, and becomes a new answer', async () => {
    const page = await demo();
    await run(page, 'Do you have a documented incident response procedure?');
    assert.equal(await page.inputValue('#qrAns-0'), '');
    const n = (await libRows(page)).length;
    await page.evaluate(() => window.App.qrUseSuggestion(0));
    assert.match(await page.inputValue('#qrAns-0'), /incident response plan/);
    assert.match(await page.locator('#qrWorkspace').innerText(), /Starting point from ANS-003/);
    await page.evaluate(() => window.App.qrApprove(0)); await page.waitForTimeout(300);
    assert.equal((await libRows(page)).length, n + 1);
    await page.close();
  });

  test('exact reuse re-approved with the same words only records the confirmation', async () => {
    const page = await demo();
    await run(page, 'Do you have a documented incident response plan?');
    assert.match(await page.inputValue('#qrAns-0'), /incident response plan defines roles/);
    await page.evaluate(() => window.App.qrApprove(0)); await page.waitForTimeout(300);
    const rows = await libRows(page); const r3 = rows.find((r) => r.startsWith('ANS-003'));
    assert.match(r3, /Yes\. Our incident response plan defines roles, severity levels and notification timeframes, and is tested annually\./);
    assert.match(r3, /used 2×/);
    await page.close();
  });

  test('failed save: nothing is marked approved, the library is unchanged, the draft is kept', async () => {
    const page = await demo();
    await run(page, 'Do you have a clean desk policy?');
    await page.fill('#qrAns-0', 'We keep desks clear.');
    const before = await libRows(page);
    await page.evaluate(() => { window.DemoStore.addAnswer = async () => { throw new Error('save failed'); }; });
    await page.evaluate(() => window.App.qrApprove(0)); await page.waitForTimeout(300);
    assert.deepEqual(await libRows(page), before);
    assert.equal(await page.locator('#qrAns-0').evaluate((e) => e.readOnly), false, 'still editable, not approved');
    assert.equal(await page.inputValue('#qrAns-0'), 'We keep desks clear.');
    // And a failed re-approval of an exact reuse puts the entry back as it was.
    await run(page, 'Do you have a documented incident response plan?');
    const row3 = (await libRows(page)).find((r) => r.startsWith('ANS-003'));
    await page.evaluate(() => { window.DemoStore.updateAnswer = async () => { throw new Error('save failed'); }; });
    await page.evaluate(() => window.App.qrApprove(0)); await page.waitForTimeout(300);
    assert.equal((await libRows(page)).find((r) => r.startsWith('ANS-003')), row3);
    await page.close();
  });

  test('upgrade: answers saved by earlier versions are untouched by matching, suggesting and approving', async () => {
    const page = await demo();
    const snap = () => page.evaluate(() => JSON.stringify([...document.querySelectorAll('#ansRows tr')].map((r) => r.innerText)));
    const before = await snap();
    await run(page, 'Do you enforce MFA for administrators?\nAre backups performed regularly and are restores tested?\nDo you hold a SOC 2 Type II report?');
    assert.equal(await snap(), before, 'matching changes nothing');
    await page.evaluate(() => window.App.qrUseSuggestion(0)); await page.evaluate(() => window.App.qrUseSuggestion(1));
    assert.equal(await snap(), before, 'taking a suggestion changes nothing');
    await page.close();
  });
});

describe('two windows (fake SharePoint)', { skip: skipReason || false }, () => {
  const ans = (id, q, a, extra) => Object.assign({ Title: q, RefId: id, Answer: a, Verdict: 'Yes', Topics: 'Backup & restore', ApprovedBy: 'Sam', ApprovedDate: '2026-12-01', TimesUsed: '1' }, extra);
  test('two windows adding answers at once get different numbers and lose nothing', async () => {
    const t = await openTwoWindows(browser, baseUrl);
    t.seed('Answers', [ans('ANS-001', 'Do you back up?', 'Yes, daily.')]);
    await t.load(t.a); await t.load(t.b);
    const add = (p, q) => p.evaluate(async (q) => { const a = { id: 'ANS-002', question: q, answer: 'Yes.', verdict: 'Yes', topics: '', approvedBy: 'x', approvedDate: '2026-12-25', timesUsed: 1 }; try { await window.SpStore.addAnswer(a); return 'saved'; } catch (e) { return 'refused: ' + e.message; } }, q);
    const ra = await add(t.a, 'Q from A'); const rb = await add(t.b, 'Q from B');
    assert.equal(ra, 'saved'); assert.match(rb, /refused/);
    const rows = t.items('Answers');
    assert.equal(rows.length, 2); assert.equal(rows.find((r) => r.RefId === 'ANS-001').Answer, 'Yes, daily.');
    assert.deepEqual(t.problems, []); await t.close();
  });
  test('a window that confirms an answer again cannot overwrite words another window edited', async () => {
    const t = await openTwoWindows(browser, baseUrl);
    t.seed('Answers', [ans('ANS-001', 'Do you back up?', 'Yes, daily.')]);
    await t.load(t.a); await t.load(t.b);
    await t.a.evaluate(async () => { const a = window.__S.answers.find((x) => x.id === 'ANS-001'); a.answer = 'Yes, daily, with quarterly restore tests.'; await window.SpStore.updateAnswer(a); });
    await t.b.evaluate(async () => { const a = window.__S.answers.find((x) => x.id === 'ANS-001'); a.verdict = 'Partial'; a.approvedDate = '2026-12-26'; a.timesUsed = 2; await window.SpStore.updateAnswer(a); });
    const row = t.items('Answers')[0];
    assert.equal(row.Answer, 'Yes, daily, with quarterly restore tests.', 'the edited words stay');
    assert.equal(row.Verdict, 'Partial'); assert.equal(row.TimesUsed, '2');
    assert.deepEqual(t.problems, []); await t.close();
  });
});
