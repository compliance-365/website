// Threat intelligence (1.308.2), ISO 27001 A.5.7 and A.8.8.
//   - Several advisories that do not apply can be assessed together, but only with
//     a person's own outcome and reason, each one logged, never as "affects us".
//   - The feed's vendor list is wider (lambda/threat-intel.js).
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import CheckpointLib from '../public/checkpoint/lib.js';
import { shapeKevResponse } from '../lambda/threat-intel.js';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows } from './helpers/robot-user.mjs';

const L = CheckpointLib;
const items = ['CVE-1', 'CVE-2', 'CVE-3', 'CVE-4'].map((c, i) => ({ cveId: c, vendor: 'Mitel', product: 'MiCollab ' + i, name: 'Flaw ' + i, description: 'd', dateAdded: '2026-12-0' + (i + 1), dueDate: '2026-12-2' + i, tags: ['general'], url: '' }));

describe('threatBatchPlan (pure)', () => {
  const ok = (over) => L.threatBatchPlan(items, ['CVE-1', 'CVE-2'], 'na', 'Checked the asset register: we run no Mitel products', {}, 'Pat', '2026-12-24', over);
  test('records the person\'s outcome and reason on every advisory, with who and when', () => {
    const p = ok();
    assert.equal(p.ok, true);
    assert.deepEqual(Object.keys(p.records), ['CVE-1', 'CVE-2']);
    for (const r of Object.values(p.records)) { assert.equal(r.status, 'na'); assert.equal(r.by, 'Pat'); assert.equal(r.date, '2026-12-24'); assert.equal(r.actionId, ''); assert.match(r.note, /^Batch of 2: Checked the asset register/); }
  });
  test('"affects us" is refused: it needs its own action', () => {
    const p = L.threatBatchPlan(items, ['CVE-1'], 'affected', 'A long enough reason here', {}, 'Pat', '2026-12-24');
    assert.equal(p.ok, false); assert.deepEqual(p.records, {});
  });
  test('a reason is required, and a short one is not enough', () => {
    for (const r of ['', '   ', 'ok', 'checked it']) assert.equal(L.threatBatchPlan(items, ['CVE-1'], 'na', r, {}, 'Pat', '2026-12-24').ok, false, JSON.stringify(r));
  });
  test('nothing selected, too many, or an unknown advisory is refused', () => {
    assert.equal(L.threatBatchPlan(items, [], 'na', 'A long enough reason here', {}, 'Pat', 'd').ok, false);
    const many = Array.from({ length: 26 }, (_, i) => 'CVE-' + i);
    assert.equal(L.threatBatchPlan(many.map((c) => ({ cveId: c })), many, 'na', 'A long enough reason here', {}, 'Pat', 'd').ok, false);
    assert.equal(L.threatBatchPlan(items, ['CVE-9'], 'na', 'A long enough reason here', {}, 'Pat', 'd').ok, false);
  });
  test('an advisory already assessed is refused, so a batch never overwrites a decision', () => {
    const p = L.threatBatchPlan(items, ['CVE-1', 'CVE-2'], 'na', 'A long enough reason here', { 'CVE-2': { status: 'affected', actionId: 'ACT-1' } }, 'Pat', 'd');
    assert.equal(p.ok, false); assert.match(p.error, /CVE-2/);
  });
  test('the stored shape still reads in the triage view', () => {
    const p = ok();
    const v = L.threatIntelTriage(L.rankThreatIntelItems(items, {}), p.records, '2026-12-24');
    assert.equal(v.counts.assessed, 2); assert.equal(v.items.find((i) => i.cveId === 'CVE-1').assessment.label, 'Not applicable');
  });
});

describe('the feed lets through the vendors CISA lists that small organisations run', () => {
  const entry = (v) => ({ cveID: 'CVE-2026-1', vendorProject: v, product: 'P', vulnerabilityName: 'n', shortDescription: 'd', dateAdded: '2026-12-20', dueDate: '2027-01-10', requiredAction: 'Patch', knownRansomwareCampaignUse: 'Unknown' });
  for (const v of ['Mitel', 'Acronis', 'ServiceNow', 'ConnectWise', 'Kaseya', 'SolarWinds', 'Trend Micro', 'Dell', 'TeamViewer']) {
    test(v + ' is kept', () => assert.equal(shapeKevResponse({ vulnerabilities: [entry(v)] }, { now: '2026-12-24', wide: true }).length, 1));
  }
  test('an unrelated vendor is still dropped, and the wide cap is 80', () => {
    assert.equal(shapeKevResponse({ vulnerabilities: [entry('Acme Widgets')] }, { now: '2026-12-24', wide: true }).length, 0);
    const many = Array.from({ length: 120 }, (_, i) => Object.assign(entry('Microsoft'), { cveID: 'CVE-2026-' + i }));
    assert.equal(shapeKevResponse({ vulnerabilities: many }, { now: '2026-12-24', wide: true }).length, 80);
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
const until = async (fn, ms) => { for (let i = 0; i < (ms || 8000) / 50 && !(await fn()); i++) await new Promise((r) => setTimeout(r, 50)); };
const closeModal = (p) => p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
const triage = (robot) => { const r = robot.items('Settings').find((f) => f.SettingKey === 'threatIntelTriage'); return r ? JSON.parse(r.SettingValue) : {}; };
async function open(robot, page) {
  await page.route(/Compliance365_Threat_Intel/, (route) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ updatedAt: '2026-12-24T01:00:00Z', items }) }));
  await robot.open(page); await robot.ready(page); await until(() => false, 1500); await closeModal(page);
  await page.evaluate(() => window.App.go('threatintel'));
  await page.locator('.ti-row').first().waitFor();
}
async function fill(page, reason, { confirm = true, outcome } = {}) {
  const box = page.locator('#modalBox.open'); await box.waitFor();
  if (outcome) await box.locator('select').selectOption(outcome);
  await box.locator('textarea').fill(reason);
  const tick = box.locator('input[type=checkbox]'); if (confirm) await tick.check(); else await tick.uncheck();
}
const confirmBtn = (page) => page.locator('#modalBox .m-btns .btn:not(.ghost)');

describe('Threat intel: assess several together', { skip: skipReason || false }, () => {
  test('a person ticks advisories, gives an outcome and a reason, and each one is recorded and logged; no action is raised', async () => {
    const robot = await openRobotWindows(browser, srv.baseUrl, { count: 1 });
    const [a] = robot.pages; await open(robot, a);
    for (const id of ['CVE-1', 'CVE-2', 'CVE-3']) await a.locator('input[data-id="' + id + '"]').check();
    await a.locator('button', { hasText: 'Assess 3 selected' }).click();
    const box = a.locator('#modalBox.open'); await box.waitFor();
    assert.deepEqual(await box.locator('select option').allInnerTexts(), ['No: we do not run these', 'We run them, and they are already patched or mitigated'], '"Affects us" is not offered');
    assert.match(await box.innerText(), /CVE-1[\s\S]*CVE-2[\s\S]*CVE-3/, 'the advisories in the batch are listed');
    const actions0 = robot.items('Actions').length;
    // No tick, then a short reason: nothing is recorded.
    await fill(a, 'Checked the asset register: no Mitel products', { confirm: false }); await confirmBtn(a).click();
    assert.match(await a.locator('#modalBox .m-error').innerText(), /Tick the box/);
    await fill(a, 'too short'); await confirmBtn(a).click();
    assert.match(await a.locator('#modalBox .m-error').innerText(), /at least 15/);
    assert.deepEqual(triage(robot), {}, 'nothing recorded yet');
    await fill(a, 'Checked the asset register and the Microsoft 365 admin centre: we run no Mitel products'); await confirmBtn(a).click();
    await until(() => Object.keys(triage(robot)).length === 3);
    const t = triage(robot);
    assert.deepEqual(Object.keys(t).sort(), ['CVE-1', 'CVE-2', 'CVE-3']);
    for (const r of Object.values(t)) { assert.equal(r.status, 'na'); assert.equal(r.batch, 3); assert.match(r.note, /^Batch of 3: Checked the asset register/); assert.ok(r.by && r.date); }
    await until(() => robot.items('AuditLog').filter((e) => e.Action === 'Threat advisory assessed').length === 3);
    const lines = robot.items('AuditLog').filter((e) => e.Action === 'Threat advisory assessed');
    assert.deepEqual(lines.map((l) => l.TargetId).sort(), ['CVE-1', 'CVE-2', 'CVE-3']);
    assert.ok(lines.every((l) => /batch of 3/.test(l.After) && /no Mitel products/.test(l.After) && l.Before === 'Not assessed'));
    assert.equal(robot.items('Actions').length, actions0, 'no remediation action was created');
    // Assessed rows no longer offer a tick; the fourth is still open.
    assert.equal(await a.locator('input[data-id="CVE-1"]').count(), 0);
    assert.equal(await a.locator('input[data-id="CVE-4"]').count(), 1);
    assert.deepEqual(a._errors, []);
    await robot.close();
  });

  test('a refused save records nothing and the advisories stay awaiting', async () => {
    const robot = await openRobotWindows(browser, srv.baseUrl, { count: 1 });
    const [a] = robot.pages; await open(robot, a);
    const real = robot.T.route; const sid = robot.list('Settings').id;
    robot.T.route = (m, u, b) => { if ((m === 'PATCH' || m === 'POST') && u.includes('/lists/' + sid + '/items')) { const e = new Error('503'); e.status = 503; throw e; } return real(m, u, b); };
    const log0 = robot.items('AuditLog').length;
    await a.locator('input[data-id="CVE-1"]').check();
    await a.locator('button', { hasText: 'Assess 1 selected' }).click();
    await fill(a, 'Checked the asset register: no Mitel products here'); await confirmBtn(a).click();
    await until(() => false, 800);
    robot.T.route = real;
    assert.deepEqual(triage(robot), {}); assert.equal(robot.items('AuditLog').length, log0, 'no audit line for a decision that was not saved');
    assert.equal(await a.locator('input[data-id="CVE-1"]').count(), 1, 'still awaiting assessment');
    await robot.close();
  });

  test('two windows: an assessment made in the other window is kept when this one records a batch', async () => {
    const robot = await openRobotWindows(browser, srv.baseUrl, { count: 2 });
    const [a, b] = robot.pages; await open(robot, a); await open(robot, b);
    // Window B assesses CVE-4 on its own (not applicable); window A has not seen it.
    await b.evaluate(async () => { const o = { 'CVE-4': { status: 'na', note: 'B: not used here', by: 'B', date: '2026-12-24', actionId: '' } }; await window.SpStore.setSetting('threatIntelTriage', JSON.stringify(o)); });
    await until(() => Object.keys(triage(robot)).length === 1);
    await a.locator('input[data-id="CVE-1"]').check(); await a.locator('input[data-id="CVE-2"]').check();
    await a.locator('button', { hasText: 'Assess 2 selected' }).click();
    await fill(a, 'Checked the asset register: no Mitel products here'); await confirmBtn(a).click();
    await until(() => Object.keys(triage(robot)).length === 3);
    assert.deepEqual(Object.keys(triage(robot)).sort(), ['CVE-1', 'CVE-2', 'CVE-4'], 'the other window\'s decision survived');
    assert.equal(triage(robot)['CVE-4'].note, 'B: not used here');
    await robot.close();
  });

  test('two windows: one advisory assessed on its own keeps the other window\'s decision too', async () => {
    const robot = await openRobotWindows(browser, srv.baseUrl, { count: 2 });
    const [a, b] = robot.pages; await open(robot, a); await open(robot, b);
    await b.evaluate(async () => { await window.SpStore.setSetting('threatIntelTriage', JSON.stringify({ 'CVE-4': { status: 'na', note: 'B', by: 'B', date: '2026-12-24', actionId: '' } })); });
    await until(() => Object.keys(triage(robot)).length === 1);
    await a.locator('.ti-row', { hasText: 'CVE-1' }).locator('button', { hasText: 'Assess' }).click();
    const box = a.locator('#modalBox.open'); await box.waitFor();
    await box.locator('select').selectOption('na');
    await box.locator('input').first().fill('We run no Mitel products');
    await confirmBtn(a).click();
    await until(() => Object.keys(triage(robot)).length === 2);
    assert.deepEqual(Object.keys(triage(robot)).sort(), ['CVE-1', 'CVE-4'], 'both decisions are kept');
    await robot.close();
  });
});
