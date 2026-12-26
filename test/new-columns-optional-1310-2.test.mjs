// A blank value for a column added by a later release (Incidents ContainedDate and SupplierRef, Vendors Exit,
// Training and Attestations UserId) is left out of a NEW row, so a person who cannot add columns (not a site
// owner) can still save before an owner has opened this version once. A value that is set is still written,
// and clearing a value that was saved is still written (an update sends any field that differs from what was last read).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows, seedFromDemo } from './helpers/robot-user.mjs';

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let browser = null;
if (!skipReason) {
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
const srv = skipReason ? null : await startStaticServer();
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });

const NEW_COLUMNS = { Incidents: ['ContainedDate', 'SupplierRef'], Vendors: ['Exit'], Training: ['UserId'], Attestations: ['UserId'] };
const clone = (x) => JSON.parse(JSON.stringify(x));

async function openTenant(withColumns) {
  const robot = await openRobotWindows(browser, srv.baseUrl, { count: 1 });
  const [a] = robot.pages;
  await robot.open(a); await robot.ready(a);
  await seedFromDemo(a); await a.waitForTimeout(500);
  if (!withColumns) {
    /* The tenant as it was before these columns existed, and a person who is not allowed to add them. */
    for (const [list, cols] of Object.entries(NEW_COLUMNS)) { const L = robot.list(list); if (L) L.cols = L.cols.filter((c) => !cols.includes(c.name)); }
    const real = robot.T.route;
    robot.T.route = (method, url, body) => (method === 'POST' && /\/columns(\?|$)/.test(url)) ? { status: 403, body: { error: { code: 'accessDenied', message: 'Access denied' } } } : real(method, url, body);
    robot.T.problems.length = 0;
    await robot.open(a); await robot.ready(a);
  }
  return { robot, page: a };
}
const run = (page, body) => page.evaluate(async (b) => { try { const D = await window.SpStore.load(); return await (new Function('D', 'return (async()=>{' + b + '})()'))(D); } catch (e) { return 'ERROR: ' + String(e.message).slice(0, 200); } }, body);

const NEW_INCIDENT = "var c = JSON.parse(JSON.stringify(D.incidents[0])); delete c._sp; c.id = 'INC-9001'; c.title = 'No columns yet'; c.containedDate = ''; c.supplierRef = ''; await window.SpStore.addIncident(c); return 'saved';";
const NEW_VENDOR = "var v = JSON.parse(JSON.stringify(D.vendors[0])); delete v._sp; v.id = 'VEN-9001'; v.name = 'No columns supplier'; v.exit = undefined; await window.SpStore.addVendor(v); return 'saved';";
const ASSIGN = "await window.SpStore.addTrainingAssignments([{id:'TRN-9001',campaign:'t',courseId:'your-part-security',courseTitle:'x',courseVersion:'1.0',upn:'a@b.com',userName:'A',userId:'',assigned:'2026-12-26',status:'Assigned'}]); await window.SpStore.addAttestations([{id:'ATT-9001',campaign:'t',docName:'d',upn:'a@b.com',userName:'A',userId:'',assigned:'2026-12-26',status:'Assigned'}]); return 'saved';";

test('before the columns exist and without the right to add them: a new incident, supplier, training and policy assignment still save', { skip: skipReason || false }, async () => {
  const { robot, page } = await openTenant(false);
  assert.equal(await run(page, NEW_INCIDENT), 'saved');
  assert.equal(await run(page, NEW_VENDOR), 'saved');
  assert.equal(await run(page, ASSIGN), 'saved');
  assert.deepEqual(robot.T.problems, [], 'nothing was written to a column that does not exist: ' + JSON.stringify(robot.T.problems));
  assert.ok(robot.items('Incidents').some((f) => f.RefId === 'INC-9001'), 'the incident is in the list');
  assert.ok(robot.items('Vendors').some((f) => f.RefId === 'VEN-9001'), 'the supplier is in the list');
  assert.ok(robot.items('Training').some((f) => f.RefId === 'TRN-9001'), 'the training row is in the list');
  /* And an ordinary edit of an existing incident (no new field set) saves. */
  assert.equal(await run(page, "var i = D.incidents[0]; i.description = (i.description || '') + ' edited'; await window.SpStore.updateIncident(i); return 'saved';"), 'saved');
  assert.deepEqual(robot.T.problems, [], 'an edit did not write the missing columns either: ' + JSON.stringify(robot.T.problems));
  await robot.close();
});

test('a value that is set is still written, and clearing a saved value is still written', { skip: skipReason || false }, async () => {
  const { robot, page } = await openTenant(true);
  /* Incident: set contained date and supplier, then clear both. */
  assert.equal(await run(page, "var c = JSON.parse(JSON.stringify(D.incidents[0])); delete c._sp; c.id = 'INC-9002'; c.title = 'Has values'; c.containedDate = '2026-12-01'; c.supplierRef = 'VEN-001'; await window.SpStore.addIncident(c); return 'saved';"), 'saved');
  let row = robot.items('Incidents').find((f) => f.RefId === 'INC-9002');
  assert.equal(row.ContainedDate, '2026-12-01'); assert.equal(row.SupplierRef, 'VEN-001');
  assert.equal(await run(page, "var i = D.incidents.find(function (x) { return x.id === 'INC-9002'; }); i.containedDate = ''; i.supplierRef = ''; await window.SpStore.updateIncident(i); return 'saved';"), 'saved');
  row = robot.items('Incidents').find((f) => f.RefId === 'INC-9002');
  assert.equal(row.ContainedDate || '', '', 'a cleared contained date is written as blank');
  assert.equal(row.SupplierRef || '', '', 'a cleared supplier reference is written as blank');
  /* Supplier: set an exit plan, then clear it. */
  assert.equal(await run(page, "var v = JSON.parse(JSON.stringify(D.vendors[0])); delete v._sp; v.id = 'VEN-9002'; v.name = 'Exit supplier'; v.exit = { plan: 'Move to another host', ended: false }; await window.SpStore.addVendor(v); return 'saved';"), 'saved');
  let vrow = robot.items('Vendors').find((f) => f.RefId === 'VEN-9002');
  assert.ok(vrow.Exit && /Move to another host/.test(vrow.Exit), 'an exit plan that is set is written');
  assert.equal(await run(page, "var v = D.vendors.find(function (x) { return x.id === 'VEN-9002'; }); v.exit = {}; await window.SpStore.updateVendor(v); return 'saved';"), 'saved');
  vrow = robot.items('Vendors').find((f) => f.RefId === 'VEN-9002');
  assert.equal(vrow.Exit || '', '', 'a cleared exit plan is written as blank');
  /* A set account ID on a training row is written. */
  assert.equal(await run(page, "await window.SpStore.addTrainingAssignments([{id:'TRN-9002',campaign:'t',courseId:'your-part-security',courseTitle:'x',courseVersion:'1.0',upn:'a@b.com',userName:'A',userId:'guid-1',assigned:'2026-12-26',status:'Assigned'}]); return 'saved';"), 'saved');
  assert.equal(robot.items('Training').find((f) => f.RefId === 'TRN-9002').UserId, 'guid-1');
  assert.deepEqual(robot.T.problems, []);
  await robot.close();
});
