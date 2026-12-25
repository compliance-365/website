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
import { readFileSync } from 'node:fs';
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

  test('settings, documents and policy drafts keep what a person typed, through SharePoint', async () => {
    const robot = await openRobotWindows(browser, srv.baseUrl, { count: 2 });
    const [a, b] = robot.pages;
    await robot.open(a); await robot.ready(a);
    const r = await a.evaluate(async () => {
      const SP = window.SpStore; const lost = [], problems = [];
      const canon = (v) => JSON.stringify(v);
      const want = (what, o, m) => { if (canon(o) !== canon(m)) lost.push(what + ': ' + canon(o).slice(0, 80) + ' -> ' + canon(m).slice(0, 80)); };
      // Settings: every setting the app has, changed to a typed value of the same kind, then read back.
      const D = window.DEFAULT_SETTINGS; const sent = {};
      for (const k of Object.keys(D)) {
        const d = D[k]; let v;
        if (typeof d === 'number') v = d + 7; else if (typeof d === 'boolean') v = !d; else if (Array.isArray(d)) v = d.concat(['typed ' + k]);
        else if (d && typeof d === 'object') v = Object.assign({}, d, { typedKey: 'typed ' + k }); else v = 'Typed ' + k + ' é ü "quotes" & <tags>';
        sent[k] = v;
        try { await SP.setSetting(k, v); } catch (e) { problems.push('setting ' + k + ': ' + String(e.message || e).slice(0, 80)); }
      }
      const L1 = await SP.load();
      for (const k of Object.keys(sent)) want('setting ' + k, sent[k], L1.settings[k]);
      // A second change to the same setting is a change, not a second row.
      await SP.setSetting('orgName', 'Second name');
      const L1b = await SP.load(); want('setting orgName (changed again)', 'Second name', L1b.settings.orgName);
      // Policy drafts: a new one, then an edit to it.
      const content = { sections: [{ h: 'Purpose', body: 'Typed "text" with é, & <b>markup</b>\nand a second line' }], inputs: { owner: 'Pat' }, n: 3 };
      await SP.savePolicyDraft({ docName: 'Access Control Policy', tplId: 'access', content, updatedBy: 'Pat Owner', updatedDate: '2026-12-24' });
      const P1 = (await SP.load()).policyDrafts.find((d) => d.docName === 'Access Control Policy');
      if (!P1) lost.push('policy draft not read back'); else { want('draft content', content, P1.content); want('draft tplId', 'access', P1.tplId); want('draft updatedBy', 'Pat Owner', P1.updatedBy); want('draft updatedDate', '2026-12-24', P1.updatedDate); }
      const content2 = { sections: [{ h: 'Purpose', body: 'Edited' }], inputs: { owner: 'Sam' }, n: 4 };
      await SP.savePolicyDraft(Object.assign({}, P1, { content: content2, updatedBy: 'Sam Reviewer', updatedDate: '2026-12-25' }));
      const all = (await SP.load()).policyDrafts.filter((d) => d.docName === 'Access Control Policy');
      if (all.length !== 1) lost.push('policy draft: ' + all.length + ' copies after an edit'); else { want('edited draft content', content2, all[0].content); want('edited draft updatedBy', 'Sam Reviewer', all[0].updatedBy); }
      // Documents: upload with every document-control field, then a partial update (approval) that must leave the rest alone.
      const meta = { owner: 'Pat Owner', version: '1.2', status: 'Draft', approvedBy: '', approvalDate: '', nextReview: '2027-12-24', classification: 'Internal', frameworks: 'iso27001,iso27701', tplId: 'access', origin: 'generated', cadences: '{"review":"annual"}', inputs: '{"owner":"Pat"}' };
      const doc = await SP.uploadDocument(new File(['x'], 'Access Control Policy.docx'), 'Policies & Procedures', meta);
      if (doc.metaError) problems.push('document details: ' + doc.metaError);
      const d1 = (await SP.listDocuments()).find((d) => d.id === doc.id);
      if (!d1) lost.push('document not listed'); else for (const k of Object.keys(meta)) want('document ' + k, meta[k], d1[k]);
      await SP.updateDocumentMeta(doc.id, { status: 'Approved', approvedBy: 'Cem Boss', approvalDate: '2026-12-24' });
      const d2 = (await SP.listDocuments()).find((d) => d.id === doc.id);
      const after = Object.assign({}, meta, { status: 'Approved', approvedBy: 'Cem Boss', approvalDate: '2026-12-24' });
      if (!d2) lost.push('document not listed after approval'); else for (const k of Object.keys(after)) want('document after approval ' + k, after[k], d2[k]);
      return { lost, problems, settings: Object.keys(sent).length };
    });
    assert.deepEqual(r.problems, [], 'a save was refused');
    assert.deepEqual(r.lost, [], 'did not come back: ' + r.lost.join(' | '));
    assert.ok(r.settings > 20, 'there were settings to test');
    // A second window sees the same.
    await robot.open(b); await robot.ready(b);
    const seen = await b.evaluate(async () => { const L = await window.SpStore.load(); return { n: L.policyDrafts.length, org: L.settings.orgName }; });
    assert.equal(seen.n, 1); assert.equal(seen.org, 'Second name');
    assert.deepEqual(robot.T.problems, [], 'a write went to a column that does not exist');
    assert.deepEqual(a._errors, []);
    await robot.close();
  });

  test('every document column the app writes is in the library column list that existing tenants are upgraded from', () => {
    const store = readFileSync(new URL('../public/checkpoint/store.js', import.meta.url), 'utf8');
    const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
    const listed = new Set([...store.match(/window\.DOC_META_COLUMNS = \[([\s\S]*?)\n\];/)[1].matchAll(/name: '(Doc\w+)'/g)].map((m) => m[1]));
    const mapBlock = store.match(/var DOC_FIELD_MAP = \{([\s\S]*?)\};/)[1];
    const written = new Set([...mapBlock.matchAll(/: '(Doc\w+)'/g)].map((m) => m[1]));
    for (const m of app.matchAll(/uploadDocument\([^;]*?\{\s*(Doc\w+):/g)) written.add(m[1]);
    assert.ok(written.size >= 12 && written.has('DocEvidenceJson') && written.has('DocOwner'), 'found the document columns the app writes: ' + [...written].join(', '));
    const missing = [...written].filter((n) => !listed.has(n));
    assert.deepEqual(missing, [], 'written but not in DOC_META_COLUMNS, so an existing tenant would never get the column: ' + missing.join(', '));
    assert.match(store, /ensureDocColumns\(onStatus\)/, 'the column list is applied to existing libraries on load');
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
      /* 1.308.4: Add risk asks once when none of C / I / A is ticked, so this risk ticks one. */
      document.getElementById('nrCiaC').checked = true;
      await window.App.addManualRisk();
    });
    await new Promise((r) => setTimeout(r, 800));
    const row = robot.items('Risks').find((f) => /Unencrypted laptops/.test(f.Title || ''));
    assert.ok(row, 'the risk was saved');
    assert.equal(row.TargetL, 2); assert.equal(row.TargetI, 3);
    assert.equal(row.Cia, 'C', 'its CIA is saved with it');
    await robot.open(b); await robot.ready(b);
    const r = await b.evaluate(async () => (await window.SpStore.load()).risks.find((x) => /Unencrypted laptops/.test(x.title)));
    assert.equal(r.tgtL, 2); assert.equal(r.tgtI, 3);
    await robot.close();
  });
});
