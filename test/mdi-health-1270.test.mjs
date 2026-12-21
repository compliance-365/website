// 1.270.0: Defender for Identity sensor health. App (lib.js) and monitor must agree.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import lib from '../public/checkpoint/lib.js';

const require = createRequire(import.meta.url);
const monitor = require('../public/checkpoint/azure/PostureMonitor/index.js').__test;
const sensor = { id: 's1', displayName: 'DC01' };
const issue = (status, severity) => ({ status, severity });

test('results', () => {
  assert.equal(lib.mdiHealthResult([sensor], []).result, 'pass');
  assert.equal(lib.mdiHealthResult([sensor], [issue('closed', 'high')]).result, 'pass');
  assert.equal(lib.mdiHealthResult([sensor], [issue('open', 'medium')]).result, 'review');
  assert.equal(lib.mdiHealthResult([sensor], [issue('open', 'high')]).result, 'fail');
  assert.equal(lib.mdiHealthResult([], []).result, 'manual');
  assert.equal(lib.mdiHealthResult(null, []).result, 'manual');
  assert.match(lib.mdiHealthResult([], []).note, /cloud-only tenant/);
});

test('the app and the monitor agree', () => {
  const cases = [[[sensor], []], [[sensor], [issue('open', 'high')]], [[sensor], [issue('open', 'low')]], [[], []], [null, null]];
  for (const [a, b] of cases) assert.deepEqual(monitor.mdiHealthResult(a, b), lib.mdiHealthResult(a, b));
});

test('the monitor reads sensors then issues with no query options, and degrades to Manual', async () => {
  const urls = [];
  const ok = async (u) => {
    urls.push(u);
    if (u.includes('/security/identities/sensors')) return { value: [sensor] };
    if (u.includes('/security/identities/healthIssues')) return { value: [issue('open', 'medium')] };
    if (u.includes('conditionalAccess')) return { value: [] };
    throw new Error('x');
  };
  const okAll = async (u) => (await ok(u)).value || [];
  const r = await monitor.runPostureChecks(ok, okAll, {});
  assert.equal(r.results['mdi-health'], 'review');
  assert.ok(urls.includes('/security/identities/sensors') && urls.includes('/security/identities/healthIssues'));
  const bad = async (u) => { if (u.includes('/security/identities')) { const e = new Error('Forbidden'); e.status = 403; throw e; } return ok(u); };
  assert.equal((await monitor.runPostureChecks(bad, async (u) => (await bad(u)).value || [], {})).results['mdi-health'], 'manual');
});

test('the new permission is listed in the app, the README and the scan scopes', async () => {
  const { readFileSync } = await import('node:fs');
  assert.ok(lib.MONITOR_APP_PERMISSIONS.includes('SecurityIdentitiesHealth.Read.All'));
  assert.match(readFileSync(new URL('../public/checkpoint/azure/README.md', import.meta.url), 'utf8'), /SecurityIdentitiesHealth\.Read\.All/);
  assert.match(readFileSync(new URL('../public/checkpoint/config.js', import.meta.url), 'utf8'), /SecurityIdentitiesHealth\.Read\.All/);
});
