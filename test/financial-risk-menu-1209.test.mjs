// Checkpoint 1.209.0: Financial risk analysis sits under Risks & actions,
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

const html = readFileSync(new URL('../public/checkpoint/index.html', import.meta.url), 'utf8');
const group = (g) => {
  const start = html.indexOf('data-group="' + g + '"');
  return html.slice(start, html.indexOf('</details>', start));
};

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
