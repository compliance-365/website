// 1.254.0: MineGuard (Ekin, 15 Dec 2026).
// 1) Raised by (A.5.3) is the person who made the current version or
//    asked for the approval, not whoever first created the record.
// 2) Sensitivity labels are listed from Graph BETA (v1.0 answers 400
//    "Unexpected segment"), with InformationProtectionPolicy.Read, and a
//    400 from a licence probe is "could not check", not "Not licensed".
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import CheckpointLib from '../public/checkpoint/lib.js';

const { originatorOfRecord, evaluateSegregation, selfApprovalRecheck, capabilityProbeStatus } = CheckpointLib;
const EKIN = { actor: 'Ekin Eraydin', actorId: 'acct-ekin' };
const CEM = { actor: 'Cem Example', actorId: 'acct-cem' };
const e = (who, action, targetType, targetId, at, after = '') => ({ ...who, action, targetType, targetId, entryDateTime: at, before: '', after });
const DOC = 'Cryptography Policy.html';

describe('originatorOfRecord()', () => {
  test('a colleague who revises a template and asks for approval is Raised by, not the person who generated it', () => {
    const log = [
      e(EKIN, 'Policy template generated', 'Document', DOC, '2026-09-30T01:00:00Z'),
      e(CEM, 'Policy content edited', 'Document', DOC, '2026-12-01T01:00:00Z'),
      e(CEM, 'Document approval requested', 'Document', DOC, '2026-12-02T01:00:00Z')
    ];
    const r = originatorOfRecord(log, 'Document', DOC);
    assert.equal(r.name, 'Cem Example');
    assert.equal(r.basis, 'asked for the approval');
    // Ekin approving it is NOT a self-approval.
    assert.equal(evaluateSegregation({ authorId: r.id, authorName: r.name, approverId: EKIN.actorId, approverName: EKIN.actor }).conflict, false);
  });

  test('the self-approval check still fires when the approver made the current version', () => {
    const log = [
      e(CEM, 'Policy template generated', 'Document', DOC, '2026-09-30T01:00:00Z'),
      e(EKIN, 'Policy content edited', 'Document', DOC, '2026-12-01T01:00:00Z')
    ];
    const r = originatorOfRecord(log, 'Document', DOC);
    assert.equal(r.name, 'Ekin Eraydin');
    assert.equal(r.basis, 'made the current version');
    assert.equal(evaluateSegregation({ authorId: r.id, authorName: r.name, approverId: EKIN.actorId, approverName: EKIN.actor }).conflict, true);
  });

  test('the person asking for approval of their own unchanged generated draft still raised it', () => {
    const log = [e(EKIN, 'Policy template generated', 'Document', DOC, '2026-09-30T01:00:00Z')];
    assert.equal(originatorOfRecord(log, 'Document', DOC).name, 'Ekin Eraydin');
  });

  test('printing, exporting, reviewing and approving are not authoring', () => {
    const log = [
      e(CEM, 'Policy content edited', 'Document', DOC, '2026-12-01T01:00:00Z'),
      e(EKIN, 'Policy exported to Word', 'Document', DOC, '2026-12-02T01:00:00Z'),
      e(EKIN, 'Document reviewed', 'Document', DOC, '2026-12-03T01:00:00Z'),
      e(EKIN, 'Policy document regenerated', 'Document', DOC, '2026-12-04T01:00:00Z')
    ];
    assert.equal(originatorOfRecord(log, 'Document', DOC).name, 'Cem Example');
  });

  test('a risk created by one person and sent for acceptance by another is raised by the requester (R-023)', () => {
    const log = [
      e(EKIN, 'Risk added manually', 'Risk', 'R-023', '2026-10-05T01:00:00Z'),
      e(EKIN, 'Risk reviewed', 'Risk', 'R-023', '2026-11-05T01:00:00Z'),
      e(CEM, 'Risk acceptance requested', 'Risk', 'R-023', '2026-12-03T01:00:00Z')
    ];
    const r = originatorOfRecord(log, 'Risk', 'R-023');
    assert.equal(r.name, 'Cem Example');
    assert.equal(r.basis, 'asked for the approval');
  });

  test('the approver confirming practices during approval is not authoring, unless they removed a statement (1.256.0)', () => {
    const base = [
      e(EKIN, 'Policy template generated', 'Document', DOC, '2026-09-30T01:00:00Z'),
      e(CEM, 'Document approval requested', 'Document', DOC, '2026-12-02T01:00:00Z')
    ];
    const kept = [...base, e(EKIN, 'Policy practices confirmed', 'Document', DOC, '2026-12-03T01:00:00Z', '12 confirmed')];
    assert.equal(originatorOfRecord(kept, 'Document', DOC).name, 'Cem Example');
    const removed = [...base, e(EKIN, 'Policy practices confirmed', 'Document', DOC, '2026-12-03T01:00:00Z', '10 confirmed, 2 removed as not yet in place')];
    assert.equal(originatorOfRecord(removed, 'Document', DOC).name, 'Ekin Eraydin');
  });

  test('falls back to the first entry when no authoring entry exists, as before', () => {
    const log = [
      e(CEM, 'Some older action', 'Document', DOC, '2026-09-30T01:00:00Z'),
      e(EKIN, 'Another older action', 'Document', DOC, '2026-10-30T01:00:00Z')
    ];
    const r = originatorOfRecord(log, 'Document', DOC);
    assert.equal(r.name, 'Cem Example');
    assert.equal(r.basis, 'first recorded it');
  });

  test('other records and an empty log are ignored', () => {
    assert.equal(originatorOfRecord([], 'Document', DOC), null);
    assert.equal(originatorOfRecord([e(CEM, 'Policy content edited', 'Document', 'Other.html', '2026-12-01T01:00:00Z')], 'Document', DOC), null);
  });
});

describe('selfApprovalRecheck()', () => {
  const approved = (who, at, self) => e(who, 'Policy document approved', 'Document', DOC, at, 'Approved v2.0 by Ekin' + (self ? ' [self-approved — same account raised and authorised]' : ''));

  test('lists an approval logged as a self-approval that a colleague actually raised', () => {
    const log = [
      e(EKIN, 'Policy template generated', 'Document', DOC, '2026-09-30T01:00:00Z'),
      e(CEM, 'Document approval requested', 'Document', DOC, '2026-12-02T01:00:00Z'),
      // What approving always logs first, just before the approval (Ekin's real case).
      e(EKIN, 'Policy practices confirmed', 'Document', DOC, '2026-12-03T00:59:00Z', '12 confirmed'),
      approved(EKIN, '2026-12-03T01:00:00Z', true)
    ];
    const rows = selfApprovalRecheck(log);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].raisedBy, 'Cem Example');
    assert.equal(rows[0].approver, 'Ekin Eraydin');
    assert.equal(rows[0].at, '2026-12-03T01:00:00Z');
  });

  test('a real self-approval is not listed, and nor is an approval with no flag', () => {
    const log = [
      e(EKIN, 'Policy content edited', 'Document', DOC, '2026-12-01T01:00:00Z'),
      approved(EKIN, '2026-12-03T01:00:00Z', true),
      e(CEM, 'Policy content edited', 'Document', DOC, '2026-12-05T01:00:00Z'),
      approved(EKIN, '2026-12-06T01:00:00Z', false)
    ];
    assert.deepEqual(selfApprovalRecheck(log), []);
  });

  test('only entries before the approval count: a later edit cannot excuse an earlier self-approval', () => {
    const log = [
      e(EKIN, 'Policy content edited', 'Document', DOC, '2026-12-01T01:00:00Z'),
      approved(EKIN, '2026-12-03T01:00:00Z', true),
      e(CEM, 'Document approval requested', 'Document', DOC, '2026-12-04T01:00:00Z')
    ];
    assert.deepEqual(selfApprovalRecheck(log), []);
  });

  test('risk acceptances are checked too, and a corrected one is not listed again', () => {
    const log = [
      e(EKIN, 'Risk added manually', 'Risk', 'R-023', '2026-10-05T01:00:00Z'),
      e(CEM, 'Risk acceptance requested', 'Risk', 'R-023', '2026-12-03T01:00:00Z'),
      e(EKIN, 'Residual risk accepted', 'Risk', 'R-023', '2026-12-04T01:00:00Z', 'Accepted by Ekin [self-approved — same account raised and authorised]')
    ];
    assert.equal(selfApprovalRecheck(log).length, 1);
    log.push({ ...EKIN, action: 'Self-approval flag corrected', targetType: 'Risk', targetId: 'R-023', before: 'Approval of 2026-12-04T01:00:00Z', after: 'Not a self-approval', entryDateTime: '2026-12-16T01:00:00Z' });
    assert.deepEqual(selfApprovalRecheck(log), []);
  });
});

describe('capabilityProbeStatus()', () => {
  test('a rejected request is "could not check", never "Not licensed"', () => {
    assert.equal(capabilityProbeStatus(400), 'error');
  });
  test('the other answers are unchanged', () => {
    assert.equal(capabilityProbeStatus(401), 'noAccess');
    assert.equal(capabilityProbeStatus(403), 'noAccess');
    assert.equal(capabilityProbeStatus(429), 'busy');
    assert.equal(capabilityProbeStatus(undefined), 'busy');
    assert.equal(capabilityProbeStatus(404), 'notLicensed');
    assert.equal(capabilityProbeStatus(500, 'HostNotFound', "Target 'privacy.trafficmanager.net' is not found."), 'notLicensed');
    /* 1.260.0: a 400 that names a licence is a licensing answer */
    assert.equal(capabilityProbeStatus(400, 'AadPremiumLicenseRequired', 'Neither tenant is B2C or tenant doesn\'t have premium license'), 'notLicensed');
    assert.equal(capabilityProbeStatus(400, 'BadRequest', 'Request not applicable to target tenant.'), 'notLicensed');
    assert.equal(capabilityProbeStatus(400, '', 'x', true), 'notLicensed');
    assert.equal(capabilityProbeStatus(400, 'BadRequest', 'Unexpected segment'), 'error');
    assert.equal(capabilityProbeStatus(501), 'notLicensed');
  });
});

describe('sensitivity labels use Graph beta and the right permission', () => {
  const graph = fs.readFileSync(new URL('../public/checkpoint/graph.js', import.meta.url), 'utf8');
  const config = fs.readFileSync(new URL('../public/checkpoint/config.js', import.meta.url), 'utf8');
  const app = fs.readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
  test('every /me sensitivity label read goes to beta (v1.0 has no such address)', () => {
    const calls = graph.match(/'\/me\/security\/informationProtection\/sensitivityLabels[^']*'/g) || [];
    assert.equal(calls.length, 2, 'probe and labels check');
    for (const c of calls) {
      const at = graph.indexOf(c);
      assert.match(graph.slice(at - 20, at), /GRAPH_BETA \+ $/, c + ' must be prefixed with GRAPH_BETA');
    }
    // The tenant-wide list used by the encryption check IS on v1.0.
    assert.match(graph, /gAll\('\/security\/dataSecurityAndGovernance\/sensitivityLabels/);
    assert.match(graph, /var GRAPH_BETA = 'https:\/\/graph\.microsoft\.com\/beta';/);
  });
  test('InformationProtectionPolicy.Read is requested at sign-in and explained in the wizard', () => {
    assert.match(config, /'InformationProtectionPolicy\.Read',/);
    assert.match(app, /'InformationProtectionPolicy\.Read': '/);
  });
  test('the coverage card can say "Could not check"', () => {
    assert.match(app, /c\.status === 'error' \? 'Could not check'/);
  });
  test('a failed probe is not remembered for the day', () => {
    assert.match(graph, /out\[k\]\.status === 'busy' \|\| out\[k\]\.status === 'error'/);
  });
});

// Browser smoke: the new Audit log check, in the demo.
import { startStaticServer } from './helpers/two-windows.mjs';
import { after } from 'node:test';
let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (err) { skipReason = 'playwright is not installed'; }
let srv = null, browser = null;
if (!skipReason) {
  srv = await startStaticServer();
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (err) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });

describe('in the app (demo)', { skip: skipReason || false }, () => {
  test('Check past self-approvals lists a mis-flagged approval and records a correction', async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', (err) => errors.push(String(err)));
    await page.goto(srv.baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('checkpoint-demo-v8'));
      const mk = (actor, action, at, after) => ({ actor, actorId: '', action, targetType: 'Document', targetId: 'Smoke Policy.html', before: '', after: after || '', entryDateTime: at });
      s.auditLog = [
        mk('Demo user', 'Policy document approved', '2026-12-03T01:00:00Z', 'Approved v2.0 by Demo user [self-approved — same name raised and authorised]'),
        mk('Cem Example', 'Document approval requested', '2026-12-02T01:00:00Z'),
        mk('Demo user', 'Policy template generated', '2026-09-30T01:00:00Z')
      ].concat(s.auditLog || []);
      localStorage.setItem('checkpoint-demo-v8', JSON.stringify(s));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.evaluate(() => window.App.go('auditlog'));
    await page.locator('button[data-action="App.checkSelfApprovals"]').click();
    await page.waitForSelector('#selfApprovalCard:not([style*="display: none"])');
    const text = await page.locator('#selfApprovalCard').innerText();
    assert.match(text, /Smoke Policy\.html/);
    assert.match(text, /Cem Example/);
    await page.locator('button[data-action="App.logSelfApprovalCorrections"]').click();
    await page.waitForSelector('#modalBox');
    await page.locator('#modalBox').getByRole('button', { name: 'Record corrections', exact: true }).click();
    await page.waitForFunction(() => /correction.*added to the audit log/.test(document.getElementById('selfApprovalCard').innerText));
    const s = await page.evaluate(() => JSON.parse(localStorage.getItem('checkpoint-demo-v8')));
    const fix = s.auditLog.find((x) => x.action === 'Self-approval flag corrected' && x.targetId === 'Smoke Policy.html');
    assert.ok(fix, 'a correction entry was added');
    assert.match(fix.after, /raised by Cem Example/);
    assert.ok(s.auditLog.some((x) => x.action === 'Policy document approved' && /self-approved/.test(x.after)), 'the original entry is unchanged');
    assert.deepEqual(errors, []);
    await page.close();
  });
});
