// ISO 42001 Clause 5.2 / 6.1.2 / 6.1.3 / 6.1.4 / 6.2 coverage in the AI
// documents (Checkpoint 1.284.0). The statements are our own wording; the
// test pins that each thing the clauses ask for is stated.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
global.window = global.window || {};
window.CHECKPOINT_CONFIG = window.CHECKPOINT_CONFIG || { scopesProvision: [] };
require('../public/checkpoint/store.js');
require('../public/checkpoint/templates.js');
const doc = (id) => window.POLICY_TEMPLATES.find((t) => t.id === id);
const text = (id) => doc(id).policyStatements.map((s) => s.label + ' ' + s.rule).join('\n');

describe('AI Policy states what Clause 5.2 asks for', () => {
  const t = () => text('ai-policy');
  test('objectives framework, applicable requirements, continual improvement, communication and availability', () => {
    assert.match(t(), /framework for setting the organisation’s AI objectives/);
    assert.match(t(), /legal, regulatory, contractual and other requirements/);
    assert.match(t(), /continually improving/);
    assert.match(t(), /communicated to everyone within its scope/);
    assert.match(t(), /available to interested parties/);
  });
});

describe('AI Risk Management Framework states what Clauses 6.1.2, 6.1.3, 8.2 and 8.3 ask for', () => {
  const t = () => text('ai-risk-framework');
  test('policy alignment, planned assessments, Annex A comparison, SoA, approval of plan and residual risk, verification', () => {
    assert.match(t(), /aligned with the AI policy and the AI objectives/);
    assert.match(t(), /planned intervals and whenever significant changes/);
    assert.match(t(), /compared with the controls in Annex A/);
    assert.match(t(), /Statement of Applicability/);
    assert.match(t(), /approved by the designated management, who also accept the residual AI risk/);
    assert.match(t(), /effectiveness verified/);
  });
});

describe('impact assessment and objectives', () => {
  test('impact assessment covers foreseeable misuse, context, jurisdictions and sharing results', () => {
    const t = text('ai-impact-assessment');
    assert.match(t, /foreseeable misuse/);
    assert.match(t, /technical and societal context/);
    assert.match(t, /jurisdictions/);
    assert.match(t, /made available to the interested parties/);
  });
  test('objectives record the resources they need', () => {
    assert.match(text('ai-objectives-metrics'), /what resources it needs/);
  });
  test('no fixed frequency crept into the AI documents', () => {
    ['ai-policy', 'ai-risk-framework', 'ai-impact-assessment', 'ai-objectives-metrics'].forEach((id) => {
      doc(id).policyStatements.forEach((s) => assert.ok(!/\b(annual|annually|quarterly|monthly|every \d+)\b/i.test(s.rule + ' ' + s.because), id + ': ' + s.label));
    });
  });
});
