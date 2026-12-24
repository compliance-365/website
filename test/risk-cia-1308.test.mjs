// Checkpoint 1.308.4: three ways a risk used to be created with no CIA.
//  - a risk raised from an AI impact assessment starts with a CIA for its area;
//  - Add risk asks once when none of C / I / A is ticked;
//  - the Risks CSV import accepts an optional CIA column, and a file
//    without it imports exactly as before.
// Existing risks are never touched by any of this.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import CheckpointLib from '../public/checkpoint/lib.js';

describe('aiImpactAreaCia()', () => {
  test('every impact area has a starting CIA of known letters (environment: none)', () => {
    for (const a of CheckpointLib.AI_IMPACT_AREAS) {
      assert.ok(Array.isArray(a.cia), a.key + ' declares cia');
      assert.ok(a.cia.every((x) => 'CIA'.includes(x)), a.key);
    }
    assert.deepEqual(CheckpointLib.aiImpactAreaCia('privacy'), ['C']);
    assert.deepEqual(CheckpointLib.aiImpactAreaCia('safety'), ['I', 'A']);
    assert.deepEqual(CheckpointLib.aiImpactAreaCia('environment'), []);
    assert.deepEqual(CheckpointLib.aiImpactAreaCia('nonsense'), []);
  });
  test('returns a copy, so a risk can never change the library', () => {
    const a = CheckpointLib.aiImpactAreaCia('safety'); a.push('C');
    assert.deepEqual(CheckpointLib.aiImpactAreaCia('safety'), ['I', 'A']);
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
const PUBLIC_DIR = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
let server = null, baseUrl = '', browser = null;
if (!skipReason) {
  server = createServer(async (req, res) => {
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

async function openDemo(view) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(baseUrl + '/checkpoint/index.html?demo=1&view=' + view, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('appShell')).display !== 'none');
  return { page, errors };
}
const registerCia = (page, title) => page.evaluate((t) => {
  const th = Array.from(document.querySelectorAll('#v-risks table th'));
  const idx = th.findIndex((h) => h.textContent.trim() === 'CIA');
  const tr = Array.from(document.querySelectorAll('#riskRows tr')).find((r) => r.textContent.includes(t));
  return tr ? tr.children[idx].textContent.trim() : null;
}, title);

describe('in the demo', { skip: skipReason || false }, () => {
  test('Add risk asks once when no CIA is ticked, then saves as it is on a second press', async () => {
    const { page, errors } = await openDemo('risks');
    await page.evaluate(() => App.toggleAddRisk());
    const title = 'A supplier outage stops us taking orders for a day';
    await page.fill('#nrTitle', title);
    await page.fill('#nrControls', 'A.5.30');
    await page.fill('#nrActions', 'Agree a manual fallback with the supplier');
    await page.click('[data-action="App.addManualRisk"]');
    await page.waitForFunction(() => /confidentiality, integrity or availability/.test(document.getElementById('nrPlanError').textContent));
    assert.equal(await page.locator('#addRiskPanel').isVisible(), true, 'the form stays open');
    assert.equal(await registerCia(page, title), null, 'nothing was saved by the first press');
    await page.click('[data-action="App.addManualRisk"]');
    await page.waitForFunction(() => document.getElementById('addRiskPanel').style.display === 'none');
    assert.equal(await registerCia(page, title), '—', 'saved with no CIA, shown as a dash');
    assert.deepEqual(errors, []);
    await page.close();
  });
  test('Add risk with a CIA ticked saves straight away', async () => {
    const { page, errors } = await openDemo('risks');
    await page.evaluate(() => App.toggleAddRisk());
    const title = 'Laptops are not encrypted at one site';
    await page.fill('#nrTitle', title);
    await page.fill('#nrControls', 'A.8.24');
    await page.fill('#nrActions', 'Encrypt the laptops');
    await page.check('#nrCiaC');
    await page.click('[data-action="App.addManualRisk"]');
    await page.waitForFunction(() => document.getElementById('addRiskPanel').style.display === 'none');
    assert.equal(await registerCia(page, title), 'C');
    assert.deepEqual(errors, []);
    await page.close();
  });
  test('a risk raised from an AI impact assessment starts with its area\u2019s CIA', async () => {
    const { page, errors } = await openDemo('aisystems');
    await page.evaluate(() => App.openAiSystem('AI-002'));
    await page.click('#drawer [data-action="App.openAiImpact"]');
    const area = await page.inputValue('#aiIa_area_1');
    assert.equal(area, 'fairness');
    await page.click('#drawer [data-action="App.aiIaRaiseRisk"][data-id="1"]');
    await page.waitForFunction(() => /In the risk register as R-/.test(document.getElementById('drawer').innerText));
    await page.evaluate(() => App.go('risks'));
    const got = await page.evaluate(() => {
      const th = Array.from(document.querySelectorAll('#v-risks table th'));
      const idx = th.findIndex((h) => h.textContent.trim() === 'CIA');
      const tr = Array.from(document.querySelectorAll('#riskRows tr')).find((r) => /AI impact assessment/.test(r.textContent));
      return tr ? tr.children[idx].textContent.trim() : null;
    });
    assert.equal(got, 'I', 'fairness starts as integrity');
    assert.deepEqual(errors, []);
    await page.close();
  });
  async function importRisks(page, csv) {
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.evaluate(() => { window.__imp = App.importCsv('risks'); })
    ]);
    await chooser.setFiles({ name: 'risks.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await page.locator('#modalBox button', { hasText: /^Import$/ }).click();
    await page.evaluate(() => window.__imp);
  }
  test('a CSV with a CIA column imports it, in any spelling', async () => {
    const { page, errors } = await openDemo('risks');
    await importRisks(page, 'Risk,Category,Likelihood,Impact,Owner,CIA\nImported one,Ops,3,3,Pat,"c, i"\nImported two,Ops,2,4,Pat,Availability\nImported three,Ops,2,2,Pat,\n');
    await page.waitForFunction(() => [...document.querySelectorAll('#riskRows tr')].some((tr) => /Imported three/.test(tr.textContent)));
    assert.equal(await registerCia(page, 'Imported one'), 'CI');
    assert.equal(await registerCia(page, 'Imported two'), 'A');
    assert.equal(await registerCia(page, 'Imported three'), '—');
    assert.deepEqual(errors, []);
    await page.close();
  });
  test('a CSV without a CIA column imports exactly as it did before', async () => {
    const { page, errors } = await openDemo('risks');
    await importRisks(page, 'Risk,Category,Likelihood,Impact,Owner\nOld style file,Ops,3,3,Pat\n');
    await page.waitForFunction(() => [...document.querySelectorAll('#riskRows tr')].some((tr) => /Old style file/.test(tr.textContent)));
    assert.equal(await registerCia(page, 'Old style file'), '—');
    assert.deepEqual(errors, []);
    await page.close();
  });
});
