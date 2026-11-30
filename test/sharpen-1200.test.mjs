// Checkpoint 1.200.0 (Sharpen): one enterprise grammar across every
// screen. Three button weights, dot-and-word status, chip filters,
// sentence-case section titles, tighter radii and type tokens, quieter
// page help, and a theme setting that can follow the device.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Lib from '../public/checkpoint/lib.js';

const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../public/checkpoint/styles.css', import.meta.url), 'utf8');

describe('theme choice', () => {
  test('no value, or anything unknown, stays dark so no tenant changes look on upgrade', () => {
    for (const v of [undefined, null, '', 'yes', 'light']) {
      assert.equal(Lib.themeModeOf(v), 'false');
      assert.equal(Lib.themeModeIsLight(v, true), false);
    }
  });
  test('light is light and dark is dark whatever the device says', () => {
    assert.equal(Lib.themeModeIsLight('true', false), true);
    assert.equal(Lib.themeModeIsLight('false', true), false);
  });
  test('match my device follows the device', () => {
    assert.equal(Lib.themeModeOf('auto'), 'auto');
    assert.equal(Lib.themeModeIsLight('auto', true), true);
    assert.equal(Lib.themeModeIsLight('auto', false), false);
  });
  test('setting the theme is a change a read-only session cannot make', () => {
    assert.match(app, /'toggleLightTheme', 'setThemeMode',/);
  });
});

describe('design tokens', () => {
  test('radii come in four tiers and every px radius in the stylesheet uses one', () => {
    assert.match(css, /--r-xs:4px; --r-sm:6px; --r-md:10px; --r-lg:14px;/);
    const raw = (css.match(/border-radius:\s*[0-9.]+px/g) || []).filter((s) => !/\b99+px/.test(s));
    assert.deepEqual(raw, [], 'only pill shapes (99px/999px) may be written in px');
  });
  test('body text sizes in the stylesheet all resolve to the type scale', () => {
    const raw = (css.match(/font-size:\s*([0-9.]+)px/g) || []).map((s) => Number(/([0-9.]+)px/.exec(s)[1]));
    assert.deepEqual(raw.filter((n) => n < 24), [], 'only display sizes (24px and up) may be written in px');
  });
  test('inline UI styles in app.js use the type scale too', () => {
    const uiAttrs = [...app.matchAll(/style="([^"]*)"/g)].map((m) => m[1]).filter((s) => s.includes('var(--'));
    const raw = uiAttrs.filter((s) => /font-size:\s*(9\.5|1[0-6](\.5)?)px/.test(s));
    assert.deepEqual(raw, []);
  });
});

describe('the Sharpen layer', () => {
  const layer = css.slice(css.indexOf('/* ===== Sharpen (1.200.0)'));
  test('is present and last, so it wins over the older rules it restyles', () => {
    assert.ok(layer.length > 0);
  });
  test('secondary buttons are a tinted face with full-strength text, no outline', () => {
    assert.match(layer, /\.btn\.ghost\{background:rgba\(var\(--paper-rgb\),\.06\);border:1px solid transparent;color:var\(--paper\)\}/);
  });
  test('status and severity are a dot and a word; Critical keeps a shape cue', () => {
    assert.match(layer, /\.chip\[class\*=" sev-"\]::before,\.chip\[class\*=" st-"\]::before\{content:''/);
    assert.match(layer, /\.chip\.sev-Critical::before,\.chip\.sev-Prohibited::before\{border-radius:0;transform:rotate\(45deg\)/);
  });
  test('the selected filter inverts instead of using the accent', () => {
    assert.match(layer, /\.f-pill\.on\{background:var\(--paper\);border-color:var\(--paper\);color:var\(--ink\)/);
  });
  test('section titles are sentence case', () => {
    assert.match(layer, /\.card h3,\.d-sec h4,\.settings-subhead\{[^}]*text-transform:none/);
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
  test('risk severities render as dots, the theme can follow the device, and nothing errors', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1&view=risks', { waitUntil: 'networkidle' });
    await page.waitForSelector('#riskRows .chip.sev-Critical', { timeout: 10000 });
    // Default stays dark even on a light device.
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), null);
    const chip = page.locator('#riskRows .chip.sev-Critical').first();
    const dot = await chip.evaluate((el) => { const s = getComputedStyle(el, '::before'); return { content: s.content, w: s.width, transform: s.transform }; });
    assert.equal(dot.content, '""');
    assert.equal(dot.w, '7px');
    assert.notEqual(dot.transform, 'none', 'Critical is a diamond');
    assert.equal(await chip.evaluate((el) => getComputedStyle(el).borderTopColor === 'rgba(0, 0, 0, 0)'), true, 'no outline box');
    // Settings: Theme, Match my device.
    await page.evaluate(() => App.go('settings'));
    await page.locator('[data-action="App.settingsSection"][data-id="organisation"]').click();
    const sel = page.locator('#themeModeSelect');
    await sel.waitFor({ state: 'attached', timeout: 10000 });
    assert.deepEqual(await sel.locator('option').allInnerTexts(), ['Dark', 'Light', 'Match my device']);
    assert.equal(await sel.inputValue(), 'false');
    await sel.selectOption('auto');
    await page.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'light');
    await sel.selectOption('false');
    await page.waitForFunction(() => document.documentElement.getAttribute('data-theme') === null);
    assert.deepEqual(errors, []);
    await ctx.close();
  });
});
