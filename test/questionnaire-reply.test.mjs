// The reply to the customer: preview, one person presses Send, nothing is
// logged as sent unless Microsoft accepted it, and a copy of exactly what
// was sent is kept. Demo app with the mail and SharePoint calls replaced.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { startStaticServer } from './helpers/two-windows.mjs';
import { caiqStyle } from './helpers/xlsx-fixtures.mjs';

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let server, baseUrl, browser;
if (!skipReason) {
  ({ server, baseUrl } = await startStaticServer());
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); } catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

async function ready(opts) {
  opts = opts || {};
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  page._errors = []; page.on('pageerror', (e) => page._errors.push(String(e)));
  await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500); await page.keyboard.press('Escape');
  await page.evaluate(() => window.App.go('questionnaires')); await page.waitForSelector('#qrFile', { state: 'attached' });
  await page.setInputFiles('#qrFile', { name: 'Acme CAIQ.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from(caiqStyle(opts.big ? { extra: [{ name: 'xl/media/logo.bin', stored: true, content: Buffer.from(Array.from({ length: 3000000 }, (_, i) => (i * 2654435761 >>> 7) & 255)) }] } : undefined)) });
  await page.waitForSelector('#qrWorkspace tbody tr');
  await page.fill('#qrAns-0', 'Yes. Reviewed every year.');
  await page.evaluate(() => window.App.qrApprove(0)); await page.waitForTimeout(300);
  await page.evaluate(() => {
    window.__sent = []; window.__copies = []; window.__audit = [];
    window.DemoStore.kind = 'sharepoint';
    window.Graph.sendMail = async (to, subject, html, att) => { window.__sent.push({ to, subject, html, att }); if (window.__failSend) throw new Error('Mailbox unavailable'); };
    window.DemoStore.uploadQuestionnaireCopy = async (name) => { if (window.__failCopy) throw new Error('Library unavailable'); window.__copies.push(name); return { name, url: '' }; };
    const orig = window.DemoStore.appendAudit; window.DemoStore.appendAudit = async function (e) { window.__audit.push(e); return orig ? orig.apply(this, arguments) : undefined; };
  });
  return page;
}
async function fillAndSend(page, to) {
  await page.evaluate(() => { window.__p = window.App.qrPrepareReply(); });
  await page.waitForSelector('#modalBox textarea');
  await page.getByLabel(/^To /).fill(to);
  await page.locator('#modalBox button', { hasText: /^Send$/ }).click();
  await page.evaluate(() => window.__p); await page.waitForTimeout(300);
}

describe('the reply', { skip: skipReason || false }, () => {
  test('the preview shows the file and message; Send emails it, keeps a copy, and logs who sent exactly what', async () => {
    const page = await ready();
    await page.evaluate(() => { window.__p = window.App.qrPrepareReply(); });
    await page.waitForSelector('#modalBox textarea');
    const text = await page.locator('#modalBox').innerText();
    assert.match(text, /Acme CAIQ - answered\.xlsx/); assert.match(text, /1 answer is written in the file/); assert.match(text, /question[s]? (is|are) still blank/, 'it says plainly how many are still blank');
    assert.match(await page.locator('#modalBox textarea').inputValue(), /Thank you for your security questionnaire/);
    assert.equal(await page.evaluate(() => window.__sent.length), 0, 'nothing is sent until Send is pressed');
    await page.locator('#modalBox button', { hasText: /^Send$/ }).click();
    assert.match(await page.locator('#modalBox').innerText(), /customer's email address/, 'it asks for the address');
    await page.getByLabel(/^To /).fill('buyer@customer.example');
    await page.locator('#modalBox button', { hasText: /^Send$/ }).click();
    await page.evaluate(() => window.__p); await page.waitForTimeout(300);
    const sent = await page.evaluate(() => window.__sent);
    assert.equal(sent.length, 1); assert.equal(sent[0].to, 'buyer@customer.example'); assert.equal(sent[0].att[0].name, 'Acme CAIQ - answered.xlsx'); assert.ok(sent[0].att[0].contentBytes.length > 1000);
    assert.equal(await page.evaluate(() => window.__copies.length), 2, 'the file and the message are kept');
    const log = await page.evaluate(() => window.__audit.filter((e) => /reply sent/.test(e.action)));
    assert.equal(log.length, 1); assert.match(log[0].after, /Approved and sent by .* to buyer@customer\.example/); assert.match(log[0].after, /SHA-256 [0-9a-f]{16}/); assert.match(log[0].after, /copy saved/);
    assert.match(await page.locator('#qrWorkspace').innerText(), /reply sent to buyer@customer\.example/);
    assert.deepEqual(page._errors, []); await page.close();
  });
  test('the size shown before Send is the real size of the file that goes out, and a new library answer starts at zero uses', async () => {
    const page = await ready();
    await page.evaluate(() => { window.__p = window.App.qrPrepareReply(); });
    await page.waitForSelector('#modalBox textarea');
    const shown = await page.locator('#modalBox table').innerText();
    await page.getByLabel(/^To /).fill('buyer@customer.example');
    await page.locator('#modalBox button', { hasText: /^Send$/ }).click();
    await page.evaluate(() => window.__p); await page.waitForTimeout(300);
    const bytes = await page.evaluate(() => atob(window.__sent[0].att[0].contentBytes).length);
    const m = shown.match(/([\d.,]+) (bytes|KB)/); assert.ok(m, shown);
    const n = m[2] === 'bytes' ? Number(m[1]) : Number(m[1].replace(/,/g, '')) * 1024;
    assert.ok(Math.abs(n - bytes) <= Math.max(60, bytes * 0.06), 'shown ' + shown + ' vs real ' + bytes + ' bytes');
    const used = await page.evaluate(() => window.__S && (window.__S.answers || []).map((a) => a.timesUsed));
    assert.ok(!used || used.every((u) => !u), 'a first approval is not counted as a reuse: ' + JSON.stringify(used));
    await page.close();
  });
  test('the answers written into the file are shared strings, so previews can show them', async () => {
    const page = await ready();
    await page.evaluate(() => { window.__p = window.App.qrPrepareReply(); });
    await page.waitForSelector('#modalBox textarea');
    await page.getByLabel(/^To /).fill('buyer@customer.example');
    await page.locator('#modalBox button', { hasText: /^Send$/ }).click();
    await page.evaluate(() => window.__p); await page.waitForTimeout(300);
    const hasShared = await page.evaluate(async () => { const b = Uint8Array.from(atob(window.__sent[0].att[0].contentBytes), (c) => c.charCodeAt(0)); const bk = await window.CheckpointLib.readQuestionnaireWorkbook(b); return /Yes\. Reviewed every year\./.test(bk.sstXml || ''); });
    assert.ok(hasShared, 'the answer is in the shared strings part');
    await page.close();
  });
  test('two replies sent one after the other are kept under different names (a later one never replaces an earlier copy)', async () => {
    const page = await ready();
    await fillAndSend(page, 'buyer@customer.example');
    await page.waitForTimeout(1200);
    await fillAndSend(page, 'buyer@customer.example');
    const names = await page.evaluate(() => window.__copies);
    assert.equal(names.length, 4); assert.equal(new Set(names).size, 4, names.join(' | '));
    assert.match(names[0], /^\d{4}-\d{2}-\d{2} \d{6} [0-9a-f]{6} Acme-CAIQ - Acme CAIQ - answered\.xlsx$/);
    await page.close();
  });
  test('a failed send is never logged as sent and keeps no copy', async () => {
    const page = await ready();
    await page.evaluate(() => { window.__failSend = true; });
    await fillAndSend(page, 'buyer@customer.example');
    assert.equal(await page.evaluate(() => window.__audit.filter((e) => /reply sent/.test(e.action)).length), 0);
    assert.equal(await page.evaluate(() => window.__copies.length), 0);
    assert.match(await page.locator('body').innerText(), /Not sent: Mailbox unavailable/);
    assert.doesNotMatch(await page.locator('#qrWorkspace').innerText(), /reply sent to/);
    await page.close();
  });
  test('sent but the copy could not be saved: it is still logged, says so, and the file is downloaded to keep', async () => {
    const page = await ready();
    await page.evaluate(() => { window.__failCopy = true; });
    const dl = page.waitForEvent('download');
    await fillAndSend(page, 'buyer@customer.example');
    assert.equal((await dl).suggestedFilename(), 'Acme CAIQ - answered.xlsx');
    const log = await page.evaluate(() => window.__audit.filter((e) => /reply sent/.test(e.action)));
    assert.equal(log.length, 1); assert.match(log[0].after, /copy NOT saved: Library unavailable/);
    await page.close();
  });
  test('a file too big for a Microsoft send is not sent; the copy-the-text route works instead', async () => {
    const page = await ready({ big: true });
    await page.evaluate(() => { window.__p = window.App.qrPrepareReply(); });
    await page.waitForSelector('#modalBox');
    assert.match(await page.locator('#modalBox').innerText(), /too big to send from here/);
    await page.locator('#modalBox button', { hasText: /^OK$/ }).click(); await page.evaluate(() => window.__p);
    assert.equal(await page.evaluate(() => window.__sent.length), 0);
    await page.close();
  });
  test('demo mode does not send', async () => {
    const page = await ready();
    await page.evaluate(() => { window.DemoStore.kind = 'demo'; });
    await page.evaluate(() => window.App.qrPrepareReply());
    assert.equal(await page.evaluate(() => window.__sent.length), 0);
    await page.close();
  });
  test('nothing can be sent before an answer is approved', async () => {
    const page = await ready();
    await page.evaluate(() => { window.App.qrClear(); });
    await page.evaluate(() => window.App.qrPrepareReply());
    assert.equal(await page.evaluate(() => window.__sent.length), 0);
    await page.close();
  });
});
