// Essential Eight admin-account checks, 1.299.0: results, partial links, and no effect outside Essential Eight.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import CheckpointLib from '../public/checkpoint/lib.js';

const DAY = 86400000;
const now = Date.parse('2026-12-23T00:00:00Z');
const ago = (d) => new Date(now - d * DAY).toISOString();
const P1 = '9aaf7827-d63c-4b61-89c3-182f06f82e5c', P2 = 'efb87545-963c-4e0d-99df-69c6916d9eb0', FOUNDATION = '113feb6c-3fe4-4440-bddc-54d774bf0318';
const box = [{ service: 'exchange', capabilityStatus: 'Enabled', servicePlanId: P1 }];

describe('adminMailboxResult', () => {
  test('passes when no administrator has an enabled Exchange plan', () => {
    const r = CheckpointLib.adminMailboxResult([{ id: '1', name: 'A', roles: ['Global Administrator'], plans: [{ service: 'exchange', capabilityStatus: 'Deleted', servicePlanId: P1 }, { service: 'SharePoint', capabilityStatus: 'Enabled' }] }]);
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

describe('adminMailboxResult on the shape of real licensed and unlicensed accounts (1.298.0)', () => {
  const ex = (id, st) => ({ service: 'exchange', capabilityStatus: st, servicePlanId: id });
  const other = (svc, st, id) => ({ service: svc, capabilityStatus: st, servicePlanId: id });
  /* Made-up ids and names throughout: only Microsoft's own public plan ids are real. */
  const u = (name, plans) => ({ id: 'user-' + name, name, roles: ['Global Administrator'], plans });
  const e5 = [ex(P1, 'Deleted'), ex(P2, 'Enabled'), ex(FOUNDATION, 'Enabled')]
    .concat(['11111111-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000002', '11111111-0000-4000-8000-000000000003'].map((id) => ex(id, 'Enabled')))
    .concat([other('SharePoint', 'Enabled', 'x1'), other('AADPremiumService', 'Enabled', 'x2')]);
  test('an E5-shaped account with Exchange Plan 2 enabled fails, whatever other exchange plans sit beside it', () => {
    const r = CheckpointLib.adminMailboxResult([u('Alex', e5)]);
    assert.equal(r.result, 'fail');
    assert.match(r.note, /Alex/);
    assert.doesNotMatch(r.note, /does not recognise/);
  });
  test('an account whose mailbox licence was removed (every exchange plan Deleted) passes', () => {
    const removed = [ex(P1, 'Deleted'), ex('22222222-0000-4000-8000-000000000001', 'Deleted'), ex('22222222-0000-4000-8000-000000000002', 'Deleted'), other('SharePoint', 'Deleted', 'x1'), other('AzureAnalysis', 'Enabled', 'x3')];
    assert.equal(CheckpointLib.adminMailboxResult([u('Blake', removed)]).result, 'pass');
  });
  test('Exchange Foundation alone (it comes with licences that have no mailbox) is not a mailbox', () => {
    assert.equal(CheckpointLib.adminMailboxResult([u('Casey', [ex(FOUNDATION, 'Enabled'), ex('922ba911-5694-4e99-a794-73aed9bfeec8', 'Enabled')])]).result, 'pass');
  });
  test('an add-on-only account with an exchange plan we do not recognise is Review and names the plan id, never a pass or a fail', () => {
    const r = CheckpointLib.adminMailboxResult([u('Drew', [ex('33333333-0000-4000-8000-000000000001', 'Enabled')])]);
    assert.equal(r.result, 'review');
    assert.match(r.note, /33333333-0000-4000-8000-000000000001/);
    assert.equal(r.accounts.length, 0);
  });
  test('Warning counts as a mailbox licence; Suspended and LockedOut are Review; Deleted is nothing', () => {
    assert.equal(CheckpointLib.adminMailboxResult([u('Eli', [ex(P1, 'Warning')])]).result, 'fail');
    assert.equal(CheckpointLib.adminMailboxResult([u('Fin', [ex(P1, 'Suspended')])]).result, 'review');
    assert.equal(CheckpointLib.adminMailboxResult([u('Gus', [ex(P2, 'LockedOut')])]).result, 'review');
    assert.equal(CheckpointLib.adminMailboxResult([u('Hal', [ex(P2, 'Deleted')])]).result, 'pass');
  });
  test('one confirmed mailbox among several accounts still fails and names only that account', () => {
    const r = CheckpointLib.adminMailboxResult([u('Ivy', e5), u('Jo', [ex(P1, 'Deleted')])]);
    assert.equal(r.result, 'fail');
    assert.doesNotMatch(r.note, /Jo/);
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
  test('an administrator with no signInActivity property at all (as Graph returns for some accounts) is flagged when older than 45 days, and says no sign-in is recorded', () => {
    const r = CheckpointLib.adminInactiveResult([{ id: 'a', accountEnabled: true, signInActivity: { lastSignInDateTime: ago(2) } }, { id: 'b', accountEnabled: true, createdDateTime: ago(120) }], roles, now);
    assert.equal(r.result, 'fail');
    assert.equal(r.accounts.length, 1);
    assert.match(r.note, /Idle/);
    assert.match(r.note, /no sign-in recorded/);
  });
  test('a missing signInActivity on an account newer than 45 days is not failed', () => {
    assert.equal(CheckpointLib.adminInactiveResult([{ id: 'a', accountEnabled: true, signInActivity: { lastSignInDateTime: ago(2) } }, { id: 'b', accountEnabled: true, createdDateTime: ago(10) }], roles, now).result, 'pass');
  });
  test('a missing signInActivity with no created date is flagged, never passed', () => {
    assert.equal(CheckpointLib.adminInactiveResult([{ id: 'b', accountEnabled: true }], roles, now).result, 'fail');
  });
  test('reads the same sign-in fields and created date as the dormant accounts check', () => {
    const g = readFileSync(new URL('../public/checkpoint/graph.js', import.meta.url), 'utf8');
    assert.ok((g.match(/\/users\?\$select=id,displayName,userPrincipalName,accountEnabled,userType,createdDateTime,signInActivity/g) || []).length >= 1);
    const lib = readFileSync(new URL('../public/checkpoint/lib.js', import.meta.url), 'utf8');
    assert.match(lib, /var last = newestSignInOf\(u\.signInActivity \|\| \{\}\);/);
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
    assert.equal(CheckpointLib.withUncheckedGroups(CheckpointLib.adminMailboxResult([{ id: 'u', name: 'Pat', roles: [], plans: box }]), gs).result, 'fail');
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
