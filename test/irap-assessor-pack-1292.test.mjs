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
  'DISP-ISM-0041': { ism: 'ISM-0041', cat: 'documentation', sec: 'System-specific documentation', topic: 'System security plan', rev: '5', updated: 'Dec-24', ap: ['NC', 'OS', 'P', 'S', 'TS'], t: 'Systems have a system security plan.' },
  'DISP-ISM-1690': { ism: 'ISM-1690', cat: 'sys-mgmt', sec: 'Patching', t: 'Old patch rule.', withdrawn: true },
  'DISP-ISM-0252': { ism: 'ISM-0252', cat: 'personnel', sec: 'Training', topic: 'Awareness', rev: '2', updated: 'Sep-23', ap: ['OS', 'P'], t: 'Awareness training is undertaken.' },
  'DISP-ISM-0001': { ism: 'ISM-0001', cat: 'roles', sec: 'CISO', topic: 'Role', rev: '1', updated: 'Dec-25', ap: ['P'], t: 'A CISO is appointed.' }
};
const rows = [
  { id: 'DISP-ISM-0041', app: true, st: 'Implemented', own: 'Owner A', just: 'Plan approved by the AO.', evidenceUrl: 'https://x/ssp', verified: '2026-12-01', verifiedBy: 'Sam' },
  { id: 'DISP-ISM-0252', app: true, st: 'In progress', own: 'Owner B', just: '', evidenceUrl: '', verified: '' },
  { id: 'DISP-ISM-0001', app: false, st: 'Not applicable', just: 'No CISO role in this system' },
  { id: 'DISP-ISM-1690', app: false, st: 'Not applicable', just: 'Withdrawn' },
  { id: 'NOT-IN-DEFS', app: true, st: 'Implemented' }
];

describe('controls matrix follows ASD\u2019s system security plan annex template', () => {
  const m = Lib.irapControlsMatrix(rows, defs, {});
  test('columns A to Q are ASD\u2019s, in ASD\u2019s order', () => {
    assert.deepEqual(m[0].slice(0, 17), ['Guideline', 'Section', 'Topic', 'Identifier', 'Revision', 'Updated', 'NC', 'OS', 'P', 'S', 'TS', 'Description',
      'Responsibility', 'Implementation Status', 'Implementation Source', 'Assessment Outcome', 'Assessment Comments']);
    assert.ok(m[0].slice(17).every((h) => /\(Checkpoint/.test(h)), 'Checkpoint columns come after Q and are labelled');
  });
  test('one row per known, current control, in ASD guideline order, withdrawn left out', () => {
    assert.equal(m.length, 4);
    assert.deepEqual(m.slice(1).map((r) => r[3]), ['ISM-0001', 'ISM-0041', 'ISM-0252']);
    assert.equal(m[1][0], 'Guidelines for cyber security roles');
  });
  test('classification columns say Yes only where ASD\u2019s catalogue does', () => {
    const r = m.find((x) => x[3] === 'ISM-0252');
    assert.deepEqual(r.slice(6, 11), ['', 'Yes', 'Yes', '', '']);
  });
  test('uses only ASD\u2019s own words, and leaves the assessor\u2019s columns alone', () => {
    const ok = {
      12: ['Not Determined', 'Not Applicable'], 13: ['Not Determined', 'Implemented', 'Not Implemented', 'Alternative Measures', 'Not Applicable'],
      14: ['Not Determined', 'Not Applicable'], 15: ['Not Assessed']
    };
    for (const r of m.slice(1)) for (const k of Object.keys(ok)) assert.ok(ok[k].includes(r[k]), r[3] + ' col ' + k + ': ' + r[k]);
    for (const r of m.slice(1)) { assert.equal(r[15], 'Not Assessed'); assert.equal(r[16], ''); }
  });
  test('Implemented only where the client said so; in progress is not claimed', () => {
    assert.equal(m.find((x) => x[3] === 'ISM-0041')[13], 'Implemented');
    assert.equal(m.find((x) => x[3] === 'ISM-0252')[13], 'Not Determined');
    assert.equal(m.find((x) => x[3] === 'ISM-0001')[13], 'Not Applicable');
  });
  test('keeps what the client recorded in Checkpoint\u2019s own columns, blanks stay blank', () => {
    const r = m.find((x) => x[3] === 'ISM-0041');
    assert.equal(r[17], 'Owner A');
    assert.equal(r[18], 'Plan approved by the AO.');
    assert.equal(r[20], 'https://x/ssp');
    const b = m.find((x) => x[3] === 'ISM-0252');
    assert.equal(b[18], '');
    assert.equal(b[20], '');
  });
  test('a not-applicable control carries its reason, not an implementation statement', () => {
    const r = m.find((x) => x[3] === 'ISM-0001');
    assert.equal(r[18], '');
    assert.equal(r[19], 'No CISO role in this system');
  });
});

describe('the annex as a spreadsheet', () => {
  test('is a zip with a workbook, a sheet named for the release and ASD\u2019s drop-downs', () => {
    assert.equal(Lib.ismReleaseLabel('2026.12.18'), 'December 2026');
    const raw = Lib.irapControlsMatrix(rows, defs, {}, true);
    const bytes = Lib.buildSspAnnexXlsx(raw, 'Controls - December 2026');
    const text = Buffer.from(bytes).toString('latin1');
    assert.equal(text.slice(0, 2), 'PK');
    for (const f of ['[Content_Types].xml', 'xl/workbook.xml', 'xl/worksheets/sheet1.xml']) assert.ok(text.includes(f), f);
    assert.ok(text.includes('Controls - December 2026'));
    assert.ok(text.includes('Not Determined,Implemented,Not Implemented,Alternative Measures,Not Applicable'));
    assert.ok(text.includes('Not Assessed,Fully Effective,Partially Effective,Not Effective,Insufficient Evidence,Not Applicable'));
  });
  test('writes text as text, so nothing runs as a formula, and escapes markup', () => {
    const raw = Lib.irapControlsMatrix([{ id: 'DISP-ISM-0041', app: true, st: 'Implemented', own: '=HYPERLINK("x")', just: '<b>&' }], defs, {}, true);
    const text = Buffer.from(Lib.buildSspAnnexXlsx(raw, 'S')).toString('latin1');
    assert.ok(text.includes('t="inlineStr"'));
    assert.ok(!/<f>/.test(text));
    assert.ok(text.includes('&lt;b&gt;&amp;'));
  });
});

describe('evidence index rates evidence by ASD\u2019s four levels, never over-rating', () => {
  const e = Lib.irapEvidenceIndex(rows, defs, {});
  test('lists applicable current controls only and flags what is missing', () => {
    assert.equal(e.length, 3);
    assert.equal(e[0][6], 'Evidence quality (ASD level)');
    const a = e.find((r) => r[0] === 'ISM-0041');
    assert.equal(a[8], '');
  });
  test('a document or written statement only is Poor, with a prompt for stronger evidence', () => {
    const a = e.find((r) => r[0] === 'ISM-0041');
    assert.equal(a[6], 'Poor');
    assert.match(a[7], /live setting|test result/);
    assert.equal(Lib.irapEvidenceQuality({ just: 'We have a policy' }, null).level, 'Poor');
  });
  test('nothing recorded is None', () => {
    assert.equal(Lib.irapEvidenceQuality({}, null).level, 'None');
    assert.equal(e.find((r) => r[0] === 'ISM-0252')[6], 'None');
  });
  test('a passing scan is Fair at most, a part-covering scan is Poor, a failing scan contradicts', () => {
    assert.equal(Lib.irapEvidenceQuality({ evidenceUrl: 'u' }, { result: 'pass' }).level, 'Fair');
    assert.equal(Lib.irapEvidenceQuality({ evidenceUrl: 'u' }, { result: 'pass', partial: true }).level, 'Poor');
    assert.equal(Lib.irapEvidenceQuality({ evidenceUrl: 'u' }, { result: 'fail' }).level, 'Contradicted by scan');
  });
  test('Good and Excellent are never awarded by Checkpoint', () => {
    for (const scan of [null, { result: 'pass' }, { result: 'pass', partial: true }, { result: 'fail' }, { result: 'manual' }])
      for (const c of [{}, { just: 'x' }, { evidenceUrl: 'u', verified: '2026-12-01' }]) assert.ok(!/^(Good|Excellent)$/.test(Lib.irapEvidenceQuality(c, scan).level));
  });
  test('flags linked evidence that was never verified', () => {
    const r = Lib.irapEvidenceIndex([{ id: 'DISP-ISM-0041', app: true, st: 'Implemented', evidenceUrl: 'u', verified: '' }], defs);
    assert.equal(r[1][8], 'Evidence linked but never verified');
  });
  test('marked implemented with no evidence is a gap', () => {
    const r = Lib.irapEvidenceIndex([{ id: 'DISP-ISM-0252', app: true, st: 'Implemented' }], defs);
    assert.equal(r[1][8], 'Marked implemented with no evidence linked');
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
  assert.equal(m[1][17], "'=HYPERLINK(\"http://x\")");
  assert.equal(m[1][18], "'+cmd");
  assert.equal(m[1][20], 'https://x');
  assert.equal(Lib.irapPoam([{ id: 'A', title: '@x' }])[1][1], "'@x");
});
