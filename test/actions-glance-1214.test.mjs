// Checkpoint 1.214.0: Actions at a glance. The Actions register's charts
// as four compact cards: when open actions fall due (one stacked bar,
// empty buckets hidden), open actions by owner, progress by priority and
// actions closed each month from the progress log.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Lib from '../public/checkpoint/lib.js';

const html = readFileSync(new URL('../public/checkpoint/index.html', import.meta.url), 'utf8');
const today = '2026-12-02';

describe('actionsAtAGlance', () => {
  const acts = [
    { id: 'A1', status: 'Open', pr: 'High', due: '2026-10-01' },
    { id: 'A2', status: 'In progress', pr: 'High', due: '2026-11-28' },
    { id: 'A3', status: 'Open', pr: 'Medium', due: '2026-12-02' },
    { id: 'A4', status: 'Open', pr: 'Low', due: '2026-12-20' },
    { id: 'A5', status: 'Open', pr: 'Low', due: '2027-03-01' },
    { id: 'A6', status: 'Open', pr: 'Low' },
    { id: 'A7', status: 'Done', pr: 'High', due: '2026-11-01' },
    { id: 'A8', status: 'Done', pr: 'Critical' },
    { id: 'A9', status: 'Cancelled', pr: 'Critical' }
  ];
  const ups = [
    { action: 'A7', status: 'In progress', date: '2026-10-20' },
    { action: 'A7', status: 'Done', date: '2026-11-25' },
    { action: 'A1', status: 'Done', date: '2026-09-01' }
  ];
  const g = Lib.actionsAtAGlance(acts, ups, today, 6);
  test('open actions sorted into due buckets; today counts as due, not overdue', () => {
    const v = Object.fromEntries(g.due.map((b) => [b.key, b.value]));
    assert.deepEqual(v, { od30: 1, od8: 0, od1: 1, due7: 1, due30: 1, later: 1, none: 1 });
    assert.equal(g.open, 6);
    assert.equal(g.overdue, 2);
    assert.deepEqual(g.due.filter((b) => b.filter === 'Overdue').map((b) => b.key), ['od30', 'od8', 'od1']);
  });
  test('progress by priority leaves cancelled actions out', () => {
    assert.deepEqual(g.priority.map((p) => [p.label, p.done, p.inProgress, p.open, p.total]), [
      ['Critical', 1, 0, 0, 1], ['High', 1, 1, 1, 3], ['Medium', 0, 0, 1, 1], ['Low', 0, 0, 3, 3]
    ]);
  });
  test('closed each month, dated by the Done entry in the progress log; undated ones are counted, not guessed', () => {
    assert.deepEqual(g.closed.map((c) => c.month), ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
    assert.deepEqual(g.closed.map((c) => c.value), [0, 0, 0, 0, 1, 0], 'A1 was reopened, so its old Done entry is not a closure');
    assert.equal(g.closedLast30, 1);
    assert.equal(g.undatedDone, 1);
  });
  test('the month window crosses a year boundary', () => {
    assert.deepEqual(Lib.actionsAtAGlance([], [], '2027-02-10', 4).closed.map((c) => c.label), ['Nov', 'Dec', 'Jan', 'Feb']);
  });
  test('nothing at all', () => {
    const e = Lib.actionsAtAGlance(null, null, today);
    assert.equal(e.open, 0);
    assert.equal(e.closed.length, 6);
  });
});

describe('markup', () => {
  test('four cards inside the folded charts, after the table', () => {
    const s = html.indexOf('id="actCharts"');
    for (const id of ['actRunway', 'actOwners', 'actBreakdown', 'actClosed']) assert.ok(html.indexOf('id="' + id + '"') > s, id);
    assert.match(html, /<h3>Actions at a glance<\/h3>/);
  });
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

describe('in the demo', { skip: skipReason || false }, () => {
  test('the runway lists only buckets with actions, and a click filters the table', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1&view=actions', { waitUntil: 'networkidle' });
    await page.evaluate(() => { document.getElementById('actCharts').open = true; });
    await page.waitForSelector('#actRunway .gl-key');
    const keys = await page.locator('#actRunway .gl-key b').allTextContents();
    assert.ok(keys.length && keys.every((k) => Number(k) > 0), 'no zero rows: ' + keys);
    assert.equal(await page.locator('#actBreakdown .gl-row').count(), 4);
    assert.equal(await page.locator('#actClosed .gl-col').count(), 6);
    await page.locator('#actRunway .gl-key[data-id="Overdue"]').first().click();
    await page.waitForFunction(() => document.querySelector('#actFilters .f-pill.on') && document.querySelector('#actFilters .f-pill.on').dataset.id === 'Overdue');
    // Completing an action counts it in this month's column.
    await page.evaluate(() => { App.complete('ACT-006'); });
    await page.fill('#modalBox textarea', 'Checked and done');
    await page.locator('#modalBox button', { hasText: /^Complete$/ }).click();
    await page.waitForFunction(() => /^1/.test(document.querySelector('#actClosed .gl-big b').textContent));
    assert.deepEqual(errors, []);
    await ctx.close();
  });
});
