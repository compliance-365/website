// IRAP: who determined which ISM controls apply, reasons for those that do not, and accepted residual risks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
global.window = global.window || {};
require('../public/checkpoint/lib.js');
const L = global.window.CheckpointLib;
const app = fs.readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
const defs = { 'DISP-ISM-0001': { ism: 'ISM-0001', t: 'One', cat: 'x' }, 'DISP-ISM-0002': { ism: 'ISM-0002', t: 'Two' }, 'DISP-ISM-0003': { ism: 'ISM-0003', t: 'Gone', withdrawn: true } };
const rows = [{ id: 'DISP-ISM-0001', app: true }, { id: 'DISP-ISM-0002', app: false, just: 'No wireless in scope' }, { id: 'DISP-ISM-0003', app: false }];
test('not-applicable controls list reason, who and when from the audit log', () => {
  const log = [
    { action: 'Applicability toggled', targetId: 'dispirap|DISP-ISM-0002', actor: 'Old User', entryDateTime: '2026-12-01T01:00:00Z', after: 'Not applicable' },
    { action: 'Applicability toggled', targetId: 'dispirap|DISP-ISM-0002', actor: 'Sam Officer', entryDateTime: '2026-12-10T01:00:00Z', after: 'Not applicable' }
  ];
  const r = L.irapDeterminations(rows, defs, log, { by: 'Sam Officer, CISO', date: '2026-12-10', basis: 'PROTECTED' });
  assert.equal(r.summary.applicable, 1); assert.equal(r.summary.notApplicable, 1);
  assert.deepEqual(r.csv[1].slice(0, 6), ['ISM-0002', 'Two', 'Not applicable', 'No wireless in scope', 'Sam Officer', '2026-12-10']);
});
test('a control with no record says so, withdrawn controls are left out', () => {
  const r = L.irapDeterminations(rows, defs, [], {});
  assert.equal(r.csv.length, 2); assert.equal(r.csv[1][4], 'Not recorded'); assert.equal(r.summary.withoutRecord, 1);
});
test('accepted risks show rating then and now and flag a change', () => {
  const risks = [
    { id: 'R1', title: 'A', acceptedBy: 'AO', acceptedDate: '2026-12-01', acceptedScore: 12, resL: 3, resI: 4 },
    { id: 'R2', title: 'B', acceptedBy: 'AO', acceptedDate: '2026-12-01', acceptedScore: 4, resL: 4, resI: 4 },
    { id: 'R3', title: 'C' }
  ];
  const r = L.irapAcceptedRisks(risks, 'AO Name', []);
  assert.equal(r.count, 2); assert.equal(r.changed, 1);
  assert.match(r.csv[1][7], /^Yes/); assert.match(r.csv[2][7], /changed/);
});
test('wired into the pack, the SSP and the settings', () => {
  assert.match(app, /irap-applicability-determination\.csv/);
  assert.match(app, /irap-accepted-risks\.csv/);
  assert.match(app, /How the applicable controls were determined/);
  assert.match(app, /'recordIsmDetermination'/);
  assert.ok(!/recordIsmDetermination[\s\S]{0,3000}\bselected\b/.test(app.slice(app.indexOf('recordIsmDetermination: async'), app.indexOf('recordIsmDetermination: async') + 2500)));
});
