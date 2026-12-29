// 1.312.7: on a client with several frameworks, the Dashboard's "Next audit" tile and the
// "Next internal audit" line on the governance card showed the earliest planned audit of ANY
// framework, so beside the ISO 27001 lead card they could show an ISO 42001 audit. They now
// show the lead card's framework, or an audit that covers them all. One framework: unchanged.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import Lib from '../public/checkpoint/lib.js';
import { startStaticServer } from './helpers/two-windows.mjs';

describe('auditsForFramework', () => {
  const a = [{ id: 1, fw: 'iso42001' }, { id: 2, fw: 'iso27001' }, { id: 3, fw: '' }, { id: 4 }];
  test('one framework held: every audit', () => assert.deepEqual(Lib.auditsForFramework(a, 'iso27001', false).map((x) => x.id), [1, 2, 3, 4]));
  test('several held: that framework and audits covering all', () => assert.deepEqual(Lib.auditsForFramework(a, 'iso27001', true).map((x) => x.id), [2, 3, 4]));
  test('empty input', () => assert.deepEqual(Lib.auditsForFramework(null, 'iso27001', true), []));
});

let chromium = null, skipReason = null, browser = null, srv = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
if (!skipReason) {
  srv = await startStaticServer();
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });

async function dash(planned, entitle) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(10000);
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(srv.baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
  await page.evaluate(async ({ planned, entitle }) => {
    // Demo mode holds every framework; switch off the ones this case does not hold.
    const st = JSON.parse(localStorage.getItem('checkpoint-demo-v8'));
    for (const fw of Object.keys(st.entitlements)) if (st.entitlements[fw] && !entitle.includes(fw)) await window.App.toggleEntitlement(fw);
  }, { planned, entitle });
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate((planned) => {
    const st2 = JSON.parse(localStorage.getItem('checkpoint-demo-v8'));
    st2.audits = planned;
    localStorage.setItem('checkpoint-demo-v8', JSON.stringify(st2));
  }, planned);
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => window.App.go('dash'));
  await page.waitForSelector('#governanceCard .d-kv', { state: 'attached' });
  return { page, errors };
}
const mk = (id, fw, planned) => ({ id, fw, scope: 'Scope ' + id, status: 'Planned', planned, auditor: 'A' });
const kv = (page) => page.$eval('#governanceCard', (e) => e.textContent.replace(/\s+/g, ' '));
const tile = (page) => page.$eval('#dashHeadline', (e) => e.textContent.replace(/\s+/g, ' '));

describe('Dashboard next audit follows the lead framework', { skip: skipReason || false }, () => {
  test('several frameworks: the ISO 27001 audit is shown, not the earlier ISO 42001 one', async () => {
    const { page, errors } = await dash([mk('AUD-1', 'iso42001', '2027-01-19'), mk('AUD-2', 'iso27001', '2027-03-01')], ['iso27001', 'iso42001']);
    const g = await kv(page);
    assert.match(g, /Next internal audit.*Scope AUD-2/);
    assert.doesNotMatch(g, /Scope AUD-1/);
    assert.match(await tile(page), /Internal audit, 1 Mar/);
    assert.doesNotMatch(await tile(page), /19 Jan/);
    assert.deepEqual(errors, []); await page.close();
  });
  test('several frameworks: only another framework\'s audit is planned, so none is shown', async () => {
    const { page, errors } = await dash([mk('AUD-1', 'iso42001', '2027-01-19')], ['iso27001', 'iso42001']);
    assert.match(await kv(page), /Next internal audit\s*None scheduled/);
    assert.deepEqual(errors, []); await page.close();
  });
  test('an audit that covers every framework is shown', async () => {
    const { page, errors } = await dash([mk('AUD-9', '', '2027-02-02')], ['iso27001', 'iso42001']);
    assert.match(await kv(page), /Scope AUD-9/);
    assert.deepEqual(errors, []); await page.close();
  });
  test('one framework: the earliest planned audit, as before', async () => {
    const { page, errors } = await dash([mk('AUD-1', 'iso42001', '2027-01-19'), mk('AUD-2', 'iso27001', '2027-03-01')], ['iso27001']);
    assert.match(await kv(page), /Scope AUD-1/);
    assert.deepEqual(errors, []); await page.close();
  });
});
