// Checkpoint 1.302.0: things going wrong while saving and loading.
//
// A reply that never comes back, a sign-in that expires, a read that
// fails: each is injected into the live store against the fake
// SharePoint (test/helpers/two-windows.mjs). A failed save must never
// look saved, a failed read must never look like an empty register, and
// a save SharePoint did keep must not be reported as "nothing saved".
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { startStaticServer, openTwoWindows } from './helpers/two-windows.mjs';

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let server, baseUrl, browser;
if (!skipReason) {
  ({ server, baseUrl } = await startStaticServer());
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

async function windowWithFaults() {
  const t = await openTwoWindows(browser, baseUrl);
  t.seed('Actions', [{ Title: 'Seed', RefId: 'ACT-900', Status: 'Open', Priority: 'High', Owner: 'x', DueDate: '2027-01-31' }]);
  await t.load(t.a);
  await t.a.evaluate(() => {
    const G = window.Graph, orig = G.g, origAll = G.gAll;
    window.__f = null;
    const hit = (m, url) => { const f = window.__f; return f && f.method === m && new RegExp(f.re).test(url) && f.n > 0 ? f : null; };
    const boom = (f) => { f.n--; const e = new Error(f.msg || 'fault'); if (f.status) e.status = f.status; return e; };
    G.g = async (url, opts) => {
      const m = ((opts && opts.method) || 'GET').toUpperCase(), f = hit(m, url);
      if (f) { const e = boom(f); if (f.after) await orig(url, opts); throw e; }
      return orig(url, opts);
    };
    G.gAll = async (url, opts) => { const f = hit('GET', url); if (f) throw boom(f); return origAll(url, opts); };
  });
  const fault = (f) => t.a.evaluate((f) => { window.__f = f; }, f);
  return { t, fault };
}
const ACTION = (id, title) => ({ id, title, risk: '', control: 'A.5.1', pr: 'High', owner: 'x', due: '2027-01-31', status: 'Open', src: 'Manual' });

describe('failures while saving', { skip: skipReason || false }, () => {
  test('a new record whose reply was lost is found again on retry, not reported as "nothing saved"', async () => {
    const { t, fault } = await windowWithFaults();
    await fault({ method: 'POST', re: '/items$', n: 1, after: true, msg: 'Failed to fetch' });
    const res = await t.a.evaluate(async (a) => { try { await window.SpStore.addAction(a); return 'saved'; } catch (e) { return 'rejected: ' + e.message; } }, ACTION('ACT-001', 'Lost reply'));
    assert.equal(res, 'saved');
    const rows = t.items('Actions').filter((f) => f.RefId === 'ACT-001');
    assert.equal(rows.length, 1, 'exactly one row, no duplicate');
    assert.equal(await t.a.evaluate(() => window.__S.actions.some((a) => a.id === 'ACT-001' && a._sp)), true, 'the window holds the row with its SharePoint id');
    await t.close();
  });
  test('a number held by a different record is still refused after a failed attempt', async () => {
    const { t, fault } = await windowWithFaults();
    await fault({ method: 'POST', re: '/items$', n: 1, status: 400, msg: 'bad' });
    await t.a.evaluate(async (a) => { try { await window.SpStore.addAction(a); } catch (e) { /* refused */ } }, ACTION('ACT-050', 'First'));
    t.seed('Actions', [{ Title: 'Somebody else', RefId: 'ACT-050', Status: 'Open', Priority: 'High', Owner: 'y', DueDate: '2027-01-31' }]);
    const res = await t.a.evaluate(async (a) => { try { await window.SpStore.addAction(a); return 'saved'; } catch (e) { return 'rejected: ' + e.message; } }, ACTION('ACT-050', 'First'));
    assert.match(res, /already in use/);
    assert.equal(t.items('Actions').filter((f) => f.RefId === 'ACT-050').length, 1, 'only the other record holds the number');
    await t.close();
  });
  test('a save that keeps failing is refused (never looks saved) and SharePoint is unchanged', async () => {
    const { t, fault } = await windowWithFaults();
    await fault({ method: 'POST', re: '/items$', n: 5, status: 503 });
    const res = await t.a.evaluate(async (a) => { try { await window.SpStore.addAction(a); return 'saved'; } catch (e) { return 'rejected ' + e.status; } }, ACTION('ACT-002', 'Never saved'));
    assert.equal(res, 'rejected 503');
    assert.equal(t.items('Actions').some((f) => f.RefId === 'ACT-002'), false);
    assert.equal(await t.a.evaluate(() => window.__S.actions.some((a) => a.id === 'ACT-002')), false, 'not in the window\'s registers either');
    await t.close();
  });
  test('an expired sign-in (401) on an update is refused, then goes through once signed in again', async () => {
    const { t, fault } = await windowWithFaults();
    await fault({ method: 'PATCH', re: '/fields$', n: 1, status: 401 });
    const first = await t.a.evaluate(async () => { const a = window.__S.actions[0]; a.title = 'Changed'; try { await window.SpStore.updateAction(a); return 'saved'; } catch (e) { return 'rejected ' + e.status; } });
    assert.equal(first, 'rejected 401');
    assert.equal(t.items('Actions').find((f) => f.RefId === 'ACT-900').Title, 'Seed');
    const again = await t.a.evaluate(async () => { try { await window.SpStore.updateAction(window.__S.actions[0]); return 'saved'; } catch (e) { return 'rejected ' + e.status; } });
    assert.equal(again, 'saved');
    assert.equal(t.items('Actions').find((f) => f.RefId === 'ACT-900').Title, 'Changed');
    await t.close();
  });
});

describe('failures while loading', { skip: skipReason || false }, () => {
  for (const [name, f] of [['503', { status: 503 }], ['dropped connection', { msg: 'Failed to fetch' }], ['throttled (429)', { status: 429 }], ['sign-in expired (401)', { status: 401 }]]) {
    test('a register read that fails (' + name + ') makes the whole load fail, not an empty register', async () => {
      const { t, fault } = await windowWithFaults();
      await fault(Object.assign({ method: 'GET', re: '/items\\?', n: 1 }, f));
      const res = await t.a.evaluate(async () => { try { const S = await window.SpStore.load(); return 'loaded ' + S.actions.length; } catch (e) { return 'rejected'; } });
      assert.equal(res, 'rejected');
      await t.close();
    });
  }
});
