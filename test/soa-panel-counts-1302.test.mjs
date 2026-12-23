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
    if (filePath.endsWith('/checkpoint/app.js')) body = Buffer.from(String(body).replace('  function orgProfileValue(key) {', '  window.__S = function () { return S; }; window.__restore = function () { return restoreFullControlTitles(); }; window.__vis = function (fw) { return frameworkVisibleRows(fw); }; window.__appRows = function (fw) { return frameworkAppRows(fw); };\n  function orgProfileValue(key) {'));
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

describe('ISM controls ASD withdrew (1.302.0)', () => {
  test('a withdrawn row is out of every count and hidden unless it holds something a person recorded, and keeps its evidence', { skip: skipReason || false }, async () => {
    const page = await browser.newPage();
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__S && window.__S().settings && window.__S().controls);
    const r = await page.evaluate(() => {
      const S = window.__S();
      S.entitlements = { iso27001: true, dispirap: true };
      S.settings.dispIrapIsm = 'protected';
      window.DISP_ISM_CONTROLS.push({ code: 'DISP-ISM-9001', ism: 'ISM-9001', t: 'Withdrawn, nothing recorded', withdrawn: true }, { code: 'DISP-ISM-9002', ism: 'ISM-9002', t: 'Withdrawn, has evidence', withdrawn: true }, { code: 'DISP-ISM-9003', ism: 'ISM-9003', t: 'Live control', cat: 'roles' });
      const base = { fw: 'dispirap', app: true, st: 'Not started', own: '', map: '', just: '', verified: '', evidenceUrl: '', verifiedBy: '' };
      S.controls.push(Object.assign({}, base, { id: 'DISP-ISM-9001', t: 'Withdrawn, nothing recorded' }), Object.assign({}, base, { id: 'DISP-ISM-9002', t: 'Withdrawn, has evidence', evidenceUrl: 'https://example.com/e', st: 'In progress' }), Object.assign({}, base, { id: 'DISP-ISM-9003', t: 'Live control' }));
      window.__restore();
      const by = (id) => S.controls.find((c) => c.id === id);
      const vis = window.__vis('dispirap').map((c) => c.id), app = window.__appRows('dispirap').map((c) => c.id);
      return { vis, app, e: by('DISP-ISM-9002'), n: by('DISP-ISM-9001'), live: by('DISP-ISM-9003') };
    });
    await page.close();
    assert.ok(!r.vis.includes('DISP-ISM-9001'), 'withdrawn with nothing recorded is hidden');
    assert.ok(r.vis.includes('DISP-ISM-9002'), 'withdrawn with evidence still shows');
    assert.ok(!r.app.includes('DISP-ISM-9001') && !r.app.includes('DISP-ISM-9002'), 'neither is counted as applicable');
    assert.ok(r.app.includes('DISP-ISM-9003'), 'a live control still counts');
    assert.equal(r.e.evidenceUrl, 'https://example.com/e');
    assert.equal(r.e.st, 'In progress');
    assert.match(r.e.just, /Withdrawn from the ISM/);
  });
  test('the pack README tells an assessor why the counts differ', () => {
    assert.match(app, /left out of the annex, the controls matrix and the evidence index, and Checkpoint\\u2019s Statement of Applicability marks them withdrawn/);
  });
});

describe('other fixes from the real-tenant test (1.302.0)', () => {
  const Lib = (() => { global.window = global.window || {}; return null; })();
  test('the Posture scan page trend uses the same twelve scans and says since when, like the Dashboard', () => {
    assert.match(app, /var trendScans = \(S\.scans \|\| \[\]\)\.filter\(function \(x\) \{ return typeof x\.score === 'number'; \}\)\.slice\(-12\);/);
    assert.match(app, /' since ' \+ fmtDate\(trendScans\[0\]\.date\) \+ ', over ' \+ scores\.length \+ ' scans<\/span>'/);
  });
  test('a pass that only speaks to an ISO 27001 control in part never offers to lower a status a person confirmed', () => {
    assert.match(app, /var passedInPart = suggestedSt === 'Implemented' && !!\(window\.CHECK_CONTROLS_PARTIAL \|\| \{\}\)\[checkId\];/);
    // 1.303.2: the rule moved to CheckpointLib.scanMayOffer() so every framework shares it.
    assert.match(app, /scanMayOffer\(ctrl\.st, entry\.suggestedSt, entry\.allPassed\)\) return;\n\s+S\.iso27001Proposed\.push/);
  });
});

describe('Assets page labels say what each figure counts (1.302.0)', () => {
  test('the unclassified tile counts information and locations; the tidy-up counts every type; both are said', () => {
    const lib = readFileSync(new URL('../public/checkpoint/lib.js', import.meta.url), 'utf8');
    assert.match(lib, /unclassified: unclassified\.length, unclassifiedAll: unclassifiedAll\.length,/);
    assert.match(lib, /'1 asset with no classification', 'assets with no classification'/);
    assert.match(app, /sub: 'information and information locations, A\.5\.12'/);
  });
});

describe('the system security plan leaves withdrawn ISM controls out (1.302.0)', () => {
  test('withdrawn rows are neither applicable nor counted as not applicable', () => {
    assert.match(app, /var rows = S\.controls\.filter\(function \(c\) \{ return c\.fw === fw && defs\[c\.id\] && !defs\[c\.id\]\.withdrawn; \}\);/);
  });
});
