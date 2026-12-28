import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { startStaticServer } from './helpers/two-windows.mjs';

/* 1.306.0: the Dashboard lead card tells the truth. Its percentage is the same count the Audit ready? screen
   and the Statement of Applicability use, it never calls itself a forecast, and its next step comes from the
   plan the client actually has (the first milestone not done), not from a fixed sentence. */
let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let server = null, baseUrl = '', browser = null;
if (!skipReason) {
  ({ server, baseUrl } = await startStaticServer());
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

describe('dashboard lead card 1.306.0', { skip: skipReason || false }, () => {
  test('percentage, honesty line and next step match the rest of the app', async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1&view=dashboard', { waitUntil: 'networkidle' });
    await page.waitForSelector('#dashHeadline .dh-hero');
    const hero = await page.locator('#dashHeadline .dh-hero').innerText();
    const pct = (hero.match(/(\d+)\s*%/) || [])[1];
    assert.ok(pct, 'the card shows a percentage');
    assert.match(hero, /controls in place/i);
    assert.match(hero, /not a forecast of your audit/i);
    assert.doesNotMatch(hero, /ready for (certification|the audit)/i, 'a controls count is never called readiness');
    // The same percentage on the Controls Implemented ring, the Statement of Applicability and Audit ready?.
    const ring = await page.locator('#dashCharts').innerText();
    assert.match(ring, new RegExp('\\b' + pct + '%'));
    await page.evaluate(() => window.App.go('auditready'));
    await page.waitForSelector('#v-auditready .ar-tabs');
    assert.match(await page.locator('#v-auditready').innerText(), new RegExp(pct + '%'));
    // Next step: the first milestone on the plan that is not done.
    await page.evaluate(() => window.App.go('dash'));
    await page.waitForSelector('#dashHeadline .dh-next');
    const next = await page.locator('#dashHeadline .dh-next').innerText();
    const firstOpen = await page.$$eval('.cr-list li:not(.cr-done)', (els) => (els[0] ? els[0].querySelector('span').textContent : ''));
    assert.ok(firstOpen, 'the road to certification has an open milestone');
    assert.ok(next.indexOf(firstOpen.replace(/ \(projected\)$/, '')) !== -1, 'next step "' + next + '" names "' + firstOpen + '"');
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('the Actions register shows the owner and status on a 1280px laptop screen, the table fits its card and Complete is reachable', async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1&view=actions', { waitUntil: 'networkidle' });
    await page.waitForSelector('#v-actions table tbody tr');
    const m = await page.evaluate(() => {
      const t = document.querySelector('#v-actions table');
      const own = t.querySelector('input[aria-label^="Owner of"]');
      const st = t.querySelector('select[aria-label^="Status of"]');
      const cb = t.querySelector('button[data-action="App.complete"]').getBoundingClientRect();
      return { completeRight: cb.right, vw: window.innerWidth, owner: own.getBoundingClientRect().width, status: st.getBoundingClientRect().width, table: t.getBoundingClientRect().width, card: t.closest('.card').getBoundingClientRect().width };
    });
    assert.ok(m.owner >= 70, 'owner box is wide enough to read a name (' + m.owner + 'px)');
    assert.ok(m.status >= 85, 'status list shows its word (' + m.status + 'px)');
    assert.ok(m.completeRight <= m.vw, 'the Complete button is on screen without scrolling sideways (' + Math.round(m.completeRight) + ' of ' + m.vw + ')');
    assert.ok(m.table <= m.card + 1, 'the table fits inside its card (' + m.table + ' in ' + m.card + ')');
    await page.close();
  });

  test('a dialog error is shown beside its field and in view (Retire an asset, small window)', async () => {
    const page = await browser.newPage({ viewport: { width: 1100, height: 520 } });
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.evaluate(() => window.App.go('assets'));
    await page.waitForSelector('#assetMissingQueue .asset-queue');
    await page.click('#assetRows button[data-action="App.openAsset"][data-id="AST-007"]');
    await page.click('#drawer button[data-action="App.retireAsset"]');
    await page.fill('#modalBox input[placeholder="https://"]', 'TEST');
    await page.locator('#modalBox .m-btns .btn:not(.ghost)').click();
    const err = page.locator('#modalBox .m-error.show');
    assert.match(await err.innerText(), /must start with https:\/\//);
    const where = await page.evaluate(() => {
      const e = document.querySelector('#modalBox .m-error.show').getBoundingClientRect();
      const f = document.querySelector('#modalBox input[placeholder="https://"]');
      return { inView: e.top >= 0 && e.bottom <= window.innerHeight, besideField: f.parentNode.contains(document.querySelector('#modalBox .m-error')), invalid: f.getAttribute('aria-invalid') };
    });
    assert.ok(where.inView, 'the message is on screen');
    assert.ok(where.besideField, 'the message sits with the evidence link field');
    assert.equal(where.invalid, 'true');
    await page.close();
  });

  test('Record who determined the controls: all blank clears it, partly filled says what is missing', async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1&view=frameworks', { waitUntil: 'networkidle' });
    const open = async () => { await page.click('[data-action="App.recordIsmDetermination"]'); await page.waitForSelector('#modalBox.open'); };
    const save = () => page.locator('#modalBox .m-btns .btn:not(.ghost)').click();
    await open();
    await page.fill('#modalBox input[type=text]', 'A Person, CISO'); await page.fill('#modalBox input[type=date]', '2026-12-01'); await page.fill('#modalBox textarea', 'Because');
    await save(); await page.waitForTimeout(300);
    await open();
    await page.fill('#modalBox input[type=text]', '');
    await save();
    assert.match(await page.locator('#modalBox .m-error.show').innerText(), /Still to add: who determined it\b/);
    assert.equal(await page.locator('#modalBox.open').count(), 1, 'stays open and says why');
    await page.fill('#modalBox input[type=date]', ''); await page.fill('#modalBox textarea', '');
    await save(); await page.waitForTimeout(300);
    assert.equal(await page.locator('#modalBox.open').count(), 0, 'all blank saves');
    await open();
    assert.equal(await page.locator('#modalBox input[type=text]').inputValue(), '', 'the record is cleared');
    await page.close();
  });
});
