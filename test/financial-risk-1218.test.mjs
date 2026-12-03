// Checkpoint 1.218.0: Financial risk analysis sized to the organisation,
// in Australian dollars, in plain English. Unit tests for the lib.js
// scale, money and threshold helpers, then a browser smoke test of the
// view: the unset state, setting revenue, the headline and the simpler
// per-risk dialog.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import Lib from '../public/checkpoint/lib.js';

const templates = readFileSync(new URL('../public/checkpoint/templates.js', import.meta.url), 'utf8');

describe('likelihood frequencies follow the risk method', () => {
  test('each rating\'s range is the one the Likelihood criteria table describes', () => {
    const F = Lib.RISK_LIKELIHOOD_FREQUENCY;
    // Rare: less than once in 5 years
    assert.ok(F[1].max <= 0.2 && F[1].likely < 0.2);
    // Unlikely: once in 3 to 5 years
    assert.equal(F[2].min, 0.2); assert.equal(F[2].max, 0.33);
    // Possible: once in 1 to 3 years
    assert.equal(F[3].min, 0.33); assert.equal(F[3].max, 1);
    // Likely: about once a year (it was "most likely 2" before 1.218.0)
    assert.equal(F[4].likely, 1);
    // Almost certain: several times a year
    assert.ok(F[5].min >= 2);
    [1, 2, 3, 4, 5].forEach((k) => assert.ok(templates.includes(F[k].label), 'risk method uses the words: ' + F[k].label));
  });
  test('impact shares are the risk method\'s default financial thresholds', () => {
    assert.deepEqual(Lib.RISK_IMPACT_REVENUE_SHARE, [0.001, 0.005, 0.02, 0.05]);
    assert.ok(templates.includes('Negligible under 0.1% of annual revenue; Minor 0.1% to 0.5%; Moderate 0.5% to 2%; Major 2% to 5%; Severe over 5%'));
  });
});

describe('financialScaleFrom / financialBands', () => {
  test('nothing set means no figures, not a guess', () => {
    assert.equal(Lib.financialScaleFrom(''), null);
    assert.equal(Lib.financialScaleFrom('not json'), null);
    assert.equal(Lib.financialScaleFrom({ revenue: 0 }), null);
    assert.equal(Lib.financialBands(null), null);
  });
  test('thresholds must be four positive amounts, each higher than the last', () => {
    // 1.219.0: the scale also carries its currency, AUD unless set.
    assert.deepEqual(Lib.financialScaleFrom('{"thresholds":[5000,25000,100000,500000]}'), { thresholds: [5000, 25000, 100000, 500000], currency: 'AUD' });
    assert.equal(Lib.financialScaleFrom({ thresholds: [5000, 4000, 100000, 500000] }), null);
    assert.equal(Lib.financialScaleFrom({ thresholds: [5000, 25000, 100000] }), null);
  });
  test('revenue scales every impact band: a firm ten times bigger gets incidents ten times dearer', () => {
    const small = Lib.financialBands({ revenue: 2000000 });
    const big = Lib.financialBands({ revenue: 20000000 });
    [1, 2, 3, 4, 5].forEach((k) => assert.equal(big.lossAud[k].likely, small.lossAud[k].likely * 10));
    assert.deepEqual(small.thresholds, [2000, 10000, 40000, 100000]);
    // Major runs 2% to 5% of revenue; Severe from 5% to 20%.
    assert.deepEqual(small.lossAud[4], { min: 40000, likely: 63000, max: 100000 });
    assert.deepEqual(small.lossAud[5], { min: 100000, likely: 200000, max: 400000 });
  });
  test('own thresholds are used exactly, and the basis says which scale it is', () => {
    const b = Lib.financialBands({ thresholds: [5000, 25000, 100000, 500000] });
    assert.deepEqual(b.lossAud[3], { min: 25000, likely: 50000, max: 100000 });
    assert.equal(b.basis, 'v2|thr:5000,25000,100000,500000');
    assert.equal(Lib.financialBands({ revenue: 8000000 }).basis, 'v2|rev:8000000');
  });
  test('a typical SME register comes out at a defensible size, not tens of millions', () => {
    // Twelve open risks rated like a real register (mostly Likely/Major
    // and Possible/Moderate, one Likely/Severe) for an $8M business.
    // Before 1.218.0 a register like this simulated to about $19M a year.
    const risks = [[4, 5], [4, 4], [4, 4], [3, 4], [3, 4], [4, 3], [3, 3], [3, 3], [2, 4], [2, 3], [3, 2], [2, 2]]
      .map(([L, I], i) => ({ id: 'R-' + i, L, I }));
    const bands = Lib.financialBands({ revenue: 8000000 });
    const sim = Lib.simulatePortfolioLosses(risks, 4000, Lib.portfolioSeed(risks, bands.basis), bands);
    const s = Lib.summarizeLossDistribution(sim.portfolioTotals);
    assert.ok(s.mean > 500000 && s.mean < 3000000, 'average year ' + Math.round(s.mean));
  });
  test('the seed includes the scale, so changing revenue changes the figures and nothing else does', () => {
    const risks = [{ id: 'R-1', L: 3, I: 3 }];
    assert.notEqual(Lib.portfolioSeed(risks, 'v2|rev:1'), Lib.portfolioSeed(risks, 'v2|rev:2'));
    assert.equal(Lib.portfolioSeed(risks, 'v2|rev:1'), Lib.portfolioSeed(risks, 'v2|rev:1'));
  });
});

describe('money in and out', () => {
  test('parseMoney reads amounts the way people type them', () => {
    assert.equal(Lib.parseMoney('$300,000'), 300000);
    assert.equal(Lib.parseMoney('300000'), 300000);
    assert.equal(Lib.parseMoney('250k'), 250000);
    assert.equal(Lib.parseMoney('1.2m'), 1200000);
    assert.equal(Lib.parseMoney('1.2 million'), 1200000);
    assert.equal(Lib.parseMoney('AUD 50,000'), 50000);
    assert.equal(Lib.parseMoney(''), null);
    assert.ok(Number.isNaN(Lib.parseMoney('lots')));
  });
  test('formatAud: two significant figures for estimates, exact for typed amounts', () => {
    assert.equal(Lib.formatAud(312467), '$310,000');
    assert.equal(Lib.formatAud(1234567), '$1.2 million');
    assert.equal(Lib.formatAud(312467, { compact: true }), '$310K');
    assert.equal(Lib.formatAud(535000, { compact: true }), '$540K');
    assert.equal(Lib.formatAud(312467, { exact: true }), '$312,467');
    assert.equal(Lib.formatAud(-5), '$0');
  });
});

describe('risk method thresholds text', () => {
  test('reads four thresholds out of the method, and writes the same sentence back', () => {
    const t = [5000, 25000, 100000, 500000];
    const text = Lib.financialThresholdsText(t);
    assert.equal(text, 'Negligible under $5,000; Minor $5,000 to $25,000; Moderate $25,000 to $100,000; Major $100,000 to $500,000; Severe over $500,000.');
    assert.deepEqual(Lib.parseFinancialThresholdsText(text), t);
  });
  test('anything other than four clean amounts is not guessed at', () => {
    assert.equal(Lib.parseFinancialThresholdsText('Minor under $10,000; moderate $10,000 to $100,000; major $100,000 to $1 million; severe over $1 million.'), null);
    assert.equal(Lib.parseFinancialThresholdsText('Negligible under 0.1% of annual revenue'), null);
  });
  test('frequencyOverrideLevel maps saved figures back to the simple choice', () => {
    const F = Lib.RISK_LIKELIHOOD_FREQUENCY;
    assert.equal(Lib.frequencyOverrideLevel({}), null);
    assert.equal(Lib.frequencyOverrideLevel({ freqMin: F[4].min, freqLikely: F[4].likely, freqMax: F[4].max }), 4);
    assert.equal(Lib.frequencyOverrideLevel({ freqMin: 0.05, freqLikely: 0.15, freqMax: 0.5 }), 'custom');
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
const PUBLIC_DIR = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
let server = null, baseUrl = '', browser = null;
if (!skipReason) {
  server = createServer(async (req, res) => {
    // Only ever serve files inside public/: a request like /../../etc
    // resolves outside it and is refused.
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

describe('Financial risk analysis in the demo', { skip: skipReason || false }, () => {
  test('asks for revenue when none is set, then leads with a plain AUD sentence', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.waitForSelector('#kpiRow .kpi', { timeout: 15000 });

    // The demo comes with its own thresholds; clear them to see the unset state.
    await page.evaluate(() => {
      const k = 'checkpoint-demo-v8', st = JSON.parse(localStorage.getItem(k));
      st.settings.finScale = '';
      localStorage.setItem(k, JSON.stringify(st));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('#kpiRow .kpi', { timeout: 15000 });
    await page.evaluate(() => window.App.go('quantrisk'));
    await page.waitForSelector('#qrScale [data-action="App.setFinancialScale"]');
    assert.match(await page.$eval('#qrScale', (el) => el.innerText), /size of your organisation/i);
    assert.equal(await page.$eval('#qrBody', (el) => getComputedStyle(el).display), 'none', 'no dollar figures until a scale is set');

    // Set revenue through the two-step dialog.
    await page.click('#qrScale [data-action="App.setFinancialScale"]');
    await page.waitForSelector('#modalBox select');
    // 1.219.0: the first choice is the currency (AUD), then how to size.
    assert.equal(await page.locator('#modalBox select').first().inputValue(), 'AUD');
    await page.locator('#modalBox select').nth(1).selectOption('revenue');
    await page.click('#modalBox .m-btns button:last-child');
    await page.waitForSelector('#modalBox .m-field input');
    await page.fill('#modalBox .m-field input', '8m');
    await page.click('#modalBox .m-btns button:last-child');
    await page.waitForFunction(() => /could cost around/.test(document.getElementById('qrHeadline').innerText));

    const head = await page.$eval('#qrHeadline', (el) => el.innerText);
    assert.match(head, /In an average year, your \d+ open risks? could cost around \$[\d,.]+( million)?\. In a bad year \(1 year in 10\)/);
    assert.match(head, /% of annual revenue/);
    assert.match(await page.$eval('#qrScale', (el) => el.innerText), /annual revenue of \$8,000,000/);
    // The demo's risk method states its own thresholds, so the page says they differ.
    assert.match(await page.$eval('#qrScale', (el) => el.innerText), /own financial thresholds/);
    // 1.220.0: the loss curve and Figures sit open at the top, straight
    // under the headline (they were folded under Show details in 1.218.0).
    assert.equal(await page.$eval('#qrDetails', (el) => el.tagName), 'DIV');
    assert.ok(await page.$eval('#qrDetails', (el) => el.previousElementSibling.contains(document.getElementById('qrHeadline'))), 'headline directly above');
    assert.ok(await page.$eval('#qrLecWrap svg', (el) => el.getBoundingClientRect().height > 0), 'curve visible without a click');
    // The per-risk dialog speaks in incidents and dollars, not "band default".
    await page.click('#qrRiskRows tr:first-child button[data-action="App.editRiskFinancials"]');
    await page.waitForSelector('#modalBox .m-field input');
    const dlg = await page.$eval('#modalBox', (el) => el.innerText);
    assert.match(dlg, /How often could this happen\?/);
    assert.match(dlg, /Cost of a typical incident/);
    assert.ok(!/band default|USD/i.test(dlg), dlg);
    assert.match(await page.$eval('#modalBox .m-field input', (el) => el.placeholder), /^From the rating: \$[\d,]+$/);
    await page.keyboard.press('Escape');
    assert.deepEqual(errors, []);
    await ctx.close();
  });
});
