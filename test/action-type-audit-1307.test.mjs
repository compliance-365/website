// 1.307.4: an action made without a type (the Add risk form, and a few
// other places, do not set one) was logged as "undefined: <title>" when it
// was deleted or edited before the page was reloaded. SharePoint always
// held 'Action'; only this window's copy said undefined, and the word went
// into the audit line (found on Matt's tenant, 24 Dec 2026).
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows, seedFromDemo } from './helpers/robot-user.mjs';

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let browser = null, srv = null;
if (!skipReason) {
  srv = await startStaticServer();
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });
const until = async (fn, ms) => { for (let i = 0; i < (ms || 8000) / 50 && !(await fn()); i++) await new Promise((r) => setTimeout(r, 50)); };
const closeModal = (p) => p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });

describe('an action made without a type', { skip: skipReason || false }, () => {
  test('stored as Action, and never logged as "undefined", when edited, reopened or deleted in the same session', async () => {
    const robot = await openRobotWindows(browser, srv.baseUrl, { count: 1 });
    const [a] = robot.pages;
    await robot.open(a); await robot.ready(a); await seedFromDemo(a); await robot.open(a); await robot.ready(a); await closeModal(a);
    // The shape the Add risk form saves: no type.
    await a.evaluate(async () => {
      await window.SpStore.addAction({ id: 'ACT-090', title: 'TEST action created from the risk form', risk: '', control: 'A.5.1', pr: 'Medium', owner: 'Sam', due: '2027-01-31', status: 'Open', src: 'Manual entry', aiAssisted: false, aiReviewer: '' });
    });
    assert.equal(robot.items('Actions').find((f) => f.RefId === 'ACT-090').FindingType, 'Action', 'SharePoint holds Action');
    // Delete one straight away, as Matt's test did.
    await a.evaluate(async () => {
      await window.SpStore.addAction({ id: 'ACT-091', title: 'TEST deleted straight away', risk: '', control: '', pr: 'Medium', owner: 'Sam', due: '2027-01-31', status: 'Open', src: 'Manual entry' });
      window.App.go('actions');
    });
    await a.evaluate(() => { window.App.deleteAction('ACT-091'); });
    await a.locator('#modalBox.open').waitFor();
    await a.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Delete' }).click();
    await until(() => robot.items('AuditLog').some((e) => e.TargetId === 'ACT-091' && e.Action === 'Action deleted'));
    assert.equal(robot.items('AuditLog').find((e) => e.TargetId === 'ACT-091' && e.Action === 'Action deleted').Before, 'Action: TEST deleted straight away');
    // Edit one, then delete it, all without reloading.
    await a.evaluate(() => { window.App.go('actions'); });
    await a.waitForSelector('#actRows tr[data-id="ACT-090"]', { state: 'attached' }).catch(() => {});
    await a.evaluate(() => { window.App.setActionField('ACT-090|status', 'In progress'); });
    await until(() => robot.items('Actions').find((f) => f.RefId === 'ACT-090').Status === 'In progress');
    await a.evaluate(() => { window.App.editAction('ACT-090'); });
    await a.locator('#modalBox.open').waitFor();
    await a.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Save changes' }).click();
    await until(() => robot.items('AuditLog').some((e) => e.TargetId === 'ACT-090' && e.Action === 'Action updated'));
    await a.evaluate(() => { window.App.deleteAction('ACT-090'); });
    await a.locator('#modalBox.open').waitFor();
    await a.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Delete' }).click();
    await until(() => robot.items('AuditLog').some((e) => e.TargetId === 'ACT-090' && e.Action === 'Action deleted'));
    const lines = robot.items('AuditLog').filter((e) => e.TargetId === 'ACT-090');
    assert.ok(lines.length >= 2, 'the edit and the delete were logged: ' + lines.length);
    for (const e of lines) assert.ok(!/undefined/.test([e.Before, e.After].join(' ')), 'audit line says undefined: ' + JSON.stringify([e.Action, e.Before, e.After]));
    assert.equal(lines.find((e) => e.Action === 'Action deleted').Before, 'Action: TEST action created from the risk form');
    assert.deepEqual(a._errors, []);
    await robot.close();
  });

  test('the demo does the same', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    await page.goto(srv.baseUrl + '/checkpoint/index.html?demo=1&view=actions', { waitUntil: 'networkidle' });
    await page.waitForSelector('#actRows tr[data-id]');
    await page.evaluate(async () => { await window.DemoStore.addAction({ id: 'ACT-090', title: 'TEST demo action', risk: '', control: '', pr: 'Low', owner: 'Sam', due: '2027-01-31', status: 'Open', src: 'Manual entry' }); window.App.go('actions'); });
    await page.evaluate(() => { window.App.deleteAction('ACT-090'); });
    await page.locator('#modalBox.open').waitFor();
    await page.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Delete' }).click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('checkpoint-demo-v8')).auditLog.some((e) => e.targetId === 'ACT-090' && e.action === 'Action deleted'));
    const e = await page.evaluate(() => JSON.parse(localStorage.getItem('checkpoint-demo-v8')).auditLog.find((x) => x.targetId === 'ACT-090' && x.action === 'Action deleted'));
    assert.equal(e.before, 'Action: TEST demo action');
    await ctx.close();
  });
});
