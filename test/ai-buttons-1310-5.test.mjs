// 1.310.5: the "Explain this", "AI insight" and "AI draft" buttons show only
// when the AI assistant is licensed AND set up. Before, a licensed tenant that
// had not set it up saw "AI assistant not configured, see AI-SETUP.md" (with
// a dark-blue link on the dark theme) after pressing Explain this. Same in
// live 1.281.1. Plain links with no class now use the theme's link colour.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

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
    let body = await readFile(filePath);
    if (filePath.endsWith('/checkpoint/app.js')) body = Buffer.from(String(body).replace('  function orgProfileValue(key) {', '  window.__S = function () { return S; };\n  function orgProfileValue(key) {'));
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'application/octet-stream' });
    res.end(body);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  baseUrl = 'http://127.0.0.1:' + server.address().port;
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

async function scanButtons(ai) {
  const page = await browser.newPage({ viewport: { width: 1300, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__S && window.__S() && window.__S().settings && window.__S().controls);
  await page.waitForTimeout(1500); await page.keyboard.press('Escape');
  await page.evaluate((ai) => {
    const S = window.__S();
    S.entitlements = Object.assign({}, S.entitlements, { ai: true });
    S.settings.aiEndpoint = ai ? 'https://example.openai.azure.com' : '';
    S.settings.aiDeployment = ai ? 'gpt' : '';
    S.settings.aiEnabled = ai ? 'true' : 'false';
    window.App.go('scan');
  }, ai);
  await page.waitForTimeout(1200);
  /* Open the first area, then its first check, as a person would. */
  await page.locator('#v-scan .check-area-toggle').first().click();
  await page.locator('#v-scan .check-area-body:not([hidden]) .chk-main').first().click();
  await page.waitForTimeout(400);
  const n = await page.locator('[data-action="App.explainCheck"]').count();
  const rows = await page.locator('#v-scan .check-row-group').count();
  assert.deepEqual(errors, []);
  await page.close();
  return { n, rows };
}

describe('AI buttons on the posture scan', { skip: skipReason || false }, () => {
  test('licensed but not set up: no Explain this button', async () => {
    const r = await scanButtons(false);
    assert.ok(r.rows > 0, 'the checks are on screen');
    assert.equal(r.n, 0);
  });
  test('licensed and set up: the Explain this buttons are there', async () => {
    const r = await scanButtons(true);
    assert.equal(r.n, 1, 'Explain this shows on the opened check');
  });
});

test('plain links take the theme link colour and the AI buttons use aiReady()', () => {
  const css = readFileSync(new URL('../public/checkpoint/styles.css', import.meta.url), 'utf8');
  assert.match(css, /:where\(a:not\(\[class\]\)\)\{color:var\(--gold-light\)/);
  const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
  assert.match(app, /riskAiDraftRow\.style\.display = aiReady\(\)/);
  assert.equal((app.match(/var aiOn = aiReady\(\);/g) || []).length, 2);
});
