// Combined 1.310.0 release check: one tenant built by an older build (1.281.1 is what clients run, 1.309.13 is
// what the owner's tenant runs), opened by this build, with the Actions register being written by a management
// review and an internal audit at the same time. For each older build:
//   1. Opening and walking the screens changes no field of any row in any list, except the two "Related controls"
//      texts the NIST correction declares (and its audit entries). Nothing is deleted.
//   2. This build reads every review, action and audit exactly as the older build did.
//   3. In two windows at once, a management review (one action fails to save once) and an internal audit finding
//      (the audit link fails to save once) both add actions: no existing row changes, nothing is added twice, every
//      reference is unique, and a retry makes no copies.
//   4. Going back: the older build opens what this build left, reads every row the same, and writes nothing.
// Where git cannot find an older build (a shallow clone) that build's test skips.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows, seedFromDemo } from './helpers/robot-user.mjs';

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
const BUILDS = { '1.281.1': 'ac87ab1a', '1.309.13': 'ca4843f2' };
const oldBase = {};
if (!skipReason) {
  for (const [ver, ref] of Object.entries(BUILDS)) {
    try {
      const dir = mkdtempSync(join(tmpdir(), 'cp-' + ver + '-')); dirs.push(dir);
      execFileSync('sh', ['-c', 'git archive ' + ref + ' public | tar -x -C ' + dir], { stdio: 'pipe' });
      oldBase[ver] = await serve(join(dir, 'public'));
    } catch (e) { oldBase[ver] = null; }
  }
}
after(async () => { if (browser) await browser.close(); servers.forEach((s) => s.server.close()); dirs.forEach((d) => rmSync(d, { recursive: true, force: true })); });

const SITE = '/sites/site1';
const OLD = { a527: 'NIST RC.CO', a81: 'NIST PR.DS · ISO27701 A.3.22' };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms) => { for (let i = 0; i < (ms || 10000) / 50 && !(await fn()); i++) await pause(50); };
const clone = (x) => JSON.parse(JSON.stringify(x));
const tenant = (T) => Object.fromEntries(Object.values(T.lists).map((l) => [l.name, Object.fromEntries(Object.values(l.items).map((i) => [i.id, clone(i.fields)]))]));
function diffTenant(before, after) {
  const out = [];
  for (const name of new Set(Object.keys(before).concat(Object.keys(after)))) {
    const a = before[name] || {}, b = after[name] || {};
    for (const id of new Set(Object.keys(a).concat(Object.keys(b)))) {
      if (!a[id]) { out.push(name + '/' + id + ' appeared'); continue; }
      if (!b[id]) { out.push(name + '/' + id + ' is gone'); continue; }
      for (const k of new Set(Object.keys(a[id]).concat(Object.keys(b[id])))) if (JSON.stringify(a[id][k]) !== JSON.stringify(b[id][k])) out.push(name + '/' + id + '.' + k);
    }
  }
  return out;
}
const closeModal = (p) => p.evaluate(() => { const m = document.getElementById('modalBox'), o = document.getElementById('modalOverlay'); if (m) m.classList.remove('open'); if (o) o.classList.remove('open'); }).catch(() => {});
/* Answers the dialog a call is waiting on, however long a busy machine takes to show it, and stops when the call itself finishes (it may never ask). */
const answerWhenAsked = async (p, txt, call) => {
  let finished = false; call.then(() => { finished = true; }, () => { finished = true; });
  while (!finished) {
    const hit = await p.evaluate((t) => { const b = [...document.querySelectorAll('#modalBox.open button')].find((x) => x.textContent.trim().startsWith(t)); if (b) { b.click(); return true; } return false; }, txt);
    if (hit) return true;
    await new Promise((r) => setTimeout(r, 50));
  }
  return false;
};
/* Every register the app holds in memory, as arrays of rows (SharePoint's own item number left out). */
const reads = (page) => page.evaluate(async () => {
  const S = await window.SpStore.load(), out = {};
  Object.keys(S).sort().forEach((k) => { if (Array.isArray(S[k])) out[k] = S[k].map((x) => { const c = JSON.parse(JSON.stringify(x)); delete c._sp; return c; }); });
  return out;
});
/* Everything the older build reads, this build reads identically. A field this build knows and the older one does not may appear, but only empty
   (a new column read as blank): never a changed value. */
const blank = (v) => v === '' || v === null || v === undefined || v === false || v === 0 || (Array.isArray(v) && v.every(blank)) || (v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every(blank));
function sameReading(oldRead, newRead, what) {
  for (const k of Object.keys(oldRead)) {
    assert.ok(newRead[k], what + ': ' + k + ' is still read');
    assert.equal(newRead[k].length, oldRead[k].length, what + ': ' + k + ' has the same rows');
    oldRead[k].forEach((row, i) => {
      for (const f of Object.keys(row)) assert.deepEqual(newRead[k][i][f], row[f], what + ': ' + k + '[' + i + '].' + f);
      for (const f of Object.keys(newRead[k][i])) if (!(f in row)) assert.ok(blank(newRead[k][i][f]), what + ': new field ' + k + '[' + i + '].' + f + ' is only blank, got ' + JSON.stringify(newRead[k][i][f]));
    });
  }
}
const INPUTS = JSON.stringify({ priorActions: 'Previous review MR-001. 8 actions open.', issues: 'No change.', interestedParties: '4 legal requirements.', performance: 'Posture 48/100.', feedback: '2 incidents.', riskStatus: '5 risks.', improvement: '2 opportunities.' });
const CONCL = { suitable: { answer: 'yes' }, adequate: { answer: 'yes' }, effective: { answer: 'yes' } };
const ctl = (robot, code) => Object.values(robot.list('Controls').items).find((i) => (i.fields.Framework || 'iso27001') === 'iso27001' && i.fields.Code === code);

/* A client as the older build leaves it: demo tenant, three reviews, the two NIST-mapped controls holding the old text. */
async function buildClient(base) {
  const robot = await openRobotWindows(browser, base, { count: 1 });
  const [a] = robot.pages;
  await robot.open(a); await robot.ready(a);
  await seedFromDemo(a);
  const res = await a.evaluate(async (args) => {
    const SP = window.SpStore, out = {};
    const add = async (r) => { try { await SP.addReview(r); } catch (e) { out[r.id] = String(e.message || e); } };
    await add({ id: 'MR-001', date: '2026-02-10', attendees: 'M. Chen', inputs: 'Posture 48/100. 5 risks.', decisions: 'Approved contractor time', nextDue: '2027-02-10' });
    await add({ id: 'MR-002', date: '2026-06-10', attendees: 'M. Chen, S. Okafor', inputs: args.inputs, decisions: 'Actions: ACT-001', nextDue: '2027-06-10' });
    await add({ id: 'MR-003', date: '2026-10-10', attendees: 'M. Chen', inputs: args.inputs, decisions: 'Conclusion: Suitable, adequate and effective.', nextDue: '2027-10-10', record: JSON.stringify({ v: 2, chair: 'M. Chen', conclusion: args.concl, actionIds: ['ACT-002'], signedOffBy: 'M. Chen', signedOffDate: '2026-10-10' }) });
    return out;
  }, { inputs: INPUTS, concl: CONCL });
  assert.deepEqual(res, {}, 'the old build saved all three reviews');
  /* Rows in every register the demo tenant leaves empty, written the way the older build writes them, so the comparison covers every list. */
  /* The overdue-scan rule runs a scan when the last one is older than the 30-day cadence, so a fixed fixture date turned this test red on 31 Dec 2026.
   Keep the fixture scan recent: the test is about what the upgrade changes, not about the scan schedule. */
const RECENT_SCAN = (() => { const d = new Date(); d.setDate(d.getDate() - 5); return d.toISOString().slice(0, 10); })();
const SEED = {
    ActionUpdates: { Title: 'ACT-001 update', RefId: 'UPD-001', ActionRef: 'ACT-001', UpdateDate: '2026-11-02', Note: 'Chased the supplier twice', EvidenceUrl: 'https://t.example/upd', Status: 'In progress', UpdatedBy: 'Sam Okafor' },
    Scans: { Title: 'Scan ' + RECENT_SCAN, ScanDate: RECENT_SCAN, Score: 61, Detail: '{"checks":[]}' },
    CheckDispositions: { Title: 'ca-mfa', CheckId: 'ca-mfa', Disposition: 'Alternative tool', AlternativeTool: 'Okta', Justification: 'MFA is enforced in Okta', EvidenceUrl: 'https://t.example/okta', Owner: 'Cem', LastVerified: '2026-11-20', ReviewDue: '2027-05-20' },
    Activity: { Title: 'Activity', Message: 'Scan completed', EntryDate: '2026-12-01' },
    ProcessingActivities: { Title: 'Payroll', RefId: 'ROPA-001', Role: 'Controller', Purpose: 'Pay staff', LawfulBasis: 'Contract', Individuals: 'Staff', DataCategories: 'Bank details', Sensitive: 'No', Sources: 'Staff', Recipients: 'Bank', Transfers: 'None', Retention: '7 years', Systems: 'Xero', Owner: 'Sam Okafor', LastReviewed: '2026-10-01', Consent: 'n/a', Pia: 'Not needed', Notes: 'Our own note' },
    Answers: { Title: 'ANS-001', RefId: 'ANS-001', Answer: 'Yes. We back up every day and test restores each quarter.', Verdict: 'Yes', Topics: 'backup', ApprovedBy: 'Mei Chen', ApprovedDate: '2026-11-15', TimesUsed: 2 },
    Calendar: { Title: 'Access review', RefId: 'CAL-001', Category: 'Access', Frequency: 'Quarterly', NextDue: '2027-01-15', LastCompleted: '2026-10-15', Owner: 'Sam Okafor', Notes: 'Our own note', Status: 'Scheduled' },
    AuditRequests: { Title: 'Show the backup log', RefId: 'REQ-001', Request: 'Show the backup log', RequestedBy: 'External auditor', Requested: '2026-11-10', DueDate: '2026-11-24', Owner: 'Cem', Status: 'Answered', Response: 'Attached', EvidenceUrl: 'https://t.example/log', AnsweredDate: '2026-11-20' },
    TicketLinks: { Title: 'ACT-002', ActionRef: 'ACT-002', System: 'Jira', TicketUrl: 'https://t.example/JIRA-9', TicketStatus: 'Open', UpdatedAt: '2026-11-21' },
    Alerts: { Title: 'ca-mfa', CheckId: 'ca-mfa', CheckLabel: 'MFA for all users', PreviousStatus: 'Pass', NewStatus: 'Fail', Note: 'Policy disabled', DetectedDate: '2026-11-30', Acknowledged: false },
    Attestations: { Title: 'Acceptable use', RefId: 'ATT-001', Campaign: 'Annual 2026', DocName: 'Acceptable use policy', DocVersion: '1.0', DocUrl: 'https://t.example/aup', UserUpn: 'pat@contoso.com', UserName: 'Pat', AssignedDate: '2026-11-01', AcknowledgedDate: '2026-11-03', Status: 'Acknowledged', Note: '' },
    Training: { Title: 'Security awareness', RefId: 'TRN-001', Campaign: 'Annual 2026', CourseId: 'security-awareness', CourseTitle: 'Security Awareness', CourseVersion: '1.0', UserUpn: 'pat@contoso.com', UserName: 'Pat', AssignedDate: '2026-11-01', DueDate: '2026-12-01', CompletedDate: '2026-11-20', Status: 'Completed', Score: 90, Attempts: 1, Source: 'Assigned', Note: '' },
    PolicyDrafts: { Title: 'Backup policy', DocName: 'Backup policy', TplId: 'backup', Content: '{"text":"Our own wording."}', UpdatedBy: 'Mei Chen', UpdatedDate: '2026-11-12' },
    AISystems: { Title: 'Support chatbot', RefId: 'AI-001', Purpose: 'Answer customer questions', Owner: 'Sam Okafor', DataSources: 'Help centre', ModelType: 'Third-party LLM', Vendor: 'Example AI', RiskTier: 'Limited', ImpactAssessmentStatus: 'Done', HumanOversight: 'Reviewed weekly', LastReviewed: '2026-10-20' }
  };
  for (const [name, fields] of Object.entries(SEED)) {
    let L = null; try { L = robot.list(name); } catch (e) { L = null; }
    if (L && L.id) robot.T.route('POST', SITE + '/lists/' + L.id + '/items', { fields });
  }
  const CL = robot.list('Controls');
  for (const [code, map] of [['A.5.27', OLD.a527], ['A.8.1', OLD.a81]]) {
    const r = ctl(robot, code); if (r) robot.T.route('PATCH', SITE + '/lists/' + CL.id + '/items/' + r.id + '/fields', { MapsTo: map, Owner: 'Cem', Justification: 'Our own note on ' + code });
  }
  return robot;
}
const holdReview = (page, actions) => page.evaluate((actions) => {
  window.App.go('reviews'); window.App.toggleAddReview();
  const d = window._mr, L = window.CheckpointLib;
  d.date = L.todayStr(); d.chair = 'Mei Chen'; d.attendees = 'Mei Chen';
  L.MR_INPUT_SECTIONS.forEach((x) => { d.inputNotes[x.key] = { verdict: 'noted', note: 'ok' }; });
  ['suitable', 'adequate', 'effective'].forEach((k) => { d.conclusion[k] = { answer: 'yes' }; });
  d.actions = actions.map((t, i) => ({ title: t, owner: 'Sam Okafor', due: '2027-03-0' + (i + 1) }));
  return window.App.mrSave();
}, actions);

for (const ver of Object.keys(BUILDS)) {
  describe('a tenant built on ' + ver + ', opened by 1.310.0', { skip: skipReason || false }, () => {
    test('opening changes only the declared texts; a review and an audit finding add actions in two windows without copies; going back changes nothing', async (t) => {
      if (!oldBase[ver]) return t.skip('git cannot find ' + BUILDS[ver] + ' here');
      const old = await buildClient(oldBase[ver]);
      const before = tenant(old.T), oldRead = await reads(old.pages[0]);
      const empty = Object.entries(before).filter(([k, v]) => !Object.keys(v).length).map(([k]) => k.replace('Checkpoint ', ''));
      console.log('EMPTY LISTS>>', ver, JSON.stringify(empty));
      assert.ok(oldRead.actions.length >= 5 && oldRead.audits.length >= 1 && oldRead.reviews.length >= 3, 'a full tenant');
      const T = old.T; await old.close();

      // 1 + 2. Open and walk the screens.
      const mark = T.writes.length, deletes = []; const real = T.route; T.route = (m, u, b) => { if (m === 'DELETE') deletes.push(u); return real(m, u, b); };
      const robot = await openRobotWindows(browser, nowBuild, { count: 2, tenant: T });
      const [a, b] = robot.pages;
      await robot.open(a); await robot.ready(a); await closeModal(a);
      for (const v of ['reviews', 'actions', 'audits', 'dashboard', 'risks', 'controls']) { await a.evaluate((v) => { try { window.App.go(v); } catch (e) { /* a view named otherwise */ } }, v); await closeModal(a); await a.waitForTimeout(250); }
      await a.waitForTimeout(1800);
      assert.deepEqual(deletes, [], 'nothing deleted');
      const openedAll = diffTenant(before, tenant(T));
      /* The audit-readiness tracker (Settings row auditRadar) is rewritten whenever the Dashboard is viewed: it only keeps the day each audit gap was first seen and how many were put right. Not a client record. */
      const radarId = Object.keys(before['Checkpoint Settings']).find((id) => before['Checkpoint Settings'][id].SettingKey === 'auditRadar');
      const opened = openedAll.filter((x) => !/^Checkpoint AuditLog\//.test(x) && x !== 'Checkpoint Settings/' + radarId + '.SettingValue');
      assert.deepEqual(opened.filter((x) => !/^Checkpoint Controls\/\d+\.MapsTo$/.test(x)), [], 'only Related controls texts changed: ' + opened.join(' | '));
      assert.ok(opened.length <= 2, 'at most the two declared texts: ' + opened.join(' | '));
      assert.deepEqual(T.problems, []);
      const readNow = await reads(a);
      sameReading(oldRead, readNow, 'this build reads every register as ' + ver + ' did');
      const afterOpen = tenant(T), actionsBefore = Object.keys(afterOpen['Checkpoint Actions']).length;

      // 3. Two windows at once, each with one failure.
      await robot.open(b); await robot.ready(b); await closeModal(b);
      const actId = robot.list('Actions').id, audId = robot.list('Audits').id;
      let failReviewAction = true, failAuditLink = true; const real2 = T.route;
      T.route = (m, u, bod) => {
        if (failReviewAction && m === 'POST' && u.includes('/lists/' + actId + '/items') && bod && bod.fields && /Second/.test(bod.fields.Title || '')) { failReviewAction = false; const e = new Error('503'); e.status = 503; throw e; }
        if (failAuditLink && m === 'PATCH' && u.includes('/lists/' + audId + '/items/')) { failAuditLink = false; const e = new Error('503'); e.status = 503; throw e; }
        return real2(m, u, bod);
      };
      const line = 'AUD-001#clause|4.1';
      const auditP = b.evaluate((l) => window.App.setAuditResult(l, 'Minor'), line);
      /* The person confirms the finding before the other window saves its review: a dialog the test only gave 1.5 seconds could be answered later, in the middle of the other window's saves, and the two would collide on one action number (the app then says so and retries; the test should not depend on that timing). */
      assert.equal(await answerWhenAsked(b, 'Raise finding', auditP), true, 'the finding dialog opened and was answered');
      await holdReview(a, ['First thing', 'Second thing']);
      await Promise.race([auditP, pause(9000)]);
      await until(() => Object.values(tenant(T)['Checkpoint Reviews']).length === 4, 12000);
      // Retry what failed: the review's waiting action (twice, to prove no copies), and the audit line.
      /* The person comes back to the page (window A has not seen the finding the other window raised), then chooses "Add them now". */
      await robot.open(a); await robot.ready(a); await closeModal(a);
      await a.evaluate(() => window.App.mrRetryActions('MR-004'));
      await a.evaluate(() => window.App.mrRetryActions('MR-004'));
      const auditP2 = b.evaluate((l) => window.App.setAuditResult(l, 'Minor'), line);
      await answerWhenAsked(b, 'Raise finding', auditP2);
      await Promise.race([auditP2, pause(9000)]);
      await a.waitForTimeout(1500);
      const done = tenant(T);
      const acts = Object.values(done['Checkpoint Actions']);
      const added = acts.filter((x) => !Object.values(afterOpen['Checkpoint Actions']).some((o) => o.RefId === x.RefId));
      assert.equal(acts.length - actionsBefore, 3, 'exactly three actions added: ' + added.map((x) => x.Title).join(' | '));
      assert.equal(added.filter((x) => /^First thing/.test(x.Title)).length, 1);
      assert.equal(added.filter((x) => /^Second thing/.test(x.Title)).length, 1, 'the failed one was added once, not twice');
      assert.equal(added.filter((x) => /^Clause 4\.1:/.test(x.Title)).length, 1, 'the finding was raised once');
      assert.equal(new Set(acts.map((x) => x.RefId)).size, acts.length, 'every action reference is unique');
      const changedAfter = diffTenant(afterOpen, done).filter((x) => !x.endsWith('appeared') && !/^Checkpoint (AuditLog|Activity|Settings|Calendar|Alerts)\//.test(x));
      const allowed = changedAfter.filter((x) => !/^Checkpoint Clauses\/\d+\.(Status|EvidenceUrl)$/.test(x) && !/^Checkpoint Audits\/\d+\.(Results|Status|FindingRefs)$/.test(x));
      assert.deepEqual(allowed, [], 'no other existing row changed: ' + JSON.stringify(allowed));
      const rec = JSON.parse(Object.values(done['Checkpoint Reviews']).find((r) => r.RefId === 'MR-004').Record);
      assert.equal(rec.actionsPending, undefined, 'nothing left waiting');
      const res = JSON.parse(Object.values(done['Checkpoint Audits']).find((r) => r.RefId === 'AUD-001').Results);
      assert.ok(res['clause|4.1'] && res['clause|4.1'].ref, 'the audit line points at the finding');
      assert.deepEqual(T.problems, []);
      assert.deepEqual(deletes, []);
      const newRead = await reads(a);
      await robot.close();

      // 4. Going back.
      const closed = tenant(T);
      const back = await openRobotWindows(browser, oldBase[ver], { count: 1, tenant: T });
      const m2 = T.writes.length;
      await back.open(back.pages[0]); await back.ready(back.pages[0]); await back.pages[0].waitForTimeout(1200);
      const backRead = await reads(back.pages[0]);
      sameReading(backRead, newRead, ver + ' reads every register the same as this build');
      assert.deepEqual(diffTenant(closed, tenant(T)), [], 'opening it in ' + ver + ' changes nothing');
      assert.deepEqual(T.writes.slice(m2).filter((w) => /Reviews|Actions|Audits/.test(w.list || '')), []);
      await back.close();
    });
  });
}
