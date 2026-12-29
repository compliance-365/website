// Checkpoint 1.308.5 changed only the words of the audit entry written when
// scan findings are approved into risks. This proves the Actions and Risks
// registers come out exactly as they did in 1.307.8.
//
// The fixture is what 1.307.8 saved: the real posture scan run against the
// fake tenant's probe data, then "Approve" on every proposed risk (9 risks,
// 37 actions), read back from the fake SharePoint. Dates are compared as
// days from today. Row IDs and SharePoint's own item numbers and
// timestamps are left out; everything else is compared field by field.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows } from './helpers/robot-user.mjs';
import { withProbeData } from './helpers/probe-tenant.mjs';

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let srv = null, browser = null;
if (!skipReason) {
  srv = await startStaticServer();
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });

/* Checkpoint works out "today" in Brisbane time, so this test must too (not UTC, which is a day behind for the first ten hours of every
   Brisbane day). The fixture was saved on 25 Dec 2026 and one text field ("Phishing simulation run within cadence (date)") holds that day's
   date, so it moves to today's date here. Proven: with the clock fixed at 00:03 and 09:30 Brisbane time the rows match the fixture. */
const todayBrisbane = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Australia/Brisbane' });
const golden = JSON.parse(readFileSync(new URL('./fixtures/approve-findings-1307-8.json', import.meta.url), 'utf8').split('2026-12-25').join(todayBrisbane()));
const key = (x) => JSON.stringify(x, Object.keys(x).sort());

describe('approving scan findings (1.308.5 against 1.307.8)', { skip: skipReason || false, timeout: 240000 }, () => {
  test('the action and risk rows are identical field by field, and the audit lines name the actions', async () => {
    const robot = await openRobotWindows(browser, srv.baseUrl, { count: 1, realScan: true });
    withProbeData(robot.T);
    const p = robot.pages[0];
    await robot.open(p); await robot.ready(p);
    await p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
    await p.evaluate(() => window.App.runScanFromDash());
    for (let i = 0; i < 120; i++) {
      await new Promise((r) => setTimeout(r, 500));
      if (await p.evaluate(() => document.querySelectorAll('[data-action="App.approve"], [data-action="App.approveAllProposed"]').length)) break;
    }
    await new Promise((r) => setTimeout(r, 1500));
    await p.evaluate(() => { window.__ap = window.App.approveAllProposed(); });
    await p.waitForFunction(() => document.querySelectorAll('#modalBox button').length > 0, null, { timeout: 10000 });
    await p.evaluate(() => { const ok = Array.from(document.querySelectorAll('#modalBox button')).find((b) => !b.classList.contains('ghost') && !/cancel/i.test(b.textContent)); ok.click(); });
    await Promise.race([p.evaluate(() => window.__ap), new Promise((r) => setTimeout(r, 30000))]);
    await new Promise((r) => setTimeout(r, 3000));
    const today = Date.parse(todayBrisbane());
    const norm = (f) => { const o = Object.assign({}, f); delete o.id; delete o.Created; delete o.Modified; if (o.ScanProof === '') delete o.ScanProof; /* 1.313.0 column, empty until a fix is recorded */ if (o.DueDate) o.DueDate = 'due+' + Math.round((Date.parse(o.DueDate) - today) / 86400000); return o; };
    const actions = robot.items('Actions').map(norm), risks = robot.items('Risks').map((r) => { const o = norm(r); delete o.LastReviewed; return o; });
    assert.equal(actions.length, golden.actions.length);
    assert.equal(risks.length, golden.risks.length);
    assert.deepEqual(actions.map(key).sort(), golden.actions.map(key).sort(), 'Actions rows');
    assert.deepEqual(risks.map(key).sort(), golden.risks.map(key).sort(), 'Risks rows');
    const lines = robot.items('AuditLog').filter((e) => /Business risk approved from findings/.test(e.Action || ''));
    assert.equal(lines.length, golden.risks.length, 'one line per approved risk');
    for (const l of lines) {
      const ids = robot.items('Actions').filter((a) => a.RiskRef === l.TargetId).map((a) => a.RefId);
      assert.ok(ids.length > 0);
      ids.forEach((id) => assert.ok(String(l.After).includes(id), l.TargetId + ' names ' + id + ': ' + l.After));
      assert.ok(String(l.After).includes('linked to ' + l.TargetId));
    }
    await robot.close();
  });
});
