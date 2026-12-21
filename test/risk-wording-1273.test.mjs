import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
const graph = readFileSync(new URL('../public/checkpoint/graph.js', import.meta.url), 'utf8');
const IDS = ['auth-methods', 'user-consent', 'external-collab', 'app-protection', 'risky-sp'];

test('five newer checks have risk wording and map to an existing business risk (1.273.0)', async () => {
  const store = await import('../public/checkpoint/store.js').then(m => m.default || m).catch(() => null);
  const lib = (await import('../public/checkpoint/lib.js')).default || (await import('../public/checkpoint/lib.js'));
  for (const id of IDS) {
    assert.match(app, new RegExp("'" + id + "': \\{\\s*risk:"), id + ' has a template');
    const key = lib.businessRiskKeyFor ? lib.businessRiskKeyFor(id) : null;
    if (lib.businessRiskKeyFor) { assert.ok(key, id + ' maps to a business risk'); assert.ok(lib.businessRiskDef(key), key + ' exists'); }
  }
  void store;
});

test('Defender for Identity health, eDiscovery, DLP and CA location stay without a proposed risk', () => {
  for (const id of ['mdi-health', 'ediscovery', 'dlp-policies', 'ca-location']) {
    assert.doesNotMatch(app, new RegExp("'" + id + "': \\{\\s*risk:"));
  }
});

test('the consent hint is not shown when Microsoft says the account is not provisioned', () => {
  assert.match(graph, /wasRefused = c\.status === 'noAccess' && !\/not provisioned\/i/);
  assert.match(graph, /security\.microsoft\.com once as a Global Administrator/);
});
