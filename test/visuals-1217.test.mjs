// Checkpoint 1.217.0: three visuals that put the data in pictures.
// Risk journey (each open risk from before treatment, to now, to its
// target, on one grid), control map (every control as a tile, grouped
// by theme) and the road to certification (milestones on one line, with
// today marked).
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Lib from '../public/checkpoint/lib.js';

const html = readFileSync(new URL('../public/checkpoint/index.html', import.meta.url), 'utf8');
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');

describe('riskJourney', () => {
  const risks = [
    { id: 'R1', title: 'Phishing', L: 4, I: 4, resL: 2, resI: 3, tgtL: 1, tgtI: 3, actions: [], status: 'Open' },
    { id: 'R2', title: 'Laptop theft', L: 3, I: 3, actions: [], status: 'Open' },
    { id: 'R3', title: 'Supplier breach', L: 3, I: 3, actions: [], status: 'Open', tgtL: 2, tgtI: 2 },
    { id: 'R4', title: 'Ransomware', L: 5, I: 5, resL: 2, resI: 2, tgtL: 2, tgtI: 2, actions: [], status: 'Open' },
    { id: 'O1', type: 'Opportunity', L: 5, I: 5, actions: [], status: 'Open' },
    { id: 'R5', status: 'Closed', L: 5, I: 5, actions: [] }
  ];
  const j = Lib.riskJourney(risks, []);
  test('closed risks and opportunities are left out', () => {
    assert.deepEqual(j.items.map((i) => i.id), ['R1', 'R2', 'R3', 'R4']);
    assert.equal(j.open, 4);
  });
  test('each risk has where it started, where it is now and its target', () => {
    const r1 = j.items.find((i) => i.id === 'R1');
    assert.deepEqual([r1.from, r1.now, r1.target], [{ L: 4, I: 4 }, { L: 2, I: 3 }, { L: 1, I: 3 }]);
    assert.equal(r1.moved, 10);
    assert.equal(r1.toGo, 3);
    assert.equal(r1.atTarget, false);
    assert.equal(j.items.find((i) => i.id === 'R4').atTarget, true);
    assert.equal(j.items.find((i) => i.id === 'R2').target, null);
  });
  test('risks that share a cell are spread so none hides another', () => {
    const shared = j.items.filter((i) => i.now.L === 3 && i.now.I === 3);
    assert.equal(shared.length, 2);
    assert.notDeepEqual([shared[0].dx, shared[0].dy], [shared[1].dx, shared[1].dy]);
    for (const it of j.items) assert.ok(Math.abs(it.dx) <= 0.3 && Math.abs(it.dy) <= 0.3);
    assert.deepEqual(Lib.cellSpread(1, 0), { dx: 0, dy: 0 });
  });
  test('the summary says what moved and what is left, in plain words', () => {
    assert.equal(j.moved, 2);
    assert.equal(j.atTarget, 1);
    assert.equal(j.toGo, 2);
    assert.equal(j.noTarget, 1);
    assert.equal(j.line, '2 of 4 open risks have moved down since treatment started. 1 has reached its target, 2 still to go. 1 has no target set.');
    assert.deepEqual(j.biggestMoves.map((i) => i.id), ['R4', 'R1']);
    assert.deepEqual(j.furthestFromTarget.map((i) => i.id), ['R3', 'R1']);
  });
  test('nothing moved yet is said plainly', () => {
    const k = Lib.riskJourney([{ id: 'R1', L: 3, I: 3, actions: [], status: 'Open' }], []);
    assert.match(k.line, /^No open risk has moved down yet/);
    assert.equal(Lib.riskJourney([], []).line, 'No open risks to show.');
  });
});

describe('controlMap', () => {
  const rows = [
    { id: 'A.5.1', t: 'Policies', app: true, st: 'Implemented', evidenceUrl: 'https://x' },
    { id: 'A.5.2', t: 'Roles', app: true, st: 'Implemented' },
    { id: 'A.5.3', t: 'Segregation', app: true, st: 'In progress' },
    { id: 'A.8.1', t: 'Endpoints', app: true, st: 'Not started' },
    { id: 'A.8.2', t: 'Privileged access', app: false }
  ];
  const m = Lib.controlMap(rows, (c) => (c.id.startsWith('A.5') ? 'Organisational' : 'Technological'));
  test('groups in order with a tile per control', () => {
    assert.deepEqual(m.groups.map((g) => g.label), ['Organisational', 'Technological']);
    assert.deepEqual(m.groups[0].tiles.map((t) => t.state), ['done', 'done', 'progress']);
    assert.deepEqual(m.groups[1].tiles.map((t) => t.state), ['todo', 'na']);
  });
  test('an implemented control with no evidence is marked', () => {
    assert.deepEqual(m.groups[0].tiles.map((t) => t.noEvidence), [false, true, false]);
    assert.equal(m.totals.noEvidence, 1);
  });
  test('percentages count applicable controls only', () => {
    assert.equal(m.groups[0].pct, 67);
    assert.equal(m.groups[1].pct, 0);
    assert.equal(m.groups[1].applicable, 1);
    assert.equal(m.line, '2 of 4 applicable controls Implemented (50%). Furthest behind: Technological (0%). 1 Implemented with no evidence linked yet.');
  });
  test('no rows', () => assert.equal(Lib.controlMap([], () => 'x').line, 'No applicable controls yet.'));
});

describe('certRoad', () => {
  const ms = {
    target: '2027-02-15',
    milestones: [
      { key: 'documented', label: 'The ISMS documented', due: '2026-11-15', done: true, lateDays: 0 },
      { key: 'operating', label: 'The ISMS operating', due: '2026-12-01', done: false, lateDays: 2 },
      { key: 'audit', label: 'Internal audit completed', due: '2027-01-10', done: false, lateDays: 0 },
      { key: 'review', label: 'Management review held', due: '2027-01-25', done: false, lateDays: 0 },
      { key: 'stage1', label: 'Ready for Stage 1', due: '2027-02-10', done: false, lateDays: 0 }
    ]
  };
  test('while building: start, the plan milestones and the Stage 1 audit, in date order', () => {
    const r = Lib.certRoad({ today: '2026-12-03', start: '2026-10-01', milestones: ms });
    assert.equal(r.mode, 'building');
    assert.deepEqual(r.points.map((p) => [p.key, p.state]), [
      ['start', 'done'], ['documented', 'done'], ['operating', 'late'], ['audit', 'upcoming'], ['review', 'upcoming'], ['stage1', 'upcoming']
    ]);
    assert.equal(r.points[0].x, 0);
    assert.equal(r.points[r.points.length - 1].x, 1);
    assert.ok(r.todayX > r.points[2].x && r.todayX < r.points[3].x);
    assert.equal(r.next.key, 'operating');
    assert.equal(r.line, 'Next: The ISMS operating, late (was due 2026-12-01). Stage 1 audit in 74 days.');
  });
  test('with no target set, the Stage 1 date is the plan\'s and marked projected', () => {
    const r = Lib.certRoad({ today: '2026-12-03', start: '2026-10-01', milestones: { target: '', milestones: ms.milestones }, readyBy: '2027-02-10', fmt: (d) => 'D' + d });
    const s1 = r.points.find((p) => p.key === 'stage1');
    assert.equal(s1.date, '2027-02-10');
    assert.equal(s1.projected, true);
    assert.match(r.line, /Stage 1 audit projected in 69 days/);
    assert.match(r.line, /was due D2026-12-01/);
  });
  test('once certified: the three-year cycle', () => {
    const r = Lib.certRoad({ today: '2026-12-03', cycle: Lib.certificationCycle({ issued: '2026-03-01' }, '2026-12-03') });
    assert.equal(r.mode, 'certified');
    assert.deepEqual(r.points.map((p) => [p.label, p.state]), [
      ['Certified', 'done'], ['Surveillance audit 1', 'next'], ['Surveillance audit 2', 'upcoming'], ['Recertification audit', 'upcoming']
    ]);
  });
  test('nothing dated', () => assert.equal(Lib.certRoad({ today: '2026-12-03', start: 'x', milestones: { milestones: [] } }).points.length, 0));
});

describe('markup and wiring', () => {
  test('the risk journey sits with the risk heatmaps; the control map sits above the SoA table', () => {
    const charts = html.indexOf('id="riskCharts"');
    assert.ok(html.indexOf('id="riskJourney"') > charts);
    assert.ok(html.indexOf('id="soaMap"') < html.indexOf('id="soaRows"'));
    assert.match(html, /<details class="card reg-charts" id="soaMapCard" open>/);
  });
  test('the pictures only read data: clicking opens a risk or a control', () => {
    assert.match(app, /data-action="App\.openRisk" data-id="' \+ esc\(it\.id\)/);
    assert.match(app, /data-action="App\.openControlGuidance" data-id="' \+ esc\(fw \+ '\|' \+ t\.id\)/);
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
  test('Dashboard: the road to certification shows milestones and today', async () => {
    const { ctx, page, errors } = await open('dash');
    await page.waitForSelector('#dashCharts .cr-card');
    assert.ok(await page.locator('#dashCharts .cr-pt').count() >= 3);
    assert.equal(await page.locator('#dashCharts .cr-today').count(), 1);
    assert.match(await page.locator('#dashCharts .cr-card h3').textContent(), /Road to certification|certification cycle/);
    assert.ok(await page.locator('#dashCharts .cr-list li').count() >= 3);
    assert.deepEqual(errors, []);
    await ctx.close();
  });
  test('Risk register: the journey draws every open risk and a click opens it', async () => {
    const { ctx, page, errors } = await open('risks');
    await page.evaluate(() => { document.getElementById('riskCharts').open = true; });
    await page.waitForSelector('#riskJourney .rj-risk');
    const n = await page.locator('#riskJourney .rj-risk').count();
    assert.ok(n >= 5, 'risks drawn: ' + n);
    assert.equal(await page.locator('#riskJourney .rj-now').count(), n, 'one "now" marker per risk');
    await page.locator('#riskJourney .rj-risk').first().dispatchEvent('click');
    await page.waitForSelector('#drawer h2');
    assert.deepEqual(errors, []);
    await ctx.close();
  });
  test('Statement of Applicability: the control map has a tile per control and opens one', async () => {
    const { ctx, page, errors } = await open('soa');
    await page.waitForSelector('#soaMap .cm-tiles .cm-tile');
    const tiles = await page.locator('#soaMap .cm-tiles .cm-tile').count();
    assert.ok(tiles >= 90, 'tiles: ' + tiles);
    assert.ok(await page.locator('#soaMap .cm-group').count() >= 4);
    await page.locator('#soaMap .cm-tiles .cm-tile').first().click();
    await page.waitForFunction(() => document.getElementById('drawer') && /A\.5/.test(document.getElementById('drawer').textContent));
    assert.deepEqual(errors, []);
    await ctx.close();
  });
  test('Phone: no sideways scroll on the three views', async () => {
    for (const view of ['dash', 'risks', 'soa']) {
      const { ctx, page, errors } = await open(view, 390);
      if (view === 'risks') await page.evaluate(() => { document.getElementById('riskCharts').open = true; });
      await page.waitForTimeout(300);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(over <= 1, view + ' overflows by ' + over);
      assert.deepEqual(errors, []);
      await ctx.close();
    }
  });
});

test('certRoad: a milestone done ahead of its planned date shows as done by today', () => {
  const r = Lib.certRoad({ today: '2026-12-03', start: '2026-10-01', milestones: { target: '2027-02-15', milestones: [{ key: 'audit', label: 'Internal audit completed', due: '2027-01-10', done: true, lateDays: 0 }] } });
  const a = r.points.find((p) => p.key === 'audit');
  assert.equal(a.date, '2026-12-03');
  assert.ok(a.x <= r.todayX);
});
