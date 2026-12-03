// Checkpoint 1.219.0: Financial risk analysis in AUD, USD or GBP.
// Figures are entered in the organisation's own currency (AUD by
// default) and can be SHOWN in another, converted at the ECB's daily
// reference rate, which the site's build fetches into fx-rates.json.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import Lib from '../public/checkpoint/lib.js';

const require = createRequire(import.meta.url);
global.window = global.window || {};
global.location = global.location || { href: 'https://example.com/checkpoint/index.html' };
require('../public/checkpoint/report.js');
const Report = global.window.ReportEngine;

// A real-shaped ECB daily file (the rates are illustrative test values).
const ECB_XML = `<?xml version="1.0" encoding="UTF-8"?>
<gesmes:Envelope xmlns:gesmes="http://www.gesmes.org/xml/2002-08-01" xmlns="http://www.ecb.int/vocabulary/2002-08-01/eurofxref">
  <gesmes:subject>Reference rates</gesmes:subject>
  <Cube><Cube time='2026-12-02'>
    <Cube currency='USD' rate='1.0500'/><Cube currency='JPY' rate='160.10'/><Cube currency='GBP' rate='0.8400'/>
    <Cube currency='AUD' rate='1.6000'/><Cube currency='NZD' rate='1.7900'/>
  </Cube></Cube>
</gesmes:Envelope>`;
const FX = Lib.ecbDailyXmlToRates(ECB_XML);

describe('exchange rates', () => {
  test('the ECB daily file is reduced to the three currencies Checkpoint offers', () => {
    assert.deepEqual(FX, { date: '2026-12-02', source: 'ECB', base: 'EUR', rates: { AUD: 1.6, USD: 1.05, GBP: 0.84 } });
    assert.equal(Lib.ecbDailyXmlToRates(ECB_XML.replace(/<Cube currency='GBP'[^>]*\/>/, '')), null, 'a missing currency is no rates, not a guess');
    assert.equal(Lib.ecbDailyXmlToRates('<html>error</html>'), null);
  });
  test('cross rates go through the euro', () => {
    assert.equal(Lib.fxRate('AUD', 'AUD', null), 1);
    assert.ok(Math.abs(Lib.fxRate('AUD', 'USD', FX) - 1.05 / 1.6) < 1e-12);
    assert.ok(Math.abs(Lib.fxConvert(1000000, 'AUD', 'GBP', FX) - 525000) < 1e-6);
    assert.ok(Math.abs(Lib.fxConvert(Lib.fxConvert(500, 'GBP', 'USD', FX), 'USD', 'GBP', FX) - 500) < 1e-9);
  });
  test('no usable rates means no conversion', () => {
    assert.equal(Lib.fxRate('AUD', 'USD', null), null);
    assert.equal(Lib.fxConvert(10, 'AUD', 'USD', { base: 'EUR', date: '2026-12-02', rates: { AUD: 1.6, USD: 0 } }), null);
    const placeholder = readFileSync(new URL('../public/checkpoint/fx-rates.json', import.meta.url), 'utf8');
    assert.equal(Lib.parseFxRates(placeholder), null, 'the committed placeholder carries no invented rates');
  });
  test('the build step fetches only the ECB file, and the deploy runs it daily', () => {
    const script = readFileSync(new URL('../scripts/fetch-fx-rates.mjs', import.meta.url), 'utf8');
    assert.match(script, /https:\/\/www\.ecb\.europa\.eu\/stats\/eurofxref\/eurofxref-daily\.xml/);
    assert.equal((script.match(/fetch\(/g) || []).length, 1, 'one request, to the ECB, nothing else');
    const deploy = readFileSync(new URL('../.github/workflows/deploy.yml', import.meta.url), 'utf8');
    assert.match(deploy, /schedule:\s*\n\s*- cron: "30 16 \* \* 1-5"/);
    assert.match(deploy, /run: node scripts\/fetch-fx-rates\.mjs/);
  });
});

describe('currencies', () => {
  test('AUD is the default; AUD, USD and GBP are offered', () => {
    assert.deepEqual(Object.keys(Lib.FINANCIAL_CURRENCIES), ['AUD', 'USD', 'GBP']);
    assert.equal(Lib.financialCurrency(), 'AUD');
    assert.equal(Lib.financialCurrency('nzd'), 'AUD');
    assert.equal(Lib.financialScaleFrom({ revenue: 5e6, currency: 'gbp' }).currency, 'GBP');
  });
  test('amounts carry the symbol, and typed amounts in any of them are read', () => {
    assert.equal(Lib.formatAud(312467, { currency: 'USD' }), 'US$310,000');
    assert.equal(Lib.formatAud(1234567, { currency: 'GBP' }), '£1.2 million');
    assert.equal(Lib.formatAud(320000, { compact: true }), '$320K');
    assert.equal(Lib.parseMoney('£250,000'), 250000);
    assert.equal(Lib.parseMoney('US$1.2m'), 1200000);
  });
  test('AUD keeps the 1.218.0 trend basis; another entry currency is a separate scale', () => {
    assert.equal(Lib.financialBands({ revenue: 8000000 }).basis, 'v2|rev:8000000');
    assert.equal(Lib.financialBands({ revenue: 8000000, currency: 'USD' }).basis, 'v2|rev:8000000|cur:USD');
  });
  test('the loss chart names the currency it shows', () => {
    const curve = [{ x: 0, p: 0.9 }, { x: 500000, p: 0.4 }, { x: 1000000, p: 0 }];
    assert.match(Report.charts.lossExceedance(curve, {}), /\(AUD\)/);
    const gbp = Report.charts.lossExceedance(curve, { currency: 'GBP', money: (n) => Lib.formatAud(n, { compact: true, currency: 'GBP' }) });
    assert.match(gbp, /£500K \(GBP\)/);
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
const PUBLIC_DIR = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
let server = null, baseUrl = '', browser = null;
if (!skipReason) {
  server = createServer(async (req, res) => {
    // Only ever serve files inside public/.
    const root = resolve(PUBLIC_DIR);
    let filePath = resolve(root, '.' + decodeURIComponent(req.url.split('?')[0]));
    if (filePath.endsWith(sep)) filePath = resolve(filePath, 'index.html');
    if (!filePath.startsWith(root + sep)) { res.writeHead(403); res.end(); return; }
    const st = await stat(filePath).catch(() => null);
    if (!st || !st.isFile()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'application/octet-stream' });
    res.end(await readFile(filePath));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  baseUrl = 'http://127.0.0.1:' + server.address().port;
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

async function openView(withRates) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  if (withRates) {
    await page.route('**/checkpoint/fx-rates.json', (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(FX) }));
  }
  await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
  await page.waitForSelector('#kpiRow .kpi', { timeout: 15000 });
  await page.evaluate(() => window.App.go('quantrisk'));
  await page.waitForFunction(() => /could cost around/.test(document.getElementById('qrHeadline').innerText));
  await page.waitForTimeout(400);
  return { ctx, page, errors };
}

describe('the currency toggle in the demo', { skip: skipReason || false }, () => {
  test('AUD by default; USD and GBP convert every figure and say the rate and its date', async () => {
    const { ctx, page, errors } = await openView(true);
    assert.equal(await page.$eval('.qr-cur [aria-pressed="true"]', (b) => b.textContent), 'AUD');
    const audHead = await page.$eval('#qrHeadline', (el) => el.innerText);
    assert.match(audHead, /could cost around \$[\d,.]+/);

    await page.click('.qr-cur [data-id="USD"]');
    await page.waitForFunction(() => /US\$/.test(document.getElementById('qrHeadline').innerText));
    assert.match(await page.$eval('#qrKpiRow', (el) => el.innerText), /US\$/);
    assert.match(await page.$eval('#qrRiskRows', (el) => el.innerText), /US\$/);
    const scale = await page.$eval('#qrScale', (el) => el.innerText);
    assert.match(scale, /Showing amounts in US dollars/);
    assert.match(scale, /Converted from AUD at 1 AUD = 0\.6563 USD \(European Central Bank reference rate as at/);
    assert.match(scale, /Entered in Australian dollars/, 'the setting itself stays in the entry currency');
    assert.match(await page.$eval('#qrLecWrap', (el) => el.innerHTML), /\(USD\)/);

    // The figure really is converted: AUD 540,000 x 0.65625 is about US$350,000.
    const aud = Number(audHead.match(/around \$([\d,]+)/)[1].replace(/,/g, ''));
    const usd = Number((await page.$eval('#qrHeadline', (el) => el.innerText)).match(/around US\$([\d,]+)/)[1].replace(/,/g, ''));
    assert.ok(Math.abs(usd - aud * (1.05 / 1.6)) / usd < 0.03, aud + ' AUD -> ' + usd + ' USD');

    await page.click('.qr-cur [data-id="GBP"]');
    await page.waitForFunction(() => /£/.test(document.getElementById('qrHeadline').innerText));

    // Remembered for this person after a reload.
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('#kpiRow .kpi', { timeout: 15000 });
    await page.evaluate(() => window.App.go('quantrisk'));
    await page.waitForFunction(() => /£/.test(document.getElementById('qrHeadline').innerText));
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  test('with no rates, USD and GBP are disabled and the figures stay in AUD', async () => {
    const { ctx, page, errors } = await openView(false);
    assert.equal(await page.$eval('.qr-cur [data-id="AUD"]', (b) => b.disabled), false);
    const disabled = await page.$$eval('.qr-cur button[disabled]', (els) => els.map((b) => b.textContent));
    assert.deepEqual(disabled, ['USD', 'GBP']);
    assert.match(await page.$eval('#qrHeadline', (el) => el.innerText), /could cost around \$[\d,.]+/);
    assert.ok(!/Converted from/.test(await page.$eval('#qrScale', (el) => el.innerText)));
    assert.deepEqual(errors, []);
    await ctx.close();
  });
});
