// Changing the "Your technology" tick boxes on Threat intel decides which advisories count as relevant
// (ISO 27001 A.5.7), so it is written to the activity log with the old and the new list.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows } from './helpers/robot-user.mjs';

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let browser = null, srv = null;
if (!skipReason) {
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); srv = await startStaticServer(); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });
const until = async (fn, ms) => { for (let i = 0; i < (ms || 8000) / 50 && !(await fn()); i++) await new Promise((r) => setTimeout(r, 50)); };
const closeModal = (p) => p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
const log = (robot) => robot.items('AuditLog').filter((e) => e.Action === 'Technology list changed').map((e) => [e.TargetId, e.Before, e.After]);
const stack = (robot) => (robot.items('Settings').find((f) => f.Title === 'orgTechStack') || {}).SettingValue || '';

describe('Threat intel: "Your technology"', { skip: skipReason || false }, () => {
  test('ticking and unticking is logged with the old and new list, and a refused save is neither kept nor logged', async () => {
    const robot = await openRobotWindows(browser, srv.baseUrl, { count: 1 });
    const [a] = robot.pages; await robot.open(a); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    await a.evaluate(() => window.App.go('threatintel'));
    await a.waitForSelector('#tiStackPanel input[data-change-action="App.toggleThreatIntelStack"]');
    const ids = await a.locator('#tiStackPanel input[data-change-action="App.toggleThreatIntelStack"]').evaluateAll((els) => els.slice(0, 2).map((e) => e.getAttribute('data-id')));
    const labels = await a.evaluate((ids) => ids.map((id) => window.TECH_STACK_OPTIONS.find((o) => o.id === id).label), ids);
    const box = (id) => a.locator('#tiStackPanel input[data-id="' + id + '"]');
    await box(ids[0]).check(); await until(() => stack(robot) === ids[0]);
    await until(() => log(robot).length === 1);
    assert.deepEqual(log(robot)[0], ['orgTechStack', '', labels[0]]);
    await box(ids[1]).check(); await until(() => log(robot).length === 2);
    assert.deepEqual(log(robot)[1], ['orgTechStack', labels[0], labels[0] + ', ' + labels[1]]);
    await box(ids[0]).uncheck(); await until(() => log(robot).length === 3);
    assert.equal(log(robot)[2][2], labels[1]);
    // A refused save: the setting stays, the box goes back, nothing is logged.
    const real = robot.T.route; const lid = robot.list('Settings').id; const n0 = log(robot).length; const before = stack(robot);
    robot.T.route = (m, u, b) => { if ((m === 'PATCH' || m === 'POST') && u.includes('/lists/' + lid + '/items')) { const e = new Error('503'); e.status = 503; throw e; } return real(m, u, b); };
    await box(ids[0]).check();
    await until(async () => !(await box(ids[0]).isChecked()), 40000);
    robot.T.route = real;
    assert.equal(await box(ids[0]).isChecked(), false, 'the box went back');
    assert.equal(stack(robot), before); assert.equal(log(robot).length, n0);
    assert.deepEqual(a._errors, []);
    await robot.close();
  });
});
