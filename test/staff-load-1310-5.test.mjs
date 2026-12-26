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

const ALLOWED = new Set(['Checkpoint Attestations', 'Checkpoint Training', 'Checkpoint Documents', 'Checkpoint Settings', 'Checkpoint Entitlements']);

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

  test('a staff role loads only the four lists, never asking for the registers', async () => {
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
