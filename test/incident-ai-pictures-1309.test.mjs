// Checkpoint 1.309.0: the Incident picture and the AI systems picture.
// Both only read. Logic is tested on its own, then through the live store
// against a fake SharePoint (so records come back the way a real tenant
// returns them), then in the browser, where nothing may be written.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Lib from '../public/checkpoint/lib.js';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows, seedFromDemo } from './helpers/robot-user.mjs';

const TODAY = '2026-12-24';
const day = (n) => { const d = new Date(Date.UTC(2026, 11, 24)); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const inc = (o) => Object.assign({ id: 'INC-0001', title: 'Something happened', category: 'Security', severity: 'Medium', status: 'Open', detected: day(-5), containmentActions: '', rootCause: '', lessonsLearned: '', actionRefs: [], riskRefs: [] }, o);

describe('incidentInsights', () => {
  test('zero incidents: an honest sentence, nothing invented', () => {
    const r = Lib.incidentInsights([], [], TODAY);
    assert.equal(r.total, 0); assert.equal(r.items.length, 0);
    assert.match(r.line, /No incidents recorded\. That is not the same as none happening/);
    assert.equal(r.median, null); assert.equal(r.repeat, null);
  });
  test('one open serious incident is the one to look at first', () => {
    const r = Lib.incidentInsights([inc({ severity: 'High' })], [], TODAY);
    assert.equal(r.items[0].zone, 'focus');
    assert.match(r.line, /^1 incident\. 1 still open, 1 to look at first/);
  });
  test('open for longer than the 30 days the audit check uses is a focus item even if Low', () => {
    const r = Lib.incidentInsights([inc({ severity: 'Low', detected: day(-31) })], [], TODAY);
    assert.equal(r.items[0].zone, 'focus');
  });
  test('closed with everything recorded is complete; closed without root cause is a gap', () => {
    const good = inc({ id: 'INC-0001', status: 'Closed', closedDate: day(-2), detected: day(-6), containmentActions: 'Reset', rootCause: 'Phish', lessonsLearned: 'Train', riskRefs: ['R-1'], actionRefs: ['ACT-1'] });
    const bad = inc({ id: 'INC-0002', status: 'Closed', closedDate: day(-2), detected: day(-6), containmentActions: 'Reset', riskRefs: ['R-1'] });
    const r = Lib.incidentInsights([good, bad], [{ id: 'ACT-1' }], TODAY);
    const by = Object.fromEntries(r.items.map((i) => [i.id, i]));
    assert.equal(by['INC-0001'].zone, 'done'); assert.equal(by['INC-0001'].daysToClose, 4);
    assert.equal(by['INC-0001'].checks.action.state, 'ok');
    assert.equal(by['INC-0002'].zone, 'check');
    assert.deepEqual(by['INC-0002'].gaps.sort(), ['lessons', 'root']);
    assert.match(r.line, /1 closed incident still needs a root cause or lessons/);
  });
  test('an action reference to an action that no longer exists does not count', () => {
    const r = Lib.incidentInsights([inc({ status: 'Closed', closedDate: day(-1), actionRefs: ['ACT-9'] })], [], TODAY);
    assert.equal(r.items[0].checks.action.state, 'na');
  });
  test('a privacy assessment still due is in progress, never ticked as met', () => {
    const r = Lib.incidentInsights([inc({ isPrivacyBreach: true, assessmentDueDate: day(21) })], [], TODAY);
    assert.equal(r.items[0].checks.privacy.state, 'due'); assert.match(r.items[0].checks.privacy.note, /in progress, due in 21 days/);
    const done = Lib.incidentInsights([inc({ isPrivacyBreach: true, assessmentDueDate: day(21), assessmentComplete: true })], [], TODAY);
    assert.equal(done.items[0].checks.privacy.state, 'ok');
  });
  test('wording: both closed ones', () => {
    const two = [1, 2].map((n) => inc({ id: 'INC-000' + n, status: 'Closed', detected: day(-10), closedDate: day(-5), containmentActions: 'c', rootCause: 'r', lessonsLearned: 'l', riskRefs: ['R'] }));
    assert.match(Lib.incidentInsights(two, [], TODAY).line, /Both closed ones are fully written up/);
  });
  test('privacy checks apply only to privacy breaches, with the deadline in days', () => {
    const r = Lib.incidentInsights([inc({ id: 'INC-0001', isPrivacyBreach: true, assessmentDueDate: day(-3) }), inc({ id: 'INC-0002', isPrivacyBreach: true, assessmentDueDate: day(5) }), inc({ id: 'INC-0003' })], [], TODAY);
    const by = Object.fromEntries(r.items.map((i) => [i.id, i]));
    assert.equal(by['INC-0001'].checks.privacy.state, 'gap'); assert.equal(by['INC-0001'].zone, 'focus');
    assert.equal(by['INC-0001'].checks.privacy.note, 'Assessment overdue by 3 days');
    assert.equal(by['INC-0002'].checks.privacy.state, 'due');
    assert.equal(by['INC-0003'].checks.privacy.state, 'na');
    assert.equal(r.privacy.length, 2);
  });
  test('no median or repeat claim from tiny numbers', () => {
    const two = [1, 2].map((n) => inc({ id: 'INC-000' + n, category: 'Security', status: 'Closed', detected: day(-10), closedDate: day(-5) }));
    const r2 = Lib.incidentInsights(two, [], TODAY);
    assert.equal(r2.median, null); assert.equal(r2.repeat, null, 'two incidents is too few to call a repeat');
    const three = [1, 2, 3].map((n) => inc({ id: 'INC-000' + n, category: 'Security', status: 'Closed', detected: day(-10 - n), closedDate: day(-5) }));
    const r3 = Lib.incidentInsights(three, [], TODAY);
    assert.equal(r3.median, 7); assert.equal(r3.repeat.name, 'Security'); assert.equal(r3.repeat.count, 3);
  });
  test('incidents older than 12 months are counted but kept off the timeline', () => {
    const r = Lib.incidentInsights([inc({ id: 'INC-0001', detected: day(-400), status: 'Closed', closedDate: day(-390) }), inc({ id: 'INC-0002' })], [], TODAY);
    assert.equal(r.windowItems.length, 1); assert.equal(r.total, 2);
    assert.match(r.line, /1 incident in the last 12 months \(1 older\)/);
  });
  test('a title that was saved as the ID shows the description instead', () => {
    const r = Lib.incidentInsights([inc({ id: 'INC-0003', title: 'INC-0003', description: 'A laptop was left on a train. Reported within the hour.' })], [], TODAY);
    assert.equal(r.items[0].title, 'A laptop was left on a train.');
  });
  test('"Not an incident" is kept out of every count; a blank contained date is unknown, not zero', () => {
    const r = Lib.incidentInsights([inc({ id: 'INC-0001' }), inc({ id: 'INC-0002', status: 'Not an incident', severity: 'Critical' }), inc({ id: 'INC-0003', containedDate: day(-3), detected: day(-5), containmentActions: '' })], [], TODAY);
    assert.equal(r.total, 2); assert.equal(r.ruledOut, 1); assert.equal(r.open, 2);
    const by = Object.fromEntries(r.items.map((i) => [i.id, i]));
    assert.equal(by['INC-0001'].daysToContain, null); assert.equal(by['INC-0003'].daysToContain, 2);
    assert.equal(by['INC-0003'].checks.contained.state, 'ok');
  });
  test('the only incident being "Not an incident" gives a quiet, true message', () => {
    const r = Lib.incidentInsights([inc({ id: 'INC-0001', status: 'Not an incident' })], [], TODAY);
    assert.equal(r.items.length, 0); assert.equal(r.ruledOut, 1);
    assert.equal(r.line, 'No incidents recorded. 1 event was assessed and ruled out.');
    assert.doesNotMatch(r.line, /near misses/);
  });
  test('a Contained status counts as contained even with no date or notes', () => {
    const r = Lib.incidentInsights([inc({ status: 'Contained' })], [], TODAY);
    assert.equal(r.items[0].checks.contained.state, 'ok');
  });
  test('does not change the records it reads', () => {
    const data = [inc({ isPrivacyBreach: true, assessmentDueDate: day(-1) })];
    const before = JSON.stringify(data);
    Lib.incidentInsights(data, [{ id: 'A' }], TODAY);
    assert.equal(JSON.stringify(data), before);
  });
  test('twenty incidents still compute, sorted oldest first', () => {
    const many = Array.from({ length: 20 }, (_, i) => inc({ id: 'INC-' + String(i + 1).padStart(4, '0'), detected: day(-i * 15), severity: ['Low', 'Medium', 'High', 'Critical'][i % 4] }));
    const r = Lib.incidentInsights(many, [], TODAY);
    assert.equal(r.items.length, 20);
    assert.ok(r.items[0].detected <= r.items[19].detected);
  });
});

describe('aiSystemInsights', () => {
  const full = { id: 'AI-001', name: 'Copilot', riskTier: 'Limited', impactAssessmentStatus: 'Completed', humanOversight: 'Reviewed', vendor: 'Microsoft',
    impactAssessment: { assessedBy: 'K', assessedOn: day(-30), nextDue: day(300), decision: 'Proceed', decisionBy: 'M', triggers: ['annual'],
      entries: [{ party: 'Staff', scope: 'individual', area: 'privacy', harm: 'x', L: 2, I: 2, mitigation: 'm', rL: 1, rI: 1 }, { party: 'Public', scope: 'society', area: 'fairness', harm: 'y', L: 2, I: 2, mitigation: 'm', rL: 1, rI: 1 }] } };
  test('zero systems', () => {
    const r = Lib.aiSystemInsights([], TODAY);
    assert.equal(r.total, 0); assert.match(r.line, /No AI systems recorded yet/);
  });
  test('one fully assessed system is fully assured', () => {
    const r = Lib.aiSystemInsights([full], TODAY);
    assert.equal(r.items[0].pct, 100); assert.equal(r.items[0].next, ''); assert.equal(r.next.length, 0);
    assert.match(r.line, /^1 AI system\. 1 fully assessed\. Nothing needs doing now\./);
  });
  test('a high-tier system with no assessment is the focus, a minimal one is not', () => {
    const hi = { id: 'AI-002', name: 'Triage', riskTier: 'High', impactAssessmentStatus: 'Not started' };
    const lo = { id: 'AI-003', name: 'Copy tool', riskTier: 'Minimal', impactAssessmentStatus: 'Not started' };
    const r = Lib.aiSystemInsights([lo, hi], TODAY);
    const by = Object.fromEntries(r.items.map((i) => [i.id, i]));
    assert.equal(by['AI-002'].zone, 'focus'); assert.equal(by['AI-002'].checks.assessed.state, 'gap');
    assert.notEqual(by['AI-003'].zone, 'focus'); assert.equal(by['AI-003'].checks.assessed.state, 'due');
    assert.equal(r.next[0].id, 'AI-002', 'the high-risk system is listed first');
  });
  test('nothing looks assured before its impact assessment is complete', () => {
    const inProg = Object.assign({}, full, { id: 'AI-020', riskTier: 'High', impactAssessmentStatus: 'In progress' });
    const notStarted = { id: 'AI-021', name: 'Copy tool', riskTier: 'Minimal', impactAssessmentStatus: 'Not started', humanOversight: 'Reviewed' };
    const r = Lib.aiSystemInsights([inProg, notStarted], TODAY);
    const by = Object.fromEntries(r.items.map((i) => [i.id, i]));
    assert.ok(by['AI-020'].pct <= 50); assert.equal(by['AI-020'].zone, 'focus', 'a high-tier system still being assessed is the focus');
    assert.ok(by['AI-021'].pct <= 25); assert.notEqual(by['AI-021'].zone, 'assured');
    assert.match(r.line, /1 high-risk system needs work first/);
    assert.doesNotMatch(r.line, /Nothing urgent/);
  });
  test('a prohibited system is always the focus', () => {
    const r = Lib.aiSystemInsights([Object.assign({}, full, { id: 'AI-009', riskTier: 'Prohibited' })], TODAY);
    assert.equal(r.items[0].zone, 'focus');
  });
  test('an overdue reassessment is a gap; due within 30 days is amber', () => {
    const overdue = Object.assign({}, full, { id: 'AI-010', impactAssessment: Object.assign({}, full.impactAssessment, { nextDue: day(-4) }) });
    const soon = Object.assign({}, full, { id: 'AI-011', impactAssessment: Object.assign({}, full.impactAssessment, { nextDue: day(12) }) });
    const r = Lib.aiSystemInsights([overdue, soon], TODAY);
    const by = Object.fromEntries(r.items.map((i) => [i.id, i]));
    assert.equal(by['AI-010'].checks.indate.state, 'gap'); assert.match(by['AI-010'].checks.indate.note, /overdue by 4 days/);
    assert.equal(by['AI-011'].checks.indate.state, 'due');
  });
  test('people and society checks follow what the assessment actually covers (AI.5.4, AI.5.5)', () => {
    const peopleOnly = Object.assign({}, full, { id: 'AI-012', impactAssessment: Object.assign({}, full.impactAssessment, { entries: [full.impactAssessment.entries[0]] }) });
    const r = Lib.aiSystemInsights([peopleOnly], TODAY);
    assert.equal(r.items[0].checks.people.state, 'ok'); assert.equal(r.items[0].checks.society.state, 'due');
  });
  test('does not change the records it reads; twenty systems compute', () => {
    const data = Array.from({ length: 20 }, (_, i) => Object.assign({}, full, { id: 'AI-' + (100 + i), riskTier: ['Minimal', 'Limited', 'High', 'Prohibited'][i % 4] }));
    const before = JSON.stringify(data);
    const r = Lib.aiSystemInsights(data, TODAY);
    assert.equal(JSON.stringify(data), before); assert.equal(r.items.length, 20);
  });
});

let chromium = null, skipReason = null, srv = null, browser = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
if (!skipReason) {
  srv = await startStaticServer();
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); } catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });


describe('through the live store and in the browser', () => {
  test('records read back from SharePoint give the same picture, and reading writes nothing', { skip: skipReason || false }, async () => {
    const robot = await openRobotWindows(browser, srv.baseUrl, { count: 1 });
    const [a] = robot.pages;
    await robot.open(a); await robot.ready(a);
    await seedFromDemo(a);
    // Incident titles are saved as the ID today, so the picture must cope with a reloaded record.
    const writesBefore = robot.T.writes.length;
    const out = await a.evaluate(async (today) => {
      const SP = window.SpStore; const L = await SP.load();
      const aiIn = { id: 'AI-001', name: 'Triage assistant', riskTier: 'High', impactAssessmentStatus: 'Not started', vendor: 'Acme', humanOversight: '' };
      return {
        incidents: L.incidents.length,
        pic: window.CheckpointLib.incidentInsights(L.incidents, L.actions, today),
        ai: window.CheckpointLib.aiSystemInsights([aiIn], today)
      };
    }, TODAY);
    assert.ok(out.incidents >= 4, 'demo incidents were saved to the fake tenant');
    assert.equal(out.pic.items.length, out.incidents);
    assert.ok(out.pic.items.every((i) => i.title && i.title !== i.id), 'no incident shows its ID as its title: ' + JSON.stringify(out.pic.items.map((i) => i.title)));
    assert.equal(out.ai.items[0].zone, 'focus');
    assert.equal(robot.T.writes.length, writesBefore, 'reading the registers wrote nothing');
    assert.deepEqual(robot.T.problems, []);
    await robot.close();
  });

  const freshWindow = async (seed) => {
    const robot = await openRobotWindows(browser, srv.baseUrl, { count: 1 });
    const [p] = robot.pages;
    p._errs = []; p.on('pageerror', (e) => p._errs.push(String(e)));
    await robot.open(p); await robot.ready(p);
    if (seed) { await seed(p); await robot.open(p); await robot.ready(p); }
    return { robot, p };
  };
  const view = async (p, v, sel) => { await p.evaluate((x) => window.App.go(x), v); await p.waitForSelector(sel, { state: 'attached', timeout: 30000 }); await p.waitForTimeout(300); };
  const aiRecord = (i, tier, status) => ({ id: 'AI-' + String(i).padStart(3, '0'), name: 'System ' + i, purpose: 'p', owner: 'K', riskTier: tier, impactAssessmentStatus: status, vendor: i % 2 ? 'Acme' : '', humanOversight: i % 3 ? 'Reviewed by a person' : '', lastReviewed: '', dataSources: '', modelType: '', spId: '' });

  test('an empty tenant shows the quiet messages and no empty charts', { skip: skipReason || false }, async () => {
    const { robot, p } = await freshWindow();
    await view(p, 'incidents', '#incidentPicture');
    assert.equal(await p.evaluate(() => document.querySelectorAll('#incidentPicture svg').length), 0);
    assert.match(await p.evaluate(() => document.getElementById('incidentPicture').textContent), /No incidents recorded\. That is not the same as none happening/);
    await view(p, 'aisystems', '#aiPicture');
    assert.equal(await p.evaluate(() => document.querySelectorAll('#aiPicture svg').length), 0);
    assert.match(await p.evaluate(() => document.getElementById('aiPicture').textContent), /No AI systems recorded yet/);
    assert.deepEqual(p._errs, []); assert.deepEqual(robot.T.problems, []);
    await robot.close();
  });

  test('a tenant whose only incident is "Not an incident" is not shown as having an incident', { skip: skipReason || false }, async () => {
    const rec = { id: 'INC-0001', title: 'Odd sign-in alert', category: 'Security', severity: 'Low', detected: day(-3), occurred: day(-3), status: 'Not an incident', closedDate: day(-2), description: 'Checked, a staff member travelling.', containmentActions: '', rootCause: '', lessonsLearned: '', actionRefs: [], riskRefs: [] };
    const { robot, p } = await freshWindow(async (pg) => { await pg.evaluate(async (r) => { await window.SpStore.addIncident(r); }, rec); });
    const w0 = robot.T.writes.length;
    await view(p, 'incidents', '#incidentPicture');
    const out = await p.evaluate(() => ({ pic: document.getElementById('incidentPicture').textContent, svgs: document.querySelectorAll('#incidentPicture svg').length, kpi: document.getElementById('incidentKpiRow').textContent }));
    assert.equal(out.svgs, 0);
    assert.match(out.pic, /No incidents recorded\. 1 event was assessed and ruled out\./);
    assert.doesNotMatch(out.pic, /near misses/);
    assert.match(out.kpi, /1 event assessed, not an incident/);
    assert.equal(robot.T.writes.length, w0); assert.deepEqual(p._errs, []);
    await robot.close();
  });

  test('on a seeded SharePoint tenant the incident picture draws from the saved records and writes nothing', { skip: skipReason || false }, async () => {
    const { robot, p } = await freshWindow(seedFromDemo);
    const writesBefore = robot.T.writes.length;
    const saved = robot.items('Incidents').length;
    await view(p, 'incidents', '#incidentPicture .vm-svg');
    const inc = await p.evaluate(() => ({ dots: document.querySelectorAll('#incidentPicture .im-dot').length, rows: document.querySelectorAll('#incidentPicture .vm-table tbody tr').length,
      cards: document.querySelectorAll('#incidentPicture .pic-card').length, sub: [...document.querySelectorAll('#incidentPicture .vm-table th[scope=row] .src')].map((e) => e.textContent), text: document.getElementById('incidentPicture').textContent }));
    assert.equal(inc.dots, saved); assert.equal(inc.rows, saved); assert.equal(inc.cards, saved);
    assert.ok(inc.sub.every((t) => t && !/^INC-\d+$/.test(t)), 'no row shows only its ID as a title: ' + JSON.stringify(inc.sub));
    assert.match(inc.text, /Privacy breach assessments/);
    assert.equal(robot.T.writes.length, writesBefore, 'viewing the picture wrote nothing to SharePoint');
    assert.deepEqual(p._errs, []); assert.deepEqual(robot.T.problems, []);
    await robot.close();
  });

  test('one AI system and twenty AI systems both draw properly, and nothing is saved by viewing', { skip: skipReason || false }, async () => {
    const { robot, p } = await freshWindow(async (pg) => { await pg.evaluate(async (r) => { await window.SpStore.addAiSystem(r); }, aiRecord(1, 'High', 'In progress')); });
    let writesBefore = robot.T.writes.length;
    await view(p, 'aisystems', '#aiPicture .vm-svg');
    let ai = await p.evaluate(() => ({ dots: document.querySelectorAll('#aiPicture .vm-dot').length, rows: document.querySelectorAll('#aiPicture .vm-table tbody tr').length, text: document.getElementById('aiPicture').textContent }));
    assert.equal(ai.dots, 1); assert.equal(ai.rows, 1); assert.match(ai.text, /^1 AI system\./);
    assert.equal(robot.T.writes.length, writesBefore);
    await robot.close();
    const tiers = ['Minimal', 'Limited', 'High', 'Prohibited'], sts = ['Not started', 'In progress', 'Completed'];
    const many = await freshWindow(async (pg) => { await pg.evaluate(async (rs) => { for (const r of rs) await window.SpStore.addAiSystem(r); }, Array.from({ length: 20 }, (_, i) => aiRecord(i + 1, tiers[i % 4], sts[i % 3]))); });
    writesBefore = many.robot.T.writes.length;
    await view(many.p, 'aisystems', '#aiPicture .vm-svg');
    ai = await many.p.evaluate(() => ({ dots: document.querySelectorAll('#aiPicture .vm-dot').length, rows: document.querySelectorAll('#aiPicture .vm-table tbody tr').length, next: document.querySelectorAll('#aiPicture .vt-list li').length }));
    assert.equal(ai.dots, 20); assert.equal(ai.rows, 12, 'the grid lists the twelve that matter most'); assert.ok(ai.next >= 1 && ai.next <= 6);
    assert.equal(many.robot.T.writes.length, writesBefore); assert.deepEqual(many.p._errs, []); assert.deepEqual(many.robot.T.problems, []);
    await many.robot.close();
  });

  test('one incident and twenty incidents both draw, and the supplier risk map is unchanged', { skip: skipReason || false }, async () => {
    const mk = (i) => ({ id: 'INC-' + String(i).padStart(4, '0'), title: 'Event ' + i, category: ['Security', 'Privacy', 'Physical'][i % 3], severity: ['Low', 'Medium', 'High', 'Critical'][i % 4], detected: day(-i * 12), occurred: day(-i * 12), status: i % 2 ? 'Closed' : 'Open', closedDate: i % 2 ? day(-i * 12 + 4) : '', description: 'd', containmentActions: 'c', rootCause: i % 4 ? 'r' : '', lessonsLearned: i % 4 ? 'l' : '', actionRefs: [], riskRefs: [], isPrivacyBreach: i % 5 === 0, assessmentDueDate: i % 5 === 0 ? day(-i * 12 + 30) : '' });
    const one = await freshWindow(async (pg) => { await pg.evaluate(async (r) => { await window.SpStore.addIncident(r); }, mk(1)); });
    await view(one.p, 'incidents', '#incidentPicture .vm-svg');
    assert.equal(await one.p.evaluate(() => document.querySelectorAll('#incidentPicture .im-dot').length), 1);
    assert.match(await one.p.evaluate(() => document.getElementById('incidentPicture').textContent), /Too few incidents to show a trend/);
    await one.robot.close();
    const many = await freshWindow(async (pg) => { await pg.evaluate(async (rs) => { for (const r of rs) await window.SpStore.addIncident(r); }, Array.from({ length: 20 }, (_, i) => mk(i + 1))); });
    const w0 = many.robot.T.writes.length;
    await view(many.p, 'incidents', '#incidentPicture .vm-svg');
    const d = await many.p.evaluate(() => ({ dots: document.querySelectorAll('#incidentPicture .im-dot').length, rows: document.querySelectorAll('#incidentPicture .vm-table tbody tr').length }));
    assert.equal(d.dots, 20); assert.equal(d.rows, 12);
    assert.equal(many.robot.T.writes.length, w0); assert.deepEqual(many.p._errs, []);
    await many.robot.close();
  });

  test('the supplier risk map still draws the same on a seeded tenant', { skip: skipReason || false }, async () => {
    const { robot, p } = await freshWindow(seedFromDemo);
    await view(p, 'vendors', '#vendorMap .vm-svg');
    const vm = await p.evaluate(() => ({ dots: document.querySelectorAll('#vendorMap .vm-dot').length, zones: document.querySelectorAll('#vendorMap .vm-zone').length, rows: document.querySelectorAll('#vendorMap .vm-table tbody tr').length }));
    assert.equal(vm.zones, 3); assert.ok(vm.dots >= 1); assert.equal(vm.dots, vm.rows);
    await robot.close();
  });

  test('the supplier risk map is still in the page and the old tier bar chart is gone', { skip: skipReason || false }, async () => {
    const html = readFileSync(new URL('../public/checkpoint/index.html', import.meta.url), 'utf8');
    assert.match(html, /id="vendorMap"/); assert.match(html, /id="incidentPicture"/); assert.match(html, /id="aiPicture"/);
    assert.doesNotMatch(html, /id="aiTierChart"/);
    const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
    assert.match(app, /function vendorMapHtml\(a\)/);
  });
});
