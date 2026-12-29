// Checkpoint 1.225.0: the scope & context questionnaire's industry
// defaults. "Professional services" no longer carries law-firm wording
// (trust accounts, legal professional privilege, registration bodies);
// that moved to its own "Legal services" preset. Untouched preset text
// from ANY industry, including retired wording, is replaced by the
// industry chosen now, so a switch to "Other / general" gives the
// neutral text. Financial thresholds are sized from revenue, or left
// for the client, and amounts out of proportion are pointed out.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
global.window = global.window || {};
const L = require('../public/checkpoint/lib.js');
require('../public/checkpoint/templates.js');
const { INDUSTRY_PROFILES, INDUSTRY_PROFILES_RETIRED } = window;
const ALL = INDUSTRY_PROFILES.concat(INDUSTRY_PROFILES_RETIRED);
const byId = (id) => INDUSTRY_PROFILES.find((p) => p.id === id);
const LEGAL_ONLY = /trust account|legal professional privilege|law society|registration bod/i;

describe('industry presets', () => {
  test('only the Legal services preset carries law-firm obligations', () => {
    INDUSTRY_PROFILES.filter((p) => p.id !== 'legal').forEach((p) => {
      ['interestedParties', 'regulatory', 'externalIssues'].forEach((f) => {
        assert.doesNotMatch(p[f], LEGAL_ONLY, p.id + '.' + f);
      });
    });
    assert.match(byId('legal').regulatory, /legal professional privilege/);
    assert.match(byId('legal').regulatory, /trust account/);
  });

  test('"Other / general" is neutral and short', () => {
    const o = byId('other');
    assert.ok(o);
    assert.doesNotMatch(o.interestedParties + o.regulatory + o.externalIssues, /privilege|trust account|APRA|SOCI|health|Defence/i);
  });

  test('the retired professional services wording is kept so tenants holding it can be upgraded', () => {
    const r = INDUSTRY_PROFILES_RETIRED.find((p) => p.id === 'proserv');
    assert.match(r.externalIssues, /trust accounts/);
    // Retired entries are never offered in the picker.
    assert.notEqual(byId('proserv').regulatory, r.regulatory);
  });

  test('every preset id has threat-intel tags', () => {
    INDUSTRY_PROFILES.forEach((p) => assert.ok(L.THREAT_INTEL_INDUSTRY_TAGS[p.id], p.id));
  });
});

describe('seededPresetValue()', () => {
  const oldPro = INDUSTRY_PROFILES_RETIRED.find((p) => p.id === 'proserv');
  test('old law-firm text is replaced by the industry chosen now', () => {
    assert.equal(L.seededPresetValue(oldPro.regulatory, 'regulatory', byId('other'), ALL), byId('other').regulatory);
    assert.equal(L.seededPresetValue(oldPro.interestedParties, 'interestedParties', byId('other'), ALL), byId('other').interestedParties);
  });
  test('another current preset is replaced too, whatever the saved industry says', () => {
    assert.equal(L.seededPresetValue(byId('healthcare').regulatory, 'regulatory', byId('saas'), ALL), byId('saas').regulatory);
  });
  test('the practitioner’s own wording is never replaced', () => {
    const own = 'Our clients, the ATO and our insurer.';
    assert.equal(L.seededPresetValue(own, 'interestedParties', byId('other'), ALL), own);
  });
  test('empty takes the chosen preset', () => {
    assert.equal(L.seededPresetValue('', 'regulatory', byId('legal'), ALL), byId('legal').regulatory);
  });
});

describe('isUneditedOrgDraft()', () => {
  const answers = { size: 'micro', workModel: 'remote', itModel: 'inhouse' };
  const oldPro = INDUSTRY_PROFILES_RETIRED.find((p) => p.id === 'proserv');
  test('a draft made with retired preset wording counts as unedited, with or without ISO 27701', () => {
    [false, true].forEach((pims) => {
      const d = L.buildOrgContextDraft(answers, oldPro, 'Acme', { pims });
      assert.equal(L.isUneditedOrgDraft(d.externalIssues, 'externalIssues', answers, ALL, 'Acme'), true);
    });
  });
  test('an edited draft is kept', () => {
    const d = L.buildOrgContextDraft(answers, oldPro, 'Acme');
    assert.equal(L.isUneditedOrgDraft(d.externalIssues + ' Plus our own note.', 'externalIssues', answers, ALL, 'Acme'), false);
  });
  test('empty is unedited', () => {
    assert.equal(L.isUneditedOrgDraft('', 'externalIssues', answers, ALL, 'Acme'), true);
  });
});

describe('riskFinancialGuidance()', () => {
  const big = 'Negligible under $15,000; Minor $15,000 to $35,000; Moderate $35,000 to $200,000; Major $200,000 to $750,000; Severe over $750,000.';
  test('with revenue, suggests thresholds sized to it and flags a Severe above a fifth of revenue', () => {
    const g = L.riskFinancialGuidance(big, JSON.stringify({ revenue: 400000 }), 'micro');
    assert.equal(g.suggestion, 'Negligible under $400; Minor $400 to $2,000; Moderate $2,000 to $8,000; Major $8,000 to $20,000; Severe over $20,000.');
    assert.equal(g.oversized, true);
    assert.match(g.reason, /\$750,000.*\$400,000/);
  });
  test('with revenue and proportionate thresholds, no flag', () => {
    const g = L.riskFinancialGuidance(big, JSON.stringify({ revenue: 20000000 }), 'medium');
    assert.equal(g.oversized, false);
  });
  test('no revenue: no dollar suggestion; a small organisation with a large Severe is flagged', () => {
    const g = L.riskFinancialGuidance(big, JSON.stringify({ thresholds: [15000, 35000, 200000, 750000] }), 'micro');
    assert.equal(g.suggestion, '');
    assert.equal(g.oversized, true);
    assert.match(g.reason, /fewer than 20 people/);
    assert.equal(L.riskFinancialGuidance(big, '', 'large').oversized, false);
  });
  test('blank or unparseable thresholds are never flagged', () => {
    assert.equal(L.riskFinancialGuidance('', '', 'micro').oversized, false);
    assert.equal(L.riskFinancialGuidance('Severe is anything that threatens viability.', '', 'micro').oversized, false);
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
    let body = await readFile(filePath);
    // Expose the in-memory state so the test can set up a tenant's saved answers.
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

describe('in the demo', { skip: skipReason || false }, () => {
  test('switching to "Other / general" replaces old law-firm text and flags oversized thresholds', async () => {
    const page = await browser.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__S && window.__S().settings);
    await page.evaluate(() => {
      const s = window.__S().settings;
      const old = window.INDUSTRY_PROFILES_RETIRED.find((p) => p.id === 'proserv');
      // The saved industry is blank, as in the tenant that showed the bug.
      s.orgIndustry = '';
      s.orgInterestedParties = old.interestedParties;
      s.orgRegulatory = old.regulatory;
      s.orgExternalIssues = '';
      s.orgSize = 'micro';
      s.finScale = JSON.stringify({ thresholds: [15000, 35000, 200000, 750000] });
      s.orgRiskFinancial = 'Negligible under $15,000; Minor $15,000 to $35,000; Moderate $35,000 to $200,000; Major $200,000 to $750,000; Severe over $750,000.';
      window._wiz = App.orgProfileWizard();
    });
    await page.locator('#modalBox select').first().selectOption('other');
    await page.locator('#modalBox button', { hasText: /^Next$/ }).click(); // step 1
    await page.locator('#modalBox button', { hasText: /^Next$/ }).click(); // step 2
    await page.waitForSelector('#modalBox .m-hint');
    const step3 = await page.evaluate(() => ({
      hint: document.querySelector('#modalBox .m-hint').textContent,
      ext: document.querySelectorAll('#modalBox textarea')[0].value
    }));
    assert.match(step3.hint, /Check the financial thresholds: Severe starts at \$750,000/);
    assert.doesNotMatch(step3.ext, /trust accounts/);
    await page.locator('#modalBox button', { hasText: /^Next$/ }).click(); // step 3
    await page.waitForFunction(() => /Who depends on the organisation/.test(document.querySelector('#modalBox h3').textContent));
    const step4 = await page.evaluate(() => Array.from(document.querySelectorAll('#modalBox textarea')).map((t) => t.value));
    const other = await page.evaluate(() => window.INDUSTRY_PROFILES.find((p) => p.id === 'other'));
    assert.equal(step4[0], other.interestedParties);
    assert.equal(step4[2], other.regulatory);
    step4.forEach((v) => assert.doesNotMatch(v, /trust account|legal professional privilege/));
    await page.locator('#modalBox button', { hasText: /^Cancel$/ }).click();
    assert.deepEqual(errors, []);
    await page.close();
  });
});
