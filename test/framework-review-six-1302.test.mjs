/* Review of SOC 2, NIST CSF, CPS 234, Privacy Act, IS18 and RFFR (23 Dec 2026).
   1. SOC 2, NIST CSF and IS18 reuse the ISO 27001 documents, so a generated
      document must reach the controls those registers cross-reference to it.
      Before, a SOC 2-only client generated 15 documents and 0 of 61 controls
      got an evidence link or moved to In progress.
   2. SOC 2 gets the Incident Response Plan (CC7.3 to CC7.5) and NIST CSF gets
      the Supplier Security Policy (GV.SC).
   3. An ISO 27001-only client sees no change.
   4. Content: SOC 2 CC6.5 is about disposal of physical assets, not leavers. */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';

const require = createRequire(import.meta.url);
global.window = global.window || {};
window.CHECKPOINT_CONFIG = window.CHECKPOINT_CONFIG || { scopesProvision: [] };
require('../public/checkpoint/store.js');
require('../public/checkpoint/templates.js');
const L = require('../public/checkpoint/lib.js');

const pack = (fw) => {
  const p = new URL('../checkpoint-content/' + fw + '.json', import.meta.url);
  return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null;
};
const registries = () => {
  const r = { iso27001: window.FRAMEWORKS.iso27001 };
  for (const fw of ['soc2', 'nistcsf', 'is18']) { const p = pack(fw); if (p) r[fw] = p.framework; }
  return r;
};
const tpl = (id) => window.POLICY_TEMPLATES.find((t) => t.id === id);

describe('map parsing', () => {
  test('splits a register cross-reference into its frameworks', () => {
    assert.deepEqual(L.parseMapRefs('ISO27001 A.5.23 · A.8.24 · NIST PR.DS'), { ISO27001: ['A.5.23', 'A.8.24'], NIST: ['PR.DS'] });
    assert.deepEqual(L.parseMapRefs(''), {});
  });
});

describe('documents reach the controls of frameworks without templates', () => {
  test('an ISO 27001-only client gets no extra links', () => {
    assert.deepEqual(L.crossMappedControls(tpl('infosec-policy').controls, registries(), []), []);
  });
  test('the ISO 27001 Annex A side names the SOC 2 control', () => {
    const r = { iso27001: { controls: [{ code: 'A.5.1', map: 'SOC2 CC1.1 · NIST GV.PO' }] }, soc2: { controls: [{ code: 'CC1.1', map: '' }, { code: 'CC1.2', map: '' }] } };
    assert.deepEqual(L.crossMappedControls(['A.5.1'], r, ['soc2']), [{ fw: 'soc2', code: 'CC1.1' }]);
  });
  test('the framework side names the Annex A control', () => {
    const r = { iso27001: { controls: [{ code: 'A.5.1', map: '' }] }, soc2: { controls: [{ code: 'CC1.1', map: 'ISO27001 A.5.1 · NIST GV.PO' }, { code: 'CC1.2', map: 'ISO27001 A.5.4' }] } };
    assert.deepEqual(L.crossMappedControls(['A.5.1'], r, ['soc2']), [{ fw: 'soc2', code: 'CC1.1' }]);
  });
  test('the real SOC 2 and NIST registers are linked by the real document set', (t) => {
    const reg = registries();
    if (!reg.soc2 || !reg.nistcsf) return t.skip('content repo not linked');
    for (const fw of ['soc2', 'nistcsf']) {
      const codes = new Set();
      window.POLICY_TEMPLATES.filter((x) => (x.frameworks || []).includes(fw)).forEach((x) => (x.controls || []).forEach((c) => codes.add(c)));
      const hit = L.crossMappedControls([...codes], reg, [fw]);
      assert.ok(hit.length >= 18, fw + ' reached only ' + hit.length + ' controls');
    }
    const codes = new Set();
    window.POLICY_TEMPLATES.filter((x) => (x.frameworks || []).includes('soc2')).forEach((x) => (x.controls || []).forEach((c) => codes.add(c)));
    const soc = L.crossMappedControls([...codes], reg, ['soc2']).map((m) => m.code);
    for (const c of ['CC7.3', 'CC7.4', 'CC7.5']) assert.ok(soc.includes(c), c + ' has an incident response document behind it');
  });
});

describe('template sets', () => {
  test('SOC 2 gets the Incident Response Plan, NIST CSF the Supplier Security Policy', () => {
    assert.ok(tpl('incident-response-plan').frameworks.includes('soc2'));
    assert.ok(tpl('supplier-security-policy').frameworks.includes('nistcsf'));
  });
  test('ISO 27001 still gets every template it had', () => {
    for (const id of ['incident-response-plan', 'supplier-security-policy', 'infosec-policy']) assert.ok(tpl(id).frameworks.includes('iso27001'));
  });
});

describe('content', () => {
  test('SOC 2 CC6.5 is about disposal of physical assets and media', (t) => {
    const p = pack('soc2'); if (!p) return t.skip('content repo not linked');
    const c = p.framework.controls.find((x) => x.code === 'CC6.5');
    assert.match(c.t, /disposal/i);
    assert.doesNotMatch(c.t, /termination/i);
    assert.match(p.guidance['CC6.5'].how, /wipe|destroy/i);
  });
  test('scan links do not claim more than a guest review shows', (t) => {
    for (const [fw, key, bad] of [['is18', 'checkIs18Partial', ['IS18.6.1', 'IS18.6.2']], ['cps234', 'checkCps234', ['CPS234.16']], ['nistcsf', 'checkNistCsfPartial', ['GV.SC']]]) {
      const p = pack(fw); if (!p) return t.skip('content repo not linked');
      for (const b of bad) assert.ok(!p.extra[key].guests.includes(b), fw + ' guests must not claim ' + b);
    }
    const n = pack('nistcsf');
    if (n) { assert.deepEqual(n.extra.checkNistCsfPartial.wdac, ['PR.PS']); assert.deepEqual(n.extra.checkNistCsfPartial.macro, ['PR.PS']); }
  });

  test('a passing scan check only suggests In progress for IS18, NIST CSF and RFFR (one setting is part of a control, not all of it)', (t) => {
    const full = { is18: ['checkIs18', {}], nistcsf: ['checkNistCsf', {}], rffr: ['checkRffr', { 'email-spf': ['ISM-0574'] }] };
    for (const [fw, [key, expected]] of Object.entries(full)) {
      const p = pack(fw); if (!p) return t.skip('content repo not linked');
      assert.deepEqual(p.extra[key], expected, fw + ' full links');
      const part = p.extra[key + 'Partial'];
      assert.ok(part && Object.keys(part).length > 5, fw + ' keeps its partial links');
      const first = Object.keys(part)[0];
      const out = L.flatSuggestions(p.extra[key], part, { [first]: 'pass' }, {});
      for (const c of part[first]) assert.equal(out[c].st, 'In progress', fw + ' ' + c);
    }
  });
  test('every partial link points at a control that exists', (t) => {
    for (const [fw, key] of [['is18', 'checkIs18Partial'], ['nistcsf', 'checkNistCsfPartial'], ['rffr', 'checkRffrPartial']]) {
      const p = pack(fw); if (!p) return t.skip('content repo not linked');
      const codes = new Set(p.framework.controls.map((c) => c.code));
      for (const [id, cs] of Object.entries(p.extra[key])) for (const c of cs) assert.ok(codes.has(c), fw + ' ' + id + ' -> ' + c);
    }
  });
});

describe('SOC 2 categories and wording (follow-up, 23 Dec)', () => {
  const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
  test('a new client starts on Security only; a client set up earlier keeps all four', () => {
    const store = read('public/checkpoint/store.js'), app = read('public/checkpoint/app.js');
    assert.equal(window.DEFAULT_SETTINGS.soc2Categories, 'A,C,PI,P', 'existing clients keep the old default');
    assert.match(store, /key === 'soc2Categories' \? 'none'/, 'new tenants are seeded Security only');
    assert.match(app, /function soc2CategoriesInScope\(\) \{[\s\S]*?v === undefined \|\| v === null\) return \['A', 'C', 'PI', 'P'\]/, 'a missing value still means all four');
    assert.match(app, /SOC2_OPTIONAL\.some\(function \(o\) \{ return o\[0\] === k; \}\)/, '"none" is read as no optional categories');
    assert.match(app, /next\.length \? next\.join\(','\) : 'none'/, 'unticking every optional category is stored, not lost');
  });
  test('CPS 234 and Privacy Act are not described as scored live', (t) => {
    assert.doesNotMatch(read('public/checkpoint/store.js'), /scored live/);
    assert.doesNotMatch(read('src/pages/services/cps234.astro'), /continuously demonstrated|evidenced continuously/);
    const p = pack('privacyact'); if (!p) return t.skip('content repo not linked');
    assert.doesNotMatch(p.framework.blurb, /scored live/);
  });
});
