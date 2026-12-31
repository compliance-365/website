// 1.313.4: the "Getting the clauses to 100%" rows say what is left, and a row goes when its step is met.
// Matt, 31 Dec 2026: "if it was complete this would not be visible, unless we have to assign training and policy
// attestation as these aren't one time requirements". Found on 1.312.5 (and live 1.281.1):
//  - Operating rhythm: the button only scheduled calendar items; the row reads a scan, risk reviews and overdue actions.
//  - Objectives: the button adopted objectives; the ISO 42001 row was waiting on the AI system register review.
//  - Audit programme: no ISO 27701 audit was ever scheduled, so ISO 27701 Clause 9.2 could never clear.
//  - Training, policy and legal rows kept a "Do it" button that could only say "already done".
//  - The clauses screen did not redraw after those buttons.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync, cpSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import CheckpointLib from '../public/checkpoint/lib.js';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows } from './helpers/robot-user.mjs';

const L = CheckpointLib;
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
const TODAY = '2026-12-31';
const FWS = ['iso27001', 'iso42001', 'iso27701'];

/* A tenant as it is when a person has done everything the buttons can do. */
const approvedDocs = (() => {
  const ids = new Set();
  JSON.stringify(Object.values(L.CLAUSE_REQUIREMENTS)).replace(/"docs?":\s*(\[[^\]]*\]|"[^"]*")/g, (m, v) => { [].concat(JSON.parse(v)).forEach((x) => ids.add(x)); return m; });
  L.MANDATORY_DOCS.forEach((d) => d.tpl && ids.add(d.tpl));
  ['aims-scope', 'ai-policy', 'ai-risk-framework', 'ai-impact-assessment', 'privacy-policy-skeleton', 'ropa-data-handling-procedure', 'pii-principal-rights-procedure', 'privacy-impact-assessment-process', 'pii-processor-obligations-policy'].forEach((x) => ids.add(x));
  return [...ids].map((t) => ({ tplId: t, status: 'Approved' }));
})();
function tenant(extra) {
  return Object.assign({
    today: TODAY, docs: approvedDocs, docsFull: [],
    settings: { orgInterestedParties: 'x', orgPartyRequirements: 'x', orgRegulatory: 'x', orgScopeStatement: 'personal information PII', orgPiiRole: 'controller' },
    risks: [{ id: 'R1', status: 'Open', owner: 'M', L: 3, I: 3, treat: 'Reduce', actions: ['A1'], acceptedBy: 'M', lastReviewed: TODAY, cat: 'AI Governance', type: 'Risk' }],
    actions: [], reviews: [], audits: [], scans: [], auditLog: [{ entryDateTime: TODAY }], clauses: [],
    aiSystems: [{ id: 'AI-1', owner: 'M', purpose: 'p', lastReviewed: '' }],
    objectives: [], opportunities: [], legal: [], training: [], attestations: [], calendar: [], soaByFw: {}, confirmed: {}
  }, extra);
}
function plan(fws, extra) {
  const lists = [];
  fws.forEach((fw) => Object.keys(L.CLAUSE_REQUIREMENTS).forEach((code) => {
    if (!L.clauseRequirementsFor(fw, code).length) return;
    const s = Object.assign(tenant(extra), { fw, code });
    /* The same inputs the app gives it (app.js mandatoryDocsStatus). */
    const lastScan = (s.scans || []).slice(-1)[0];
    s.md = L.mandatoryDocumentation({ docs: s.docs, soa: { applicable: 0, notStarted: 0, unjustified: 0 }, risks: s.risks, objectives: s.objectives, training: s.training, audits: s.audits, reviews: s.reviews,
      lastScanDate: lastScan ? lastScan.date : '', assets: L.assetRegisterSummary([], TODAY, 365), legal: L.legalRegisterSummary(s.legal || [], TODAY, 365), today: TODAY });
    const cl = L.clauseChecklist(s); cl.label = (fw === 'iso27001' ? '' : fw + ' ') + code; lists.push(cl);
  }));
  return { lists, plan: L.clauseAutopilot(lists, { docs: approvedDocs, titles: {} }) };
}
const find = (p, key) => p.plan.find((x) => x.fix.key === key);
const clausesOf = (row) => [...new Set(row.reqs.map((r) => r.clause))];

describe('the right step for each row (logic)', () => {
  const objective = { id: 'OBJ-1', title: 't', metric: 'm', target: 't', owner: 'o', due: '2027-12-01', status: 'Not started' };
  const afterOneClick = {
    training: [{ id: 'T1', courseId: 'x', upn: 'a@x', status: 'Assigned', due: '2027-01-30' }],
    attestations: [{ id: 'AT1', campaign: 'C1', docName: 'Information Security Policy', upn: 'a@x', status: 'Assigned', assigned: TODAY }],
    legal: L.LEGAL_BASELINE_AU.map((b, i) => ({ id: 'LEG-' + i, title: b.title, applies: b.applies, controls: b.controls.slice() })),
    objectives: [objective],
    audits: [{ id: 'AUD-1', fw: 'iso27001', scope: 'Clauses 4-10', status: 'Planned' }, { id: 'AUD-2', fw: 'iso42001', scope: 'Clauses 4-10', status: 'Planned' }]
  };

  test('training, policy and legal rows with their work under way are "waiting", not another Do it', () => {
    const p = plan(['iso27001'], afterOneClick);
    assert.ok(find(p, 'trainingWaiting'), 'training is with the staff');
    assert.ok(find(p, 'policyWaiting'), 'the policy is with the staff');
    assert.ok(find(p, 'legalConfirm'), 'the legal starting set is added; confirming it is the person\'s');
    ['trainingWaiting', 'policyWaiting', 'legalConfirm'].forEach((k) => { assert.equal(find(p, k).fix.by, 'you'); assert.equal(find(p, k).fix.action, 'App.go'); });
    assert.ok(!p.plan.some((x) => ['App.assignInductionTraining', 'App.startPolicyCampaign', 'App.seedLegalBaseline'].includes(x.fix.action)), 'no button that can only say "already done"');
  });
  test('before anything is done the Do it rows are still there', () => {
    const p = plan(['iso27001'], {});
    ['App.assignInductionTraining', 'App.startPolicyCampaign', 'App.seedLegalBaseline'].forEach((a) => assert.ok(p.plan.some((x) => x.fix.action === a), a));
  });
  test('the Stage 1 checklist is opened, not "done" in one click', () => {
    const p = plan(['iso27001'], {});
    assert.equal(find(p, 'stage1').fix.by, 'you');
  });
  test('operating: each missing part gets its own step (scan, risk review, overdue actions), not the rhythm', () => {
    const p = plan(['iso27001'], { risks: [{ id: 'R1', status: 'Open', owner: 'M', L: 3, I: 3, lastReviewed: '2020-01-01' }], actions: [{ id: 'A1', status: 'Open', due: '2026-10-01' }] });
    const eight = p.lists.find((l) => l.label === '8.1');
    const op = eight.items.find((i) => i.id === 'operate');
    assert.equal(op.status, 'partial');
    const keys = L.clauseRequirementFixes(op, { docs: approvedDocs, titles: {} }).map((f) => f.key);
    assert.deepEqual(keys.sort(), ['actionsOverdue', 'riskReviewed', 'scan']);
    assert.ok(!keys.includes('rhythm'), 'scheduling the rhythm changes none of what the clause reads');
  });
  test('operating: ISO 42001 asks for the AI register review, ISO 27701 for the record of processing', () => {
    const p = plan(['iso42001', 'iso27701'], {});
    const k42 = L.clauseRequirementFixes(p.lists.find((l) => l.label === 'iso42001 8.1').items.find((i) => i.id === 'operate'), { docs: approvedDocs, titles: {} }).map((f) => f.key);
    assert.ok(k42.includes('aiReviewed'), k42.join());
    const k701 = L.clauseRequirementFixes(p.lists.find((l) => l.label === 'iso27701 8.1').items.find((i) => i.id === 'operate'), { docs: approvedDocs, titles: {} }).map((f) => f.key);
    assert.ok(k701.includes('privacyRunning'), k701.join());
  });
  test('objectives adopted, AI register not reviewed: ISO 42001 9.1 points at the AI register, not at objectives', () => {
    const p = plan(['iso42001'], { objectives: [objective] });
    const ev = p.lists.find((l) => l.label === 'iso42001 9.1').items.find((i) => i.id === 'evaluate');
    assert.equal(ev.status, 'partial');
    const keys = L.clauseRequirementFixes(ev, { docs: approvedDocs, titles: {} }).map((f) => f.key);
    assert.deepEqual(keys, ['aiReviewed']);
  });
  test('objectives adopted, no scan: ISO 27001 9.1 points at the scan', () => {
    const p = plan(['iso27001'], { objectives: [objective] });
    const ev = p.lists.find((l) => l.label === '9.1').items.find((i) => i.id === 'evaluate');
    assert.deepEqual(L.clauseRequirementFixes(ev, { docs: approvedDocs, titles: {} }).map((f) => f.key), ['scan']);
  });
  test('no objectives yet: adopting them is the step', () => {
    const p = plan(['iso27001'], { scans: [{ date: TODAY }] });
    assert.ok(find(p, 'objectives'));
  });
  test('the posture scan fix runs the scan', () => {
    assert.equal(L.CLAUSE_RECORD_FIXES.scan.action, 'App.runScanFromDash');
    assert.match(app, /\n    runScanFromDash: function/);
  });
  test('every step a clause can name has a fix, and every fix action exists in the app', () => {
    ['scan', 'aiReviewed', 'privacyRunning', 'actionsOverdue', 'objectivesOffTrack', 'trainingWaiting', 'policyWaiting', 'legalConfirm'].forEach((k) => assert.ok(L.CLAUSE_RECORD_FIXES[k], k));
    Object.values(L.CLAUSE_RECORD_FIXES).forEach((f) => assert.match(app, new RegExp('\\n    ' + f.action.replace('App.', '') + ': (async )?function'), f.action));
  });
});

describe('recurring steps hide while up to date and come back when due (logic)', () => {
  const base = (rows) => ({ training: rows });
  const done = [{ id: 'T1', courseId: 'x', upn: 'a@x', status: 'Completed', due: '2027-01-30' }, { id: 'T2', courseId: 'x', upn: 'b@x', status: 'Completed', due: '2027-01-30' }];
  test('training: gone when complete, back when someone goes overdue or a new person is assigned', () => {
    assert.ok(!plan(['iso27001'], base(done)).plan.some((x) => /training/i.test(x.fix.label)));
    const late = done.concat([{ id: 'T3', courseId: 'x', upn: 'c@x', status: 'Assigned', due: '2026-12-01' }]);
    assert.ok(find(plan(['iso27001'], base(late)), 'trainingWaiting'), 'overdue brings it back');
    const fresh = done.concat([{ id: 'T3', courseId: 'x', upn: 'c@x', status: 'Assigned', due: '2027-01-30' }, { id: 'T4', courseId: 'x', upn: 'd@x', status: 'Assigned', due: '2027-01-30' }, { id: 'T5', courseId: 'x', upn: 'e@x', status: 'Assigned', due: '2027-01-30' }]);
    assert.ok(find(plan(['iso27001'], base(fresh)), 'trainingWaiting'), 'a new intake below 90% brings it back');
  });
  test('policy: gone at 90% acknowledged, back when a new version goes out', () => {
    const ack = (n, ver, camp) => Array.from({ length: n }, (_, i) => ({ id: 'AT' + camp + i, campaign: camp, docName: 'Information Security Policy', docVersion: ver, upn: 'p' + i + '@x', status: 'Acknowledged', acknowledged: TODAY, assigned: camp === 'C1' ? '2026-06-01' : TODAY }));
    const v1 = ack(10, '1.0', 'C1');
    assert.ok(!plan(['iso27001'], { attestations: v1 }).plan.some((x) => x.fix.key === 'policyWaiting' || x.fix.action === 'App.startPolicyCampaign'));
    const v2 = Array.from({ length: 10 }, (_, i) => ({ id: 'AU' + i, campaign: 'C2', docName: 'Information Security Policy', docVersion: '2.0', upn: 'p' + i + '@x', status: 'Assigned', assigned: TODAY }));
    assert.ok(find(plan(['iso27001'], { attestations: v1.concat(v2) }), 'policyWaiting'), 'a new version asks everyone again, and the row returns');
  });
  test('scan: gone within 90 days, back after', () => {
    const obj = [{ id: 'OBJ-1', title: 't', metric: 'm', target: 't', owner: 'o', due: '2027-12-01', status: 'Not started' }];
    assert.ok(!find(plan(['iso27001'], { objectives: obj, scans: [{ date: '2026-12-01' }] }), 'scan'));
    assert.ok(find(plan(['iso27001'], { objectives: obj, scans: [{ date: '2026-08-01' }] }), 'scan'));
  });
  test('opportunities: gone once owned and reviewed, back when a review is over a year old', () => {
    const o = (d) => [{ id: 'O-1', status: 'Open', owner: 'M', lastReviewed: d }];
    assert.ok(!find(plan(['iso27001'], { opportunities: o(TODAY) }), 'opportunities'));
    assert.ok(find(plan(['iso27001'], { opportunities: o('2025-06-01') }), 'opportunities'));
  });
});

describe('ISO 27701 gets its own audit (logic and source)', () => {
  test('the pre-certification audits are named for the privacy controls', () => {
    const p = L.preCertificationAudits(TODAY, 'iso27701', []);
    assert.equal(p.length, 2);
    assert.match(p[1].scope, /privacy controls/);
    assert.ok(L.parseAuditScope(p[1].scope).allControls || L.parseAuditScope(p[1].scope).themes.length, 'the workpack can read the scope');
  });
  test('an ISO 27701 audit meets 9.2 programme; without one it cannot', () => {
    const without = plan(['iso27701'], { audits: [{ id: 'AUD-1', fw: 'iso27001', scope: 'Clauses 4-10', status: 'Planned' }] });
    assert.ok(without.plan.some((x) => x.fix.action === 'App.planAuditProgramme'));
    const withIt = plan(['iso27701'], { audits: [{ id: 'AUD-2', fw: 'iso27701', scope: 'Clauses 4-10', status: 'Planned' }] });
    assert.ok(!withIt.plan.some((x) => x.fix.action === 'App.planAuditProgramme'));
  });
  test('the button plans for ISO 27701 and tags each audit with it', () => {
    assert.match(app, /f === 'iso27001' \|\| f === 'iso42001' \|\| f === 'iso27701'/);
    assert.doesNotMatch(app, /var auditFw = fw === 'iso27701' \? 'iso27001' : fw;/);
  });
});

/* ---------------- on screen, on made-up data ---------------- */
let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let browser = null, patched = null; const servers = [], dirs = [];
if (!skipReason) {
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
if (!skipReason) {
  /* A copy of this build that lets the test choose which frameworks the client holds. */
  const dir = mkdtempSync(join(tmpdir(), 'cp-rows-')); dirs.push(dir);
  cpSync(new URL('../public', import.meta.url).pathname, join(dir, 'public'), { recursive: true });
  const f = join(dir, 'public/checkpoint/app.js');
  const src = readFileSync(f, 'utf8');
  assert.ok(src.includes('  function orgProfileValue(key) {'));
  writeFileSync(f, src.replace('  function orgProfileValue(key) {', '  window.__S = function () { return S; };\n  function orgProfileValue(key) {'));
  const s = await startStaticServer(join(dir, 'public')); servers.push(s); patched = s.baseUrl;
}
after(async () => { if (browser) await browser.close(); servers.forEach((s) => s.server.close()); dirs.forEach((d) => rmSync(d, { recursive: true, force: true })); });

const until = async (fn, ms) => { for (let i = 0; i < (ms || 30000) / 50 && !(await fn()); i++) await new Promise((r) => setTimeout(r, 50)); };
const closeModal = (p) => p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
const seen = (pg) => pg.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).indexOf('cpWelcomeSeen') === 0 ? '1' : g.call(this, k); }; });
/* Rows after the first three sit under "Show N more"; a person opens it, so the test does too. */
const openMore = (p) => p.evaluate(() => document.querySelectorAll('#clauseAutopilot details').forEach((d) => { d.open = true; }));
const panel = async (p) => { await openMore(p); return p.locator('#clauseAutopilot').innerText(); };
const press = async (p, action) => {
  /* The screen can redraw between opening "Show more" and the click, so open it again and retry. */
  for (let i = 0; ; i++) {
    await openMore(p);
    try { await p.locator('#clauseAutopilot button[data-action="' + action + '"]').click({ timeout: 2000 }); return; }
    catch (e) { if (i >= 8) throw e; }
  }
};
const modalButton = async (p, re) => { await p.locator('#modalBox.open').waitFor(); const b = p.locator('#modalBox .m-btns .btn', { hasText: re }).first(); await b.click(); };
const toastText = (p) => p.evaluate(() => (document.querySelector('#toast, .toast') || {}).innerText || '');

async function scenario(name, ents, expect) {
  const robot = await openRobotWindows(browser, patched, { count: 1 });
  const [a] = robot.pages; await seen(a);
  const errors = []; a.on('pageerror', (e) => errors.push(String(e)));
  try {
    await robot.open(a); await robot.ready(a); await closeModal(a);
    await a.evaluate((e) => {
      const S = window.__S(); Object.keys(S.entitlements).forEach((k) => { S.entitlements[k] = !!e[k]; });
      window.__mails = [];
      window.Graph.sendMail = async (to) => { window.__mails.push(to); };
      window.Graph.listTenantUsers = async () => ['one', 'two', 'three', 'four'].map((n) => ({ id: 'oid-' + n, upn: n + '@x.com', name: n, mail: n + '@x.com' }));
      window.App.go('clauses');
    }, ents);
    await a.waitForSelector('#clauseAutopilot .card');
    const start = await panel(a);
    assert.match(start, /Assign awareness training to everyone in the directory/);
    assert.match(start, /Schedule the internal audit programme/);
    assert.doesNotMatch(start, /Schedule the operating rhythm and run the posture scan/, 'the label no longer promises a scan the button does not run');

    /* ---- training: one click, the row moves to "waiting", a second press adds nothing and emails nobody ---- */
    const trainingRows = () => robot.items('Training').length;
    await press(a, 'App.assignInductionTraining');
    await modalButton(a, /^Assign/);
    await until(() => trainingRows() > 0);
    await a.waitForFunction(() => /Staff are finishing their awareness training/.test(document.getElementById('clauseAutopilot').innerText), null, { timeout: 15000 });
    let t = await panel(a);
    assert.match(t, /Staff are finishing their awareness training/);
    assert.match(t, /4 people still have training to finish/);
    assert.equal(await a.locator('#clauseAutopilot button[data-action="App.assignInductionTraining"]').count(), 0, 'no second Do it for training');
    const n1 = trainingRows();
    await a.evaluate(() => window.App.assignInductionTraining());
    await a.waitForTimeout(600);
    assert.equal(trainingRows(), n1, 'pressing it again adds no records');
    assert.deepEqual(await a.evaluate(() => window.__mails), [], 'and emails nobody');

    /* ---- audit programme: every framework held gets its own audits, once ---- */
    await press(a, 'App.planAuditProgramme');
    await a.locator('#modalBox.open').waitFor();
    await a.locator('#modalBox input').first().fill('Compliance365');
    await modalButton(a, /^Schedule/);
    const want = expect.audits;
    await until(() => robot.items('Audits').length >= want, 20000);
    assert.equal(robot.items('Audits').length, want, 'two audits for each framework held');
    const countByFw = () => a.evaluate(() => { const o = {}; window.__S().audits.forEach((x) => { o[x.fw] = (o[x.fw] || 0) + 1; }); return o; });
    /* The saved list fills first; the screen's own copy follows a moment later. */
    for (let i = 0; i < 40 && JSON.stringify(await countByFw()) !== JSON.stringify(Object.assign({}, await countByFw(), expect.auditFw)); i++) await a.waitForTimeout(250);
    const byFw = await countByFw();
    assert.deepEqual(byFw, expect.auditFw);
    await a.waitForFunction(() => !/Schedule the internal audit programme/.test(document.getElementById('clauseAutopilot').innerText), null, { timeout: 15000 });
    await a.evaluate(() => window.App.planAuditProgramme());
    await a.waitForTimeout(500);
    assert.equal(robot.items('Audits').length, want, 'pressing it again schedules nothing more');
    await a.evaluate(() => window.App.go('clauses')); /* the second press takes you to the audits list */

    /* ---- legal: the starting set is added; confirming it is the person's ---- */
    await press(a, 'App.seedLegalBaseline');
    await modalButton(a, /^Add/);
    await until(() => robot.items('Legal').length > 0);
    await a.waitForFunction(() => /Confirm which legal and regulatory requirements apply/.test(document.getElementById('clauseAutopilot').innerText), null, { timeout: 15000 });
    t = await panel(a);
    assert.match(t, /requirements? (is|are) still to confirm/);
    const legalN = robot.items('Legal').length;
    await a.evaluate(() => window.App.seedLegalBaseline());
    await a.waitForTimeout(500);
    assert.equal(robot.items('Legal').length, legalN, 'the starting set is not added twice');

    /* ---- policy: sent once; sending it again to the same people asks and emails nobody ---- */
    await a.evaluate(() => { window._docs = [{ id: 'D-1', name: 'Information Security Policy', version: '1.0' }]; window.App.go('attestations'); window.App.toggleNewCampaign(); });
    const launch = async (notify) => {
      await a.evaluate((n) => { document.getElementById('campaignDoc').innerHTML = '<option value="D-1">Information Security Policy</option>'; document.getElementById('campaignNotify').checked = n; window.App.launchCampaign(); }, notify);
    };
    await launch(true);
    await a.locator('#modalBox.open').waitFor();
    await a.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Launch' }).click();
    await until(() => robot.items('Attestations').length >= 4, 20000);
    await until(async () => (await a.evaluate(() => window.__mails.length)) >= 4, 10000);
    assert.equal((await a.evaluate(() => window.__mails)).length, 4, 'four emails the first time');
    await a.evaluate(() => { window.App.toggleNewCampaign(); });
    await launch(true);
    await a.waitForTimeout(800);
    assert.equal(await a.locator('#modalBox.open').count(), 0, 'nobody to ask: no dialog, nothing to send');
    assert.equal(robot.items('Attestations').length, 4, 'no second set of records');
    assert.equal((await a.evaluate(() => window.__mails)).length, 4, 'no second email');
    await a.evaluate(() => window.App.go('clauses'));
    await a.waitForFunction(() => /not yet acknowledged the Information Security Policy/.test(document.getElementById('clauseAutopilot').innerText), null, { timeout: 15000 });
    assert.match(await panel(a), /4 people have not yet acknowledged the Information Security Policy \(0% so far\)/);

    /* ---- operating and objectives: each row now names the step that is really missing ---- */
    t = await panel(a);
    assert.match(t, /Run the posture scan/);
    assert.doesNotMatch(t, /Schedule the operating rhythm/);
    if (expect.aiRegister) assert.match(t, /Record each AI system with its owner and purpose|Review each AI system in the register/);
    await press(a, 'App.adoptSuggestedObjectives');
    await a.locator('#modalBox.open').waitFor();
    const ins = a.locator('#modalBox input:not([type=checkbox]):not([type=date])');
    await ins.first().fill('Tester');
    await modalButton(a, /^Adopt/);
    await until(() => robot.items('Objectives').length > 0);
    await a.waitForFunction(() => !/Adopt the suggested objectives/.test(document.getElementById('clauseAutopilot').innerText), null, { timeout: 15000 });
    t = await panel(a);
    assert.match(t, /Run the posture scan/, 'the scan is still the missing half');
    if (expect.aiRegister) assert.match(t, /AI system/, 'the AI register is the other missing half');

    /* ---- recurring: staff complete, the training row goes; someone goes overdue, it returns ---- */
    await a.evaluate(() => { window.__S().training.forEach((x) => { x.status = 'Completed'; x.completed = '2026-12-31'; }); window.App.go('dash'); window.App.go('clauses'); });
    await a.waitForTimeout(300);
    assert.doesNotMatch(await panel(a), /Staff are finishing their awareness training/, 'complete: not listed');
    await a.evaluate(() => { const S = window.__S(); S.training.push({ id: 'TRN-9999', campaign: 'C', courseId: S.training[0].courseId, courseTitle: 'x', upn: 'late@x.com', userName: 'late', assigned: '2026-10-01', due: '2026-11-01', completed: '', status: 'Assigned' }); window.App.go('dash'); window.App.go('clauses'); });
    await a.waitForTimeout(300);
    assert.match(await panel(a), /Staff are finishing their awareness training/, 'overdue: back');
    assert.match(await panel(a), /1 person still has training to finish \(1 overdue\)/);

    assert.deepEqual(robot.T.problems, [], 'no write to an unknown list or column');
    assert.deepEqual(errors, [], 'no page errors');
  } finally { await robot.close(); }
}

describe('on screen, on made-up data', { skip: skipReason || false }, () => {
  test('ISO 27001 only', async () => {
    await scenario('27001', { iso27001: true }, { audits: 2, auditFw: { iso27001: 2 }, aiRegister: false });
  });
  test('ISO 27001, ISO 42001 and ISO 27701', async () => {
    await scenario('mix', { iso27001: true, iso42001: true, iso27701: true }, { audits: 6, auditFw: { iso27001: 2, iso42001: 2, iso27701: 2 }, aiRegister: true });
  });
});

describe('policy acknowledgement is yearly, not one-off (logic)', () => {
  const users = [{ id: 'u1', upn: 'a@x', name: 'A' }, { id: 'u2', upn: 'b@x', name: 'B' }, { id: 'u3', upn: 'c@x', name: 'C' }];
  const ack = (upn, id, day) => ({ id: 'AT-' + id, campaign: 'C1', docName: 'Information Security Policy', docVersion: '1.0', upn, userId: id, status: 'Acknowledged', assigned: day, acknowledged: day });
  const rows = [ack('a@x', 'u1', '2026-11-01'), ack('b@x', 'u2', '2025-11-01')];
  test('a recent acknowledgement is skipped, a year-old one is asked again', () => {
    const r = L.attestationAudienceToAsk(users, rows, 'Information Security Policy', '1.0', { today: TODAY });
    assert.deepEqual(r.ask.map((u) => u.id), ['u2', 'u3']);
    assert.deepEqual(r.skipped.map((u) => u.id), ['u1']);
  });
  test('the sender can choose to ask everyone again; open requests are still never doubled', () => {
    const open = { id: 'AT-9', campaign: 'C2', docName: 'Information Security Policy', docVersion: '1.0', upn: 'c@x', userId: 'u3', status: 'Assigned', assigned: TODAY };
    const r = L.attestationAudienceToAsk(users, rows.concat([open]), 'Information Security Policy', '1.0', { today: TODAY, askAgain: true });
    assert.deepEqual(r.ask.map((u) => u.id), ['u1', 'u2']);
    assert.deepEqual(r.skipped.map((u) => u.id), ['u3']);
  });
  test('the clause row is hidden while the round is under a year old and returns once it is due', () => {
    const camp = (day) => [1, 2, 3, 4].map((i) => ({ id: 'AT' + i, campaign: 'C1', docName: 'Information Security Policy', docVersion: '1.0', upn: i + '@x', status: 'Acknowledged', assigned: day, acknowledged: day }));
    assert.ok(!plan(['iso27001'], { attestations: camp('2026-06-01') }).plan.some((x) => x.fix.action === 'App.startPolicyCampaign'));
    const due = plan(['iso27001'], { attestations: camp('2025-10-01') });
    assert.ok(find(due, 'acknowledge'), 'due again after a year');
  });
});
