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
