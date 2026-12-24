// Owner and partner console 1.1.0: its own version number and changelog,
// the Client health "Readiness trend" column (it was blank because two
// functions shared one name), and wide tables staying inside their cards.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { readFileSync, mkdtempSync, cpSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const owner = readFileSync(new URL('../public/owner/owner.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../public/owner/index.html', import.meta.url), 'utf8');

describe('console version', () => {
  test('the real build fills the Checkpoint version into the file /owner/ loads', () => {
    const work = mkdtempSync(join(tmpdir(), 'owner-build-'));
    try {
      const pub = fileURLToPath(new URL('../public/', import.meta.url));
      cpSync(join(pub, 'checkpoint'), join(work, 'dist', 'checkpoint'), { recursive: true });
      cpSync(join(pub, 'owner'), join(work, 'dist', 'owner'), { recursive: true });
      mkdirSync(join(work, 'public', 'checkpoint'), { recursive: true });
      cpSync(join(pub, 'checkpoint', 'VERSION'), join(work, 'public', 'checkpoint', 'VERSION'));
      execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/hash-checkpoint-assets.mjs', import.meta.url))], { cwd: work, stdio: 'pipe' });
      const page = readFileSync(join(work, 'dist', 'owner', 'index.html'), 'utf8');
      const ref = page.match(/src="\.\.\/(checkpoint\/version[^"]*\.js)"/);
      assert.ok(ref, 'the owner page still loads version.js');
      const built = readFileSync(join(work, 'dist', ref[1]), 'utf8');
      const want = readFileSync(join(pub, 'checkpoint', 'VERSION'), 'utf8').trim();
      assert.ok(built.includes("window.CHECKPOINT_VERSION = '" + want + "'"));
      assert.doesNotMatch(built, /CHECKPOINT_VERSION = '__/);
    } finally { rmSync(work, { recursive: true, force: true }); }
  });
  test('CONSOLE_VERSION is the newest changelog entry, and entries run newest first', () => {
    const v = owner.match(/var CONSOLE_VERSION = '([\d.]+)'/)[1];
    const entries = [...owner.matchAll(/\{ v: '([\d.]+)', d: '(\d{4}-\d{2}-\d{2})'/g)];
    assert.ok(entries.length >= 2);
    assert.equal(entries[0][1], v);
    const num = (s) => s.split('.').map(Number);
    for (let k = 1; k < entries.length; k++) {
      const a = num(entries[k - 1][1]), b = num(entries[k][1]);
      assert.ok(a[0] > b[0] || (a[0] === b[0] && (a[1] > b[1] || (a[1] === b[1] && a[2] > b[2]))), 'newest first');
    }
  });
  test('no two functions in owner.js share a name', () => {
    const names = [...owner.matchAll(/^  function (\w+)\(/gm)].map((m) => m[1]);
    const dupes = names.filter((n, k) => names.indexOf(n) !== k);
    assert.deepEqual(dupes, []);
  });
  test('the page has a foot for the version', () => assert.match(html, /id="consoleFoot"/));
});

/* ---------- browser: the sample console ---------- */
const PUBLIC_DIR = fileURLToPath(new URL('../public/', import.meta.url));
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
let chromium = null, skipReason = null, server = null, browser = null, baseUrl = '';
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
before(async () => {
  if (skipReason) return;
  /* Serve only files that exist under public/, looked up from a list built
     here, never a path built from the request. */
  const known = new Map();
  const walk = async (dir, urlPrefix) => {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      if (e.isDirectory()) await walk(join(dir, e.name), urlPrefix + e.name + '/');
      else known.set(urlPrefix + e.name, join(dir, e.name));
    }
  };
  await walk(PUBLIC_DIR, '/');
  server = createServer(async (req, res) => {
    let urlPath = decodeURIComponent(req.url.split('?')[0]);
    if (urlPath.endsWith('/')) urlPath += 'index.html';
    const file = known.get(urlPath);
    if (!file) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' });
    res.end(await readFile(file));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  baseUrl = 'http://127.0.0.1:' + server.address().port;
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
});
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

describe('the console in the browser (sample data)', () => {
  test('version foot, Client health trend, and wide tables stay inside their cards', async (t) => {
    if (skipReason || !browser) { t.skip(skipReason || 'no browser'); return; }
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/owner/?demo=1');
    await page.locator('#appShell').waitFor({ state: 'visible' });
    await page.locator('#ownerDashboardWrap .kpi').first().waitFor();
    const v = owner.match(/var CONSOLE_VERSION = '([\d.]+)'/)[1];
    assert.ok((await page.locator('#consoleFoot summary').innerText()).includes('MSP console version ' + v));

    await page.click('.owner-tab[data-ov="health"]');
    await page.locator('#clientHealthStripWrap tbody tr').first().waitFor();
    const withTrend = await page.locator('#clientHealthStripWrap tbody tr td:nth-child(3) svg').count();
    assert.ok(withTrend >= 20, 'most sample clients show a readiness trend, got ' + withTrend);

    for (const id of ['delivery', 'matrix']) {
      await page.click('.owner-tab[data-ov="' + id + '"]');
      await page.waitForTimeout(300);
      const r = await page.evaluate((view) => {
        const card = document.querySelector('#ov-' + view + ' .card:has(table)');
        return { overflowX: getComputedStyle(card).overflowX, fits: card.scrollWidth <= card.clientWidth || getComputedStyle(card).overflowX === 'auto' };
      }, id);
      assert.equal(r.overflowX, 'auto', id + ' table scrolls inside its card');
    }
    for (const id of ['dashboard', 'attention', 'delivery', 'health']) {
      await page.click('.owner-tab[data-ov="' + id + '"]');
      await page.waitForTimeout(300);
      const text = await page.locator('#ov-' + id).innerText();
      assert.doesNotMatch(text, /\(s\)/, id + ' has no "(s)" plurals');
      assert.doesNotMatch(text, /\b\d{4}-\d{2}-\d{2}\b/, id + ' has no raw ISO dates');
    }
    assert.deepEqual(errors, []);
    await page.close();
  });
});
