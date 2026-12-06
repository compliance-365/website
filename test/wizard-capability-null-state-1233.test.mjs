// Checkpoint 1.233.0: MineGuard hit "Cannot read properties of null
// (reading 'settings')" in live 1.232.0. The setup wizard's capability
// step (runWizardCapabilityCheck) counts automatable checks before any
// state is loaded, so S is null. relevantCheckDefs() read S.settings for
// the Azure checks added in 1.206.0, threw inside CHECK_DEFS.filter, and
// left the step stuck on "Checking…" with Continue disabled.
// These tests run the real functions from app.js with S === null.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
const fn = (sig) => {
  const i = app.indexOf(sig);
  assert.ok(i >= 0, sig);
  const end = app.indexOf('\n  }\n', i);
  return app.slice(i, end + 4);
};
const source = [
  'function collectorResultsPresent(',
  'function awsResultsPresent(',
  'function githubResultsPresent(',
  'function relevantCheckDefs(',
  'function automatableCheckCount('
].map((sig) => (sig.includes('ResultsPresent(') && !sig.startsWith('function collector'))
  ? app.slice(app.indexOf(sig), app.indexOf('\n', app.indexOf(sig)))
  : fn(sig)).join('\n');

const DEFS = [
  { id: 'm365-mfa', scored: true },
  { id: 'az-defender', requiresCapability: 'azure' },
  { id: 'aws-root-mfa', requiresCapability: 'aws' },
  { id: 'gh-branch', requiresCapability: 'github' },
  { id: 'intune-1', requiresCapability: 'intune' },
  { id: 'pim-1', requiresCapability: 'pim' },
  { id: 'ai-1', requiresModule: 'ai' },
  { id: 'info-1', scored: false }
];

function run(state, cap) {
  const ctx = { S: state, CAP: cap, window: { CHECK_DEFS: DEFS } };
  vm.createContext(ctx);
  vm.runInContext(source + '\nvar __out = { defs: relevantCheckDefs().map(function (c) { return c.id; }), counts: automatableCheckCount() };', ctx);
  return ctx.__out;
}

test('the wizard capability step counts checks before any state is loaded (S is null)', () => {
  const cap = { intune: { available: true }, pim: { status: 'not-deployed' } };
  const out = run(null, cap);
  assert.deepEqual(out.defs, ['m365-mfa', 'intune-1', 'info-1']);
  assert.deepEqual(JSON.parse(JSON.stringify(out.counts)), { automatable: 2, total: 3 });
});

test('the same step still counts checks when CAP has not been probed yet', () => {
  const out = run(null, null);
  assert.deepEqual(out.defs, ['m365-mfa', 'intune-1', 'pim-1', 'info-1']);
});

test('once state is loaded, Azure and entitled modules count as before', () => {
  const state = { settings: { azureConnected: 'true' }, entitlements: { ai: true }, lastResults: { 'aws-root-mfa': 'pass' }, scans: [] };
  const out = run(state, { intune: { available: true } });
  assert.deepEqual(out.defs, ['m365-mfa', 'az-defender', 'aws-root-mfa', 'intune-1', 'pim-1', 'ai-1', 'info-1']);
});

test('a failed count never leaves the capability step stuck with Continue disabled', () => {
  const body = fn('async function runWizardCapabilityCheck(');
  const tryAt = body.indexOf('try {\n      var counts = automatableCheckCount();');
  assert.ok(tryAt > 0, 'count is wrapped in try');
  assert.ok(body.indexOf('nextBtn.disabled = false;', tryAt) > body.indexOf('catch (e)', tryAt), 'Continue is enabled after the try/catch');
});
