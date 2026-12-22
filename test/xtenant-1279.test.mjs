import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import lib from '../public/checkpoint/lib.js';
const monitor = createRequire(import.meta.url)('../public/checkpoint/azure/PostureMonitor/index.js').__test;

const open = { target: 'AllUsers', targetType: 'user' };
const allowAll = { usersAndGroups: { accessType: 'allowed', targets: [open] }, applications: { accessType: 'allowed', targets: [{ target: 'AllApplications', targetType: 'application' }] } };
const base = { b2bCollaborationInbound: allowAll, b2bCollaborationOutbound: allowAll, b2bDirectConnectInbound: allowAll, b2bDirectConnectOutbound: allowAll };

for (const [name, impl] of [['lib', lib], ['monitor', monitor]]) {
  test(`cross-tenant access policy: ${name}`, () => {
    assert.equal(impl.crossTenantPolicyResult(null).result, 'manual');
    // Untouched Microsoft defaults are an honest Review, never a Pass.
    assert.equal(impl.crossTenantPolicyResult({ ...base, isServiceDefault: true }).result, 'review');
    // Changed, but still allows everything: Review.
    assert.equal(impl.crossTenantPolicyResult({ ...base, isServiceDefault: false }).result, 'review');
    // Changed and restricting something: Pass.
    const blocked = { ...base, isServiceDefault: false, b2bDirectConnectInbound: { usersAndGroups: { accessType: 'blocked', targets: [open] }, applications: allowAll.applications } };
    assert.equal(impl.crossTenantPolicyResult(blocked).result, 'pass');
  });
}

test('the two copies agree', () => {
  for (const p of [null, { ...base, isServiceDefault: true }, { ...base, isServiceDefault: false }]) {
    assert.deepEqual(lib.crossTenantPolicyResult(p), monitor.crossTenantPolicyResult(p));
  }
});
