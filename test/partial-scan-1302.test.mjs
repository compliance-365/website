// Checkpoint 1.302.0: a scan that partly fails must never look like a pass.
//
// The real posture scan runs against the fake tenant's real-shaped data
// (test/helpers/probe-tenant.mjs). Then random Microsoft 365 endpoints
// are made to fail (503, 429, 403, 500, dropped connection) and the scan
// runs again. A check that did not pass with the full data must never
// pass when some of its reads failed: it has to say "review" or
// "manual", never "pass".
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows } from './helpers/robot-user.mjs';
import { withProbeData } from './helpers/probe-tenant.mjs';

let chromium = null, skipReason = null, srv = null, browser = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
if (!skipReason) {
  srv = await startStaticServer();
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });

function rnd(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

async function scan(seed, rate) {
  const robot = await openRobotWindows(browser, srv.baseUrl, { count: 1, realScan: true });
  withProbeData(robot.T);
  const p = robot.pages[0];
  const faults = {}, r = rnd(seed || 1);
  if (seed) await p.route(/graph\.microsoft\.com\/(v1\.0|beta)\//, async (route) => {
    const path = route.request().url().replace(/^https:\/\/graph\.microsoft\.com\/(v1\.0|beta)/, '').split('?')[0];
    if (/\/sites\//.test(path) || /\$batch/.test(path)) return route.fallback();
    if (!(path in faults)) { const x = r(); faults[path] = x < rate ? ['503', '429', '403', '500', 'abort'][Math.floor(r() * 5)] : null; }
    const f = faults[path];
    if (!f) return route.fallback();
    if (f === 'abort') return route.abort('failed');
    return route.fulfill({ status: Number(f), contentType: 'application/json', body: JSON.stringify({ error: { code: 'fault', message: 'injected ' + f } }) });
  });
  await robot.open(p); await robot.ready(p);
  const res = await p.evaluate(async () => {
    const o = await window.Graph.runPostureChecks(null, {}, { essential8: true });
    const out = {};
    Object.keys(o.results).forEach((k) => { const v = o.results[k]; out[k] = typeof v === 'string' ? v : (v && (v.status || v.result)) || 'unknown'; });
    return out;
  });
  await robot.close();
  return { res, faulted: Object.values(faults).filter(Boolean).length };
}

describe('a scan with some Microsoft 365 reads failing', { skip: skipReason || false, timeout: 280000 }, () => {
  test('no check that did not pass with full data passes when reads fail', async () => {
    const base = await scan(0);
    assert.ok(Object.keys(base.res).length > 50, 'the baseline scan ran its checks');
    for (const seed of [1, 3, 5]) {
      const f = await scan(seed, 0.3);
      assert.ok(f.faulted > 3, 'seed ' + seed + ' failed some reads');
      const bad = Object.keys(f.res).filter((id) => base.res[id] && base.res[id] !== 'pass' && f.res[id] === 'pass');
      assert.deepEqual(bad, [], 'seed ' + seed + ': checks that passed only because a read failed');
    }
  });
});
