// 1.272.0: Purview DLP policies (browser scan) and eDiscovery cases (browser scan and monitor).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import lib from '../public/checkpoint/lib.js';

const require = createRequire(import.meta.url);
const monitor = require('../public/checkpoint/azure/PostureMonitor/index.js').__test;
const NOW = Date.parse('2026-12-21T00:00:00Z');
const dayAgo = (d) => new Date(NOW - d * 86400000).toISOString();

test('DLP policies', () => {
  // 1.275.0: Microsoft returns the name only, not whether a policy is enforced or in simulation, so a found policy is Review, not Pass.
  assert.equal(lib.dlpPoliciesResult([{ name: 'a' }]).result, 'review');
  assert.match(lib.dlpPoliciesResult([{ name: 'a' }]).note, /enforced or only in simulation/);
  assert.equal(lib.dlpPoliciesResult([]).result, 'review');
  assert.equal(lib.dlpPoliciesResult(null).result, 'manual');
});

test('eDiscovery cases', () => {
  assert.equal(lib.ediscoveryResult([], NOW).result, 'manual');
  assert.equal(lib.ediscoveryResult([{ status: 'active', createdDateTime: dayAgo(30) }], NOW).result, 'pass');
  assert.equal(lib.ediscoveryResult([{ status: 'closed', createdDateTime: dayAgo(900) }], NOW).result, 'pass');
  assert.equal(lib.ediscoveryResult([{ status: 'active', createdDateTime: dayAgo(400) }], NOW).result, 'review');
  assert.equal(lib.ediscoveryResult([{ status: 'active', createdDateTime: 'garbage' }], NOW).result, 'pass');
  assert.equal(lib.ediscoveryResult(undefined, NOW).result, 'manual');
});

test('the app and the monitor agree on eDiscovery', () => {
  for (const c of [[], [{ status: 'active', createdDateTime: dayAgo(400) }], [{ status: 'closed', createdDateTime: dayAgo(5) }], null]) assert.deepEqual(monitor.ediscoveryResult(c, NOW), lib.ediscoveryResult(c, NOW));
});

test('the monitor reads eDiscovery with no query options and degrades to Manual', async () => {
  const urls = [];
  const g = async () => ({ value: [] });
  const gAll = async (u) => { urls.push(u); return u.includes('ediscoveryCases') ? [{ status: 'active', createdDateTime: dayAgo(1) }] : []; };
  assert.equal((await monitor.runPostureChecks(g, gAll, {})).results['ediscovery'], 'pass');
  assert.ok(urls.includes('/security/cases/ediscoveryCases'));
  const bad = async (u) => { if (u.includes('ediscovery')) { const e = new Error('Forbidden'); e.status = 403; throw e; } return []; };
  assert.equal((await monitor.runPostureChecks(g, bad, {})).results['ediscovery'], 'manual');
});

test('the DLP read stays out of the monitor (user-scoped) and sends no query options', () => {
  const m = readFileSync(new URL('../public/checkpoint/azure/PostureMonitor/index.js', import.meta.url), 'utf8');
  assert.doesNotMatch(m, /dataLossPreventionPolicies/);
  const g = readFileSync(new URL('../public/checkpoint/graph.js', import.meta.url), 'utf8');
  assert.doesNotMatch(g, /dataLossPreventionPolicies\?/);
});

test('the new permission is listed everywhere', () => {
  assert.ok(lib.MONITOR_APP_PERMISSIONS.includes('eDiscovery.Read.All'));
  for (const f of ['azure/README.md', 'config.js', 'onboarding.html']) assert.match(readFileSync(new URL('../public/checkpoint/' + f, import.meta.url), 'utf8'), /eDiscovery\.Read\.All/, f);
});
