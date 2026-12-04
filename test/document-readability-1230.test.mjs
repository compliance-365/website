// Document readability (1.230.0): every policy clause has a short
// label, the rule renders in normal weight with a quiet "Why" note
// that an organisation can keep to drafts, scope documents open with an
// "At a glance" box, and the Enterprise layout uses the report look
// (light paper cover, Bricolage Grotesque, numbered circles). Word matches.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const PUBLIC_DIR = join(ROOT, 'public');
const ctx = { window: {}, console, TextEncoder, TextDecoder, Uint8Array, Date, Math, JSON };
vm.createContext(ctx);
vm.runInContext(readFileSync(join(PUBLIC_DIR, 'checkpoint/templates.js'), 'utf8'), ctx);
vm.runInContext(readFileSync(join(PUBLIC_DIR, 'checkpoint/lib.js'), 'utf8'), ctx);
const Lib = ctx.window.CheckpointLib;
const TEMPLATES = ctx.window.POLICY_TEMPLATES;
const app = readFileSync(join(PUBLIC_DIR, 'checkpoint/app.js'), 'utf8');

describe('statement labels', () => {
  test('every template statement has a short label', () => {
    for (const t of TEMPLATES) {
      for (const s of t.policyStatements || []) {
        assert.equal(typeof s, 'object', t.id);
        assert.ok(s.label && s.label.trim(), t.id + ': ' + String(s.rule).slice(0, 40));
        assert.ok(s.label.split(/\s+/).length <= 6, t.id + ' label too long: ' + s.label);
        assert.doesNotMatch(s.label, /[.:]$/, t.id + ': ' + s.label);
      }
    }
  });
  test('labels are unique within a document', () => {
    for (const t of TEMPLATES) {
      const seen = new Set();
      for (const s of t.policyStatements || []) {
        const k = s.label.toLowerCase() + '|' + (s.requiresFw || '');
        assert.ok(!seen.has(k), t.id + ' repeats ' + s.label);
        seen.add(k);
      }
    }
  });
  test('statementParts splits label, text and reason', () => {
    assert.deepEqual({ ...Lib.statementParts({ label: 'Scope statement', rule: 'Scope statement: the ISMS of Acme.', because: 'b' }) }, { label: 'Scope statement', text: 'The ISMS of Acme.', because: 'b' });
    assert.deepEqual({ ...Lib.statementParts({ label: 'Backups', rule: 'Backups are taken daily.' }) }, { label: 'Backups', text: 'Backups are taken daily.', because: '' });
    // Drafts and AI strings: a short "Label:" prefix becomes the label.
    assert.deepEqual({ ...Lib.statementParts('People in scope: The director.') }, { label: 'People in scope', text: 'The director.', because: '' });
    assert.deepEqual({ ...Lib.statementParts({ rule: 'Backups: taken daily.', because: 'x' }) }, { label: 'Backups', text: 'Taken daily.', because: 'x' });
    // A long lead-in or a sentence with a full stop is not a label.
    assert.equal(Lib.statementParts('Vulnerabilities are remediated within timeframes set by severity, counted from when raised: Critical 7 days.').label, '');
    assert.equal(Lib.statementParts('Issues under Clause 4.1 were considered: none.').label, '');
    assert.equal(Lib.statementParts('No colon here.').text, 'No colon here.');
  });
  test('the editor line round-trips the label', () => {
    const line = Lib.statementEditorLine({ label: 'Backups', rule: 'Backups are taken daily.', because: 'Recovery depends on it.' });
    assert.equal(line, 'Backups: Backups are taken daily. :: Recovery depends on it.');
    const i = line.indexOf('::');
    const back = Lib.statementParts({ rule: line.slice(0, i).trim(), because: line.slice(i + 2).trim() });
    assert.equal(back.label, 'Backups');
    assert.equal(back.text, 'Backups are taken daily.');
    assert.match(app, /map\(window\.CheckpointLib\.statementEditorLine\)/);
  });
  test('Why notes: always in drafts, optional in approved copies', () => {
    assert.equal(Lib.showStatementReasons(false, 'drafts'), true);
    assert.equal(Lib.showStatementReasons(true, 'drafts'), false);
    assert.equal(Lib.showStatementReasons(true, 'all'), true);
    assert.equal(Lib.showStatementReasons(true, undefined), true);
  });
  test('the setting is wired: control, handler, mutating action, export calls', () => {
    assert.match(app, /id="docGuidanceNotesInput"/);
    assert.match(app, /setDocGuidanceNotes: async function/);
    assert.match(app, /MUTATING_ACTIONS = new Set\(\[[\s\S]*'setDocGuidanceNotes'/);
    const docxCalls = app.match(/buildPolicyDocx\(c, Object\.assign\(\{[\s\S]*?\}, docControlFor/g);
    assert.equal(docxCalls.length, 2);
    docxCalls.forEach((c) => assert.match(c, /guidanceNotes: docGuidanceNotes\(\)/));
  });
});

describe('at a glance', () => {
  test('scope documents carry key facts', () => {
    const isms = TEMPLATES.find((t) => t.id === 'isms-scope');
    assert.equal(JSON.stringify(isms.atAGlance.map((g) => g.label)), JSON.stringify(['Scope statement', 'Organisation', 'Products and services', 'Locations']));
    assert.equal(isms.atAGlance[0].value, '{{scopeStatement}}');
    const aims = TEMPLATES.find((t) => t.id === 'aims-scope');
    assert.equal(aims.atAGlance[0].value, '{{aimsScopeStatement}}');
    assert.match(app, /out\.atAGlance = out\.atAGlance\.map\(function \(g\) \{ return \{ label: g\.label, value: resolveOrgTokens\(g\.value\) \}; \}\);/);
  });
});

describe('Word export', () => {
  const docx = () => {
    const t = Object.assign({}, TEMPLATES.find((x) => x.id === 'isms-scope'));
    t.atAGlance = [{ label: 'Scope statement', value: 'The ISMS of Acme.' }];
    t.policyStatements = [{ label: 'People in scope', rule: 'People in scope: the director.', because: 'Contractors go wrong.' }, 'Backups: taken daily.'];
    return { t };
  };
  test('clause label, normal-weight rule, Why note and glance table', () => {
    const { t } = docx(false);
    const bytes = Lib.buildPolicyDocx(t, { clientLabel: 'Acme', approved: false, generatedDate: '4 December 2026', layout: 'enterprise' });
    const xml = Buffer.from(bytes).toString('latin1');
    // document.xml is stored uncompressed by buildZip.
    assert.match(xml, /AT A GLANCE/);
    assert.match(xml, /The ISMS of Acme\./);
    assert.match(xml, /<w:b\/><w:color w:val="0B0B0C"\/><\/w:rPr><w:t xml:space="preserve">People in scope<\/w:t>/);
    assert.match(xml, /<w:t xml:space="preserve">The director\.<\/w:t>/);
    assert.match(xml, /Why: <\/w:t>[\s\S]*Contractors go wrong\./);
    assert.match(xml, /<w:t xml:space="preserve">Backups<\/w:t>/);
    assert.match(xml, /w:fill="[0-9A-F]{6}"\/><w:spacing w:before="0" w:after="60"\/><w:ind w:left="240"\/><\/w:pPr><w:r><w:rPr><w:b\/><w:color w:val="1F3A5F"\/>/, 'light title block in the client colour (navy by default)');
  });
  test('approved copy without Why notes when the setting says drafts only', () => {
    const { t } = docx(true);
    const xml = (o) => Buffer.from(Lib.buildPolicyDocx(t, Object.assign({ clientLabel: 'Acme', approved: true, generatedDate: '4 December 2026', layout: 'enterprise' }, o))).toString('latin1');
    assert.doesNotMatch(xml({ guidanceNotes: 'drafts' }), /Contractors go wrong/);
    assert.match(xml({ guidanceNotes: 'all' }), /Contractors go wrong/);
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2' };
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
    let body = await readFile(filePath);
    if (filePath.endsWith('/checkpoint/app.js')) body = Buffer.from(String(body).replace('  function buildTemplateHtml(t, opts) {', '  window.__bt = function () { return buildTemplateHtml.apply(null, arguments); }; window.__epc = function () { return effectivePolicyContent.apply(null, arguments); };\n  function buildTemplateHtml(t, opts) {'));
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'application/octet-stream' });
    res.end(body);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  baseUrl = 'http://127.0.0.1:' + server.address().port;
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

describe('in the browser', { skip: skipReason || false }, () => {
  test('ISMS scope: labels, Why notes, at a glance and the report look', async () => {
    const page = await browser.newPage();
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    const build = (approved, guidanceNotes) => page.evaluate(({ approved, guidanceNotes }) => {
      const t = window.POLICY_TEMPLATES.find((x) => x.id === 'isms-scope');
      return window.__bt(window.__epc(t, t.title + '.html'), { clientLabel: 'Acme', owner: 'Cem', reviewDate: '2027-12-04', approved, generatedDate: '4 December 2026', version: approved ? '1.0' : '', approvedBy: approved ? 'Ekin' : '', classification: 'Internal', layout: 'enterprise', guidanceNotes });
    }, { approved, guidanceNotes });
    const html = await build(false, 'all');
    assert.match(html, /@font-face\{font-family:'Bricolage Grotesque'/);
    assert.match(html, /@page:first\{margin:0;/, 'full-bleed cover in print');
    const doc = await browser.newPage();
    await doc.setContent(html);
    const r = await doc.evaluate(() => {
      const first = document.querySelector('.stmt');
      return {
        label: first.querySelector('.stmt-label').textContent,
        rule: first.querySelector('.stmt-rule').textContent,
        ruleWeight: getComputedStyle(first.querySelector('.stmt-rule')).fontWeight,
        why: first.querySelector('.because').textContent,
        labels: document.querySelectorAll('.stmt-label').length, stmts: document.querySelectorAll('.stmt').length,
        glance: [...document.querySelectorAll('.glance dt')].map((d) => d.textContent),
        glanceBeforeFirstSection: !!document.querySelector('.glance') && (document.querySelector('.glance').compareDocumentPosition(document.querySelector('h2')) & Node.DOCUMENT_POSITION_FOLLOWING) > 0,
        coverBg: getComputedStyle(document.querySelector('.cover')).backgroundColor,
        bodyFont: getComputedStyle(document.body).fontFamily,
        h2Eyebrow: getComputedStyle(document.querySelector('h2'), '::before').content,
        tocFirst: document.querySelector('.toc li').textContent.trim()
      };
    });
    assert.equal(r.label, 'Scope statement');
    assert.doesNotMatch(r.rule, /^Scope statement:/, 'the label is not repeated in the rule');
    assert.equal(r.ruleWeight, '400');
    assert.match(r.why, /^Why /);
    assert.equal(r.labels, r.stmts, 'every clause has a label');
    assert.deepEqual(r.glance, ['Scope statement', 'Organisation', 'Products and services', 'Locations']);
    assert.ok(r.glanceBeforeFirstSection);
    assert.equal(r.coverBg, 'rgb(250, 247, 241)', 'light paper cover');
    assert.match(r.bodyFont, /Bricolage Grotesque/);
    assert.match(r.h2Eyebrow, /counter\(sec\)/, 'section number in a circle');
    assert.match(r.tocFirst, /^01/);
    // Approved copy: Why notes follow the setting.
    assert.doesNotMatch(await build(true, 'drafts'), /class="because"/);
    assert.match(await build(true, 'all'), /class="because"/);
    // Never Compliance365 orange in a client document without a brand colour.
    assert.doesNotMatch(html.match(/<style>[\s\S]*?<\/style>/)[0], /#BE4A1E/i);
    await page.close(); await doc.close();
  });
});
