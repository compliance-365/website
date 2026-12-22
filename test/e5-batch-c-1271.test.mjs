// 1.271.0: Intune app protection and risky service principals. App and monitor must agree.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import lib from '../public/checkpoint/lib.js';

const require = createRequire(import.meta.url);
const monitor = require('../public/checkpoint/azure/PostureMonitor/index.js').__test;
const p = { id: 'p' };

test('app protection', () => {
  assert.equal(lib.appProtectionResult([p], [p]).result, 'pass');
  assert.equal(lib.appProtectionResult([p], []).result, 'review');
  assert.match(lib.appProtectionResult([p], []).note, /not Android/);
  assert.equal(lib.appProtectionResult([], []).result, 'review');
  assert.equal(lib.appProtectionResult(null, []).result, 'manual');
});

test('risky service principals', () => {
  assert.equal(lib.riskyServicePrincipalResult([]).result, 'pass');
  assert.equal(lib.riskyServicePrincipalResult([{ riskState: 'remediated' }, { riskState: 'dismissed' }]).result, 'pass');
  assert.equal(lib.riskyServicePrincipalResult([{ riskState: 'atRisk', riskLevel: 'low' }]).result, 'review');
  assert.equal(lib.riskyServicePrincipalResult([{ riskState: 'atRisk', riskLevel: 'high' }]).result, 'fail');
  assert.equal(lib.riskyServicePrincipalResult([{ riskState: 'confirmedCompromised', riskLevel: 'low' }]).result, 'fail');
  assert.equal(lib.riskyServicePrincipalResult(undefined).result, 'manual');
});

test('the app and the monitor agree', () => {
  for (const [a, b] of [[[p], [p]], [[p], []], [[], []], [null, []]]) assert.deepEqual(monitor.appProtectionResult(a, b), lib.appProtectionResult(a, b));
  for (const r of [[], [{ riskState: 'atRisk', riskLevel: 'high' }], [{ riskState: 'atRisk', riskLevel: 'low' }], null]) assert.deepEqual(monitor.riskyServicePrincipalResult(r), lib.riskyServicePrincipalResult(r));
});

test('the monitor reads both with no query options and degrades to Manual', async () => {
  const urls = [];
  const g = async (u) => { urls.push(u); return { value: [] }; };
  const gAll = async (u) => {
    urls.push(u);
    if (u.includes('iosManagedAppProtections')) return [p];
    if (u.includes('androidManagedAppProtections')) return [p];
    if (u.includes('riskyServicePrincipals')) return [];
    return [];
  };
  const r = await monitor.runPostureChecks(g, gAll, {});
  assert.equal(r.results['app-protection'], 'pass');
  assert.equal(r.results['risky-sp'], 'pass');
  for (const u of ['/deviceAppManagement/iosManagedAppProtections', '/deviceAppManagement/androidManagedAppProtections', '/identityProtection/riskyServicePrincipals']) assert.ok(urls.includes(u), u);
  const bad = async (u) => { if (u.includes('/deviceAppManagement') || u.includes('riskyServicePrincipals')) { const e = new Error('Forbidden'); e.status = 403; throw e; } return []; };
  const r2 = await monitor.runPostureChecks(g, bad, {});
  assert.equal(r2.results['app-protection'], 'manual');
  assert.equal(r2.results['risky-sp'], 'manual');
});

test('the new permissions are listed everywhere', () => {
  for (const s of ['DeviceManagementApps.Read.All', 'IdentityRiskyServicePrincipal.Read.All']) {
    assert.ok(lib.MONITOR_APP_PERMISSIONS.includes(s), s);
    for (const f of ['azure/README.md', 'config.js', 'onboarding.html']) assert.match(readFileSync(new URL('../public/checkpoint/' + f, import.meta.url), 'utf8'), new RegExp(s.replace('.', '\\.')), s + ' in ' + f);
  }
});

test('app protection counts only assigned policies (1.274.0)', () => {
  const on = { isAssigned: true }, off = { isAssigned: false };
  assert.equal(lib.appProtectionResult([off], [off]).result, 'review');
  assert.match(lib.appProtectionResult([off], [off]).note, /assigned to any users or groups/);
  assert.equal(lib.appProtectionResult([on], [off]).result, 'review');
  assert.equal(lib.appProtectionResult([on], [on]).result, 'pass');
  assert.equal(lib.appProtectionResult([{}], [{}]).result, 'pass');
});

test('1.274.0: Manual checks are Not checked, not Clear', () => {
  const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
  assert.match(app, /r === 'pass' \? 'green' : 'grey'/);
  assert.match(app, /label: 'Not checked'/);
  const graph = readFileSync(new URL('../public/checkpoint/graph.js', import.meta.url), 'utf8');
  assert.match(graph, /set\('asr', 'manual', 'Defender secure configuration assessment could not be read/);
});
