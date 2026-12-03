// The supplier questionnaire page renders questions from whichever
// *.azurewebsites.net host its link names, so a crafted link could point
// it at an attacker's own Function App. Found in the December 2026
// internal security test: a question id was written into the page
// unescaped, which ran the attacker's script on our own domain. The page
// now drops ids that are not plain identifiers, escapes them as well, and
// carries a strict Content Security Policy.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
const PUBLIC_DIR = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
let server = null, baseUrl = '', browser = null;
if (!skipReason) {
  server = createServer(async (req, res) => {
    // Serve only files inside public/: a request path cannot climb out of it.
    const filePath = resolve(PUBLIC_DIR, '.' + normalize('/' + decodeURIComponent(req.url.split('?')[0])));
    if (!filePath.startsWith(PUBLIC_DIR + sep)) { res.writeHead(403); res.end(); return; }
    const st = await stat(filePath).catch(() => null);
    if (!st || st.isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'application/octet-stream' });
    res.end(await readFile(filePath));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  baseUrl = 'http://127.0.0.1:' + server.address().port;
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

const HOST = 'attacker-fn.azurewebsites.net';
function questionnaire(securityQuestions) {
  return { ok: true, name: 'Acme', from: { name: 'TLC' }, questions: {
    security: { label: 'Security', questions: securityQuestions },
    privacy: { label: 'Privacy', questions: [{ id: 'privacyPolicy', type: 'yesno', label: 'Privacy policy?' }] },
    ai: { label: 'AI', questions: [{ id: 'usesAi', type: 'yesno', label: 'Do you use AI?' }] } } };
}
async function open(body) {
  const page = await browser.newPage();
  const fired = [];
  await page.exposeFunction('pwned', (x) => { fired.push(x); });
  await page.route('https://' + HOST + '/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(body) }));
  await page.goto(baseUrl + '/checkpoint/vendor-questionnaire.html?token=t&api=' + HOST);
  await page.waitForSelector('h1');
  await page.waitForTimeout(300);
  return { page, fired };
}

describe('supplier questionnaire page', { skip: skipReason || false }, () => {
  test('a question id carrying markup is dropped and nothing runs', async () => {
    const { page, fired } = await open(questionnaire([
      { id: 'x"><img src=x onerror="pwned(1)">', type: 'text', label: 'Evil' },
      { id: 'mfa', type: 'yesno', label: 'Do you use MFA?' }]));
    assert.deepEqual(fired, []);
    assert.equal(await page.locator('img').count(), 0);
    assert.deepEqual(await page.locator('[data-qid]').evaluateAll((els) => els.map((e) => e.dataset.qid)), ['mfa', 'privacyPolicy', 'usesAi']);
    await page.close();
  });

  test('an ordinary questionnaire still renders and saves a draft under its policy', async () => {
    const { page } = await open(questionnaire([{ id: 'mfa', type: 'yesno', label: 'Do you use MFA?' }, { id: 'certs', type: 'text', label: 'Certifications' }]));
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.selectOption('#q_mfa', 'No');
    assert.ok(await page.locator('#nb_mfa.on').count(), 'the comment box opens for a No');
    await page.fill('#q_certs', 'ISO 27001');
    await page.waitForTimeout(600);
    assert.match(await page.textContent('#pText'), /2 of 4 answered/);
    assert.deepEqual(errors, []);
    await page.close();
  });
});
