// Checkpoint 1.209.0. Part 1: the Risk register's before-and-after
// heatmaps (riskHeatPair). Part 2: Financial risk analysis sits under Risks & actions,
// beside the Risk register it is worked out from, in both the List and
// Areas menu layouts. It stays a Full-menu screen, and its ?view= link
// is unchanged.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Lib from '../public/checkpoint/lib.js';

const html = readFileSync(new URL('../public/checkpoint/index.html', import.meta.url), 'utf8');
const group = (g) => {
  const start = html.indexOf('data-group="' + g + '"');
  return html.slice(start, html.indexOf('</details>', start));
};

describe('riskHeatPair', () => {
  const today = '2026-12-02';
  test('counts open risks before and after treatment, and says how many treatment reduced', () => {
    const risks = [
      { id: 'R1', L: 4, I: 4, resL: 2, resI: 4, actions: ['A1'], lastReviewed: '2026-11-01', status: 'Open' },
      { id: 'R2', L: 3, I: 5, actions: [], status: 'Open' },
      { id: 'R3', L: 5, I: 5, resL: 1, resI: 1, actions: [], status: 'Closed' }
    ];
    const actions = [{ id: 'A1', status: 'Open', due: '2026-11-30' }, { id: 'A2', risk: 'R2', status: 'Done', due: '2026-01-01' }];
    const p = Lib.riskHeatPair(risks, actions, today);
    assert.equal(p.open, 2);
    assert.deepEqual(p.inherent, { '4-4': 1, '3-5': 1 });
    assert.deepEqual(p.residual, { '2-4': 1, '3-5': 1 });
    assert.equal(p.reduced, 1);
    assert.equal(p.bandDropped, 1);
    assert.equal(p.highCritBefore, 2);
    assert.equal(p.highCritAfter, 1);
    assert.equal(p.critical, 1);
    assert.equal(p.high, 0);
    assert.equal(p.overdueActions, 1, 'a done action is never overdue; a closed risk is left out');
    assert.equal(p.neverReviewed, 1);
    assert.equal(p.line, 'Treatment has reduced 1 of 2 open risks, 1 to a lower band. High or critical: 2 before, 1 after.');
  });
  test('when every residual equals its inherent rating, it says treatment has not reduced any risk yet', () => {
    const risks = [1, 2, 3].map((i) => ({ id: 'R' + i, L: 4, I: 4, resL: 4, resI: 4, actions: [], status: 'Open' }));
    const p = Lib.riskHeatPair(risks, [], today);
    assert.equal(p.reduced, 0);
    assert.deepEqual(p.inherent, p.residual);
    assert.equal(p.line, 'Treatment hasn\u2019t reduced any risk yet. All 3 open risks are still at their inherent rating.');
  });
  test('one risk, a residual above inherent, and an empty register read correctly', () => {
    assert.equal(Lib.riskHeatPair([{ id: 'R1', L: 2, I: 2, resL: 3, resI: 2, actions: [] }], [], today).line,
      'Treatment hasn\u2019t reduced any risk yet. The open risk is still at its inherent rating, or higher.');
    assert.equal(Lib.riskHeatPair([], [], today).line, 'No open risks to plot.');
    assert.equal(Lib.riskHeatPair(null, null, today).open, 0);
  });
  test('an action counted against two risks counts once', () => {
    const risks = [{ id: 'R1', L: 3, I: 3, actions: ['A1'] }, { id: 'R2', L: 3, I: 3, actions: ['A1'] }];
    assert.equal(Lib.riskHeatPair(risks, [{ id: 'A1', status: 'Open', due: '2026-01-01' }], today).overdueActions, 1);
  });
});

describe('heatmap markup', () => {
  test('the Risk register has both heatmaps, the movement line and the strip', () => {
    for (const id of ['riskHeatInherent', 'riskHeat', 'riskHeatMove', 'riskHeatStrip', 'riskHeatArrow']) assert.match(html, new RegExp('id="' + id + '"'));
    assert.match(html, /<h3>Risk heatmaps<\/h3>/);
  });
});

describe('markup', () => {
  test('Financial risk analysis is in Risks & actions, right after the Risk register, and not in More', () => {
    const risk = group('risk');
    assert.ok(risk.includes('<button class="nav-item nav-full" data-v="quantrisk">Financial risk analysis</button>'));
    assert.ok(risk.indexOf('data-v="risks"') < risk.indexOf('data-v="quantrisk"'));
    assert.ok(risk.indexOf('data-v="quantrisk"') < risk.indexOf('data-v="actions"'));
    assert.ok(!group('more').includes('data-v="quantrisk"'));
    assert.equal(html.split('data-v="quantrisk"').length - 1, 1, 'one menu entry only');
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
const PUBLIC_DIR = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
let server = null, baseUrl = '', browser = null;
if (!skipReason) {
  server = createServer(async (req, res) => {
    let filePath = join(PUBLIC_DIR, decodeURIComponent(req.url.split('?')[0]));
    let st = await stat(filePath).catch(() => null);
    if (st && st.isDirectory()) { filePath = join(filePath, 'index.html'); st = await stat(filePath).catch(() => null); }
    if (!st) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'application/octet-stream' });
    res.end(await readFile(filePath));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  baseUrl = 'http://127.0.0.1:' + server.address().port;
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

describe('in the demo', { skip: skipReason || false }, () => {
  test('Areas: the old deep link opens it with the Risks & actions tabs', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1&menu=areas&view=quantrisk', { waitUntil: 'networkidle' });
    // Full menu, so the specialist screen is available as a tab.
    await page.evaluate(() => { if (document.body.classList.contains('nav-simple')) App.toggleNavMode(); App.go('quantrisk'); });
    await page.waitForSelector('#v-quantrisk.on .area-tabs', { timeout: 10000 });
    const tabs = await page.locator('#v-quantrisk .area-tab').evaluateAll((els) => els.map((e) => e.dataset.id));
    assert.ok(tabs.includes('risks') && tabs.includes('actions') && tabs.includes('quantrisk'), 'tabs: ' + tabs.join(','));
    assert.equal(await page.locator('#v-quantrisk .area-tab[aria-selected="true"]').getAttribute('data-id'), 'quantrisk');
    assert.equal(await page.locator('.nav-group[data-group="risk"] .nav-item[data-v="quantrisk"]').isVisible(), true);
    // A tab back to the Risk register shows Financial risk analysis as a tab there too.
    await page.locator('#v-quantrisk .area-tab[data-id="risks"]').click();
    await page.waitForSelector('#v-risks.on .area-tab[data-id="quantrisk"]');
    assert.deepEqual(errors, []);
    await ctx.close();
  });
  test('Risk register: before and after heatmaps, the inherent cell filter, and the strip', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1&view=risks', { waitUntil: 'networkidle' });
    await page.waitForSelector('#v-risks.on #riskHeatInherent .cell', { state: 'attached' });
    await page.evaluate(() => { document.getElementById('riskCharts').open = true; });
    assert.equal(await page.locator('#riskHeatInherent .cell').count(), 25);
    assert.equal(await page.locator('#riskHeat .cell').count(), 25);
    assert.match(await page.locator('#riskHeatMove').textContent(), /^Treatment ha/);
    assert.equal(await page.locator('#riskHeatStrip .hs-tile').count(), 4);
    // An inherent cell filters the table by score before treatment.
    const cell = page.locator('#riskHeatInherent .cell').filter({ hasText: /\d/ }).first();
    const n = Number(await cell.textContent());
    await cell.click();
    await page.waitForSelector('#riskCellFilterChip .feed-filter-chip');
    assert.match(await page.locator('#riskCellFilterChip').textContent(), /Before treatment: likelihood/);
    assert.equal(await page.locator('#riskRows tr[data-id]').count(), n);
    assert.equal(await page.locator('#riskHeatInherent .cell.on').count(), 1);
    assert.equal(await page.locator('#riskHeat .cell.on').count(), 0, 'only the heatmap clicked shows the selected cell');
    // The Critical tile filters the table to Critical.
    await page.locator('#riskHeatStrip [data-id="Critical"]').click();
    await page.waitForFunction(() => !document.querySelector('#riskCellFilterChip .feed-filter-chip'));
    assert.equal(await page.locator('#riskFilters .f-pill.on').textContent(), 'Critical');
    assert.deepEqual(errors, []);
    await ctx.close();
  });
  test('List: it shows under Risks & actions with the Full menu', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1&menu=list', { waitUntil: 'networkidle' });
    await page.evaluate(() => { if (document.body.classList.contains('nav-simple')) App.toggleNavMode(); });
    const item = page.locator('.nav-group[data-group="risk"] .nav-item[data-v="quantrisk"]');
    await item.click();
    await page.waitForFunction(() => document.getElementById('v-quantrisk').classList.contains('on'));
    await ctx.close();
  });
});
