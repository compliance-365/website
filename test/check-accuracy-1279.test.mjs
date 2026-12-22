import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const read = (f) => fs.readFileSync(new URL('../public/checkpoint/' + f, import.meta.url), 'utf8');
const Lib = require('../public/checkpoint/lib.js');

test('a Secure Score control matched only by name never clears a check, in the scan and the monitor', () => {
  for (const f of ['graph.js', 'azure/PostureMonitor/index.js']) {
    assert.ok(/pct >= 85 && exactHits\.length \? 'pass'/.test(read(f)), f);
  }
});

test('with no devices enrolled the device checks are Manual in the scan and the monitor', () => {
  for (const f of ['graph.js', 'azure/PostureMonitor/index.js']) {
    const s = read(f);
    assert.ok(s.includes("set('device', 'manual'"), f);
    assert.ok(s.includes("set('device-checkin', 'manual'"), f);
  }
});

test('privileged role changes count only roles marked privileged; unnamed roles are kept', () => {
  const rec = (role, id) => ({ activityDisplayName: 'Add member to role', activityDateTime: '2026-12-20T00:00:00Z',
    targetResources: [{ type: 'Role', displayName: role, id }, { type: 'User', userPrincipalName: 'a@x.com' }] });
  const priv = { ids: { r1: true }, names: { 'global administrator': true } };
  const r = Lib.privRoleChangeResult([rec('Global Administrator', 'r1'), rec('Directory Readers', 'r2'), { activityDisplayName: 'Add member to role', targetResources: [] }], priv);
  assert.equal(r.count, 2);
  assert.equal(Lib.privRoleChangeResult([rec('Directory Readers', 'r2')], priv).result, 'pass');
  assert.equal(Lib.privRoleChangeResult([rec('Directory Readers', 'r2')], null).count, 1);
});

test('incidents someone has picked up still count as open but are never overdue for triage', () => {
  for (const f of ['graph.js', 'azure/PostureMonitor/index.js']) {
    const s = read(f);
    assert.ok(s.includes("status eq 'active' or status eq 'inProgress'"), f);
  }
  assert.ok(read('lib.js').includes("i.status === 'inProgress'"));
});

test('access reviews are clear only when one is running or completed', () => {
  for (const f of ['graph.js', 'azure/PostureMonitor/index.js']) {
    const s = read(f);
    assert.ok(s.includes('InProgress|Completed|Completing'), f);
    assert.ok(s.includes('none has started or completed a review yet'), f);
  }
});

test('version and changelog are in step', () => {
  /* Later releases keep the 1.279.0 entry and move VERSION on. */
  assert.ok(read('changelog.js').includes("version: '1.279.0'"));
  assert.equal(read('changelog.js').match(/version: '([\d.]+)'/)[1], read('VERSION').trim());
});
