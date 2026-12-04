// Checkpoint 1.228.0: a generated document shows it is out of date once
// the scope & context answers, objectives, exclusions or applicable
// statements it was built from change. Found live: an ISMS Scope
// Document generated on 9 Oct still said "[To be completed]" after the
// questionnaire was answered on 4 Dec, and nothing said so. Also a
// sweep of every screen with an older tenant's data, since the demo's
// own data is always current and could not show this kind of fault.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import Lib from '../public/checkpoint/lib.js';

const require = createRequire(import.meta.url);
global.window = global.window || {};
window.CHECKPOINT_CONFIG = window.CHECKPOINT_CONFIG || { scopesProvision: [] };
require('../public/checkpoint/store.js');
require('../public/checkpoint/templates.js');
const T = window.POLICY_TEMPLATES;
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
const store = readFileSync(new URL('../public/checkpoint/store.js', import.meta.url), 'utf8');

describe('what a document was built from', () => {
  test('the answer and register tokens a template uses, frequencies aside', () => {
    const scope = T.find((t) => t.id === 'isms-scope');
    const toks = Lib.inputTokensIn(scope);
    assert.ok(toks.includes('scopeStatement'));
    assert.ok(toks.every((t) => !/^(cadence|Interval):/.test(t)));
    assert.deepEqual(Lib.inputTokensIn('a {{register:objectives}} b {{legalName}} {{cadence:risk-review}} {{legalName}}'), ['register:objectives', 'legalName']);
  });
  test('fingerprints are short, stable and change with the text', () => {
    assert.equal(Lib.textFingerprint('abc'), Lib.textFingerprint('abc'));
    assert.notEqual(Lib.textFingerprint('abc'), Lib.textFingerprint('abd'));
    assert.match(Lib.textFingerprint(''), /^[0-9a-f]{8}$/);
  });
  test('recorded on the document in its own multi-line column, reconciled onto existing libraries', () => {
    assert.match(store, /\{ name: 'DocInputs', text: \{ allowMultipleLines: true \} \}/);
    assert.match(store, /inputs: 'DocInputs'/);
    assert.ok(window.DOC_META_COLUMNS.some((c) => c.name === 'DocInputs'), 'ensureDocColumns adds it to an existing library');
    assert.match(app, /cadences: docCadenceSnapshot\(t, filename\), inputs: docInputsJson\(t, filename\)/);
    assert.match(app, /cadences: docCadenceSnapshot\(t, name\), inputs: docInputsJson\(t, name\)/);
    assert.match(app, /inputs: docInputsJson\(t, docName\)/);
  });
});

describe('policy versus practice: inputs', () => {
  const tpl = { id: 'isms-scope', policyStatements: [{ rule: 'Scope: {{scopeStatement}}' }] };
  const gaps = (docs, extra) => Lib.policyPracticeGaps(Object.assign({ docs, templates: [tpl], calendar: [], settings: {}, today: '2026-12-05' }, extra));
  test('an answer changed since the document was made', () => {
    const d = { name: 'S.html', tplId: 'isms-scope', status: 'Draft', inputs: JSON.stringify({ scopeStatement: 'aaaa', legalName: 'bbbb' }) };
    const g = gaps([d], { currentInputs: { 'S.html': { scopeStatement: 'cccc', legalName: 'bbbb' } } });
    assert.deepEqual(g.map((x) => [x.kind, x.keys]), [['inputs', ['scopeStatement']]]);
  });
  test('nothing changed: nothing flagged; a token the document never recorded is not a change', () => {
    const d = { name: 'S.html', tplId: 'isms-scope', status: 'Approved', inputs: JSON.stringify({ scopeStatement: 'aaaa' }) };
    assert.deepEqual(gaps([d], { currentInputs: { 'S.html': { scopeStatement: 'aaaa', newToken: 'zzzz' } } }), []);
  });
  test('made before inputs were recorded: out of date only if no newer than the last answers', () => {
    const old = { name: 'S.html', tplId: 'isms-scope', status: 'Draft', modified: '2026-10-09' };
    const cur = { currentInputs: { 'S.html': { scopeStatement: 'cccc' } } };
    assert.deepEqual(gaps([old], Object.assign({ profileSavedAt: '2026-12-04' }, cur)).map((x) => [x.kind, x.since]), [['inputs-legacy', '2026-12-04']]);
    assert.deepEqual(gaps([Object.assign({}, old, { modified: '2026-12-05' })], Object.assign({ profileSavedAt: '2026-12-04' }, cur)), []);
    assert.deepEqual(gaps([old], cur), [], 'answers never saved: nothing to compare against');
  });
  test('own uploads and superseded documents are left alone', () => {
    const cur = { profileSavedAt: '2026-12-04', currentInputs: { 'O.docx': { scopeStatement: 'c' }, 'X.html': { scopeStatement: 'c' } } };
    assert.deepEqual(gaps([{ name: 'O.docx', tplId: 'isms-scope', origin: 'own', status: 'Draft', modified: '2026-01-01' }, { name: 'X.html', tplId: 'isms-scope', status: 'Superseded', modified: '2026-01-01' }], cur), []);
  });
  test('the app passes current inputs and the last save, and offers to update drafts after the questionnaire', () => {
    assert.match(app, /currentInputs: currentDocInputs\(\), profileSavedAt: orgProfileSavedAt\(\)/);
    assert.match(app, /await offerDocumentUpdates\(\);/);
    assert.match(app, /Store\.setSetting\('orgProfileSavedAt', savedAt\)/);
  });
});

/* ---------- in the browser ---------- */
let chromium = null, devices = null, skipReason = null;
try { ({ chromium, devices } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
const PUBLIC_DIR = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2' };
let server = null, baseUrl = '', browser = null;
if (!skipReason) {
  server = createServer(async (req, res) => {
    // Only ever serve files inside public/: a request like /../../etc
    // resolves outside it and is refused (CodeQL path finding).
    const root = resolve(PUBLIC_DIR);
    let filePath = resolve(root, '.' + decodeURIComponent(req.url.split('?')[0]));
    if (filePath !== root && !filePath.startsWith(root + sep)) { res.writeHead(403); res.end(); return; }
    let st = await stat(filePath).catch(() => null);
    if (st && st.isDirectory()) { filePath = resolve(filePath, 'index.html'); st = await stat(filePath).catch(() => null); }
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

/* An older tenant: the demo's data as a tenant set up on an early
   version would hold it. Most settings were never written (they did
   not exist yet), documents carry no frequency or input record, records
   lack the fields added since, and the scope answers were changed after
   the documents were generated. */
function ageTenant() {
  const key = Object.keys(localStorage).find((k) => /^checkpoint-demo/.test(k));
  const d = JSON.parse(localStorage.getItem(key));
  const keep = ['riskAppetite', 'orgScopeStatement', 'orgIndustry', 'orgLegalName'];
  Object.keys(d.settings).forEach((k) => { if (keep.indexOf(k) === -1) delete d.settings[k]; });
  d.settings.orgScopeStatement = 'The ISMS covering the Meridian patient portal, changed after the documents were made.';
  d.settings.orgProfileSavedAt = new Date().toISOString();
  (d.documents || []).forEach((x) => { delete x.cadences; delete x.inputs; delete x.frameworks; });
  (d.risks || []).forEach((r) => { ['cia', 'lastReviewed', 'lastReviewedBy', 'targetL', 'targetI', 'residualL', 'residualI', 'assetRefs', 'riskType'].forEach((f) => delete r[f]); });
  (d.actions || []).forEach((a) => { ['type', 'evidenceUrl', 'ownerEmail'].forEach((f) => delete a[f]); });
  (d.controls || []).forEach((c, i) => { if (i % 3 === 0) { delete c.lastVerified; delete c.verifiedBy; } });
  d.auditLog = (d.auditLog || []).slice(-5);
  localStorage.setItem(key, JSON.stringify(d));
}

describe('an older tenant', { skip: skipReason || false, timeout: 420000 }, () => {
  test('the ISMS Scope Document made before the answers changed is marked out of date, with a way to update it', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.evaluate(ageTenant);
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1&view=documents', { waitUntil: 'networkidle' });
    const row = page.locator('#v-documents tr', { hasText: 'ISMS Scope Document' });
    await row.locator('.doc-ood').waitFor();
    const card = await page.locator('#docPracticeCard').innerText();
    assert.match(card, /ISMS Scope Document/);
    assert.match(card, /Made before your scope & context answers were last saved/);
    assert.match(card, /Update it/);
    // Start here shows the scope statement, and Settings shows it on the row.
    await page.evaluate(() => App.go('start'));
    await page.waitForSelector('.sh-scope');
    assert.match(await page.locator('.sh-scope').innerText(), /changed after the documents were made/);
    await page.evaluate(() => App.go('settings'));
    assert.match(await page.locator('#orgProfileRow').innerText(), /Scope statement: The ISMS covering the Meridian/);
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  test('every screen opens, and one of each kind of button works, with an older tenant\'s data', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
    const page = await ctx.newPage();
    page.setDefaultTimeout(5000);
    const problems = [];
    let at = 'load';
    ctx.on('page', (p) => { if (p !== page) setTimeout(() => p.close().catch(() => {}), 800); });
    page.on('dialog', (dl) => dl.dismiss().catch(() => {}));
    page.on('pageerror', (e) => problems.push('[' + at + '] ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') problems.push('[' + at + '] console: ' + m.text().slice(0, 200)); });
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.evaluate(ageTenant);
    await page.reload({ waitUntil: 'networkidle' });
    const views = await page.evaluate(() => [...document.querySelectorAll('section.view')].map((s) => s.id.slice(2)).filter((v) => v !== 'selftest'));
    for (const v of views) {
      at = v;
      await page.evaluate((v) => App.go(v), v);
      await page.waitForTimeout(120);
      const sels = await page.evaluate((v) => {
        const seen = new Set();
        return [...document.getElementById('v-' + v).querySelectorAll('[data-action]')].filter((e) => e.offsetParent && !e.disabled)
          .map((e, i) => { e.setAttribute('data-aged', v + i); return [e.dataset.action, '[data-aged="' + v + i + '"]']; })
          .filter((x) => !seen.has(x[0]) && seen.add(x[0]) && !/signOut|signIn|reload|resetDemo|switchTenant/i.test(x[0]));
      }, v);
      for (const [name, sel] of sels) {
        at = v + ' > ' + name;
        const el = page.locator(sel).first();
        if (!(await el.isVisible().catch(() => false))) continue;
        await el.click({ timeout: 1200, force: true }).catch(() => {});
        await page.waitForTimeout(90);
        for (let k = 0; k < 3; k++) {
          if (!(await page.evaluate(() => { const b = document.getElementById('modalBox'); return !!(b && b.offsetParent !== null && getComputedStyle(b).display !== 'none'); }))) break;
          await page.keyboard.press('Escape');
          await page.waitForTimeout(50);
        }
        if (!(await page.evaluate((v) => { const s = document.getElementById('v-' + v); return !!(s && s.offsetParent !== null); }, v))) await page.evaluate((v) => App.go(v), v);
      }
    }
    assert.deepEqual(problems, []);
    await ctx.close();
  });
});

describe('Edit text keeps the template\'s answers and conditions where nothing was changed', () => {
  const base = {
    purpose: 'Purpose for {{legalName}}.', scope: 'Scope {{scopeStatement}}',
    inPractice: ['Reviewed {{cadence:risk-review}}.', 'Plain line'],
    policyStatements: [
      { rule: 'Scope: {{scopeStatement}}', because: 'Why' },
      { rule: 'Only for offices', because: '', when: { orgWorkModel: ['office'] } },
      { rule: 'Plain rule', because: 'Because' }
    ]
  };
  const shown = {
    purpose: 'Purpose for Acme.', scope: 'Scope Acme ISMS',
    inPractice: ['Reviewed quarterly.', 'Plain line'],
    policyStatements: [{ rule: 'Scope: Acme ISMS', because: 'Why' }, { rule: 'Plain rule', because: 'Because' }]
  };
  test('unchanged parts go back to their tokens; changed parts are kept as written; hidden statements are kept', () => {
    const saved = {
      purpose: 'Purpose for Acme.', scope: 'My own scope words',
      inPractice: ['Reviewed quarterly.', 'Plain line', 'A new line'],
      policyStatements: [{ rule: 'Scope: Acme ISMS', because: 'Why' }, { rule: 'Plain rule, reworded', because: 'Because' }]
    };
    const out = Lib.restoreTemplateTokens(base, shown, [0, 2], saved);
    assert.equal(out.purpose, 'Purpose for {{legalName}}.');
    assert.equal(out.scope, 'My own scope words');
    assert.deepEqual(out.inPractice, ['Reviewed {{cadence:risk-review}}.', 'Plain line', 'A new line']);
    assert.deepEqual(out.policyStatements, [
      { rule: 'Scope: {{scopeStatement}}', because: 'Why' },
      { rule: 'Only for offices', because: '', when: { orgWorkModel: ['office'] } },
      { rule: 'Plain rule, reworded', because: 'Because' }
    ]);
  });
  test('the editor\'s save path uses it', () => {
    assert.match(app, /content = window\.CheckpointLib\.restoreTemplateTokens\(baseEd, applyOrgTokens\(baseEd\), shownIdx, content\);/);
  });
});
