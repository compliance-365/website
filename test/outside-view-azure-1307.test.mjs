// 1.307.0 Outside view: Azure internet exposure and old DNS records.
// Pure rules in lib.js. No network. Findings that are not read are "not checked", never "fine".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import lib from '../public/checkpoint/lib.js';

const rule = (name, priority, access, port, src = 'Internet', proto = 'Tcp', dir = 'Inbound') => ({
  name, properties: { priority, access, direction: dir, protocol: proto, sourceAddressPrefix: src, destinationPortRange: String(port) }
});
const nsg = (name, rules) => ({ name, properties: { securityRules: rules } });

test('NSG: an allow from the internet to a risky port is found, by priority', () => {
  const r = lib.outsideNsgExposure([nsg('a', [rule('rdp', 100, 'Allow', 3389), rule('ok', 110, 'Allow', 443)])]);
  assert.equal(r.length, 1);
  assert.match(r[0], /remote desktop \(3389\)/);
  assert.doesNotMatch(r[0], /443/);
});
test('NSG: a higher-priority deny closes the port, a lower one does not', () => {
  assert.deepEqual(lib.outsideNsgExposure([nsg('a', [rule('deny', 90, 'Deny', 3389), rule('rdp', 100, 'Allow', 3389)])]), []);
  assert.equal(lib.outsideNsgExposure([nsg('a', [rule('rdp', 100, 'Allow', 3389), rule('deny', 200, 'Deny', 3389)])]).length, 1);
});
test('NSG: ranges, star ports, database ports, and only internet-wide sources count', () => {
  const dbs = lib.outsideNsgExposure([nsg('db', [rule('r', 100, 'Allow', '1000-2000', '*')])]);
  assert.match(dbs[0], /SQL Server \(1433\)/);
  assert.match(dbs[0], /Oracle \(1521\)/);
  assert.match(lib.outsideNsgExposure([nsg('w', [rule('all', 100, 'Allow', '*', '0.0.0.0/0')])])[0], /every port/);
  assert.deepEqual(lib.outsideNsgExposure([nsg('office', [rule('rdp', 100, 'Allow', 3389, '203.0.113.5/32')])]), [], 'a named address is not the internet');
  assert.deepEqual(lib.outsideNsgExposure([nsg('out', [rule('rdp', 100, 'Allow', 3389, 'Internet', 'Tcp', 'Outbound')])]), []);
  assert.deepEqual(lib.outsideNsgExposure([nsg('udp', [rule('rdp', 100, 'Allow', 3389, 'Internet', 'Udp')])]), []);
  assert.deepEqual(lib.outsideNsgExposure(null), []);
});

test('digest: only what is needed is kept, unreadable stays null', () => {
  const d = lib.outsideAzureDigest({
    name: 'Prod',
    publicIps: [{ name: 'a', properties: { ipAddress: '1.2.3.4', ipConfiguration: { id: 'x' } } }, { name: 'b', properties: {} }],
    nsgs: [nsg('a', [rule('rdp', 100, 'Allow', 3389)])],
    storage: [{ name: 'pub', properties: { allowBlobPublicAccess: true } }, { name: 'priv', properties: { allowBlobPublicAccess: false } }, { name: 'unset', properties: {} }],
    sql: [{ name: 'wide', publicNetworkAccess: 'Enabled', rules: [{ properties: { startIpAddress: '0.0.0.0', endIpAddress: '255.255.255.255' } }] },
      { name: 'azure', publicNetworkAccess: 'Enabled', rules: [{ properties: { startIpAddress: '0.0.0.0', endIpAddress: '0.0.0.0' } }] },
      { name: 'ok', publicNetworkAccess: 'Enabled', rules: [{ properties: { startIpAddress: '203.0.113.1', endIpAddress: '203.0.113.1' } }] },
      { name: 'off', publicNetworkAccess: 'Disabled', rules: [] },
      { name: 'unread', rules: null }],
    web: [{ name: 'h', properties: { httpsOnly: false } }, { name: 's', properties: { httpsOnly: true } }]
  });
  assert.deepEqual(d.ips.map((x) => x.used), [true, false]);
  assert.deepEqual(d.storage, ['pub']);
  assert.deepEqual(d.sql.map((x) => x.state), ['internet', 'azure', 'listed', 'closed', 'unknown']);
  assert.deepEqual(d.web, { total: 2, http: ['h'] });
  const none = lib.outsideAzureDigest({ name: 'X', publicIps: null, nsgs: null, storage: null, sql: null, web: null });
  assert.equal(none.ports, null); assert.equal(none.sql, null);
});

const statusOf = (fs, area) => (fs.find((f) => f.area === area) || {}).status;
test('findings: each Azure area is judged on its own, with the right words', () => {
  const d = lib.outsideAzureDigest({
    name: 'Prod', publicIps: [{ name: 'a', properties: {} }], nsgs: [nsg('a', [rule('rdp', 100, 'Allow', 3389)])],
    storage: [{ name: 'pub', properties: { allowBlobPublicAccess: true } }],
    sql: [{ name: 'wide', publicNetworkAccess: 'Enabled', rules: [{ properties: { startIpAddress: '0.0.0.0', endIpAddress: '255.255.255.255' } }] }],
    web: [{ name: 'h', properties: { httpsOnly: false } }]
  });
  const f = lib.outsideAzureFindings(d, {});
  assert.equal(statusOf(f, 'az-ports'), 'fail');
  assert.equal(statusOf(f, 'az-sql'), 'fail');
  assert.equal(statusOf(f, 'az-storage'), 'warn');
  assert.equal(statusOf(f, 'az-web'), 'warn');
  assert.equal(statusOf(f, 'az-publicip'), 'warn');
  assert.ok(f.every((x) => x.domain === 'Azure: Prod'));
  const ip = f.find((x) => x.area === 'az-publicip');
  assert.match(ip.names[0].name, /not attached/);
  const confirmed = lib.outsideAzureFindings(d, { ['az-publicip|Prod/a']: '2026-12-24' });
  assert.equal(statusOf(confirmed, 'az-publicip'), 'pass');
});
test('findings: clean Azure passes, SQL "Allow Azure services" is only a warning, unreadable is not "fine"', () => {
  const clean = lib.outsideAzureFindings(lib.outsideAzureDigest({ name: 'P', publicIps: [], nsgs: [], storage: [], sql: [], web: [] }), {});
  assert.equal(statusOf(clean, 'az-ports'), 'pass');
  assert.equal(statusOf(clean, 'az-storage'), 'pass');
  assert.ok(!clean.some((x) => x.status === 'fail' || x.status === 'warn'));
  const az = lib.outsideAzureFindings(lib.outsideAzureDigest({ name: 'P', sql: [{ name: 's', publicNetworkAccess: 'Enabled', rules: [{ properties: { startIpAddress: '0.0.0.0', endIpAddress: '0.0.0.0' } }] }] }), {});
  assert.equal(statusOf(az, 'az-sql'), 'warn');
  const blind = lib.outsideAzureFindings(lib.outsideAzureDigest({ name: 'P' }), {});
  assert.equal(blind.length, 1);
  assert.equal(blind[0].status, 'unknown');
  const part = lib.outsideAzureFindings(lib.outsideAzureDigest({ name: 'P', nsgs: [], storage: null }), {});
  assert.equal(statusOf(part, 'az-storage'), 'unknown');
  assert.equal(lib.outsideAzureNotConnected().status, 'info');
});

test('key vaults: open to any network warns, selected networks and disabled pass, missing properties are not "fine"', () => {
  const kv = (name, properties) => ({ name, properties });
  const d = lib.outsideAzureDigest({ name: 'P', kv: [kv('open1', { networkAcls: { defaultAction: 'Allow' } }), kv('open2', { publicNetworkAccess: 'Enabled', networkAcls: { defaultAction: 'Allow' } }), kv('sel', { networkAcls: { defaultAction: 'Deny' } }), kv('off', { publicNetworkAccess: 'Disabled' }), { name: 'bare' }] });
  assert.deepEqual(d.kv.map((x) => x.state), ['open', 'open', 'restricted', 'closed', 'unknown']);
  const f = lib.outsideAzureFindings(d, {});
  assert.equal(statusOf(f, 'az-kv'), 'warn');
  assert.equal(lib.outsideViewFindings({ domains: [], azure: [d] }, {}).find((x) => x.area === 'az-kv').control, 'A.8.20');
  const ok = lib.outsideAzureFindings(lib.outsideAzureDigest({ name: 'P', kv: [kv('sel', { networkAcls: { defaultAction: 'Deny' } })] }), {});
  assert.equal(statusOf(ok, 'az-kv'), 'pass');
  assert.equal(statusOf(lib.outsideAzureFindings(lib.outsideAzureDigest({ name: 'P', kv: [{ name: 'bare' }] }), {}), 'az-kv'), 'unknown');
  assert.equal(statusOf(lib.outsideAzureFindings(lib.outsideAzureDigest({ name: 'P', kv: null, nsgs: [] }), {}), 'az-kv'), 'unknown');
});

test('old DNS: a record pointing at a deleted cloud service fails, other gone names warn, none passes', () => {
  assert.equal(lib.outsideTakeoverProne('app.azurewebsites.net.'), true);
  assert.equal(lib.outsideTakeoverProne('evilazurewebsites.net'), false);
  assert.equal(lib.outsideTakeoverProne('x.example.com'), false);
  const bad = lib.outsideDanglingResult('acme.com.au', 10, [{ name: 'old.acme.com.au', target: 'acme-old.azurewebsites.net', gone: true }, { name: 'ok.acme.com.au', target: 'x.net', gone: false }], {});
  assert.equal(bad.status, 'fail');
  assert.equal(bad.names.length, 1);
  assert.equal(bad.names[0].key, 'old.acme.com.au');
  const other = lib.outsideDanglingResult('acme.com.au', 4, [{ name: 'o.acme.com.au', target: 'gone.example.org', gone: true }], {});
  assert.equal(other.status, 'warn');
  assert.equal(lib.outsideDanglingResult('acme.com.au', 4, [{ name: 'o.acme.com.au', target: 'gone.example.org', gone: true }], { 'dangling|o.acme.com.au': 'x' }).status, 'pass');
  assert.equal(lib.outsideDanglingResult('acme.com.au', 4, [], {}).status, 'pass');
  assert.equal(lib.outsideDanglingResult('acme.com.au', null, [], {}).status, 'unknown');
  assert.equal(lib.outsideDanglingResult('acme.com.au', 3, [{ name: 'u', target: 't', gone: null }], {}).status, 'pass', 'could not tell is not a finding');
});

test('run: new areas reach the findings list with a control and a risk link', () => {
  const run = {
    domains: ['acme.com.au'], email: [], sites: {}, lookalikes: {}, subdomains: {},
    dangling: { 'acme.com.au': { checked: 2, rows: [{ name: 'o.acme.com.au', target: 'a.azurewebsites.net', gone: true }] } },
    azure: [lib.outsideAzureDigest({ name: 'Prod', nsgs: [nsg('a', [rule('rdp', 100, 'Allow', 3389)])] })]
  };
  const f = lib.outsideViewFindings(run, {});
  const dang = f.find((x) => x.area === 'dangling');
  assert.equal(dang.control, 'A.8.9');
  assert.ok(dang.risk);
  const ports = f.find((x) => x.area === 'az-ports');
  assert.equal(ports.control, 'A.8.20');
  assert.equal(ports.id, 'az-ports|Azure: Prod');
  assert.equal(lib.outsideViewFindings({ domains: [], azureNote: 'not-connected' }, {})[0].status, 'info');
  // the old runs kept in settings (no new fields) still read
  assert.doesNotThrow(() => lib.outsideViewFindings({ domains: ['acme.com.au'], email: [], sites: {}, lookalikes: {}, subdomains: {} }, {}));
  const act = lib.outsideViewActionDraft(ports, [], '2026-12-24');
  assert.equal(act.control, 'A.8.20');
  assert.equal(act.pr, 'High');
});

test('Azure reads: only GET, only these resource types, the same Reader connection', () => {
  const g = readFileSync(new URL('../public/checkpoint/graph.js', import.meta.url), 'utf8');
  const start = g.indexOf('async function azureExposure');
  const body = g.slice(start, g.indexOf('One-click monitor setup', start));
  assert.ok(body.length > 500);
  assert.doesNotMatch(body, /method:\s*'(POST|PUT|PATCH|DELETE)'/);
  assert.doesNotMatch(body, /listKeys|listConnectionStrings|listAccountSas|listCredentials|\/list\b/i, 'no call that returns secrets');
  for (const t of ['Microsoft.Network/publicIPAddresses', 'Microsoft.Network/networkSecurityGroups', 'Microsoft.Storage/storageAccounts', 'Microsoft.Sql/servers', 'Microsoft.Web/sites', 'Microsoft.KeyVault/vaults', 'firewallRules']) assert.ok(body.includes(t), t);
  assert.ok(body.includes('azureTokenSilent'));
  const cfg = readFileSync(new URL('../public/checkpoint/config.js', import.meta.url), 'utf8');
  assert.match(cfg, /scopesAzure:\s*\['https:\/\/management\.azure\.com\/user_impersonation'\]/, 'no new Azure permission');
});

// Shapes copied from the examples in Microsoft's REST API reference (learn.microsoft.com/rest/api, read 24 Dec 2026).
// They are documentation examples, not a real subscription: the Azure checks have not yet been run against one.
test('Microsoft example responses: read as the reference describes', () => {
  // Network security groups: the example has empty securityRules and only the built-in defaultSecurityRules.
  const nsgSample = { name: 'nsg1', properties: { defaultSecurityRules: [
    { name: 'AllowVnetInBound', properties: { access: 'Allow', destinationPortRange: '*', direction: 'Inbound', priority: 65000, sourceAddressPrefix: 'VirtualNetwork', protocol: '*' } },
    { name: 'DenyAllInBound', properties: { access: 'Deny', destinationPortRange: '*', direction: 'Inbound', priority: 65500, sourceAddressPrefix: '*', protocol: '*' } }], securityRules: [] } };
  assert.deepEqual(lib.outsideNsgExposure([nsgSample]), [], 'built-in rules never count');
  // Key vault list example: neither publicNetworkAccess nor networkAcls is shown, so it must not be called open or closed.
  const kvSample = { id: 'x', name: 'sample-vault', type: 'Microsoft.KeyVault/vaults', location: 'westus', properties: { sku: { family: 'A', name: 'premium' }, vaultUri: 'https://sample-vault.vault.azure.net/', enableSoftDelete: true, provisioningState: 'Succeeded' } };
  assert.equal(lib.outsideAzureDigest({ name: 'P', kv: [kvSample] }).kv[0].state, 'unknown');
  // SQL firewall rules example: single addresses (0.0.0.0 to 0.0.0.0 is the "Allow Azure services" rule).
  const fw = ['0.0.0.0', '0.0.0.1', '0.0.0.3'].map((a, i) => ({ name: 'r' + i, type: 'Microsoft.Sql/servers/firewallRules', properties: { endIpAddress: a, startIpAddress: a } }));
  assert.equal(lib.outsideAzureDigest({ name: 'P', sql: [{ name: 's', publicNetworkAccess: 'Enabled', rules: fw }] }).sql[0].state, 'azure');
  assert.equal(lib.outsideAzureDigest({ name: 'P', sql: [{ name: 's', publicNetworkAccess: 'Enabled', rules: fw.slice(1) }] }).sql[0].state, 'listed');
  // Web apps list example: httpsOnly false, kind app.
  const web = { name: 'sitef6141', type: 'Microsoft.Web/sites', kind: 'app', properties: { defaultHostName: 'sitef6141.azurewebsites.net', httpsOnly: false } };
  assert.deepEqual(lib.outsideAzureDigest({ name: 'P', web: [web] }).web, { total: 1, http: ['sitef6141'] });
  // Public IP example: an address attached to a load balancer front end.
  const ip = { name: 'testlb-ip', properties: { ipAddress: '40.85.154.247', ipConfiguration: { id: '/subscriptions/x/providers/Microsoft.Network/loadBalancers/testLb/frontendIPConfigurations/LoadBalancerFrontEnd' } } };
  assert.deepEqual(lib.outsideAzureDigest({ name: 'P', publicIps: [ip] }).ips, [{ name: 'testlb-ip', ip: '40.85.154.247', used: true }]);
});
