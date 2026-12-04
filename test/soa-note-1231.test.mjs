// SoA note for an included control (1.231.0): the "Why included" line
// in the control panel can now be written there, not only by importing
// a SoA CSV. Also: a GitHub or AWS check marked "Covered another way?"
// no longer says "Microsoft".
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import CheckpointLib from '../public/checkpoint/lib.js';

const { tidySoaNote, checkSignalSource, dispositionHeadline, soaInclusionReasons, SOA_NOTE_HELP } = CheckpointLib;
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');

describe('SoA note logic', () => {
  test('tidySoaNote trims, folds line breaks into one SoA cell and caps length', () => {
    assert.equal(tidySoaNote('  Gate covers the web frontends.  '), 'Gate covers the web frontends.');
    assert.equal(tidySoaNote('First line\r\n\n  second line '), 'First line; second line');
    assert.equal(tidySoaNote(''), '');
    assert.equal(tidySoaNote(null), '');
    assert.equal(tidySoaNote('x'.repeat(1500)).length, 1000);
  });
  test('the note leads the justification for inclusion, ahead of derived reasons', () => {
    const ctx = { risks: [{ id: 'R-1', status: 'Open', controls: ['A.8.29'] }] };
    const r = soaInclusionReasons({ id: 'A.8.29', app: true, incl: 'APIs not yet scanned dynamically' }, ctx);
    assert.equal(r[0], 'Recorded: APIs not yet scanned dynamically');
    assert.match(r[1], /^Risk treatment: R-1/);
  });
  test('the help text says where it prints and that the SoA is approved again', () => {
    assert.match(SOA_NOTE_HELP, /Statement of Applicability/);
    assert.match(SOA_NOTE_HELP, /approved again/);
  });
  test('a SoA note change counts as a scope change in the ISMS change log', () => {
    const lib = readFileSync(new URL('../public/checkpoint/lib.js', import.meta.url), 'utf8');
    assert.match(lib, /Exclusion justification changed\|Inclusion justification changed\)\$\//);
  });
});

describe('Covered another way? wording', () => {
  test('signal source follows the collector the check needs', () => {
    assert.equal(checkSignalSource({ id: 'gh-code-scanning', requiresCapability: 'github' }), 'GitHub');
    assert.equal(checkSignalSource({ id: 'aws-x', requiresCapability: 'aws' }), 'AWS');
    assert.equal(checkSignalSource({ id: 'mfa' }), 'Microsoft 365');
    assert.equal(checkSignalSource({ id: 'intune-x', requiresCapability: 'intune' }), 'Microsoft 365');
    assert.equal(checkSignalSource(null), 'Microsoft 365');
  });
  test('the headline names the tool, and never says Microsoft for a GitHub check', () => {
    assert.equal(dispositionHeadline({ disposition: 'alternative', tool: 'Semgrep' }, 'GitHub'), 'Covered by Semgrep');
    assert.equal(dispositionHeadline({ disposition: 'alternative', tool: '' }, 'GitHub'), 'Covered outside GitHub');
    assert.equal(dispositionHeadline({ disposition: 'notApplicable' }, 'GitHub'), 'Recorded as not applicable');
    assert.equal(dispositionHeadline(null, 'GitHub'), '');
  });
  test('the dialog and the check row use the source, not a fixed "Microsoft"', () => {
    assert.doesNotMatch(app, /Covered outside Microsoft 365'/);
    assert.doesNotMatch(app, /'Checkpoint scores this check from Microsoft signal/);
    assert.doesNotMatch(app, /scored from Microsoft signal again/);
  });
  test('setControlInclusionNote is a mutating action', () => {
    assert.match(app, /'setControlJustification', 'setControlInclusionNote',/);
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
    // resolves outside it and is refused (CodeQL path finding).
    const root = resolve(PUBLIC_DIR);
    let filePath = resolve(root, '.' + decodeURIComponent(req.url.split('?')[0]));
    if (filePath !== root && !filePath.startsWith(root + sep)) { res.writeHead(403); res.end(); return; }
    let st = await stat(filePath).catch(() => null);
    if (st && st.isDirectory()) { filePath = join(filePath, 'index.html'); st = await stat(filePath).catch(() => null); }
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

describe('in the browser', { skip: skipReason || false }, () => {
  test('add, show and clear a SoA note from the control panel', async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.evaluate(() => window.App.go('soa'));
    // A.8.15 is in scope in the demo tenant.
    await page.evaluate(() => window.App.openControlGuidance('iso27001|A.8.15'));
    const drawer = page.locator('#drawer');
    await drawer.locator('button[data-action="App.setControlInclusionNote"]').click();
    await page.waitForSelector('#modalBox textarea');
    await page.fill('#modalBox textarea', 'The release scan holds production for the web frontends.\nAPIs are in the risk treatment plan.');
    await page.locator('#modalBox').getByRole('button', { name: 'Save', exact: true }).click();
    await page.waitForFunction(() => /Recorded: The release scan holds production for the web frontends\.; APIs are in the risk treatment plan\./.test(document.getElementById('drawer').innerText));
    assert.match(await drawer.locator('button[data-action="App.setControlInclusionNote"]').innerText(), /Edit SoA note/);
    // Clear it again.
    await drawer.locator('button[data-action="App.setControlInclusionNote"]').click();
    await page.waitForSelector('#modalBox textarea');
    await page.fill('#modalBox textarea', '');
    await page.locator('#modalBox').getByRole('button', { name: 'Save', exact: true }).click();
    await page.waitForFunction(() => !/Recorded: The release scan/.test(document.getElementById('drawer').innerText));
    assert.match(await drawer.locator('button[data-action="App.setControlInclusionNote"]').innerText(), /Add SoA note/);
    assert.deepEqual(errors, []);
    await page.close();
  });
});
