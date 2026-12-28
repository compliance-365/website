// Checkpoint 1.287.0: fixes from reading the ISO 42001 documents as a Stage 1 auditor.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
global.window = global.window || {};
window.CHECKPOINT_CONFIG = window.CHECKPOINT_CONFIG || { scopesProvision: [] };
require('../public/checkpoint/store.js');
require('../public/checkpoint/templates.js');
const L = require('../public/checkpoint/lib.js');
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
const doc = (id) => window.POLICY_TEMPLATES.find((t) => t.id === id);
const stmt = (id, label) => doc(id).policyStatements.find((s) => s.label === label);
const full = (id) => JSON.stringify(doc(id));

describe('bought-in AI is covered, so no commitment is out of reach', () => {
  test('lifecycle and data governance each say what applies to a tool that is bought in', () => {
    const a = stmt('ai-lifecycle-policy', 'Bought-in AI systems');
    const b = stmt('ai-data-governance-policy', 'Bought-in AI systems');
    assert.match(a.rule, /bought in or used as a service/);
    assert.match(a.rule, /records what it relies on the supplier for/);
    assert.match(b.rule, /bought in/);
    assert.ok(a.because && b.because);
    assert.ok(!/\b(you|your)\b/i.test(a.rule + b.rule));
  });
});

describe('the AI documents agree with each other', () => {
  test('one manager role name, AIMS manager, in the acceptable use policy', () => {
    assert.ok(!/ISMS manager/.test(full('ai-acceptable-use-policy')));
    assert.match(full('ai-acceptable-use-policy'), /AIMS manager/);
  });
  test('trial before assessment: policy and impact assessment both exclude personal information; supplier procedure defers to acceptable use for synthetic content', () => {
    assert.match(doc('ai-policy').exceptions, /excludes decisions affecting individuals and uses no personal information/);
    assert.match(doc('ai-impact-assessment').exceptions, /uses no personal information/);
    assert.match(doc('ai-supplier-assessment-procedure').exceptions, /synthetic or public content only is allowed under the AI Acceptable Use Policy/);
  });
  test('the concerns procedure asks for what the AI incidents check measures', () => {
    assert.match(stmt('ai-concerns-incidents-procedure', 'Learning').rule, /root cause and lessons learned/);
  });
  test('objectives are communicated and risks are analysed for individuals and society', () => {
    assert.match(stmt('ai-objectives-metrics', 'Communicating objectives').rule, /communicated/);
    assert.match(stmt('ai-risk-framework', 'Analysing risks').rule, /for individuals and for society/);
  });
  test('no frequency hard-coded in the new statements', () => {
    ['ai-lifecycle-policy', 'ai-data-governance-policy', 'ai-objectives-metrics'].forEach((id) => {
      const s = doc(id).policyStatements.filter((x) => /Bought-in|Communicating/.test(x.label)).map((x) => x.rule).join(' ');
      assert.ok(!/\b(annual|annually|quarterly|monthly|every \d+)\b/i.test(s), id);
    });
  });
});

describe('Statement of Applicability reasons', () => {
  test('an included ISO 42001 control with no risk names its own standard; every other framework reads as before', () => {
    assert.match(L.soaInclusionReasons({ app: true, id: 'AI.2.2', fw: 'iso42001' }, {})[0], /AI management system \(ISO\/IEC 42001 Annex A\)/);
    assert.match(L.soaInclusionReasons({ app: true, id: 'A.5.1', fw: 'iso27001' }, {})[0], /ISO\/IEC 27002/);
    assert.match(L.soaInclusionReasons({ app: true, id: 'A.5.1' }, {})[0], /ISO\/IEC 27002/);
    assert.match(L.soaInclusionReasons({ app: true, id: 'AI.2.2', fw: 'iso42001' }, { risks: [{ id: 'R-1', status: 'Open', controls: ['AI.2.2'] }] })[0], /Risk treatment: R-1/);
  });
});

describe('wiring in the app', () => {
  test('every document hides related documents the client does not hold (1.312.2 widened this from AI documents)', () => {
    assert.match(app, /relatedDocs = window\.CheckpointLib\.filterRelatedTitles\(relatedDocs, window\.POLICY_TEMPLATES, entitledFrameworks\(\)\);/);
  });
  test('EU AI Act references carry a not-legal-advice note in the control panel and the SoA report', () => {
    assert.match(app, /var EU_AI_ACT_NOTE = 'EU AI Act references point to related work only\. They are not legal advice/);
    assert.match(app, /maps\.some\(function \(m\) \{ return \/EU AI Act\/\.test\(m\); \}\) \? '<p class="src"/);
    assert.match(app, /activeFw === 'iso42001' \? EU_AI_ACT_NOTE/);
  });
});
