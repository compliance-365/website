// 1.313.1: "everyone" no longer means every account. No mailbox or no licence = left out by default,
// shown on screen, one tick puts them back. One named person works. Exempt keeps the row and logs why.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import CheckpointLib from '../public/checkpoint/lib.js';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows } from './helpers/robot-user.mjs';

describe('audience split (logic)', () => {
  const u = (n, o) => Object.assign({ id: 'o' + n, upn: n + '@x.com', name: n, hasMail: true, licensed: true }, o || {});
  test('no mailbox or no licence is left out, with the reason', () => {
    const r = CheckpointLib.audienceSplit([u('a'), u('b', { licensed: false }), u('c', { hasMail: false }), u('d', { hasMail: false, licensed: false })]);
    assert.deepEqual(r.include.map((x) => x.name), ['a']);
    assert.deepEqual(r.leftOut.map((x) => x.why), ['no licence', 'no mailbox', 'no mailbox or licence']);
  });
  test('when the directory does not say, the person stays in', () => {
    const r = CheckpointLib.audienceSplit([{ id: '1', upn: 'a@x.com', name: 'a' }, u('b', { licensed: null })]);
    assert.equal(r.include.length, 2);
    assert.equal(r.leftOut.length, 0);
  });
  test('bad input is safe', () => { assert.deepEqual(CheckpointLib.audienceSplit(null), { include: [], leftOut: [] }); });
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

describe('screens', { skip: skipReason || false }, () => {
  test('campaign: left out are listed, tick includes them, one named person, exempt', async () => {
    const robot = await openRobotWindows(browser, base, { count: 1 });
    const [a] = robot.pages;
    await seen(a);
    try {
      await robot.open(a); await robot.ready(a); await closeModal(a);
      await a.evaluate(() => {
        const mk = (n, o) => Object.assign({ id: 'oid-' + n, upn: n + '@x.com', name: n, mail: n + '@x.com', hasMail: true, licensed: true }, o || {});
        window.Graph.listTenantUsers = async () => [mk('anna'), mk('ben'), mk('shared', { licensed: false }), mk('nomail', { hasMail: false })];
        window._docs = [{ id: 'D-1', name: 'Test policy', version: '1.0' }];
      });
      await a.evaluate(() => window.App.go('attestations'));
      await a.evaluate(() => window.App.toggleNewCampaign());
      await a.evaluate(() => window.App.previewCampaignAudience());
      const prev = a.locator('#campaignAudiencePreview');
      await until(async () => /will get it/.test(await prev.innerText()));
      let t = await prev.innerText();
      assert.match(t, /2 will get it/); assert.match(t, /2 left out/); assert.match(t, /shared \(no licence\)/); assert.match(t, /nomail \(no mailbox\)/);
      await prev.locator('input[type=checkbox]').check();
      await until(async () => /4 will get it/.test(await prev.innerText()));
      await prev.locator('input[type=checkbox]').uncheck();
      await until(async () => /2 will get it/.test(await prev.innerText()));
      // launch with the default: only the two people
      await a.evaluate(() => { document.getElementById('campaignDoc').innerHTML = '<option value="D-1">Test policy</option>'; document.getElementById('campaignNotify').checked = false; window.App.launchCampaign(); });
      await a.locator('#modalBox.open').waitFor();
      assert.match(await a.locator('#modalBox').innerText(), /2 left out|2 with no mailbox or licence are left out/);
      await a.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Launch' }).click();
      await until(() => robot.items('Attestations').length >= 2);
      await new Promise((r) => setTimeout(r, 400));
      assert.deepEqual(robot.items('Attestations').map((f) => f.UserUpn).sort(), ['anna@x.com', 'ben@x.com']);
      // one named person, who is unlicensed, is always included
      await a.evaluate(() => { const s = document.getElementById('campaignAudience'); s.value = 'one'; document.getElementById('campaignPerson').value = 'Shared'; window.App.previewCampaignAudience(); });
      await until(async () => /1 will get it/.test(await prev.innerText()));
      assert.match(await prev.innerText(), /shared/);
      // exempt: reason required, row kept, logged
      await a.evaluate(() => window.App.renderAttestations && window.App.renderAttestations());
      const row = robot.items('Attestations')[0];
      await a.evaluate((id) => { window.App.exemptRecord('att|' + id); }, row.RefId);
      await a.locator('#modalBox.open').waitFor();
      await a.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Exempt' }).click();
      assert.match(await a.locator('#modalBox .m-error').innerText(), /reason/i);
      await a.locator('#modalBox textarea').fill('On long leave');
      await a.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Exempt' }).click();
      await until(() => robot.items('Attestations').some((f) => f.Status === 'Exempt'));
      const ex = robot.items('Attestations').find((f) => f.Status === 'Exempt');
      assert.match(ex.Note, /Exempt: On long leave/);
      assert.equal(robot.items('Attestations').length, 2, 'the row is kept');
    } finally { await robot.close(); }
  });
});
