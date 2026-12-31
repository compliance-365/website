// 1.312.6: plain words and shorter lists. Display only: no record, column or
// setting changes. Covers the Dashboard wording, the Clauses "Getting the
// clauses to 100%" list (three steps, the rest on demand) and the staff My tasks screen.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { startStaticServer } from './helpers/two-windows.mjs';

const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../public/checkpoint/index.html', import.meta.url), 'utf8');

describe('plain words, static', () => {
  test('Dashboard labels say one thing each', () => {
    assert.match(html, /id="kpiRowLabel">How ready you are</);
    assert.match(html, /<div class="strip-label">Risks and overdue items<\/div>/);
    assert.match(app, /<h3>Microsoft 365 score <span class="src">/, 'the 100-point scan score no longer shares a name with the programme score');
    assert.doesNotMatch(app, /Assurance behind it:|>Artefact<|Exclusions missing justification'|label: 'Verification overdue'/);
  });
  test('the path card no longer repeats the next step', () => {
    assert.doesNotMatch(app, /class="gs-next"/);
  });
  test('the road card title drops the Next sentence the lead card already shows', () => {
    const re = /^Next: .*?\.\s+(?=\S)/;
    const line = 'Next: The ISMS documented, late (was due 16 Dec). Stage 1 audit projected in 48 days.';
    assert.equal(line.replace(re, ''), 'Stage 1 audit projected in 48 days.');
    assert.equal('Next: X, due 1 Jan.'.replace(re, ''), 'Next: X, due 1 Jan.', 'kept when it is the only sentence');
    assert.match(app, /road\.line\.replace\(\/\^Next: \.\*\?\\\.\\s\+\(\?=\\S\)\/, ''\)/);
  });
});

describe('plain words, in the browser', () => {
  let chromium = null, skip = null, srv = null, browser = null;
  before(async () => {
    try { ({ chromium } = await import('playwright')); } catch (e) { skip = 'playwright is not installed'; return; }
    srv = await startStaticServer();
    try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); } catch (e) { skip = 'Chromium not found'; }
  });
  after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });

  test('Clauses: three steps per group, the rest behind "Show N more", nothing lost', async (t) => {
    if (skip) { t.skip(skip); return; }
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(srv.baseUrl + '/checkpoint/index.html?demo=1');
    await page.locator('#v-dash .dh-tile').first().waitFor();
    await page.evaluate(() => document.querySelector('.nav-item[data-v="clauses"]').click());
    await page.locator('#clauseAutopilot .card').waitFor();
    const r = await page.evaluate(() => {
      const el = document.getElementById('clauseAutopilot');
      const all = el.querySelectorAll('button[data-action]').length;
      const visible = [...el.querySelectorAll('button[data-action]')].filter((b) => !b.closest('details')).length;
      const more = [...el.querySelectorAll('details summary')].map((s) => s.textContent.trim());
      return { all, visible, more, text: el.innerText };
    });
    assert.ok(r.more.length >= 1 && r.more.every((x) => /^Show \d+ more$/.test(x)), JSON.stringify(r.more));
    /* 1.313.4: the fourth group ("Waiting on people") is plain lines with a link, so the limit stays at nine. */
    assert.ok(r.visible <= 9 && r.visible < r.all, 'fewer buttons up front, same total behind it');
    assert.doesNotMatch(r.text, /Meets \d+ requirement/);
    assert.match(r.text, /Covers \d+ requirement/);
    await page.locator('#clauseAutopilot details summary').first().click();
    assert.equal(await page.locator('#clauseAutopilot details').first().evaluate((d) => d.open), true);
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('Staff My tasks: no record codes, "Coming up", "Email settings"', async (t) => {
    if (skip) { t.skip(skip); return; }
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(srv.baseUrl + '/checkpoint/index.html?demo=1&role=restricted');
    await page.locator('#myTasksBody .card').first().waitFor();
    const text = await page.locator('#myTasksBody').innerText();
    assert.doesNotMatch(text, /TRN-\d|ATT-\d/);
    assert.match(text, /Coming up/);
    assert.doesNotMatch(text, /\bLater\b/);
    assert.match(await page.locator('#myTasksBody .my-settings summary').innerText(), /Email settings/);
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('A practitioner still sees the record codes on My tasks', async (t) => {
    if (skip) { t.skip(skip); return; }
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(srv.baseUrl + '/checkpoint/index.html?demo=1');
    await page.locator('#v-dash .dh-tile').first().waitFor();
    await page.evaluate(() => document.querySelector('.nav-item[data-v="mytasks"]').click());
    await page.locator('#myTasksBody .card').first().waitFor();
    assert.match(await page.locator('#myTasksBody').innerText(), /TRN-\d|ATT-\d/);
    await page.close();
  });

  test('Start here, Guided build, My tasks and the next-step bar agree on the progress', async (t) => {
    if (skip) { t.skip(skip); return; }
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(srv.baseUrl + '/checkpoint/index.html?demo=1');
    await page.locator('#v-dash .dh-tile').first().waitFor();
    const read = async (v, sel) => {
      await page.evaluate((x) => document.querySelector('.nav-item[data-v="' + x + '"]').click(), v);
      await page.locator(sel).first().waitFor();
      return (await page.locator(sel).first().textContent()).replace(/\s+/g, ' ').trim();
    };
    const start = await read('start', '#v-start .sh-kicker');
    const build = await read('build', '#v-build .gb-kicker');
    const mine = await read('mytasks', '#myTasksBody .src:has-text("% built")');
    const m = start.match(/^Part (\d+) of (\d+) · (\d+)% built$/);
    assert.ok(m, 'Start here: ' + start);
    assert.ok(build.startsWith('Part ' + m[1] + ' of ' + m[2]) && build.includes(m[3] + '% built'), 'Guided build: ' + build);
    assert.equal(mine, 'Part ' + m[1] + ' of ' + m[2] + ' · ' + m[3] + '% built');
    const bar = (await page.locator('#v-mytasks .next-step-bar .nsb-k, .next-step-bar .nsb-k').first().textContent()).replace(/\s+/g, ' ');
    assert.match(bar, new RegExp('Next step · part ' + m[1] + ' of ' + m[2], 'i'));
    assert.deepEqual(errors, []);
    await page.close();
  });
});
