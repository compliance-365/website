// "Answer the auditor" tour (/checkpoint-console/auditor-tour/): a browser
// walk-through as a visitor would do it, on a desktop and a phone, with a
// keyboard, with animation off and with script off. Needs a build (dist/);
// skipped without one, like test/dark-mode.test.mjs.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { startStaticServer } from '../helpers/two-windows.mjs';

const dist = fileURLToPath(new URL('../../dist/', import.meta.url));
const built = existsSync(dist + 'checkpoint-console/auditor-tour/index.html');
let chromium = null, skipReason = built ? null : 'no build (dist/) to serve';
if (!skipReason) { try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; } }
let srv = null, browser = null;
if (!skipReason) {
  srv = await startStaticServer(dist);
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });
const URL_ = () => srv.baseUrl + '/checkpoint-console/auditor-tour/index.html';
const inView = (p) => p.evaluate(() => { const r = document.querySelector('.at-step.at-cur .at-q').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; });

async function walk(p, how) {
  for (let i = 0; i < 5; i++) {
    assert.equal(await p.locator('.at-step.at-cur').count(), 1, 'one step at a time');
    assert.match(await p.locator('.at-step.at-cur .at-asks').innerText(), new RegExp(`${i + 1}\\s*OF 5`, 'i'), 'shows its place');
    assert.ok(await p.locator('.at-step.at-cur .at-answer').isHidden(), 'answer waits for the tap');
    if (how === 'keyboard') { await p.locator('.at-step.at-cur [data-hot]').focus(); await p.keyboard.press('Enter'); }
    else await p.locator('.at-step.at-cur [data-hot]').click();
    assert.ok(await p.locator('.at-step.at-cur .at-answer').isVisible(), 'answer shows after the tap');
    assert.ok(await inView(p), 'the auditor\u2019s question stays in view');
    assert.equal(await p.evaluate(() => document.activeElement.hasAttribute('data-next')), true, 'focus moves to Next');
    if (how === 'keyboard') await p.keyboard.press('Enter'); else await p.locator('.at-step.at-cur [data-next]').click();
  }
  assert.ok(await p.locator('#at-end').isVisible(), 'recap shows at the end');
  assert.equal(await p.locator('#at-end .at-recap li').count(), 5);
  assert.ok(await p.locator('#at-end a[href$="/book/"]').isVisible(), 'booking link');
}

describe('Answer the auditor tour', { skip: skipReason || false, timeout: 120000 }, () => {
  test('desktop, with the mouse', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }); const p = await ctx.newPage();
    await p.goto(URL_()); await walk(p, 'mouse'); await ctx.close();
  });
  test('desktop, keyboard only, animation off', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' }); const p = await ctx.newPage();
    await p.goto(URL_());
    assert.equal(await p.locator('.at-step.at-cur .at-hot').evaluate((e) => getComputedStyle(e).animationName), 'none');
    await walk(p, 'keyboard'); await ctx.close();
  });
  test('phone: no sideways scroll, the step fits the screen, the question stays in view', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true }); const p = await ctx.newPage();
    await p.goto(URL_());
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await walk(p, 'mouse');
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await ctx.close();
  });
  test('script off: every answer is on the page', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, javaScriptEnabled: false }); const p = await ctx.newPage();
    await p.goto(URL_());
    assert.equal(await p.locator('.at-answer:visible').count(), 5);
    assert.equal(await p.locator('.at-hot:visible').count(), 0);
    await ctx.close();
  });
});
