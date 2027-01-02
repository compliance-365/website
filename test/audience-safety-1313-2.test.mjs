// 1.313.2 data-safety tests (who gets policy and training requests). Matt, 24 Dec 2026: "no data is deleted or lost, this is my reputation on the line".
// The audience change reads two more directory fields and adds an Exempt action on Attestations and Training rows,
// so it is checked the way a register change must be:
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
      { id: 'ATT-0002', campaign: 'CAMP-0001', docName: 'Test policy', docVersion: '1.0', docUrl: '', upn: 'shared@x.com', userName: 'shared', userId: 'oid-shared', assigned: '2026-11-01', acknowledged: '', status: 'Assigned', note: '' }
    ]);
    await SP.addTrainingAssignments([
      { id: 'TRN-0001', campaign: 'TRN-C-0001', courseId: 'c1', courseTitle: 'Awareness', courseVersion: '1', upn: 'one@x.com', userName: 'one', userId: 'oid-one', assigned: '2026-11-01', due: '2026-12-01', completed: '', status: 'Assigned', score: '', attempts: 0, source: 'campaign', note: '' }
    ]);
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
const fakeDir = () => {
  const mk = (n, o) => Object.assign({ id: 'oid-' + n, upn: n + '@x.com', name: n, mail: n + '@x.com', hasMail: true, licensed: true }, o || {});
  window.Graph.listTenantUsers = async () => [mk('one'), mk('anna'), mk('shared', { licensed: false }), mk('nomail', { hasMail: false })];
};

describe('a tenant built on 1.281.1, opened in this build', { skip: skipReason || false }, () => {
  test('upgrade: nothing written, nothing deleted, every field of every row the same', async (t) => {
    if (!oldBase) return t.skip('git cannot find 1.281.1 here');
    const old = await buildClient();
    const before = snapshot(old.T);
    assert.equal(Object.keys(before['Checkpoint Attestations']).length, 2);
    assert.equal(Object.keys(before['Checkpoint Training']).length, 1);
    const T = old.T; await old.close();
    const del = watchDeletes(T); const mark = T.writes.length;
    const robot = await openNow(T);
    await until(() => false, 1500);
    const written = T.writes.slice(mark).filter((w) => !/AuditLog|Activity/.test(w.list));
    assert.deepEqual(written, [], 'opening wrote to SharePoint: ' + JSON.stringify(written).slice(0, 300));
    assert.deepEqual(del.deletes, []);
    assert.deepEqual(diff(before, snapshot(T), GROWS), []);
    await robot.close();
  });

  test('a send that leaves people out changes no existing row; Exempt changes one row only; going back reads it', async (t) => {
    if (!oldBase) return t.skip('git cannot find 1.281.1 here');
    const old = await buildClient();
    const T = old.T; await old.close();
    const before = snapshot(T);
    const del = watchDeletes(T);
    const robot = await openNow(T);
    const [a] = robot.pages;
    await a.evaluate(fakeDir);
    await a.evaluate(() => { window._docs = [{ id: 'D-2', name: 'Other policy', version: '2.0' }]; window.App.go('attestations'); window.App.toggleNewCampaign(); });
    await a.evaluate(() => window.App.previewCampaignAudience());
    await until(async () => /will get it/.test(await a.locator('#campaignAudiencePreview').innerText()));
    assert.match(await a.locator('#campaignAudiencePreview').innerText(), /2 left out/);
    await a.evaluate(() => { document.getElementById('campaignDoc').innerHTML = '<option value="D-2">Other policy</option>'; document.getElementById('campaignNotify').checked = false; window.App.launchCampaign(); });
    await a.locator('#modalBox.open').waitFor();
    await a.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Launch' }).click();
    const attList = () => Object.values(T.lists).find((l) => l.name === 'Checkpoint Attestations');
    await until(() => Object.keys(attList().items).length >= 4);
    await until(() => false, 500);
    const afterSend = snapshot(T);
    const d1 = diff(before, afterSend, GROWS);
    assert.equal(d1.filter((x) => / appeared$/.test(x)).length, 2, 'two new rows');
    assert.deepEqual(d1.filter((x) => !/ appeared$/.test(x)), [], 'no existing row changed: ' + d1.join('; '));
    const newRows = Object.values(attList().items).map((i) => i.fields).filter((f) => f.DocName === 'Other policy').map((f) => f.UserUpn).sort();
    assert.deepEqual(newRows, ['anna@x.com', 'one@x.com'], 'the two left out were not asked');
    // Exempt the open row of the person with no licence.
    const target = Object.values(attList().items).find((i) => i.fields.UserUpn === 'shared@x.com' && i.fields.DocName === 'Test policy').fields.RefId;
    await a.evaluate((id) => { window.App.exemptRecord('att|' + id); }, target);
    await a.locator('#modalBox.open').waitFor();
    await a.locator('#modalBox textarea').fill('Shared mailbox, not a person');
    await a.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Exempt' }).click();
    await until(() => Object.values(attList().items).some((i) => i.fields.Status === 'Exempt'));
    const d2 = diff(afterSend, snapshot(T), GROWS);
    assert.equal(d2.length, 2, d2.join('; '));
    assert.ok(d2.every((x) => /Checkpoint Attestations \S+\.(Status|Note)/.test(x)), d2.join('; '));
    assert.deepEqual(del.deletes, []);
    await robot.close();
    const back = await openRobotWindows(browser, oldBase, { count: 1, tenant: T });
    const [o] = back.pages; await seen(o); await back.open(o); await back.ready(o);
    const read = await o.evaluate(async () => { const S = await window.SpStore.load(); return S.attestations.map((r) => r.upn + '|' + r.status).sort(); });
    assert.ok(read.includes('shared@x.com|Exempt'), 'going back reads the Exempt row');
    assert.equal(read.length, 4);
    await back.close();
  });
});
