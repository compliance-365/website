// Checkpoint 1.204.0: the Areas menu layout. Eight areas in the sidebar,
// the current area's screens as tabs across the top of the page. A
// per-organisation setting; a tenant with no choice saved keeps the List
// layout, so no live client's menu moves until an administrator picks it.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Lib from '../public/checkpoint/lib.js';

const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../public/checkpoint/index.html', import.meta.url), 'utf8');

describe('menu layout setting', () => {
  test('a live tenant with no choice saved keeps the List layout', () => {
    for (const v of [undefined, null, '', 'something']) assert.equal(Lib.menuLayoutOf(v, false), 'list');
  });
  test('the demo opens in Areas from a link with &menu=areas; a saved choice still wins', () => {
    assert.equal(Lib.menuLayoutOf(undefined, 'areas'), 'areas');
    assert.equal(Lib.menuLayoutOf(undefined, ''), 'list');
    assert.equal(Lib.menuLayoutOf('list', 'areas'), 'list');
  });
  test('a saved choice wins', () => {
    assert.equal(Lib.menuLayoutOf('areas', false), 'areas');
  });
  test('changing it is a change a read-only session cannot make, and it is audited', () => {
    assert.match(app, /'setThemeMode', 'setMenuLayout',/);
    assert.match(app, /audit\('Setting changed', 'Setting', 'menuLayout', before, value\)/);
  });
  test('the setting sits in Settings, Organisation, beside Theme', () => {
    assert.match(html, /id="themeRow"[^>]*><\/div>\s*<div class="card fw-admin-row" id="menuLayoutRow"/);
  });
});

describe('areaTabs', () => {
  const items = [
    { v: 'a', label: ' First ', count: '2', available: true },
    { v: 'b', label: 'Hidden', available: false },
    { v: 'c', label: 'Third', available: true }
  ];
  test('only screens this person can open, in menu order, with the current one marked', () => {
    assert.deepEqual(Lib.areaTabs(items, 'c'), [
      { v: 'a', label: 'First', count: '2', on: false },
      { v: 'c', label: 'Third', count: '', on: true }
    ]);
  });
  test('no tab row for an area with one screen', () => {
    assert.deepEqual(Lib.areaTabs([items[0], items[1]], 'a'), []);
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
const PUBLIC_DIR = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
let server = null, baseUrl = '', browser = null;
if (!skipReason) {
  server = createServer(async (req, res) => {
    const urlPath = decodeURIComponent(req.url.split('?')[0]);
    let filePath = join(PUBLIC_DIR, urlPath);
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
  test('areas, tabs, remembered screens, deep links, and switching back to List', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    // A deep link still lands on its screen, with its area's tabs.
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1&menu=areas&view=risks', { waitUntil: 'networkidle' });
    await page.waitForSelector('#v-risks.on .area-tabs', { timeout: 10000 });
    assert.equal(await page.evaluate(() => document.body.classList.contains('nav-areas')), true);
    assert.equal(await page.locator('#v-risks .area-tab[aria-selected="true"]').getAttribute('data-id'), 'risks');
    // Only the current area lists its screens in the sidebar.
    assert.equal(await page.locator('.nav-item[data-v="risks"]').isVisible(), true);
    assert.equal(await page.locator('.nav-item[data-v="vendors"]').isVisible(), false);
    // An area heading opens the area; a tab moves within it.
    await page.locator('.nav-group[data-group="suppliers"] > .nav-label').click();
    await page.waitForFunction(() => document.getElementById('v-vendors').classList.contains('on'));
    await page.locator('#v-vendors .area-tab[data-id="assets"]').click();
    await page.waitForFunction(() => document.getElementById('v-assets').classList.contains('on'));
    // Back to Risks & actions returns to the last screen used there.
    await page.locator('.nav-group[data-group="risk"] > .nav-label').click();
    await page.waitForFunction(() => document.getElementById('v-risks').classList.contains('on'));
    // Settings: switch to List and everything is back in the sidebar.
    await page.evaluate(() => App.go('settings'));
    await page.locator('[data-action="App.settingsSection"][data-id="organisation"]').click();
    await page.locator('#menuLayoutSelect').selectOption('list');
    await page.waitForFunction(() => !document.body.classList.contains('nav-areas'));
    assert.equal(await page.locator('.area-tabs').count(), 0);
    assert.equal(await page.locator('.nav-item[data-v="vendors"]').isVisible(), true);
    assert.deepEqual(errors, []);
    await ctx.close();
  });
});
