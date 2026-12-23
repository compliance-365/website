/* 1.298.0: a client without a module must see no change from that module's checks.
   They are out of the list and the score (relevantCheckDefs) and, now, out of the saved scan too. */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
const graph = readFileSync(new URL('../public/checkpoint/graph.js', import.meta.url), 'utf8');
describe('module-only checks leave no result without the module', () => {
  test('the four newest module-only checks are deleted from the stored results when the module is off', () => {
    assert.match(app, /\['ai-supplier', 'ai-incidents'\]\.forEach\(function \(k\) \{ delete S\.lastResults\[k\]; delete S\.lastNotes\[k\]; \}\)/);
    assert.match(app, /\['admin-mailbox', 'admin-inactive'\]\.forEach\(function \(k\) \{ delete S\.lastResults\[k\]; delete S\.lastNotes\[k\]; \}\)/);
  });
  test('the scan itself writes no Manual row for the two Essential Eight checks', () => {
    assert.ok(!/set\('admin-(mailbox|inactive)', 'manual', 'Measured when Essential Eight is licensed/.test(graph));
  });
  test('no Manual placeholder is written for the four any more', () => {
    assert.ok(!/out\['admin-mailbox'\] = e8Off/.test(app));
    assert.ok(!/out\['ai-(supplier|incidents)'\] = aiOn \?/.test(app));
  });
});
