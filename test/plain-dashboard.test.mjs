// 1.199.0: the Dashboard in plain English for an SME owner, the guided
// build counted in parts (not "stages", which clashed with the Stage 1
// and Stage 2 audits), and the "already certified?" question retired once
// the client is clearly building from scratch.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
global.window = global.window || {};
const Lib = require('../public/checkpoint/lib.js');
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../public/checkpoint/index.html', import.meta.url), 'utf8');

describe('ismsTransferQuestionStale()', () => {
  test('keeps asking a new client, stops once they are building from scratch', () => {
    assert.equal(Lib.ismsTransferQuestionStale({ partsDone: 0, approvedDocs: 0 }), false);
    assert.equal(Lib.ismsTransferQuestionStale({ partsDone: 1, approvedDocs: 0 }), false);
    assert.equal(Lib.ismsTransferQuestionStale({ partsDone: 2, approvedDocs: 0 }), true);
    assert.equal(Lib.ismsTransferQuestionStale({ partsDone: 0, approvedDocs: 1 }), true);
    assert.equal(Lib.ismsTransferQuestionStale(), false);
    assert.equal(Lib.ismsTransferQuestionStale({ partsDone: 'x' }), false);
  });
  test('only applies while the question is unanswered', () => {
    assert.match(app, /if \(!mode && window\.CheckpointLib\.ismsTransferQuestionStale\(\{ partsDone: guidedBuildPartsDone\(\)/);
  });
});

describe('plain words on the Dashboard', () => {
  test('intro, tiles and Do next', () => {
    assert.match(html, /<h1>Dashboard<\/h1><p>Where you are with certification and what to do next\./);
    assert.doesNotMatch(html, /Live assurance position/);
    /* 1.312.3: the Do next subtitle is gone (the heading says it). */
    assert.doesNotMatch(html, /Your next steps, most important first\./);
    /* 1.306.0: the lead card says what the percentage counts and that it is not an audit forecast. */
    assert.match(app, /controls marked Implemented\. Not a forecast of your audit result\./);
    assert.match(app, /data-action="App\.goSoaFw" data-id="' \+ \(fw \|\| ''\)/);
    assert.match(app, /'Programme health', health && health\.factors\[0\] \? health\.factors\[0\]\.label : 'Nothing is overdue'/);
    assert.match(app, /<span>Controls due for a re-check<\/span><div class="sub">In place, but not checked again on schedule/);
    assert.match(app, /<span>Controls left out with no reason given<\/span><div class="sub">An auditor checks this first/);
  });
  test('the build is counted in parts, and the Stage 1 audit is named as an audit', () => {
    assert.match(app, /'<div class="gs-stage"><b>Part ' \+ gst\.n \+ ' of '/);
    assert.match(app, /'<p class="gb-kicker">Part ' \+ st\.n \+ ' of '/);
    assert.match(app, /' parts done'/);
    assert.match(app, /' · Stage 1 audit target '/);
    assert.match(app, /' · ready for the Stage 1 audit by '/);
  });
});

/* ---- browser smoke test: the demo Dashboard ---- */
const PUBLIC_DIR = fileURLToPath(new URL('../public/', import.meta.url));
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
let chromium = null, skipReason = null, server = null, browser = null, baseUrl = '';
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
before(async () => {
  if (skipReason) return;
  server = createServer(async (req, res) => {
    const urlPath = decodeURIComponent(req.url.split('?')[0]);
    let filePath = join(PUBLIC_DIR, urlPath);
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
});
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

describe('the demo Dashboard in the browser', () => {
  test('shows the plain labels and the build in parts, without errors', async (t) => {
    if (skipReason || !browser) { t.skip(skipReason || 'no browser'); return; }
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/?demo=1');
    await page.locator('#v-dash .dh-tile').first().waitFor();
    const tiles = await page.locator('#v-dash').innerText();
    assert.match(tiles, /Controls Implemented/);
    assert.match(tiles, /Programme health/);
    assert.doesNotMatch(tiles, /ISMS health|Exclusions missing justification|Controls overdue for review/);
    const path = await page.locator('#guidedSetup, #gettingStartedCard').first().innerText().catch(() => '');
    if (path) assert.doesNotMatch(path, /Stage \d+ of \d+:/, 'the build is not counted in stages');
    assert.deepEqual(errors, []);
    await page.close();
  });
});
