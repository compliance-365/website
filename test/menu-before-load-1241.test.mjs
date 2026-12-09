// Checkpoint 1.241.0: MineGuard alert, 8 Dec 2026, "Cannot read
// properties of null (reading 'actions')" on the Actions register.
// The menu is in the page from the start, hidden behind the sign-in,
// set-up and loading screens. A person can't click it there, but a
// browser agent or script can, and App.go() then drew the register
// before any records had loaded. Now the menu and the console's own
// buttons do nothing until the records are in.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');

describe('nothing in the console runs before the records load', () => {
  test('App.go returns before drawing when there are no records', () => {
    const go = app.slice(app.indexOf('    go: function (v, fromHistory) {'), app.indexOf('saveCurrentView: async function'));
    assert.ok(go.indexOf('if (!S) return;') !== -1);
    assert.ok(go.indexOf('if (!S) return;') < go.indexOf('renderView(v);'));
  });
  test('the click dispatcher ignores console buttons before the records load', () => {
    assert.match(app, /if \(!S && el\.closest\('#appShell'\)\) return;/);
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
const PUBLIC_DIR = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
let server = null, baseUrl = '', browser = null;
if (!skipReason) {
  server = createServer(async (req, res) => {
    const root = resolve(PUBLIC_DIR);
    const filePath = resolve(root, '.' + decodeURIComponent(req.url.split('?')[0]));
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

describe('in the browser', { skip: skipReason || false }, () => {
  test('a scripted click on the hidden menu at the sign-in screen raises no error', async () => {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.App);
    assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('appShell')).display), 'none');
    const clicked = await page.evaluate(() => {
      const items = Array.from(document.querySelectorAll('#appShell .nav-item[data-v], #appShell [data-action]'));
      items.forEach((b) => b.click());
      return items.length;
    });
    assert.ok(clicked > 10, 'clicked the hidden menu and console buttons');
    await page.waitForTimeout(300);
    assert.deepEqual(errors, []);
    assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('appShell')).display), 'none', 'still on the sign-in screen');
    await page.close();
  });
  test('once the records load, the menu opens the Actions register as before', async () => {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => getComputedStyle(document.getElementById('appShell')).display !== 'none');
    await page.evaluate(() => document.querySelector('.nav-item[data-v="actions"]').click());
    await page.waitForFunction(() => document.getElementById('v-actions').classList.contains('on'));
    assert.ok((await page.textContent('#actTidy')).length > 0, 'the register drew');
    assert.deepEqual(errors, []);
    await page.close();
  });
});
