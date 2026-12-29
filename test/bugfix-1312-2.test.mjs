// Checkpoint 1.312.2: the single bug-fix release after the December hunt.
// 1. A management review that agrees several actions creates every one (found 28 Dec 2026).
// 2. Policy wording fixes are text-only: a document approved in 1.281.1 is not changed and not "Out of date".
// 3. Other frameworks' codes and documents are left off a new document; training counts say x of y.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import CheckpointLib from '../public/checkpoint/lib.js';

const L = CheckpointLib;
const read = (f) => readFileSync(new URL('../public/checkpoint/' + f, import.meta.url), 'utf8');

/* The statements and tokens of three policies as 1.281.1 shipped them. The out-of-date check
   (app.js docInputSnapshot) fingerprints which statements apply and the answers a document uses,
   so a wording fix must leave these three lists exactly as they were. Statements that 1.281.1 did not
   have may be added (a key the old copy never recorded is ignored), but none may be removed or
   given a new condition. */
const OLD = {
 "incident-response-plan": {
  "statements": 8,
  "conds": [
   "",
   "",
   "",
   "",
   "",
   "",
   "",
   ""
  ],
  "tokens": [
   "{{Interval:document-review}}",
   "{{regulatory}}"
  ]
 },
 "vulnerability-patch-policy": {
  "statements": 7,
  "conds": [
   "",
   "",
   "",
   "",
   "",
   "",
   ""
  ],
  "tokens": [
   "{{Interval:document-review}}",
   "{{within:patch-exploit}}",
   "{{within:remediation-critical}}",
   "{{within:remediation-high}}",
   "{{within:remediation-low}}",
   "{{within:remediation-medium}}"
  ]
 },
 "risk-management-framework": {
  "statements": 22,
  "conds": [
   "",
   "",
   "",
   "",
   "",
   "",
   "",
   "",
   "",
   "",
   "",
   "",
   "",
   "",
   "",
   "",
   "",
   "",
   "",
   "",
   "",
   ""
  ],
  "tokens": [
   "{{Interval:document-review}}",
   "{{Within:remediation-critical}}",
   "{{Within:remediation-high}}",
   "{{cadence:risk-review}}",
   "{{riskFinancial}}",
   "{{within:remediation-low}}",
   "{{within:remediation-medium}}"
  ]
 }
};

function templates() {
  const win = {};
  new Function('window', 'document', read('templates.js') + ';return window')(win, {});
  return win.POLICY_TEMPLATES;
}

describe('policy wording fixes leave approved documents alone', () => {
  const T = templates();
  for (const id of Object.keys(OLD)) {
    test(id + ': the statements 1.281.1 had are unchanged in number, order and conditions', () => {
      const t = T.find((x) => x.id === id);
      const stm = t.policyStatements || [];
      const cond = (s) => ((s.when || s.whenApplicable || s.requiresFw) ? JSON.stringify({ w: s.when, a: s.whenApplicable, f: s.requiresFw }) : '');
      OLD[id].conds.forEach((c, i) => assert.equal(cond(stm[i]), c, 'statement ' + i + ' keeps its condition'));
      assert.ok(stm.length >= OLD[id].statements, 'no statement removed');
      /* New statements are only ever added at the end and only for a framework the client holds. */
      stm.slice(OLD[id].statements).forEach((s) => assert.ok(s.requiresFw, 'a statement added since 1.281.1 applies only to a held framework'));
    });
    test(id + ': every answer or setting token it used in 1.281.1 is still used (so a stored fingerprint still compares)', () => {
      const json = JSON.stringify(T.find((x) => x.id === id));
      const now = new Set(json.match(/\{\{[^}]+\}\}/g) || []);
      OLD[id].tokens.forEach((tok) => assert.ok(now.has(tok), tok + ' still in the template'));
    });
  }
  test('the fixed lines say what Checkpoint does', () => {
    const json = JSON.stringify(T.find((x) => x.id === 'incident-response-plan'));
    assert.match(json, /notified to the relevant regulator, where one requires it/);
    const vp = JSON.stringify(T.find((x) => x.id === 'vulnerability-patch-policy'));
    assert.match(vp, /never later than the Critical timeframe/);
    const rm = JSON.stringify(T.find((x) => x.id === 'risk-management-framework'));
    assert.doesNotMatch(rm, /valid for no more than 12 months/);
    assert.doesNotMatch(rm, /3 months for a Critical risk/);
    assert.doesNotMatch(rm, /the resources needed, the due date, and how its effect will be measured/);
  });
});

describe('an approved copy made before a statement was added is not marked out of date for nothing', () => {
  const stmts = (ap) => ap.map((a, i) => ({ label: 'S' + i, requiresFw: a ? undefined : 'iso42001' }));
  const text = (arr) => arr.map((x) => (x ? 1 : 0)).join('');
  const T = [{ id: 'internal-audit-procedure', title: 'IA', policyStatements: [] }];
  const doc = { id: 1, name: 'IA.html', tplId: 'internal-audit-procedure', status: 'Approved', origin: 'template', inputs: JSON.stringify({ __applies: L.textFingerprint('11111111'), __brand: 'b' }), modified: '2026-12-01' };
  const gaps = (cur) => L.policyPracticeGaps({ docs: [doc], templates: T, calendar: [], settings: {}, today: '2027-01-04', currentInputs: { 'IA.html': cur } }).filter((g) => g.kind === 'inputs');
  test('the text without a new statement that does not apply is the old text', () => {
    const st = stmts([1, 1, 1, 1, 1, 1, 1, 1, 0]);
    st[8].label = 'AIMS audited too';
    assert.equal(L.appliesTextWithoutNewUnused('internal-audit-procedure', st, (x) => !x.requiresFw), '11111111');
    st[8].requiresFw = undefined; /* a new statement that DOES apply is kept in the text */
    assert.equal(L.appliesTextWithoutNewUnused('internal-audit-procedure', st, (x) => !x.requiresFw), null);
    assert.equal(L.appliesTextWithoutNewUnused('some-other-policy', st, () => true), null);
  });
  test('not flagged when only a new, non-applying statement was added', () => {
    assert.deepEqual(gaps({ __applies: L.textFingerprint('111111110'), __appliesAlt: L.textFingerprint('11111111'), __brand: 'b' }), []);
  });
  test('flagged when the answers really changed which statements apply', () => {
    assert.equal(gaps({ __applies: L.textFingerprint('111111100'), __appliesAlt: L.textFingerprint('11111110'), __brand: 'b' }).length, 1);
    assert.equal(gaps({ __applies: L.textFingerprint('111111111'), __brand: 'b' }).length, 1, 'a new statement that applies shows the copy as out of date');
  });
});

describe('a new document lists only the frameworks the client holds', () => {
  test('codes', () => {
    const codes = ['A.5.1', 'A.8.8', 'CPS234.13', 'A.3.5', 'AI.2.2', 'APP11.1', 'NDB.26WH', 'DISP-ISM-0043', 'ISM-1203', 'RFFR-D1', 'IS18.5.1'];
    assert.deepEqual(L.filterTemplateControls(codes, ['iso27001']), ['A.5.1', 'A.8.8']);
    assert.deepEqual(L.filterTemplateControls(codes, ['iso27001', 'iso27701', 'iso42001']), ['A.5.1', 'A.8.8', 'A.3.5', 'AI.2.2']);
    assert.deepEqual(L.filterTemplateControls(codes, ['iso27001', 'cps234', 'privacyact']), ['A.5.1', 'A.8.8', 'CPS234.13', 'APP11.1', 'NDB.26WH']);
  });
  test('related documents', () => {
    const T = templates();
    const rel = ['Information Security Policy', 'Privacy Policy', 'AI Acceptable Use Policy', 'A Document Nobody Has'];
    const out = L.filterRelatedTitles(rel, T, ['iso27001']);
    assert.ok(out.includes('Information Security Policy'));
    assert.ok(!out.includes('Privacy Policy') && !out.includes('AI Acceptable Use Policy'));
    assert.ok(out.includes('A Document Nobody Has'), 'a title that is no template is left as written');
    assert.ok(L.filterRelatedTitles(rel, T, ['iso27001', 'iso42001']).includes('AI Acceptable Use Policy'));
  });
});

describe('Stage 1 list: training', () => {
  const run = (training) => L.mandatoryDocumentation({ today: '2027-01-04', training }).find((x) => x.ref === '7.2');
  const rows = (...st) => st.map((s, i) => ({ id: 'TRN-' + i, status: s }));
  test('one of three is partly in place', () => {
    const r = run(rows('Completed', 'Assigned', 'Assigned'));
    assert.equal(r.status, 'partial'); assert.match(r.note, /1 of 3/);
  });
  test('everyone finished is in place; exempt people are not counted', () => {
    assert.equal(run(rows('Completed', 'Completed', 'Exempt')).status, 'done');
    assert.equal(run(rows('Assigned')).status, 'partial');
    assert.equal(run([]).status, 'missing');
  });
});

describe('in the code', () => {
  const app = read('app.js'), lib = read('lib.js'), cl = read('changelog.js');
  test('a management review action is "already made" only when the wording matches too', () => {
    assert.match(app, /have\.src === src && String\(have\.title \|\| ''\)\.trim\(\) === String\(p\.title \|\| ''\)\.trim\(\)/);
  });
  test('objectives report has a C I A column; audit pack cites 9.3.2 d', () => {
    assert.match(app, /<th title="Confidentiality, integrity, availability">C I A<\/th>/);
    assert.match(lib, /next management review \(Clause 9\.3\.2 d\)/);
  });
  test('version and changelog agree', () => {
    /* 1.312.4: later releases move VERSION on, so check it matches the newest changelog entry and that 1.312.2 is still in the log */
    assert.match(cl, new RegExp("version: '" + read('VERSION').trim().replace(/\./g, '\\.') + "'"));
    assert.match(cl, /version: '1\.312\.2'/);
  });
});
