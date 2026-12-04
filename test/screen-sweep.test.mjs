// Screen sweep (1.228.0): opens every screen of the client demo and the
// MSP console demo, clicks every kind of button on each one, and fails
// on any script error, any console error or any screen wider than a
// phone. This is the pre-launch "click everything" check of 4 Dec 2026,
// kept as a test so every release gets it. A dialog a button opens is
// closed with Escape: the sweep finds screens and buttons that crash,
// and the feature tests check what each button actually does.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/* Buttons that leave the demo or reset it, so the sweep would stop
   testing the screen it is on. */
const SKIP = /signOut|signIn|reload|resetDemo|clearDemo|exitDemo|leaveDemo|switchTenant|backToClientConsole/i;

let chromium = null, devices = null, skipReason = null;
try { ({ chromium, devices } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
const PUBLIC_DIR = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png' };
let server = null, baseUrl = '', browser = null;
if (!skipReason) {
  server = createServer(async (req, res) => {
    // Only ever serve files inside public/: a request like /../../etc
    // resolves outside it and is refused (CodeQL path finding).
    const root = resolve(PUBLIC_DIR);
    let filePath = resolve(root, '.' + decodeURIComponent(req.url.split('?')[0]));
    if (filePath !== root && !filePath.startsWith(root + sep)) { res.writeHead(403); res.end(); return; }
    let st = await stat(filePath).catch(() => null);
    if (st && st.isDirectory()) { filePath = resolve(filePath, 'index.html'); st = await stat(filePath).catch(() => null); }
    if (!st) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'application/octet-stream' });
    res.end(await readFile(filePath));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  baseUrl = 'http://127.0.0.1:' + server.address().port;
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

async function openPage(opts) {
  const ctx = await browser.newContext({ ...opts, acceptDownloads: true });
  const problems = [];
  const where = { at: 'load' };
  const page = await ctx.newPage();
  /* A button that opens a new tab (a report, say): check it loads
     without a script error, then close it. */
  ctx.on('page', (p) => { if (p === page) return; p.on('pageerror', (e) => problems.push('[' + where.at + ' > new tab] ' + e.message)); setTimeout(() => p.close().catch(() => {}), 1000); });
  page.setDefaultTimeout(5000);
  page.on('dialog', (d) => d.dismiss().catch(() => {}));
  page.on('pageerror', (e) => problems.push('[' + where.at + '] ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') problems.push('[' + where.at + '] console: ' + m.text().replace(/base64,[A-Za-z0-9+/=]+/g, 'base64,…').slice(0, 200)); });
  return { ctx, page, problems, where };
}

async function closeDialogs(page) {
  for (let k = 0; k < 3; k++) {
    const open = await page.evaluate(() => { const b = document.getElementById('modalBox'); return !!(b && b.offsetParent !== null && getComputedStyle(b).display !== 'none'); });
    if (!open) return;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(60);
  }
}

describe('screen sweep', { skip: skipReason || false, timeout: 420000 }, () => {
  test('client demo, desktop: every screen and every kind of button, with no errors', async () => {
    const { ctx, page, problems, where } = await openPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    const views = await page.evaluate(() => [...document.querySelectorAll('section.view')].map((s) => s.id.slice(2)).filter((v) => v !== 'selftest'));
    assert.ok(views.length > 30, 'found ' + views.length + ' screens');
    let clicked = 0;
    for (const v of views) {
      where.at = v;
      await page.evaluate((v) => App.go(v), v);
      await page.waitForTimeout(150);
      const actions = await page.evaluate((v) => {
        const seen = new Set();
        return [...document.getElementById('v-' + v).querySelectorAll('[data-action]')]
          .filter((e) => e.offsetParent && !e.disabled)
          .map((e, i) => { e.setAttribute('data-sweep', v + '-' + i); return { sel: '[data-sweep="' + v + '-' + i + '"]', name: e.dataset.action }; })
          .filter((a) => !seen.has(a.name) && seen.add(a.name));
      }, v);
      for (const a of actions) {
        if (SKIP.test(a.name)) continue;
        where.at = v + ' > ' + a.name;
        const el = page.locator(a.sel).first();
        if (!(await el.isVisible().catch(() => false))) continue;
        await el.click({ timeout: 1500, force: true }).catch(() => {});
        clicked++;
        await page.waitForTimeout(120);
        await closeDialogs(page);
        if (!(await page.evaluate((v) => { const s = document.getElementById('v-' + v); return !!(s && s.offsetParent !== null); }, v))) {
          await page.evaluate((v) => App.go(v), v);
          await page.waitForTimeout(80);
        }
      }
    }
    assert.ok(clicked > 150, 'clicked ' + clicked + ' buttons');
    assert.deepEqual(problems, []);
    await ctx.close();
  });

  test('client demo, phone: every screen opens with no errors and fits the screen', async () => {
    const { ctx, page, problems, where } = await openPage({ ...devices['iPhone 13'] });
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    const views = await page.evaluate(() => [...document.querySelectorAll('section.view')].map((s) => s.id.slice(2)).filter((v) => v !== 'selftest'));
    const wide = [];
    for (const v of views) {
      where.at = v;
      await page.evaluate((v) => App.go(v), v);
      await page.waitForTimeout(150);
      const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      if (sw > cw + 1) wide.push(v + ' (' + sw + 'px)');
    }
    assert.deepEqual(wide, [], 'screens wider than the phone');
    assert.deepEqual(problems, []);
    await ctx.close();
  });

  test('MSP console demo: every tab and button, desktop and phone, with no errors', async () => {
    for (const opts of [{ viewport: { width: 1440, height: 900 } }, { ...devices['iPhone 13'] }]) {
      const { ctx, page, problems, where } = await openPage(opts);
      await page.goto(baseUrl + '/owner/index.html?demo=1', { waitUntil: 'networkidle' });
      await page.waitForSelector('.owner-tab.on');
      const tabs = await page.locator('.owner-tab:visible').count();
      for (let t = 0; t < tabs; t++) {
        const tab = page.locator('.owner-tab:visible').nth(t);
        where.at = 'tab ' + (await tab.textContent()).trim();
        await tab.click();
        await page.waitForTimeout(120);
        const n = await page.evaluate(() => {
          const v = document.querySelector('#appShell section.view.on');
          const els = v ? [...v.querySelectorAll('[data-action]')].filter((e) => e.offsetParent && !e.disabled) : [];
          const seen = new Set();
          let k = 0;
          els.forEach((e) => { if (!seen.has(e.dataset.action)) { seen.add(e.dataset.action); e.setAttribute('data-sweep', 'o' + k++); } });
          return k;
        });
        for (let i = 0; i < n; i++) {
          const el = page.locator('[data-sweep="o' + i + '"]').first();
          const name = await el.getAttribute('data-action').catch(() => '');
          if (!name || SKIP.test(name) || !(await el.isVisible().catch(() => false))) continue;
          where.at = 'tab ' + t + ' > ' + name;
          await el.click({ timeout: 1500, force: true }).catch(() => {});
          await page.waitForTimeout(100);
          await page.keyboard.press('Escape');
        }
        const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
        assert.ok(sw <= cw + 1, where.at + ' is wider than the screen: ' + sw + ' > ' + cw);
      }
      assert.deepEqual(problems, []);
      await ctx.close();
    }
  });
});
