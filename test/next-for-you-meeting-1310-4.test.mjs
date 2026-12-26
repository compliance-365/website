// 1.310.4: the "Next for you" line on My tasks no longer tells staff about
// the leadership security meeting (they are not asked to it), and a date
// already passed is never called "the next thing".
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
test('the meeting is offered only when it is still to come and the person is not staff', () => {
  assert.match(app, /if \(nx && nx\.date && nx\.date >= today && !RESTRICTED_ACCESS\) up\.push\(\{ label: 'the leadership security meeting'/);
});

let chromium = null, skipReason = null, browser = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
if (!skipReason) {
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); });
const pageUrl = new URL('../public/checkpoint/index.html', import.meta.url).href + '?demo=1&role=restricted';

describe('staff My tasks', { skip: skipReason || false }, () => {
  test('never names the leadership security meeting', async () => {
    const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(pageUrl);
    await page.waitForSelector('#v-mytasks.on #myTasksBody .card');
    const text = await page.locator('#v-mytasks').innerText();
    assert.doesNotMatch(text, /leadership security meeting/i);
    assert.deepEqual(errors, []);
    await page.close();
  });
});
