// Management review (1.309.14) against a tenant live clients have: built by Checkpoint 1.281.1 (what MineGuard
// runs) in a fake SharePoint, then opened by this build. Reviews and actions are the registers that matter:
//   1. Opening the tenant and walking the review screens writes nothing, deletes nothing, and no field of any
//      row in any list changes.
//   2. Older reviews read as incomplete (never as covered) and nothing about them is rewritten.
//   3. Holding a new review adds one review and its actions, changes no existing row, and a failed action save
//      leaves a retry that makes no copies.
//   4. Going back: 1.281.1 opens what this build left, reads every review and action exactly as this build
//      does, and changes nothing.
// Where git cannot find 1.281.1 (a shallow clone) the test skips.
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
const REF = 'ac87ab1a', VER = '1.281.1';
let oldBase = null;
if (!skipReason) {
  try {
    const dir = mkdtempSync(join(tmpdir(), 'cp-' + VER + '-')); dirs.push(dir);
    execFileSync('sh', ['-c', 'git archive ' + REF + ' public | tar -x -C ' + dir], { stdio: 'pipe' });
    oldBase = await serve(join(dir, 'public'));
  } catch (e) { oldBase = null; }
}
after(async () => { if (browser) await browser.close(); servers.forEach((s) => s.server.close()); dirs.forEach((d) => rmSync(d, { recursive: true, force: true })); });

const until = async (fn, ms) => { for (let i = 0; i < (ms || 8000) / 50 && !(await fn()); i++) await new Promise((r) => setTimeout(r, 50)); };
const clone = (x) => JSON.parse(JSON.stringify(x));
const closeModal = (p) => p.evaluate(() => { const m = document.getElementById('modalBox'), o = document.getElementById('modalOverlay'); if (m) m.classList.remove('open'); if (o) o.classList.remove('open'); });
const tenant = (T) => Object.fromEntries(Object.values(T.lists).filter((l) => l.name !== 'Checkpoint StaffInfo' /* 1.310.5: the new small staff list is checked in staff-load-1310-5 */).map((l) => [l.name, Object.fromEntries(Object.values(l.items).map((i) => [i.id, clone(i.fields)]))]));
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
const reads = (page) => page.evaluate(async () => {
  const S = await window.SpStore.load(), out = {};
  for (const k of ['reviews', 'actions']) out[k] = (S[k] || []).map((x) => { const c = JSON.parse(JSON.stringify(x)); delete c._sp; return c; });
  return out;
});
const INPUTS = JSON.stringify({ priorActions: 'Previous review MR-001. 8 actions open.', issues: 'No change.', interestedParties: '4 legal requirements.', performance: 'Posture 48/100.', feedback: '2 incidents.', riskStatus: '5 risks.', improvement: '2 opportunities.' });
const CONCL = { suitable: { answer: 'yes' }, adequate: { answer: 'yes' }, effective: { answer: 'yes' } };
/* A tenant as 1.281.1 leaves it: a free-text review, a structured-inputs review with no record, and a full one. */
async function buildClient() {
  const robot = await openRobotWindows(browser, oldBase, { count: 1 });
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

describe('a tenant built on ' + VER, { skip: skipReason || false }, () => {
  test('opening writes nothing; older reviews read as incomplete and are untouched; a new review adds rows only; going back changes nothing', async (t) => {
    if (!oldBase) return t.skip('git cannot find ' + REF + ' here');
    const old = await buildClient();
    const before = tenant(old.T);
    const oldRead = await reads(old.pages[0]);
    assert.equal(oldRead.reviews.length >= 3, true);
    assert.ok(oldRead.actions.length >= 5, 'actions are in the tenant');
    const T = old.T; await old.close();
    const mark = T.writes.length, deletes = [];
    const real = T.route; T.route = (m, u, b) => { if (m === 'DELETE') deletes.push(u); return real(m, u, b); };

    const robot = await openRobotWindows(browser, nowBuild, { count: 1, tenant: T });
    const [a] = robot.pages;
    await robot.open(a); await robot.ready(a); await closeModal(a);
    for (const v of ['reviews', 'actions', 'dashboard']) { await a.evaluate((v) => { try { window.App.go(v); } catch (e) { /* a view this build calls something else */ } }, v); await closeModal(a); await a.waitForTimeout(300); }
    for (const id of ['MR-001', 'MR-002', 'MR-003']) { await a.evaluate((id) => window.App.openReview(id), id); await a.waitForTimeout(150); }
    await a.evaluate(() => window.App.closeDrawer());
    await a.waitForTimeout(1200);
    /* 1.310.5: the first open also creates and fills the small Checkpoint StaffInfo list; nothing else may be written. */
    const opened = T.writes.slice(mark).filter((w) => w.list !== 'Checkpoint StaffInfo');
    assert.deepEqual(opened, [], 'opening wrote to SharePoint: ' + JSON.stringify(opened).slice(0, 300));
    assert.deepEqual(deletes, []);
    assert.deepEqual(diffTenant(before, tenant(T)), [], 'every field of every row is unchanged');
    assert.deepEqual(T.problems, []);
    // Statuses: free text and no-record reviews are incomplete; the full one is not.
    const states = await a.evaluate(async () => { const S = await window.SpStore.load(); return Object.fromEntries(S.reviews.map((r) => [r.id, window.CheckpointLib.mrReviewStatus(r, window.CheckpointLib.todayStr()).state])); });
    assert.equal(states['MR-001'], 'incomplete'); assert.equal(states['MR-002'], 'incomplete'); assert.equal(states['MR-003'], 'complete');
    const readNow = await reads(a);
    assert.deepEqual(readNow, oldRead, 'this build reads every review and action exactly as ' + VER + ' did');

    // Hold a new review with two actions, the second failing once.
    let failOnce = true, failing = true; const actId = robot.list('Actions').id, real2 = T.route;
    T.route = (m, u, b) => { if (failing && m === 'POST' && u.includes('/lists/' + actId + '/items') && b && b.fields && /Second/.test(b.fields.Title || '')) { const e = new Error('503'); e.status = 503; throw e; } return real2(m, u, b); };
    await holdReview(a, ['First thing', 'Second thing']);
    await until(() => Object.values(tenant(T)['Checkpoint Reviews']).length === 4);
    const mid = tenant(T);
    const midRec = Object.values(mid['Checkpoint Reviews']).find((r) => r.RefId === 'MR-004');
    assert.ok(midRec, 'the new review is MR-004');
    assert.equal(JSON.parse(midRec.Record).actionsPending.length, 1, 'one action is waiting to be added');
    failing = false;
    /* The person comes back to the page; the saved review says what is still to add. */
    await robot.open(a); await robot.ready(a); await closeModal(a);
    await a.evaluate(() => window.App.mrRetryActions('MR-004'));
    await a.evaluate(() => window.App.mrRetryActions('MR-004'));
    await until(() => { const r = Object.values(tenant(T)['Checkpoint Reviews']).find((x) => x.RefId === 'MR-004'); return r && JSON.parse(r.Record).actionsPending === undefined && Object.values(tenant(T)['Checkpoint Actions']).filter((x) => x.Title === 'Second thing').length === 1; });
    const after = tenant(T);
    const d = diffTenant(before, after).filter((x) => !/^Checkpoint (AuditLog|Activity|Settings|Calendar|Alerts)\//.test(x));
    /* Holding a review files it as evidence on clause 9.3 (status and link) in every build; nothing else may change. */
    const changed = d.filter((x) => !x.endsWith('appeared') && !/^Checkpoint Clauses\/118\.(Status|EvidenceUrl)$/.test(x));
    assert.deepEqual(changed, [], 'no existing row changed: ' + JSON.stringify(changed));
    const added = d.filter((x) => x.endsWith('appeared'));
    assert.equal(added.filter((x) => x.startsWith('Checkpoint Reviews/')).length, 1, 'one review added');
    assert.equal(added.filter((x) => x.startsWith('Checkpoint Actions/')).length, 2, 'two actions, once each');
    const finalRec = JSON.parse(Object.values(after['Checkpoint Reviews']).find((r) => r.RefId === 'MR-004').Record);
    assert.equal(finalRec.actionsPending, undefined);
    assert.equal(finalRec.actionIds.length, 2);
    const newRead = await reads(a);
    await until(() => false, 1200);
    await robot.close();
    const closed = tenant(T);

    // Going back to 1.281.1.
    const back = await openRobotWindows(browser, oldBase, { count: 1, tenant: T });
    const m2 = T.writes.length;
    await back.open(back.pages[0]); await back.ready(back.pages[0]);
    const backRead = await reads(back.pages[0]);
    const strip = (rows) => rows.map((r) => { const c = clone(r); return c; });
    for (const k of ['reviews', 'actions']) {
      assert.equal(backRead[k].length, newRead[k].length, k + ': same rows');
      backRead[k].forEach((row, i) => { const n = newRead[k][i]; for (const f of Object.keys(row)) assert.deepEqual(row[f], n[f], k + '[' + i + '].' + f + ' reads the same in ' + VER); });
    }
    assert.ok(strip(backRead.reviews).length === 4);
    assert.deepEqual(diffTenant(closed, tenant(T)), [], 'opening it in ' + VER + ' changes nothing');
    assert.deepEqual(T.writes.slice(m2).filter((w) => /Reviews|Actions/.test(w.list)), []);
    await back.close();
  });
});
