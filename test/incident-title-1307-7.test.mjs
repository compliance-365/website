// Incident titles (1.307.7): the title a person types is saved, and the
// titles lost by earlier builds are shown again from the audit log without
// writing anything on open.
//
// Until 1.307.7 the store wrote the incident's ID into SharePoint's Title
// column, so after a reload every incident was listed by its ID. The typed
// title survives only in the "Incident logged" audit line. These tests run
// the whole app against a fake SharePoint (test/helpers/robot-user.mjs) and
// compare every field of every incident as SharePoint holds it:
//   1. Pure rules for reading a title back from the audit log (never guess).
//   2. A title typed in this build comes back after a reload.
//   3. Upgrade: a tenant written by live 1.281.1 and by 1.307.5 is opened in
//      this build. Nothing is written by opening it, the titles come back,
//      every other field reads the same, one save writes the title and says
//      so in the audit log, and nothing else changes.
//   4. A refused save, and two windows.
//   5. Going back: the older build reads what this build saved.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import CheckpointLib from '../public/checkpoint/lib.js';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows, seedFromDemo } from './helpers/robot-user.mjs';

describe('incidentTitlesFromAudit: reads a title back only when it is certain', () => {
  const log = (id, after, action) => ({ action: action || 'Incident logged', targetType: 'Incident', targetId: id, after });
  const inc = (id, title) => ({ id, title: title === undefined ? id : title });
  test('one "Incident logged" line for an incident whose title is its ID', () => {
    assert.deepEqual(CheckpointLib.incidentTitlesFromAudit([inc('INC-0001')], [log('INC-0001', 'Phishing email')]), { 'INC-0001': 'Phishing email' });
  });
  test('an empty stored title is treated like the ID', () => {
    assert.deepEqual(CheckpointLib.incidentTitlesFromAudit([inc('INC-0001', '')], [log('INC-0001', 'Phishing email')]), { 'INC-0001': 'Phishing email' });
  });
  test('an incident that already has its own title is left alone', () => {
    assert.deepEqual(CheckpointLib.incidentTitlesFromAudit([inc('INC-0001', 'Saved title')], [log('INC-0001', 'Phishing email')]), {});
  });
  test('no audit line: nothing', () => {
    assert.deepEqual(CheckpointLib.incidentTitlesFromAudit([inc('INC-0001')], []), {});
    assert.deepEqual(CheckpointLib.incidentTitlesFromAudit([inc('INC-0001')], null), {});
  });
  test('two lines with different titles (an ID used twice): nothing', () => {
    assert.deepEqual(CheckpointLib.incidentTitlesFromAudit([inc('INC-0001')], [log('INC-0001', 'First'), log('INC-0001', 'Second')]), {});
  });
  test('two identical lines: the title', () => {
    assert.deepEqual(CheckpointLib.incidentTitlesFromAudit([inc('INC-0001')], [log('INC-0001', 'Same'), log('INC-0001', 'Same')]), { 'INC-0001': 'Same' });
  });
  test('two incident rows with one ID: nothing for either', () => {
    assert.deepEqual(CheckpointLib.incidentTitlesFromAudit([inc('INC-0001'), inc('INC-0001')], [log('INC-0001', 'Phishing email')]), {});
  });
  test('other audit lines, other record types and other IDs are ignored', () => {
    const lines = [log('INC-0001', 'Closed it', 'Incident closed'), { action: 'Incident logged', targetType: 'Risk', targetId: 'INC-0001', after: 'Wrong type' }, log('INC-0002', 'Other incident'), log('INC-0001', '   ')];
    assert.deepEqual(CheckpointLib.incidentTitlesFromAudit([inc('INC-0001')], lines), {});
  });
  test('a line whose text is just the ID gives nothing; a long title is cut to what SharePoint holds', () => {
    assert.deepEqual(CheckpointLib.incidentTitlesFromAudit([inc('INC-0001')], [log('INC-0001', 'INC-0001')]), {});
    const long = 'x'.repeat(400);
    assert.equal(CheckpointLib.incidentTitlesFromAudit([inc('INC-0001')], [log('INC-0001', long)])['INC-0001'].length, 255);
  });
  test('it does not change what it is given', () => {
    const incs = [inc('INC-0001')], lines = [log('INC-0001', 'Phishing email')];
    const a = JSON.stringify([incs, lines]);
    CheckpointLib.incidentTitlesFromAudit(incs, lines);
    assert.equal(JSON.stringify([incs, lines]), a);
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
/* Older builds, from git: live 1.281.1 and the last build before this fix. */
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
after(async () => {
  if (browser) await browser.close();
  servers.forEach((s) => s.server.close());
  dirs.forEach((d) => rmSync(d, { recursive: true, force: true }));
});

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
      if (JSON.stringify(before[id][k]) !== JSON.stringify(after[id][k])) out.push(id + '.' + k + ': ' + JSON.stringify(before[id][k]) + ' -> ' + JSON.stringify(after[id][k]));
    }
  }
  return out;
}
const loadedIncidents = (page) => page.evaluate(async () => (await window.SpStore.load()).incidents.map((n) => { const c = JSON.parse(JSON.stringify(n)); delete c._sp; delete c.titleFromHistory; return c; }));
const watchDeletes = (T) => { const seen = { deletes: [], real: T.route }; T.route = (m, u, b) => { if (m === 'DELETE') seen.deletes.push(u); return seen.real(m, u, b); }; return seen; };

/* Incidents as a person logs them on the Incident register screen. */
const TYPED = [
  { title: 'Phishing email led to a stolen password', severity: 'High', privacy: '', description: 'Finance user entered their password.' },
  { title: 'Quotes "quoted", it\'s <b>bold</b> & é — dash', severity: 'Medium', privacy: 'yes', description: 'Odd characters.' },
  { title: 'T'.repeat(255), severity: 'Low', privacy: '', description: 'The longest title SharePoint can hold.' }
];
async function logIncident(page, t) {
  await page.evaluate(async (t) => {
    window.App.go('incidents');
    document.getElementById('naIncTitle').value = t.title;
    document.getElementById('naIncSeverity').value = t.severity;
    document.getElementById('naIncPrivacy').value = t.privacy;
    document.getElementById('naIncDescription').value = t.description;
    document.getElementById('naIncReportedBy').value = 'Test person';
    await window.App.addIncident();
  }, t);
}
async function buildClient(ver) {
  const robot = await openRobotWindows(browser, oldBase[ver], { count: 1 });
  const [a] = robot.pages;
  await robot.open(a); await robot.ready(a);
  await seedFromDemo(a); // demo incidents INC-0001..4 have no "Incident logged" audit line
  for (const t of TYPED) { await logIncident(a, t); await until(() => false, 150); }
  await until(() => robot.items('Incidents').length >= 4 + TYPED.length);
  // An ID used twice, and an ID on two rows: the cases that must not be guessed.
  await a.evaluate(async () => {
    const base = { category: 'Security', severity: 'Low', detected: '2026-11-01', occurred: '2026-11-01', reportedBy: 'x', discoveredVia: 'Other', description: '', affectedSystems: '', status: 'Open', containmentActions: '', rootCause: '', lessonsLearned: '', actionRefs: [], evidenceUrl: '', isPrivacyBreach: false, assessmentDueDate: '', assessmentNote: '', assessmentComplete: false, notifiedRegulator: false, notifiedRegulatorDate: '', notifiedIndividuals: false, notifiedIndividualsDate: '', closedDate: '' };
    const e = (id, after) => ({ actor: 'x', actorId: '', action: 'Incident logged', targetType: 'Incident', targetId: id, before: '', after, entryDateTime: new Date().toISOString() });
    await window.SpStore.addIncident(Object.assign({ id: 'INC-0777', title: 'INC-0777' }, base));
    await window.SpStore.appendAudit(e('INC-0777', 'First thing that used this ID'));
    await window.SpStore.appendAudit(e('INC-0777', 'Second thing that used this ID'));
    await window.SpStore.addIncident(Object.assign({ id: 'INC-0888', title: 'INC-0888' }, base));
    await window.SpStore.appendAudit(e('INC-0888', 'Only one audit line for two rows'));
  });
  // The store refuses to save an ID twice, so the second row is put into the fake SharePoint the way an old duplicate-ID bug left it.
  const L = robot.list('Incidents'); const first = Object.values(L.items).find((i) => i.fields.RefId === 'INC-0888');
  const dup = { id: '9888', createdDateTime: '2026-11-02T00:00:00Z', fields: Object.assign({}, first.fields, { id: '9888' }) };
  L.items['9888'] = dup; robot.T.saveVersion(dup);
  return robot;
}
const idOf = (robot, title) => { const r = robot.items('AuditLog').find((e) => e.Action === 'Incident logged' && e.After === title); return r && r.TargetId; };

describe('Incident titles: a title typed in this build comes back after a reload', { skip: skipReason || false }, () => {
  test('every typed title is saved to SharePoint and read back, and the register shows it', async () => {
    const robot = await openRobotWindows(browser, nowBuild, { count: 2 });
    const [a, b] = robot.pages;
    await robot.open(a); await robot.ready(a);
    for (const t of TYPED) await logIncident(a, t);
    await until(() => robot.items('Incidents').length === TYPED.length);
    const saved = rows(robot);
    assert.deepEqual(Object.values(saved).map((r) => r.Title).sort(), TYPED.map((t) => t.title).sort(), 'SharePoint holds the typed titles');
    await robot.open(b); await robot.ready(b);
    const loaded = await loadedIncidents(b);
    assert.deepEqual(loaded.map((n) => n.title).sort(), TYPED.map((t) => t.title).sort(), 'a second window reads them');
    await b.evaluate(() => window.App.go('incidents'));
    const shown = await b.locator('#incidentRows tr td:nth-child(2)').allInnerTexts();
    assert.ok(TYPED.every((t) => shown.includes(t.title)), 'the register lists the titles: ' + JSON.stringify(shown).slice(0, 200));
    assert.equal(robot.items('AuditLog').filter((e) => e.Action === 'Incident title saved').length, 0, 'no repair entry for a title that was never lost');
    assert.deepEqual(a._errors, []);
    await robot.close();
  });
});

for (const ver of Object.keys(OLD)) {
  describe('Incident titles: a tenant built on ' + ver + ' opens in this build', { skip: skipReason || false }, () => {
    test('nothing is written on open, the titles come back, one save writes the title and nothing else, and the old build reads it', async (t) => {
      if (!oldBase[ver]) return t.skip('git cannot find ' + OLD[ver] + ' here');
      const old = await buildClient(ver);
      const before = { inc: rows(old), log: rows(old, 'AuditLog') };
      const oldRead = await loadedIncidents(old.pages[0]);
      assert.ok(oldRead.every((n) => n.title === n.id), ver + ' lost every title: ' + JSON.stringify(oldRead.map((n) => n.title)));
      const T = old.T;
      await old.close();
      const del = watchDeletes(T);
      const mark = T.writes.length;
      const robot = await openRobotWindows(browser, nowBuild, { count: 1, tenant: T });
      const [a] = robot.pages;
      await robot.open(a); await robot.ready(a); await closeModal(a);
      await until(() => false, 1500);
      assert.deepEqual(T.writes.slice(mark).filter((w) => /Incidents|AuditLog/.test(w.list)), [], 'opening wrote to SharePoint');
      assert.deepEqual(del.deletes, []);
      assert.deepEqual(diffRows(before.inc, rows(robot)), [], 'every incident field is unchanged in SharePoint');
      assert.deepEqual(diffRows(before.log, rows(robot, 'AuditLog')), [], 'the audit log is unchanged');
      // What the screen reads.
      const nowRead = await loadedIncidents(a);
      assert.equal(nowRead.length, oldRead.length);
      const byId = (list) => list.reduce((o, n, i) => { (o[n.id] = o[n.id] || []).push(n); return o; }, {});
      const o = byId(oldRead), n = byId(nowRead);
      for (const id of Object.keys(o)) {
        /* 1.308.1 adds containedDate and 1.308.3 supplierRef, empty on every incident logged before it; it is not one of the fields this test is about. */
        const same = (v) => { const c = Object.assign({}, v, { title: '' }); if (c.containedDate === '') delete c.containedDate; if (c.supplierRef === '') delete c.supplierRef; return c; };
        o[id].forEach((x, i) => assert.deepEqual(same(n[id][i]), same(x), id + ': every field but the title reads the same as ' + ver));
      }
      for (const tt of TYPED) { const id = idOf(robot, tt.title); assert.equal(n[id][0].title, tt.title.slice(0, 255), id + ' shows the title typed'); }
      for (const id of ['INC-0001', 'INC-0002', 'INC-0003', 'INC-0004']) assert.equal(n[id][0].title, id, id + ' has no audit line: the ID is shown, nothing guessed');
      assert.equal(n['INC-0777'][0].title, 'INC-0777', 'an ID used twice is not guessed');
      assert.equal(n['INC-0888'][0].title, 'INC-0888', 'two rows with one ID are not guessed');
      assert.equal(n['INC-0888'][1].title, 'INC-0888');
      // The screen lists them.
      await a.evaluate(() => window.App.go('incidents'));
      const shown = await a.locator('#incidentRows tr td:nth-child(2)').allInnerTexts();
      assert.ok(TYPED.every((tt) => shown.includes(tt.title)), 'the register shows the typed titles');
      // One real change: close the first typed incident.
      const target = idOf(robot, TYPED[0].title);
      const snap = rows(robot); const logBefore = robot.items('AuditLog').length; const m2 = T.writes.length;
      await a.evaluate((id) => { window.App.closeIncident(id); }, target);
      // 1.308.1: a High incident closed with no root cause or lessons asks first.
      await a.locator('#modalBox.open').waitFor();
      await a.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Close anyway' }).click();
      await until(() => rows(robot)[target].Status === 'Closed');
      await until(() => robot.items('AuditLog').some((e) => e.Action === 'Incident title saved'));
      /* closeIncident writes "Incident closed" after the save and after the title line, so wait for it too. */
      await until(() => robot.items('AuditLog').some((e) => e.Action === 'Incident closed' && e.TargetId === target));
      const d = diffRows(snap, rows(robot));
      assert.deepEqual(d.map((x) => x.split(':')[0]).sort(), [target + '.ClosedDate', target + '.Status', target + '.Title'].sort(), 'only this incident changed, only these fields: ' + d.join(' | '));
      assert.equal(rows(robot)[target].Title, TYPED[0].title, 'the title is now saved');
      const sent = T.writes.slice(m2).filter((w) => w.list.endsWith('Incidents'));
      assert.equal(sent.length, 1, 'one write to the register');
      const lines = robot.items('AuditLog').slice(logBefore).map((e) => e.Action + '|' + e.TargetId);
      assert.deepEqual(lines.sort(), ['Incident closed|' + target, 'Incident title saved|' + target].sort(), 'the audit log says what was written: ' + lines.join(', '));
      assert.deepEqual(del.deletes, []);
      assert.deepEqual(a._errors, []);
      // Going back: the old build reads what this build saved, and opening writes nothing.
      const mid = rows(robot); const midRead = await loadedIncidents(a);
      await robot.close();
      const back = await openRobotWindows(browser, oldBase[ver], { count: 1, tenant: T });
      const m3 = T.writes.length;
      await back.open(back.pages[0]); await back.ready(back.pages[0]);
      const backRead = await loadedIncidents(back.pages[0]);
      assert.deepEqual(T.writes.slice(m3).filter((w) => /Incidents/.test(w.list)), [], ver + ' wrote to the register just by opening');
      assert.deepEqual(diffRows(mid, rows(back)), []);
      const wasShown = (list) => list.map((x) => x.id + ':' + x.severity + ':' + x.status + ':' + x.description).sort();
      assert.deepEqual(wasShown(backRead), wasShown(midRead), ver + ' reads every incident as this build does');
      assert.equal(backRead.find((x) => x.id === target).title, TYPED[0].title, ver + ' now shows the title that was saved');
      await back.close();
    });
  });
}

describe('Incident titles: a refused save and two windows', { skip: skipReason || false }, () => {
  test('a refused save leaves SharePoint and the audit log untouched, and the title is still shown; the retry then writes it', async (t) => {
    if (!oldBase['1.281.1']) return t.skip('git cannot find the old build');
    const old = await buildClient('1.281.1');
    const T = old.T; await old.close();
    const robot = await openRobotWindows(browser, nowBuild, { count: 1, tenant: T });
    const [a] = robot.pages;
    await robot.open(a); await robot.ready(a); await closeModal(a);
    const target = idOf(robot, TYPED[0].title);
    const before = { inc: rows(robot), log: rows(robot, 'AuditLog') };
    const real = T.route; const id = robot.list('Incidents').id; let hits = 0;
    T.route = (m, u, b) => { if ((m === 'PATCH' || m === 'POST') && u.includes('/lists/' + id + '/items')) { hits++; const e = new Error('503'); e.status = 503; throw e; } return real(m, u, b); };
    const outcome = await a.evaluate(async (id) => {
      const S = await window.SpStore.load(); const x = S.incidents.find((i) => i.id === id);
      x.rootCause = 'Typed while offline';
      try { await window.SpStore.updateIncident(x); return { ok: true, title: x.title, flag: !!x.titleFromHistory }; } catch (e) { return { ok: false, title: x.title, flag: !!x.titleFromHistory, status: e && e.status }; }
    }, target);
    assert.ok(hits > 0 && outcome.ok === false, 'the save was refused and the page was told');
    assert.equal(outcome.title, TYPED[0].title, 'the title is still shown');
    assert.equal(outcome.flag, true, 'the repair is still pending, so the retry writes it');
    assert.deepEqual(diffRows(before.inc, rows(robot)), [], 'nothing reached the register');
    assert.deepEqual(diffRows(before.log, rows(robot, 'AuditLog')), [], 'no "Incident title saved" line for a title that was not saved');
    T.route = real;
    const retry = await a.evaluate(async (id) => {
      const S = await window.SpStore.load(); const x = S.incidents.find((i) => i.id === id); x.rootCause = 'Typed after reconnecting';
      await window.SpStore.updateIncident(x); return !x.titleFromHistory;
    }, target);
    assert.ok(retry);
    assert.equal(rows(robot)[target].Title, TYPED[0].title);
    assert.equal(rows(robot)[target].RootCause, 'Typed after reconnecting');
    assert.equal(robot.items('AuditLog').filter((e) => e.Action === 'Incident title saved' && e.TargetId === target).length, 1);
    await robot.close();
  });

  test('two windows that both still show the ID save the same incident: nothing is lost, the title is the same', async (t) => {
    if (!oldBase['1.281.1']) return t.skip('git cannot find the old build');
    const old = await buildClient('1.281.1');
    const T = old.T; await old.close();
    const robot = await openRobotWindows(browser, nowBuild, { count: 2, tenant: T });
    const [a, b] = robot.pages;
    await robot.open(a); await robot.ready(a); await closeModal(a);
    await robot.open(b); await robot.ready(b); await closeModal(b);
    const target = idOf(robot, TYPED[0].title);
    const save = (page, field, value) => page.evaluate(async ([id, field, value]) => {
      const S = await window.SpStore.load(); const x = S.incidents.find((i) => i.id === id); x[field] = value;
      try { await window.SpStore.updateIncident(x); return 'saved'; } catch (e) { return 'refused: ' + (e && e.message || e); }
    }, [target, field, value]);
    // Both windows load before either saves, as two open tabs would.
    const loadBoth = await Promise.all([a, b].map((p) => p.evaluate(async () => { window.__held = await window.SpStore.load(); return true; })));
    assert.deepEqual(loadBoth, [true, true]);
    const saveHeld = (page, field, value) => page.evaluate(async ([id, field, value]) => {
      const x = window.__held.incidents.find((i) => i.id === id); x[field] = value;
      try { await window.SpStore.updateIncident(x); return 'saved'; } catch (e) { return 'refused: ' + (e && e.message || e); }
    }, [target, field, value]);
    assert.equal(await saveHeld(a, 'rootCause', 'Window A root cause'), 'saved');
    const r = await saveHeld(b, 'lessonsLearned', 'Window B lessons');
    assert.equal(r, 'saved', 'a different field from the stale window is not refused: ' + r);
    const row = rows(robot)[target];
    assert.equal(row.Title, TYPED[0].title);
    assert.equal(row.RootCause, 'Window A root cause');
    assert.equal(row.LessonsLearned, 'Window B lessons');
    // The same field from the stale window is still refused.
    const clash = await saveHeld(b, 'rootCause', 'Window B overwrites');
    assert.match(clash, /refused/);
    assert.equal(rows(robot)[target].RootCause, 'Window A root cause');
    assert.deepEqual(a._errors, []); assert.deepEqual(b._errors, []);
    await robot.close();
  });
});
