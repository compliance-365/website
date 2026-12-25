// Training video player: the course opens on its video, in Compliance365's
// branding with the client named on the cards; "Read it instead" opens the
// written lessons; the questions come after the video or the reading; nothing
// is recorded about watching; courses without a video are unchanged.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows } from './helpers/robot-user.mjs';

const require = createRequire(import.meta.url);
globalThis.window = globalThis.window || {};
require('../public/checkpoint/courses.js');
const VIDEOS = globalThis.window.TRAINING_VIDEOS;
const COURSES = globalThis.window.TRAINING_COURSES;

describe('video files and table', () => {
  test('every listed video belongs to a real course and its files exist, with captions', () => {
    for (const [id, v] of Object.entries(VIDEOS)) {
      assert.ok(COURSES.some((c) => c.id === id), id + ' is a course');
      for (const f of [v.src, v.captions]) assert.ok(existsSync(new URL('../public/checkpoint/' + f, import.meta.url)), f + ' exists');
      assert.ok(statSync(new URL('../public/checkpoint/' + v.src, import.meta.url)).size < 15 * 1024 * 1024, 'small enough to serve from the site');
      assert.match(readFileSync(new URL('../public/checkpoint/' + v.captions, import.meta.url), 'utf8'), /^WEBVTT/);
      assert.ok(!/^\/|^https?:/.test(v.src), 'relative, so it works from /checkpoint/ and /checkpoint-next/');
    }
  });
  test('no person is named in the captions', () => {
    for (const v of Object.values(VIDEOS)) assert.ok(!/\bMatt\b|Nicholas/.test(readFileSync(new URL('../public/checkpoint/' + v.captions, import.meta.url), 'utf8')));
  });
  test('the page security policy already allows media from this site', () => {
    const html = readFileSync(new URL('../public/checkpoint/index.html', import.meta.url), 'utf8');
    const csp = /Content-Security-Policy" content="([^"]+)"/.exec(html)[1];
    assert.match(csp, /default-src 'self'/);
    assert.ok(!/media-src/.test(csp) || /media-src[^;]*'self'/.test(csp));
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let browser = null, server = null, base = null;
if (!skipReason) { try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); } catch (e) { skipReason = 'Chromium not found'; } }
if (!skipReason) { server = await startStaticServer(); base = server.baseUrl; }
after(async () => { if (browser) await browser.close(); if (server) server.server.close(); });
const closeModal = (p) => p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
const LOGO = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8" fill="#0b7a75"/></svg>');

describe('the player', { skip: skipReason || false }, () => {
  test('opens on the video; Read it instead, Watch the video and Take the check all work; nothing is written', async () => {
    const robot = await openRobotWindows(browser, base, { count: 1 });
    const [a] = robot.pages;
    /* The Welcome tour opens 400 ms after a window's first full render and can land after closeModal, replacing a dialog
       this test has just opened. These tests are not about the tour, so the window has already seen it. */
    for (const pg of robot.pages) await pg.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).indexOf('cpWelcomeSeen') === 0 ? '1' : g.call(this, k); }; });
    try {
      await robot.open(a); await robot.ready(a); await closeModal(a);
      await a.evaluate(async (logo) => { await window.SpStore.load(); await window.SpStore.setSetting('clientDisplayName', 'Meridian Health'); await window.SpStore.setSetting('clientLogoUrl', logo); }, LOGO);
      await a.reload({ waitUntil: 'networkidle' }); await robot.ready(a); await closeModal(a);
      await a.evaluate(() => window.App.go('training'));
      await a.waitForSelector('#courseCatalogue .tr-course');
      const mark = robot.T.writes.length;
      await a.evaluate(() => window.App.openCourse('managers-leaders'));
      await a.waitForSelector('#trVideoFrame');
      // Opening card: Compliance365 mark and the client named, with their logo; no lesson and no questions yet.
      const start = await a.locator('#trVideoStart').innerText();
      assert.match(start, /Compliance365 staff training/i);
      assert.match(start, /narrated with an AI voice/);
      assert.match(start, /Prepared for Meridian Health/);
      assert.equal(await a.locator('#trVideoStart img.tr-vclient').count(), 1);
      assert.equal(await a.locator('.tr-lesson, #courseQuiz').count(), 0, 'the video comes first, then the questions');
      assert.equal(await a.locator('#trVideo track[kind="captions"]').count(), 1);
      assert.match(await a.locator('#trVideo source').getAttribute('src'), /^media\/training\/managers-leaders\.mp4$/);
      // Full screen is taken on the whole frame, so the branding stays on screen.
      await a.evaluate(() => { window.__fs = null; const f = document.getElementById('trVideoFrame'); f.requestFullscreen = () => { window.__fs = f.id; return Promise.resolve(); }; });
      await a.click('[data-action="App.courseVideoFullscreen"]');
      assert.equal(await a.evaluate(() => window.__fs), 'trVideoFrame');
      // Not watched yet: the check is not offered from the video.
      assert.equal(await a.locator('#trVideoCheckBtn').isVisible(), false);
      // Ending the video offers the check and a closing card.
      await a.evaluate(() => document.getElementById('trVideo').dispatchEvent(new Event('ended')));
      assert.equal(await a.locator('#trVideoCheckBtn').isVisible(), true);
      assert.match(await a.locator('#trVideoEnd').innerText(), /Now take the short check/);
      // Read it instead: lesson 1, with a way back to the video.
      await a.click('[data-action="App.courseReadInstead"]');
      await a.waitForSelector('.tr-lesson');
      assert.equal(await a.locator('#trVideoFrame').count(), 0);
      await a.click('[data-action="App.courseWatchVideo"]');
      await a.waitForSelector('#trVideoFrame');
      // Take the check goes to the questions.
      await a.evaluate(() => document.getElementById('trVideo').dispatchEvent(new Event('ended')));
      await a.click('#trVideoCheckBtn');
      await a.waitForSelector('#courseQuiz .tr-q');
      // Watching, reading and reaching the check record nothing.
      assert.deepEqual(robot.T.writes.slice(mark).filter((w) => /Training|Attestations/.test(w.list)), []);
    } finally { await robot.close(); }
  });
  test('the quick version and courses with no video are unchanged', async () => {
    const robot = await openRobotWindows(browser, base, { count: 1 });
    const [a] = robot.pages;
    /* The Welcome tour opens 400 ms after a window's first full render and can land after closeModal, replacing a dialog
       this test has just opened. These tests are not about the tour, so the window has already seen it. */
    for (const pg of robot.pages) await pg.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).indexOf('cpWelcomeSeen') === 0 ? '1' : g.call(this, k); }; });
    try {
      await robot.open(a); await robot.ready(a); await closeModal(a);
      await a.evaluate(() => { window.App.go('training'); });
      await a.waitForSelector('#courseCatalogue .tr-course');
      // Every course now has a video, so take one away in this page to see a course without.
      await a.evaluate(() => { delete window.TRAINING_VIDEOS['security-awareness']; });
      await a.evaluate(() => window.App.openCourse('security-awareness'));
      await a.waitForSelector('.tr-lesson');
      assert.equal(await a.locator('#trVideoFrame, [data-action="App.courseWatchVideo"]').count(), 0);
      await a.evaluate(() => window.App.closeCourse());
      await a.evaluate(() => window.App.openCourseQuick('managers-leaders'));
      await a.waitForSelector('.tr-lesson');
      assert.equal(await a.locator('#trVideoFrame').count(), 0, 'the 5-minute version is read, not watched');
    } finally { await robot.close(); }
  });
});
