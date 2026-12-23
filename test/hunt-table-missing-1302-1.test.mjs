// Checkpoint 1.302.1: on a real tenant Defender answered the DeviceInfo query but refused the vulnerability
// management tables with 400 "Failed to resolve table or column expression named 'DeviceTvm...'". The check
// said "could not be read", which reads as a fault or a missing permission. It now says what is missing.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import Lib from '../public/checkpoint/lib.js';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows, seedFromDemo } from './helpers/robot-user.mjs';
import { withProbeData } from './helpers/probe-tenant.mjs';

const MISSING = "Failed to resolve table or column expression named 'DeviceTvmSecureConfigurationAssessment'";
const err = (status, message) => Object.assign(new Error(message), { status });

test('only a missing Defender vulnerability table counts as missing', () => {
  assert.equal(Lib.huntTableMissing(err(400, MISSING)), true);
  assert.equal(Lib.huntTableMissing(err(400, "Failed to resolve table or column expression named 'IsComplient'")), false, 'a typo in our own query is not a tenant problem');
  assert.equal(Lib.huntTableMissing(err(400, 'Syntax error')), false);
  assert.equal(Lib.huntTableMissing(err(403, MISSING)), false);
  assert.equal(Lib.huntTableMissing(null), false);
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

describe('a real scan', { skip: skipReason || false }, () => {
  async function scan(failure) {
    const robot = await openRobotWindows(browser, srv.baseUrl, { count: 1, realScan: true });
    withProbeData(robot.T);
    const inner = robot.T.route;
    robot.T.route = (method, url, body) => {
      if (url.split('?')[0] !== '/security/runHuntingQuery') return inner(method, url, body);
      if (/^DeviceTvm/.test(body.Query)) throw failure;
      return { results: [] };
    };
    const page = robot.pages[0];
    await robot.open(page); await robot.ready(page);
    await seedFromDemo(page);
    await robot.open(page); await robot.ready(page);
    return page.evaluate(async () => {
      const r = await window.Graph.runPostureChecks(null, {}, {});
      return { result: r.results.asr, note: r.notes.asr, patch: r.results.patch };
    });
  }
  test('tables missing: Manual, never a pass, and says why', async () => {
    const r = await scan(err(400, MISSING));
    assert.equal(r.result, 'manual');
    assert.match(r.note, /no Defender Vulnerability Management data/);
    assert.doesNotMatch(r.note, /could not be read/);
    assert.notEqual(r.patch, 'pass');
  });
  test('any other failure keeps the old wording', async () => {
    const r = await scan(err(400, 'Syntax error'));
    assert.equal(r.result, 'manual');
    assert.match(r.note, /could not be read/);
  });
});
