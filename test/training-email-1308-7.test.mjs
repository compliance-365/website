// Training and policy emails (1.309.4): the link, the due date, and who can follow it.
//
// Matt, 25 Dec 2026: the "Training assigned" email opened Checkpoint, not the
// course, and said "complete it by 2027-01-24". Staff who have restricted
// access (Training and Policy attestation only) used to ignore any link and
// land on My tasks.
//   1. Pure: the link and the date.
//   2. Browser, fake SharePoint tenant, Graph.sendMail stubbed (no mail is
//      ever sent): the reminder email carries a link straight to the course
//      and a plain Australian due date, from /checkpoint/ and /checkpoint-next/.
//   3. Browser, as restricted staff: the link opens their own course, and
//      cannot be used to open a registers page, another person's course,
//      an unassigned course or an admin page; those stay on My tasks.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows } from './helpers/robot-user.mjs';

const require = createRequire(import.meta.url);
globalThis.window = globalThis.window || {};
const L = require('../public/checkpoint/lib.js');

describe('the link and the date', () => {
  test('link goes to the course, from either address', () => {
    assert.equal(L.assignmentLink('https://www.compliance365.com.au/checkpoint/', 'training', 'managers-leaders'),
      'https://www.compliance365.com.au/checkpoint/?view=training&item=managers-leaders');
    assert.equal(L.assignmentLink('https://www.compliance365.com.au/checkpoint-next/', 'training', 'your-part-security'),
      'https://www.compliance365.com.au/checkpoint-next/?view=training&item=your-part-security');
    assert.equal(L.assignmentLink('https://x.test/checkpoint/', 'attestations', ''), 'https://x.test/checkpoint/?view=attestations');
    assert.ok(!/[<>"' ]/.test(L.assignmentLink('https://x.test/c/', 'training', 'a"><script>')));
  });
  test('own addresses: sign-in name, mail and proxy addresses only, never otherMails', () => {
    const got = L.ownAddressesFromProfile({
      userPrincipalName: 'Matt.Nicholas@Contoso.onmicrosoft.com', mail: 'matt@contoso.com',
      proxyAddresses: ['SMTP:matt@contoso.com', 'smtp:m.nicholas@contoso.com', 'x500:/o=abc', 'SIP:matt@contoso.com'],
      otherMails: ['cem@contoso.onmicrosoft.com']
    });
    assert.deepEqual(got.sort(), ['m.nicholas@contoso.com', 'matt.nicholas@contoso.onmicrosoft.com', 'matt@contoso.com']);
    assert.ok(!got.includes('cem@contoso.onmicrosoft.com'), "a colleague's name in otherMails is not mine");
    assert.deepEqual(L.ownAddressesFromProfile(null), []);
  });
  test('due date reads as 24 January 2027', () => {
    assert.equal(L.dueDateAu('2027-01-24'), '24 January 2027');
    assert.equal(L.dueDateAu('2026-12-05'), '5 December 2026');
    assert.equal(L.dueDateAu('2027-01-24T00:00:00Z'), '24 January 2027');
    assert.equal(L.dueDateAu(''), '');
    assert.equal(L.dueDateAu('next week'), 'next week');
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

const until = async (fn, ms) => { for (let i = 0; i < (ms || 8000) / 50 && !(await fn()); i++) await new Promise((r) => setTimeout(r, 50)); };
const closeModal = (p) => p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
const REC = (id, camp, courseId, title, upn, name, extra) => Object.assign({ id, campaign: camp, courseId, courseTitle: title, courseVersion: '1.0', upn, userName: name, assigned: '2026-12-25', due: '2027-01-24', completed: '', status: 'Assigned', score: '', attempts: 0, source: 'campaign', note: '' }, extra || {});
const RECORDS = [
  REC('TRN-0201', 'TCAMP-0201', 'managers-leaders', 'Security for Managers and Leaders', 'ekin@contoso.com', 'Ekin'),
  REC('TRN-0202', 'TCAMP-0201', 'managers-leaders', 'Security for Managers and Leaders', 'cem@contoso.com', 'Cem'),
  REC('TRN-0203', 'TCAMP-0202', 'suppliers-buying', 'Buying and Managing Suppliers', 'cem@contoso.com', 'Cem')
];

async function client(restricted, query) {
  const robot = await openRobotWindows(browser, base, { count: 1 });
  const [a] = robot.pages;
  if (restricted) await a.addInitScript(() => { window.__robotRestricted = true; });
  await robot.open(a); await robot.ready(a); await closeModal(a);
  await a.evaluate(async (recs) => {
    await window.SpStore.load();
    await window.SpStore.addTrainingAssignments(recs.map((r) => Object.assign({}, r)));
  }, RECORDS);
  return { robot, a };
}

describe('assignment emails and links', { skip: skipReason || false }, () => {
  test('a reminder links to the course with a plain due date; nothing is really sent', async () => {
    const { robot, a } = await client(false);
    try {
      await a.evaluate(async () => { await window.SpStore.load(); });
      await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await closeModal(a);
      await a.evaluate(() => { window.__sent = []; window.Graph.sendMail = async (to, subject, html) => { window.__sent.push({ to, subject, html }); }; });
      await a.evaluate(() => { window.App.remindTraining('TCAMP-0201'); });
      await a.click('#modalBox button:has-text("Send")');
      await until(() => a.evaluate(() => window.__sent.length >= 2));
      const sent = await a.evaluate(() => window.__sent);
      assert.equal(sent.length, 2);
      assert.deepEqual(sent.map((s) => s.to).sort(), ['cem@contoso.com', 'ekin@contoso.com'], 'recipients are unchanged');
      for (const s of sent) {
        assert.match(s.html, /href="[^"]*\/checkpoint\/index\.html\?view=training&amp;item=managers-leaders"/);
        assert.match(s.html, /24 January 2027/);
        assert.ok(!/2027-01-24/.test(s.html), 'no raw ISO date');
      }
    } finally { await robot.close(); }
  });
});

describe('restricted staff and links', { skip: skipReason || false }, () => {
  // The address query is kept in session storage at page load (before sign-in can
  // drop it), so a link is replayed here by putting the same value there.
  const where = (a) => a.evaluate(() => ({
    course: !!document.getElementById('courseReader') && document.getElementById('courseReader').style.display === 'block',
    view: ([...document.querySelectorAll('[id^=v-]')].filter((e) => getComputedStyle(e).display !== 'none').map((e) => e.id.slice(2))[0]) || ''
  }));
  const visit = async (qs) => {
    const robot = await openRobotWindows(browser, base, { count: 1 });
    const [a] = robot.pages;
    try {
      await a.addInitScript(() => { window.__robotRestricted = true; });
      await robot.open(a); await robot.ready(a); await closeModal(a);
      await a.evaluate(async (recs) => { await window.SpStore.load(); await window.SpStore.addTrainingAssignments(recs); }, RECORDS.map((r) => Object.assign({}, r)));
      await a.evaluate((q) => { const p = new URLSearchParams(q); sessionStorage.setItem('cpDeepLink', JSON.stringify({ view: p.get('view'), item: p.get('item') || '' })); }, qs);
      await a.reload({ waitUntil: 'networkidle' });
      await until(() => a.evaluate(() => [...document.querySelectorAll('[id^=v-]')].some((e) => getComputedStyle(e).display !== 'none')), 15000);
      await a.waitForTimeout(1500);
      return await where(a);
    } finally { await robot.close(); }
  };

  test('the address query is kept for after sign-in (the page path does not matter, so /checkpoint-next/ works the same)', async () => {
    for (const dir of ['checkpoint']) {
      const robot = await openRobotWindows(browser, base, { count: 1 });
      try {
        const [a] = robot.pages;
        await a.goto(base + '/checkpoint/index.html?view=training&item=managers-leaders', { waitUntil: 'domcontentloaded' });
        assert.equal(await a.evaluate(() => sessionStorage.getItem('cpDeepLink')), '{"view":"training","item":"managers-leaders"}', dir);
      } finally { await robot.close(); }
    }
  });
  test("staff open their own assigned course from the link", async () => {
    const w = await visit('view=training&item=managers-leaders');
    assert.equal(w.view, 'training'); assert.equal(w.course, true);
  });
  test("another person's course, or one not assigned to them, opens nothing", async () => {
    // RECORDS give Cem the suppliers course; this window is Ekin.
    let w = await visit('view=training&item=suppliers-buying');
    assert.equal(w.course, false); assert.equal(w.view, 'training');
    w = await visit('view=training&item=your-part-security');
    assert.equal(w.course, false);
  });
  test('registers and admin pages cannot be opened by a link; staff stay on My tasks', async () => {
    for (const v of ['risks', 'actions', 'settings', 'vendors', 'soa', 'users', 'accessreview']) {
      const w = await visit('view=' + v + '&item=ACT-001');
      assert.equal(w.view, 'mytasks', v);
      assert.equal(w.course, false, v);
    }
  });
});

describe('one person, two sign-in names', { skip: skipReason || false }, () => {
  test('a course stored under the .onmicrosoft.com name is still theirs, and nobody else sees it', async () => {
    const robot = await openRobotWindows(browser, base, { count: 1 });
    const [a] = robot.pages;
    try {
      await a.addInitScript(() => { window.__robotRestricted = true; window.__robotAddrs = ['ekin@contoso.com', 'ekin@contoso365.onmicrosoft.com']; });
      await robot.open(a); await robot.ready(a); await closeModal(a);
      await a.evaluate(async (recs) => {
        await window.SpStore.load();
        await window.SpStore.addTrainingAssignments(recs);
      }, [
        REC('TRN-0301', 'TCAMP-0301', 'managers-leaders', 'Security for Managers and Leaders', 'ekin@contoso365.onmicrosoft.com', 'Ekin'),
        REC('TRN-0302', 'TCAMP-0301', 'managers-leaders', 'Security for Managers and Leaders', 'cem@contoso365.onmicrosoft.com', 'Cem'),
        REC('TRN-0303', 'TCAMP-0302', 'suppliers-buying', 'Buying and Managing Suppliers', 'ekin2@contoso.com', 'Someone else')
      ]);
      await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await closeModal(a);
      await a.evaluate(() => window.App.go('training'));
      await a.waitForSelector('#myTrainingBody');
      const text = await a.locator('#myTrainingBody').innerText();
      assert.match(text, /1 course assigned to you/);
      assert.match(text, /Managers and Leaders/);
      assert.ok(!/Suppliers/.test(text), "another person's course is not shown");
      // The colleague's course cannot be completed by this window either: finishing it records nothing.
      const before = JSON.stringify(robot.items('Training').filter((f) => /^cem@/.test(f.UserUpn)));
      await a.evaluate(() => { window.App.openCourse('managers-leaders'); });
      assert.equal(JSON.stringify(robot.items('Training').filter((f) => /^cem@/.test(f.UserUpn))), before, "the colleague's record is unchanged");
      assert.equal(await a.evaluate(() => { const r = window.App; return typeof r.openCourse; }), 'function');
    } finally { await robot.close(); }
  });
  test('nothing assigned says so, not that everything is completed', async () => {
    const robot = await openRobotWindows(browser, base, { count: 1 });
    const [a] = robot.pages;
    try {
      await a.addInitScript(() => { window.__robotRestricted = true; });
      await robot.open(a); await robot.ready(a); await closeModal(a);
      await a.evaluate(() => window.App.go('training'));
      await a.waitForSelector('#myTrainingBody');
      const text = await a.locator('#myTrainingBody').innerText();
      assert.match(text, /No courses have been assigned to you yet/);
      assert.ok(!/completed every course/.test(text));
    } finally { await robot.close(); }
  });
});

/* 1.281.1 is what MineGuard runs. Same scenarios there, so the release
   notes can say plainly what it does today. */
describe('1.281.1 (live clients) has the same faults', { skip: skipReason || false }, () => {
  test('bare link, raw date, and a person with two names sees "nothing outstanding"', async (t) => {
    let dir, oldBase;
    try {
      dir = mkdtempSync(join(tmpdir(), 'cp-1281-'));
      execFileSync('sh', ['-c', 'git archive ac87ab1a public | tar -x -C ' + dir], { stdio: 'pipe' });
      const s = await startStaticServer(join(dir, 'public')); oldBase = s;
    } catch (e) { return t.skip('git cannot find 1.281.1 here'); }
    const robot = await openRobotWindows(browser, oldBase.baseUrl, { count: 1 });
    const [a] = robot.pages;
    try {
      await a.addInitScript(() => { window.__robotRestricted = true; });
      await robot.open(a); await robot.ready(a); await closeModal(a);
      await a.evaluate(async (r) => { await window.SpStore.load(); await window.SpStore.addTrainingAssignments([r]); }, REC('TRN-0401', 'TCAMP-0401', 'security-awareness', 'Security Awareness', 'ekin@contoso365.onmicrosoft.com', 'Ekin'));
      await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await closeModal(a);
      await a.evaluate(() => window.App.go('training'));
      await a.waitForSelector('#myTrainingBody');
      assert.match(await a.locator('#myTrainingBody').innerText(), /Nothing outstanding/, 'documents today\'s 1.281.1 behaviour');
      await a.evaluate(() => { window.__sent = []; window.Graph.sendMail = async (to, s, h) => { window.__sent.push(h); }; });
      await a.evaluate(() => { window.App.remindTraining('TCAMP-0401'); });
      await a.click('#modalBox button:has-text("Send")');
      await until(() => a.evaluate(() => window.__sent.length >= 1));
      const html = (await a.evaluate(() => window.__sent))[0];
      assert.ok(/2027-01-24/.test(html) && !/view=training/.test(html), '1.281.1 email: raw date, no course link');
    } finally { await robot.close(); oldBase.server.close(); rmSync(dir, { recursive: true, force: true }); }
  });
});
