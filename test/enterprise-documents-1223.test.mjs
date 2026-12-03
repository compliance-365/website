// Enterprise client documents (1.223.0): every report carries the
// client's identity (logo, brand colour, no Compliance365 mark), a full
// document control page (owner, approver, status, review date, version
// history), numbered sections, and a Role / Name / Signature / Date
// sign-off. Policy Word exports carry the client's logo and a running
// header. Policy wording uses the organisation's own intervals.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import Lib from '../public/checkpoint/lib.js';

const require = createRequire(import.meta.url);
global.window = global.window || {};
global.location = global.location || { href: 'https://example.com/checkpoint/index.html' };
require('../public/checkpoint/report.js');
const { buildReport } = window.ReportEngine;
const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const app = readFileSync(join(ROOT, 'public/checkpoint/app.js'), 'utf8');
const templatesSrc = readFileSync(join(ROOT, 'public/checkpoint/templates.js'), 'utf8');
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAASwAAABkCAIAAACzY5qXAAABM0lEQVR4nO3TIQEAIADAMCAACclAf0mMC7YEN5/7ngF0Vh0AvzMhxEwIMRNCzIQQMyHETAgxE0LMhBAzIcRMCDETQsyEEDMhxEwIMRNCzIQQMyHETAgxE0LMhBAzIcRMCDETQsyEEDMhxEwIMRNCzIQQMyHETAgxE0LMhBAzIcRMCDETQsyEEDMhxEwIMRNCzIQQMyHETAgxE0LMhBAzIcRMCDETQsyEEDMhxEwIMRNCzIQQMyHETAgxE0LMhBAzIcRMCDETQsyEEDMhxEwIMRNCzIQQMyHETAgxE0LMhBAzIcRMCDETQsyEEDMhxEwIMRNCzIQQMyHETAgxE0LMhBAzIcRMCDETQsyEEDMhxEwIMRNCzIQQMyHETAgxE0LMhBAzIcRMCDETQsyEEDMhxEwIsQfoowGgoAIGhwAAAABJRU5ErkJggg==';

function spec(o) {
  return Object.assign({
    type: 'rtp', reportTitle: 'Risk Treatment Plan', framework: 'ISO 27001',
    client: { name: 'Harbourline Logistics', logoUrl: null, brandColor: null }, partner: { name: '', logoUrl: '' },
    classification: 'Commercial in Confidence', version: 2, date: '4 December 2026', dateIso: '2026-12-04', preparedBy: 'Jane Practitioner',
    dashboard: { intro: 'Intro.', charts: [{ figure: 1, title: 'Heatmap', caption: 'c', svg: '<svg></svg>' }] },
    sections: [{ heading: 'Risk treatment plan', html: '<p>x</p>', pageBreak: true }],
    methodology: { signals: [], scanTimestamps: [], coverage: { automatable: 1, total: 2 }, scoringNote: '' },
    signOff: { preparedBy: 'Jane Practitioner', clientApprover: '' }
  }, o);
}

describe('report cover carries the client, not Compliance365', () => {
  test('no Compliance365 mark; client name as a wordmark when there is no logo', () => {
    const html = buildReport(spec());
    assert.doesNotMatch(html, /COMPLIANCE<\/span>|>365</);
    assert.match(html, /<div class="rpt-cover-wordmark">Harbourline Logistics<\/div>/);
    assert.doesNotMatch(html, /<div class="rpt-cover-credit"/, 'no credit line unless a delivering firm is set');
  });
  test('client logo on the cover; a delivering firm is a small credit', () => {
    const html = buildReport(spec({ client: { name: 'H', logoUrl: PNG }, partner: { name: 'Acme MSP', logoUrl: '' } }));
    assert.match(html, /<img class="rpt-cover-logo" src="data:image\/png/);
    assert.match(html, /rpt-cover-credit"><span>Prepared by<\/span><b>Acme MSP<\/b>/);
  });
  test('accent is the client brand colour, else neutral navy (not Checkpoint orange)', () => {
    assert.match(buildReport(spec()), /\.rpt-rule\{width:100%;height:2px;background:#1F3A5F/);
    assert.doesNotMatch(buildReport(spec()), /#BE4A1E/);
    assert.match(buildReport(spec({ client: { name: 'H', brandColor: '#0E6E5C' } })), /background:#0E6E5C/);
    assert.doesNotMatch(buildReport(spec()), /Bricolage|Manrope/, 'neutral corporate type, not the Compliance365 brand fonts');
  });
});

describe('document control, contents and numbering', () => {
  test('front matter page holds document control, history, handling and a numbered contents list', () => {
    const html = buildReport(spec({ docControl: { owner: 'Sam', approver: 'Cath', status: 'Issued for review and approval', nextReview: '4 December 2027' } }));
    const front = html.slice(html.indexOf('rpt-front'), html.indexOf('<div class="rpt-page" id="sec-dashboard"'));
    ['Document control', 'Version history', 'Distribution:', 'Contents', 'Cath', 'Sam', '4 December 2027', 'Commercial in Confidence'].forEach((x) => assert.ok(front.includes(x), x));
    assert.match(front, /<span class="rpt-toc-n">1<\/span>Executive dashboard[\s\S]*<span class="rpt-toc-n">2<\/span>Risk treatment plan[\s\S]*<span class="rpt-toc-n">3<\/span>Methodology[\s\S]*<span class="rpt-toc-n">4<\/span>Sign-off/);
    assert.equal((html.match(/<h2>Document control<\/h2>/g) || []).length, 1);
  });
  test('section headings carry the same numbers as the contents', () => {
    const html = buildReport(spec());
    assert.match(html, /<h2><span class="rpt-num">2<\/span>Risk treatment plan<\/h2>/);
    assert.match(html, /<h2><span class="rpt-num">4<\/span>Sign-off<\/h2>/);
  });
  test('a note with no charts is a Summary, not an Executive dashboard', () => {
    const html = buildReport(spec({ dashboard: { intro: 'Held 3 Nov.' } }));
    assert.match(html, /<h2><span class="rpt-num">1<\/span>Summary<\/h2>/);
    assert.doesNotMatch(html, /Executive dashboard/);
  });
  test('the printed footer is sentence case and numbers every page', () => {
    const html = buildReport(spec());
    assert.match(html, /@bottom-right\{content:"Page " counter\(page\) " of " counter\(pages\)/);
    assert.doesNotMatch(html.match(/@page\{@top-left[^]*?@page:first/)[0], /text-transform:uppercase/);
  });
});

describe('reportDocControl()', () => {
  const log = [
    { action: 'Report generated', targetType: 'Report', targetId: 'soa', entryDateTime: '2026-10-01T01:00:00Z', actor: 'Ekin', after: JSON.stringify({ version: 1 }) },
    { action: 'Report generated', targetType: 'Report', targetId: 'soa', entryDateTime: '2026-11-01T01:00:00Z', actor: 'Ekin', after: JSON.stringify({ version: 2 }) },
    { action: 'Report generated', targetType: 'Report', targetId: 'rtp', entryDateTime: '2026-11-02T01:00:00Z', actor: 'Ekin', after: JSON.stringify({ version: 1 }) },
    { action: 'Report generated', targetType: 'Report', targetId: 'soa', entryDateTime: 'bad', actor: 'X', after: 'not json' }
  ];
  test('history comes from the versions actually issued, oldest first, then this one', () => {
    const dc = Lib.reportDocControl({ type: 'soa', version: 3, dateIso: '2026-12-04', date: '4 Dec 2026', preparedBy: 'Jane', auditLog: log, fmt: (x) => String(x).slice(0, 10) });
    assert.deepEqual(dc.history.map((h) => h.version), [1, 2, 3]);
    assert.equal(dc.history[0].description, 'First issue');
    assert.equal(dc.history[2].by, 'Jane');
  });
  test('a living document is due for review at the interval the organisation set', () => {
    const dc = Lib.reportDocControl({ type: 'soa', version: 1, dateIso: '2026-12-04', reviewMonths: '6', fmt: (x) => x });
    assert.equal(dc.living, true);
    assert.match(dc.nextReview, /^2027-06-04 \(review interval the organisation has set: currently 6 months\)$/);
    assert.match(Lib.reportDocControl({ type: 'rtp', version: 1, dateIso: '2026-12-04', fmt: (x) => x }).nextReview, /currently 12 months/);
  });
  test('a record of a point in time says review does not apply; status defaults honestly', () => {
    const dc = Lib.reportDocControl({ type: 'minutes', version: 1, dateIso: '2026-12-04' });
    assert.equal(dc.living, false);
    assert.match(dc.nextReview, /^Not applicable/);
    assert.equal(dc.status, 'Issued for review and approval');
  });
});

describe('Word export: logo and running header', () => {
  const t = { title: 'Access Control Policy', purpose: 'p', scope: 's', policyStatements: ['r'], reviewCadence: 'r', controls: [] };
  /* STORE-zip reader, as in lib.test.mjs. */
  const parts = (bytes) => {
    const u16 = (o) => bytes[o] | (bytes[o + 1] << 8);
    const u32 = (o) => (bytes[o] | (bytes[o + 1] << 8) | (bytes[o + 2] << 16) | (bytes[o + 3] << 24)) >>> 0;
    const out = {}; let o = 0;
    while (o < bytes.length && u32(o) === 0x04034b50) {
      const size = u32(o + 18), nameLen = u16(o + 26), extra = u16(o + 28), ds = o + 30 + nameLen + extra;
      out[new TextDecoder().decode(bytes.slice(o + 30, o + 30 + nameLen))] = { bytes: bytes.slice(ds, ds + size) };
      o = ds + size;
    }
    return out;
  };
  test('a PNG logo is embedded on the enterprise cover with its relationship and content type', () => {
    const p = parts(Lib.buildPolicyDocx(t, { layout: 'enterprise', logoUrl: PNG, clientLabel: 'Harbourline', approved: true, classification: 'Internal' }));
    assert.ok(p['word/media/logo.png'], 'logo part');
    assert.equal(p['word/media/logo.png'].bytes[1], 0x50);
    const dec = (n) => new TextDecoder().decode(p[n].bytes);
    assert.match(dec('word/_rels/document.xml.rels'), /Id="rId4"[^>]*Target="media\/logo\.png"/);
    assert.match(dec('[Content_Types].xml'), /<Default Extension="png" ContentType="image\/png"\/>/);
    assert.match(dec('word/document.xml'), /<a:blip r:embed="rId4"\/>/);
    assert.match(dec('word/document.xml'), /<wp:extent cx="2160000" cy="720000"\/>/, 'scaled to fit 6 cm x 2 cm');
    assert.match(dec('word/header1.xml'), /INTERNAL[\s\S]*Harbourline · Access Control Policy/);
    assert.match(dec('word/document.xml'), /<w:headerReference w:type="default" r:id="rId3"\/><w:footerReference/);
  });
  test('no logo, an SVG logo or another layout: no image part', () => {
    assert.equal(Lib.docxLogoFromDataUrl('data:image/svg+xml;base64,PHN2Zz4='), null);
    assert.equal(Lib.docxLogoFromDataUrl('data:image/png;base64,AAAA'), null);
    assert.ok(!parts(Lib.buildPolicyDocx(t, { layout: 'enterprise', logoUrl: 'data:image/svg+xml;base64,PHN2Zz4=' }))['word/media/logo.svg']);
    assert.ok(!parts(Lib.buildPolicyDocx(t, { layout: 'standard', logoUrl: PNG }))['word/media/logo.png']);
  });
  test('both Word export paths pass the client logo', () => {
    assert.equal((app.match(/brandColor: clientBrandColor\(\) \|\| '', logoUrl: \(S\.settings && S\.settings\.clientLogoUrl\) \|\| ''/g) || []).length, 2);
  });
});

describe('report builders', () => {
  test('minutes: approval is the sign-off block, no duplicate approval section, no scan methodology', () => {
    const m = app.slice(app.indexOf('    minutes: function () {'), app.indexOf('    soc2sysdesc: function () {'));
    assert.doesNotMatch(m, /heading: 'Approval'/);
    assert.match(m, /noMethodology: true/);
    assert.match(m, /approver: rec\.signedOffBy \|\| ''/);
  });
  test('a completed internal audit report states scope, criteria and method instead of workpack instructions', () => {
    assert.match(app, /if \(a\.status === 'Completed'\) sections\.push\(\{ heading: 'Audit scope and criteria'/);
    assert.match(app, /owner: a\.auditor \|\| ''/);
  });
  test('the SoA reports its own approval and no longer repeats "Document control" as a section', () => {
    assert.match(app, /docControl: soaReportDocControl\(activeFw\)/);
    assert.match(app, /heading: 'Approval status and changes'/);
  });
});

describe('policy wording uses the organisation’s intervals', () => {
  test('exception reviews follow the risk review interval, not a fixed "annually"', () => {
    assert.doesNotMatch(templatesSrc, /reviewed (at least )?annually/);
    assert.ok((templatesSrc.match(/reviewed \{\{cadence:risk-review\}\}/g) || []).length >= 4);
  });
  test('the ISMS statement stays short; objectives are listed in its explanation', () => {
    window.POLICY_TEMPLATES = undefined;
    require('../public/checkpoint/templates.js');
    const isp = window.POLICY_TEMPLATES.find((x) => x.id === 'infosec-policy');
    const st = isp.policyStatements.find((s) => typeof s === 'object' && /The ISMS exists/.test(s.rule));
    assert.doesNotMatch(st.rule, /register:objectives/);
    assert.match(st.because, /The current objectives are: \{\{register:objectives\}\}/);
  });
});

/* Browser: generate real reports from the demo and check what renders. */
let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
const PUBLIC_DIR = join(ROOT, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2' };
let server = null, baseUrl = '', browser = null;
if (!skipReason) {
  server = createServer(async (req, res) => {
    // Only ever serve files inside public/: a request like /../../etc
    // resolves outside it and is refused.
    const root = resolve(PUBLIC_DIR);
    const fp = resolve(root, '.' + decodeURIComponent(req.url.split('?')[0]));
    if (!fp.startsWith(root + sep)) { res.writeHead(403); res.end(); return; }
    const st = await stat(fp).catch(() => null);
    if (!st || !st.isFile()) { res.writeHead(404); res.end(); return; }
    let body = await readFile(fp);
    if (fp.endsWith('/checkpoint/app.js')) body = Buffer.from(String(body).replace('  function buildReportFor(type) {', '  window.__brf = function (t) { return buildReportFor(t); }; window.__S = function () { return S; };\n  function buildReportFor(type) {'));
    res.writeHead(200, { 'Content-Type': MIME[extname(fp)] || 'application/octet-stream' });
    res.end(body);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  baseUrl = 'http://127.0.0.1:' + server.address().port;
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

describe('in the browser', { skip: skipReason || false }, () => {
  test('SoA, minutes and audit report render with the enterprise front matter and the client logo', async () => {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__S && window.__S().settings);
    const out = await page.evaluate((logo) => {
      const S = window.__S();
      S.settings.clientLogoUrl = logo; S.settings.clientBrandColor = '#0E6E5C';
      window._minutesReview = (S.reviews[0] || {}).id;
      window._workpackAudit = ((S.audits || []).find((a) => a.status === 'Completed') || S.audits[0] || {}).id;
      const r = {};
      ['soa', 'rtp', 'minutes', 'workpack', 'stage1', 'exec'].forEach((t) => { const b = window.__brf(t); r[t] = b && b.html; });
      return r;
    }, PNG);
    for (const [type, html] of Object.entries(out)) {
      assert.ok(html, type + ' built');
      assert.match(html, /<img class="rpt-cover-logo"/, type + ' has the client logo');
      assert.doesNotMatch(html, /COMPLIANCE<\/span>/, type + ' has no Compliance365 mark');
      assert.match(html, /<h2>Document control<\/h2>/, type);
      assert.equal((html.match(/<h2>Document control<\/h2>/g) || []).length, 1, type + ' one document control');
    }
    assert.match(out.soa, /Next review<\/th><td>[^<]*\(review interval the organisation has set/);
    assert.match(out.minutes, /Next review<\/th><td>Not applicable/);
    assert.doesNotMatch(out.minutes, /Methodology/);
    const doc = await browser.newPage();
    await doc.setContent(out.rtp);
    const r = await doc.evaluate(() => ({
      tocN: [...document.querySelectorAll('.rpt-toc-n')].map((x) => x.textContent),
      nums: [...document.querySelectorAll('h2 .rpt-num')].map((x) => x.textContent),
      signRows: [...document.querySelectorAll('.rpt-signoff tbody th')].map((x) => x.textContent),
      coverVisible: getComputedStyle(document.querySelector('.rpt-cover')).display !== 'none'
    }));
    assert.deepEqual(r.nums, r.tocN, 'heading numbers match the contents');
    assert.ok(r.coverVisible);
    assert.equal(r.signRows[r.signRows.length - 1], 'Approved by');
    assert.deepEqual(errors, []);
  });
});
