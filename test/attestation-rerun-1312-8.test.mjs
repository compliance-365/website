// 1.312.8: running a stopped attestation campaign again asks only whoever is missing.
// Before, the second run wrote a second row for everyone who already had one (and the
// campaign said "re-run it for whoever is missing"). Live 1.281.1 behaves the old way.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import CheckpointLib from '../public/checkpoint/lib.js';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows } from './helpers/robot-user.mjs';

describe('who still needs asking (logic)', () => {
  const rows = [
    { docName: 'P', docVersion: '1.0', upn: 'a@x.com', userId: 'oa', status: 'Assigned' },
    { docName: 'P', docVersion: '1.0', upn: 'b@x.com', userId: '', status: 'Acknowledged', acknowledged: '2026-12-01' },
    { docName: 'P', docVersion: '0.9', upn: 'c@x.com', userId: 'oc', status: 'Assigned' },
    { docName: 'Q', docVersion: '1.0', upn: 'd@x.com', userId: 'od', status: 'Assigned' }
  ];
  const users = ['a', 'b', 'c', 'd', 'e'].map((n) => ({ id: 'o' + n, upn: n.toUpperCase() + '@x.com', name: n }));
  // 1.313.4: someone who already acknowledged this version is left out too (it was asked again in 1.312.8).
  // A different version or a different document still asks them.
  test('a request, open or acknowledged, for the same document and version is skipped', () => {
    const r = CheckpointLib.attestationAudienceToAsk(users, rows, 'P', '1.0');
    assert.deepEqual(r.skipped.map((u) => u.name), ['a', 'b']);
    assert.equal(r.acknowledged, 1);
    assert.deepEqual(r.ask.map((u) => u.name), ['c', 'd', 'e']);
  });
  test('matches on sign-in name when there is no account id, ignoring case', () => {
    const r = CheckpointLib.attestationAudienceToAsk([{ id: '', upn: 'A@X.com', name: 'a' }], [{ docName: 'P', docVersion: '1', upn: 'a@x.com', status: 'Assigned' }], 'P', '1');
    assert.equal(r.skipped.length, 1);
  });
  test('nothing in the register skips nobody', () => {
    assert.equal(CheckpointLib.attestationAudienceToAsk(users, [], 'P', '1.0').ask.length, 5);
    assert.equal(CheckpointLib.attestationAudienceToAsk(users, null, 'P', '1.0').ask.length, 5);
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

describe('stopped campaign, run again', { skip: skipReason || false }, () => {
  test('rows already created are kept, only the missing people are added, nobody twice', async () => {
    const robot = await openRobotWindows(browser, base, { count: 1 });
    const [a] = robot.pages;
    await seen(a);
    try {
      await robot.open(a); await robot.ready(a); await closeModal(a);
      await a.evaluate(() => {
        const names = ['one', 'two', 'three', 'four'];
        window.Graph.listTenantUsers = async () => names.map((n) => ({ id: 'oid-' + n, upn: n + '@x.com', name: n, mail: n + '@x.com' }));
        window._docs = [{ id: 'D-1', name: 'Test policy', version: '1.0' }];
        // The third row cannot be saved: the campaign stops partway.
        const real = window.Graph.g; let posts = 0; window.__failThird = true;
        window.Graph.g = (url, o) => {
          if (window.__failThird && o && String(o.method).toUpperCase() === 'POST' && /\/items$/.test(String(url)) && o.body && o.body.fields && /^ATT-/.test(o.body.fields.RefId || '') && ++posts >= 3) { const e = new Error('Graph 500'); e.status = 500; return Promise.reject(e); }
          return real(url, o);
        };
      });
      await a.evaluate(() => window.App.go('attestations'));
      await a.evaluate(() => window.App.toggleNewCampaign());
      const launch = async () => {
        await a.evaluate(() => { document.getElementById('campaignDoc').innerHTML = '<option value="D-1">Test policy</option>'; document.getElementById('campaignNotify').checked = false; window.App.launchCampaign(); });
        await a.locator('#modalBox.open').waitFor();
        const ask = await a.locator('#modalBox').innerText();
        await a.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Launch' }).click();
        return ask;
      };
      await launch();
      await until(async () => /Stopped partway/.test(await a.locator('#campaignLaunchStatus').innerText()), 30000);
      assert.equal(robot.items('Attestations').length, 2, 'two rows were saved before it stopped');
      await a.evaluate(() => { window.__failThird = false; });
      const ask = await launch();
      assert.match(ask, /2 more already have a request for this version/);
      assert.match(ask, /to 2 people/);
      await until(() => robot.items('Attestations').length >= 4, 30000);
      const rows = robot.items('Attestations');
      assert.equal(rows.length, 4);
      assert.deepEqual(rows.map((f) => f.UserUpn).sort(), ['four@x.com', 'one@x.com', 'three@x.com', 'two@x.com']);
      assert.equal(new Set(rows.map((f) => f.RefId)).size, 4, 'every record number is its own');
      // A third run has nobody to ask and writes nothing.
      await a.evaluate(() => { document.getElementById('campaignDoc').innerHTML = '<option value="D-1">Test policy</option>'; window.App.launchCampaign(); });
      await new Promise((r) => setTimeout(r, 500));
      assert.equal(robot.items('Attestations').length, 4);
    } finally { await robot.close(); }
  });
});
