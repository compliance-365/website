// The simpler Management review page and the automated review (1.309.14): one sentence on where the review
// stands, suggestions that are only drafts until a person accepts them, nothing created until the review is saved,
// and every button the old page had still reachable.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startStaticServer } from './helpers/two-windows.mjs';

const require = createRequire(import.meta.url);
const L = require('../public/checkpoint/lib.js');

describe('suggested decisions (rules on the client\'s own data)', () => {
  const data = { today: '2026-12-25', defaultOwner: 'Sam Okafor',
    overdueActions: [{ id: 'ACT-004', title: 'Phishing simulation', due: '15 Nov 2026' }, { id: 'ACT-006', title: 'x', due: '1 Dec 2026' }],
    riskAbove: [{ id: 'R-002', title: 'No restore path', owner: 'S. Okafor', band: 'Critical' }, { id: 'R-001', title: 'Supplier access', owner: '', band: 'High' }],
    objectivesBad: [{ id: 'OBJ-2', title: 'Certify', owner: 'S. Okafor', status: 'At risk' }],
    openNCs: [{ id: 'ACT-007', title: 'Inventory gaps', owner: 'K. Patel' }], openIncidents: [{ id: 'INC-3', title: 'Wrong recipient', owner: '', severity: 'High' }],
    legalToConfirm: 2, noScan: true, noAudit: true };
  test('each suggestion has a reason, an owner and a date, and its input', () => {
    const s = L.mrSuggestions(data);
    assert.deepEqual(s.map((x) => x.key), ['actions-overdue', 'risk:R-002', 'risk:R-001', 'obj:OBJ-2', 'nc:ACT-007', 'inc:INC-3', 'legal', 'scan', 'audit']);
    for (const x of s) { assert.ok(x.title && x.why && x.input && /^\d{4}-\d{2}-\d{2}$/.test(x.due), x.key); }
    assert.equal(s.find((x) => x.key === 'risk:R-002').owner, 'S. Okafor', 'the item\'s own owner');
    assert.equal(s.find((x) => x.key === 'risk:R-001').owner, 'Sam Okafor', 'the ISMS owner when the item has none');
    assert.equal(s.find((x) => x.key === 'risk:R-002').due, '2027-01-08', 'critical: 14 days');
    assert.equal(s.find((x) => x.key === 'risk:R-001').due, '2027-01-24', 'high: 30 days');
    assert.match(s[0].title, /Clear the 2 overdue actions, starting with ACT-004/);
  });
  test('nothing in the records means nothing is suggested, and the list is capped', () => {
    assert.deepEqual(L.mrSuggestions({ today: '2026-12-25' }), []);
    const many = Array.from({ length: 20 }, (_, i) => ({ id: 'R-' + i, title: 't', owner: 'a', band: 'High' }));
    assert.ok(L.mrSuggestions({ today: '2026-12-25', riskAbove: many }).length <= 12);
  });
  test('draft agenda follows the clause and says when a figure is missing', () => {
    const t = L.mrAgendaText({ date: '2026-12-25', chair: 'Mei', facts: { issues: '1 risk added' } }, 'AIMS');
    assert.match(t, /DRAFT agenda/); assert.match(t, /of the AIMS/); assert.match(t, /1 risk added/);
    assert.match(t, /No figure recorded: raise it at the meeting\./);
  });
  test('open actions from any earlier review are carried forward until closed', () => {
    const acts = [{ id: 'A1', src: 'Management review MR-001', status: 'Open' }, { id: 'A2', src: 'Management review MR-000', status: 'Open' }, { id: 'A3', src: 'Management review MR-000', status: 'Done' }, { id: 'A4', src: 'x', status: 'Open' }];
    assert.deepEqual(L.mrPriorActions(acts, { id: 'MR-001' }, true).map((a) => a.id), ['A1', 'A2']);
    assert.deepEqual(L.mrPriorActions(acts, { id: 'MR-001' }).map((a) => a.id), ['A1'], 'two arguments behave as before');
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
const state = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('checkpoint-demo-v8')));
async function open(width) {
  const ctx = await browser.newContext({ viewport: { width: width || 1280, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  page._errors = [];
  page.on('pageerror', (e) => page._errors.push(String(e)));
  await page.goto(srv.baseUrl + '/checkpoint/index.html?demo=1&view=reviews', { waitUntil: 'networkidle' });
  await page.waitForSelector('#mrStatusCard .mr-head');
  page._ctx = ctx;
  return page;
}
const close = async (page) => { assert.deepEqual(page._errors, []); await page._ctx.close(); };

describe('the page', { skip: skipReason || false }, () => {
  test('one sentence, one main button; the status follows the latest review', async () => {
    const page = await open();
    const card = () => page.locator('#mrStatusCard').innerText();
    assert.match(await card(), /Last review: .*\(MR-001\)\. Incomplete\.[\s\S]*Hold a review[\s\S]*See what is missing/);
    const today = await page.evaluate(() => window.CheckpointLib.todayStr());
    const seed = (rev) => page.evaluate((rev) => { const k = 'checkpoint-demo-v8', st = JSON.parse(localStorage.getItem(k)); st.reviews = rev; localStorage.setItem(k, JSON.stringify(st)); }, rev);
    const inputs = JSON.stringify({ priorActions: 'a', issues: 'b', interestedParties: 'c', performance: 'd', feedback: 'e', riskStatus: 'f', improvement: 'g' });
    const concl = { suitable: { answer: 'yes' }, adequate: { answer: 'yes' }, effective: { answer: 'yes' } };
    await seed([]);
    await page.reload({ waitUntil: 'networkidle' });
    assert.match(await card(), /No management review has been recorded\.[\s\S]*every year/);
    await seed([{ id: 'MR-001', date: '2026-06-01', attendees: 'A', inputs, decisions: '', nextDue: '2026-12-01', record: JSON.stringify({ v: 2, chair: 'Mei', conclusion: concl }) }]);
    await page.reload({ waitUntil: 'networkidle' });
    assert.match(await card(), /Waiting for sign-off\.[\s\S]*was due 1 Dec 2026, \d+ days ago/);
    assert.equal(await page.locator('#mrStatusCard .btn').count(), 2);
    await seed([{ id: 'MR-001', date: '2026-12-01', attendees: 'A', inputs, decisions: '', nextDue: '2027-12-01', record: JSON.stringify({ v: 2, chair: 'Mei', conclusion: concl, signedOffBy: 'Mei' }) }]);
    await page.reload({ waitUntil: 'networkidle' });
    assert.match(await card(), /Complete\.[\s\S]*is due 1 Dec 2027, in \d+ days/);
    assert.equal(await page.locator('#mrStatusCard .btn').count(), 1, 'one obvious next step');
    assert.ok(today);
    await close(page);
  });

  test('every button the old page had is still reachable', async () => {
    const page = await open();
    const has = (sel) => page.locator('#v-reviews ' + sel).count();
    for (const sel of ['[data-action="App.recordManagementReview"]', '[data-action="App.openSecurityReview"]', '[data-action="App.setupSecurityReview"]', '[data-action="App.report"][data-id="changelog"]', '[data-action="App.topMgmtInterview"]', '[data-action="App.exportCsv"][data-id="reviews"]', '[data-action="App.openReview"]', '#mrCoverage .sr-cov-cell']) {
      assert.ok(await has(sel) > 0, sel);
    }
    // The month in brief, year of reviews and top management record sit with the meeting.
    assert.ok(await page.locator('#secReviewCard .sr-records button').count() >= 3);
    await close(page);
  });

  test('suggestions are drafts: nothing is created until the review is saved, and the conclusion is never pre-selected', async () => {
    const page = await open();
    const before = await state(page);
    await page.evaluate(() => { window.App.toggleAddReview(); window._mr.chair = 'Mei Chen'; window._mr.attendees = 'Mei Chen'; window.App.mrStep(3); });
    assert.match(await page.locator('#mrWizard').innerText(), /Suggested by your records\s*Draft[\s\S]*Nothing is added until you accept it/);
    const n = await page.locator('#mrWizard .mr-sg').count();
    assert.ok(n >= 3, 'the demo has overdue actions, risks and objectives to suggest');
    for (const k of ['suitable', 'adequate', 'effective']) assert.equal(await page.locator('#naMRc_' + k).inputValue(), '', k + ' is not pre-selected');
    assert.equal(await page.evaluate(() => Object.keys(window._mr.conclusion).length), 0);
    await page.locator('#mrWizard .mr-sg button:has-text("Accept")').first().click();
    assert.equal(await page.locator('#mrWizard .mr-sg').count(), n - 1);
    assert.equal(await page.evaluate(() => window._mr.actions.length), 1);
    assert.ok(await page.locator('#mrWizard .mr-act input').first().inputValue(), 'the accepted action can be reworded');
    await page.locator('#mrWizard .mr-sg button:has-text("Not now")').first().click();
    assert.equal(await page.locator('#mrWizard .mr-sg').count(), n - 2);
    await page.evaluate(() => window.App.mrSaveDraft && window.App.mrSaveDraft());
    const mid = await state(page);
    assert.equal(mid.actions.length, before.actions.length, 'accepting only fills the draft');
    assert.equal(mid.reviews.length, before.reviews.length);
    await close(page);
  });

  test('inputs step: a draft summary from the records, last review\'s open actions carried forward, a draft agenda', async () => {
    const page = await open();
    await page.evaluate(() => { window.App.toggleAddReview(); window.App.mrStep(2); });
    const t = await page.locator('#mrWizard').innerText();
    assert.match(t, /What changed\s*Draft summary, from your records/);
    assert.match(t, /posture score|No posture scan has been run/i);
    assert.match(t, /security incident|No security incidents/);
    await page.evaluate(() => window.App.mrStep(1));
    await page.locator('#mrWizard .mr-agenda > summary').click();
    assert.match(await page.locator('#mrWizard .mr-pre').innerText(), /DRAFT agenda[\s\S]*9\.3\.2 a[\s\S]*Decisions: improvements, changes, resources, actions/);
    await close(page);
  });

  test('phone width: the page and the form fit without sideways scrolling', async () => {
    const page = await open(390);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'page');
    await page.evaluate(() => { window.App.toggleAddReview(); window.App.mrStep(3); });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'form');
    await close(page);
  });
  test('polish: no "(s)" in the summary, five suggestions then Show more, quiet buttons, text boxes grow, phone cards', async () => {
    const page = await open();
    await page.evaluate(() => { window.App.toggleAddReview(); window.App.mrStep(2); });
    const facts = await page.evaluate(() => window.App.autoReviewInputs());
    assert.doesNotMatch(Object.values(facts).join(' '), /\(s\)/, 'plain counts, not action(s)');
    // each input box is as tall as its text
    const cut = await page.evaluate(() => Array.from(document.querySelectorAll('#mrWizard textarea.mini')).filter((t) => t.scrollHeight > t.clientHeight + 2).length);
    assert.equal(cut, 0, 'no text box cuts its text off');
    await page.evaluate(() => window.App.mrStep(3));
    const n = await page.evaluate(() => ({ shown: document.querySelectorAll('#mrWizard .mr-sugg > .mr-sg').length, more: !!document.querySelector('#mrWizard .mr-sugg-more > summary'), orange: Array.from(document.querySelectorAll('#mrWizard button.btn')).filter((b) => !/ghost|quiet|sm/.test(b.className)).length }));
    assert.ok(n.shown <= 5, 'at most five suggestions up front');
    assert.equal(n.orange <= 1, true, 'one orange button on the step');
    await close(page);
    const ph = await open(390);
    await ph.waitForFunction(() => document.getElementById('reviewRows').closest('table').classList.contains('stack-tbl'), null, { timeout: 4000 });
    assert.ok(await ph.evaluate(() => getComputedStyle(document.querySelector('#reviewRows tr')).display === 'block'), 'reviews table stacks as cards on a phone');
    await close(ph);
  });
});
