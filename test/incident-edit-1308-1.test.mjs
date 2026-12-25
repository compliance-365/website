// Incident register improvements (1.308.1), ISO 27001 A.5.25 to A.5.27.
//   - Details can be corrected after logging; every change is audited with the old and new value.
//   - "Not an incident": a recorded decision with a reason; finished, so not open.
//   - ContainedDate: set once, the first time an incident is contained.
//   - Closing a High/Critical incident with no root cause or lessons asks first.
//   - Safety: opening an existing tenant writes nothing; a refused save changes nothing; two windows;
//     and the older builds still read what this build saved.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import CheckpointLib from '../public/checkpoint/lib.js';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows, seedFromDemo } from './helpers/robot-user.mjs';

const L = CheckpointLib;

describe('incident rules (pure)', () => {
  test('Not an incident and Closed are finished; the others are open', () => {
    for (const s of ['Closed', 'Not an incident']) assert.equal(L.incidentIsFinished({ status: s }), true, s);
    for (const s of ['Open', 'Investigating', 'Contained', '', undefined]) assert.equal(L.incidentIsFinished({ status: s }), false, String(s));
    assert.equal(L.incidentIsReal({ status: 'Not an incident' }), false);
    assert.equal(L.incidentIsReal({ status: 'Closed' }), true);
  });
  test('the register summary counts a ruled-out event as finished, not open', () => {
    const s = L.incidentRegisterSummary([{ status: 'Open' }, { status: 'Closed' }, { status: 'Not an incident' }, { status: 'Contained' }], '2026-12-24');
    assert.equal(s.open, 2); assert.equal(s.closed, 2); assert.equal(s.total, 4);
  });
  test('the lessons check ignores an event ruled out, and does not ask it for a root cause', () => {
    const done = { status: 'Closed', severity: 'High', rootCause: 'x', lessonsLearned: 'y' };
    assert.equal(L.incidentLessonsResult([done, { status: 'Not an incident', severity: 'High' }]).result, 'pass');
    assert.equal(L.incidentLessonsResult([{ status: 'Not an incident', severity: 'High' }]).result, 'manual');
  });
  test('contained is dated once; closing dates the close; reopening clears only the close date', () => {
    assert.deepEqual(L.incidentStatusDates({}, 'Contained', '2026-12-01'), { containedDate: '2026-12-01', closedDate: '' });
    assert.deepEqual(L.incidentStatusDates({ containedDate: '2026-11-01' }, 'Contained', '2026-12-01'), { containedDate: '2026-11-01', closedDate: '' });
    assert.deepEqual(L.incidentStatusDates({ containedDate: '2026-11-01' }, 'Closed', '2026-12-01'), { containedDate: '2026-11-01', closedDate: '2026-12-01' });
    assert.deepEqual(L.incidentStatusDates({ containedDate: '2026-11-01', closedDate: '2026-11-20' }, 'Closed', '2026-12-01'), { containedDate: '2026-11-01', closedDate: '2026-11-20' }, 'an existing close date is kept');
    assert.deepEqual(L.incidentStatusDates({ containedDate: '2026-11-01', closedDate: '2026-11-20' }, 'Investigating', '2026-12-01'), { containedDate: '2026-11-01', closedDate: '' });
    assert.deepEqual(L.incidentStatusDates({}, 'Not an incident', '2026-12-01'), { containedDate: '', closedDate: '2026-12-01' });
  });
  test('close warnings: High and Critical need a root cause and lessons; Low and Medium are not stopped', () => {
    assert.equal(L.incidentCloseWarnings({ severity: 'High' }).length, 2);
    assert.equal(L.incidentCloseWarnings({ severity: 'Critical', rootCause: 'x' }).length, 1);
    assert.equal(L.incidentCloseWarnings({ severity: 'High', rootCause: 'x', lessonsLearned: 'y' }).length, 0);
    assert.equal(L.incidentCloseWarnings({ severity: 'Low' }).length, 0);
    assert.equal(L.incidentCloseWarnings({ severity: 'Medium' }).length, 0);
    assert.equal(L.incidentCloseWarnings({ severity: 'Low', isPrivacyBreach: true }).length, 1);
    assert.equal(L.incidentCloseWarnings({ severity: 'Low', isPrivacyBreach: true, assessmentNote: 'done' }).length, 0);
  });
  test('changes list the old and new value of each field changed, and only those', () => {
    const a = { title: 'A', category: 'Security', severity: 'Low', status: 'Open', actionRefs: ['ACT-1'], isPrivacyBreach: false, description: 'd' };
    const b = Object.assign({}, a, { title: 'B', severity: 'High', actionRefs: ['ACT-1', 'ACT-2'], isPrivacyBreach: true });
    assert.deepEqual(L.incidentChanges(a, b).map((c) => [c.field, c.before, c.after]), [['title', 'A', 'B'], ['severity', 'Low', 'High'], ['actionRefs', 'ACT-1', 'ACT-1, ACT-2'], ['isPrivacyBreach', 'No', 'Yes']]);
    assert.deepEqual(L.incidentChanges(a, Object.assign({}, a)), []);
    assert.deepEqual(L.incidentChanges({ title: 'A' }, { title: 'A', rootCause: '' }), [], 'empty and missing are the same');
  });
  test('flagging a privacy breach later starts 30 days from detection; un-flagging is refused once an assessment exists', () => {
    assert.deepEqual(L.incidentPrivacyChange({ detected: '2026-12-01' }, true), { ok: true, change: true, dueDate: '2026-12-31' });
    assert.equal(L.incidentPrivacyChange({ detected: '2026-12-01', isPrivacyBreach: true }, true).change, false);
    assert.equal(L.incidentPrivacyChange({ isPrivacyBreach: true, assessmentDueDate: '2026-12-31' }, false).ok, true);
    assert.equal(L.incidentPrivacyChange({ isPrivacyBreach: true, assessmentNote: 'x' }, false).ok, false);
    assert.equal(L.incidentPrivacyChange({ isPrivacyBreach: true, notifiedRegulator: true }, false).ok, false);
    assert.equal(L.incidentPrivacyChange({ isPrivacyBreach: true, assessmentComplete: true }, false).ok, false);
  });
  test('the Azure monitor keeps the same rule for a ruled-out event', () => {
    const src = readFileSync(new URL('../public/checkpoint/azure/PostureMonitor/index.js', import.meta.url), 'utf8');
    assert.match(src, /n\.status !== 'Not an incident'\);\s*\n\s*const closed = list\.filter\(n => n\.status === 'Closed'\)/);
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let browser = null;
const servers = [], dirs = [];
async function serve(dir) { const s = await startStaticServer(dir); servers.push(s); return s.baseUrl; }
if (!skipReason) {
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
const nowBuild = skipReason ? null : await serve();
const OLD = { '1.281.1': 'ac87ab1a', '1.307.5': '9fb1e26' };
const oldBase = {};
if (!skipReason) {
  for (const [ver, ref] of Object.entries(OLD)) {
    try {
      const dir = mkdtempSync(join(tmpdir(), 'cp-' + ver + '-')); dirs.push(dir);
      execFileSync('sh', ['-c', 'git archive ' + ref + ' public | tar -x -C ' + dir], { stdio: 'pipe' });
      oldBase[ver] = await serve(join(dir, 'public'));
    } catch (e) { oldBase[ver] = null; }
  }
}
after(async () => { if (browser) await browser.close(); servers.forEach((s) => s.server.close()); dirs.forEach((d) => rmSync(d, { recursive: true, force: true })); });

const until = async (fn, ms) => { for (let i = 0; i < (ms || 8000) / 50 && !(await fn()); i++) await new Promise((r) => setTimeout(r, 50)); };
const clone = (x) => JSON.parse(JSON.stringify(x));
const closeModal = (p) => p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
const rows = (robot, name) => Object.fromEntries(robot.items(name || 'Incidents').map((f) => [f.RefId || f.Title, clone(f)]));
function diffRows(before, after) {
  const out = [];
  for (const id of new Set(Object.keys(before).concat(Object.keys(after)))) {
    if (!before[id]) { out.push(id + ' appeared'); continue; }
    if (!after[id]) { out.push(id + ' is gone'); continue; }
    for (const k of new Set(Object.keys(before[id]).concat(Object.keys(after[id])))) {
      const a = before[id][k], b = after[id][k];
      if (JSON.stringify(a) !== JSON.stringify(b) && !((a == null || a === '') && (b == null || b === ''))) out.push(id + '.' + k + ': ' + JSON.stringify(a) + ' -> ' + JSON.stringify(b));
    }
  }
  return out;
}
async function logIncident(page, t) {
  await page.evaluate(async (t) => {
    window.App.go('incidents');
    document.getElementById('naIncTitle').value = t.title;
    document.getElementById('naIncSeverity').value = t.severity;
    document.getElementById('naIncPrivacy').value = t.privacy || '';
    document.getElementById('naIncDescription').value = t.description || '';
    document.getElementById('naIncReportedBy').value = 'Test person';
    document.getElementById('naIncDetected').value = t.detected || '2026-12-01';
    await window.App.addIncident();
  }, t);
  await until(() => false, 150);
}
/* Drives the modal the person sees: set fields by their label, then press the confirm button. */
async function fillModal(page, values, confirmText) {
  const box = page.locator('#modalBox.open'); await box.waitFor();
  for (const [label, val] of Object.entries(values)) {
    const field = box.locator('.m-field', { has: page.locator('label', { hasText: new RegExp('^' + label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }) });
    const sel = field.locator('select');
    try { if (await sel.count()) await sel.selectOption(val, { timeout: 5000 }); else await field.locator('input, textarea').first().fill(val, { timeout: 5000 }); }
    catch (e) { throw new Error('modal field "' + label + '" failed; modal says: ' + (await page.locator('#modalBox').innerText()).slice(0, 300) + ' | ' + String(e).slice(0, 200)); }
  }
  await box.locator('.m-btns .btn:not(.ghost)', confirmText ? { hasText: confirmText } : {}).click();
}
const modalVisible = (page) => page.locator('#modalBox.open').count();
const audit = (robot) => robot.items('AuditLog').map((e) => ({ a: e.Action, id: e.TargetId, b: e.Before, f: e.After }));

describe('Incident register: edit, ruled out, contained, close warning', { skip: skipReason || false }, () => {
  test('correcting details writes one audit entry per change with the old and new value, and nothing else changes', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 1 });
    const [a] = robot.pages; await robot.open(a); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    await logIncident(a, { title: 'Phish', severity: 'Low', description: 'First wording' });
    await until(() => robot.items('Incidents').length === 1);
    const id = robot.items('Incidents')[0].RefId;
    const snap = rows(robot); const logN = robot.items('AuditLog').length; const wN = robot.T.writes.length;
    await a.evaluate((id) => { window.App.updateIncidentDetails(id); }, id);
    await fillModal(a, { Title: 'Phishing email led to a stolen password', Severity: 'High', 'Possible privacy breach': 'yes', 'What happened': 'Better wording' }, 'Save');
    await until(() => rows(robot)[id].Severity === 'High');
    const d = diffRows(snap, rows(robot)).map((x) => x.split(':')[0]).sort();
    assert.deepEqual(d, [id + '.AssessmentDueDate', id + '.Description', id + '.IsPrivacyBreach', id + '.Severity', id + '.Title'].sort());
    assert.equal(rows(robot)[id].AssessmentDueDate, '2026-12-31', 'due 30 days after the date detected (1 Dec)');
    await until(() => audit(robot).slice(logN).filter((l) => l.id === id).length >= 5);
    const lines = audit(robot).slice(logN).filter((l) => l.id === id);
    const by = (act) => lines.find((l) => l.a === act);
    assert.deepEqual([by('Incident updated — Title').b, by('Incident updated — Title').f], ['Phish', 'Phishing email led to a stolen password']);
    assert.deepEqual([by('Incident updated — Severity').b, by('Incident updated — Severity').f], ['Low', 'High']);
    assert.deepEqual([by('Incident updated — Possible privacy breach').b, by('Incident updated — Possible privacy breach').f], ['No', 'Yes']);
    assert.deepEqual([by('Incident updated — Description').b, by('Incident updated — Description').f], ['First wording', 'Better wording']);
    assert.equal(lines.length, 5, 'one entry per change (4 fields and the assessment due date): ' + lines.map((l) => l.a).join(', '));
    assert.equal(robot.T.writes.slice(wN).filter((w) => /Incidents$/.test(w.list)).length, 1, 'one write to the register');
    // Nothing changed: no write at all.
    const w2 = robot.T.writes.length, l2 = robot.items('AuditLog').length;
    await a.evaluate((id) => { window.App.updateIncidentDetails(id); }, id);
    await fillModal(a, {}, 'Save'); await until(() => false, 400);
    assert.equal(robot.T.writes.length, w2); assert.equal(robot.items('AuditLog').length, l2);
    // The flag cannot be taken off once an assessment is recorded.
    await a.evaluate((id) => { window.App.recordIncidentAssessment(id); }, id);
    await fillModal(a, { 'Assessment note': 'Assessed' }, 'Save assessment');
    await until(() => rows(robot)[id].AssessmentNote === 'Assessed');
    await a.evaluate((id) => { window.App.updateIncidentDetails(id); }, id);
    const before = rows(robot);
    await fillModal(a, { 'Possible privacy breach': 'no' }, 'Save'); await until(() => false, 400);
    assert.deepEqual(diffRows(before, rows(robot)), [], 'flag kept, nothing written');
    assert.deepEqual(a._errors, []);
    await robot.close();
  });

  test('Not an incident needs a reason, is recorded with it, and is finished (not open)', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 1 });
    const [a] = robot.pages; await robot.open(a); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    await logIncident(a, { title: 'Odd login alert', severity: 'High' });
    await until(() => robot.items('Incidents').length === 1);
    const id = robot.items('Incidents')[0].RefId;
    await a.evaluate((id) => { window.App.updateIncidentDetails(id); }, id);
    await fillModal(a, { Status: 'Not an incident' }, 'Save');
    // A reason is required: with none, the decision is not recorded.
    await a.locator('#modalBox.open').waitFor();
    await a.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Record decision' }).click();
    await until(() => false, 300);
    assert.equal(rows(robot)[id].Status, 'Open', 'no decision without a reason');
    await fillModal(a, { 'Why is this not an incident?': 'The user was travelling; sign-in confirmed with them.' }, 'Record decision');
    await until(() => rows(robot)[id].Status === 'Not an incident');
    const row = rows(robot)[id];
    assert.ok(row.ClosedDate, 'dated');
    await until(() => audit(robot).some((l) => l.id === id && l.a === 'Incident updated'));
    const line = audit(robot).find((l) => l.id === id && l.a === 'Incident updated');
    assert.equal(line.b, 'Open'); assert.match(line.f, /^Not an incident — The user was travelling/);
    const s = await a.evaluate(async () => { const x = await window.SpStore.load(); return window.CheckpointLib.incidentRegisterSummary(x.incidents, window.CheckpointLib.todayStr()); });
    assert.equal(s.open, 0); assert.equal(s.closed, 1);
    // A reopened event loses its finish date.
    await a.evaluate((id) => { window.App.updateIncidentDetails(id); }, id);
    await fillModal(a, { Status: 'Investigating' }, 'Save');
    await until(() => rows(robot)[id].Status === 'Investigating');
    assert.equal(rows(robot)[id].ClosedDate || '', '');
    await until(() => audit(robot).filter((l) => l.id === id && l.a === 'Incident updated — closed date').length >= 2);
    const cleared = audit(robot).filter((l) => l.id === id && l.a === 'Incident updated — closed date').pop();
    assert.ok(cleared && /^\d{4}-\d{2}-\d{2}$/.test(cleared.b) && !cleared.f, 'the cleared date is logged with the old date: ' + JSON.stringify(cleared));
    assert.deepEqual(a._errors, []);
    await robot.close();
  });

  test('Contained is dated the first time only; closing a High incident with no root cause asks first and can be cancelled', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 1 });
    const [a] = robot.pages; await robot.open(a); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    await logIncident(a, { title: 'Ransomware on a laptop', severity: 'High' });
    await until(() => robot.items('Incidents').length === 1);
    const id = robot.items('Incidents')[0].RefId;
    await a.evaluate((id) => { window.App.updateIncidentDetails(id); }, id);
    await fillModal(a, { Status: 'Contained' }, 'Save');
    await until(() => !!rows(robot)[id].ContainedDate);
    const contained = rows(robot)[id].ContainedDate;
    assert.match(contained, /^\d{4}-\d{2}-\d{2}$/);
    await a.evaluate((id) => { window.App.updateIncidentDetails(id); }, id);
    await fillModal(a, { Status: 'Investigating' }, 'Save'); await until(() => rows(robot)[id].Status === 'Investigating');
    await a.evaluate((id) => { window.App.updateIncidentDetails(id); }, id);
    await fillModal(a, { Status: 'Contained' }, 'Save'); await until(() => rows(robot)[id].Status === 'Contained');
    assert.equal(rows(robot)[id].ContainedDate, contained, 'not re-dated');
    // Close from the dialog with no root cause or lessons: warned.
    await a.evaluate((id) => { window.App.updateIncidentDetails(id); }, id);
    await fillModal(a, { Status: 'Closed' }, 'Save');
    const box = a.locator('#modalBox.open'); await box.waitFor();
    assert.match(await box.innerText(), /No root cause is recorded for this High incident\. No lessons learned are recorded/);
    await box.locator('.m-btns .btn.ghost').first().click(); await until(() => false, 300);
    assert.equal(rows(robot)[id].Status, 'Contained', 'cancelled: still contained'); assert.equal(rows(robot)[id].ClosedDate || '', '');
    // Fill them in and it closes without a question, with the close date set.
    await a.evaluate((id) => { window.App.updateIncidentDetails(id); }, id);
    await fillModal(a, { Status: 'Closed', 'Root cause': 'Unpatched browser', 'Lessons learned': 'Patch within 7 days' }, 'Save');
    await until(() => rows(robot)[id].Status === 'Closed');
    assert.ok(rows(robot)[id].ClosedDate, 'the Update window now sets the close date');
    assert.equal(await modalVisible(a), 0);
    // The Close button warns the same way.
    await logIncident(a, { title: 'Second', severity: 'Critical' });
    await until(() => robot.items('Incidents').length === 2);
    const id2 = robot.items('Incidents').map((f) => f.RefId).find((x) => x !== id);
    await a.evaluate((id) => { window.App.closeIncident(id); }, id2);
    await a.locator('#modalBox.open').waitFor();
    assert.match(await a.locator('#modalBox').innerText(), /Critical incident/);
    await closeModal(a);
    assert.deepEqual(a._errors, []);
    await robot.close();
  });

  test('a refused save changes nothing in SharePoint, the audit log or the screen', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 1 });
    const [a] = robot.pages; await robot.open(a); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    await logIncident(a, { title: 'Lost USB', severity: 'Low' });
    await until(() => robot.items('Incidents').length === 1);
    const id = robot.items('Incidents')[0].RefId;
    const snap = { inc: rows(robot), log: rows(robot, 'AuditLog') };
    const real = robot.T.route; const lid = robot.list('Incidents').id;
    robot.T.route = (m, u, b) => { if ((m === 'PATCH' || m === 'POST') && u.includes('/lists/' + lid + '/items')) { const e = new Error('503'); e.status = 503; throw e; } return real(m, u, b); };
    await a.evaluate((id) => { window.App.updateIncidentDetails(id); }, id);
    await fillModal(a, { Title: 'Changed while offline', Severity: 'Critical' }, 'Save'); await until(() => false, 600);
    robot.T.route = real;
    assert.deepEqual(diffRows(snap.inc, rows(robot)), []); assert.deepEqual(diffRows(snap.log, rows(robot, 'AuditLog')), []);
    const shown = await a.evaluate((id) => { const n = window.S ? window.S.incidents.find((x) => x.id === id) : null; return n ? [n.title, n.severity] : null; }, id);
    if (shown) assert.deepEqual(shown, ['Lost USB', 'Low'], 'the screen did not keep an edit that was not saved');
    // The retry works.
    await a.evaluate((id) => { window.App.updateIncidentDetails(id); }, id);
    await fillModal(a, { Title: 'Changed after reconnecting' }, 'Save');
    await until(() => rows(robot)[id].Title === 'Changed after reconnecting');
    await robot.close();
  });

  test('two windows: different fields both survive, the same field from a stale window is refused', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 2 });
    const [a, b] = robot.pages;
    await robot.open(a); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    await logIncident(a, { title: 'Two windows', severity: 'Low' });
    await until(() => robot.items('Incidents').length === 1);
    const id = robot.items('Incidents')[0].RefId;
    await robot.open(b); await robot.ready(b); await until(() => false, 1500); await closeModal(b);
    await Promise.all([a, b].map((p) => p.evaluate(async () => { window.__held = await window.SpStore.load(); })));
    const saveHeld = (page, field, value) => page.evaluate(async ([id, field, value]) => {
      const x = window.__held.incidents.find((i) => i.id === id); x[field] = value;
      try { await window.SpStore.updateIncident(x); return 'saved'; } catch (e) { return 'refused'; }
    }, [id, field, value]);
    assert.equal(await saveHeld(a, 'severity', 'High'), 'saved');
    assert.equal(await saveHeld(b, 'containedDate', '2026-12-02'), 'saved');
    assert.equal(rows(robot)[id].Severity, 'High'); assert.equal(rows(robot)[id].ContainedDate, '2026-12-02');
    assert.equal(await saveHeld(b, 'severity', 'Critical'), 'refused');
    assert.equal(rows(robot)[id].Severity, 'High');
    await robot.close();
  });
});

for (const ver of Object.keys(OLD)) {
  describe('Incident register: a tenant built on ' + ver + ' opens in this build', { skip: skipReason || false }, () => {
    test('opening writes nothing and changes no field; a ruled-out event is read by the old build without a write', async (t) => {
      if (!oldBase[ver]) return t.skip('git cannot find ' + OLD[ver] + ' here');
      const old = await openRobotWindows(browser, oldBase[ver], { count: 1 });
      const [o] = old.pages; await old.open(o); await old.ready(o); await seedFromDemo(o);
      await logIncident(o, { title: 'Phishing email', severity: 'High', privacy: 'yes', description: 'Typed in the old build' });
      await logIncident(o, { title: 'Printer fault', severity: 'Low' });
      await until(() => old.items('Incidents').length >= 6);
      const before = { inc: rows(old), log: rows(old, 'AuditLog') };
      const T = old.T; await old.close();
      const mark = T.writes.length; let deletes = 0; const real = T.route; T.route = (m, u, b) => { if (m === 'DELETE') deletes++; return real(m, u, b); };
      const robot = await openRobotWindows(browser, nowBuild, { count: 1, tenant: T });
      const [a] = robot.pages; await robot.open(a); await robot.ready(a); await until(() => false, 1500); await closeModal(a); await until(() => false, 1500);
      assert.deepEqual(T.writes.slice(mark).filter((w) => /Incidents|AuditLog/.test(w.list)), [], 'opening wrote to the register or the log');
      assert.equal(deletes, 0);
      assert.deepEqual(diffRows(before.inc, rows(robot)), [], 'every incident field is unchanged in SharePoint');
      assert.deepEqual(diffRows(before.log, rows(robot, 'AuditLog')), []);
      // Edit one: only the changed fields are written, with ContainedDate now available.
      const target = Object.keys(rows(robot)).find((k) => rows(robot)[k].Severity === 'Low' && rows(robot)[k].Title === 'Printer fault') || Object.keys(rows(robot)).find((k) => rows(robot)[k].Severity === 'Low');
      const snap = rows(robot);
      await a.evaluate((id) => { window.App.updateIncidentDetails(id); }, target);
      await fillModal(a, { Status: 'Contained', 'Root cause': 'Worn roller' }, 'Save');
      await until(() => rows(robot)[target].Status === 'Contained');
      const changed = diffRows(snap, rows(robot)).map((x) => x.split(':')[0]).sort();
      assert.deepEqual(changed, [target + '.ContainedDate', target + '.RootCause', target + '.Status', target + '.Title'].sort(), 'only these fields (the title is the one-time repair from 1.307.7): ' + changed.join(', '));
      assert.equal(rows(robot)[target].Title, 'Printer fault', 'the title typed in the old build is now saved');
      assert.deepEqual(a._errors, []);
      const mid = rows(robot); await robot.close();
      // Going back: the old build opens it and writes nothing.
      const back = await openRobotWindows(browser, oldBase[ver], { count: 1, tenant: T });
      const m3 = T.writes.length; await back.open(back.pages[0]); await back.ready(back.pages[0]);
      assert.deepEqual(T.writes.slice(m3).filter((w) => /Incidents/.test(w.list)), [], ver + ' wrote just by opening');
      assert.deepEqual(diffRows(mid, rows(back)), []);
      assert.deepEqual(back.pages[0]._errors, []);
      await back.close();
    });
  });
}
