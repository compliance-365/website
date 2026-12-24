// The Stage 1 checklist says the scope statement is written while the mandatory documents list the ISMS
// scope document as missing. Both are true (the answers are in; the document is not generated yet), so the
// checklist now says so instead of looking contradictory (1.302.0).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ctx = { window: {}, console }; ctx.window.window = ctx.window; vm.createContext(ctx);
vm.runInContext(readFileSync(new URL('../public/checkpoint/lib.js', import.meta.url), 'utf8'), ctx);
const L = ctx.window.CheckpointLib || ctx.CheckpointLib;
const base = { fw: 'iso27001', scopeStatement: 'We run an online booking service.', today: '2026-12-23', md: [], risks: [], soa: {}, audits: [], reviews: [], docs: [], docsLoaded: true };
const label = (r) => r.checks.find((c) => c.label === 'ISMS scope statement written');
test('statement answered but the scope document missing: the checklist says where the document is listed', () => {
  const r = L.certificationBookingReadiness(Object.assign({}, base, { md: [{ ref: '4.3', item: 'ISMS scope', status: 'missing' }] }));
  assert.equal(label(r).ok, true);
  assert.match(label(r).detail, /scope document that records them is still to be generated and approved/);
  assert.match(label(r).detail, /mandatory documented information/);
});
test('document done, or no statement: the wording does not change', () => {
  assert.equal(label(L.certificationBookingReadiness(Object.assign({}, base, { md: [{ ref: '4.3', item: 'ISMS scope', status: 'done' }] }))).detail, '');
  assert.equal(label(L.certificationBookingReadiness(Object.assign({}, base, { scopeStatement: '' }))).detail, 'Answer the scope & context questionnaire');
});

// 1.303.1: the note showed on the Certification page but the booking window dropped it for a finished check,
// so "scope statement written: Done" still sat above "4.3 ISMS scope" missing (seen on a real tenant).
let chromium1 = null, skip1 = null;
try { ({ chromium: chromium1 } = await import('playwright')); } catch (e) { skip1 = 'playwright is not installed'; }
test('the booking window shows the note too', { skip: skip1 || false }, async (t) => {
  const { startStaticServer } = await import('./helpers/two-windows.mjs');
  const { readFile } = await import('node:fs/promises');
  const srv = await startStaticServer();
  let browser;
  try { browser = await chromium1.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { srv.server.close(); t.skip('Chromium not found'); return; }
  try {
    const page = await browser.newPage();
    await page.route('**/checkpoint/app.js*', async (r) => {
      const s = await readFile(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
      await r.fulfill({ contentType: 'text/javascript', body: s.replace('  function orgProfileValue(key) {', '  window.__S = function () { return S; };\n  function orgProfileValue(key) {') });
    });
    await page.goto(srv.baseUrl + '/checkpoint/index.html?demo=1');
    await page.waitForFunction(() => window.__S && window.__S() && window.__S().controls && window.__S().settings);
    await page.evaluate(() => { window.__S().settings.orgScopeStatement = 'We deliver software.'; window.App.bookCertificationAudit('iso27001'); });
    await page.waitForFunction(() => /Certification gate/.test(document.getElementById('modalBox').textContent));
    const rows = await page.$$eval('#modalBox tr', (trs) => trs.map((x) => x.textContent));
    const scope = rows.find((x) => /ISMS scope statement written/.test(x));
    assert.match(scope, /still to be generated and approved, and is listed below/);
    assert.match(scope, /Done$/);
    assert.ok(rows.some((x) => /missing: 4\.3 ISMS scope/.test(x)));
  } finally { await browser.close(); srv.server.close(); }
});
