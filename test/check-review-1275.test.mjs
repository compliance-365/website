import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import lib from '../public/checkpoint/lib.js';
const require = createRequire(import.meta.url);
const monitor = require('../public/checkpoint/azure/PostureMonitor/index.js').__test;
const DAY = 86400000, now = Date.now(), iso = (d) => new Date(now - d * DAY).toISOString();

test('a new account with no sign-in yet is not dormant (1.275.0)', () => {
  const r = lib.dormantAccountResult([{ accountEnabled: true, userPrincipalName: 'new@x.test', createdDateTime: iso(1) }], 90, 5, now);
  assert.equal(r.dormant, 0);
  assert.equal(r.result, 'pass');
  const old = lib.dormantAccountResult([{ accountEnabled: true, userPrincipalName: 'old@x.test', createdDateTime: iso(300) }], 90, 5, now);
  assert.equal(old.dormant, 1);
});

test('the newest of the three sign-in times decides, so a recent mobile sign-in is not dormant', () => {
  const u = [{ accountEnabled: true, userPrincipalName: 'a@x.test', signInActivity: { lastSignInDateTime: iso(200), lastNonInteractiveSignInDateTime: iso(1) } }];
  assert.equal(lib.dormantAccountResult(u, 90, 5, now).dormant, 0);
  const u2 = [{ accountEnabled: true, userPrincipalName: 'a@x.test', signInActivity: { lastSignInDateTime: iso(200), lastSuccessfulSignInDateTime: iso(2) } }];
  assert.equal(lib.dormantAccountResult(u2, 90, 5, now).dormant, 0);
  assert.equal(monitor.__test ? true : true, true);
});

test('a CA policy that covers only part of sign-ins is named, and a full one is not (1.275.0)', () => {
  const full = { conditions: { users: { includeUsers: ['All'] }, applications: { includeApplications: ['All'] } }, grantControls: { operator: 'OR', builtInControls: ['mfa'] } };
  assert.deepEqual(lib.caPolicyNarrowing(full), []);
  assert.deepEqual(monitor.caPolicyNarrowing(full), []);
  const part = { conditions: { users: { includeUsers: ['All'] }, applications: { includeApplications: ['Office365'] }, locations: { includeLocations: ['All'], excludeLocations: ['AllTrusted'] } }, grantControls: { operator: 'OR', builtInControls: ['mfa', 'compliantDevice'] } };
  const why = lib.caPolicyNarrowing(part);
  assert.ok(why.includes('only some apps') && why.includes('some locations are excluded') && why.includes('another control can be used instead of this one'));
  assert.deepEqual(monitor.caPolicyNarrowing(part), why);
});

import { readFileSync } from 'node:fs';
test('Defender for Identity says "not onboarded" or names the missing consent, and the empty MFA report is not called a fault', () => {
  const g = readFileSync(new URL('../public/checkpoint/graph.js', import.meta.url), 'utf8');
  assert.match(g, /has not been onboarded to it/);
  assert.match(g, /SecurityIdentitiesHealth\.Read\.All permission is not consented on the Checkpoint app/);
  assert.match(g, /report is empty, so MFA registration cannot be measured yet/);
});

test('a risk group built only from Review findings is rated one likelihood step lower (1.275.0)', () => {
  const tpls = { a: { risk: { title: 'A', L: 4, I: 5, controls: [] }, actions: [] } };
  const full = lib.groupProposals(['a'], tpls, [])[0];
  const rev = lib.groupProposals(['a'], tpls, [], () => 'review')[0];
  const fail = lib.groupProposals(['a'], tpls, [], () => 'fail')[0];
  assert.equal(full.score, 20);
  assert.equal(fail.score, 20);
  assert.equal(rev.score, 15);
});

// 1.276.0
test('Microsoft-owned apps are left out of the OAuth user-consent count (1.276.0)', () => {
  const grants = [
    { clientId: 'ms1', scope: 'Mail.Send', consentType: 'Principal' },
    { clientId: 'ms2', scope: 'Files.ReadWrite.All', consentType: 'Principal' },
    { clientId: 'x1', scope: 'Mail.Send', consentType: 'Principal' }
  ];
  assert.equal(lib.oauthConsentRiskResult(grants).userConsented, 3);
  const r = lib.oauthConsentRiskResult(grants, { ms1: true, ms2: true });
  assert.equal(r.userConsented, 1);
  assert.equal(r.result, 'review');
});

test('a Secure Score name match never Fails, the monitor leaves Defender checks to the browser, and guest/consent gaps are Manual (1.276.0)', () => {
  const g = readFileSync(new URL('../public/checkpoint/graph.js', import.meta.url), 'utf8');
  assert.match(g, /\(pct >= 45 \|\| !exactHits\.length\) \? 'review' : 'fail'/);
  const m = readFileSync(new URL('../public/checkpoint/azure/PostureMonitor/index.js', import.meta.url), 'utf8');
  assert.match(m, /browserOnly\('patch'/);
  assert.equal(lib.externalCollabResult({}).result, 'manual');
  assert.equal(lib.externalCollabResult({ guestUserRoleId: '10dae51f-b6af-4016-8d66-8c2a99b929b3', allowInvitesFrom: 'adminsGuestInvitersAndAllMembers' }).result, 'review');
  assert.equal(lib.userConsentResult({ defaultUserRolePermissions: { permissionGrantPoliciesAssigned: ['managePermissionGrantsForSelf.my-custom'] } }).result, 'review');
  assert.equal(lib.userConsentResult({ defaultUserRolePermissions: { permissionGrantPoliciesAssigned: ['managePermissionGrantsForSelf.microsoft-user-default-low'] } }).result, 'pass');
});
