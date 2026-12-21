// 1.267.0: a bad query is never a licence answer; held plan + rejected query stays an error.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import lib from '../public/checkpoint/lib.js';

test('a 400 for a rejected query is an error, even where a bare 400 means unlicensed', () => {
  const msg = "The query specified in the URI is not valid. Query option 'Top' is not allowed.";
  assert.equal(lib.capabilityProbeStatus(400, 'BadRequest', msg, true), 'error');
  assert.equal(lib.capabilityProbeStatus(400, '', '', true), 'notLicensed');
  assert.equal(lib.capabilityProbeStatus(400, 'AadPremiumLicenseRequired', 'invalid licence', false), 'notLicensed');
});

test('an error stays an error when the plan is held', () => {
  const set = lib.licencePlanSet([{ prepaidUnits: { enabled: 5 }, servicePlans: [{ servicePlanName: 'RECORDS_MANAGEMENT', provisioningStatus: 'Success' }] }]);
  assert.equal(lib.capabilityLicenceStatus('error', set, { plans: ['RECORDS_MANAGEMENT'] }), 'error');
});

test('the retention label calls send no $top', () => {
  const g = readFileSync(new URL('../public/checkpoint/graph.js', import.meta.url), 'utf8');
  assert.doesNotMatch(g, /retentionLabels[^'"]*\$top/);
});

test('the retention label read sends no query options (1.269.0: Microsoft rejected the $select on Matt\'s tenant, plain GET returned 200)', () => {
  const g = readFileSync(new URL('../public/checkpoint/graph.js', import.meta.url), 'utf8');
  assert.doesNotMatch(g, /retentionLabels\?/);
});

test('an HTML error page from Microsoft never reaches the screen as markup', () => {
  const g = readFileSync(new URL('../public/checkpoint/graph.js', import.meta.url), 'utf8');
  assert.match(g, /htmlBody/);
  assert.match(g, /missing a permission, or an administrator has not consented/);
});

test('the sensitivity label reads send no query options (1.269.0: the gateway answered an HTML 403 to a $select)', () => {
  const g = readFileSync(new URL('../public/checkpoint/graph.js', import.meta.url), 'utf8');
  assert.doesNotMatch(g, /informationProtection\/sensitivityLabels\?/);
});

test('a held plan whose probe was refused (401/403) tells the admin to consent the permission (1.272.0)', () => {
  const g = readFileSync(new URL('../public/checkpoint/graph.js', import.meta.url), 'utf8');
  assert.match(g, /wasRefused/);
  assert.match(g, /has not been consented yet/);
});
