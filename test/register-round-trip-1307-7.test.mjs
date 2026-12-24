// Every register, through the real store, against a fake SharePoint
// (1.307.7). Fill in every field the app can hold, save, read it back from
// SharePoint with a fresh load, and compare every field. A field that does
// not come back is lost data.
//
// Added after two were found on 24 Dec 2026:
//   - an incident's title was never saved (it came back as the incident's ID);
//   - the target rating typed on the Add risk form was never saved.
// The demo's sample registers are the fullest records the app has, so they
// are the test data: every property they carry is compared. Properties
// that are deliberately not stored in their own column are listed in KNOWN
// with the reason, so a new gap cannot hide among them.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows } from './helpers/robot-user.mjs';

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let srv = null, browser = null;
if (!skipReason) {
  srv = await startStaticServer();
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });

/* Properties a record carries that SharePoint is not meant to hold in a column of their own. */
const KNOWN = {
  ticketLinks: ['id'],        // the ID is made from SharePoint's own row number
  scans: ['riskSnapshot', 'readiness', 'readinessByFw', 'critRisks', 'overdueActions', 'source', 'projection', 'ale'] // these travel inside the scan's Detail text, which is compared in full
};

const REGISTERS = [
  ['risks', 'addRisk', 'updateRisk'], ['opportunities', 'addRisk', 'updateRisk'], ['actions', 'addAction', 'updateAction'],
  ['auditRequests', 'addAuditRequest', 'updateAuditRequest'], ['actionUpdates', 'addActionUpdate', null], ['vendors', 'addVendor', 'updateVendor'],
  ['aiSystems', 'addAiSystem', 'updateAiSystem'], ['audits', 'addAudit', 'updateAudit'], ['incidents', 'addIncident', 'updateIncident'],
  ['reviews', 'addReview', 'updateReview'], ['assets', 'addAsset', 'updateAsset'], ['ropa', 'addRopa', 'updateRopa'],
  ['privacyRequests', 'addPrivacyRequest', 'updatePrivacyRequest'], ['legal', 'addLegal', 'updateLegal'], ['answers', 'addAnswer', 'updateAnswer'],
  ['objectives', 'addObjective', 'updateObjective'], ['calendar', 'addCalendarItem', 'updateCalendarItem']
];

describe('Every register keeps every field through SharePoint', { skip: skipReason || false }, () => {
  let result = null;
  test('add each sample record, reload, update each one with all its fields, reload: nothing is lost', async () => {
    const robot = await openRobotWindows(browser, srv.baseUrl, { count: 1 });
    const [a] = robot.pages;
    await robot.open(a); await robot.ready(a);
    result = await a.evaluate(async ({ REGISTERS, KNOWN }) => {
      const D = await window.__demoStore.load(); const SP = window.SpStore;
      const clone = (x) => JSON.parse(JSON.stringify(x));
      const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x)) ? Object.keys(x).sort().reduce((o, key) => { o[key] = x[key]; return o; }, {}) : x);
      const empty = (v) => v === undefined || v === '' || v === null || v === false || (Array.isArray(v) && !v.length) || (v && typeof v === 'object' && !Object.keys(v).length);
      const lost = [], problems = [];
      const compare = (stage, reg, o, m) => {
        const who = reg + ' ' + (o.id || o.key || o.date || '?');
        if (!m) { lost.push(stage + ' ' + who + ': not read back'); return; }
        for (const k of Object.keys(o)) {
          if (k === '_sp' || (KNOWN[reg] || []).includes(k)) continue;
          if (canon(o[k]) !== canon(m[k]) && !(empty(o[k]) && empty(m[k]))) lost.push(stage + ' ' + who + '.' + k + ': ' + canon(o[k]).slice(0, 60) + ' -> ' + canon(m[k]).slice(0, 60));
        }
      };
      const find = (list, o) => (list || []).find((l) => (o.id && l.id === o.id));
      const sent = {};
      for (const [reg, add] of REGISTERS) {
        sent[reg] = [];
        for (const x of D[reg] || []) {
          const c = clone(x); delete c._sp;
          try { await SP[add](c); sent[reg].push(c); } catch (e) { problems.push('add ' + reg + ' ' + (x.id || '?') + ': ' + String(e.message || e).slice(0, 100)); }
        }
      }
      const L1 = await SP.load();
      for (const [reg] of REGISTERS) sent[reg].forEach((o) => compare('after add', reg, o, find(L1[reg], o)));
      for (const [reg, , upd] of REGISTERS) {
        if (!upd) continue;
        for (const o of sent[reg]) {
          const m = find(L1[reg], o); if (!m) continue;
          for (const k of Object.keys(o)) if (k !== 'id' && k !== '_sp') m[k] = clone(o[k]);
          try { await SP[upd](m); } catch (e) { problems.push('update ' + reg + ' ' + o.id + ': ' + String(e.message || e).slice(0, 100)); }
        }
      }
      const L2 = await SP.load();
      for (const [reg] of REGISTERS) sent[reg].forEach((o) => compare('after update', reg, o, find(L2[reg], o)));
      // Ticket links, scans, attestations and training have their own shapes.
      const tl = clone(D.ticketLinks || []).map((x) => { delete x._sp; return x; });
      for (const x of tl) await SP.addTicketLink(x);
      const sc = clone(D.scans || []).map((x) => { delete x._sp; return x; });
      for (const x of sc) await SP.addScan(x);
      const at = clone(D.attestations || []).map((x) => { delete x._sp; return x; });
      await SP.addAttestations(at);
      const tr = clone(D.training || []).map((x) => { delete x._sp; return x; });
      await SP.addTrainingAssignments(tr);
      // Completing a course is the update that carries the delivery method and the quiz log.
      const L3 = await SP.load();
      for (const o of tr) { const m = (L3.training || []).find((l) => l.id === o.id); if (m) { m.method = o.method; m.quizLog = o.quizLog; await SP.updateTrainingRecord(m); } }
      const L4 = await SP.load();
      tl.forEach((o) => compare('ticketLinks', 'ticketLinks', Object.assign({ key: o.key }, o), (L4.ticketLinks || []).find((m) => m.key === o.key)));
      sc.forEach((o) => compare('scans', 'scans', o, (L4.scans || []).find((m) => m.date === o.date)));
      at.forEach((o) => compare('attestations', 'attestations', o, find(L4.attestations, o)));
      tr.forEach((o) => compare('training', 'training', o, find(L4.training, o)));
      // Controls and clauses: the fields the app edits.
      const CF = ['app', 'st', 'own', 'just', 'incl', 'verified', 'evidenceUrl', 'verifiedBy'], KF = ['st', 'own', 'verified', 'evidenceUrl', 'verifiedBy', 'reqs'];
      const wantC = [], wantK = [];
      for (const c of D.controls.filter((x) => (x.fw || 'iso27001') === 'iso27001').slice(0, 30)) {
        const m = L4.controls.find((x) => x.id === c.id && (x.fw || 'iso27001') === 'iso27001'); if (!m) continue;
        CF.forEach((k) => { if (c[k] !== undefined) m[k] = c[k]; });
        m.own = 'Owner ' + c.id; m.just = 'Reason ' + c.id; m.incl = 'Included ' + c.id;
        await SP.updateControl(m); wantC.push({ id: c.id, own: m.own, just: m.just, incl: m.incl, st: m.st, app: m.app, verified: m.verified, evidenceUrl: m.evidenceUrl, verifiedBy: m.verifiedBy });
      }
      for (const c of D.clauses.slice(0, 20)) {
        const m = L4.clauses.find((x) => x.id === c.id && (x.fw || 'iso27001') === (c.fw || 'iso27001')); if (!m) continue;
        KF.forEach((k) => { if (c[k] !== undefined) m[k] = c[k]; });
        m.own = 'Clause owner ' + c.id; await SP.updateClause(m);
        wantK.push({ id: c.id, fw: c.fw || 'iso27001', st: m.st, own: m.own, verified: m.verified, evidenceUrl: m.evidenceUrl, verifiedBy: m.verifiedBy, reqs: m.reqs });
      }
      const L5 = await SP.load();
      wantC.forEach((o) => compare('controls', 'controls', o, L5.controls.find((x) => x.id === o.id && (x.fw || 'iso27001') === 'iso27001')));
      wantK.forEach((o) => compare('clauses', 'clauses', o, L5.clauses.find((x) => x.id === o.id && (x.fw || 'iso27001') === o.fw)));
      const counts = Object.fromEntries(REGISTERS.map(([r]) => [r, sent[r].length]));
      counts.controls = wantC.length; counts.clauses = wantK.length; counts.training = tr.length; counts.attestations = at.length; counts.scans = sc.length; counts.ticketLinks = tl.length;
      return { lost, problems, counts };
    }, { REGISTERS, KNOWN });
    assert.deepEqual(result.problems, [], 'a save was refused');
    assert.deepEqual(result.lost, [], 'fields that did not come back: ' + result.lost.join(' | '));
    for (const k of ['risks', 'actions', 'vendors', 'incidents', 'assets', 'legal', 'objectives', 'controls', 'clauses', 'training']) assert.ok(result.counts[k] > 0, k + ' had sample records to test');
    assert.deepEqual(robot.T.problems, [], 'a write went to a column that does not exist');
    assert.deepEqual(a._errors, []);
    await robot.close();
  });

  test('the Add risk form keeps the target rating typed on it', async () => {
    const robot = await openRobotWindows(browser, srv.baseUrl, { count: 2 });
    const [a, b] = robot.pages;
    await robot.open(a); await robot.ready(a);
    await a.evaluate(async () => {
      window.App.go('risks');
      const set = (id, v) => { const e = document.getElementById(id); if (e) e.value = v; };
      set('naRiskDesc', 'Laptops are not encrypted'); set('nrTitle', 'Unencrypted laptops'); set('nrCategory', 'Data'); set('nrOwner', 'Pat Owner');
      set('nrActions', 'Turn on BitLocker'); set('nrTgtL', '2'); set('nrTgtI', '3');
      await window.App.addManualRisk();
    });
    await new Promise((r) => setTimeout(r, 800));
    const row = robot.items('Risks').find((f) => /Unencrypted laptops/.test(f.Title || ''));
    assert.ok(row, 'the risk was saved');
    assert.equal(row.TargetL, 2); assert.equal(row.TargetI, 3);
    await robot.open(b); await robot.ready(b);
    const r = await b.evaluate(async () => (await window.SpStore.load()).risks.find((x) => /Unencrypted laptops/.test(x.title)));
    assert.equal(r.tgtL, 2); assert.equal(r.tgtI, 3);
    await robot.close();
  });
});
