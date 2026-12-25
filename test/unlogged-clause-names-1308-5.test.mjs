// Checkpoint 1.308.5: "Find changes with no audit entry" matches a clause
// of another framework to its audit line.
//
// The audit log names a clause with the framework's own name ("ISO 42001
// Clause 9.2"); the check keyed it by the framework id ("iso42001 Clause
// 9.2"), so every ISO 42001 or ISO 27701 clause change was reported as
// having no audit entry, even with one. ISO 27001 clauses ("Clause 9.2")
// were never affected. Found by the robot user, 25 Dec 2026.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import CheckpointLib from '../public/checkpoint/lib.js';
import { startStaticServer, openTwoWindows } from './helpers/two-windows.mjs';

const L = CheckpointLib;
const at = (m) => '2026-12-25T0' + m + ':00:00.000Z';
const rec = (key, auditKey, st0, st1) => ({ key, auditKey, kind: 'Clause', title: 'Internal audit', versions: [
  { at: at(1), by: 'Ekin', fields: { Status: st0 } }, { at: at(5), by: 'Ekin', fields: { Status: st1 } }] });
const entry = (target, action, when) => ({ entryDateTime: at(when || 5), action: action || 'Clause status changed', targetId: target });
const keys = (rows) => rows.map((r) => r.key + ' ' + r.field);

describe('clause audit lines found by the framework name', () => {
  test('an ISO 42001 clause with its audit line is not reported', () => {
    const r = rec('iso42001 Clause 9.2', 'ISO 42001 Clause 9.2', 'Not started', 'In progress');
    assert.deepEqual(L.unloggedFieldChanges([r], [entry('ISO 42001 Clause 9.2')], {}), []);
  });
  test('capital letters and extra spaces do not matter', () => {
    const r = rec('iso42001 Clause 9.2', 'ISO 42001 Clause 9.2', 'Not started', 'In progress');
    assert.deepEqual(L.unloggedFieldChanges([r], [entry('iso 42001  clause 9.2')], {}), []);
  });
  test('an ISO 42001 clause with no audit line is still reported', () => {
    const r = rec('iso42001 Clause 9.2', 'ISO 42001 Clause 9.2', 'Not started', 'In progress');
    assert.deepEqual(keys(L.unloggedFieldChanges([r], [], {})), ['iso42001 Clause 9.2 Status']);
  });
  test('the same clause number in another framework does not cover it, either way round', () => {
    const a = rec('iso42001 Clause 9.2', 'ISO 42001 Clause 9.2', 'Not started', 'In progress');
    const b = rec('iso27701 Clause 9.2', 'ISO 27701 Clause 9.2', 'Not started', 'In progress');
    const c = rec('iso27001 Clause 9.2'.replace('iso27001 ', ''), 'Clause 9.2', 'Not started', 'In progress');
    const only42001 = [entry('ISO 42001 Clause 9.2')];
    assert.deepEqual(keys(L.unloggedFieldChanges([a, b, c], only42001, {})).sort(), ['Clause 9.2 Status', 'iso27701 Clause 9.2 Status']);
    const only27701 = [entry('ISO 27701 Clause 9.2')];
    assert.deepEqual(keys(L.unloggedFieldChanges([a, b, c], only27701, {})).sort(), ['Clause 9.2 Status', 'iso42001 Clause 9.2 Status']);
    const only27001 = [entry('Clause 9.2')];
    assert.deepEqual(keys(L.unloggedFieldChanges([a, b, c], only27001, {})).sort(), ['iso27701 Clause 9.2 Status', 'iso42001 Clause 9.2 Status']);
  });
  test('a different clause of the same framework does not cover it', () => {
    const r = rec('iso42001 Clause 9.2', 'ISO 42001 Clause 9.2', 'Not started', 'In progress');
    assert.deepEqual(keys(L.unloggedFieldChanges([r], [entry('ISO 42001 Clause 9.1')], {})), ['iso42001 Clause 9.2 Status']);
  });
  test('a line too far from the save, or for another kind of change, does not cover it', () => {
    const r = rec('iso42001 Clause 9.2', 'ISO 42001 Clause 9.2', 'Not started', 'In progress');
    assert.equal(L.unloggedFieldChanges([r], [entry('ISO 42001 Clause 9.2', 'Clause status changed', 5)].map((e) => Object.assign(e, { entryDateTime: '2026-12-25T05:30:00.000Z' })), {}).length, 1);
    assert.equal(L.unloggedFieldChanges([r], [entry('ISO 42001 Clause 9.2', 'Evidence link changed')], {}).length, 1);
  });
  test('a record with no auditKey (older caller) and ISO 27001 clauses and controls work as before', () => {
    const r27001 = rec('Clause 9.2', undefined, 'Not started', 'In progress');
    assert.deepEqual(L.unloggedFieldChanges([r27001], [entry('Clause 9.2')], {}), []);
    assert.equal(L.unloggedFieldChanges([r27001], [], {}).length, 1);
    const ctl = { key: 'iso27001|A.5.3', kind: 'Control', title: 'SoD', versions: [{ at: at(1), fields: { Status: 'Not started' } }, { at: at(5), fields: { Status: 'Implemented' } }] };
    assert.deepEqual(L.unloggedFieldChanges([ctl], [entry('iso27001|A.5.3')], {}), []);
    assert.equal(L.unloggedFieldChanges([ctl], [], {}).length, 1);
    const noKey = rec('iso42001 Clause 9.2', undefined, 'Not started', 'In progress');
    assert.equal(L.unloggedFieldChanges([noKey], [entry('ISO 42001 Clause 9.2')], {}).length, 1, 'without the framework name it cannot match, as before');
  });
});

describe('the audit line for actions created from an approved finding', () => {
  test('names each action and the risk it is linked to', () => {
    assert.equal(L.actionsCreatedText(['ACT-012', 'ACT-013', 'ACT-014'], 'R-005'), 'Open — 3 action(s) created: ACT-012, ACT-013, ACT-014, linked to R-005');
    assert.equal(L.actionsCreatedText(['ACT-001'], 'R-001'), 'Open — 1 action(s) created: ACT-001, linked to R-001');
    assert.equal(L.actionsCreatedText([], 'R-001'), 'Open — 0 action(s) created');
  });
  test('only the audit text changed: both approval paths still save the actions exactly as before', () => {
    const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
    assert.equal((app.match(/window\.CheckpointLib\.actionsCreatedText\(actIds, rid\)/g) || []).length, 2);
    assert.match(app, /await Store\.addAction\(\{ id: actIds\[i\], title: a\.t, risk: rid, control: a\.control, pr: a\.pr, owner: owner, due: daysFrom\(a\.days\), status: 'Open', src: src \}\);/);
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

describe('in the app: SharePoint version history carries the audit spelling', { skip: skipReason || false }, () => {
  test('rowVersions gives each ISO 42001 clause the framework name the audit log uses', async () => {
    const t = await openTwoWindows(browser, srv.baseUrl);
    const clause = (fw, code, f) => Object.assign({ Title: code, Code: code, Framework: fw, Applicable: true, Status: 'Not started', Owner: '', EvidenceUrl: '' }, f || {});
    t.seed('Clauses', [clause('iso42001', '9.2'), clause('iso27701', '9.2'), clause('iso27001', '9.2')]);
    t.edit('Clauses', { Code: '9.2', Framework: 'iso42001' }, { Status: 'In progress' });
    await t.load(t.a);
    const out = await t.a.evaluate(async () => {
      const res = await window.SpStore.rowVersions();
      const name = (fw) => ((window.FRAMEWORKS || {})[fw] || {}).name || fw;
      const rows = res.records.filter((r) => r.kind === 'Clause').map((r) => r.key + ' => ' + r.auditKey);
      return { rows, n42001: name('iso42001') };
    });
    assert.ok(out.rows.includes('Clause 9.2 => Clause 9.2'), 'ISO 27001 unchanged: ' + JSON.stringify(out.rows));
    assert.ok(out.rows.includes('iso42001 Clause 9.2 => ' + out.n42001 + ' Clause 9.2'), JSON.stringify(out));
    assert.ok(out.rows.some((x) => /^iso27701 Clause 9\.2 => .+ Clause 9\.2$/.test(x)));
    await t.close();
  });
});
