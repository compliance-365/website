// 1.310.3: training and policy assignments go to the group that is picked when
// the person presses Assign, never to a group an earlier or slower look-up found.
// Found on 26 Dec 2026: training was saved against someone who was not in the group
// that was chosen. These tests change the group quickly, with a slow answer for the
// first group, and then press Assign.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows } from './helpers/robot-user.mjs';

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let browser = null, base = null, server = null;
if (!skipReason) {
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
if (!skipReason) { server = await startStaticServer(); base = server.baseUrl; }
after(async () => { if (browser) await browser.close(); if (server) server.server.close(); });

const until = async (fn, ms) => { for (let i = 0; i < (ms || 8000) / 50 && !(await fn()); i++) await new Promise((r) => setTimeout(r, 50)); };
const closeModal = (p) => p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
const seen = (pg) => pg.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).indexOf('cpWelcomeSeen') === 0 ? '1' : g.call(this, k); }; });

/* Two groups with the same name, as on Matt's tenant, and one group with its own name. The first is slow. */
const fakeGroups = () => {
  const people = { g1: { id: 'oid-slow', upn: 'slow@x.onmicrosoft.com', name: 'Slow Person', mail: 'slow@x.onmicrosoft.com' }, g2: { id: 'oid-dup', upn: 'dup@x.onmicrosoft.com', name: 'Dup Person', mail: 'dup@x.onmicrosoft.com' }, g3: { id: 'oid-right', upn: 'right@x.com', name: 'Right Person', mail: 'right@x.com' } };
  window.Graph.listTenantGroups = async () => [{ id: 'g1', name: 'All Company' }, { id: 'g2', name: 'All Company' }, { id: 'g3', name: 'Compliance365-app' }];
  window.Graph.listGroupMembers = (id) => new Promise((res) => setTimeout(() => res([people[id]]), id === 'g1' ? 900 : 20));
};

describe('assignments use the group that is picked', { skip: skipReason || false }, () => {
  for (const kind of ['training', 'policy']) {
    test(kind + ': a slow look-up for an earlier group cannot replace the group picked last', async () => {
      const robot = await openRobotWindows(browser, base, { count: 1 });
      const [a] = robot.pages;
      await seen(a);
      try {
        await robot.open(a); await robot.ready(a); await closeModal(a);
        await a.evaluate(fakeGroups);
        const ids = kind === 'training' ? { aud: 'trainingAudience', grp: 'trainingGroup', prev: 'trainingAudiencePreview' } : { aud: 'campaignAudience', grp: 'campaignGroup', prev: 'campaignAudiencePreview' };
        await a.evaluate((k) => window.App.go(k === 'training' ? 'training' : 'attestations'), kind);
        if (kind === 'training') { await a.evaluate(() => window.App.toggleNewTraining()); await a.waitForSelector('#trainingCourse option', { state: 'attached' }); }
        else { await a.evaluate(() => window.App.toggleNewCampaign && window.App.toggleNewCampaign()); }
        await a.waitForSelector('#' + ids.grp + ' option[value="g3"]', { state: 'attached' });
        await a.evaluate((i) => {
          const m = document.getElementById(i.aud); m.value = 'group'; m.dispatchEvent(new Event('change', { bubbles: true }));
          const g = document.getElementById(i.grp);
          g.value = 'g1'; g.dispatchEvent(new Event('change', { bubbles: true }));
          g.value = 'g3'; g.dispatchEvent(new Event('change', { bubbles: true }));
        }, ids);
        await new Promise((r) => setTimeout(r, 1400)); /* the slow answer for the first group has now arrived */
        const shown = await a.locator('#' + ids.prev).innerText();
        assert.match(shown, /Right Person/, 'the preview shows the group that is picked');
        assert.doesNotMatch(shown, /Slow Person/);
        await a.evaluate((k) => {
          if (k === 'training') { document.getElementById('trainingCourse').value = 'managers-leaders'; document.getElementById('trainingNotify').checked = false; window.App.assignTraining(); }
          else { window._docs = [{ id: 'D-1', name: 'Test policy', version: '1.0' }]; document.getElementById('campaignDoc').innerHTML = '<option value="D-1">Test policy</option>'; document.getElementById('campaignNotify').checked = false; window.App.launchCampaign(); }
        }, kind);
        await a.locator('#modalBox.open').waitFor();
        const ask = await a.locator('#modalBox').innerText();
        assert.match(ask, /Right Person|1 person/, 'the question names one person');
        assert.doesNotMatch(ask, /Slow Person|Dup Person/);
        assert.match(ask, /the group "Compliance365-app"/, 'it names the group');
        if (kind === 'training') {
          await a.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Assign' }).click();
          await until(() => robot.items('Training').some((f) => f.UserUpn === 'right@x.com'));
          const rows = robot.items('Training');
          assert.deepEqual(rows.map((f) => f.UserUpn), ['right@x.com'], 'only the person in the picked group was assigned');
          assert.equal(rows[0].UserId, 'oid-right');
        }
      } finally { await robot.close(); }
    });
    test(kind + ': a group changed without a fresh look-up is looked up again when Assign is pressed', async () => {
      const robot = await openRobotWindows(browser, base, { count: 1 });
      const [a] = robot.pages;
      await seen(a);
      try {
        await robot.open(a); await robot.ready(a); await closeModal(a);
        await a.evaluate(fakeGroups);
        const ids = kind === 'training' ? { aud: 'trainingAudience', grp: 'trainingGroup' } : { aud: 'campaignAudience', grp: 'campaignGroup' };
        await a.evaluate((k) => window.App.go(k === 'training' ? 'training' : 'attestations'), kind);
        if (kind === 'training') { await a.evaluate(() => window.App.toggleNewTraining()); await a.waitForSelector('#trainingCourse option', { state: 'attached' }); }
        else { await a.evaluate(() => window.App.toggleNewCampaign && window.App.toggleNewCampaign()); }
        await a.waitForSelector('#' + ids.grp + ' option[value="g3"]', { state: 'attached' });
        await a.evaluate((i) => {
          const m = document.getElementById(i.aud); m.value = 'group'; m.dispatchEvent(new Event('change', { bubbles: true }));
          const g = document.getElementById(i.grp); g.value = 'g3'; g.dispatchEvent(new Event('change', { bubbles: true }));
        }, ids);
        await new Promise((r) => setTimeout(r, 400));
        await a.evaluate((i) => { document.getElementById(i.grp).value = 'g2'; }, ids); /* no change event, as when a page or a script sets it */
        await a.evaluate((k) => {
          if (k === 'training') { document.getElementById('trainingCourse').value = 'managers-leaders'; document.getElementById('trainingNotify').checked = false; window.App.assignTraining(); }
          else { window._docs = [{ id: 'D-1', name: 'Test policy', version: '1.0' }]; document.getElementById('campaignDoc').innerHTML = '<option value="D-1">Test policy</option>'; document.getElementById('campaignNotify').checked = false; window.App.launchCampaign(); }
        }, kind);
        await a.locator('#modalBox.open').waitFor();
        const ask = await a.locator('#modalBox').innerText();
        assert.match(ask, /Dup Person/, 'it asks about the group that is picked now');
        assert.doesNotMatch(ask, /Right Person/);
      } finally { await robot.close(); }
    });
  }
});

describe('a deleted library answer leaves a saved questionnaire draft', { skip: skipReason || false }, () => {
  test('it goes back to "read it before you approve" and is not in the reply file', async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    page._errors = []; page.on('pageerror', (e) => page._errors.push(String(e)));
    await page.goto(base + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500); await page.keyboard.press('Escape');
    await page.evaluate(() => window.App.go('questionnaires')); await page.waitForSelector('#qrInput', { state: 'attached' });
    await page.evaluate(() => { document.getElementById('qrInput').value = 'Do you have a clean desk policy?\nDo you hold an annual review of access?'; window.App.qrAnalyse(); });
    await page.fill('#qrAns-0', 'Yes. Reviewed every year.');
    await page.fill('#qrAns-1', 'Yes. Every quarter.');
    await page.evaluate(() => { window.App.qrApprove(0); }); await page.waitForTimeout(300);
    await page.evaluate(() => { window.App.qrApprove(1); }); await page.waitForTimeout(300);
    assert.match(await page.locator('#qrWorkspace').innerText(), /Approved to library as/);
    const id = await page.evaluate(() => { const k = Object.keys(sessionStorage).find((x) => /^cp\.qr\.draft\./.test(x) && !/\.book$/.test(x)); return JSON.parse(sessionStorage.getItem(k)).items[0].approvedId; });
    assert.ok(id);
    await page.evaluate((i) => { window.__d = window.App.deleteAnswer(i); }, id);
    await page.locator('#modalBox.open').waitFor();
    await page.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Delete' }).click();
    await page.evaluate(() => window.__d); await page.waitForTimeout(300);
    const text = await page.locator('#qrWorkspace').innerText();
    const approvedNow = (text.match(/Approved to library as/g) || []).length;
    assert.equal(approvedNow, 1, 'only the answer that is still in the library stays approved');
    const drafts = await page.evaluate(() => Object.keys(sessionStorage).filter((k) => /^cp\.qr\.draft\./.test(k) && !/\.book$/.test(k)).map((k) => JSON.parse(sessionStorage.getItem(k))));
    assert.equal(drafts[0].items.filter((it) => it.approvedId).length, 1, 'the kept draft agrees');
    assert.deepEqual(page._errors, []); await page.close();
  });
});
