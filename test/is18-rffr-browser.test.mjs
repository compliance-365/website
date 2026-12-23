// Browser check of the IS18 and RFFR documents: offered only to tenants that
// hold the scheme, built by the real generator without errors or raw tokens,
// and an ISO 27001-only tenant sees no difference.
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
    if (filePath.endsWith('/checkpoint/app.js')) body = Buffer.from(String(body).replace('  function orgProfileValue(key) {', '  window.__S = function () { return S; };\n  window.__rtp = function () { return renderTemplatesPicker(); };\n  window.__build = function (t) { return buildTemplateHtml(effectivePolicyContent(t, t.title + \'.html\'), { clientLabel: \'Test Agency\', owner: \'Owner\', generatedDate: \'1 January 2027\', reviewDate: \'2027-12-01\' }); };\n  function orgProfileValue(key) {'));
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'application/octet-stream' });
    res.end(body);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  baseUrl = 'http://127.0.0.1:' + server.address().port;
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

const IS18 = ['IS18 Annual Return and Attestation Procedure', 'Operational Maturity Uplift Plan', 'Incident Reporting and Simulation Procedure (IS18)', 'IS18 Applicability, Departures and Change Procedure', 'Essential Eight Target Maturity Statement (IS18)'];
const RFFR = ['RFFR Security Programme Description', 'RFFR Notifications and Lifecycle Procedure', 'RFFR Third Party, AI and Data Sovereignty Procedure', 'RFFR Personnel Screening Procedure'];

async function offered(ents) {
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__S && window.__S().settings && window.__S().controls);
  const opts = await page.evaluate((e) => {
    window.__S().entitlements = e;
    window.__rtp();
    return Array.from(document.querySelectorAll('#tplSelect option')).map((o) => o.textContent);
  }, ents);
  return { page, errors, opts };
}
const listed = (opts, titles) => titles.filter((t) => opts.some((o) => o.indexOf(t) !== -1));

describe('IS18 and RFFR documents in the demo', { skip: skipReason || false }, () => {
  test('an IS18 tenant is offered the five IS18 documents and none of the RFFR ones', async () => {
    const { page, errors, opts } = await offered({ iso27001: true, is18: true });
    assert.deepEqual(listed(opts, IS18), IS18);
    assert.deepEqual(listed(opts, RFFR), []);
    assert.deepEqual(errors, []);
    await page.close();
  });
  test('an RFFR tenant is offered the four RFFR documents and none of the IS18 ones', async () => {
    const { page, errors, opts } = await offered({ iso27001: true, rffr: true });
    assert.deepEqual(listed(opts, RFFR), RFFR);
    assert.deepEqual(listed(opts, IS18), []);
    assert.deepEqual(errors, []);
    await page.close();
  });
  test('an ISO 27001-only tenant, and a DISP/IRAP tenant, see none of them', async () => {
    for (const ents of [{ iso27001: true }, { iso27001: true, dispirap: true }]) {
      const { page, errors, opts } = await offered(ents);
      assert.deepEqual(listed(opts, IS18.concat(RFFR)), []);
      assert.ok(opts.length > 10);
      assert.deepEqual(errors, []);
      await page.close();
    }
  });
  test('every new document builds without errors, raw tokens or empty sections', async () => {
    const { page, errors } = await offered({ iso27001: true, is18: true, rffr: true });
    const html = await page.evaluate((titles) => titles.map((ti) => {
      const t = window.POLICY_TEMPLATES.find((x) => x.title === ti);
      return { ti, html: window.__build(t) };
    }), IS18.concat(RFFR));
    html.forEach((h) => {
      assert.ok(h.html.length > 3000, h.ti);
      assert.ok(!h.html.includes('{{'), h.ti + ' raw token');
      assert.ok(!h.html.includes('undefined'), h.ti + ' undefined');
      assert.ok(h.html.includes('Helps satisfy'), h.ti);
    });
    assert.deepEqual(errors, []);
    await page.close();
  });
});
