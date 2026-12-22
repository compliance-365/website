import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import lib from '../public/checkpoint/lib.js';
const read = (p) => fs.readFileSync(new URL('../public/checkpoint/' + p, import.meta.url), 'utf8');

test('both Microsoft tenant IDs mark an app as Microsoft-owned, in the scan and the monitor (1.277.0)', () => {
  for (const f of ['graph.js', 'azure/PostureMonitor/index.js']) {
    const s = read(f);
    assert.ok(s.includes("'f8cdef31-a31e-4b4a-93e4-5f571e91255a'"), f);
    assert.ok(s.includes("'72f988bf-86f1-41af-91ab-2d7cd011db47'"), f);
    // Seen live: Graph Explorer is owned by cdc5aeea-..., which Microsoft does not document. That
    // tenant is NOT trusted as a whole; only Graph Explorer's exact app ID is.
    assert.ok(!/MS_TENANTS = \[[^\]]*cdc5aeea/.test(s), f + ' must not trust the undocumented tenant');
    assert.ok(s.includes("MS_APP_IDS = ['de8bc8b5-d9f9-48b1-a8ad-b748da725064']"), f);
    assert.ok(/MS_TENANTS\.indexOf\(/.test(s), f + ' matches by tenant ID only');
  }
});

test('no disabled accounts is Manual, not Pass or Review: nothing to assess, so no risk is proposed (1.278.0)', () => {
  const r = lib.leaverHygieneResult([{ id: '1', accountEnabled: true, userType: 'Member' }], {});
  assert.equal(r.result, 'manual');
  assert.ok(read('azure/PostureMonitor/index.js').includes("set('leaver', 'manual', 'Not assessed"));
});

test('return of assets (A.5.11) is no longer suggested from the leaver check', () => {
  assert.ok(!/'leaver': \[[^\]]*A\.5\.11/.test(read('store.js')));
});

test('the policy pass names the information security policy, and both copies agree', () => {
  const docs = [{ tplId: 'infosec-policy', status: 'Approved', version: '1.0', owner: 'A', nextReview: '2099-01-01', category: 'Policies & Procedures' }];
  const r = lib.policyCheckResult(docs, '2026-12-22');
  assert.equal(r.result, 'pass');
  assert.match(r.note, /^The information security policy is approved/);
  assert.ok(read('azure/PostureMonitor/index.js').includes("'The information security policy is approved'"));
});

test('device compliance policy check is Manual when no devices are enrolled, Fail otherwise (was Review before 1.279.0)', () => {
  for (const f of ['graph.js', 'azure/PostureMonitor/index.js']) {
    const s = read(f);
    assert.ok(/'pass' : fleetEmpty \? 'manual' : 'fail'/.test(s), f);
  }
});

test('an area heading always shows its clear count', () => {
  assert.ok(read('app.js').includes('if (counts.green) summaryParts.push(counts.green'));
});

test('an empty incident queue with no enrolled devices is Manual, not Pass, in the scan and the monitor', () => {
  for (const f of ['graph.js', 'azure/PostureMonitor/index.js']) {
    const s = read(f);
    assert.ok(/quietNoDevices = (tri\.active|active\.length) === 0 && fleetEmpty/.test(s), f);
    assert.ok(s.includes('an empty queue proves little'), f);
  }
});

test("Checkpoint's own admin-consented grants are named separately, with scopes and write access stated (1.278.0)", async () => {
  const { createRequire } = await import('node:module');
  const monitor = createRequire(import.meta.url)('../public/checkpoint/azure/PostureMonitor/index.js').__test;
  const grants = [
    { clientId: 'sp-own', scope: 'Files.ReadWrite.All Sites.FullControl.All User.Read', consentType: 'AllPrincipals' },
    { clientId: 'sp-own', scope: 'Mail.Send', consentType: 'Principal' },
    { clientId: 'sp-other', scope: 'Mail.Send', consentType: 'AllPrincipals' }
  ];
  const own = { 'sp-own': true };
  for (const fn of [lib.ownAppGrantSummary, monitor.ownAppGrantSummary]) {
    const r = fn(grants, own);
    assert.equal(r.admin.length, 1, 'only the admin-consented own grant is set aside');
    assert.deepEqual(r.scopes, ['Files.ReadWrite.All', 'Sites.FullControl.All']);
    assert.match(r.note, /Checkpoint itself/);
    assert.match(r.note, /write access/);
    assert.equal(fn(grants, {}).admin.length, 0, 'no own app known: nothing is set aside');
  }
  assert.equal(lib.ownAppGrantSummary(grants, own).note, monitor.ownAppGrantSummary(grants, own).note);
});

test('an app verified as Microsoft Corporation but owned by an unrecognised tenant is explained in the note (1.278.0)', () => {
  const s = read('graph.js');
  assert.ok(s.includes('is verified as Microsoft Corporation but its owner tenant is'));
});
