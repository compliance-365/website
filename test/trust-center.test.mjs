// The Trust Center: a public page built only from the client's own
// records. Nothing is claimed that the records do not support.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const L = require('../public/checkpoint/lib.js');
const today = '2026-10-09';
const ctx = (over) => Object.assign({
  controls: [{ id: 'A.8.5', t: 'Secure authentication', app: true, st: 'Implemented' }, { id: 'A.5.17', t: 'Authentication information', app: true, st: 'Implemented' },
    { id: 'A.8.13', t: 'Information backup', app: true, st: 'In progress' }],
  results: { 'mfa-all': 'pass', 'mfa-priv': 'pass' }
}, over || {});
const base = (over) => Object.assign({ today, company: 'MineGuard', contactEmail: 'security@mineguard-ai.com', show: { subprocessors: true, faq: true, pct: true }, ctx: ctx() }, over || {});

describe('trust center model', () => {
  test('a certification is claimed only when a current certificate is recorded', () => {
    const fws = [{ fw: 'iso27001', name: 'ISO 27001', pct: 62, pursued: true }, { fw: 'iso42001', name: 'ISO 42001', pct: 10, pursued: true }];
    const held = L.trustCenterModel(base({ frameworks: fws, certs: { iso27001: { body: 'BSI', number: 'IS 123', issued: '2026-01-10', expires: '2029-01-09' } }, stage1Target: '2027-02-01' }));
    assert.equal(held.frameworks[0].status, 'certified');
    assert.equal(held.frameworks[0].body, 'BSI');
    assert.equal(held.frameworks[1].status, 'progress');
    assert.equal(held.frameworks[1].target, '2027-02-01');
    assert.equal(held.frameworks[1].pct, 10);
    const expired = L.trustCenterModel(base({ frameworks: fws.slice(0, 1), certs: { iso27001: { issued: '2022-01-01', expires: '2025-01-01' } } }));
    assert.equal(expired.frameworks[0].status, 'progress', 'an expired certificate is not claimed');
    const none = L.trustCenterModel(base({ frameworks: fws.slice(0, 1), stage1Target: '2026-01-01' }));
    assert.equal(none.frameworks[0].target, '', 'a target date already passed is not shown');
  });
  test('only evidenced practices are published, grouped by area; gaps are left out', () => {
    const m = L.trustCenterModel(base());
    const idt = m.areas.find((a) => a.key === 'identity');
    assert.ok(idt, 'identity area present');
    const mfa = idt.items.find((x) => x.topic === 'Multi-factor authentication');
    assert.ok(mfa && mfa.checked, 'MFA shown and marked as automatically verified');
    assert.match(mfa.statement, /Multi-factor authentication is required/);
    assert.ok(!m.areas.some((a) => a.items.some((x) => x.topic === 'Backup & restore')), 'backup in progress is not claimed');
    const failing = L.trustCenterModel(base({ ctx: ctx({ results: { 'mfa-all': 'fail' } }) }));
    assert.ok(!failing.areas.some((a) => a.items.some((x) => x.topic === 'Multi-factor authentication')), 'a failing check withdraws the claim');
  });
  test('documents, sub-processors, FAQ and activity', () => {
    const m = L.trustCenterModel(base({
      documents: [{ name: 'Information Security Policy', access: 'request' }, { name: 'ISO certificate', access: 'public', url: 'https://x.example/cert.pdf' }, { name: 'Bad', access: 'public', url: 'javascript:alert(1)' }, { name: 'information security policy' }],
      vendors: [{ name: 'Microsoft', service: 'Cloud', dataCategories: ['Customer PII', 'Public / non-sensitive only'], publicListed: true }, { name: 'Hidden', publicListed: false }],
      answers: [{ question: 'Do you encrypt data?', answer: 'Yes, AES-256.', verdict: 'Yes', approvedDate: '2026-09-01', timesUsed: 3 }, { question: 'Pen test?', answer: 'Planned', verdict: 'Partial', approvedDate: '2026-09-01' }],
      activity: { monitoring: true, internalAudit: '2026-06-01', managementReview: '2024-01-01', pentest: '2027-01-01' }
    }));
    assert.deepEqual(m.documents.map((d) => d.name + ':' + d.access), ['Information Security Policy:request', 'ISO certificate:public', 'Bad:request']);
    assert.equal(m.documents[2].url, '', 'an unsafe link is never published');
    assert.deepEqual(m.subprocessors, [{ name: 'Microsoft', service: 'Cloud', data: 'Customer PII' }]);
    assert.deepEqual(m.faq.map((f) => f.q), ['Do you encrypt data?'], 'only approved answers with a Yes verdict');
    assert.deepEqual(m.activity.map((a) => a.label), ['Security configuration checked automatically', 'Internal audit of the security programme'], 'stale and future dates are left out');
    const off = L.trustCenterModel(base({ show: {}, vendors: [{ name: 'Microsoft', publicListed: true }], answers: [{ question: 'Q', answer: 'A', verdict: 'Yes', approvedDate: '2026-09-01' }] }));
    assert.equal(off.subprocessors.length, 0, 'sub-processors are off unless switched on');
    assert.equal(off.faq.length, 0, 'the FAQ is off unless switched on');
  });
});

describe('trust center page', () => {
  test('self-contained, escaped, with request links to the security contact', () => {
    const m = L.trustCenterModel(base({ company: 'Acme <script>', frameworks: [{ fw: 'iso27001', name: 'ISO 27001', pct: 50, pursued: true }], documents: [{ name: 'SOC 2 report' }], dataLocation: 'Australia' }));
    const html = L.trustCenterHtml(m);
    assert.match(html, /^<!DOCTYPE html>/);
    assert.ok(!/<script/i.test(html), 'no script, and the company name is escaped');
    assert.ok(!/src="http|href="http:\/\/|@import|<link /i.test(html), 'no external requests');
    assert.match(html, /Acme &lt;script&gt; Trust Center/);
    assert.match(html, /Request security documents/);
    assert.match(html, /mailto:security@mineguard-ai\.com\?subject=/);
    assert.match(html, /Certification in progress/);
    assert.match(html, /SOC 2 report[\s\S]*Request/);
    assert.match(html, /Customer information is stored in <b>Australia<\/b>/);
    assert.match(html, /Multi-factor authentication[\s\S]*Verified automatically/);
    assert.match(html, /prefers-color-scheme:dark/);
    assert.match(html, /@media print/);
  });
  test('nothing to show still produces a sensible page', () => {
    const html = L.trustCenterHtml(L.trustCenterModel({ today, company: 'X', show: { certs: false, programme: false, documents: false, activity: false } }));
    assert.match(html, /available on request/);
  });
});

describe('trust center: on the client website', () => {
  const certFw = [{ fw: 'iso27001', name: 'ISO 27001', pct: 90, pursued: true }, { fw: 'soc2', name: 'SOC 2', pct: 40, pursued: true }];
  const certs = { iso27001: { body: 'BSI', number: 'IS 123', issued: '2026-01-10', expires: '2029-01-09' } };
  test('the snapshot only counts what the page shows', () => {
    const m = L.trustCenterModel(base({ frameworks: certFw, certs, activity: { monitoring: true, internalAudit: '2026-06-01' } }));
    const s = L.trustSnapshot(m);
    assert.deepEqual(s.certified, ['ISO/IEC 27001']);
    assert.deepEqual(s.inProgress, ['SOC 2']);
    assert.equal(s.practices, m.areas.reduce((n, a) => n + a.items.length, 0));
    assert.ok(s.verified >= 1 && s.verified <= s.practices);
    assert.equal(s.monitored, true);
    assert.equal(s.lastAudit, '2026-06-01');
    const html = L.trustCenterHtml(m);
    assert.match(html, /At a glance/);
    assert.match(html, /1<\/b><span>Current certification</);
    assert.match(html, /Certified by<\/dt><dd>BSI/);
    assert.match(html, /checked automatically every day/);
  });
  test('the badge names only certified standards and needs an https address', () => {
    const held = L.trustCenterModel(base({ frameworks: certFw, certs }));
    const b = L.trustBadgeHtml(held, 'https://mineguard.example/trust/');
    assert.match(b, /^<a href="https:\/\/mineguard\.example\/trust\/" target="_blank" rel="noopener"/);
    assert.match(b, /ISO\/IEC 27001 certified/);
    assert.ok(!/SOC 2/.test(b), 'a standard in progress is never on the badge');
    assert.ok(!/<script|<link|@import|src="http/i.test(b), 'no script or outside file');
    const none = L.trustCenterModel(base({ frameworks: certFw.slice(1) }));
    assert.match(L.trustBadgeHtml(none, 'https://x.example/t/'), /Security, privacy &amp; compliance/);
    assert.equal(L.trustBadgeHtml(held, 'http://x.example/'), '', 'http is refused');
    assert.equal(L.trustBadgeHtml(held, 'javascript:alert(1)'), '');
    assert.match(L.trustBadgeHtml(held, 'https://x.example/', 'dark'), /background:#0f172a/);
    const evil = L.trustCenterModel(base({ company: 'A"><img src=x onerror=1>' }));
    assert.ok(!/<img/.test(L.trustBadgeHtml(evil, 'https://x.example/')), 'the company name is escaped');
  });
  test('embed address, snippet and compact page', () => {
    assert.equal(L.trustEmbedUrl('https://a.example/trust'), 'https://a.example/trust/embed.html');
    assert.equal(L.trustEmbedUrl('https://a.example/trust/'), 'https://a.example/trust/embed.html');
    assert.equal(L.trustEmbedUrl('https://a.example/trust/index.html?x=1#y'), 'https://a.example/trust/embed.html');
    assert.equal(L.trustEmbedUrl('http://a.example/'), '');
    assert.equal(L.trustEmbedUrl('https://a.example/"onload="x'), '');
    const m = L.trustCenterModel(base({ frameworks: certFw, certs, publicUrl: 'https://a.example/trust/' }));
    assert.match(L.trustEmbedSnippet(m, m.publicUrl), /^<iframe src="https:\/\/a\.example\/trust\/embed\.html" title="MineGuard Trust Center" loading="lazy"/);
    assert.equal(L.trustEmbedSnippet(m, ''), '');
    const page = L.trustCenterHtml(m), embed = L.trustCenterHtml(m, { embed: true });
    assert.match(page, /class="hero"/);
    assert.match(page, /og:url" content="https:\/\/a\.example\/trust\/"/);
    assert.ok(!/class="hero"/.test(embed), 'the embedded version has no hero');
    assert.match(embed, /<base target="_blank">/, 'links leave the frame');
    assert.match(embed, /background:transparent/);
    for (const h of [page, embed]) assert.ok(!/<script|<link |@import|src="http/i.test(h), 'still self-contained');
    assert.equal(L.trustCenterModel(base({ publicUrl: 'http://a.example/' })).publicUrl, '', 'only https addresses are kept');
  });
  test('the display font is built into the file, never fetched', () => {
    const m = L.trustCenterModel(base({ frameworks: [{ fw: 'iso27001', name: 'ISO 27001', pct: 50, pursued: true }] }));
    const withFont = L.trustCenterHtml(m, { font: 'data:font/woff2;base64,AAAA', bodyFont: 'data:font/woff2;base64,BBBB' });
    assert.match(withFont, /@font-face\{font-family:"C365 Display";src:url\(data:font\/woff2;base64,AAAA\)/);
    assert.match(withFont, /@font-face\{font-family:"C365 Body";src:url\(data:font\/woff2;base64,BBBB\)/);
    for (const bad of ['https://evil.example/f.woff2', 'data:font/woff2;base64,AA)}body{x', 'data:text/html;base64,AAAA']) {
      assert.ok(!/@font-face/.test(L.trustCenterHtml(m, { font: bad, bodyFont: bad })), 'only a woff2 data URL is accepted: ' + bad);
    }
    assert.ok(!/@font-face/.test(L.trustCenterHtml(m)), 'no font, system fallback');
  });
  test('drawn in Checkpoint\'s own design system: certified only where a certificate is held', () => {
    const fws = [{ fw: 'iso27001', name: 'ISO 27001', pct: 90, pursued: true }, { fw: 'essential8', name: 'Essential Eight', pct: 40, pursued: true }, { fw: 'dispirap', name: 'DISP / IRAP', pct: 20, pursued: true }];
    const html = L.trustCenterHtml(L.trustCenterModel(base({ frameworks: fws, certs: { iso27001: { issued: '2026-01-10', expires: '2029-01-09' } } })));
    assert.equal((html.match(/class="card fw ok"/g) || []).length, 1, 'one certified card');
    assert.equal((html.match(/class="card fw prog"/g) || []).length, 2);
    assert.equal((html.match(/<span class="chip ok">Certified<\/span>/g) || []).length, 1, 'the Certified chip appears once, on the certified standard');
    assert.match(html, /Controls in place<\/span><div class="bar"[^>]*><i style="width:40%"><\/i><\/div><b>40%<\/b>/);
    assert.match(html, /--bg:#06060A;--card:#1C1B22/, 'Checkpoint\'s dark ink and card tiers');
    assert.match(html, /--bg:#FAF7F1/, 'Checkpoint\'s paper ground in light');
    assert.match(html, /"Bricolage Grotesque"/);
    assert.match(html, /Manrope/);
    assert.match(html, /class="side"[\s\S]*On this page/, 'a side menu on the full page');
    assert.ok(!/class="side"/.test(L.trustCenterHtml(L.trustCenterModel(base({ frameworks: fws })), { embed: true })), 'no side menu when embedded');
  });
  test('theme override, document request emails and activity order', () => {
    const m = L.trustCenterModel(base({ documents: [{ name: 'Pen test summary' }, { name: 'Policy' }], activity: { monitoring: true, internalAudit: '2026-03-01', training: '2026-09-01' } }));
    assert.match(L.trustCenterHtml(m, { theme: 'dark' }), /<html lang="en" data-theme="dark">/);
    assert.match(L.trustCenterHtml(m, { theme: 'bogus' }), /<html lang="en">/);
    const html = L.trustCenterHtml(m);
    assert.match(html, /request%20for%20Pen%20test%20summary&amp;body=Hello%2C/, 'a request email is pre-filled');
    assert.match(html, />Request all</);
    const order = [...html.matchAll(/<span class="what">([^<]+)</g)].map((x) => x[1]);
    assert.deepEqual(order, ['Security configuration checked automatically', 'Staff security awareness training', 'Internal audit of the security programme'], 'recurring first, then newest first');
  });
});

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after } from 'node:test';

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
const PUBLIC_DIR = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
let server = null, baseUrl = '', browser = null;
if (!skipReason) {
  server = createServer(async (req, res) => {
    let filePath = join(PUBLIC_DIR, decodeURIComponent(req.url.split('?')[0]));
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

describe('in the browser', { skip: skipReason || false }, () => {
  test('a vendor not yet sent a questionnaire has the Send button in the register itself', async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.evaluate(() => window.App.go('vendors'));
    await page.waitForSelector('#vendorRows tr');
    const lumen = page.locator('#vendorRows tr', { hasText: 'Lumen Legal Advisory' });
    assert.equal(await lumen.locator('[data-action="App.sendVendorQuestionnaire"]').count(), 1);
    assert.equal(await page.locator('#vendorRows tr', { hasText: 'Northwind Cloud Hosting' }).locator('[data-action="App.sendVendorQuestionnaire"]').count(), 0, 'already sent: shows the status');
    await lumen.locator('[data-action="App.sendVendorQuestionnaire"]').click();
    await page.waitForTimeout(200);
    assert.match(await page.locator('body').innerText(), /demo mode/i, 'the button reaches the send action (demo explains it cannot email)');
    await page.close();
  });
  test('settings, documents and a preview of the page', async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.evaluate(() => window.App.go('trustcenter'));
    await page.waitForSelector('#tcTogglesRows .fw-admin-row');
    assert.equal(await page.locator('#tcTogglesRows .fw-admin-row').count(), 8);
    assert.match(await page.locator('#tcDocRows').innerText(), /Penetration test summary 2026[\s\S]*on request/);
    await page.click('[data-action="App.previewTrustCenter"]');
    await page.waitForSelector('#tcPreview');
    const html = await page.evaluate(() => document.getElementById('tcPreview').srcdoc);
    assert.match(html, /Meridian Health/);
    assert.match(html, /Request security documents/);
    assert.match(html, /Certification in progress/);
    assert.match(html, /Northwind Cloud Hosting/, 'the vendors switched on are listed as sub-processors');
    assert.match(html, /Penetration test summary 2026/);
    assert.match(html, /Australia/);
    assert.equal(await page.evaluate(() => document.getElementById('tcPreview').getAttribute('sandbox')), '', 'the preview runs sandboxed');
    assert.deepEqual(errors, []);
    await page.close();
  });
  test('live preview controls, website kit and badge', async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.evaluate(() => window.App.go('trustcenter'));
    await page.waitForSelector('#tcPreview', { timeout: 5000 });
    assert.match(await page.evaluate(() => document.getElementById('tcPreview').srcdoc), /At a glance/, 'the preview shows on opening the page');
    await page.click('[data-action="App.setTrustPreview"][data-id="device:phone"]');
    assert.equal(await page.evaluate(() => document.querySelector('.tc-device').style.width), '390px');
    await page.click('[data-action="App.setTrustPreview"][data-id="theme:dark"]');
    assert.match(await page.evaluate(() => document.getElementById('tcPreview').srcdoc), /data-theme="dark"/);
    await page.click('[data-action="App.setTrustPreview"][data-id="variant:embed"]');
    assert.match(await page.evaluate(() => document.getElementById('tcPreview').srcdoc), /<base target="_blank">/);
    assert.equal(await page.evaluate(() => document.getElementById('tcPreview').getAttribute('sandbox')), '', 'still sandboxed');
    const publish = await page.locator('#tcPublish').innerText();
    assert.match(publish, /Put it on your website/);
    assert.match(await page.locator('#tcBadgeCode').inputValue(), /href="https:\/\/meridianhealth\.example\/trust\/"/);
    assert.match(await page.locator('#tcEmbedCode').inputValue(), /meridianhealth\.example\/trust\/embed\.html/);
    assert.equal(await page.locator('#tcBadgePreview a').count(), 1, 'the badge is previewed');
    await page.click('[data-action="App.setTrustBadgeStyle"][data-id="dark"]');
    assert.match(await page.locator('#tcBadgeCode').inputValue(), /background:#0f172a/);
    const dl = page.waitForEvent('download');
    await page.click('[data-action="App.downloadTrustCenter"]');
    assert.match((await dl).suggestedFilename(), /^trust-center-\d{4}-\d{2}-\d{2}\.html$/);
    const files = [];
    page.on('download', (d) => files.push(d.suggestedFilename()));
    await page.click('[data-action="App.downloadTrustWebsiteFiles"]');
    await page.waitForTimeout(1200);
    assert.deepEqual(files.sort(), ['embed.html', 'index.html']);
    assert.deepEqual(errors, []);
    await page.close();
  });
});
