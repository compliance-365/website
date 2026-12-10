// Checkpoint 1.250.0: MineGuard alert, 10 Dec 2026, App.addActionUpdate
// "Cannot read properties of null (reading 'actions')". A script or AI
// browser can call any App.* handler by name before the records load.
// Every handler must do nothing (no error) until they have.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');

describe('handlers are guarded before the records load', () => {
  test('every App handler is wrapped so a not-loaded failure does nothing', () => {
    assert.match(app, /function guardAppBeforeLoad\(\)/);
    assert.match(app, /return !S && e instanceof TypeError/);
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
  test('calling record handlers by name at the sign-in screen raises no error', async () => {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.App);
    const names = ['addActionUpdate', 'complete', 'openAction', 'editAction', 'deleteAction', 'setActionField',
      'openRisk', 'editRisk', 'deleteRisk', 'editVendor', 'openAsset', 'setControlOwner', 'setClauseStatus',
      'openIncident', 'filterAct', 'filterRisk', 'approveSoa', 'exportAllZip', 'toggleAutoScan', 'runScan'];
    const result = await page.evaluate(async (list) => {
      const thrown = [];
      for (const n of list) {
        if (typeof App[n] !== 'function') { thrown.push(n + ': missing'); continue; }
        try { await App[n]('A-1', 'x', 'y'); } catch (e) { thrown.push(n + ': ' + e); }
      }
      return thrown;
    }, names);
    await page.waitForTimeout(200);
    assert.deepEqual(result, []);
    assert.deepEqual(errors, []);
    await page.close();
  });
  test('once the records load, a handler still works as before', async () => {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => getComputedStyle(document.getElementById('appShell')).display !== 'none');
    await page.evaluate(() => App.go('actions'));
    await page.waitForFunction(() => document.getElementById('v-actions').classList.contains('on'));
    assert.ok((await page.textContent('#actTidy')).length > 0);
    assert.deepEqual(errors, []);
    await page.close();
  });
});
