// Checkpoint 1.296.0 (ISO 42001 only): controls beyond Annex A on the SoA, a named reporting channel,
// plain-English openings on two documents, and the exported SoA for included and excluded controls.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
global.window = global.window || {};
window.CHECKPOINT_CONFIG = window.CHECKPOINT_CONFIG || { scopesProvision: [] };
require('../public/checkpoint/store.js');
require('../public/checkpoint/templates.js');
const L = require('../public/checkpoint/lib.js');
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
const doc = (id) => window.POLICY_TEMPLATES.find((t) => t.id === id);

describe('the reporting channel is named', () => {
  test('a questionnaire answer feeds the concerns procedure and shows as to be completed when empty', () => {
    const f = window.ORG_PROFILE_FIELDS ? window.ORG_PROFILE_FIELDS.find((x) => x.key === 'orgAiConcernsChannel') : null;
    const src = readFileSync(new URL('../public/checkpoint/templates.js', import.meta.url), 'utf8');
    assert.match(src, /key: 'orgAiConcernsChannel', token: 'aiConcernsChannel'/);
    assert.match(src, /The channel is: \{\{aiConcernsChannel\}\}/);
    assert.ok(window.CHECKPOINT_DEFAULT_SETTINGS === undefined || f === null || f.aims === true);
    assert.match(readFileSync(new URL('../public/checkpoint/store.js', import.meta.url), 'utf8'), /orgAiConcernsChannel: ''/);
    assert.match(app, /map\.orgAiConcernsChannel = step6\.aiConcernsChannel;/);
  });
});

describe('plain-English openings', () => {
  test('the risk framework and objectives documents explain why they matter, with examples', () => {
    ['ai-risk-framework', 'ai-objectives-metrics'].forEach((id) => {
      assert.ok(doc(id).whyItMatters.length > 200, id);
      assert.equal(doc(id).inPractice.length, 3, id);
      assert.ok(!/\b(annual|annually|quarterly|monthly|every \d+)\b/i.test(doc(id).whyItMatters + doc(id).inPractice.join(' ')), id);
    });
  });
});

describe('controls beyond Annex A', () => {
  const base = { fw: 'iso42001', scopeStatement: 'x', md: [], risks: [], soa: {}, audits: [], reviews: [], aiSystems: [], docs: [] };
  const row = (r) => r.checks.find((c) => c.label === 'Controls beyond Annex A considered');
  test('an advice row on the ISO 42001 gate that never blocks, and not on any other gate', () => {
    const none = L.certificationBookingReadiness(Object.assign({ additionalControls: '' }, base), '2026-12-23');
    assert.equal(row(none).ok, false);
    assert.equal(row(none).blocking, false);
    assert.ok(!none.stage1.missing.some((m) => /beyond Annex A/.test(m)));
    assert.equal(row(L.certificationBookingReadiness(Object.assign({ additionalControls: 'None needed: Annex A covers the AI risks we treat.' }, base), '2026-12-23')).ok, true);
    assert.equal(row(L.certificationBookingReadiness(Object.assign({}, base, { fw: 'iso27001' }), '2026-12-23')), undefined);
  });
  test('the app wires the card, the action and the report section for ISO 42001 only', () => {
    assert.match(app, /function renderAiAdditionalControls\(fw\) \{[\s\S]*if \(fw !== 'iso42001'\) \{ el\.innerHTML = ''; return; \}/);
    assert.match(app, /'setAiAdditionalControls', 'setupSecurityReview'/);
    assert.match(app, /activeFw === 'iso42001' \? \[\{ heading: 'Controls beyond Annex A'/);
  });
  test('a client without ISO 27001 does not read about the 93 ISO 27001 controls on its own SoA', () => {
    assert.match(app, /!S\.entitlements\.iso27001\) \{\s*g = Object\.assign\(\{\}, g, \{ what: v === 'soa'/);
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
const PUBLIC_DIR = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
let server = null, baseUrl = '', browser = null;
if (!skipReason) {
  server = createServer(async (req, res) => {
    let filePath = resolve(PUBLIC_DIR, '.' + sep + decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, ''));
    if (filePath !== resolve(PUBLIC_DIR) && !filePath.startsWith(resolve(PUBLIC_DIR) + sep)) { res.writeHead(403); res.end(); return; }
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

describe('the ISO 42001 SoA, in the browser and as exported', { skip: skipReason || false }, () => {
  test('record extras, exclude a control with a reason, then check the CSV and the report', async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    const confirm = () => page.click('#modalBox .m-btns .btn:not(.ghost)');
    await page.evaluate(() => { window.App.go('soa'); window.App.setSoaFw('iso42001'); });
    await page.waitForTimeout(400);
    assert.match(await page.locator('#soaAiExtras').innerText(), /Controls beyond Annex A[\s\S]*Not recorded yet/);
    await page.evaluate(() => { window.App.setAiAdditionalControls(); });
    await page.waitForSelector('#modalBox.open');
    await page.fill('#modalBox textarea', 'Quarterly review of AI tool terms: treats the risk of a supplier changing how it uses our inputs.');
    await confirm();
    await page.waitForTimeout(400);
    assert.match(await page.locator('#soaAiExtras').innerText(), /Quarterly review of AI tool terms/);
    // Exclude a control: the dialog asks for a reason and refuses a thin one.
    await page.evaluate(() => { window.App.toggleApp('iso42001|AI.10.4'); });
    await page.waitForSelector('#modalBox.open');
    await page.fill('#modalBox textarea', 'x');
    await confirm();
    await page.waitForTimeout(300);
    assert.match(await page.locator('#modalBox').innerText(), /Give the reason an auditor will read/);
    await page.fill('#modalBox textarea', 'We supply no AI to customers and no AI touches work done for them.');
    await confirm();
    await page.waitForTimeout(400);
    // The exported register: the excluded row carries its reason; an included row names the right standard.
    const [dl] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => window.App.exportCsv('controls'))]);
    const csv = readFileSync(await dl.path(), 'utf8');
    const lines = csv.split('\n');
    const excluded = lines.find((l) => /^ISO 42001,AI\.10\.4,/.test(l));
    assert.match(excluded, /,No,N\/A,/);
    assert.match(excluded, /We supply no AI to customers/);
    const included = lines.find((l) => /^ISO 42001,AI\.2\.2,/.test(l));
    assert.match(included, /,Yes,/);
    assert.ok(!/ISO\/IEC 27002/.test(included), 'an ISO 42001 control must not cite ISO/IEC 27002');
    // The printed report.
    const popup = context.waitForEvent('page');
    await page.evaluate(() => window.App.report('soa'));
    const rep = await popup; await rep.waitForLoadState(); await rep.waitForTimeout(400);
    let text = '';
    for (const f of rep.frames()) text += await f.evaluate(() => document.body ? document.body.innerText : '');
    assert.match(text, /Exclusion justification: We supply no AI to customers/);
    assert.match(text, /Controls beyond Annex A[\s\S]*Quarterly review of AI tool terms/);
    assert.match(text, /EU AI Act references point to related work only/);
    assert.deepEqual(errors, []);
    await context.close();
  });
});
