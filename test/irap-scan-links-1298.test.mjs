// Release 1.298.0: scan links for the DISP/IRAP ISM controls. A passing check suggests
// In progress (almost always) and never marks a control Implemented for a person;
// ISO 27001 is not a route to these controls.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
global.window = global.window || {};
window.CHECKPOINT_CONFIG = window.CHECKPOINT_CONFIG || { scopesProvision: [] };
require('../public/checkpoint/store.js');
const Lib = require('../public/checkpoint/lib.js');
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');

describe('what the scan says about each ISM control', () => {
  const full = { 'email-spf': ['DISP-ISM-0574'] };
  const partial = { 'email-spf': ['DISP-ISM-1183'], 'mfa-all': ['DISP-ISM-1504'], 'mfa-priv': ['DISP-ISM-1504'] };
  test('a full link that passes is not partial; a partial link that passes is', () => {
    const r = Lib.ismScanEvidence(full, partial, { 'email-spf': 'pass', 'mfa-all': 'pass', 'mfa-priv': 'pass' });
    assert.deepEqual(r['DISP-ISM-0574'], { result: 'pass', partial: false });
    assert.deepEqual(r['DISP-ISM-1183'], { result: 'pass', partial: true });
    assert.deepEqual(r['DISP-ISM-1504'], { result: 'pass', partial: true });
  });
  test('worst result wins when several checks speak to one control', () => {
    const r = Lib.ismScanEvidence(full, partial, { 'mfa-all': 'pass', 'mfa-priv': 'fail' });
    assert.equal(r['DISP-ISM-1504'].result, 'fail');
  });
  test('review, manual and not scanned say nothing', () => {
    const r = Lib.ismScanEvidence(full, partial, { 'email-spf': 'review', 'mfa-all': 'manual', 'mfa-priv': null });
    assert.deepEqual(r, {});
  });
  test('feeds the evidence quality rating: Fair at most, Poor when partial, never Good', () => {
    const r = Lib.ismScanEvidence(full, partial, { 'email-spf': 'pass', 'mfa-all': 'pass' });
    assert.equal(Lib.irapEvidenceQuality({}, r['DISP-ISM-0574']).level, 'Fair');
    assert.equal(Lib.irapEvidenceQuality({}, r['DISP-ISM-1504']).level, 'Poor');
  });
});

describe('wiring', () => {
  test('the scan proposes, a person confirms or dismisses, and both are guarded as writes', () => {
    assert.match(app, /dispirap: \{ action: 'Dispirap', key: 'dispirapProposed' \}/);
    assert.match(app, /'confirmDispirapSuggestion', 'dismissDispirapSuggestion'/);
    assert.match(app, /confirmDispirapSuggestion: async function/);
    assert.match(app, /dismissDispirapSuggestion: function/);
    assert.match(app, /flatSuggestions\(window\.CHECK_DISPIRAP, window\.CHECK_DISPIRAP_PARTIAL/);
    assert.match(app, /S\.entitlements\.dispirap && window\.CHECK_DISPIRAP/);
  });
  test('the tables load from the dispirap pack only', () => {
    assert.match(app, /moduleId === 'dispirap' && content\.extra && content\.extra\.checkDispirap\)/);
  });
  test('the tables start empty, so nothing is suggested until the module is licensed', () => {
    assert.deepEqual(window.CHECK_DISPIRAP, {});
    assert.deepEqual(window.CHECK_DISPIRAP_PARTIAL, {});
  });
});

const packPath = new URL('../checkpoint-content/dispirap.json', import.meta.url);
describe('the shipped link map', { skip: !existsSync(packPath) && 'content pack not checked out' }, () => {
  const pack = existsSync(packPath) ? JSON.parse(readFileSync(packPath, 'utf8')) : null;
  const full = pack && pack.extra.checkDispirap, partial = pack && pack.extra.checkDispirapPartial;
  const rows = {};
  if (pack) pack.extra.ismControls.forEach((r) => { rows[r.code] = r; });
  const defs = {};
  window.CHECK_DEFS.forEach((d) => { defs[d.id] = d; });
  test('every link names a real, scored check and a live ISM control', () => {
    for (const [k, t] of Object.entries({ full, partial })) for (const [id, codes] of Object.entries(t)) {
      assert.ok(defs[id], k + ': no such check ' + id);
      assert.notEqual(defs[id].scored, false, id + ' is unscored, so it could never fire');
      codes.forEach((c) => { assert.ok(rows[c], k + ': no such control ' + c); assert.ok(!rows[c].withdrawn, c + ' is withdrawn'); });
    }
  });
  test('only SPF and DKIM are full links, because the ISM wording is exactly what the check reads', () => {
    assert.deepEqual(Object.keys(full).sort(), ['email-dkim', 'email-spf']);
    assert.deepEqual(full['email-spf'], ['DISP-ISM-0574']);
    assert.deepEqual(full['email-dkim'], ['DISP-ISM-0861']);
  });
  test('a control is never both full and partial, and the reach is as reported', () => {
    const f = new Set(Object.values(full).flat()), p = new Set(Object.values(partial).flat());
    for (const c of p) assert.ok(!f.has(c), c);
    assert.equal(f.size, 2);
    assert.equal(p.size, 36);
  });
  test('no check reaches an ISM control through ISO 27001 wording', () => {
    for (const c of Object.values(full).concat(Object.values(partial)).flat()) assert.match(c, /^DISP-ISM-\d{4}$/);
  });
});
