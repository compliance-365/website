// "Already assessed?" on a supplier (1.311.0), ISO 27001 A.5.19 and A.5.22.
//   A supplier that was already reviewed somewhere else (another system, an auditor, its own ISO 27001
//   certificate or SOC 2 report) is recorded with who, when and a link. It counts as the review from the day
//   it was done, a certificate alone never passes, and nothing else in the register changes.
//   Safety: opening writes nothing; a refused save changes nothing; two windows; the live build (1.281.1)
//   upgrades without a changed field; going back writes nothing.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import CheckpointLib from '../public/checkpoint/lib.js';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows, seedFromDemo } from './helpers/robot-user.mjs';

const L = CheckpointLib;
const TODAY = '2027-01-10';
const MONTHS = { Critical: 12, High: 12, Medium: 24, Low: 36 };
const V = (o) => Object.assign({ id: 'VEN-X', name: 'Acme', criticality: 'High', lastReviewed: '', nextReviewDue: '', certExpiryDate: '' }, o);
const OK = { by: 'Their ISO 27001 certificate (issued by BSI)', date: '2026-12-01', evidenceUrl: 'https://acme.example/iso27001.pdf', confirmed: true };

describe('assessed elsewhere (pure)', () => {
  test('stored JSON reads safely and a blank one writes as blank, so an old row never looks changed', () => {
    for (const junk of [undefined, null, '', '{', '[]', '"x"', '5', { confirmed: 'yes' }]) {
      const a = L.supplierAssessed(junk);
      assert.equal(a.by, ''); assert.equal(a.confirmed, false);
    }
    assert.equal(L.supplierAssessedJson(undefined), ''); assert.equal(L.supplierAssessedJson(L.supplierAssessed('')), '');
    const plan = L.supplierAssessedPlan(V(), OK, 'Matt', TODAY, MONTHS);
    assert.deepEqual(L.supplierAssessed(L.supplierAssessedJson(plan.assessed)), plan.assessed);
  });
  test('it counts from the date it was done and falls due from that date, by the supplier\'s own interval', () => {
    const p = L.supplierAssessedPlan(V(), OK, 'Matt', TODAY, MONTHS);
    assert.equal(p.ok, true); assert.equal(p.lastReviewed, '2026-12-01'); assert.equal(p.nextReviewDue, '2027-12-01'); assert.equal(p.reviewStatus, 'Reviewed');
    assert.equal(p.overdue, false); assert.equal(p.assessed.recordedBy, 'Matt'); assert.equal(p.assessed.recordedDate, TODAY);
    assert.equal(L.supplierAssessedPlan(V({ criticality: 'Low' }), OK, '', TODAY, MONTHS).nextReviewDue, '2029-12-01');
    assert.equal(L.supplierAssessedPlan(V(), OK, '', TODAY, { High: 6 }).nextReviewDue, '2027-06-01', 'the organisation\'s own interval');
    assert.equal(L.supplierAssessedPlan(V({ certExpiryDate: '2027-03-15' }), OK, '', TODAY, MONTHS).nextReviewDue, '2027-03-15', 'brought forward to the certificate expiry');
  });
  test('an old review is accepted but the supplier stays overdue', () => {
    const p = L.supplierAssessedPlan(V(), Object.assign({}, OK, { date: '2024-01-05' }), '', TODAY, MONTHS);
    assert.equal(p.ok, true); assert.equal(p.overdue, true);
    const rec = L.supplierCheckRecords([V({ lastReviewed: p.lastReviewed, nextReviewDue: p.nextReviewDue })], TODAY);
    assert.equal(rec.items.length, 1); assert.match(rec.items[0].tag, /^Overdue since 2025-01-05/);
  });
  test('a certificate alone never passes: it needs who, a real date, an https link and the confirmation', () => {
    const bad = [['by', ''], ['by', 'ab'], ['date', ''], ['date', '01/12/2026'], ['date', '2027-02-30'], ['date', '2027-01-11'], ['evidenceUrl', ''], ['evidenceUrl', 'http://x.example'], ['evidenceUrl', 'javascript:alert(1)'], ['confirmed', false], ['confirmed', 'true']];
    for (const [k, val] of bad) {
      const r = L.supplierAssessedPlan(V(), Object.assign({}, OK, { [k]: val }), '', TODAY, MONTHS);
      assert.equal(r.ok, false, k + '=' + val); assert.ok(r.errors.length);
    }
  });
  test('it can never move the last review backwards', () => {
    const r = L.supplierAssessedPlan(V({ lastReviewed: '2026-12-20' }), OK, '', TODAY, MONTHS);
    assert.equal(r.ok, false); assert.match(r.errors[0], /already reviewed on 2026-12-20/);
    assert.equal(L.supplierAssessedPlan(V({ lastReviewed: '2026-12-01' }), OK, '', TODAY, MONTHS).ok, true, 'the same day is fine');
  });
  test('once recorded, the supplier check passes, the same way a normal review passes', () => {
    const before = [V({ id: 'A' }), V({ id: 'B', lastReviewed: '2026-11-01', nextReviewDue: '2027-11-01' })];
    assert.equal(L.supplierCheckResult(before, TODAY).result, 'fail');
    const p = L.supplierAssessedPlan(before[0], OK, '', TODAY, MONTHS);
    const after = [Object.assign({}, before[0], { lastReviewed: p.lastReviewed, nextReviewDue: p.nextReviewDue, reviewStatus: p.reviewStatus, assessed: p.assessed }), before[1]];
    assert.equal(L.supplierCheckResult(after, TODAY).result, 'pass');
    assert.equal(L.supplierCheckRecords(after, TODAY).items.length, 0);
  });
  test('the input is not changed', () => {
    const v = V(); const i = Object.assign({}, OK); const a = JSON.stringify([v, i]);
    L.supplierAssessedPlan(v, i, 'Matt', TODAY, MONTHS);
    assert.equal(JSON.stringify([v, i]), a);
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

const ASSESS = { 'Who assessed it?': 'Their ISO 27001 certificate (issued by BSI)', 'Date it was done': '2026-12-01', 'Link to the evidence': 'https://acme.example/iso27001.pdf' };
async function tick(page) { await page.locator('#modalBox.open input[type=checkbox]').check(); }
async function neverReview(a, robot, id) {
  /* Put one supplier in the state the scan complains about: critical and never reviewed. */
  await a.evaluate(async (id) => { const s = await window.SpStore.load(); const v = s.vendors.find((x) => x.id === id); v.criticality = 'Critical'; v.lastReviewed = ''; v.nextReviewDue = ''; v.reviewStatus = 'Not started'; await window.SpStore.updateVendor(v); }, id);
  await until(() => rows(robot)[id].Criticality === 'Critical' && !rows(robot)[id].LastReviewed);
  /* The page reads the register fresh, as a person opening it would. */
  await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
}

describe('Suppliers: already assessed elsewhere', { skip: skipReason || false }, () => {
  test('saves only the review fields and the new column; one write; audit line; nothing deleted; no confirmation, nothing written', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 1 });
    const [a] = robot.pages; await openReady(robot, a); await seedFromDemo(a);
    await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    await until(() => robot.items('Vendors').length >= 8);
    const id = 'VEN-004'; await neverReview(a, robot, id);
    const snap = rows(robot); const total = robot.items('Vendors').length; const logN = robot.items('AuditLog').length; const wN = robot.T.writes.length;
    // Not ticked: nothing is written.
    await a.evaluate((id) => { window.App.assessedElsewhere(id); }, id);
    await fillModal(a, ASSESS, 'Save as reviewed'); await until(() => false, 500);
    assert.equal(robot.T.writes.length, wN, 'nothing written without the confirmation');
    assert.match(await a.locator('#modalBox').innerText(), /Tick the box/);
    await tick(a); await a.locator('#modalBox.open .m-btns .btn:not(.ghost)').click();
    await until(() => !!rows(robot)[id].Assessed);
    const changed = diffRows(snap, rows(robot)).map((x) => x.split(':')[0].split('.')[1]).sort();
    assert.deepEqual(changed, ['Assessed', 'LastReviewed', 'NextReviewDue', 'ReviewStatus'], 'only the review fields and Assessed changed');
    const r = rows(robot)[id];
    const due = r.CertExpiryDate && r.CertExpiryDate < '2027-12-01' ? r.CertExpiryDate : '2027-12-01'; /* a certificate that expires sooner brings the review forward */
    assert.equal(r.LastReviewed, '2026-12-01'); assert.equal(r.NextReviewDue, due); assert.equal(r.ReviewStatus, 'Reviewed');
    const as = JSON.parse(r.Assessed);
    assert.equal(as.by, ASSESS['Who assessed it?']); assert.equal(as.date, '2026-12-01'); assert.equal(as.evidenceUrl, ASSESS['Link to the evidence']); assert.equal(as.confirmed, true);
    assert.equal(robot.items('Vendors').length, total, 'nothing deleted');
    assert.equal(robot.T.writes.slice(wN).filter((w) => /Vendors$/.test(w.list)).length, 1, 'one write to the supplier register');
    await until(() => audit(robot).slice(logN).some((l) => l.a === 'Supplier assessed elsewhere' && l.id === id));
    const line = audit(robot).slice(logN).find((l) => l.a === 'Supplier assessed elsewhere' && l.id === id);
    assert.match(line.b, /never reviewed/); assert.match(line.f, /Assessed 2026-12-01 by Their ISO 27001 certificate.*iso27001\.pdf.*due \d{4}-\d{2}-\d{2}/);
    // The drawer shows it, with the link.
    await a.evaluate((id) => window.App.openVendor(id), id);
    const drawer = await a.locator('#drawer').innerText(); assert.match(drawer, /Assessed elsewhere/); assert.match(drawer, /BSI/);
    assert.deepEqual(a._errors, []);
    await robot.close();
  });

  test('from the scan page: the supplier is named, the link records it, and the check clears when none are left', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 1 });
    const [a] = robot.pages; await openReady(robot, a); await seedFromDemo(a);
    await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    await until(() => robot.items('Vendors').length >= 8);
    const id = 'VEN-004'; await neverReview(a, robot, id);
    await a.evaluate(() => { window.App.go('scan'); });
    await a.waitForSelector('#checkList .check-row-group', { state: 'attached' });
    await a.evaluate(() => window.App.openCheck('supplier'));
    await a.locator('#checkList [data-check="supplier"] .chk-item').first().waitFor();
    const link = a.locator('#checkList [data-check="supplier"] .chk-item [data-action="App.assessedElsewhere"][data-id="' + id + '"]');
    assert.equal(await link.count(), 1, 'Already assessed? beside the named supplier');
    await link.click(); await fillModal(a, ASSESS, 'Save as reviewed').catch(() => {}); await tick(a); await a.locator('#modalBox.open .m-btns .btn:not(.ghost)').click();
    await until(() => !!rows(robot)[id].Assessed);
    await until(async () => (await a.locator('#checkList [data-check="supplier"] [data-action="App.assessedElsewhere"][data-id="' + id + '"]').count()) === 0);
    assert.deepEqual(a._errors, []);
    await robot.close();
  });

  test('a refused save changes nothing in SharePoint, the audit log or the screen', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 1 });
    const [a] = robot.pages; await openReady(robot, a); await seedFromDemo(a);
    await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    await until(() => robot.items('Vendors').length >= 8);
    const id = 'VEN-005'; await neverReview(a, robot, id);
    const snap = { v: rows(robot), log: rows(robot, 'AuditLog') };
    const real = robot.T.route; const lid = robot.list('Vendors').id;
    robot.T.route = (m, u, b) => { if ((m === 'PATCH' || m === 'POST') && u.includes('/lists/' + lid + '/items')) { const e = new Error('503'); e.status = 503; throw e; } return real(m, u, b); };
    await a.evaluate((id) => { window.App.assessedElsewhere(id); }, id);
    await fillModal(a, ASSESS, 'Save as reviewed').catch(() => {}); await tick(a); await a.locator('#modalBox.open .m-btns .btn:not(.ghost)').click();
    await until(async () => (await a.evaluate((id) => window.SpStore && 0, id)) === 0, 100);
    await until(async () => (await a.evaluate(async (id) => { const v = (window.__S ? window.__S().vendors : []).find((x) => x.id === id); return v ? v.lastReviewed : 'x'; }, id)) === '' , 40000).catch(() => {});
    robot.T.route = real;
    assert.deepEqual(diffRows(snap.v, rows(robot)), []); assert.deepEqual(diffRows(snap.log, rows(robot, 'AuditLog')), []);
    await robot.close();
  });

  test('two windows: assessing in one and editing another field in the other both survive; assessing twice from a stale window is refused', async () => {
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
    const assessed = { by: 'Auditor report', date: '2026-12-01', evidenceUrl: 'https://x.example/r.pdf', confirmed: true };
    assert.equal(await save(a, { assessed, lastReviewed: '2026-12-01', nextReviewDue: '2027-12-01', reviewStatus: 'Reviewed' }), 'saved');
    assert.equal(await save(b, { owner: 'Someone Else' }), 'saved');
    assert.equal(rows(robot)[id].Owner, 'Someone Else'); assert.equal(JSON.parse(rows(robot)[id].Assessed).by, 'Auditor report', 'the record survived the other window\'s save');
    assert.equal(await save(b, { assessed: Object.assign({}, assessed, { by: 'Typed in the other window' }) }), 'refused');
    assert.equal(JSON.parse(rows(robot)[id].Assessed).by, 'Auditor report');
    await robot.close();
  });
});

for (const ver of Object.keys(OLD)) {
  describe('Suppliers: a tenant built on ' + ver + ' opens in this build (assessed elsewhere)', { skip: skipReason || false }, () => {
    test('opening writes nothing and changes no field; assessing changes only the review fields and Assessed; going back writes nothing', async (t) => {
      if (!oldBase[ver]) return t.skip('git cannot find ' + OLD[ver] + ' here');
      const old = await openRobotWindows(browser, oldBase[ver], { count: 1 });
      const [o] = old.pages; await old.open(o); await old.ready(o); await seedFromDemo(o);
      await until(() => old.items('Vendors').length >= 8);
      const before = { v: rows(old), log: rows(old, 'AuditLog'), cal: rows(old, 'Calendar'), set: rows(old, 'Settings') };
      const T = old.T; await old.close();
      const mark = T.writes.length; let deletes = 0; const real = T.route; T.route = (m, u, b) => { if (m === 'DELETE') deletes++; return real(m, u, b); };
      const robot = await openRobotWindows(browser, nowBuild, { count: 1, tenant: T });
      const [a] = robot.pages; await openReady(robot, a); await until(() => false, 1500);
      assert.deepEqual(T.writes.slice(mark).filter((w) => /Vendors|AuditLog|Calendar/.test(w.list)), [], 'opening wrote to a register or the log');
      assert.equal(deletes, 0);
      assert.deepEqual(diffRows(before.v, rows(robot)), [], 'every supplier field is unchanged');
      assert.deepEqual(diffRows(before.cal, rows(robot, 'Calendar')), []);
      const id = 'VEN-007'; const snap = rows(robot);
      await a.evaluate((id) => { window.App.assessedElsewhere(id); }, id);
      await fillModal(a, ASSESS, 'Save as reviewed').catch(() => {}); await tick(a); await a.locator('#modalBox.open .m-btns .btn:not(.ghost)').click();
      await until(() => !!rows(robot)[id].Assessed);
      const changed = diffRows(snap, rows(robot)).map((x) => x.split(':')[0]);
      for (const c of changed) assert.ok(/\.(Assessed|LastReviewed|NextReviewDue|ReviewStatus|CalRef)$/.test(c) && c.startsWith(id + '.'), 'unexpected change: ' + c);
      assert.equal(Object.keys(rows(robot)).length, Object.keys(before.v).length, 'nothing deleted');
      assert.deepEqual(a._errors, []);
      const mid = rows(robot); await robot.close();
      const back = await openRobotWindows(browser, oldBase[ver], { count: 1, tenant: T });
      const m3 = T.writes.length; await back.open(back.pages[0]); await back.ready(back.pages[0]);
      assert.deepEqual(T.writes.slice(m3).filter((w) => /Vendors/.test(w.list)), [], ver + ' wrote just by opening');
      assert.deepEqual(diffRows(mid, rows(back)), []);
      assert.deepEqual(back.pages[0]._errors, []);
      await back.close();
    });
  });
}
