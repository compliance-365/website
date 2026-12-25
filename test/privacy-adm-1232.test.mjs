// Privacy Act changes from 10 December 2026 (APP 1.7 to 1.9, automated
// decisions) and a website privacy review (1.232.0). The privacy policy,
// cookie page, collection notices and Checkpoint data claims must describe
// what the site and Checkpoint actually do.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

describe('privacy policy', () => {
  const s = read('src/pages/privacy.astro');
  test('has an automated decision-making section covering APP 1.7 to 1.9', () => {
    assert.match(s, /<h2>12\. Automated Decision-Making<\/h2>/);
    assert.match(s, /Decisions made by a computer program alone/);
    assert.match(s, /Decisions a computer program substantially and directly helps a person to make/);
    assert.match(s, /kinds? of|uses the subscriber's name and email address/);
    assert.match(s, /a person will review it/);
  });
  test('names every overseas recipient the site and Checkpoint actually use', () => {
    for (const name of ['Anthropic', 'Paddle', 'Apollo.io', 'HubSpot', 'Microsoft Clarity', 'Google Analytics']) assert.match(s, new RegExp(name));
    assert.match(s, /United Kingdom/);
  });
  test('says where cold-outreach contact details come from, and that people can ask', () => {
    assert.match(s, /business contact data providers \(currently Apollo\.io\)/);
    assert.match(s, /ask us where we got them/);
  });
  test('describes what Checkpoint sends to Compliance365', () => {
    assert.match(s, /<h2>11\. Checkpoint<\/h2>/);
    assert.match(s, /Error and setup-health reports/);
    assert.match(s, /turn setup-health reports off/);
    assert.match(s, /We delete error reports after 90 days/);
  });
  test('checklist answers are no longer described as not retained', () => {
    assert.doesNotMatch(s, /We do not retain checklist responses/);
    assert.match(s, /We receive your details, your answers and your score by email/);
  });
  test('no bundled consent by browsing, and no acceptance by continued use', () => {
    assert.doesNotMatch(s, /By using our website or services, you acknowledge/);
    assert.doesNotMatch(s, /By submitting personal information to us/);
    assert.doesNotMatch(s, /Continued use of our website or services after a change/);
  });
  test('sections are numbered 1 to 23 in order', () => {
    const nums = [...s.matchAll(/<h2>(\d+)\./g)].map((m) => +m[1]);
    assert.deepEqual(nums, Array.from({ length: 23 }, (_, i) => i + 1));
  });
  test('the summary page matches', () => {
    const sum = read('src/pages/privacy-summary.astro');
    assert.doesNotMatch(sum, /do not store or process any sensitive client data/);
    assert.match(sum, /starts and ends access to Checkpoint/);
  });
});

describe('cookie page and banner', () => {
  const c = read('src/pages/cookies.astro');
  test('Apollo is labelled Marketing, not Necessary, and runs on every visit', () => {
    const row = c.slice(c.indexOf('apollo_*'), c.indexOf('</tr>', c.indexOf('apollo_*')));
    assert.match(row, />Marketing</);
    assert.doesNotMatch(row, />Necessary</);
    assert.match(row, /Runs on every visit/);
  });
  test('no claims the site cannot back up', () => {
    assert.doesNotMatch(c, /No profiling/);
    assert.doesNotMatch(c, /No data is shared with ad networks/);
  });
  test('the banner mentions Apollo', () => {
    assert.match(read('src/components/CookieBanner.astro'), /Apollo\.io to see which organisations visit/);
  });
});

describe('collection notices', () => {
  test('every readiness checklist that asks for an email links to the privacy policy', () => {
    const dir = new URL('../src/pages/checklist/', import.meta.url);
    const pages = readdirSync(dir).filter((f) => f.endsWith('.astro'));
    let checked = 0;
    for (const f of pages) {
      const s = readFileSync(new URL(f, dir), 'utf8');
      if (!/type="email"/.test(s)) continue;
      checked++;
      assert.match(s, /privacy\/`\}>Privacy Policy<\/a> for how to see or correct them/, f);
    }
    assert.ok(checked >= 7);
  });
  test('sign-up notes no longer promise the email is never shared', () => {
    assert.doesNotMatch(read('src/components/DigestSignup.astro'), /We never share your email/);
    assert.doesNotMatch(read('src/pages/index.astro'), /Your email stays with Compliance365/);
    assert.match(read('src/pages/free-roadmap.astro'), /privacy\/`\}>Privacy Policy/);
    assert.match(read('src/pages/posture-scan/index.astro'), /ps-capture-note">[^<]*<a href="\/privacy\/">Privacy Policy/);
  });
});

describe('Checkpoint data claims', () => {
  test('no page says Checkpoint has no backend and no database', () => {
    const files = ['src/pages/security/index.astro', 'src/pages/checkpoint-console/index.astro', 'src/pages/checkpoint-console/how-it-works.astro',
      'src/pages/services/rffr.astro', 'src/pages/services/irap.astro', 'src/pages/services/is18.astro', 'src/data/ad-landing-pages.js',
      'src/content/blog/checkpoint-compliance-console-launch.md', 'public/checkpoint/index.html', 'public/checkpoint/onboarding.html'];
    for (const f of files) assert.doesNotMatch(read(f), /no backend and no (vendor )?database|There is no backend|No backend\. No database|no backend or vendor database/i, f);
  });
  test('version and changelog are in step', () => {
    /* Was pinned to 1.232.0; later releases keep the 1.232.0 entry and
       keep VERSION in step with the newest changelog entry. */
    const v = read('public/checkpoint/VERSION').trim();
    const log = read('public/checkpoint/changelog.js');
    assert.match(log, /version: '1\.232\.0'/);
    assert.equal(log.match(/version: '([\d.]+)'/)[1], v);
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
const PUBLIC_DIR = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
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

describe('in the browser', { skip: skipReason || false }, () => {
  test('the sign-in page links to the Privacy Policy and Terms', async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(baseUrl + '/checkpoint/index.html', { waitUntil: 'domcontentloaded' });
    const resid = page.locator('#gate .resid');
    await resid.waitFor({ state: 'attached' });
    assert.match(await resid.textContent(), /Checkpoint itself sends us only licence checks and error and setup-health reports/);
    assert.equal(await resid.locator('a', { hasText: 'Privacy Policy' }).getAttribute('href'), '/privacy/');
    assert.equal(await resid.locator('a', { hasText: 'Terms' }).getAttribute('href'), '/terms/');
    await page.close();
  });
});
