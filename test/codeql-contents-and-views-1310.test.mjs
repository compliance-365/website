// Two small code-scanning fixes in app.js (Checkpoint 1.310.0) that must not change what anyone sees:
//   1. The contents list of a generated policy document: each entry is the heading's own text, escaped, exactly as before.
//   2. Opening a screen: by the menu and by a ?view= link, the same screens open as before; a name that is not one of the app's own
//      screens (constructor, toString, __proto__ ...) opens nothing and breaks nothing.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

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
    let body = await readFile(filePath);
    // Expose the document builder to the test page only.
    if (filePath.endsWith('/checkpoint/app.js')) body = Buffer.from(String(body).replace('  function buildTemplateHtml(t, opts) {', '  window.__bt = function () { return buildTemplateHtml.apply(null, arguments); }; window.__epc = function () { return effectivePolicyContent.apply(null, arguments); };\n  function buildTemplateHtml(t, opts) {'));
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'application/octet-stream' });
    res.end(body);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  baseUrl = 'http://127.0.0.1:' + server.address().port;
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (server) server.close(); });
const closeModal = (p) => p.evaluate(() => { const m = document.getElementById('modalBox'), o = document.getElementById('modalOverlay'); if (m) m.classList.remove('open'); if (o) o.classList.remove('open'); }).catch(() => {});

describe('contents list of a generated document', { skip: skipReason || false }, () => {
  test('every entry is its heading\'s own text, escaped, with the number in front; a heading with markup characters stays text', async () => {
    const page = await browser.newPage();
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    const html = await page.evaluate(() => {
      const t = JSON.parse(JSON.stringify(window.POLICY_TEMPLATES.find((x) => x.id === 'infosec-policy')));
      t.tables = [{ title: 'Scales & "limits" <b>bold</b> <script>x()</script>', head: ['A'], rows: [['1']] }];
      return window.__bt(window.__epc(t, t.title + '.html'), { clientLabel: 'Acme', owner: 'Cem', reviewDate: '2027-10-09', approved: true, generatedDate: '9 October 2026', version: '1.0', approvedBy: 'Ekin', classification: 'Internal', layout: 'enterprise' });
    });
    const doc = await browser.newPage();
    await doc.setContent(html);
    const r = await doc.evaluate(() => {
      const heads = [...document.querySelectorAll('h2')].map((h) => h.textContent.trim());
      const labels = [...document.querySelectorAll('.toc .toc-l')].map((x) => x.textContent);
      return { heads, labels, tocHtml: document.querySelector('.toc').innerHTML, scripts: document.querySelectorAll('.toc script, .toc b').length, nums: [...document.querySelectorAll('.toc .toc-n')].map((x) => x.textContent) };
    });
    assert.ok(r.heads.length >= 5);
    assert.deepEqual(r.labels, r.heads, 'each contents entry reads exactly like its heading');
    assert.ok(r.labels.includes('Scales & "limits" <b>bold</b> <script>x()</script>'), 'shown as text');
    assert.equal(r.scripts, 0, 'no element came from the heading text');
    assert.match(r.tocHtml, /&lt;b&gt;bold&lt;\/b&gt;/);
    assert.deepEqual(r.nums, r.heads.map((_, i) => String(i + 1).padStart(2, '0')));
    await doc.close(); await page.close();
  });
});

describe('opening screens', { skip: skipReason || false }, () => {
  test('every menu item opens its own screen, and a ?view= link opens the same one', async () => {
    const page = await browser.newPage();
    const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await closeModal(page);
    const views = await page.evaluate(() => [...document.querySelectorAll('.nav-item[data-v]')].map((n) => n.dataset.v).filter((v) => document.getElementById('v-' + v)));
    assert.ok(views.length >= 10, 'the menu lists the screens: ' + views.length);
    for (const v of views) {
      await page.evaluate((v) => window.App.go(v), v); await closeModal(page);
      const on = await page.evaluate((v) => ({ open: document.getElementById('v-' + v).classList.contains('on'), item: document.querySelector('.nav-item[data-v="' + v + '"]').getAttribute('aria-current') }), v);
      assert.deepEqual(on, { open: true, item: 'page' }, v);
    }
    for (const v of ['risks', 'actions', 'reviews']) {
      const p2 = await browser.newPage(); p2.on('pageerror', (e) => errors.push(String(e)));
      await p2.goto(baseUrl + '/checkpoint/index.html?demo=1&view=' + v, { waitUntil: 'networkidle' }); await closeModal(p2);
      assert.equal(await p2.evaluate((v) => document.getElementById('v-' + v).classList.contains('on'), v), true, '?view=' + v);
      await p2.close();
    }
    assert.deepEqual(errors, []);
    await page.close();
  });
  test('names that are not the app\'s own screens open nothing and break nothing', async () => {
    const errors = [];
    for (const bad of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf', 'nonexistent']) {
      const p = await browser.newPage(); p.on('pageerror', (e) => errors.push(bad + ': ' + e));
      await p.goto(baseUrl + '/checkpoint/index.html?demo=1&view=' + bad, { waitUntil: 'networkidle' }); await closeModal(p);
      const on = await p.evaluate(() => [...document.querySelectorAll('.view.on, section.on')].map((x) => x.id));
      assert.ok(on.length <= 1, bad + ' opened ' + on.join(','));
      await p.evaluate((bad) => { try { window.App.go(bad); } catch (e) { /* no such screen */ } }, bad);
      assert.ok(await p.evaluate(() => document.querySelectorAll('.view.on, section.on').length) <= 1, bad + ': nothing odd after App.go');
      await p.close();
    }
    assert.deepEqual(errors, []);
  });
});
