// Checkpoint 1.308.5: an action added by hand is logged as soon as it is
// saved, not after the later steps that link it to a risk.
//
// App.addManualAction saved the action, then saved the action again with
// its risk link, then saved the risk, and only then wrote "Action added" to
// the audit log. If either later save failed (a stale window, a dropped
// connection) the action was already in SharePoint but never logged. The
// robot user found four such actions on 25 Dec 2026 (seed 2). The fix
// changes only when the audit line is written. How and when the action
// itself is saved is untouched.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows, seedFromDemo } from './helpers/robot-user.mjs';

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let srv = null, browser = null;
if (!skipReason) {
  srv = await startStaticServer();
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });

const until = async (fn, ms) => { for (let i = 0; i < (ms || 8000) / 50 && !fn(); i++) await new Promise((r) => setTimeout(r, 50)); };

/* One window on a seeded fake tenant; failing(method, listName) is asked
   for every SharePoint write and may refuse it. */
async function setup(failing) {
  const robot = await openRobotWindows(browser, srv.baseUrl, { count: 1 });
  const p = robot.pages[0];
  await robot.open(p); await robot.ready(p);
  await seedFromDemo(p);
  await robot.open(p); await robot.ready(p);
  await p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
  const T = robot.T, orig = T.route.bind(T);
  const names = {};
  Object.entries(T.lists).forEach(([id, l]) => { names[id] = l.name.replace(/^Checkpoint /, ''); });
  T.route = (method, url, body) => {
    const m = /\/lists\/([^/]+)\/items/.exec(url);
    if (m && failing && failing(method, names[m[1]] || '', url)) { const e = new Error('refused for the test'); e.status = 412; throw e; }
    return orig(method, url, body);
  };
  const riskId = await p.evaluate(() => { window.App.go('actions'); window.App.toggleAddAction(); const o = document.querySelectorAll('#naRisk option'); return o.length > 1 ? o[1].value : ''; });
  assert.match(riskId, /^R-/, 'the seeded register has a risk to link to');
  return { robot, p, riskId };
}
const addByHand = (p, title, risk) => p.evaluate(async ([t, r]) => {
  document.getElementById('naTitle').value = t; document.getElementById('naRisk').value = r;
  await window.App.addManualAction();
  return Array.from(document.querySelectorAll('.toast, #toasts *')).map((e) => e.textContent).join(' | ');
}, [title, risk]);
const lines = (robot, id) => robot.items('AuditLog').filter((e) => e.TargetId === id && /Action added/.test(e.Action || e.Title || ''));
const rowsOf = (robot, title) => robot.items('Actions').filter((f) => f.Title === title);

describe('adding an action by hand', { skip: skipReason || false, timeout: 120000 }, () => {
  test('saved and linked: logged once, naming the risk', async () => {
    const { robot, p, riskId } = await setup(null);
    await addByHand(p, 'ZZ happy path', riskId);
    const [row] = rowsOf(robot, 'ZZ happy path');
    assert.ok(row, 'the action is saved');
    assert.equal(row.RiskRef, riskId);
    await until(() => lines(robot, row.RefId).length >= 1);
    assert.equal(lines(robot, row.RefId).length, 1);
    assert.match(lines(robot, row.RefId)[0].After, new RegExp('\\(risk ' + riskId + '\\)'));
    await robot.close();
  });

  test('the risk save fails: the action is saved and logged once, and the person is told', async () => {
    const { robot, p, riskId } = await setup((m, list) => list === 'Risks' && m !== 'GET');
    const shown = await addByHand(p, 'ZZ risk save fails', riskId);
    const rows = rowsOf(robot, 'ZZ risk save fails');
    assert.equal(rows.length, 1, 'the action itself is saved once');
    await until(() => lines(robot, rows[0].RefId).length >= 1);
    assert.equal(lines(robot, rows[0].RefId).length, 1, 'one "Action added" line, though the risk save failed');
    assert.match(shown + ' ' + await p.evaluate(() => document.body.innerText), /Sync issue|Not saved/, 'the failed risk link is shown');
    await robot.close();
  });

  test('the action save with its risk link fails: the action is saved and logged once, and the person is told', async () => {
    let creates = 0;
    const { robot, p, riskId } = await setup((m, list) => list === 'Actions' && m === 'PATCH');
    const shown = await addByHand(p, 'ZZ link save fails', riskId);
    const rows = rowsOf(robot, 'ZZ link save fails');
    assert.equal(rows.length, 1);
    await until(() => lines(robot, rows[0].RefId).length >= 1);
    assert.equal(lines(robot, rows[0].RefId).length, 1);
    assert.match(shown + ' ' + await p.evaluate(() => document.body.innerText), /Sync issue|Not saved/);
    void creates;
    await robot.close();
  });

  test('the action itself is refused: nothing saved and nothing logged', async () => {
    const { robot, p, riskId } = await setup((m, list) => list === 'Actions' && m === 'POST');
    const before = robot.items('AuditLog').filter((e) => /Action added/.test(e.Action || '')).length;
    await addByHand(p, 'ZZ action refused', riskId);
    await new Promise((r) => setTimeout(r, 1500));
    assert.equal(rowsOf(robot, 'ZZ action refused').length, 0);
    assert.equal(robot.items('AuditLog').filter((e) => /Action added/.test(e.Action || '')).length, before, 'no line for an action that was not saved');
    await robot.close();
  });
});

/* Opens a dialog the app builds with showModal, fills its fields in order,
   presses the confirm button, and waits for the handler to finish. */
async function throughDialog(p, startSrc, values, confirmRe) {
  await p.evaluate((src) => { window.__dlg = (new Function('return ' + src))()(); }, startSrc);
  await p.waitForFunction(() => document.querySelectorAll('#modalBox input, #modalBox textarea, #modalBox select').length > 1, null, { timeout: 10000 });
  await p.evaluate(([vals, re]) => {
    const els = Array.from(document.querySelectorAll('#modalBox input, #modalBox textarea, #modalBox select'));
    vals.forEach((v, i) => { if (v != null && els[i]) { els[i].value = v; els[i].dispatchEvent(new Event('input', { bubbles: true })); els[i].dispatchEvent(new Event('change', { bubbles: true })); } });
    const b = Array.from(document.querySelectorAll('#modalBox button')).find((x) => new RegExp(re, 'i').test(x.textContent));
    b.click();
  }, [values, confirmRe]);
  await Promise.race([p.evaluate(() => window.__dlg), new Promise((r) => setTimeout(r, 15000))]);
}
const added = (robot, titleOrId, re) => robot.items('AuditLog').filter((e) => re.test(e.Action || '') && (e.TargetId === titleOrId));

describe('the same order in two more places: action saved, risk saved, then logged', { skip: skipReason || false, timeout: 120000 }, () => {
  test('a treatment action added to a risk: logged once even if the risk save fails', async () => {
    const { robot, p, riskId } = await setup((m, list) => list === 'Risks' && m !== 'GET');
    await throughDialog(p, '() => window.App.addTreatmentAction("' + riskId + '")', ['ZZ treatment', null, null, null], 'Add action');
    const rows = rowsOf(robot, 'ZZ treatment');
    assert.equal(rows.length, 1, 'the action is saved');
    await until(() => added(robot, rows[0].RefId, /Treatment action added/).length >= 1);
    assert.equal(added(robot, rows[0].RefId, /Treatment action added/).length, 1);
    await robot.close();
  });
  test('a treatment action added to a risk: logged once when everything saves', async () => {
    const { robot, p, riskId } = await setup(null);
    await throughDialog(p, '() => window.App.addTreatmentAction("' + riskId + '")', ['ZZ treatment ok', null, null, null], 'Add action');
    const rows = rowsOf(robot, 'ZZ treatment ok');
    assert.equal(rows.length, 1);
    await until(() => added(robot, rows[0].RefId, /Treatment action added/).length >= 1);
    assert.equal(added(robot, rows[0].RefId, /Treatment action added/).length, 1);
    await robot.close();
  });
  test('an audit finding raised with a risk link: logged once even if the risk save fails', async () => {
    const { robot, p, riskId } = await setup((m, list) => list === 'Risks' && m !== 'GET');
    const auditId = await p.evaluate(() => { const b = document.querySelector('[data-action="App.raiseAuditFinding"]'); return b ? b.dataset.id : ''; });
    const aid = auditId || robot.items('Audits').map((f) => f.RefId).filter(Boolean)[0];
    assert.ok(aid, 'there is an audit to raise a finding from');
    await throughDialog(p, '() => window.App.raiseAuditFinding("' + aid + '")', ['ZZ finding', null, null, riskId], 'Raise finding');
    const rows = rowsOf(robot, 'ZZ finding');
    assert.equal(rows.length, 1, 'the finding is saved as an action');
    await until(() => added(robot, rows[0].RefId, /Audit finding raised/).length >= 1);
    assert.equal(added(robot, rows[0].RefId, /Audit finding raised/).length, 1);
    await robot.close();
  });
});
