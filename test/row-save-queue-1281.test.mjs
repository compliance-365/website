// Checkpoint 1.281.0: MineGuard 23 Dec 2026 "resource has changed since the
// caller last read it" (412) on updateClause (Start here) and updateControl
// (SoA). Two saves to one row at once; saves to a row now queue, and a 412
// is re-checked and retried once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL('../public/checkpoint/' + f, import.meta.url), 'utf8');
const store = read('store.js'), app = read('app.js');

test('row saves go through a per-row queue', () => {
  assert.match(store, /function inRowQueue\(key, fn\)/);
  assert.match(store, /return inRowQueue\(k \+ '\|' \+ rec\._sp,/);
  assert.match(store, /return inRowQueue\(k \+ '\|' \+ itemId,/);
});
test('a 412 is re-checked against the other change and retried once', () => {
  assert.match(store, /e\.status !== 412\) throw e;\s*await refuseStaleWrite\(/);
});
test('queue runs saves in order, one at a time, and survives a failure', async () => {
  const m = store.match(/var rowQueues = \{\};[\s\S]*?\n  \}\n/);
  const inRowQueue = new Function(m[0] + '; return inRowQueue;')();
  const order = [];
  const slow = (n, ms, fail) => inRowQueue('r', async () => { order.push('s' + n); await new Promise((r) => setTimeout(r, ms)); order.push('e' + n); if (fail) throw new Error('x'); });
  const a = slow(1, 30, true), b = slow(2, 5), c = inRowQueue('other', async () => order.push('o'));
  await assert.rejects(a);
  await b; await c;
  assert.deepEqual(order.filter((x) => x !== 'o'), ['s1', 'e1', 's2', 'e2']);
  assert.ok(order.indexOf('o') < order.indexOf('e1'), 'a different row is not held up');
});
test('a control status change that fails to save is not audited', () => {
  assert.match(app, /c\.st = prevSt; renderSoa\(\); refreshControlDrawer\(key\); return; \}/);
});
