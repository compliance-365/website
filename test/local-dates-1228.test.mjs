// Checkpoint 1.228.0: "today" is the user's own date, not the UTC date.
// Before 10am in Brisbane, new Date().toISOString() is still yesterday,
// so an action completed at 8:30am on 5 Dec was dated 4 Dec. Also: the
// Trust Center preview's fonts (CSP font-src) and the MSP console on a
// phone. The suite runs with TZ=Australia/Brisbane (package.json), so a
// UTC-only date bug shows up here rather than in a client's records.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import Lib from '../public/checkpoint/lib.js';

const read = (p) => readFileSync(new URL('../public/' + p, import.meta.url), 'utf8');

describe('todayStr', () => {
  test('the local calendar date, not the UTC one', () => {
    // 8:30am Saturday 5 Dec in Brisbane is 10:30pm Friday 4 Dec UTC.
    const morning = new Date('2026-12-04T22:30:00Z');
    const expected = morning.getFullYear() + '-' + String(morning.getMonth() + 1).padStart(2, '0') + '-' + String(morning.getDate()).padStart(2, '0');
    assert.equal(Lib.todayStr(morning), expected);
    if (process.env.TZ === 'Australia/Brisbane') assert.equal(Lib.todayStr(morning), '2026-12-05');
  });
  test('pads months and days, and defaults to now', () => {
    assert.equal(Lib.todayStr(new Date(2027, 0, 3, 9, 0)), '2027-01-03');
    assert.match(Lib.todayStr(), /^\d{4}-\d{2}-\d{2}$/);
  });
  test('an invalid date gives an empty string, not NaN-NaN-NaN', () => {
    assert.equal(Lib.todayStr(new Date('nope')), '');
  });
  test('a non-ISO date is read back as the same local date', () => {
    assert.equal(Lib.normaliseDateInput('September 16, 2026'), '2026-09-16');
  });
});

describe('no UTC "today" left in the browser code', () => {
  for (const f of ['checkpoint/app.js', 'checkpoint/lib.js', 'checkpoint/store.js', 'checkpoint/graph.js', 'owner/owner.js']) {
    test(f, () => {
      assert.doesNotMatch(read(f), /new Date\(\)\.toISOString\(\)\.slice\(0, ?10\)/, 'use CheckpointLib.todayStr() for today\'s date');
    });
  }
});

describe('Trust Center fonts', () => {
  test('the app\'s policy lets the srcdoc preview use its embedded data: fonts', () => {
    const csp = read('checkpoint/index.html').match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
    assert.match(csp, /font-src 'self' data:;/);
    assert.match(csp, /script-src 'self';/, 'script-src unchanged');
  });
});

let chromium = null, devices = null, skipReason = null;
try { ({ chromium, devices } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
const PUBLIC_DIR = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2' };
let server = null, baseUrl = '', browser = null;
if (!skipReason) {
  server = createServer(async (req, res) => {
    // Only ever serve files inside public/: a request like /../../etc
    // resolves outside it and is refused (CodeQL path finding).
    const root = resolve(PUBLIC_DIR);
    let filePath = resolve(root, '.' + decodeURIComponent(req.url.split('?')[0]));
    if (filePath !== root && !filePath.startsWith(root + sep)) { res.writeHead(403); res.end(); return; }
    let st = await stat(filePath).catch(() => null);
    if (st && st.isDirectory()) { filePath = resolve(filePath, 'index.html'); st = await stat(filePath).catch(() => null); }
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

describe('in the browser', { skip: skipReason || false }, () => {
  test('an action completed at 8:30am in Brisbane is dated that day', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: 'Australia/Brisbane' });
    const page = await ctx.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.clock.install({ time: new Date('2026-12-05T08:30:00+10:00') });
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1&view=actions', { waitUntil: 'load' });
    await page.clock.runFor(4000);
    await page.evaluate(() => { App.complete('ACT-006'); });
    await page.clock.runFor(500);
    await page.locator('#modalBox button', { hasText: /^Complete$/ }).click();
    await page.clock.runFor(1500);
    const dates = await page.evaluate(() => {
      const key = Object.keys(localStorage).find((k) => /^checkpoint-demo/.test(k));
      const d = JSON.parse(localStorage.getItem(key));
      return (d.actionUpdates || []).filter((u) => u.action === 'ACT-006' && u.status === 'Done').map((u) => u.date);
    });
    assert.deepEqual(dates.slice(-1), ['2026-12-05']);
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  test('the Trust Center preview loads its fonts without a policy error', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(10000);
    const blocked = [];
    page.on('console', (m) => { if (m.type() === 'error' && /font/i.test(m.text())) blocked.push(m.text().slice(0, 120)); });
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1&view=trustcenter', { waitUntil: 'networkidle' });
    await page.waitForSelector('#tcPreview');
    await page.waitForTimeout(800);
    assert.deepEqual(blocked, []);
    await ctx.close();
  });

  test('the MSP console fits a phone screen on every tab', async () => {
    const ctx = await browser.newContext({ ...devices['iPhone 13'] });
    const page = await ctx.newPage();
    page.setDefaultTimeout(10000);
    await page.goto(baseUrl + '/owner/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.waitForSelector('.owner-tab.on');
    const tabs = await page.locator('.owner-tab:visible').count();
    assert.ok(tabs >= 4);
    for (let i = 0; i < tabs; i++) {
      await page.locator('.owner-tab:visible').nth(i).click();
      await page.waitForTimeout(150);
      const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      assert.ok(sw <= cw + 1, 'tab ' + i + ' scrolls sideways: ' + sw + ' > ' + cw);
    }
    const back = await page.locator('.owner-top [data-action="OwnerApp.backToClientConsole"]').boundingBox();
    assert.ok(back.x + back.width <= 391, '"Back to client console" is on screen');
    await ctx.close();
  });
});
