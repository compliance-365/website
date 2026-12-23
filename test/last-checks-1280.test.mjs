import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import lib from '../public/checkpoint/lib.js';
const monitor = createRequire(import.meta.url)('../public/checkpoint/azure/PostureMonitor/index.js').__test;

for (const [name, impl] of [['lib', lib], ['monitor', monitor]]) {
  test(`app creation rights: ${name}`, () => {
    assert.equal(impl.appCreationResult(null).result, 'manual');
    assert.equal(impl.appCreationResult({}).result, 'manual');
    assert.equal(impl.appCreationResult({ defaultUserRolePermissions: { allowedToCreateApps: true, allowedToCreateTenants: false } }).result, 'review');
    assert.equal(impl.appCreationResult({ defaultUserRolePermissions: { allowedToCreateApps: false, allowedToCreateTenants: true } }).result, 'review');
    assert.equal(impl.appCreationResult({ defaultUserRolePermissions: { allowedToCreateApps: false, allowedToCreateTenants: false } }).result, 'pass');
  });
  test(`admin consent workflow: ${name}`, () => {
    assert.equal(impl.adminConsentFlowResult(null).result, 'manual');
    assert.equal(impl.adminConsentFlowResult({ isEnabled: false }).result, 'review');
    assert.equal(impl.adminConsentFlowResult({ isEnabled: true, reviewers: [] }).result, 'review');
    assert.equal(impl.adminConsentFlowResult({ isEnabled: true, reviewers: [{ query: 'x' }] }).result, 'pass');
  });
  test(`security contacts: ${name}`, () => {
    const vd = [{ name: 'x.com' }, { name: 'x.onmicrosoft.com' }];
    assert.equal(impl.securityContactsResult(null).result, 'manual');
    assert.equal(impl.securityContactsResult({ technicalNotificationMails: [], securityComplianceNotificationMails: [], verifiedDomains: vd }).result, 'review');
    assert.equal(impl.securityContactsResult({ technicalNotificationMails: ['a@x.com'], verifiedDomains: vd }).result, 'pass');
    assert.equal(impl.securityContactsResult({ technicalNotificationMails: ['a@x.com', 'b@gmail.com'], verifiedDomains: vd }).result, 'review');
  });
}

test('the two copies agree', () => {
  const cases = [null, { defaultUserRolePermissions: { allowedToCreateApps: true } }, { isEnabled: true, reviewers: [1] }, { technicalNotificationMails: ['a@x.com'], verifiedDomains: [{ name: 'x.com' }] }];
  for (const c of cases) {
    assert.deepEqual(lib.appCreationResult(c), monitor.appCreationResult(c));
    assert.deepEqual(lib.adminConsentFlowResult(c), monitor.adminConsentFlowResult(c));
    assert.deepEqual(lib.securityContactsResult(c), monitor.securityContactsResult(c));
  }
});

test('Azure basics: not checked without access, honest otherwise', () => {
  assert.equal(lib.azureBasicsResult([]).result, 'manual');
  assert.equal(lib.azureBasicsResult([{ name: 's', plans: null, storage: null, nsg: null }]).result, 'manual');
  const ok = { name: 's', plans: { on: 3, total: 10 }, storage: { accounts: 2, publicAllowed: 0 }, nsg: { openPorts: [] } };
  assert.equal(lib.azureBasicsResult([ok]).result, 'pass');
  assert.equal(lib.azureBasicsResult([{ ...ok, storage: { accounts: 2, publicAllowed: 1 } }]).result, 'review');
  assert.equal(lib.azureBasicsResult([{ ...ok, plans: { on: 0, total: 10 } }]).result, 'review');
  assert.equal(lib.azureBasicsResult([{ ...ok, nsg: { openPorts: ['nsg1 rule r (3389)'] } }]).result, 'fail');
});

test('open admin ports: only inbound allow rules from the internet that cover 22 or 3389', () => {
  const rule = (o) => ({ name: 'r', properties: { direction: 'Inbound', access: 'Allow', protocol: 'Tcp', sourceAddressPrefix: '*', destinationPortRange: '3389', ...o } });
  const n = (...rules) => ({ name: 'nsg1', properties: { securityRules: rules } });
  assert.equal(lib.nsgOpenAdminPorts([n(rule({}))]).length, 1);
  assert.equal(lib.nsgOpenAdminPorts([n(rule({ destinationPortRange: '20-30' }))]).length, 1);
  assert.equal(lib.nsgOpenAdminPorts([n(rule({ destinationPortRange: '*' }))]).length, 1);
  assert.equal(lib.nsgOpenAdminPorts([n(rule({ destinationPortRanges: ['443', '22'], destinationPortRange: undefined }))]).length, 1);
  assert.equal(lib.nsgOpenAdminPorts([n(rule({ sourceAddressPrefix: '10.0.0.0/8' }))]).length, 0);
  assert.equal(lib.nsgOpenAdminPorts([n(rule({ access: 'Deny' }))]).length, 0);
  assert.equal(lib.nsgOpenAdminPorts([n(rule({ direction: 'Outbound' }))]).length, 0);
  assert.equal(lib.nsgOpenAdminPorts([n(rule({ destinationPortRange: '443' }))]).length, 0);
  assert.equal(lib.nsgOpenAdminPorts([n(rule({ protocol: 'Udp' }))]).length, 0);
});

test('MFA registration: a gap is a Review when MFA is already required of everyone; admins still fail', () => {
  const rows = [1, 2, 3].map((i) => ({ id: 'u' + i, userPrincipalName: 'u' + i + '@x.com', isMfaCapable: true })).concat([{ id: 'a', userPrincipalName: 'a@x.com', isMfaCapable: false }, { id: 'b', userPrincipalName: 'b@x.com', isMfaCapable: false }]);
  assert.equal(lib.mfaRegistrationResult(rows, 95, false).result, 'fail');
  assert.equal(lib.mfaRegistrationResult(rows, 95, true).result, 'review');
  const adminGap = rows.map((r) => (r.id === 'a' ? { ...r, isAdmin: true } : r));
  assert.equal(lib.mfaRegistrationResult(adminGap, 95, true).result, 'fail');
});

test('self-service password reset: turned on for only some users is a Review', () => {
  const u = (on) => ({ userType: 'member', isSsprEnabled: on, isSsprCapable: true });
  assert.equal(lib.ssprRegistrationResult([u(true), u(true)], 80).result, 'pass');
  const r = lib.ssprRegistrationResult([u(true), u(true), u(false), u(false), u(false)], 80);
  assert.equal(r.result, 'review');
  assert.match(r.note, /2 of 5 users/);
});

test('break-glass under Security defaults is Not checked, and role template bookkeeping is not a role change', () => {
  assert.equal(lib.breakGlassResult([{ id: '1' }], [], {}, true).result, 'manual');
  const rec = { activityDisplayName: 'Add role from template', targetResources: [{ type: 'Role', displayName: 'User' }] };
  assert.equal(lib.privRoleChangeResult([rec]).count, 0);
  assert.equal(monitor.PRIV_ROLE_ACTIVITY_EXCLUDE ? monitor.PRIV_ROLE_ACTIVITY_EXCLUDE.test('Add role from template') : true, true);
});

test('Secure Score name-only matches say so first, in the scan and the monitor', async () => {
  const fs = await import('node:fs');
  for (const f of ['graph.js', 'azure/PostureMonitor/index.js']) {
    assert.ok(fs.readFileSync(new URL('../public/checkpoint/' + f, import.meta.url), 'utf8').includes('Needs a check by hand: Secure Score control found by name only'), f);
  }
});

test('the four new checks map to ISO 27001 controls and a pass alone never suggests Implemented', async () => {
  const fs = await import('node:fs');
  const read = (f) => fs.readFileSync(new URL('../public/checkpoint/' + f, import.meta.url), 'utf8');
  const window = { CHECKPOINT_CONFIG: { scopesProvision: [], scopesReadOnly: [] } };
  new Function('window', 'localStorage', read('store.js'))(window, { getItem() { return null; }, setItem() {} });
  for (const id of ['app-creation', 'admin-consent-flow', 'security-contacts', 'az-basics']) {
    assert.ok((window.CHECK_CONTROLS[id] || []).length, id);
    assert.equal(window.CHECK_CONTROLS_PARTIAL[id], true, id);
  }
  /* 1.302.0: the same test, now also remembering that it passed only in part so a confirmed Implemented is never lowered by it. */
  assert.ok(read('app.js').includes("suggestedSt === 'Implemented' && !!(window.CHECK_CONTROLS_PARTIAL || {})[checkId]"));
});

test('patching maps to A.8.8 and attack surface reduction to A.8.7, the latter suggesting In progress at most', async () => {
  const fs = await import('node:fs');
  const window = { CHECKPOINT_CONFIG: { scopesProvision: [], scopesReadOnly: [] } };
  new Function('window', 'localStorage', fs.readFileSync(new URL('../public/checkpoint/store.js', import.meta.url), 'utf8'))(window, { getItem() { return null; }, setItem() {} });
  assert.deepEqual(window.CHECK_CONTROLS['patch-apps'], ['A.8.8']);
  assert.deepEqual(window.CHECK_CONTROLS['patch-os'], ['A.8.8']);
  assert.deepEqual(window.CHECK_CONTROLS.asr, ['A.8.7']);
  assert.equal(window.CHECK_CONTROLS_PARTIAL.asr, true);
});
