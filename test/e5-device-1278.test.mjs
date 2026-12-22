import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import lib from '../public/checkpoint/lib.js';
const monitor = createRequire(import.meta.url)('../public/checkpoint/azure/PostureMonitor/index.js').__test;

const ring = { '@odata.type': '#microsoft.graph.windowsUpdateForBusinessConfiguration', id: 'r1' };
const other = { '@odata.type': '#microsoft.graph.windows10GeneralConfiguration', id: 'c1' };

for (const [name, impl] of [['lib', lib], ['monitor', monitor]]) {
  test(`update rings: ${name}`, () => {
    assert.equal(impl.updateRingsResult(null, [], 3).result, 'manual');
    // Feature update profiles are beta-only: a failed read (null) must not break the check.
    assert.equal(impl.updateRingsResult([ring], null, 3).result, 'pass');
    assert.equal(impl.updateRingsResult([other], null, 3).result, 'review');
    assert.equal(impl.updateRingsResult([ring], [], 3).result, 'pass');
    assert.equal(impl.updateRingsResult([other], [{ id: 'f1' }], 3).result, 'pass');
    assert.equal(impl.updateRingsResult([other], [], 3).result, 'review');
    // Nothing to assess with no devices: Manual, so no risk is proposed.
    assert.equal(impl.updateRingsResult([other], [], 0).result, 'manual');
  });
  test(`enrolment restrictions: ${name}`, () => {
    const def = { '@odata.type': '#microsoft.graph.deviceEnrollmentPlatformRestrictionsConfiguration', priority: 0 };
    const custom = { '@odata.type': '#microsoft.graph.deviceEnrollmentPlatformRestrictionConfiguration', priority: 1 };
    assert.equal(impl.enrolmentResult(null, [], 3).result, 'manual');
    // Autopilot profiles are beta-only: a failed read (null) must not break the check.
    assert.equal(impl.enrolmentResult([def], null, 3).result, 'review');
    assert.equal(impl.enrolmentResult([def, custom], null, 3).result, 'pass');
    assert.equal(impl.enrolmentResult([def], [], 3).result, 'review');
    assert.equal(impl.enrolmentResult([def, custom], [], 3).result, 'pass');
    assert.equal(impl.enrolmentResult([def], [{ id: 'ap1' }], 3).result, 'pass');
    assert.equal(impl.enrolmentResult([def], [], 0).result, 'manual');
  });
}

test('the two copies of the new device checks say the same thing', () => {
  const a = [ring, { '@odata.type': 'x' }];
  assert.deepEqual(lib.updateRingsResult(a, [], 2), monitor.updateRingsResult(a, [], 2));
  assert.deepEqual(lib.enrolmentResult([{ '@odata.type': 'PlatformRestriction', priority: 2 }], [], 2), monitor.enrolmentResult([{ '@odata.type': 'PlatformRestriction', priority: 2 }], [], 2));
});

test('the new permission is requested, listed and described', async () => {
  const fs = await import('node:fs');
  const read = (p) => fs.readFileSync(new URL('../public/checkpoint/' + p, import.meta.url), 'utf8');
  for (const f of ['config.js', 'onboarding.html', 'app.js', 'azure/README.md']) assert.ok(read(f).includes('DeviceManagementServiceConfig.Read.All'), f);
  assert.ok(lib.MONITOR_APP_PERMISSIONS ? lib.MONITOR_APP_PERMISSIONS.includes('DeviceManagementServiceConfig.Read.All') : read('lib.js').includes('DeviceManagementServiceConfig.Read.All'));
});

const rules = (mfa, dur) => [
  { id: 'Enablement_EndUser_Assignment', enabledRules: mfa ? ['MultiFactorAuthentication', 'Justification'] : ['Justification'] },
  { id: 'Expiration_EndUser_Assignment', maximumDuration: dur }
];
const GA = '62e90394-69f5-4237-9190-012177145e10';
for (const [name, impl] of [['lib', lib], ['monitor', monitor]]) {
  test(`PIM role settings: ${name}`, () => {
    assert.equal(impl.pimPolicyResult(null).result, 'manual');
    assert.equal(impl.pimPolicyResult([]).result, 'manual');
    assert.equal(impl.pimPolicyResult([{ roleDefinitionId: 'not-privileged', policy: { rules: rules(true, 'PT8H') } }]).result, 'manual');
    assert.equal(impl.pimPolicyResult([{ roleDefinitionId: GA, policy: { rules: rules(true, 'PT8H') } }]).result, 'pass');
    assert.equal(impl.pimPolicyResult([{ roleDefinitionId: GA, policy: { rules: rules(false, 'PT8H') } }]).result, 'review');
    assert.equal(impl.pimPolicyResult([{ roleDefinitionId: GA, policy: { rules: rules(true, 'P1D') } }]).result, 'review');
  });
}
test('PIM permission is requested, listed and described', async () => {
  const fs = await import('node:fs');
  for (const f of ['config.js', 'onboarding.html', 'app.js', 'azure/README.md', 'lib.js']) assert.ok(fs.readFileSync(new URL('../public/checkpoint/' + f, import.meta.url), 'utf8').includes('RoleManagementPolicy.Read.Directory'), f);
});
