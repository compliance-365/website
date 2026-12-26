// 1.311.0: an opened scan result names the records involved, gives one main
// next step and never changes a result. Pure logic first, then the browser.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
globalThis.window = globalThis.window || globalThis;
const L = require('../public/checkpoint/lib.js');

const TODAY = '2027-01-10';
const v = (o) => Object.assign({ id: 'VEN-1', name: 'Acme', criticality: 'High', lastReviewed: '', nextReviewDue: '' }, o);

describe('supplierCheckRecords', () => {
  test('names the important suppliers that were never reviewed, most critical first', () => {
    const rec = L.supplierCheckRecords([
      v({ id: 'VEN-2', name: 'Zed Hosting', criticality: 'High' }),
      v({ id: 'VEN-1', name: 'Acme Payroll', criticality: 'Critical' }),
      v({ id: 'VEN-3', name: 'Stationery Co', criticality: 'Low' })
    ], TODAY);
    assert.equal(rec.important, true);
    assert.deepEqual(rec.items.map((i) => i.name), ['Acme Payroll', 'Zed Hosting']);
    assert.equal(rec.items[0].tag, 'Never reviewed');
    assert.equal(L.supplierCheckHeading(rec), '2 important suppliers have never had a security review');
  });
  test('overdue and mixed headings read correctly, singular too', () => {
    const od = L.supplierCheckRecords([v({ lastReviewed: '2025-01-01', nextReviewDue: '2026-01-01' })], TODAY);
    assert.equal(L.supplierCheckHeading(od), '1 important supplier is overdue for a security review');
    assert.equal(od.items[0].tag, 'Overdue since 2026-01-01');
    const mixed = L.supplierCheckRecords([v({ id: 'A' }), v({ id: 'B', lastReviewed: '2025-01-01', nextReviewDue: '2026-01-01' })], TODAY);
    assert.equal(L.supplierCheckHeading(mixed), '2 important suppliers need a security review');
  });
  test('lower-rated suppliers are listed only when no important supplier is the problem', () => {
    const low = L.supplierCheckRecords([v({ criticality: 'Low' })], TODAY);
    assert.equal(low.important, false);
    assert.equal(L.supplierCheckHeading(low), '1 supplier has never had a security review');
    const both = L.supplierCheckRecords([v({ criticality: 'Low', id: 'L' }), v({ id: 'H' })], TODAY);
    assert.deepEqual(both.items.map((i) => i.id), ['H']);
  });
  test('ended and reviewed suppliers are left out; the list agrees with the result', () => {
    const list = [
      v({ id: 'E', exit: { ended: true } }),
      v({ id: 'R', lastReviewed: '2026-12-01', nextReviewDue: '2027-12-01' })
    ];
    assert.deepEqual(L.supplierCheckRecords(list, TODAY).items, []);
    assert.equal(L.supplierCheckResult(list, TODAY).result, 'pass');
    const bad = [v({ id: 'X' })];
    assert.equal(L.supplierCheckResult(bad, TODAY).result, 'fail');
    assert.equal(L.supplierCheckRecords(bad, TODAY).items.length, 1);
    const review = [v({ criticality: 'Low' })];
    assert.equal(L.supplierCheckResult(review, TODAY).result, 'review');
    assert.equal(L.supplierCheckRecords(review, TODAY).items.length, 1);
  });
  test('it does not change the vendors it is given', () => {
    const list = [v({ id: 'X' })];
    const before = JSON.stringify(list);
    L.supplierCheckRecords(list, TODAY);
    assert.equal(JSON.stringify(list), before);
  });
});

describe('checkFixTarget', () => {
  test('register checks open their screen, cloud checks open the right admin site', () => {
    assert.deepEqual(L.checkFixTarget({ id: 'supplier', area: 'Supplier' }), { kind: 'view', view: 'vendors', label: 'Open the supplier register' });
    assert.equal(L.checkFixTarget({ id: 'mfa-all', area: 'Identity' }).url, 'https://entra.microsoft.com/');
    assert.equal(L.checkFixTarget({ id: 'x', area: 'Cloud (AWS)' }).kind, 'url');
    assert.equal(L.checkFixTarget({ id: 'x', area: 'Governance' }), null);
  });
  test('every target is https and every view is a real screen', async () => {
    const html = await readFile(join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public', 'checkpoint', 'index.html'), 'utf8');
    for (const id of ['supplier', 'ai-supplier', 'ai-inventory', 'ai-impact', 'ai-incidents', 'incident-lessons', 'audit-review', 'training', 'policy', 'bcp']) {
      const t = L.checkFixTarget({ id, area: 'x' });
      assert.ok(html.includes('id="v-' + t.view + '"'), id + ' -> ' + t.view);
    }
    for (const area of ['Identity', 'Devices', 'Email', 'Monitoring', 'Apps & Data', 'Privacy', 'Cloud (Azure)', 'Cloud (AWS)', 'Secure development (GitHub)']) {
      assert.match(L.checkFixTarget({ id: 'x', area }).url, /^https:\/\//);
    }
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
    let body = await readFile(filePath);
    if (filePath.endsWith('/checkpoint/app.js')) body = Buffer.from(String(body).replace('  function orgProfileValue(key) {', '  window.__S = function () { return S; };\n  function orgProfileValue(key) {'));
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'application/octet-stream' });
    res.end(body);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  baseUrl = 'http://127.0.0.1:' + server.address().port;
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

describe('in the browser', { skip: skipReason || false }, () => {
  test('opened supplier check names the suppliers; opening checks changes no result', async () => {
    const page = await browser.newPage();
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__S && window.__S().vendors);
    await page.evaluate(() => {
      const s = window.__S();
      s.vendors = [
        { id: 'VEN-901', name: 'Northwind Hosting', criticality: 'Critical', lastReviewed: '', nextReviewDue: '' },
        { id: 'VEN-902', name: 'Tailspin CRM', criticality: 'High', lastReviewed: '', nextReviewDue: '' }
      ];
    });
    await page.click('.nav-item[data-v="scan"]');
    await page.evaluate(() => window.App.runScan());
    await page.waitForSelector('#checkList .check-row-group');
    const snap = () => page.evaluate(() => { const s = window.__S(); return JSON.stringify([s.lastResults, s.lastNotes, s.risks, s.actions, s.controls.map((c) => c.st)]); });
    const before = await snap();
    await page.evaluate(() => window.App.openCheck('supplier'));
    await page.waitForSelector('#checkList .check-row-group.open[data-check="supplier"] .chk-detail');
    const box = page.locator('#checkList .check-row-group.open[data-check="supplier"] .chk-detail');
    const text = await box.innerText();
    assert.match(text, /2 important suppliers have never had a security review/);
    assert.match(text, /Northwind Hosting/);
    assert.match(text, /Tailspin CRM/);
    assert.equal(await box.locator('.chk-item').count(), 2);
    assert.match(await box.locator('.chk-btns .btn').first().innerText(), /Review Northwind Hosting/);
    assert.match(text, /Open the supplier register/);
    assert.match(text, /Covered another way\?/);
    // open every check once: no errors, no result moves
    const n = await page.locator('#checkList .check-row-group').count();
    for (let i = 0; i < n; i++) {
      const id = await page.locator('#checkList .check-row-group').nth(i).getAttribute('data-check');
      await page.evaluate((x) => window.App.openCheck(x), id);
    }
    assert.equal(await snap(), before, 'opening checks changes no result, risk, action or control');
    assert.deepEqual(errors, []);
    await page.close();
  });
});
