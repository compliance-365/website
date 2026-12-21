// 1.262.0: a tenant without Entra ID P1 has no Conditional Access policies.
// Security defaults is its free control. App (lib.js) and monitor must agree.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import lib from '../public/checkpoint/lib.js';

const require = createRequire(import.meta.url);
const monitor = require('../public/checkpoint/azure/PostureMonitor/index.js').__test;

test('the app and the monitor give the same answer', () => {
  for (const [n, sd] of [[0, true], [0, false], [0, null], [3, true], [3, false]]) for (const p1 of [true, false, null]) {
    assert.deepEqual(monitor.securityDefaultsOverride(n, sd, p1), lib.securityDefaultsOverride(n, sd, p1), n + ' ' + sd + ' ' + p1);
    assert.equal(monitor.securityDefaultsAdvice(n, sd), lib.securityDefaultsAdvice(n, sd), n + ' ' + sd);
  }
});

test('no policies and Security defaults on: MFA and legacy pass, P1-only checks are Manual', () => {
  const o = lib.securityDefaultsOverride(0, true);
  assert.equal(o['mfa-all'].result, 'pass');
  assert.equal(o['legacy'].result, 'pass');
  assert.equal(o['mfa-priv'].result, 'review');
  assert.equal(o['ca-risk'].result, 'manual');
  for (const id of ['ca-device', 'ca-sif', 'ca-tou', 'ca-cas', 'ca-insider']) {
    assert.equal(o[id].result, 'manual');
    assert.match(o[id].note, /Entra ID P1/);
  }
});

test('otherwise nothing is overridden; off with no policies adds advice', () => {
  assert.equal(lib.securityDefaultsOverride(0, false), null);
  assert.equal(lib.securityDefaultsOverride(0, null), null);
  assert.equal(lib.securityDefaultsOverride(2, true), null);
  assert.match(lib.securityDefaultsAdvice(0, false), /Turn it on/);
  assert.equal(lib.securityDefaultsAdvice(0, null), '');
  assert.equal(lib.securityDefaultsAdvice(2, false), '');
});

test('the monitor reads Security defaults only when there are no policies, and scores it', async () => {
  const calls = [];
  const g = async (p) => {
    calls.push(p);
    if (p.startsWith('/identity/conditionalAccess/policies')) return { value: [] };
    if (p.startsWith('/policies/identitySecurityDefaultsEnforcementPolicy')) return { isEnabled: true };
    const e = new Error('x'); e.status = 403; throw e;
  };
  const r = await monitor.runPostureChecks(g, async () => [], {});
  assert.equal(r.results['mfa-all'], 'pass');
  assert.equal(r.results['legacy'], 'pass');
  assert.equal(r.results['ca-device'], 'manual');
  /* 1.262.0 left ca-risk with no result on this path, which failed the
     Microsoft check before promote: every Graph check must answer. */
  const missing = monitor.SCORED_CHECK_IDS.filter((id) => !monitor.REGISTER_CHECK_IDS.includes(id) && r.results[id] === undefined);
  assert.deepEqual(missing, []);
  assert.ok(calls.some((c) => c.startsWith('/policies/identitySecurityDefaultsEnforcementPolicy')));

  const off = async (p) => (p.startsWith('/identity/conditionalAccess/policies') ? { value: [] } : p.startsWith('/policies/identity') ? { isEnabled: false } : (() => { const e = new Error('x'); e.status = 403; throw e; })());
  const r2 = await monitor.runPostureChecks(off, async () => [], {});
  assert.deepEqual(monitor.SCORED_CHECK_IDS.filter((id) => !monitor.REGISTER_CHECK_IDS.includes(id) && r2.results[id] === undefined), []);
  assert.equal(r2.results['mfa-all'], 'fail');
  assert.match(r2.notes['mfa-all'], /Turn it on/);
  assert.match(r2.notes['legacy'], /Turn it on/);
});

test('1.264.0: Security defaults still counts when the only policies are report-only or disabled', async () => {
  const reportOnly = { id: 'p1', displayName: 'MFA (test)', state: 'enabledForReportingButNotEnforced', conditions: { users: { includeUsers: ['All'] } }, grantControls: { builtInControls: ['mfa'] } };
  const off = { id: 'p2', displayName: 'Block legacy', state: 'disabled', conditions: { users: { includeUsers: ['All'] }, clientAppTypes: ['other'] }, grantControls: { builtInControls: ['block'] } };
  const calls = [];
  const g = async (p) => {
    calls.push(p);
    if (p.startsWith('/identity/conditionalAccess/policies')) return { value: [reportOnly, off] };
    if (p.startsWith('/policies/identitySecurityDefaultsEnforcementPolicy')) return { isEnabled: true };
    const e = new Error('x'); e.status = 403; throw e;
  };
  const r = await monitor.runPostureChecks(g, async () => [], {});
  assert.equal(r.results['mfa-all'], 'pass');
  assert.equal(r.results['legacy'], 'pass');
  assert.equal(r.results['ca-device'], 'manual');
  assert.ok(calls.some((c) => c.startsWith('/policies/identitySecurityDefaultsEnforcementPolicy')));
  // an On policy still wins: Security defaults is not read
  calls.length = 0;
  const on = { ...reportOnly, state: 'enabled' };
  const g2 = async (p) => { calls.push(p); if (p.startsWith('/identity/conditionalAccess/policies')) return { value: [on] }; const e = new Error('x'); e.status = 403; throw e; };
  await monitor.runPostureChecks(g2, async () => [], {});
  assert.ok(!calls.some((c) => c.startsWith('/policies/identitySecurityDefaultsEnforcementPolicy')));
});
