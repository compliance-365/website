// scripts/check-graph-addresses.mjs: every Graph address Checkpoint calls
// is checked against Microsoft's published description (CSDL) in CI.
// These tests use a small hand-written description, so they need no
// network; the CI step runs the real one.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { extractCalls, normalise, parseCsdl, addressExists, checkAll, SOURCES } from '../scripts/check-graph-addresses.mjs';

const xml = (withMeSecurity) => `<edmx:Edmx><edmx:DataServices>
<Schema Namespace="microsoft.graph" Alias="graph" xmlns="x">
  <EntityType Name="entity"><Key/></EntityType>
  <EntityType Name="directoryObject" BaseType="graph.entity"></EntityType>
  <EntityType Name="directoryRole" BaseType="graph.directoryObject"></EntityType>
  <EntityType Name="user" BaseType="graph.directoryObject">
    <NavigationProperty Name="memberOf" Type="Collection(graph.directoryObject)" />
    ${withMeSecurity ? '<NavigationProperty Name="security" Type="self.security" ContainsTarget="true" />' : ''}
  </EntityType>
  <EntityType Name="security" BaseType="graph.entity">
    <NavigationProperty Name="labels" Type="self.labelsRoot" ContainsTarget="true" />
  </EntityType>
  <Action Name="sendMail" IsBound="true"><Parameter Name="bindingParameter" Type="graph.user" /></Action>
  <EntityContainer Name="GraphService">
    <EntitySet Name="users" EntityType="microsoft.graph.user" />
    <Singleton Name="me" Type="microsoft.graph.user" />
    <Singleton Name="security" Type="microsoft.graph.security" />
  </EntityContainer>
</Schema>
<Schema Namespace="microsoft.graph.security" Alias="self" xmlns="x">
  <EntityType Name="labelsRoot" BaseType="graph.entity">
    <NavigationProperty Name="retentionLabels" Type="Collection(self.retentionLabel)" />
  </EntityType>
  <EntityType Name="retentionLabel" BaseType="graph.entity"></EntityType>
  <EntityType Name="security" BaseType="graph.entity">
    <NavigationProperty Name="informationProtection" Type="self.informationProtection" />
  </EntityType>
  <EntityType Name="informationProtection" BaseType="graph.entity">
    <NavigationProperty Name="sensitivityLabels" Type="Collection(self.sensitivityLabel)" />
  </EntityType>
  <EntityType Name="sensitivityLabel" BaseType="graph.entity"></EntityType>
  <Action Name="runHuntingQuery" IsBound="true"><Parameter Name="bindingParameter" Type="graph.security" /></Action>
</Schema>
</edmx:DataServices></edmx:Edmx>`;
const v1 = parseCsdl(xml(false));
const beta = parseCsdl(xml(true));

describe('addressExists()', () => {
  test('the Dec 2026 labels address is caught on v1.0 and passes on beta', () => {
    assert.equal(addressExists(v1, '/me/security/informationProtection/sensitivityLabels'), false);
    assert.equal(addressExists(beta, '/me/security/informationProtection/sensitivityLabels'), true);
  });
  test('navigation, keys, casts and bound actions resolve, schema aliases included', () => {
    assert.equal(addressExists(v1, '/security/labels/retentionLabels'), true);
    assert.equal(addressExists(v1, '/users/{}/sendMail'), true);
    assert.equal(addressExists(v1, '/me/memberOf/graph.directoryRole'), true);
    assert.equal(addressExists(v1, '/security/runHuntingQuery'), true);
    assert.equal(addressExists(v1, '/security/microsoft.graph.security.runHuntingQuery'), true);
  });
  test('a misspelt or unknown address fails', () => {
    assert.equal(addressExists(v1, '/security/labels/retentionLabelz'), false);
    assert.equal(addressExists(v1, '/nothing'), false);
    assert.equal(addressExists(v1, '/me/sendMails'), false);
  });
});

describe('extractCalls() and normalise()', () => {
  test('finds g/gAll/gCapped calls, probe paths, beta prefixes and run-time values', () => {
    const src = [
      "await g('/users/' + id + '/sendMail');",
      "gAll(GRAPH_BETA + '/me/security/informationProtection/sensitivityLabels?$top=1')",
      "{ key: 'x', path: '/security/labels/retentionLabels?$top=1' }",
      "g(`/users/${u.id}/sendMail`, { method: 'POST' })"
    ].join('\n');
    const calls = extractCalls(src);
    assert.equal(calls.length, 4);
    assert.equal(calls[0].prefix, true);
    assert.equal(normalise(calls[0].raw), '/users/{}');
    assert.equal(calls[1].beta, true);
    assert.equal(normalise(calls[1].raw), '/me/security/informationProtection/sensitivityLabels');
    assert.equal(normalise(calls[3].raw), '/users/{}/sendMail');
  });
  test('the v1.0 labels call is reported, with where it is published', () => {
    const { problems } = checkAll([['x.js', "g('/me/security/informationProtection/sensitivityLabels?$top=1')"]], v1, beta);
    assert.equal(problems.length, 1);
    assert.equal(problems[0].elsewhere, 'beta only');
  });
  test('every listed source file exists and has Graph calls', () => {
    for (const f of SOURCES) assert.ok(extractCalls(readFileSync(new URL('../' + f, import.meta.url), 'utf8')).length > 0, f);
  });
});

import CheckpointLib from '../public/checkpoint/lib.js';
const { graphCallProblems } = CheckpointLib;

describe('graphCallProblems() (after each posture scan)', () => {
  test('the Dec 2026 labels failure is an address problem', () => {
    const r = graphCallProblems([{ method: 'GET', path: '/v1.0/me/security/informationProtection/sensitivityLabels', status: 400, code: 'BadRequest', message: "Unexpected segment DynamicPathSegment. Expected property 'informationProtection'" }]);
    assert.equal(r.length, 1);
    assert.equal(r[0].kind, 'address');
  });
  test('a permission Checkpoint never asked for is a permission problem', () => {
    const r = graphCallProblems([{ method: 'GET', path: '/beta/me/security/informationProtection/sensitivityLabels', status: 403, message: "Missing scope permissions on the request. API requires one of 'InformationProtectionPolicy.Read'." }]);
    assert.equal(r[0].kind, 'permission');
  });
  test('licence and role refusals are the tenant\'s answer and are not listed; repeats are listed once', () => {
    const lic = { method: 'GET', path: '/v1.0/identityProtection/riskyUsers', status: 403, message: 'Your tenant is not licensed for this feature.' };
    const role = { method: 'GET', path: '/v1.0/admin/sharepoint/settings', status: 403, message: 'Insufficient privileges to complete the operation.' };
    const addr = { method: 'GET', path: '/v1.0/x', status: 404, message: 'Resource not found for the segment x.' };
    assert.deepEqual(graphCallProblems([lic, role]), []);
    assert.equal(graphCallProblems([addr, addr]).length, 1);
  });
});

describe('release gates', () => {
  const promote = readFileSync(new URL('../.github/workflows/promote-checkpoint.yml', import.meta.url), 'utf8');
  const testYml = readFileSync(new URL('../.github/workflows/test.yml', import.meta.url), 'utf8');
  const graph = readFileSync(new URL('../public/checkpoint/graph.js', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
  test('every PR checks Graph addresses against Microsoft\'s description', () => {
    assert.match(testYml, /node scripts\/check-graph-addresses\.mjs/);
  });
  test('promote needs the Microsoft check box and, once the secrets exist, a passing test-tenant scan', () => {
    assert.match(promote, /microsoft_check:[\s\S]*?type: boolean/);
    assert.match(promote, /needs: microsoft-check/);
    assert.match(promote, /node scripts\/real-tenant-scan\.mjs/);
    // 1.256.0: without the TEST_TENANT_* secrets it warns rather than stops (Matt, 16 Dec 2026).
    assert.match(promote, /::warning::TEST_TENANT_ID[^\n]*NOT tested/);
    assert.match(promote, /Scan the test tenant[^\n]*\n\s*if: env\.ROLLBACK == '' && steps\.tenant\.outputs\.ready == 'true'/);
  });
  test('failed Graph calls are recorded and reported after each scan', () => {
    assert.match(graph, /recordGraphFailure\(url, opts\.method \|\| 'GET', err\);\n\s*throw err;/);
    assert.match(app, /var out = await Graph\.runPostureChecks\(null, S\.settings, \{[^}]*\}\);\n\s*(?:scanComplete = !)?reportGraphProblems\(\)[^;]*;/);
  });
});
