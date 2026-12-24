// Checkpoint 1.303.2: on a real tenant NIST DE.CM and IS18.5.2 (both Implemented) were offered "Confirm downgrade"
// because of a check that PASSED: a partial check suggests In progress when it passes. 1.302.0 stopped that for
// ISO 27001 and Essential Eight only, and only when every check was partial. One rule now covers every framework.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Lib from '../public/checkpoint/lib.js';
import { startStaticServer } from './helpers/two-windows.mjs';

const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');

test('scanMayOffer(): all passed never lowers, a Review or Fail still can, progress is still offered', () => {
  assert.equal(Lib.scanMayOffer('Implemented', 'In progress', true), false);
  assert.equal(Lib.scanMayOffer('Implemented', 'In progress', false), true);
  assert.equal(Lib.scanMayOffer('In progress', 'Not started', false), true);
  assert.equal(Lib.scanMayOffer('Not started', 'In progress', true), true);
  assert.equal(Lib.scanMayOffer('In progress', 'Implemented', true), true);
  assert.equal(Lib.scanMayOffer('In progress', 'In progress', false), false);
});
test('flat and Essential Eight suggestions say whether every check passed, partial or not', () => {
  const flat = (r) => Lib.flatSuggestions({ a: ['X'] }, { b: ['X'] }, r, {}).X;
  assert.deepEqual([flat({ a: 'pass', b: 'pass' }).st, flat({ a: 'pass', b: 'pass' }).allPassed], ['In progress', true]);
  assert.equal(flat({ a: 'review', b: 'pass' }).allPassed, false);
  assert.equal(flat({ a: 'pass', b: 'fail' }).allPassed, false);
  assert.equal(flat({ a: 'manual', b: 'pass' }).allPassed, true, 'a Manual check says nothing either way');
  const e8 = (r) => Lib.e8LevelSuggestions({ a: ['E8.1-ML1'] }, { b: ['E8.1-ML1'] }, r, 1, {})['E8.1-ML1'];
  assert.equal(e8({ a: 'pass', b: 'pass' }).allPassed, true);
  assert.equal(e8({ a: 'review', b: 'pass' }).allPassed, false);
});
test('every framework goes through the one rule', () => {
  const pushes = app.match(/S\.\w+Proposed\.push\(\{ checkLabel/g) || [];
  const guards = app.match(/!window\.CheckpointLib\.scanMayOffer\(/g) || [];
  assert.ok(pushes.length >= 9);
  assert.equal(guards.length, pushes.length);
});

let chromium = null, skipReason = null, srv = null, browser = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
if (!skipReason) {
  srv = await startStaticServer();
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });

describe('a scan in the app', { skip: skipReason || false }, () => {
  test('NIST CSF, IS18 and ISO 27001: passes do not lower an Implemented control, a Review does', async () => {
    const page = await browser.newPage();
    await page.route('**/checkpoint/app.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: app.replace('  function orgProfileValue(key) {', '  window.__S = function () { return S; };\n  function orgProfileValue(key) {') }));
    await page.goto(srv.baseUrl + '/checkpoint/index.html?demo=1');
    await page.waitForFunction(() => window.__S && window.__S() && window.__S().controls && window.__S().lastResults);
    const out = await page.evaluate(async () => {
      const S = window.__S();
      await window.App.runScan();
      const byResult = (want) => window.CHECK_DEFS.map((d) => d.id).filter((id) => S.lastResults[id] === want && window.CHECK_CONTROLS[id]);
      const [p1, p2] = byResult('pass'), rev = byResult('review')[0];
      const set = (fw, id) => { let c = S.controls.find((x) => x.fw === fw && x.id === id); if (!c) { c = { fw, id, cat: 'x', t: id }; S.controls.push(c); } c.app = true; c.st = 'Implemented'; };
      S.entitlements.nistcsf = S.entitlements.is18 = true;
      window.CHECK_NISTCSF = {}; window.CHECK_NISTCSF_PARTIAL = { [p1]: ['DE.CM', 'PR.AT'], [rev]: ['PR.AT'] };
      window.CHECK_IS18 = {}; window.CHECK_IS18_PARTIAL = { [p1]: ['IS18.5.2'] };
      window.CHECK_CONTROLS = { [p1]: ['A.5.15', 'A.8.7'], [p2]: ['A.5.15', 'A.8.7'], [rev]: ['A.8.7'] };
      window.CHECK_CONTROLS_PARTIAL = { [p2]: true };
      set('nistcsf', 'DE.CM'); set('nistcsf', 'PR.AT'); set('is18', 'IS18.5.2'); set('iso27001', 'A.5.15'); set('iso27001', 'A.8.7');
      await window.App.runScan();
      const codes = (k) => S[k].map((x) => x.code + ' ' + x.to);
      return { p1, p2, rev, nist: codes('nistcsfProposed'), is18: codes('is18Proposed'), iso: codes('iso27001Proposed') };
    });
    assert.ok(out.p1 && out.p2 && out.rev, 'the demo scan has passes and a review');
    assert.deepEqual(out.nist, ['PR.AT In progress']);
    assert.deepEqual(out.is18, []);
    assert.deepEqual(out.iso, ['A.8.7 In progress']);
    await page.close();
  });
});
