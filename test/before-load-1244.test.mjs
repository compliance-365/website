// Checkpoint 1.244.0: stop screens breaking before their data has loaded,
// and stop long action titles from failing to save.
//
// Three MineGuard alerts in a week had one cause: something drew a screen
// while the registers (S) were still null (setup wizard 1.233.0, Start
// here 1.238.0, Actions register 1.241.0). This release guards the shared
// entry points, renderView() and renderAll(), and the other ways in that
// work on the sign-in screen: Ctrl/Cmd-K, the light/dark switch and the
// console's change handlers. The browser test below opens the sign-in
// screen (nothing loaded) and drives every one of them, and renders every
// view with the document library not loaded yet.
//
// The alert review found one more real bug: "Do you do this?" raised no
// action for a long policy statement, because the action title passed
// SharePoint's 255 characters (alerts of 280 and 289 characters, 6 Dec).
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import CheckpointLib from '../public/checkpoint/lib.js';

const { fitActionTitle, TITLE_LIMIT } = CheckpointLib;
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
const store = readFileSync(new URL('../public/checkpoint/store.js', import.meta.url), 'utf8');

describe('fitActionTitle', () => {
  test('a title that fits is unchanged', () => {
    const r = fitActionTitle('Enforce MFA on admin roles', 'Some notes');
    assert.deepEqual(r, { title: 'Enforce MFA on admin roles', notes: 'Some notes', cut: false });
  });
  test('exactly 255 characters fits', () => {
    const t = 'a'.repeat(TITLE_LIMIT);
    assert.equal(fitActionTitle(t).cut, false);
  });
  test('a long policy statement is cut at a word, with the full wording kept in the notes (MineGuard, 289 characters)', () => {
    const stmt = 'Put in place, then add back to the Access Control Policy: ' +
      'Privileged access rights are reviewed at the interval the organisation has set (currently quarterly) by the system owner, ' +
      'and any account no longer needed is removed within five working days, with the review recorded as evidence for the auditor.';
    assert.ok(stmt.length > TITLE_LIMIT);
    const r = fitActionTitle(stmt, '');
    assert.equal(r.cut, true);
    assert.ok(r.title.length <= TITLE_LIMIT, 'fits SharePoint: ' + r.title.length);
    assert.match(r.title, /…$/);
    assert.doesNotMatch(r.title, /\s…$/, 'no space before the ellipsis');
    assert.ok(stmt.startsWith(r.title.slice(0, -1)), 'the title is the start of the full wording');
    assert.equal(r.notes, 'In full: ' + stmt);
  });
  test('existing notes are kept after the full wording', () => {
    const r = fitActionTitle('x '.repeat(200), 'Raised at the audit');
    assert.match(r.notes, /^In full: /);
    assert.match(r.notes, /\n\nRaised at the audit$/);
  });
  test('a long word with no spaces is still cut to fit', () => {
    const r = fitActionTitle('y'.repeat(652));
    assert.equal(r.title.length, TITLE_LIMIT);
  });
  test('empty and missing values', () => {
    assert.deepEqual(fitActionTitle(undefined, undefined), { title: '', notes: '', cut: false });
  });
});

describe('the store fits action titles before saving', () => {
  test('addAction and updateAction both fit the title first', () => {
    assert.match(store, /addAction: async function \(a\) \{\s*fitTitleOf\(a\);\s*(?:\/\*[\s\S]*?\*\/\s*if \(!a\.type\) a\.type = 'Action';\s*)?a\._sp = await addItem\('Actions'/);
    assert.match(store, /updateAction: async function \(a\) \{\s*fitTitleOf\(a\);\s*await patchItem\('Actions'/);
    assert.match(store, /if \(f\.cut\) \{ a\.title = f\.title; a\.evidence = f\.notes; \}/);
  });
});

describe('the shared entry points wait for the registers', () => {
  test('renderView and renderAll draw nothing while S is null', () => {
    assert.match(app, /function renderView\(v\) \{[\s\S]{0,200}?if \(!S\) return;\s*var fn = Object\.prototype\.hasOwnProperty\.call\(VIEW_RENDERERS, v\) \? VIEW_RENDERERS\[v\] : null;/);
    assert.match(app, /function renderAll\(\) \{ if \(!S\) return;/);
  });
  test('error reports say whether the data had loaded', () => {
    assert.match(app, /dataLoaded: !!S/);
  });
});

// ---------- browser: the sign-in screen, with nothing loaded ----------
const PUBLIC_DIR = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2'
};
let chromium = null, skipReason = null, server = null, baseUrl = '', browser = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed locally'; }
if (!skipReason) {
  server = createServer(async (req, res) => {
    try {
      // Only files under public/: a request can't climb out of it.
      const root = resolve(PUBLIC_DIR);
      const p = resolve(root, '.' + decodeURIComponent(req.url.split('?')[0]));
      if (!p.startsWith(root + sep)) { res.writeHead(403); res.end(); return; }
      const st = await stat(p).catch(() => null);
      if (!st || !st.isFile()) { res.writeHead(404); res.end('Not found'); return; }
      res.writeHead(200, { 'Content-Type': MIME[extname(p)] || 'application/octet-stream' });
      res.end(await readFile(p));
    } catch (e) { res.writeHead(500); res.end(); }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  baseUrl = 'http://127.0.0.1:' + server.address().port;
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found (' + String(e && e.message || e).split('\n')[0] + ')'; }
}

// The app keeps its state private. The test copy of app.js gets one extra
// line at the end of its closure handing the test the view renderers.
const HOOK = '\n  window.__cpTest = { views: Object.keys(VIEW_RENDERERS), renderView: renderView, renderAll: renderAll, loaded: function () { return !!S; } };\n';
const patchedApp = (() => { const i = app.lastIndexOf('})();'); return app.slice(0, i) + HOOK + app.slice(i); })();

async function openPage(query) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const problems = [];
  await page.route('**/*', (route) => {
    const req = route.request();
    const url = req.url();
    if (url.startsWith(baseUrl + '/checkpoint/app.js')) return route.fulfill({ status: 200, contentType: 'text/javascript', body: patchedApp });
    if (url.startsWith(baseUrl)) return route.continue();
    // Anything sent to the error-report endpoint is an alert Matt would get.
    if (req.method() === 'POST') problems.push('error report: ' + String(req.postData() || '').slice(0, 300));
    return route.abort();
  });
  page.on('pageerror', (err) => problems.push('page error: ' + err.message));
  await page.goto(baseUrl + '/checkpoint/index.html' + (query || ''));
  await page.waitForFunction(() => window.__cpTest, null, { timeout: 15000 });
  return { context, page, problems };
}

describe('Checkpoint 1.244.0 — nothing breaks before the data loads (browser)', { skip: skipReason || undefined }, () => {
  after(async () => {
    if (browser) await browser.close();
    if (server) await new Promise((resolve) => server.close(resolve));
  });

  test('on the sign-in screen, every view, Ctrl+K, a theme switch and the console controls cause no error', async () => {
    const { context, page, problems } = await openPage('');
    await page.waitForFunction(() => getComputedStyle(document.getElementById('gate')).display !== 'none', null, { timeout: 15000 });
    assert.equal(await page.evaluate(() => window.__cpTest.loaded()), false, 'nothing is loaded on the sign-in screen');

    // Every view, through the shared renderer, and the full redraw.
    const thrown = await page.evaluate(() => {
      const out = [];
      window.__cpTest.views.forEach((v) => { try { window.__cpTest.renderView(v); } catch (e) { out.push(v + ': ' + e.message); } });
      try { window.__cpTest.renderAll(); } catch (e) { out.push('renderAll: ' + e.message); }
      return out;
    });
    assert.deepEqual(thrown, []);

    // Ctrl/Cmd-K, typing and choosing, on the sign-in screen.
    await page.keyboard.press('Control+k');
    await page.keyboard.type('risk');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');

    // The computer switches between light and dark.
    await page.emulateMedia({ colorScheme: 'light' });
    await page.emulateMedia({ colorScheme: 'dark' });

    // The console's own select/inputs, which exist hidden before load.
    await page.evaluate(() => document.querySelectorAll('#appShell [data-change-action]').forEach((el) => el.dispatchEvent(new Event('change', { bubbles: true }))));

    await page.waitForTimeout(500);
    assert.deepEqual(problems, []);
    await context.close();
  });

  test('every view renders while the document library is still loading', async () => {
    const { context, page, problems } = await openPage('?demo=1');
    await page.waitForFunction(() => window.__cpTest.loaded(), null, { timeout: 15000 });
    await page.waitForSelector('#kpiRow .kpi', { timeout: 15000 });
    const thrown = await page.evaluate(() => {
      window._docs = undefined; // as on a live tenant, before the library arrives
      const out = [];
      window.__cpTest.views.forEach((v) => { try { window.__cpTest.renderView(v); } catch (e) { out.push(v + ': ' + e.message); } });
      return out;
    });
    assert.deepEqual(thrown, []);
    assert.deepEqual(problems, []);
    await context.close();
  });
});
