// Asset register: an asset the ISMS does not cover can be marked Not in
// scope with a reason. It stays on the register, drops out of the owner,
// classification, review and tidy counts, and a sync leaves it there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import L from '../public/checkpoint/lib.js';

const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
const store = readFileSync(new URL('../public/checkpoint/store.js', import.meta.url), 'utf8');

const assets = [
  { id: 'AST-1', name: 'HubSpot', type: 'Application', owner: '', status: 'Active', source: 'Entra', sourceId: 'hs' },
  { id: 'AST-2', name: 'PnP PowerShell', type: 'Application', owner: '', status: 'Not in scope', source: 'Entra', sourceId: 'pnp', scope: { reason: 'Admin tooling', by: 'Matt', date: '2026-12-01' } },
  { id: 'AST-3', name: 'Old laptop', type: 'Device', owner: 'a', status: 'Retired', source: 'Intune', sourceId: 'lt' },
];

test('not-in-scope assets are counted apart and left out of the gaps', () => {
  const s = L.assetRegisterSummary(assets, '2026-12-01', 365);
  assert.equal(s.total, 1);
  assert.equal(s.noOwner, 1);
  assert.equal(s.notInScope, 1);
  assert.equal(s.retired, 1);
  assert.equal(L.ASSET_NOT_IN_SCOPE, 'Not in scope');
});

test('a sync leaves a not-in-scope asset alone, even if found again', () => {
  const list = assets.map((a) => ({ ...a }));
  const r = L.mergeDiscoveredAssets(list, [{ source: 'Entra', sourceId: 'pnp', name: 'PnP PowerShell renamed', type: 'Application' }, { source: 'Entra', sourceId: 'hs', name: 'HubSpot', type: 'Application' }], '2026-12-02');
  const pnp = list.find((a) => a.sourceId === 'pnp');
  assert.equal(pnp.status, 'Not in scope');
  assert.equal(pnp.name, 'PnP PowerShell');
  assert.ok(!r.toUpdate.includes(pnp));
  assert.equal(r.toAdd.length, 0);
});

test('the reason is stored, required, shown and reversible; bulk owner and bulk out-of-scope exist', () => {
  assert.match(store, /\{ name: 'Scope', text: \{ allowMultipleLines: true \} \}/);
  assert.match(store, /Assets: \['Retirement', 'Scope'\]/);
  assert.match(store, /Scope: a\.scope \? JSON\.stringify\(a\.scope\) : ''/);
  assert.match(app, /'Say why it is not in scope\.'/);
  assert.match(app, /markAssetsOutOfScope: async function/);
  assert.match(app, /bringAssetIntoScope: async function/);
  assert.match(app, /bulkAssetOwner: async function/);
  for (const a of ['markAssetsOutOfScope', 'bringAssetIntoScope', 'bulkAssetOwner']) assert.match(app, new RegExp("MUTATING_ACTIONS = new Set\\(\\[[\\s\\S]*'" + a + "'"), a);
});
