// Checkpoint 1.312.5: three count fixes, display only, found in the 29 Dec gap check.
// 1. A "Not an incident" event is not counted or called serious on the leadership meeting.
// 2. Role courses (managers, IT administrators ...) do not pull the awareness figure down.
// 3. Readiness counts an audit as held only if it recorded a result or summary, and a management
//    review only if it recorded something. Reviews with free text from before the structured form still count.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import L from '../public/checkpoint/lib.js';

const TODAY = '2026-12-29';
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');

describe('1. ruled-out incidents on the leadership meeting', () => {
  const inc = [
    { id: 'INC-1', title: 'Ruled out', severity: 'Critical', status: 'Not an incident', detected: '2026-12-20' },
    { id: 'INC-2', title: 'Real', severity: 'Low', status: 'Closed', detected: '2026-12-21', lessonsLearned: 'x' }
  ];
  const pack = (incidents) => L.buildSecurityReviewPack({ today: TODAY, since: '2026-12-01', incidents, risks: [], actions: [], scans: [], auditLog: [], calendar: [], audits: [], reviews: [], objectives: [], vendors: [], training: [], settings: {} });
  test('the pack counts and lists only real incidents', () => {
    const p = pack(inc);
    assert.equal(p.incidents.count, 1);
    assert.deepEqual(p.incidents.since.map((n) => n.id), ['INC-2']);
  });
  test('a ruled-out Critical event is not "serious and open"', () => {
    const t = L.securityReviewStatus(pack(inc)).find((x) => x.key === 'incidents');
    assert.equal(t.rag, 'amber');
    assert.doesNotMatch(t.headline, /serious/);
    assert.equal(t.headline, '1 since last meeting');
  });
  test('a real open Critical incident is still serious', () => {
    const t = L.securityReviewStatus(pack([{ id: 'INC-3', title: 'Real', severity: 'Critical', status: 'Open', detected: '2026-12-22' }])).find((x) => x.key === 'incidents');
    assert.equal(t.rag, 'red'); assert.match(t.headline, /1 serious and open/);
  });
  test('with only ruled-out events the tile is clear', () => {
    const t = L.securityReviewStatus(pack([inc[0]])).find((x) => x.key === 'incidents');
    assert.equal(t.rag, 'green'); assert.equal(t.headline, 'None');
  });
});

describe('2. role courses and the awareness figure', () => {
  const row = (id, upn, courseId, status, due) => ({ id, upn, courseId, status, assigned: '2026-12-01', due: due || '2027-02-01' });
  const staff = [1, 2, 3, 4].map((i) => row('T' + i, 'u' + i + '@x', 'security-awareness', 'Completed'));
  const managers = [1, 2].map((i) => row('M' + i, 'u' + i + '@x', 'managers-leaders', 'Assigned', '2026-12-10'));
  test('the awareness rows leave out role courses', () => {
    assert.equal(L.awarenessTrainingRows(staff.concat(managers)).length, 4);
    assert.deepEqual(L.ROLE_TRAINING_COURSES.slice().sort(), ['ai-governance-owners', 'it-administrators', 'managers-leaders', 'privacy-requests-projects', 'suppliers-buying']);
  });
  test('4 of 4 staff trained stays 100% and passes when two managers have an overdue role course', () => {
    const r = L.trainingCheckResult(L.awarenessTrainingRows(staff.concat(managers)), TODAY);
    assert.equal(r.result, 'pass'); assert.equal(r.pct, 100);
    assert.equal(L.trainingCheckResult(staff.concat(managers), TODAY).result, 'fail', 'what it used to say');
  });
  test('only role courses assigned so far: they are kept, not reported as nothing assigned', () => {
    assert.equal(L.awarenessTrainingRows(managers).length, 2);
  });
  test('the original courses and any unknown course id are untouched', () => {
    const rows = [row('a', 'a@x', 'security-awareness', 'Completed'), row('b', 'b@x', 'privacy-awareness', 'Completed'), row('c', 'c@x', 'ai-use-oversight', 'Assigned'), row('d', 'd@x', '', 'Completed')];
    assert.equal(L.awarenessTrainingRows(rows).length, 4);
  });
  test('the posture training check uses the awareness rows', () => {
    assert.match(app, /trainingCheckResult\(window\.CheckpointLib\.awarenessTrainingRows\(S\.training\)/);
  });
  test('Clause 7.3 counts awareness only; Clause 7.2 (competence) still counts every assigned course', () => {
    const ev = (code) => L.clauseOperatingEvidence('iso27001', code, { training: staff.concat(managers), today: TODAY, scans: [], reviews: [], audits: [], risks: [], objectives: [] }, TODAY);
    assert.equal(ev('7.3').met, true);
    assert.equal(ev('7.2').met, false);
  });
});

describe('3. what counts as an audit and a review held', () => {
  const bareAudit = { id: 'AUD-1', fw: 'iso27001', status: 'Completed', completed: '2026-11-26', summary: '', results: {} };
  // 1.313.4: the road to certification counts only an audit of Clauses 4 to 10 (as Audit ready does), and a review after it.
  const goodAudit = Object.assign({}, bareAudit, { summary: 'One minor nonconformity raised.', scope: 'Clauses 4-10 (management system)' });
  const resultAudit = Object.assign({}, bareAudit, { results: { 'A.5.1': { r: 'Conforms' } }, scope: 'Clauses 4-10 (management system)' });
  const dateOnly = { id: 'MR-1', date: '2026-12-27', decisions: 'Carry on.', inputs: '', record: '' };
  const legacy = { id: 'MR-2', date: '2026-12-27', decisions: 'Carry on.', inputs: 'Reviewed risks, incidents and audit results.', record: '' };
  const structured = { id: 'MR-3', date: '2026-12-27', decisions: 'Carry on.', inputs: JSON.stringify({ riskStatus: 'Top risks reviewed' }), record: '' };
  const steps = (audits, reviews) => Object.fromEntries(L.certificationPathSteps({ today: TODAY, entitled: ['iso27001'], audits, reviews }).map((x) => [x.id, x]));

  test('a bare Completed audit is not "Internal audit completed"; one with a summary or a result is', () => {
    assert.equal(steps([bareAudit], []).audit.done, false);
    assert.equal(steps([goodAudit], []).audit.done, true);
    assert.equal(steps([resultAudit], []).audit.done, true);
  });
  test('a review with a date and decisions only is not "held"; a free-text one and a structured one are', () => {
    assert.equal(L.reviewHasSubstance(dateOnly), false);
    assert.equal(L.reviewHasSubstance(legacy), true, 'older free-text reviews still count');
    assert.equal(L.reviewHasSubstance(structured), true);
    assert.equal(L.reviewHasSubstance({ id: 'MR-4', date: '2026-12-27', decisions: 'x', inputs: '', record: JSON.stringify({ resources: 'Budget agreed' }) }), true);
    assert.equal(steps([goodAudit], [dateOnly]).review.done, false);
    assert.equal(steps([goodAudit], [legacy]).review.done, true);
    assert.equal(steps([goodAudit], [structured]).review.done, true);
  });
  test('the Stage 1 list agrees', () => {
    const note = (audits, reviews, ref) => L.mandatoryDocumentation({ today: TODAY, audits, reviews }).find((x) => x.ref === ref).note;
    assert.match(note([bareAudit], [], '9.2'), /^Document not generated; .*(audit|Audit)/);
    assert.doesNotMatch(note([bareAudit], [], '9.2'), /Internal audit completed in the last 12 months/);
    assert.match(note([goodAudit], [], '9.2'), /Internal audit completed in the last 12 months/);
    assert.match(note([], [dateOnly], '9.3'), /No management review in the last 12 months/);
    assert.match(note([], [legacy], '9.3'), /Management review with decisions in the last 12 months/);
  });
  test('the mock audit and radar do not take a bare audit or empty review as proof', () => {
    const radar = L.auditRadar({ fw: 'iso27001', today: TODAY, controls: [], risks: [], actions: [], objectives: [], reviews: [dateOnly], audits: [bareAudit], training: [], attestations: [], vendors: [], incidents: [], assets: [], calendar: [], docs: [] }, TODAY);
    assert.ok(JSON.stringify(radar).includes('mr-none'), 'a review with nothing recorded is not a management review');
  });
});
