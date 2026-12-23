// The "Getting ... to 100%" panel and the tiles under it must count the same rows (1.302.0).
// Before, the panel counted every applicable control in the framework, including rows the
// register hides (an Essential Eight level above the target, a DISP level above the target),
// while the tiles counted only the visible ones, so the two contradicted each other.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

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

const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');

describe('the Getting to 100% panel counts what the tiles count', () => {
  test('the plan and the panel use only the rows the register shows', () => {
    assert.match(app, /annexAPlan\(\(S\.controls \|\| \[\]\)\.filter\(function \(c\) \{ return c\.fw !== fw \|\| isControlVisible\(c\); \}\)/);
    assert.match(app, /var app = frameworkAppRows\(fw\);\n    var isIso = /);
  });
  test('Essential Eight with a target of level 1: the panel total equals the tile total', { skip: skipReason || false }, async () => {
    const page = await browser.newPage();
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__S && window.__S().settings && window.__S().controls);
    const r = await page.evaluate(async () => {
      const S = window.__S();
      S.entitlements = { iso27001: true, essential8: true };
      S.settings.e8TargetLevel = 'ML1';
      App.goSoaFw('essential8');
      await new Promise((x) => setTimeout(x, 600));
      const panel = (document.getElementById('soaAnnexPlan') || {}).textContent || '';
      const tiles = (document.getElementById('soaKpiRow') || {}).textContent || '';
      const all = S.controls.filter((c) => c.fw === 'essential8' && c.app).length;
      return { panel, tiles, all };
    });
    await page.close();
    const p = /(\d+) of (\d+) applicable controls Implemented/.exec(r.panel);
    const t = /of (\d+) applicable controls/.exec(r.tiles);
    assert.ok(p && t, 'panel and tiles both show a total: ' + r.panel.slice(0, 120) + ' / ' + r.tiles.slice(0, 120));
    assert.equal(p[2], t[1]);
    assert.ok(Number(p[2]) < r.all, 'hidden levels are not counted');
  });
});

describe('a failed or interrupted scan does not leave the checks list as loading blocks (1.302.0)', () => {
  test('a failed Graph scan puts the last results back', () => {
    assert.match(app, /document\.getElementById\('gCap'\)\.textContent = 'Scan failed'; _scanBusy = false;\n\s+\/\* Put the last results back[^\n]*\n\s+try \{ renderScanChecks\(false\)/);
  });
  test('the register and clause steps after the Graph read cannot stop the list from drawing', () => {
    assert.match(app, /try \{\n\s+applyTrainingCheckResult\(\);[\s\S]*?runClauseAutomation\(\);\n\s+\} catch \(eReg\) \{ warn\(eReg\); \}\n\n\s+renderScanChecks\(false\);/);
  });
});
