// Fixes from the December 2026 internal security test of Checkpoint.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { subscriptionTenantConflicts, publicErrorMessage } from '../lambda/provision.js';
import { subscriptionBelongsTo } from '../lambda/marketplace-fulfillment.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const T1 = '11111111-1111-1111-1111-111111111111';
const T2 = '22222222-2222-2222-2222-222222222222';

test('a self-serve subscription already recorded for another tenant is refused', () => {
  const rows = [{ fields: { SubscriptionId: 'sub_a', TenantId: T1 } }, { fields: { SubscriptionId: 'sub_b', TenantId: T2 } }];
  assert.deepEqual(subscriptionTenantConflicts(rows, ['sub_a'], T1), []);
  assert.deepEqual(subscriptionTenantConflicts(rows, ['sub_a'], T1.toUpperCase()), [], 'tenant ids compare case-insensitively');
  assert.deepEqual(subscriptionTenantConflicts(rows, ['sub_a', 'sub_b'], T1), ['sub_b']);
  assert.deepEqual(subscriptionTenantConflicts(rows, ['sub_new'], T2), [], 'a first activation has no row yet');
  assert.deepEqual(subscriptionTenantConflicts([{ fields: { SubscriptionId: 'sub_c', TenantId: '' } }], ['sub_c'], T1), []);
});

test('the provision handler checks the binding before it signs anything', () => {
  const src = read('lambda/provision.js');
  const check = src.indexOf('subscriptionTenantConflicts(await rosterEntitlementRows()');
  const sign = src.indexOf('await buildSignedActivation(callerTenantId, purchase)');
  assert.ok(check > 0 && sign > check);
});

test('raw Paddle and Graph error bodies are not returned to the browser', () => {
  assert.equal(publicErrorMessage(new Error('Paddle 404: {"error":{"detail":"x"}}'), 'fallback'), 'fallback');
  assert.equal(publicErrorMessage(new Error('Graph 403: denied'), 'fallback'), 'fallback');
  assert.equal(publicErrorMessage(new Error('Subscription status is "paused" — not currently entitled.'), 'fallback'), 'Subscription status is "paused" — not currently entitled.');
  assert.equal(publicErrorMessage(null, 'fallback'), 'fallback');
});

test('a Marketplace subscription only activates in the tenant it was bought for', () => {
  assert.equal(subscriptionBelongsTo({ beneficiaryTenantId: T1 }, T1), true);
  assert.equal(subscriptionBelongsTo({ beneficiaryTenantId: T1.toUpperCase() }, T1), true);
  assert.equal(subscriptionBelongsTo({ beneficiaryTenantId: T2 }, T1), false);
  assert.equal(subscriptionBelongsTo({ beneficiaryTenantId: '' }, T1), false, 'no named tenant is refused');
});

test('the Marketplace purchase token is sent to Microsoft when resolving a new purchase', () => {
  const src = read('lambda/marketplace-fulfillment.js');
  assert.match(src, /'\/subscriptions\/resolve', \{\s*method: 'POST', token,\s*headers: \{ 'x-ms-marketplace-token': String\(body\.marketplaceToken\) \}/);
  assert.match(src, /opts\.headers \|\| \{\}/);
});

test('the monitor link-signing keys include a random value drawn at deploy time', () => {
  const bicep = read('public/checkpoint/azure/main.bicep');
  assert.match(bicep, /@secure\(\)\s*\n@description\([^\n]*\)\s*\nparam linkSecretSeed string = newGuid\(\)/);
  assert.match(bicep, /var evidenceLinkSecret = guid\(linkSecretSeed, /);
  assert.match(bicep, /var vendorLinkSecret = guid\(linkSecretSeed, /);
  const arm = JSON.parse(read('public/checkpoint/azure/azuredeploy.json'));
  assert.equal(arm.parameters.linkSecretSeed.type, 'securestring');
  assert.equal(arm.parameters.linkSecretSeed.defaultValue, '[newGuid()]');
  assert.match(arm.variables.evidenceLinkSecret, /^\[guid\(parameters\('linkSecretSeed'\), /);
  assert.match(arm.variables.vendorLinkSecret, /^\[guid\(parameters\('linkSecretSeed'\), /);
});

test('policy and document links only render for http(s) addresses', () => {
  const app = read('public/checkpoint/app.js');
  assert.match(app, /\(d\.url && isSafeUrl\(d\.url\)\s*\n\s*\? '<a href="' \+ esc\(d\.url\)/);
  assert.match(app, /\(r\.docUrl && isSafeUrl\(r\.docUrl\) \? '<a href="' \+ esc\(r\.docUrl\)/);
  assert.match(app, /\(doc\.url && isSafeUrl\(doc\.url\) \? '<p><a href="' \+ esc\(doc\.url\)/);
});
