// 1.312.8: adding framework controls in a batch never creates a second row for a
// control that is already there. Before, a batch request SharePoint had applied but
// reported as failed (504, a throttle that gave up) was added again one by one, so the
// Controls register held two rows for the same control. Live 1.281.1 behaves the old way.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { startStaticServer, openTwoWindows } from './helpers/two-windows.mjs';

let chromium = null, skipReason = null, browser = null, srv = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
if (!skipReason) {
  srv = await startStaticServer();
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });

/* A tenant provisioned before some controls existed: every third control row is missing. */
function dropSomeControls(t) {
  const L = t.list('Controls');
  Object.keys(L.items).forEach((id, i) => { if (i % 3 === 0) delete L.items[id]; });
}

const keyCount = (rows) => {
  const n = {};
  rows.forEach((f) => { const k = (f.Framework || 'iso27001') + '|' + f.Code; n[k] = (n[k] || 0) + 1; });
  return n;
};
const dupes = (rows) => Object.entries(keyCount(rows)).filter(([, v]) => v > 1).map(([k]) => k);

async function reportFailedButApply(page, status) {
  await page.evaluate((status) => {
    const real = window.Graph.batch;
    window.Graph.batch = async (reqs, o) => {
      const res = await real(reqs, o); // every request is applied...
      return res.map((r, i) => (i % 2 === 0 ? { status, body: null } : r)); // ...but half are reported as failed
    };
  }, status);
}

test('a batch that was applied but reported as failed adds no second row', { skip: skipReason || false }, async () => {
  const t = await openTwoWindows(browser, srv.baseUrl);
  try {
    await t.load(t.a);
    dropSomeControls(t);
    const before = t.items('Controls').length;
    await reportFailedButApply(t.a, 504);
    const added = await t.a.evaluate(() => window.SpStore.reconcileControls());
    const rows = t.items('Controls');
    assert.ok(rows.length > before, 'controls were added');
    assert.deepEqual(dupes(rows), [], 'no control is saved twice');
    assert.equal(added, rows.length - before, 'count matches what is saved');
    // Running it again adds nothing.
    assert.equal(await t.a.evaluate(() => window.SpStore.reconcileControls()), 0);
    assert.equal(t.items('Controls').length, rows.length);
  } finally { await t.close(); }
});

test('a control another window added meanwhile is not added again', { skip: skipReason || false }, async () => {
  const t = await openTwoWindows(browser, srv.baseUrl);
  try {
    await t.load(t.a); await t.load(t.b);
    dropSomeControls(t);
    // Window b adds everything first.
    await t.b.evaluate(() => window.SpStore.reconcileControls());
    const after1 = t.items('Controls').length;
    // Window a, which read the list before that, runs its own batch.
    await t.a.evaluate(() => window.SpStore.reconcileControls());
    assert.equal(t.items('Controls').length, after1);
    assert.deepEqual(dupes(t.items('Controls')), []);
  } finally { await t.close(); }
});

test('a row that really failed is still added, once', { skip: skipReason || false }, async () => {
  const t = await openTwoWindows(browser, srv.baseUrl);
  try {
    await t.load(t.a);
    dropSomeControls(t);
    await t.a.evaluate(() => {
      const real = window.Graph.batch;
      window.Graph.batch = async (reqs, o) => { // the first request in each batch is never applied
        const res = await real(reqs.slice(1), o);
        return [{ status: 500, body: null }].concat(res);
      };
    });
    await t.a.evaluate(() => window.SpStore.reconcileControls());
    const rows = t.items('Controls');
    assert.deepEqual(dupes(rows), []);
    const seeds = await t.a.evaluate(() => window.allControlSeeds().map((c) => c.fw + '|' + c.code));
    assert.equal(rows.length, new Set(seeds).size, 'every control exists exactly once');
  } finally { await t.close(); }
});
