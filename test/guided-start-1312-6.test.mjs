// Checkpoint 1.312.6: a gentler start for a new client.
// Rehearsed 29 Dec 2026 on an empty made-up tenant. Text and step order only: no record, column or setting changes.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import './helpers/no-live-reports.mjs';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows } from './helpers/robot-user.mjs';

const require = createRequire(import.meta.url);
const L = require('../public/checkpoint/lib.js');
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../public/checkpoint/index.html', import.meta.url), 'utf8');

describe('wording and order (pure)', () => {
  test('the first step reads plainly on screen, while the stored wording stays as it was (opening an older tenant writes nothing)', () => {
    const scope = L.certificationPathSteps({ entitled: ['iso27001'], today: '2026-12-29' }).find((s) => s.id === 'scope');
    assert.match(scope.why, /^Ten plain-English questions/, 'stored wording unchanged');
    assert.match(app, /function buildWhy\(it\)[\s\S]*Checkpoint drafts the scope and context for you to check/);
    assert.equal((app.match(/esc\(buildWhy\(it\)\)/g) || []).length, 2, 'Start here and Guided build');
  });
  test('the welcome screen names ISO 42001 only for clients who hold it', () => {
    assert.ok(!/42001/.test(L.welcomeScreens('practitioner', { org: 'Acme' })[0].lines.join(' ')));
    assert.match(L.welcomeScreens('practitioner', { org: 'Acme', ai: true })[0].lines.join(' '), /ISO 27001 and ISO 42001 \(AI\)/);
  });
  test('the AI step is in Part 4 (risk assessment), after the information assets, and nowhere else', () => {
    const b = L.guidedBuild(L.certificationPathSteps({ entitled: ['iso27001', 'iso42001'], today: '2026-12-29' }), {});
    const hits = b.stages.filter((s) => s.items.some((i) => i.id === 'ai'));
    assert.deepEqual(hits.map((s) => s.key), ['assess']);
    const ids = hits[0].items.map((i) => i.id);
    assert.ok(ids.indexOf('ai') > ids.indexOf('assets') || ids.indexOf('assets') === -1);
    const plain = L.guidedBuild(L.certificationPathSteps({ entitled: ['iso27001'], today: '2026-12-29' }), {});
    assert.equal(b.stages.length, plain.stages.length, 'holding ISO 42001 adds a step, not a part');
  });
  test('questionnaire step titles use plain words; the clause number moves into the description', () => {
    for (const t of ['What affects the organisation', 'Who depends on the organisation']) assert.ok(app.includes("'" + t + "'"), t);
    assert.ok(!/stepTitle\(\d, '[^']*\(Clause/.test(app), 'no clause number in a step title');
    assert.match(app, /Nothing is saved until the last screen/);
  });
  test('the Add AI system button is above the guidance and charts; the asset page offers Set owner for several; the risk register points at suggested risks', () => {
    const ai = html.slice(html.indexOf('id="v-aisystems"'));
    assert.ok(ai.indexOf('App.toggleAddAiSystem') < ai.indexOf('id="aiKpiRow"'), 'Add AI system comes first');
    assert.match(app, /assets have no owner\. ISO 27001 A\.5\.9 needs one for each[\s\S]{0,200}App\.bulkAssetOwner/);
    assert.match(html, /id="riskSuggestedWrap"/);
    assert.match(app, /Review suggested risks/);
  });
  test('the Statement of Applicability approval box says to decide exclusions first, only while suggestions are open and nothing is approved', () => {
    assert.match(app, /exclOpen = exclusionSuggestionsNow\(\)\.length[\s\S]{0,200}if \(exclOpen\) h \+= '<p class="reg-next"[^']*>Decide exclusions first, then approve\.<\/p>'/);
    assert.match(app, /fw === 'iso27001' && !READONLY && !st\.current/);
  });
  test('the legal register has a hideable starting-set button and a next-step line', () => {
    assert.match(html, /id="legalSeedBtn"/);
    assert.match(html, /id="legalNext"/);
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let srv = null, browser = null;
if (!skipReason) {
  srv = await startStaticServer();
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); } catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });

describe('in the browser, on an empty tenant', { skip: skipReason || false, timeout: 120000 }, () => {
  test('after the Australian starting set is added the button steps aside and the next step is one line', async () => {
    const robot = await openRobotWindows(browser, srv.baseUrl, { count: 1 });
    const [p] = robot.pages;
    await robot.open(p);
    await p.waitForSelector('#modalBox.open', { timeout: 20000 }).catch(() => {});
    await p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
    await p.evaluate(() => window.App.go('legal'));
    const btn = p.locator('#legalSeedBtn');
    await btn.waitFor({ state: 'visible', timeout: 20000 });
    assert.equal(await p.locator('#legalNext').isVisible(), false, 'no next-step line while the register is empty');
    await btn.click();
    await p.locator('#modalBox.open button', { hasText: /^Add/ }).last().click();
    await p.waitForFunction(() => document.getElementById('legalSeedBtn').style.display === 'none', null, { timeout: 20000 });
    const line = await p.locator('#legalNext').innerText();
    assert.match(line, /^Next: choose Edit on each requirement/);
    await p.waitForFunction(() => /10\s*\n?\s*Without an owner/.test(document.getElementById('legalKpiRow').innerText), null, { timeout: 8000 }).catch(() => {});
    const tiles = await p.locator('#legalKpiRow').innerText();
    assert.match(tiles, /10\s*\n\s*Without an owner/, 'the owner tile agrees with the tidy line (10, not 1)');
    assert.match(await p.locator('#legalTidy').innerText(), /10 requirements without an owner/);
    assert.deepEqual(p._errors, []);
    await robot.close();
  });
  test('the first questionnaire screen says how many screens follow', async () => {
    const robot = await openRobotWindows(browser, srv.baseUrl, { count: 1 });
    const [p] = robot.pages;
    await robot.open(p);
    await p.waitForTimeout(1500);
    await p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
    await p.evaluate(() => { setTimeout(() => window.App.orgProfileWizard(), 0); });
    await p.waitForSelector('#modalBox.open', { timeout: 20000 });
    const text = await p.locator('#modalBox.open').innerText();
    assert.match(text, /Checkpoint then drafts the next 4 screens/);
    assert.ok(!/Ten plain-English/.test(text));
    await robot.close();
  });
  test('the risk register tells a new client where the suggested risks are, and the button opens them', async () => {
    const robot = await openRobotWindows(browser, srv.baseUrl, { count: 1 });
    const [p] = robot.pages;
    await robot.open(p);
    await p.waitForSelector('#modalBox.open', { timeout: 20000 }).catch(() => {});
    await p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
    await p.evaluate(() => { setTimeout(() => window.App.orgProfileWizard(), 0); });
    const box = p.locator('#modalBox.open');
    await box.waitFor({ timeout: 20000 });
    for (let i = 0; i < 4; i++) { const sel = box.locator('select').nth(i); await sel.selectOption({ index: Math.min(2, (await sel.locator('option').count()) - 1) }); }
    for (let i = 0; i < 6 && (await box.count()); i++) {
      await box.locator('button', { hasText: /^(Next|Save)/ }).last().click();
      await p.waitForTimeout(600);
      const ins = box.locator('textarea, input[type=text], input:not([type])');
      for (let k = 0, n = await ins.count().catch(() => 0); k < n; k++) if (!(await ins.nth(k).inputValue())) await ins.nth(k).fill('Harbour Dental').catch(() => {});
    }
    await p.waitForTimeout(1200);
    /* The first posture scan rebuilds the proposals; the suggestions from the answers must survive it. */
    await p.evaluate(() => { window.App.go('scan'); window.App.runScan(); });
    await p.waitForFunction(() => /Scan complete/.test((document.getElementById('gCap') || {}).textContent || ''), null, { timeout: 60000 });
    await p.waitForTimeout(800);
    await p.evaluate(() => window.App.go('risks'));
    const card = p.locator('#riskSuggestedWrap');
    await card.locator('button').waitFor({ timeout: 15000 });
    assert.match(await card.innerText(), /suggested risks? (is|are) waiting for you to approve/);
    await card.locator('button').click();
    await p.waitForFunction(() => document.querySelector('.view.on h1').innerText === 'Posture scan', null, { timeout: 15000 });
    assert.ok(await p.locator('#proposedWrap button', { hasText: /^Approve/ }).first().isVisible());
    assert.deepEqual(p._errors, []);
    await robot.close();
  });
});
