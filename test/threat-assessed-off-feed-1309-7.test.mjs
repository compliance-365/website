// An advisory a person assessed stays in view when it leaves the feed (1.309.7). Before, "Affecting us" and
// every count came only from the advisories currently in the feed, so an "affects us" assessment with an open
// action vanished from the tiles when CISA's list moved on. The saved assessment is the record.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import CheckpointLib from '../public/checkpoint/lib.js';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows } from './helpers/robot-user.mjs';

const L = CheckpointLib;
const today = '2026-12-25';
const feed = [
  { cveId: 'CVE-NEW-1', vendor: 'Microsoft', product: 'Exchange', name: 'n1', description: 'd', dateAdded: '2026-12-20', dueDate: '2027-01-10', tags: ['microsoft365'], url: '' },
  { cveId: 'CVE-NEW-2', vendor: 'Cisco', product: 'IOS', name: 'n2', description: 'd', dateAdded: '2026-12-19', dueDate: '2027-01-09', tags: ['network'], url: '' }
];
const triage = {
  'CVE-2026-65660': { status: 'affected', note: 'We run SharePoint', by: 'Matt', date: '2026-10-01', actionId: 'ACT-010', title: 'Microsoft SharePoint' },
  'CVE-OLD-2': { status: 'na', note: 'Not used', by: 'Matt', date: '2026-10-02', actionId: '' },
  'CVE-NEW-1': { status: 'patched', note: 'Patched', by: 'Matt', date: '2026-12-21', actionId: '' },
  'CVE-BAD': { status: 'bogus' }
};
const acts = [{ id: 'ACT-010', status: 'Open' }, { id: 'ACT-011', status: 'Done' }];

describe('threatIntelTriage keeps assessed advisories that left the feed', () => {
  const v = L.threatIntelTriage(L.rankThreatIntelItems(feed, {}), triage, today, acts);
  test('an "affects us" assessment still counts, and is labelled off the feed with its action open', () => {
    assert.equal(v.counts.affected, 1);
    const it = v.items.find((i) => i.cveId === 'CVE-2026-65660');
    assert.equal(it.offFeed, true); assert.equal(it.assessment.status, 'affected');
    assert.equal(it.assessment.actionId, 'ACT-010'); assert.equal(it.assessment.actionState, 'open');
    assert.match(it.url, /CVE-2026-65660/); assert.equal(it.product, 'Microsoft SharePoint');
  });
  test('the feed counts stay the feed\'s own; assessed counts include the saved ones; nothing invalid is added', () => {
    assert.equal(v.counts.total, 2); assert.equal(v.counts.offFeed, 2);
    assert.equal(v.counts.awaiting, 1, 'only CVE-NEW-2 is awaiting');
    assert.equal(v.counts.assessed, 3);
    assert.ok(!v.items.some((i) => i.cveId === 'CVE-BAD'));
    assert.equal(v.items.find((i) => i.cveId === 'CVE-NEW-1').offFeed, undefined, 'one still in the feed is a normal row');
  });
  test('a closed action is said to be closed, and the advisory is still shown', () => {
    const w = L.threatIntelTriage([], { 'CVE-X-1': { status: 'affected', by: 'Matt', date: today, actionId: 'ACT-011' } }, today, acts);
    assert.equal(w.counts.affected, 1); assert.equal(w.items[0].assessment.actionState, 'closed');
    const m = L.threatIntelTriage([], { 'CVE-X-1': { status: 'affected', by: 'Matt', date: today, actionId: 'ACT-404' } }, today, acts);
    assert.equal(m.items[0].assessment.actionState, 'missing');
  });
  test('an empty feed with no records is still empty, and the old three-argument call works', () => {
    assert.equal(L.threatIntelTriage([], {}, today).items.length, 0);
    assert.equal(L.threatIntelTriage(L.rankThreatIntelItems(feed, {}), {}, today).counts.awaiting, 2);
  });
  test('the meeting pack already counted from the saved records and still does', () => {
    const p = L.threatIntelPackSummary(v, triage, acts);
    assert.equal(p.affected, 1); assert.equal(p.remediationOpen, 1);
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
const until = async (fn, ms) => { for (let i = 0; i < (ms || 8000) / 50 && !(await fn()); i++) await new Promise((r) => setTimeout(r, 50)); };
const closeModal = (p) => p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });

describe('Threat intel screen: assessed advisories that left the feed', { skip: skipReason || false }, () => {
  test('"Affecting us" still shows it, with its action; the app asks for the wide feed; nothing is written on opening', async () => {
    const robot = await openRobotWindows(browser, srv.baseUrl, { count: 1 });
    const [a] = robot.pages; const urls = [];
    await a.route(/Compliance365_Threat_Intel/, (route) => { urls.push(route.request().url()); route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ updatedAt: '2026-12-24T01:00:00Z', items: feed.map((x) => Object.assign({ knownRansomwareUse: false }, x)) }) }); });
    await robot.open(a); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    await a.evaluate(async (t) => {
      await window.SpStore.addAction({ id: 'ACT-010', title: 'Remediate CVE-2026-65660', type: 'Action', risk: '', control: 'A.8.8', pr: 'High', owner: 'Matt', due: '2026-12-30', status: 'Open', src: 'Threat intel' });
      await window.SpStore.setSetting('threatIntelTriage', t);
    }, JSON.stringify({ 'CVE-2026-65660': triage['CVE-2026-65660'] }));
    await robot.open(a); await robot.ready(a); await until(() => false, 1500); await closeModal(a);
    const w0 = robot.T.writes.length;
    await a.evaluate(() => window.App.go('threatintel'));
    await a.locator('.ti-row').first().waitFor();
    assert.ok(urls.length && urls.every((u) => /[?&]feed=wide\b/.test(u)), 'asks for the wide feed: ' + urls.join(' '));
    const tile = a.locator('#tiKpiRow .kpi', { hasText: 'Affecting us' });
    /* Each tile first draws its final number, then counts up from 0 over 1.2 s (countUp in app.js), so for a moment
       it reads 1, then 0, then 1 again. Wait out the count-up, then check the number it settles on. */
    await until(async () => /^1\b/.test(await tile.innerText()), 6000);
    await new Promise((r) => setTimeout(r, 1500));
    assert.match(await tile.innerText(), /^1\b/);
    await a.locator('button[data-action="App.filterThreat"][data-id="affected"]').first().click().catch(() => tile.click());
    const row = a.locator('.ti-row', { hasText: 'CVE-2026-65660' });
    await row.waitFor();
    const text = await row.innerText();
    assert.match(text, /No longer on the feed/); assert.match(text, /ACT-010/); assert.match(text, /Microsoft SharePoint/); assert.match(text, /action open/);
    assert.equal(robot.T.writes.length, w0, 'viewing wrote nothing');
    assert.deepEqual(a._errors, []);
    await robot.close();
  });
});
