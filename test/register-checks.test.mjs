// Tests for the register-derived posture checks — backup, bcp, supplier,
// policy, audit-review and incident-lessons — which were previously
// scored:false and could therefore never be anything but 'manual'.
//
// They score from Checkpoint's OWN registers (Calendar, Documents,
// Vendors, Audits, Incidents) rather than Microsoft Graph. That matters
// more than it sounds: unlike the Defender and Purview reads, these need
// no Graph scope and no premium licence, so they work on every tenant —
// E3, Business Premium, anything.
//
// The rule every one of them obeys, and the reason this was safe to
// turn on for existing tenants:
//
//     AN EMPTY REGISTER IS 'manual', NEVER 'fail'.
//
// Checkpoint cannot distinguish "this organisation does not test its
// backups" from "this organisation tests its backups and records it
// somewhere else". Scoring the second as a failure would be inventing a
// finding on a register an auditor reads. score() excludes 'manual'
// from its denominator, so an honest "we cannot see this" costs a
// tenant nothing.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import CheckpointLib from '../public/checkpoint/lib.js';

const { backupCheckResult, bcpCheckResult, supplierCheckResult, policyCheckResult, recurringActivityState, independentReviewResult, incidentLessonsResult } = CheckpointLib;

const TODAY = '2026-06-15';
const PAST = '2026-01-01';
const FUTURE = '2027-01-01';

const cal = (over) => Object.assign({
  id: 'CAL-1', category: 'Backup restore test', status: 'Active',
  nextDue: FUTURE, lastCompleted: PAST
}, over || {});

const doc = (over) => Object.assign({
  id: 'd1', category: 'Policies & Procedures', status: 'Approved',
  version: '1.0', owner: 'S. Okafor', nextReview: FUTURE
}, over || {});

const vendor = (over) => Object.assign({
  id: 'V-1', name: 'Acme', criticality: 'Critical',
  lastReviewed: PAST, nextReviewDue: FUTURE
}, over || {});

const audit = (over) => Object.assign({
  id: 'AUD-1', status: 'Completed', completed: PAST, summary: 'Audit held; one minor finding raised.'
}, over || {});

const incident = (over) => Object.assign({
  id: 'INC-1', status: 'Closed', severity: 'High',
  rootCause: 'Phishing', lessonsLearned: 'Rolled out phishing-resistant MFA'
}, over || {});

describe('the empty-register rule — every check degrades to manual, never fail', () => {
  test('backup', () => {
    assert.equal(backupCheckResult([], TODAY).result, 'manual');
    assert.equal(backupCheckResult(null, TODAY).result, 'manual');
  });
  test('bcp', () => {
    assert.equal(bcpCheckResult([], [], TODAY).result, 'manual');
    assert.equal(bcpCheckResult(null, null, TODAY).result, 'manual');
  });
  test('supplier', () => {
    assert.equal(supplierCheckResult([], TODAY).result, 'manual');
    assert.equal(supplierCheckResult(null, TODAY).result, 'manual');
  });
  test('policy', () => {
    assert.equal(policyCheckResult([], TODAY).result, 'manual');
    assert.equal(policyCheckResult(null, TODAY).result, 'manual');
  });
  test('audit-review', () => {
    assert.equal(independentReviewResult([], TODAY).result, 'manual');
    assert.equal(independentReviewResult(null, TODAY).result, 'manual');
  });
  test('incident-lessons', () => {
    assert.equal(incidentLessonsResult([]).result, 'manual');
    assert.equal(incidentLessonsResult(null).result, 'manual');
  });
  test('a register holding only unrelated rows is still manual for this check', () => {
    // A tenant with an access-control review scheduled but no backup
    // test has said nothing about backups.
    assert.equal(backupCheckResult([cal({ category: 'Access control review' })], TODAY).result, 'manual');
  });
});

describe('backupCheckResult() — A.8.13', () => {
  test('a completed, in-cadence restore test passes', () => {
    assert.equal(backupCheckResult([cal()], TODAY).result, 'pass');
  });
  test('an overdue restore test fails — an untested backup is not a demonstrated one', () => {
    const r = backupCheckResult([cal({ nextDue: PAST })], TODAY);
    assert.equal(r.result, 'fail');
    assert.match(r.note, /overdue/);
  });
  test('scheduled but never completed is a review, not a pass', () => {
    assert.equal(backupCheckResult([cal({ lastCompleted: '' })], TODAY).result, 'review');
  });
  test('retired calendar entries are ignored', () => {
    assert.equal(backupCheckResult([cal({ status: 'Retired', nextDue: PAST })], TODAY).result, 'manual');
  });
});

describe('bcpCheckResult() — A.5.29 / A.5.30', () => {
  const plan = (over) => doc(Object.assign({ tplId: 'bcp-dr-plan' }, over || {}));
  const test1 = (over) => cal(Object.assign({ category: 'BCP/DR test' }, over || {}));

  test('approved current plan plus a completed in-cadence test passes', () => {
    assert.equal(bcpCheckResult([test1()], [plan()], TODAY).result, 'pass');
  });

  test('an overdue failover test fails even when the plan itself is current', () => {
    // The classic finding: a beautifully maintained plan nobody has ever
    // rehearsed.
    const r = bcpCheckResult([test1({ nextDue: PAST })], [plan()], TODAY);
    assert.equal(r.result, 'fail');
    assert.match(r.note, /untested plan is the finding/);
  });

  test('a current plan with no test scheduled at all is a review', () => {
    assert.equal(bcpCheckResult([], [plan()], TODAY).result, 'review');
  });

  test('a draft plan fails — a draft plan is not an operative one', () => {
    assert.equal(bcpCheckResult([], [plan({ status: 'Draft' })], TODAY).result, 'fail');
  });

  test('an approved plan past its review date fails', () => {
    assert.equal(bcpCheckResult([test1()], [plan({ nextReview: PAST })], TODAY).result, 'fail');
  });

  test('superseded plans are ignored, so a replaced plan does not keep passing', () => {
    assert.equal(bcpCheckResult([], [plan({ status: 'Superseded' })], TODAY).result, 'manual');
  });

  test('testing current but no plan document is a review', () => {
    assert.equal(bcpCheckResult([test1()], [], TODAY).result, 'review');
  });
});

describe('supplierCheckResult() — A.5.19 / A.5.20 / A.5.22', () => {
  test('all suppliers reviewed in cadence passes', () => {
    assert.equal(supplierCheckResult([vendor(), vendor({ id: 'V-2', criticality: 'Low' })], TODAY).result, 'pass');
  });

  test('an overdue CRITICAL supplier fails', () => {
    const r = supplierCheckResult([vendor({ nextReviewDue: PAST })], TODAY);
    assert.equal(r.result, 'fail');
    assert.match(r.note, /critical\/high/i);
  });

  test('an overdue LOW-criticality supplier is only a review', () => {
    // Criticality is the point. A check that treats the stationery
    // account like the production data processor trains people to
    // ignore it.
    assert.equal(supplierCheckResult([vendor({ criticality: 'Low', nextReviewDue: PAST })], TODAY).result, 'review');
  });

  test('a never-reviewed critical supplier fails even with no due date set', () => {
    assert.equal(supplierCheckResult([vendor({ lastReviewed: '', nextReviewDue: '' })], TODAY).result, 'fail');
  });

  test('a never-reviewed low-criticality supplier is a review', () => {
    assert.equal(supplierCheckResult([vendor({ criticality: 'Low', lastReviewed: '', nextReviewDue: '' })], TODAY).result, 'review');
  });

  test('one overdue critical supplier outranks many compliant ones', () => {
    const rows = [vendor({ id: 'a' }), vendor({ id: 'b' }), vendor({ id: 'c', nextReviewDue: PAST })];
    assert.equal(supplierCheckResult(rows, TODAY).result, 'fail');
  });
});

describe('policyCheckResult() — A.5.1 / Clause 7.5', () => {
  test('approved, versioned, owned and in cadence passes when it is the information security policy', () => {
    assert.equal(policyCheckResult([doc({ tplId: 'infosec-policy' })], TODAY).result, 'pass');
  });

  // 1.276.0: one approved document that is not the information security policy is not enough for Pass.
  test('an in-date approved document that is not the information security policy is a review', () => {
    const r = policyCheckResult([doc()], TODAY);
    assert.equal(r.result, 'review');
    assert.match(r.note, /none is the information security policy itself/);
  });

  test('controlled documents but none approved fails — an unapproved policy is not issued', () => {
    const r = policyCheckResult([doc({ status: 'Draft' })], TODAY);
    assert.equal(r.result, 'fail');
    assert.match(r.note, /none approved/);
  });

  test('an approved policy past its review date fails', () => {
    assert.equal(policyCheckResult([doc({ nextReview: PAST })], TODAY).result, 'fail');
  });

  test('missing version or owner is a review — each fails Clause 7.5.2 on its face', () => {
    assert.equal(policyCheckResult([doc({ version: '' })], TODAY).result, 'review');
    assert.equal(policyCheckResult([doc({ owner: '' })], TODAY).result, 'review');
  });

  test('an approved policy with no review date at all is a review', () => {
    assert.equal(policyCheckResult([doc({ nextReview: '' })], TODAY).result, 'review');
  });

  test('uncontrolled documents do not count toward the register', () => {
    // An auto-captured evidence export is not a controlled document and
    // must not drag the policy register's numbers around.
    assert.equal(policyCheckResult([doc({ category: 'Auto-evidence', status: '' })], TODAY).result, 'manual');
  });
});

describe('independentReviewResult() — A.5.35', () => {
  test('1.309.15: a Completed audit with no result and no summary does not show an audit took place', () => {
    const r = independentReviewResult([{ id: 'AUD-1', status: 'Completed', completed: PAST, results: {} }], TODAY);
    assert.equal(r.result, 'review');
    assert.match(r.note, /none recorded a result or a summary/);
  });
  test('1.309.15: one recorded result is enough, a summary alone is enough, an empty result is not', () => {
    assert.equal(independentReviewResult([{ status: 'Completed', completed: PAST, results: { 'clause|4.1': { r: 'C' } } }], TODAY).result, 'pass');
    assert.equal(independentReviewResult([{ status: 'Completed', completed: PAST, summary: '  Audited access control.  ' }], TODAY).result, 'pass');
    assert.equal(independentReviewResult([{ status: 'Completed', completed: PAST, results: { 'clause|4.1': { note: 'x' } }, summary: '  ' }], TODAY).result, 'review');
  });
  test('1.309.15: an audit that recorded nothing is ignored when a later one recorded something', () => {
    const r = independentReviewResult([{ status: 'Completed', completed: PAST }, { status: 'Completed', completed: '2024-01-01', summary: 'ok' }], TODAY);
    assert.equal(r.result, 'fail');
  });
  test('1.309.15: the audit is never changed by being counted', () => {
    const a = { status: 'Completed', completed: PAST, results: {} };
    const before = JSON.stringify(a);
    independentReviewResult([a], TODAY);
    assert.equal(JSON.stringify(a), before);
  });
  test('a completed audit within cadence passes', () => {
    assert.equal(independentReviewResult([audit()], TODAY).result, 'pass');
  });

  test('audits scheduled but none completed is a review, not a fail', () => {
    // A plan to review is not yet a review that happened, but it is not
    // silence either — the tenant is doing something, just not done yet.
    const r = independentReviewResult([audit({ status: 'Planned', completed: '' })], TODAY);
    assert.equal(r.result, 'review');
    assert.match(r.note, /none completed/);
  });

  test('the most recent completed audit past the cadence fails', () => {
    const r = independentReviewResult([audit({ completed: '2024-01-01' })], TODAY, 365);
    assert.equal(r.result, 'fail');
    assert.match(r.note, /not current/);
  });

  test('only the MOST RECENT completed audit is judged against cadence', () => {
    const rows = [audit({ id: 'a', completed: '2024-01-01' }), audit({ id: 'b', completed: PAST })];
    assert.equal(independentReviewResult(rows, TODAY, 365).result, 'pass');
  });

  test('a custom cadence is honoured', () => {
    // PAST is 2026-01-01, TODAY is 2026-06-15 — well inside a year, but
    // outside a 60-day cadence some tenants might set for a higher-risk ISMS.
    assert.equal(independentReviewResult([audit()], TODAY, 60).result, 'fail');
  });
});

describe('incidentLessonsResult() — A.5.27 / A.5.28', () => {
  test('closed incidents with root cause and lessons learned pass', () => {
    assert.equal(incidentLessonsResult([incident()]).result, 'pass');
  });

  test('open/investigating incidents are not judged at all', () => {
    // Only a CLOSED incident should have a completed write-up — one
    // still open has not reached the point where that is expected.
    assert.equal(incidentLessonsResult([incident({ status: 'Open', rootCause: '', lessonsLearned: '' })]).result, 'manual');
  });

  test('a closed HIGH-severity incident missing the write-up fails', () => {
    const r = incidentLessonsResult([incident({ severity: 'Critical', rootCause: '', lessonsLearned: '' })]);
    assert.equal(r.result, 'fail');
    assert.match(r.note, /Critical\/High/);
  });

  test('a closed LOW-severity incident missing the write-up is only a review', () => {
    // Same criticality-based split as supplierCheckResult() — a lapsed
    // low-severity write-up is a process gap, not a control failure.
    assert.equal(incidentLessonsResult([incident({ severity: 'Low', rootCause: '', lessonsLearned: '' })]).result, 'review');
  });

  test('missing only one of root cause / lessons learned still counts as missing', () => {
    assert.equal(incidentLessonsResult([incident({ lessonsLearned: '' })]).result, 'fail');
    assert.equal(incidentLessonsResult([incident({ rootCause: '' })]).result, 'fail');
  });

  test('one incomplete Critical incident outranks many complete ones', () => {
    const rows = [incident({ id: 'a' }), incident({ id: 'b' }), incident({ id: 'c', severity: 'Critical', rootCause: '', lessonsLearned: '' })];
    assert.equal(incidentLessonsResult(rows).result, 'fail');
  });
});

describe('recurringActivityState() — the shared calendar helper', () => {
  test('returns null when nothing of that category is scheduled', () => {
    assert.equal(recurringActivityState([], 'Backup restore test', TODAY), null);
    assert.equal(recurringActivityState(null, 'Backup restore test', TODAY), null);
  });
  test('counts overdue and never-completed independently', () => {
    const st = recurringActivityState([
      cal({ id: '1', nextDue: PAST }),
      cal({ id: '2', lastCompleted: '' }),
      cal({ id: '3' })
    ], 'Backup restore test', TODAY);
    assert.equal(st.total, 3);
    assert.equal(st.overdue, 1);
    assert.equal(st.neverDone, 1);
  });
  test('a null row does not throw', () => {
    assert.equal(recurringActivityState([null, cal()], 'Backup restore test', TODAY).total, 1);
  });
});

// ---------------------------------------------------------------------
// deviceCheckinResult() — Intune check-in staleness (A.8.1).
//
// Distinct from the device COMPLIANCE percentage, and that distinction
// is the whole point: a fleet can read 100% compliant precisely because
// the non-compliant devices stopped checking in and their last-known
// state froze. A device that has not contacted Intune in weeks is not
// receiving policy, configuration or updates, and its compliance state
// is stale evidence rather than current evidence.
//
// Needs no new Graph permission — lastSyncDateTime is added to the
// managedDevices $select the device check already makes.
describe('deviceCheckinResult()', () => {
  const NOW3 = Date.parse('2026-06-15T12:00:00Z');
  const since = (n) => new Date(NOW3 - n * 86400000).toISOString();
  const dev = (over) => Object.assign({ id: 'd1', lastSyncDateTime: since(1) }, over || {});

  test('no devices is a review, not a pass — nothing to report is not evidence', () => {
    assert.equal(CheckpointLib.deviceCheckinResult([], 30, NOW3).result, 'review');
    assert.equal(CheckpointLib.deviceCheckinResult(null, 30, NOW3).result, 'review');
  });

  test('all devices checked in recently passes', () => {
    assert.equal(CheckpointLib.deviceCheckinResult([dev(), dev({ id: 'd2' })], 30, NOW3).result, 'pass');
  });

  test('a device with no sync date at all counts as never, and as stale', () => {
    // Opposite of the missing-date rule elsewhere in this file, and
    // deliberately: an incident with no creation date tells us nothing
    // about its age, but a managed device with no sync date has
    // demonstrably never reported in.
    const r = CheckpointLib.deviceCheckinResult([dev({ lastSyncDateTime: '' })], 30, NOW3);
    assert.equal(r.never, 1);
    assert.equal(r.stale, 1);
  });

  test('scoring is proportional — one stale device in a large fleet is only a review', () => {
    const fleet = Array.from({ length: 50 }, (_, n) => dev({ id: 'd' + n }));
    fleet[0] = dev({ id: 'd0', lastSyncDateTime: since(90) });
    const r = CheckpointLib.deviceCheckinResult(fleet, 30, NOW3);
    assert.equal(r.stale, 1);
    assert.equal(r.result, 'review');
  });

  test('a large proportion stale fails', () => {
    const fleet = Array.from({ length: 10 }, (_, n) => dev({ id: 'd' + n, lastSyncDateTime: since(90) }));
    assert.equal(CheckpointLib.deviceCheckinResult(fleet, 30, NOW3).result, 'fail');
  });

  test('the window is configurable', () => {
    const rows = [dev({ lastSyncDateTime: since(45) })];
    assert.equal(CheckpointLib.deviceCheckinResult(rows, 30, NOW3).stale, 1);
    assert.equal(CheckpointLib.deviceCheckinResult(rows, 60, NOW3).stale, 0);
  });

  test('a missing window falls back to 30 days', () => {
    assert.equal(CheckpointLib.deviceCheckinResult([dev({ lastSyncDateTime: since(45) })], undefined, NOW3).stale, 1);
  });
});

// ---------------------------------------------------------------------
// leaverHygieneResult() — A.5.11 / A.5.18 / A.6.5.
//
// These controls were entirely self-reported: Checkpoint has no HR feed,
// so it cannot know who left, and "show me your leaver checklist" is not
// something Graph can answer. What it CAN see is the end state of an
// offboarding — and the two halves of that state say different things,
// which is the whole design of this check.
//
// Needs no new scope and no premium licence: Directory.Read.All and
// RoleManagement.Read.Directory are already granted at sign-in, so this
// works at every licence level.
describe('leaverHygieneResult()', () => {
  const user = (over) => Object.assign({
    id: 'u1', userType: 'Member', accountEnabled: true, assignedLicenses: []
  }, over || {});

  test('no disabled accounts at all is Manual (an empty list proves nothing about leavers)', () => {
    assert.equal(CheckpointLib.leaverHygieneResult([user(), user({ id: 'u2' })], {}).result, 'manual');
  });

  test('null/empty input does not throw', () => {
    assert.equal(CheckpointLib.leaverHygieneResult(null, null).result, 'manual');
    assert.equal(CheckpointLib.leaverHygieneResult([], {}).result, 'manual');
  });

  test('a disabled account holding no licence and no role passes — that is a clean offboarding', () => {
    const r = CheckpointLib.leaverHygieneResult([user({ accountEnabled: false })], {});
    assert.equal(r.disabled, 1);
    assert.equal(r.result, 'pass');
  });

  test('a disabled account still holding a PRIVILEGED ROLE fails', () => {
    // Unambiguous: re-enabling the account restores privilege instantly,
    // and there is no legitimate retention reason for the assignment.
    const r = CheckpointLib.leaverHygieneResult(
      [user({ id: 'gone', accountEnabled: false })], { gone: true });
    assert.equal(r.privileged, 1);
    assert.equal(r.result, 'fail');
  });

  test('a disabled account still holding a LICENCE is only a review', () => {
    // Graph does not expose when an account was disabled, so a
    // deliberate 30-day retention and a two-year-old forgotten
    // offboarding are indistinguishable. Reporting either as a failure
    // would be guessing.
    const r = CheckpointLib.leaverHygieneResult(
      [user({ accountEnabled: false, assignedLicenses: [{ skuId: 'x' }] })], {});
    assert.equal(r.licensed, 1);
    assert.equal(r.result, 'review');
  });

  test('privileged outranks licensed — the worse finding wins', () => {
    const r = CheckpointLib.leaverHygieneResult(
      [user({ id: 'gone', accountEnabled: false, assignedLicenses: [{ skuId: 'x' }] })], { gone: true });
    assert.equal(r.result, 'fail');
  });

  test('guests are excluded — their lifecycle is a different control', () => {
    const r = CheckpointLib.leaverHygieneResult(
      [user({ userType: 'Guest', accountEnabled: false, assignedLicenses: [{ skuId: 'x' }] })], {});
    assert.equal(r.disabled, 0);
    assert.equal(r.result, 'manual');
  });

  test('an ENABLED account holding a privileged role is not a leaver finding', () => {
    // That is a working administrator, not an offboarding gap.
    const r = CheckpointLib.leaverHygieneResult(
      [user({ id: 'admin', accountEnabled: true, assignedLicenses: [{ skuId: 'x' }] })], { admin: true });
    assert.equal(r.privileged, 0);
    assert.equal(r.result, 'manual');
  });

  test('an empty assignedLicenses array is not counted as licensed', () => {
    assert.equal(CheckpointLib.leaverHygieneResult(
      [user({ accountEnabled: false, assignedLicenses: [] })], {}).licensed, 0);
  });

  test('a missing assignedLicenses property does not throw or count', () => {
    const u = user({ accountEnabled: false });
    delete u.assignedLicenses;
    assert.equal(CheckpointLib.leaverHygieneResult([u], {}).licensed, 0);
  });

  test('a null entry does not throw', () => {
    assert.equal(CheckpointLib.leaverHygieneResult([null, user()], {}).result, 'manual');
  });
});
