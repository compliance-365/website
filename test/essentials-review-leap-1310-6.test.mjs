// 1.310.6: an Essential Eight rating made on 29 Feb is next due on 28 Feb a
// year on, not 1 March (one day late).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const L = createRequire(import.meta.url)('../public/checkpoint/lib.js');

test('review due date clamps to the end of a shorter month', () => {
  const r = { on: '2028-02-29', r: L.ESS_RATINGS ? L.ESS_RATINGS[1] : 'ML1' };
  assert.equal(L.essentialsReviewDue(r, 12), '2029-02-28');
  assert.equal(L.essentialsReviewDue({ on: '2026-08-31', r: r.r }, 6), '2027-02-28');
  assert.equal(L.essentialsReviewDue({ on: '2026-12-26', r: r.r }, 12), '2027-12-26');
});
