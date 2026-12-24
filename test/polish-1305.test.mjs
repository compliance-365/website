import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';

/* 1.305.0: the page help reads as separate lines, and the "Top management decides" tag is a small tag. */
import { startStaticServer } from './helpers/two-windows.mjs';

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let server = null, baseUrl = '', browser = null;
if (!skipReason) {
  ({ server, baseUrl } = await startStaticServer());
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

describe('polish 1.305.0', { skip: skipReason || false }, () => {
  test('page help has each part on its own line; the top-management tag is not stretched', async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1&view=risks', { waitUntil: 'networkidle' });
    await page.waitForSelector('#v-risks .pg-about > summary');
    await page.click('#v-risks .pg-about > summary');
    const tops = await page.$$eval('#v-risks .page-guide p b', (els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
    assert.ok(tops.length >= 2, 'the "What you do here" and "How to" labels');
    assert.equal(new Set(tops).size, tops.length, 'every label starts its own line');
    await page.evaluate(() => window.App.go('start'));
    await page.waitForSelector('.gb-top');
    const w = await page.$eval('.gb-top', (e) => ({ tag: e.getBoundingClientRect().width, row: e.parentElement.getBoundingClientRect().width }));
    assert.ok(w.tag < w.row * 0.6, 'the tag is sized to its words, not the row (' + w.tag + ' of ' + w.row + ')');
    assert.deepEqual(errors, []);
    await page.close();
  });
});
