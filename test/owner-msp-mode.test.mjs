// MSP mode for the owner console (1.198.0): an 'msp' licence opens the
// console with the MSP's clients and delivery and none of Compliance365's
// own revenue, prices or licence issuing; /owner/?demo=1 shows it on a
// sample portfolio of fictional companies, clearly marked as sample data.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
global.window = global.window || {};
const Lib = require('../public/checkpoint/lib.js');
const owner = readFileSync(new URL('../public/owner/owner.js', import.meta.url), 'utf8');
const ownerHtml = readFileSync(new URL('../public/owner/index.html', import.meta.url), 'utf8');
const cli = readFileSync(new URL('../tools/issue-entitlement.mjs', import.meta.url), 'utf8');
const TODAY = '2026-11-29';

describe('the msp licence type', () => {
  test('is a recognised type, and opens the console in MSP mode', () => {
    assert.equal(Lib.normalizeEntitlementType('msp'), 'msp');
    assert.equal(Lib.ownerConsoleMode('partner'), 'full');
    assert.equal(Lib.ownerConsoleMode('msp'), 'msp');
    assert.equal(Lib.ownerConsoleMode('client'), null);
    assert.equal(Lib.ownerConsoleMode('demo'), null);
    assert.equal(Lib.ownerConsoleMode(undefined), null);
  });
  test('evaluates like any other licence: tenant, expiry and the frameworks it lists', () => {
    const r = Lib.evaluateEntitlement({ tenantId: 'msp.example', type: 'msp', frameworks: ['iso27001'], issuedAt: '2026-11-01', expiry: '2027-11-01' }, ['msp.example'], TODAY);
    assert.equal(r.status, 'valid');
    assert.equal(r.type, 'msp');
    assert.deepEqual(r.frameworks, ['iso27001']);
  });
  test('a newer self-serve client file does not displace it, as with a partner licence', () => {
    const cand = (source, type, issuedAt) => ({ source, raw: source, ok: true, evalResult: { status: 'valid', type, issuedAt } });
    const r = Lib.reconcileActivationSources([cand('local', 'msp', '2026-11-01'), cand('tenant', 'client', '2026-11-20')]);
    assert.equal(r.winner.source, 'local');
    const lapsed = Lib.reconcileActivationSources([{ source: 'local', raw: 'a', ok: true, evalResult: { status: 'expired', type: 'msp', issuedAt: '2025-01-01' } }, cand('tenant', 'client', '2026-11-20')]);
    assert.equal(lapsed.winner.source, 'tenant', 'a lapsed MSP licence never outranks a live one');
  });
  test('the CLI issues it, defaulting to the ISO 27001 baseline; the signing endpoint does not', () => {
    assert.match(cli, /const ENTITLEMENT_TYPES = \['client', 'partner', 'demo', 'msp'\];/);
    assert.match(cli, /if \(!frameworksArg && type === 'msp'\) frameworksArg = 'iso27001';/);
    const sign = readFileSync(new URL('../lambda/sign.js', import.meta.url), 'utf8');
    assert.doesNotMatch(sign, /'msp'/);
  });
  test('the console opens for partner or msp, and sets its mode from the licence', () => {
    assert.match(owner, /var verified = !!\(resolved\.winner && window\.CheckpointLib\.ownerConsoleMode\(resolved\.winner\.evalResult\.type\)\);/);
    assert.match(owner, /MODE = window\.CheckpointLib\.ownerConsoleMode\(ENTITLEMENT_STATE && ENTITLEMENT_STATE\.type\) \|\| 'full';\n    applyMode\(\);/);
  });
});

describe('what MSP mode hides', () => {
  test("Compliance365's own tabs and the record-entitlement button are marked full-only", () => {
    for (const tab of ['newclient', 'revenue', 'costs', 'renewals', 'prices', 'errors']) {
      assert.match(ownerHtml, new RegExp('data-ov="' + tab + '" data-full-only'), tab);
    }
    for (const tab of ['dashboard', 'attention', 'delivery', 'roster', 'matrix', 'health']) {
      assert.doesNotMatch(ownerHtml, new RegExp('data-ov="' + tab + '" data-full-only'), tab);
    }
    assert.match(ownerHtml, /partnerPromptAddEntitlement" data-full-only/);
    assert.match(ownerHtml, /body\.msp-mode \[data-full-only\]\{display:none!important\}/);
  });
  test('no money, payment, welcome pack or licence revoking in MSP mode', () => {
    assert.match(owner, /ent\.type === 'client' && !isMsp\(\) \? window\.CheckpointLib\.entitlementAnnualValue/);
    assert.match(owner, /ent\.type === 'client' && !isMsp\(\) \? '<div class="d-kv"><span>Payment/);
    assert.match(owner, /\(isMsp\(\) \? '' : '<button class="btn ghost sm" data-action="OwnerApp\.partnerPromptWelcomePack"/);
    assert.match(owner, /\(isMsp\(\) \? '' : c\.blocked/);
    assert.match(owner, /in 60 days' \+ \(isMsp\(\) \? '' : ' worth '/);
  });
});

describe('buildMspDemoPortfolio()', () => {
  const d = Lib.buildMspDemoPortfolio(TODAY);
  test('a busy portfolio in the same shape the console loads from SharePoint', () => {
    assert.ok(d.clients.length >= 30, 'enough clients to look like a real book');
    assert.equal(d.entitlements.length, d.clients.length);
    assert.deepEqual(d.prices, [], 'no prices: nothing about Compliance365 pricing is in the demo');
    assert.deepEqual(d.errorReports, []);
    assert.equal(new Set(d.clients.map((c) => c.name)).size, d.clients.length, 'names are unique');
    assert.equal(new Set(d.clients.map((c) => c.tenantId)).size, d.clients.length, 'tenants are unique');
    assert.ok(d.clients.every((c) => c.demo === true), 'every client is marked as sample data');
  });
  test('is the same every time for a given day', () => {
    assert.deepEqual(Lib.buildMspDemoPortfolio(TODAY), d);
  });
  test('contacts can never be emailed: every address is on the reserved .example domain', () => {
    for (const c of d.clients) assert.match(c.contactEmail, /^[a-z]+@[a-z0-9-]+\.example$/, c.name);
    for (const h of d.health) for (const dom of h.domains) assert.match(dom, /\.example$/);
  });
  test('no real client or prospect of Compliance365 appears', () => {
    const real = /mineguard|tlc|rshq|landcom|blue apache|contrado|kinde|mkiv|accelerate|behaviour help|elby|redenlab|compliance ?365/i;
    for (const c of d.clients) {
      assert.doesNotMatch(c.name, real, c.name);
      assert.doesNotMatch(c.contactName, /eraydin|nichola|alastair|wakim|dolly/i, c.contactName);
    }
  });
  test('a believable mix: certified, every stage on the way, some off track, some new', () => {
    const stages = new Set(d.clients.map((c) => Lib.clientStage(c.progress)));
    for (const s of ['Certified', 'Set up', 'Document', 'Assess', 'Operate', 'Check', 'Certify', 'Not started']) assert.ok(stages.has(s), s);
    const flags = d.clients.map((c) => Lib.clientAttentionFlags({ name: c.name, modules: c.modules, progress: c.progress, progressHistory: c.progressHistory, lastSynced: c.lastSynced }, TODAY));
    const red = flags.filter((f) => f.some((x) => x.level === 'red')).length;
    const clear = flags.filter((f) => !f.length).length;
    assert.ok(red >= 3 && red <= 10, 'some clients need attention now (' + red + ')');
    assert.ok(clear >= 10, 'most are on track (' + clear + ')');
    assert.ok(flags.some((f) => f.some((x) => x.key === 'iso42001')), 'an ISO 42001 conversation is suggested');
    assert.ok(d.clients.some((c) => c.syncError), 'one sync has failed, so the console shows how that looks');
    assert.deepEqual(d.clients.filter((c) => c.status === 'Prospect').map((c) => c.progress), [null, null]);
    assert.ok(d.entitlements.some((e) => e.type === 'demo'), 'a client on trial');
  });
  test('every synced client has a readable progress snapshot and history', () => {
    for (const c of d.clients.filter((x) => x.progress)) {
      assert.deepEqual(Lib.parseProgressSnapshot(JSON.stringify(c.progress)), c.progress, c.name);
      assert.ok(c.progressHistory.length >= 2, c.name);
      assert.ok(c.progressHistory.every((h, i, a) => i === 0 || a[i - 1].d < h.d), 'history is oldest first');
      assert.ok(c.lastSynced.slice(0, 10) <= TODAY);
    }
  });
});

describe('demo mode', () => {
  test('starts before any sign-in, and never reaches Microsoft 365', () => {
    assert.match(owner, /\(async function init\(\) \{\n    if \(DEMO\) \{ startDemo\(\); return; \}/);
    assert.match(owner, /window\.Graph\.g = stub;/);
    assert.match(owner, /window\.Graph\.gAll = function \(\) \{ return stub\('', \{\}\); \};/);
    assert.match(owner, /if \(DEMO\) \{\n      await new Promise/, 'a demo sync contacts nothing');
  });
  test('says it is sample data on screen and on the monthly report', () => {
    assert.match(ownerHtml, /<span class="demo-badge" id="demoBadge" hidden/);
    assert.match(owner, /\(DEMO \? ' <b>Sample data: every company here is fictional\.<\/b>' : ''\)/);
    assert.match(owner, /\(DEMO \? ' <b>Sample data: every company in this report is fictional\.<\/b>' : ''\)/);
    assert.match(owner, /c\.demo \? '<div class="chip" style="margin-bottom:10px">Sample data: fictional company<\/div>'/);
  });
});

/* ---- browser smoke test: /owner/?demo=1 ---- */
const PUBLIC_DIR = fileURLToPath(new URL('../public/', import.meta.url));
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
let chromium = null, skipReason = null, server = null, browser = null, baseUrl = '';
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
before(async () => {
  if (skipReason) return;
  server = createServer(async (req, res) => {
    const urlPath = decodeURIComponent(req.url.split('?')[0]);
    let filePath = join(PUBLIC_DIR, urlPath);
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
});
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

describe('the MSP demo in the browser', () => {
  test('opens without sign-in, marked as sample data, with no Compliance365 commercial views', async (t) => {
    if (skipReason || !browser) { t.skip(skipReason || 'no browser'); return; }
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];
    const graphCalls = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('request', (r) => { if (/graph\.microsoft\.com|login\.microsoftonline\.com/.test(r.url())) graphCalls.push(r.url()); });
    await page.goto(baseUrl + '/owner/?demo=1');
    await page.locator('#appShell').waitFor({ state: 'visible' });
    await page.locator('#ownerDashboardWrap .kpi').first().waitFor();

    assert.equal(await page.locator('#demoBadge').isVisible(), true);
    assert.equal(await page.locator('#ownerProdLabel').textContent(), 'MSP Console');
    assert.match(await page.title(), /sample data/);
    const tabs = await page.$$eval('.owner-tab', (ts) => ts.filter((x) => x.offsetParent).map((x) => x.dataset.ov));
    assert.deepEqual(tabs, ['dashboard', 'attention', 'delivery', 'roster', 'matrix', 'health']);
    const dash = await page.locator('#ownerDashboardWrap').innerText();
    assert.match(dash, /Sample data: every company here is fictional/);
    assert.doesNotMatch(dash, /\$|revenue|Unpriced/i, 'no money on the MSP dashboard');
    assert.doesNotMatch(await page.locator('#healthSummaryCard').innerText(), /worth/);

    await page.click('.owner-tab[data-ov="delivery"]');
    const rows = await page.locator('#deliveryTable tbody tr').count();
    assert.ok(rows >= 30, 'the delivery board is busy (' + rows + ' rows)');

    await page.locator('#deliveryTable button.lnk').first().click();
    const drawer = page.locator('#drawer');
    await drawer.getByText('Sample data: fictional company').waitFor();
    const drawerText = await drawer.innerText();
    assert.doesNotMatch(drawerText, /Send welcome pack|Revoke access|Annual cost|Payment/);
    await page.click('#drawer [data-action="OwnerApp.partnerSyncClient"]');
    await page.locator('#toast').getByText(/nothing was contacted/).waitFor();

    assert.deepEqual(errors, []);
    assert.deepEqual(graphCalls, [], 'the demo never contacts Microsoft');
    await page.close();
  });
});
