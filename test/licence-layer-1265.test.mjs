// 1.265.0: Checkpoint reads the tenant's licences (subscribedSkus) so the
// wording is right: E5 is not told it "needs P1", and unlicensed features
// say so plainly. App (lib.js) and monitor must agree.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import lib from '../public/checkpoint/lib.js';

const require = createRequire(import.meta.url);
const monitor = require('../public/checkpoint/azure/PostureMonitor/index.js').__test;

const sku = (plans, units = 25) => ({ prepaidUnits: { enabled: units }, servicePlans: plans.map(n => ({ servicePlanName: n, provisioningStatus: 'Success' })) });

test('plan set: reads held plans, ignores empty SKUs, null when unreadable', () => {
  const set = lib.licencePlanSet([sku(['AAD_PREMIUM', 'INSIDER_RISK']), sku(['EXCHANGE_S'], 0)]);
  assert.equal(lib.hasLicencePlan(set, ['AAD_PREMIUM']), true);
  assert.equal(lib.hasLicencePlan(set, ['EXCHANGE_S']), false);
  assert.equal(lib.hasLicencePlan(set, ['NOPE', 'INSIDER_RISK']), true);
  assert.equal(lib.licencePlanSet(undefined), null);
  assert.equal(lib.hasLicencePlan(null, ['AAD_PREMIUM']), null);
});

test('app and monitor read licences the same way', () => {
  const skus = [sku(['AAD_PREMIUM', 'INSIDER_RISK']), sku(['X'], 0), { servicePlans: [] }];
  const a = lib.licencePlanSet(skus), b = monitor.licencePlanSet(skus);
  for (const n of ['AAD_PREMIUM', 'INSIDER_RISK', 'X', 'Y']) assert.equal(monitor.hasLicencePlan(b, [n]), lib.hasLicencePlan(a, [n]), n);
  assert.equal(monitor.licencePlanSet(null), lib.licencePlanSet(null));
});

test('a held plan whose probe failed is "Licensed, not ready"; an absent exact plan is not licensed', () => {
  const set = lib.licencePlanSet([sku(['AAD_PREMIUM'])]);
  const probe = { plans: ['AAD_PREMIUM'], plansExact: true };
  assert.equal(lib.capabilityLicenceStatus('notLicensed', set, probe), 'notReady');
  assert.equal(lib.capabilityLicenceStatus('available', set, probe), 'available');
  const other = { plans: ['INTUNE_A'], plansExact: true };
  assert.equal(lib.capabilityLicenceStatus('error', set, other), 'notLicensed');
  const loose = { plans: ['INTUNE_A'], plansExact: false };
  assert.equal(lib.capabilityLicenceStatus('error', set, loose), 'error');
  assert.equal(lib.capabilityLicenceStatus('notLicensed', null, probe), 'notLicensed');
});

test('Security defaults wording follows the licence', () => {
  assert.match(lib.securityDefaultsOverride(0, true, true)['ca-device'].note, /licensed for Conditional Access/);
  assert.doesNotMatch(lib.securityDefaultsOverride(0, true, true)['ca-device'].note, /needs Entra ID P1/);
  assert.match(lib.securityDefaultsOverride(0, true, false)['ca-device'].note, /Not licensed: Conditional Access needs Entra ID P1/);
  assert.match(lib.securityDefaultsOverride(0, true, null)['ca-device'].note, /P1/);
});

test('insider risk: not licensed is stated plainly, never a risk', () => {
  const r = lib.caInsiderRiskResult([], false);
  assert.equal(r.result, 'manual');
  assert.match(r.note, /Not licensed/);
  assert.deepEqual(monitor.caInsiderRiskResult([], false), r);
  assert.doesNotMatch(lib.caInsiderRiskResult([], true).note, /Not licensed/);
});

test('break-glass is Not checked (Manual, no risk), not Fail, when Security defaults is on and there is no MFA policy (was Review before 1.280.0)', () => {
  const r = lib.breakGlassResult([{ id: 'a' }], [], [], true);
  assert.equal(r.result, 'manual');
  assert.match(r.note, /Security defaults/);
});
