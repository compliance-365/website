// Supplier assurance (1.312.0), ISO 27001 A.5.19 to A.5.23.
//   Big providers (Microsoft, AWS, GitHub...) are read from what they publish and signed off by a person.
//   Suppliers that hold the organisation's data or reach its systems get a questionnaire.
//   Suppliers with no data and no access need a one-line reason.
//   Safety (MineGuard has already assessed its suppliers, so nothing already recorded may move):
//   opening writes nothing; a kind is only a suggestion until a person confirms it; a confirmed kind can only
//   keep or improve a supplier's score; confirming never touches an existing review, questionnaire or certificate;
//   a refused save changes nothing; two windows; a tenant built on 1.281.1 opens with the supplier map identical
//   to the old build; going back writes nothing.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import CheckpointLib from '../public/checkpoint/lib.js';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows, seedFromDemo } from './helpers/robot-user.mjs';

const L = CheckpointLib;
const TODAY = '2027-01-10';
const MONTHS = { Critical: 12, High: 12, Medium: 24, Low: 36 };
const V = (o) => Object.assign({ id: 'VEN-X', name: 'Acme', criticality: 'High', lastReviewed: '', nextReviewDue: '', certExpiryDate: '', reviewStatus: 'Not started', questionnaireStatus: 'Not sent', dataCategories: [], tier: null }, o);
const MS = L.SUPPLIER_PROVIDERS.find((p) => p.id === 'microsoft');

/* The supplier code exactly as it was before this change, to compare against. */
const before = (() => {
  const dir = mkdtempSync(join(tmpdir(), 'cp-lib-before-'));
  try {
    writeFileSync(join(dir, 'lib.cjs'), execFileSync('git', ['show', 'b3dfec5:public/checkpoint/lib.js'], { encoding: 'utf8', maxBuffer: 1 << 28 }));
    return createRequire(import.meta.url)(join(dir, 'lib.cjs'));
  } catch (e) { return null; } finally { rmSync(dir, { recursive: true, force: true }); }
})();

const SAMPLE = () => [
  V({ id: 'VEN-001', name: 'Questionnaire Co', criticality: 'Critical', reviewStatus: 'Reviewed', lastReviewed: '2026-09-01', nextReviewDue: '2027-09-01', questionnaireStatus: 'Received', questionnaireAnswers: { certification: 'Yes', encryption: 'Yes', mfa: 'Yes', incidentResponse: 'Yes', subProcessors: 'Yes', usesAi: 'No' }, contract: true, dpa: true, dataCategories: ['Customer PII'] }),
  V({ id: 'VEN-002', name: 'Certificate Co', criticality: 'High', reviewStatus: 'Reviewed', lastReviewed: '2026-10-01', nextReviewDue: '2027-10-01', certifications: 'ISO27001', certExpiryDate: '2027-06-01', contract: true }),
  V({ id: 'VEN-003', name: 'Review Only Co', criticality: 'Medium', reviewStatus: 'Reviewed', lastReviewed: '2026-08-01', nextReviewDue: '2028-08-01' }),
  V({ id: 'VEN-004', name: 'Part Way Co', criticality: 'High', reviewStatus: 'In progress', questionnaireStatus: 'Sent', dataCategories: ['Company confidential'] }),
  V({ id: 'VEN-005', name: 'Overdue Co', criticality: 'Critical', reviewStatus: 'Overdue', lastReviewed: '2025-01-01', nextReviewDue: '2026-01-01', tier: { prod: true } }),
  V({ id: 'VEN-006', name: 'Consultancy With Access', criticality: 'High', dataCategories: ['Production system access'], tier: { prod: true }, contract: true }),
  V({ id: 'VEN-007', name: 'Microsoft 365', criticality: 'Critical', dataCategories: ['Customer PII'] }),
  V({ id: 'VEN-008', name: 'Stationery Pty Ltd', criticality: 'Low', dataCategories: ['Public / non-sensitive only'] }),
  V({ id: 'VEN-009', name: 'Ended Co', criticality: 'High', exit: { ended: true, endedDate: '2026-11-01' } })
];
const STATE_RANK = { gap: 0, due: 1, ok: 2, na: 2 }; /* "not needed" and "met" are both fine; the score check below catches any real loss */

describe('supplier kinds (pure)', () => {
  test('stored JSON reads safely and a blank one writes as blank, so an old row never looks changed', () => {
    for (const junk of [undefined, null, '', '{', '[]', '"x"', '5', { kind: 'bogus' }, { kind: 5 }]) {
      assert.equal(L.supplierBasis(junk).kind, '');
      assert.equal(L.supplierBasisJson(junk), '');
    }
    const plan = L.supplierBasisPlan(V({ criticality: 'Low' }), { kind: 'low', reason: 'Supplies stationery, holds no data' }, 'Matt', TODAY, MONTHS);
    assert.deepEqual(L.supplierBasis(L.supplierBasisJson(plan.basis)), plan.basis);
  });
  test('the list matches names as whole words and only suggests; nothing is stored', () => {
    for (const n of ['Microsoft 365', 'Microsoft Australia Pty Ltd', 'Office 365', 'AWS', 'Amazon Web Services Inc', 'GitHub, Inc.', 'Google Workspace', 'Xero Limited']) assert.ok(L.supplierProviderMatch({ name: n }), n);
    for (const n of ['Smicrosoftware', 'Awsome Plumbing', 'Not Google', 'Zerox', '']) assert.equal(L.supplierProviderMatch({ name: n }), null, n);
    const s = SAMPLE(); const snap = JSON.stringify(s);
    const list = L.supplierSortingList(s);
    assert.equal(JSON.stringify(s), snap, 'suggesting changes nothing');
    assert.deepEqual(list.map((i) => i.id), ['VEN-001', 'VEN-002', 'VEN-003', 'VEN-004', 'VEN-005', 'VEN-006', 'VEN-007', 'VEN-008'], 'the ended supplier is not listed');
    const by = Object.fromEntries(list.map((i) => [i.id, i.suggestion && i.suggestion.kind]));
    assert.equal(by['VEN-007'], 'large'); assert.equal(by['VEN-006'], 'data'); assert.equal(by['VEN-001'], 'data'); assert.equal(by['VEN-008'], 'low');
    assert.equal(by['VEN-003'], null, 'a supplier with no data classification gets no guess');
  });
  test('"holds data" and "reaches systems" use fields that already exist', () => {
    assert.equal(L.supplierKindSuggestion(V({ tier: { prod: true } })).kind, 'data');
    assert.equal(L.supplierKindSuggestion(V({ tier: { personal: true } })).kind, 'data');
    assert.equal(L.supplierKindSuggestion(V({ dataCategories: ['Credentials & secrets'] })).kind, 'data');
    assert.equal(L.supplierKindSuggestion(V({ criticality: 'Low', dataCategories: ['Public / non-sensitive only'] })).kind, 'low');
    assert.equal(L.supplierKindSuggestion(V({ criticality: 'High', dataCategories: ['Public / non-sensitive only'] })), null, 'a High supplier is never suggested as Low risk');
    assert.equal(L.supplierKindSuggestion(V({ dataCategories: ['Public / non-sensitive only', 'Employee data'] })).kind, 'data');
  });
  test('Low risk is refused for Critical or High suppliers and for anything holding data or reaching systems', () => {
    const low = { kind: 'low', reason: 'Supplies stationery, holds no data' };
    for (const x of [{ criticality: 'Critical' }, { criticality: 'High' }, { criticality: 'Low', tier: { prod: true } }, { criticality: 'Low', tier: { personal: true } }, { criticality: 'Low', tier: { confidential: true } }, { criticality: 'Low', dataCategories: ['Credentials & secrets'] }, { criticality: 'Low', dataCategories: ['Public / non-sensitive only', 'Employee data'] }]) {
      const p = L.supplierBasisPlan(V(x), low, 'Matt', TODAY, MONTHS);
      assert.equal(p.ok, false, JSON.stringify(x));
      assert.match(p.errors[0], /can't be Low risk because/);
    }
    assert.equal(L.supplierBasisPlan(V({ criticality: 'Low' }), low, 'Matt', TODAY, MONTHS).ok, true);
    assert.equal(L.supplierBasisPlan(V({ criticality: 'Medium', dataCategories: ['Public / non-sensitive only'] }), low, 'Matt', TODAY, MONTHS).ok, true);
  });
  test('confirming a kind: rules, and no kind ever changes a review field', () => {
    for (const bad of [{ kind: '' }, { kind: 'nope' }, { kind: 'low', reason: 'short' }, { kind: 'low', reason: 'x'.repeat(201) }, { kind: 'large', providerId: 'nobody' }]) assert.equal(L.supplierBasisPlan(V(), bad, '', TODAY, MONTHS).ok, false, JSON.stringify(bad));
    const low = { kind: 'low', reason: 'Supplies stationery, holds no data' };
    const reviewed = V({ criticality: 'Medium', lastReviewed: '2026-08-01', nextReviewDue: '2028-08-01', reviewStatus: 'Reviewed' });
    assert.equal(L.supplierBasisPlan(reviewed, low, '', TODAY, MONTHS).review, null, 'an in-date review is left exactly as it is');
    assert.equal(L.supplierBasisPlan(reviewed, { kind: 'data' }, '', TODAY, MONTHS).review, null);
    assert.equal(L.supplierBasisPlan(reviewed, { kind: 'large', providerId: 'microsoft' }, '', TODAY, MONTHS).review, null, 'a large provider is only reviewed when a person signs off');
    const never = L.supplierBasisPlan(V({ criticality: 'Low' }), low, '', TODAY, MONTHS);
    assert.equal(never.review, null, 'a Low-risk confirmation never marks a supplier Reviewed');
    assert.equal(never.basis.confirmedDate, TODAY); assert.equal(never.basis.reason, low.reason);
    const overdue = L.supplierBasisPlan(V({ criticality: 'Medium', lastReviewed: '2025-01-01', nextReviewDue: '2026-01-01' }), low, '', TODAY, MONTHS);
    assert.equal(overdue.review, null, 'an overdue supplier stays overdue');
    const od = V({ criticality: 'Medium', lastReviewed: '2025-01-01', nextReviewDue: '2026-01-01', reviewStatus: 'Overdue', basis: overdue.basis });
    const odItem = L.supplierAssurance([od], TODAY).items[0], odPlain = L.supplierAssurance([Object.assign({}, od, { basis: null })], TODAY).items[0];
    assert.equal(odItem.checks.review.state, 'gap', 'a review date that has passed still counts as overdue, like the queue and the calendar');
    const nv = L.supplierAssurance([V({ criticality: 'Medium', basis: overdue.basis })], TODAY).items[0];
    assert.equal(nv.checks.review.state, 'na', 'a Low supplier that never had a review date is not counted as a review gap');
    assert.ok(odItem.pct >= odPlain.pct);
    const v = V({ criticality: 'Low' }); const i = { kind: 'low', reason: 'Supplies stationery, holds no data' }; const a = JSON.stringify([v, i]);
    L.supplierBasisPlan(v, i, 'Matt', TODAY, MONTHS); assert.equal(JSON.stringify([v, i]), a, 'the input is not changed');
  });
});

describe('the supplier table change is display only', () => {
  /* Every function that saves a supplier from the table or the provider page must be byte-for-byte what 1.312.4 shipped
     (Mark reviewed, bulk review and the annual review are tested by behaviour against the shipped build instead, because they now skip large providers and Low risk) (commit ed65fed, main when this was written). */
  const grab = (src, marker) => {
    const i = src.indexOf(marker); if (i < 0) return null;
    let j = src.indexOf('{', i), d = 0;
    for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) break; }
    return src.slice(i, j + 1);
  };
  test('no save path differs from the shipped build', { skip: (() => { try { execFileSync('git', ['rev-parse', '--verify', '-q', 'ed65fed^{commit}']); return false; } catch (e) { return 'git cannot find ed65fed here'; } })() }, () => {
    const now = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
    const was = execFileSync('git', ['show', 'ed65fed:public/checkpoint/app.js'], { encoding: 'utf8', maxBuffer: 1 << 28 });
    for (const m of ['async function commitSupplierKind(', 'confirmSupplierKind: async function', 'sortSupplier: async function', 'saveProviderSignOff: async function', 'function providerModel(', 'saveVendor: async function']) {
      const a = grab(was, m), b = grab(now, m);
      assert.ok(a && b, m + ' found');
      assert.equal(b, a, m + ' is unchanged');
    }
    assert.doesNotMatch(grab(now, 'saveProviderSignOff: async function'), /supplierLargeProvider|supplierKindState/, 'a sign-off never reads a suggestion');
  });
});

describe('the supplier map (pure)', () => {
  test('with no confirmed kind the map is exactly what the previous build produced', { skip: before ? false : 'git cannot find b3dfec5 here' }, () => {
    const s = SAMPLE();
    const strip = (a) => JSON.parse(JSON.stringify(a, (k, v) => (k === 'kind' ? undefined : v)));
    assert.deepEqual(strip(L.supplierAssurance(s, TODAY)), strip(before.supplierAssurance(s, TODAY)));
    assert.deepEqual(L.supplierCheckResult(s, TODAY), before.supplierCheckResult(s, TODAY));
    assert.deepEqual(L.supplierCheckRecords(s, TODAY), before.supplierCheckRecords(s, TODAY));
    assert.deepEqual(L.supplierTimeline(s, TODAY), before.supplierTimeline(s, TODAY));
    for (const x of s) assert.equal(L.supplierBasis(x.basis).kind, '');
  });
  test('a confirmed kind never makes any check worse and never lowers a score', () => {
    const kinds = [{ kind: 'large', providerId: 'microsoft' }, { kind: 'large' }, { kind: 'data' }, { kind: 'low', reason: 'Holds no data at all' }];
    const signed = { by: 'x read it', date: '2026-12-01', evidenceUrl: 'https://x.example/p', confirmed: true };
    for (const base of SAMPLE()) {
      const plain = L.supplierAssurance([base], TODAY).items[0];
      if (!plain) continue; /* an ended supplier is not on the map */
      for (const b of kinds) for (const extra of [{}, { assessed: signed, lastReviewed: '2026-12-01' }]) {
        const withKind = L.supplierAssurance([Object.assign({}, base, extra, { basis: Object.assign({ confirmedDate: TODAY }, b) })], TODAY).items[0];
        const plainX = L.supplierAssurance([Object.assign({}, base, extra)], TODAY).items[0];
        for (const k of Object.keys(plainX.checks)) assert.ok(STATE_RANK[withKind.checks[k].state] >= STATE_RANK[plainX.checks[k].state], base.id + ' ' + k + ' ' + JSON.stringify(b) + ': ' + plainX.checks[k].state + ' -> ' + withKind.checks[k].state);
        assert.ok(withKind.pct >= plainX.pct, base.id + ' ' + JSON.stringify(b));
      }
      assert.ok(plain.pct >= 0);
    }
  });
  test('large provider: no questionnaire; assurance counts only after a person signs off and only while the list entry is fresh', () => {
    const v = V({ id: 'M', name: 'Microsoft 365', criticality: 'Critical', basis: { kind: 'large', providerId: 'microsoft' }, contract: true, dpa: true, dataCategories: ['Customer PII'] });
    let it = L.supplierAssurance([v], TODAY).items[0];
    assert.equal(it.checks.questionnaire.state, 'na');
    assert.equal(it.checks.cert.state, 'gap', 'no sign-off yet: a certificate on a list is not enough');
    const plan = L.providerSignOffPlan(v, MS, { readAssurance: true, checkedSide: true }, 'Sam', '2026-12-27', MONTHS);
    assert.equal(plan.ok, true);
    const signed = Object.assign({}, v, { assessed: plan.assessed, lastReviewed: plan.lastReviewed, nextReviewDue: plan.nextReviewDue, reviewStatus: plan.reviewStatus });
    it = L.supplierAssurance([signed], '2026-12-28').items[0];
    assert.equal(it.checks.cert.state, 'ok'); assert.equal(it.zone, 'assured');
    it = L.supplierAssurance([signed], '2027-06-01').items[0];
    assert.notEqual(it.checks.cert.state, 'ok', 'a list entry older than four months is never green');
  });
  test('holds data or access: its own certificate can stand in for the questionnaire only after a person confirms it', () => {
    const base = V({ id: 'D', criticality: 'High', basis: { kind: 'data' }, contract: true });
    assert.equal(L.supplierAssurance([base], TODAY).items[0].checks.questionnaire.state, 'gap');
    const a = L.supplierAssessedPlan(base, { by: 'Their ISO 27001 certificate (issued by BSI)', date: '2026-12-01', evidenceUrl: 'https://x.example/c.pdf', confirmed: true }, '', TODAY, MONTHS);
    const signed = Object.assign({}, base, { assessed: a.assessed, lastReviewed: a.lastReviewed, nextReviewDue: a.nextReviewDue, reviewStatus: 'Reviewed' });
    assert.equal(L.supplierAssurance([signed], TODAY).items[0].checks.questionnaire.state, 'ok');
    assert.equal(L.supplierAssurance([Object.assign({}, signed, { basis: null })], TODAY).items[0].checks.questionnaire.state, 'gap', 'without a confirmed kind the old rule stands');
  });
});

describe('provider sign-off and the provider page (pure)', () => {
  test('both boxes must be ticked, and it records through the same assessed record', () => {
    const v = V({ id: 'M', name: 'Microsoft 365', criticality: 'Critical' });
    for (const bad of [{}, { readAssurance: true }, { checkedSide: true }, { readAssurance: 'yes', checkedSide: true }]) assert.equal(L.providerSignOffPlan(v, MS, bad, '', TODAY, MONTHS).ok, false);
    const p = L.providerSignOffPlan(v, MS, { readAssurance: true, checkedSide: true }, 'Sam', TODAY, MONTHS);
    assert.equal(p.ok, true); assert.equal(p.lastReviewed, TODAY); assert.equal(p.nextReviewDue, '2028-01-10'); assert.equal(p.assessed.recordedBy, 'Sam');
    assert.match(p.assessed.by, /^Provider assurance: Microsoft/); assert.match(p.assessed.by, /list checked 2026-12-26/); assert.match(p.assessed.evidenceUrl, /^https:\/\//);
    assert.deepEqual(p.basis.kind, 'large'); assert.equal(p.basis.providerId, 'microsoft');
    assert.equal(L.providerSignOffPlan(V({ lastReviewed: '2027-01-11' }), MS, { readAssurance: true, checkedSide: true }, '', TODAY, MONTHS).ok, false, 'never moves a review backwards');
  });
  test('a large provider that is not on our list needs your own evidence', () => {
    const v = V({ id: 'X', name: 'Obscure Cloud' }); const ok = { readAssurance: true, checkedSide: true };
    assert.equal(L.providerSignOffPlan(v, null, ok, '', TODAY, MONTHS).ok, false);
    assert.equal(L.providerSignOffPlan(v, null, Object.assign({ by: 'Their SOC 2 report (Deloitte)', evidenceUrl: 'http://x.example' }, ok), '', TODAY, MONTHS).ok, false);
    const p = L.providerSignOffPlan(v, null, Object.assign({ by: 'Their SOC 2 report (Deloitte)', evidenceUrl: 'https://x.example/soc2' }, ok), '', TODAY, MONTHS);
    assert.equal(p.ok, true); assert.equal(p.basis.providerId, '');
  });
  test('"your side" never counts a check Checkpoint could not measure as clear, and the headline count matches the rows', () => {
    const defs = [{ id: 'mfa-all', label: 'MFA' }, { id: 'admins', label: 'Admins' }, { id: 'sharing', label: 'Sharing' }, { id: 'logging', label: 'Logging' }, { id: 'other', label: 'Other' }, { id: 'guests', label: 'Guests (not on the short list)' }];
    const res = { 'mfa-all': 'pass', admins: 'fail', sharing: 'review', logging: null, other: 'fail' };
    const side = L.providerYourSide(MS, defs, (d) => res[d.id]);
    assert.deepEqual(side.rows.map((r) => r.id), ['mfa-all', 'admins', 'sharing', 'logging']);
    assert.equal(side.ok, 1); assert.equal(side.toFix, 2); assert.equal(side.notMeasured, 1); assert.equal(side.measured, 3);
    const st = L.providerEntryState(MS, '2026-12-28');
    assert.match(L.providerHeadline('Microsoft', st, side), /^Microsoft's published assurance was checked on 26 Dec 2026\. 2 of your own settings need fixing\.$/);
    assert.match(L.providerHeadline('Microsoft', st, Object.assign({}, side, { toFix: 1 })), /1 of your own settings needs fixing/);
    assert.match(L.providerHeadline('Microsoft', st, Object.assign({}, side, { toFix: 0 })), /measures are clear/);
    assert.match(L.providerHeadline('AWS', st, L.providerYourSide(MS, [], () => null)), /cannot measure your own settings/);
    assert.match(L.providerHeadline('Microsoft', L.providerEntryState(MS, '2027-06-01'), side), /needs another look/);
  });
  test('the provider list holds only dated public https links, one entry per provider, and no certificate that has run out', () => {
    const ids = new Set();
    for (const p of L.SUPPLIER_PROVIDERS) {
      assert.ok(!ids.has(p.id)); ids.add(p.id);
      assert.match(p.checked, /^\d{4}-\d{2}-\d{2}$/); assert.ok(p.checkedBy); assert.ok(p.proofs.length);
      for (const pr of p.proofs) { assert.match(pr.url, /^https:\/\/[a-z0-9.-]+\//); assert.ok(['public', 'signin', 'request', 'customer'].includes(pr.access)); if (pr.validTo) assert.ok(pr.validTo >= '2026-12-26'); }
    }
    assert.equal(L.providerEntryState(MS, '2026-12-26').state, 'current');
    assert.equal(L.providerEntryState(MS, '2027-04-27').state, 'stale', 'older than four months');
    assert.equal(L.providerEntryState(Object.assign({}, MS, { proofs: [Object.assign({}, MS.proofs[0], { validTo: '2026-12-01' })] }), '2026-12-26').state, 'stale');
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
const OLD = { '1.281.1': 'ac87ab1a', '1.307.5': '9fb1e26', 'before-1.312.0': 'b3dfec5', 'before-1.312.5': 'ed65fed' };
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
function diffRows(a, b) {
  const out = [];
  for (const id of new Set(Object.keys(a).concat(Object.keys(b)))) {
    if (!a[id]) { out.push(id + ' appeared'); continue; }
    if (!b[id]) { out.push(id + ' is gone'); continue; }
    for (const k of new Set(Object.keys(a[id]).concat(Object.keys(b[id])))) {
      const x = a[id][k], y = b[id][k];
      if (JSON.stringify(x) !== JSON.stringify(y) && !((x == null || x === '') && (y == null || y === ''))) out.push(id + '.' + k + ': ' + JSON.stringify(x) + ' -> ' + JSON.stringify(y));
    }
  }
  return out;
}
const changedFields = (a, b, id) => diffRows(a, b).filter((x) => x.startsWith(id + '.')).map((x) => x.split(':')[0].split('.')[1]).sort();
const audit = (robot) => robot.items('AuditLog').map((e) => ({ a: e.Action, id: e.TargetId, b: e.Before, f: e.After }));
async function openReady(robot, page) { await robot.open(page); await robot.ready(page); await until(() => false, 1500); await closeModal(page); }
const mapHtml = (p) => p.evaluate(() => { window.App.go('vendors'); return document.getElementById('vendorMap').innerHTML; });

/* A tenant the way MineGuard's looks on the live build: suppliers assessed by questionnaire, by certificate,
   by review only, part way through a questionnaire, overdue, a small consultancy with system access, and
   Microsoft. Built by whatever build is passed in, through its own store. */
async function mineGuardLike(page) {
  await page.evaluate(async () => {
    const s = await window.SpStore.load();
    const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
    const base = (o) => Object.assign({ service: 'Service', dataAccessed: '', criticality: 'High', reviewStatus: 'Not started', lastReviewed: '', nextReviewDue: '', certifications: '', owner: 'Matt', notes: '', contactEmail: '', controls: [], riskRefs: [], questionnaireStatus: 'Not sent', questionnaireSentDate: '', questionnaireAnswers: {}, questionnaireReceivedDate: '', calRef: '', publicListed: false, dataCategories: [], certExpiryDate: '', tier: null, contract: false, dpa: false, apps: [] }, o);
    const add = [
      base({ id: 'VEN-101', name: 'Questionnaire Co', criticality: 'Critical', reviewStatus: 'Reviewed', lastReviewed: day(-120), nextReviewDue: day(245), questionnaireStatus: 'Received', questionnaireReceivedDate: day(-118), questionnaireAnswers: { certification: 'Yes', encryption: 'Yes', mfa: 'Yes', incidentResponse: 'Yes', subProcessors: 'Yes', usesAi: 'No' }, contract: true, dpa: true, dataCategories: ['Customer PII'] }),
      base({ id: 'VEN-102', name: 'Certificate Co', reviewStatus: 'Reviewed', lastReviewed: day(-90), nextReviewDue: day(275), certifications: 'ISO27001', certExpiryDate: day(200), contract: true }),
      base({ id: 'VEN-103', name: 'Review Only Co', criticality: 'Medium', reviewStatus: 'Reviewed', lastReviewed: day(-40), nextReviewDue: day(690) }),
      base({ id: 'VEN-104', name: 'Part Way Co', reviewStatus: 'In progress', questionnaireStatus: 'Sent', questionnaireSentDate: day(-9), dataCategories: ['Company confidential'] }),
      base({ id: 'VEN-105', name: 'Overdue Co', criticality: 'Critical', reviewStatus: 'Overdue', lastReviewed: day(-500), nextReviewDue: day(-100), tier: { prod: true } }),
      base({ id: 'VEN-106', name: 'Small Consultancy With Access', dataCategories: ['Production system access'], tier: { prod: true }, contract: true }),
      base({ id: 'VEN-107', name: 'Microsoft 365', criticality: 'Critical', dataCategories: ['Customer PII'] }),
      base({ id: 'VEN-108', name: 'Stationery Overdue Co', criticality: 'Low', reviewStatus: 'Overdue', lastReviewed: day(-1200), nextReviewDue: day(-100), dataCategories: ['Public / non-sensitive only'] })
    ];
    for (const v of add) await window.SpStore.addVendor(v);
  });
}

describe('Supplier assurance in the app', { skip: skipReason || false }, () => {
  test('opening the supplier page writes nothing; Confirm writes only Basis; signing off writes only the assessed record and the review', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 1 });
    const [a] = robot.pages; await openReady(robot, a); await seedFromDemo(a);
    await mineGuardLike(a); await until(() => robot.items('Vendors').length >= 15);
    await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    const snap = rows(robot); const total = robot.items('Vendors').length; const w0 = robot.T.writes.length; const log0 = robot.items('AuditLog').length;
    await a.evaluate(() => { window.App.go('vendors'); });
    await a.waitForSelector('#vendorSortWrap .chk-item', { state: 'attached' });
    assert.ok((await a.locator('#vendorSortWrap .chk-item').count()) >= 7, 'the banner lists the suppliers nobody has sorted');
    assert.match(await a.locator('#vendorSortWrap').textContent(), /Microsoft 365[\s\S]*Suggested: Large provider/);
    await a.evaluate(() => window.App.openVendor('VEN-107')); await a.evaluate(() => window.App.openVendor('VEN-101'));
    assert.deepEqual(robot.T.writes.slice(w0), [], 'opening and looking wrote nothing');
    // Confirm the suggestion for an already-assessed supplier: only Basis changes.
    await a.evaluate(() => window.App.confirmSupplierKind('VEN-101'));
    await until(() => !!rows(robot)['VEN-101'].Basis);
    assert.deepEqual(changedFields(snap, rows(robot), 'VEN-101'), ['Basis'], 'confirming did not touch a review date, the questionnaire or any answer');
    assert.equal(JSON.parse(rows(robot)['VEN-101'].Basis).kind, 'data');
    assert.equal(robot.T.writes.slice(w0).filter((w) => /Vendors$/.test(w.list)).length, 1, 'one write');
    // Microsoft: confirm, then sign off from the page.
    await a.evaluate(() => window.App.confirmSupplierKind('VEN-107'));
    await until(() => !!rows(robot)['VEN-107'].Basis);
    assert.deepEqual(changedFields(snap, rows(robot), 'VEN-107'), ['Basis']);
    assert.equal(JSON.parse(rows(robot)['VEN-107'].Basis).providerId, 'microsoft');
    await a.evaluate(() => window.App.openProvider('VEN-107'));
    const page = await a.locator('#drawer').innerText();
    assert.match(page, /Microsoft's side/i); assert.match(page, /Your side/i); assert.match(page, /ISO\/IEC 27001:2022/); assert.match(page, /Not yet signed off by a person/);
    assert.match(page, /select Microsoft 365 cloud services/, 'the scope is stated, not "Microsoft 365 is certified"');
    await a.evaluate(() => window.App.openProviderSignOff('VEN-107'));
    assert.equal(await a.locator('#psRead').isChecked(), false, 'the boxes start unticked'); assert.equal(await a.locator('#psSide').isChecked(), false);
    assert.equal(await a.locator('#psSave').isDisabled(), true, 'Save is off until both are ticked');
    await a.locator('#psRead').check(); assert.equal(await a.locator('#psSave').isDisabled(), true);
    await a.locator('#psSide').check(); assert.equal(await a.locator('#psSave').isDisabled(), false);
    const mid = rows(robot);
    await a.locator('#psSave').click();
    await until(() => !!rows(robot)['VEN-107'].Assessed);
    assert.deepEqual(changedFields(mid, rows(robot), 'VEN-107'), ['Assessed', 'LastReviewed', 'NextReviewDue', 'ReviewStatus']);
    const as = JSON.parse(rows(robot)['VEN-107'].Assessed); assert.match(as.by, /^Provider assurance: Microsoft/); assert.equal(as.confirmed, true);
    await until(async () => /Signed off/.test(await a.locator('#drawer').innerText()));
    assert.match(await a.locator('#drawer').innerText(), /Signed off/);
    // all other suppliers are untouched
    for (const id of Object.keys(snap)) if (id !== 'VEN-101' && id !== 'VEN-107') assert.deepEqual(changedFields(snap, rows(robot), id), [], id + ' changed');
    assert.equal(robot.items('Vendors').length, total, 'nothing deleted');
    assert.ok(audit(robot).slice(log0).some((l) => l.a === 'Supplier kind confirmed' && l.id === 'VEN-101'));
    assert.ok(audit(robot).slice(log0).some((l) => l.a === 'Supplier assurance signed off' && l.id === 'VEN-107'));
    assert.deepEqual(a._errors, []);
    await robot.close();
  });

  test('a Low-risk confirmation records the reason and never changes Reviewed, Last reviewed or Next review', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 1 });
    const [a] = robot.pages; await openReady(robot, a); await seedFromDemo(a);
    await mineGuardLike(a); await until(() => robot.items('Vendors').length >= 15);
    await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    const snap = rows(robot);
    const low = async (id) => {
      await a.evaluate((id) => { window.App.sortSupplier(id); }, id);
      const box = a.locator('#modalBox.open'); await box.waitFor();
      await box.locator('.m-field select').first().selectOption('low');
      await box.locator('.m-field input').last().fill('Supplies stationery, holds no data and has no access');
      await box.locator('.m-btns .btn:not(.ghost)').click();
    };
    await low('VEN-103'); await until(() => !!rows(robot)['VEN-103'].Basis);
    assert.deepEqual(changedFields(snap, rows(robot), 'VEN-103'), ['Basis'], 'a reviewed supplier keeps its review');
    /* A Critical supplier with system access can't be called Low risk: the screen says why and nothing is saved. */
    const w0 = robot.T.writes ? robot.T.writes.length : 0;
    await a.evaluate(() => { window.App.sortSupplier('VEN-105'); });
    const box = a.locator('#modalBox.open'); await box.waitFor();
    await box.locator('.m-field select').first().selectOption('low');
    await box.locator('.m-field input').last().fill('Supplies stationery, holds no data and has no access');
    await box.locator('.m-btns .btn:not(.ghost)').click();
    await until(async () => /can't be Low risk because/.test(await a.locator('#modalBox').innerText()));
    await closeModal(a);
    assert.deepEqual(changedFields(snap, rows(robot), 'VEN-105'), [], 'a Critical supplier with access is not marked Low risk');
    /* One click on a suggested Low supplier only opens the question; it records nothing. */
    await a.evaluate(() => { window.App.confirmSupplierKind('VEN-108'); });
    await a.locator('#modalBox.open').waitFor(); await closeModal(a);
    assert.deepEqual(changedFields(snap, rows(robot), 'VEN-108'), [], 'Confirm on a Low supplier does not review it');
    await low('VEN-108'); await until(() => !!rows(robot)['VEN-108'].Basis);
    assert.deepEqual(changedFields(snap, rows(robot), 'VEN-108'), ['Basis'], 'an overdue Low supplier stays overdue: no review is recorded that did not happen');
    assert.deepEqual(a._errors, []);
    await robot.close();
  });

  test('the supplier table shows each supplier\'s kind and a main action that matches it, and looking writes nothing', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 1 });
    const [a] = robot.pages; await openReady(robot, a); await seedFromDemo(a);
    await mineGuardLike(a); await until(() => robot.items('Vendors').length >= 15);
    await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    const w0 = robot.T.writes.length; const snap = rows(robot);
    await a.evaluate(() => { window.App.go('vendors'); });
    await a.waitForSelector('#vendorRows tr[data-id="VEN-107"]', { state: 'attached' });
    const cell = async (id) => a.locator('#vendorRows tr[data-id="' + id + '"]').innerText();
    let t = await cell('VEN-107');
    assert.match(t, /Suggested: Large provider/); assert.match(t, /Assess/); assert.doesNotMatch(t, /Send questionnaire/, 'a large provider is not offered a questionnaire');
    t = await cell('VEN-106'); assert.match(t, /Suggested: Holds your data or reaches your systems|Suggested: Holds/i); assert.match(t, /Send questionnaire/);
    t = await cell('VEN-108'); assert.match(t, /Suggested: Low risk/i); assert.match(t, /Add reason/); assert.doesNotMatch(t, /Send questionnaire/);
    t = await cell('VEN-103'); assert.match(t, /Send questionnaire/, 'a supplier nobody has classified keeps the questionnaire button');
    assert.deepEqual(robot.T.writes.slice(w0), [], 'looking at the table wrote nothing');
    await a.locator('#vendorRows tr[data-id="VEN-107"] [data-action="App.assessSupplier"]').click();
    await a.waitForSelector('#drawer.open', { state: 'attached' });
    const dr = await a.locator('#drawer').innerText();
    assert.match(dr, /Not sorted yet/); assert.match(dr, /Suggested/); assert.doesNotMatch(dr, /Open the provider page/, 'a suggestion is confirmed first');
    assert.deepEqual(robot.T.writes.slice(w0), [], 'Assess on a suggested provider wrote nothing');
    assert.deepEqual(diffRows(snap, rows(robot)), []);
    // Once confirmed, the kind shows without "Suggested", and a confirmed Low supplier needs no action.
    await a.evaluate(() => window.App.confirmSupplierKind('VEN-107')); await until(() => !!rows(robot)['VEN-107'].Basis);
    t = await cell('VEN-107'); assert.doesNotMatch(t, /Suggested:/); assert.match(t, /Large provider/); assert.match(t, /Assess/);
    assert.deepEqual(changedFields(snap, rows(robot), 'VEN-107'), ['Basis'], 'only the existing confirm step saved anything');
    await a.evaluate(() => window.App.closeDrawer && window.App.closeDrawer());
    await a.locator('#vendorRows tr[data-id="VEN-107"] [data-action="App.assessSupplier"]').click();
    await a.waitForSelector('#drawer.open', { state: 'attached' });
    assert.match(await a.locator('#drawer').innerText(), /Microsoft's side/i, 'once confirmed, Assess opens the provider page');
    await a.evaluate(() => { window.App.sortSupplier('VEN-108'); });
    const box = a.locator('#modalBox.open'); await box.waitFor();
    await box.locator('.m-field select').first().selectOption('low');
    await box.locator('.m-field input').last().fill('Supplies stationery, holds no data and has no access');
    await box.locator('.m-btns .btn:not(.ghost)').click();
    await until(() => !!rows(robot)['VEN-108'].Basis);
    t = await cell('VEN-108'); assert.match(t, /No assessment needed/); assert.doesNotMatch(t, /Send questionnaire|Add reason/);
    assert.deepEqual(a._errors, []);
    await robot.close();
  });

  test('a refused save changes nothing in SharePoint, the audit log or the screen', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 1 });
    const [a] = robot.pages; await openReady(robot, a); await seedFromDemo(a);
    await mineGuardLike(a); await until(() => robot.items('Vendors').length >= 15);
    await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    const snap = { v: rows(robot), log: rows(robot, 'AuditLog') };
    const real = robot.T.route; const lid = robot.list('Vendors').id;
    robot.T.route = (m, u, b) => { if ((m === 'PATCH' || m === 'POST') && u.includes('/lists/' + lid + '/items')) { const e = new Error('503'); e.status = 503; throw e; } return real(m, u, b); };
    await a.evaluate(() => window.App.confirmSupplierKind('VEN-107'));
    await until(() => false, 6000);
    await a.evaluate(() => window.App.openVendor('VEN-107'));
    const onScreen = await a.locator('#drawer').innerText();
    robot.T.route = real;
    assert.deepEqual(diffRows(snap.v, rows(robot)), []); assert.deepEqual(diffRows(snap.log, rows(robot, 'AuditLog')), []);
    assert.match(onScreen, /Not sorted yet/, 'the screen rolled back'); assert.doesNotMatch(onScreen, /Large provider\n/);
    await robot.close();
  });

  test('two windows: confirming in one and editing another field in the other both survive; a stale window cannot overwrite', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 2 });
    const [a, b] = robot.pages;
    await openReady(robot, a); await seedFromDemo(a);
    await mineGuardLike(a); await until(() => robot.items('Vendors').length >= 15);
    await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    await openReady(robot, b);
    await Promise.all([a, b].map((p) => p.evaluate(async () => { window.__held = await window.SpStore.load(); })));
    const id = 'VEN-106';
    const save = (page, patch) => page.evaluate(async ([id, patch]) => {
      const x = window.__held.vendors.find((i) => i.id === id); Object.assign(x, patch);
      try { await window.SpStore.updateVendor(x); return 'saved'; } catch (e) { return 'refused'; }
    }, [id, patch]);
    assert.equal(await save(a, { basis: { kind: 'data', confirmedBy: 'A', confirmedDate: '2027-01-10' } }), 'saved');
    assert.equal(await save(b, { owner: 'Someone Else' }), 'saved');
    assert.equal(rows(robot)[id].Owner, 'Someone Else'); assert.equal(JSON.parse(rows(robot)[id].Basis).kind, 'data', 'the confirmed kind survived the other window\'s save');
    assert.equal(await save(b, { basis: { kind: 'low', reason: 'Typed in the other window', confirmedDate: '2027-01-10' } }), 'refused');
    assert.equal(JSON.parse(rows(robot)[id].Basis).kind, 'data');
    await robot.close();
  });

  test('the provider page and sign-off open in dark and light without errors, and show your side as a checklist where nothing is measured', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 1 });
    const [a] = robot.pages; await openReady(robot, a); await seedFromDemo(a);
    await mineGuardLike(a); await until(() => robot.items('Vendors').length >= 15);
    await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    await a.evaluate(async () => {
      const s = await window.SpStore.load(); const v = s.vendors.find((x) => x.id === 'VEN-107');
      v.basis = { kind: 'large', providerId: 'xero', confirmedDate: '2027-01-10' }; v.name = 'Xero'; await window.SpStore.updateVendor(v);
    });
    await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    for (const theme of ['dark', 'light']) {
      await a.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
      await a.evaluate(() => window.App.openProvider('VEN-107'));
      const t = await a.locator('#drawer').innerText();
      assert.match(t, /Xero's side/i); assert.match(t, /No scan results yet/); assert.match(t, /Checkpoint cannot measure your own settings here/);
      assert.doesNotMatch(t, /(^|\n)Signed off/);
    }
    assert.deepEqual(a._errors, []);
    await robot.close();
  });
});

describe('Mark reviewed: large providers are signed off, Low risk is not stamped, every other supplier saves as before', { skip: skipReason || false }, () => {
  const FIELDS = ['ReviewStatus', 'LastReviewed', 'NextReviewDue', 'Basis', 'Assessed', 'QuestionnaireStatus', 'Criticality'];
  const confirmBtn = (p) => p.locator('#modalBox.open .m-btns .btn:not(.ghost)').click();
  async function tenant(build) {
    const robot = await openRobotWindows(browser, build, { count: 1 });
    const [a] = robot.pages; await openReady(robot, a); await seedFromDemo(a);
    await mineGuardLike(a); await until(() => robot.items('Vendors').length >= 15);
    await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    await a.evaluate(() => window.App.go('vendors'));
    return { robot, a };
  }
  const choose = async (a, ids) => { for (const id of ids) await a.evaluate((id) => { const cb = document.querySelector('.vendor-sel[data-id="' + id + '"]'); cb.checked = true; cb.dispatchEvent(new Event('change', { bubbles: true })); }, id); };
  const pick = (robot, ids) => Object.fromEntries(ids.map((id) => [id, Object.fromEntries(FIELDS.map((f) => [f, rows(robot)[id][f]]))]));
  async function allowedActions(robot, a) {
    await a.evaluate(() => { window.App.markVendorReviewed('VEN-101'); }); await a.locator('#modalBox.open').waitFor(); await confirmBtn(a);
    await until(() => rows(robot)['VEN-101'].ReviewStatus === 'Reviewed' && audit(robot).some((l) => l.a === 'Supplier reviewed' && l.id === 'VEN-101'));
    await choose(a, ['VEN-102', 'VEN-103']);
    await a.evaluate(() => { window.App.bulkVendorReviewed(); }); await a.locator('#modalBox.open').waitFor(); await confirmBtn(a);
    await until(() => audit(robot).filter((l) => l.a === 'Supplier reviewed').length >= 3);
    await a.evaluate(() => { window.App.registerReviewKeep('vendor|VEN-104'); });
    await until(() => audit(robot).some((l) => l.a === 'Reviewed, no change' && l.id === 'VEN-104'));
  }
  test('suppliers that need a questionnaire save exactly as the shipped build saved them (single, bulk and annual review)', async (t) => {
    if (!oldBase['before-1.312.5']) return t.skip('git cannot find ' + OLD['before-1.312.5'] + ' here');
    const was = await tenant(oldBase['before-1.312.5']); await allowedActions(was.robot, was.a);
    const now = await tenant(nowBuild); await allowedActions(now.robot, now.a);
    const ids = ['VEN-101', 'VEN-102', 'VEN-103', 'VEN-104'];
    assert.deepEqual(pick(now.robot, ids), pick(was.robot, ids), 'the same fields hold the same values');
    const log = (r) => audit(r).filter((l) => /^(Supplier reviewed|Reviewed, no change)$/.test(l.a)).map((l) => [l.a, l.id, l.b, l.f].join('|')).sort();
    assert.deepEqual(log(now.robot), log(was.robot), 'the audit log says the same');
    await was.robot.close(); await now.robot.close();
  });
  test('a large provider (suggested or confirmed) and a confirmed Low-risk supplier are never stamped Reviewed, singly, in bulk or in the annual review', async () => {
    const { robot, a } = await tenant(nowBuild);
    await a.evaluate(async () => { const s = await window.SpStore.load(); const v = s.vendors.find((x) => x.id === 'VEN-108'); v.basis = { kind: 'low', reason: 'Supplies stationery, holds no data and has no access', confirmedBy: 'T', confirmedDate: '2027-01-02' }; await window.SpStore.updateVendor(v); });
    await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    const snap = rows(robot), w0 = robot.T.writes.length, log0 = robot.items('AuditLog').length;
    await a.evaluate(() => window.App.go('vendors'));
    // the drawer offers Sign off for a large provider, nothing for Low risk, and Mark reviewed for the rest
    await a.evaluate(() => window.App.openVendor('VEN-107'));
    let d = await a.locator('#drawer').innerText(); assert.doesNotMatch(d, /Mark reviewed/); assert.match(d, /Sign off/);
    await a.evaluate(() => window.App.openVendor('VEN-108')); d = await a.locator('#drawer').innerText(); assert.doesNotMatch(d, /Mark reviewed|Sign off/);
    await a.evaluate(() => window.App.openVendor('VEN-101')); d = await a.locator('#drawer').innerText(); assert.match(d, /Mark reviewed/);
    // pressing the action anyway (a stale screen, or a keyboard shortcut) saves nothing
    for (const id of ['VEN-107', 'VEN-108']) { await a.evaluate((id) => { window.App.markVendorReviewed(id); }, id); assert.equal(await a.locator('#modalBox.open').count(), 0, id + ' did not ask for a review date'); }
    for (const id of ['VEN-107', 'VEN-108']) await a.evaluate((id) => { window.App.registerReviewKeep('vendor|' + id); }, id);
    assert.deepEqual(robot.T.writes.slice(w0), [], 'nothing was written');
    // bulk: the blocked two are left out and named, the rest are marked
    await choose(a, ['VEN-107', 'VEN-108', 'VEN-101', 'VEN-103']);
    await a.evaluate(() => { window.App.bulkVendorReviewed(); }); await a.locator('#modalBox.open').waitFor();
    const m = await a.locator('#modalBox').innerText();
    assert.match(m, /Left out:[\s\S]*Microsoft 365[\s\S]*large provider/); assert.match(m, /Stationery Overdue Co[\s\S]*Low risk/);
    await confirmBtn(a);
    await until(() => rows(robot)['VEN-101'].ReviewStatus === 'Reviewed' && rows(robot)['VEN-103'].LastReviewed !== snap['VEN-103'].LastReviewed);
    for (const id of ['VEN-107', 'VEN-108', 'VEN-102', 'VEN-104', 'VEN-105', 'VEN-106']) assert.deepEqual(changedFields(snap, rows(robot), id), [], id + ' is unchanged');
    assert.equal(robot.items('Vendors').length, Object.keys(snap).length, 'nothing deleted');
    // all selected are blocked: it says so and saves nothing
    await until(() => audit(robot).filter((l) => l.a === 'Supplier reviewed').length >= 2); await until(() => false, 1500);
    const w1 = robot.T.writes.length;
    await choose(a, ['VEN-107', 'VEN-108']);
    await a.evaluate(() => { window.App.bulkVendorReviewed(); }); assert.equal(await a.locator('#modalBox.open').count(), 0);
    assert.deepEqual(robot.T.writes.slice(w1), []);
    assert.deepEqual(a._errors, []);
    await robot.close();
  });
  test('a refused save: an allowed supplier behaves as in the shipped build, and a blocked one never tries to save', async (t) => {
    if (!oldBase['before-1.312.5']) return t.skip('git cannot find ' + OLD['before-1.312.5'] + ' here');
    const outcome = async (build) => {
      const { robot, a } = await tenant(build);
      const snap = rows(robot); const lid = robot.list('Vendors').id; const real = robot.T.route; let tries = 0;
      robot.T.route = (m, u, b) => { if ((m === 'PATCH' || m === 'POST') && u.includes('/lists/' + lid + '/items')) { tries++; const e = new Error('503'); e.status = 503; throw e; } return real(m, u, b); };
      await a.evaluate(() => { window.App.markVendorReviewed('VEN-101'); }); await a.locator('#modalBox.open').waitFor(); await confirmBtn(a);
      await until(() => false, 6000);
      const r = { sharepointChanged: diffRows(snap, rows(robot)), tries: tries > 0 };
      const t0 = tries; await a.evaluate(() => { window.App.markVendorReviewed('VEN-107'); }); await until(() => false, 600);
      robot.T.route = real; await robot.close(); return Object.assign(r, { blockedTries: tries - t0 });
    };
    const was = await outcome(oldBase['before-1.312.5']), now = await outcome(nowBuild);
    assert.deepEqual(now.sharepointChanged, []); assert.deepEqual(now.sharepointChanged, was.sharepointChanged); assert.equal(now.tries, was.tries);
    assert.equal(now.blockedTries, 0, 'a large provider never tries to save');
  });
  test('two windows: a stale window marking a supplier reviewed cannot overwrite the other window\'s change', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 2 });
    const [a, b] = robot.pages; await openReady(robot, a); await seedFromDemo(a);
    await mineGuardLike(a); await until(() => robot.items('Vendors').length >= 15);
    await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    await openReady(robot, b); await until(() => false, 1500); await closeModal(b);
    await a.evaluate(() => window.App.go('vendors')); await b.evaluate(() => window.App.go('vendors'));
    await a.evaluate(async () => { const s = await window.SpStore.load(); const v = s.vendors.find((x) => x.id === 'VEN-103'); v.owner = 'Someone Else'; await window.SpStore.updateVendor(v); });
    await b.evaluate(() => { window.App.markVendorReviewed('VEN-103'); }); await b.locator('#modalBox.open').waitFor(); await confirmBtn(b);
    await until(() => false, 1500);
    assert.equal(rows(robot)['VEN-103'].Owner, 'Someone Else', 'the other window\'s change is still there');
    await robot.close();
  });
});

describe('A tenant built on the live build (1.281.1) opens in this build with every supplier unchanged', { skip: skipReason || false }, () => {
  test('opening writes nothing and changes no field; the supplier map is identical to the old build; confirming changes only Basis; going back writes nothing', async (t) => {
    if (!oldBase['1.281.1']) return t.skip('git cannot find ' + OLD['1.281.1'] + ' here');
    const old = await openRobotWindows(browser, oldBase['1.281.1'], { count: 1 });
    const [o] = old.pages; await old.open(o); await old.ready(o); await seedFromDemo(o);
    await mineGuardLike(o); await until(() => old.items('Vendors').length >= 15);
    await o.reload({ waitUntil: 'networkidle' }); await old.ready(o); await until(() => false, 1500); await closeModal(o);
    const snap = { v: rows(old), log: rows(old, 'AuditLog'), cal: rows(old, 'Calendar'), set: rows(old, 'Settings') };
    const T = old.T; await old.close();
    /* The map as the build just before this change draws it, on the same tenant. */
    let oldMap = null;
    if (oldBase['before-1.312.0']) {
      const prev = await openRobotWindows(browser, oldBase['before-1.312.0'], { count: 1, tenant: T });
      await openReady(prev, prev.pages[0]); await until(() => false, 1500);
      oldMap = await mapHtml(prev.pages[0]); await prev.close();
    }
    const mark = T.writes.length; let deletes = 0; const real = T.route; T.route = (m, u, b) => { if (m === 'DELETE') deletes++; return real(m, u, b); };
    const robot = await openRobotWindows(browser, nowBuild, { count: 1, tenant: T });
    const [a] = robot.pages; await openReady(robot, a); await until(() => false, 1500);
    assert.deepEqual(T.writes.slice(mark).filter((w) => /Vendors|AuditLog|Calendar|Settings/.test(w.list)), [], 'opening wrote to a register or the log');
    assert.equal(deletes, 0);
    assert.deepEqual(diffRows(snap.v, rows(robot)), [], 'every supplier field is unchanged');
    assert.deepEqual(diffRows(snap.cal, rows(robot, 'Calendar')), []);
    if (oldMap) assert.equal(await mapHtml(a), oldMap, 'the supplier risk map is identical to the build before this change');
    await a.evaluate(() => window.App.go('vendors')); await a.waitForSelector('#vendorSortWrap .chk-item', { state: 'attached' });
    assert.deepEqual(T.writes.slice(mark).filter((w) => /Vendors|AuditLog|Calendar|Settings/.test(w.list)), [], 'looking at the banner wrote nothing');
    // Confirm every supplier's suggestion, one by one: each change is Basis only, and no supplier moves down the map.
    const ids = Object.keys(snap.v).filter((id) => snap.v[id].Title);
    for (const id of ids) {
      const before = rows(robot);
      const sug = await a.evaluate(async (id) => { const L = window.CheckpointLib; const s = await window.SpStore.load(); const v = s.vendors.find((x) => x.id === id); const g = L.supplierKindSuggestion(v); return g && g.kind; }, id);
      if (!sug) continue;
      await a.evaluate((id) => window.App.confirmSupplierKind(id), id);
      if (sug === 'low') { await a.locator('#modalBox.open').waitFor(); await closeModal(a); assert.deepEqual(changedFields(before, rows(robot), id), [], id + ': a Low supplier needs the person\'s own reason'); continue; }
      await until(() => !!rows(robot)[id].Basis);
      const ch = changedFields(before, rows(robot), id);
      assert.ok(ch.every((c) => ['Basis', 'LastReviewed', 'NextReviewDue', 'ReviewStatus'].includes(c)), id + ' changed ' + ch);
      if (JSON.parse(rows(robot)[id].Basis).kind !== 'low') assert.deepEqual(ch, ['Basis'], id + ' kept every review and questionnaire field');
    }
    for (const id of ids) for (const k of ['Title', 'Criticality', 'QuestionnaireStatus', 'QuestionnaireAnswers', 'CertExpiryDate', 'Certifications', 'ContractInPlace', 'DpaInPlace', 'Tier', 'DataCategories']) {
      assert.equal(JSON.stringify(rows(robot)[id][k]), JSON.stringify(snap.v[id][k]), id + '.' + k);
    }
    assert.equal(Object.keys(rows(robot)).length, Object.keys(snap.v).length, 'nothing deleted');
    assert.deepEqual(a._errors, []);
    const mid = rows(robot); await robot.close();
    const back = await openRobotWindows(browser, oldBase['1.281.1'], { count: 1, tenant: T });
    const m3 = T.writes.length; await back.open(back.pages[0]); await back.ready(back.pages[0]);
    assert.deepEqual(T.writes.slice(m3).filter((w) => /Vendors/.test(w.list)), [], '1.281.1 wrote just by opening');
    assert.deepEqual(diffRows(mid, rows(back)), []);
    assert.deepEqual(back.pages[0]._errors, []);
    await back.close();
  });
});
