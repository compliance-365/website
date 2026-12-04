// Checkpoint 1.227.0: automatic deletion of error reports and setup-health
// rows (lambda/report-error.js). We tell clients error reports are kept
// for 90 days and a health row is deleted within 30 days of a licence
// ending, so these rules are the commitment.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  retentionSettings, RETENTION_DEFAULTS, errorReportsDue, licenceEndedAt, healthRowsDue, isPurgeEvent, handler, runRetentionPurge
} from '../lambda/report-error.js';

const NOW = Date.parse('2026-12-31T00:00:00Z');
const daysAgo = (n) => new Date(NOW - n * 86_400_000).toISOString();
const S = { errorReportDays: 90, healthDaysAfterLicence: 30 };
const T1 = '11111111-1111-1111-1111-111111111111';
const T2 = '22222222-2222-2222-2222-222222222222';

describe('retentionSettings()', () => {
  test('defaults are 90 days and 30 days after licence end', () => {
    assert.deepEqual(retentionSettings({}), { errorReportDays: 90, healthDaysAfterLicence: 30 });
    assert.deepEqual(RETENTION_DEFAULTS, { errorReportDays: 90, healthDaysAfterLicence: 30 });
  });
  test('periods come from settings', () => {
    assert.deepEqual(retentionSettings({ ERROR_REPORT_RETENTION_DAYS: '60', HEALTH_RETENTION_DAYS_AFTER_LICENCE: ' 14 ' }), { errorReportDays: 60, healthDaysAfterLicence: 14 });
  });
  test('a bad value falls back to the default, never 0 or forever', () => {
    for (const bad of ['0', '-5', 'abc', '30.5', '99999', '']) {
      assert.equal(retentionSettings({ ERROR_REPORT_RETENTION_DAYS: bad }).errorReportDays, 90, bad);
      assert.equal(retentionSettings({ HEALTH_RETENTION_DAYS_AFTER_LICENCE: bad }).healthDaysAfterLicence, 30, bad);
    }
  });
});

describe('errorReportsDue()', () => {
  test('deletes reports older than the period and keeps the rest', () => {
    const rows = [{ id: 'old', created: daysAgo(91) }, { id: 'edge', created: daysAgo(89) }, { id: 'new', created: daysAgo(1) }];
    assert.deepEqual(errorReportsDue(rows, NOW, S).map((r) => r.id), ['old']);
  });
  test('follows a changed period', () => {
    const rows = [{ id: 'a', created: daysAgo(40) }];
    assert.equal(errorReportsDue(rows, NOW, { ...S, errorReportDays: 30 }).length, 1);
    assert.equal(errorReportsDue(rows, NOW, S).length, 0);
  });
  test('a row with no readable created time is kept, not guessed at', () => {
    assert.equal(errorReportsDue([{ id: 'x', created: '' }, { id: 'y' }, { id: 'z', created: 'nonsense' }], NOW, S).length, 0);
  });
});

describe('licenceEndedAt()', () => {
  test('a current licence has not ended', () => {
    assert.equal(licenceEndedAt(T1, [{ tenantId: T1, expiry: '2027-06-30' }], [], daysAgo(1), NOW), null);
  });
  test('an expired licence ended at the end of its expiry day', () => {
    assert.equal(licenceEndedAt(T1, [{ tenantId: T1, expiry: '2026-11-01' }], [], daysAgo(1), NOW), Date.parse('2026-11-01T23:59:59Z'));
  });
  test('a renewal (later expiry) wins over the old entitlement', () => {
    const ents = [{ tenantId: T1, expiry: '2026-10-01' }, { tenantId: T1.toUpperCase(), expiry: '2027-10-01' }];
    assert.equal(licenceEndedAt(T1, ents, [], daysAgo(1), NOW), null);
  });
  test('revoked access ends the licence when it was revoked, even with a valid expiry', () => {
    const ended = licenceEndedAt(T1, [{ tenantId: T1, expiry: '2027-06-30' }], [{ tenantId: T1, blocked: true, blockedAt: daysAgo(40) }], daysAgo(1), NOW);
    assert.equal(ended, Date.parse(daysAgo(40)));
  });
  test('no licence on record: ended at the last report', () => {
    assert.equal(licenceEndedAt(T2, [{ tenantId: T1, expiry: '2027-06-30' }], [], daysAgo(5), NOW), Date.parse(daysAgo(5)));
  });
});

describe('healthRowsDue()', () => {
  const ents = [{ tenantId: T1, expiry: '2026-11-15' }];
  test('deleted more than 30 days after the licence ended, kept within 30', () => {
    const rows = [{ id: '1', tenantId: T1, modified: daysAgo(1) }];
    assert.equal(healthRowsDue(rows, ents, [], NOW, S).length, 1, 'expired 15 Nov, 46 days ago');
    assert.equal(healthRowsDue(rows, [{ tenantId: T1, expiry: '2026-12-15' }], [], NOW, S).length, 0, 'expired 16 days ago');
  });
  test('a licensed client keeps its row however old the last report is', () => {
    const rows = [{ id: '1', tenantId: T1, modified: daysAgo(200) }];
    assert.equal(healthRowsDue(rows, [{ tenantId: T1, expiry: '2027-12-31' }], [], NOW, S).length, 0);
  });
  test('an unlicensed tenant that stopped reporting is cleared 30 days later; one still reporting is kept', () => {
    const rows = [{ id: 'gone', tenantId: T2, modified: daysAgo(31) }, { id: 'live', tenantId: T2, modified: daysAgo(2) }];
    assert.deepEqual(healthRowsDue(rows, [], [], NOW, S).map((r) => r.id), ['gone']);
  });
  test('follows a changed period', () => {
    const rows = [{ id: '1', tenantId: T1, modified: daysAgo(1) }];
    assert.equal(healthRowsDue(rows, ents, [], NOW, { ...S, healthDaysAfterLicence: 60 }).length, 0);
  });
});

describe('isPurgeEvent() and the handler', () => {
  test('only the schedule (or a console test event) runs the purge', () => {
    assert.equal(isPurgeEvent({ purge: true }), true);
    assert.equal(isPurgeEvent({ source: 'aws.events', 'detail-type': 'Scheduled Event' }), true);
    assert.equal(isPurgeEvent({ source: 'aws.scheduler' }), true);
    assert.equal(isPurgeEvent({}), false);
    assert.equal(isPurgeEvent({ purge: 'true' }), false);
    assert.equal(isPurgeEvent(null), false);
  });
  test('a web request can never start a purge, whatever its body or fields say', () => {
    const http = { purge: true, source: 'aws.events', requestContext: { http: { method: 'POST', sourceIp: '1.2.3.4' } }, body: JSON.stringify({ purge: true }) };
    assert.equal(isPurgeEvent(http), false);
  });
  test('a web request with purge in the body is handled as an ordinary report', async () => {
    const realFetch = globalThis.fetch;
    let deletes = 0;
    globalThis.fetch = async (url, opts) => { if (opts && opts.method === 'DELETE') deletes++; throw new Error('offline'); };
    try {
      const res = await handler({ requestContext: { http: { method: 'POST', sourceIp: '9.9.9.9' } }, headers: {}, body: JSON.stringify({ purge: true, message: 'x' }) });
      assert.equal(res.statusCode, 200);
      assert.equal(deletes, 0);
    } finally { globalThis.fetch = realFetch; }
  });
});

describe('runRetentionPurge() against a mocked SharePoint', () => {
  function mockGraph() {
    const calls = { deleted: [], audit: [] };
    const lists = [
      { id: 'L-err', displayName: 'Checkpoint Partner ErrorReports' },
      { id: 'L-health', displayName: 'Checkpoint Partner Health' },
      { id: 'L-ent', displayName: 'Checkpoint Partner PartnerEntitlements' },
      { id: 'L-cli', displayName: 'Checkpoint Partner PartnerClients' },
      { id: 'L-audit', displayName: 'Checkpoint Partner AuditLog' }
    ];
    const json = (b) => ({ ok: true, status: 200, json: async () => b, text: async () => JSON.stringify(b) });
    const fetch = async (url, opts = {}) => {
      url = String(url);
      if (new URL(url).hostname === 'login.microsoftonline.com') return json({ access_token: 't', expires_in: 3600 });
      if (opts.method === 'DELETE') { calls.deleted.push(url.split('/lists/')[1]); return { ok: true, status: 204, text: async () => '' }; }
      if (opts.method === 'POST' && url.includes('L-audit')) { calls.audit.push(JSON.parse(opts.body)); return json({}); }
      if (url.includes('/sites/root')) return json({ id: 'S' });
      if (url.endsWith('/lists?$select=id,displayName&$top=200')) return json({ value: lists });
      if (url.includes('/lists/L-err/items')) return json({ value: [{ id: 'e-old', createdDateTime: daysAgo(120) }, { id: 'e-new', createdDateTime: daysAgo(10) }] });
      if (url.includes('/lists/L-health/items')) return json({ value: [
        { id: 'h-ended', lastModifiedDateTime: daysAgo(40), fields: { TenantId: T1 } },
        { id: 'h-live', lastModifiedDateTime: daysAgo(200), fields: { TenantId: T2 } }
      ] });
      if (url.includes('/lists/L-ent/items')) return json({ value: [
        { id: '1', fields: { TenantId: T1, Expiry: '2026-11-01' } }, { id: '2', fields: { TenantId: T2, Expiry: '2027-11-01' } }
      ] });
      if (url.includes('/lists/L-cli/items')) return json({ value: [] });
      throw new Error('unexpected ' + url);
    };
    return { calls, fetch };
  }
  const env = { OWNER_TENANT_ID: 'x', OWNER_APP_CLIENT_ID: 'y', OWNER_APP_CLIENT_SECRET: 'z' };

  test('deletes only what is due and writes one audit row with counts only', async () => {
    const m = mockGraph(); const real = globalThis.fetch; globalThis.fetch = m.fetch;
    const saved = { ...process.env }; Object.assign(process.env, env);
    try {
      const s = await runRetentionPurge({ env: {}, now: NOW, dryRun: false });
      assert.deepEqual(m.calls.deleted.sort(), ['L-err/items/e-old', 'L-health/items/h-ended']);
      assert.equal(s.errorReports.deleted, 1);
      assert.equal(s.health.deleted, 1);
      assert.equal(m.calls.audit.length, 1);
      const after = JSON.parse(m.calls.audit[0].fields.After);
      assert.deepEqual([after.errorReportsDeleted, after.healthRowsDeleted, after.errorReportDays, after.healthDaysAfterLicence], [1, 1, 90, 30]);
      assert.ok(!JSON.stringify(m.calls.audit[0]).includes(T1), 'no tenant ids or content in the audit row');
    } finally { globalThis.fetch = real; process.env = saved; }
  });

  test('a dry run counts but deletes nothing', async () => {
    const m = mockGraph(); const real = globalThis.fetch; globalThis.fetch = m.fetch;
    const saved = { ...process.env }; Object.assign(process.env, env);
    try {
      const s = await runRetentionPurge({ env: {}, now: NOW, dryRun: true });
      assert.equal(m.calls.deleted.length, 0);
      assert.equal(m.calls.audit.length, 0);
      assert.equal(s.errorReports.due, 1);
      assert.equal(s.health.due, 1);
    } finally { globalThis.fetch = real; process.env = saved; }
  });

  test('stops before the time limit and leaves the rest for the next run', async () => {
    const m = mockGraph(); const real = globalThis.fetch; globalThis.fetch = m.fetch;
    const saved = { ...process.env }; Object.assign(process.env, env);
    try {
      const s = await runRetentionPurge({ env: {}, now: NOW, dryRun: false, deadlineMs: Date.now() - 1 });
      assert.equal(m.calls.deleted.length, 0);
      assert.equal(s.stoppedEarly, true);
    } finally { globalThis.fetch = real; process.env = saved; }
  });
});
