// Cross-framework links are followed ONE step only, and no link carries a
// status across by itself until it has been checked against the published
// standards (SAME_CONTROL_LINKS, empty today). Before this, the "same control
// in another framework?" prompt and the Shared evidence page walked the map as
// a chain, so A.5.3 Segregation of duties reached SOC 2 CC6.8 (malware) and
// NIST DE.CM through hops that no standard supports.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
global.window = global.window || {};
const L = require('../public/checkpoint/lib.js');
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');

// The real shape of the fault: A.5.3 -> CC5.2 -> A.8.7 -> CC6.8 / E8.1 / DE.CM
const mk = () => [
  { fw: 'iso27001', id: 'A.5.3', t: 'Segregation of duties', app: true, st: 'Implemented', evidenceUrl: 'https://x/sod.docx', map: 'SOC2 CC5.2' },
  { fw: 'soc2', id: 'CC5.2', t: 'Control activities for technology', app: true, st: 'Not started', map: 'ISO27001 A.8.7' },
  { fw: 'iso27001', id: 'A.8.7', t: 'Protection against malware', app: true, st: 'Not started', map: 'SOC2 CC6.8 · E8.1 · NIST DE.CM' },
  { fw: 'soc2', id: 'CC6.8', t: 'Malicious software', app: true, st: 'Not started', map: '' },
  { fw: 'essential8', id: 'E8.1', t: 'Application control', app: true, st: 'Not started', map: '' },
  { fw: 'nistcsf', id: 'DE.CM', t: 'Continuous monitoring', app: true, st: 'Not started', map: '' }
];
const held = { iso27001: true, soc2: true, essential8: true, nistcsf: true };
const ids = (arr) => arr.map((c) => c.fw + '|' + (c.id || c.code)).sort();

describe('Shared evidence follows one step only', () => {
  test('A.5.3 reaches only the control it names, not the chain behind it', () => {
    const c = mk();
    assert.deepEqual(ids(L.sharedEvidenceClosure(c[0], { controls: c, entitlements: held })), ['iso27001|A.5.3', 'soc2|CC5.2']);
  });
  test('a control another one points at is still found (both directions), one step', () => {
    const c = mk();
    assert.deepEqual(ids(L.sharedEvidenceClosure(c[1], { controls: c, entitlements: held })), ['iso27001|A.5.3', 'iso27001|A.8.7', 'soc2|CC5.2']);
  });
});

describe('No link carries a status across until it is confirmed', () => {
  test('with no confirmed links nothing is proposed, even from an Implemented control with evidence', () => {
    const c = mk();
    assert.deepEqual(L.crossFrameworkStatusSuggestions(c[0], { controls: c, entitlements: held }), []);
  });
  test('a confirmed link proposes its direct target only, never the chain behind it', () => {
    const c = mk();
    const got = L.crossFrameworkStatusSuggestions(c[0], { controls: c, entitlements: held, sameLinks: ['iso27001|A.5.3~soc2|CC5.2'] });
    assert.deepEqual(got.map((p) => p.fw + '|' + p.code), ['soc2|CC5.2']);
  });
  test('the confirmed list ships empty until the links are checked', () => {
    assert.deepEqual(Object.keys(L.SAME_CONTROL_LINKS), []);
  });
});

describe('Apply to all never overwrites existing evidence', () => {
  const tenant = () => {
    const c = mk();
    c[1].evidenceUrl = 'https://x/their-own-evidence.xlsx'; c[1].st = 'In progress'; c[1].verifiedBy = 'Cem'; c[1].verified = '2026-12-01';
    return c;
  };
  test('plan lists what will change and what is left alone', () => {
    const c = tenant();
    c.push({ fw: 'nistcsf', id: 'GV.PO', t: 'Policy', app: true, st: 'Not started', evidenceUrl: '', map: 'ISO27001 A.5.3' });
    const plan = L.sharedEvidencePlan(c[0], 'https://x/new.docx', { controls: c, entitlements: held });
    assert.deepEqual(ids(plan.fill), ['nistcsf|GV.PO'], 'an empty evidence slot is filled');
    assert.deepEqual(ids(plan.replace), ['iso27001|A.5.3'], 'only the control being edited, shown with old and new');
    assert.deepEqual(ids(plan.keep), ['soc2|CC5.2'], 'a link the client already attached is never replaced');
    assert.equal(plan.replace[0].from, 'https://x/sod.docx');
  });
  test('planning changes nothing: statuses, evidence and verification stay exactly as they were', () => {
    const c = tenant();
    const before = JSON.parse(JSON.stringify(c));
    L.sharedEvidencePlan(c[0], 'https://x/new.docx', { controls: c, entitlements: held });
    L.sharedEvidenceClosure(c[1], { controls: c, entitlements: held });
    L.crossFrameworkStatusSuggestions(c[0], { controls: c, entitlements: held, sameLinks: ['iso27001|A.5.3~soc2|CC5.2'] });
    assert.deepEqual(c, before);
  });
  test('the handler uses the plan, shows the table, and never writes over an existing link', () => {
    const h = app.slice(app.indexOf('applySharedEvidence: async function'), app.indexOf('toggleTrustCenterSetting: async'));
    assert.match(h, /sharedEvidencePlan\(/);
    assert.match(h, /table:/);
    assert.doesNotMatch(h, /sharedEvidenceClosure\(/);
    assert.doesNotMatch(h, /c\.verifiedBy = /);
  });
});

// Against the real registers: every framework's real controls, real links.
import { existsSync } from 'node:fs';
window.CHECKPOINT_CONFIG = window.CHECKPOINT_CONFIG || { scopesProvision: [] };
require('../public/checkpoint/store.js');
const RL = window.CheckpointLib;
const PACKS = ['soc2', 'nistcsf', 'cps234', 'privacyact', 'is18', 'essential8', 'dispirap', 'iso27701', 'iso42001', 'rffr'];
const havePacks = PACKS.every((f) => existsSync(new URL('../checkpoint-content/' + f + '.json', import.meta.url)));
function realTenant() {
  const out = window.FRAMEWORKS.iso27001.controls.map((c) => ({ fw: 'iso27001', id: c.code, t: c.t, map: c.map, app: true, st: 'In progress', evidenceUrl: 'https://t.example/' + c.code }));
  PACKS.forEach((f) => JSON.parse(readFileSync(new URL('../checkpoint-content/' + f + '.json', import.meta.url), 'utf8')).framework.controls
    .forEach((c) => out.push({ fw: f, id: c.code, t: c.t, map: c.map || '', app: true, st: 'Not started', evidenceUrl: '' })));
  return out;
}
describe('real registers, every framework held', { skip: !havePacks }, () => {
  const ent = {}; ['iso27001'].concat(PACKS).forEach((f) => { ent[f] = true; });
  test('no control reaches more than its direct links (the chain used to reach about 210)', () => {
    const c = realTenant();
    let worst = 0;
    c.forEach((s) => {
      const direct = new Set();
      RL.parseMapTokens(s.map).forEach((r) => direct.add(r.fw + '|' + r.code));
      c.forEach((o) => { if (RL.parseMapTokens(o.map).some((e) => e.fw === s.fw && e.code === s.id)) direct.add(o.fw + '|' + o.id); });
      const got = RL.sharedEvidenceClosure(s, { controls: c, entitlements: ent });
      got.forEach((x) => assert.ok(x === s || direct.has(x.fw + '|' + x.id), s.fw + ' ' + s.id + ' reached ' + x.fw + ' ' + x.id));
      worst = Math.max(worst, got.length);
    });
    assert.ok(worst < 40, 'largest linked set is ' + worst);
  });
  test('upgrade: a tenant with live statuses and evidence is unchanged by every lookup, and nothing is proposed', () => {
    const c = realTenant();
    c.slice(0, 40).forEach((x, i) => { x.st = i % 3 ? 'Implemented' : 'In progress'; x.verifiedBy = 'Cem'; x.verified = '2026-12-01'; });
    const before = JSON.parse(JSON.stringify(c));
    c.forEach((s) => {
      RL.sharedEvidenceClosure(s, { controls: c, entitlements: ent });
      RL.sharedEvidencePlan(s, 'https://t.example/new', { controls: c, entitlements: ent });
      assert.deepEqual(RL.crossFrameworkStatusSuggestions(Object.assign({}, s, { st: 'Implemented', evidenceUrl: 'https://t.example/e' }), { controls: c, entitlements: ent }), []);
    });
    assert.deepEqual(c, before);
  });
});

describe('Cross-framework mapping page data (crossMapView)', () => {
  const ent2 = { iso27001: true, soc2: true, nistcsf: true };
  const order = ['iso27001', 'soc2', 'nistcsf'];
  const c = () => [
    { fw: 'iso27001', id: 'A.5.15', t: 'Access control', app: true, st: 'Implemented', map: 'SOC2 CC6.1 · NIST PR.AA' },
    { fw: 'iso27001', id: 'A.5.3', t: 'Segregation of duties', app: true, st: 'Not started', map: 'SOC2 CC5.2' },
    { fw: 'iso27001', id: 'A.8.1', t: 'Endpoints', app: true, st: 'Not started', map: '' },
    { fw: 'soc2', id: 'CC6.1', t: 'Logical access', app: true, st: 'Not started', map: '' },
    { fw: 'soc2', id: 'CC5.2', t: 'Technology controls', app: true, st: 'Not started', map: 'ISO27001 A.8.7' },
    { fw: 'iso27001', id: 'A.8.7', t: 'Malware', app: true, st: 'Not started', map: 'SOC2 CC6.8' },
    { fw: 'soc2', id: 'CC6.8', t: 'Malicious software', app: true, st: 'Not started', map: '' },
    { fw: 'nistcsf', id: 'PR.AA', t: 'Identity', app: true, st: 'Not started', map: '' }
  ];
  test('rows are the anchor controls that have a direct link; columns are the other frameworks held', () => {
    const v = RL.crossMapView(c(), ent2, order);
    assert.equal(v.anchor, 'iso27001');
    assert.deepEqual(v.rows.map((r) => r.id).sort(), ['A.5.15', 'A.5.3', 'A.8.7']);
    assert.deepEqual(v.columns, ['soc2', 'nistcsf']);
  });
  test('one step only: A.5.3 shows CC5.2, not the malware control behind it', () => {
    const r = RL.crossMapView(c(), ent2, order).rows.find((x) => x.id === 'A.5.3');
    assert.deepEqual(r.cells.soc2.map((m) => m.code), ['CC5.2']);
    assert.equal(r.cells.nistcsf, undefined);
  });
  test('every link is related; none is marked same, and only NIST-listed links carry the mark', () => {
    const v = RL.crossMapView(c(), ent2, order);
    v.rows.forEach((r) => Object.values(r.cells).flat().forEach((m) => assert.equal(m.same, false)));
    const a = v.rows.find((x) => x.id === 'A.5.15');
    assert.equal(a.cells.nistcsf[0].listed, true, 'A.5.15 to PR.AA is in NIST\'s list');
    assert.equal(a.cells.soc2[0].listed, false);
  });
  test('a tenant holding one framework gets no rows', () => {
    assert.deepEqual(RL.crossMapView(c(), { iso27001: true }, order).rows, []);
  });
  test('the NIST-listed set is real links and never in the confirmed-same set', { skip: !havePacks }, () => {
    const t = realTenant();
    const have = new Set();
    t.forEach((a) => RL.parseMapTokens(a.map).forEach((r) => { const x = a.fw + '|' + a.id, y = r.fw + '|' + r.code; have.add(x < y ? x + '~' + y : y + '~' + x); }));
    Object.keys(RL.NIST_LISTED_LINKS).forEach((k) => { assert.ok(have.has(k), k + ' is a link in the registers'); assert.equal(RL.SAME_CONTROL_LINKS[k], undefined); });
    assert.equal(Object.keys(RL.NIST_LISTED_LINKS).length, 22);
  });
  test('the page is built from crossMapView and says related, not same', () => {
    const f = app.slice(app.indexOf('function renderConstellation()'), app.indexOf('function constellationStatusHtml'));
    assert.match(f, /crossMapView\(/);
    assert.match(f, /Related, not the same/);
    assert.doesNotMatch(f, /Also satisfies/);
  });
});
