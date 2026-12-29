// Checkpoint 1.312.4: three fixed time limits the app never applied are removed from the document text.
// Text only: a document approved in 1.281.1 keeps its statements and conditions, so it is not "Out of date".
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL('../public/checkpoint/' + f, import.meta.url), 'utf8');
/* Statements, conditions and tokens of three documents as 1.281.1 shipped them. */
const OLD = {
 "competence-awareness-plan": {
  "statements": 6,
  "conds": [
   "",
   "",
   "",
   "",
   "",
   ""
  ],
  "tokens": [
   "{{Interval:document-review}}",
   "{{cadence:awareness}}"
  ]
 },
 "management-review-procedure": {
  "statements": 7,
  "conds": [
   "",
   "",
   "",
   "",
   "",
   "",
   "{\"f\":\"iso27701\"}"
  ],
  "tokens": [
   "{{Interval:document-review}}",
   "{{cadence:management-review}}"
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
describe('fixed limits removed as text only', () => {
  const T = templates();
  for (const id of Object.keys(OLD)) {
    test(id + ': statements, conditions and tokens from 1.281.1 are unchanged', () => {
      const t = T.find((x) => x.id === id);
      const stm = t.policyStatements || [];
      const cond = (s) => ((s.when || s.whenApplicable || s.requiresFw) ? JSON.stringify({ w: s.when, a: s.whenApplicable, f: s.requiresFw }) : '');
      OLD[id].conds.forEach((c, i) => assert.equal(cond(stm[i]), c, 'statement ' + i + ' keeps its condition'));
      assert.ok(stm.length >= OLD[id].statements, 'no statement removed');
      stm.slice(OLD[id].statements).forEach((s) => assert.ok(s.requiresFw, 'a statement added since 1.281.1 applies only to a held framework'));
      const now = new Set(JSON.stringify(t).match(/\{\{[^}]+\}\}/g) || []);
      OLD[id].tokens.forEach((tok) => assert.ok(now.has(tok), tok + ' still in the template'));
    });
  }
  test('the three limits are gone and the new wording is in', () => {
    const j = (id) => JSON.stringify(T.find((x) => x.id === id));
    assert.doesNotMatch(j('risk-management-framework'), /for up to 3 months/);
    assert.match(j('risk-management-framework'), /Executive sponsor only, and revisited at the next review of that risk/);
    assert.doesNotMatch(j('competence-awareness-plan'), /within two weeks of return/);
    assert.match(j('competence-awareness-plan'), /new completion date agreed and recorded/);
    assert.doesNotMatch(j('management-review-procedure'), /by no more than three months/);
    assert.match(j('management-review-procedure'), /new date and the reason are recorded/);
  });
  test('version and changelog', () => {
    /* later releases move VERSION on, so check it matches the newest changelog entry and that 1.312.4 is still in the log */
    assert.ok(read('changelog.js').includes("version: '" + read('VERSION').trim() + "'"));
    assert.match(read('changelog.js'), /version: '1\.312\.4'/);
  });
});
