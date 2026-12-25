// Large uploads to SharePoint under the page's REAL Content-Security-Policy.
// Mocked tests missed this once (25 Dec 2026): Graph's createUploadSession hands
// back an upload address on the tenant's own SharePoint host, and the page's
// connect-src did not allow it, so every backup zip over 4 MB failed with
// "Failed to fetch". This test loads the real /checkpoint/index.html (so the
// real <meta> policy applies), signs in with a fake token, and sends an 8 MB file
// through the real Graph.uploadFileToPath(). Only the network answers are faked.
// A blocked request never reaches the fake network, which is how we know.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { join, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PUBLIC_DIR = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let server = null, baseUrl = '', browser = null;
if (!skipReason) {
  // Serve only files found by walking public/checkpoint ourselves: the request path is only ever
  // looked up in this list, never joined into a file path.
  const files = new Map();
  const walk = async (dir, url) => {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      if (e.isDirectory()) await walk(join(dir, e.name), url + e.name + '/');
      else files.set(url + e.name, join(dir, e.name));
    }
  };
  await walk(join(PUBLIC_DIR, 'checkpoint'), '/checkpoint/');
  files.set('/checkpoint/', files.get('/checkpoint/index.html'));
  server = createServer(async (req, res) => {
    try {
      const fp = files.get(req.url.split('?')[0]);
      if (!fp) { res.writeHead(404); res.end('Not found'); return; }
      res.writeHead(200, { 'Content-Type': MIME[extname(fp)] || 'application/octet-stream' });
      res.end(await readFile(fp));
    } catch (e) { res.writeHead(500); res.end('error'); }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  baseUrl = 'http://127.0.0.1:' + server.address().port;
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}

const UPLOAD_URL = 'https://contoso.sharepoint.com/_api/v2.0/drives/b!abc/items/01XYZ/uploadSession?guid=%27g%27&path=%7Ex';

async function open(putBehaviour) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const seen = { puts: [], deletes: 0, sessions: 0, violations: [] };
  page.on('console', (m) => { if (/Content Security Policy|Refused to connect/i.test(m.text())) seen.violations.push(m.text()); });
  await page.route('https://graph.microsoft.com/**', async (route) => {
    if (/createUploadSession/.test(route.request().url())) { seen.sessions++; return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ uploadUrl: UPLOAD_URL }) }); }
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' });
  });
  await page.route('https://*.sharepoint.com/**', async (route) => {
    const r = route.request();
    if (r.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'PUT,DELETE', 'access-control-allow-headers': '*' } });
    if (r.method() === 'DELETE') { seen.deletes++; return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } }); }
    seen.puts.push(r.headers()['content-range']);
    return putBehaviour(route, seen);
  });
  await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
  await page.evaluate(() => window.Graph.__test.setMsalForTest({ acquireTokenSilent: async () => ({ accessToken: 'fake' }) }, { username: 'a@b.c' }));
  return { context, page, seen };
}
const send = (page, size) => page.evaluate(async (n) => {
  try { const j = await window.Graph.uploadFileToPath('DRV', ['Checkpoint backups'], 'x.zip', new Blob([new Uint8Array(n)])); return { ok: true, id: j.id }; }
  catch (e) { return { ok: false, message: e.message, userFacing: !!e.userFacing }; }
}, size);
const cors = { 'access-control-allow-origin': '*' };
const saved = (route, seen) => seen.puts.length < 3 ? route.fulfill({ status: 202, contentType: 'application/json', headers: cors, body: '{"nextExpectedRanges":["x"]}' }) : route.fulfill({ status: 201, contentType: 'application/json', headers: cors, body: '{"id":"ITEM1","name":"x.zip"}' });

describe('Large SharePoint uploads under the real Content-Security-Policy', { skip: skipReason || undefined }, () => {
  after(async () => { if (browser) await browser.close(); if (server) await new Promise((r) => server.close(r)); });

  test('an 8 MB file goes up in pieces to the tenant SharePoint address and comes back saved', async () => {
    const { context, page, seen } = await open(saved);
    const r = await send(page, 8 * 1024 * 1024);
    assert.deepEqual(seen.violations, [], 'the browser refused an address: ' + seen.violations.join(' | '));
    assert.equal(seen.puts.length, 3, 'all three pieces reached SharePoint');
    assert.deepEqual(r, { ok: true, id: 'ITEM1' });
    await context.close();
  });

  test('if the browser refuses the upload address the user gets a plain message, and nothing counts as saved', async () => {
    const { context, page, seen } = await open((route) => route.abort('failed'));
    const r = await send(page, 8 * 1024 * 1024);
    assert.equal(r.ok, false);
    assert.match(r.message, /could not send this file to SharePoint/);
    assert.match(r.message, /Nothing was saved/);
    assert.ok(r.userFacing);
    assert.ok(!/Failed to fetch|Load failed/.test(r.message));
    assert.equal(seen.puts.length, 1, 'stops at the first piece');
    await context.close();
  });

  test('SharePoint answering an error, or never confirming the file, is not a saved file', async () => {
    let c = await open((route) => route.fulfill({ status: 403, contentType: 'application/json', headers: cors, body: '{"error":{"message":"Access denied"}}' }));
    let r = await send(c.page, 5 * 1024 * 1024);
    assert.deepEqual([r.ok, r.message], [false, 'Access denied']);
    assert.equal(c.seen.deletes, 1, 'the half-made upload is cancelled');
    await c.context.close();
    c = await open((route) => route.fulfill({ status: 202, contentType: 'application/json', headers: cors, body: '{}' }));
    r = await send(c.page, 5 * 1024 * 1024);
    assert.equal(r.ok, false);
    assert.match(r.message, /did not confirm/);
    await c.context.close();
  });

  test('the policy stays narrow: only the SharePoint upload API path is open, not other hosts or pages', async () => {
    const { context, page } = await open(saved);
    const reach = (url) => page.evaluate(async (u) => { try { await fetch(u, { method: 'PUT', body: 'x' }); return true; } catch (e) { return false; } }, url);
    await page.route('**/*', (route) => route.request().url().startsWith(baseUrl) ? route.fallback() : route.fulfill({ status: 200, headers: cors, body: '{}' }));
    assert.equal(await reach('https://contoso.sharepoint.com/_api/v2.0/drives/b!x/items/1/uploadSession?guid=1'), true);
    assert.equal(await reach('https://contoso-my.sharepoint.com/_api/v2.0/drives/b!x/items/1/uploadSession'), true);
    assert.equal(await reach('https://contoso.sharepoint.com/sites/Checkpoint/Shared%20Documents/x.zip'), false, 'a SharePoint page is not an upload address');
    assert.equal(await reach('https://sharepoint.com.attacker.example/_api/v2.0/drives/x'), false);
    assert.equal(await reach('https://attacker.example/_api/v2.0/drives/x'), false);
    assert.equal(await reach('http://contoso.sharepoint.com/_api/v2.0/drives/x'), false, 'https only');
    await context.close();
  });
});
