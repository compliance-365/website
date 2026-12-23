// Essential Eight scan links, 1.294.0: no check may suggest that a maturity
// level is Implemented, because none of them can see everything a level asks
// for. A pass suggests In progress and a person confirms the rest.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import CheckpointLib from '../public/checkpoint/lib.js';

const file = new URL('../checkpoint-content/essential8.json', import.meta.url);
const have = existsSync(file);
const pack = have ? JSON.parse(readFileSync(file, 'utf8')) : null;
const skip = have ? false : 'checkpoint-content/ not present locally';

describe('Essential Eight scan links never claim a level outright', { skip }, () => {
  test('no check is a full link', () => {
    assert.deepEqual(pack.extra.checkE8, {});
  });
  test('the global administrator count evidences no level', () => {
    assert.equal(pack.extra.checkE8Partial.admins, undefined);
    ['E8.5', 'E8.5-ML1', 'E8.5-ML2', 'E8.5-ML3'].forEach((c) => assert.ok(!(pack.guidance[c].checks || []).includes('admins'), c));
  });
  test('backups stay self-assessed: no scan check maps to E8.8', () => {
    Object.entries(pack.extra.checkE8Partial).forEach(([id, codes]) => codes.forEach((c) => assert.ok(!c.startsWith('E8.8'), id + ' -> ' + c)));
  });
  test('every partial link names a level and is shown on that level', () => {
    Object.entries(pack.extra.checkE8Partial).forEach(([id, codes]) => codes.forEach((c) => {
      assert.match(c, /^E8\.[1-7]-ML[123]$/);
      assert.ok(pack.guidance[c].checks.includes(id), c + ' guidance should show ' + id);
    }));
  });
  test('a passing patch, application control, macro or MFA check suggests In progress, not Implemented', () => {
    const results = { 'patch-os': 'pass', 'patch-apps': 'pass', wdac: 'pass', macro: 'pass', 'mfa-all': 'pass', legacy: 'pass', 'mfa-registration': 'pass', 'legacy-auth-observed': 'pass' };
    const out = CheckpointLib.e8LevelSuggestions(pack.extra.checkE8, pack.extra.checkE8Partial, results, 2, {});
    ['E8.1-ML1', 'E8.2-ML1', 'E8.3-ML1', 'E8.6-ML1', 'E8.7-ML1'].forEach((c) => assert.equal(out[c] && out[c].st, 'In progress', c));
    Object.values(out).forEach((v) => assert.notEqual(v.st, 'Implemented'));
  });
  test('a failing partial check still shows as Not started on its level', () => {
    const out = CheckpointLib.e8LevelSuggestions(pack.extra.checkE8, pack.extra.checkE8Partial, { macro: 'fail' }, 2, {});
    assert.equal(out['E8.3-ML1'].st, 'Not started');
  });
});

describe('the notice for Essential Eight tenants (1.294.0)', () => {
  const { REG_UPDATES, regUpdatesFor } = CheckpointLib;
  test('only tenants with Essential Eight see it, and it changes no status', () => {
    const ids = (ent) => regUpdatesFor(REG_UPDATES, ent, {}, '2026-12-23').map((u) => u.id);
    assert.ok(ids(['essential8']).includes('2026-12-e8-wording'));
    assert.ok(!ids(['iso27001']).includes('2026-12-e8-wording'));
    assert.ok(!ids(['iso27001', 'iso42001', 'dispirap']).includes('2026-12-e8-wording'));
  });
});

describe('partial links added once the unmapped list became named (1.294.0)', { skip }, () => {
  test('privileged role activation and sign-in methods are partial only', () => {
    assert.deepEqual(pack.extra.checkE8Partial['pim-policy'], ['E8.5-ML2', 'E8.5-ML3', 'E8.7-ML2']);
    assert.deepEqual(pack.extra.checkE8Partial['auth-methods'], ['E8.7-ML1']);
  });
});

describe('a partial pass does not argue with a level a person confirmed', () => {
  const part = { 'patch-os': ['E8.6-ML1'], 'mfa-all': ['E8.7-ML1'] };
  test('flagged as partial-pass-only, and cleared when any contributing check is not a partial pass', () => {
    const a = CheckpointLib.e8LevelSuggestions({}, part, { 'patch-os': 'pass' }, 2, {});
    assert.equal(a['E8.6-ML1'].partialPassOnly, true);
    const b = CheckpointLib.e8LevelSuggestions({}, part, { 'patch-os': 'review' }, 2, {});
    assert.equal(b['E8.6-ML1'].partialPassOnly, false);
    const c = CheckpointLib.e8LevelSuggestions({ 'mfa-all': ['E8.7-ML1'] }, { legacy: ['E8.7-ML1'] }, { 'mfa-all': 'pass', legacy: 'pass' }, 2, {});
    assert.equal(c['E8.7-ML1'].partialPassOnly, false);
  });
  test('the app skips the downgrade only for Implemented levels', () => {
    const fs = { readFileSync };
    const app = fs.readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
    assert.match(app, /entry\.partialPassOnly && ctrl\.st === 'Implemented'/);
  });
});

describe('tenants that already hold Essential Eight see the corrected level wording', () => {
  test('restoreFullControlTitles refreshes essential8 titles in memory only', () => {
    const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
    const fn = app.slice(app.indexOf('function restoreFullControlTitles'), app.indexOf('async function mergeLicensedPacks'));
    assert.match(fn, /c\.fw === 'essential8' && c\.t !== t\) c\.t = t/);
    assert.ok(!/updateItem|patchItem|spWrite|saveControl/.test(fn), 'it must not write to SharePoint');
  });
});
