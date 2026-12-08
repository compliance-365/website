// Checkpoint 1.249.0: the saves nobody clicks.
//
// The robot user (1.247.0) presses buttons. Three things save to
// SharePoint without a press: the posture scan (evidence files, scan
// records and "Control verified" on every control a passing check
// covers), the evidence-folder sync (links a folder with files and
// moves "Not started" to "In progress", on load and after each scan),
// and CSV imports (many rows at once). Each of these ran in an older
// window at MineGuard (A.5.3 on 8 Dec 2026 was the folder sync). This
// file runs each one in two windows on one fake tenant, with the scan
// reading a small client's Microsoft 365 (test/helpers/probe-tenant.mjs),
// and checks what a client would have seen or lost.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { startStaticServer } from '../helpers/two-windows.mjs';
import { openRobotWindows, inspect, seedFromDemo, startHistoryHere } from '../helpers/robot-user.mjs';
import { withProbeData } from '../helpers/probe-tenant.mjs';

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let srv = null, browser = null;
if (!skipReason) {
  srv = await startStaticServer();
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });

const closeModal = (p) => p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
const until = async (fn, ms) => { for (let i = 0; i < (ms || 20000) / 50 && !fn(); i++) await new Promise((r) => setTimeout(r, 50)); return fn(); };
const control = (robot, code, fw) => robot.items('Controls').find((f) => f.Code === code && (f.Framework || 'iso27001') === (fw || 'iso27001'));
const TAG = 'Auto-capture (posture scan)';
const audits = (robot, pred) => robot.items('AuditLog').filter(pred);

/* Both windows open on a seeded tenant; history starts after seeding,
   so inspect() judges only what the test does. */
async function twoWindows(opts) {
  const robot = await openRobotWindows(browser, srv.baseUrl, Object.assign({ count: 2 }, opts));
  if (opts && opts.realScan) withProbeData(robot.T);
  const [a, b] = robot.pages;
  await robot.open(a); await robot.ready(a);
  await seedFromDemo(a);
  if (opts && opts.prepare) await opts.prepare(robot, a);
  await robot.open(a); await robot.ready(a);
  await robot.open(b); await robot.ready(b);
  await closeModal(a); await closeModal(b);
  // Let each window's own sync on load finish before history starts.
  await a.waitForLoadState('networkidle').catch(() => {}); await b.waitForLoadState('networkidle').catch(() => {});
  await new Promise((r) => setTimeout(r, 800));
  startHistoryHere(robot);
  return robot;
}

/* Everything inspect() checks, with the details on failure. */
function assertClean(robot, label) {
  const res = inspect(robot);
  for (const k of ['errors', 'duplicates', 'unlogged', 'phantom', 'wiped', 'unauditedSaves']) {
    assert.deepEqual(res[k], [], label + ' — ' + k + ':\n  ' + res[k].map((x) => typeof x === 'string' ? x : JSON.stringify(x)).join('\n  '));
  }
  assert.deepEqual([...new Set(res.problems)], [], label + ' — columns');
}

async function runScan(page) {
  await page.evaluate(() => { window.App.go('scan'); window.App.runScan(); });
  await page.waitForFunction(() => /Scan complete/.test((document.getElementById('gCap') || {}).textContent || ''), null, { timeout: 120000 });
  await page.waitForLoadState('networkidle').catch(() => {});
  await new Promise((r) => setTimeout(r, 1500));
}

/* Links evidence by hand, through the app's own dialog. */
async function linkEvidence(page, key, url) {
  await page.evaluate((k) => { window.App.setControlEvidence(k); }, key);
  await page.locator('#modalBox.open input').first().fill(url);
  await page.locator('#modalBox.open button', { hasText: 'Save' }).click();
}

describe('the posture scan, with a client\'s real-shaped Microsoft 365 data', { skip: skipReason || false, timeout: 300000 }, () => {
  test('one window: every control the scan verifies has its audit entry, nothing else changes', async () => {
    const robot = await twoWindows({ realScan: true });
    const [a] = robot.pages;
    await runScan(a);
    const verified = audits(robot, (e) => e.Action === 'Control verified');
    assert.ok(verified.length >= 10, 'the scan verified controls from passing checks (' + verified.length + ')');
    assert.ok(audits(robot, (e) => e.Action === 'Auto-evidence captured').length >= verified.length / 3, 'evidence files were written');
    assert.ok(Object.values(robot.T.drive.items).some((x) => /^posture-scan-/.test(x.name)), 'scan records are in the document library');
    const mfa = control(robot, 'A.8.5');
    assert.equal(mfa.VerifiedBy, TAG);
    assertClean(robot, 'one scan');
    await robot.close();
  });

  test('an older window\'s scan leaves a link someone has just set alone', async () => {
    const robot = await twoWindows({ realScan: true });
    const [a, b] = robot.pages;
    // A links its own evidence to A.8.5 (MFA) after B loaded.
    const mine = 'https://contoso.sharepoint.com/sites/compliance/Shared%20Documents/MFA-policy-export.pdf';
    await linkEvidence(a, 'iso27001|A.8.5', mine);
    await until(() => control(robot, 'A.8.5').EvidenceUrl === mine && audits(robot, (e) => e.Action === 'Evidence link changed' && e.TargetId === 'iso27001|A.8.5').length === 1);
    // B, which still thinks A.8.5 has no evidence, runs the scan.
    await runScan(b);
    const row = control(robot, 'A.8.5');
    assert.equal(row.EvidenceUrl, mine, 'the person\'s link survives');
    assert.notEqual(row.VerifiedBy, TAG);
    assert.deepEqual(audits(robot, (e) => e.Action === 'Control verified' && e.TargetId === 'iso27001|A.8.5'), [], 'no entry for a save that did not happen');
    assert.ok(audits(robot, (e) => e.Action === 'Control verified').length >= 5, 'the rest of the scan still saved');
    assert.match(await b.locator('#saveFailBanner').innerText(), /This window is out of date/);
    assertClean(robot, 'scan in an older window');
    await robot.close();
  });

  test('two windows scanning at once: no duplicates, every entry matches a save, nothing lost', async () => {
    const robot = await twoWindows({ realScan: true });
    const [a, b] = robot.pages;
    await Promise.all([runScan(a), runScan(b)]);
    assertClean(robot, 'two scans at once');
    // At most one "Control verified" per scan for each control, and
    // each one matches a save SharePoint kept with the scan's record.
    const byKey = {};
    for (const e of audits(robot, (x) => x.Action === 'Control verified')) (byKey[e.TargetId] = byKey[e.TargetId] || []).push(e);
    assert.ok(Object.keys(byKey).length >= 5);
    for (const [key, list] of Object.entries(byKey)) {
      assert.ok(list.length <= 2, key + ': ' + list.length + ' entries from two scans');
      const [fw, code] = key.split('|');
      const row = control(robot, code, fw);
      assert.equal(row.VerifiedBy, TAG, key);
      for (const e of list) assert.ok(String(e.After).includes(row.EvidenceUrl), key + ' entry names the evidence SharePoint holds');
    }
    await robot.close();
  });
});

describe('the evidence-folder sync (MineGuard A.5.3)', { skip: skipReason || false, timeout: 300000 }, () => {
  const reset = async (robot, a) => {
    // A.5.3 starts untouched: Not started, nothing linked.
    await a.evaluate(async () => { const S = await window.SpStore.load(); const c = S.controls.find((x) => x.id === 'A.5.3' && x.fw === 'iso27001'); c.st = 'Not started'; c.evidenceUrl = ''; c.verified = ''; c.verifiedBy = ''; c.app = true; await window.SpStore.updateControl(c); });
  };

  test('a file in the folder links it and moves Not started on, with both entries', async () => {
    const robot = await twoWindows({ prepare: reset });
    const [a] = robot.pages;
    const f = Object.values(robot.T.drive.items).find((x) => x.folder && /^A\.5\.3\b/.test(x.name));
    assert.ok(f, 'the sync on load made a folder for A.5.3');
    robot.T.drive.addFile(f.path.split('/'), 'segregation-of-duties-matrix.xlsx');
    await a.evaluate(() => window.App.syncEvidenceFolders());
    await until(() => audits(robot, (e) => e.TargetId === 'iso27001|A.5.3').length >= 2);
    const row = control(robot, 'A.5.3');
    assert.equal(row.Status, 'In progress');
    assert.match(row.EvidenceUrl, /A\.5\.3/);
    assert.deepEqual(audits(robot, (e) => e.TargetId === 'iso27001|A.5.3').map((e) => e.Action).sort(), ['Control status changed', 'Evidence link changed']);
    assertClean(robot, 'folder sync');
    await robot.close();
  });

  test('an older window\'s sync does not undo what another window just set', async () => {
    const robot = await twoWindows({ prepare: reset });
    const [a, b] = robot.pages;
    const f = Object.values(robot.T.drive.items).find((x) => x.folder && /^A\.5\.3\b/.test(x.name));
    // A sets A.5.3 to Implemented with its own evidence, after B loaded.
    const mine = 'https://contoso.sharepoint.com/sites/compliance/Shared%20Documents/SoD-review-signed.pdf';
    await linkEvidence(a, 'iso27001|A.5.3', mine);
    await until(() => control(robot, 'A.5.3').EvidenceUrl === mine);
    await until(() => audits(robot, (e) => e.TargetId === 'iso27001|A.5.3').length >= 2);
    // Someone drops a file into the folder; B (still showing Not
    // started, nothing linked) checks the folders.
    robot.T.drive.addFile(f.path.split('/'), 'notes.docx');
    await b.evaluate(() => window.App.syncEvidenceFolders());
    await b.waitForLoadState('networkidle').catch(() => {});
    await new Promise((r) => setTimeout(r, 1000));
    const row = control(robot, 'A.5.3');
    assert.equal(row.EvidenceUrl, mine, 'A\'s evidence stays');
    assert.equal(row.Status, 'In progress', 'A\'s status stays');
    const entries = audits(robot, (e) => e.TargetId === 'iso27001|A.5.3');
    assert.equal(entries.filter((e) => /evidence folder has files/.test(e.After || '')).length, 0, 'no entry for the refused save: ' + JSON.stringify(entries.map((e) => [e.Action, e.After])));
    assert.match(await b.locator('#saveFailBanner').innerText(), /This window is out of date/);
    assertClean(robot, 'folder sync in an older window');
    await robot.close();
  });

  test('evidence linked by hand in an older window leaves no status entry when it is refused', async () => {
    const robot = await twoWindows({ prepare: reset });
    const [a, b] = robot.pages;
    // A marks A.5.3 Implemented; B still shows Not started and links
    // evidence, which would move it to In progress.
    await a.evaluate(() => { window.App.setSt('iso27001|A.5.3', 'Implemented'); });
    await a.locator('#modalBox.open button', { hasText: 'Mark Implemented' }).click();
    await until(() => control(robot, 'A.5.3').Status === 'Implemented' && audits(robot, (e) => e.TargetId === 'iso27001|A.5.3').length === 1);
    await linkEvidence(b, 'iso27001|A.5.3', 'https://contoso.sharepoint.com/sites/compliance/Shared%20Documents/late.pdf');
    await b.waitForLoadState('networkidle').catch(() => {});
    await new Promise((r) => setTimeout(r, 1000));
    const entries = audits(robot, (e) => e.TargetId === 'iso27001|A.5.3');
    assert.deepEqual(entries.map((e) => e.Action + ': ' + e.After), ['Control status changed: Implemented'], 'only window A\'s change is logged');
    assert.equal(control(robot, 'A.5.3').Status, 'Implemented');
    assert.equal(control(robot, 'A.5.3').EvidenceUrl || '', '');
    assert.match(await b.locator('#saveFailBanner').innerText(), /This window is out of date/);
    assertClean(robot, 'stale evidence link');
    await robot.close();
  });
});

describe('CSV imports', { skip: skipReason || false, timeout: 300000 }, () => {
  async function importCsv(page, key, csv, name) {
    const chooser = page.waitForEvent('filechooser');
    await page.evaluate((k) => { window.App.importCsv(k); }, key);
    await (await chooser).setFiles({ name: name || key + '.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await page.locator('#modalBox.open button', { hasText: 'Import' }).click();
  }
  const risksCsv = (who, n) => 'Risk,Category,Likelihood,Impact,Owner,Treatment\n' + Array.from({ length: n }, (_, i) => `"${who} imported risk ${i + 1}, from the old register",Operational,${(i % 5) + 1},${((i + 2) % 5) + 1},${who},Mitigate`).join('\n');
  const actionsCsv = (who, n) => 'Title,Priority,Owner,Due\n' + Array.from({ length: n }, (_, i) => `${who} finding ${i + 1}: ${'x'.repeat(i * 25)},High,${who},2027-02-0${(i % 9) + 1}`).join('\n');

  test('two windows importing at once: every row added once, with its own ID and an entry', async () => {
    const robot = await twoWindows();
    const [a, b] = robot.pages;
    const before = { risks: robot.items('Risks').length, actions: robot.items('Actions').length };
    await Promise.all([importCsv(a, 'risks', risksCsv('Ekin', 10)), importCsv(b, 'risks', risksCsv('Agent', 10))]);
    await until(() => audits(robot, (e) => e.Action === 'Register imported (CSV)').length === 2, 30000);
    await Promise.all([importCsv(a, 'actions', actionsCsv('Ekin', 8)), importCsv(b, 'actions', actionsCsv('Agent', 8))]);
    await until(() => audits(robot, (e) => e.Action === 'Register imported (CSV)').length === 4, 30000);
    const imports = audits(robot, (e) => e.Action === 'Register imported (CSV)');
    assert.equal(imports.length, 4, JSON.stringify(imports.map((e) => e.After)));
    const why = async () => (await Promise.all(robot.pages.map((p) => p.locator('#modalBox.open').innerText().catch(() => '')))).join(' | ');
    for (const e of imports) assert.doesNotMatch(e.After, /failed/, 'no row failed: ' + e.After + ' — ' + await why());
    assert.equal(robot.items('Risks').length, before.risks + 20, 'all 20 risks are there');
    assert.equal(robot.items('Actions').length, before.actions + 16, 'all 16 actions are there');
    // Every new row is named in an import entry.
    const named = imports.map((e) => e.After).join(' ');
    for (const f of robot.items('Risks').filter((x) => /imported risk/.test(x.Title))) assert.ok(named.includes(f.RefId), f.RefId + ' has no audit entry');
    for (const f of robot.items('Actions').filter((x) => / finding \d/.test(x.Title))) assert.ok(named.includes(f.RefId), f.RefId + ' has no audit entry');
    assertClean(robot, 'two imports at once');
    await robot.close();
  });
});
