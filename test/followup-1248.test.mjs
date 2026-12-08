// Checkpoint 1.248.0: Ekin's follow-up (MineGuard, 8 Dec 2026).
//
// 1. "Find changes with no audit entry" failed at once on 1.247.0 with
//    "Cannot read properties of null (reading 'controls')": it read the
//    controls from the store's own copy, which can be empty. It now
//    reads the window's registers.
// 2. The in-app monitor set-up list left out AuditLog.Read.All, so a
//    monitor set up by hand could not read sign-in or audit logs.
// 3. The scheduled monitor marked checks for features the tenant has no
//    licence for (Entra ID P2, Purview) as 'review'; the browser scan
//    marks them 'manual'. Both now say 'manual'.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { startStaticServer, openTwoWindows } from './helpers/two-windows.mjs';

const require = createRequire(import.meta.url);
const L = require('../public/checkpoint/lib.js');
const monitor = require('../public/checkpoint/azure/PostureMonitor/index.js').__test;
const read = (f) => readFileSync(new URL('../public/checkpoint/' + f, import.meta.url), 'utf8');
const app = read('app.js'), readme = read('azure/README.md');

describe('monitor permissions', () => {
  test('the in-app list includes AuditLog.Read.All', () => {
    assert.ok(L.MONITOR_APP_PERMISSIONS.includes('AuditLog.Read.All'));
  });
  test('the in-app list, the one-click set-up and README.md name the same permissions', () => {
    const table = readme.slice(readme.indexOf('| Permission | Read/Write |'));
    const inReadme = [...table.slice(0, table.indexOf('\n\n')).matchAll(/^\| `([A-Za-z.]+)` \|/gm)].map((m) => m[1]).sort();
    assert.deepEqual([...L.MONITOR_APP_PERMISSIONS].sort(), inReadme);
    assert.deepEqual([...L.MONITOR_SETUP_ROLES].sort(), inReadme);
  });
});

function fakeGraph(routes) {
  async function g(path) {
    for (const [re, handler] of routes) if (re.test(path)) return handler(path);
    throw new Error('unexpected path in test fake: ' + path);
  }
  return { g, gAll: async (p) => ((await g(p)).value || []) };
}
const refuse = (status) => () => { const e = new Error('Graph ' + status); e.status = status; throw e; };
const empty = () => ({ value: [] });

describe('scheduled monitor: no Entra ID P2 or Purview gives manual, as the browser scan does', () => {
  const base = (p2) => fakeGraph([
    [/^\/identity\/conditionalAccess\/policies/, () => ({ value: [{ state: 'enabled', conditions: { signInRiskLevels: ['high'], applications: { includeApplications: ['All'] } }, grantControls: { builtInControls: ['mfa'] } }] })],
    [/^\/identityProtection\/riskyUsers/, p2 ? empty : refuse(403)],
    [/^\/roleManagement\/directory\/role(Assignment|Eligibility)ScheduleInstances/, p2 ? empty : refuse(400)],
    [/^\/identityGovernance\/accessReviews/, p2 ? empty : refuse(403)],
    [/^\/identityGovernance\/lifecycleWorkflows/, p2 ? empty : refuse(403)],
    [/^\/security\/subjectRightsRequests|^\/privacy\/subjectRightsRequests/, p2 ? empty : refuse(403)],
    [/./, empty]
  ]);
  test('unlicensed features are manual, with a note naming the licence', async () => {
    const { g, gAll } = base(false);
    const { results, notes } = await monitor.runPostureChecks(g, gAll, {});
    for (const id of ['ca-risk', 'riskyusers', 'pim', 'access-review', 'lifecycle-workflows']) {
      assert.equal(results[id], 'manual', id + ': ' + notes[id]);
    }
    assert.match(notes['ca-risk'], /Entra ID P2/);
    assert.match(notes.riskyusers, /Entra ID P2/);
  });
  test('with the licence, the checks are scored as before', async () => {
    const { g, gAll } = base(true);
    const { results } = await monitor.runPostureChecks(g, gAll, {});
    assert.equal(results['ca-risk'], 'review', 'sign-in risk only');
    assert.equal(results.riskyusers, 'pass');
  });
  test('an unexpected error is still review, not manual', async () => {
    const { g, gAll } = fakeGraph([[/^\/identityProtection\/riskyUsers\?\$filter/, refuse(503)], [/./, empty]]);
    const { results } = await monitor.runPostureChecks(g, gAll, {});
    assert.equal(results.riskyusers, 'review');
  });
});

describe('the audit-gap check reads the window\'s registers', () => {
  test('the app passes its own records', () => {
    assert.match(app, /Store\.rowVersions\(S, function \(done, total\)/);
    assert.match(read('store.js'), /var src = state \|\| S \|\| \{\};/);
  });
  test('a deleted objective leaves the window\'s list too', () => {
    assert.match(app, /await Store\.deleteObjective\(o\);\s*S\.objectives = \(S\.objectives \|\| \[\]\)\.filter/);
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

const ctl = (code, f) => Object.assign({ Title: code, Code: code, Framework: 'iso27001', Applicable: true, Status: 'Not started', Owner: '', InclusionNote: '', EvidenceUrl: '', LastVerified: '', VerifiedBy: '' }, f || {});

describe('in a store with no copy of its own (MineGuard, 1.247.0)', { skip: skipReason || false }, () => {
  test('the check reads version history from the records it is given', async () => {
    const t = await openTwoWindows(browser, srv.baseUrl);
    t.seed('Controls', [ctl('A.7.9', { Status: 'Implemented', Owner: 'Ekin' })]);
    t.setWho('Agent browser');
    t.edit('Controls', { Code: 'A.7.9' }, { Status: 'In progress', Owner: '' });
    // Window B's store never loaded: with nothing given it reads nothing, and does not fail.
    const before = await t.b.evaluate(() => window.SpStore.rowVersions().then((r) => 'ok ' + r.total, (e) => e.message));
    assert.equal(before, 'ok 0');
    // Window A is given only A.7.9: it reads exactly the records it is given.
    const r = await t.a.evaluate(async () => {
      const S = await window.SpStore.load();
      const res = await window.SpStore.rowVersions({ controls: S.controls.filter((c) => c.id === 'A.7.9'), clauses: [] });
      const rows = window.CheckpointLib.unloggedFieldChanges(res.records, [], {});
      return { total: res.total, rows: rows.map((x) => x.key + ' ' + x.label + ' ' + x.before + '>' + x.after + ' by ' + x.by) };
    });
    assert.equal(r.total, 1);
    assert.deepEqual(r.rows.sort(), ['iso27001|A.7.9 Owner Ekin> by Agent browser', 'iso27001|A.7.9 Status Implemented>In progress by Agent browser']);
    await t.close();
  });
});
