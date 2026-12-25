// Supplier register improvements (1.308.3), ISO 27001 A.5.19 to A.5.23.
//   - End a relationship: the record, history and answers are kept; the supplier leaves the risk map,
//     the review checks, the public list and the monitor's reminders. Reopen puts it all back.
//   - Exit plan for Critical and High cloud suppliers (reported beside the map, never inside it).
//   - Review intervals are settings.
//   - An incident can name the supplier involved.
//   - Safety: opening an existing tenant writes nothing; a refused save changes nothing; two windows;
//     the older builds still read what this build saved.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import CheckpointLib from '../public/checkpoint/lib.js';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows, seedFromDemo } from './helpers/robot-user.mjs';

const L = CheckpointLib;
const require = createRequire(import.meta.url);
const monitor = require('../public/checkpoint/azure/PostureMonitor/index.js').__test;
const TODAY = '2026-12-24';

const V = (o) => Object.assign({ id: 'VEN-X', name: 'X', service: 'Payroll hosting', criticality: 'High', reviewStatus: 'Reviewed', lastReviewed: '2026-06-01',
  nextReviewDue: '2027-06-01', questionnaireStatus: 'Received', questionnaireAnswers: {}, contract: true, dpa: true, dataCategories: [], apps: [], certifications: 'ISO 27001', certExpiryDate: '2027-09-01' }, o || {});
const ENDED = { ended: true, endedDate: '2026-12-01', access: 'Yes — access removed', data: 'Returned', reason: 'Contract ended', evidenceUrl: '', endedBy: '', plan: '' };

describe('supplier rules (pure)', () => {
  test('exit information is read safely and an empty one is written as blank, so an old row never looks changed', () => {
    for (const junk of [undefined, null, '', '{', '[]', '"x"', '5', { ended: 'yes' }]) {
      const e = L.supplierExit(junk);
      assert.equal(e.ended, false, JSON.stringify(junk)); assert.equal(e.plan, '');
    }
    assert.equal(L.supplierExitJson(undefined), ''); assert.equal(L.supplierExitJson(L.supplierExit('')), '');
    assert.equal(L.supplierExitJson({ ended: false, plan: '' }), '');
    const back = L.supplierExit(L.supplierExitJson(ENDED));
    assert.deepEqual(back, Object.assign({}, ENDED));
    assert.equal(L.supplierExit(L.supplierExitJson({ plan: 'Export to CSV' })).plan, 'Export to CSV');
  });
  test('ended is only true for a record marked ended (or an old Retired/Offboarded status)', () => {
    assert.equal(L.supplierEnded(V()), false);
    assert.equal(L.supplierEnded(V({ exit: ENDED })), true);
    assert.equal(L.supplierEnded(V({ exit: { ended: false } })), false);
    assert.equal(L.supplierEnded(V({ status: 'Retired' })), true);
    assert.equal(L.supplierEnded(null), false);
    assert.deepEqual(L.activeSuppliers([V({ id: 'A' }), V({ id: 'B', exit: ENDED }), null]).map((v) => v.id), ['A']);
  });
  test('ending needs a date, what happened to access and data, and a reason', () => {
    const ok = { endedDate: '2026-12-01', access: L.SUPPLIER_ACCESS_OPTIONS[0], data: L.SUPPLIER_DATA_OPTIONS[0], reason: 'Moved to another provider', evidenceUrl: '' };
    assert.equal(L.supplierEndPlan(V(), ok, 'Matt', TODAY).ok, true);
    assert.equal(L.supplierEndPlan(V(), ok, 'Matt', TODAY).exit.endedBy, 'Matt');
    for (const [k, v] of [['endedDate', ''], ['endedDate', '01/12/2026'], ['access', ''], ['data', 'whatever'], ['reason', 'short'], ['evidenceUrl', 'http://x'], ['evidenceUrl', 'javascript:alert(1)'], ['endedDate', '2028-01-01']]) {
      const r = L.supplierEndPlan(V(), Object.assign({}, ok, { [k]: v }), '', TODAY);
      assert.equal(r.ok, false, k + '=' + v); assert.ok(r.errors.length);
    }
    assert.equal(L.supplierEndPlan(V(), Object.assign({}, ok, { evidenceUrl: 'https://tenant.sharepoint.com/f' }), '', TODAY).ok, true);
    // The exit plan already written is kept when the supplier is ended and when it is reopened.
    assert.equal(L.supplierEndPlan(V({ exit: { plan: 'Export weekly' } }), ok, '', TODAY).exit.plan, 'Export weekly');
    assert.deepEqual(L.supplierReopenExit(V({ exit: ENDED })), { ended: false, endedDate: '', access: '', data: '', evidenceUrl: '', reason: '', endedBy: '', plan: '' });
    assert.equal(L.supplierReopenExit(V({ exit: Object.assign({}, ENDED, { plan: 'Keep me' }) })).plan, 'Keep me');
  });
  test('things still open after an end date are listed', () => {
    assert.deepEqual(L.supplierExitOpenItems(V({ exit: ENDED })), []);
    assert.equal(L.supplierExitOpenItems(V({ exit: Object.assign({}, ENDED, { access: 'No — still has access', data: 'Still held — follow up' }) })).length, 2);
    assert.deepEqual(L.supplierExitOpenItems(V()), []);
  });
  test('an ended supplier leaves the map, the timeline, the checks, the review queue and the public list; the others are untouched', () => {
    const live = [V({ id: 'A', criticality: 'Critical', nextReviewDue: '2026-01-01', lastReviewed: '' }), V({ id: 'B', criticality: 'Low' })];
    const ended = V({ id: 'Z', criticality: 'Critical', nextReviewDue: '2025-01-01', lastReviewed: '', certExpiryDate: '2025-06-01', publicListed: true, exit: ENDED });
    assert.deepEqual(L.supplierAssurance(live.concat([ended]), TODAY), L.supplierAssurance(live, TODAY), 'the map is the same without the ended supplier');
    assert.deepEqual(L.supplierTimeline(live.concat([ended]), TODAY), L.supplierTimeline(live, TODAY));
    assert.deepEqual(L.supplierCheckResult(live.concat([ended]), TODAY), L.supplierCheckResult(live, TODAY));
    assert.equal(L.supplierCheckResult([ended], TODAY).result, 'manual', 'only an ended supplier: nothing to check');
    assert.equal(L.supplierCheckResult([V()], TODAY).result, 'pass');
    assert.equal(L.supplierCheckResult([V({ nextReviewDue: '2026-01-01', criticality: 'High' })], TODAY).result, 'fail');
    const q = L.registerReviewQueue({ vendors: live.concat([ended]) }, TODAY, 365).items.filter((x) => x.kind === 'vendor').map((x) => x.id);
    assert.ok(q.indexOf('Z') === -1 && q.indexOf('A') > -1);
  });
  test('the map for suppliers that are all still current is exactly as it was before', () => {
    const list = [V({ id: 'A', criticality: 'Critical' }), V({ id: 'B', criticality: 'Medium', reviewStatus: 'Not started', lastReviewed: '', nextReviewDue: '' })];
    const withField = list.map((v) => Object.assign({}, v, { exit: L.supplierExit('') }));
    assert.deepEqual(L.supplierAssurance(withField, TODAY), L.supplierAssurance(list, TODAY));
    assert.equal(L.supplierAssurance(list, TODAY).checks.length, 5, 'still the same five checks');
  });
  test('exit plan gap: Critical or High cloud suppliers with no plan, not Low, not ended, not once written', () => {
    const cloud = V({ id: 'C', service: 'Cloud hosting platform', criticality: 'Critical' });
    assert.deepEqual(L.supplierExitPlanGaps([cloud]).map((g) => g.id), ['C']);
    assert.deepEqual(L.supplierExitPlanGaps([V({ id: 'H', service: 'Accounting SaaS', criticality: 'High' })]).map((g) => g.id), ['H']);
    assert.deepEqual(L.supplierExitPlanGaps([V({ id: 'M', service: 'Cloud hosting', criticality: 'Medium' })]), []);
    assert.deepEqual(L.supplierExitPlanGaps([V({ id: 'L', service: 'Cloud hosting', criticality: 'Low' })]), []);
    assert.deepEqual(L.supplierExitPlanGaps([V({ id: 'P', service: 'Cloud hosting', criticality: 'Critical', exit: { plan: 'Export nightly' } })]), []);
    assert.deepEqual(L.supplierExitPlanGaps([V({ id: 'E', service: 'Cloud hosting', criticality: 'Critical', exit: ENDED })]), []);
    assert.deepEqual(L.supplierExitPlanGaps([V({ id: 'N', service: 'Courier', criticality: 'High' })]), [], 'not a cloud service');
    assert.deepEqual(L.supplierExitPlanGaps([V({ id: 'A', service: 'Courier', criticality: 'High', apps: ['Zoom'] })]).map((g) => g.id), ['A'], 'a Microsoft 365 app counts as cloud');
  });
  test('review intervals come from settings and fall back to the old values for anything unusable', () => {
    assert.deepEqual(L.supplierReviewMonths({}), { Critical: 12, High: 12, Medium: 24, Low: 36 });
    assert.deepEqual(L.supplierReviewMonths({ supplierReviewMonthsHigh: '6', supplierReviewMonthsLow: '48' }), { Critical: 12, High: 6, Medium: 24, Low: 48 });
    for (const bad of ['', 'x', '0', '-3', '61', '2.5', null, undefined]) assert.equal(L.supplierReviewMonths({ supplierReviewMonthsCritical: bad }).Critical, 12, String(bad));
    const v = { criticality: 'High', lastReviewed: '2026-06-01' };
    assert.equal(L.vendorNextReview(v, TODAY), '2027-06-01', 'default unchanged');
    assert.equal(L.vendorNextReview(v, TODAY, L.supplierReviewMonths({ supplierReviewMonthsHigh: '6' })), '2026-12-01');
    assert.equal(L.vendorNextReview({ criticality: 'Low' }, TODAY), '2029-12-24');
    assert.equal(L.vendorNextReview(Object.assign({ certExpiryDate: '2027-01-15' }, v), TODAY), '2027-01-15', 'a certificate expiring sooner still wins');
  });
});

describe('the monitor leaves an ended supplier alone', () => {
  test('its check agrees with lib.js for every case', () => {
    const cases = [[], [V()], [V({ exit: ENDED })], [V({ criticality: 'Critical', nextReviewDue: '2026-01-01', exit: ENDED })], [V({ criticality: 'Critical', nextReviewDue: '2026-01-01', exit: ENDED }), V({ id: 'B', criticality: 'Low' })],
      [V({ criticality: 'High', lastReviewed: '', exit: ENDED })], [V({ status: 'Retired', nextReviewDue: '2020-01-01' })]];
    for (const c of cases) assert.deepEqual(monitor.supplierCheckResult(c, TODAY), L.supplierCheckResult(c, TODAY), JSON.stringify(c).slice(0, 80));
  });
  test('no overdue, due-soon or expired-certificate alert is raised for an ended supplier', async () => {
    const writes = [];
    const g = async (path, opts) => {
      if (/\/lists\/vendors-list\/items/.test(path)) return { value: [
        { fields: { RefId: 'VEN-A', Service: 'Overdue and ended', NextReviewDue: '2026-05-01', CertExpiryDate: '2026-06-01', Exit: JSON.stringify(ENDED) } },
        { fields: { RefId: 'VEN-B', Service: 'Overdue and current', NextReviewDue: '2026-05-01', Exit: '' } },
        { fields: { RefId: 'VEN-C', Service: 'Old row, no Exit column', NextReviewDue: '2026-05-02' } }] };
      if (/\/lists\/alerts-list\/items/.test(path)) { if (opts && opts.method === 'POST') { writes.push(opts.body.fields); return { id: 'n' }; } return { value: [] }; }
      throw new Error('unexpected path ' + path);
    };
    delete process.env.NOTIFY_FROM; delete process.env.NOTIFY_TO; delete process.env.TEAMS_WEBHOOK_URL;
    const { runGovernanceSweep } = monitor;
    await runGovernanceSweep(g, null, { log: Object.assign(() => {}, { error: () => {} }) }, 'site', { Alerts: 'alerts-list' }, { Vendors: 'vendors-list' }, {}, '2026-06-15');
    assert.deepEqual(writes.map((w) => w.CheckId).sort(), ['vendor-review-overdue:VEN-B', 'vendor-review-overdue:VEN-C']);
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
const clone = (x) => JSON.parse(JSON.stringify(x));
const closeModal = (p) => p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
const rows = (robot, name) => Object.fromEntries(robot.items(name || 'Vendors').map((f) => [f.RefId || f.Title, clone(f)]));
function diffRows(before, after) {
  const out = [];
  for (const id of new Set(Object.keys(before).concat(Object.keys(after)))) {
    if (!before[id]) { out.push(id + ' appeared'); continue; }
    if (!after[id]) { out.push(id + ' is gone'); continue; }
    for (const k of new Set(Object.keys(before[id]).concat(Object.keys(after[id])))) {
      const a = before[id][k], b = after[id][k];
      if (JSON.stringify(a) !== JSON.stringify(b) && !((a == null || a === '') && (b == null || b === ''))) out.push(id + '.' + k + ': ' + JSON.stringify(a) + ' -> ' + JSON.stringify(b));
    }
  }
  return out;
}
async function fillModal(page, values, confirmText) {
  const box = page.locator('#modalBox.open'); await box.waitFor();
  for (const [label, val] of Object.entries(values)) {
    const field = box.locator('.m-field', { has: page.locator('label', { hasText: new RegExp('^' + label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }) });
    const sel = field.locator('select');
    try { if (await sel.count()) await sel.selectOption(val, { timeout: 5000 }); else await field.locator('input, textarea').first().fill(val, { timeout: 5000 }); }
    catch (e) { throw new Error('modal field "' + label + '" failed; modal says: ' + (await page.locator('#modalBox').innerText()).slice(0, 300) + ' | ' + String(e).slice(0, 200)); }
  }
  await box.locator('.m-btns .btn:not(.ghost)', confirmText ? { hasText: confirmText } : {}).click();
}
const audit = (robot) => robot.items('AuditLog').map((e) => ({ a: e.Action, id: e.TargetId, b: e.Before, f: e.After }));
const END_FORM = { 'Was their access removed?': 'Yes — access removed', 'What happened to our data?': 'Deleted — confirmed in writing', Reason: 'Moved to another provider', 'Evidence link': 'https://example.sharepoint.com/exit-letter' };
async function openReady(robot, page) { await robot.open(page); await robot.ready(page); await until(() => false, 1500); await closeModal(page); }
const mapHtml = (p) => p.evaluate(() => { window.App.go('vendors'); return document.getElementById('vendorMap').innerHTML; });
const dots = (p) => p.locator('#vendorMap .vm-dot').count();

describe('Suppliers: end a relationship, exit plan, incident link', { skip: skipReason || false }, () => {
  test('ending keeps the record and every field; it leaves the map and the checks; reopening puts the map back exactly', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 1 });
    const [a] = robot.pages; await openReady(robot, a); await seedFromDemo(a);
    await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    await until(() => robot.items('Vendors').length >= 8);
    const id = 'VEN-004';
    const mapBefore = await mapHtml(a); const n0 = await dots(a);
    assert.ok(n0 >= 8, 'the map draws the suppliers: ' + n0);
    assert.match(mapBefore, new RegExp(id));
    const snap = rows(robot); const total = robot.items('Vendors').length; const wN = robot.T.writes.length; const logN = robot.items('AuditLog').length;
    await a.evaluate((id) => { window.App.endVendor(id); }, id);
    // A reason is required: with none, nothing is written.
    await fillModal(a, Object.assign({}, END_FORM, { Reason: '' }), 'End relationship'); await until(() => false, 400);
    assert.equal(robot.T.writes.length, wN, 'nothing written without a reason');
    await fillModal(a, { Reason: END_FORM.Reason }, 'End relationship');
    await until(() => !!rows(robot)[id].Exit);
    const after = rows(robot);
    assert.deepEqual(diffRows(snap, after).map((x) => x.split(':')[0]), [id + '.Exit'], 'only the Exit field changed');
    assert.equal(robot.items('Vendors').length, total, 'nothing deleted');
    const exit = JSON.parse(after[id].Exit);
    assert.equal(exit.ended, true); assert.equal(exit.access, 'Yes — access removed'); assert.equal(exit.data, 'Deleted — confirmed in writing');
    assert.equal(exit.evidenceUrl, END_FORM['Evidence link']); assert.match(exit.endedDate, /^\d{4}-\d{2}-\d{2}$/);
    await until(() => audit(robot).slice(logN).some((l) => l.a === 'Supplier relationship ended' && l.id === id));
    const line = audit(robot).slice(logN).find((l) => l.a === 'Supplier relationship ended' && l.id === id);
    assert.equal(line.b, 'Current supplier'); assert.match(line.f, /Access: Yes — access removed\. Data: Deleted — confirmed in writing.*Reason: Moved to another provider/);
    assert.equal(robot.T.writes.slice(wN).filter((w) => /Vendors$/.test(w.list)).length, 1, 'one write to the supplier register');
    // The map no longer shows it; the rest is drawn the same way.
    await until(async () => (await dots(a)) === n0 - 1);
    assert.equal(await dots(a), n0 - 1); assert.equal(await a.locator('#vendorMap .vm-row').count(), n0 - 1);
    assert.doesNotMatch(await mapHtml(a), new RegExp('>' + id + '<|data-id="' + id + '"'));
    // The list hides it by default and shows it under the Ended filter, with its record intact.
    await a.evaluate(() => { window.App.closeDrawer(); window.App.go('vendors'); });
    assert.equal(await a.locator('#vendorRows tr[data-id="' + id + '"]').count(), 0);
    await a.locator('#vendorStatusFilters [data-id="Ended"]').click();
    assert.equal(await a.locator('#vendorRows tr[data-id="' + id + '"]').count(), 1);
    assert.match(await a.locator('#vendorRows tr[data-id="' + id + '"]').innerText(), /Ended/);
    await a.evaluate((id) => window.App.openVendor(id), id);
    const drawer = await a.locator('#drawer').innerText();
    assert.match(drawer, /Ended/); assert.match(drawer, /Reopen relationship/); assert.doesNotMatch(drawer, /Mark reviewed|End relationship/);
    // Ending twice is refused.
    const w2 = robot.T.writes.length;
    await a.evaluate((id) => { window.App.endVendor(id); }, id); await until(() => false, 300);
    assert.equal(robot.T.writes.length, w2);
    // Reopen.
    await a.evaluate((id) => { window.App.reopenVendor(id); }, id);
    await fillModal(a, { 'Why is it being reopened?': 'Signed a new contract' }, 'Reopen');
    await until(() => !rows(robot)[id].Exit);
    assert.deepEqual(diffRows(snap, rows(robot)), [], 'every field is back as it was');
    await until(() => audit(robot).some((l) => l.a === 'Supplier relationship reopened' && l.id === id));
    assert.match(audit(robot).find((l) => l.a === 'Supplier relationship reopened').b, /^Ended \d{4}-\d{2}-\d{2}\. Moved to another provider/);
    await until(async () => (await dots(a)) === n0);
    assert.equal(await mapHtml(a), mapBefore, 'the supplier risk map is exactly as it was');
    assert.deepEqual(a._errors, []);
    await robot.close();
  });

  test('a refused save changes nothing in SharePoint, the audit log or the map', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 1 });
    const [a] = robot.pages; await openReady(robot, a); await seedFromDemo(a);
    await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    await until(() => robot.items('Vendors').length >= 8);
    const id = 'VEN-005'; const mapBefore = await mapHtml(a);
    const snap = { v: rows(robot), log: rows(robot, 'AuditLog') };
    const real = robot.T.route; const lid = robot.list('Vendors').id;
    robot.T.route = (m, u, b) => { if ((m === 'PATCH' || m === 'POST') && u.includes('/lists/' + lid + '/items')) { const e = new Error('503'); e.status = 503; throw e; } return real(m, u, b); };
    await a.evaluate((id) => { window.App.endVendor(id); }, id);
    await fillModal(a, END_FORM, 'End relationship');
    // The save is retried a few times before it gives up; when it does, the screen goes back.
    await until(async () => (await mapHtml(a)) !== mapBefore, 8000);
    await until(async () => (await mapHtml(a)) === mapBefore, 40000);
    robot.T.route = real;
    assert.deepEqual(diffRows(snap.v, rows(robot)), []); assert.deepEqual(diffRows(snap.log, rows(robot, 'AuditLog')), []);
    assert.equal(await mapHtml(a), mapBefore, 'the supplier is back on the map: the screen did not keep an ending that was not saved');
    // Retry works.
    await a.evaluate((id) => { window.App.endVendor(id); }, id);
    await fillModal(a, END_FORM, 'End relationship');
    await until(() => !!rows(robot)[id].Exit);
    await robot.close();
  });

  test('two windows: ending in one and editing another field in the other both survive; ending twice from a stale window is refused', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 2 });
    const [a, b] = robot.pages;
    await openReady(robot, a); await seedFromDemo(a);
    await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    await until(() => robot.items('Vendors').length >= 8);
    await openReady(robot, b);
    await Promise.all([a, b].map((p) => p.evaluate(async () => { window.__held = await window.SpStore.load(); })));
    const id = 'VEN-006';
    const save = (page, patch) => page.evaluate(async ([id, patch]) => {
      const x = window.__held.vendors.find((i) => i.id === id); Object.assign(x, patch);
      try { await window.SpStore.updateVendor(x); return 'saved'; } catch (e) { return 'refused'; }
    }, [id, patch]);
    const exit = { ended: true, endedDate: '2026-12-01', access: 'Yes — access removed', data: 'Returned', reason: 'Contract ended' };
    assert.equal(await save(a, { exit }), 'saved');
    assert.equal(await save(b, { owner: 'Someone Else' }), 'saved');
    assert.equal(rows(robot)[id].Owner, 'Someone Else'); assert.equal(JSON.parse(rows(robot)[id].Exit).ended, true, 'the ending survived the other window\'s save');
    assert.equal(await save(b, { exit: Object.assign({}, exit, { reason: 'Something else typed in the other window' }) }), 'refused');
    assert.equal(JSON.parse(rows(robot)[id].Exit).reason, 'Contract ended');
    await robot.close();
  });

  test('an exit plan is saved with an audit line, and the cloud gap shows until it is', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 1 });
    const [a] = robot.pages; await openReady(robot, a); await seedFromDemo(a);
    await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    await until(() => robot.items('Vendors').length >= 8);
    const gaps = await a.evaluate(() => window.CheckpointLib.supplierExitPlanGaps(window.__held ? [] : []).length);
    assert.equal(gaps, 0);
    const list = await a.evaluate(async () => { const x = await window.SpStore.load(); return window.CheckpointLib.supplierExitPlanGaps(x.vendors); });
    assert.ok(list.length >= 1, 'the demo has at least one Critical or High cloud supplier with no plan');
    const id = list[0].id;
    await a.evaluate((id) => window.App.openVendor(id), id);
    assert.match(await a.locator('#drawer').innerText(), /should have one \(ISO 27001 A\.5\.23\)/);
    const snap = rows(robot); const logN = robot.items('AuditLog').length;
    await a.evaluate((id) => { window.App.editVendorExitPlan(id); }, id);
    await fillModal(a, { 'Exit plan': 'Nightly export to our storage. Move to the alternative provider in about 6 weeks.' }, 'Save');
    await until(() => !!rows(robot)[id].Exit);
    assert.deepEqual(diffRows(snap, rows(robot)).map((x) => x.split(':')[0]), [id + '.Exit']);
    assert.equal(JSON.parse(rows(robot)[id].Exit).ended, undefined, 'a plan alone does not end the supplier');
    await until(() => audit(robot).slice(logN).some((l) => l.a === 'Supplier exit plan updated' && l.id === id));
    assert.doesNotMatch(await a.locator('#drawer').innerText(), /should have one/);
    const after = await a.evaluate(async () => { const x = await window.SpStore.load(); return window.CheckpointLib.supplierExitPlanGaps(x.vendors).map((g) => g.id); });
    assert.ok(after.indexOf(id) === -1);
    // Saving the same text again writes nothing.
    const w = robot.T.writes.length;
    await a.evaluate((id) => { window.App.editVendorExitPlan(id); }, id); await fillModal(a, {}, 'Save'); await until(() => false, 300);
    assert.equal(robot.T.writes.length, w);
    assert.deepEqual(a._errors, []);
    await robot.close();
  });

  test('an incident can name the supplier; the supplier lists it and the audit log has the old and new value', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 1 });
    const [a] = robot.pages; await openReady(robot, a); await seedFromDemo(a);
    await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    await until(() => robot.items('Vendors').length >= 8);
    await a.evaluate(async () => {
      window.App.go('incidents');
      document.getElementById('naIncTitle').value = 'Supplier outage'; document.getElementById('naIncSeverity').value = 'Medium';
      document.getElementById('naIncReportedBy').value = 'Test person'; document.getElementById('naIncDetected').value = '2026-12-01';
      await window.App.addIncident();
    });
    await until(() => robot.items('Incidents').length >= 1);
    const inc = robot.items('Incidents').find((f) => f.Title === 'Supplier outage' || true); const iid = inc.RefId;
    const logN = robot.items('AuditLog').length;
    await a.evaluate((id) => { window.App.updateIncidentDetails(id); }, iid);
    const optionText = await a.locator('#modalBox .m-field select').evaluateAll((els) => els.map((e) => Array.from(e.options).map((o) => o.value + '|' + o.text)).flat());
    const target = optionText.find((o) => /^VEN-004\|/.test(o));
    assert.ok(target, 'the supplier list is offered');
    await fillModal(a, { 'Supplier involved (if any)': 'VEN-004' }, 'Save');
    await until(() => robot.items('Incidents').find((f) => f.RefId === iid).SupplierRef === 'VEN-004');
    await until(() => audit(robot).slice(logN).some((l) => l.a === 'Incident updated — Supplier involved'));
    const line = audit(robot).slice(logN).find((l) => l.a === 'Incident updated — Supplier involved');
    assert.deepEqual([line.id, line.b, line.f], [iid, '', 'VEN-004']);
    await a.evaluate((id) => window.App.openVendor(id), 'VEN-004');
    assert.match(await a.locator('#drawer').innerText(), new RegExp('Incidents involving this supplier[\\s\\S]*' + iid));
    await a.evaluate((id) => window.App.openIncident(id), iid);
    assert.match(await a.locator('#drawer').innerText(), /Supplier involved[\s\S]*VEN-004/);
    assert.deepEqual(a._errors, []);
    await robot.close();
  });

  test('the Incidents export gets the Contained date and the supplier at the end; the old columns keep their order', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 1 });
    const [a] = robot.pages; await openReady(robot, a); await seedFromDemo(a);
    await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    await a.evaluate(async () => {
      window.App.go('incidents');
      document.getElementById('naIncTitle').value = 'Export test'; document.getElementById('naIncSeverity').value = 'Low';
      document.getElementById('naIncReportedBy').value = 'T'; document.getElementById('naIncDetected').value = '2026-12-01';
      await window.App.addIncident();
    });
    await until(() => robot.items('Incidents').some((f) => f.Title === 'Export test'));
    const iid = robot.items('Incidents').find((f) => f.Title === 'Export test').RefId;
    await a.evaluate((id) => { window.App.updateIncidentDetails(id); }, iid);
    await fillModal(a, { Status: 'Contained', 'Supplier involved (if any)': 'VEN-004' }, 'Save');
    await until(() => !!robot.items('Incidents').find((f) => f.RefId === iid).ContainedDate);
    const [dl] = await Promise.all([a.waitForEvent('download'), a.evaluate(() => window.App.exportCsv('incidents'))]);
    const text = (await import('node:fs')).readFileSync(await dl.path(), 'utf8').replace(/^\uFEFF/, '');
    const lines = text.split(/\r?\n/).filter(Boolean);
    const head = lines[0].split(',').map((x) => x.replace(/^"|"$/g, ''));
    assert.deepEqual(head.slice(0, 14), ['ID', 'Title', 'Category', 'Severity', 'Detected', 'Occurred', 'Status', 'Privacy breach', 'Assessment due', 'Assessment complete', 'Assessment note', 'Notified regulator', 'Notified individuals', 'Closed'], 'existing columns unchanged and in order');
    assert.deepEqual(head.slice(14), ['Contained', 'Supplier involved']);
    const row = lines.find((l) => l.indexOf(iid) > -1).split(',').map((x) => x.replace(/^"|"$/g, ''));
    assert.match(row[14], /^\d{4}-\d{2}-\d{2}$/); assert.equal(row[15], 'VEN-004');
    assert.deepEqual(a._errors, []);
    await robot.close();
  });

  test('review intervals come from settings when a new supplier is added with no review date', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 1 });
    const [a] = robot.pages; await openReady(robot, a);
    await a.evaluate(async () => { await window.SpStore.setSetting('supplierReviewMonthsHigh', '6'); });
    await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    await a.evaluate(async () => {
      window.App.go('vendors'); window.App.toggleAddVendor();
      document.getElementById('vName').value = 'Interval test supplier'; document.getElementById('vService').value = 'Courier';
      document.getElementById('vCriticality').value = 'High'; document.getElementById('vNextReviewDue').value = '';
      await window.App.saveVendor();
    });
    await until(() => robot.items('Vendors').some((f) => f.Title === 'Interval test supplier'));
    const row = robot.items('Vendors').find((f) => f.Title === 'Interval test supplier');
    const exp = await a.evaluate(() => window.CheckpointLib.vendorNextReview({ criticality: 'High' }, window.CheckpointLib.todayStr(), { Critical: 12, High: 6, Medium: 24, Low: 36 }));
    assert.equal(row.NextReviewDue, exp, 'six months from today, not twelve');
    assert.deepEqual(a._errors, []);
    await robot.close();
  });
});

for (const ver of Object.keys(OLD)) {
  describe('Suppliers: a tenant built on ' + ver + ' opens in this build', { skip: skipReason || false }, () => {
    test('opening writes nothing and changes no field; ending changes only Exit; going back writes nothing', async (t) => {
      if (!oldBase[ver]) return t.skip('git cannot find ' + OLD[ver] + ' here');
      const old = await openRobotWindows(browser, oldBase[ver], { count: 1 });
      const [o] = old.pages; await old.open(o); await old.ready(o); await seedFromDemo(o);
      await until(() => old.items('Vendors').length >= 8);
      const before = { v: rows(old), log: rows(old, 'AuditLog'), cal: rows(old, 'Calendar'), set: rows(old, 'Settings'), inc: rows(old, 'Incidents') };
      const T = old.T; await old.close();
      const mark = T.writes.length; let deletes = 0; const real = T.route; T.route = (m, u, b) => { if (m === 'DELETE') deletes++; return real(m, u, b); };
      const robot = await openRobotWindows(browser, nowBuild, { count: 1, tenant: T });
      const [a] = robot.pages; await openReady(robot, a); await until(() => false, 1500);
      assert.deepEqual(T.writes.slice(mark).filter((w) => /Vendors|AuditLog|Calendar|Incidents/.test(w.list)), [], 'opening wrote to a register or the log');
      assert.equal(deletes, 0);
      assert.deepEqual(diffRows(before.v, rows(robot)), [], 'every supplier field is unchanged');
      assert.deepEqual(diffRows(before.cal, rows(robot, 'Calendar')), []); assert.deepEqual(diffRows(before.inc, rows(robot, 'Incidents')), []);
      // The map draws all of them, as it does in the old build.
      const n = await (async () => { await a.evaluate(() => window.App.go('vendors')); await a.waitForSelector('#vendorMap .vm-dot'); return dots(a); })();
      assert.equal(n, Object.keys(before.v).length, 'the map shows every supplier');
      // End one: only Exit is written to the register.
      const id = 'VEN-007'; const snap = rows(robot);
      await a.evaluate((id) => { window.App.endVendor(id); }, id);
      await fillModal(a, END_FORM, 'End relationship');
      await until(() => !!rows(robot)[id].Exit);
      assert.deepEqual(diffRows(snap, rows(robot)).map((x) => x.split(':')[0]), [id + '.Exit']);
      assert.equal(Object.keys(rows(robot)).length, Object.keys(before.v).length, 'nothing deleted');
      assert.deepEqual(a._errors, []);
      const mid = rows(robot); await robot.close();
      // Going back: the old build opens it and writes nothing. (It does not know the supplier has ended, so it lists it again; the record is intact.)
      const back = await openRobotWindows(browser, oldBase[ver], { count: 1, tenant: T });
      const m3 = T.writes.length; await back.open(back.pages[0]); await back.ready(back.pages[0]);
      assert.deepEqual(T.writes.slice(m3).filter((w) => /Vendors/.test(w.list)), [], ver + ' wrote just by opening');
      assert.deepEqual(diffRows(mid, rows(back)), []);
      assert.deepEqual(back.pages[0]._errors, []);
      await back.close();
    });
  });
}
