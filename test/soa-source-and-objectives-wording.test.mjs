// Framework proof run (23 Dec 2026): three corrections found by running a made-up client through each framework.
// 1. A control from another framework said it was adopted "as good practice (ISO/IEC 27002)". Only ISO 27001 says that.
// 2. The ISO 27001 objectives document did not tie objectives to confidentiality, integrity and availability.
// 3. ISM controls ASD withdrew showed in the SoA as ordinary in-scope rows.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
global.window = global.window || {};
window.CHECKPOINT_CONFIG = { scopesProvision: [] };
require('../public/checkpoint/store.js');
require('../public/checkpoint/templates.js');
const L = require('../public/checkpoint/lib.js');
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');

describe('the baseline reason names the right source', () => {
  const reason = (fw) => L.soaInclusionReasons({ fw, id: 'X.1', app: true }, {}).join('; ');
  test('ISO 27001 keeps its wording exactly', () => {
    assert.equal(reason('iso27001'), 'Baseline: adopted as good practice (ISO/IEC 27002) — no specific risk or requirement recorded yet');
    assert.equal(L.soaInclusionReasons({ id: 'A.5.1', app: true }, {}).join('; '), 'Baseline: adopted as good practice (ISO/IEC 27002) — no specific risk or requirement recorded yet');
  });
  test('every other framework names its own source, never ISO/IEC 27002', () => {
    ['essential8', 'soc2', 'is18', 'dispirap', 'rffr', 'nistcsf', 'cps234', 'privacyact'].forEach((fw) => {
      const r = reason(fw);
      assert.doesNotMatch(r, /27002/, fw);
      assert.match(r, /^Baseline: adopted as part of .+ — no specific risk or requirement recorded yet$/, fw);
    });
    assert.match(reason('essential8'), /Essential Eight maturity model/);
  });
  test('ISO 42001 and ISO 27701 wording is untouched', () => {
    assert.match(reason('iso42001'), /ISO\/IEC 42001 Annex A/);
    assert.match(L.soaInclusionReasons({ fw: 'iso27701', id: 'A.1.2.1', app: true }, {}).join(''), /PII role/);
  });
  test('a risk or obligation still leads when there is one', () => {
    const r = L.soaInclusionReasons({ fw: 'soc2', id: 'CC6.1', app: true }, { risks: [{ id: 'R-1', status: 'Open', controls: ['CC6.1'] }] });
    assert.match(r[0], /^Risk treatment: R-1/);
  });
});

describe('ISO 27001 objectives document ties objectives to confidentiality, integrity and availability', () => {
  const t = window.POLICY_TEMPLATES.find((x) => x.id === 'infosec-objectives-metrics');
  const stmt = (t.policyStatements || []).find((s) => s.label === 'Tied to confidentiality, integrity, availability');
  test('the statement is there, short-labelled, and plain', () => {
    assert.ok(stmt);
    assert.ok(stmt.label.split(/\s+/).length <= 6);
    assert.match(stmt.rule, /confidentiality, integrity and availability/);
    assert.doesNotMatch(stmt.rule, /\b(annual|annually|quarterly|monthly|weekly)\b/i);
    assert.ok(stmt.because);
  });
  test('an ISO 27001 tenant sees it and an AI tenant\'s objectives document does not change', () => {
    assert.ok(L.statementApplies(stmt, { __fws: ['iso27001'] }));
    const ai = window.POLICY_TEMPLATES.find((x) => x.id === 'ai-objectives-metrics');
    assert.ok(!(ai.policyStatements || []).some((s) => s.label === stmt.label));
  });
});

describe('withdrawn ISM controls are labelled wherever the SoA lists them', () => {
  test('the SoA report and the controls export carry the note', () => {
    assert.match(app, /function ismWithdrawnNote\(c\)/);
    assert.match(app, /Withdrawn from the ISM; kept for the record and not assessed/);
    assert.equal((app.match(/ismWithdrawnNote\(c\)/g) || []).length >= 4, true);
  });
});
