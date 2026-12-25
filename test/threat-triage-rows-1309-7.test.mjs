// Saved threat advisory assessments are never dropped (1.309.7). They used to be cut to the newest 300 on
// every save, and lived in one setting row. Now they spread over up to twenty rows, a record keeps its row,
// and if every row is full the save is refused with a message. Older versions read the first row only.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import CheckpointLib from '../public/checkpoint/lib.js';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows } from './helpers/robot-user.mjs';

const L = CheckpointLib;
const rec = (i, extra) => Object.assign({ status: i % 5 === 0 ? 'affected' : 'na', note: 'Checked the register for advisory ' + i + ': ' + 'x'.repeat(150), by: 'Matt', date: '2026-0' + (1 + i % 9) + '-1' + (i % 9), actionId: i % 5 === 0 ? 'ACT-' + (100 + i) : '', title: 'Vendor Product ' + i }, extra || {});
const many = (n, from) => { const o = {}; for (let i = from || 0; i < (from || 0) + n; i++) o['CVE-2026-' + (10000 + i)] = rec(i); return o; };
const rowsOf = (writes) => Object.fromEntries(writes.map((w) => [w[0], JSON.parse(w[1])]));
const merge = (chunks, plan) => { const out = Object.assign({}, chunks); for (const [k, j] of plan.writes) out[k] = JSON.parse(j); return out; };
const idsIn = (chunks) => Object.values(chunks).flatMap((c) => Object.keys(c)).sort();

describe('threatTriagePlan (pure)', () => {
  const empty = () => L.threatTriageChunks({});
  test('600 records are all kept, spread over rows that each fit, with nothing dropped', () => {
    const all = many(600), p = L.threatTriagePlan(empty(), all);
    assert.equal(p.ok, true);
    const chunks = merge(empty(), p);
    assert.deepEqual(idsIn(chunks), Object.keys(all).sort());
    for (const [, j] of p.writes) assert.ok(j.length <= L.THREAT_TRIAGE_CHUNK_CHARS, 'a row fits');
    assert.ok(p.writes.length > 1 && p.writes[0][0] === 'threatIntelTriage');
    // Read back from settings, as the app does.
    const settings = Object.fromEntries(p.writes);
    assert.deepEqual(Object.keys(L.threatTriageRead(settings)).sort(), Object.keys(all).sort());
  });
  test('"affects us" records and records with an action are never dropped, however many there are', () => {
    const all = many(900); const p = L.threatTriagePlan(empty(), all);
    assert.equal(p.ok, true); const got = L.threatTriageRead(Object.fromEntries(p.writes));
    for (const [id, r] of Object.entries(all)) if (r.status === 'affected') assert.deepEqual(got[id], r, id);
  });
  test('a record keeps its row, and a new one goes where there is room, so older versions still see their first row', () => {
    const first = L.threatTriagePlan(empty(), many(300)); const chunks = merge(empty(), first);
    const before = JSON.stringify(chunks.threatIntelTriage);
    const all = Object.assign(L.threatTriageRead(Object.fromEntries(first.writes)), { 'CVE-2026-NEW': rec(1, { status: 'na' }) });
    const p = L.threatTriagePlan(chunks, all); assert.equal(p.ok, true);
    const after = merge(chunks, p);
    assert.deepEqual(idsIn(after), Object.keys(all).sort());
    const home = (c, id) => Object.keys(c).find((k) => id in c[k]);
    for (const id of Object.keys(chunks.threatIntelTriage)) assert.equal(home(after, id), 'threatIntelTriage', id + ' stayed put');
    assert.ok(JSON.stringify(after.threatIntelTriage).length >= before.length);
  });
  test('an old single row that holds more than a row can is split without losing any record, writing the rows that gain before the one that gives up', () => {
    const chunks = empty(); chunks.threatIntelTriage = many(350);
    assert.ok(JSON.stringify(chunks.threatIntelTriage).length > L.THREAT_TRIAGE_CHUNK_CHARS * 2);
    const p = L.threatTriagePlan(chunks, Object.assign({}, chunks.threatIntelTriage)); assert.equal(p.ok, true);
    assert.deepEqual(idsIn(merge(chunks, p)), Object.keys(chunks.threatIntelTriage).sort());
    const keys = p.writes.map((w) => w[0]); assert.equal(keys[keys.length - 1], 'threatIntelTriage', 'the row that gives records up is written last');
  });
  test('when every row is full the save is refused with a message, and nothing is written', () => {
    const p = L.threatTriagePlan(empty(), many(8000), L.THREAT_TRIAGE_CHUNK_CHARS);
    assert.equal(p.ok, false); assert.deepEqual(p.writes, []); assert.match(p.error, /full/);
  });
  test('nothing changes means nothing is written', () => {
    const first = L.threatTriagePlan(empty(), many(100)); const chunks = merge(empty(), first);
    assert.deepEqual(L.threatTriagePlan(chunks, L.threatTriageRead(Object.fromEntries(first.writes))).writes, []);
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let browser = null; const servers = [], dirs = [];
const serve = async (dir) => { const s = await startStaticServer(dir); servers.push(s); return s.baseUrl; };
if (!skipReason) { try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); } catch (e) { skipReason = 'Chromium not found'; } }
const nowBuild = skipReason ? null : await serve();
let oldBuild = null;
if (!skipReason) { try { const dir = mkdtempSync(join(tmpdir(), 'cp-1308-2-')); dirs.push(dir); execFileSync('sh', ['-c', 'git archive 72d67eb public | tar -x -C ' + dir], { stdio: 'pipe' }); oldBuild = await serve(join(dir, 'public')); } catch (e) { oldBuild = null; } }
after(async () => { if (browser) await browser.close(); servers.forEach((s) => s.server.close()); dirs.forEach((d) => rmSync(d, { recursive: true, force: true })); });
const until = async (fn, ms) => { for (let i = 0; i < (ms || 8000) / 50 && !(await fn()); i++) await new Promise((r) => setTimeout(r, 50)); };
const closeModal = (p) => p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
const feed = ['CVE-1', 'CVE-2', 'CVE-3'].map((c, i) => ({ cveId: c, vendor: 'Mitel', product: 'MiCollab ' + i, name: 'Flaw ' + i, description: 'd', dateAdded: '2026-12-0' + (i + 1), dueDate: '2026-12-2' + i, tags: ['general'], url: '', knownRansomwareUse: false }));
const stub = (page) => page.route(/Compliance365_Threat_Intel/, (route) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ updatedAt: '2026-12-24T01:00:00Z', items: feed }) }));
const setting = (robot, k) => { const r = robot.items('Settings').find((f) => f.SettingKey === k); return r ? r.SettingValue : undefined; };
const saved = (robot) => { const out = {}; for (const k of L.THREAT_TRIAGE_KEYS) { const v = setting(robot, k); if (v) Object.assign(out, JSON.parse(v)); } return out; };
async function openReady(robot, page) { await stub(page); await robot.open(page); await robot.ready(page); await until(() => false, 1500); await closeModal(page); }

describe('Threat intel: assessments past 300', { skip: skipReason || false }, () => {
  test('350 saved records from before: opening writes nothing; a batch adds two; all 352 are kept across rows; a refused save keeps everything; going back opens cleanly', async (t) => {
    if (!oldBuild) return t.skip('git cannot find the 1.308.2 build here');
    const legacy = many(350);
    const old = await openRobotWindows(browser, oldBuild, { count: 1 });
    const [o] = old.pages; await openReady(old, o);
    await o.evaluate((j) => window.SpStore.setSetting('threatIntelTriage', j), JSON.stringify(legacy));
    await until(() => !!setting(old, 'threatIntelTriage'));
    assert.equal(Object.keys(saved(old)).length, 350);
    const T = old.T; await old.close();
    const mark = T.writes.length;
    const robot = await openRobotWindows(browser, nowBuild, { count: 1, tenant: T });
    const [a] = robot.pages; await openReady(robot, a);
    assert.deepEqual(T.writes.slice(mark).filter((w) => /Settings|Audit/.test(w.list)), [], 'opening wrote nothing');
    await a.evaluate(() => window.App.go('threatintel')); await a.locator('.ti-row').first().waitFor();
    // A refused save first: nothing changes.
    const real = T.route; const before = JSON.stringify(Object.fromEntries(robot.items('Settings').map((f) => [f.SettingKey, f.SettingValue])));
    T.route = (m, u, b) => { if ((m === 'PATCH' || m === 'POST') && /\/items/.test(u) && /SettingValue|SettingKey/.test(JSON.stringify(b || {}))) { const e = new Error('503'); e.status = 503; throw e; } return real(m, u, b); };
    const batch = async () => {
      for (const id of ['CVE-1', 'CVE-2']) { await a.evaluate((id) => { const el = document.querySelector('input[data-id="' + id + '"]'); if (el && !el.checked) el.click(); }, id); await until(() => false, 300); }
      await a.waitForSelector('button[data-action="App.assessThreatBatch"]', { state: 'attached' }); await until(() => false, 800); await a.evaluate(() => document.querySelector('button[data-action="App.assessThreatBatch"]').click());
      const box = a.locator('#modalBox.open'); await box.waitFor();
      await box.locator('textarea').fill('Checked the asset register and admin centre: we run no Mitel products');
      await box.locator('input[type=checkbox]').check();
      await box.locator('.m-btns .btn:not(.ghost)').click();
    };
    await batch();
    await a.getByText('Nothing was recorded', { exact: false }).first().waitFor({ timeout: 60000 }); // the app retries a refused save for a while first
    T.route = real;
    assert.equal(JSON.stringify(Object.fromEntries(robot.items('Settings').map((f) => [f.SettingKey, f.SettingValue]))), before, 'a refused save changed nothing');
    assert.equal(Object.keys(saved(robot)).length, 350);
    // Now a real save.
    const logN = robot.items('AuditLog').length;
    await batch();
    await until(() => Object.keys(saved(robot)).length === 352 && (setting(robot, 'threatIntelTriage') || '').length <= L.THREAT_TRIAGE_CHUNK_CHARS, 30000); // the row that gives records up is written last
    const got = saved(robot);
    assert.equal(Object.keys(got).length, 352, 'all 350 old records and the two new ones are kept');
    for (const [id, r] of Object.entries(legacy)) assert.deepEqual(got[id], r, id + ' unchanged');
    assert.equal(got['CVE-1'].status, 'na'); assert.equal(got['CVE-1'].title, 'Mitel MiCollab 0');
    for (const k of L.THREAT_TRIAGE_KEYS) { const v = setting(robot, k); if (v) assert.ok(v.length <= L.THREAT_TRIAGE_CHUNK_CHARS, k + ' fits'); }
    assert.ok(setting(robot, 'threatIntelTriage2'), 'a second row is in use');
    await until(() => robot.items('AuditLog').slice(logN).filter((e) => e.Action === 'Threat advisory assessed').length === 2);
    assert.deepEqual(a._errors, []);
    // The screen shows the saved ones too.
    await a.evaluate(() => window.App.go('threatintel')); await a.locator('.ti-row').first().waitFor();
    assert.match(await a.locator('#tiKpiRow').innerText(), /Affecting us/);
    const mid = JSON.stringify(Object.fromEntries(robot.items('Settings').map((f) => [f.SettingKey, f.SettingValue]))); await robot.close();
    // Going back: the older build opens it and writes nothing; it reads the first row only, and the other rows are untouched.
    const back = await openRobotWindows(browser, oldBuild, { count: 1, tenant: T });
    const m3 = T.writes.length; await openReady(back, back.pages[0]);
    assert.deepEqual(T.writes.slice(m3).filter((w) => /Settings|Audit/.test(w.list)), [], 'the older build wrote just by opening');
    assert.equal(JSON.stringify(Object.fromEntries(back.items('Settings').map((f) => [f.SettingKey, f.SettingValue]))), mid, 'no row changed');
    assert.deepEqual(back.pages[0]._errors, []);
    await back.close();
  });
});
