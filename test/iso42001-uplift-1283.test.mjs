// ISO 42001 uplift (Checkpoint 1.283.0): guidance has a path for bought-in
// tools, the new scan links are partial only, the two new documents exist,
// and the AI impact interval follows the organisation's setting.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
global.window = global.window || {};
window.CHECKPOINT_CONFIG = window.CHECKPOINT_CONFIG || { scopesProvision: [] };
require('../public/checkpoint/store.js');
require('../public/checkpoint/templates.js');

const packUrl = new URL('../checkpoint-content/iso42001.json', import.meta.url);
const have = existsSync(packUrl);
const pack = have ? JSON.parse(readFileSync(packUrl, 'utf8')) : null;
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');

describe('guidance for bought-in AI tools', { skip: !have }, () => {
  test('every control says what applies to Copilot, ChatGPT, Claude and Gemini users', () => {
    Object.keys(pack.guidance).forEach((code) => {
      assert.match(pack.guidance[code].how, /Bought-in tools \(Copilot, ChatGPT, Claude, Gemini\): /, code + ' has no bought-in path');
    });
  });
  test('controls that may not apply say so and why', () => {
    ['AI.4.5', 'AI.6.1.2', 'AI.6.1.3', 'AI.6.2.2', 'AI.6.2.3', 'AI.7.2', 'AI.7.5', 'AI.7.6', 'AI.10.4'].forEach((code) => {
      assert.match(pack.guidance[code].how, /not applicable|may not apply|usually not applicable/i, code);
    });
  });
  test('Azure examples are flagged as Azure examples', () => {
    ['AI.4.5', 'AI.6.2.5', 'AI.6.2.8'].forEach((code) => assert.match(pack.guidance[code].how, /^Examples below assume you build or host AI on Azure/, code));
  });
});

describe('new AI documents', () => {
  const docs = ['ai-concerns-incidents-procedure', 'ai-supplier-assessment-procedure'].map((id) => window.POLICY_TEMPLATES.find((t) => t.id === id));
  test('both exist, are ISO 42001 only, and name real controls', { skip: !have }, () => {
    const codes = new Set(pack.framework.controls.map((c) => c.code));
    docs.forEach((t) => {
      assert.ok(t, 'template missing');
      assert.deepEqual(t.frameworks, ['iso42001']);
      t.controls.forEach((c) => assert.ok(codes.has(c), t.id + ' names ' + c));
    });
    assert.ok(docs[0].controls.includes('AI.3.3') && docs[0].controls.includes('AI.8.4'));
    assert.ok(docs[1].controls.includes('AI.10.3'));
  });
  test('no fixed frequencies in the rules', () => {
    docs.forEach((t) => t.policyStatements.forEach((s) => assert.ok(!/\b(annual|annually|quarterly|monthly|every \d+)\b/i.test(s.rule), t.id + ': ' + s.rule)));
  });
});

describe('guidance link label', () => {
  test('ISO 42001 documentation links are not called an admin portal', () => {
    assert.match(app, /c\.fw === 'iso42001' && \/\^https:\\\/\\\/learn\\\.microsoft\\\.com\\\/\/\.test\(g\.link\) \? 'Open Microsoft reference' : 'Open admin portal'/);
  });
});
