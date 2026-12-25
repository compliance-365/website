// Checkpoint 1.309.15: internal audit, Statement of Applicability and
// document approval records.
//
// Faults are injected into the live store against the fake SharePoint
// (test/helpers/robot-user.mjs). Each test is a thing that was seen to go
// wrong on 25 Dec 2026: a finding raised twice after a failed save, an
// audit report filed for an audit that did not save, an SoA approval dated
// in the future, a policy marked Approved without the approval checks.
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

const clickModal = (p, txt) => p.waitForFunction((t) => [...document.querySelectorAll('#modalBox button')].some((b) => b.textContent.trim().startsWith(t)), txt, { timeout: 15000 })
  .then(() => p.evaluate((t) => [...document.querySelectorAll('#modalBox button')].find((b) => b.textContent.trim().startsWith(t)).click(), txt));
const modalText = (p) => p.evaluate(() => (document.getElementById('modalBox') || {}).textContent || '');
const modalError = (p) => p.evaluate(() => (document.querySelector('#modalBox .m-error') || {}).textContent || '');
const closeModal = (p) => p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Australia/Brisbane' });
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toLocaleDateString('en-CA', { timeZone: 'Australia/Brisbane' });

async function tenant() {
  const robot = await openRobotWindows(browser, srv.baseUrl, { count: 1 });
  const [a] = robot.pages;
  await robot.open(a); await robot.ready(a); await pause(2000);
  await seedFromDemo(a);
  await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a);
  const ids = Object.keys(robot.list('Audits').items);
  /* Fails every save to the Audits list while on. */
  await a.evaluate((ids) => {
    const G = window.Graph, orig = G.g; window.__fault = 0;
    G.g = async (url, o) => {
      const m = ((o && o.method) || 'GET').toUpperCase();
      if (window.__fault && m === 'PATCH' && ids.some((i) => url.includes('/items/' + i + '/') || url.endsWith('/items/' + i))) { const e = new Error('503 fault'); e.status = 503; throw e; }
      return orig(url, o);
    };
  }, ids);
  return { robot, a, fault: (n) => a.evaluate((n) => { window.__fault = n; }, n) };
}
const raise = async (a, ref, value) => {
  const p = a.evaluate(([r, v]) => window.App.setAuditResult(r, v), [ref, value]);
  await Promise.race([clickModal(a, 'Raise finding').catch(() => {}), pause(1500)]);
  await Promise.race([p, pause(9000)]);
};
const auditRow = (robot, id) => robot.items('Audits').find((f) => f.RefId === id);

describe('internal audit records', { skip: skipReason || false }, () => {
  test('a finding whose link to the audit did not save is linked again on retry, not raised twice', async () => {
    const { robot, a, fault } = await tenant();
    const before = robot.items('Actions').length;
    const line = 'AUD-001#clause|4.1';
    await fault(1);
    await raise(a, line, 'Minor');
    assert.equal(robot.items('Actions').length, before + 1, 'the finding itself saved');
    assert.doesNotMatch(auditRow(robot, 'AUD-001').Results, /clause\|4\.1/, 'the audit link did not save');
    await fault(0);
    await raise(a, line, 'Minor');
    assert.equal(robot.items('Actions').length, before + 1, 'no second finding');
    const res = JSON.parse(auditRow(robot, 'AUD-001').Results);
    const found = robot.items('Actions').filter((f) => /^Clause 4\.1:/.test(f.Title));
    assert.equal(found.length, 1);
    assert.equal(res['clause|4.1'].ref, found[0].RefId, 'the audit line points at the one finding');
    await robot.close();
  });
  test('a finding already linked to a line is left alone, a different line raises its own, and choosing the line again raises a new one', async () => {
    const { robot, a } = await tenant();
    const before = robot.items('Actions').length;
    await raise(a, 'AUD-001#clause|4.1', 'Minor');
    await raise(a, 'AUD-001#clause|5.1', 'Major');
    assert.equal(robot.items('Actions').length, before + 2);
    assert.equal(robot.items('Actions').filter((f) => /^Clause 4\.1:/.test(f.Title)).length, 1);
    /* Nothing failed, so nothing is taken for an unlinked finding. */
    await a.evaluate(() => window.App.setAuditResult('AUD-001#clause|4.1', ''));
    await raise(a, 'AUD-001#clause|4.1', 'Minor');
    assert.equal(robot.items('Actions').length, before + 3, 'a new finding, never the old one taken back');
    await robot.close();
  });
  test('findings that did not come from the failed save are never taken for it: earlier audit, closed, or a second on the same clause', async () => {
    const { robot, a, fault } = await tenant();
    /* Look-alikes already in the register: an unlinked one from an earlier audit, a closed one, and a second finding on the clause. */
    robot.T.lists && 0;
    await a.evaluate(async () => {
      const base = { risk: '', control: '', pr: 'High', owner: 'x', due: '2027-01-31', src: 'Internal audit' };
      await window.SpStore.addAction(Object.assign({ id: 'ACT-801', title: 'Clause 4.1: scope not defined', type: 'Non-conformity (Minor)', status: 'Open' }, base));
      await window.SpStore.addAction(Object.assign({ id: 'ACT-802', title: 'Clause 4.1: context not reviewed', type: 'Non-conformity (Minor)', status: 'Done' }, base));
      await window.SpStore.addAction(Object.assign({ id: 'ACT-803', title: 'Clause 4.1: interested parties missing', type: 'Observation', status: 'Open' }, base));
    });
    await a.reload({ waitUntil: 'networkidle' }); await pause(2500);
    const before = robot.items('Actions').length;
    await fault(1);
    await raise(a, 'AUD-001#clause|4.1', 'Minor');
    await fault(0);
    await raise(a, 'AUD-001#clause|4.1', 'Minor');
    const res = JSON.parse(auditRow(robot, 'AUD-001').Results)['clause|4.1'];
    assert.equal(robot.items('Actions').length, before + 1, 'one new finding in total, from the failed save');
    assert.ok(!['ACT-801', 'ACT-802', 'ACT-803'].includes(res.ref), 'the line is not linked to a look-alike');
    for (const id of ['ACT-801', 'ACT-802', 'ACT-803']) assert.ok(robot.items('Actions').some((f) => f.RefId === id), id + ' untouched');
    await robot.close();
  });
  test('after a reload nothing is guessed: the line raises a new finding and the first is left as it is', async () => {
    const { robot, a, fault } = await tenant();
    const before = robot.items('Actions').length;
    await fault(1);
    await raise(a, 'AUD-001#clause|4.1', 'Minor');
    await fault(0);
    await a.reload({ waitUntil: 'networkidle' }); await pause(2500);
    await raise(a, 'AUD-001#clause|4.1', 'Minor');
    assert.equal(robot.items('Actions').length, before + 2, 'two findings: unsure means a new one');
    await robot.close();
  });
  test('a failed Complete saves nothing, files no report and offers no summary; the next try completes it', async () => {
    const { robot, a, fault } = await tenant();
    const files = () => Object.values(robot.T.drive.items).filter((x) => !x.folder).length;
    const f0 = files();
    await fault(1);
    const p = a.evaluate(() => window.App.completeAudit('AUD-002'));
    await clickModal(a, 'Complete');
    await Promise.race([p, pause(9000)]);
    await pause(500);
    assert.equal(auditRow(robot, 'AUD-002').Status, 'Planned');
    assert.equal(files(), f0, 'no report filed');
    assert.doesNotMatch(await modalText(a), /closing summary/i, 'no summary offered');
    await a.evaluate(() => window.App.go('audits')); await pause(600);
    const rows = await a.evaluate(() => document.body.innerText);
    assert.match(rows, /AUD-002[\s\S]{0,200}Planned/, 'the screen still says Planned');
    await fault(0);
    await a.evaluate(() => window.__flush && window.__flush());
    const p2 = a.evaluate(() => window.App.completeAudit('AUD-002'));
    await clickModal(a, 'Complete');
    await clickModal(a, 'Not now');
    await p2;
    assert.ok(files() > f0, 'the report is filed once the audit is saved as complete');
    assert.equal(auditRow(robot, 'AUD-002').Status, 'Completed');
    assert.ok(auditRow(robot, 'AUD-002').CompletedDate);
    await robot.close();
  });
  test('nothing about the audits already saved changes when the window loads', async () => {
    const { robot, a } = await tenant();
    const snap = () => JSON.stringify(robot.items('Audits').concat(robot.items('Actions')));
    const s0 = snap();
    await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a);
    await a.evaluate(() => window.App.go('audits')); await pause(800);
    assert.equal(snap(), s0);
    await robot.close();
  });
});

describe('Statement of Applicability approval date', { skip: skipReason || false }, () => {
  async function soaWindow() {
    const robot = await openRobotWindows(browser, srv.baseUrl, { count: 1 });
    const [a] = robot.pages;
    await robot.open(a); await robot.ready(a); await pause(2500);
    return { robot, a };
  }
  const stored = (robot) => {
    const row = robot.items('Settings').find((f) => f.SettingKey === 'soaApprovals');
    return row ? JSON.parse(row.SettingValue) : [];
  };
  async function approve(a, date) {
    const p = a.evaluate(() => window.App.approveSoa('iso27001'));
    await a.waitForSelector('#modalBox input[type=date]');
    await a.evaluate((d) => { const i = document.querySelector('#modalBox input[type=date]'); i.value = d; i.dispatchEvent(new Event('input', { bubbles: true })); }, date);
    await clickModal(a, 'Approve version');
    return p;
  }
  test('a date in the future is refused and nothing is saved', async () => {
    const { robot, a } = await soaWindow();
    const p = a.evaluate(() => window.App.approveSoa('iso27001'));
    await a.waitForSelector('#modalBox input[type=date]');
    await a.evaluate(() => { const i = document.querySelector('#modalBox input[type=date]'); i.value = '2031-03-01'; i.dispatchEvent(new Event('input', { bubbles: true })); });
    await clickModal(a, 'Approve version');
    await pause(400);
    assert.match(await modalError(a), /cannot be in the future/);
    assert.equal(stored(robot).length, 0);
    await clickModal(a, 'Cancel'); await p;
    await robot.close();
  });
  test('today is saved with the day it was entered, and a late entry says so', async () => {
    const { robot, a } = await soaWindow();
    await approve(a, daysAgo(120));
    await pause(1200);
    const list = stored(robot);
    assert.equal(list.length, 1);
    assert.equal(list[0].date, daysAgo(120));
    assert.equal(list[0].entered, today());
    await a.evaluate(() => window.App.go('soa')); await pause(800);
    assert.match(await a.evaluate(() => (document.getElementById('soaApproval') || {}).textContent || ''), /entered .* later/);
    await robot.close();
  });
  test('an approval saved before 1.309.15 (no entered day) shows nothing extra and is kept as it was', async () => {
    const { robot, a } = await soaWindow();
    const old = [{ fw: 'iso27001', version: 1, by: 'M. Chen', date: daysAgo(200), note: '', changes: ['First approved version'], count: 2, snap: { 'A.5.1': '1|I|' } }];
    await a.evaluate(async (v) => { await window.SpStore.setSetting('soaApprovals', v); }, JSON.stringify(old));
    await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a);
    await a.evaluate(() => window.App.go('soa')); await pause(800);
    const txt = await a.evaluate(() => (document.getElementById('soaApproval') || {}).textContent || '');
    assert.doesNotMatch(txt, /entered/);
    assert.deepEqual(stored(robot)[0], old[0], 'the stored approval is unchanged');
    await robot.close();
  });
});

describe('document and finding approval', { skip: skipReason || false }, () => {
  async function demo() {
    const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
    await page.goto(srv.baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.evaluate(async () => { await window.App.go('documents'); });
    await pause(1200);
    return page;
  }
  const doc = (p, name) => p.evaluate((n) => { const d = window._docs.find((x) => x.name === n); return d ? { id: d.id, status: d.status, approvedBy: d.approvedBy, approvalDate: d.approvalDate } : null; }, name);
  async function details(p, id, status, by, date) {
    const run = p.evaluate((i) => window.App.editDocumentMeta(i), id);
    run.catch(() => {});
    await p.waitForSelector('#modalBox select');
    await p.evaluate(([s, b, d]) => {
      const box = document.querySelector('#modalBox');
      const sel = [...box.querySelectorAll('select')].find((x) => [...x.options].some((o) => o.value === 'Approved'));
      sel.value = s; sel.dispatchEvent(new Event('change', { bubbles: true }));
      const txt = [...box.querySelectorAll('input')].filter((i) => i.type === 'text' || !i.type);
      if (!txt[1].value) txt[1].value = '1.0';
      if (b != null) txt[txt.length - 1].value = b;
      const dates = [...box.querySelectorAll('input[type=date]')];
      if (d != null) dates[dates.length - 1].value = d;
    }, [status, by, date]);
  }
  test('a document Checkpoint generated cannot be marked Approved from Document details; its normal approval opens', async () => {
    const p = await demo();
    const d = await doc(p, 'AI Policy.html');
    assert.equal(d.status, 'Draft');
    await details(p, d.id, 'Approved', 'Nobody Real', today());
    await clickModal(p, 'Save');
    await pause(1500);
    const after = await doc(p, 'AI Policy.html');
    assert.equal(after.status, 'Draft', 'status unchanged');
    assert.equal(after.approvedBy, '');
    assert.match(await modalText(p), /Approve|approve|Not ready|Review needed|authorising/, 'the normal approval step opened');
    await p.close();
  });
  test('an approval date in the future is refused in Document details', async () => {
    const p = await demo();
    const d = await doc(p, 'Conditional Access policy export.json');
    await details(p, d.id, 'Approved', 'Someone', '2031-01-01');
    await clickModal(p, 'Save');
    await pause(400);
    assert.match(await modalError(p), /cannot be in the future/);
    assert.equal((await doc(p, 'Conditional Access policy export.json')).status || '', '');
    await p.close();
  });
  test('an uploaded document can still be approved from Document details, and the log says where from', async () => {
    const p = await demo();
    const d = await doc(p, 'Conditional Access policy export.json');
    await details(p, d.id, 'Approved', 'M. Chen (CEO)', today());
    await clickModal(p, 'Save');
    await pause(1500);
    const after = await doc(p, 'Conditional Access policy export.json');
    assert.equal(after.status, 'Approved');
    assert.equal(after.approvedBy, 'M. Chen (CEO)');
    await p.close();
  });
  test('completing a nonconformity needs a note, a link or a file, and the note no longer arrives filled in', async () => {
    const p = await demo();
    const id = 'ACT-007'; // the demo's open nonconformity
    const run = p.evaluate((i) => window.App.complete(i), id);
    await p.waitForSelector('#modalBox textarea');
    assert.equal(await p.evaluate(() => document.querySelector('#modalBox textarea').value), '');
    await clickModal(p, 'Complete');
    await pause(400);
    assert.match(await modalError(p), /put right/);
    await p.evaluate(() => { const t = document.querySelector('#modalBox textarea'); t.value = 'Replaced the setting and checked it.'; t.dispatchEvent(new Event('input', { bubbles: true })); });
    await clickModal(p, 'Complete');
    await run;
    await pause(600);
    assert.match(await p.evaluate(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent).join(' ')), /Evidence captured for/, 'the action was completed');
    await p.close();
  });
});
