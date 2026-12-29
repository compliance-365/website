// Checkpoint 1.312.7: "Send all N policies" in one go, and the sole-trader wording.
// Made-up people and made-up approved policies only. Graph.sendMail is replaced in the page, so no email can leave.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import './helpers/no-live-reports.mjs';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows } from './helpers/robot-user.mjs';

const require = createRequire(import.meta.url);
const L = require('../public/checkpoint/lib.js');
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');

const doc = (n, v = '1.0') => ({ id: 'D' + n, name: 'Policy ' + n + '.html', version: v });
const people = ['a', 'b', 'c'].map((x) => ({ id: x, name: 'Person ' + x, upn: x + '@example.test', mail: x + '@example.test' }));

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let srv = null, browser = null;
if (!skipReason) {
  srv = await startStaticServer();
  browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {});
}
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });

describe('ackBatchPlan (pure)', () => {
  test('counts policies, people and emails, and skips anyone who already has a record for that name and version', () => {
    const plan = L.ackBatchPlan([doc(1), doc(2)], people, [
      { docName: 'Policy 1.html', docVersion: '1.0', upn: 'A@example.test' }
    ]);
    assert.equal(plan.policies, 2);
    assert.equal(plan.people, 3);
    assert.equal(plan.emails, 5, '3 for policy 2 and 2 for policy 1');
    assert.deepEqual(plan.jobs[0].users.map((u) => u.id), ['b', 'c']);
  });
  test('a policy everyone already has is left out, and a new version of it is not', () => {
    const rows = people.map((p) => ({ docName: 'Policy 1.html', docVersion: '1.0', upn: p.upn }));
    assert.equal(L.ackBatchPlan([doc(1)], people, rows).policies, 0);
    assert.equal(L.ackBatchPlan([doc(1, '2.0')], people, rows).policies, 1);
  });
  test('the same policy listed twice is planned once', () => {
    assert.equal(L.ackBatchPlan([doc(1), doc(1)], people, []).emails, 3);
  });
  test('wording: the button, the confirmation and the sole-trader text are in place', () => {
    assert.match(app, /Send all ' \+ list\.length \+ ' policies/);
    assert.match(app, /emails to ' \+ plan\.people \+ ' people: one email for each person and policy/);
    assert.match(app, /sendAllPoliciesForAck/);
    assert.match(app, /You are the only person in the directory, so it goes to you/);
    assert.match(app, /'Send to me'/);
  });
});

async function setup(users, nDocs) {
  const robot = await openRobotWindows(browser, srv.baseUrl, { count: 1 });
  const [p] = robot.pages;
  await robot.open(p);
  await p.waitForTimeout(1500);
  await p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
  await p.evaluate(([us, n]) => {
    window.__mail = []; window.__failFor = {};
    window.Graph.listTenantUsers = async () => us.slice();
    window.Graph.sendMail = async (to, subject) => {
      if (window.__failFor[to + '|' + subject.replace(/^.*: /, '')]) throw new Error('mail down');
      window.__mail.push(to + '|' + subject.replace(/^.*: /, ''));
    };
    window._docs = [];
    for (let i = 1; i <= n; i++) window._docs.push({ id: 'D' + i, name: 'Policy ' + i + '.html', version: '1.0', category: 'Policies & Procedures', status: 'Approved', url: '' });
  }, [users, nDocs]);
  const attRows = () => Object.values(Object.values(robot.T.lists).find((l) => /Attestations/.test(l.name)).items).map((i) => i.fields);
  const run = async (ok = true) => {
    await p.evaluate(() => { setTimeout(() => window.App.sendAllPoliciesForAck(), 0); });
    const box = p.locator('#modalBox.open');
    await box.waitFor({ timeout: 15000 });
    const text = await box.innerText();
    if (ok) await box.locator('button', { hasText: /^Send/ }).last().click(); else await box.locator('button', { hasText: /^Cancel/ }).click();
    await p.waitForTimeout(ok ? 2500 : 300);
    return text;
  };
  return { robot, p, attRows, run };
}

describe('Send all policies (browser, made-up people, no real email)', () => {
  test('one confirmation says how many emails go to how many people; every person gets one record and one email per policy', { skip: skipReason || false, timeout: 120000 }, async () => {
    const { robot, p, attRows, run } = await setup(people, 3);
    const text = await run();
    assert.match(text, /9 emails to 3 people/);
    assert.equal(attRows().length, 9);
    const mail = await p.evaluate(() => window.__mail);
    assert.equal(mail.length, 9);
    assert.equal(new Set(mail).size, 9, 'no one is emailed twice');
    assert.equal(attRows().filter((r) => r.Note).length, 0);
    // pressing it again sends nothing more
    await p.evaluate(() => { setTimeout(() => window.App.sendAllPoliciesForAck(), 0); });
    await p.waitForTimeout(1200);
    assert.equal((await p.evaluate(() => window.__mail)).length, 9);
    assert.equal(attRows().length, 9);
    assert.deepEqual(p._errors, []);
    await robot.close();
  });

  test('cancelling sends and records nothing', { skip: skipReason || false, timeout: 120000 }, async () => {
    const { robot, p, attRows, run } = await setup(people, 2);
    await run(false);
    assert.equal(attRows().length, 0);
    assert.equal((await p.evaluate(() => window.__mail)).length, 0);
    await robot.close();
  });

  test('an email that fails is marked on its record, is not counted as sent, and a retry does not email anyone twice', { skip: skipReason || false, timeout: 120000 }, async () => {
    const { robot, p, attRows, run } = await setup(people, 2);
    await p.evaluate(() => { window.__failFor['b@example.test|Policy 2.html'] = true; });
    await run();
    const mail = await p.evaluate(() => window.__mail);
    assert.equal(mail.length, 5, '6 emails, 1 failed');
    const flagged = attRows().filter((r) => /Email did not send/.test(r.Note || ''));
    assert.equal(flagged.length, 1);
    assert.equal(flagged[0].UserUpn, 'b@example.test');
    assert.equal(flagged[0].DocName, 'Policy 2.html');
    await p.evaluate(() => { setTimeout(() => window.App.sendAllPoliciesForAck(), 0); });
    await p.waitForTimeout(1200);
    assert.equal((await p.evaluate(() => window.__mail)).length, 5, 'retry sends nothing');
    assert.equal(attRows().length, 6);
    await robot.close();
  });

  test('records that stop partway: the people already recorded still get their email, and the next press finishes for the rest only', { skip: skipReason || false, timeout: 120000 }, async () => {
    const { robot, p, attRows, run } = await setup(people, 2);
    const orig = robot.T.route;
    let posts = 0, failing = true;
    robot.T.route = (method, url, body) => {
      if (failing && method === 'POST' && /\/lists\/[^/]+\/items$/.test(url.split('?')[0]) && body && body.fields && body.fields.Campaign) {
        posts++;
        if (posts === 5) { const e = new Error('server busy'); e.status = 503; throw e; }
      }
      return orig(method, url, body);
    };
    await run();
    // policy 1: 3 records and 3 emails; policy 2: 1 record written then the failure, and that person was still emailed
    assert.equal(attRows().length, 4);
    assert.equal((await p.evaluate(() => window.__mail)).length, 4);
    failing = false;
    await run();
    assert.equal(attRows().length, 6);
    const mail = await p.evaluate(() => window.__mail);
    assert.equal(mail.length, 6);
    assert.equal(new Set(mail).size, 6, 'nobody emailed twice');
    await robot.close();
  });

  test('a sole trader (one person in the directory) is told it goes to them', { skip: skipReason || false, timeout: 120000 }, async () => {
    const { robot, p, attRows, run } = await setup(people.slice(0, 1), 2);
    const text = await run();
    assert.match(text, /Send 2 policies to yourself\?/);
    assert.match(text, /2 emails to 1 person \(you\)/);
    assert.equal(attRows().length, 2);
    assert.equal((await p.evaluate(() => window.__mail)).length, 2);
    await robot.close();
  });
});
