// Essential Eight admin-account checks, 1.299.0: results, partial links, and no effect outside Essential Eight.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import CheckpointLib from '../public/checkpoint/lib.js';

const DAY = 86400000;
const now = Date.parse('2026-12-23T00:00:00Z');
const ago = (d) => new Date(now - d * DAY).toISOString();
const box = [{ service: 'exchange', capabilityStatus: 'Enabled' }];

describe('adminMailboxResult', () => {
  test('passes when no administrator has an enabled Exchange plan', () => {
    const r = CheckpointLib.adminMailboxResult([{ id: '1', name: 'A', roles: ['Global Administrator'], plans: [{ service: 'exchange', capabilityStatus: 'Deleted' }, { service: 'SharePoint', capabilityStatus: 'Enabled' }] }]);
    assert.equal(r.result, 'pass');
  });
  test('fails and names the administrator who has a mailbox', () => {
    const r = CheckpointLib.adminMailboxResult([{ id: '1', name: 'Pat', roles: ['Global Administrator'], plans: box }, { id: '2', name: 'Sam', roles: [], plans: [] }]);
    assert.equal(r.result, 'fail');
    assert.match(r.note, /Pat \(Global Administrator\)/);
    assert.match(r.note, /PIM/);
    assert.doesNotMatch(r.note, /Sam/);
  });
  test('is manual with no role data or unreadable plans, never a guessed pass', () => {
    assert.equal(CheckpointLib.adminMailboxResult([]).result, 'manual');
    assert.equal(CheckpointLib.adminMailboxResult([{ id: '1', name: 'A', plans: null }]).result, 'manual');
  });
  test('is review when some, but not all, accounts could be read and none has a mailbox', () => {
    assert.equal(CheckpointLib.adminMailboxResult([{ id: '1', name: 'A', plans: [] }, { id: '2', name: 'B', plans: null }]).result, 'review');
  });
});

describe('adminInactiveResult', () => {
  const roles = { a: { name: 'Active', roles: ['Global Administrator'] }, b: { name: 'Idle', roles: ['User Administrator'] } };
  test('uses ASD\'s 45 days', () => assert.equal(CheckpointLib.ADMIN_INACTIVE_DAYS, 45));
  test('passes when every enabled administrator signed in within 45 days', () => {
    const r = CheckpointLib.adminInactiveResult([{ id: 'a', accountEnabled: true, signInActivity: { lastSignInDateTime: ago(3) } }, { id: 'b', accountEnabled: true, signInActivity: { lastNonInteractiveSignInDateTime: ago(44) } }], roles, now);
    assert.equal(r.result, 'pass');
  });
  test('fails on 46 days and on never signed in, and counts a recent non-interactive sign-in as activity', () => {
    const r = CheckpointLib.adminInactiveResult([{ id: 'a', accountEnabled: true, signInActivity: { lastSignInDateTime: ago(46) } }, { id: 'b', accountEnabled: true, createdDateTime: ago(200), signInActivity: {} }], roles, now);
    assert.equal(r.result, 'fail');
    assert.equal(r.accounts.length, 2);
  });
  test('ignores disabled accounts and gives a new account time to sign in', () => {
    const r = CheckpointLib.adminInactiveResult([{ id: 'a', accountEnabled: false, signInActivity: {} }, { id: 'b', accountEnabled: true, createdDateTime: ago(5), signInActivity: {} }], roles, now);
    assert.equal(r.result, 'pass');
  });
  test('is manual with no role data', () => assert.equal(CheckpointLib.adminInactiveResult([], {}, now).result, 'manual'));
});

describe('adminAccountsFrom', () => {
  test('drops Directory Readers and guest roles but keeps Global Reader and roles that change things', () => {
    const out = CheckpointLib.adminAccountsFrom({
      a: { name: 'App reader', roles: ['Directory Readers'] },
      b: { name: 'Guest', roles: ['Guest User', 'Restricted Guest User'] },
      c: { name: 'Reader', roles: ['Global Reader', 'Directory Readers'] },
      d: { name: 'Device admin', roles: ['Azure AD Joined Device Local Administrator'] }
    });
    assert.deepEqual(Object.keys(out), ['c', 'd']);
    assert.deepEqual(out.c.roles, ['Global Reader']);
  });
  test('leaves out service principals and groups, and keeps users and members with no type', () => {
    const out = CheckpointLib.adminAccountsFrom({
      sp: { name: 'App', roles: ['Global Administrator'], odataType: '#microsoft.graph.servicePrincipal' },
      grp: { name: 'Group', roles: ['Global Administrator'], odataType: '#microsoft.graph.group' },
      u: { name: 'User', roles: ['Global Administrator'], odataType: '#microsoft.graph.user' },
      n: { name: 'Untyped', roles: ['Global Administrator'] }
    });
    assert.deepEqual(Object.keys(out), ['u', 'n']);
  });
  test('an empty or missing map gives an empty result', () => {
    assert.deepEqual(CheckpointLib.adminAccountsFrom(null), {});
  });
});

describe('groups that hold an administrator role', () => {
  const map = {
    g: { name: 'Helpdesk', roles: ['User Administrator', 'Directory Readers'], odataType: '#microsoft.graph.group' },
    r: { name: 'Readers', roles: ['Directory Readers'], odataType: '#microsoft.graph.group' },
    u: { name: 'Pat', roles: ['Global Administrator'], odataType: '#microsoft.graph.user' }
  };
  test('finds only groups with a role that counts', () => {
    const gs = CheckpointLib.adminGroupsFrom(map);
    assert.equal(gs.length, 1);
    assert.deepEqual(gs[0], { name: 'Helpdesk', roles: ['User Administrator'] });
  });
  test('a clean pass becomes Review and names the group, for both checks', () => {
    const gs = CheckpointLib.adminGroupsFrom(map);
    const a = CheckpointLib.withUncheckedGroups(CheckpointLib.adminMailboxResult([{ id: 'u', name: 'Pat', plans: [] }]), gs);
    const b = CheckpointLib.withUncheckedGroups(CheckpointLib.adminInactiveResult([{ id: 'u', accountEnabled: true, signInActivity: { lastSignInDateTime: ago(1) } }], CheckpointLib.adminAccountsFrom(map), now), gs);
    [a, b].forEach((r) => { assert.equal(r.result, 'review'); assert.match(r.note, /Helpdesk \(User Administrator\)/); assert.match(r.note, /not covered/); });
  });
  test('a fail stays a fail, and no groups changes nothing', () => {
    const gs = CheckpointLib.adminGroupsFrom(map);
    assert.equal(CheckpointLib.withUncheckedGroups(CheckpointLib.adminMailboxResult([{ id: 'u', name: 'Pat', roles: [], plans: [{ service: 'exchange', capabilityStatus: 'Enabled' }] }]), gs).result, 'fail');
    const plain = CheckpointLib.adminMailboxResult([{ id: 'u', name: 'Pat', plans: [] }]);
    assert.deepEqual(CheckpointLib.withUncheckedGroups(plain, []), plain);
  });
});

describe('registration and gating', () => {
  const defs = readFileSync(new URL('../public/checkpoint/store.js', import.meta.url), 'utf8');
  test('both checks require Essential Eight and map to ISO controls', () => {
    assert.match(defs, /id: 'admin-mailbox'[^\n]*requiresModule: 'essential8'/);
    assert.match(defs, /id: 'admin-inactive'[^\n]*requiresModule: 'essential8'/);
    assert.match(defs, /'admin-mailbox': \['A\.8\.2'\]/);
    assert.match(defs, /'admin-inactive': \['A\.5\.18'\]/);
  });
  test('app.js tells the scan whether Essential Eight is licensed and leaves no result otherwise (1.298.0)', () => {
    const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
    assert.match(app, /runPostureChecks\(null, S\.settings, \{ essential8: !!\(S\.entitlements && S\.entitlements\.essential8\) \}\)/);
    assert.match(app, /\['admin-mailbox', 'admin-inactive'\]\.forEach\(function \(k\) \{ delete S\.lastResults\[k\]/);
  });
  test('control drawers hide the two checks from clients without Essential Eight', () => {
    const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
    assert.match(app, /if \(def\.requiresModule && !\(S\.entitlements && S\.entitlements\[def\.requiresModule\]\)\) return '';/);
  });
  test('graph.js skips both reads unless Essential Eight is licensed', () => {
    const g = readFileSync(new URL('../public/checkpoint/graph.js', import.meta.url), 'utf8');
    assert.match(g, /if \(!\(opts && opts\.essential8\)\) \{\s+\/\* Writes nothing/);
  });
});

const file = new URL('../checkpoint-content/essential8.json', import.meta.url);
describe('Essential Eight pack links', { skip: existsSync(file) ? false : 'checkpoint-content/ not present locally' }, () => {
  const pack = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
  test('both are partial links on the right levels, never full', () => {
    assert.deepEqual(pack.extra.checkE8Partial['admin-mailbox'], ['E8.5-ML1']);
    assert.deepEqual(pack.extra.checkE8Partial['admin-inactive'], ['E8.5-ML2']);
    assert.deepEqual(pack.extra.checkE8, {});
  });
  test('a pass suggests In progress and a fail Not started', () => {
    const pass = CheckpointLib.e8LevelSuggestions(pack.extra.checkE8, pack.extra.checkE8Partial, { 'admin-mailbox': 'pass', 'admin-inactive': 'pass' }, 2, {});
    assert.equal(pass['E8.5-ML1'].st, 'In progress');
    assert.equal(pass['E8.5-ML2'].st, 'In progress');
    const fail = CheckpointLib.e8LevelSuggestions(pack.extra.checkE8, pack.extra.checkE8Partial, { 'admin-mailbox': 'fail' }, 2, {});
    assert.equal(fail['E8.5-ML1'].st, 'Not started');
  });
});
