// 1.312.8 data-safety tests. Matt, 24 Dec 2026: "no data is deleted or lost, this is my reputation on the line".
// The five fixes in 1.312.8 touch what is saved (Controls, Attestations, three Settings), so each is checked the
// way a register change must be:
//   1. Upgrade: a tenant written by live 1.281.1 is opened in this build. Every field of every row in every
//      list reads the same afterwards, and nothing is deleted.
//   2. A failed save (a batch that was applied but reported as failed; a campaign that stopped partway; a setting
//      that was refused): nothing existing changes, nothing is added twice.
//   3. Two windows.
//   4. Going back: 1.281.1 reads everything this build saved, exactly as this build does.
// The 1.281.1 build comes from git (git archive); where git cannot find it, those tests are skipped and say so.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows, seedFromDemo } from './helpers/robot-user.mjs';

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
let oldBase = null;
if (!skipReason) {
  try {
    const dir = mkdtempSync(join(tmpdir(), 'cp-1281-')); dirs.push(dir);
    execFileSync('sh', ['-c', 'git archive ac87ab1a public | tar -x -C ' + dir], { stdio: 'pipe' });
    oldBase = await serve(join(dir, 'public'));
  } catch (e) { oldBase = null; }
}
after(async () => {
  if (browser) await browser.close();
  servers.forEach((s) => s.server.close());
  dirs.forEach((d) => rmSync(d, { recursive: true, force: true }));
});

const until = async (fn, ms) => { for (let i = 0; i < (ms || 30000) / 50 && !(await fn()); i++) await new Promise((r) => setTimeout(r, 50)); };
const closeModal = (p) => p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
const seen = (pg) => pg.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).indexOf('cpWelcomeSeen') === 0 ? '1' : g.call(this, k); }; });
const clone = (x) => JSON.parse(JSON.stringify(x));

/* Every row of every list, as SharePoint holds it: { list: { rowId: fields } }. */
function snapshot(T) {
  const out = {};
  /* progressSnapshot is a bookkeeping setting the app rewrites for the owner console; it is not a record. */
  for (const L of Object.values(T.lists)) out[L.name] = Object.fromEntries(Object.entries(L.items).filter(([, it]) => it.fields.SettingKey !== 'progressSnapshot').map(([id, it]) => [id, clone(it.fields)]));
  return out;
}
/* What differs, field by field. Lists named in `ignore` are skipped (the audit log and activity feed grow). */
function diff(before, after, ignore) {
  const out = [];
  for (const name of Object.keys(before)) {
    if ((ignore || []).some((r) => r.test(name))) continue;
    const b = before[name], a = after[name] || {};
    for (const id of new Set(Object.keys(b).concat(Object.keys(a)))) {
      if (!b[id]) { out.push(name + ' ' + id + ' appeared'); continue; }
      if (!a[id]) { out.push(name + ' ' + id + ' is gone'); continue; }
      for (const k of new Set(Object.keys(b[id]).concat(Object.keys(a[id])))) {
        if (JSON.stringify(b[id][k]) !== JSON.stringify(a[id][k])) out.push(name + ' ' + id + '.' + k + ': ' + JSON.stringify(b[id][k]) + ' -> ' + JSON.stringify(a[id][k]));
      }
    }
  }
  return out;
}
const GROWS = [/AuditLog$/, /Activity$/];
function watchDeletes(T) { const w = { deletes: [], real: T.route }; T.route = (m, u, b) => { if (m === 'DELETE') w.deletes.push(u); return w.real(m, u, b); }; return w; }

/* A client as live 1.281.1 leaves it: demo registers, a policy sent to two people (one has acknowledged),
   and a recorded ISM determination. */
async function buildClient() {
  const robot = await openRobotWindows(browser, oldBase, { count: 1 });
  const [a] = robot.pages;
  await seen(a);
  await robot.open(a); await robot.ready(a);
  await seedFromDemo(a);
  await a.evaluate(async () => {
    const SP = window.SpStore;
    await SP.addAttestations([
      { id: 'ATT-0001', campaign: 'CAMP-0001', docName: 'Test policy', docVersion: '1.0', docUrl: '', upn: 'one@x.com', userName: 'one', userId: 'oid-one', assigned: '2026-11-01', acknowledged: '2026-11-02', status: 'Acknowledged', note: '' },
      { id: 'ATT-0002', campaign: 'CAMP-0001', docName: 'Test policy', docVersion: '1.0', docUrl: '', upn: 'two@x.com', userName: 'two', userId: 'oid-two', assigned: '2026-11-01', acknowledged: '', status: 'Assigned', note: 'a note' }
    ]);
    await SP.setSetting('ismDeterminedBy', 'Old Person, CISO'); await SP.setSetting('ismDeterminedDate', '2026-11-01'); await SP.setSetting('ismDeterminationBasis', 'Old basis');
    await SP.setSetting('somethingElse', 'keep me');
  });
  return robot;
}
async function openNow(T, opts) {
  const robot = await openRobotWindows(browser, nowBuild, Object.assign({ count: 1, tenant: T }, opts || {}));
  const [a] = robot.pages;
  await seen(a);
  await robot.open(a); await robot.ready(a); await closeModal(a);
  return robot;
}
const USERS = ['one', 'two', 'three', 'four'];
const fakeDirectory = () => window.Graph.listTenantUsers = async () => ['one', 'two', 'three', 'four'].map((n) => ({ id: 'oid-' + n, upn: n + '@x.com', name: n, mail: n + '@x.com' }));
async function launchCampaign(page) {
  await page.evaluate(() => { window._docs = [{ id: 'D-1', name: 'Test policy', version: '1.0' }]; window.App.go('attestations'); window.App.toggleNewCampaign(); });
  await page.evaluate(() => { document.getElementById('campaignDoc').innerHTML = '<option value="D-1">Test policy</option>'; document.getElementById('campaignNotify').checked = false; window.App.launchCampaign(); });
  await page.locator('#modalBox.open').waitFor();
  const ask = await page.locator('#modalBox').innerText();
  await page.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Launch' }).click();
  return ask;
}

describe('a tenant built on 1.281.1, opened in this build', { skip: skipReason || false }, () => {
  test('upgrade: nothing written, nothing deleted, every field of every row the same', async (t) => {
    if (!oldBase) return t.skip('git cannot find 1.281.1 here');
    const old = await buildClient();
    const before = snapshot(old.T);
    assert.ok(Object.keys(before['Checkpoint Controls']).length >= 93, 'controls exist');
    assert.equal(Object.keys(before['Checkpoint Attestations']).length, 2);
    const T = old.T; await old.close();
    const del = watchDeletes(T); const mark = T.writes.length;
    const robot = await openNow(T);
    await until(() => false, 1500);
    const written = T.writes.slice(mark).filter((w) => !/AuditLog|Activity/.test(w.list));
    assert.deepEqual(written, [], 'opening wrote to SharePoint: ' + JSON.stringify(written).slice(0, 300));
    assert.deepEqual(del.deletes, []);
    assert.deepEqual(diff(before, snapshot(T), GROWS), []);
    assert.deepEqual(robot.pages[0]._errors || [], []);
    await robot.close();
  });

  test('failed save: controls a batch applied but reported as failed are not added twice, and no other row changes', async (t) => {
    if (!oldBase) return t.skip('git cannot find 1.281.1 here');
    const old = await buildClient();
    const T = old.T; await old.close();
    // A tenant missing 30 controls (built before they existed): remove them from SharePoint, remember the rest.
    const L = Object.values(T.lists).find((l) => l.name === 'Checkpoint Controls');
    const ids = Object.keys(L.items);
    const removed = ids.filter((_, i) => i % 3 === 0).slice(0, 30);
    removed.forEach((id) => { delete L.items[id]; });
    const before = snapshot(T);
    const del = watchDeletes(T);
    const robot = await openRobotWindows(browser, nowBuild, { count: 1, tenant: T });
    const [a] = robot.pages; await seen(a);
    await a.addInitScript(() => {
      // Half of every batch is applied but reported as failed.
      const wait = setInterval(() => { if (window.Graph && window.Graph.batch && !window.Graph.__flaky) { const real = window.Graph.batch; window.Graph.__flaky = true; window.Graph.batch = async (reqs, o) => { const res = await real(reqs, o); return res.map((r, i) => (i % 2 ? { status: 504, body: null } : r)); }; clearInterval(wait); } }, 5);
    });
    await robot.open(a); await robot.ready(a); await closeModal(a);
    await until(() => false, 1500);
    const rows = Object.values(L.items).map((i) => (i.fields.Framework || 'iso27001') + '|' + i.fields.Code);
    assert.equal(rows.length, new Set(rows).size, 'no control saved twice');
    assert.equal(rows.length, ids.length, 'every missing control was added exactly once');
    const after = snapshot(T);
    const changed = diff(before, after, GROWS).filter((d) => !/^Checkpoint Controls \S+ appeared$/.test(d));
    assert.deepEqual(changed, [], 'only new control rows appeared');
    assert.deepEqual(del.deletes, []);
    await robot.close();
  });

  test('stopped campaign run again, and two windows: nobody is asked twice; going back reads it all', async (t) => {
    if (!oldBase) return t.skip('git cannot find 1.281.1 here');
    const old = await buildClient();
    const T = old.T; await old.close();
    const before = snapshot(T);
    const del = watchDeletes(T);
    const robot = await openNow(T, { count: 2 });
    const [a, b] = robot.pages;
    for (const p of [b]) { await seen(p); await robot.open(p); await robot.ready(p); await closeModal(p); }
    for (const p of [a, b]) await p.evaluate(fakeDirectory);
    // Window a: the third save fails, so the campaign stops partway (new people three and four; one and two already have rows).
    await a.evaluate(() => {
      const real = window.Graph.g; window.__fail = true; let posts = 0;
      window.Graph.g = (url, o) => { if (window.__fail && o && String(o.method).toUpperCase() === 'POST' && /\/items$/.test(String(url)) && o.body && o.body.fields && /^ATT-/.test(o.body.fields.RefId || '') && ++posts >= 2) { const e = new Error('Graph 500'); e.status = 500; return Promise.reject(e); } return real(url, o); };
    });
    const ask1 = await launchCampaign(a);
    // 1.313.4: 'one' acknowledged v1.0 and 'two' has it open; neither is asked again (1.312.8 asked 'one' again).
    assert.match(ask1, /2 more already have a request for this version \(1 already acknowledged it\)/, 'two has an open request and one acknowledged it: neither is asked again');
    await until(async () => /Stopped partway/.test(await a.locator('#campaignLaunchStatus').innerText()));
    const afterStop = Object.values(T.lists).find((l) => l.name === 'Checkpoint Attestations');
    const n1 = Object.keys(afterStop.items).length;
    assert.ok(n1 >= 3, 'rows saved before it stopped are kept: ' + n1);
    // Window b (opened before any of this) sends the same policy to the same people at the same time.
    await b.evaluate(() => { window.__fail = false; });
    await launchCampaign(b);
    await until(() => Object.keys(afterStop.items).length >= 5 && false, 1500);
    // Window a tries again after its fault is gone.
    await a.evaluate(() => { window.__fail = false; });
    await launchCampaign(a);
    await until(() => false, 1500);
    const att = Object.values(afterStop.items).map((i) => i.fields);
    const open = att.filter((f) => f.Status !== 'Acknowledged');
    const perPerson = {};
    open.forEach((f) => { perPerson[f.UserUpn] = (perPerson[f.UserUpn] || 0) + 1; });
    assert.deepEqual(Object.values(perPerson).filter((n) => n > 1), [], 'nobody has two open requests: ' + JSON.stringify(perPerson));
    // 'one' acknowledged this version before, so has no new open request (the acknowledged row is untouched).
    assert.deepEqual(Object.keys(perPerson).sort(), USERS.filter((n) => n !== 'one').map((n) => n + '@x.com').sort(), 'everyone who had not acknowledged has one');
    assert.equal(new Set(att.map((f) => f.RefId)).size, att.length, 'every record number is its own');
    // The two rows 1.281.1 wrote are untouched.
    const snap = snapshot(T);
    const oldRows = diff({ 'Checkpoint Attestations': before['Checkpoint Attestations'] }, { 'Checkpoint Attestations': snap['Checkpoint Attestations'] }).filter((d) => !/appeared$/.test(d));
    assert.deepEqual(oldRows, [], 'the earlier records are unchanged');
    const other = diff(before, snap, GROWS.concat([/Attestations$/]));
    assert.deepEqual(other, [], 'no other list changed');
    assert.deepEqual(del.deletes, []);
    const nowRead = await a.evaluate(async () => (await window.SpStore.load()).attestations.map((x) => { const c = JSON.parse(JSON.stringify(x)); delete c._sp; return c; }).sort((p, q) => p.id.localeCompare(q.id)));
    await robot.close();
    // Going back: 1.281.1 reads the register this build saved, exactly as this build does.
    const back = await openRobotWindows(browser, oldBase, { count: 1, tenant: T });
    const [o] = back.pages; await seen(o); await back.open(o); await back.ready(o);
    const backRead = await o.evaluate(async () => (await window.SpStore.load()).attestations.map((x) => { const c = JSON.parse(JSON.stringify(x)); delete c._sp; return c; }).sort((p, q) => p.id.localeCompare(q.id)));
    // 1.281.1 does not read the account-id column (added later); SharePoint still holds it, so it is left out of this comparison.
    const noId = (rows) => rows.map((r) => { const c = { ...r }; delete c.userId; return c; });
    assert.deepEqual(noId(backRead), noId(nowRead));
    await back.close();
  });

  test('ISM determination: a refused save puts the old record back, and no other setting changes; going back reads it', async (t) => {
    if (!oldBase) return t.skip('git cannot find 1.281.1 here');
    const old = await buildClient();
    const T = old.T; await old.close();
    const before = snapshot(T);
    const robot = await openNow(T);
    const [a] = robot.pages;
    await a.evaluate(() => {
      const real = window.Graph.g;
      window.Graph.g = (url, o) => { const b = (o && o.body) || {}; if (o && String(o.method).toUpperCase() === 'PATCH' && b.SettingValue === 'New basis') { const e = new Error('Graph 500'); e.status = 500; return Promise.reject(e); } return real(url, o); };
      window.App.recordIsmDetermination();
    });
    await a.locator('#modalBox.open').waitFor();
    await a.fill('#modalBox input[type=text]', 'New Person, CEO'); await a.fill('#modalBox input[type=date]', '2026-12-20'); await a.fill('#modalBox textarea', 'New basis');
    await a.locator('#modalBox .m-btns .btn:not(.ghost)').click();
    await until(() => false, 2000);
    assert.deepEqual(diff(before, snapshot(T), GROWS), [], 'SharePoint holds exactly what it held before, including every other setting');
    // And it saves properly once SharePoint accepts it (a fresh window, no fault), changing only these three settings.
    await robot.close();
    const robot2 = await openNow(T);
    const [c] = robot2.pages;
    await c.evaluate(() => { window.App.recordIsmDetermination(); });
    await c.locator('#modalBox.open').waitFor();
    await c.fill('#modalBox input[type=text]', 'New Person, CEO'); await c.fill('#modalBox input[type=date]', '2026-12-20'); await c.fill('#modalBox textarea', 'New basis');
    await c.locator('#modalBox .m-btns .btn:not(.ghost)').click();
    await until(() => Object.values(T.lists).find((l) => l.name === 'Checkpoint Settings') && Object.values(Object.values(T.lists).find((l) => l.name === 'Checkpoint Settings').items).some((i) => i.fields.SettingValue === 'New basis'));
    const changed = diff(before, snapshot(T), GROWS);
    assert.equal(changed.length, 3, changed.join('; '));
    assert.ok(changed.every((d) => /Settings \S+\.SettingValue/.test(d)));
    const nowRead = await c.evaluate(async () => { const S = await window.SpStore.load(); return [S.settings.ismDeterminedBy, S.settings.ismDeterminedDate, S.settings.ismDeterminationBasis, S.settings.somethingElse]; });
    await robot2.close();
    const back = await openRobotWindows(browser, oldBase, { count: 1, tenant: T });
    const [o] = back.pages; await seen(o); await back.open(o); await back.ready(o);
    const backRead = await o.evaluate(async () => { const S = await window.SpStore.load(); return [S.settings.ismDeterminedBy, S.settings.ismDeterminedDate, S.settings.ismDeterminationBasis, S.settings.somethingElse]; });
    assert.deepEqual(backRead, nowRead);
    assert.deepEqual(nowRead, ['New Person, CEO', '2026-12-20', 'New basis', 'keep me']);
    await back.close();
  });
});
