// 1.312.7: "Related controls" in the Statement of Applicability report and the register
// exports shows only the frameworks the client holds, the all-registers workbook leaves out
// empty sheets for frameworks not held, and the Incident Response Plan names its severity scale.
// Display and export only: stored text is never changed.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Lib from '../public/checkpoint/lib.js';
import { startStaticServer } from './helpers/two-windows.mjs';

describe('mapTextForFrameworks', () => {
  const m = 'SOC2 CC6.1 · NIST PR.AC-1 · ISO27701 A.3.3 · A.3.4 · CPS234.13 · EU AI Act Art.9';
  test('keeps only held frameworks, and bare codes go with the framework before them', () => {
    assert.equal(Lib.mapTextForFrameworks(m, ['iso27001']), 'EU AI Act Art.9');
    assert.equal(Lib.mapTextForFrameworks(m, ['iso27001', 'iso27701']), 'ISO27701 A.3.3 · A.3.4 · EU AI Act Art.9');
    assert.equal(Lib.mapTextForFrameworks(m, ['soc2', 'nistcsf', 'cps234']), 'SOC2 CC6.1 · NIST PR.AC-1 · CPS234.13 · EU AI Act Art.9');
  });
  test('everything held leaves the text as it was', () => {
    assert.equal(Lib.mapTextForFrameworks(m, ['soc2', 'nistcsf', 'iso27701', 'cps234']), m);
  });
  test('empty and missing', () => {
    assert.equal(Lib.mapTextForFrameworks('', ['iso27001']), '');
    assert.equal(Lib.mapTextForFrameworks(null, ['iso27001']), '');
    assert.equal(Lib.mapTextForFrameworks('SOC2 CC1.1', null), '');
  });
  test('parseMapTokens still reads what it read before', () => {
    assert.deepEqual(Lib.parseMapTokens('ISO27001 A.5.29 · A.5.30 · IS18.7.1 · EU AI Act Art.9 · DISP.3'),
      [{ fw: 'iso27001', code: 'A.5.29' }, { fw: 'iso27001', code: 'A.5.30' }, { fw: 'is18', code: 'IS18.7.1' }, { fw: 'dispirap', code: 'DISP.3' }]);
  });
});

test('the Incident Response Plan names the severity scale the register uses', () => {
  const src = readFileSync(new URL('../public/checkpoint/templates.js', import.meta.url), 'utf8');
  assert.match(src, /categorised by severity on receipt \(Critical, High, Medium or Low, the scale used in the Incidents register\)/);
});

let chromium = null, skipReason = null, browser = null, srv = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
if (!skipReason) {
  srv = await startStaticServer();
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });

describe('ISO 27001-only client, in the app', { skip: skipReason || false }, () => {
  test('the SoA report and Controls export show no other framework\'s numbers; stored text is unchanged', async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.setDefaultTimeout(15000);
    const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(srv.baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    const res = await page.evaluate(async () => {
      const st = JSON.parse(localStorage.getItem('checkpoint-demo-v8'));
      for (const fw of Object.keys(st.entitlements)) if (st.entitlements[fw] && fw !== 'iso27001') await window.App.toggleEntitlement(fw);
      const before = JSON.parse(localStorage.getItem('checkpoint-demo-v8')).controls.map((c) => c.map || '');
      const cap = {};
      const orig = window.CheckpointLib.toCsv;
      window.CheckpointLib.toCsv = function (rows) { cap.rows = rows; return orig.apply(this, arguments); };
      const dl = URL.createObjectURL; URL.createObjectURL = () => 'blob:x';
      try { await window.App.exportCsv('controls'); } catch (e) { cap.err = String(e); }
      window.CheckpointLib.toCsv = orig; URL.createObjectURL = dl;
      const after = JSON.parse(localStorage.getItem('checkpoint-demo-v8')).controls.map((c) => c.map || '');
      return { cap, same: JSON.stringify(before) === JSON.stringify(after), hadOthers: before.some((m) => /SOC2|NIST|ISO27701|CPS234/.test(m)) };
    });
    assert.ok(res.hadOthers, 'the demo\'s stored text does name other frameworks');
    assert.ok(res.same, 'stored text unchanged');
    const rows = (res.cap.rows || []).slice(1);
    assert.ok(rows.length > 50, 'controls were exported: ' + rows.length + ' ' + (res.cap.err || ''));
    const col = (res.cap.rows[0] || []).indexOf('Related controls');
    assert.ok(col > 0);
    assert.ok(!rows.some((r) => /SOC2|NIST|ISO27701|ISO42001|CPS234|DISP\./.test(r[col])), 'no other framework in the Related controls column');
    assert.deepEqual(errors, []);
    await page.close();
  });
});

describe('all-registers workbook', { skip: skipReason || false }, () => {
  async function sheets(heldExtra) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.setDefaultTimeout(15000);
    await page.goto(srv.baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.evaluate(async (heldExtra) => {
      const st = JSON.parse(localStorage.getItem('checkpoint-demo-v8'));
      for (const fw of Object.keys(st.entitlements)) if (st.entitlements[fw] && fw !== 'iso27001' && !heldExtra.includes(fw)) await window.App.toggleEntitlement(fw);
    }, heldExtra);
    await page.reload({ waitUntil: 'networkidle' });
    await page.evaluate(() => { const st = JSON.parse(localStorage.getItem('checkpoint-demo-v8')); st.ropa = []; st.privacyRequests = []; localStorage.setItem('checkpoint-demo-v8', JSON.stringify(st)); });
    await page.reload({ waitUntil: 'networkidle' });
    const names = await page.evaluate(async () => {
      const orig = window.CheckpointLib.buildXlsx; let got = null;
      window.CheckpointLib.buildXlsx = function (sheets) { got = sheets.map((s) => s.name); return orig.apply(this, arguments); };
      URL.createObjectURL = () => 'blob:x';
      await window.App.exportAllXlsx();
      return got;
    });
    await page.close();
    return names;
  }
  test('27001 only: no empty sheet for frameworks not held', async () => {
    const n = await sheets([]);
    assert.ok(n.includes('Risks') && n.includes('Controls (SoA)'));
    for (const gone of ['ASD Essentials', 'Records of processing', 'Privacy requests']) assert.ok(!n.includes(gone), gone + ' left out');
  });
  test('holding ISO 27701 or ASD Essentials brings its sheets back', async () => {
    const n = await sheets(['iso27701', 'asdessentials']);
    for (const back of ['ASD Essentials', 'Records of processing', 'Privacy requests']) assert.ok(n.includes(back), back + ' kept');
  });
});
