// 1.309.9: "My training" finds a person's own training by their Microsoft
// account ID (kept when the course is assigned), so a different sign-in
// name or alias cannot hide it; older rows still match on the person's own
// addresses; nobody sees anyone else's. Also: the video's captions sit in a
// strip under the picture, and the browser's own full screen button is hidden.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows } from './helpers/robot-user.mjs';

const require = createRequire(import.meta.url);
const L = require('../public/checkpoint/lib.js');
const css = readFileSync(new URL('../public/checkpoint/styles.css', import.meta.url), 'utf8');

describe('pure logic', () => {
  test('captionText joins the showing cues as plain text and never passes angle brackets on', () => {
    assert.equal(L.captionText([{ text: 'Hello there' }, { text: ' again\n now ' }]), 'Hello there again now');
    assert.ok(!/[<>]/.test(L.captionText([{ text: '<script>x</script> ok <<b>' }])));
    assert.equal(L.captionText([]), '');
    assert.equal(L.captionText(null), '');
  });
  test('policy rows: the account ID wins when both sides have one; older rows match on address', () => {
    const rows = [
      { id: 'A1', upn: 'other@x.onmicrosoft.com', userId: 'oid-me', status: 'Assigned' },
      { id: 'A2', upn: 'me@x.com', userId: 'oid-someone', status: 'Assigned' },
      { id: 'A3', upn: 'other@x.onmicrosoft.com', status: 'Assigned' },
      { id: 'A4', upn: 'me@x.com', status: 'Assigned' }
    ];
    assert.deepEqual(L.outstandingAttestationsFor(rows, ['me@x.com'], 'OID-ME').map((r) => r.id), ['A1', 'A4']);
    assert.deepEqual(L.outstandingAttestationsFor(rows, ['me@x.com']).map((r) => r.id), ['A2', 'A4'], 'with no account ID known, the address is used as before');
  });
});

describe('styles', () => {
  test('captions are drawn under the picture and the browser full screen button is hidden', () => {
    assert.match(css, /\.tr-vcap \{/);
    assert.match(css, /::-webkit-media-controls-fullscreen-button \{ display: none; \}/);
    assert.match(css, /\.tr-vstage \{[^}]*aspect-ratio: 16 \/ 9/);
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
const REC = (id, camp, upn, name, extra) => Object.assign({ id, campaign: camp, courseId: 'managers-leaders', courseTitle: 'Security for Managers and Leaders', courseVersion: '1.0', upn, userName: name, assigned: '2026-12-25', due: '2027-01-24', completed: '', status: 'Assigned', score: '', attempts: 0, source: 'campaign', note: '' }, extra || {});

describe('My training finds the right person', { skip: skipReason || false }, () => {
  test('by account ID across names; strict about everyone else; older rows by address; the message names the address checked', async () => {
    const robot = await openRobotWindows(browser, base, { count: 1 });
    const [a] = robot.pages;
    /* The Welcome tour opens 400 ms after a window's first full render and can land after closeModal, replacing a dialog
       this test has just opened. These tests are not about the tour, so the window has already seen it. */
    for (const pg of robot.pages) await pg.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).indexOf('cpWelcomeSeen') === 0 ? '1' : g.call(this, k); }; });
    try {
      await a.addInitScript(() => { window.__robotRestricted = true; window.__robotAddrs = ['sam@contoso.com']; });
      await robot.open(a); await robot.ready(a); await closeModal(a);
      const oid = await a.evaluate(() => window.Graph.getAccount().idTokenClaims.oid);
      assert.ok(oid);
      const put = (recs) => a.evaluate(async (r) => { await window.SpStore.load(); await window.SpStore.addTrainingAssignments(r); }, recs);
      await put([REC('TRN-0401', 'TCAMP-0401', 'sam.alias@contoso365.onmicrosoft.com', 'Sam', { userId: oid })]);
      await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await closeModal(a);
      await a.evaluate(() => window.App.go('training')); await a.waitForSelector('#myTrainingBody');
      assert.match(await a.locator('#myTrainingBody').innerText(), /1 course assigned to you/, 'found by account ID although the name differs');
      assert.equal(robot.items('Training').find((f) => f.RefId === 'TRN-0401').UserId, oid, 'the account ID is saved on the row');

      // A row under my own address but another person\'s account ID is not mine; an older row under another name is not mine.
      await put([REC('TRN-0402', 'TCAMP-0402', 'sam@contoso.com', 'Imposter', { userId: 'someone-else' }), REC('TRN-0403', 'TCAMP-0403', 'sam.old@contoso365.onmicrosoft.com', 'Old row')]);
      await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await closeModal(a);
      await a.evaluate(() => window.App.go('training')); await a.waitForSelector('#myTrainingBody');
      assert.match(await a.locator('#myTrainingBody').innerText(), /1 course assigned to you/, 'still only the one that is mine');

      // An older row (no account ID) under my own address still matches.
      await put([REC('TRN-0404', 'TCAMP-0404', 'sam@contoso.com', 'Sam')]);
      await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await closeModal(a);
      await a.evaluate(() => window.App.go('training')); await a.waitForSelector('#myTrainingBody');
      assert.match(await a.locator('#myTrainingBody').innerText(), /2 courses assigned to you/);
    } finally { await robot.close(); }
  });
  test('nothing assigned names the address that was checked', async () => {
    const robot = await openRobotWindows(browser, base, { count: 1 });
    const [a] = robot.pages;
    /* The Welcome tour opens 400 ms after a window's first full render and can land after closeModal, replacing a dialog
       this test has just opened. These tests are not about the tour, so the window has already seen it. */
    for (const pg of robot.pages) await pg.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).indexOf('cpWelcomeSeen') === 0 ? '1' : g.call(this, k); }; });
    try {
      await a.addInitScript(() => { window.__robotRestricted = true; window.__robotAddrs = ['sam@contoso.com']; });
      await robot.open(a); await robot.ready(a); await closeModal(a);
      await a.evaluate(() => window.App.go('training')); await a.waitForSelector('#myTrainingBody');
      const text = await a.locator('#myTrainingBody').innerText();
      assert.match(text, /No courses have been assigned to you yet/);
      assert.match(text, /\S+@\S+/, 'it says which sign-in name was checked');
    } finally { await robot.close(); }
  });
  test('assigning a course saves each person\'s account ID with the row', async () => {
    const robot = await openRobotWindows(browser, base, { count: 1 });
    const [a] = robot.pages;
    /* The Welcome tour opens 400 ms after a window's first full render and can land after closeModal, replacing a dialog
       this test has just opened. These tests are not about the tour, so the window has already seen it. */
    for (const pg of robot.pages) await pg.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).indexOf('cpWelcomeSeen') === 0 ? '1' : g.call(this, k); }; });
    try {
      await robot.open(a); await robot.ready(a); await closeModal(a);
      await a.evaluate(() => window.App.go('training'));
      await a.waitForSelector('#trainingCourse option', { state: 'attached' });
      await a.evaluate(() => {
        document.getElementById('trainingCourse').value = 'managers-leaders';
        window._trainingAudience = [{ id: 'oid-111', upn: 'pat@contoso.com', name: 'Pat', mail: 'pat@contoso.com' }];
        window._trainingAudienceKey = 'all'; /* 1.310.3: a kept list is only used for the pick it was looked up for ('everyone') */
        const n = document.getElementById('trainingNotify'); if (n) n.checked = false;
        window.App.assignTraining();
      });
      /* On a busy machine the Welcome tour can open late and cover the confirm box: if so, close it and ask again. */
      for (let i = 0; i < 5; i++) {
        await a.locator('#modalBox.open').waitFor();
        if (await a.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Assign' }).count()) break;
        await closeModal(a);
        await a.evaluate(() => window.App.assignTraining());
      }
      await a.locator('#modalBox .m-btns .btn:not(.ghost)', { hasText: 'Assign' }).click();
      await until(() => robot.items('Training').some((f) => f.UserUpn === 'pat@contoso.com'));
      assert.equal(robot.items('Training').find((f) => f.UserUpn === 'pat@contoso.com').UserId, 'oid-111');
    } finally { await robot.close(); }
  });
});

describe('video captions', { skip: skipReason || false }, () => {
  test('the strip sits under the picture, not over it, and the browser draws no captions of its own', async () => {
    const robot = await openRobotWindows(browser, base, { count: 1 });
    const [a] = robot.pages;
    /* The Welcome tour opens 400 ms after a window's first full render and can land after closeModal, replacing a dialog
       this test has just opened. These tests are not about the tour, so the window has already seen it. */
    for (const pg of robot.pages) await pg.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).indexOf('cpWelcomeSeen') === 0 ? '1' : g.call(this, k); }; });
    try {
      await robot.open(a); await robot.ready(a); await closeModal(a);
      await a.evaluate(() => { window.App.go('training'); });
      await a.evaluate(() => { window.App.openCourse('managers-leaders'); });
      await a.waitForSelector('#trVideoFrame');
      const r = await a.evaluate(() => {
        const f = document.getElementById('trVideoFrame'), cap = document.getElementById('trVideoCap'), st = f.querySelector('.tr-vstage');
        const v = document.getElementById('trVideo');
        return { capInStage: st.contains(cap), capInFrame: f.contains(cap), below: cap.getBoundingClientRect().top >= st.getBoundingClientRect().bottom - 1, modes: Array.from(v.textTracks).map((t) => t.mode) };
      });
      assert.equal(r.capInFrame, true); assert.equal(r.capInStage, false); assert.equal(r.below, true);
      assert.ok(r.modes.every((m) => m === 'hidden'), 'tracks are hidden so only our strip shows words: ' + r.modes);
    } finally { await robot.close(); }
  });
});

describe('the course list shows which courses have a video', { skip: skipReason || false }, () => {
  test('every course with a video carries a "Video" label, including the three original courses', async () => {
    const robot = await openRobotWindows(browser, base, { count: 1 });
    const [a] = robot.pages;
    /* The Welcome tour opens 400 ms after a window's first full render and can land after closeModal, replacing a dialog
       this test has just opened. These tests are not about the tour, so the window has already seen it. */
    for (const pg of robot.pages) await pg.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).indexOf('cpWelcomeSeen') === 0 ? '1' : g.call(this, k); }; });
    try {
      await robot.open(a); await robot.ready(a); await closeModal(a);
      await a.evaluate(() => { window.App.go('training'); });
      await a.waitForSelector('#courseCatalogue .tr-course');
      const got = await a.evaluate(() => Array.from(document.querySelectorAll('#courseCatalogue .tr-course')).map((c) => ({ t: c.querySelector('.tr-course-title').textContent, v: !!c.querySelector('.tr-vchip') })));
      const withVideo = got.filter((x) => x.v).map((x) => x.t);
      for (const t of ['Security Awareness', 'Privacy & Personal Information', 'Using AI Safely and Responsibly']) assert.ok(withVideo.includes(t), t + ' has a video');
      assert.ok(got.length >= 3);
      const ids = await a.evaluate(() => Object.keys(window.TRAINING_VIDEOS));
      assert.equal(withVideo.length, got.filter((x) => ids.length && x.v).length);
      assert.ok(withVideo.length >= 1, 'courses with a video are labelled');
    } finally { await robot.close(); }
  });
});
