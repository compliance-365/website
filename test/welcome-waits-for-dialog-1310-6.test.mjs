// 1.310.6: the first-time Welcome tour waits while a dialog is open. Before, it
// opened 400 ms after the first screen drew and replaced whatever dialog the
// person had just opened (and anything typed in it).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { join } from 'node:path';

let chromium = null, skipReason = null, browser = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
if (!skipReason) {
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); });
const url = pathToFileURL(join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public', 'checkpoint', 'index.html')).href + '?demo=1&welcome=1';

test('the Welcome tour does not replace a dialog that is already open', { skip: skipReason || false }, async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  // Make the tour's 400 ms wait long enough to open a dialog first.
  await page.addInitScript(() => { const st = window.setTimeout; window.setTimeout = (fn, ms, ...a) => st(fn, ms === 400 ? 2500 : ms, ...a); });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.App && document.querySelector('.view.on'));
  await page.evaluate(() => { window._mine = showModal({ title: 'My own dialog', message: 'Half-typed thoughts', confirmText: 'Done' }); });
  await page.waitForTimeout(4500);
  assert.equal(await page.locator('#modalBox h3').innerText(), 'My own dialog', 'the tour did not replace it');
  await page.locator('#modalBox button', { hasText: 'Done' }).click();
  assert.equal(await page.evaluate(() => window._mine), true, 'the dialog still answered its caller');
  await page.waitForFunction(() => /Welcome to Checkpoint/.test((document.querySelector('#modalBox h3') || {}).textContent || ''), null, { timeout: 8000 });
  assert.deepEqual(errors, []);
  await page.close();
});
