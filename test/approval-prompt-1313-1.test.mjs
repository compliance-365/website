// 1.313.1: approving a policy no longer offers to mark every linked control Implemented in one click.
// Reproduced on 1.313.0: generating the Malware policy linked 4 controls and moved them to In progress; approving it
// asked "Mark as Implemented?" for all four, naming only the codes. Now each is named and unticked.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import CheckpointLib from '../public/checkpoint/lib.js';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows } from './helpers/robot-user.mjs';

describe('short list matching (logic)', () => {
  const url = 'https://x/doc';
  const c = (o) => Object.assign({ id: 'A.5.2', fw: 'iso27001', app: true, st: 'In progress', evidenceUrl: '' }, o);
  test('a code in another framework is never picked', () => {
    const rows = [c(), c({ fw: 'iso42001' }), c({ id: 'A.3.4', fw: 'iso27701' }), c({ id: 'A.3.4', fw: 'iso42001' }), c({ id: 'AI.3.2', fw: 'iso42001' })];
    const got = CheckpointLib.controlsImplementedByDocument('roles-responsibilities', rows, url).map((x) => x.fw + ':' + x.id);
    assert.deepEqual(got, ['iso27001:A.5.2', 'iso27701:A.3.4']);
    const ai = CheckpointLib.controlsImplementedByDocument('ai-policy', [c({ id: 'AI.2.2', fw: 'iso42001' }), c({ id: 'AI.2.2', fw: 'iso27001' })], url);
    assert.deepEqual(ai.map((x) => x.fw), ['iso42001']);
  });
  test('a control a person moved away from Implemented is not flipped back', () => {
    const log = [{ targetType: 'Control', targetId: 'iso27001|A.5.1', action: 'Control status changed', before: 'Implemented', after: 'In progress' }];
    const rows = [c({ id: 'A.5.1' })];
    assert.equal(CheckpointLib.controlsImplementedByDocument('infosec-policy', rows, url, log).length, 0);
    assert.equal(CheckpointLib.controlsImplementedByDocument('infosec-policy', rows, url, []).length, 1);
    assert.equal(CheckpointLib.controlsImplementedByDocument('infosec-policy', rows, url).length, 1);
  });
  test('rows with no framework still match as before', () => {
    assert.equal(CheckpointLib.controlsImplementedByDocument('infosec-policy', [{ id: 'A.5.1', app: true, st: 'In progress' }], url).length, 1);
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let browser = null, base = null, server = null;
if (!skipReason) {
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
if (!skipReason) { server = await startStaticServer(); base = server.baseUrl; }
after(async () => { if (browser) await browser.close(); if (server) server.server.close(); });

const until = async (fn, ms) => { for (let i = 0; i < (ms || 30000) / 50 && !(await fn()); i++) await new Promise((r) => setTimeout(r, 50)); };
const closeModal = (p) => p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
const seen = (pg) => pg.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).indexOf('cpWelcomeSeen') === 0 ? '1' : g.call(this, k); }; });

async function withApprovalFlow(run) {
  {
    const robot = await openRobotWindows(browser, base, { count: 1 });
    const [a] = robot.pages;
    await seen(a);
    try {
      await robot.open(a); await robot.ready(a); await closeModal(a);
      const modal = a.locator('#modalBox');
      const step = async (re, click) => {
        await a.waitForFunction((r) => document.getElementById('modalBox').classList.contains('open') && new RegExp(r).test(document.getElementById('modalBox').innerText), re.source, { timeout: 20000 });
        const text = await modal.innerText();
        if (click) await click(text);
        return text;
      };
      const tickAll = async () => { const b = modal.locator('input[type=checkbox]'); for (let i = 0; i < await b.count(); i++) await b.nth(i).check(); };
      const press = (label) => modal.locator('.m-btns .btn', { hasText: label }).first().click();
      await a.evaluate(() => window.App.go('documents'));
      await a.evaluate(() => { document.getElementById('tplSelect').value = 'malware-protection-policy'; document.getElementById('tplOwner').value = 'Tester'; window.App.generateTemplate(); });
      await step(/Save this draft/, () => press('Save the draft'));
      await until(() => robot.items('Controls').some((f) => f.Code === 'A.8.7' && f.Status === 'In progress' && f.EvidenceUrl));
      await a.waitForFunction(() => (window._docs || []).some((d) => /Malware/.test(d.name) && d.status === 'Draft'), null, { timeout: 20000 });
      const status = (code) => (robot.items('Controls').find((f) => f.Code === code && f.Framework === 'iso27001') || {}).Status;
      assert.equal(status('A.8.7'), 'In progress');
      const approve = async (tick) => {
        await a.evaluate(() => { window.App.approveTemplate('Policies & Procedures|Malware & Endpoint Protection Policy.html'); });
        await step(/authorising your own work|Do you do this/, async (t) => { if (/authorising/.test(t)) { await press('Record anyway'); await step(/Do you do this/, async () => { await tickAll(); await press('Continue to approval'); }); } else { await tickAll(); await press('Continue to approval'); } });
        await step(/Approve “/, async () => {
          const ins = modal.locator('input:not([type=checkbox])');
          for (let i = 0; i < await ins.count(); i++) if (!(await ins.nth(i).inputValue())) await ins.nth(i).fill((await ins.nth(i).getAttribute('type')) === 'date' ? '2027-12-30' : 'Tester');
          await press('Approve');
        });
        const text = await step(/Which of these are really in place/, async () => {
          const boxes = modal.locator('input[type=checkbox]');
          assert.equal(await boxes.count(), 4, 'one box per control');
          for (let i = 0; i < 4; i++) assert.equal(await boxes.nth(i).isChecked(), false, 'nothing is ticked to start');
          if (tick) await modal.locator('.m-field', { hasText: tick }).locator('input[type=checkbox]').check();
          await press(tick ? 'Mark ticked' : 'Not yet');
        });
        return text;
      };
      await run({ approve, status, robot });
    } finally { await robot.close(); }
  }
}

describe('approving a policy', { skip: skipReason || false }, () => {
  test('controls are named and unticked; ticking nothing changes nothing', async () => {
    await withApprovalFlow(async ({ approve, status }) => {
      const t1 = await approve('');
      assert.match(t1, /shows the rule is written, not that it is working/);
      assert.match(t1, /A\.8\.7 Protection against malware \(now In progress\)/);
      await new Promise((r) => setTimeout(r, 600));
      for (const code of ['A.8.7', 'A.8.19', 'A.8.23', 'A.7.10']) assert.equal(status(code), 'In progress', code + ' unchanged when nothing is ticked');
    });
  });
  test('only the ticked control changes, and the move is logged', async () => {
    await withApprovalFlow(async ({ approve, status, robot }) => {
      await approve('Protection against malware');
      await until(() => status('A.8.7') === 'Implemented');
      for (const code of ['A.8.19', 'A.8.23', 'A.7.10']) assert.equal(status(code), 'In progress', code + ' stays In progress');
      await until(() => robot.items('AuditLog').some((f) => /policy approved, ticked/.test(JSON.stringify(f))));
      assert.equal(robot.items('AuditLog').filter((f) => /policy approved, ticked/.test(JSON.stringify(f))).length, 1);
    });
  });
});
