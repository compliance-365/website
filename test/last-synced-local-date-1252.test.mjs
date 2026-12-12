// 1.252.0: a sync at 9:57am Brisbane on 12 Dec is 23:57 UTC on 11 Dec.
// The owner console showed "11 Dec". It must show the local day.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import Lib from '../public/checkpoint/lib.js';
test('sync stamp just before UTC midnight shows the Brisbane day', () => {
  assert.equal(Lib.normaliseDateInput('2026-12-11T23:57:50.000Z'), '2026-12-12');
});
test('date-only and midnight values keep their date', () => {
  assert.equal(Lib.normaliseDateInput('2026-12-10'), '2026-12-10');
  assert.equal(Lib.normaliseDateInput('2026-12-10T00:00:00.000Z'), '2026-12-10');
});
