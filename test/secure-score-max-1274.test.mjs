import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import lib from '../public/checkpoint/lib.js';
const require = createRequire(import.meta.url);
const monitor = require('../public/checkpoint/azure/PostureMonitor/index.js').__test || require('../public/checkpoint/azure/PostureMonitor/index.js');

test('Secure Score percentage uses the control profile maximum, not an invented one (1.274.0)', () => {
  const max = lib.secureScoreMaxByName([{ id: 'ForwardingBlocked', maxScore: 10 }, { id: 'Other', maxScore: 4 }]);
  assert.equal(lib.secureScoreHitsPct([{ controlName: 'ForwardingBlocked', score: 10 }], max), 100);
  assert.equal(lib.secureScoreHitsPct([{ controlName: 'ForwardingBlocked', score: 5 }, { controlName: 'Other', score: 0 }], max), 25);
});

test('with no known maximum the percentage is null so the check is Manual, never a false 0% Fail', () => {
  assert.equal(lib.secureScoreHitsPct([{ controlName: 'X', score: 9 }], {}), null);
  assert.equal(lib.secureScoreHitsPct([], {}), null);
});

test('the monitor copy gives the same answers as lib.js', () => {
  const profiles = [{ id: 'A', maxScore: 10 }, { id: 'B', maxScore: 5 }];
  assert.deepEqual(monitor.secureScoreMaxByName(profiles), lib.secureScoreMaxByName(profiles));
  const max = lib.secureScoreMaxByName(profiles);
  for (const hits of [[{ controlName: 'A', score: 3 }], [{ controlName: 'A', score: 10 }, { controlName: 'B', score: 0 }], [{ controlName: 'Z', score: 1 }], []]) {
    assert.equal(monitor.secureScoreHitsPct(hits, max), lib.secureScoreHitsPct(hits, max));
  }
});

import { readFileSync } from 'node:fs';
test('a Manual Microsoft check proposes no risk, register checks still do, and patch needs devices (1.274.0)', () => {
  const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
  assert.match(app, /if \(r === 'manual' && \['training', 'backup', 'bcp', 'supplier', 'policy', 'audit-review', 'incident-lessons', 'phish-sim'\]\.indexOf\(c\.id\) === -1\) return;/);
  const g = readFileSync(new URL('../public/checkpoint/graph.js', import.meta.url), 'utf8');
  assert.match(g, /Defender has no onboarded devices to assess/);
});
