// Posture scan additions (1.205.0): email authentication read from
// public DNS (SPF, DMARC, DKIM), expiring app registration credentials,
// and an overdue scan that runs by itself for a practitioner.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import L from '../public/checkpoint/lib.js';

const require = createRequire(import.meta.url);
global.window = global.window || {};
window.CHECKPOINT_CONFIG = window.CHECKPOINT_CONFIG || { scopesProvision: [] };
require('../public/checkpoint/store.js');
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('public/checkpoint/app.js');
const graph = read('public/checkpoint/graph.js');

describe('SPF', () => {
  const one = (txt) => L.emailSpfResult([{ domain: 'a.example', txt }]);
  test('-all and ~all pass; +all, ?all and no all are a review', () => {
    assert.equal(one(['v=spf1 include:spf.protection.outlook.com -all']).result, 'pass');
    assert.equal(one(['v=spf1 include:spf.protection.outlook.com ~all']).result, 'pass');
    assert.equal(one(['v=spf1 include:x +all']).result, 'review');
    assert.equal(one(['v=spf1 include:x ?all']).result, 'review');
    assert.equal(one(['v=spf1 include:x all']).result, 'review');
    assert.equal(one(['v=spf1 include:x']).result, 'review');
    assert.equal(one(['v=spf1 redirect=_spf.example']).result, 'pass');
  });
  test('missing or duplicated fails, and other TXT records are ignored', () => {
    assert.equal(one(['MS=ms123', 'google-site-verification=x']).result, 'fail');
    assert.equal(one(['v=spf1 -all', 'v=spf1 include:x -all']).result, 'fail');
    assert.match(one([]).note, /No SPF record on a\.example/);
  });
  test('no readable DNS is manual, not a fail', () => {
    assert.equal(L.emailSpfResult([{ domain: 'a.example', txt: null }]).result, 'manual');
    assert.equal(L.emailSpfResult([]).result, 'manual');
  });
});

describe('DMARC', () => {
  const run = (rows) => L.emailDmarcResult(rows);
  test('quarantine or reject at 100% passes; p=none and pct<100 are a review', () => {
    assert.equal(run([{ domain: 'a.example', txt: ['v=DMARC1; p=reject; rua=mailto:x@a.example'] }]).result, 'pass');
    assert.equal(run([{ domain: 'a.example', txt: ['v=DMARC1; p=quarantine'] }]).result, 'pass');
    assert.equal(run([{ domain: 'a.example', txt: ['v=DMARC1; p=none'] }]).result, 'review');
    assert.equal(run([{ domain: 'a.example', txt: ['v=DMARC1; p=reject; pct=50'] }]).result, 'review');
  });
  test('missing or duplicated fails', () => {
    assert.equal(run([{ domain: 'a.example', txt: [] }]).result, 'fail');
    assert.equal(run([{ domain: 'a.example', txt: ['v=DMARC1; p=reject', 'v=DMARC1; p=none'] }]).result, 'fail');
  });
  test('a subdomain without its own record is covered by its parent', () => {
    const r = run([{ domain: 'a.example', txt: ['v=DMARC1; p=reject'] }, { domain: 'mail.a.example', txt: [] }]);
    assert.equal(r.result, 'pass');
    assert.equal(run([{ domain: 'mail.a.example', txt: [] }]).result, 'fail');
  });
});

describe('DKIM', () => {
  test('both selectors pass; one or none is a review; unreadable is manual', () => {
    assert.equal(L.emailDkimResult([{ domain: 'a.example', selector1: true, selector2: true }]).result, 'pass');
    assert.equal(L.emailDkimResult([{ domain: 'a.example', selector1: true, selector2: false }]).result, 'review');
    assert.equal(L.emailDkimResult([{ domain: 'a.example', selector1: false, selector2: false }]).result, 'review');
    assert.equal(L.emailDkimResult([{ domain: 'a.example', selector1: null, selector2: null }]).result, 'manual');
    assert.match(L.emailDkimResult([{ domain: 'a.example', selector1: true, selector2: true }]).note, /Defender portal/);
  });
});

describe('app registration credentials', () => {
  const today = '2026-12-01';
  const pw = (start, end) => ({ startDateTime: start + 'T00:00:00Z', endDateTime: end + 'T00:00:00Z' });
  test('an app whose last credential expires within 30 days fails and is named', () => {
    const r = L.appCredentialResult([{ displayName: 'Payroll', passwordCredentials: [pw('2026-06-01', '2026-12-20')] }], today, 30, 730);
    assert.equal(r.result, 'fail');
    assert.match(r.note, /Payroll \(2026-12-20\)/);
  });
  test('a rotation in progress (a newer credential added) is not expiring', () => {
    const r = L.appCredentialResult([{ displayName: 'Payroll', passwordCredentials: [pw('2026-06-01', '2026-12-20'), pw('2026-11-25', '2027-11-25')] }], today, 30, 730);
    assert.equal(r.result, 'pass');
  });
  test('a secret valid for more than two years is a review; a long certificate is not', () => {
    assert.equal(L.appCredentialResult([{ displayName: 'Old', passwordCredentials: [pw('2025-01-01', '2099-01-01')] }], today, 30, 730).result, 'review');
    assert.equal(L.appCredentialResult([{ displayName: 'Cert', keyCredentials: [pw('2025-01-01', '2029-01-01')] }], today, 30, 730).result, 'pass');
  });
  test('apps with only expired credentials are mentioned, not failed', () => {
    const r = L.appCredentialResult([{ displayName: 'Gone', passwordCredentials: [pw('2024-01-01', '2025-01-01')] }], today, 30, 730);
    assert.equal(r.result, 'pass');
    assert.match(r.note, /only expired credentials/);
  });
  test('no apps with credentials passes', () => {
    assert.equal(L.appCredentialResult([{ displayName: 'None' }], today).result, 'pass');
  });
});

describe('wiring', () => {
  test('the four checks are registered, mapped, demoed and templated', () => {
    for (const id of ['email-spf', 'email-dmarc', 'email-dkim', 'app-credentials']) {
      assert.ok(window.CHECK_DEFS.some((c) => c.id === id && c.scored), id);
      assert.match(app, new RegExp("'" + id + "': \\{\\s*risk:"), id + ' template');
      assert.match(graph, new RegExp("set\\('" + id + "'"), id + ' scan');
    }
  });
  test('DNS goes only to Cloudflare\'s resolver, which the CSP allows', () => {
    assert.match(graph, /fetch\('https:\/\/cloudflare-dns\.com\/dns-query\?name='/);
    assert.match(read('public/checkpoint/index.html'), /connect-src [^;]*https:\/\/cloudflare-dns\.com/);
    assert.ok(/\\\.onmicrosoft\\\.com\$/.test(graph));
  });
});

describe('overdue scan runs by itself', () => {
  test('on by default, once per session, only for a practitioner on a live tenant', () => {
    assert.equal(window.DEFAULT_SETTINGS.autoScanOverdue, 'true');
    assert.match(app, /return Store\.kind === 'sharepoint' && !READONLY && /);
    assert.match(app, /var autoNow = due && last && autoScanAllowed\(\) && !_autoScanStarted;/);
    assert.match(app, /toggleAutoScan: async function/);
    assert.match(app, /MUTATING_ACTIONS = new Set\(\[[\s\S]*'toggleAutoScan'/);
  });
});

describe('password expiry', () => {
  const run = (rows) => L.passwordExpiryResult(rows);
  test('never-expire passes, a period is a review, unset everywhere is manual', () => {
    assert.equal(run([{ id: 'a.example', isVerified: true, authenticationType: 'Managed', passwordValidityPeriodInDays: 2147483647 }]).result, 'pass');
    assert.match(run([{ id: 'a.example', isVerified: true, authenticationType: 'Managed', passwordValidityPeriodInDays: 90 }]).note, /every 90 days/);
    assert.equal(run([{ id: 'a.example', isVerified: true, authenticationType: 'Managed', passwordValidityPeriodInDays: 90 }]).result, 'review');
    assert.equal(run([{ id: 'a.example', isVerified: true, authenticationType: 'Managed' }]).result, 'manual');
  });
  test('federated domains are left to the identity provider', () => {
    assert.equal(run([{ id: 'a.example', isVerified: true, authenticationType: 'Federated', passwordValidityPeriodInDays: 30 }]).result, 'manual');
  });
});

describe('self-service password reset', () => {
  const u = (enabled, ready) => ({ userType: 'member', isSsprEnabled: enabled, isSsprRegistered: ready, isSsprCapable: ready });
  test('scored on registered users among those with SSPR on', () => {
    assert.equal(L.ssprRegistrationResult([u(true, true), u(true, true), u(true, true), u(true, true), u(true, false)], 80).result, 'pass');
    assert.equal(L.ssprRegistrationResult([u(true, true), u(true, false), u(true, false)], 80).result, 'fail');
    assert.equal(L.ssprRegistrationResult([u(true, true), u(true, true), u(true, false)], 80).result, 'review');
  });
  test('SSPR off for everyone is a review about help desk resets; guests are ignored', () => {
    const r = L.ssprRegistrationResult([u(false, false), { userType: 'guest', isSsprEnabled: true }], 80);
    assert.equal(r.result, 'review');
    assert.match(r.note, /help desk/);
  });
});

describe('break-glass accounts', () => {
  const ga = [{ id: 'u1', userPrincipalName: 'bg1@a.example' }, { id: 'u2', userPrincipalName: 'bg2@a.example' }, { id: 'u3', userPrincipalName: 'admin@a.example' }];
  const pol = (users, groups) => ({ conditions: { users: { includeUsers: ['All'], excludeUsers: users || [], excludeGroups: groups || [] } } });
  test('admins excluded from every MFA policy, directly or by group, are the emergency accounts', () => {
    const r = L.breakGlassResult(ga, [pol(['u1']), pol([], ['g1'])], { g1: ['u1', 'u2'] });
    assert.deepEqual(r.accounts, ['bg1@a.example']);
    assert.equal(r.result, 'pass');
    assert.equal(L.breakGlassResult(ga, [pol(['u1', 'u2'])]).result, 'pass');
  });
  test('none is a review, more than two is a review, no MFA policy is manual', () => {
    assert.equal(L.breakGlassResult(ga, [pol([])]).result, 'review');
    assert.equal(L.breakGlassResult(ga, [pol(['u1', 'u2', 'u3'])]).result, 'review');
    assert.equal(L.breakGlassResult(ga, []).result, 'manual');
  });
});

describe('scheduled monitor going quiet', () => {
  const run = (monitor) => L.setupHealthChecks({ monitor }, '2026-12-01').find((c) => c.id === 'monitor');
  test('warns once the last automated scan is past the cadence, silent without a monitor', () => {
    assert.equal(run({ lastDate: '2026-11-20', cadenceDays: '30' }).status, 'pass');
    const w = run({ lastDate: '2026-10-01', cadenceDays: '30' });
    assert.equal(w.status, 'warn');
    assert.equal(w.fix, 'openMonitorSetup');
    assert.match(w.detail, /client secret expired/);
    assert.equal(run(undefined), undefined);
    assert.match(app, /if \(fix === 'openMonitorSetup'\)/);
  });
});

describe('batch two wiring', () => {
  test('the four checks are registered and scanned', () => {
    for (const id of ['mail-forwarding', 'password-expiry', 'sspr', 'break-glass']) {
      assert.ok(window.CHECK_DEFS.some((c) => c.id === id && c.scored), id);
      assert.match(graph, new RegExp("(set|fromSecureScore)\\('" + id + "'"), id + ' scan');
    }
  });
});

describe('Microsoft Defender for Cloud (opt-in)', () => {
  test('scored on the lowest subscription; unreadable is manual', () => {
    assert.equal(L.azureDefenderResult([{ name: 'Prod', pct: 85 }, { name: 'Dev', pct: 90 }]).result, 'pass');
    assert.equal(L.azureDefenderResult([{ name: 'Prod', pct: 85 }, { name: 'Dev', pct: 40 }]).result, 'fail');
    assert.equal(L.azureDefenderResult([{ name: 'Prod', pct: 60 }]).result, 'review');
    assert.equal(L.azureDefenderResult([{ name: 'Prod', pct: null }]).result, 'manual');
    assert.equal(L.azureDefenderResult([]).result, 'manual');
    assert.match(L.azureDefenderResult([{ name: 'Prod', pct: 85 }, { name: 'X', pct: null }]).note, /1 subscription\(s\) had no score/);
  });
  test('off until connected, read silently in the scan, and allowed by the CSP', () => {
    assert.equal(window.DEFAULT_SETTINGS.azureConnected, 'false');
    assert.match(graph, /if \(settings && settings\.azureConnected === 'true'\) \{/);
    assert.match(graph, /acquireTokenSilent\(\{ scopes: CONFIG\.scopesAzure/);
    assert.match(app, /if \(c\.requiresCapability === 'azure'\) return !!\(st\.settings && st\.settings\.azureConnected === 'true'\);/);
    assert.match(read('public/checkpoint/index.html'), /connect-src [^;]*https:\/\/management\.azure\.com/);
    assert.match(read('public/checkpoint/config.js'), /scopesAzure: \['https:\/\/management\.azure\.com\/user_impersonation'\]/);
    ['connectAzure', 'disconnectAzure'].forEach((a) => assert.match(app, new RegExp("MUTATING_ACTIONS = new Set\\(\\[[\\s\\S]*'" + a + "'")));
  });
});
