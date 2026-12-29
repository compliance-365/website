// Checkpoint 1.214.0: a target residual rating on each risk. Once every
// treatment action is done, Checkpoint proposes the target and the owner
// confirms it with one click; the after-treatment heatmap outlines where
// risks are heading, and the strip counts risks ready to re-rate.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Lib from '../public/checkpoint/lib.js';

const store = readFileSync(new URL('../public/checkpoint/store.js', import.meta.url), 'utf8');
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
const today = '2026-12-02';

describe('riskTarget', () => {
  test('both numbers, clamped to 1 to 5; either alone is no target', () => {
    assert.deepEqual(Lib.riskTarget({ tgtL: 2, tgtI: 3 }), { L: 2, I: 3 });
    assert.deepEqual(Lib.riskTarget({ tgtL: 0, tgtI: 9 }), { L: 1, I: 5 });
    assert.equal(Lib.riskTarget({ tgtL: 2, tgtI: null }), null);
    assert.equal(Lib.riskTarget({}), null);
    assert.equal(Lib.riskTarget(null), null);
  });
});

describe('riskRerateProposal', () => {
  const r = { id: 'R1', L: 4, I: 4, tgtL: 2, tgtI: 3, actions: ['A1', 'A2'], status: 'Open' };
  test('nothing while any treatment action is still open', () => {
    assert.equal(Lib.riskRerateProposal(r, [{ id: 'A1', status: 'Done' }, { id: 'A2', status: 'Open' }], []), null);
  });
  test('the target once every action is done', () => {
    assert.deepEqual(Lib.riskRerateProposal(r, [{ id: 'A1', status: 'Done' }, { id: 'A2', status: 'Cancelled' }], []), { L: 2, I: 3, from: 'target' });
  });
  test('the arithmetic estimate when no target was set', () => {
    const p = Lib.riskRerateProposal({ ...r, tgtL: null, tgtI: null }, [{ id: 'A1', status: 'Done' }, { id: 'A2', status: 'Done' }], []);
    assert.equal(p.from, 'estimate');
  });
  test('nothing once the residual has been assessed after the last action closed', () => {
    const assessed = { ...r, resL: 2, resI: 3, resDate: '2026-12-02' };
    const ups = [{ action: 'A1', status: 'Done', date: '2026-12-01' }];
    assert.equal(Lib.riskRerateProposal(assessed, [{ id: 'A1', status: 'Done' }, { id: 'A2', status: 'Done' }], ups), null);
  });
  test('nothing for a risk with no treatment actions, or a closed one', () => {
    assert.equal(Lib.riskRerateProposal({ ...r, actions: [] }, [], []), null);
    assert.equal(Lib.riskRerateProposal({ ...r, status: 'Closed' }, [{ id: 'A1', status: 'Done' }, { id: 'A2', status: 'Done' }], []), null);
  });
});

describe('riskHeatPair with targets', () => {
  test('targets not yet reached are counted at their cell; a reached one is not', () => {
    const risks = [
      { id: 'R1', L: 4, I: 4, tgtL: 2, tgtI: 3, actions: ['A1'] },
      { id: 'R2', L: 3, I: 3, resL: 2, resI: 2, tgtL: 2, tgtI: 2, actions: [] },
      { id: 'R3', L: 3, I: 4, tgtL: 1, tgtI: 3, actions: ['A3'] }
    ];
    const acts = [{ id: 'A1', status: 'Open' }, { id: 'A3', status: 'Done' }];
    const p = Lib.riskHeatPair(risks, acts, today, []);
    assert.deepEqual(p.targets, { '2-3': 1, '1-3': 1 });
    assert.equal(p.pendingTargets, 2);
    assert.equal(p.withTarget, 3);
    assert.equal(p.readyToRerate, 1, 'R3: its only action is done and nobody has confirmed the residual');
    assert.match(p.line, /2 have a target rating still to reach, shown as outlined cells\.$/);
  });
  test('with no targets at all, the line says how to add one', () => {
    const p = Lib.riskHeatPair([{ id: 'R1', L: 4, I: 4, resL: 4, resI: 4, actions: [] }], [], today);
    assert.match(p.line, /Set a target rating on each risk to show where treatment is taking it\.$/);
  });
});

describe('storage', () => {
  test('TargetL and TargetI are list columns, healed onto existing tenants, read and written', () => {
    assert.match(store, /\{ name: 'TargetL', number: \{\} \}, \{ name: 'TargetI', number: \{\} \}/);
    assert.match(store, /'ResidualDate', 'TargetL', 'TargetI', 'AssetRefs'/);
    assert.match(store, /tgtL: \(typeof f\.TargetL === 'number' \? f\.TargetL : null\), tgtI: \(typeof f\.TargetI === 'number' \? f\.TargetI : null\)/);
    assert.match(store, /TargetL: \(typeof r\.tgtL === 'number' \? r\.tgtL : null\), TargetI: \(typeof r\.tgtI === 'number' \? r\.tgtI : null\)/);
  });
  test('confirming a target is a change a read-only session cannot make, and it is audited', () => {
    assert.match(app, /'recordAssessedResidual', 'confirmTargetResidual',/);
    assert.match(app, /audit\('Residual risk assessed', 'Risk', r\.id, before, \(t\.L \* t\.I\) \+ ' \(target confirmed by '/);
    assert.match(app, /audit\('Risk target set', 'Risk', r\.id,/);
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
  test('targets outlined; completing the last action proposes the target; one click confirms it', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1&view=risks', { waitUntil: 'networkidle' });
    await page.waitForSelector('#v-risks.on #riskHeat .cell', { state: 'attached' });
    // The demo's R-004 (3x4) targets 2x2: outlined on the after grid.
    assert.equal(await page.locator('#riskHeat .cell.ghost[data-id="2-2"]').count(), 1);
    assert.equal(await page.locator('#riskHeatInherent .cell.ghost').count(), 0, 'targets only on the after-treatment grid');
    assert.match(await page.locator('#riskHeatLegend').textContent(), /Target after treatment/);
    // Complete R-004's only treatment action.
    await page.evaluate(() => App.go('actions'));
    await page.evaluate(() => { App.complete('ACT-005'); });
    await page.fill('#modalBox textarea', 'Checked and done');
    await page.locator('#modalBox button', { hasText: /^Complete$/ }).click();
    // The target is proposed.
    await page.waitForFunction(() => /Its target after treatment is 4 Low/.test(document.getElementById('modalBox').textContent));
    await page.locator('#modalBox button', { hasText: 'Confirm 4 Low' }).click();
    await page.waitForFunction(() => !document.querySelector('#riskHeat .cell.ghost[data-id="2-2"]'));
    // R-004's residual is now 4 Low, recorded as assessed.
    await page.evaluate(() => App.go('risks'));
    const res = await page.locator('#riskRows tr[data-id="R-004"] td').nth(6).textContent();
    assert.match(res, /^4 Low ✓/);
    assert.equal(await page.locator('#riskHeatStrip [data-id="ReadyRerate"] b').textContent(), '0');
    assert.deepEqual(errors, []);
    await ctx.close();
  });
  test('Later leaves it ready to re-rate, and the row and strip offer it', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1&view=actions', { waitUntil: 'networkidle' });
    await page.evaluate(() => { App.complete('ACT-005'); });
    await page.fill('#modalBox textarea', 'Checked and done');
    await page.locator('#modalBox button', { hasText: /^Complete$/ }).click();
    await page.waitForFunction(() => /Its target after treatment/.test(document.getElementById('modalBox').textContent));
    await page.locator('#modalBox button', { hasText: 'Later' }).click();
    await page.evaluate(() => App.go('risks'));
    await page.waitForSelector('#riskRows tr[data-id="R-004"] [data-action="App.confirmTargetResidual"]');
    assert.equal(await page.locator('#riskHeatStrip [data-id="ReadyRerate"] b').textContent(), '1');
    await page.evaluate(() => App.filterRisk('ReadyRerate'));
    assert.deepEqual(await page.locator('#riskRows tr[data-id]').evaluateAll((rs) => rs.map((r) => r.dataset.id)), ['R-004']);
    // One click from the row.
    await page.locator('#riskRows tr[data-id="R-004"] [data-action="App.confirmTargetResidual"]').click();
    await page.waitForFunction(() => document.querySelector('#riskHeatStrip [data-id="ReadyRerate"] b').textContent === '0');
    assert.deepEqual(errors, []);
    await ctx.close();
  });
});
