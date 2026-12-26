// 1.310.4: the "Next for you" line on My tasks no longer tells staff about
// the leadership security meeting (they are not asked to it), and a date
// already passed is never called "the next thing".
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
test('the meeting is offered only when it is still to come and the person is not staff', () => {
  assert.match(app, /if \(nx && nx\.date && nx\.date >= today && !RESTRICTED_ACCESS\) up\.push\(\{ label: 'the leadership security meeting'/);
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

describe('staff My tasks', { skip: skipReason || false }, () => {
  test('never names the leadership security meeting', async () => {
    const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(baseUrl + '/checkpoint/?demo=1&role=restricted');
    await page.waitForSelector('#v-mytasks.on #myTasksBody .card');
    const text = await page.locator('#v-mytasks').innerText();
    assert.doesNotMatch(text, /leadership security meeting/i);
    assert.deepEqual(errors, []);
    await page.close();
  });
});
