import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { startStaticServer } from './helpers/two-windows.mjs';

/* 1.307.1: every screen opens with one line of help under its heading; the rest sits behind "About this page".
   A warning or limit the person must see (g.note) stays on the page, a back link stays, and no screen is missed:
   the list of screens comes from the menu itself. */
const html = readFileSync(new URL('../public/checkpoint/index.html', import.meta.url), 'utf8');
const VIEWS = [...new Set([...html.matchAll(/class="nav-item"[^>]*data-v="([a-z0-9-]+)"/g)].map((m) => m[1]).concat([...html.matchAll(/data-v="([a-z0-9-]+)"/g)].map((m) => m[1])))].concat(['selftest']);
const MUST_KEEP = {
  quantrisk: /not a quote or an actuarial figure/, threatintel: /does not replace a vulnerability scanner/, trustcenter: /Publishing is your decision/,
  questionnaires: /only written where the evidence says yes/, auditorpack: /set in SharePoint/, aitools: /review before use/, selftest: /manual acceptance pass/,
  outsideview: /never means .secure./,
};

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let server = null, baseUrl = '', browser = null;
if (!skipReason) {
  ({ server, baseUrl } = await startStaticServer());
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

describe('one line of help on every screen (1.307.1)', { skip: skipReason || false }, () => {
  test('every screen: one-line summary, long intro folded, warnings and back link kept', async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    const seen = [], problems = [];
    for (const v of VIEWS) {
      await page.goto(baseUrl + '/checkpoint/index.html?demo=1&view=' + v + (v === 'selftest' ? '&selftest=1' : ''), { waitUntil: 'networkidle' });
      const r = await page.evaluate((v) => {
        const sec = document.getElementById('v-' + v);
        if (!sec || !sec.classList.contains('on')) return null;
        const vh = sec.querySelector('.vhead');
        if (!vh) return { nohead: true };
        const lines = (el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight || 20));
        const visibleIntro = [...vh.querySelectorAll(':scope > p')].filter((e) => e.offsetParent).map((e) => ({ lines: lines(e), text: e.textContent.trim().slice(0, 40) }));
        const lede = vh.querySelector('.pg-lede');
        return { lede: lede ? lines(lede) : 0, visibleIntro, note: (vh.querySelector('.pg-note') || {}).textContent || '', back: !!vh.querySelector('.pg-lede .lnk') };
      }, v);
      if (!r || r.nohead) continue;
      seen.push(v);
      if (r.lede) { if (r.lede > 1) problems.push(v + ': the summary takes ' + r.lede + ' lines'); if (r.visibleIntro.length) problems.push(v + ': the long intro is still showing'); }
      else if (r.visibleIntro.some((p) => p.lines > 1)) problems.push(v + ': no summary line, and its intro is ' + r.visibleIntro[0].lines + ' lines');
      if (MUST_KEEP[v] && !MUST_KEEP[v].test(r.note)) problems.push(v + ': its warning is not on the page');
      if (v === 'frameworks' && !r.back) problems.push('frameworks: the Back to Settings link is gone');
    }
    assert.ok(seen.length >= 35, 'looked at the whole menu (' + seen.length + ' screens)');
    assert.deepEqual(problems, []);
    assert.deepEqual(errors, []);
    await page.close();
  });
});
