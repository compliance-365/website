// Checkpoint 1.222.0: supplier risk map, Frameworks page portfolio and
// evidence freshness.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import Lib from '../public/checkpoint/lib.js';

const html = readFileSync(new URL('../public/checkpoint/index.html', import.meta.url), 'utf8');
const TODAY = '2026-12-04';

describe('supplierAssurance', () => {
  const vendors = [
    { id: 'V1', name: 'Host', criticality: 'Critical', reviewStatus: 'Reviewed', nextReviewDue: '2026-11-20', certifications: 'SOC2', certExpiryDate: '2026-11-01', questionnaireStatus: 'Sent', contract: true, dataCategories: ['Customer PII'] },
    { id: 'V2', name: 'Payments', criticality: 'High', reviewStatus: 'Reviewed', nextReviewDue: '2027-06-01', certifications: 'PCI DSS', certExpiryDate: '2027-08-01', questionnaireStatus: 'Received', questionnaireAnswers: { mfa: 'Yes' }, contract: true, dataCategories: ['Financial / payment data'] },
    { id: 'V3', name: 'Stationery', criticality: 'Low', reviewStatus: 'Not started', nextReviewDue: '2027-05-01', certifications: '', questionnaireStatus: 'Not sent' },
    { id: 'V4', name: 'Mailer', criticality: 'Medium', reviewStatus: 'Reviewed', nextReviewDue: '2026-12-20', certifications: '', questionnaireStatus: 'Not sent', dataCategories: ['Customer PII'], dpa: true }
  ];
  const a = Lib.supplierAssurance(vendors, TODAY);
  const by = Object.fromEntries(a.items.map((i) => [i.id, i]));
  test('each check is met, due soon, a gap or does not apply', () => {
    assert.deepEqual(Object.fromEntries(Object.entries(by.V1.checks).map(([k, v]) => [k, v.state])), { review: 'gap', cert: 'gap', questionnaire: 'due', contract: 'ok', dpa: 'gap' });
    assert.equal(by.V1.checks.review.note, 'Review overdue by 14 days');
    assert.equal(by.V1.checks.cert.note, 'Certificate expired 33 days ago');
    assert.equal(by.V2.checks.dpa.state, 'na', 'no personal information, no DPA needed');
    assert.equal(by.V4.checks.review.state, 'due', 'review within 30 days');
  });
  test('proportionate: a Low supplier is not asked for a certificate, questionnaire or contract', () => {
    assert.deepEqual([by.V3.checks.cert.state, by.V3.checks.questionnaire.state, by.V3.checks.contract.state], ['na', 'na', 'na']);
    assert.equal(by.V3.pct, 0, 'only the review applies, and it has not started');
  });
  test('assurance counts a due check as half and puts each supplier in a box', () => {
    assert.equal(by.V1.pct, 30);
    assert.equal(by.V1.zone, 'focus');
    assert.equal(by.V2.pct, 100);
    assert.equal(by.V2.zone, 'assured');
    assert.equal(by.V3.zone, 'check');
    assert.deepEqual(a.items.map((i) => i.id).slice(0, 1), ['V1'], 'focus first');
    assert.deepEqual(a.counts, { focus: 1, assured: 1, check: 2, fine: 0 });
  });
  test('the summary names where to start, in plain words', () => {
    assert.equal(a.line, '1 Critical or High supplier with little assurance: Host. Start there. 1 review overdue.');
    assert.equal(Lib.supplierAssurance([], TODAY).line, 'No suppliers yet.');
    assert.equal(Lib.supplierAssurance([vendors[1]], TODAY).line, 'Every Critical and High supplier has good assurance.');
  });
  test('timeline: reviews and certificate expiries in the year ahead, overdue first', () => {
    const t = Lib.supplierTimeline(vendors, TODAY);
    assert.deepEqual(t.points.map((p) => p.id + ':' + p.kind), ['V1:cert', 'V1:review', 'V4:review', 'V3:review', 'V2:review', 'V2:cert']);
    assert.equal(t.points[0].overdue, true);
    for (const p of t.points) assert.ok(p.x >= 0 && p.x <= 1);
    assert.ok(t.points[2].x > t.todayX);
  });
});

describe('frameworkPortfolio', () => {
  const rows = [
    { id: 'A.5.1', app: true, st: 'Implemented', map: 'SOC2 CC1.1 · NIST GV.PO' },
    { id: 'A.5.2', app: true, st: 'In progress', map: 'SOC2 CC1.2' },
    { id: 'A.5.3', app: true, st: 'Not started', map: 'SOC2 CC5.2' },
    { id: 'A.5.4', app: false, st: 'Not started', map: '' },
    { id: 'A.5.5', app: true, st: 'Implemented', map: 'SOC2 CC1.1 · NIST GV.RR' }
  ];
  const p = Lib.frameworkPortfolio([
    { fw: 'iso27001', name: 'ISO 27001', on: true, rows },
    { fw: 'soc2', name: 'SOC 2', on: false, total: 10 },
    { fw: 'nistcsf', name: 'NIST CSF', on: false, total: 0 },
    { fw: 'cps234', name: 'CPS 234', on: false, total: 30 }
  ], rows.map((c) => ({ app: c.app, st: c.st, mapsTo: c.map })));
  test('a framework that is on: in place, in progress and not started out of the applicable controls', () => {
    const t = p.tiles[0];
    assert.deepEqual([t.applicable, t.done, t.progress, t.todo, t.pct], [4, 2, 1, 1, 50]);
  });
  test('a framework that is off: its head start counts distinct controls covered by work in place, over its whole control set', () => {
    const soc2 = p.tiles[1];
    assert.equal(soc2.covered, 1, 'CC1.1 is mapped twice but counts once; CC1.2 is only in progress');
    assert.equal(soc2.linked, 3);
    assert.equal(soc2.headStart, 10);
    assert.equal(p.tiles[2].headStart, null, 'no control count known (premium pack not loaded): no percentage claimed');
    assert.equal(p.tiles[2].covered, 2);
    assert.equal(p.tiles[3].covered, 0);
  });
  test('the summary line', () => {
    assert.equal(p.line, '1 framework switched on. Closest to ready: ISO 27001 (50%). Biggest head start if added: SOC 2, 1 of its 10 controls already covered.');
  });
});

describe('evidenceFreshness', () => {
  const rows = [
    { id: 'C1', app: true, st: 'Implemented', verified: '2026-11-30', evidenceUrl: 'x' },
    { id: 'C2', app: true, st: 'Implemented', verified: '2026-10-20' },
    { id: 'C3', app: true, st: 'Implemented', verified: '2026-09-20' },
    { id: 'C4', app: true, st: 'Implemented', verified: '2026-07-01' },
    { id: 'C5', app: true, st: 'Implemented', verified: '' },
    { id: 'C6', app: true, st: 'In progress', verified: '2026-01-01' },
    { id: 'C7', app: false, st: 'Implemented', verified: '2026-01-01' }
  ];
  const f = Lib.evidenceFreshness(rows, TODAY, '90');
  test('only controls in place count, in fixed 30/60/90 day bands', () => {
    assert.equal(f.total, 5);
    assert.deepEqual(f.counts, { fresh: 1, aging: 1, old: 1, stale: 1, never: 1 });
  });
  test('due follows the organisation\'s own interval, not the bands', () => {
    assert.equal(f.due, 2);
    assert.equal(f.soon, 1, 'C3 at 75 days falls due within 30 days');
    assert.equal(Lib.evidenceFreshness(rows, TODAY, '30').due, 4);
  });
  test('oldest first, never checked at the top', () => {
    assert.deepEqual(f.tiles.map((t) => t.id), ['C5', 'C4', 'C3', 'C2', 'C1']);
    assert.equal(f.noEvidence, 4);
  });
  test('summary line', () => {
    assert.equal(f.line, '5 controls Implemented. 1 checked in the last 30 days, 1 not checked for over 90 days, 1 never checked. Your re-check interval is 90 days: 2 due now, 1 more in the next 30 days.');
    assert.equal(Lib.evidenceFreshness([], TODAY).line, 'No controls Implemented yet, so nothing to keep fresh.');
  });
});

describe('markup', () => {
  test('the supplier map sits above the supplier table, open; the dates fold below it', () => {
    assert.ok(html.indexOf('id="vendorMapCard"') < html.indexOf('id="vendorRows"'));
    assert.match(html, /<details class="card reg-charts" id="vendorMapCard" open>/);
    assert.ok(html.indexOf('id="vendorTimeline"') > html.indexOf('id="vendorRows"'));
  });
  test('the Frameworks page leads with the portfolio; evidence freshness follows the control map', () => {
    const fw = html.slice(html.indexOf('id="v-frameworks"'), html.indexOf('id="v-settings"'));
    assert.ok(fw.indexOf('id="fwPortfolio"') < fw.indexOf('Licence'));
    assert.doesNotMatch(fw, /max-width:680px/);
    assert.ok(html.indexOf('id="soaFresh"') > html.indexOf('id="soaMap"'));
    assert.ok(html.indexOf('id="soaFresh"') < html.indexOf('id="soaRows"'));
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
const PUBLIC_DIR = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
let server = null, baseUrl = '', browser = null;
if (!skipReason) {
  server = createServer(async (req, res) => {
    // Only ever serve files inside public/: a request like /../../etc
    // resolves outside it and is refused.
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

async function open(view, width) {
  const ctx = await browser.newContext({ viewport: { width: width || 1440, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(baseUrl + '/checkpoint/index.html?demo=1&view=' + view, { waitUntil: 'networkidle' });
  return { ctx, page, errors };
}

describe('in the demo', { skip: skipReason || false }, () => {
  test('Supplier risk: the map draws every supplier and the grid opens one', async () => {
    const { ctx, page, errors } = await open('vendors');
    await page.waitForSelector('#vendorMap .vm-dot');
    const n = await page.locator('#vendorMap .vm-dot').count();
    assert.ok(n >= 8, 'suppliers drawn: ' + n);
    assert.equal(await page.locator('#vendorMap .vm-row').count(), n);
    assert.ok(await page.locator('#vendorMap .vm-dot.vm-focus').count() >= 1);
    assert.match(await page.locator('#vendorMap .vm-line').textContent(), /Northwind Cloud Hosting/);
    await page.locator('#vendorMap .vm-dot').first().dispatchEvent('click');
    await page.waitForSelector('#drawer h2');
    await page.evaluate(() => { document.getElementById('vendorCharts').open = true; });
    assert.ok(await page.locator('#vendorTimeline .vt-pt').count() >= 8);
    assert.ok(await page.locator('#vendorTimeline .vt-pt.vt-over').count() >= 2);
    assert.deepEqual(errors, []);
    await ctx.close();
  });
  test('Frameworks: a tile per framework; switching one off shows its head start', async () => {
    const { ctx, page, errors } = await open('frameworks');
    await page.waitForSelector('#fwPortfolio .fp-tile');
    const on = await page.locator('#fwPortfolio .fp-on').count();
    assert.ok(on >= 3, 'on tiles: ' + on);
    assert.equal(await page.locator('#fwPortfolio .fp-on .fp-ring').count(), on);
    await page.locator('#fwPortfolio .fp-on [data-action="App.toggleEntitlement"][data-id="soc2"]').click();
    await page.waitForSelector('#fwPortfolio .fp-off');
    assert.match(await page.locator('#fwPortfolio .fp-off').first().textContent(), /SOC 2/);
    await page.locator('#fwPortfolio .fp-on [data-action="App.goSoaFw"]').first().click();
    await page.waitForSelector('#v-soa.on');
    assert.deepEqual(errors, []);
    await ctx.close();
  });
  test('Statement of Applicability: evidence freshness has a tile per control in place, oldest first', async () => {
    const { ctx, page, errors } = await open('soa');
    await page.waitForSelector('#soaFresh .ef-tile');
    assert.ok(await page.locator('#soaFresh .ef-tile').count() >= 5);
    assert.ok(await page.locator('#soaFresh .ef-bar i').count() >= 2);
    assert.match(await page.locator('#soaFresh .cm-line').textContent(), /re-check interval is 90 days/);
    await page.locator('#soaFresh .ef-tile').first().click();
    await page.waitForSelector('#drawer h2');
    assert.deepEqual(errors, []);
    await ctx.close();
  });
  test('Phone: no sideways scroll', async () => {
    for (const view of ['vendors', 'frameworks', 'soa']) {
      const { ctx, page, errors } = await open(view, 390);
      await page.evaluate(() => document.querySelectorAll('details.reg-charts').forEach((d) => { d.open = true; }));
      await page.waitForTimeout(300);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(over <= 1, view + ' overflows by ' + over);
      assert.deepEqual(errors, []);
      await ctx.close();
    }
  });
});
