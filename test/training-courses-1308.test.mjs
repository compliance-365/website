// New training courses (1.308.0): eight courses added, nothing existing changed.
//
// Matt, 24 Dec 2026: "no data is deleted or lost". Training records are
// per person, per course and per course version, so the three original
// courses must stay exactly as they were, and a client built on live 1.281.1
// must open in this build with every training row unchanged.
//   1. Content: structure, scoping by framework, no hard-coded intervals,
//      the three original courses identical to 1.281.1 and 1.307.5.
//   2. Browser, against a fake SharePoint (the real store): a client built on
//      1.281.1 with training rows opens here; nothing is written, every field
//      reads the same, the catalogue shows the old courses' progress, a new
//      course can be assigned and completed, and 1.281.1 reads the result.
//   3. Scoping on screen: an ISO 27001 client sees no AI or privacy
//      framework course; an ISO 42001 client sees the AI one; an ISO 27701
//      client sees the privacy one.
// Older builds come from git (git archive). Where git cannot find them
// (a shallow clone) those tests are skipped and say so.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, cpSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows } from './helpers/robot-user.mjs';

const require = createRequire(import.meta.url);
globalThis.window = globalThis.window || {};
require('../public/checkpoint/courses.js');
const COURSES = globalThis.window.TRAINING_COURSES;
const ORIGINAL = ['security-awareness', 'privacy-awareness', 'ai-use-oversight'];
const NEW = ['your-part-security', 'managers-leaders', 'suppliers-buying', 'incident-reporting', 'it-administrators', 'ai-governance-owners', 'privacy-requests-projects'];

const OLD = { '1.281.1': 'ac87ab1a', '1.307.5': '9fb1e26' };
function oldCourses(ref) {
  const src = execFileSync('git', ['show', ref + ':public/checkpoint/courses.js'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const sandbox = { window: {} }; vm.createContext(sandbox); vm.runInContext(src, sandbox);
  return sandbox.window.TRAINING_COURSES;
}
function entitled(c, fws) { return (c.frameworks || []).some((f) => fws.includes(f)); }

describe('the new courses', () => {
  test('seven new courses, each with its own id, alongside the original three', () => {
    const ids = COURSES.map((c) => c.id);
    assert.equal(new Set(ids).size, ids.length);
    ORIGINAL.concat(NEW).forEach((id) => assert.ok(ids.includes(id), id + ' is missing'));
    assert.equal(ids.length, ORIGINAL.length + NEW.length);
  });
  test('each is a complete course: lessons, a quick version, a toolbox talk and a bank of questions', () => {
    NEW.forEach((id) => {
      const c = COURSES.find((x) => x.id === id);
      assert.equal(c.version, '1.0');
      assert.ok(c.modules.length >= 4, id + ' lessons');
      assert.ok(c.controls.length >= 3, id + ' names the controls it serves');
      assert.ok(c.quiz.length >= 10 && c.quizDraw === 5 && c.passMark === 4, id + ' quiz');
      c.modules.forEach((m) => assert.ok(m.art && m.key.length === 3 && m.scenario, id + ': ' + m.heading));
    });
  });
  test('the framework a course belongs to decides who sees it', () => {
    const ai = COURSES.find((c) => c.id === 'ai-governance-owners');
    const pr = COURSES.find((c) => c.id === 'privacy-requests-projects');
    assert.deepEqual(ai.frameworks, ['iso42001']);
    assert.deepEqual(pr.frameworks, ['iso27701', 'privacyact']);
    const only27001 = NEW.filter((id) => entitled(COURSES.find((c) => c.id === id), ['iso27001']));
    assert.deepEqual(only27001, ['your-part-security', 'managers-leaders', 'suppliers-buying', 'incident-reporting', 'it-administrators']);
    // No security course quietly reaches AI or privacy-only clients.
    NEW.filter((id) => !['ai-governance-owners', 'privacy-requests-projects'].includes(id)).forEach((id) => {
      const c = COURSES.find((x) => x.id === id);
      assert.ok(!c.frameworks.includes('iso42001') && !c.frameworks.includes('privacyact'), id);
    });
  });
  test('the Australian module of the privacy course is flagged so it can be swapped', () => {
    const pr = COURSES.find((c) => c.id === 'privacy-requests-projects');
    assert.deepEqual(pr.modules.filter((m) => m.jurisdiction).map((m) => m.jurisdiction), ['AU']);
  });
  test('no course states an interval of its own: only the 30 days in the flagged Australian module', () => {
    const bad = [];
    NEW.forEach((id) => {
      const c = COURSES.find((x) => x.id === id);
      c.modules.forEach((m) => {
        const text = [m.intro].concat(m.points, [m.callout && m.callout.text], m.key, m.local).join(' ');
        const hits = text.match(/\b(daily|weekly|monthly|quarterly|annually|every (year|quarter|month|week)|each (year|quarter|month)|within \d+ (hours|days|months)|\d+ (hours|days|months))\b/gi) || [];
        if (hits.length && !m.jurisdiction) bad.push(id + ' / ' + m.heading + ': ' + hits.join(', '));
      });
    });
    assert.deepEqual(bad, []);
  });
  test('the courses never name the organisation\'s owner and make no promise about a client\'s own process', () => {
    const all = JSON.stringify(COURSES.filter((c) => NEW.includes(c.id)));
    assert.ok(!/\bMatt\b|Nicholas|Compliance365/.test(all));
    assert.ok(!/\byou will (never|not) be (disciplined|punished)/i.test(all), 'a promise the client\'s policy may not make');
  });
});

describe('the original courses are untouched', () => {
  for (const [ver, ref] of Object.entries(OLD)) {
    test('identical to ' + ver + ' (same ids, versions, questions and wording)', (t) => {
      let old;
      try { old = oldCourses(ref); } catch (e) { return t.skip('git cannot find ' + ref + ' here'); }
      ORIGINAL.forEach((id) => {
        const was = old.find((c) => c.id === id), now = COURSES.find((c) => c.id === id);
        assert.ok(was && now, id);
        assert.equal(now.version, was.version, id + ' version');
        assert.deepEqual(JSON.parse(JSON.stringify(now)), JSON.parse(JSON.stringify(was)), id + ' content');
      });
    });
  }
});

/* ---------- browser ---------- */
let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let browser = null;
const servers = [], dirs = [];
async function serve(dir) { const s = await startStaticServer(dir); servers.push(s); return s.baseUrl; }
if (!skipReason) {
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
let nowBuild = null, patchedBuild = null, oldBuild = null;
if (!skipReason) {
  nowBuild = await serve();
  try {
    const dir = mkdtempSync(join(tmpdir(), 'cp-1281-')); dirs.push(dir);
    execFileSync('sh', ['-c', 'git archive ' + OLD['1.281.1'] + ' public | tar -x -C ' + dir], { stdio: 'pipe' });
    oldBuild = await serve(join(dir, 'public'));
  } catch (e) { oldBuild = null; }
  // A copy of this build that lets the test choose which frameworks the client holds.
  const dir2 = mkdtempSync(join(tmpdir(), 'cp-now-')); dirs.push(dir2);
  cpSync(new URL('../public', import.meta.url).pathname, join(dir2, 'public'), { recursive: true });
  const f = join(dir2, 'public/checkpoint/app.js');
  const src = readFileSync(f, 'utf8');
  assert.ok(src.includes('  function orgProfileValue(key) {'));
  writeFileSync(f, src.replace('  function orgProfileValue(key) {', '  window.__S = function () { return S; };\n  function orgProfileValue(key) {'));
  patchedBuild = await serve(join(dir2, 'public'));
}
after(async () => {
  if (browser) await browser.close();
  servers.forEach((s) => s.server.close());
  dirs.forEach((d) => rmSync(d, { recursive: true, force: true }));
});

const until = async (fn, ms) => { for (let i = 0; i < (ms || 8000) / 50 && !(await fn()); i++) await new Promise((r) => setTimeout(r, 50)); };
const closeModal = (p) => p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
const clone = (x) => JSON.parse(JSON.stringify(x));
const rows = (robot, name) => Object.fromEntries(robot.items(name).map((f) => [f.RefId || f.Title, clone(f)]));
function diffRows(before, after) {
  const out = [];
  for (const id of new Set(Object.keys(before).concat(Object.keys(after)))) {
    if (!before[id]) { out.push(id + ' appeared'); continue; }
    if (!after[id]) { out.push(id + ' is gone'); continue; }
    for (const k of new Set(Object.keys(before[id]).concat(Object.keys(after[id])))) {
      if (JSON.stringify(before[id][k]) !== JSON.stringify(after[id][k])) out.push(id + '.' + k + ': ' + JSON.stringify(before[id][k]) + ' -> ' + JSON.stringify(after[id][k]));
    }
  }
  return out;
}
const readTraining = (page) => page.evaluate(async () => (await window.SpStore.load()).training.map((t) => { const c = JSON.parse(JSON.stringify(t)); delete c._sp; return c; }));
const catalogueIds = (page) => page.locator('#courseCatalogue [data-action="App.openCourse"]').evaluateAll((els) => els.map((e) => e.dataset.id));

/* Training rows as a real client has them: completed, assigned, overdue,
   a retake with several attempts, an exempt person, a toolbox-talk
   completion, a course version that is no longer current, and a course
   that does not exist (a record must never depend on the catalogue). */
const RECORDS = [
  { id: 'TRN-0001', campaign: 'TCAMP-0001', courseId: 'security-awareness', courseTitle: 'Security Awareness', courseVersion: '1.0', upn: 'ekin@contoso.com', userName: 'Ekin', assigned: '2026-03-01', due: '2026-03-31', completed: '2026-03-10', status: 'Completed', score: '5/5', attempts: 1, source: 'campaign', note: '', method: 'Online', quizLog: '2026-03-10:sa-01+,sa-02+,sa-03+,sa-04+,sa-05+' },
  { id: 'TRN-0002', campaign: 'TCAMP-0001', courseId: 'security-awareness', courseTitle: 'Security Awareness', courseVersion: '1.0', upn: 'cem@contoso.com', userName: 'Cem', assigned: '2026-03-01', due: '2026-03-31', completed: '', status: 'Assigned', score: '', attempts: 0, source: 'campaign', note: '', method: '', quizLog: '' },
  { id: 'TRN-0003', campaign: 'TCAMP-0001', courseId: 'security-awareness', courseTitle: 'Security Awareness', courseVersion: '0.9', upn: 'old@contoso.com', userName: 'Old Version', assigned: '2025-01-01', due: '2025-01-31', completed: '2025-01-20', status: 'Completed', score: '4/5', attempts: 2, source: 'campaign', note: 'Done on the earlier version', method: 'Online', quizLog: '' },
  { id: 'TRN-0004', campaign: 'TCAMP-0002', courseId: 'privacy-awareness', courseTitle: 'Privacy & Personal Information', courseVersion: '1.0', upn: 'ekin@contoso.com', userName: 'Ekin', assigned: '2026-05-01', due: '2026-05-31', completed: '2026-05-04', status: 'Completed', score: '4/5', attempts: 3, source: 'campaign', note: '', method: 'Online', quizLog: '2026-05-04:pa-01-,pa-02+' },
  { id: 'TRN-0005', campaign: 'TCAMP-0002', courseId: 'privacy-awareness', courseTitle: 'Privacy & Personal Information', courseVersion: '1.0', upn: 'sam@contoso.com', userName: 'Sam Okafor', assigned: '2026-05-01', due: '2026-05-31', completed: '', status: 'Exempt', score: '', attempts: 0, source: 'campaign', note: 'On leave', method: '', quizLog: '' },
  { id: 'TRN-0006', campaign: 'TCAMP-0003', courseId: 'ai-use-oversight', courseTitle: 'Using AI Safely and Responsibly', courseVersion: '1.0', upn: 'kim@contoso.com', userName: 'Kim Patel', assigned: '2026-06-01', due: '2026-06-30', completed: '2026-06-15', status: 'Completed', score: '', attempts: 0, source: 'campaign', note: 'Toolbox talk on 2026-06-15, facilitated by Cem', method: 'Toolbox talk', quizLog: '' },
  { id: 'TRN-0007', campaign: 'TCAMP-0003', courseId: 'ai-use-oversight', courseTitle: 'Using AI Safely and Responsibly', courseVersion: '1.0', upn: 'cem@contoso.com', userName: 'Cem', assigned: '2026-06-01', due: '2026-06-30', completed: '', status: 'Overdue', score: '', attempts: 1, source: 'campaign', note: '', method: '', quizLog: '' },
  { id: 'TRN-0008', campaign: 'TCAMP-0004', courseId: 'a-course-that-was-retired', courseTitle: 'Retired course', courseVersion: '2.0', upn: 'ekin@contoso.com', userName: 'Ekin', assigned: '2025-02-01', due: '', completed: '2025-02-03', status: 'Completed', score: '3/3', attempts: 1, source: 'campaign', note: '', method: 'Online', quizLog: '' },
  { id: 'TRN-0009', campaign: 'TCAMP-0005', courseId: 'security-awareness', courseTitle: 'Security Awareness', courseVersion: '1.0', upn: 'odd@contoso.com', userName: 'Quotes "q" & <b>bold</b> — é', assigned: '2026-07-01', due: '', completed: '', status: 'Assigned', score: '', attempts: 0, source: 'refresher', note: 'Line one\nLine two', method: '', quizLog: '' }
];

async function buildClient() {
  const robot = await openRobotWindows(browser, oldBuild, { count: 1 });
  const [a] = robot.pages;
  await robot.open(a); await robot.ready(a);
  await a.evaluate(async (recs) => {
    const SP = window.SpStore;
    await SP.load();
    await SP.addTrainingAssignments(recs.map((r) => Object.assign({}, r)));
    const S = await SP.load();
    for (const r of recs) { const t = S.training.find((x) => x.id === r.id); Object.assign(t, r); await SP.updateTrainingRecord(t); }
  }, RECORDS);
  return robot;
}
const openTraining = async (robot, page) => {
  await robot.open(page); await robot.ready(page); await closeModal(page);
  await page.evaluate(() => { window.App.go('training'); });
  await page.waitForSelector('#courseCatalogue .tr-course');
  await closeModal(page);
};

describe('training records: a client built on 1.281.1 opens in this build', { skip: skipReason || false }, () => {
  test('nothing is written by opening it, every field reads the same, and the old courses show their progress', async (t) => {
    if (!oldBuild) return t.skip('git cannot find ' + OLD['1.281.1'] + ' here');
    const old = await buildClient();
    const before = rows(old, 'Training');
    assert.equal(Object.keys(before).length, RECORDS.length, 'the training register was built');
    const oldRead = await readTraining(old.pages[0]);
    assert.equal(oldRead.length, RECORDS.length);
    const T = old.T;
    await old.close();
    const deletes = []; const real = T.route;
    T.route = (m, u, b) => { if (m === 'DELETE') deletes.push(u); return real(m, u, b); };
    const mark = T.writes.length;
    const robot = await openRobotWindows(browser, nowBuild, { count: 1, tenant: T });
    const [a] = robot.pages;
    await openTraining(robot, a);
    await until(() => false, 1500);
    const wrote = T.writes.slice(mark).filter((w) => /Training|Attestations|Settings|Documents/.test(w.list));
    assert.deepEqual(wrote, [], 'opening Training wrote to SharePoint: ' + JSON.stringify(wrote).slice(0, 400));
    assert.deepEqual(deletes, []);
    assert.deepEqual(diffRows(before, rows(robot, 'Training')), [], 'every training field is unchanged');
    /* 1.309.9 reads one new field, userId (the person's account ID, kept from now on); older rows have none, so it is empty. Nothing else differs. */
    const nowReadClean = (await readTraining(a)).map((r) => { const c = Object.assign({}, r); assert.equal(c.userId, '', 'an older row has no account ID'); delete c.userId; return c; });
    assert.deepEqual(nowReadClean, oldRead, 'this build reads every record exactly as 1.281.1 did');
    const ids = await catalogueIds(a);
    // An ISO 27001 client sees the original security course, the AI course it has always seen
    // (unchanged), the privacy course, and the five new security courses, and no AI/privacy framework one.
    ['security-awareness', 'privacy-awareness', 'ai-use-oversight'].concat(['your-part-security', 'managers-leaders', 'suppliers-buying', 'incident-reporting', 'it-administrators']).forEach((id) => assert.ok(ids.includes(id), id + ' is in the catalogue: ' + ids.join()));
    assert.ok(!ids.includes('ai-governance-owners') && !ids.includes('privacy-requests-projects'), 'framework courses are hidden from an ISO 27001 client: ' + ids.join());
    const progress = await a.locator('#courseCatalogue .tr-course').evaluateAll((els) => Object.fromEntries(els.map((e) => [e.querySelector('[data-action="App.openCourse"]').dataset.id, (e.querySelector('.tr-mini-bar') || {}).title || ''])));
    assert.equal(progress['security-awareness'], '2 of 4 completed');
    assert.equal(progress['privacy-awareness'], '1 of 2 completed');
    assert.equal(progress['ai-use-oversight'], '1 of 2 completed');
    assert.equal(progress['your-part-security'], '', 'a new course starts with no records');
    assert.deepEqual(a._errors, []);
    // Assign a new course, complete it through the screen, and check nothing else moved.
    const snap = rows(robot, 'Training');
    await a.evaluate(async () => {
      const SP = window.SpStore;
      await SP.addTrainingAssignments([{ id: 'TRN-0100', campaign: 'TCAMP-0006', courseId: 'your-part-security', courseTitle: 'Your Part in the Security Programme', courseVersion: '1.0', upn: 'ekin@contoso.com', userName: 'Ekin', assigned: '2026-12-24', due: '2027-01-24', status: 'Assigned', source: 'campaign', note: '' }]);
    });
    await openTraining(robot, a);
    await a.evaluate(() => window.App.openCourse('your-part-security'));
    // 1.309.8: the course opens on its video; the written lessons are one click away.
    await a.waitForSelector('#trVideoFrame');
    await a.click('[data-action="App.courseReadInstead"]');
    await a.waitForSelector('.tr-lesson');
    assert.equal(await a.locator('.tr-key').count(), 3);
    for (let i = 0; i < 4; i++) await a.click('.tr-nav .btn:not(.ghost)');
    await a.waitForSelector('#courseQuiz .tr-q');
    const answers = await a.evaluate(() => window._courseState.drawn.map((q) => q.answer));
    for (let i = 0; i < answers.length; i++) await a.click(`#courseQuiz [data-id="${i}:${answers[i]}"]`);
    await a.click('[data-action="App.submitCourseQuiz"]');
    await until(() => (rows(robot, 'Training')['TRN-0100'] || {}).Status === 'Completed', 10000);
    // The saved pass is marked with a Course complete panel and one obvious next step.
    await a.waitForSelector('#trDone');
    assert.match(await a.locator('#trDone').innerText(), /Course complete[\s\S]*Your Part in the Security Programme[\s\S]*recorded/);
    assert.equal(await a.locator('#trDone .btn:not(.ghost)').count(), 1);
    const mine = rows(robot, 'Training')['TRN-0100'];
    assert.equal(mine.Status, 'Completed');
    assert.match(mine.QuizLog || '', /^\d{4}-\d{2}-\d{2}:(yp-\d\d\+,?){5}$/);
    const changed = diffRows(snap, rows(robot, 'Training')).filter((x) => !x.startsWith('TRN-0100'));
    assert.deepEqual(changed, [], 'no other training record changed');
    assert.deepEqual(deletes, [], 'nothing was deleted');
    assert.deepEqual(a._errors, []);
    // Going back: 1.281.1 reads what this build saved, including a course it has never heard of.
    const nowRead = await readTraining(a);
    await robot.close();
    const back = await openRobotWindows(browser, oldBuild, { count: 1, tenant: T });
    const [b] = back.pages;
    await back.open(b); await back.ready(b);
    await b.evaluate(() => { window.App.go('training'); });
    await b.waitForSelector('#courseCatalogue .tr-course');
    assert.deepEqual(await readTraining(b), nowRead.map((r) => { const c = Object.assign({}, r); delete c.userId; return c; }), '1.281.1 (which does not read the account ID) reads every record as this build left it');
    assert.deepEqual(b._errors, []);
    await back.close();
  });
});

describe('who sees which course, on screen', { skip: skipReason || false }, () => {
  for (const [name, fws, mustSee, mustNot] of [
    ['ISO 27001 only', { iso27001: true }, ['your-part-security', 'incident-reporting'], ['ai-governance-owners', 'privacy-requests-projects']],
    ['ISO 42001 as well', { iso27001: true, iso42001: true }, ['ai-governance-owners'], ['privacy-requests-projects']],
    ['ISO 27701 as well', { iso27001: true, iso27701: true }, ['privacy-requests-projects'], ['ai-governance-owners']],
    ['the Privacy Act', { privacyact: true }, ['privacy-requests-projects'], ['ai-governance-owners', 'it-administrators']]
  ]) {
    test(name, async () => {
      const robot = await openRobotWindows(browser, patchedBuild, { count: 1 });
      const [a] = robot.pages;
      await robot.open(a); await robot.ready(a); await closeModal(a);
      await a.evaluate((f) => { const S = window.__S(); Object.keys(S.entitlements).forEach((k) => { S.entitlements[k] = !!f[k]; }); window.App.go('training'); }, fws);
      await a.waitForSelector('#courseCatalogue');
      await a.evaluate(() => { window.App.go('dash'); window.App.go('training'); });
      await a.waitForTimeout(400);
      const ids = await catalogueIds(a);
      mustSee.forEach((id) => assert.ok(ids.includes(id), name + ' should see ' + id + ': ' + ids.join()));
      mustNot.forEach((id) => assert.ok(!ids.includes(id), name + ' should not see ' + id));
      await robot.close();
    });
  }
});
