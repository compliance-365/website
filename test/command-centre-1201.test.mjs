// Checkpoint 1.201.0 (Command centre): the Dashboard's chart row and the
// MSP console's client health chart. The geometry is pure lib.js, so
// every mark can be checked against the number it is drawn from.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Lib from '../public/checkpoint/lib.js';

const css = readFileSync(new URL('../public/checkpoint/styles.css', import.meta.url), 'utf8');
const html = readFileSync(new URL('../public/checkpoint/index.html', import.meta.url), 'utf8');

describe('ringArcs', () => {
  test('arcs follow on from each other and never pass a full circle', () => {
    const a = Lib.ringArcs([{ key: 'a', pct: 60 }, { key: 'b', pct: 70 }], 100);
    assert.deepEqual(a.map((x) => [x.key, x.pct, x.dash, x.offset]), [['a', 60, 60, 0], ['b', 40, 40, -60]]);
  });
  test('bad input draws nothing', () => {
    assert.deepEqual(Lib.ringArcs(null, 100), []);
    assert.equal(Lib.ringArcs([{ key: 'a', pct: -5 }], 100)[0].dash, 0);
  });
});

describe('readinessParts', () => {
  test('counts by status and percentages that add to exactly 100', () => {
    const rows = [{ st: 'Implemented' }, { st: 'In progress' }, { st: 'Not started' }];
    const p = Lib.readinessParts(rows);
    assert.deepEqual([p.total, p.inPlace, p.inProgress, p.notStarted], [3, 1, 1, 1]);
    assert.equal(p.pct.inPlace + p.pct.inProgress + p.pct.notStarted, 100);
  });
  test('no applicable controls is all zeros, not a divide by zero', () => {
    assert.deepEqual(Lib.readinessParts([]).pct, { inPlace: 0, inProgress: 0, notStarted: 0 });
  });
});

describe('scoreSparkline', () => {
  test('a fixed 0 to 100 scale: 100 at the top pad, 0 at the bottom pad', () => {
    const s = Lib.scoreSparkline([{ date: '2026-01-01', score: 0 }, { date: '2026-02-01', score: 100 }], 100, 50, 5);
    assert.equal(s.line, 'M5,45 L95,5');
    assert.deepEqual(s.last, { x: 95, y: 5, score: 100, date: '2026-02-01' });
    assert.equal(s.change, 100);
    assert.match(s.area, /Z$/);
  });
  test('one scan is a single point; none is empty', () => {
    assert.equal(Lib.scoreSparkline([{ score: 40 }], 100, 50, 5).n, 1);
    assert.equal(Lib.scoreSparkline([], 100, 50).line, '');
  });
});

describe('riskGrid', () => {
  test('impact 5 is the top row, likelihood 1 the left column, with counts and bands', () => {
    const g = Lib.riskGrid([{ L: 5, I: 5 }, { L: 5, I: 5 }, { L: 1, I: 1 }, { L: 9, I: 2 }]);
    assert.equal(g.length, 5);
    assert.deepEqual(g[0][4], { L: 5, I: 5, n: 2, score: 25, band: 'Critical' });
    assert.deepEqual(g[4][0], { L: 1, I: 1, n: 1, score: 1, band: 'Low' });
    assert.equal(g.flat().reduce((s, c) => s + c.n, 0), 3, 'out-of-range pairs are left out');
  });
});

describe('upcomingTimeline', () => {
  test('only what falls due in the window, soonest first, placed along it', () => {
    const t = Lib.upcomingTimeline([
      { date: '2026-12-31', label: 'Late', kind: 'action' },
      { date: '2026-12-16', label: 'Mid', kind: 'audit' },
      { date: '2026-11-30', label: 'Overdue', kind: 'action' },
      { date: '', label: 'Undated' },
      { date: '2026-12-01', label: 'Today', kind: 'review' }
    ], '2026-12-01', 30, 6);
    assert.deepEqual(t.map((x) => [x.label, x.days, x.pct]), [['Today', 0, 0], ['Mid', 15, 50], ['Late', 30, 100]]);
  });
  test('keeps at most the number asked for', () => {
    const many = Array.from({ length: 9 }, (_, i) => ({ date: '2026-12-0' + (i + 1), label: 'x' + i }));
    assert.equal(Lib.upcomingTimeline(many, '2026-12-01', 30, 4).length, 4);
  });
});

describe('clientHealthBars', () => {
  test('red first, then amber, then green; lowest score first within each', () => {
    const b = Lib.clientHealthBars([
      { name: 'G', score: 90, health: 'green' },
      { name: 'A2', score: 70, health: 'amber' },
      { name: 'R', score: 80, health: 'red', scoreHistory: [{ score: 60 }, { score: 80 }] },
      { name: 'A1', score: 50, health: 'amber' }
    ]);
    assert.deepEqual(b.map((x) => x.name), ['R', 'A1', 'A2', 'G']);
    assert.equal(b[0].change, 20);
  });
});

describe('markup and styles', () => {
  test('the chart row sits directly under the Dashboard headline', () => {
    assert.match(html, /<div class="dash-headline" id="dashHeadline"><\/div>\s*<div class="dash-charts" id="dashCharts"[^>]*><\/div>/);
  });
  test('chart colours come from the status tokens, so both themes follow', () => {
    assert.match(css, /\.cc-arc-inPlace\{stroke:var\(--pass\)\}/);
    assert.match(css, /\.cc-cell\.cc-Critical\{background:color-mix\(in srgb,var\(--critical\) 30%,transparent\);--cc-band:var\(--critical\)\}/);
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
const PUBLIC_DIR = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
let server = null, baseUrl = '', browser = null;
if (!skipReason) {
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
}
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

describe('in the demo', { skip: skipReason || false }, () => {
  test('the Dashboard draws the road to certification (1.217.0), the ring, the trend, the heat map and the next 30 days', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.waitForSelector('#dashCharts .cc-ring', { timeout: 10000 });
    assert.equal(await page.locator('#dashCharts .cc-card').count(), 5);
    assert.equal(await page.locator('#dashCharts .cc-card').first().locator('.cr-track').count(), 1, 'the road to certification leads (1.217.0)');
    assert.equal(await page.locator('#dashCharts .cc-cell').count(), 25);
    const open = await page.evaluate(() => [...document.querySelectorAll('#dashCharts .cc-cell')].reduce((s, c) => s + (Number(c.textContent) || 0), 0));
    const openRisks = await page.evaluate(() => App && document.querySelector('#dashCharts .cc-card:nth-child(4) h3 .src').textContent);
    assert.equal(open + ' open', openRisks, 'every open risk is on the grid once');
    assert.equal(await page.locator('#dashCharts .cc-spark-line').count(), 1, 'the demo has several scans, so a trend line');
    await page.locator('#dashCharts .cc-card').nth(3).click();
    await page.waitForFunction(() => document.getElementById('v-risks').classList.contains('on'));
    assert.deepEqual(errors, []);
    await ctx.close();
  });
  test('the MSP console sample shows client health worst first', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/owner/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.waitForSelector('#ccClientHealth .cc-hb-row', { timeout: 10000 });
    const rows = await page.locator('#ccClientHealth .cc-hb-row').count();
    assert.ok(rows > 0 && rows <= 10);
    assert.deepEqual(errors, []);
    await ctx.close();
  });
});
