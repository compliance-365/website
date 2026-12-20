// Lead tracking (10 Dec 2026). Every real enquiry fires one GA4
// generate_lead with a lead_source, so GA4 and Google Ads count leads the
// same way whichever form they came from. Also: our own visits can be
// tagged internal, "page not found" says where the broken link was, and
// the checklist's first question can be answered in the hero.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { transformSync } from 'esbuild';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('every lead form reaches generate_lead, once, through one helper', () => {
  const base = read('src/layouts/BaseLayout.astro');
  assert.match(base, /window\.c365Lead = function \(source, params, done\)/);
  assert.match(base, /window\.c365Track\('generate_lead', p\)/);
  // c365SendLead (contact, quick message, checklists, posture scan, ad
  // landing pages) counts the lead itself.
  assert.match(base, /window\.c365SendLead = function \(lead\) \{[\s\S]*?window\.c365Lead\(/);
  // The ad landing page used to fire generate_lead itself too: now only
  // through c365SendLead, so one enquiry is one lead.
  const lp = read('src/pages/lp/[slug].astro');
  assert.ok(!/track\('generate_lead'/.test(lp), 'no second generate_lead on the landing page');
  assert.match(lp, /leadType: 'ad_landing'/);
  for (const p of ['src/pages/contact.astro', 'src/pages/book.astro', 'src/pages/posture-scan/index.astro']) assert.match(read(p), /c365SendLead\(/, p);
  for (const slug of ['iso27001', 'iso27701', 'iso42001', 'soc2', 'essential-eight', 'disp-ism-irap', 'is18']) {
    assert.match(read(`src/pages/checklist/${slug}.astro`), /c365SendLead\(\{[^\n]*form: '[^']*(checklist|readiness check)/i, slug);
  }
  // Forms that don't go through c365SendLead call c365Lead directly.
  assert.match(read('src/pages/free-roadmap.astro'), /c365Lead\('free_roadmap'/);
  assert.match(read('src/pages/index.astro'), /c365Lead\('free_roadmap'/);
  assert.match(read('src/pages/start/index.astro'), /checkout\.completed'[\s\S]*c365Lead\('checkpoint_trial'/);
  // contact_form_submit still fires (it had no data only because nobody sent
  // the contact form), now through c365Track so Clarity sees it too.
  assert.match(read('src/pages/contact.astro'), /c365Track\('contact_form_submit'\)/);
});

test('our own visits can be marked internal, from any network', () => {
  const cb = read('src/components/CookieBanner.astro');
  assert.match(cb, /get\('internal'\)/);
  assert.match(cb, /cfg\.traffic_type = 'internal'/);
  assert.match(cb, /window\.gtag\('config', GA_ID, cfg\)/);
});

test('page not found reports the missing address and where the link was', () => {
  const nf = read('src/pages/404.astro');
  assert.match(nf, /c365Track\('page_not_found', \{ missing_path:/);
  assert.match(nf, /u\.origin \+ u\.pathname/, 'referrer without its query string');
});

/* The tracking script from BaseLayout, run in a real page with gtag stubbed. */
function trackingScript() {
  const base = read('src/layouts/BaseLayout.astro');
  const start = base.indexOf('<!-- ── Conversion tracking (site-wide)');
  const s = base.indexOf('<script is:inline>', start) + '<script is:inline>'.length;
  return base.slice(s, base.indexOf('</script>', s));
}

function checklistStartScript() {
  const src = read('src/components/ChecklistStart.astro');
  const s = src.indexOf('<script>') + '<script>'.length;
  return transformSync(src.slice(s, src.indexOf('</script>', s)), { loader: 'ts' }).code;
}

let chromium = null, skipReason = null, browser = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
if (!skipReason) {
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}

describe('in the browser', { skip: skipReason || false }, () => {
  after(async () => { if (browser) await browser.close(); });

  test('one generate_lead per form, with its source; our own emails not counted', async () => {
    const page = await browser.newPage();
    await page.route('**/*', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>t</title><body></body>' }));
    await page.goto('https://www.compliance365.com.au/contact/');
    await page.evaluate(() => { window.__ev = []; window.gtag = (...a) => window.__ev.push(a); window.fetch = () => Promise.resolve({ ok: true }); });
    await page.addScriptTag({ content: trackingScript() });
    const evs = await page.evaluate(() => {
      window.c365SendLead({ email: 'jane@example.com', name: 'Jane', form: 'Contact form' });
      window.c365SendLead({ email: 'jane@example.com', name: 'Jane', form: 'Contact form' }); // double click
      window.c365SendLead({ email: 'sam@example.com', form: 'ISO 27001 readiness checklist' });
      window.c365SendLead({ email: 'sam@example.com', form: 'IS18 readiness check' }); // same source on one page
      window.c365SendLead({ email: 'kim@example.com', form: 'Posture scan remediation plan' });
      window.c365SendLead({ email: 'lee@example.com', form: 'Ad landing: ISO 27001', leadType: 'ad_landing', track: { framework: 'ISO 27001', company_size: '' } });
      window.c365SendLead({ email: 'matt@compliance365.com.au', form: 'Quick message (book page)' });
      return window.__ev.filter((e) => e[0] === 'event' && e[1] === 'generate_lead').map((e) => e[2]);
    });
    assert.deepEqual(evs.map((e) => e.lead_source), ['contact_form', 'checklist', 'posture_scan', 'ad_landing']);
    assert.equal(evs[0].form_name, 'Contact form');
    assert.equal(evs[3].framework, 'ISO 27001');
    assert.ok(!('company_size' in evs[3]), 'empty values are left out');
    assert.ok(evs.every((e) => /\/contact\/$/.test(e.page_location)));
    // A form that leaves the page waits for the send, but never more than 600ms.
    const waited = await page.evaluate(() => new Promise((res) => { const t = Date.now(); window.c365Lead('free_roadmap', { framework: 'ISO 27001' }, () => res(Date.now() - t)); }));
    assert.ok(waited >= 550 && waited < 1500, `redirect waited ${waited}ms`);
    await page.close();
  });

  test('question 1 in the checklist hero answers the real question and moves on', async () => {
    const page = await browser.newPage();
    await page.setContent(`<!doctype html><body>
      <div class="cls-q1" hidden><p class="cls-q1-label"></p><div class="cls-q1-opts"></div></div>
      <div class="cls-ctas"><a href="#stage-2" class="btn-hdk-primary cls-start">Start the assessment →</a></div>
      <div style="height:2000px"></div>
      <div id="stage-2">
        <div class="question field" data-id="q1"><div class="q-label">Is the ISMS scope documented?</div>
          <div class="opts"><button class="opt" data-v="2">✓ Yes</button><button class="opt" data-v="1">◐ Partial</button><button class="opt" data-v="0">✗ No</button></div></div>
        <div style="height:1500px"></div>
        <div class="question field" data-id="q2"><div class="q-label">Second</div><div class="opts"><button class="opt" data-v="2">✓ Yes</button></div></div>
      </div>
      <script>window.__answers = []; document.querySelectorAll('.opt').forEach((b) => b.addEventListener('click', () => window.__answers.push(b.closest('.field').dataset.id + '=' + b.dataset.v)));</script>
    </body>`);
    await page.addScriptTag({ content: checklistStartScript() });
    assert.equal(await page.isVisible('.cls-q1'), true);
    assert.equal(await page.textContent('.cls-q1-label'), 'Is the ISMS scope documented?');
    assert.deepEqual(await page.$$eval('.cls-q1-opt', (b) => b.map((x) => x.textContent)), ['✓ Yes', '◐ Partial', '✗ No']);
    assert.equal(await page.textContent('.cls-start'), 'Or see all the questions ↓');
    await page.click('.cls-q1-opt >> text=Partial');
    assert.deepEqual(await page.evaluate(() => window.__answers), ['q1=1']);
    await page.waitForFunction(() => { const r = document.querySelector('[data-id="q2"]').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; });
    await page.close();
  });
});

test('the ISO 27001 in Microsoft 365 checklist is a lead magnet with its own lead_source', () => {
  const page = read('src/pages/resources/iso-27001-microsoft-365-checklist.astro');
  assert.match(page, /c365SendLead\(\{[^\n]*leadType: 'm365_checklist'/);
  assert.match(page, /c365Track\('m365_checklist_download'/);
  assert.match(read('src/layouts/BaseLayout.astro'), /m365_checklist\); register/);
});
