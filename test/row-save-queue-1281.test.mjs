// Checkpoint 1.281.0: MineGuard 23 Dec 2026 "resource has changed since the
// caller last read it" (412) on updateClause (Start here) and updateControl
// (SoA). Two saves to one row at once; saves to a row now queue, and a 412
// is re-checked and retried once.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows } from './helpers/robot-user.mjs';

const read = (f) => readFileSync(new URL('../public/checkpoint/' + f, import.meta.url), 'utf8');
const store = read('store.js');

test('row saves go through a per-row queue', () => {
  assert.match(store, /function inRowQueue\(key, fn\)/);
  assert.match(store, /return inRowQueue\(k \+ '\|' \+ rec\._sp,/);
  assert.match(store, /return inRowQueue\(k \+ '\|' \+ itemId,/);
});
test('a 412 is re-checked against the other change and retried once', () => {
  assert.match(store, /e\.status !== 412\) throw e;\s*await refuseStaleWrite\(/);
});
test('queue runs saves in order, one at a time, and survives a failure', async () => {
  const m = store.match(/var rowQueues = \{\};[\s\S]*?\n  \}\n/);
  const inRowQueue = new Function(m[0] + '; return inRowQueue;')();
  const order = [];
  const slow = (n, ms, fail) => inRowQueue('r', async () => { order.push('s' + n); await new Promise((r) => setTimeout(r, ms)); order.push('e' + n); if (fail) throw new Error('x'); });
  const a = slow(1, 30, true), b = slow(2, 5), c = inRowQueue('other', async () => order.push('o'));
  await assert.rejects(a);
  await b; await c;
  assert.deepEqual(order.filter((x) => x !== 'o'), ['s1', 'e1', 's2', 'e2']);
  assert.ok(order.indexOf('o') < order.indexOf('e1'), 'a different row is not held up');
});

// 1.281.1: 1.281.0 put a failed status change back on screen, so the
// unsaved-changes banner's retry then had nothing to send and cleared
// itself with the change lost. Checked in the real app on a fake tenant.
let chromium = null, skipReason = false;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }

describe('a status change SharePoint refuses', { skip: skipReason, timeout: 180000 }, () => {
  let srv, browser;
  before(async () => { srv = await startStaticServer(); browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); });
  after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });

  async function openWith(listName, refusals) {
    const robot = await openRobotWindows(browser, srv.baseUrl, { count: 1 });
    const page = robot.pages[0];
    await robot.open(page); await robot.ready(page);
    const route = robot.T.route, state = { left: refusals };
    robot.T.route = (method, url, body) => {
      const L = robot.list(listName);
      if (method === 'PATCH' && body && body.Status && url.includes('/lists/' + L.id + '/') && state.left > 0) { state.left--; throw { status: 412 }; }
      return route(method, url, body);
    };
    return { robot, page };
  }
  const until = async (fn) => { for (let i = 0; i < 100; i++) { if (fn()) return; await new Promise((r) => setTimeout(r, 100)); } assert.fail('timed out: ' + fn); };
  const entries = (robot, id, action) => robot.items('AuditLog').filter((e) => e.TargetId === id && e.Action === action).length;

  const cases = [
    { what: 'control', list: 'Controls', code: 'A.5.3', target: 'iso27001|A.5.3', action: 'Control status changed', call: () => window.App.setSt('iso27001|A.5.3', 'In progress') },
    { what: 'clause', list: 'Clauses', code: '4.1', target: 'Clause 4.1', action: 'Clause status changed', call: () => window.App.setClauseStatus('iso27001|4.1', 'In progress') }
  ];
  for (const c of cases) {
    const status = (robot) => robot.items(c.list).find((f) => f.Code === c.code && (f.Framework || 'iso27001') === 'iso27001').Status;
    test(c.what + ': refused once, it saves on the second try with no banner', async () => {
      const { robot, page } = await openWith(c.list, 1);
      await page.evaluate(c.call);
      await until(() => status(robot) === 'In progress' && entries(robot, c.target, c.action) === 1);
      assert.equal(await page.locator('#saveFailBanner').isVisible(), false);
      await robot.close();
    });
    test(c.what + ': still refused, it stays queued, unlogged, and Retry saves and logs it once', async () => {
      const { robot, page } = await openWith(c.list, 2);
      const was = status(robot);
      assert.notEqual(was, 'In progress');
      await page.evaluate(c.call);
      const banner = page.locator('#saveFailBanner');
      await banner.waitFor({ state: 'visible' });
      assert.match(await banner.innerText(), /not saved to SharePoint/);
      assert.equal(status(robot), was);
      assert.equal(entries(robot, c.target, c.action), 0, 'nothing logged for a change that has not landed');
      await banner.getByText('Retry now').dispatchEvent('click'); // a new tenant's welcome message covers the page
      await until(() => status(robot) === 'In progress' && entries(robot, c.target, c.action) === 1);
      await banner.waitFor({ state: 'hidden' });
      await robot.close();
    });
  }
});
