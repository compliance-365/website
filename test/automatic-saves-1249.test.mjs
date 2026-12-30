// Checkpoint 1.249.0: what the two-window tests of the automatic saves
// found (test/robot/automatic-saves-1249.robot.mjs), pinned here so a
// later change cannot quietly undo the fixes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import CheckpointLib from '../public/checkpoint/lib.js';

const L = CheckpointLib;
const read = (f) => readFileSync(new URL('../public/checkpoint/' + f, import.meta.url), 'utf8');
const app = read('app.js'), store = read('store.js');

test('refIdRaceLost: the row SharePoint created first keeps the number', () => {
  const rows = [{ id: '7', fields: { RefId: 'R-008' } }, { id: '9', fields: { RefId: 'R-008' } }, { id: '8', fields: { RefId: 'R-009' } }];
  assert.equal(L.refIdRaceLost(rows, 'R-008', '9'), true, 'the later row gives way');
  assert.equal(L.refIdRaceLost(rows, 'R-008', '7'), false, 'the first row keeps it');
  assert.equal(L.refIdRaceLost(rows, 'R-009', '8'), false, 'no one else holds it');
  assert.equal(L.refIdRaceLost([], 'R-001', '1'), false);
  assert.equal(L.refIdRaceLost(null, 'R-001', '1'), false);
  assert.equal(L.refIdRaceLost([{ id: '10', fields: { RefId: 'R-1' } }], 'R-1', '9'), false, 'item ids compare as numbers');
  assert.equal(L.refIdRaceLost([{ id: '9', fields: { RefId: 'R-1' } }], 'R-1', '10'), true);
});

test('a number taken by another window: the add checks again after saving, and says which number', () => {
  assert.match(store, /if \(fields\.RefId && GUARDED_LISTS\[k\] && j && j\.id != null\) await settleIdRace\(k, fields\.RefId, j\.id\);/);
  assert.match(store, /e\.idTaken = id;/);
  assert.match(store, /if \(taken\.length\) throw idTakenError\(taken\[0\]\);/);
});

test('a CSV import takes the next free number instead of failing the row', () => {
  assert.match(app, /if \(e && e\.idTaken && tries < IMPORT_ID_RETRIES\) \{[\s\S]{0,160}base = Math\.max\(base \+ 1, reg\.maxId\(\) - added\.length\);\s*continue;/);
  assert.match(app, /var IMPORT_ID_RETRIES = 25;/);
});

test('automatic status and evidence changes are logged only once SharePoint has kept them', () => {
  assert.match(app, /function saveThenAudit\(save, entries\) \{/);
  // Each of these used to write its audit entry before the save.
  for (const re of [
    /saveThenAudit\(kind === 'control' \? Store\.updateControl\(rec\) : Store\.updateClause\(rec\), upEntries\)/,
    /saveThenAudit\(Store\.updateClause\(c\), entries\);[\s\S]{0,40}\}\);\s*renderClauses\(\); renderNavCounts\(\); renderDash\(\);/,
    /if \(entries\.length\) saveThenAudit\(Store\.updateControl\(c\), entries\);/,
    /saveThenAudit\(Store\.updateControl\(c\), \[\['Control status changed', 'Control', c\.fw \+ '\|' \+ c\.id, before, 'Implemented \(approved document is the control\)'\]\]\);/,
    /saveThenAudit\(Store\.updateControl\(ctl\), entries\);/,
    /saveThenAudit\(Store\.updateControl\(c\), \[\['Control status changed', 'Control', ckey, prevSt, 'Implemented \(policy approved, ticked by ' \+ /
  ]) assert.match(app, re);
  // Linking evidence by hand: saved, then logged.
  assert.match(app, /try \{ await Store\.updateControl\(c\); \} catch \(e\) \{ warn\(e\); \}\s*if \(bumped\) audit\('Control status changed', 'Control', key, prevSt, 'In progress \(evidence linked\)'\);/);
  assert.match(app, /try \{ await Store\.updateClause\(c\); \} catch \(e\) \{ warn\(e\); \}\s*if \(bumped\) audit\('Clause status changed', 'Clause', clauseLabel\(c\), prevSt, 'In progress \(evidence linked\)'\);/);
  // No status-change entry is written straight before a save any more.
  assert.doesNotMatch(app, /audit\('(Control|Clause) status changed'[^\n]*\n[^\n]*\n?\s*Store\.update(Control|Clause)\(\w+\)\.catch/);
});
