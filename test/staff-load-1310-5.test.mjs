// Checkpoint 1.310.5: a staff member can open Checkpoint with only the
// permissions the guide gives them.
//
// The guide tells a client to give staff Contribute on Attestations and
// Training and Read on Documents. Checkpoint read all thirty lists at start
// up and stopped on the first refusal, so a staff member with only those
// rights stayed on "Loading" forever (also in 1.281.1). Staff now load only
// Settings, Entitlements, Attestations and Training. Practitioners and
// Viewers load every register exactly as before.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows, seedFromDemo } from './helpers/robot-user.mjs';

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let srv = null, browser = null;
if (!skipReason) {
  srv = await startStaticServer();
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });

const ALLOWED = new Set(['Checkpoint Attestations', 'Checkpoint Training', 'Checkpoint Documents', 'Checkpoint Settings', 'Checkpoint Entitlements', 'Checkpoint StaffInfo']);

/* A seeded fake tenant, then a second window opened as staff. mode: 'refuse' = every other list answers 403;
   'hide' = SharePoint also leaves the other lists out of the site's list of lists. */
async function staffWindow(mode, restrictedRole) {
  const robot = await openRobotWindows(browser, srv.baseUrl, { count: 2 });
  const [seed, staff] = robot.pages;
  await robot.open(seed); await robot.ready(seed); await seedFromDemo(seed);
  await seed.waitForTimeout(3000); await seed.goto('about:blank');
  const T = robot.T, orig = T.route.bind(T);
  const reads = [];
  if (mode) T.route = (method, url, body) => {
    const m = /\/lists\/([^/?]+)(\/|\?|$)/.exec(url);
    const name = m && T.lists[m[1]] && T.lists[m[1]].name;
    if (name) reads.push(method + ' ' + name);
    if (name && !ALLOWED.has(name)) { const e = new Error('Access denied'); e.status = 403; throw e; }
    if (mode === 'hide' && /\/sites\/[^/]+\/lists\?/.test(url)) { const r = orig(method, url, body); return { ...r, value: (r.value || []).filter((l) => ALLOWED.has(l.displayName)) }; }
    return orig(method, url, body);
  };
  if (restrictedRole) await staff.addInitScript(() => { window.__robotRestricted = true; });
  const w0 = (T.writes || []).length;
  await robot.open(staff);
  await robot.ready(staff).catch(() => {});
  await staff.waitForTimeout(3000);
  return { robot, staff, T, reads, newWrites: () => (T.writes || []).slice(w0) };
}
const visibleNav = (p) => p.evaluate(() => Array.from(document.querySelectorAll('.nav-item[data-v]')).filter((e) => e.style.display !== 'none').map((e) => e.dataset.v));

describe('staff with only the guide\'s permissions', { skip: skipReason || false, timeout: 180000 }, () => {
  test('every other list refused: the app still opens, as the staff view, and writes nothing', async () => {
    const { robot, staff, newWrites } = await staffWindow('refuse', false);
    assert.deepEqual(await visibleNav(staff), ['mytasks', 'attestations', 'training']);
    assert.match(await staff.evaluate(() => document.body.innerText), /STAFF ACCESS/);
    assert.deepEqual(newWrites(), [], 'opening as staff writes nothing to any list');
    await robot.close();
  });

  test('other lists hidden from the site as well: the same', async () => {
    const { robot, staff, newWrites } = await staffWindow('hide', false);
    assert.deepEqual(await visibleNav(staff), ['mytasks', 'attestations', 'training']);
    assert.deepEqual(newWrites(), []);
    await robot.close();
  });

  test('a staff role loads only the small staff lists, never asking for the registers', async () => {
    const { robot, staff, reads } = await staffWindow('refuse', true);
    assert.deepEqual(await visibleNav(staff), ['mytasks', 'attestations', 'training']);
    const asked = new Set(reads.map((r) => r.replace(/^\w+ /, '')));
    for (const name of asked) assert.ok(ALLOWED.has(name), name + ' was read by a staff session');
    await robot.close();
  });

  test('the email choice is not offered to staff (it saves to the shared Settings list)', async () => {
    const { robot, staff } = await staffWindow('refuse', true);
    assert.equal(await staff.evaluate(() => !!document.querySelector('.my-settings, .my-notify')), false);
    await robot.close();
  });
});

describe('practitioners are unchanged', { skip: skipReason || false, timeout: 180000 }, () => {
  test('with every list readable the full app opens and loads every register', async () => {
    const { robot, staff } = await staffWindow(null, false);
    const nav = await visibleNav(staff);
    assert.ok(nav.length > 5, 'a practitioner sees the whole menu');
    assert.ok(await staff.evaluate(() => window.SpStore.isStaffMode() === false));
    await robot.close();
  });
});

/* A practitioner refused on one list (or hit by a one-off 403) is not staff: they are told which list, nothing opens, nothing is written. */
async function refusedWindow(shouldRefuse) {
  const robot = await openRobotWindows(browser, srv.baseUrl, { count: 2 });
  const [seed, win] = robot.pages;
  await robot.open(seed); await robot.ready(seed); await seedFromDemo(seed);
  await seed.waitForTimeout(3000); await seed.goto('about:blank');
  const T = robot.T, orig = T.route.bind(T), seen = {};
  T.route = (method, url, body) => {
    const m = /\/lists\/([^/?]+)\/items/.exec(url);
    const name = m && T.lists[m[1]] && T.lists[m[1]].name;
    if (name && method === 'GET' && shouldRefuse(name, (seen[name] = (seen[name] || 0) + 1))) { const e = new Error('Access denied'); e.status = 403; throw e; }
    return orig(method, url, body);
  };
  const w0 = (T.writes || []).length;
  await robot.open(win);
  await win.waitForFunction(() => { const g = document.getElementById('loadRefused'); return g && g.style.display !== 'none'; }, null, { timeout: 30000 });
  return { robot, win, newWrites: () => (T.writes || []).slice(w0) };
}

describe('refused on one list is not staff', { skip: skipReason || false, timeout: 180000 }, () => {
  test('a practitioner refused on one register is told which list, and nothing is written', async () => {
    const { robot, win, newWrites } = await refusedWindow((name) => name === 'Checkpoint Vendors');
    assert.match(await win.evaluate(() => document.getElementById('loadRefusedText').textContent), /Checkpoint Vendors/);
    assert.equal(await win.evaluate(() => getComputedStyle(document.getElementById('appShell')).display), 'none');
    assert.deepEqual(newWrites(), []);
    assert.equal(await win.evaluate(() => window.SpStore.isStaffMode()), false, 'not put into the staff view');
    await robot.close();
  });

  test('a one-off refusal on a register does the same, and a reload then opens normally', async () => {
    const { robot, win, newWrites } = await refusedWindow((name, n) => name === 'Checkpoint Risks' && n === 1);
    assert.match(await win.evaluate(() => document.getElementById('loadRefusedText').textContent), /Checkpoint Risks/);
    assert.deepEqual(newWrites(), []);
    await robot.open(win); await robot.ready(win);
    assert.ok((await visibleNav(win)).length > 5, 'the full app opens after the reload');
    await robot.close();
  });
});

/* ---------- the small list staff read instead of Settings ---------- */
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SECRET_LIKE = { slackWebhookUrl: 'https://hooks.example.test/PLACEHOLDER-SLACK', teamsWebhookUrl: 'https://teams.example.test/PLACEHOLDER-TEAMS', topManagementApprover: 'Placeholder Approver', auditorAccess: '[{"name":"Placeholder Auditor"}]', riskAcceptRequests: '[{"risk":"R-PLACEHOLDER"}]', approvalRequests: '[{"doc":"PLACEHOLDER"}]' };
const SHARED = { clientDisplayName: 'Placeholder Client Pty Ltd', clientBrandColor: '#112233', trainingProfile: '{"office":true}' };

/* A seeded tenant in which a practitioner has opened Checkpoint twice, with settings of both kinds saved. */
async function infoTenant() {
  const robot = await openRobotWindows(browser, srv.baseUrl, { count: 2 });
  const [seed, other] = robot.pages;
  await robot.open(seed); await robot.ready(seed); await seedFromDemo(seed);
  await seed.evaluate(async (vals) => { for (const [k, v] of Object.entries(vals)) await window.SpStore.setSetting(k, v); }, { ...SECRET_LIKE, ...SHARED });
  await seed.waitForTimeout(2500);
  await robot.open(seed); await robot.ready(seed); await seed.waitForTimeout(2500); await seed.goto('about:blank');
  return { robot, other };
}
const infoRows = (robot) => Object.fromEntries(robot.items('StaffInfo').map((f) => [f.SettingKey, f.SettingValue]));
const tenantRoute = (robot, refuse, reads) => {
  const T = robot.T, orig = T.route.bind(T);
  T.route = (method, url, body) => {
    const m = /\/lists\/([^/?]+)\/items/.exec(url);
    const name = m && T.lists[m[1]] && T.lists[m[1]].name;
    if (name && method === 'GET' && reads) reads.push(name);
    if (name && refuse(name, method)) { const e = new Error('Access denied'); e.status = 403; throw e; }
    return orig(method, url, body);
  };
};
const REGISTERS_REFUSED = (extra) => (name) => !new Set(['Checkpoint Attestations', 'Checkpoint Training', 'Checkpoint Documents', 'Checkpoint Entitlements', 'Checkpoint StaffInfo', 'Checkpoint Settings']).has(name) || (extra || []).includes(name);

describe('the staff list (Checkpoint StaffInfo)', { skip: skipReason || false, timeout: 240000 }, () => {
  test('only the named values are copied; webhooks, approvers, auditors and requests never are', async () => {
    const { robot } = await infoTenant();
    const rows = infoRows(robot), allow = ['entitlementFile', 'lightTheme', 'clientLogoUrl', 'partnerLogoUrl', 'partnerName', 'clientDisplayName', 'clientBrandColor', 'trainingProfile', 'copiedAt'];
    assert.ok(Object.keys(rows).length > 1, 'the list exists and was filled');
    for (const k of Object.keys(rows)) assert.ok(allow.includes(k), k + ' is not on the allow-list');
    for (const [k, v] of Object.entries(SHARED)) assert.equal(rows[k], v, k + ' is copied as saved');
    for (const k of Object.keys(SECRET_LIKE)) assert.equal(k in rows, false, k + ' must not be copied');
    const text = JSON.stringify(rows);
    for (const v of Object.values(SECRET_LIKE)) assert.equal(text.includes(v), false, 'no secret-like value appears in the list');
    await robot.close();
  });

  test('Settings stays the only source: a changed copy is never read back, and is corrected', async () => {
    const { robot, other } = await infoTenant();
    const row = Object.values(robot.T.lists).find((l) => l.name === 'Checkpoint StaffInfo');
    const item = Object.values(row.items).find((i) => i.fields.SettingKey === 'clientDisplayName');
    item.fields.SettingValue = 'TAMPERED';
    await robot.open(other); await robot.ready(other); await other.waitForTimeout(3000);
    assert.equal(robot.items('Settings').find((f) => f.SettingKey === 'clientDisplayName').SettingValue, SHARED.clientDisplayName, 'Settings did not take the copy');
    assert.equal(infoRows(robot).clientDisplayName, SHARED.clientDisplayName, 'the copy was put back from Settings');
    await robot.close();
  });

  test('staff open from it with Settings refused, and never ask for Settings', async () => {
    const { robot, other } = await infoTenant();
    const reads = [];
    tenantRoute(robot, (n) => REGISTERS_REFUSED(['Checkpoint Settings'])(n) || n === 'Checkpoint Settings', reads);
    await other.addInitScript(() => { window.__robotRestricted = true; });
    await robot.open(other); await robot.ready(other); await other.waitForTimeout(1500);
    assert.deepEqual(await visibleNav(other), ['mytasks', 'attestations', 'training']);
    assert.ok(reads.includes('Checkpoint StaffInfo'));
    assert.equal(reads.includes('Checkpoint Settings'), false);
    await robot.close();
  });

  test('StaffInfo unreadable: staff fall back to Settings and still open', async () => {
    const { robot, other } = await infoTenant();
    tenantRoute(robot, (n) => REGISTERS_REFUSED(['Checkpoint StaffInfo'])(n) || n === 'Checkpoint StaffInfo');
    await other.addInitScript(() => { window.__robotRestricted = true; });
    await robot.open(other); await robot.ready(other); await other.waitForTimeout(1500);
    assert.deepEqual(await visibleNav(other), ['mytasks', 'attestations', 'training']);
    await robot.close();
  });

  test('able to read neither StaffInfo nor Settings: a plain message, not "Loading"', async () => {
    const { robot, other } = await infoTenant();
    tenantRoute(robot, (n) => REGISTERS_REFUSED()(n) || n === 'Checkpoint StaffInfo' || n === 'Checkpoint Settings');
    await other.addInitScript(() => { window.__robotRestricted = true; });
    await robot.open(other);
    await other.waitForFunction(() => { const g = document.getElementById('loadRefused'); return g && g.style.display !== 'none'; }, null, { timeout: 30000 });
    const text = await other.evaluate(() => document.getElementById('loadRefused').innerText);
    assert.match(text, /cannot open for this account/i);
    assert.match(text, /person who runs Checkpoint/i);
    assert.doesNotMatch(text, /Loading/);
    await robot.close();
  });

  test('a person who cannot create lists opens first: the app opens, no list, no error', async () => {
    const { robot, other } = await infoTenant();
    const id = Object.keys(robot.T.lists).find((k) => robot.T.lists[k].name === 'Checkpoint StaffInfo');
    delete robot.T.lists[id];
    const T = robot.T, orig = T.route.bind(T);
    let creates = 0;
    T.route = (method, url, body) => { if (method === 'POST' && /\/sites\/[^/]+\/lists(\?|$)/.test(url)) { creates++; const e = new Error('Access denied'); e.status = 403; throw e; } return orig(method, url, body); };
    await robot.open(other); await robot.ready(other); await other.waitForTimeout(2500);
    assert.ok(creates >= 1, 'the attempt to create the list was made and refused');
    assert.ok((await visibleNav(other)).length > 5, 'the full app opened');
    assert.deepEqual((T.problems || []).slice(0, 3), []);
    await robot.close();
  });
});

describe('the staff list across versions', { skip: skipReason || false, timeout: 300000 }, () => {
  let oldBase = null;
  try {
    const dir = mkdtempSync(join(tmpdir(), 'cp-1281-'));
    execFileSync('sh', ['-c', 'git archive ac87ab1a public | tar -x -C ' + dir], { stdio: 'pipe' });
    oldBase = join(dir, 'public');
  } catch (e) { oldBase = null; }
  const snapshot = (robot) => Object.fromEntries(Object.values(robot.T.lists).filter((l) => l.name !== 'Checkpoint StaffInfo').map((l) => [l.name, Object.values(l.items).map((i) => JSON.stringify(i.fields)).sort().join('|')]));

  test('upgrade from 1.281.1 only adds the list; going back opens and writes nothing there', { skip: skipReason || (oldBase ? false : 'git cannot find 1.281.1') }, async () => {
    const oldSrv = await startStaticServer(oldBase);
    const robot = await openRobotWindows(browser, oldSrv.baseUrl, { count: 1 });
    const [p] = robot.pages;
    await robot.open(p); await robot.ready(p); await seedFromDemo(p); await p.waitForTimeout(2500);
    await robot.open(p); await robot.ready(p); await p.waitForTimeout(2500);
    assert.equal(robot.items('StaffInfo').length, 0, '1.281.1 has no such list');
    const before = snapshot(robot);
    await p.goto(srv.baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' }); await robot.ready(p); await p.waitForTimeout(3000);
    assert.ok(robot.items('StaffInfo').length > 0, 'this build created and filled it');
    const after = snapshot(robot);
    const changed = Object.keys(before).filter((k) => before[k] !== after[k]);
    for (const k of changed) assert.match(k, /Controls|Clauses|AuditLog|Settings/, k + ' changed on opening (only the known automatic updates may)');
    const infoBefore = JSON.stringify(robot.items('StaffInfo'));
    const w0 = (robot.T.writes || []).length;
    await p.goto(oldSrv.baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' }); await robot.ready(p); await p.waitForTimeout(2500);
    assert.equal(JSON.stringify(robot.items('StaffInfo')), infoBefore, 'the old build leaves the new list untouched');
    assert.equal((robot.T.writes || []).slice(w0).filter((w) => /StaffInfo/.test(JSON.stringify(w))).length, 0);
    assert.deepEqual((robot.T.problems || []).slice(0, 3), []);
    await robot.close(); oldSrv.server.close();
  });
});
