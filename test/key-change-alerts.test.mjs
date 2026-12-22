// Key-change alerts (1.205.0): a new Global Administrator or an MFA
// coverage drop, alerted by the scheduled monitor even when no check's
// result changes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { keyChanges } = require('../public/checkpoint/azure/PostureMonitor/index.js').__test;
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('a Global Administrator added since the last scan is named', () => {
  const c = keyChanges({ globalAdmins: ['a@x', 'b@x'] }, { globalAdmins: ['a@x', 'b@x', 'c@x'] });
  assert.equal(c.length, 1);
  assert.equal(c[0].id, 'admins');
  assert.match(c[0].note, /c@x/);
  assert.deepEqual(keyChanges({ globalAdmins: ['a@x', 'b@x'] }, { globalAdmins: ['a@x'] }), []);
});

test('MFA coverage dropping by the threshold or more is an alert; less is not', () => {
  assert.equal(keyChanges({ mfaCapablePct: 98 }, { mfaCapablePct: 93 })[0].id, 'mfa-registration');
  assert.deepEqual(keyChanges({ mfaCapablePct: 98 }, { mfaCapablePct: 95 }), []);
  assert.equal(keyChanges({ mfaCapablePct: 98 }, { mfaCapablePct: 95 }, 3).length, 1);
});

test('silent when the previous scan recorded nothing to compare', () => {
  assert.deepEqual(keyChanges({}, { globalAdmins: ['a@x'], mfaCapablePct: 50 }), []);
  assert.deepEqual(keyChanges(undefined, { globalAdmins: ['a@x'] }), []);
});

test('the facts are saved with monitor and browser scans alike', () => {
  assert.match(read('public/checkpoint/azure/PostureMonitor/index.js'), /Detail: JSON\.stringify\(\{ results, notes, facts, source: 'automated' \}\)/);
  assert.match(read('public/checkpoint/app.js'), /var detail = JSON\.stringify\(\{ (v: [^,]+, )?results: S\.lastResults, notes: S\.lastNotes, facts: /);
  assert.match(read('public/checkpoint/graph.js'), /facts\.mfaCapablePct = raw\['mfa-registration'\]\.pct;/);
});
