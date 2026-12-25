// Owner console 1.1.1: Sync keeps only scores, counts, percentages, dates and the console's own wording.
// Before this, the row it saved for each synced client also held the client's scope statement, the scope of
// their next internal audit and the headlines of up to three audit findings (25 Dec 2026). The published
// wording says the console keeps "only scores, counts and key dates", so this test puts a marker in every
// piece of client wording the snapshot builder accepts and checks none reaches what the console keeps.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
global.window = global.window || {};
const Lib = require('../public/checkpoint/lib.js');
const owner = readFileSync(new URL('../public/owner/owner.js', import.meta.url), 'utf8');

const start = owner.indexOf('  function partnerSafeProgress(p) {');
const end = owner.indexOf('  function mapPartnerClient(i) {');
assert.ok(start > 0 && end > start, 'partnerSafeProgress() not found in owner.js');
const safe = new Function(owner.slice(start, end) + '\nreturn partnerSafeProgress;')();

const M = ['SCOPE-MARKER-Acme-secret-scope', 'AUDITSCOPE-MARKER-Payroll', 'FINDING-MARKER-Two-leavers', 'OBJ-MARKER-title', 'ACTION-MARKER-title', 'ASSET-MARKER-name', 'RISK-MARKER-title', 'DOC-MARKER-name', 'NOTES-MARKER-private'];

function snapshot() {
  const audit = Lib.auditDeliverySummary({
    today: '2026-12-25',
    audits: [{ id: 'IA-002', status: 'Planned', planned: '2027-01-15', scope: M[1] + ' '.repeat(1) + 'x'.repeat(200), notes: M[8] },
      { id: 'IA-001', status: 'Completed', completed: '2026-03-01', results: { a: { r: 'Major' }, b: { r: 'Minor' } }, notes: M[8] }],
    lineCounts: { 'IA-002': { total: 40, assessed: 12 } },
    radarItems: [{ id: 'r1', sev: 'Major', ref: 'A.5.15', title: M[2], detail: M[8] }, { id: 'r2', sev: 'Minor', ref: '9.3', title: M[2] + '2' }],
    radarSeen: {}, actions: [{ src: 'Internal audit IA-001', type: 'Non-conformity (Major)', status: 'Open', due: '2026-09-01', title: M[4] }],
    evidenceRequests: {}, invites: {}
  });
  return Lib.buildProgressSnapshot({
    today: '2026-12-25',
    pathSteps: [{ label: 'Approve your scope', phase: 'Foundations', done: true }, { label: 'Run a scan', phase: 'Foundations', done: false }],
    clausesByFw: { iso27001: [{ status: 'Implemented', met: 3, total: 3 }, { status: 'Not started', met: 0, total: 2 }] },
    controlsByFw: { iso27001: [{ app: true, st: 'Implemented' }, { app: true, st: 'Not started' }] },
    docs: [{ status: 'Approved' }, { status: 'Draft', name: M[7] }],
    assets: { total: 12, noOwner: 2, name: M[5] },
    risks: [{ status: 'Open', title: M[6] }, { status: 'Closed' }],
    actions: [{ status: 'Open', due: '2026-01-01', title: M[4] }],
    scopeStatement: M[0],
    delivery: {
      plan: { week: 4, behind: 1, readyBy: '2027-02-01', target: '2027-02-01', atRisk: false, milestonesLate: ['Scope approved'] },
      bookings: { stage1: '2027-02-10' }, certs: { iso27001: { issued: '2025-01-01', expires: '2028-01-01', nextAudit: 'Surveillance 1', nextDue: '2026-12-01', booked: true } },
      objectives: [{ status: 'At risk', title: M[3] }, { status: 'On track', title: M[3] }], ownersOverdue: 2, lastActivity: '2026-12-24', aiUse: 'tools',
      stage1Ready: true, stage2Ready: false, auditorOverdue: 0,
      health: { score: 80, band: 'good', factors: [{ label: '2 overdue actions', points: 5 }] },
      audit, essentials: { pct: 40, assessed: 4, cells: 10, gaps: 3, reviewsDue: 1, domains: [{ id: 'gov', pct: 50 }] }
    }
  });
}

describe('partnerSafeProgress()', () => {
  test('the snapshot builder really does carry client wording (so the test below means something)', () => {
    const raw = JSON.stringify(snapshot());
    assert.ok(raw.includes(M[0]), 'scope statement is in the raw snapshot');
    assert.ok(raw.includes(M[1]), 'audit scope is in the raw snapshot');
    assert.ok(raw.includes(M[2]), 'finding headline is in the raw snapshot');
  });
  test('no client wording survives', () => {
    const kept = JSON.stringify(safe(JSON.parse(JSON.stringify(snapshot()))));
    for (const m of M) assert.ok(!kept.includes(m), m + ' was kept');
    assert.ok(!/Payroll|leavers|Acme/i.test(kept));
  });
  test('scores, counts, percentages, dates and the console\'s own wording are all kept', () => {
    const raw = snapshot(), kept = safe(JSON.parse(JSON.stringify(raw)));
    assert.deepEqual(kept.path, raw.path);
    assert.deepEqual(kept.clauses, raw.clauses);
    assert.deepEqual(kept.annexA, raw.annexA);
    assert.deepEqual(kept.docs, raw.docs);
    assert.deepEqual(kept.registers, raw.registers);
    assert.deepEqual(kept.delivery.plan, raw.delivery.plan);
    assert.deepEqual(kept.delivery.bookings, raw.delivery.bookings);
    assert.deepEqual(kept.delivery.certs, raw.delivery.certs);
    assert.deepEqual(kept.delivery.objectives, raw.delivery.objectives);
    assert.deepEqual(kept.delivery.health, raw.delivery.health);
    assert.deepEqual(kept.delivery.essentials, raw.delivery.essentials);
    for (const k of ['ownersOverdue', 'lastActivity', 'aiUse', 'stage1Ready', 'stage2Ready', 'auditorOverdue']) assert.equal(kept.delivery[k], raw.delivery[k], k);
    const { top, ...radarRaw } = raw.delivery.audit.radar;
    assert.ok(top && top.length, 'the raw radar carries headlines');
    assert.deepEqual(kept.delivery.audit.radar, radarRaw);
    assert.deepEqual(kept.delivery.audit.findings, raw.delivery.audit.findings);
    assert.deepEqual(kept.delivery.audit.last, raw.delivery.audit.last);
    const { scope, ...nextKept } = kept.delivery.audit.next;
    assert.equal(scope, undefined);
    const { scope: _s, ...nextRaw } = raw.delivery.audit.next;
    assert.deepEqual(nextKept, nextRaw);
  });
  test('a scope statement is reduced to written or not written, and the finding headlines go but the counts stay', () => {
    const kept = safe(JSON.parse(JSON.stringify(snapshot())));
    assert.deepEqual(kept.scope, { written: true });
    assert.equal(kept.delivery.audit.radar.major, 1);
    assert.equal(kept.delivery.audit.radar.top, undefined);
    assert.deepEqual(safe(Lib.buildProgressSnapshot({ today: '2026-12-25', pathSteps: [] })).scope, { written: false });
  });
  test('a row saved before this change loses its wording when it is read, and reading twice changes nothing', () => {
    const old = JSON.parse(JSON.stringify(snapshot()));
    const once = safe(old), twice = safe(JSON.parse(JSON.stringify(once)));
    assert.deepEqual(twice, once);
    assert.deepEqual(twice.scope, { written: true });
  });
  test('the attention note no longer carries a headline, only the count', () => {
    const kept = safe(JSON.parse(JSON.stringify(snapshot())));
    const flags = Lib.clientAttentionFlags({ name: 'X', modules: ['iso27001'], progress: kept, progressHistory: [], lastSynced: '2026-12-25' }, '2026-12-25');
    const radar = flags.find((f) => f.key === 'radar-major');
    assert.ok(radar, 'the radar flag still shows');
    assert.match(radar.text, /1 major issue/);
    assert.doesNotMatch(radar.text, /e\.g\./);
  });
  test('nothing else is dropped or broken for a client with no delivery section, or no snapshot at all', () => {
    assert.equal(safe(null), null);
    const bare = safe({ v: 1, path: { done: 1, total: 4, next: null, phases: [] }, clauses: {}, annexA: {} });
    assert.equal(bare.delivery, null);
    assert.equal(bare.path.done, 1);
  });
});

describe('what the console shows and saves', () => {
  test('Sync and reading a roster row both go through the filter', () => {
    assert.match(owner, /progress: partnerSafeProgress\(window\.CheckpointLib\.parseProgressSnapshot\(f\.Progress\)\)/);
    assert.match(owner, /c\.progress = partnerSafeProgress\(summary\.progress\)/);
  });
  test('the client drawer and the internal audits table no longer show the wording', () => {
    assert.doesNotMatch(owner, /p\.scope\.statement/);
    assert.doesNotMatch(owner, /esc\(nx\.scope\)/);
    assert.match(owner, /Open the client\\'s Checkpoint to read it/);
  });
});
