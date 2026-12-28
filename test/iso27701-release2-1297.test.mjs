// ISO 27701 (Checkpoint 1.297.0): privacy wording in the shared documents,
// the processor policy gaps, and a booking gate and clause records that read
// the organisation's PII role and the privacy registers. An ISO 27001-only
// tenant sees exactly the documents and gate it saw before.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
global.window = global.window || {};
window.CHECKPOINT_CONFIG = window.CHECKPOINT_CONFIG || { scopesProvision: [] };
require('../public/checkpoint/store.js');
require('../public/checkpoint/templates.js');
require('../public/checkpoint/lib.js');
const L = window.CheckpointLib;
const T = (id) => window.POLICY_TEMPLATES.find((t) => t.id === id);
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
const stmts = (t, fws, role) => (t.policyStatements || []).filter((s) => L.statementApplies(s, { __fws: fws, orgPiiRole: role }));

const SHARED = {
  'context-interested-parties': 'Context for privacy', 'risk-management-framework': 'Risks to individuals', 'competence-awareness-plan': 'Privacy competence',
  'communication-plan': 'Privacy communication', 'document-control-procedure': 'Privacy records', 'operational-planning-control': 'Privacy processes',
  'nonconformity-corrective-action': 'Privacy nonconformities', 'isms-change-planning': 'Changes affecting privacy', 'roles-responsibilities': 'Privacy roles',
  'incident-response-plan': 'Personal information breaches', 'supplier-security-policy': 'Suppliers handling personal information',
  'data-classification-policy': 'Personal information', 'secure-development-policy': 'Privacy by design', 'bcp-dr-plan': 'Backups of personal information'
};

describe('shared documents carry privacy wording for ISO 27701 clients only', () => {
  Object.keys(SHARED).forEach((id) => {
    test(id, () => {
      const t = T(id), label = SHARED[id];
      const withPims = stmts(t, ['iso27001', 'iso27701']).map((s) => s.label);
      const without = stmts(t, ['iso27001']).map((s) => s.label);
      assert.ok(withPims.includes(label), id + ' is missing ' + label);
      assert.ok(!without.includes(label), id + ' shows the privacy statement to an ISO 27001-only client');
      const st = (t.policyStatements || []).find((s) => s.label === label);
      assert.equal(st.requiresFw, 'iso27701');
      assert.ok(st.label.split(/\s+/).length <= 6 && st.because);
    });
  });
  test('the privacy statements name no second person and no fixed interval', () => {
    Object.keys(SHARED).forEach((id) => (T(id).policyStatements || []).filter((s) => s.requiresFw === 'iso27701').forEach((s) => {
      assert.doesNotMatch(s.rule, /\b(you|your)\b/i, id);
      assert.doesNotMatch(s.rule, /\b(annual(ly)?|quarterly|monthly|every \d+|each year)\b/i, id);
    }));
  });
});

describe('the privacy-only documents', () => {
  test('the PII processor policy covers customer information, help with requests, temporary files and transmission', () => {
    const labels = stmts(T('pii-processor-obligations-policy'), ['iso27701']).map((s) => s.label);
    ['Information for customers', 'Temporary files', 'Transmission'].forEach((l) => assert.ok(labels.includes(l), l));
    assert.ok(labels.some((l) => /^Help with individuals/.test(l)));
  });
  test('the rights procedure covers identity checks, complaints and obligations; the record procedure covers minimisation objectives', () => {
    const r = stmts(T('pii-principal-rights-procedure'), ['iso27701']).map((s) => s.label);
    ['Identity checks', 'Complaints', 'Obligations to individuals'].forEach((l) => assert.ok(r.includes(l), l));
    assert.ok(stmts(T('ropa-data-handling-procedure'), ['iso27701']).some((s) => s.label === 'Minimisation objectives'));
  });
  test('the transfer policy leads with APP 8', () => {
    const first = stmts(T('international-transfer-policy'), ['iso27701'])[0];
    assert.equal(first.label, 'Basis for transfer');
    assert.ok(first.rule.indexOf('Australian Privacy Principles') < first.rule.indexOf('contract clauses'));
  });
  test('a client without ISO 42001 is not pointed at an AI document by the impact assessment process', () => {
    const pia = T('privacy-impact-assessment-process');
    const txt = stmts(pia, ['iso27701']).map((s) => s.rule).join(' ') + (pia.inPractice || []).join(' ');
    assert.doesNotMatch(txt, /AI System Impact Assessment|AI impact assessment/);
    assert.ok(stmts(pia, ['iso27701', 'iso42001']).some((s) => s.label === 'AI systems'));
    // 1.312.2: one shared filter hides related documents of any framework the client does not hold
    assert.match(app, /relatedDocs = window\.CheckpointLib\.filterRelatedTitles\(relatedDocs, window\.POLICY_TEMPLATES, entitledFrameworks\(\)\);/);
  });
});

describe('core privacy documents follow the PII role', () => {
  test('controller (or not yet said) as before; processor and both differ', () => {
    const four = ['privacy-policy-skeleton', 'ropa-data-handling-procedure', 'pii-principal-rights-procedure', 'privacy-impact-assessment-process'];
    assert.deepEqual(L.pimsCoreDocs(''), four);
    assert.deepEqual(L.pimsCoreDocs('controller'), four);
    assert.deepEqual(L.pimsCoreDocs('processor'), ['pii-processor-obligations-policy', 'ropa-data-handling-procedure']);
    assert.deepEqual(L.pimsCoreDocs('both'), four.concat(['pii-processor-obligations-policy']));
  });
  test('Clause records: a processor with its two documents approved is not told the controller documents are missing', () => {
    const s = { fw: 'iso27701', today: '2026-12-23', settings: { orgPiiRole: 'processor' }, soaByFw: { iso27701: { applicable: 10 } },
      docs: [{ tplId: 'pii-processor-obligations-policy', status: 'Approved' }, { tplId: 'ropa-data-handling-procedure', status: 'Approved' }] };
    assert.equal(L.clauseRecordStatus('pimsCore', s).st, 'done');
    assert.equal(L.clauseRecordStatus('pimsCore', Object.assign({}, s, { settings: { orgPiiRole: 'controller' } })).st, 'partial');
  });
});

describe('booking gate for ISO 27701', () => {
  const base = { fw: 'iso27701', today: '2026-12-23', docsLoaded: true, docs: [], md: [], risks: [], soa: { applicable: 5 }, audits: [], reviews: [], actions: [] };
  const labels = (r) => r.checks.map((c) => c.label);
  test('a scope that does not name personal information or the role is not enough', () => {
    const r = L.certificationBookingReadiness(Object.assign({}, base, { scopeStatement: 'The delivery of payroll software.', piiRole: 'controller' }));
    const c = r.checks.find((x) => /^PIMS scope/.test(x.label));
    assert.equal(c.ok, false);
    assert.match(c.detail, /personal information/);
  });
  test('only privacy risks count, and the record of processing and core documents are checked', () => {
    const risks = [{ id: 'R1', status: 'Open', treat: 'Treat', owner: 'A', cat: 'Cyber' }];
    const r = L.certificationBookingReadiness(Object.assign({}, base, { scopeStatement: 'Payroll software, including the processing of personal information as a PII controller.', piiRole: 'controller', risks }));
    assert.equal(r.checks.find((x) => /^Privacy risks assessed/.test(x.label)).ok, false);
    assert.equal(r.checks.find((x) => x.label === 'Record of processing activities in use').ok, false);
    assert.equal(r.checks.find((x) => x.label === 'Core privacy documents approved').ok, false);
    const ok = L.certificationBookingReadiness(Object.assign({}, base, { scopeStatement: 'Payroll software, including the processing of personal information as a PII controller.', piiRole: 'controller',
      risks: [{ id: 'R2', status: 'Open', treat: 'Treat', owner: 'A', cat: 'Privacy' }], ropa: [{ id: 'PA-1' }],
      docs: L.pimsCoreDocs('controller').map((id) => ({ tplId: id, status: 'Approved' })) }));
    assert.equal(ok.checks.find((x) => /^Privacy risks assessed/.test(x.label)).ok, true);
    assert.equal(ok.checks.find((x) => x.label === 'Record of processing activities in use').ok, true);
    assert.equal(ok.checks.find((x) => x.label === 'Core privacy documents approved').ok, true);
  });
  test('the ISO 27001 gate has none of the privacy checks and still says ISMS', () => {
    const r = L.certificationBookingReadiness({ fw: 'iso27001', today: '2026-12-23', scopeStatement: 'x', md: [], risks: [], soa: {}, audits: [], reviews: [], actions: [] });
    assert.ok(labels(r).includes('ISMS scope statement written'));
    labels(r).forEach((l) => assert.doesNotMatch(l, /privacy|Record of processing|PIMS/i));
  });
  test('the app counts a 27701 audit, and files it on the ISO 27701 Clause 9.2', () => {
    assert.match(app, /afw === fw \|\| \(fw === 'iso27701' && afw === 'iso27001'\)/);
    assert.match(app, /a\.fw === 'iso42001' \|\| a\.fw === 'iso27701' \? a\.fw : 'iso27001', '9\.2'/);
  });
});

describe('Clause 9.1 for ISO 27701 reads the privacy registers, not the Microsoft scan', () => {
  const s = (over) => Object.assign({ fw: 'iso27701', today: '2026-12-23', risks: [{ id: 'R1', status: 'Open', cat: 'Privacy', lastReviewed: '2026-12-01' }], actions: [], scans: [], objectives: [],
    ropa: [{ id: 'PA-1', title: 'Payroll', purpose: 'Pay staff', lawfulBasis: 'Contract', individuals: 'Staff', dataCategories: 'Pay', retention: '7 years', owner: 'Priya', lastReviewed: '2026-12-01' }],
    privacyRequests: [], vendors: [] }, over);
  test('no posture scan is needed when the registers are in order', () => {
    assert.equal(L.clauseRecordStatus('operating', s()).st, 'done');
  });
  test('an overdue request or a stale record of processing is reported', () => {
    const late = L.clauseRecordStatus('operating', s({ privacyRequests: [{ id: 'RQ-1', status: 'Open', due: '2026-11-01', received: '2026-10-01', type: 'Access' }] }));
    assert.equal(late.st, 'partial'); assert.match(late.note, /overdue/);
    const stale = L.clauseRecordStatus('operating', s({ ropa: [{ id: 'PA-1', title: 'Payroll', lastReviewed: '2024-01-01' }] }));
    assert.match(stale.note, /not reviewed/);
    assert.equal(L.clauseRecordStatus('operating', s({ ropa: [] })).st, 'partial');
  });
  test('ISO 27001 still reads the posture scan', () => {
    const r = L.clauseRecordStatus('operating', { fw: 'iso27001', today: '2026-12-23', risks: [{ id: 'R1', status: 'Open', lastReviewed: '2026-12-01' }], actions: [], scans: [] });
    assert.match(r.note, /posture scan/);
  });
});
