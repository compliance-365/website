// 1.264.0: the insider risk check. A Conditional Access policy that reacts to
// Purview Insider Risk levels (Adaptive Protection) is the one place the
// programme becomes an enforced control Graph can show. The app (lib.js) and
// the scheduled monitor must give the same answer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import lib from '../public/checkpoint/lib.js';

const require = createRequire(import.meta.url);
const monitor = require('../public/checkpoint/azure/PostureMonitor/index.js').__test;

const policy = (state, levels, grant = { builtInControls: ['block'] }) =>
  ({ id: 'p', displayName: 'Adaptive Protection', state, conditions: { insiderRiskLevels: levels }, grantControls: grant });

const cases = [
  ['none', []],
  ['null', null],
  ['on, string flags', [policy('enabled', 'elevated')]],
  ['on, several levels', [policy('enabled', 'moderate, elevated')]],
  ['on, array form', [policy('enabled', ['elevated'])]],
  ['report-only', [policy('enabledForReportingButNotEnforced', 'elevated')]],
  ['disabled', [policy('disabled', 'elevated')]],
  ['no levels set', [policy('enabled', '')]],
  ['levels but no action', [policy('enabled', 'elevated', {})]],
  ['authentication strength', [policy('enabled', 'elevated', { builtInControls: [], authenticationStrength: { id: 'x' } })]],
  ['report-only then on', [policy('enabledForReportingButNotEnforced', 'elevated'), policy('enabled', 'minor')]]
];

test('the app and the monitor give the same answer', () => {
  for (const [name, p] of cases) assert.deepEqual(monitor.caInsiderRiskResult(p), lib.caInsiderRiskResult(p), name);
});

test('only an On policy that acts on insider risk passes', () => {
  assert.equal(lib.caInsiderRiskResult([policy('enabled', 'elevated')]).result, 'pass');
  assert.equal(lib.caInsiderRiskResult([policy('enabled', 'moderate, elevated')]).result, 'pass');
  assert.equal(lib.caInsiderRiskResult([policy('enabled', ['elevated'])]).result, 'pass');
  assert.equal(lib.caInsiderRiskResult([policy('enabled', 'elevated', { builtInControls: [], authenticationStrength: { id: 'x' } })]).result, 'pass');
});

test('report-only is Review and says so; nothing at all is Manual, never Fail or Review', () => {
  const ro = lib.caInsiderRiskResult([policy('enabledForReportingButNotEnforced', 'elevated')]);
  assert.equal(ro.result, 'review');
  assert.match(ro.note, /report-only/);
  for (const p of [[], null, [policy('disabled', 'elevated')], [policy('enabled', '')], [policy('enabled', 'elevated', {})]]) {
    const r = lib.caInsiderRiskResult(p);
    assert.equal(r.result, 'manual');
    assert.match(r.note, /insider risk/i);
  }
  assert.equal(lib.caInsiderRiskResult([policy('enabledForReportingButNotEnforced', 'elevated'), policy('enabled', 'minor')]).result, 'pass');
});

test('the monitor scores it from the policies it already reads, with no new call', async () => {
  const calls = [];
  const run = async (policies) => {
    const g = async (p) => {
      calls.push(p);
      if (p.startsWith('/identity/conditionalAccess/policies')) return { value: policies };
      const e = new Error('x'); e.status = 403; throw e;
    };
    return monitor.runPostureChecks(g, async () => [], {});
  };
  assert.equal((await run([policy('enabled', 'elevated')])).results['ca-insider'], 'pass');
  assert.equal((await run([policy('enabledForReportingButNotEnforced', 'elevated')])).results['ca-insider'], 'review');
  assert.equal((await run([{ id: 'a', state: 'enabled', conditions: { users: { includeUsers: ['All'] } }, grantControls: { builtInControls: ['mfa'] } }])).results['ca-insider'], 'manual');
  assert.ok(monitor.SCORED_CHECK_IDS.includes('ca-insider'));
  assert.ok(!calls.some((c) => /insider/i.test(c)), 'no insider-specific Graph call');
});

test('it is mapped to Annex A 8.16 and 8.12 in the app', () => {
  const src = readFileSync(new URL('../public/checkpoint/store.js', import.meta.url), 'utf8');
  assert.match(src, /id: 'ca-insider'[^\n]*scored: true/);
  assert.match(src, /'ca-insider': \['A\.8\.16', 'A\.8\.12'\]/);
});
