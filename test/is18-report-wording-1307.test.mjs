// IS18 annual return readiness report wording (1.307.3): unmet controls are "gaps", not
// "departures"; IS18.5.4 is labelled as coming from privacy law; the report says the codes
// are Checkpoint's own. Register data is never touched.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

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
    let body = await readFile(filePath);
    if (filePath.endsWith('/checkpoint/app.js')) body = Buffer.from(String(body).replace('  function orgProfileValue(key) {', '  window.__S = function () { return S; };\n  window.__RB = function () { return REPORT_BUILDERS; };\n  window.__build = function (t) { return buildTemplateHtml(effectivePolicyContent(t, t.title + \'.html\'), { clientLabel: \'Test Agency\', owner: \'Owner\', generatedDate: \'1 January 2027\', reviewDate: \'2027-12-01\' }); };\n  function orgProfileValue(key) {'));
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'application/octet-stream' });
    res.end(body);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  baseUrl = 'http://127.0.0.1:' + server.address().port;
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

async function build(ents, when) {
  const ctx = await browser.newContext({ timezoneId: 'Australia/Brisbane' });
  const page = await ctx.newPage();
  if (when) await page.clock.setFixedTime(new Date(when));
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__S && window.__S().settings && window.__S().controls);
  const r = await page.evaluate((e) => {
    const S = window.__S();
    S.entitlements = e;
    const rows = S.controls.filter((c) => c.fw === 'is18');
    rows.forEach((c, i) => { c.app = true; c.st = i % 2 ? 'In progress' : 'Not started'; });
    let added = false;
    if (!rows.some((c) => c.id === 'IS18.5.4')) {
      S.controls.push({ fw: 'is18', id: 'IS18.5.4', t: 'Data breach response aligned with Information Privacy Act obligations', app: true, st: 'In progress', own: '', evidenceUrl: '', just: '' });
      added = true;
    }
    const before = JSON.stringify(S.controls.filter((c) => c.fw === 'is18'));
    const rep = window.__RB().is18return();
    const after = JSON.stringify(S.controls.filter((c) => c.fw === 'is18'));
    return { rep, untouched: before === after, added };
  }, ents);
  return { page, errors, r };
}
const text = (rep) => JSON.stringify([rep.dashboard && rep.dashboard.intro, (rep.dashboard && rep.dashboard.charts || []).map((c) => c.svg), rep.sections.map((s) => [s.heading, s.html])]);

describe('IS18 annual return readiness report wording', { skip: skipReason || false }, () => {
  test('unmet controls are called gaps, not departures', async () => {
    const { page, errors, r } = await build({ iso27001: true, is18: true });
    const t = text(r.rep);
    assert.ok(r.rep.sections.some((s) => /^Gaps and exclusions for the attestation \(\d+\)$/.test(s.heading)), 'heading');
    assert.ok(!r.rep.sections.some((s) => /^Departures/.test(s.heading)), 'old heading gone');
    assert.ok(/gaps? or exclusions? to review/.test(r.rep.dashboard.intro));
    assert.ok(!/ departures? to review/.test(r.rep.dashboard.intro));
    assert.ok(t.includes('Gaps to review') && !t.includes('Departures to review'));
    assert.ok(t.includes('These are gaps, not departures'));
    assert.deepEqual(errors, []);
    await page.close();
  });
  test('IS18.5.4 is labelled as coming from privacy law, and only that row', async () => {
    const { page, errors, r } = await build({ iso27001: true, is18: true });
    const t = text(r.rep);
    assert.ok(t.includes('not from the IS18 policy'));
    assert.equal(t.split('not from the IS18 policy').length - 1 >= 1, true);
    const rep = r.rep.sections.find((s) => /^Reporting obligations/.test(s.heading)).html;
    const rowsHtml = rep.split('<tr>').filter((x) => x.includes('rpt-idc'));
    rowsHtml.forEach((x) => { assert.equal(x.includes('not from the IS18 policy'), x.includes('IS18.5.4'), x.slice(0, 120)); });
    assert.deepEqual(errors, []);
    await page.close();
  });
  test('the report says the codes are Checkpoint\u2019s own and the percentages are not the rating', async () => {
    const { page, errors, r } = await build({ iso27001: true, is18: true });
    const about = r.rep.sections.find((s) => s.heading === 'About this pack').html;
    assert.ok(about.includes('Checkpoint\u2019s own references'));
    assert.ok(about.includes('not the policy\u2019s numbering'));
    assert.ok(about.includes('does not rate the agency on them'));
    assert.deepEqual(errors, []);
    await page.close();
  });
  test('building the report changes no control row', async () => {
    const { page, errors, r } = await build({ iso27001: true, is18: true });
    assert.equal(r.untouched, true);
    assert.deepEqual(errors, []);
    await page.close();
  });
  test('days to 30 September are whole Brisbane calendar days, and the due date itself still counts to this year', async () => {
    const cases = [
      ['2027-09-28T09:00:00+10:00', 2, '30 September 2027'],
      ['2027-09-29T09:00:00+10:00', 1, '30 September 2027'],
      ['2027-09-29T23:30:00+10:00', 1, '30 September 2027'],
      ['2027-09-30T00:10:00+10:00', 0, '30 September 2027'],
      ['2027-09-30T17:00:00+10:00', 0, '30 September 2027'],
      ['2027-10-01T08:00:00+10:00', 365, '30 September 2028']
    ];
    for (const [when, days, label] of cases) {
      const { page, errors, r } = await build({ iso27001: true, is18: true }, when);
      const intro = r.rep.dashboard.intro;
      assert.ok(intro.includes(label), when + ' ' + intro);
      if (days === 0) assert.ok(intro.includes('(today)'), when + ' ' + intro);
      else assert.ok(intro.includes('(' + days + ' day'), when + ' ' + intro);
      assert.ok(r.rep.dashboard.charts[0].svg.includes('>' + days + '<'), when + ' kpi');
      assert.deepEqual(errors, []);
      await page.close();
    }
  });
  test('a tenant without IS18 gets an empty report and no error', async () => {
    const { page, errors, r } = await build({ iso27001: true });
    assert.deepEqual(r.rep.sections, []);
    assert.deepEqual(errors, []);
    await page.close();
  });
});
