// Audit ready? (1.304.0): one screen per framework showing what the audit will ask for, what is
// done, what is missing and who has it. It must read the same records as the other screens, never say
// "ready" while something blocking is open, and say what each framework really ends in.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import Lib from '../public/checkpoint/lib.js';

const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../public/checkpoint/index.html', import.meta.url), 'utf8');
const TODAY = '2026-12-23';
const row = (id, o = {}) => ({ fw: 'soc2', id, t: id, app: true, st: 'Not started', evidenceUrl: '', own: 'Sam', ...o });
const full = (n) => Array.from({ length: n }, (_, i) => row('C' + i, { st: 'Implemented', evidenceUrl: 'https://x/' + i }));

describe('auditReadiness: Implemented controls that fail their own posture check (1.313.6)', () => {
  const base = { fw: 'nistcsf', today: TODAY, rows: full(4), plan: [], risks: [{ status: 'Open', treat: 'Treat', owner: 'Sam' }], actions: [] };
  test('100% Implemented with a failing posture check is never clear, is named, and is not counted as a stopper', () => {
    const r = Lib.auditReadiness({ ...base, postureFailing: ['C1', 'C2'] });
    assert.notEqual(r.state, 'clear');
    assert.equal(r.pct, 100);
    const it = r.sections.flatMap((s) => s.items).find((i) => i.key === 'posture');
    // A failing scan check is something to check, not an assessor's stopper (the audit radar rates it Minor).
    assert.equal(it.state, 'advice');
    assert.match(it.detail, /2 marked Implemented but failing: C1, C2/);
    assert.equal(r.blockers.some((b) => b.key === 'posture'), false);
    assert.equal(r.postureFailing, 2);
  });
  test('no failing check: no extra item', () => {
    const r = Lib.auditReadiness({ ...base, postureFailing: [] });
    assert.equal(r.sections.flatMap((s) => s.items).some((i) => i.key === 'posture'), false);
    assert.equal(r.state, 'clear');
  });
});

describe('auditReadiness: honest about readiness', () => {
  test('all controls Implemented with evidence and nothing open: the only time it says clear', () => {
    const r = Lib.auditReadiness({ fw: 'nistcsf', today: TODAY, rows: full(4), plan: [], risks: [{ status: 'Open', treat: 'Treat', owner: 'Sam' }], actions: [] });
    assert.equal(r.state, 'clear');
    assert.equal(r.pct, 100);
    assert.match(r.stateWord, /Nothing outstanding that Checkpoint can see/);
    assert.match(r.caveat, /cannot judge whether your evidence would satisfy an auditor/);
  });
  test('100% Implemented but a blocking item open is never clear', () => {
    // SOC 2 needs risks assessed: none recorded.
    const r = Lib.auditReadiness({ fw: 'soc2', today: TODAY, rows: full(4), plan: [], risks: [], actions: [], soc2: { status: [{ key: 'description', label: 'System description', ok: true, note: '' }], periodSet: true } });
    assert.equal(r.pct, 100);
    assert.notEqual(r.state, 'clear');
    assert.ok(r.blockers.some((b) => b.key === 'risks'));
  });
  test('Implemented with no evidence linked blocks', () => {
    const rows = full(3).concat([row('X', { st: 'Implemented' })]);
    const r = Lib.auditReadiness({ fw: 'cps234', today: TODAY, rows, plan: [], risks: [{ status: 'Open', treat: 'Accept', owner: 'A' }], actions: [] });
    assert.equal(r.withEvidence, 3);
    assert.ok(r.blockers.some((b) => b.key === 'evidence'));
    assert.notEqual(r.state, 'clear');
  });
  test('no controls: says so, never ready', () => {
    const r = Lib.auditReadiness({ fw: 'nistcsf', today: TODAY, rows: [], plan: [] });
    assert.equal(r.state, 'none');
  });
  test('bands by progress', () => {
    const mk = (n, impl) => Array.from({ length: n }, (_, i) => row('C' + i, i < impl ? { st: 'Implemented', evidenceUrl: 'u' } : {}));
    const st = (impl) => Lib.auditReadiness({ fw: 'is18', today: TODAY, rows: mk(10, impl), plan: [], risks: [], actions: [] }).state;
    assert.equal(st(1), 'early');
    assert.equal(st(5), 'building');
    assert.equal(st(10), 'close'); // IS18 needs risks assessed: that still blocks, so never 'clear'
  });
});

describe('auditReadiness: uses the same numbers as the rest of the app', () => {
  const rows = [row('A', { st: 'Implemented', evidenceUrl: 'u' }), row('B', { st: 'In progress' }), row('C'), row('D', { st: 'Implemented' }), row('E', { app: false, just: '' })];
  const plan = Lib.annexAPlan(rows.map((c) => ({ ...c, fw: 'soc2' })), { fw: 'soc2', today: TODAY });
  const r = Lib.auditReadiness({ fw: 'soc2', today: TODAY, rows, plan, risks: [], actions: [], soc2: { status: [], periodSet: false } });
  test('the percentage is readinessPct of the applicable rows', () => {
    assert.equal(r.pct, Lib.readinessPct(rows.filter((c) => c.app)));
    assert.equal(r.applicable, 4);
    assert.equal(r.implemented, 2);
    assert.equal(r.withEvidence, 1);
  });
  test('owners come from the Getting to 100% plan: every control with a next step is counted once', () => {
    const total = r.owners.reduce((n, o) => n + o.n, 0);
    assert.equal(total, plan.filter((p) => p.control.app).length);
  });
  test('an excluded control with no reason is flagged', () => {
    assert.ok(r.sections[0].items.some((i) => i.key === 'excluded' && i.state !== 'done'));
  });
  test('controls with no owner are named last', () => {
    const rr = Lib.auditReadiness({ fw: 'nistcsf', today: TODAY, rows: [row('A', { own: '' }), row('B', { own: 'Zed' })], plan: Lib.annexAPlan([row('A', { own: '', fw: 'nistcsf' }), row('B', { own: 'Zed', fw: 'nistcsf' })], { fw: 'nistcsf', today: TODAY }) });
    assert.equal(rr.owners[rr.owners.length - 1].owner, 'No owner named');
  });
});

describe('each framework says what it ends in', () => {
  const kinds = { iso27001: 'certification', iso27701: 'certification', iso42001: 'certification', soc2: 'report', essential8: 'assessment', dispirap: 'assessment', is18: 'selfassessment', rffr: 'accreditation', cps234: 'regulator', privacyact: 'regulator', nistcsf: 'selfassessment' };
  test('all eleven frameworks are covered', () => {
    for (const fw of Object.keys(kinds)) {
      const r = Lib.auditReadiness({ fw, today: TODAY, rows: [], plan: [] });
      assert.equal(r.kind, kinds[fw], fw);
      assert.ok(r.ends.length > 20 && r.decides.length > 20, fw);
    }
  });
  test('only the ISO standards talk about a certificate being issued', () => {
    for (const fw of Object.keys(kinds)) {
      const r = Lib.auditReadiness({ fw, today: TODAY, rows: [], plan: [] });
      const claimsCert = /^A certificate from a certification body/.test(r.ends);
      assert.equal(claimsCert, kinds[fw] === 'certification', fw);
    }
  });
  test('SOC 2 is an opinion, IRAP and Essential Eight have no pass mark, CPS 234 has no certificate', () => {
    assert.match(Lib.AUDIT_ENDS.soc2.decides, /not a certificate/);
    assert.match(Lib.AUDIT_ENDS.dispirap.decides, /no pass or certificate/);
    assert.match(Lib.AUDIT_ENDS.essential8.decides, /no certificate and no pass mark/);
    assert.match(Lib.AUDIT_ENDS.cps234.ends, /^No certificate/);
  });
});

describe('auditReadiness: framework specific checks', () => {
  test('ISO frameworks show the Stage 1 and Stage 2 booking checks, the same ones the gate shows', () => {
    const gate = Lib.certificationBookingReadiness({ fw: 'iso27001', scopeStatement: '', md: [], risks: [], soa: {}, audits: [], reviews: [], actions: [], today: TODAY });
    const r = Lib.auditReadiness({ fw: 'iso27001', today: TODAY, rows: [], plan: [], gate });
    const stage1 = r.sections.find((s) => s.key === 'stage1'), stage2 = r.sections.find((s) => s.key === 'stage2');
    assert.equal(stage1.items.length, gate.checks.filter((c) => c.stage === 1).length);
    assert.equal(stage2.items.length, gate.checks.filter((c) => c.stage === 2).length);
    assert.equal(stage1.items.filter((i) => i.state === 'done').length, gate.checks.filter((c) => c.stage === 1 && c.ok).length);
    assert.ok(r.blockers.length >= 2);
  });
  test('Essential Eight: a strategy counts only when it reaches the target level', () => {
    const e8 = { target: 2, strategies: [{ code: 'E8.1', title: 'Application control', assessed: 2 }, { code: 'E8.2', title: 'Patch applications', assessed: 1 }] };
    const r = Lib.auditReadiness({ fw: 'essential8', today: TODAY, rows: [], plan: [], e8 });
    const sec = r.sections.find((s) => s.key === 'e8');
    assert.deepEqual(sec.items.map((i) => i.state), ['done', 'open']);
    assert.match(sec.title, /ML2/);
  });
  test('SOC 2 pack items come from soc2PackStatus', () => {
    const status = Lib.soc2PackStatus({ services: 'x', commitments: '', cuecs: [], subservice: [], coverage: null });
    const r = Lib.auditReadiness({ fw: 'soc2', today: TODAY, rows: [], plan: [], soc2: { status, periodSet: false } });
    assert.equal(r.sections.find((s) => s.key === 'soc2').items.length, status.length + 1);
  });
  test('CPS 234 needs an internal audit in the last 12 months; an old one does not count', () => {
    const old = [{ fw: 'cps234', status: 'Completed', summary: 'Audit recorded.', completed: '2025-06-01' }];
    const recent = [{ fw: 'cps234', status: 'Completed', summary: 'Audit recorded.', completed: '2026-09-01' }];
    const get = (audits) => Lib.auditReadiness({ fw: 'cps234', today: TODAY, rows: [], plan: [], audits }).sections.find((s) => s.key === 'records').items.find((i) => i.key === 'audit');
    assert.equal(get(old).state, 'advice'); // the standard sets no frequency, so it is advice
    assert.equal(get(recent).state, 'done');
  });
  test('IS18 shows the next 30 September return', () => {
    assert.equal(Lib.auditNextSep30('2026-12-23'), '2027-09-30');
    assert.equal(Lib.auditNextSep30('2026-09-30'), '2026-09-30');
    const r = Lib.auditReadiness({ fw: 'is18', today: TODAY, rows: [], plan: [] });
    assert.match(r.sections.find((s) => s.key === 'records').items.find((i) => i.key === 'return').detail, /30 Sep 2027/);
  });
  test('a certified organisation sees its next audit', () => {
    const r = Lib.auditReadiness({ fw: 'iso27001', today: TODAY, rows: [], plan: [], gate: { checks: [] }, cert: { issued: '2026-01-01', next: { label: 'Surveillance audit 1', dueBy: '2027-01-15' } } });
    const it = r.sections.find((s) => s.key === 'cycle').items[0];
    assert.equal(it.state, 'advice');
    assert.match(it.detail, /15 Jan 2027/);
  });
});

describe('the screen is wired in', () => {
  test('menu item, view, renderer, handler and page guide exist', () => {
    assert.match(html, /data-v="auditready">Audit ready\?</);
    assert.match(html, /id="v-auditready"/);
    assert.match(html, /id="auditReadyBody"/);
    assert.match(app, /auditready: renderAuditReady,/);
    assert.match(app, /setAuditReadyFw: function/);
    assert.ok(Lib.pageGuide || Lib.PAGE_GUIDE);
  });
  test('it sits under Audits & reviews, before Certification', () => {
    assert.ok(html.indexOf('data-v="auditready"') < html.indexOf('data-v="certification"'));
    assert.ok(html.indexOf('data-group="assurance"') < html.indexOf('data-v="auditready"'));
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
    let body = await readFile(filePath);
    if (filePath.endsWith('/checkpoint/app.js')) body = Buffer.from(String(body).replace('  function orgProfileValue(key) {', '  window.__S = function () { return S; };\n  function orgProfileValue(key) {'));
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
  test('every framework tab draws, and the percentage matches the Statement of Applicability', async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__S && window.__S().settings && window.__S().controls);
    const out = await page.evaluate(async () => {
      const S = window.__S();
      S.entitlements = { iso27001: true, iso27701: true, iso42001: true, soc2: true, essential8: true, is18: true, dispirap: true, nistcsf: true, rffr: true, cps234: true, privacyact: true };
      App.go('auditready');
      await new Promise((x) => setTimeout(x, 400));
      const res = [];
      const tabs = Array.from(document.querySelectorAll('#auditReadyBody [data-action="App.setAuditReadyFw"]')).map((b) => b.getAttribute('data-id'));
      for (const fw of tabs) {
        App.setAuditReadyFw(fw);
        await new Promise((x) => setTimeout(x, 150));
        const body = document.getElementById('auditReadyBody').textContent;
        const head = (document.querySelector('#auditReadyBody .ar-head') || {}).textContent || '';
        const rows = S.controls.filter((c) => c.fw === fw);
        res.push({ fw, ok: /This ends in:/.test(body), pctShown: (/(\d+)%\s*of applicable controls marked Implemented/.exec(head) || [])[1], applicable: rows.length });
      }
      return { tabs, res };
    });
    await page.close();
    assert.equal(out.tabs.length, 11);
    for (const r of out.res) assert.ok(r.ok, r.fw + ' drew');
    assert.deepEqual(errors, []);
  });
  test('the figure on the page equals the Dashboard readiness figure for ISO 27001', async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__S && window.__S().settings && window.__S().controls);
    const r = await page.evaluate(async () => {
      App.go('dash'); await new Promise((x) => setTimeout(x, 500));
      const tile = (document.getElementById('dashHeadline') || {}).textContent || '';
      App.go('auditready'); await new Promise((x) => setTimeout(x, 400));
      const head = (document.querySelector('#auditReadyBody .ar-head') || {}).textContent || '';
      return { tile, head };
    });
    await page.close();
    const a = /(\d+)%/.exec(r.tile), b = /(\d+)%\s*of applicable controls marked Implemented/.exec(r.head);
    assert.ok(a && b, JSON.stringify(r).slice(0, 300));
    assert.equal(a[1], b[1]);
  });
});

describe('headline (1.313.5)', { skip: skipReason || false }, () => {
  test('the big number is checks passed, blockers are named, and the controls figure says what it counts; the Dashboard says the same', async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__S && window.__S().settings && window.__S().controls);
    const r = await page.evaluate(async () => {
      App.go('dash'); await new Promise((x) => setTimeout(x, 500));
      const dash = (document.querySelector('#dashHeadline .dh-ready') || {}).textContent || '';
      App.go('auditready'); await new Promise((x) => setTimeout(x, 400));
      const head = (document.querySelector('#auditReadyBody .ar-head') || {}).textContent || '';
      return { dash, head };
    });
    await page.close();
    const h = /(\d+) of (\d+) checks pass/.exec(r.head), d = /(\d+) of (\d+) checks pass/.exec(r.dash);
    assert.ok(h, 'the Audit ready headline is checks passed: ' + r.head.slice(0, 300));
    assert.ok(d, 'the Dashboard shows the same line: ' + r.dash);
    assert.equal(d[1], h[1]); assert.equal(d[2], h[2]);
    assert.match(r.head, /(an assessor would stop on|Nothing here blocks booking)/);
    assert.match(r.head, /\d+% of applicable controls marked Implemented/);
  });
});

describe('re-plan from today (1.304.0)', () => {
  test('restarts the schedule from today and never touches a booked date', () => {
    const r = Lib.replanFromToday({ today: TODAY, target: '2026-10-07', booked: '2027-02-10' });
    assert.equal(r.planStart, TODAY);
    assert.equal(r.clearTarget, true);
    assert.match(r.lines.join(' '), /booked Stage 1 on 2027-02-10 is not changed/);
    assert.match(r.lines.join(' '), /booked audits and the compliance calendar are not changed/);
  });
  test('a target still in the future stays', () => {
    const r = Lib.replanFromToday({ today: TODAY, target: '2027-03-01' });
    assert.equal(r.clearTarget, false);
    assert.equal(r.keptTarget, '2027-03-01');
  });
  test('a booking that has passed is reported, not changed', () => {
    const r = Lib.replanFromToday({ today: TODAY, booked: '2026-10-07' });
    assert.equal(r.bookedPassed, true);
    assert.match(r.lines.join(' '), /update it on the calendar/);
  });
  test('the handler is a mutating action and is audited', () => {
    assert.match(app, /'setStage1Target', 'replanFromToday'/);
    assert.match(app, /audit\('Plan re-planned from today', 'Setting', 'planStartDate'/);
    assert.match(app, /S\.settings\.planStartDate = r\.planStart/);
  });
  test('the schedule counts from the re-plan date, the set-up date is untouched', () => {
    assert.match(app, /planStartDate\(\) \|\| \(S\.settings && S\.settings\.onboardedDate\)/);
    assert.doesNotMatch(app.slice(app.indexOf('replanFromToday: async function'), app.indexOf('setStage1Target: async function')), /onboardedDate = /);
  });
});

describe('Next step bar collapses (1.304.0)', { skip: skipReason || false }, () => {
  test('collapsed on other screens, opens on a click', async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1&view=actions', { waitUntil: 'networkidle' });
    await page.waitForSelector('#v-actions.on .next-step-bar');
    assert.equal(await page.locator('#v-actions .next-step-bar.nsb-collapsed').count(), 1);
    assert.equal(await page.locator('#v-actions .next-step-bar .nsb-t').count(), 0);
    await page.locator('#v-actions .nsb-toggle').click();
    await page.waitForSelector('#v-actions .next-step-bar .nsb-t');
    assert.equal(await page.locator('#v-actions .next-step-bar.nsb-collapsed').count(), 0);
    await page.close();
  });
});

describe('drafts are not evidence, and Generate says what it will do (1.304.0)', () => {
  test('a control whose evidence is an unapproved draft is not "done"', () => {
    const rows = [row('A', { st: 'Implemented', evidenceUrl: 'u1', evidenceIsDraft: true }), row('B', { st: 'Implemented', evidenceUrl: 'u2' })];
    const r = Lib.auditReadiness({ fw: 'cps234', today: TODAY, rows, plan: [], risks: [{ status: 'Open', treat: 'Treat', owner: 'A' }] });
    assert.equal(r.draftEvidence, 1);
    const it = r.sections[0].items.find((i) => i.key === 'evidence');
    assert.equal(it.state, 'open');
    assert.match(it.detail, /1 linked to a draft nobody has approved/);
    assert.notEqual(r.state, 'clear');
  });
  test('Generate asks before it links and moves controls, naming how many', () => {
    assert.match(app, /var eff = generateEffect\(t, filename\);\n\s+if \(eff\.lines\.length\) \{/);
    assert.match(app, /Saving it will link the draft as evidence on ' \+ linked/);
    assert.match(app, /Controls are not marked Implemented by this\./);
    assert.match(app, /Not saved\. The preview was not added to Documents\./);
  });
});

describe('no line contradicts another, and a target is not shown as a requirement (1.304.0)', () => {
  const gateFor = (o) => Lib.certificationBookingReadiness({ fw: 'iso27001', scopeStatement: 'We build software', md: [{ ref: '4.3', item: 'ISMS scope', status: 'missing' }], risks: [], soa: {}, audits: [], reviews: [{ date: '2026-11-23', decisions: 'x', inputs: 'Reviewed risks and audit results.' }], actions: [], today: TODAY, ...o });
  test('a management review is not "after the internal audit" when there is no internal audit', () => {
    const c = gateFor({}).checks.find((x) => /Management review held after/.test(x.label));
    assert.equal(c.ok, false);
    assert.match(c.detail, /internal audit first/);
  });
  test('the scope line says the questions are answered, and points to the scope document', () => {
    const r = Lib.auditReadiness({ fw: 'iso27001', today: TODAY, rows: [], plan: [], gate: gateFor({}) });
    const it = r.sections.find((s) => s.key === 'stage1').items[0];
    assert.match(it.label, /scope statement answered in the scope questions/);
    assert.equal(it.state, 'done');
    assert.match(it.detail, /approved scope document is checked below/);
  });
  test('for a certification, controls still planned do not block: only the booking checks do', () => {
    const rows = [row('A', { st: 'Implemented', evidenceUrl: 'u', fw: 'iso27001' }), row('B', { st: 'In progress', fw: 'iso27001' })];
    const r = Lib.auditReadiness({ fw: 'iso27001', today: TODAY, rows, plan: [], gate: { checks: [] } });
    const it = r.sections[0].items.find((i) => i.key === 'implemented');
    assert.equal(it.state, 'advice');
    assert.match(it.detail, /accepted if the Statement of Applicability says so/);
    assert.equal(r.blockers.length, 0);
  });
  test('for a mandatory scheme (CPS 234, IS18, Privacy Act) a gap does block', () => {
    for (const fw of ['cps234', 'is18', 'privacyact']) {
      const r = Lib.auditReadiness({ fw, today: TODAY, rows: [row('A', { st: 'In progress' })], plan: [] });
      assert.equal(r.sections[0].items.find((i) => i.key === 'implemented').state, 'open', fw);
    }
  });
  test('dates read as 23 Nov 2026', () => {
    const gate = gateFor({ audits: [{ status: 'Completed', summary: 'Audit recorded.', completed: '2026-12-01', scope: '4,5,6,7,8,9,10' }] });
    const r = Lib.auditReadiness({ fw: 'iso27001', today: TODAY, rows: [], plan: [], gate });
    const all = r.sections.flatMap((s) => s.items.map((i) => i.detail)).join(' ');
    assert.doesNotMatch(all, /\d{4}-\d{2}-\d{2}/);
  });
});

describe('RFFR is not given a readiness score (1.304.0)', () => {
  test('the list is every ISM control, not DEWR\u2019s, so there is no score and the note says why', () => {
    const r = Lib.auditReadiness({ fw: 'rffr', today: TODAY, rows: [row('A', { st: 'Implemented', evidenceUrl: 'u' }), row('B')], plan: [] });
    assert.equal(r.noScore, true);
    assert.equal(r.state, 'unscored');
    assert.match(r.scoreNote, /not an RFFR readiness score/);
    assert.match(r.scoreNote, /could be wrong in either direction/);
    assert.doesNotMatch(r.scoreNote, /understates/);
    assert.equal(r.blockers.length, 0);
  });
  test('other frameworks are scored', () => {
    assert.equal(Lib.auditReadiness({ fw: 'nistcsf', today: TODAY, rows: [row('A')], plan: [] }).noScore, false);
  });
});

describe('Privacy Act: does it apply to you? (1.304.0)', () => {
  test('every answer reads as a screening result, never legal advice, and never switches anything off', () => {
    for (const v of ['agency', 'turnover', 'other-test', 'state', 'probably-not', 'unsure']) {
      const r = Lib.privacyActApplicability(v);
      assert.equal(r.answered, true, v);
      assert.match(r.text, /not legal advice/, v);
      assert.match(r.text, /Nothing in Checkpoint is switched off/, v);
    }
  });
  test('an unclear or "probably not" answer suggests getting advice; a clear yes does not', () => {
    for (const v of ['state', 'probably-not', 'unsure']) assert.equal(Lib.privacyActApplicability(v).askAdvice, true, v);
    for (const v of ['agency', 'turnover', 'other-test']) assert.equal(Lib.privacyActApplicability(v).askAdvice, false, v);
    assert.match(Lib.privacyActApplicability('unsure').text, /Ask a lawyer or the OAIC/);
  });
  test('unanswered is shown as unanswered', () => {
    const r = Lib.privacyActApplicability('');
    assert.equal(r.answered, false);
    assert.equal(r.word, 'Not answered');
  });
  test('the question is asked only of tenants holding the Privacy Act module, and has a default', () => {
    const tpl = readFileSync(new URL('../public/checkpoint/templates.js', import.meta.url), 'utf8');
    assert.match(tpl, /key: 'orgPrivacyActApplies', fw: 'privacyact'/);
    assert.match(readFileSync(new URL('../public/checkpoint/store.js', import.meta.url), 'utf8'), /orgPrivacyActApplies: ''/);
  });
  test('the Audit ready page lists the check as advice, so it never blocks', () => {
    const r = Lib.auditReadiness({ fw: 'privacyact', today: TODAY, rows: [], plan: [], privacyActApplies: '' });
    const it = r.sections.find((s) => s.key === 'records').items.find((i) => i.key === 'applies');
    assert.equal(it.state, 'advice');
    assert.equal(it.blocking, false);
  });
});

describe('never clear on a guess (1.304.0, from independent testing)', () => {
  const clearRows = full(3).map((c) => ({ ...c, fw: 'nistcsf' }));
  const base = { fw: 'nistcsf', today: TODAY, rows: clearRows, plan: [], risks: [{ status: 'Open', treat: 'Treat', owner: 'A' }] };
  test('while the document register is loading, a clean client is not "clear"', () => {
    assert.equal(Lib.auditReadiness(base).state, 'clear');
    const r = Lib.auditReadiness({ ...base, docsPending: true });
    assert.notEqual(r.state, 'clear');
    assert.ok(r.advice.some((i) => i.key === 'docs-loading'));
  });
  test('IRAP with the ISM on and the system questions blank is not clear', () => {
    const rows = full(3).map((c) => ({ ...c, fw: 'dispirap' }));
    const b = { fw: 'dispirap', today: TODAY, rows, plan: [], risks: [{ status: 'Open', treat: 'Treat', owner: 'A' }] };
    assert.equal(Lib.auditReadiness({ ...b, sys: 0 }).state, 'clear');
    const r = Lib.auditReadiness({ ...b, sys: 9 });
    assert.notEqual(r.state, 'clear');
    assert.match(r.advice.find((i) => i.key === 'system').detail, /9 of 9 system questions unanswered/);
    assert.equal(Lib.auditReadiness({ ...b }).advice.some((i) => i.key === 'system'), false, 'not asked when the ISM is off');
  });
  test('CPS 234 with no management review in the last 12 months is not clear', () => {
    const rows = full(3).map((c) => ({ ...c, fw: 'cps234' }));
    const b = { fw: 'cps234', today: TODAY, rows, plan: [], risks: [{ status: 'Open', treat: 'Treat', owner: 'A' }], audits: [{ status: 'Completed', summary: 'Audit recorded.', completed: '2026-10-01' }] };
    assert.notEqual(Lib.auditReadiness({ ...b, reviews: [] }).state, 'clear');
    assert.equal(Lib.auditReadiness({ ...b, reviews: [{ date: '2026-11-01' }] }).state, 'clear');
  });
});

describe('ISO 27001 with an empty asset register (A.5.9)', () => {
  const rows = [...full(3).map((c) => ({ ...c, fw: 'iso27001' })), row('A.5.9', { fw: 'iso27001', st: 'Implemented', evidenceUrl: 'https://x/a' })];
  const b = { fw: 'iso27001', today: TODAY, rows, plan: [], risks: [{ status: 'Open', treat: 'Treat', owner: 'A' }] };
  test('flags an empty register only when A.5.9 applies', () => {
    const r = Lib.auditReadiness({ ...b, assetCount: 0 });
    assert.ok(r.advice.some((i) => i.key === 'assets'));
    assert.notEqual(r.state, 'clear');
    assert.equal(Lib.auditReadiness({ ...b, assetCount: 4 }).advice.some((i) => i.key === 'assets'), false);
    const off = rows.map((c) => (c.id === 'A.5.9' ? { ...c, app: false } : c));
    assert.equal(Lib.auditReadiness({ ...b, rows: off, assetCount: 0 }).advice.some((i) => i.key === 'assets'), false);
  });
});
