// Browser check of the DISP/IRAP system questions, the system security plan
// and the assessor pack (1.291.0, 1.295.0): DISP/IRAP alone, with ISO 27001
// and ISO 42001, a half-answered form, switched off again, and an
// ISO 27001-only tenant that must see no difference.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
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
    if (filePath.endsWith('/checkpoint/app.js')) body = Buffer.from(String(body).replace('  function orgProfileValue(key) {', '  window.__S = function () { return S; };\n  window.__RB = function () { return REPORT_BUILDERS; };\n  window.__rtp = function () { return renderTemplatesPicker(); };\n  window.__apply = function (t) { return applyOrgTokens(t); };\n  function orgProfileValue(key) {'));
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'application/octet-stream' });
    res.end(body);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  baseUrl = 'http://127.0.0.1:' + server.address().port;
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

const SYS = ['orgSysName', 'orgSysClassification', 'orgSysPurpose', 'orgSysBoundary', 'orgSysUsers', 'orgSysArchitecture', 'orgSysDataFlows', 'orgSysOwner', 'orgSysAO'];
const NEW_TITLES = ['Cyber Security Incident Response Plan (system)', 'Change and Configuration Management Plan (system)', 'Continuous Monitoring Plan (system)', 'Cyber Security Strategy'];

async function open(ents) {
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__S && window.__S().settings && window.__S().controls);
  await page.evaluate((e) => { const s = window.__S(); s.entitlements = e; }, ents);
  return { page, errors };
}
async function nextTo(page, titleRe) {
  for (let i = 0; i < 9; i++) {
    const t = await page.evaluate(() => (document.querySelector('#modalBox h3') || {}).textContent || '');
    if (titleRe.test(t)) return t;
    await page.locator('#modalBox button', { hasText: /^Next$/ }).click();
    await page.waitForTimeout(150);
  }
  throw new Error('step not reached');
}

describe('DISP/IRAP in the demo', { skip: skipReason || false }, () => {
  test('the new documents carry a visible marker until the system questions are answered, then none, and never a raw token', async () => {
    const { page, errors } = await open({ iso27001: true, dispirap: true });
    const ids = ['cyber-security-incident-response-plan', 'change-configuration-management-plan', 'continuous-monitoring-plan', 'cyber-security-strategy'];
    const blank = await page.evaluate((ids) => ids.map((id) => JSON.stringify(window.__apply(window.POLICY_TEMPLATES.find((t) => t.id === id)))), ids);
    blank.forEach((j, i) => { assert.ok(j.includes('[To be completed'), ids[i] + ' marks the gap'); assert.ok(!j.includes('{{'), ids[i] + ' no raw token'); });
    const answered = await page.evaluate((ids) => {
      const s = window.__S().settings;
      ['orgSysName', 'orgSysClassification', 'orgSysPurpose', 'orgSysBoundary', 'orgSysUsers', 'orgSysArchitecture', 'orgSysDataFlows', 'orgSysOwner', 'orgSysAO'].forEach((k) => { s[k] = 'Answer for ' + k; });
      return ids.map((id) => JSON.stringify(window.__apply(window.POLICY_TEMPLATES.find((t) => t.id === id))));
    }, ids);
    answered.forEach((j, i) => { assert.ok(!j.includes('[To be completed: System name'), ids[i]); assert.ok(!j.includes('{{'), ids[i]); });
    assert.ok(answered[0].includes('Answer for orgSysName'));
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('DISP/IRAP alone: the questionnaire ends with the system step, a half-answered form saves, blanks stay marked', async () => {
    const { page, errors } = await open({ dispirap: true });
    await page.evaluate(() => { window._wiz = App.orgProfileWizard(); });
    const title = await nextTo(page, /The system being assessed/);
    assert.match(title, /\(6 of 6\)/);
    const n = await page.locator('#modalBox textarea, #modalBox input[type=text]').count();
    assert.ok(n >= 9, 'nine system questions, found ' + n);
    await page.locator('#modalBox input[type=text]').first().fill('Contoso Secure Portal');
    await page.locator('#modalBox button', { hasText: /^Save$/ }).click();
    await page.waitForTimeout(800);
    const saved = await page.evaluate((k) => { const s = window.__S().settings; return k.map((x) => s[x] || ''); }, SYS);
    assert.equal(saved[0], 'Contoso Secure Portal');
    assert.equal(saved.filter(Boolean).length, 1, 'only the answered one is stored');
    const ssp = await page.evaluate(() => window.__RB().ssp());
    const html = ssp.sections.map((s) => s.html).join('');
    assert.match(html, /Contoso Secure Portal/);
    assert.equal((html.match(/\[To be completed: /g) || []).length >= 8, true);
    assert.match(html, /8 of 9 system questions are still unanswered/);
    assert.match(html, /did not help prepare the system/);
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('DISP/IRAP with ISO 27001 and ISO 42001: the system step is step 7 of 7', async () => {
    const { page, errors } = await open({ iso27001: true, iso42001: true, dispirap: true });
    await page.evaluate(() => { window._wiz = App.orgProfileWizard(); });
    const title = await nextTo(page, /The system being assessed/);
    assert.match(title, /\(7 of 7\)/);
    await page.locator('#modalBox button', { hasText: /^Cancel$/ }).click();
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('an ISO 27001-only tenant sees no system step, no new documents, no empty plan, and the same answer count', async () => {
    const { page, errors } = await open({ iso27001: true });
    await page.evaluate(() => { window._wiz = App.orgProfileWizard(); });
    await page.waitForSelector('#modalBox h3');
    const first = await page.evaluate(() => document.querySelector('#modalBox h3').textContent);
    assert.match(first, /\(1 of 5\)/);
    await page.locator('#modalBox button', { hasText: /^Cancel$/ }).click();
    const r = await page.evaluate((titles) => {
      window.__rtp();
      const opts = Array.from(document.querySelectorAll('#tplSelect option')).map((o) => o.textContent);
      return { hit: titles.filter((t) => opts.some((o) => o.indexOf(t) !== -1)), n: opts.length, ssp: window.__RB().ssp().sections.length };
    }, NEW_TITLES);
    assert.deepEqual(r.hit, []);
    assert.equal(r.ssp, 0);
    assert.ok(r.n > 10);
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('a DISP/IRAP tenant is offered the four new documents', async () => {
    const { page, errors } = await open({ iso27001: true, dispirap: true });
    const hit = await page.evaluate((titles) => {
      window.__rtp();
      const opts = Array.from(document.querySelectorAll('#tplSelect option')).map((o) => o.textContent);
      return titles.filter((t) => opts.some((o) => o.indexOf(t) !== -1));
    }, NEW_TITLES);
    assert.deepEqual(hit, NEW_TITLES);
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('assessor pack (1.295.0): downloads the four files with the ISM sample rows, and says so plainly when the controls are not on the register', async () => {
    const { page, errors } = await open({ iso27001: true, dispirap: true });
    const none = await page.evaluate(async () => { await App.irapAssessorPack(); return /Switch on Prepare for an IRAP assessment/.test(document.body.textContent); });
    assert.equal(none, true);
    await page.evaluate(async () => { await App.setDispIrapIsm('protected'); });
    await page.waitForTimeout(500);
    const r = await page.evaluate(async () => {
      let blob = null;
      const orig = URL.createObjectURL;
      URL.createObjectURL = (b) => { blob = b; return orig.call(URL, b); };
      await App.irapAssessorPack();
      URL.createObjectURL = orig;
      if (!blob) return null;
      const txt = new TextDecoder('latin1').decode(new Uint8Array(await blob.arrayBuffer()));
      return ['irap-controls-matrix.csv', 'irap-evidence-index.csv', 'irap-plan-of-action-and-milestones.csv', 'README.txt'].filter((n) => txt.indexOf(n) !== -1);
    });
    assert.deepEqual(r, ['irap-controls-matrix.csv', 'irap-evidence-index.csv', 'irap-plan-of-action-and-milestones.csv', 'README.txt']);
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('scan links (1.298.0): a passing scan suggests In progress, a person confirms it, and an ISO 27001-only tenant gets nothing', async () => {
    const { page, errors } = await open({ iso27001: true, dispirap: true });
    await page.evaluate(async () => { await App.setDispIrapIsm('protected'); });
    await page.waitForTimeout(500);
    await page.evaluate(async () => { await App.runScan(); });
    await page.waitForTimeout(1500);
    const prop = await page.evaluate(() => window.__S().dispirapProposed.map((p) => [p.code, p.from, p.to]));
    assert.ok(prop.length >= 1, 'the demo scan proposes at least one ISM status');
    assert.ok(prop.every((p) => p[2] !== 'Implemented'), 'a partial link never suggests Implemented');
    const code = prop[0][0];
    await page.evaluate(async (c) => { await App.confirmDispirapSuggestion(c); }, code);
    const after = await page.evaluate((c) => ({ st: window.__S().controls.find((x) => x.fw === 'dispirap' && x.id === c).st, left: window.__S().dispirapProposed.length }), code);
    assert.equal(after.st, 'In progress');
    assert.equal(after.left, prop.length - 1);
    const only = await open({ iso27001: true });
    await only.page.evaluate(async () => { await App.runScan(); });
    await only.page.waitForTimeout(1500);
    assert.equal(await only.page.evaluate(() => window.__S().dispirapProposed.length), 0);
    assert.deepEqual(errors, []);
    assert.deepEqual(only.errors, []);
    await only.page.close();
    await page.close();
  });

  test('ISM controls switched on then off again: the plan and the plan follows', async () => {
    const { page, errors } = await open({ iso27001: true, dispirap: true });
    const off = await page.evaluate(() => window.__RB().ssp().sections.map((s) => s.heading));
    assert.ok(off.some((h) => /System description/.test(h)));
    assert.ok(off.some((h) => /Plan of action and milestones/.test(h)));
    // On: the demo's sample ISM rows go onto the register.
    await page.evaluate(async () => { await App.setDispIrapIsm('protected'); });
    await page.waitForTimeout(500);
    const on = await page.evaluate(() => window.__RB().ssp().sections.map((s) => s.heading));
    assert.ok(on.some((h) => /Controls by ISM guideline/.test(h)));
    await page.evaluate(async () => { await App.setDispIrapIsm('off'); });
    await page.waitForTimeout(300);
    const after = await page.evaluate(() => window.__RB().ssp().sections.map((s) => s.heading));
    assert.ok(after.some((h) => /System description/.test(h)));
    assert.ok(!after.some((h) => /Controls by ISM guideline/.test(h)), 'hidden again');
    assert.deepEqual(errors, []);
    await page.close();
  });
});
