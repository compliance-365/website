// 1.310.6: an audit finding whose action number another window took first is
// saved under the next free number straight away. Before, the save was refused
// ("already in use"), the same refused save was queued and retried every minute
// (it could never succeed: it kept asking for the taken number), the person's
// typed finding stayed only in memory, the audit line was left without a result,
// and the "1 change has not saved" banner never went away.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import CheckpointLib from '../public/checkpoint/lib.js';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows, seedFromDemo } from './helpers/robot-user.mjs';

test('the write guard can drop a queued save the caller has dealt with', async () => {
  let n = 0; const store = { addThing: async (x) => { n++; throw Object.assign(new Error('refused'), { userFacing: true }); } };
  const g = CheckpointLib.createWriteGuard({ methods: ['addThing'], retryDelayMs: 1 });
  g.wrap(store);
  const rec = { id: 'X-1' };
  await assert.rejects(store.addThing(rec));
  assert.equal(g.count(), 1);
  assert.equal(g.discardWhere((q) => q.args[0] === { id: 'X-1' }), 0, 'matches the very record, not a look-alike');
  assert.equal(g.discardWhere((q) => q.args[0] === rec), 1);
  assert.equal(g.count(), 0);
});

let chromium = null, skipReason = null, browser = null, srv = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
if (!skipReason) {
  srv = await startStaticServer();
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });
const until = async (fn, ms) => { for (let i = 0; i < (ms || 8000) / 50 && !(await fn()); i++) await new Promise((r) => setTimeout(r, 50)); };
const closeModal = (p) => p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });

test('another window takes the next number first: the finding is saved under the next free one, linked, nothing lost', { skip: skipReason || false }, async () => {
  const robot = await openRobotWindows(browser, srv.baseUrl, { count: 2 });
  for (const pg of robot.pages) await pg.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).indexOf('cpWelcomeSeen') === 0 ? '1' : g.call(this, k); }; });
  const [a, b] = robot.pages;
  await robot.open(a); await robot.ready(a); await seedFromDemo(a); await robot.open(a); await robot.ready(a); await closeModal(a);
  await robot.open(b); await robot.ready(b); await closeModal(b);
  const ids = () => robot.items('Actions').map((f) => f.RefId).filter(Boolean);
  const before = ids();
  // Window A adds an action, taking the number window B would use next.
  await a.evaluate(() => { window.App.go('actions'); });
  await a.waitForSelector('#actRows tr[data-id]');
  await a.click('#v-actions button[data-action="App.toggleAddAction"]:visible');
  await a.fill('#naTitle', 'Added in window A'); await a.fill('#naOwner', 'Sam Okafor'); await a.fill('#naDue', '2027-03-01');
  await a.click('#addActionPanel button[data-action="App.addManualAction"]');
  await until(() => ids().length > before.length);
  const aId = ids().filter((i) => !before.includes(i))[0];
  const aRow = robot.items('Actions').find((f) => f.RefId === aId);
  // Window B (not reloaded since) raises a finding with what the person typed.
  const deletes = []; const real = robot.T.route; robot.T.route = (m, u, bod) => { if (m === 'DELETE') deletes.push(u); return real(m, u, bod); };
  const line = 'AUD-001#clause|4.1';
  const call = b.evaluate((l) => window.App.setAuditResult(l, 'Minor'), line);
  await b.locator('#modalBox.open').waitFor();
  await b.fill('#modalBox textarea', 'Typed by the person: access reviews not done for contractors');
  await b.fill('#modalBox input[placeholder="e.g. A.8.5"]', 'A.5.18');
  await b.locator('#modalBox button', { hasText: 'Raise finding' }).click();
  await call;
  await until(() => robot.items('Actions').some((f) => /^Typed by the person/.test(f.Title)));
  const mine = robot.items('Actions').filter((f) => /^Typed by the person/.test(f.Title));
  assert.equal(mine.length, 1, 'the typed finding is in SharePoint once');
  assert.notEqual(mine[0].RefId, aId, 'with its own number');
  assert.equal(mine[0].Control, 'A.5.18', 'and every field the person entered');
  assert.equal(mine[0].Title, 'Typed by the person: access reviews not done for contractors');
  assert.equal(mine[0].Source, 'Internal audit');
  assert.deepEqual(robot.items('Actions').find((f) => f.RefId === aId), aRow, 'the other window\'s action is unchanged');
  const res = JSON.parse(robot.items('Audits').find((f) => f.RefId === 'AUD-001').Results);
  assert.equal(res['clause|4.1'].r, 'Minor', 'the audit result is recorded');
  assert.equal(res['clause|4.1'].ref, mine[0].RefId, 'and linked to the finding');
  assert.equal(await b.evaluate(() => document.getElementById('saveFailBanner').style.display), 'none', 'no "has not saved" banner is left behind');
  assert.equal(await b.evaluate(() => { const ev = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(ev); return ev.defaultPrevented; }), false, 'closing the window is not blocked, because nothing is unsaved');
  assert.deepEqual(deletes, [], 'nothing was deleted from SharePoint');
  assert.equal(ids().filter((i) => i === mine[0].RefId).length, 1, 'no number is used twice');
  await robot.close();
});
