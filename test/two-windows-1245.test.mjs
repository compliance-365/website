// Checkpoint 1.245.0: two windows open at once.
//
// MineGuard, 6 Dec 2026: two Checkpoint windows (a person's browser and
// an AI agent's browser) were open together. Each took the next number
// from the registers it loaded when it opened, so both saved ACT-038 to
// ACT-042, R-024 and UPD-0013/14, and Checkpoint finds a record by the
// first match. The same root caused the 1.235.0 owner wipe. Earlier
// bug hunts tested one window at a time; this file tests two, against
// one shared fake SharePoint (test/helpers/two-windows.mjs).
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import CheckpointLib from '../public/checkpoint/lib.js';
import { startStaticServer, openTwoWindows } from './helpers/two-windows.mjs';

const L = CheckpointLib;
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
const store = readFileSync(new URL('../public/checkpoint/store.js', import.meta.url), 'utf8');

describe('next free number', () => {
  test('refIdParts and floors', () => {
    assert.deepEqual(L.refIdParts('ACT-038'), { prefix: 'ACT-', num: 38, width: 3 });
    assert.deepEqual(L.refIdParts('UPD-0013'), { prefix: 'UPD-', num: 13, width: 4 });
    assert.equal(L.refIdParts('A.5.15'), null);
    assert.deepEqual(L.idFloorsFrom(['ACT-001', 'ACT-080', 'R-030', 'x']), { 'ACT-': 80, 'R-': 30 });
  });
  test('the next number counts what SharePoint holds, not only this window', () => {
    const stale = [{ id: 'ACT-036' }, { id: 'ACT-037' }];
    assert.equal(L.maxRefNum(stale, 0), 37);
    assert.equal(L.maxRefNum(stale, 42), 42, 'another window saved up to ACT-042');
    assert.equal(L.maxRefNum([], undefined), 0);
  });
  test('every register numbers through regMax or nextRegId (no allocator reads only its own window)', () => {
    assert.doesNotMatch(app, /S\.\w+ \|\| \[\]\)\.reduce\(function \(m, \w+\) \{ var \w+ = parseInt\(String\(\w+\.id\)/);
    assert.doesNotMatch(app, /\bS\.\w+\.reduce\(function \(m, \w+\) \{ var \w+ = parseInt\(String\(\w+\.id\)/);
    assert.match(app, /function nextRegId\(list, prefix\) \{\s*return prefix \+ String\(regMax\(list, prefix\) \+ 1\)/);
    for (const p of ['UPD-', 'TRN-', 'ATT-']) assert.match(app, new RegExp("Store\\.idFloor\\('" + p + "'\\)"));
  });
  test('a new record is checked against SharePoint before it is saved', () => {
    // 1.302.0: the same check, after first looking for this window's own earlier add whose reply was lost.
    assert.match(store, /if \(guarded\) await checkIdFree\(k, \[fields\.RefId\]\);/);
    assert.match(store, /await checkIdFree\('Training'/);
    assert.match(store, /await checkIdFree\('Attestations'/);
  });
});

// Ekin's register, as it was on 6 Dec.
function mineguard() {
  const t = (h) => '2026-12-06T0' + h + ':00:00Z';
  const firstTitles = ['Finish the Azure DevOps pipeline migration', 'Add a ZAP baseline scan on staging', 'Clear the older vulnerability backlog', 'Check GitHub alerts and monitoring', 'Upload evidence against the Annex A controls'];
  const secondTitles = ['Security checks not required in four repositories', 'Decision: Semgrep CE instead of CodeQL', 'Decision: run both secret scanners', 'Decision: DAST (ZAP) approach', "Confirm the two superusers' sign-in addresses"];
  const actions = [{ id: 'ACT-080', title: 'Older action', _created: '2026-11-01T00:00:00Z', _sp: 1 }];
  firstTitles.forEach((title, i) => actions.push({ id: 'ACT-0' + (38 + i), title, _created: t(1), _sp: 10 + i }));
  secondTitles.forEach((title, i) => actions.push({ id: 'ACT-0' + (38 + i), title, risk: i === 0 ? 'R-024' : '', _created: t(5), _sp: 20 + i }));
  return {
    risks: [
      { id: 'R-030', title: 'Highest risk', _created: '2026-11-01T00:00:00Z', _sp: 1 },
      { id: 'R-024', title: 'AI agent (Claude) working with staff sign-ins', actions: ['ACT-038'], _created: t(1), _sp: 5 },
      { id: 'R-024', title: 'Known vulnerability in nanoid 2.1.11, accepted as an exception', actions: [], _created: t(5), _sp: 9 }
    ],
    actions,
    actionUpdates: [
      { id: 'UPD-0012', action: 'ACT-040', note: 'Earlier', _created: '2026-12-01T00:00:00Z', _sp: 1 },
      { id: 'UPD-0013', action: 'ACT-039', note: 'ZAP baseline scheduled', _created: t(2), _sp: 2 },
      { id: 'UPD-0014', action: 'ACT-038', note: 'Azure DevOps pipelines moved', _created: t(2), _sp: 3 },
      { id: 'UPD-0013', action: 'ACT-041', note: 'Chose ZAP for DAST', _created: t(6), _sp: 4 },
      { id: 'UPD-0014', action: 'ACT-042', note: 'Superuser sign-ins confirmed', _created: t(6), _sp: 5 },
      { id: 'UPD-0015', action: 'ACT-039', note: 'Unclear which', _created: t(7), _sp: 6 }
    ]
  };
}

describe('duplicateRepairPlan (MineGuard, 6 Dec)', () => {
  const data = mineguard();
  const plan = L.duplicateRepairPlan(data, { 'ACT-': 80, 'R-': 30, 'UPD-': 20 });
  test('finds each shared ID, oldest record first', () => {
    assert.deepEqual(plan.groups.map((g) => g.id).sort(), ['ACT-038', 'ACT-039', 'ACT-040', 'ACT-041', 'ACT-042', 'R-024', 'UPD-0013', 'UPD-0014']);
    const g = plan.groups.find((x) => x.id === 'ACT-041');
    assert.equal(g.copies[0].title, 'Check GitHub alerts and monitoring');
  });
  test('renumbers the later records to the next free numbers, keeping width', () => {
    const r = Object.fromEntries(plan.renumber.map((x) => [x.title.slice(0, 20), x.newId]));
    assert.equal(r['Known vulnerability '], 'R-031');
    assert.deepEqual(plan.renumber.filter((x) => x.key === 'actions').map((x) => x.newId), ['ACT-081', 'ACT-082', 'ACT-083', 'ACT-084', 'ACT-085']);
    assert.deepEqual(plan.renumber.filter((x) => x.key === 'actionUpdates').map((x) => x.newId), ['UPD-0021', 'UPD-0022']);
    assert.ok(plan.renumber.every((x) => x.firstTitle), 'shows which record keeps the ID');
  });
  test('the later updates go with the later actions; earlier ones stay', () => {
    const ref = (note) => plan.refs.find((r) => r.key === 'actionUpdates' && r.rec.note === note);
    const dast = ref('Chose ZAP for DAST');
    assert.equal(dast.options[dast.pick].id, 'ACT-084');
    assert.equal(dast.options[dast.pick].title, 'Decision: DAST (ZAP) approach');
    assert.equal(dast.recId, 'UPD-0021', 'labelled with its new number');
    assert.equal(dast.sure, true);
    const su = ref('Superuser sign-ins confirmed');
    assert.equal(su.options[su.pick].id, 'ACT-085');
    const zap = ref('ZAP baseline scheduled');
    assert.equal(zap.options[zap.pick].id, 'ACT-039');
    assert.equal(zap.sure, true, 'made before the later record existed');
    const unclear = ref('Unclear which');
    assert.equal(unclear.pick, 0);
    assert.equal(unclear.sure, false, 'asks the person to check');
    const early = ref('Earlier');
    assert.deepEqual([early.pick, early.sure], [0, true], 'an update from before 6 Dec stays on the first ACT-040');
  });
  test('links between the later records follow them', () => {
    const lr = plan.refs.find((r) => r.key === 'actions' && r.field === 'risk');
    assert.equal(lr.options[lr.pick].id, 'R-031');
    const rr = plan.refs.find((r) => r.key === 'risks' && r.rec.title.startsWith('AI agent'));
    assert.equal(rr.options[rr.pick].id, 'ACT-038');
  });
  test('nothing to do when every ID is unique', () => {
    assert.deepEqual(L.duplicateRepairPlan({ actions: [{ id: 'ACT-001' }, { id: 'ACT-002' }] }, {}).renumber, []);
  });
});

describe('mergeSettingValue', () => {
  const j = JSON.stringify;
  test('keeps the other window\'s list entries and adds this window\'s', () => {
    const base = j([{ id: 'SR-001', status: 'Held' }]);
    const server = j([{ id: 'SR-001', status: 'Held' }, { id: 'SR-002', status: 'Prepared' }]);
    const mine = j([{ id: 'SR-001', status: 'Held', notes: 'x' }, { id: 'A' }]);
    assert.deepEqual(JSON.parse(L.mergeSettingValue(base, server, mine)), [{ id: 'SR-001', status: 'Held', notes: 'x' }, { id: 'SR-002', status: 'Prepared' }, { id: 'A' }]);
  });
  test('removes only what this window removed', () => {
    assert.equal(L.mergeSettingValue(j(['a', 'b']), j(['a', 'b', 'c']), j(['a'])), j(['a', 'c']));
  });
  test('objects: keys changed here win, other keys keep the other window\'s value', () => {
    assert.deepEqual(JSON.parse(L.mergeSettingValue(j({ a: 1, b: 1 }), j({ a: 1, b: 2, c: 3 }), j({ a: 5, b: 1 }))), { a: 5, b: 2, c: 3 });
  });
  test('a row another window made after this one loaded', () => {
    assert.equal(L.mergeSettingValue(undefined, j([{ id: 'SR-001' }]), j([{ id: 'SR-009' }])), j([{ id: 'SR-001' }, { id: 'SR-009' }]));
  });
  test('unchanged elsewhere, or a plain value: this window\'s value', () => {
    assert.equal(L.mergeSettingValue('x', 'x', 'y'), 'y');
    assert.equal(L.mergeSettingValue('30', '60', '90'), '90');
    assert.equal(L.mergeSettingValue('[1]', '[1,2]', '[1]'), '[1,2]', 'nothing changed here keeps the other window');
  });
});

describe('the repair in the app', () => {
  test('fixDuplicateIds is a mutating action with its card on both registers', () => {
    assert.match(app, /'restoreFromAuditLog', 'fixDuplicateIds',/);
    const html = readFileSync(new URL('../public/checkpoint/index.html', import.meta.url), 'utf8');
    assert.match(html, /id="riskDupIds"/); assert.match(html, /id="actDupIds"/);
    assert.match(app, /audit\('Duplicate ID renumbered'/);
    assert.match(app, /audit\('Link moved to renumbered record'/);
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let srv = null, browser = null;
if (!skipReason) {
  srv = await startStaticServer();
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });

const act = (id, title) => ({ id, title, risk: '', control: '', pr: 'Medium', owner: 'Ekin', due: '2026-12-20', status: 'Open', src: 'Manual entry' });

describe('two windows, one SharePoint', { skip: skipReason || false }, () => {
  test('a window opened earlier cannot save a number the other window used', async () => {
    const t = await openTwoWindows(browser, srv.baseUrl);
    await t.load(t.a); await t.load(t.b);
    await t.a.evaluate((a) => window.SpStore.addAction(a), act('ACT-001', 'Saved by the person'));
    const r = await t.b.evaluate(async (a) => {
      try { await window.SpStore.addAction(a); return { saved: true }; } catch (e) { return { message: e.message, userFacing: !!e.userFacing, floor: window.SpStore.idFloor('ACT-') }; }
    }, act('ACT-001', 'Saved by the agent'));
    assert.equal(r.saved, undefined, 'the stale window must not save ACT-001 again');
    assert.equal(r.userFacing, true);
    assert.match(r.message, /ACT-001 is already in use.*Nothing was saved/);
    assert.equal(r.floor, 1, 'the next try counts ACT-001');
    assert.deepEqual(t.items('Actions').map((f) => f.RefId), ['ACT-001']);
    assert.deepEqual(t.problems, []);
    await t.close();
  });

  test('the background check lets the stale window number past the other window', async () => {
    const t = await openTwoWindows(browser, srv.baseUrl);
    await t.load(t.a); await t.load(t.b);
    await t.a.evaluate((a) => window.SpStore.addAction(a), act('ACT-001', 'A'));
    const floor = await t.b.evaluate(async () => { await window.SpStore.syncIds(['Actions']); return window.SpStore.idFloor('ACT-'); });
    assert.equal(floor, 1);
    await t.close();
  });

  test('a stale window changing one field keeps the other window\'s edits', async () => {
    const t = await openTwoWindows(browser, srv.baseUrl);
    await t.a.evaluate((a) => window.SpStore.load().then(() => window.SpStore.addAction(a)), act('ACT-001', 'Original'));
    await t.load(t.a); await t.load(t.b);
    await t.a.evaluate(async () => { const a = window.__S.actions[0]; a.title = 'Retitled by the person'; a.owner = 'Cem'; await window.SpStore.updateAction(a); });
    t.writes.length = 0;
    await t.b.evaluate(async () => { const a = window.__S.actions[0]; a.status = 'Done'; await window.SpStore.updateAction(a); });
    assert.deepEqual(t.writes.map((w) => w.body), [{ Status: 'Done' }], 'only what this window changed is sent');
    const row = t.items('Actions')[0];
    assert.equal(row.Title, 'Retitled by the person');
    assert.equal(row.Owner, 'Cem');
    assert.equal(row.Status, 'Done');
    await t.close();
  });

  test('a stale window saving a setting keeps the other window\'s entries, and never makes a second row', async () => {
    const t = await openTwoWindows(browser, srv.baseUrl);
    await t.load(t.a); await t.load(t.b);
    // Neither window had the row when it loaded: both create it.
    await t.a.evaluate(() => window.SpStore.setSetting('securityReviews', JSON.stringify([{ id: 'SR-001', status: 'Held' }])));
    await t.b.evaluate(() => window.SpStore.setSetting('securityReviews', JSON.stringify([{ id: 'SR-009', status: 'Prepared' }])));
    let rows = t.items('Settings').filter((f) => f.SettingKey === 'securityReviews');
    assert.equal(rows.length, 1, 'one row per setting');
    assert.deepEqual(JSON.parse(rows[0].SettingValue).map((x) => x.id), ['SR-001', 'SR-009']);
    // Window A still holds its own older copy and adds another entry.
    await t.a.evaluate(() => window.SpStore.setSetting('securityReviews', JSON.stringify([{ id: 'SR-001', status: 'Held' }, { id: 'SR-002', status: 'Prepared' }])));
    rows = t.items('Settings').filter((f) => f.SettingKey === 'securityReviews');
    assert.deepEqual(JSON.parse(rows[0].SettingValue).map((x) => x.id), ['SR-001', 'SR-009', 'SR-002']);
    assert.deepEqual(t.problems, []);
    await t.close();
  });

  test('duplicates saved before 1.245.0 are renumbered and their updates moved, in SharePoint', async () => {
    const t = await openTwoWindows(browser, srv.baseUrl);
    await t.load(t.a);
    const at = (h) => () => '2026-12-06T0' + h + ':00:00Z';
    t.seed('Actions', [{ Title: 'Add a ZAP baseline scan on staging', RefId: 'ACT-039', Status: 'Open' }], at(1));
    t.seed('Actions', [{ Title: 'Decision: Semgrep CE instead of CodeQL', RefId: 'ACT-039', Status: 'Open' }], at(5));
    t.seed('ActionUpdates', [{ Title: 'UPD-0013', RefId: 'UPD-0013', ActionRef: 'ACT-039', Note: 'ZAP baseline scheduled' }], at(2));
    t.seed('ActionUpdates', [{ Title: 'UPD-0013', RefId: 'UPD-0013', ActionRef: 'ACT-039', Note: 'Semgrep chosen' }], at(6));
    await t.load(t.b);
    const r = await t.b.evaluate(async () => {
      const L = window.CheckpointLib, S = window.__S;
      await window.SpStore.syncIds(['Actions', 'ActionUpdates']);
      const plan = L.duplicateRepairPlan(S, window.SpStore.idFloors());
      for (const x of plan.renumber) await window.SpStore.renumberRecord(x.key, x.rec, x.newId);
      for (const ref of plan.refs) {
        const to = ref.options[ref.pick].id;
        if (to !== ref.id && ref.key === 'actionUpdates') await window.SpStore.relinkActionUpdate(ref.rec, to);
      }
      return { renumber: plan.renumber.map((x) => x.oldId + '>' + x.newId), dupsLeft: L.findDuplicateIds(S).length };
    });
    assert.deepEqual(r.renumber, ['ACT-039>ACT-040', 'UPD-0013>UPD-0014']);
    assert.equal(r.dupsLeft, 0);
    const acts = Object.fromEntries(t.items('Actions').map((f) => [f.Title, f.RefId]));
    assert.equal(acts['Decision: Semgrep CE instead of CodeQL'], 'ACT-040');
    assert.equal(acts['Add a ZAP baseline scan on staging'], 'ACT-039');
    const upd = Object.fromEntries(t.items('ActionUpdates').map((f) => [f.Note, f]));
    assert.equal(upd['Semgrep chosen'].RefId, 'UPD-0014');
    assert.equal(upd['Semgrep chosen'].Title, 'UPD-0014');
    assert.equal(upd['Semgrep chosen'].ActionRef, 'ACT-040');
    assert.equal(upd['ZAP baseline scheduled'].ActionRef, 'ACT-039');
    // Window A, still open from before, now can't reuse ACT-040 either.
    const again = await t.a.evaluate(async (a) => { try { await window.SpStore.addAction(a); return 'saved'; } catch (e) { return e.message; } }, act('ACT-040', 'x'));
    assert.match(again, /ACT-040 is already in use/);
    assert.deepEqual(t.problems, []);
    for (const p of [t.a, t.b]) assert.deepEqual(p._errors, []);
    await t.close();
  });
});

describe('Review and fix, in the app', { skip: skipReason || false }, () => {
  test('the card shows, the person reviews, records are renumbered and logged', async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(srv.baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.evaluate(() => window.App.go('actions'));
    assert.equal(await page.locator('#actDupIds .proposed-card').count(), 0, 'no card when every ID is unique');
    const KEY = 'checkpoint-demo-v8';
    await page.evaluate((k) => {
      const S = JSON.parse(localStorage.getItem(k));
      S.actions.forEach((a) => { a._created = '2026-11-01T00:00:00Z'; });
      S.actions.push({ id: 'ACT-002', title: 'Decision: Semgrep CE instead of CodeQL', risk: '', control: '', pr: 'Medium', owner: 'Ekin', due: '2026-12-20', status: 'Open', src: 'Manual entry', _created: '2026-12-06T05:00:00Z' });
      S.actionUpdates.push({ id: 'UPD-0099', action: 'ACT-002', date: '2026-12-06', note: 'Semgrep chosen', status: 'Open', author: 'Ekin', _created: '2026-12-06T06:00:00Z' });
      localStorage.setItem(k, JSON.stringify(S));
    }, KEY);
    await page.reload({ waitUntil: 'networkidle' });
    await page.evaluate(() => window.App.go('actions'));
    const card = page.locator('#actDupIds .proposed-card');
    await card.waitFor();
    assert.match(await card.innerText(), /1 record shares its ID with another record/);
    assert.match(await card.innerText(), /ACT-002/);
    await card.locator('button[data-action="App.fixDuplicateIds"]').click();
    await page.waitForSelector('#modalBox table');
    const modal = await page.locator('#modalBox').innerText();
    assert.match(modal, /Decision: Semgrep CE instead of CodeQL/);
    assert.match(modal, /UPD-0099 \(Semgrep chosen\) links to ACT-002 \(please check\)/, 'made after both records: the person decides');
    await page.locator('#modalBox').getByLabel(/UPD-0099/).selectOption('1');
    assert.match(modal, /R-001 \(Supplier access[^)]*\) links to ACT-002/, 'the risk that lists ACT-002 is asked about too');
    await page.locator('#modalBox').getByRole('button', { name: 'Fix 1 record', exact: true }).click();
    await page.waitForFunction(() => !document.querySelector('#actDupIds .proposed-card'));
    const s2 = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
    const moved = s2.actions.find((a) => a.title === 'Decision: Semgrep CE instead of CodeQL');
    assert.notEqual(moved.id, 'ACT-002');
    assert.match(moved.id, /^ACT-\d{3}$/);
    assert.equal(s2.actions.filter((a) => a.id === 'ACT-002').length, 1);
    assert.equal(s2.actionUpdates.find((u) => u.id === 'UPD-0099').action, moved.id);
    const log = s2.auditLog.map((e) => e.action);
    assert.ok(log.includes('Duplicate ID renumbered'));
    assert.ok(log.includes('Link moved to renumbered record'));
    assert.deepEqual(errors, []);
    await page.close();
  });
});

describe('two windows editing the same policy', { skip: skipReason || false }, () => {
  test('a policy saved in both windows stays one draft', async () => {
    const t = await openTwoWindows(browser, srv.baseUrl);
    await t.load(t.a); await t.load(t.b);
    const d = (who) => ({ docName: 'Information Security Policy', tplId: 'infosec', content: { by: who }, updatedBy: who, updatedDate: '2026-12-08' });
    await t.a.evaluate((x) => window.SpStore.savePolicyDraft(x), d('Ekin'));
    await t.b.evaluate((x) => window.SpStore.savePolicyDraft(x), d('Agent'));
    const rows = t.items('PolicyDrafts').filter((f) => f.DocName === 'Information Security Policy');
    assert.equal(rows.length, 1);
    assert.equal(JSON.parse(rows[0].Content).by, 'Agent', 'the later save is the current draft');
    assert.deepEqual(t.problems, []);
    await t.close();
  });
});
