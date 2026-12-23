// ISO 27701 (Checkpoint 1.290.0): scan evidence and status suggestions never
// reach the privacy process controls (A.1, A.2); A.3 still follows ISO 27001;
// a tenant without ISO 27701 sees exactly what it saw before.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
global.window = global.window || {};
window.CHECKPOINT_CONFIG = window.CHECKPOINT_CONFIG || { scopesProvision: [] };
require('../public/checkpoint/store.js');
require('../public/checkpoint/lib.js');
const L = window.CheckpointLib;

const packUrl = new URL('../checkpoint-content/iso27701.json', import.meta.url);
const have = existsSync(packUrl);
const pack = have ? JSON.parse(readFileSync(packUrl, 'utf8')) : null;

function controlsWith701() {
  const base = window.FRAMEWORKS.iso27001.controls.map((c) => ({ fw: 'iso27001', id: c.code, t: c.t, map: c.map, app: true, st: 'Not started' }));
  const p = pack.framework.controls.map((c) => ({ fw: 'iso27701', id: c.code, t: c.t, map: c.map, app: true, st: 'Not started' }));
  return { base, all: base.concat(p) };
}

describe('privacy process controls take no scan evidence', { skip: !have }, () => {
  test('no posture check reaches any A.1 or A.2 control', () => {
    const { all } = controlsWith701();
    const ent = { iso27001: true, iso27701: true };
    Object.keys(window.CHECK_CONTROLS).forEach((id) => {
      L.controlsForCheck(id, { checkControls: window.CHECK_CONTROLS, controls: all, entitlements: ent }).forEach((c) => {
        assert.ok(!(c.fw === 'iso27701' && /^A\.[12]\./.test(c.id)), id + ' reached ' + c.id);
      });
    });
  });
  test('shared security controls (A.3) still follow their ISO 27001 twin', () => {
    const { all } = controlsWith701();
    const hit = L.controlsForCheck('mfa-all', { checkControls: window.CHECK_CONTROLS, controls: all, entitlements: { iso27001: true, iso27701: true } });
    assert.ok(hit.some((c) => c.fw === 'iso27701' && c.id === 'A.3.23'));
  });
  test('an implemented ISO 27001 control proposes nothing for A.1 or A.2', () => {
    const { all } = controlsWith701();
    ['A.5.14', 'A.5.19', 'A.8.10', 'A.8.15', 'A.8.24', 'A.5.34'].forEach((code) => {
      const src = all.find((c) => c.fw === 'iso27001' && c.id === code);
      const out = L.crossFrameworkStatusSuggestions(Object.assign({}, src, { st: 'Implemented', evidenceUrl: 'https://x.example/e' }), { controls: all, entitlements: { iso27001: true, iso27701: true } });
      out.forEach((o) => assert.ok(!(o.fw === 'iso27701' && /^A\.[12]\./.test(o.code)), code + ' -> ' + o.code));
    });
  });
  test('a privacy process control never proposes onto others', () => {
    const { all } = controlsWith701();
    const src = all.find((c) => c.id === 'A.1.5.5');
    assert.deepEqual(L.crossFrameworkStatusSuggestions(Object.assign({}, src, { st: 'Implemented', evidenceUrl: 'https://x.example/e' }), { controls: all, entitlements: { iso27001: true, iso27701: true } }), []);
  });
  test('ISO 27001 only: the same checks reach the same ISO 27001 controls', () => {
    const { base } = controlsWith701();
    const out = L.controlsForCheck('email-spf', { checkControls: window.CHECK_CONTROLS, controls: base, entitlements: { iso27001: true } });
    assert.deepEqual(out.map((c) => c.id), ['A.5.14']);
  });
});

describe('ISO 27701 pack', { skip: !have }, () => {
  test('no A.1 or A.2 control points at a Defence control', () => {
    pack.framework.controls.forEach((c) => assert.doesNotMatch(c.map || '', /DISP\./, c.code));
  });
  test('every A.3 check mapping agrees with the ISO 27001 twin', () => {
    const twin = {};
    window.FRAMEWORKS.iso27001.controls.forEach((c) => { const m = /ISO27701 (A\.3\.\d+)/.exec(c.map || ''); if (m) twin[c.code] = m[1]; });
    const full = pack.extra.checkIso27701, part = pack.extra.checkIso27701Partial;
    const missing = [];
    Object.keys(window.CHECK_CONTROLS).forEach((id) => {
      window.CHECK_CONTROLS[id].map((c) => twin[c]).filter(Boolean).forEach((a3) => {
        if (!((full[id] || []).includes(a3) || (part[id] || []).includes(a3))) missing.push(id + ' ' + a3);
      });
    });
    assert.deepEqual(missing, []);
  });
  test('scan panels on privacy process controls hold no unrelated checks', () => {
    ['policy', 'device', 'backup', 'device-encryption'].forEach((bad) => {
      Object.keys(pack.guidance).filter((k) => /^A\.[12]\./.test(k)).forEach((k) => assert.ok(!pack.guidance[k].checks.includes(bad), k + ' shows ' + bad));
    });
  });
  test('the SoA reason for an unexplained privacy control is not ISO 27002', () => {
    const r = L.soaInclusionReasons({ fw: 'iso27701', id: 'A.1.5.5', app: true }, {});
    assert.doesNotMatch(r.join(' '), /27002/);
  });
});
