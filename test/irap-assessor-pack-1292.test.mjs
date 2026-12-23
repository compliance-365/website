// DISP/IRAP assessor pack (1.292.0): controls matrix, evidence index and plan of action.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
global.window = global.window || {};
const Lib = require('../public/checkpoint/lib.js');
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');

const defs = {
  'DISP-ISM-0041': { ism: 'ISM-0041', cat: 'documentation', sec: 'System-specific documentation', t: 'Systems have a system security plan.' },
  'DISP-ISM-1690': { ism: 'ISM-1690', cat: 'sys-mgmt', sec: 'Patching', t: 'Old patch rule.', withdrawn: true },
  'DISP-ISM-0252': { ism: 'ISM-0252', cat: 'personnel', sec: 'Training', t: 'Awareness training is undertaken.' }
};
const rows = [
  { id: 'DISP-ISM-0041', app: true, st: 'Implemented', own: 'Owner A', just: 'Plan approved by the AO.', evidenceUrl: 'https://x/ssp', verified: '2026-12-01', verifiedBy: 'Sam' },
  { id: 'DISP-ISM-0252', app: true, st: 'Implemented', own: 'Owner B', just: '', evidenceUrl: '', verified: '' },
  { id: 'DISP-ISM-1690', app: false, st: 'Not applicable', just: 'Withdrawn' },
  { id: 'NOT-IN-DEFS', app: true, st: 'Implemented' }
];

describe('controls matrix', () => {
  const m = Lib.irapControlsMatrix(rows, defs, { documentation: 'Documentation' });
  test('has a header and one row per known control, in order', () => {
    assert.equal(m[0][0], 'ISM control');
    assert.equal(m.length, 4);
    assert.equal(m[1][0], 'ISM-0041');
    assert.equal(m[1][1], 'Documentation');
  });
  test('keeps what the client recorded and leaves blanks blank', () => {
    assert.equal(m[1][7], 'Plan approved by the AO.');
    assert.equal(m[2][7], '', 'no statement is invented');
    assert.equal(m[2][9], '');
  });
  test('a not-applicable control carries its reason, not an implementation statement', () => {
    assert.equal(m[3][4], 'No');
    assert.equal(m[3][5], 'Not applicable');
    assert.equal(m[3][7], '');
    assert.equal(m[3][8], 'Withdrawn');
    assert.equal(m[3][12], 'Yes');
  });
});

describe('evidence index', () => {
  const e = Lib.irapEvidenceIndex(rows, defs);
  test('lists applicable controls only and flags what is missing', () => {
    assert.equal(e.length, 3);
    assert.equal(e[1][6], '');
    assert.equal(e[2][6], 'Marked implemented with no evidence linked');
  });
  test('flags linked evidence that was never verified', () => {
    const r = Lib.irapEvidenceIndex([{ id: 'DISP-ISM-0041', app: true, st: 'Implemented', evidenceUrl: 'u', verified: '' }], defs);
    assert.equal(r[1][6], 'Evidence linked but never verified');
  });
});

test('plan of action and milestones carries the findings', () => {
  const p = Lib.irapPoam([{ id: 'ACT-1', title: 'Fix', control: 'ISM-1504', pr: 'High', owner: 'O', due: '2027-01-31', status: 'Open', evidence: 'n' }]);
  assert.deepEqual(p[1], ['ACT-1', 'Fix', 'ISM-1504', 'High', 'O', '2027-01-31', 'Open', 'n']);
});

describe('the download', () => {
  test('is a read-only action wired to a button, and says it is not an assessment', () => {
    assert.ok(app.includes('irapAssessorPack: async function'));
    assert.ok(app.includes('data-action="App.irapAssessorPack"'));
    assert.ok(app.includes('not evidence of compliance'));
    assert.ok(!/MUTATING_ACTIONS[^;]*irapAssessorPack/.test(app));
  });
});

test('a cell that a spreadsheet would run as a formula is written as text', () => {
  const m = Lib.irapControlsMatrix([{ id: 'DISP-ISM-0041', app: true, st: 'Implemented', own: '=HYPERLINK("http://x")', just: '+cmd', evidenceUrl: 'https://x' }], defs, {});
  assert.equal(m[1][6], "'=HYPERLINK(\"http://x\")");
  assert.equal(m[1][7], "'+cmd");
  assert.equal(m[1][9], 'https://x');
  assert.equal(Lib.irapPoam([{ id: 'A', title: '@x' }])[1][1], "'@x");
});
