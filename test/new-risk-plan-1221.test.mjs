// Checkpoint 1.221.0: the New risk form always produces a treatment plan.
// Before this a hand-entered risk saved with no treatment actions even
// when its decision was Treat, and with no controls, so it reached
// neither the Actions register nor the SoA until someone edited it.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import Lib from '../public/checkpoint/lib.js';

const html = readFileSync(new URL('../public/checkpoint/index.html', import.meta.url), 'utf8');

describe('newRiskPlan', () => {
  test('Treat, Transfer and Terminate each need at least one action', () => {
    for (const treat of ['Treat', 'Transfer', 'Terminate']) {
      const p = Lib.newRiskPlan({ treat, actions: '  \n ' });
      assert.equal(p.error, Lib.NEW_RISK_ACTION_NEEDED[treat], treat);
    }
    assert.match(Lib.newRiskPlan({}).error, /treatment action/, 'no decision reads as Treat');
  });
  test('Tolerate needs no action: the acceptance is its record', () => {
    assert.deepEqual(Lib.newRiskPlan({ treat: 'Tolerate' }), { controls: [], actions: [], target: null });
  });
  test('one control is inherited by every action', () => {
    const p = Lib.newRiskPlan({ treat: 'Treat', controls: ' A.8.13 ', actions: 'Run a restore test\nRecord retention' });
    assert.deepEqual(p.controls, ['A.8.13']);
    assert.deepEqual(p.actions, [{ title: 'Run a restore test', control: 'A.8.13' }, { title: 'Record retention', control: 'A.8.13' }]);
  });
  test('an action can name its own control, which joins the risk’s controls', () => {
    const p = Lib.newRiskPlan({ treat: 'Treat', controls: 'A.8.13, A.5.30', actions: 'A.5.29: Write the continuity plan\nRun a restore test\nA.8.13 - Check backups daily' });
    assert.deepEqual(p.actions, [
      { title: 'Write the continuity plan', control: 'A.5.29' },
      { title: 'Run a restore test', control: '' },
      { title: 'Check backups daily', control: 'A.8.13' }
    ]);
    assert.deepEqual(p.controls, ['A.8.13', 'A.5.30', 'A.5.29']);
  });
  test('ordinary text with a colon is not mistaken for a control', () => {
    const p = Lib.newRiskPlan({ treat: 'Treat', actions: 'Note: ask the IT provider' });
    assert.deepEqual(p.actions, [{ title: 'Note: ask the IT provider', control: '' }]);
  });
  test('target: both or neither, and never above the rating before treatment', () => {
    assert.match(Lib.newRiskPlan({ treat: 'Tolerate', L: 3, I: 3, tgtL: '2' }).error, /both/);
    assert.match(Lib.newRiskPlan({ treat: 'Tolerate', L: 2, I: 2, tgtL: '3', tgtI: '2' }).error, /not be higher/);
    assert.deepEqual(Lib.newRiskPlan({ treat: 'Tolerate', L: '4', I: '4', tgtL: '2', tgtI: '3' }).target, { L: 2, I: 3 });
    assert.equal(Lib.newRiskPlan({ treat: 'Tolerate', L: 4, I: 4, tgtL: '', tgtI: '' }).target, null);
  });
});

describe('the risk library', () => {
  const keys = (o) => Lib.riskLibrary(o).map((b) => b.key);
  test('privacy, AI and government risks only show for those frameworks', () => {
    const base = keys({ frameworks: ['iso27001'] });
    assert.ok(!base.some((k) => /^biz-(privacy-|ai-|gov-)/.test(k)), base.join());
    assert.ok(keys({ frameworks: ['iso27001', 'privacyact'] }).includes('biz-privacy-overseas'));
    assert.ok(keys({ frameworks: ['iso27701'] }).includes('biz-privacy-rights'));
    assert.ok(keys({ frameworks: ['iso42001'] }).includes('biz-ai-agent'));
    assert.ok(keys({ frameworks: ['is18'] }).includes('biz-gov-info'));
  });
  test('the premises risk is hidden only when the client has no premises', () => {
    assert.ok(keys({ frameworks: ['iso27001'] }).includes('biz-premises'), 'no answer: shown');
    assert.ok(!keys({ frameworks: ['iso27001'], profile: { orgPremises: 'none' } }).includes('biz-premises'));
    assert.ok(!keys({ frameworks: ['iso27001'], profile: { orgWorkModel: 'remote' } }).includes('biz-premises'));
    assert.ok(keys({ frameworks: ['iso27001'], profile: { orgPremises: 'office' } }).includes('biz-premises'));
  });
  test('a risk already open in the register leaves the library; a closed one comes back', () => {
    assert.ok(!keys({ frameworks: ['iso27001'], risks: [{ tpl: 'biz-insider', status: 'Open' }] }).includes('biz-insider'));
    assert.ok(keys({ frameworks: ['iso27001'], risks: [{ tpl: 'biz-insider', status: 'Closed' }] }).includes('biz-insider'));
  });
  test('a library draft fills the form and its actions keep their controls through newRiskPlan', () => {
    const d = Lib.libraryRiskDraft('biz-supplier-outage');
    assert.equal(d.cat, 'Suppliers');
    const p = Lib.newRiskPlan({ treat: 'Treat', controls: d.controls, actions: d.actions });
    assert.deepEqual(p.actions.map((a) => a.control), ['A.5.30', 'A.5.23']);
    assert.deepEqual(p.controls, ['A.5.30', 'A.5.23', 'A.5.20']);
    assert.equal(Lib.libraryRiskDraft('nope'), null);
  });
  test('the ransomware wording is in the attack risk', () => {
    assert.match(Lib.businessRiskDef('biz-attack-undetected').title, /ransomware/);
  });
});

describe('registerSizeNote', () => {
  const n = (k, st = 'Open') => Array.from({ length: k }, (_, i) => ({ id: 'R' + i, status: st }));
  test('quiet between 10 and 20, and for an empty register', () => {
    for (const k of [0, 10, 15, 20]) assert.equal(Lib.registerSizeNote(n(k)), null, String(k));
  });
  test('too many suggests grouping; too few points to the library', () => {
    assert.equal(Lib.registerSizeNote(n(21)).kind, 'many');
    assert.match(Lib.registerSizeNote(n(21)).text, /group/);
    assert.equal(Lib.registerSizeNote(n(1)).text.indexOf('1 open risk.'), 0);
    assert.equal(Lib.registerSizeNote(n(9)).kind, 'few');
  });
  test('closed risks and opportunities do not count', () => {
    assert.equal(Lib.registerSizeNote(n(25, 'Closed').concat(n(12))), null);
    assert.equal(Lib.registerSizeNote(n(12).concat(Array.from({ length: 10 }, () => ({ status: 'Open', type: 'Opportunity' })))), null);
  });
});

describe('riskPlanGaps', () => {
  const acts = [{ id: 'A1', risk: 'R-1', status: 'Open' }, { id: 'A2', risk: 'R-2', status: 'Cancelled' }];
  test('a complete plan has no gaps', () => {
    assert.deepEqual(Lib.riskPlanGaps({ id: 'R-1', status: 'Open', treat: 'Treat', owner: 'Sam', controls: ['A.8.13'], actions: ['A1'] }, acts), []);
  });
  test('treated with only a cancelled action, no owner and no controls', () => {
    assert.deepEqual(Lib.riskPlanGaps({ id: 'R-2', status: 'Open', treat: 'Transfer', owner: 'Unassigned', actions: ['A2'] }, acts), ['an owner', 'a treatment action', 'linked controls']);
  });
  test('tolerated needs the owner’s acceptance, not an action', () => {
    assert.deepEqual(Lib.riskPlanGaps({ id: 'R-3', status: 'Open', treat: 'Tolerate', owner: 'Sam', controls: ['A.5.1'] }, acts), ['the owner’s acceptance']);
    assert.deepEqual(Lib.riskPlanGaps({ id: 'R-3', status: 'Open', treat: 'Tolerate', owner: 'Sam', controls: ['A.5.1'], acceptedBy: 'Sam' }, acts), []);
  });
  test('closed risks and opportunities owe nothing', () => {
    assert.deepEqual(Lib.riskPlanGaps({ status: 'Closed' }, []), []);
    assert.deepEqual(Lib.riskPlanGaps({ status: 'Open', type: 'Opportunity' }, []), []);
  });
});

describe('incidentRiskKey (1.221.0)', () => {
  test('premises, insiders and supplier outages go to their own risks; devices stay with the device risk', () => {
    assert.equal(Lib.incidentRiskKey({ category: 'Physical', title: 'Office broken into overnight' }), 'biz-premises');
    assert.equal(Lib.incidentRiskKey({ category: 'Security', title: 'Fire alarm, server cupboard flooded' }), 'biz-premises');
    assert.equal(Lib.incidentRiskKey({ category: 'Physical', title: 'Laptop stolen from a car' }), 'biz-device');
    assert.equal(Lib.incidentRiskKey({ category: 'Security', title: 'Disgruntled employee deleted the project folder' }), 'biz-insider');
    assert.equal(Lib.incidentRiskKey({ category: 'Third party', title: 'Payroll provider outage for two days' }), 'biz-supplier-outage');
    assert.equal(Lib.incidentRiskKey({ category: 'Third party', title: 'Supplier breach' }), 'biz-third-party');
  });
});

describe('markup', () => {
  test('the form has controls, a target and a place for the plan error', () => {
    const s = html.indexOf('id="addRiskPanel"'), e = html.indexOf('App.addManualRisk', s);
    for (const id of ['nrLibrary', 'nrControls', 'nrTgtL', 'nrTgtI', 'nrPlanError']) {
      const at = html.indexOf('id="' + id + '"');
      assert.ok(at > s && at < e, id);
    }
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

describe('in the demo', { skip: skipReason || false }, () => {
  test('a treated risk needs an action; actions land in the Actions register with their control; Tolerate opens acceptance', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1&view=risks', { waitUntil: 'networkidle' });
    await page.evaluate(() => App.toggleAddRisk());
    await page.fill('#nrTitle', 'Finance files cannot be restored after ransomware');
    await page.check('#nrCiaA'); // 1.308.4: Add risk asks once when none of C / I / A is ticked (see risk-cia-1308)
    await page.click('[data-action="App.addManualRisk"]');
    await page.waitForFunction(() => /treatment action/.test(document.getElementById('nrPlanError').textContent));
    assert.equal(await page.locator('#addRiskPanel').isVisible(), true, 'the form stays open');

    await page.fill('#nrControls', 'A.8.13');
    await page.fill('#nrActions', 'Run and record a restore test\nA.5.29: Write the continuity plan');
    await page.selectOption('#nrLikelihood', '4');
    await page.selectOption('#nrImpact', '4');
    await page.selectOption('#nrTgtL', '2');
    await page.selectOption('#nrTgtI', '3');
    await page.click('[data-action="App.addManualRisk"]');
    await page.waitForFunction(() => document.getElementById('addRiskPanel').style.display === 'none');
    await page.waitForFunction(() => [...document.querySelectorAll('#riskRows tr')].some((tr) => /Finance files cannot be restored/.test(tr.textContent)));

    // The actions are in the Actions register, linked to the risk and its controls.
    await page.evaluate(() => App.go('actions'));
    await page.waitForFunction(() => /Write the continuity plan/.test(document.getElementById('v-actions').textContent));
    const actText = await page.evaluate(() => document.getElementById('v-actions').textContent);
    assert.match(actText, /Run and record a restore test/);
    assert.match(actText, /A\.5\.29/);

    // Plan status shows in the register's treatment column.
    await page.evaluate(() => App.go('risks'));
    const row = page.locator('#riskRows tr', { hasText: 'Finance files cannot be restored' });
    await row.locator('.plan-gap, .plan-ok').first().waitFor();
    assert.match(await row.textContent(), /Plan (complete|needs)/);
    assert.ok(await page.locator('#riskRows .plan-gap, #riskRows .plan-ok').count() > 1, 'every open risk shows its plan status');

    // Start from the library: the form fills in, and the saved risk leaves the picker.
    await page.evaluate(() => App.toggleAddRisk());
    const opts = await page.locator('#nrLibrary option').allTextContents();
    assert.ok(opts.some((o) => /deliberately takes, leaks or damages/.test(o)), 'the insider risk is offered');
    await page.selectOption('#nrLibrary', 'biz-insider');
    assert.match(await page.inputValue('#nrTitle'), /deliberately takes/);
    assert.match(await page.inputValue('#nrActions'), /^A\.6\.1: /);
    assert.equal(await page.inputValue('#nrControls'), 'A.6.1, A.6.4, A.8.12');
    await page.click('[data-action="App.addManualRisk"]');
    await page.waitForFunction(() => document.getElementById('addRiskPanel').style.display === 'none');
    await page.evaluate(() => App.toggleAddRisk());
    const after = await page.locator('#nrLibrary option').allTextContents();
    assert.ok(!after.some((o) => /deliberately takes, leaks or damages/.test(o)), 'gone from the picker once in the register');
    await page.evaluate(() => App.toggleAddRisk());

    // Tolerate with no actions opens the owner's acceptance straight away.
    await page.evaluate(() => App.go('risks'));
    await page.evaluate(() => App.toggleAddRisk());
    await page.fill('#nrTitle', 'Minor website outage during the provider’s maintenance window');
    await page.selectOption('#nrTreatment', 'Tolerate');
    await page.check('#nrCiaA');
    await page.click('[data-action="App.addManualRisk"]');
    await page.locator('#modalBox', { hasText: /accept/i }).waitFor({ state: 'visible' });
    assert.deepEqual(errors, []);
    await ctx.close();
  });
});
