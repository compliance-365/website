// 1.310.6: when every owner reminder email fails to send, the browser no
// longer records "sent today" (that held reminders back for a week). The
// scheduled monitor already stamps the date only after a send.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
const fn = app.slice(app.indexOf('async function sendOwnerReminders(quiet)'), app.indexOf('function ownerRemindersDue()'));

test('the sent date is recorded only when at least one reminder went out', () => {
  const guard = fn.indexOf('if (send.length && !sent)');
  const stamp = fn.indexOf("S.settings.ownerDigestLastSent = today");
  assert.ok(guard > 0 && stamp > guard, 'a guard sits before the date is recorded');
  assert.match(fn.slice(guard, stamp), /return;/);
});

test('a real failed send leaves the date alone and a real success records it', async () => {
  // Run the function body against stubs: the real code, not a copy of its logic.
  const body = fn.replace('async function sendOwnerReminders(quiet)', 'return async function (quiet)');
  const make = (ok) => {
    const rec = { saved: [], toasts: [], settings: {} };
    const L = { todayStr: () => '2026-12-26', ownerWorkItems: () => [{ owner: 'Pat', email: 'pat@example.test', items: [1] }], matchOwnerToUser: () => null, ownerDigestHtml: () => '<p>x</p>' };
    const f = new Function('Store', 'window', 'Graph', 'toast', 'warn', 'S', 'audit', 'clientDisplayLabel', 'location', 'renderFrameworksAdmin', 'ownerDigestData', 'showModal',
      body)(
      { kind: 'sharepoint', setSetting: async (k, v) => { rec.saved.push([k, v]); } }, { CheckpointLib: L },
      { listTenantUsers: async () => [], sendMail: async () => { if (!ok) throw new Error('refused'); } },
      (m) => rec.toasts.push(m), () => {}, { settings: rec.settings }, () => {}, () => 'Org', { origin: 'https://x.test', pathname: '/' }, () => {}, () => ({}), async () => true);
    return { f, rec };
  };
  const bad = make(false); await bad.f(true);
  assert.deepEqual(bad.rec.saved, []); assert.equal(bad.rec.settings.ownerDigestLastSent, undefined);
  const good = make(true); await good.f(true);
  assert.deepEqual(good.rec.saved, [['ownerDigestLastSent', '2026-12-26']]);
});
