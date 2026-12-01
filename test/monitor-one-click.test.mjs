// One-click scheduled monitor setup (1.207.0): managed identity instead
// of a client secret, code loaded from a versioned release package, and
// the browser flow that sets it all up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const L = require('../public/checkpoint/lib.js');
const G = require('../public/checkpoint/azure/lib/graph.js');
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('the monitor uses its managed identity only when asked and when Azure provides one', async () => {
  assert.equal(G.usesManagedIdentity({ AUTH_MODE: 'managedIdentity', IDENTITY_ENDPOINT: 'http://x', IDENTITY_HEADER: 'h' }), true);
  assert.equal(G.usesManagedIdentity({ AUTH_MODE: 'managedIdentity' }), false);
  assert.equal(G.usesManagedIdentity({ IDENTITY_ENDPOINT: 'http://x', IDENTITY_HEADER: 'h' }), false);
  const calls = [];
  global.fetch = async (url, opts) => { calls.push({ url, opts }); return { ok: true, json: async () => ({ access_token: 'tok' }) }; };
  assert.equal(await G.getManagedIdentityToken({ IDENTITY_ENDPOINT: 'http://id/token', IDENTITY_HEADER: 'h1' }), 'tok');
  assert.match(calls[0].url, /^http:\/\/id\/token\?resource=https%3A%2F%2Fgraph\.microsoft\.com&api-version=2019-08-01$/);
  assert.equal(calls[0].opts.headers['X-IDENTITY-HEADER'], 'h1');
});

test('both templates take authMode and packageUrl, and output the identity', () => {
  const arm = JSON.parse(read('public/checkpoint/azure/azuredeploy.json'));
  assert.deepEqual(arm.parameters.authMode.allowedValues, ['secret', 'managedIdentity']);
  assert.equal(arm.parameters.authMode.defaultValue, 'secret');
  assert.equal(arm.parameters.packageUrl.defaultValue, '');
  assert.equal(arm.parameters.clientId.defaultValue, '');
  assert.match(arm.outputs.principalId.value, /identity\.principalId/);
  const settings = arm.resources.find((r) => r.type === 'Microsoft.Web/sites').properties.siteConfig.appSettings;
  assert.match(settings, /'AUTH_MODE', 'value', parameters\('authMode'\)/);
  assert.match(settings, /'WEBSITE_RUN_FROM_PACKAGE', 'value', parameters\('packageUrl'\)/);
  const bicep = read('public/checkpoint/azure/main.bicep');
  assert.match(bicep, /param authMode string = 'secret'/);
  assert.match(bicep, /param packageUrl string = ''/);
  assert.match(bicep, /output principalId string = functionApp\.identity\.principalId/);
});

test('helpers: names, package URL, parameters and the roles still to grant', () => {
  assert.equal(L.monitorAppName('1A2B3C4D-5E6F-7890-abcd-ef0123456789'), 'checkpoint-monitor-1a2b3c4d5e');
  assert.ok(L.monitorAppNameOk('checkpoint-monitor-1a2b'));
  assert.ok(!L.monitorAppNameOk('Bad_Name'));
  assert.ok(!L.monitorAppNameOk('-x'));
  assert.equal(L.monitorPackageUrl('1.207.0'), 'https://github.com/compliance-365/website/releases/download/monitor-v1.207.0/checkpoint-monitor.zip');
  const p = L.monitorDeployParameters({ name: 'n', region: 'australiaeast', tenantId: 't', packageUrl: 'u', spHostname: 'h', spSitePath: '/sites/x' });
  assert.equal(p.authMode.value, 'managedIdentity');
  assert.equal(p.clientSecret.value, '');
  assert.equal(p.packageUrl.value, 'u');
  assert.ok(L.MONITOR_SETUP_ROLES.includes('AuditLog.Read.All') && L.MONITOR_SETUP_ROLES.includes('Sites.Selected'));
  const plan = L.monitorRolesToAssign(
    [{ value: 'Directory.Read.All', id: 'r1', allowedMemberTypes: ['Application'] }, { value: 'Sites.Selected', id: 'r2', allowedMemberTypes: ['Application'] }, { value: 'User.Read', id: 'r3', allowedMemberTypes: ['User'] }],
    [{ appRoleId: 'r2' }], ['Directory.Read.All', 'Sites.Selected', 'User.Read', 'Nope.Read']);
  assert.deepEqual(plan.assign.map((x) => x.id), ['r1']);
  assert.deepEqual(plan.unknown, ['User.Read', 'Nope.Read']);
});

test('the release workflow publishes one package per version and never replaces it', () => {
  const wf = read('.github/workflows/monitor-release.yml');
  assert.match(wf, /tag="monitor-v\$v"/);
  assert.match(wf, /releases are never replaced/);
  assert.match(wf, /zip -r -X [^\n]*host\.json package\.json PostureMonitor EvidenceSubmit VendorQuestionnaireSubmit lib/);
});

test('the browser flow asks for setup permissions only when run, and is blocked for viewers', () => {
  const graph = read('public/checkpoint/graph.js');
  const app = read('public/checkpoint/app.js');
  assert.match(graph, /AppRoleAssignment\.ReadWrite\.All', 'https:\/\/graph\.microsoft\.com\/Application\.Read\.All', 'https:\/\/graph\.microsoft\.com\/Sites\.FullControl\.All'/);
  assert.match(graph, /acquireTokenPopup/);
  assert.doesNotMatch(read('public/checkpoint/config.js'), /AppRoleAssignment|Sites\.FullControl/);
  assert.match(app, /setupMonitorAuto: async function/);
  assert.match(app, /MUTATING_ACTIONS = new Set\(\[[\s\S]*'setupMonitorAuto'/);
  assert.match(app, /roles: \['write'\], grantedToIdentities/);
});
