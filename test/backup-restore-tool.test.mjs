// The Checkpoint restore tool (public/checkpoint-restore/), 26 Dec 2026.
// Matt's rule: no client data may ever be deleted or lost, above all the Actions register.
// So this test does what a bad day does to a real tenant, then restores:
//   1. A full fake tenant is built by an older build (1.281.1, MineGuard's) and by this build.
//   2. "Back up now" makes a backup file, with the app's own button.
//   3. Records are deleted in SharePoint, one is changed, a newer one is added, a control loses its status.
//   4. The tool compares, puts back what is missing, and the test checks, field by field, that every
//      row it put back is the row that was deleted, that nothing else changed, and that nothing was deleted.
//   5. A ticked record gets the backup's values back; one not ticked is left alone; a second run finds nothing to do.
// Plus the pure logic (zip reading, what counts as missing or different) with no browser.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { deflateRawSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows, seedFromDemo } from './helpers/robot-user.mjs';

const require = createRequire(import.meta.url);
const R = require('../public/checkpoint-restore/restore-lib.js');
const L = require('../public/checkpoint/lib.js');

const backupZip = (extra) => L.buildZip(L.buildBackupFiles(Object.assign({
  created: '2026-12-20', source: 'manual', appVersion: '1.310.3', client: 'Contoso',
  registers: { risks: [{ id: 'R-1', title: 'Lost laptop', L: 3, I: 4 }], actions: [{ id: 'ACT-001', title: 'Encrypt laptops', status: 'Open', owner: 'Sam' }, { id: 'ACT-002', title: 'Review access', status: 'Open' }], controls: [{ id: 'A.5.1', fw: 'iso27001', st: 'Implemented', own: 'Sam' }] },
  settings: { onboardedDate: '2026-01-01', riskAppetite: '10', apiKey: 'secret', entitlementFile: 'signed' }, evidence: [], csvs: []
}, extra || {})));

describe('the restore logic', () => {
  test('reads a stored zip (how Checkpoint writes one) and a compressed zip (after a re-zip)', async () => {
    const files = await R.readZip(backupZip());
    assert.ok(files['checkpoint-backup.json'] && files['README.txt']);
    // Re-zip the same files, deflated, as Windows or a Mac would.
    const entries = [];
    for (const [name, data] of Object.entries(files)) entries.push({ name, data, comp: deflateRawSync(Buffer.from(data)) });
    const enc = new TextEncoder(); const chunks = []; const central = []; let off = 0;
    const le = (n, w) => { const b = Buffer.alloc(w); b.writeUIntLE(n, 0, w); return b; };
    for (const e of entries) {
      const nm = Buffer.from(enc.encode(e.name));
      const head = Buffer.concat([le(0x04034b50, 4), le(20, 2), le(0, 2), le(8, 2), le(0, 2), le(0, 2), le(0, 4), le(e.comp.length, 4), le(e.data.length, 4), le(nm.length, 2), le(0, 2), nm]);
      central.push(Buffer.concat([le(0x02014b50, 4), le(20, 2), le(20, 2), le(0, 2), le(8, 2), le(0, 2), le(0, 2), le(0, 4), le(e.comp.length, 4), le(e.data.length, 4), le(nm.length, 2), le(0, 2), le(0, 2), le(0, 2), le(0, 2), le(0, 4), le(off, 4), nm]));
      chunks.push(head, e.comp); off += head.length + e.comp.length;
    }
    const cd = Buffer.concat(central);
    const zip = Buffer.concat([...chunks, cd, le(0x06054b50, 4), le(0, 2), le(0, 2), le(entries.length, 2), le(entries.length, 2), le(cd.length, 4), le(off, 4), le(0, 2)]);
    const back = await R.readZip(new Uint8Array(zip), async (raw) => new Uint8Array((await import('node:zlib')).inflateRawSync(Buffer.from(raw))));
    assert.deepEqual(Object.keys(back).sort(), Object.keys(files).sort());
    assert.equal(R.parseBackup(back).created, '2026-12-20');
    await assert.rejects(() => R.readZip(new Uint8Array(zip)), /cannot read/);
  });

  test('refuses what is not a backup, and a format it does not know', async () => {
    await assert.rejects(() => R.readZip(new Uint8Array([1, 2, 3, 4])), /not a zip/);
    assert.throws(() => R.parseBackup({ 'a.txt': new Uint8Array() }), /not a Checkpoint backup/);
    const enc = (o) => ({ 'checkpoint-backup.json': new TextEncoder().encode(JSON.stringify(o)) });
    assert.throws(() => R.parseBackup(enc({ format: 'something-else' })), /not in the Checkpoint backup format/);
    assert.throws(() => R.parseBackup(enc({ format: 'checkpoint-backup', formatVersion: 2, registers: {} })), /format 2/);
  });

  test('missing, different, the same and newer are told apart; blank is blank; newer columns are not differences', async () => {
    const b = R.parseBackup(await R.readZip(backupZip()));
    const live = {
      risks: [], actions: [{ id: 'ACT-001', title: 'Encrypt laptops', status: 'Closed', owner: 'Sam', evidenceUrl: 'https://x' }, { id: 'ACT-002', title: 'Review access', status: 'Open', owner: '' }, { id: 'ACT-900', title: 'Made after' }],
      controls: [{ id: 'A.5.1', fw: 'iso27001', st: 'Implemented', own: 'Sam' }], settings: { onboardedDate: '2026-01-01', riskAppetite: '20' }
    };
    const p = R.planRestore(b, live);
    const act = p.registers.find((r) => r.key === 'actions');
    assert.deepEqual(act.different.map((d) => [d.id, d.fields]), [['ACT-001', ['status']]], 'ACT-002 has a blank owner in both, ACT-001 gained an evidence link the backup never held');
    assert.equal(act.same, 1); assert.equal(act.newer, 1); assert.deepEqual(act.missing, []);
    assert.deepEqual(p.registers.find((r) => r.key === 'risks').missing.map((r) => r.id), ['R-1']);
    assert.equal(p.registers.find((r) => r.key === 'controls').same, 1);
    assert.deepEqual(p.settings.different, ['riskAppetite']);
    assert.deepEqual(p.settings.missing, [], 'the secret and the licence file never come back');
    assert.deepEqual(R.valuesToPutBack(act.different[0]), { status: 'Open' });
  });

  test('a control or clause row that is gone is reported, never invented by this tool', async () => {
    const b = R.parseBackup(await R.readZip(backupZip()));
    const p = R.planRestore(b, { controls: [], settings: {} });
    const c = p.registers.find((r) => r.key === 'controls');
    assert.equal(c.missing.length, 0); assert.equal(c.notPutBack.length, 1);
  });

  test('a control\'s full title and the app\'s memory-only fields are not differences (167 false ones on the first real run)', () => {
    const b = { registers: { controls: [{ id: 'DISP-ISM-0041', fw: 'dispirap', t: 'A long title that SharePoint cuts at 255 characters', st: 'Not started', app: false, just: 'withdrawn', withdrawnIsm: true }, { id: 'A.5.1', fw: 'iso27001', t: 'Policies', st: 'Implemented' }] }, settings: {} };
    const live = { controls: [{ id: 'DISP-ISM-0041', fw: 'dispirap', t: 'A long title that SharePoint cuts at 2…', st: 'Not started', app: true, just: '' }, { id: 'A.5.1', fw: 'iso27001', t: 'Policies', st: 'In progress' }], settings: {} };
    const c = R.planRestore(b, live).registers.find((r) => r.key === 'controls');
    assert.deepEqual(c.different.map((d) => [d.id, d.fields]), [['iso27001|A.5.1', ['st']]]);
    assert.equal(c.same, 1);
  });

  test('numbers kept as text, and blank against false, are not differences', () => {
    assert.deepEqual(R.differingFields({ a: 3, b: '', c: false, d: [], e: { x: '' } }, { a: '3', b: null, d: undefined }), []);
    assert.deepEqual(R.differingFields({ a: 3, c: true }, { a: 4 }), ['a', 'c']);
  });
});

// ---------------------------------------------------------------- in a browser, on a fake tenant
let chromium = null, skipReason = null, browser = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
const servers = [], dirs = [];
async function serve(dir) { const s = await startStaticServer(dir); servers.push(s); return s.baseUrl; }
if (!skipReason) {
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
const nowBuild = skipReason ? null : await serve();
const OLD = { '1.281.1': 'ac87ab1a' };
const oldBase = {};
if (!skipReason) {
  for (const [ver, ref] of Object.entries(OLD)) {
    try {
      const dir = mkdtempSync(join(tmpdir(), 'cp-restore-' + ver + '-')); dirs.push(dir);
      execFileSync('sh', ['-c', 'git archive ' + ref + ' public | tar -x -C ' + dir], { stdio: 'pipe' });
      oldBase[ver] = await serve(join(dir, 'public'));
    } catch (e) { oldBase[ver] = null; }
  }
}
after(async () => { if (browser) await browser.close(); servers.forEach((s) => s.server.close()); dirs.forEach((d) => rmSync(d, { recursive: true, force: true })); });

const clone = (x) => JSON.parse(JSON.stringify(x));
const SKIP_LISTS = new Set(['Checkpoint AuditLog', 'Checkpoint Activity']);
/* Every row of every list, keyed by the row's own number (RefId, or Code and Framework), without SharePoint's row id. */
function rows(T) {
  const out = {};
  for (const l of Object.values(T.lists)) {
    if (SKIP_LISTS.has(l.name)) continue;
    out[l.name] = {};
    for (const it of Object.values(l.items)) {
      const f = clone(it.fields); delete f.id;
      const key = f.RefId || (f.Code ? f.Framework + '|' + f.Code : f.SettingKey || f.Title || it.id);
      out[l.name][key] = f;
    }
  }
  return out;
}
function listRows(T, name) { return Object.values(Object.values(T.lists).find((l) => l.name === name).items); }
function dropRows(T, name, pick) {
  const l = Object.values(T.lists).find((x) => x.name === name); const gone = [];
  for (const it of Object.values(l.items)) if (pick(it.fields)) { gone.push(it.fields.RefId || it.fields.Code); delete l.items[it.id]; }
  return gone;
}
const watchDeletes = (T) => { const seen = { deletes: [], real: T.route }; T.route = (m, u, b) => { if (m === 'DELETE') seen.deletes.push(u); return seen.real(m, u, b); }; return seen; };

/* A tenant as a build leaves it, with a backup made by that build's own "Back up now". */
async function buildClient(base, ctxOpts) {
  const robot = await openRobotWindows(browser, base, { count: 1 });
  const [a] = robot.pages;
  await a.context().setDefaultTimeout(30000);
  await robot.open(a); await robot.ready(a);
  await seedFromDemo(a);
  await a.evaluate(async () => {
    const SP = window.SpStore, D = await window.__demoStore.load();
    for (const [key, fn] of [['aiSystems', 'addAiSystem'], ['reviews', 'addReview'], ['calendar', 'addCalendarItem'], ['answers', 'addAnswer']]) {
      for (const x of (D[key] || []).slice(0, 4)) { const c = JSON.parse(JSON.stringify(x)); delete c._sp; try { await SP[fn](c); } catch (e) { /* a register this build lacks */ } }
    }
    const act = SP && (await SP.load()).actions[0];
    if (act) { act.evidenceUrl = 'https://contoso.sharepoint.com/evidence/1'; act.correction = 'Patch applied'; act.rootCause = 'Missed update'; await SP.updateAction(act); }
    await SP.addActionUpdate({ id: 'AU-901', action: act ? act.id : 'ACT-001', date: '2026-12-02', note: 'Started', evidenceUrl: 'https://contoso.sharepoint.com/n1', status: 'In progress', author: 'Alex' });
    await SP.addActionUpdate({ id: 'AU-902', action: act ? act.id : 'ACT-001', date: '2026-12-03', note: 'Done', evidenceUrl: '', status: 'Closed', author: 'Sam' });
    await SP.addTrainingAssignments([['alex@contoso.com', 'Alex Smith'], ['sam@contoso.com', 'Sam Okafor']].map(([upn, name], i) => ({ id: 'TRN-90' + i, campaign: 'CAMP-1', courseId: 'your-part-security', courseTitle: 'Your part in security', courseVersion: '1', upn, userName: name, assigned: '2026-12-01', due: '2027-01-15', status: 'Assigned', source: 'campaign', note: '' })));
    const S = await SP.load();
    const t = S.training.find((x) => x.id === 'TRN-900'); t.status = 'Completed'; t.completed = '2026-12-05'; t.score = '5/5'; t.attempts = 1; t.method = 'quiz'; t.quizLog = '[{"q":1,"ok":true}]'; await SP.updateTrainingRecord(t);
    await SP.addAttestations([['alex@contoso.com', 'Alex Smith'], ['sam@contoso.com', 'Sam Okafor']].map(([upn, name], i) => ({ id: 'ATT-90' + i, campaign: 'ATT-C1', docName: 'Acceptable use policy', docVersion: '1.0', docUrl: '', upn, userName: name, assigned: '2026-12-01', status: 'Assigned', note: '' })));
    await SP.setSetting('riskAppetite', '12');
  });
  // The app reads everything again, as it does when a person opens it, so its backup holds what was saved.
  await robot.open(a); await robot.ready(a);
  const dl = a.waitForEvent('download');
  await a.evaluate(() => window.App.backupNow());
  const file = readFileSync(await (await dl).path());
  return { robot, T: robot.T, file };
}

async function openTool(T, ver) {
  const robot = await openRobotWindows(browser, nowBuild, { count: 1, tenant: T });
  const [p] = robot.pages;
  const errors = []; p.on('pageerror', (e) => errors.push(String(e)));
  p.context().on('page', () => {});
  await p.goto(nowBuild + '/checkpoint-restore/index.html', { waitUntil: 'networkidle' });
  await p.evaluate(() => window.CheckpointRestore.ready);
  return { robot, p, errors };
}

const builds = [['this build', () => nowBuild], ['1.281.1 (MineGuard\'s)', () => oldBase['1.281.1']]];
for (const [label, baseOf] of builds) {
  describe('a tenant built by ' + label, { skip: skipReason || false }, () => {
    test('what was deleted comes back exactly; nothing else changes; a changed value comes back only when ticked; a second run does nothing', async (t) => {
      if (!baseOf()) return t.skip('git cannot find the older build here');
      const client = await buildClient(baseOf());
      const { T, file } = client;
      await client.robot.close();
      const all0 = rows(T);
      const total0 = Object.values(all0).reduce((n, l) => n + Object.keys(l).length, 0);
      assert.ok(total0 > 100, 'a full tenant was built: ' + total0 + ' rows');

      // A bad day: records deleted in SharePoint, one changed, one made after the backup, a control loses its status.
      const firsts = {}; const first = (n) => (firsts[n] = firsts[n] || listRows(T, n)[0].fields.RefId);
      ['Checkpoint Risks', 'Checkpoint Incidents', 'Checkpoint Vendors'].forEach(first);
      const gone = {
        Actions: dropRows(T, 'Checkpoint Actions', (f) => /^ACT-00[12]$/.test(f.RefId || '')),
        Risks: dropRows(T, 'Checkpoint Risks', (f) => f.RefId === first('Checkpoint Risks')),
        Incidents: dropRows(T, 'Checkpoint Incidents', (f) => f.RefId === first('Checkpoint Incidents')),
        Training: dropRows(T, 'Checkpoint Training', (f) => f.RefId === 'TRN-900'),
        ActionUpdates: dropRows(T, 'Checkpoint ActionUpdates', (f) => f.RefId === 'AU-901'),
        Vendors: dropRows(T, 'Checkpoint Vendors', (f) => f.RefId === first('Checkpoint Vendors')),
        Answers: dropRows(T, 'Checkpoint Answers', () => true)
      };
      Object.keys(gone).forEach((k) => assert.ok(gone[k].length, 'something was deleted from ' + k));
      const changedAct = listRows(T, 'Checkpoint Actions').find((i) => i.fields.RefId && i.fields.Status !== 'Closed' && i.fields.Status !== 'Cancelled');
      const changedId = changedAct.fields.RefId, wasStatus = changedAct.fields.Status;
      changedAct.fields.Status = 'Closed';
      const untouchedAct = listRows(T, 'Checkpoint Actions').find((i) => i.fields.RefId && i.fields.RefId !== changedId && i.fields.Status !== 'Closed');
      const untouchedId = untouchedAct && untouchedAct.fields.RefId;
      if (untouchedAct) untouchedAct.fields.Owner = 'Someone new';
      const ctl = listRows(T, 'Checkpoint Controls').find((i) => i.fields.Status && i.fields.Status !== 'Not started');
      const ctlKey = ctl.fields.Framework + '|' + ctl.fields.Code, ctlWas = ctl.fields.Status;
      Object.values(T.lists).find((l) => l.name === 'Checkpoint Controls').items[ctl.id] && delete Object.values(T.lists).find((l) => l.name === 'Checkpoint Controls').items[ctl.id];
      const actList = Object.values(T.lists).find((l) => l.name === 'Checkpoint Actions');
      actList.items['9001'] = { id: '9001', createdDateTime: new Date().toISOString(), fields: { id: '9001', Title: 'Made after the backup', RefId: 'ACT-9001', Status: 'Open', Priority: 'High', Owner: 'Pat' } };
      T.saveVersion(actList.items['9001']);

      const damaged = rows(T);
      const del = watchDeletes(T);
      const tool = await openTool(T);
      const { p } = tool;
      await p.evaluate((arr) => window.CheckpointRestore.loadBackup(new Uint8Array(arr), 'backup.zip'), Array.from(file));
      const mark0 = T.writes.length;
      const plan = await p.evaluate(async () => { const pl = await window.CheckpointRestore.compare(); return pl.registers.map((r) => ({ key: r.key, missing: r.missing.map((m) => m.id), different: r.different.map((d) => ({ id: d.id, fields: d.fields })), newer: r.newer })); });
      const reg = (k) => plan.find((r) => r.key === k);
      // Reading may add Checkpoint's own rows (the control row it re-makes) and columns, but never touches a record.
      const readWrites = T.writes.slice(mark0).filter((w) => w.list !== 'Checkpoint Controls');
      assert.deepEqual(readWrites.map((w) => w.list + ' ' + w.method), [], 'comparing wrote only the control row Checkpoint makes itself on opening');
      assert.deepEqual(reg('actions').missing.sort(), gone.Actions.sort());
      assert.deepEqual(reg('risks').missing, gone.Risks);
      assert.deepEqual(reg('incidents').missing, gone.Incidents);
      assert.deepEqual(reg('training').missing, ['TRN-900']);
      assert.deepEqual(reg('actionUpdates').missing, ['AU-901']);
      assert.deepEqual(reg('vendors').missing, gone.Vendors);
      assert.deepEqual(reg('answers').missing.sort(), gone.Answers.sort());
      assert.equal(reg('actions').newer, 1, 'the record made after the backup is noted, not touched');
      const diffIds = reg('actions').different.map((d) => d.id).sort();
      assert.ok(diffIds.includes(changedId) && (!untouchedId || diffIds.includes(untouchedId)), 'changed records are listed as different: ' + diffIds);
      assert.ok(reg('controls').different.some((d) => d.id === ctlKey), 'the control that lost its status is listed as different');

      // Put back the missing records.
      const out = await p.evaluate(() => window.CheckpointRestore.putBackMissing());
      assert.deepEqual(out.failed, []);
      assert.equal(out.stillMissing, 0, 'the check afterwards finds nothing missing');
      assert.ok(out.snapshot && /^checkpoint-before-restore-/.test(out.snapshot), 'a copy of how things stood was downloaded first');
      const after1 = rows(T);
      // every deleted record is back, field for field
      for (const [list, keys] of [['Checkpoint Actions', gone.Actions], ['Checkpoint Risks', gone.Risks], ['Checkpoint Incidents', gone.Incidents], ['Checkpoint Training', gone.Training], ['Checkpoint ActionUpdates', gone.ActionUpdates], ['Checkpoint Vendors', gone.Vendors], ['Checkpoint Answers', gone.Answers]]) {
        for (const k of keys) {
          const was = all0[list][k], now = after1[list][k];
          assert.ok(now, list + ' ' + k + ' is back');
          for (const f of new Set(Object.keys(was).concat(Object.keys(now)))) {
            const nz = (v) => (v === undefined || v === null || v === false ? '' : v); // never set, blank and false are the same to Checkpoint
            const a = nz(was[f]), b = nz(now[f]);
            assert.deepEqual(b, a, list + ' ' + k + '.' + f);
          }
        }
      }
      // nothing else changed: every other row is as it was after the bad day (the record made after, the changed ones, all of it)
      for (const list of Object.keys(damaged)) for (const k of Object.keys(damaged[list])) {
        if (list === 'Checkpoint Controls') continue;
        assert.deepEqual(after1[list][k], damaged[list][k], list + ' ' + k + ' was left alone');
      }
      assert.ok(after1['Checkpoint Actions']['ACT-9001'], 'the record made after the backup is still there');
      assert.deepEqual(del.deletes, [], 'nothing was deleted');
      assert.deepEqual(T.problems, [], 'no write named a column that does not exist');
      assert.ok(Object.values(T.lists).find((l) => l.name === 'Checkpoint AuditLog') && listRows(T, 'Checkpoint AuditLog').some((i) => i.fields.Action === 'Restored from backup'), 'the restore is in the activity log');

      // Values: only what is ticked comes back.
      const regsNow = await p.evaluate(() => window.CheckpointRestore.state.plan.registers.map((r) => ({ key: r.key, different: r.different.map((d) => d.id) })));
      const di = regsNow.find((r) => r.key === 'actions').different.indexOf(changedId);
      assert.ok(di >= 0, 'the changed action is still listed after the first restore');
      const ci = regsNow.find((r) => r.key === 'controls').different.indexOf(ctlKey);
      assert.ok(ci >= 0);
      await p.evaluate(([a, c]) => { window.CheckpointRestore.tick('actions', a); window.CheckpointRestore.tick('controls', c); }, [di, ci]);
      const out2 = await p.evaluate(() => window.CheckpointRestore.putBackTicked());
      assert.deepEqual(out2.failed, []);
      assert.equal(out2.changed, 2);
      const after2 = rows(T);
      assert.equal(after2['Checkpoint Actions'][changedId].Status, wasStatus, 'the ticked action has its status back');
      assert.equal(after2['Checkpoint Controls'][ctlKey].Status, ctlWas, 'the ticked control has its status back');
      if (untouchedId) assert.equal(after2['Checkpoint Actions'][untouchedId].Owner, 'Someone new', 'a record not ticked is left alone');
      assert.deepEqual(del.deletes, []);

      // A second run finds nothing missing and writes nothing to a record.
      await p.evaluate(() => window.CheckpointRestore.compare());
      const again = await p.evaluate(() => window.CheckpointRestore.state.plan.registers.map((r) => r.missing.length).reduce((a, b) => a + b, 0));
      assert.equal(again, 0);
      assert.deepEqual(tool.errors, []);
      await tool.robot.close();
    });
  });
}

describe('when things go wrong during a restore', { skip: skipReason || false }, () => {
  test('refused saves are reported and stop it after three, nothing else is touched, and running it again finishes the job', async () => {
    const { robot, T, file } = await buildClient(nowBuild);
    await robot.close();
    const gone = dropRows(T, 'Checkpoint Actions', (f) => /^ACT-00[1-5]$/.test(f.RefId || ''));
    assert.ok(gone.length >= 4);
    const damaged = rows(T), count = () => listRows(T, 'Checkpoint Actions').length, n0 = count();
    const del = watchDeletes(T);
    let refuse = true; const realRoute = T.route;
    T.route = (m, u, b) => { if (refuse && m === 'POST' && /\/items$/.test(u.split('?')[0]) && b && b.fields && b.fields.RefId && /^ACT-/.test(b.fields.RefId)) { const e = new Error('Graph 403'); e.status = 403; throw e; } return realRoute(m, u, b); };
    const tool = await openTool(T);
    const { p } = tool;
    await p.evaluate((arr) => window.CheckpointRestore.loadBackup(new Uint8Array(arr), 'backup.zip'), Array.from(file));
    await p.evaluate(() => window.CheckpointRestore.compare());
    const out = await p.evaluate(() => window.CheckpointRestore.putBackMissing());
    assert.equal(out.failed.length, 3, 'three refused, then it stops');
    assert.ok(out.stopped);
    assert.equal(count(), n0, 'nothing was half-saved');
    assert.ok(out.stillMissing >= gone.length, 'and it still says they are missing');
    assert.deepEqual(rows(T)['Checkpoint Actions'], damaged['Checkpoint Actions']);
    // The block lifts. While it runs, another window puts one of them back first.
    refuse = false;
    await p.evaluate(() => window.CheckpointRestore.compare());
    const other = Object.values(T.lists).find((l) => l.name === 'Checkpoint Actions');
    other.items['7001'] = { id: '7001', createdDateTime: new Date().toISOString(), fields: { id: '7001', Title: 'Put back by someone else', RefId: gone[0], Status: 'Open' } };
    T.saveVersion(other.items['7001']);
    // This window still believes the first one is missing.
    await p.evaluate((id) => { const s = window.CheckpointRestore.state; const r = s.plan.registers.find((x) => x.key === 'actions'); if (!r.missing.some((m) => m.id === id)) { const rec = s.backup.registers.actions.find((m) => m.id === id); r.missing.unshift(rec); } }, gone[0]);
    const out2 = await p.evaluate(() => window.CheckpointRestore.putBackMissing());
    assert.deepEqual(out2.failed, []);
    assert.equal(out2.already, 1, 'the one someone else put back first is not saved twice');
    const have = listRows(T, 'Checkpoint Actions').filter((i) => i.fields.RefId === gone[0]);
    assert.equal(have.length, 1, 'no duplicate');
    assert.equal(have[0].fields.Title, 'Put back by someone else', 'and theirs is not overwritten');
    for (const id of gone.slice(1)) assert.equal(listRows(T, 'Checkpoint Actions').filter((i) => i.fields.RefId === id).length, 1, id + ' is back, once');
    assert.deepEqual(del.deletes, []);
    assert.deepEqual(T.problems, []);
    assert.deepEqual(tool.errors, []);
    await tool.robot.close();
  });

  test('a file that is not a backup is refused plainly and nothing is written', async () => {
    const { robot, T, file } = await buildClient(nowBuild);
    await robot.close();
    const tool = await openTool(T);
    const { p } = tool;
    const mark = T.writes.length;
    const err = await p.evaluate(async () => { try { await window.CheckpointRestore.loadBackup(new Uint8Array([80, 75, 3, 4, 1, 2, 3]), 'x.zip'); return ''; } catch (e) { return e.message; } });
    assert.match(err, /not a zip|damaged/);
    const err2 = await p.evaluate(async (arr) => { try { await window.CheckpointRestore.loadBackup(new Uint8Array(arr.slice(0, 40)), 'cut.zip'); return ''; } catch (e) { return e.message; } }, Array.from(file));
    assert.ok(err2);
    assert.deepEqual(T.writes.slice(mark), []);
    await tool.robot.close();
  });
});
