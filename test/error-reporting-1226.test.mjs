// 1.243.0 (built as 1.226.0): "Script error." alerts. A cross-origin error the browser has
// stripped of detail (usually a browser extension, often in Safari) is
// reported as window.onerror.opaque and emailed as low priority; real
// errors keep their own location instead of one made up in the handler;
// and a burst of the same error in one tab is one report, not five.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { shapeReport, errorAlertDue, errorAlertEmail, isOpaqueScriptError, explainError, newAlertState, tabAgeText } from '../lambda/report-error.js';

const require = createRequire(import.meta.url);
global.window = global.window || {};
const L = require('../public/checkpoint/lib.js');
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
const ORIGIN = 'https://www.compliance365.com.au';
const T = 'b95b2fc2-e58d-46e9-926a-eac4df30b9bc';

describe('describeWindowError()', () => {
  test('a bare "Script error." with no error object is opaque, with no made-up stack', () => {
    const d = L.describeWindowError({ message: 'Script error.', filename: '', lineno: 0, colno: 0, error: null }, ORIGIN);
    assert.equal(d.opaque, true);
    assert.equal(d.source, 'window.onerror.opaque');
    assert.match(d.message, /^Script error\. \(detail hidden by the browser/);
    assert.equal(d.stack, '');
  });
  test('opaque from another origin keeps the file the browser named', () => {
    const d = L.describeWindowError({ message: 'Script error.', filename: 'safari-web-extension://abc/content.js', lineno: 3, colno: 9 }, ORIGIN);
    assert.equal(d.opaque, true);
    assert.equal(d.stack, 'safari-web-extension://abc/content.js:3:9');
  });
  test('a real error keeps its own message and stack', () => {
    const err = new TypeError('x is not a function');
    const d = L.describeWindowError({ message: 'TypeError: x is not a function', filename: ORIGIN + '/checkpoint/app.abc.js', lineno: 1, colno: 50, error: err }, ORIGIN);
    assert.equal(d.opaque, false);
    assert.equal(d.source, 'window.onerror');
    assert.equal(d.message, 'x is not a function');
    assert.equal(d.stack, err.stack);
  });
  test('an error with detail but no error object uses the event\'s file:line, not a handler stack', () => {
    const d = L.describeWindowError({ message: 'ResizeObserver loop limit exceeded', filename: ORIGIN + '/checkpoint/app.js', lineno: 12, colno: 4 }, ORIGIN);
    assert.equal(d.opaque, false);
    assert.equal(d.message, 'ResizeObserver loop limit exceeded');
    assert.equal(d.stack, ORIGIN + '/checkpoint/app.js:12:4');
  });
  test('"Script error." from our own file is not treated as opaque', () => {
    const d = L.describeWindowError({ message: 'Script error.', filename: ORIGIN + '/checkpoint/app.js', lineno: 1 }, ORIGIN);
    assert.equal(d.opaque, false);
  });
  test('never throws on an empty or odd event', () => {
    assert.equal(L.describeWindowError(null, ORIGIN).opaque, true);
    assert.equal(L.describeWindowError({ message: 'Script error.', filename: 'http://[' }, ORIGIN).opaque, true, 'an unparseable file is treated as elsewhere');
  });
});

describe('foreignScriptOrigins() and firstReportOf()', () => {
  test('lists only scripts Checkpoint did not serve, as origins, once each', () => {
    const o = L.foreignScriptOrigins(['', '/checkpoint/app.js', ORIGIN + '/checkpoint/lib.js', 'safari-web-extension://abc/a.js', 'safari-web-extension://abc/b.js', 'https://cdn.example/x.js?q=secret'], ORIGIN);
    assert.deepEqual(o, ['safari-web-extension:', 'https://cdn.example']);
  });
  test('the same source and message is reported once per tab', () => {
    const seen = {};
    assert.equal(L.firstReportOf(seen, 'window.onerror', 'boom'), true);
    assert.equal(L.firstReportOf(seen, 'window.onerror', 'boom'), false);
    assert.equal(L.firstReportOf(seen, 'warn', 'boom'), true, 'a different source is a different report');
    assert.equal(L.firstReportOf(seen, 'window.onerror', 'other'), true);
  });
});

describe('app.js wiring', () => {
  test('the window error handler goes through describeWindowError, and never builds a stack itself', () => {
    assert.match(app, /window\.addEventListener\('error', function \(e\) \{\s*var d = window\.CheckpointLib\.describeWindowError\(e, location\.origin\);/);
    assert.doesNotMatch(app, /new Error\(e\.message \|\| 'Unknown error'\)/);
  });
  test('reportError skips repeats and records how long the tab has been open', () => {
    assert.match(app, /if \(!window\.CheckpointLib\.firstReportOf\(_errorReportsSeen, source,/);
    assert.match(app, /tabOpenMinutes: Math\.round\(\(Date\.now\(\) - _tabOpenedAt\) \/ 60000\)/);
  });
});

describe('the alert Lambda', () => {
  const rep = (o) => shapeReport(Object.assign({ tenantId: T, source: 'window.onerror', message: 'Script error.', stack: '', context: '{"view":"v-start"}', appVersion: '1.221.0' }, o));
  const opaqueMsg = L.describeWindowError({ message: 'Script error.' }, ORIGIN).message;
  test('opaque reports are recognised, from new builds and from older tabs', () => {
    assert.equal(isOpaqueScriptError(rep({ source: 'window.onerror.opaque', message: opaqueMsg })), true);
    assert.equal(isOpaqueScriptError(rep()), true, 'the bare "Script error." an older tab sends');
    assert.equal(isOpaqueScriptError(rep({ message: 'x is not a function' })), false);
    assert.equal(isOpaqueScriptError(rep({ source: 'warn' })), false, 'only the window handler\'s bare message');
  });
  test('opaque reports are still emailed, under the usual limits', () => {
    const s = newAlertState();
    assert.equal(errorAlertDue(rep({ source: 'window.onerror.opaque', message: opaqueMsg }), 0, s), true);
    assert.equal(errorAlertDue(rep({ source: 'window.onerror.opaque', message: opaqueMsg }), 1000, s), false, 'once per 6 hours per client');
    assert.equal(errorAlertDue(rep(), 0, newAlertState()), true);
  });
  test('the opaque email is marked low priority, with tab age and outside scripts', () => {
    const ctx = JSON.stringify({ view: 'v-start', opaque: true, tabOpenMinutes: 905, otherScripts: ['safari-web-extension:', '<b>x</b>'] });
    const m = errorAlertEmail(rep({ source: 'window.onerror.opaque', message: opaqueMsg, context: ctx }), { name: 'Compliance365' });
    assert.match(m.subject, /^Low priority: Compliance365 hit an error in Checkpoint \(Start here\): Script error\. \(likely a browser extension\)$/);
    assert.match(m.html, /Low priority: Compliance365 hit an error on Start here/);
    assert.match(m.html, /Likely a browser extension or outside script, not Checkpoint/);
    assert.match(m.html, /Tab open for<\/td><td[^>]*>15 hours 5 minutes/);
    assert.match(m.html, /safari-web-extension:, &lt;b&gt;x&lt;\/b&gt;/, 'outside scripts are listed and escaped');
    assert.doesNotMatch(m.html, /Not clear from the error alone/);
  });
  test('an opaque email with no outside scripts says so', () => {
    const m = errorAlertEmail(rep({ source: 'window.onerror.opaque', message: opaqueMsg, context: '{"view":"v-start","otherScripts":[]}' }), {});
    assert.match(m.html, /None found on the page/);
  });
  test('a real error email is unchanged apart from the tab age', () => {
    const m = errorAlertEmail(rep({ message: 'x is not a function', context: '{"view":"v-start","tabOpenMinutes":12}' }), { name: 'MineGuard' });
    assert.match(m.subject, /^MineGuard hit an error/);
    assert.doesNotMatch(m.html, /Low priority|Outside scripts/);
    assert.match(m.html, /Tab open for<\/td><td[^>]*>12 minutes/);
  });
  test('tab age reads naturally', () => {
    assert.equal(tabAgeText(1), '1 minute');
    assert.equal(tabAgeText(60), '1 hour');
    assert.equal(tabAgeText(1440 * 2 + 61), '2 days 1 hour');
    assert.equal(tabAgeText(undefined), '');
  });
  test('the owner console wording says what an opaque report means', () => {
    assert.match(explainError('Script error.', 'window.onerror.opaque').seen, /browser extension/);
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
const PUBLIC_DIR = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
let server = null, baseUrl = '', browser = null;
if (!skipReason) {
  server = createServer(async (req, res) => {
    // Serve only files inside public/: a request path cannot climb out of it.
    const filePath = resolve(PUBLIC_DIR, '.' + normalize('/' + decodeURIComponent(req.url.split('?')[0])));
    if (!filePath.startsWith(PUBLIC_DIR + sep)) { res.writeHead(403); res.end(); return; }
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

describe('in the demo', { skip: skipReason || false }, () => {
  test('an opaque error is sent once as window.onerror.opaque; a real one keeps its stack', async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const sent = [];
    await page.route('**/Compliance365-Checkpoint-Error', async (route) => {
      try { sent.push(JSON.parse(route.request().postData() || '{}')); } catch (e) { /* ignore */ }
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}', headers: { 'Access-Control-Allow-Origin': '*' } });
    });
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.evaluate(() => window.App.go('start'));
    sent.length = 0;
    await page.evaluate(() => {
      for (let i = 0; i < 5; i++) window.dispatchEvent(new ErrorEvent('error', { message: 'Script error.' }));
      window.dispatchEvent(new ErrorEvent('error', { message: 'Uncaught TypeError: boom', filename: location.origin + '/checkpoint/app.js', lineno: 7, colno: 3, error: new TypeError('boom') }));
    });
    await page.waitForTimeout(500);
    const opaque = sent.filter((r) => r.source === 'window.onerror.opaque');
    assert.equal(opaque.length, 1, 'five identical opaque errors make one report');
    assert.equal(opaque[0].stack, '');
    const ctx = JSON.parse(opaque[0].context);
    assert.equal(ctx.opaque, true);
    assert.equal(ctx.view, 'v-start');
    assert.ok(Array.isArray(ctx.otherScripts));
    assert.equal(typeof ctx.tabOpenMinutes, 'number');
    const real = sent.filter((r) => r.source === 'window.onerror');
    assert.equal(real.length, 1);
    assert.equal(real[0].message, 'boom');
    assert.match(real[0].stack, /TypeError: boom/);
    await page.close();
  });
});
