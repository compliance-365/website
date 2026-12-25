// Checkpoint 1.308.6: the wording used when a risk saved but some of its actions did not.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import CheckpointLib from '../public/checkpoint/lib.js';

test('names only the actions that saved, and says the rest did not', () => {
  const t = CheckpointLib.actionsPartialText(['ACT-010'], 3, 'R-005');
  assert.match(t, /only 1 of 3 action\(s\) were created: ACT-010, linked to R-005/);
  assert.match(t, /did not save/);
});
test('with none saved it names no action', () => {
  const t = CheckpointLib.actionsPartialText([], 3, 'R-005');
  assert.match(t, /only 0 of 3/);
  assert.ok(!/ACT-/.test(t));
});
test('the all-saved wording is unchanged', () => {
  assert.equal(CheckpointLib.actionsCreatedText(['ACT-001', 'ACT-002'], 'R-001'), 'Open — 2 action(s) created: ACT-001, ACT-002, linked to R-001');
});
