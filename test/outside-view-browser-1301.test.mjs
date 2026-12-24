// 1.303.0 Outside view in the browser (demo mode, no network): the screen
// draws, a check runs through the same rules, an action is raised under a
// risk once, and a name can be marked as known. Also: a tenant without the
// add-on sees nothing of it.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readdirSync, statSync } from 'node:fs';
import { join, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
const PUBLIC_DIR = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
let server = null, baseUrl = '', browser = null;
if (!skipReason) {
  // Serve only files found by walking public/ up front, so no request text is ever used as a file path.
  const FILES = new Map();
  for (const rel of readdirSync(PUBLIC_DIR, { recursive: true })) {
    const abs = join(PUBLIC_DIR, rel);
    if (statSync(abs).isFile()) FILES.set('/' + String(rel).split(sep).join('/'), abs);
  }
  server = createServer(async (req, res) => {
    let url = decodeURIComponent(req.url.split('?')[0]);
    if (url.endsWith('/')) url += 'index.html';
    const abs = FILES.get(url);
    if (!abs) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[extname(abs)] || 'application/octet-stream' });
    res.end(await readFile(abs));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  baseUrl = 'http://127.0.0.1:' + server.address().port;
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

describe('Outside view in the browser', { skip: skipReason || false }, () => {
  test('check, raise an action once, mark a name as known', async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.evaluate(() => window.App.go('outsideview'));
    assert.ok(await page.$('#v-outsideview.view.on'));
    assert.match(await page.textContent('#ovHead'), /Not run yet/);
    await page.click('[data-action="App.outsideViewRun"]');
    await page.waitForSelector('#ovBody table');
    const text = await page.textContent('#ovBody');
    assert.match(text, /northwind\.example\.com\.au/);
    assert.match(text, /No DMARC|only monitors/i);
    assert.match(text, /expires in 11 days/);
    assert.match(text, /northwlnd\.example\.com\.au/);
    assert.match(text, /staging\.northwind/);
    // 1.307.0: Azure group and old DNS records
    assert.match(text, /Azure: Northwind production/);
    assert.match(text, /remote desktop \(3389\)/);
    assert.match(text, /northwind-portal\.azurewebsites\.net/);
    assert.match(text, /ISO 27001 A\.8\.20/);
    assert.match(text, /not a test of your defences|Nothing is logged in to/i);
    const before = await page.evaluate(() => window.App && document.querySelectorAll('[data-action="App.outsideViewRaise"]').length);
    assert.ok(before >= 4, 'findings can be raised: ' + before);
    // raise one
    await page.click('[data-action="App.outsideViewRaise"]');
    await page.waitForFunction((n) => document.querySelectorAll('[data-action="App.outsideViewRaise"]').length === n - 1, before);
    // raise the rest, then none are left to raise and each is linked to an action
    await page.click('[data-action="App.outsideViewRaiseAll"]');
    await page.waitForFunction(() => !document.querySelector('[data-action="App.outsideViewRaise"]'));
    await page.evaluate(() => window.App.go('actions'));
    const actionsText = await page.textContent('#v-actions');
    assert.match(actionsText, /Outside view:/);
    // known
    await page.evaluate(() => window.App.go('outsideview'));
    const known = await page.$$('[data-action="App.outsideViewKnown"]');
    assert.ok(known.length >= 2);
    await known[0].click();
    await page.waitForFunction((n) => document.querySelectorAll('[data-action="App.outsideViewKnown"]').length === n - 1, known.length);
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('a tenant without the add-on sees no Outside view menu item, and cannot open the screen', async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    const shown = () => page.evaluate(() => document.querySelector('.nav-item[data-v="outsideview"]').style.display !== 'none');
    assert.equal(await shown(), true, 'the demo holds it');
    await page.evaluate(() => window.App.toggleEntitlement('outsideview'));
    await page.waitForFunction(() => document.querySelector('.nav-item[data-v="outsideview"]').style.display === 'none');
    assert.equal(await shown(), false);
    // Typing the screen in still says why it is empty, offers no Check now, and running it does nothing.
    await page.evaluate(() => window.App.go('outsideview'));
    assert.match(await page.textContent('#ovHead'), /add-on that is not switched on/);
    assert.equal(await page.$('[data-action="App.outsideViewRun"]'), null);
    await page.evaluate(() => window.App.outsideViewRun());
    assert.equal((await page.textContent('#ovBody')).trim(), '');
    assert.doesNotMatch(await page.textContent('#ovHead'), /Last checked/);
    // The Frameworks page does not list it either (demo still lists it as a toggle, so check the real-tenant rule in the code).
    assert.deepEqual(errors, []);
    await page.close();
  });
});
