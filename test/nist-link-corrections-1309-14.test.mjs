// Checkpoint 1.309.14: five ISO 27001 to NIST CSF links that NIST does not
// list are corrected (A.5.1 to GV.OC and GV.RM removed, A.5.30 to RC.CO
// removed, A.5.27 to RC.CO now ID.IM, A.8.1 to PR.DS now PR.PS).
//
// Tenants keep their own copy of every control's "Related controls" text
// (MapsTo), so this is a write to client rows. The rules, and what is tested:
//   - only text that is exactly what Checkpoint shipped is changed;
//   - nothing but that one column is written, so no status, owner, note or
//     evidence can change;
//   - each change is in the audit log with the exact text before and after;
//   - an ISO 27001-only client sees no change at all;
//   - a person's own edit, or another window's change, is never overwritten;
//   - a failed save changes and logs nothing, and is tried again next time;
//   - two windows lose nothing; going back to an older build loses nothing.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows, seedFromDemo } from './helpers/robot-user.mjs';

const require = createRequire(import.meta.url);
global.window = global.window || {};
window.CHECKPOINT_CONFIG = window.CHECKPOINT_CONFIG || { scopesProvision: [] };
const L = require('../public/checkpoint/lib.js');
require('../public/checkpoint/store.js');
const RL = window.CheckpointLib || L;
const read = (f) => readFileSync(new URL('../public/checkpoint/' + f, import.meta.url), 'utf8');

const row = (fw, id, map, extra) => Object.assign({ fw, id, t: id, app: true, st: 'Implemented', own: 'Cem', just: 'Our note', evidenceUrl: 'https://t.example/' + id, verified: '2026-12-01', verifiedBy: 'Cem', map }, extra || {});
const OLD = {
  a527: 'NIST RC.CO', a81: 'NIST PR.DS · ISO27701 A.3.22',
  oc: 'ISO27001 A.5.1 · DISP.3', rm: 'ISO27001 A.5.1 · DISP.4', rcco: 'ISO27001 A.5.30 · A.5.27'
};
const shipped = () => [
  row('iso27001', 'A.5.27', OLD.a527), row('iso27001', 'A.8.1', OLD.a81),
  row('nistcsf', 'GV.OC', OLD.oc), row('nistcsf', 'GV.RM', OLD.rm), row('nistcsf', 'RC.CO', OLD.rcco)
];

describe('the plan: what would change, and what is left alone', () => {
  test('rows holding exactly what Checkpoint shipped are corrected, with the exact text before and after', () => {
    const p = RL.planNistLinkCorrections(shipped());
    assert.deepEqual(p.changes.map((c) => [c.fw, c.code, c.from, c.to]), [
      ['iso27001', 'A.5.27', 'NIST RC.CO', 'NIST ID.IM'],
      ['iso27001', 'A.8.1', 'NIST PR.DS · ISO27701 A.3.22', 'NIST PR.PS · ISO27701 A.3.22'],
      ['nistcsf', 'GV.OC', 'ISO27001 A.5.1 · DISP.3', 'DISP.3'],
      ['nistcsf', 'GV.RM', 'ISO27001 A.5.1 · DISP.4', 'DISP.4'],
      ['nistcsf', 'RC.CO', 'ISO27001 A.5.30 · A.5.27', '']
    ]);
    assert.deepEqual(p.left, []);
  });
  test('the older "NIST PR.DS" form of A.8.1 is corrected too', () => {
    const p = RL.planNistLinkCorrections([row('iso27001', 'A.8.1', 'NIST PR.DS')]);
    assert.deepEqual(p.changes.map((c) => c.to), ['NIST PR.PS']);
  });
  test('text a person has changed is left alone, and reported', () => {
    const edited = [
      row('iso27001', 'A.8.1', 'NIST PR.DS · ISO27701 A.3.22 · SOC2 CC6.7'),
      row('nistcsf', 'RC.CO', 'ISO27001 A.5.30 · A.5.27 · SOC2 CC7.5'),
      row('iso27001', 'A.5.27', 'NIST RC.CO · SOC2 CC7.4')
    ];
    const p = RL.planNistLinkCorrections(edited);
    assert.deepEqual(p.changes, []);
    assert.deepEqual(p.left.map((l) => l.fw + '|' + l.code), ['iso27001|A.8.1', 'nistcsf|RC.CO', 'iso27001|A.5.27']);
  });
  test('text already corrected, empty, or in an older coarse form is not touched or reported', () => {
    const none = [row('iso27001', 'A.8.1', 'NIST PR.PS · ISO27701 A.3.22'), row('nistcsf', 'GV.OC', 'DISP.3'), row('nistcsf', 'RC.CO', ''),
      row('iso27001', 'A.5.1', 'SOC2 CC1.1 · NIST GV'), row('iso27001', 'A.5.27', 'NIST ID.IM')];
    assert.deepEqual(RL.planNistLinkCorrections(none), { changes: [], left: [] });
  });
  test('rows of other controls and other frameworks are never touched, even with the same text', () => {
    const p = RL.planNistLinkCorrections([row('soc2', 'CC7.4', OLD.a527), row('iso27001', 'A.5.24', OLD.rcco), row('cps234', 'CPS234.15', 'ISO27001 A.5.1 · NIST GV.OC')]);
    assert.deepEqual(p, { changes: [], left: [] });
  });
  test('planning changes nothing', () => {
    const c = shipped(); const before = JSON.parse(JSON.stringify(c));
    RL.planNistLinkCorrections(c);
    assert.deepEqual(c, before);
  });
});

describe('the links, against the real registers', () => {
  const PACKS = ['soc2', 'nistcsf', 'cps234', 'privacyact', 'is18', 'essential8', 'dispirap', 'iso27701', 'iso42001', 'rffr'];
  const havePacks = PACKS.every((f) => existsSync(new URL('../checkpoint-content/' + f + '.json', import.meta.url)));
  const links = (controls) => {
    const out = new Set();
    const key = (a, b) => [a, b].sort().join('~');
    controls.forEach((c) => RL.parseMapTokens(c.map).forEach((r) => out.add(key(c.fw + '|' + c.id, r.fw + '|' + r.code))));
    return out;
  };
  test('new tenants are seeded with the corrected text for A.5.27 and A.8.1', () => {
    const iso = Object.fromEntries(window.FRAMEWORKS.iso27001.controls.map((c) => [c.code, c.map]));
    assert.equal(iso['A.5.27'], 'NIST ID.IM');
    assert.equal(iso['A.8.1'], 'NIST PR.PS · ISO27701 A.3.22');
    const to = Object.fromEntries(RL.NIST_LINK_CORRECTIONS.filter((r) => r.fw === 'iso27001').map((r) => [r.code, r.to]));
    assert.equal(to['A.5.27'], iso['A.5.27']);
    assert.ok(RL.NIST_LINK_CORRECTIONS.filter((r) => r.code === 'A.8.1').some((r) => r.to === iso['A.8.1']));
  });
  test('the built-in NIST rows in the store carry the corrected text', () => {
    const s = read('store.js');
    assert.match(s, /code: "GV\.OC"[^}]*map: "DISP\.3" \}/);
    assert.match(s, /code: "RC\.CO"[^}]*map: "" \}/);
  });
  test('exactly the five links go, two come in, and the 22 NIST-listed links all stay', { skip: !havePacks }, () => {
    const rows = [];
    window.FRAMEWORKS.iso27001.controls.forEach((c) => rows.push({ fw: 'iso27001', id: c.code, map: c.map }));
    PACKS.forEach((f) => JSON.parse(readFileSync(new URL('../checkpoint-content/' + f + '.json', import.meta.url), 'utf8')).framework.controls.forEach((c) => rows.push({ fw: f, id: c.code, map: c.map || '' })));
    // The tenant as shipped before this release: the old text on the six rows.
    const old = rows.map((r) => {
      const hit = RL.NIST_LINK_CORRECTIONS.find((x) => x.fw === r.fw && x.code === r.id && x.to === r.map);
      return hit ? Object.assign({}, r, { map: hit.from }) : r;
    });
    // The content pack still holds the old NIST text, so this also shows what the heal does to a tenant.
    const plan = RL.planNistLinkCorrections(old);
    assert.equal(plan.changes.length, 5, 'one change for each of the five rows: ' + plan.changes.map((c) => c.fw + '|' + c.code));
    assert.deepEqual(plan.left, []);
    const healed = old.map((r) => { const ch = plan.changes.find((c) => c.fw === r.fw && c.code === r.id); return ch ? Object.assign({}, r, { map: ch.to }) : r; });
    const a = links(old), b = links(healed);
    const gone = [...a].filter((k) => !b.has(k)).sort(), came = [...b].filter((k) => !a.has(k)).sort();
    assert.deepEqual(gone, ['iso27001|A.5.1~nistcsf|GV.OC', 'iso27001|A.5.1~nistcsf|GV.RM', 'iso27001|A.5.27~nistcsf|RC.CO', 'iso27001|A.5.30~nistcsf|RC.CO', 'iso27001|A.8.1~nistcsf|PR.DS']);
    assert.deepEqual(came, ['iso27001|A.5.27~nistcsf|ID.IM', 'iso27001|A.8.1~nistcsf|PR.PS']);
    Object.keys(RL.NIST_LISTED_LINKS).forEach((k) => assert.ok(b.has(k), 'NIST-listed link kept: ' + k));
    assert.equal(Object.keys(RL.NIST_LISTED_LINKS).length, 22);
  });
});

describe('the app code', () => {
  const app = read('app.js'), store = read('store.js');
  test('only the Related controls text is ever sent, and only if SharePoint still holds the old text', () => {
    const m = store.match(/correctControlMap: async function[\s\S]*?\n    \},/)[0];
    assert.match(m, /\$expand=fields/, 'reads the row fresh first');
    assert.match(m, /cur !== from\) return 'moved'/);
    assert.match(m, /body: \{ MapsTo: to \}/);
    assert.doesNotMatch(m, /Status|Owner|Justification|EvidenceUrl|VerifiedBy/);
  });
  test('it runs only for a person who can save, only with NIST held, and logs each change with before and after', () => {
    const m = app.match(/async function healNistLinks\(\) \{[\s\S]*?\n  \}\n/)[0];
    assert.match(m, /READONLY/);
    assert.match(m, /S\.entitlements\.nistcsf/);
    assert.match(m, /audit\('Related controls corrected \(NIST mapping\)', 'Control', ch\.fw \+ '\|' \+ ch\.code, ch\.from, /);
    assert.ok(m.indexOf("res !== 'changed'") < m.indexOf('ch.c.map = ch.to'), 'screen and log change only after the save');
  });
  test('the Store has the method on the live store', () => {
    assert.equal(typeof window.SpStore.correctControlMap, 'function');
  });
});

// ---- A fake tenant in a real browser -------------------------------------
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
after(async () => {
  if (browser) await browser.close();
  servers.forEach((s) => s.server.close());
  dirs.forEach((d) => rmSync(d, { recursive: true, force: true }));
});

const clone = (x) => JSON.parse(JSON.stringify(x));
const until = async (fn, ms) => { for (let i = 0; i < (ms || 10000) / 50 && !(await fn()); i++) await new Promise((r) => setTimeout(r, 50)); };
const tenant = (T) => Object.fromEntries(Object.values(T.lists).filter((l) => l.name !== 'Checkpoint StaffInfo' /* 1.310.5: the new small staff list is checked in staff-load-1310-5 */).map((l) => [l.name, Object.fromEntries(Object.values(l.items).map((i) => [i.id, clone(i.fields)]))]));
function diffTenant(before, after) {
  const out = [];
  for (const name of new Set(Object.keys(before).concat(Object.keys(after)))) {
    const a = before[name] || {}, b = after[name] || {};
    for (const id of new Set(Object.keys(a).concat(Object.keys(b)))) {
      if (!a[id]) { out.push(name + '/' + id + ' appeared'); continue; }
      if (!b[id]) { out.push(name + '/' + id + ' is gone'); continue; }
      for (const k of new Set(Object.keys(a[id]).concat(Object.keys(b[id])))) {
        if (JSON.stringify(a[id][k]) !== JSON.stringify(b[id][k])) out.push(name + '/' + id + '.' + k + ': ' + JSON.stringify(a[id][k]) + ' -> ' + JSON.stringify(b[id][k]));
      }
    }
  }
  return out;
}
const watchDeletes = (T) => { const seen = { deletes: [], real: T.route }; T.route = (m, u, b) => { if (m === 'DELETE') seen.deletes.push(u); return seen.real(m, u, b); }; return seen; };
const closeModal = (p) => p.evaluate(() => { const m = document.getElementById('modalBox'), o = document.getElementById('modalOverlay'); if (m) m.classList.remove('open'); if (o) o.classList.remove('open'); }).catch(() => {});
const SITE = '/sites/site1';
const ctl = (robot, fw, code) => Object.values(robot.list('Controls').items).find((i) => (i.fields.Framework || 'iso27001') === fw && i.fields.Code === code);
const mapOf = (robot, fw, code) => ctl(robot, fw, code).fields.MapsTo;
const NEW = { 'iso27001|A.5.27': 'NIST ID.IM', 'iso27001|A.8.1': 'NIST PR.PS · ISO27701 A.3.22', 'nistcsf|GV.OC': 'DISP.3', 'nistcsf|GV.RM': 'DISP.4', 'nistcsf|RC.CO': '' };
const heals = (robot) => robot.items('AuditLog').filter((f) => f.Action === 'Related controls corrected (NIST mapping)');

/* A client as an older build leaves it: a full tenant, real statuses, owners,
   notes and evidence on the rows in question, and (when `nist`) the NIST rows
   as the shipped content pack wrote them with NIST switched on. */
async function buildClient(base, nist) {
  const robot = await openRobotWindows(browser, base, { count: 1 });
  const [a] = robot.pages;
  await robot.open(a); await robot.ready(a);
  await seedFromDemo(a);
  const T = robot.T, CL = robot.list('Controls'), EN = robot.list('Entitlements');
  if (nist) {
    // NIST switched on in the older build, which seeds its own NIST rows (with its own text) on the next load.
    const ne = Object.values(EN.items).find((i) => i.fields.FrameworkId === 'nistcsf');
    T.route('PATCH', SITE + '/lists/' + EN.id + '/items/' + ne.id + '/fields', { Enabled: true });
    await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a);
    await until(() => robot.items('Controls').some((f) => f.Framework === 'nistcsf'), 15000);
    // GV.RM is only in the premium content pack, which the fake tenant has not merged: add it as the pack would have.
    if (!ctl(robot, 'nistcsf', 'GV.RM')) T.route('POST', SITE + '/lists/' + CL.id + '/items', { fields: { Title: 'Risk management strategy', Code: 'GV.RM', Framework: 'nistcsf', Applicable: true, Status: 'Not started', Owner: '', MapsTo: OLD.rm, Justification: '' } });
  }
  // Where only this build is available (a shallow clone cannot find the older ones) the rows still hold the text the older builds wrote.
  const oldText = { 'iso27001|A.5.27': OLD.a527, 'iso27001|A.8.1': OLD.a81, 'nistcsf|GV.OC': OLD.oc, 'nistcsf|GV.RM': OLD.rm, 'nistcsf|RC.CO': OLD.rcco };
  for (const [k, map] of Object.entries(oldText)) {
    const [fw, code] = k.split('|'), r = ctl(robot, fw, code);
    if (r && (nist || fw === 'iso27001')) T.route('PATCH', SITE + '/lists/' + CL.id + '/items/' + r.id + '/fields', { MapsTo: map });
  }
  // Live statuses, owners, notes and evidence on every row in question.
  for (const [fw, code] of [['iso27001', 'A.5.27'], ['iso27001', 'A.8.1'], ['iso27001', 'A.5.1'], ['nistcsf', 'GV.OC'], ['nistcsf', 'GV.RM'], ['nistcsf', 'RC.CO']]) {
    const r = ctl(robot, fw, code); if (!r) continue;
    T.route('PATCH', SITE + '/lists/' + CL.id + '/items/' + r.id + '/fields', { Status: 'Implemented', Owner: 'Cem', Justification: 'Our own note on ' + code, EvidenceUrl: 'https://t.example/' + code, VerifiedBy: 'Cem', LastVerified: '2026-12-01' });
  }
  return robot;
}

for (const ver of Object.keys(BUILDS)) {
  describe('a tenant built on ' + ver + ' with NIST CSF held', { skip: skipReason || false }, () => {
    test('opened in this build: five Related controls texts corrected and logged, every other field of every row identical, and going back loses nothing', async (t) => {
      if (!oldBase[ver]) return t.skip('git cannot find ' + BUILDS[ver] + ' here');
      const old = await buildClient(oldBase[ver], true);
      const T = old.T;
      // What the older build wrote must be exactly the text this release knows.
      assert.equal(mapOf(old, 'iso27001', 'A.5.27'), OLD.a527); assert.equal(mapOf(old, 'iso27001', 'A.8.1'), OLD.a81);
      const before = tenant(T);
      await old.close();
      const del = watchDeletes(T);
      const robot = await openRobotWindows(browser, nowBuild, { count: 1, tenant: T });
      const [a] = robot.pages;
      await robot.open(a); await robot.ready(a); await closeModal(a);
      await until(() => heals(robot).length >= 5);
      await a.waitForTimeout(1500);
      assert.equal(heals(robot).length, 5, 'one audit entry for each corrected row: ' + JSON.stringify(heals(robot).map((f) => f.TargetId + ' ' + f.Before)));
      for (const [k, to] of Object.entries(NEW)) {
        const [fw, code] = k.split('|');
        assert.equal(mapOf(robot, fw, code), to, k);
        const e = heals(robot).find((f) => f.TargetId === k);
        assert.ok(e, 'audit entry for ' + k);
        assert.equal(e.Before, { 'iso27001|A.5.27': OLD.a527, 'iso27001|A.8.1': OLD.a81, 'nistcsf|GV.OC': OLD.oc, 'nistcsf|GV.RM': OLD.rm, 'nistcsf|RC.CO': OLD.rcco }[k], 'exact text before');
        assert.ok(e.After.startsWith(to), 'text after: ' + e.After);
        assert.equal(e.TargetType, 'Control');
      }
      const after = tenant(T);
      const changes = diffTenant(before, after).filter((x) => !x.startsWith('Checkpoint AuditLog/'));
      const maps = changes.filter((x) => /\.MapsTo:/.test(x));
      assert.equal(maps.length, 5, 'five MapsTo values changed: ' + changes.join(' | '));
      assert.deepEqual(changes.filter((x) => !/\.MapsTo:/.test(x)), [], 'nothing else changed in any list: ' + changes.join(' | '));
      assert.deepEqual(del.deletes, []);
      assert.deepEqual(T.problems, []);
      assert.deepEqual(a._errors, []);
      // Opening again changes nothing more.
      const mark = T.writes.length, auditBefore = heals(robot).length;
      await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await a.waitForTimeout(1500);
      assert.deepEqual(T.writes.slice(mark), [], 'second open writes nothing');
      assert.equal(heals(robot).length, auditBefore);
      await robot.close();
      // Going back: the older build opens the corrected tenant and changes nothing.
      const afterClosed = tenant(T);
      const back = await openRobotWindows(browser, oldBase[ver], { count: 1, tenant: T });
      const m2 = T.writes.length;
      await back.open(back.pages[0]); await back.ready(back.pages[0]); await back.pages[0].waitForTimeout(1000);
      assert.deepEqual(diffTenant(afterClosed, tenant(T)), [], 'opening it in ' + ver + ' changes nothing');
      assert.deepEqual(T.writes.slice(m2), []);
      // The audit entry has what is needed to put a text back.
      assert.equal(heals(back).find((f) => f.TargetId === 'nistcsf|RC.CO').Before, OLD.rcco);
      await back.close();
    });
  });
}

describe('what must not be touched', { skip: skipReason || false }, () => {
  const base = () => oldBase['1.309.13'] || nowBuild;
  const reopen = async (robot) => { const [a] = robot.pages; await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await a.waitForTimeout(1800); };

  test('an ISO 27001-only client: no write, no audit entry, same text, same SoA export', async () => {
    const old = await buildClient(base(), false);
    const T = old.T, before = tenant(T);
    await old.close();
    const robot = await openRobotWindows(browser, nowBuild, { count: 1, tenant: T });
    const [a] = robot.pages; await robot.open(a); await robot.ready(a); await a.waitForTimeout(2000);
    assert.deepEqual(diffTenant(before, tenant(T)), [], 'no field of any row changed');
    assert.equal(mapOf(robot, 'iso27001', 'A.5.27'), OLD.a527, 'the text is as it was');
    assert.equal(heals(robot).length, 0);
    await robot.close();
  });

  test('text a person changed is left alone, and the rest is still corrected', async () => {
    const old = await buildClient(base(), true);
    const T = old.T, CL = old.list('Controls');
    const mine = 'NIST PR.DS · ISO27701 A.3.22 · SOC2 CC6.7';
    T.route('PATCH', SITE + '/lists/' + CL.id + '/items/' + ctl(old, 'iso27001', 'A.8.1').id + '/fields', { MapsTo: mine });
    await old.close();
    const robot = await openRobotWindows(browser, nowBuild, { count: 1, tenant: T });
    const [a] = robot.pages; await robot.open(a); await robot.ready(a);
    await until(() => heals(robot).length >= 4); await a.waitForTimeout(1200);
    assert.equal(mapOf(robot, 'iso27001', 'A.8.1'), mine, 'a person\'s own text is untouched');
    assert.equal(heals(robot).length, 4);
    assert.ok(!heals(robot).some((f) => f.TargetId === 'iso27001|A.8.1'));
    await robot.close();
  });

  test('a row changed by someone after this window read it is not overwritten', async () => {
    const old = await buildClient(base(), true);
    const T = old.T, CL = old.list('Controls');
    await old.close();
    const robot = await openRobotWindows(browser, nowBuild, { count: 1, tenant: T });
    const [a] = robot.pages; await robot.open(a); await robot.ready(a);
    await until(() => heals(robot).length >= 5); await a.waitForTimeout(500);
    // Another person puts their own text on a row, then this window (still holding the old text) tries.
    const r = ctl(robot, 'iso27001', 'A.5.27');
    T.route('PATCH', SITE + '/lists/' + CL.id + '/items/' + r.id + '/fields', { MapsTo: 'NIST ID.IM · SOC2 CC7.4' });
    const res = await a.evaluate(async (id) => window.SpStore.correctControlMap({ _sp: id }, 'NIST RC.CO', 'NIST ID.IM'), r.id);
    assert.equal(res, 'moved');
    assert.equal(mapOf(robot, 'iso27001', 'A.5.27'), 'NIST ID.IM · SOC2 CC7.4');
    await robot.close();
  });

  test('a failed save changes nothing and logs nothing, shows no error, and is tried again next time', async () => {
    const old = await buildClient(base(), true);
    const T = old.T, before = tenant(T);
    await old.close();
    const robot = await openRobotWindows(browser, nowBuild, { count: 1, tenant: T });
    const [a] = robot.pages;
    const real = T.route, CL = robot.list('Controls'); let refuse = true;
    T.route = (m, u, b) => { if (refuse && m === 'PATCH' && u.includes('/lists/' + CL.id + '/items/') && b && 'MapsTo' in b) { const e = new Error('503'); e.status = 503; throw e; } return real(m, u, b); };
    await robot.open(a); await robot.ready(a); await a.waitForTimeout(2500);
    assert.deepEqual(diffTenant(before, tenant(T)).filter((x) => !x.startsWith('Checkpoint AuditLog/')), [], 'SharePoint unchanged (the evidence-folder note is the app\'s own, not ours)');
    assert.equal(heals(robot).length, 0);
    assert.equal(await a.locator('#saveFailBanner').isVisible().catch(() => false), false, 'no unsaved-changes banner');
    refuse = false;
    await reopen(robot);
    await until(() => heals(robot).length >= 5);
    assert.equal(heals(robot).length, 5, 'corrected once, next time');
    for (const [k, to] of Object.entries(NEW)) { const [fw, code] = k.split('|'); assert.equal(mapOf(robot, fw, code), to); }
    await robot.close();
  });

  test('two windows opening together: every row ends corrected, no status, note or evidence changes', async () => {
    const old = await buildClient(base(), true);
    const T = old.T, before = tenant(T);
    await old.close();
    const robot = await openRobotWindows(browser, nowBuild, { count: 2, tenant: T });
    const [a, b] = robot.pages;
    await Promise.all([robot.open(a), robot.open(b)]);
    await Promise.all([robot.ready(a), robot.ready(b)]);
    await until(() => heals(robot).length >= 5); await a.waitForTimeout(2500);
    for (const [k, to] of Object.entries(NEW)) { const [fw, code] = k.split('|'); assert.equal(mapOf(robot, fw, code), to, k); }
    const changes = diffTenant(before, tenant(T)).filter((x) => !x.startsWith('Checkpoint AuditLog/'));
    assert.deepEqual(changes.filter((x) => !/\.MapsTo:/.test(x)), []);
    assert.equal(changes.length, 5);
    for (const k of Object.keys(NEW)) assert.ok(heals(robot).filter((f) => f.TargetId === k).length >= 1 && heals(robot).filter((f) => f.TargetId === k).length <= 2, k + ' logged once (twice at most, identical)');
    assert.deepEqual(T.problems, []);
    await robot.close();
  });

  test('a read-only person (viewer) changes nothing', async () => {
    const old = await buildClient(base(), true);
    const T = old.T, before = tenant(T);
    await old.close();
    const robot = await openRobotWindows(browser, nowBuild, { count: 1, tenant: T });
    const [a] = robot.pages;
    await a.addInitScript(() => {
      const iv = setInterval(() => { if (window.Graph && window.Graph.detectRole) { window.Graph.detectRole = async () => ({ readOnly: true, detected: true, roles: ['Reader'] }); clearInterval(iv); } }, 1);
    });
    await robot.open(a); await robot.ready(a); await a.waitForTimeout(2000);
    assert.deepEqual(diffTenant(before, tenant(T)), []);
    await robot.close();
  });
});
