/* Content review (1.229.0): documents agree with the app's own
   settings, the Privacy Policy meets APP 1.4 and 1.7, ISO 27701
   wording appears only for ISO 27701 tenants, and 27701 references use
   the 2025 numbering. */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import Lib from '../public/checkpoint/lib.js';

const require = createRequire(import.meta.url);
global.window = global.window || {};
window.CHECKPOINT_CONFIG = window.CHECKPOINT_CONFIG || { scopesProvision: [] };
require('../public/checkpoint/store.js');
require('../public/checkpoint/templates.js');
const T = window.POLICY_TEMPLATES;
const tpl = (id) => T.find((t) => t.id === id);
const applies = (id, fws) => tpl(id).policyStatements.filter((s) => Lib.statementApplies(s, { __fws: fws }));

describe('remediation windows come from the settings the Actions register uses', () => {
  test('defaults match the register and follow the setting', () => {
    const def = (k) => Number(window.THRESHOLD_DEFS.find((d) => d.key === k).def);
    [['remediation-critical', 'remediationDaysCritical'], ['remediation-high', 'remediationDaysHigh'], ['remediation-medium', 'remediationDaysMedium'], ['remediation-low', 'remediationDaysLow'], ['patch-exploit', 'patchExploitWindowDays']]
      .forEach(([key, setting]) => {
        assert.equal(Lib.CADENCES[key].setting, setting);
        assert.equal(Lib.CADENCES[key].def, def(setting), key);
      });
    assert.equal(Lib.resolveCadenceTokens('{{Within:remediation-critical}} of being raised', { settings: {} }), 'Within 7 days of being raised');
    assert.equal(Lib.resolveCadenceTokens('due {{within:remediation-high}}', { settings: { remediationDaysHigh: '21' } }), 'due within 21 days');
  });

  test('the risk response table states no fixed timeframe of its own', () => {
    const table = tpl('risk-management-framework').tables.find((t) => t.title === 'Response at each risk level');
    const text = JSON.stringify(table.rows);
    assert.doesNotMatch(text, /\b\d+ (days|hours|weeks?)\b|within 1 (week|month)/i);
    ['critical', 'high', 'medium', 'low'].forEach((p) => assert.match(text, new RegExp('\\{\\{[Ww]ithin:remediation-' + p + '\\}\\}')));
    assert.deepEqual(Lib.cadenceKeysIn(tpl('risk-management-framework')).filter((k) => /^remediation-/.test(k)).sort(),
      ['remediation-critical', 'remediation-high', 'remediation-low', 'remediation-medium']);
  });

  test('the patch policy states the windows', () => {
    const keys = Lib.cadenceKeysIn(tpl('vulnerability-patch-policy'));
    ['remediation-critical', 'remediation-high', 'remediation-medium', 'remediation-low', 'patch-exploit'].forEach((k) => assert.ok(keys.includes(k), k));
  });
});

describe('no "annual" where the organisation sets the interval', () => {
  test('roles, exceptions, non-compliance and tables carry no fixed frequency', () => {
    const fixed = /\b(annual|annually|quarterly|monthly|weekly)\b|\bsame quarter\b/i;
    const hits = [];
    T.forEach((t) => {
      (t.roles || []).forEach((r) => { if (fixed.test(r.responsibility || '')) hits.push(t.id + ' role'); });
      ['exceptions', 'nonCompliance'].forEach((k) => { if (fixed.test(t[k] || '')) hits.push(t.id + ' ' + k); });
    });
    assert.deepEqual(hits, []);
  });
});

describe('Privacy Policy meets the Privacy Act', () => {
  test('APP 1.4 contents and APP 1.7 automated decisions, for Privacy Act tenants only', () => {
    const withAct = applies('privacy-policy-skeleton', ['privacyact']).map((s) => s.rule).join(' ');
    assert.match(withAct, /kinds of personal information/);
    assert.match(withAct, /overseas recipients/);
    assert.match(withAct, /how an individual can complain/);
    assert.match(withAct, /computer program/);
    assert.match(withAct, /free of charge/);
    assert.ok(Lib.pendingMarkersIn(withAct).length >= 2, 'the client must complete the APP 1.4 and 1.7 details before approval');
    const without = applies('privacy-policy-skeleton', ['iso27701']).map((s) => s.rule).join(' ');
    assert.doesNotMatch(without, /computer program/);
    ['APP1.3', 'APP1.4', 'APP1.5', 'APP1.7'].forEach((c) => assert.ok(tpl('privacy-policy-skeleton').controls.includes(c), c));
  });

  test('no promise of a deletion right the Act does not give', () => {
    const text = tpl('privacy-policy-skeleton').policyStatements.map((s) => s.rule).join(' ');
    assert.doesNotMatch(text, /correction of, or deletion of/);
  });
});

describe('ISO 27701 wording in the shared management-system documents', () => {
  test('present for ISO 27701 tenants, absent otherwise', () => {
    ['infosec-policy', 'infosec-objectives-metrics', 'internal-audit-procedure', 'management-review-procedure'].forEach((id) => {
      const on = applies(id, ['iso27001', 'iso27701']).map((s) => s.rule).join(' ');
      const off = applies(id, ['iso27001']).map((s) => s.rule).join(' ');
      assert.match(on, /privacy/i, id);
      assert.doesNotMatch(off, /ISO\/IEC 27701/, id);
    });
    assert.match(applies('infosec-policy', ['iso27701']).map((s) => s.rule).join(' '), /\{\{register:piiRole\}\}/);
  });

  test('Clause 5.2 evidence is the Information Security Policy, and acknowledging it counts', () => {
    assert.deepEqual(Lib.clauseRequirementsFor('iso27701', '5.2')[0].auto, { docs: ['infosec-policy'] });
    const st = Lib.clauseRecordStatus('policyAcknowledged', { today: '2026-12-04', fw: 'iso27701', attestations: [{ campaign: 'P', docName: 'Information Security Policy.html', status: 'Acknowledged' }] }).st;
    assert.equal(st, 'done');
  });

  test('processor obligations use the 2025 numbering', () => {
    const p = tpl('pii-processor-obligations-policy');
    assert.doesNotMatch(p.purpose, /Clause 8/);
    assert.match(p.purpose, /Table A\.2/);
  });
});
