// Owner console at scale (1.253.0): safe list reading, separate "last
// attempted" / "last succeeded" sync times, roster search/filter/sort/
// paging, and the single needs-attention list. Pure logic first, then
// the real console in a browser against the sample (?demo=1) data.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Lib from '../public/checkpoint/lib.js';

const TODAY = '2026-12-12';

/* ---------- 1. reading lists safely ---------- */
describe('collectPagesCapped', () => {
  const pager = (pages) => async (url) => pages[url];
  test('follows every page when the list is within the cap', async () => {
    const r = await Lib.collectPagesCapped('a', pager({
      a: { value: [1, 2], '@odata.nextLink': 'b' }, b: { value: [3], '@odata.nextLink': 'c' }, c: { value: [4] }
    }));
    assert.deepEqual(r.rows, [1, 2, 3, 4]);
    assert.equal(r.truncated, false);
    assert.equal(r.pages, 3);
  });
  test('stops at the row cap and says it stopped', async () => {
    const r = await Lib.collectPagesCapped('a', pager({
      a: { value: [1, 2, 3], '@odata.nextLink': 'b' }, b: { value: [4, 5, 6], '@odata.nextLink': 'c' }, c: { value: [7] }
    }), { maxRows: 4 });
    assert.deepEqual(r.rows, [1, 2, 3, 4]);
    assert.equal(r.truncated, true);
    assert.equal(r.reason, 'rows');
  });
  test('a list that is exactly the cap, with nothing after it, is complete', async () => {
    const r = await Lib.collectPagesCapped('a', pager({ a: { value: [1, 2, 3] } }), { maxRows: 3 });
    assert.equal(r.truncated, false);
    assert.equal(r.rows.length, 3);
  });
  test('a link that repeats ends the read instead of looping for ever', async () => {
    const r = await Lib.collectPagesCapped('a', pager({ a: { value: [1], '@odata.nextLink': 'b' }, b: { value: [2], '@odata.nextLink': 'a' } }));
    assert.deepEqual(r.rows, [1, 2]);
    assert.equal(r.truncated, true);
    assert.equal(r.reason, 'repeat');
  });
  test('a page cap ends a very long read', async () => {
    const pages = {};
    for (let i = 0; i < 10; i++) pages['p' + i] = { value: [i], '@odata.nextLink': 'p' + (i + 1) };
    const r = await Lib.collectPagesCapped('p0', pager(pages), { maxPages: 3 });
    assert.equal(r.pages, 3);
    assert.equal(r.truncated, true);
    assert.equal(r.reason, 'pages');
  });
  test('an empty or odd response gives no rows and no error', async () => {
    assert.deepEqual((await Lib.collectPagesCapped('a', async () => null)).rows, []);
  });
});

describe('errorReportsToTrim', () => {
  const rep = (id, at, ack) => ({ _sp: id, reportedAt: at, acknowledged: ack });
  test('only acknowledged reports older than the keep period go; unread old ones are counted and kept', () => {
    const r = Lib.errorReportsToTrim([
      rep('old-ack', '2026-08-01T01:00:00Z', true), rep('old-unread', '2026-08-01T01:00:00Z', false),
      rep('new-ack', '2026-12-01T01:00:00Z', true), rep('edge', '2026-09-13T00:00:00Z', true), rep('over', '2026-09-12T00:00:00Z', true),
      rep('nodate', '', true)
    ], TODAY);
    assert.deepEqual(r.trim.map((x) => x._sp).sort(), ['old-ack', 'over']);
    assert.equal(r.unreadOld, 1);
    assert.equal(r.keepDays, 90);
  });
  test('the keep period is a setting', () => {
    const r = Lib.errorReportsToTrim([rep('a', '2026-12-01T00:00:00Z', true)], TODAY, 7);
    assert.equal(r.trim.length, 1);
    assert.equal(r.keepDays, 7);
  });
});

/* ---------- 2. last attempted vs last succeeded ---------- */
describe('syncStatusFor', () => {
  test('a good sync: succeeded and attempted are the same moment', () => {
    const s = Lib.syncStatusFor({ lastSynced: '2026-12-10T01:00:00Z', lastAttempted: '2026-12-10T01:00:00Z', syncError: '' }, TODAY);
    assert.equal(s.state, 'ok');
    assert.equal(s.succeededDays, 2);
    assert.deepEqual(s.lines, ['Last succeeded 2 days ago']);
  });
  test('a failed sync keeps the old success and shows the newer failed attempt', () => {
    const s = Lib.syncStatusFor({ lastSynced: '2026-11-20T01:00:00Z', lastAttempted: '2026-12-11T01:00:00Z', syncError: 'Access refused' }, TODAY);
    assert.equal(s.state, 'failed');
    assert.equal(s.succeededDays, 22);
    assert.equal(s.attemptedDays, 1);
    assert.equal(s.lines[0], 'Last succeeded 22 days ago');
    assert.equal(s.lines[1], 'Last attempt yesterday failed');
  });
  test('a row that was already failing before attempt times were kept says its last success is not recorded', () => {
    const s = Lib.syncStatusFor({ lastSynced: '2026-12-10T01:00:00Z', lastAttempted: '', syncError: 'Access refused' }, TODAY);
    assert.equal(s.succeededAt, '');
    assert.equal(s.succeededUnknown, true);
    assert.equal(s.attemptedAt, '2026-12-10T01:00:00Z');
    assert.equal(s.lines[0], 'Last success not recorded');
  });
  test('never synced, and an older healthy row with no attempt time', () => {
    assert.equal(Lib.syncStatusFor({}, TODAY).state, 'never');
    const s = Lib.syncStatusFor({ lastSynced: '2026-12-12T00:00:00Z' }, TODAY);
    assert.equal(s.state, 'ok');
    assert.equal(s.attemptedAt, '2026-12-12T00:00:00Z');
    assert.equal(s.lines[0], 'Last succeeded today');
  });
});

describe('health and queue use the new times', () => {
  test('a client that has never succeeded but is failing is red, not "never synced"', () => {
    const h = Lib.computeClientHealth({ syncError: 'Access refused', lastSynced: '' }, TODAY);
    assert.equal(h.color, 'red');
    assert.match(h.reason, /Sync error: Access refused/);
    assert.equal(Lib.computeClientHealth({}, TODAY).color, 'unknown');
  });
  test('Sync all orders by last attempt, so a client that keeps failing goes to the back', () => {
    const q = Lib.syncAllQueue([
      { _sp: 'failing', name: 'Failing', tenantId: 't1', lastSynced: '2026-10-01T00:00:00Z', lastAttempted: '2026-12-11T00:00:00Z' },
      { _sp: 'stale', name: 'Stale', tenantId: 't2', lastSynced: '2026-11-01T00:00:00Z', lastAttempted: '2026-11-01T00:00:00Z' },
      { _sp: 'never', name: 'Never', tenantId: 't3' },
      { _sp: 'legacy', name: 'Legacy', tenantId: 't4', lastSynced: '2026-11-15T00:00:00Z' }
    ]).queue.map((c) => c._sp);
    assert.deepEqual(q, ['never', 'stale', 'legacy', 'failing']);
  });
});

/* ---------- 3. roster search, filter, sort, paging ---------- */
function rosterRows(n) {
  const out = [];
  for (let i = 1; i <= n; i++) {
    out.push({
      id: 'c' + i, name: 'Client ' + String(i).padStart(3, '0'), tenantId: 'tenant-' + i + '.onmicrosoft.com',
      contactName: i % 10 === 0 ? 'Jordan Smith' : 'Alex Lee', contactEmail: 'x' + i + '@example.com',
      modules: i % 2 ? ['iso27001'] : ['iso27001', 'iso27701'], status: i % 3 === 0 ? 'Trial' : 'Active',
      healthColor: ['green', 'amber', 'red', 'unknown'][i % 4], readiness: i % 7 === 0 ? null : i, renewalDays: i % 5 === 0 ? null : 400 - i,
      succeededAt: i % 11 === 0 ? '' : '2026-12-' + String((i % 28) + 1).padStart(2, '0') + 'T00:00:00Z', syncFailed: i % 13 === 0
    });
  }
  return out;
}
describe('rosterView', () => {
  const rows = rosterRows(300);
  test('pages a long roster and reports where you are', () => {
    const v = Lib.rosterView(rows, { pageSize: 50, page: 2 });
    assert.equal(v.rows.length, 50);
    assert.equal(v.rows[0].name, 'Client 051');
    assert.equal(v.pageCount, 6);
    assert.equal(v.from, 51); assert.equal(v.to, 100); assert.equal(v.matched, 300); assert.equal(v.total, 300);
  });
  test('a page number past the end lands on the last page', () => {
    const v = Lib.rosterView(rows, { pageSize: 100, page: 99 });
    assert.equal(v.page, 3);
    assert.equal(v.rows.length, 100);
  });
  test('search matches name, tenant, contact and module words together', () => {
    assert.equal(Lib.rosterView(rows, { query: 'client 042' }).matched, 1);
    assert.equal(Lib.rosterView(rows, { query: 'TENANT-77.onmicrosoft' }).rows[0].id, 'c77');
    assert.equal(Lib.rosterView(rows, { query: 'jordan' }).matched, 30);
    assert.equal(Lib.rosterView(rows, { query: 'alex iso27701' }).matched, 120);
    assert.equal(Lib.rosterView(rows, { query: 'nobody-by-this-name' }).matched, 0);
  });
  test('filters by status, health, and sync failing', () => {
    assert.equal(Lib.rosterView(rows, { status: 'Trial' }).matched, 100);
    assert.equal(Lib.rosterView(rows, { health: 'red' }).matched, 75);
    assert.equal(Lib.rosterView(rows, { health: 'failed' }).matched, 23);
    assert.equal(Lib.rosterView(rows, { status: 'Trial', health: 'red' }).matched, rows.filter((r) => r.status === 'Trial' && r.healthColor === 'red').length);
  });
  test('sorts by health worst first and by renewal soonest first, with blanks always last', () => {
    const h = Lib.rosterView(rows, { sort: 'health', pageSize: 100 });
    assert.equal(h.rows[0].healthColor, 'red');
    const rn = Lib.rosterView(rows, { sort: 'renewal', pageSize: 100 });
    assert.equal(rn.rows[0].renewalDays, Math.min(...rows.filter((r) => r.renewalDays != null).map((r) => r.renewalDays)));
    const last = Lib.rosterView(rows, { sort: 'renewal', dir: 'desc', pageSize: 100, page: 3 }).rows.pop();
    assert.equal(last.renewalDays, null, 'no renewal on file sorts last in either direction');
    const rd = Lib.rosterView(rows, { sort: 'readiness', dir: 'desc', pageSize: 25 });
    assert.equal(rd.rows[0].readiness, 300);
  });
  test('last successful sync: oldest and never-synced first when ascending', () => {
    const v = Lib.rosterView(rows, { sort: 'lastsync', pageSize: 25 });
    assert.equal(v.rows[0].succeededAt, '');
  });
  test('an unknown sort falls back to name; a bad page size falls back to 25', () => {
    const v = Lib.rosterView(rows, { sort: 'bogus', pageSize: 7 });
    assert.equal(v.sort, 'name'); assert.equal(v.pageSize, 25);
  });
  test('handles an empty roster', () => {
    const v = Lib.rosterView([], {});
    assert.equal(v.matched, 0); assert.equal(v.pageCount, 1); assert.equal(v.from, 0);
  });
});

/* ---------- 4. needs attention ---------- */
describe('buildAttentionItems', () => {
  const sync = (o) => Lib.syncStatusFor(o, TODAY);
  const base = { id: 'x', name: 'X', tenantId: 'x.onmicrosoft.com', sync: sync({ lastSynced: '2026-12-11T00:00:00Z', lastAttempted: '2026-12-11T00:00:00Z' }), renewalDays: 200, renewed: false, entType: 'client', paymentOverdue: false, paymentDays: 0, lastSeen: '2026-12-10T00:00:00Z' };
  const run = (clients, errors, o) => Lib.buildAttentionItems({ today: TODAY, clients, errors: errors || [] }, o);

  test('a healthy client has nothing on the list', () => {
    const r = run([base]);
    assert.equal(r.counts.total, 0);
  });
  test('overdue payment, expired and soon-due renewals, with red before amber', () => {
    const r = run([
      { ...base, id: 'a', name: 'Alpha', paymentOverdue: true, paymentDays: 12 },
      { ...base, id: 'b', name: 'Bravo', renewalDays: -3 },
      { ...base, id: 'c', name: 'Charlie', renewalDays: 20 },
      { ...base, id: 'd', name: 'Delta', renewalDays: 45 },
      { ...base, id: 'e', name: 'Echo', renewalDays: 75 },
      { ...base, id: 'f', name: 'Foxtrot', renewalDays: 20, renewed: true }
    ]);
    assert.deepEqual(r.items.map((i) => i.name + ':' + i.kind + ':' + i.level), [
      'Alpha:payment:red', 'Bravo:renewal:red', 'Charlie:renewal:red', 'Delta:renewal:amber'
    ]);
    assert.equal(r.items[0].text, 'Payment overdue by 12 days');
    assert.equal(r.items[1].text, 'Activation ended 3 days ago');
    assert.equal(r.items[3].text, 'Renews in 45 days, not yet renewed');
  });
  test('a trial reads as a trial', () => {
    const r = run([{ ...base, entType: 'demo', renewalDays: 10 }]);
    assert.equal(r.items[0].text, 'Trial ends in 10 days');
  });
  test('a failing sync says when it last worked; an old success is called out of date', () => {
    const r = run([
      { ...base, id: 'a', name: 'Alpha', sync: sync({ lastSynced: '2026-11-20T00:00:00Z', lastAttempted: '2026-12-11T00:00:00Z', syncError: 'Access refused' }) },
      { ...base, id: 'b', name: 'Bravo', sync: sync({ lastSynced: '2026-10-01T00:00:00Z', lastAttempted: '2026-10-01T00:00:00Z' }) },
      { ...base, id: 'c', name: 'Charlie', sync: sync({ lastSynced: '2026-12-10T00:00:00Z', lastAttempted: '2026-12-11T00:00:00Z', syncError: 'Sign-in cancelled' }) },
      { ...base, id: 'd', name: 'Delta', sync: sync({}) },
      { ...base, id: 'e', name: 'Echo', sync: sync({ lastSynced: '2026-12-10T00:00:00Z', syncError: 'Old failure' }) }
    ]);
    const by = Object.fromEntries(r.items.map((i) => [i.name, i]));
    assert.equal(by.Alpha.level, 'red');
    assert.match(by.Alpha.text, /Access refused.*last successful sync was 22 days ago/);
    assert.match(by.Bravo.text, /Last synced 72 days ago, so the figures here are out of date/);
    assert.equal(by.Bravo.level, 'amber');
    assert.match(by.Delta.text, /Never synced/);
    assert.match(by.Echo.text, /last successful sync was not recorded/);
  });
  test('gone quiet: never opened, or not opened for the quiet period (a setting)', () => {
    const rows = [
      { ...base, id: 'a', name: 'Alpha', lastSeen: '' },
      { ...base, id: 'b', name: 'Bravo', lastSeen: '2026-11-20T00:00:00Z' },
      { ...base, id: 'c', name: 'Charlie', lastSeen: '2026-12-05T00:00:00Z' }
    ];
    const r = run(rows);
    assert.deepEqual(r.items.map((i) => i.name + ':' + i.text), ['Alpha:Has not opened Checkpoint since it was set up', 'Bravo:Last opened 22 days ago']);
    assert.equal(run(rows, [], { quietDays: 5 }).items.length, 3);
    assert.equal(r.settings.quietDays, 14);
  });
  test('a client with no licence on file is not called quiet', () => {
    assert.equal(run([{ ...base, renewalDays: null, lastSeen: '' }]).counts.quiet, 0);
  });
  test('unread errors are grouped per client; acknowledged ones are ignored; unknown tenants still show', () => {
    const r = run([base], [
      { tenantId: 'x.onmicrosoft.com', message: 'older', reportedAt: '2026-12-01T00:00:00Z', acknowledged: false },
      { tenantId: 'x.onmicrosoft.com', message: 'newest one', reportedAt: '2026-12-09T00:00:00Z', acknowledged: false },
      { tenantId: 'x.onmicrosoft.com', message: 'seen', reportedAt: '2026-12-09T00:00:00Z', acknowledged: true },
      { tenantId: 'unknown-tenant', clientName: 'Mystery Co', message: 'boom', reportedAt: '2026-12-09T00:00:00Z', acknowledged: false }
    ]);
    assert.equal(r.counts.error, 2);
    const x = r.items.find((i) => i.clientId === 'x');
    assert.equal(x.text, '2 unread error reports. Latest: newest one');
    const m = r.items.find((i) => i.name === 'Mystery Co');
    assert.equal(m.clientId, '');
  });
  test('the MSP console leaves out payments and errors', () => {
    const r = run([{ ...base, paymentOverdue: true, paymentDays: 3 }], [{ tenantId: base.tenantId, message: 'm', reportedAt: '2026-12-09T00:00:00Z' }], { payments: false, errors: false });
    assert.equal(r.counts.total, 0);
  });
  test('counts add up', () => {
    const r = run([{ ...base, id: 'a', name: 'A', paymentOverdue: true, renewalDays: 10, lastSeen: '' }]);
    assert.equal(r.counts.total, 3);
    assert.equal(r.counts.clients, 1);
    assert.equal(r.counts.red, 2);
  });
});

/* ---------- wiring in the console files ---------- */
describe('owner console wiring', () => {
  const owner = readFileSync(new URL('../public/owner/owner.js', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../public/owner/index.html', import.meta.url), 'utf8');
  test('the new column is in the list definition AND the reconcile list, and is read and written', () => {
    assert.match(owner, /\{ name: 'LastAttempted', text: \{\} \}/);
    assert.match(owner, /'ProgressHistory', 'LastAttempted'\]/);
    assert.match(owner, /lastAttempted: f\.LastAttempted \|\| ''/);
    assert.match(owner, /LastAttempted: c\.lastAttempted \|\| ''/);
  });
  test('a failed sync no longer stamps "last synced"; success stamps both', () => {
    const fail = owner.slice(owner.indexOf("c.syncError = code === 'user_cancelled'"), owner.indexOf("audit('Partner client sync failed'"));
    assert.doesNotMatch(fail, /c\.lastSynced = new Date/);
    assert.match(fail, /c\.lastAttempted = new Date\(\)\.toISOString\(\)/);
    assert.match(owner, /c\.lastSynced = c\.lastAttempted = new Date\(\)\.toISOString\(\); c\.lastSyncedBy = summary\.signedInAs/);
  });
  test('lists are read through the capped reader', () => {
    assert.match(owner, /collectPagesCapped\(/);
    assert.doesNotMatch(owner, /return Graph\.gAll\('\/sites\/' \+ siteId \+ '\/lists\/' \+ lists\[listKey\]/);
  });
  test('the page has the roster controls, the Needs attention tab and the tidy button', () => {
    for (const id of ['rosterSearch', 'rosterStatus', 'rosterHealth', 'rosterSort', 'rosterPageSize', 'rosterPager', 'attentionWrap', 'attentionBadge', 'loadNotice', 'tidyErrorsBtn']) assert.match(html, new RegExp('id="' + id + '"'), id);
    assert.match(html, /data-ov="attention"/);
  });
  test('every data-action the new controls use exists on OwnerApp', () => {
    for (const a of ['rosterSearch', 'rosterStatus', 'rosterHealth', 'rosterSort', 'rosterToggleDir', 'rosterPageSize', 'rosterPrev', 'rosterNext', 'rosterClear', 'attentionFilter', 'attentionMore', 'tidyErrorReports']) {
      assert.match(owner, new RegExp('\\n    ' + a + ': (async )?function'), a);
    }
  });
});

/* ---------- browser: the sample console ---------- */
const PUBLIC_DIR = fileURLToPath(new URL('../public/', import.meta.url));
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
let chromium = null, skipReason = null, server = null, browser = null, baseUrl = '';
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
before(async () => {
  if (skipReason) return;
  /* Serve only files that exist under public/, looked up from a list built
     here, never a path built from the request. */
  const known = new Map();
  const walk = async (dir, urlPrefix) => {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      if (e.isDirectory()) await walk(join(dir, e.name), urlPrefix + e.name + '/');
      else known.set(urlPrefix + e.name, join(dir, e.name));
    }
  };
  await walk(PUBLIC_DIR, '/');
  server = createServer(async (req, res) => {
    let urlPath = decodeURIComponent(req.url.split('?')[0]);
    if (urlPath.endsWith('/')) urlPath += 'index.html';
    const file = known.get(urlPath);
    if (!file) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' });
    res.end(await readFile(file));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  baseUrl = 'http://127.0.0.1:' + server.address().port;
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
});
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

describe('the console in the browser (sample data)', () => {
  test('roster search, filters, sort and paging; the Needs attention tab; no errors, no Microsoft calls', async (t) => {
    if (skipReason || !browser) { t.skip(skipReason || 'no browser'); return; }
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [], graphCalls = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('request', (r) => { if (/graph\.microsoft\.com|login\.microsoftonline\.com/.test(r.url())) graphCalls.push(r.url()); });
    await page.goto(baseUrl + '/owner/?demo=1');
    await page.locator('#appShell').waitFor({ state: 'visible' });
    await page.locator('#ownerDashboardWrap .kpi').first().waitFor();

    /* roster */
    await page.click('.owner-tab[data-ov="roster"]');
    const total = Lib.buildMspDemoPortfolio(TODAY).clients.length;
    assert.ok(total >= 30);
    await page.locator('#partnerClientRows tr td.id-t').first().waitFor();
    assert.equal(await page.locator('#partnerClientRows tr').count(), Math.min(25, total), 'first page holds 25 rows');
    assert.match(await page.locator('#rosterCount').innerText(), new RegExp('Showing 1–25 of ' + total + ' clients'));
    await page.click('#rosterPager [data-action="OwnerApp.rosterNext"]');
    assert.match(await page.locator('#rosterCount').innerText(), new RegExp('Showing 26–'));
    assert.match(await page.locator('#rosterPager').innerText(), /Page 2 of/);
    await page.click('#rosterPager [data-action="OwnerApp.rosterPrev"]');

    const firstName = await page.locator('#partnerClientRows tr td.id-t .lnk').first().innerText();
    await page.fill('#rosterSearch', firstName.slice(0, 6));
    assert.ok(await page.locator('#partnerClientRows tr').count() >= 1);
    assert.equal(await page.inputValue('#rosterSearch'), firstName.slice(0, 6), 'typing is not interrupted by the redraw');
    assert.match(await page.locator('#rosterCount').innerText(), /matching/);
    await page.fill('#rosterSearch', 'zzzz-no-such-client');
    await page.getByText('No clients match.').waitFor();
    await page.click('#partnerClientRows [data-action="OwnerApp.rosterClear"]');
    assert.equal(await page.inputValue('#rosterSearch'), '');
    assert.equal(await page.locator('#partnerClientRows tr').count(), 25);

    await page.selectOption('#rosterHealth', 'red');
    const redCount = await page.locator('#partnerClientRows tr').count();
    assert.ok(redCount > 0 && redCount < 25);
    await page.selectOption('#rosterHealth', '');
    await page.selectOption('#rosterSort', 'health');
    await page.selectOption('#rosterPageSize', '50');
    assert.equal(await page.locator('#partnerClientRows tr').count(), Math.min(50, total));
    await page.click('#rosterDirBtn');
    assert.equal(await page.locator('#rosterDirBtn').innerText(), 'Descending');

    /* the failing sync in the sample data shows last success and the failed attempt separately */
    await page.selectOption('#rosterHealth', 'failed');
    const failedRow = await page.locator('#partnerClientRows tr').first().innerText();
    assert.match(failedRow, /Last succeeded/);
    assert.match(failedRow, /Last attempt .* failed/);
    await page.selectOption('#rosterHealth', '');

    /* needs attention */
    await page.click('.owner-tab[data-ov="attention"]');
    await page.locator('#attentionTable').waitFor();
    assert.ok(await page.locator('#attentionTable tbody tr').count() >= 1);
    const chips = await page.locator('.attn-chips .chip').allInnerTexts();
    assert.deepEqual(chips.map((c) => c.split(/\s/)[0]), ['All', 'Renewals', 'Sync', 'Gone']);
    assert.ok(await page.locator('#attentionBadge').isVisible());
    await page.click('.attn-chips [data-id="sync"]');
    const syncRows = await page.locator('#attentionTable tbody tr').allInnerTexts();
    assert.ok(syncRows.length >= 1 && syncRows.every((r) => /Sync/.test(r)));
    assert.doesNotMatch(await page.locator('#attentionWrap').innerText(), /\$|Payment overdue|error report/i, 'MSP console: no money, no Compliance365 error reports');
    await page.click('#attentionTable [data-action="OwnerApp.partnerOpenClientDrawer"]');
    await page.locator('#drawer.open').waitFor();

    assert.deepEqual(errors, []);
    assert.deepEqual(graphCalls, [], 'the sample console never contacts Microsoft');
    await page.close();
  });
});
