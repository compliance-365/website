// Monthly real-tenant scan test (scripts/real-tenant-scan.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { brokenChecks, splitAccepted } from '../scripts/real-tenant-scan.mjs';

test('a missing result or an error note is broken; a licence gap is not', () => {
  const b = brokenChecks(
    { a: 'pass', b: 'manual', c: 'review' },
    { a: '', b: 'Requires Entra ID P2', c: 'Could not read directory roles: 403' },
    ['a', 'b', 'c', 'd']
  );
  assert.deepEqual(b.map((x) => x.id), ['c', 'd']);
});

test('licence gaps on the test tenant are not broken, but other refusals are', () => {
  const lic = 'Graph 403 on /x: This feature requires a Microsoft Entra ID P2 (AAD_PREMIUM_P2) license.';
  const b = brokenChecks(
    { riskyusers: 'manual', device: 'manual', xdr: 'manual', access: 'manual', srr: 'manual', pim: 'manual', ok: 'manual' },
    {
      riskyusers: lic,
      device: 'Graph 400 on /deviceManagement/managedDevices: Request not applicable to target tenant.',
      xdr: 'Graph 403 on /security/incidents: Unauthorized request - Account is not provisioned.',
      access: "Graph 400 on /identityGovernance/accessReviews/definitions?$top=999: The limit of '100' for Top query has been exceeded.",
      srr: "Graph 400 on /security/subjectRightsRequests: Could not find a property named 'dueDateTime'",
      pim: 'Graph 400 on /roleManagement/directory/roleAssignmentScheduleInstances: CultureNotFoundException',
      ok: 'No Intune devices are enrolled, so this cannot be measured.'
    },
    ['riskyusers', 'device', 'xdr', 'access', 'srr', 'pim', 'ok']
  );
  assert.deepEqual(b.map((x) => x.id), ['access', 'srr', 'pim']);
});

test('a service the tenant was never provisioned for (HostNotFound) is a licence gap', async () => {
  const msg = 'Graph 500 on /security/subjectRightsRequests: {"error":{"code":"HostNotFound","message":"Target \'privacy.trafficmanager.net\' is not found."}}';
  assert.deepEqual(brokenChecks({ 'privacy-srr': 'manual' }, { 'privacy-srr': msg }, ['privacy-srr']), []);
  const { createRequire } = await import('node:module');
  const m = createRequire(import.meta.url)('../public/checkpoint/azure/PostureMonitor/index.js').__test;
  let results = {};
  const g = async () => { const e = new Error(msg); e.status = 500; throw e; };
  const r = await m.runPostureChecks(g, g, {});
  assert.equal(r.results['privacy-srr'], 'manual');
});

test('register-derived checks are not expected from a Graph-only run', async () => {
  const { createRequire } = await import('node:module');
  const m = createRequire(import.meta.url)('../public/checkpoint/azure/PostureMonitor/index.js').__test;
  assert.deepEqual(m.REGISTER_CHECK_IDS.slice().sort(), ['audit-review', 'backup', 'bcp', 'incident-lessons', 'policy', 'supplier', 'training']);
  m.REGISTER_CHECK_IDS.forEach((id) => assert.ok(m.SCORED_CHECK_IDS.includes(id), id));
});

test('no Graph address asks for more rows than Graph allows', () => {
  for (const f of ['public/checkpoint/graph.js', 'public/checkpoint/azure/PostureMonitor/index.js']) {
    const src = readFileSync(new URL('../' + f, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /accessReviews\/definitions[^'"`]*\$top=999/, f + ' access reviews');
    assert.doesNotMatch(src, /security\/incidents[^'"`]*\$top=999/, f + ' incidents');
    assert.doesNotMatch(src, /roleAssignmentScheduleInstances[^'"`]*\$top=/, f + ' PIM');
    assert.doesNotMatch(src, /subjectRightsRequests\?\$select=[^'"`]*\bdueDateTime\b/, f + ' srr dueDateTime');
  }
});

test('the monitor asks Graph in a real language, not Accept-Language: *', () => {
  const src = readFileSync(new URL('../public/checkpoint/azure/lib/graph.js', import.meta.url), 'utf8');
  assert.match(src, /'Accept-Language': 'en-US'/);
});

test('the workflow is monthly, skips without secrets and opens one issue', () => {
  const wf = readFileSync(new URL('../.github/workflows/real-tenant-scan.yml', import.meta.url), 'utf8');
  assert.match(wf, /cron: "41 21 5 \* \*"/);
  assert.match(wf, /if: env\.TENANT_ID == ''/);
  assert.match(wf, /gh issue list[^\n]*--state open/);
  assert.doesNotMatch(wf, /method: 'POST'/);
});

const EDISC = 'eDiscovery is not available (needs Microsoft Purview eDiscovery and the eDiscovery.Read.All permission): Graph 401 on /security/cases/ediscoveryCases: {"error":{"code":"UnknownError","message":"","innerError":{"date":"2026-12-22T10:31:08"}}}';
const PERMS = ['User.Read.All', 'eDiscovery.Read.All'];

test('the known eDiscovery refusal is accepted, and reported separately', () => {
  const broken = brokenChecks({ ediscovery: 'manual' }, { ediscovery: EDISC }, ['ediscovery']);
  const r = splitAccepted(broken, PERMS);
  assert.deepEqual(r.accepted.map((x) => x.id), ['ediscovery']);
  assert.deepEqual(r.failed, []);
});

test('anything else on eDiscovery, or on another check, still fails', () => {
  const still = (id, why, perms = PERMS) => {
    const r = splitAccepted([{ id, why }], perms);
    assert.deepEqual(r.accepted, [], id + ' ' + why);
    assert.equal(r.failed.length, 1);
  };
  still('ediscovery', EDISC, ['User.Read.All']);
  still('ediscovery', EDISC.replace('"code":"UnknownError","message":""', '"code":"Unauthorized","message":"Invalid scopes. Scopes = []."'));
  still('ediscovery', EDISC.replace('"message":""', '"message":"Token expired"'));
  still('ediscovery', EDISC.replace('Graph 401', 'Graph 403'));
  still('ediscovery', EDISC.replace('Graph 401', 'Graph 500'));
  still('ediscovery', EDISC.replace('ediscoveryCases:', 'ediscoveryCases?$top=5:'));
  still('ediscovery', 'no result');
  still('privacy-srr', EDISC);
});
