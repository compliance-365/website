// Cross-browser smoke test for Checkpoint (1.302.0).
//
// Opens the client demo in the engine named by BROWSER (chromium,
// firefox or webkit, the engine behind Safari), visits every screen at a
// laptop and a phone width, and fails on any script error, any console
// error, or a screen wider than its window. Run by
// .github/workflows/cross-browser.yml, which does not block merges until
// it has proved stable. Locally: BROWSER=chromium node scripts/cross-browser-smoke.mjs
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as pw from 'playwright';

const engine = process.env.BROWSER || 'chromium';
const PUBLIC_DIR = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  const root = resolve(PUBLIC_DIR);
  const filePath = resolve(root, '.' + decodeURIComponent(req.url.split('?')[0]));
  if (!filePath.startsWith(root + sep)) { res.writeHead(403); res.end(); return; }
  const st = await stat(filePath).catch(() => null);
  if (!st || !st.isFile()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'application/octet-stream' });
  res.end(await readFile(filePath));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const baseUrl = 'http://127.0.0.1:' + server.address().port;
const browser = await pw[engine].launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE && engine === 'chromium' ? process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE : undefined });
const problems = [];
let screens = 0;
for (const [label, vp, scheme] of [['laptop dark', { width: 1366, height: 860 }, 'dark'], ['laptop light', { width: 1366, height: 860 }, 'light'], ['phone', { width: 390, height: 844 }, 'light']]) {
  const ctx = await browser.newContext({ viewport: vp, colorScheme: scheme });
  const page = await ctx.newPage();
  let where = 'load';
  page.on('pageerror', (e) => problems.push(`[${engine} ${label} ${where}] ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) problems.push(`[${engine} ${label} ${where}] console: ${m.text().slice(0, 160)}`); });
  await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const views = await page.evaluate(() => Array.from(document.querySelectorAll('.view')).map((v) => v.id.replace(/^v-?/, '').replace(/^view-?/, '')).filter((v) => v && v !== 'selftest'));
  if (views.length < 20) problems.push(`[${engine} ${label}] only ${views.length} screens found`);
  for (const v of views) {
    where = v;
    await page.evaluate((v) => window.App.go(v), v);
    await page.waitForTimeout(120);
    screens++;
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (wide > 4) problems.push(`[${engine} ${label} ${v}] screen is ${wide}px wider than the window`);
  }
  await ctx.close();
}
await browser.close(); server.close();
console.log(`${engine}: ${screens} screen visits, ${problems.length} problem(s)`);
problems.forEach((p) => console.log(' - ' + p));
process.exit(problems.length ? 1 : 0);
