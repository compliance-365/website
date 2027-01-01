/* Records the five stills for the "Answer the auditor" tour
 * (src/pages/checkpoint-console/auditor-tour.astro) from the public demo.
 *   npm run build && (cd dist && python3 -m http.server 4400) &
 *   node scripts/capture-tour-stills.mjs
 * Writes 1280 and 640 wide WebPs to public/assets/checkpoint-tour/.
 * Screens shown must exist in the version clients get (check VERSION).
 */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const BASE = process.env.CLIP_BASE || 'http://localhost:4400/checkpoint/';
const OUT = 'public/assets/checkpoint-tour';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || '/opt/pw-browsers/chromium' });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: 'Explore the demo' }).first().click();
await page.waitForTimeout(2500);
const STEPS = [
  ['risks', async () => {}],
  ['scan', async () => { await page.getByRole('button', { name: /Run scan now/ }).first().click(); await page.waitForTimeout(9500); }],
  ['actions', async () => {}],
  ['soa', async () => { await page.evaluate(() => { window.scrollTo(0, 640); document.querySelectorAll('*').forEach((e) => { if (e.scrollHeight > e.clientHeight + 200 && getComputedStyle(e).overflowY !== 'visible') e.scrollTop = 640; }); }); await page.waitForTimeout(800); }],
  ['audits', async () => {}],
];
for (const [name, run] of STEPS) {
  await page.evaluate((v) => window.App.go(v), name);
  await page.waitForTimeout(2000);
  await run();
  const png = `/tmp/tour-${name}.png`;
  await page.screenshot({ path: png });
  for (const w of [1280, 640]) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-vf', `scale=${w}:-2`, '-c:v', 'libwebp', '-quality', '72', `${OUT}/${name}-${w}.webp`]);
}
await browser.close();
