// Checkpoint 1.303.0: on a tablet or small laptop (861 to 1200px) the
// top bar squeezed the client's name down to one letter. Reset, Help and
// Settings now fold behind More from 1200px down, as on a phone.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { startStaticServer } from './helpers/two-windows.mjs';

let chromium = null, skipReason = null, srv = null, browser = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
if (!skipReason) {
  srv = await startStaticServer();
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });

describe('top bar at tablet and small-laptop widths', { skip: skipReason || false }, () => {
  for (const w of [1200, 1100, 1024, 900]) {
    test(w + 'px: one row, the client name has room, More is offered', async () => {
      const ctx = await browser.newContext({ viewport: { width: w, height: 800 } });
      const p = await ctx.newPage();
      await p.goto(srv.baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
      await p.waitForTimeout(500);
      await p.evaluate(() => { document.getElementById('clientName').textContent = 'Meridian Health Services Pty Ltd'; });
      const m = await p.evaluate(() => ({
        nameW: document.getElementById('clientName').getBoundingClientRect().width,
        topH: document.querySelector('.top').getBoundingClientRect().height,
        more: getComputedStyle(document.getElementById('btnTopMore')).display,
        scan: getComputedStyle(document.getElementById('btnScanTop')).display
      }));
      assert.ok(m.nameW >= 110, 'client name is ' + m.nameW + 'px wide');
      assert.ok(m.topH < 90, 'top bar is one row (' + m.topH + 'px)');
      assert.notEqual(m.more, 'none');
      assert.notEqual(m.scan, 'none');
      await ctx.close();
    });
  }
});

// Accessibility (WCAG 2.1 AA colour contrast): the brand orange is too
// dark for small text on the dark theme (3.4 to 3.8 against 4.5 needed).
// These labels use the light orange, which reads well on dark and, in the
// light theme, is the deep rust.
import { readFileSync } from 'node:fs';
describe('small orange labels use the readable orange', () => {
  const css = readFileSync(new URL('../public/checkpoint/styles.css', import.meta.url), 'utf8');
  for (const sel of ['.nfy-k', '.pg-terms summary', '.gb-kicker']) {
    test(sel, () => {
      const rule = css.split('\n').find((l) => l.startsWith(sel + '{'));
      assert.ok(rule, 'rule found');
      assert.match(rule, /color:var\(--gold-light\)/);
    });
  }
});
