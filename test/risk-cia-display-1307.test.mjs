// Checkpoint 1.307.6: the Risk register's CIA column was blank for every
// risk (24 Dec 2026). app.js had two functions both called ciaChips (the
// register's, for a risk, and the Objectives screen's, for a list of
// letters). The later one silently replaced the first, so the register
// drew nothing. This pins the fix, and fails on any repeat: a script may
// not declare two functions of one name at its top level.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const PUBLIC_DIR = join(ROOT, 'public');

function scripts(dir, out = []) {
  for (const n of readdirSync(dir)) {
    if (n === 'node_modules' || n.endsWith('.min.js')) continue;
    const p = join(dir, n);
    if (statSync(p).isDirectory()) scripts(p, out);
    else if (/\.(js|mjs|cjs)$/.test(n)) out.push(p);
  }
  return out;
}

/* Declarations at a script's outermost level: column 0, and, for a file
   wrapped in an IIFE such as app.js and lib.js, two spaces in once the
   wrapper has opened. Deeper ones are local to their own function and
   may repeat. */
function topLevelDuplicates(src) {
  const lines = src.split('\n');
  const wrap = lines.findIndex((l) => /^\(\s*(async\s+)?function\b|^\(\s*\(\s*\)\s*=>|^!function/.test(l));
  const seen = {};
  lines.forEach((l, i) => {
    const m = l.match(/^( *)(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)\s*\(/);
    if (!m) return;
    const level = m[1].length;
    if (level === 0 || (level === 2 && wrap >= 0 && i > wrap)) {
      const k = level + ':' + m[2];
      (seen[k] = seen[k] || []).push(i + 1);
    }
  });
  return Object.entries(seen).filter(([, v]) => v.length > 1).map(([k, v]) => k.split(':')[1] + ' (lines ' + v.join(', ') + ')');
}

describe('no script declares two top-level functions with one name', () => {
  for (const dir of ['checkpoint', 'owner']) {
    for (const f of scripts(join(PUBLIC_DIR, dir))) {
      test(f.slice(PUBLIC_DIR.length + 1), () => {
        assert.deepEqual(topLevelDuplicates(readFileSync(f, 'utf8')), []);
      });
    }
  }
  test('the detector does catch a repeat', () => {
    assert.deepEqual(topLevelDuplicates('(function(){\n  function a(){}\n  function a(x){}\n  function b(){ function a(){} }\n})();'), ['a (lines 2, 3)']);
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
let server = null, baseUrl = '', browser = null;
if (!skipReason) {
  server = createServer(async (req, res) => {
    const root = resolve(PUBLIC_DIR);
    const filePath = resolve(root, '.' + decodeURIComponent(req.url.split('?')[0]));
    if (!filePath.startsWith(root + sep)) { res.writeHead(403); res.end(); return; }
    const st = await stat(filePath).catch(() => null);
    if (!st || !st.isFile()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'application/octet-stream' });
    res.end(await readFile(filePath));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  baseUrl = 'http://127.0.0.1:' + server.address().port;
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

describe('the Risk register in the browser', { skip: skipReason || false }, () => {
  test('every row shows its CIA (or a dash), and opening the register writes nothing', async () => {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => getComputedStyle(document.getElementById('appShell')).display !== 'none');
    await page.waitForTimeout(500);
    /* From here on, count every call that would save anything. */
    await page.evaluate(() => {
      window.__writes = [];
      const St = window.DemoStore; /* the demo's store is the one the app uses */
      if (!St) { window.__noStore = true; return; }
      window.__wrapped = 0;
      Object.keys(St).forEach((k) => {
        if (typeof St[k] !== 'function' || !/^(add|update|delete|remove|save|set|put|write|restore|replace|create|log)/i.test(k)) return;
        const orig = St[k];
        window.__wrapped++;
        St[k] = function () { window.__writes.push(k); return orig.apply(this, arguments); };
      });
    });
    await page.evaluate(() => App.go('risks'));
    await page.waitForFunction(() => document.getElementById('v-risks').classList.contains('on'));
    await page.waitForTimeout(300);
    const cells = await page.evaluate(() => {
      const th = Array.from(document.querySelectorAll('#v-risks table th'));
      const idx = th.findIndex((h) => h.textContent.trim() === 'CIA');
      if (idx < 0) return null;
      return Array.from(document.querySelectorAll('#v-risks table tbody tr')).map((tr) => tr.children[idx] && tr.children[idx].textContent.trim()).filter((t) => t !== undefined);
    });
    assert.ok(cells && cells.length > 0, 'the register has a CIA column with rows');
    assert.ok(cells.every((t) => t.length > 0), 'no empty CIA cell: ' + JSON.stringify(cells));
    assert.ok(cells.some((t) => /^[CIA]+$/.test(t)), 'at least one risk shows its letters: ' + JSON.stringify(cells));
    const writes = await page.evaluate(() => ({ w: window.__writes, noStore: !!window.__noStore, wrapped: window.__wrapped }));
    assert.ok(!writes.noStore && writes.wrapped > 5, 'the write counter is attached to the store');
    assert.deepEqual(writes.w, [], 'opening the register saved nothing');
    assert.deepEqual(errors, []);
    await page.close();
  });
  test('the Objectives screen still shows its C / I / A chips', async () => {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => getComputedStyle(document.getElementById('appShell')).display !== 'none');
    await page.evaluate(() => App.go('objectives'));
    await page.waitForTimeout(400);
    assert.ok(await page.locator('.cia-chip').count() > 0);
    assert.deepEqual(errors, []);
    await page.close();
  });
});

describe('the register\u2019s CIA letters are stacked (1.308.4)', { skip: skipReason || false }, () => {
  test('on a desktop the letters sit one above the next, the CIA column is narrow, and the table fits its card', async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1&view=risks', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => getComputedStyle(document.getElementById('appShell')).display !== 'none');
    await page.waitForTimeout(300);
    const m = await page.evaluate(() => {
      const t = document.getElementById('riskRows').closest('table');
      const th = Array.from(t.querySelectorAll('th')).map((h) => h.getBoundingClientRect().width);
      const stacks = Array.from(document.querySelectorAll('#riskRows .cia-stack'));
      const two = stacks.find((s) => s.children.length >= 2);
      const r = two ? Array.from(two.children).map((c) => c.getBoundingClientRect()) : [];
      return { th, tableW: t.getBoundingClientRect().width, cardW: t.parentElement.getBoundingClientRect().width, n: stacks.length, below: r.length ? r[1].top >= r[0].bottom - 1 : null, sameLeft: r.length ? Math.abs(r[1].left - r[0].left) < 1 : null, label: two && two.getAttribute('aria-label') };
    });
    assert.ok(m.n > 0, 'letters are drawn');
    assert.equal(m.below, true, 'the second letter is below the first');
    assert.equal(m.sameLeft, true);
    assert.ok(/Integrity|Confidentiality|Availability/.test(m.label), 'screen readers get the full words');
    assert.ok(m.th[3] <= 50, 'the CIA column is narrow: ' + m.th[3]);
    assert.ok(m.th[1] >= 160, 'the Risk column keeps its room (it was 125 before 1.308.4): ' + m.th[1]);
    assert.ok(m.tableW <= m.cardW + 1, 'the table fits inside its card at 1440 px: ' + m.tableW + ' vs ' + m.cardW);
    await page.close();
  });
  test('on a phone each card shows the letters side by side', async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1&view=risks', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => getComputedStyle(document.getElementById('appShell')).display !== 'none');
    await page.waitForFunction(() => document.getElementById('riskRows').closest('table').classList.contains('stack-tbl'));
    await page.waitForTimeout(600);
    const same = await page.evaluate(() => {
      const two = Array.from(document.querySelectorAll('#riskRows .cia-stack')).find((s) => s.children.length >= 2);
      if (!two) return null;
      const r = Array.from(two.children).map((c) => c.getBoundingClientRect());
      return Math.abs(r[1].top - r[0].top) < 1;
    });
    assert.equal(same, true);
    await page.close();
  });
});
