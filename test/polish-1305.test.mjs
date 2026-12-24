import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/* 1.305.0: the page help reads as separate lines, and the "Top management decides" tag is a small tag. */
let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
const PUBLIC_DIR = normalize(join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public'));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
let server = null, baseUrl = '', browser = null;
if (!skipReason) {
  server = createServer(async (req, res) => {
    let filePath = normalize(join(PUBLIC_DIR, decodeURIComponent(req.url.split('?')[0])));
    if (filePath !== PUBLIC_DIR && !filePath.startsWith(PUBLIC_DIR + sep)) { res.writeHead(403); res.end(); return; }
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

describe('polish 1.305.0', { skip: skipReason || false }, () => {
  test('page help has each part on its own line; the top-management tag is not stretched', async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1&view=risks', { waitUntil: 'networkidle' });
    await page.waitForSelector('#v-risks .page-guide b');
    const tops = await page.$$eval('#v-risks .page-guide p b', (els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
    assert.ok(tops.length >= 2, 'at least the "What this page is" and "What you do here" labels');
    assert.equal(new Set(tops).size, tops.length, 'every label starts its own line');
    await page.evaluate(() => window.App.go('start'));
    await page.waitForSelector('.gb-top');
    const w = await page.$eval('.gb-top', (e) => ({ tag: e.getBoundingClientRect().width, row: e.parentElement.getBoundingClientRect().width }));
    assert.ok(w.tag < w.row * 0.6, 'the tag is sized to its words, not the row (' + w.tag + ' of ' + w.row + ')');
    assert.deepEqual(errors, []);
    await page.close();
  });
});
