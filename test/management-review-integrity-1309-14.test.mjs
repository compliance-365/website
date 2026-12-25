// Management review integrity (1.309.14): a review only counts for what it recorded,
// saving never leaves orphan or duplicate actions, dates are honest, and older reviews
// are shown as they are, never rewritten.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { startStaticServer, openTwoWindows } from './helpers/two-windows.mjs';

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let srv = null, browser = null;
if (!skipReason) {
  srv = await startStaticServer();
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });

const state = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('checkpoint-demo-v8')));
async function open(opts) {
  opts = opts || {};
  const ctx = await browser.newContext({ viewport: { width: opts.width || 1280, height: 900 }, colorScheme: opts.scheme || 'dark' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  page._errors = [];
  page.on('pageerror', (e) => page._errors.push(String(e)));
  await page.goto(srv.baseUrl + '/checkpoint/index.html?demo=1&view=reviews', { waitUntil: 'networkidle' });
  await page.waitForSelector('#reviewRows');
  page._ctx = ctx;
  return page;
}
const close = async (page) => { assert.deepEqual(page._errors, []); await page._ctx.close(); };
/* Fill the four-step form the way a person would have, then save it. */
function fillDraft(page, o) {
  return page.evaluate((o) => {
    window.App.toggleAddReview();
    const d = window._mr, L = window.CheckpointLib;
    d.date = o.date || L.todayStr(); d.chair = 'Mei Chen'; d.attendees = 'Mei Chen, Sam Okafor';
    L.MR_INPUT_SECTIONS.forEach((x) => { d.inputNotes[x.key] = { verdict: 'noted', note: 'ok' }; });
    ['suitable', 'adequate', 'effective'].forEach((k) => { d.conclusion[k] = { answer: 'yes' }; });
    d.actions = (o.actions || []).map((t, i) => ({ title: t, owner: 'Sam Okafor', due: '2027-02-0' + (i + 1) }));
    d.step = 4;
  }, o);
}
const save = (page) => page.evaluate(() => window.App.mrSave());
const mrActions = (st, id) => st.actions.filter((a) => a.src === 'Management review ' + id);

describe('saving a management review', { skip: skipReason || false }, () => {
  test('review and actions are saved, with the entered date, and nothing is left pending', async () => {
    const page = await open();
    const before = await state(page);
    await fillDraft(page, { actions: ['Renew the penetration test', 'Brief the board', 'Review supplier list'] });
    await save(page);
    const st = await state(page);
    const r = st.reviews.find((x) => x.id === 'MR-002');
    assert.ok(r, 'the review is saved');
    const rec = JSON.parse(r.record);
    assert.equal(rec.enteredOn, await page.evaluate(() => window.CheckpointLib.todayStr()));
    assert.equal(rec.actionsPending, undefined, 'all actions made it');
    assert.equal(rec.actionIds.length, 3);
    const mine = mrActions(st, 'MR-002');
    assert.deepEqual(mine.map((a) => a.id).sort(), rec.actionIds.slice().sort());
    assert.equal(st.actions.length, before.actions.length + 3);
    assert.ok(mine.every((a) => a.status === 'Open' && a.owner && a.due && a.type === 'Action'));
    assert.equal(st.settings.mrDraft || '', '', 'the draft is cleared once the review exists');
    await close(page);
  });

  test('a failed review save creates nothing and keeps the draft; trying again makes one copy', async () => {
    const page = await open();
    const before = await state(page);
    await fillDraft(page, { actions: ['A one', 'A two'] });
    await page.evaluate(() => { const s = window.DemoStore, orig = s.addReview; window.__orig = orig; s.addReview = async () => { throw new Error('boom'); }; });
    await save(page);
    let st = await state(page);
    assert.equal(st.reviews.length, before.reviews.length, 'no review');
    assert.equal(st.actions.length, before.actions.length, 'no orphan actions');
    assert.equal(await page.evaluate(() => !!window._mr), true, 'the draft is kept');
    await page.evaluate(() => { window.DemoStore.addReview = window.__orig; });
    await save(page);
    st = await state(page);
    assert.equal(st.reviews.length, before.reviews.length + 1);
    assert.equal(st.actions.length, before.actions.length + 2, 'exactly two actions, not four');
    await close(page);
  });

  test('a failed action save leaves the review pointing at what is still to add, and Add them now does not copy', async () => {
    const page = await open();
    const before = await state(page);
    await fillDraft(page, { actions: ['First', 'Second', 'Third'] });
    await page.evaluate(() => { const s = window.DemoStore, orig = s.addAction; window.__orig = orig; let n = 0; s.addAction = async (a) => { if (++n === 2) throw new Error('boom'); return orig.call(s, a); }; });
    await save(page);
    let st = await state(page);
    let rec = JSON.parse(st.reviews.find((x) => x.id === 'MR-002').record);
    assert.equal(mrActions(st, 'MR-002').length, 2, 'two of three saved');
    assert.equal(rec.actionsPending.length, 1);
    assert.equal(rec.actionsPending[0].title, 'Second');
    assert.match(await page.locator('#drawer').innerText(), /not yet in the Actions register[\s\S]*Second[\s\S]*Add them now/i);
    await page.evaluate(() => { window.DemoStore.addAction = window.__orig; });
    await page.evaluate(() => window.App.mrRetryActions('MR-002'));
    await page.evaluate(() => window.App.mrRetryActions('MR-002'));
    st = await state(page);
    rec = JSON.parse(st.reviews.find((x) => x.id === 'MR-002').record);
    assert.equal(rec.actionsPending, undefined);
    const mine = mrActions(st, 'MR-002');
    assert.equal(mine.length, 3, 'three actions, once each');
    assert.equal(new Set(st.actions.map((a) => a.id)).size, st.actions.length, 'no duplicate ids anywhere');
    assert.deepEqual(rec.actionIds.slice().sort(), mine.map((a) => a.id).sort());
    assert.equal(st.actions.length, before.actions.length + 3);
    await close(page);
  });

  test('if another window took a planned number meanwhile, the action gets the next free one and the other action is untouched', async () => {
    const page = await open();
    await fillDraft(page, { actions: ['Mine'] });
    const planned = await page.evaluate(() => {
      const s = window.DemoStore, orig = s.addReview;
      s.addReview = async (r) => { const rec = JSON.parse(r.record); await s.addAction({ id: rec.actionIds[0], title: 'Someone else', type: 'Action', risk: '', control: '', pr: 'Low', owner: 'Kim', ownerEmail: '', due: '2027-01-01', status: 'Open', evidenceUrl: '', src: 'Other window' }); window.__taken = rec.actionIds[0]; return orig.call(s, r); };
    });
    await save(page);
    const st = await state(page);
    const taken = await page.evaluate(() => window.__taken);
    const other = st.actions.find((a) => a.id === taken);
    assert.equal(other.title, 'Someone else', 'the other window\'s action is intact');
    const mine = mrActions(st, 'MR-002');
    assert.equal(mine.length, 1); assert.notEqual(mine[0].id, taken);
    assert.deepEqual(JSON.parse(st.reviews.find((x) => x.id === 'MR-002').record).actionIds, [mine[0].id], 'the review points at the real id');
    await close(page);
  });

  test('a future date is refused; a late entry is allowed and shown', async () => {
    const page = await open();
    const before = await state(page);
    await fillDraft(page, { date: '2099-01-01', actions: [] });
    await save(page);
    assert.equal((await state(page)).reviews.length, before.reviews.length, 'nothing saved');
    assert.match(await page.evaluate(() => window.CheckpointLib.mrReadiness(window._mr)[0]), /in the future/);
    await page.evaluate(() => { window._mr.date = '2026-03-03'; window._mr.step = 4; window.App.mrStep(4); });
    assert.match(await page.locator('#mrWizard').innerText(), /held 3 Mar 2026, and is being entered today/);
    await save(page);
    await page.evaluate(() => window.App.go('reviews'));
    assert.match(await page.locator('#reviewRows').innerText(), /3 Mar 2026[\s\S]*Entered \d+ months later/);
    await close(page);
  });
});

describe('older reviews', { skip: skipReason || false }, () => {
  test('are shown as incomplete, with what is missing, and are never rewritten', async () => {
    const page = await open();
    // The three shapes that exist in the field: free text, structured inputs without a record, and a full record.
    await page.evaluate(() => {
      const k = 'checkpoint-demo-v8', st = JSON.parse(localStorage.getItem(k));
      st.reviews = [
        { id: 'MR-001', date: '2026-01-10', attendees: 'M. Chen', inputs: 'Posture 48/100. 5 risks.', decisions: 'Approved contractor time', nextDue: '2027-01-10' },
        { id: 'MR-002', date: '2026-04-10', attendees: 'M. Chen', inputs: JSON.stringify({ priorActions: 'ok', issues: 'ok', interestedParties: 'ok', performance: 'ok', feedback: 'ok', riskStatus: 'ok', improvement: 'ok' }), decisions: '', nextDue: '2027-04-10' },
        { id: 'MR-003', date: '2026-07-10', attendees: 'M. Chen', inputs: JSON.stringify({ priorActions: 'ok', issues: 'ok', interestedParties: 'ok', performance: 'ok', feedback: 'ok', riskStatus: 'ok', improvement: 'ok' }), decisions: 'Conclusion: Suitable, adequate and effective.', nextDue: '2027-07-10', record: JSON.stringify({ v: 2, chair: 'M. Chen', conclusion: { suitable: { answer: 'yes' }, adequate: { answer: 'yes' }, effective: { answer: 'yes' } }, signedOffBy: 'M. Chen', signedOffDate: '2026-07-10' }) }
      ];
      localStorage.setItem(k, JSON.stringify(st));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('#reviewRows');
    const before = await state(page);
    await page.evaluate(() => window.App.go('reviews'));
    const rows = await page.locator('#reviewRows').innerText();
    assert.match(rows, /MR-001[\s\S]*Incomplete[\s\S]*doesn’t show what was covered under each heading/);
    assert.match(rows, /MR-002[\s\S]*Incomplete[\s\S]*No conclusion/);
    assert.doesNotMatch(rows, /Entered/, 'no entered date was recorded, so none is shown');
    for (const id of ['MR-001', 'MR-002', 'MR-003']) { await page.evaluate((id) => window.App.openReview(id), id); await page.waitForSelector('#drawer h2'); }
    assert.match(await page.locator('#drawer').innerText(), /Complete/);
    await page.evaluate(() => window.App.openReview('MR-001'));
    const d = await page.locator('#drawer').innerText();
    assert.match(d, /Incomplete[\s\S]*This review stays as it was recorded[\s\S]*Hold a review that follows this one/);
    assert.doesNotMatch(d, /Entered/);
    // The coverage grid counts only what was recorded: MR-003 is complete, the others add nothing.
    const after = await state(page);
    assert.deepEqual(after.reviews, before.reviews, 'every field of every review is identical after viewing');
    assert.equal(after.auditLog.length, before.auditLog.length, 'viewing writes nothing to the audit log');
    assert.deepEqual(after.actions, before.actions);
    await close(page);
  });

  test('a bare review row no longer turns Clause 9.3 green', async () => {
    const page = await open();
    await page.evaluate(() => {
      const k = 'checkpoint-demo-v8', st = JSON.parse(localStorage.getItem(k));
      st.reviews = [{ id: 'MR-001', date: window.CheckpointLib.addDaysIso(window.CheckpointLib.todayStr(), -30), attendees: 'M. Chen', inputs: 'Posture 48.', decisions: '' }];
      st.settings = st.settings || {}; st.settings.securityReviews = '[]';
      localStorage.setItem(k, JSON.stringify(st));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.evaluate(() => window.App.go('reviews'));
    await page.waitForSelector('#reviewRows');
    const lit = () => page.evaluate(() => [...document.querySelectorAll('#v-reviews .sr-cov-cell')].filter((c) => c.classList.contains('ok')).length);
    assert.equal(await page.evaluate(() => document.querySelectorAll('#v-reviews .sr-cov-cell').length), 8);
    assert.equal(await lit(), 0, 'no input and no conclusion is shown as covered');
    // The same grid does light up for a review that recorded everything.
    await page.evaluate(() => {
      const k = 'checkpoint-demo-v8', st = JSON.parse(localStorage.getItem(k)), L = window.CheckpointLib;
      st.reviews = [{ id: 'MR-001', date: L.addDaysIso(L.todayStr(), -30), attendees: 'M. Chen', inputs: JSON.stringify(Object.fromEntries(L.MR_INPUT_SECTIONS.map((x) => [x.key, 'recorded']))), decisions: '', record: JSON.stringify({ v: 2, resources: 'enough', conclusion: { suitable: { answer: 'yes' }, adequate: { answer: 'yes' }, effective: { answer: 'yes' } } }) }];
      localStorage.setItem(k, JSON.stringify(st));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.evaluate(() => window.App.go('reviews'));
    await page.waitForSelector('#reviewRows');
    assert.equal(await lit(), 8, 'a complete review covers a to g and the conclusion');
    await close(page);
  });
});

describe('going back and two windows', { skip: skipReason || false }, () => {
  test('a record written now carries the same fields an older version reads', async () => {
    const page = await open();
    await fillDraft(page, { actions: ['One'] });
    await save(page);
    const st = await state(page);
    const r = st.reviews.find((x) => x.id === 'MR-002');
    const rec = JSON.parse(r.record);
    for (const k of ['v', 'chair', 'inputNotes', 'conclusion', 'improvements', 'changes', 'resources', 'actionIds', 'signedOffBy', 'signedOffDate']) assert.ok(k in rec, 'old key kept: ' + k);
    assert.ok(Array.isArray(rec.actionIds) && typeof rec.signedOffBy === 'string');
    assert.match(r.decisions, /Conclusion: Suitable, adequate and effective\./);
    assert.match(r.decisions, /Actions: ACT-\d+/);
    assert.ok(typeof r.date === 'string' && typeof r.attendees === 'string' && typeof r.nextDue === 'string' && typeof r.inputs === 'string');
    await close(page);
  });

  test('two windows saving a review at once get different review numbers; nothing is overwritten', async () => {
    const t = await openTwoWindows(browser, srv.baseUrl);
    await t.load(t.a); await t.load(t.b);
    const rev = (id) => ({ id, date: '2026-12-01', attendees: 'A', inputs: '{}', decisions: '', nextDue: '', record: '{}' });
    await t.a.evaluate((r) => window.SpStore.addReview(r), rev('MR-001'));
    let refused = null;
    try { await t.b.evaluate((r) => window.SpStore.addReview(r), rev('MR-001')); } catch (e) { refused = String(e); }
    assert.ok(refused, 'the second window is not allowed to reuse MR-001');
    const rows = t.items('Reviews');
    assert.equal(rows.length, 1);
    assert.deepEqual(t.problems, []);
    await t.close();
  });
});
