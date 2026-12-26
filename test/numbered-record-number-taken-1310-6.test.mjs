// 1.310.6: any new numbered record whose number another window took first is
// saved under the next free number. Before, the refused save ("already in use")
// was queued and retried every minute with the same number (it could never
// succeed), the "has not saved" banner never cleared and the record lived only in
// memory. Live 1.281.1 behaves the old way for every register.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import CheckpointLib from '../public/checkpoint/lib.js';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows, seedFromDemo } from './helpers/robot-user.mjs';

const taken = () => Object.assign(new Error('X-001 is already in use. Nothing was saved.'), { userFacing: true, idTaken: 'X-001' });

test('guard: a taken number is renumbered by the app and saved again, never queued', async () => {
  const seen = [];
  const store = { addThing: async (x) => { seen.push(x.id); if (x.id === 'X-001') throw taken(); return 7; } };
  const g = CheckpointLib.createWriteGuard({ methods: ['addThing'], retryDelayMs: 1, onIdTaken: (e, m, args) => { args[0].id = 'X-002'; return true; } });
  g.wrap(store);
  const rec = { id: 'X-001' };
  assert.equal(await store.addThing(rec), 7);
  assert.deepEqual(seen, ['X-001', 'X-002']);
  assert.equal(g.count(), 0);
});

test('guard: when the app cannot renumber, the save is refused and nothing is queued', async () => {
  const store = { addThing: async () => { throw taken(); } };
  const g = CheckpointLib.createWriteGuard({ methods: ['addThing'], retryDelayMs: 1, onIdTaken: () => false });
  g.wrap(store);
  await assert.rejects(store.addThing({ id: 'X-001' }), /already in use/);
  assert.equal(g.count(), 0);
  const g2 = CheckpointLib.createWriteGuard({ methods: ['addThing'], retryDelayMs: 1 });
  const s2 = { addThing: async () => { throw taken(); } }; g2.wrap(s2);
  await assert.rejects(s2.addThing({ id: 'X-001' }));
  assert.equal(g2.count(), 0, 'no hook: still not queued');
});

test('guard: gives up after three renumbers', async () => {
  let n = 0; const store = { addThing: async () => { n++; throw taken(); } };
  const g = CheckpointLib.createWriteGuard({ methods: ['addThing'], retryDelayMs: 1, onIdTaken: () => true });
  g.wrap(store);
  await assert.rejects(store.addThing({ id: 'X-001' }));
  assert.equal(n, 4); assert.equal(g.count(), 0);
});

let chromium = null, skipReason = null, browser = null, srv = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
if (!skipReason) {
  srv = await startStaticServer();
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });
const closeModal = (p) => p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });

const KINDS = [
  ['risks', 'addRisk', 'Risks'], ['actions', 'addAction', 'Actions'], ['vendors', 'addVendor', 'Vendors'], ['incidents', 'addIncident', 'Incidents'],
  ['objectives', 'addObjective', 'Objectives'], ['calendar', 'addCalendarItem', 'Calendar'],
  ['audits', 'addAudit', 'Audits'], ['aiSystems', 'addAiSystem', 'AISystems'], ['ropa', 'addRopa', 'ProcessingActivities'], ['privacyRequests', 'addPrivacyRequest', 'PrivacyRequests'], ['reviews', 'addReview', 'Reviews']
];

test('two windows take the same next number for each kind of record: both are saved, nothing queued, nothing deleted', { skip: skipReason || false }, async () => {
  const robot = await openRobotWindows(browser, srv.baseUrl, { count: 2 });
  for (const pg of robot.pages) await pg.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).indexOf('cpWelcomeSeen') === 0 ? '1' : g.apply(this, arguments); }; });
  const [a, b] = robot.pages;
  await robot.open(a); await robot.ready(a); await seedFromDemo(a); await robot.open(a); await robot.ready(a); await closeModal(a);
  await robot.open(b); await robot.ready(b); await closeModal(b);
  const deletes = []; const real = robot.T.route; robot.T.route = (m, u, bod) => { if (m === 'DELETE') deletes.push(u); return real(m, u, bod); };
  const checked = [];
  for (const [key, method, list] of KINDS) {
    const tpl = await a.evaluate(async (k) => { const S = await window.SpStore.load(); const t = (S[k] || []).filter((x) => /^[A-Za-z]+-\d+$/.test(x.id))[0]; return t ? JSON.parse(JSON.stringify(t)) : null; }, key);
    if (!tpl) continue;
    const m = /^([A-Za-z]+-)(\d+)$/.exec(tpl.id);
    const nums = robot.items(list).map((f) => parseInt(String(f.RefId || '').replace(/\D/g, ''), 10) || 0);
    const id = m[1] + String(Math.max(...nums, 0) + 1).padStart(m[2].length, '0');
    const mk = (who) => { const r = Object.assign({}, tpl, { id }); delete r._sp; delete r.spId; if (r.title) r.title = 'TEST ' + who; if (r.name) r.name = 'TEST ' + who; if (r.scope) r.scope = 'TEST ' + who; return r; };
    await a.evaluate(([mm, r]) => window.SpStore[mm](r), [method, mk('A')]);
    const recB = await b.evaluate(async ([mm, r]) => { await window.SpStore[mm](r); return r.id; }, [method, mk('B')]);
    assert.notEqual(recB, id, key + ': window B\'s record got its own number');
    const ids = robot.items(list).map((f) => f.RefId);
    assert.ok(ids.includes(id), key + ': A\'s record is there');
    assert.ok(ids.includes(recB), key + ': B\'s record is there under ' + recB);
    assert.equal(ids.filter((x) => x === id).length, 1, key + ': no number used twice');
    assert.equal(ids.filter((x) => x === recB).length, 1);
    checked.push(key);
  }
  assert.ok(checked.length >= 6, 'enough kinds were present to check: ' + checked.join(','));
  assert.equal(await b.evaluate(() => document.getElementById('saveFailBanner').style.display), 'none', 'no "has not saved" banner');
  assert.equal(await b.evaluate(() => { const ev = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(ev); return ev.defaultPrevented; }), false);
  assert.deepEqual(deletes, [], 'nothing deleted from SharePoint');
  await robot.close();
});
