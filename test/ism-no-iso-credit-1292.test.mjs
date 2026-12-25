// Release 1.295.0: nothing in ISO 27001 or any other framework gives an ISM control a status,
// evidence or a head start. ASD: a mapping is a starting point, not evidence; and ISO 27001 never
// meets the ISM on its own. Applies to the ISM modules (DISP/IRAP ISM rows, RFFR ISM rows) only.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
global.window = global.window || {};
const Lib = require('../public/checkpoint/lib.js');

const iso = { fw: 'iso27001', id: 'A.8.2', app: true, st: 'Implemented', evidenceUrl: 'https://x/e', map: 'SOC2 CC6.3' };
const soc = { fw: 'soc2', id: 'CC6.3', app: true, st: 'Not started', map: 'ISO27001 A.8.2' };
const rffrIsm = { fw: 'rffr', id: 'ISM-1508', app: true, st: 'Not started', map: 'ISO27001 A.8.2 · E8.5' };
const dispIsm = { fw: 'dispirap', id: 'DISP-ISM-1508', app: true, st: 'Not started', map: 'ISO27001 A.8.2' };
const dispIsmWorded = { fw: 'dispirap', id: 'DISP.23', app: true, st: 'Not started', map: 'ISO27001 A.8.2' };
const dispMembership = { fw: 'dispirap', id: 'DISP.4', app: true, st: 'Not started', map: 'ISO27001 A.8.2' };
const controls = [iso, soc, rffrIsm, dispIsm, dispIsmWorded, dispMembership];
const ctx = { controls, entitlements: { iso27001: true, soc2: true, rffr: true, dispirap: true }, sameLinks: controls.flatMap((a) => Lib.parseMapTokens(a.map).map((r) => a.fw + '|' + a.id + '~' + r.fw + '|' + r.code)) };

describe('no status crosses from ISO 27001 into an ISM control', () => {
  const sug = Lib.crossFrameworkStatusSuggestions(iso, ctx).map((p) => p.fw + '|' + p.code);
  test('SOC 2 still gets the suggestion, as before', () => { assert.ok(sug.includes('soc2|CC6.3')); });
  test('RFFR ISM rows, DISP ISM rows and the DISP rows that restate an ISM control get none', () => {
    assert.ok(!sug.includes('rffr|ISM-1508'));
    assert.ok(!sug.includes('dispirap|DISP-ISM-1508'));
    assert.ok(!sug.includes('dispirap|DISP.23'));
  });
  test('DISP membership rows (not ISM wording) are unchanged', () => { assert.ok(sug.includes('dispirap|DISP.4')); });
});

describe('no shared evidence flows from ISO 27001 into an ISM control', () => {
  const ids = (start) => Lib.sharedEvidenceClosure(start, ctx).map((c) => c.fw + '|' + c.id);
  test('from an ISO or SOC 2 control the ISM rows are left out', () => {
    for (const s of [iso, soc]) {
      const r = ids(s);
      assert.ok(!r.includes('rffr|ISM-1508'), s.id);
      assert.ok(!r.includes('dispirap|DISP-ISM-1508'), s.id);
      assert.ok(!r.includes('dispirap|DISP.23'), s.id);
    }
  });
  test('the rest of the closure is as before', () => {
    assert.ok(ids(iso).includes('soc2|CC6.3'));
    assert.ok(ids(iso).includes('dispirap|DISP.4'));
  });
  test('starting from an ISM control still shows what it satisfies', () => {
    assert.ok(ids(rffrIsm).includes('iso27001|A.8.2'));
  });
});

describe('a scan result recorded against an ISO control does not land on an ISM control', () => {
  test('controlsForCheck skips ISM rows reached through an ISO control\u2019s map', () => {
    const isoWithMap = { fw: 'iso27001', id: 'A.8.2', app: true, st: 'Not started', map: 'SOC2 CC6.3 · DISP.4' };
    const ismTarget = { fw: 'dispirap', id: 'DISP.23', app: true, st: 'Not started' };
    const r = Lib.controlsForCheck('x', { checkControls: { x: ['A.8.2'] }, controls: [isoWithMap, soc, ismTarget, { fw: 'dispirap', id: 'DISP.4', app: true }], entitlements: { iso27001: true, soc2: true, dispirap: true } }).map((c) => c.id);
    assert.ok(r.includes('A.8.2') && r.includes('CC6.3') && r.includes('DISP.4'));
    assert.ok(!r.includes('DISP.23'));
  });
});

describe('the Frameworks page gives no head start towards an ISM control, but keeps it for the rest', () => {
  const sources = [{ app: true, st: 'Implemented', mapsTo: 'DISP.4' }, { app: true, st: 'Implemented', mapsTo: 'DISP.23 · DISP.17' }];
  const items = [{ fw: 'dispirap', name: 'DISP', tag: '', on: false, rows: [], total: 34 }];
  const t = Lib.frameworkPortfolio(items, sources).tiles[0];
  test('DISP membership rows still count, the DISP rows that restate an ISM control do not', () => {
    assert.equal(t.covered, 1);
    assert.equal(t.linked, 1);
  });
  test('RFFR deed rows and ISO 27001 Annex A for RFFR are untouched by this rule', () => {
    assert.equal(Lib.crossFrameworkStatusSuggestions({ fw: 'iso27001', id: 'A.6.1', app: true, st: 'Implemented', evidenceUrl: 'u', map: '' }, { controls: [], entitlements: {} }).length, 0);
    const deed = { fw: 'rffr', id: 'RFFR-D1', app: true, st: 'Not started', map: 'ISO27001 A.6.1' };
    const isoRow = { fw: 'iso27001', id: 'A.6.1', app: true, st: 'Implemented', evidenceUrl: 'u', map: '' };
    const r = Lib.sharedEvidenceClosure(isoRow, { controls: [isoRow, deed], entitlements: { iso27001: true, rffr: true } }).map((c) => c.id);
    assert.ok(r.includes('RFFR-D1'), 'program deed rows still share ISO 27001 evidence');
  });
});
