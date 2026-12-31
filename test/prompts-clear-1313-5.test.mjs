// 1.313.5: every "Do it" prompt must clear, or say what is left and who does it.
// Found by pressing each button on a made-up client (Checkpoint 1.312.5, 31 Dec 2026), not by comparing with the old build.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import CheckpointLib from '../public/checkpoint/lib.js';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows } from './helpers/robot-user.mjs';

const L = CheckpointLib;
const today = '2026-12-31';

describe('Annex A plan: documents with open questions', () => {
  const tpl = [{ id: 'scope-doc', title: 'ISMS Scope Document', controls: ['A.5.1'], frameworks: ['iso27001'] }];
  const ctl = [{ id: 'A.5.1', fw: 'iso27001', app: true, st: 'Not started' }];
  test('a draft that still has questions to answer points at the questions, not at Approve', () => {
    const plan = L.annexAPlan(ctl, { fw: 'iso27001', today, templates: tpl, docs: [{ tplId: 'scope-doc', status: 'Draft', blocked: true }] });
    assert.equal(plan[0].step, 'docGaps');
    assert.equal(L.ANNEX_STEPS.docGaps.by, 'you');
    assert.equal(L.ANNEX_STEPS.docGaps.action, 'App.orgProfileWizard');
  });
  test('a draft with no open questions still goes to Approve, and an approved one clears the step', () => {
    assert.equal(L.annexAPlan(ctl, { fw: 'iso27001', today, templates: tpl, docs: [{ tplId: 'scope-doc', status: 'Draft' }] })[0].step, 'doc');
    assert.equal(L.annexAPlan(ctl, { fw: 'iso27001', today, templates: tpl, docs: [{ tplId: 'scope-doc', status: 'Approved' }] })[0].step, 'evidence');
  });
});

describe('Annex A plan: scheduling the rhythm moves the step on', () => {
  test('after the rhythm is scheduled the control waits on completing the activity, not on scheduling', () => {
    const plan0 = L.planOperatingRhythm([], today, ['iso27001']);
    const cal = plan0.map((p, i) => ({ id: 'CAL-' + i, title: p.title, category: p.category, freq: p.freq, nextDue: p.nextDue, lastCompleted: '', notes: p.notes, status: 'Active' }));
    const ctl = [{ id: 'A.8.7', fw: 'iso27001', app: true, st: 'Not started' }];
    assert.equal(L.annexAPlan(ctl, { fw: 'iso27001', today, calendar: [] })[0].step, 'rhythm');
    assert.equal(L.annexAPlan(ctl, { fw: 'iso27001', today, calendar: cal })[0].step, 'rhythmRun');
    assert.equal(L.planOperatingRhythm(cal, today, ['iso27001']).length, 0, 'nothing is left to schedule');
  });
});

describe('internal audit: one answer on every screen', () => {
  const annexOnly = { id: 'AUD-1', status: 'Completed', completed: '2026-12-20', scope: 'Annex A (all themes)', summary: 'Done' };
  const full = { id: 'AUD-2', status: 'Completed', completed: '2026-12-21', scope: 'Clauses 4-10 (management system)', summary: 'Done' };
  test('an audit of Annex A alone is not an audit of Clauses 4 to 10', () => {
    assert.equal(L.fullClausesAudit([annexOnly], today), null);
    assert.equal(L.fullClausesAudit([annexOnly, full], today).id, 'AUD-2');
  });
  test('an audit more than a year old does not count', () => {
    assert.equal(L.fullClausesAudit([Object.assign({}, full, { completed: '2025-11-01' })], today), null);
  });
});

describe('first review clock: never reviewed is not overdue', () => {
  const log = [
    { targetType: 'Control', targetId: 'iso27001|A.5.2', action: 'Control status changed', before: 'In progress', after: 'Implemented', entryDateTime: '2026-12-30T01:00:00Z' },
    { targetType: 'Control', targetId: 'iso27001|A.5.3', action: 'Control status changed', before: 'In progress', after: 'Implemented', entryDateTime: '2026-08-01T01:00:00Z' },
    { targetType: 'Risk', targetId: 'R-001', action: 'Risk added', before: '', after: 'x', entryDateTime: '2026-12-30T01:00:00Z' },
    { targetType: 'Risk', targetId: 'R-002', action: 'Risk added manually', before: '', after: 'x', entryDateTime: '2026-06-01T01:00:00Z' }
  ];
  const ctl = (id, o) => Object.assign({ id, fw: 'iso27001', app: true, st: 'Implemented' }, o);
  test('a control marked Implemented yesterday is not due; one marked 5 months ago still is', () => {
    L.setReviewSinceSource(() => log);
    assert.equal(L.controlReviewStatus(ctl('A.5.2'), today, 90).due, false);
    const old = L.controlReviewStatus(ctl('A.5.3'), today, 90);
    assert.equal(old.due, true);
    assert.equal(old.neverVerified, true);
    assert.ok(old.daysOverdue > 0);
  });
  test('the interval the organisation set is used', () => {
    L.setReviewSinceSource(() => log);
    assert.equal(L.controlReviewStatus(ctl('A.5.3'), today, 365).due, false);
  });
  test('a control with no date in the log is still listed, so nothing old is hidden', () => {
    L.setReviewSinceSource(() => log);
    const r = L.controlReviewStatus(ctl('A.5.9'), today, 90);
    assert.equal(r.due, true);
    assert.equal(r.neverVerified, true);
    L.setReviewSinceSource(null);
    assert.equal(L.controlReviewStatus(ctl('A.5.2'), today, 90).due, true, 'with no log it keeps the old answer');
  });
  test('a verified control is judged from its verified date, as before', () => {
    L.setReviewSinceSource(() => log);
    assert.equal(L.controlReviewStatus(ctl('A.5.3', { verified: '2026-12-01' }), today, 90).due, false);
    assert.equal(L.controlReviewStatus(ctl('A.5.3', { verified: '2026-01-01' }), today, 90).due, true);
  });
  test('a risk added yesterday is not due; one added 7 months ago is', () => {
    L.setReviewSinceSource(() => log);
    assert.equal(L.riskReviewStatus({ id: 'R-001', status: 'Open' }, today, 90).due, false);
    assert.equal(L.riskReviewStatus({ id: 'R-002', status: 'Open' }, today, 90).due, true);
    assert.equal(L.riskReviewStatus({ id: 'R-009', status: 'Open' }, today, 90).due, true);
    L.setReviewSinceSource(null);
  });
  test('working out the clock writes nothing to a record', () => {
    L.setReviewSinceSource(() => log);
    const c = ctl('A.5.2'), r = { id: 'R-001', status: 'Open' };
    const before = JSON.stringify([c, r, log]);
    L.controlReviewStatus(c, today, 90); L.riskReviewStatus(r, today, 90);
    assert.equal(JSON.stringify([c, r, log]), before);
    L.setReviewSinceSource(null);
  });
  test('the plan says "Not yet reviewed" for a control nobody has reviewed, and still lists it when old', () => {
    L.setReviewSinceSource(() => log);
    const c = [ctl('A.5.3', { evidenceUrl: 'https://x/y' }), ctl('A.5.2', { evidenceUrl: 'https://x/y' })];
    const plan = L.annexAPlan(c, { fw: 'iso27001', today });
    assert.deepEqual(plan.map((p) => p.control.id), ['A.5.3']);
    assert.equal(plan[0].why, 'Not yet reviewed');
    L.setReviewSinceSource(null);
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let browser = null, base = null, server = null;
if (!skipReason) {
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
if (!skipReason) { server = await startStaticServer(); base = server.baseUrl; }
after(async () => { if (browser) await browser.close(); if (server) server.server.close(); });

const closeModal = (p) => p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
const seen = (pg) => pg.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).indexOf('cpWelcomeSeen') === 0 ? '1' : g.call(this, k); }; });
const panelRows = (a) => a.evaluate(() => [...document.querySelectorAll('#soaAnnexPlan [data-action="App.annexFocus"]')].map((b) => b.dataset.id));
const modalOpen = (a) => a.waitForFunction(() => document.getElementById('modalBox').classList.contains('open'), null, { timeout: 20000 });
const pressModal = async (a, re) => { await modalOpen(a); await a.locator('#modalBox button', { hasText: re }).first().click(); };

describe('the Getting to 100% panel: press each prompt', { skip: skipReason || false }, () => {
  test('Do it on the documents and on the rhythm both leave the panel telling the truth', async () => {
    const robot = await openRobotWindows(browser, base, { count: 1 });
    const [a] = robot.pages;
    await seen(a);
    try {
      await robot.open(a); await robot.ready(a); await closeModal(a);
      await a.evaluate(() => window.App.go('soa'));
      await a.waitForFunction(() => document.querySelector('#soaAnnexPlan [data-action="App.annexDocuments"]'), null, { timeout: 20000 });
      // 1. Generate the documents, skipping the questionnaire, so some drafts have questions left.
      await a.evaluate(() => { window.App.annexDocuments(); });
      await pressModal(a, /Skip for now/);
      await pressModal(a, /Generate/);
      await a.waitForFunction(() => (window._docs || []).length > 20, null, { timeout: 60000 });
      // 2. Approve the drafts. Some cannot be approved yet.
      await a.evaluate(() => { window.App.annexDocuments(); });
      await modalOpen(a);
      const boxes = a.locator('#modalBox input[type=checkbox]');
      for (let i = 0; i < await boxes.count(); i++) await boxes.nth(i).check();
      await a.locator('#modalBox button', { hasText: /Approve all/ }).first().click();
      await a.waitForFunction(() => /documents? approved/.test(document.body.innerText), null, { timeout: 60000 });
      const rows = await a.evaluate(() => [...document.querySelectorAll('#soaAnnexPlan [data-action="App.annexFocus"]')].map((b) => b.dataset.id));
      assert.ok(rows.includes('docGaps'), 'the panel names the questions still to answer: ' + rows.join(','));
      assert.ok(!rows.includes('doc') || (await a.evaluate(() => (window._docs || []).some((d) => d.status === 'Draft'))), 'no Approve prompt is left with nothing to approve');
      // 3. Schedule the rhythm: the row must move on, and a second press must not be offered.
      assert.ok(rows.includes('rhythm'), 'the rhythm row is there before it is pressed: ' + rows.join(','));
      await a.evaluate(() => { window.App.setupOperatingRhythm(); });
      await pressModal(a, /^Schedule/);
      await a.waitForFunction(() => !document.querySelector('#soaAnnexPlan [data-action="App.setupOperatingRhythm"]'), null, { timeout: 20000 });
      const after1 = await panelRows(a);
      assert.ok(!after1.includes('rhythm'), 'the schedule prompt cleared without a reload: ' + after1.join(','));
      assert.ok(after1.includes('rhythmRun'), 'what is left is to complete the scheduled activities: ' + after1.join(','));
    } finally { await robot.close(); }
  });
});

describe('Suppliers: a supplier sorted as low risk is no longer "not classified"', { skip: skipReason || false }, () => {
  test('the tile and the row agree once the supplier is recorded as holding no data', async () => {
    const robot = await openRobotWindows(browser, base, { count: 1 });
    const [a] = robot.pages;
    await seen(a);
    try {
      await robot.open(a); await robot.ready(a); await closeModal(a);
      await a.evaluate(() => window.App.go('vendors'));
      await a.waitForSelector('[data-action="App.toggleAddVendor"]', { state: 'attached' });
      const tile = () => a.evaluate(() => { const t = [...document.querySelectorAll('#v-vendors .kpi, #v-vendors .tile, #v-vendors .kpi-tile')].find((e) => /Data access not classified/.test(e.innerText)); return t ? Number((t.innerText.match(/\d+/) || [])[0]) : null; });
      await a.evaluate(() => window.App.toggleAddVendor());
      await a.fill('#vName', 'Lunch Cafe Pty Ltd');
      await a.fill('#vService', 'Staff lunches');
      await a.evaluate(() => window.App.saveVendor());
      await a.waitForFunction(() => /Lunch Cafe Pty Ltd/.test(document.getElementById('v-vendors').innerText), null, { timeout: 20000 });
      await a.waitForTimeout(1500);
      const before = await tile();
      assert.ok(before >= 1, 'a supplier with no data access said is counted: ' + before);
      const id = await a.evaluate(() => { const b = [...document.querySelectorAll('[data-action="App.sortSupplier"]')]; return b.length ? b[0].dataset.id : null; });
      assert.ok(id, 'there is a Choose button for it');
      await a.evaluate((i) => { window.App.sortSupplier(i); }, id);
      await a.waitForFunction(() => document.getElementById('modalBox').classList.contains('open'), null, { timeout: 20000 });
      const sels = a.locator('#modalBox select');
      await sels.nth(0).selectOption({ label: 'Low risk' });
      await a.locator('#modalBox input[type=text]').first().fill('Supplies lunch, holds no data and has no access');
      await a.locator('#modalBox button', { hasText: /^Save/ }).first().click();
      await a.waitForFunction(() => !document.querySelector('#v-vendors [data-action="App.sortSupplier"][data-id]') || true, null, { timeout: 5000 });
      await a.waitForTimeout(2000);
      const after = await tile();
      assert.equal(after, before - 1, 'the tile dropped by one once it was recorded as low risk');
      const rowText = await a.evaluate(() => document.getElementById('v-vendors').innerText);
      assert.match(rowText, /Holds no data \(recorded as low risk\)/);
    } finally { await robot.close(); }
  });
});
