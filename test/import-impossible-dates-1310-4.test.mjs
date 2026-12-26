// 1.310.4: an imported Due date or certificate expiry must be a day that
// exists. 31/02/2027 and 2027-13-45 used to be accepted and then showed as
// "Invalid Date". Same in live 1.281.1.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';

let chromium = null, skipReason = null, browser = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
if (!skipReason) {
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); });
const pageUrl = new URL('../public/checkpoint/index.html', import.meta.url).href + '?demo=1';

const csv = [
  'Title,Due',
  'Good ISO date,2027-02-28',
  'Good Australian date,3/4/2027',
  'Leap day ok,29/02/2028',
  'No such day,31/02/2027',
  'No such month,2027-13-45',
  'Not a leap year,29/02/2027'
].join('\n');

describe('importing actions with dates', { skip: skipReason || false }, () => {
  test('only days that exist are accepted; the others are listed as skipped', async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(pageUrl, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    await page.keyboard.press('Escape');
    const chooser = page.waitForEvent('filechooser');
    await page.evaluate(() => { window.App.importCsv('actions'); });
    await (await chooser).setFiles({ name: 'actions.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await page.waitForSelector('#modalBox', { state: 'visible' });
    const text = await page.locator('#modalBox').innerText();
    assert.match(text, /3 new actions ready to add/);
    assert.match(text, /3 rows will be skipped/);
    for (const line of [5, 6, 7]) assert.match(text, new RegExp('Line ' + line + ' \\u2014 Due must be a date'));
    assert.deepEqual(errors, []);
    await page.close();
  });
});
