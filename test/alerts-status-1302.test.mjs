// 1.302.0: Microsoft rejected the alert read on a real tenant ("'newAlert' is not a valid enumeration type constant").
// The valid untouched status is 'new'. The check now asks for 'new' and still reads the old name if it is ever returned.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
global.window = global.window || {};
require('../public/checkpoint/lib.js');
const L = global.window.CheckpointLib;
const graph = fs.readFileSync(new URL('../public/checkpoint/graph.js', import.meta.url), 'utf8');
test('the alert read uses a status Microsoft accepts', () => {
  assert.ok(!/status eq 'newAlert'/.test(graph));
  assert.match(graph, /alerts_v2\?\$filter=status eq 'new' or status eq 'inProgress'/);
});
test('untouched alerts are counted under either name', () => {
  const old = new Date(Date.now() - 10 * 86400000).toISOString();
  for (const st of ['new', 'newAlert']) {
    const r = L.alertTriageResult([{ id: 'a', status: st, severity: 'high', createdDateTime: old }], 5, Date.now());
    assert.equal(r.open, 1); assert.equal(r.highUntouched, 1); assert.equal(r.stale, 1);
  }
});
