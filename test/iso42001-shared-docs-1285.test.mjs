// The shared management-system documents cover the AI management system
// when the ISO 42001 module is licensed, and read exactly as before when it
// is not (Checkpoint 1.285.0, ISO 42001 Clauses 6.3, 7.2 to 7.5, 8.1, 9.2,
// 9.3, 10.2 and the integrated audit and review).
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
global.window = global.window || {};
window.CHECKPOINT_CONFIG = window.CHECKPOINT_CONFIG || { scopesProvision: [] };
require('../public/checkpoint/store.js');
require('../public/checkpoint/templates.js');
const L = require('../public/checkpoint/lib.js');

const SHARED = ['internal-audit-procedure', 'management-review-procedure', 'nonconformity-corrective-action', 'competence-awareness-plan', 'communication-plan', 'document-control-procedure', 'context-interested-parties', 'operational-planning-control', 'isms-change-planning'];
const doc = (id) => window.POLICY_TEMPLATES.find((t) => t.id === id);
const withAi = (id) => doc(id).policyStatements.filter((s) => s.requiresFw === 'iso42001');

describe('shared documents carry an AI paragraph, only for ISO 42001 tenants', () => {
  test('each of the nine has exactly one, with a reason, and no fixed frequency or second person', () => {
    SHARED.forEach((id) => {
      const s = withAi(id);
      assert.equal(s.length, 1, id);
      assert.ok(s[0].because && s[0].rule && s[0].label);
      assert.ok(!/\b(you|your)\b/i.test(s[0].rule), id);
      assert.ok(!/\b(annual|annually|quarterly|monthly|every \d+)\b/i.test(s[0].rule), id);
    });
  });
  test('a tenant without ISO 42001 gets the same statements as before', () => {
    SHARED.forEach((id) => {
      const none = doc(id).policyStatements.filter((s) => L.statementApplies(s, { __fws: ['iso27001'] }));
      assert.equal(none.some((s) => s.requiresFw === 'iso42001'), false, id);
      const both = doc(id).policyStatements.filter((s) => L.statementApplies(s, { __fws: ['iso27001', 'iso42001'] }));
      assert.equal(both.filter((s) => s.requiresFw === 'iso42001').length, 1, id);
    });
  });
  test('the integrated audit and review say the two can be combined', () => {
    assert.match(withAi('internal-audit-procedure')[0].rule, /combined into one programme/);
    assert.match(withAi('management-review-procedure')[0].rule, /held together with the ISMS review/);
  });
});

describe('Annex B and C are referenced', () => {
  test('risk framework and objectives', () => {
    assert.match(doc('ai-risk-framework').policyStatements.map((s) => s.rule).join(' '), /Annex C of ISO\/IEC 42001/);
    assert.match(doc('ai-risk-framework').policyStatements.map((s) => s.rule).join(' '), /guidance in Annex B/);
    assert.match(doc('ai-objectives-metrics').policyStatements.map((s) => s.rule).join(' '), /Annex C of ISO\/IEC 42001/);
  });
});
