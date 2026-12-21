// 1.266.0 batch A: four Entra settings checks. App (lib.js) and monitor must agree.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import lib from '../public/checkpoint/lib.js';

const require = createRequire(import.meta.url);
const monitor = require('../public/checkpoint/azure/PostureMonitor/index.js').__test;

const cfg = (...pairs) => ({ authenticationMethodConfigurations: pairs.map(([id, state]) => ({ id, state })) });
const MEMBER = 'a0b1b346-4d3e-4e8b-98f8-753987be4970', LIMITED = '10dae51f-b6af-4016-8d66-8c2a99b929b3', RESTRICTED = '2af84b1e-32c8-42b7-82bc-daa82404023b';
const az = (o = {}) => ({ guestUserRoleId: LIMITED, allowInvitesFrom: 'adminsAndGuestInviters', allowUserConsentForRiskyApps: false, defaultUserRolePermissions: { permissionGrantPoliciesAssigned: [] }, ...o });
const pol = (state, locations) => ({ state, conditions: { locations } });

test('auth methods', () => {
  assert.equal(lib.authMethodsResult(cfg(['MicrosoftAuthenticator', 'enabled'], ['Sms', 'disabled'], ['Voice', 'disabled'])).result, 'pass');
  assert.equal(lib.authMethodsResult(cfg(['Fido2', 'enabled'], ['Sms', 'enabled'])).result, 'review');
  assert.match(lib.authMethodsResult(cfg(['Fido2', 'enabled'], ['Sms', 'enabled'])).note, /Sms/);
  assert.equal(lib.authMethodsResult(cfg(['Sms', 'disabled'])).result, 'review');
  assert.equal(lib.authMethodsResult(null).result, 'manual');
  assert.equal(lib.authMethodsResult({}).result, 'manual');
});

test('user consent', () => {
  assert.equal(lib.userConsentResult(az()).result, 'pass');
  const low = az({ defaultUserRolePermissions: { permissionGrantPoliciesAssigned: ['ManagePermissionGrantsForSelf.microsoft-user-default-low'] } });
  assert.equal(lib.userConsentResult(low).result, 'pass');
  const legacy = az({ defaultUserRolePermissions: { permissionGrantPoliciesAssigned: ['ManagePermissionGrantsForSelf.microsoft-user-default-legacy'] } });
  assert.equal(lib.userConsentResult(legacy).result, 'fail');
  assert.equal(lib.userConsentResult(az({ allowUserConsentForRiskyApps: true })).result, 'fail');
  assert.equal(lib.userConsentResult(null).result, 'manual');
});

test('external collaboration', () => {
  assert.equal(lib.externalCollabResult(az()).result, 'pass');
  assert.equal(lib.externalCollabResult(az({ guestUserRoleId: RESTRICTED })).result, 'pass');
  assert.equal(lib.externalCollabResult(az({ guestUserRoleId: MEMBER })).result, 'fail');
  assert.equal(lib.externalCollabResult(az({ allowInvitesFrom: 'everyone' })).result, 'review');
  assert.equal(lib.externalCollabResult(undefined).result, 'manual');
});

test('Conditional Access locations count only enforced policies', () => {
  assert.equal(lib.caLocationResult([pol('enabled', { includeLocations: ['AllTrusted'] })]).result, 'pass');
  assert.equal(lib.caLocationResult([pol('enabled', { includeLocations: ['All'], excludeLocations: ['AllTrusted'] })]).result, 'pass');
  assert.equal(lib.caLocationResult([pol('enabled', { includeLocations: ['All'] })]).result, 'review');
  assert.equal(lib.caLocationResult([pol('enabledForReportingButNotEnforced', { includeLocations: ['x'] })]).result, 'review');
  assert.equal(lib.caLocationResult([]).result, 'review');
  assert.equal(lib.caLocationResult(null).result, 'review');
});

test('the app and the monitor give the same answers', () => {
  const amCases = [cfg(['Fido2', 'enabled']), cfg(['Sms', 'enabled']), null, {}];
  for (const c of amCases) assert.deepEqual(monitor.authMethodsResult(c), lib.authMethodsResult(c));
  const azCases = [az(), az({ guestUserRoleId: MEMBER }), az({ allowInvitesFrom: 'everyone' }), az({ allowUserConsentForRiskyApps: true }), null];
  for (const c of azCases) {
    assert.deepEqual(monitor.userConsentResult(c), lib.userConsentResult(c));
    assert.deepEqual(monitor.externalCollabResult(c), lib.externalCollabResult(c));
  }
  const pCases = [[], null, [pol('enabled', { includeLocations: ['AllTrusted'] })], [pol('enabled', { includeLocations: ['All'] })]];
  for (const c of pCases) assert.deepEqual(monitor.caLocationResult(c), lib.caLocationResult(c));
});

test('the monitor reads the four settings and degrades to Manual when it cannot', async () => {
  const ok = async (url) => {
    if (url.includes('conditionalAccess/policies')) return { value: [pol('enabled', { includeLocations: ['AllTrusted'] })] };
    if (url.includes('authenticationMethodsPolicy')) return cfg(['MicrosoftAuthenticator', 'enabled']);
    if (url.includes('authorizationPolicy')) return az();
    throw new Error('x');
  };
  const r = await monitor.runPostureChecks(ok, ok, {});
  assert.equal(r.results['auth-methods'], 'pass');
  assert.equal(r.results['user-consent'], 'pass');
  assert.equal(r.results['external-collab'], 'pass');
  assert.equal(r.results['ca-location'], 'pass');
  const bad = async (url) => { if (url.includes('authorizationPolicy') || url.includes('authenticationMethodsPolicy')) throw new Error('403'); return ok(url); };
  const r2 = await monitor.runPostureChecks(bad, bad, {});
  for (const id of ['auth-methods', 'user-consent', 'external-collab']) assert.equal(r2.results[id], 'manual', id);
});
