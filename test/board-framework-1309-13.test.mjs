// Checkpoint 1.309.13: the Board view speaks for one framework at a time.
// Choosing ISO 42001 used to leave the Board view on ISO 27001 (it had no
// switcher and always took the first framework). It now follows the
// tenant-wide active framework, labels what belongs to the whole
// organisation, and an ISO 27001-only client sees exactly what it saw before.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import Lib from '../public/checkpoint/lib.js';

describe('nextPlannedAudit', () => {
  const audits = [
    { id: 'A1', fw: 'iso42001', status: 'Planned', planned: '2027-01-19' },
    { id: 'A2', fw: 'iso27001', status: 'Planned', planned: '2027-03-01' },
    { id: 'A3', fw: '', status: 'Planned', planned: '2027-02-01' },
    { id: 'A4', fw: 'iso27001', status: 'Completed', planned: '2026-11-01' }
  ];
  test('one framework held: the earliest planned audit, as before', () => {
    assert.equal(Lib.nextPlannedAudit(audits, 'iso27001', false).id, 'A1');
  });
  test('several held: only that framework\'s audit, or one that covers all', () => {
    assert.equal(Lib.nextPlannedAudit(audits, 'iso27001', true).id, 'A3');
    assert.equal(Lib.nextPlannedAudit(audits, 'iso42001', true).id, 'A1');
    assert.equal(Lib.nextPlannedAudit(audits, 'soc2', true).id, 'A3');
    assert.equal(Lib.nextPlannedAudit(audits.slice(0, 1), 'iso27001', true), null);
  });
  test('nothing planned', () => { assert.equal(Lib.nextPlannedAudit([], 'iso27001', true), null); assert.equal(Lib.nextPlannedAudit(null, 'iso27001', false), null); });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
const PUBLIC_DIR = resolve(join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public'));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
let server = null, baseUrl = '', browser = null;
if (!skipReason) {
  server = createServer(async (req, res) => {
    let filePath = resolve(join(PUBLIC_DIR, decodeURIComponent(req.url.split('?')[0])));
    if (!filePath.startsWith(PUBLIC_DIR + sep)) { res.writeHead(403); res.end(); return; }
    let st = await stat(filePath).catch(() => null);
    if (st && st.isDirectory()) { filePath = join(filePath, 'index.html'); st = await stat(filePath).catch(() => null); }
    if (!st || !filePath.startsWith(PUBLIC_DIR + sep)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'application/octet-stream' });
    res.end(await readFile(filePath));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  baseUrl = 'http://127.0.0.1:' + server.address().port;
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

async function open(viewport) {
  const page = await browser.newPage({ viewport: viewport || { width: 1440, height: 900 } });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
  return { page, errors };
}
// Readiness is counted up on screen, so read the settled number from the data attribute.
const readiness = (page) => page.$eval('#boardHero .board-tile:nth-child(2) b', (b) => Number(b.dataset.count));
const readinessLabel = (page) => page.$eval('#boardHero .board-tile:nth-child(2) span', (s) => s.textContent);

describe('Board view in the demo (several frameworks)', { skip: skipReason || false }, () => {
  test('every framework in the switcher shows its own name and its own readiness', async () => {
    const { page, errors } = await open();
    await page.evaluate(() => window.App.go('board'));
    const fws = await page.$$eval('#boardFwTabs .f-pill', (e) => e.map((x) => x.dataset.id));
    assert.ok(fws.length > 5 && fws.includes('iso42001') && fws.includes('iso27001'), 'switcher lists the held frameworks: ' + fws);
    const seen = {};
    for (const fw of fws) {
      await page.click('#boardFwTabs .f-pill[data-id="' + fw + '"]');
      const expected = await page.evaluate((f) => ({ name: window.FRAMEWORKS[f].name }), fw);
      assert.equal(await readinessLabel(page), expected.name + ' readiness', fw);
      assert.equal(await page.$eval('#boardFwTabs .f-pill.on', (e) => e.dataset.id), fw);
      assert.equal(await page.$eval('#boardRoadmapHead', (h) => h.textContent), 'Certification roadmap — ' + expected.name);
      // The readiness on the Board is the figure the SoA's own tab shows for that framework.
      const soa = await page.evaluate((f) => { window.App.setSoaFw(f); const d = document.getElementById('soaFwTabs'); return d.querySelector('.f-pill.on').dataset.id; }, fw);
      assert.equal(soa, fw, 'the SoA follows the same framework');
      await page.evaluate(() => window.App.go('board'));
      seen[fw] = await readiness(page);
    }
    assert.ok(seen.iso42001 !== seen.iso27001, 'ISO 42001 no longer shows ISO 27001\'s figure: ' + JSON.stringify(seen));
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('a framework picked on the SoA or the Dashboard carries to the Board view', async () => {
    const { page, errors } = await open();
    await page.evaluate(() => window.App.setSoaFw('iso42001'));
    await page.evaluate(() => window.App.go('board'));
    assert.equal(await readinessLabel(page), 'ISO 42001 readiness');
    await page.evaluate(() => window.App.go('dash'));
    await page.evaluate(() => window.App.setFingerprintFw('soc2'));
    assert.ok((await page.$eval('#journeyNote', (n) => n.textContent)).startsWith('SOC 2'), 'the journey under the Dashboard tabs follows the tab');
    await page.evaluate(() => window.App.go('board'));
    assert.equal(await readinessLabel(page), 'SOC 2 readiness');
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('whole-organisation figures are labelled, and another framework\'s audit is not shown', async () => {
    const { page, errors } = await open();
    await page.evaluate(() => window.App.go('board'));
    await page.click('#boardFwTabs .f-pill[data-id="iso27001"]');
    const t = await page.innerText('#v-board');
    assert.equal((t.match(/All frameworks/g) || []).length, 3, 'three tiles marked');
    assert.match(t, /Top risks \(all frameworks\)/);
    assert.match(t, /Next management review \(all frameworks\)/);
    assert.match(t, /Next ISMS activity \(all frameworks\)/);
    assert.match(t, /Next internal audit\s*None scheduled/, 'the demo\'s only planned audit is an AI audit');
    await page.click('#boardFwTabs .f-pill[data-id="iso42001"]');
    assert.match(await page.innerText('#boardMilestones'), /AI system risk management process/);
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('the Present deck follows the Board view\'s framework', async () => {
    const { page, errors } = await open();
    await page.evaluate(() => window.App.go('board'));
    await page.click('#boardFwTabs .f-pill[data-id="iso42001"]');
    await page.evaluate(() => window.App.enterBoardroom());
    await page.waitForSelector('#boardroomDeck .bd-slide');
    const slides = [];
    for (let i = 0; i < 6; i++) {
      await page.evaluate((n) => window.App.boardroomGoTo(n), i);
      slides.push(await page.evaluate(() => document.querySelector('#boardroomDeck .bd-slide').innerText.replace(/\s+/g, ' ')));
    }
    assert.match(slides[0], /ISO 42001 readiness/);
    assert.match(slides[2], /Certification journey — ISO 42001/);
    assert.match(slides[1], /all frameworks/i);
    assert.match(slides[3], /all frameworks/i);
    assert.match(slides[4], /all frameworks/i);
    assert.match(slides[5], /Next management review \(all frameworks\)/);
    assert.ok(!/ISO 27001/.test(slides.join(' ')), 'no ISO 27001 under the ISO 42001 deck');
    await page.evaluate(() => window.App.exitBoardroom());
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('the Executive summary follows the same framework and says what is organisation-wide', async () => {
    const { page, errors } = await open();
    await page.evaluate(() => window.App.go('board'));
    await page.click('#boardFwTabs .f-pill[data-id="iso42001"]');
    const [pop] = await Promise.all([page.context().waitForEvent('page'), page.evaluate(() => window.App.report('exec'))]);
    await pop.waitForSelector('iframe');
    await pop.waitForFunction(() => document.querySelector('iframe').contentDocument && document.querySelector('iframe').contentDocument.body.innerText.length > 200);
    const txt = await pop.evaluate(() => document.querySelector('iframe').contentDocument.body.innerText.replace(/\s+/g, ' '));
    assert.match(txt, /Executive Summary — ISO 42001/);
    assert.match(txt, /ISO 42001 readiness/);
    assert.match(txt, /Top risks \(all frameworks\)/);
    assert.match(txt, /Covers all frameworks/);
    await pop.close();
    assert.deepEqual(errors, []);
    await page.close();
  });
});

describe('an ISO 27001-only client', { skip: skipReason || false }, () => {
  test('sees no switcher and no "all frameworks" labels', async () => {
    const { page, errors } = await open();
    for (const fw of ['soc2', 'essential8', 'is18', 'iso42001', 'iso27701', 'dispirap', 'nistcsf', 'rffr', 'cps234', 'privacyact', 'asdessentials', 'outsideview']) {
      await page.evaluate((f) => window.App.toggleEntitlement(f), fw);
    }
    await page.evaluate(() => window.App.go('board'));
    await page.waitForTimeout(300);
    assert.equal(await page.$eval('#boardFwTabs', (e) => e.hidden), true);
    assert.equal(await page.$$eval('#boardFwTabs .f-pill', (e) => e.length), 0);
    const t = await page.innerText('#v-board');
    assert.ok(!/all frameworks/i.test(t), 'no labels');
    assert.equal(await page.$eval('#boardRoadmapHead', (h) => h.textContent), 'Certification roadmap');
    assert.equal(await page.$eval('#boardRisksHead', (h) => h.textContent), 'Top risks');
    assert.equal(await readinessLabel(page), 'ISO 27001 readiness');
    assert.deepEqual(errors, []);
    await page.close();
  });
});
