/* Records the four stills for the pinned scroll story (home and Checkpoint
 * pages) from the public demo tenant: scan, risks found, actions, audit-ready.
 *   npm run build && (cd dist && python3 -m http.server 4400) &
 *   node scripts/capture-story-stills.mjs
 * Writes 1280 and 640 wide WebPs to public/assets/checkpoint-story/.
 */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const BASE = process.env.CLIP_BASE || 'http://localhost:4400/checkpoint/';
const OUT = 'public/assets/checkpoint-story';
mkdirSync(OUT, { recursive: true });
const STEPS = [
  ['scan', async (p) => { await p.evaluate(() => window.App.go('scan')); await p.waitForTimeout(1200); await p.getByRole('button', { name: /Run scan now/ }).first().click(); await p.waitForTimeout(9500); }],
  ['risks', async (p) => { await p.evaluate(() => window.App.go('risks')); await p.waitForTimeout(2200); }],
  ['actions', async (p) => { await p.evaluate(() => window.App.go('actions')); await p.waitForTimeout(2200); }],
  ['audit-ready', null],
];
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || '/opt/pw-browsers/chromium' });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: 'Explore the demo' }).first().click();
await page.waitForTimeout(2500);
for (const [name, run] of STEPS) {
  if (name === 'audit-ready') { await page.evaluate((v) => window.App.go(v), process.env.STORY_VIEW || 'auditor'); await page.waitForTimeout(2400); }
  else await run(page);
  const png = `/tmp/story-${name}.png`;
  await page.screenshot({ path: png });
  for (const w of [1280, 640]) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-vf', `scale=${w}:-2`, '-c:v', 'libwebp', '-quality', '72', `${OUT}/${name}-${w}.webp`]);
}
await browser.close();
