// Checkpoint 1.238.0: Start here told MineGuard to "Generate the policies
// and procedures, 0 of 14 generated" when their documents were generated
// and approved (7 Dec 2026). A live tenant opens on Start here, and the
// document library (a SharePoint drive) loads after the other registers.
// Start here counted the documents before they arrived and was never
// redrawn when they did. Now: while the library loads, Start here and
// the Guided build say so; when it lands they redraw; and nothing stores
// a next step (for the weekly email) or a progress snapshot until then.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import CheckpointLib from '../public/checkpoint/lib.js';

const { documentRegisterState, documentRegisterNote, certificationPathSteps } = CheckpointLib;
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
const TPLS = ['infosec-policy', 'access-control-policy', 'risk-management-framework'];
const byId = (s) => Object.fromEntries(certificationPathSteps(Object.assign({ today: '2026-12-07', entitled: ['iso27001'], pathTemplates: TPLS }, s)).map((x) => [x.id, x]));

describe('documentRegisterState', () => {
  test('a live tenant is loading until the register arrives, then ready', () => {
    assert.equal(documentRegisterState('sharepoint', undefined, false), 'loading');
    assert.equal(documentRegisterState('sharepoint', null, false), 'loading');
    assert.equal(documentRegisterState('sharepoint', [], false), 'ready', 'an empty library that has loaded is really empty');
    assert.equal(documentRegisterState('sharepoint', [{ tplId: 'x' }], true), 'ready');
  });
  test('a failed load is reported as failed, not as no documents', () => {
    assert.equal(documentRegisterState('sharepoint', undefined, true), 'failed');
  });
  test('the demo is always ready', () => {
    assert.equal(documentRegisterState('demo', undefined, false), 'ready');
  });
  test('the notes', () => {
    assert.equal(documentRegisterNote('loading'), 'Checking the document library');
    assert.match(documentRegisterNote('failed'), /Could not read the document library/);
    assert.equal(documentRegisterNote('ready'), '');
  });
});

describe('certificationPathSteps while the documents are unknown', () => {
  test('no "0 of N generated" before the register has loaded', () => {
    const s = byId({ docs: [], docsUnknown: 'loading' });
    assert.equal(s.docs.detail, 'Checking the document library');
    assert.equal(s.approve.detail, 'Checking the document library');
    assert.doesNotMatch(s.docs.detail, /0 of/);
  });
  test('a failed load says so', () => {
    assert.match(byId({ docs: [], docsUnknown: 'failed' }).docs.detail, /refresh the page/);
  });
  test('once loaded, generated and approved documents count (MineGuard)', () => {
    const docs = TPLS.map((tplId) => ({ tplId, status: 'Approved' }));
    const s = byId({ docs, docsUnknown: '' });
    assert.equal(s.docs.done, true);
    assert.equal(s.approve.done, true);
    assert.equal(s.docs.detail, '3 of 3 generated');
  });
  test('a really empty library still asks for the documents', () => {
    const s = byId({ docs: [], docsUnknown: '' });
    assert.equal(s.docs.done, false);
    assert.equal(s.docs.detail, '0 of 3 generated');
  });
});

describe('the app waits for the document library', () => {
  test('Start here, the Guided build and the Next step bar redraw when the documents land', () => {
    const fn = app.slice(app.indexOf('function loadDocumentRegisterInBackground'), app.indexOf('/* "Getting started"'));
    assert.match(fn, /rerenderBuildViews\(\);\s*scheduleProgressSnapshot\(\);/);
    assert.match(fn, /window\._docsLoadFailed = true;/);
    const rr = app.slice(app.indexOf('function rerenderBuildViews'), app.indexOf('function loadDocumentRegisterInBackground'));
    assert.match(rr, /if \(v === 'start'\) renderStart\(\);/);
    assert.match(rr, /if \(v === 'build'\) renderBuild\(\);/);
    assert.match(rr, /renderNextStepBar\(\);/);
  });
  test('the path steps are told when the documents are unknown', () => {
    assert.match(app, /docsUnknown: docRegisterState\(\) === 'ready' \? '' : docRegisterState\(\),/);
  });
  test('no next step or progress snapshot is stored before the documents are read', () => {
    const rem = app.slice(app.indexOf('function rememberNextStep'), app.indexOf('function digestNextStepHtml'));
    assert.match(rem, /if \(docRegisterState\(\) !== 'ready'\) return;/);
    assert.match(app, /function digestNextStepHtml\(\) \{\s*if \(!isGuidedClient\(\) \|\| docRegisterState\(\) !== 'ready'\) return '';/);
    const snap = app.slice(app.indexOf('async function saveProgressSnapshot'), app.indexOf('async function saveProgressSnapshot') + 600);
    assert.match(snap, /if \(docRegisterState\(\) !== 'ready'\) return;/);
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
  test('Start here waits for the documents, then redraws with them counted', async () => {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    /* Make the demo behave like a live tenant for the document library:
       the register loads late (released by the test) and is "loading"
       until it arrives. */
    await page.addInitScript(() => {
      let release;
      window.__docsGate = new Promise((r) => { release = r; });
      window.__releaseDocs = () => release();
      const hook = (name, patch) => {
        let v;
        Object.defineProperty(window, name, { configurable: true, get() { return v; }, set(x) { v = x; try { patch(x); } catch (e) { /* not ready */ } } });
      };
      hook('CheckpointLib', (L) => { L.documentRegisterState = (kind, docs, failed) => Array.isArray(docs) ? 'ready' : failed ? 'failed' : 'loading'; });
      hook('DemoStore', (D) => { const orig = D.listDocuments; D.listDocuments = async function () { await window.__docsGate; return orig.apply(this, arguments); }; });
    });
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1&guided=1', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.App && document.getElementById('startBody'));
    await page.evaluate(() => window.App.go('start'));
    const before = await page.textContent('#startBody');
    assert.match(before, /Loading your registers and documents/);
    assert.doesNotMatch(before, /generated/);
    assert.equal(await page.$$eval('.next-step-bar', (x) => x.length), 0, 'no Next step bar while the documents are unknown');
    await page.evaluate(() => window.__releaseDocs());
    await page.waitForFunction(() => !/Loading your registers/.test(document.getElementById('startBody').textContent), null, { timeout: 5000 });
    const afterText = await page.textContent('#startBody');
    assert.doesNotMatch(afterText, /Checking the document library/);
    assert.deepEqual(errors, []);
    await page.close();
  });
});
