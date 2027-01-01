/* Records the five zoomed stills for the "Answer the auditor" tour
 * (src/pages/checkpoint-console/auditor-tour.astro) from the public demo,
 * in its narrow layout so the text is readable on a phone, and works out
 * where the tappable highlight sits on each still.
 *   npm run build && (cd dist && python3 -m http.server 4400) &
 *   node scripts/capture-tour-stills.mjs
 * Writes 480 and 960 wide WebPs to public/assets/checkpoint-tour/ and the
 * highlight boxes (percent of the still) to src/data/checkpoint-tour-hot.json.
 * Screens shown must exist in the version clients get (see VERSION).
 */
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const BASE = process.env.CLIP_BASE || 'http://localhost:4400/checkpoint/';
const OUT = 'public/assets/checkpoint-tour';
mkdirSync(OUT, { recursive: true });
const W = 480;
/* anchor: text whose block starts the still; from/to: text of the first and
   last thing the highlight must cover; h: still height in CSS px. */
const STEPS = [
  { key: 'risks', anchor: 'Open risks', from: 'Overdue for review', to: 'Overdue for review', h: 340 },
  { key: 'scan', anchor: 'Fix these first', from: 'Fix these first', to: 'Legacy authentication blocked', h: 340, pre: async (p) => { await p.getByRole('button', { name: /Run scan now/ }).first().click(); await p.waitForTimeout(9500); } },
  { key: 'actions', anchor: 'Open actions', from: 'Open actions', to: 'Open actions', h: 340 },
  { key: 'soa', anchor: 'Checkpoint does it', from: 'Checkpoint does it', to: 'Needs you', h: 340 },
  { key: 'audits', anchor: 'Audit radar', from: 'Audit radar', to: 'Open risks', h: 440 },
];
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || '/opt/pw-browsers/chromium' });
const page = await (await browser.newContext({ viewport: { width: W, height: 800 }, deviceScaleFactor: 2 })).newPage();
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: 'Explore the demo' }).first().click();
await page.waitForTimeout(2500);

/* Runs in the page: smallest visible element starting with the text, and
   the card-sized block around it. */
const helpers = `
  window.__vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  window.__find = (t) => [...document.querySelectorAll('body *')].filter((e) => window.__vis(e) && e.children.length < 6 && (e.textContent || '').trim().startsWith(t) && (e.textContent || '').trim().length < t.length + 90).sort((a, b) => a.getBoundingClientRect().height - b.getBoundingClientRect().height)[0];
  window.__card = (e) => { let x = e; while (x && x.parentElement && x.getBoundingClientRect().width < 200) x = x.parentElement; return x; };
`;
await page.evaluate(helpers);

const hot = {};
for (const s of STEPS) {
  await page.evaluate((v) => window.App.go(v), s.key);
  await page.waitForTimeout(1800);
  if (s.pre) await s.pre(page);
  /* The demo's own top bar sticks to the screen; leave it out of the still. */
  await page.evaluate(() => { document.querySelectorAll('body *').forEach((e) => { const c = getComputedStyle(e); const r = e.getBoundingClientRect(); if ((c.position === 'fixed' || c.position === 'sticky') && r.top < 80 && r.height < 110 && (r.width > 300 || r.width < 120)) e.style.display = 'none'; }); });
  const found = await page.evaluate(({ anchor, from, to }) => {
    const a = window.__find(anchor), f = window.__find(from), t = window.__find(to);
    const miss = [anchor, from, to].filter((x, i) => ![a, f, t][i]);
    if (miss.length) return { miss };
    window.scrollTo(0, Math.max(0, window.__card(a).getBoundingClientRect().top + window.scrollY - 12));
    return {};
  }, { anchor: s.anchor, from: s.from, to: s.to });
  if (found.miss) throw new Error(`${s.key}: not found on screen: ${found.miss.join(', ')}`);
  await page.waitForTimeout(600);
  const r = await page.evaluate(({ from, to }) => {
    const rf = window.__card(window.__find(from)).getBoundingClientRect(), rt = window.__card(window.__find(to)).getBoundingClientRect();
    return { t: rf.top, b: rt.bottom, l: Math.min(rf.left, rt.left), r: Math.max(rf.right, rt.right) };
  }, { anchor: s.anchor, from: s.from, to: s.to });
  const png = `/tmp/tour-${s.key}.png`;
  await page.screenshot({ path: png, clip: { x: 0, y: 0, width: W, height: s.h } });
  const pad = 6;
  const top = Math.max(2, r.t - pad), bottom = Math.min(s.h - 2, r.b + pad), left = Math.max(2, r.l - pad), right = Math.min(W - 2, r.r + pad);
  hot[s.key] = { l: +(100 * left / W).toFixed(2), t: +(100 * top / s.h).toFixed(2), w: +(100 * (right - left) / W).toFixed(2), h: +(100 * (bottom - top) / s.h).toFixed(2), width: W, height: s.h };
  for (const w of [480, 960]) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-vf', `scale=${w}:-2`, '-c:v', 'libwebp', '-quality', '74', `${OUT}/${s.key}-${w}.webp`]);
}
writeFileSync('src/data/checkpoint-tour-hot.json', JSON.stringify(hot, null, 2) + '\n');
console.log(JSON.stringify(hot));
await browser.close();
