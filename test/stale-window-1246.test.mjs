// Checkpoint 1.246.0: Ekin's five MineGuard issues (8 Dec 2026).
//
// 1. A window opened earlier changed control statuses on the strength of
//    what it saw when it opened (A.5.3: an older window's evidence-folder
//    sync moved a just-verified Implemented control to In progress and
//    swapped its evidence link). Every save now re-reads the row and
//    refuses a field someone else changed. "Find changes with no audit
//    entry" compares SharePoint's saved versions with the audit log.
// 2. Objectives could not be deleted.
// 3. Licence probes: a throttled answer is asked again and not remembered.
// 4. The posture scan wrote each check over a control's evidence link in
//    turn; now one record per control, one audit entry.
// 5. Scan suggestions say which checks they rest on; SPF/DMARC no longer
//    map to A.8.20.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import CheckpointLib from '../public/checkpoint/lib.js';
import { startStaticServer, openTwoWindows } from './helpers/two-windows.mjs';

const L = CheckpointLib;
const read = (f) => readFileSync(new URL('../public/checkpoint/' + f, import.meta.url), 'utf8');
const app = read('app.js'), store = read('store.js'), graph = read('graph.js'), index = read('index.html');

describe('fieldConflicts', () => {
  test('a field another window changed since this one read it is a conflict', () => {
    const base = { Status: 'Not started', EvidenceUrl: '' };
    const now = { Status: 'Implemented', EvidenceUrl: 'https://x/verified.pdf' };
    assert.deepEqual(L.fieldConflicts(base, now, { Status: 'In progress', EvidenceUrl: 'https://x/folder' }), ['Status', 'EvidenceUrl']);
  });
  test('a field nobody else touched is not a conflict', () => {
    assert.deepEqual(L.fieldConflicts({ Owner: 'Ekin', Status: 'Open' }, { Owner: 'Ekin', Status: 'Done' }, { Owner: 'Cem' }), []);
  });
  test('already the value being sent: no conflict', () => {
    assert.deepEqual(L.fieldConflicts({ Status: 'Open' }, { Status: 'Done' }, { Status: 'Done' }), []);
  });
  test('SharePoint\'s shapes compare equal to what Checkpoint sent', () => {
    assert.equal(L.normFieldValue(null), '');
    assert.equal(L.normFieldValue('2026-12-07T00:00:00Z'), '2026-12-07');
    assert.equal(L.normFieldValue(true), 'true');
    assert.equal(L.normFieldValue('a\r\nb '), 'a\nb');
    assert.deepEqual(L.fieldConflicts({ LastVerified: '2026-12-07', Applicable: true, Owner: '' }, { LastVerified: '2026-12-07T00:00:00Z', Applicable: true, Owner: null }, { LastVerified: '2026-12-08', Applicable: false, Owner: 'Cem' }), []);
  });
  test('no base (a row this window created) never conflicts; a column not read back is not treated as changed', () => {
    assert.deepEqual(L.fieldConflicts(undefined, { Status: 'x' }, { Status: 'y' }), []);
    assert.deepEqual(L.fieldConflicts({ Status: 'a' }, {}, { Status: 'b' }), []);
  });
});

describe('unloggedFieldChanges (MineGuard, 6-7 Dec)', () => {
  const v = (at, fields, by) => ({ at, by: by || 'Ekin', fields });
  const records = [
    { key: 'iso27001|A.7.9', kind: 'Control', versions: [
      v('2026-12-05T01:00:00Z', { Status: 'Implemented', Owner: 'Ekin' }),
      v('2026-12-06T08:07:00Z', { Status: 'In progress', Owner: 'Ekin' })
    ] },
    { key: 'iso27001|A.5.3', kind: 'Control', versions: [
      v('2026-12-07T09:21:00Z', { Status: 'Implemented', EvidenceUrl: 'https://x/v.pdf' }),
      v('2026-12-07T09:23:00Z', { Status: 'In progress', EvidenceUrl: 'https://x/folder' })
    ] },
    { key: 'iso27001|A.5.15', kind: 'Control', versions: [
      v('2026-12-06T02:00:00Z', { Owner: 'Ekin' }),
      v('2026-12-06T03:00:00Z', { Owner: 'Ekin Yilmaz' })
    ] }
  ];
  const log = [
    { action: 'Control status changed', targetId: 'iso27001|A.5.3', entryDateTime: '2026-12-07T09:23:01Z' },
    { action: 'Evidence link changed', targetId: 'iso27001|A.5.3', entryDateTime: '2026-12-07T09:23:01Z' },
    { action: 'Owners matched to directory', targetId: 'owners', entryDateTime: '2026-12-06T03:00:05Z' }
  ];
  test('a status change with no audit entry is listed, with who and when', () => {
    const rows = L.unloggedFieldChanges(records, log, {});
    assert.deepEqual(rows.map((r) => r.key + ' ' + r.label + ' ' + r.before + '>' + r.after), ['iso27001|A.7.9 Status Implemented>In progress']);
    assert.equal(rows[0].by, 'Ekin');
    assert.equal(rows[0].at, '2026-12-06T08:07:00Z');
  });
  test('a logged change, or an owner change covered by a bulk entry, is not listed', () => {
    const rows = L.unloggedFieldChanges(records, log, {});
    assert.ok(!rows.some((r) => r.key === 'iso27001|A.5.3'));
    assert.ok(!rows.some((r) => r.key === 'iso27001|A.5.15'));
  });
  test('an entry for the wrong field does not cover the change', () => {
    const onlyStatus = log.filter((e) => e.action !== 'Evidence link changed');
    const rows = L.unloggedFieldChanges(records, onlyStatus, {});
    assert.ok(rows.some((r) => r.key === 'iso27001|A.5.3' && r.field === 'EvidenceUrl'));
  });
  test('an entry far from the save does not cover it, and the date range applies', () => {
    const late = [{ action: 'Control status changed', targetId: 'iso27001|A.7.9', entryDateTime: '2026-12-06T10:00:00Z' }];
    assert.equal(L.unloggedFieldChanges(records.slice(0, 1), late, {}).length, 1);
    assert.equal(L.unloggedFieldChanges(records.slice(0, 1), [], { from: '2026-12-07', to: '2026-12-08' }).length, 0);
  });
});

describe('scanEvidenceGroups (A.8.5 changed six times in 30 seconds)', () => {
  const cap = (id) => ({ checkId: id, label: id, result: 'pass', url: 'https://x/' + id + '.json' });
  const map = { 'mfa-all': ['iso27001|A.5.15', 'iso27001|A.8.5'], legacy: ['iso27001|A.8.5', 'iso27001|A.5.15'], 'ca-tou': ['iso27001|A.5.10'], 'mfa-registration': ['iso27001|A.8.5', 'iso27001|A.5.17'] };
  test('each control gets one record listing every check behind it', () => {
    const groups = L.scanEvidenceGroups(['mfa-all', 'legacy', 'ca-tou', 'mfa-registration'].map(cap), (id) => map[id]);
    const byControl = {};
    groups.forEach((g) => g.controls.forEach((c) => { assert.equal(byControl[c], undefined, c + ' appears once'); byControl[c] = g.checkIds; }));
    assert.deepEqual(byControl['iso27001|A.8.5'], ['legacy', 'mfa-all', 'mfa-registration']);
    assert.deepEqual(byControl['iso27001|A.5.10'], ['ca-tou']);
  });
  test('controls with the same checks share one record', () => {
    const groups = L.scanEvidenceGroups(['mfa-all', 'legacy'].map(cap), (id) => map[id]);
    assert.equal(groups.length, 1);
    assert.deepEqual(groups[0].controls, ['iso27001|A.5.15', 'iso27001|A.8.5']);
  });
  test('a check with no file is left out', () => {
    assert.deepEqual(L.scanEvidenceGroups([{ checkId: 'ca-tou', result: 'pass' }], (id) => map[id]), []);
  });
});

describe('scan suggestions say what they rest on', () => {
  test('the checks and their results, with a caveat before Implemented', () => {
    const s = L.suggestionBasis([{ label: 'Email SPF', result: 'pass' }, { label: 'Email DMARC', result: 'pass' }], 'Implemented');
    assert.match(s, /Based on 2 automated checks: Email SPF \(passed\); Email DMARC \(passed\)\./);
    assert.match(s, /sees only these settings, not the whole control/);
    assert.doesNotMatch(L.suggestionBasis([{ label: 'x', result: 'fail' }], 'Not started'), /whole control/);
  });
  test('the card and the audit entry use it', () => {
    assert.match(app, /suggestionBasis\(suggestionChecks\(p\), p\.to\)/);
    assert.doesNotMatch(app, /\(scan-suggested, practitioner-confirmed\)/);
    assert.match(app, /' \(scan-suggested from ' \+ p\.checkLabel \+ ', practitioner-confirmed\)'/);
    // lib.js still reads the new wording as a scan-suggested change.
    assert.ok(read('lib.js').includes('(automated|scan-suggested|'));
  });
  test('email SPF and DMARC no longer map to A.8.20', () => {
    assert.match(store, /'email-spf': \['A\.5\.14'\],/);
    assert.match(store, /'email-dmarc': \['A\.5\.14'\],/);
  });
});

describe('in the code', () => {
  test('every update is checked against SharePoint first', () => {
    assert.match(store, /await refuseStaleWrite\(k, itemId, base, send,/);
    assert.match(store, /await refuseStaleWrite\(k, rec\._sp, rowBase\.get\(rec\), send,/);
    assert.match(store, /err\.staleWindow = true/);
  });
  test('automatic saves log only after they are saved', () => {
    const sync = app.slice(app.indexOf('async function applyEvidenceFolderLinks'), app.indexOf('async function syncEvidenceFolders'));
    assert.ok(sync.indexOf('Store.updateControl(r)') < sync.indexOf("audit('Evidence link changed'"), 'save before audit');
    const scan = app.slice(app.indexOf('async function captureAutoEvidence'), app.indexOf('async function sha256Hex'));
    assert.match(scan, /scanEvidenceGroups/);
    assert.equal((scan.match(/audit\('Control verified'/g) || []).length, 1);
    assert.doesNotMatch(scan, /audit\('Evidence link changed'/, 'one entry per control, not two');
  });
  test('objectives can be deleted, guarded and logged', () => {
    assert.match(app, /'editObjective', 'deleteObjective'/);
    assert.match(app, /'updateObjective', 'deleteObjective',/);
    assert.match(app, /audit\('Objective deleted'/);
    // 1.247.0: deletes go through deleteRow(), which first checks the row was not changed elsewhere.
    assert.match(store, /deleteObjective: async function \(o\) \{\s*await deleteRow\('Objectives', o\._sp/);
  });
  test('the audit-gap check is on the Audit log screen', () => {
    assert.match(index, /data-action="App\.checkUnloggedChanges"/);
    assert.match(app, /'logUnloggedChanges'/);
    assert.match(app, /audit\('Unlogged change found'/);
  });
  test('a throttled licence probe is asked again and not remembered', () => {
    assert.match(graph, /e1\.status === 429 \|\| !e1\.status/);
    assert.match(graph, /status: 'busy'/);
    // 1.254.0: a rejected ('error') probe is not remembered either.
    assert.match(graph, /status === 'busy' \|\| out\[k\]\.status === 'error'\); \}\)\) storeCapabilities\(out\)/);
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

const ctl = (code, f) => Object.assign({ Title: code, Code: code, Framework: 'iso27001', Applicable: true, Status: 'Not started', Owner: '', EvidenceUrl: '', LastVerified: '', VerifiedBy: '' }, f || {});

describe('two windows, one control (A.5.3, 7 Dec)', { skip: skipReason || false }, () => {
  test('the older window cannot move a verified control back, or swap its link', async () => {
    const t = await openTwoWindows(browser, srv.baseUrl);
    t.seed('Controls', [ctl('A.5.3')]);
    await t.load(t.a); await t.load(t.b);
    // The person verifies A.5.3 in window A.
    await t.a.evaluate(async () => {
      const c = window.__S.controls.find((x) => x.id === 'A.5.3');
      c.st = 'Implemented'; c.evidenceUrl = 'https://x/segregation.pdf'; c.verified = '2026-12-07'; c.verifiedBy = 'Ekin';
      await window.SpStore.updateControl(c);
    });
    // Window B, opened earlier, still sees Not started and no evidence; its folder sync acts on that.
    const r = await t.b.evaluate(async () => {
      const c = window.__S.controls.find((x) => x.id === 'A.5.3');
      c.st = 'In progress'; c.evidenceUrl = 'https://x/evidence-folder';
      try { await window.SpStore.updateControl(c); return { saved: true }; } catch (e) { return { message: e.message, stale: !!e.staleWindow, userFacing: !!e.userFacing, fields: e.fields }; }
    });
    assert.equal(r.saved, undefined, 'nothing saved');
    assert.equal(r.stale, true);
    assert.equal(r.userFacing, true);
    assert.deepEqual(r.fields, ['Status', 'EvidenceUrl']);
    assert.match(r.message, /changed in another window.*Nothing was saved.*Reload/);
    const row = t.items('Controls').find((f) => f.Code === 'A.5.3');
    assert.equal(row.Status, 'Implemented');
    assert.equal(row.EvidenceUrl, 'https://x/segregation.pdf');
    assert.deepEqual(t.problems, []);
    await t.close();
  });

  test('the older window can still change a field nobody else changed', async () => {
    const t = await openTwoWindows(browser, srv.baseUrl);
    t.seed('Controls', [ctl('A.7.9', { Status: 'Implemented', Owner: 'Ekin' })]);
    await t.load(t.a); await t.load(t.b);
    await t.a.evaluate(async () => { const c = window.__S.controls.find((x) => x.id === 'A.7.9'); c.incl = 'Laptops only'; await window.SpStore.updateControl(c); });
    await t.b.evaluate(async () => { const c = window.__S.controls.find((x) => x.id === 'A.7.9'); c.own = 'Cem'; await window.SpStore.updateControl(c); });
    const row = t.items('Controls').find((f) => f.Code === 'A.7.9');
    assert.equal(row.Owner, 'Cem');
    assert.equal(row.InclusionNote, 'Laptops only');
    assert.equal(row.Status, 'Implemented');
    await t.close();
  });

  test('every other register is guarded the same way', async () => {
    const t = await openTwoWindows(browser, srv.baseUrl);
    t.seed('Objectives', [{ Title: 'MFA for all staff', RefId: 'OBJ-001', Owner: 'Ekin', Status: 'On track', ProgressNotes: '' }]);
    await t.load(t.a); await t.load(t.b);
    await t.a.evaluate(async () => { const o = window.__S.objectives[0]; o.status = 'Achieved'; await window.SpStore.updateObjective(o); });
    const r = await t.b.evaluate(async () => {
      const o = window.__S.objectives[0]; o.status = 'At risk';
      try { await window.SpStore.updateObjective(o); return 'saved'; } catch (e) { return e.staleWindow ? 'refused' : e.message; }
    });
    assert.equal(r, 'refused');
    assert.equal(t.items('Objectives')[0].Status, 'Achieved');
    await t.close();
  });

  test('an objective can be deleted', async () => {
    const t = await openTwoWindows(browser, srv.baseUrl);
    t.seed('Objectives', [{ Title: 'MFA', RefId: 'OBJ-001', Owner: 'Ekin', Status: 'On track' }, { Title: 'MFA', RefId: 'OBJ-008', Owner: 'Cem', Status: 'On track' }]);
    await t.load(t.a);
    const left = await t.a.evaluate(async () => {
      await window.SpStore.deleteObjective(window.__S.objectives.find((o) => o.id === 'OBJ-008'));
      return window.__S.objectives.map((o) => o.id);
    });
    assert.deepEqual(left, ['OBJ-001']);
    assert.deepEqual(t.items('Objectives').map((f) => f.RefId), ['OBJ-001']);
    await t.close();
  });

  test('a change saved with no audit entry is found from SharePoint version history', async () => {
    const t = await openTwoWindows(browser, srv.baseUrl);
    t.seed('Controls', [ctl('A.7.9', { Status: 'Implemented' }), ctl('A.6.3', { Status: 'In progress' })]);
    t.setWho('Agent browser');
    t.edit('Controls', { Code: 'A.7.9' }, { Status: 'In progress' });
    t.edit('Controls', { Code: 'A.6.3' }, { Status: 'Not started' });
    await t.load(t.a);
    const rows = await t.a.evaluate(async () => {
      const res = await window.SpStore.rowVersions();
      return window.CheckpointLib.unloggedFieldChanges(res.records, [], {}).map((r) => r.key + ' ' + r.before + '>' + r.after + ' by ' + r.by);
    });
    assert.deepEqual(rows.sort(), ['iso27001|A.6.3 In progress>Not started by Agent browser', 'iso27001|A.7.9 Implemented>In progress by Agent browser']);
    await t.close();
  });
});

describe('in the app (demo)', { skip: skipReason || false }, () => {
  test('objectives show their ID and can be deleted, with an audit entry', async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(srv.baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.evaluate(() => window.App.go('objectives'));
    const rows = page.locator('#objRows tr');
    await rows.first().waitFor();
    const before = await rows.count();
    const firstId = (await rows.first().locator('.obj-id').innerText()).trim();
    assert.match(firstId, /^OBJ-\d+/);
    await rows.first().locator('button[data-action="App.deleteObjective"]').click();
    await page.waitForSelector('#modalBox');
    assert.match(await page.locator('#modalBox').innerText(), new RegExp('Delete ' + firstId));
    await page.locator('#modalBox').getByRole('button', { name: 'Delete', exact: true }).click();
    await page.waitForFunction((n) => document.querySelectorAll('#objRows tr').length === n - 1, before);
    const s = await page.evaluate(() => JSON.parse(localStorage.getItem('checkpoint-demo-v8')));
    assert.ok(!s.objectives.some((o) => o.id === firstId));
    assert.ok(s.auditLog.some((e) => e.action === 'Objective deleted' && e.targetId === firstId));
    assert.deepEqual(errors, []);
    await page.close();
  });

  test('the Audit log screen offers the audit-gap check', async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(srv.baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.evaluate(() => window.App.go('auditlog'));
    await page.locator('button[data-action="App.checkUnloggedChanges"]').click();
    await page.waitForSelector('#unloggedCard:not([style*="display: none"])');
    assert.match(await page.locator('#unloggedCard').innerText(), /needs a connected tenant/);
    assert.deepEqual(errors, []);
    await page.close();
  });
});
