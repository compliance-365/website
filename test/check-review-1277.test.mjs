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
    assert.ok(/MS_TENANTS\.indexOf\(/.test(s), f + ' matches by tenant ID only');
  }
});

test('no disabled accounts is Review, not Pass: it proves nothing about leavers (1.277.0)', () => {
  const r = lib.leaverHygieneResult([{ id: '1', accountEnabled: true, userType: 'Member' }], {});
  assert.equal(r.result, 'review');
  assert.ok(read('azure/PostureMonitor/index.js').includes("set('leaver', 'review', 'No disabled member accounts"));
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

test('device compliance policy check is Review when no devices are enrolled, Fail otherwise', () => {
  for (const f of ['graph.js', 'azure/PostureMonitor/index.js']) {
    const s = read(f);
    assert.ok(/'pass' : fleetEmpty \? 'review' : 'fail'/.test(s), f);
  }
});

test('an area heading always shows its clear count', () => {
  assert.ok(read('app.js').includes('if (counts.green) summaryParts.push(counts.green'));
});

test('an empty incident queue with no enrolled devices is Review, not Pass, in the scan and the monitor', () => {
  for (const f of ['graph.js', 'azure/PostureMonitor/index.js']) {
    const s = read(f);
    assert.ok(/quietNoDevices = (tri\.active|active\.length) === 0 && fleetEmpty/.test(s), f);
    assert.ok(s.includes('an empty queue proves little'), f);
  }
});
