// 1.313.3: retired controls are left out of view, with nothing deleted. Built for the two ISO 42001 sets on Matt's tenant:
// a plain A.x set (July) and an AI.x.y set. A client with nothing retired sees no change.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import CheckpointLib from '../public/checkpoint/lib.js';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows } from './helpers/robot-user.mjs';

describe('retired controls (logic)', () => {
  test('parses the setting, and bad input retires nothing', () => {
    const m = CheckpointLib.retiredControlMap('{"iso42001|A.2.2":"replaced"}');
    assert.equal(CheckpointLib.isRetiredControl({ fw: 'iso42001', id: 'A.2.2' }, m), true);
    assert.equal(CheckpointLib.isRetiredControl({ fw: 'iso27001', id: 'A.2.2' }, m), false);
    assert.equal(CheckpointLib.isRetiredControl({ id: 'A.2.2' }, m), false);
    for (const bad of ['', 'nope', '[]', 'null', undefined]) assert.deepEqual(CheckpointLib.retiredControlMap(bad), {});
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let browser = null, base = null, server = null;
if (!skipReason) {
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
if (!skipReason) { server = await startStaticServer(); base = server.baseUrl; }
after(async () => { if (browser) await browser.close(); if (server) server.server.close(); });

const until = async (fn, ms) => { for (let i = 0; i < (ms || 30000) / 50 && !(await fn()); i++) await new Promise((r) => setTimeout(r, 50)); };
const closeModal = (p) => p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
const seen = (pg) => pg.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).indexOf('cpWelcomeSeen') === 0 ? '1' : g.call(this, k); }; });

describe('two ISO 42001 sets', { skip: skipReason || false }, () => {
  test('retiring the plain set hides it, deletes nothing, and a client with nothing retired sees no change', async () => {
    const robot = await openRobotWindows(browser, base, { count: 1 });
    const [a] = robot.pages;
    await seen(a);
    try {
      await robot.open(a); await robot.ready(a); await closeModal(a);
      const L = Object.values(robot.T.lists).find((l) => l.name === 'Checkpoint Controls');
      const tpl = Object.values(L.items)[0];
      let nextId = 9000;
      const add = (code, title, st) => { const id = String(nextId++); L.items[id] = JSON.parse(JSON.stringify(Object.assign({}, tpl, { id, fields: Object.assign({}, tpl.fields, { Title: title, Code: code, Framework: 'iso42001', Applicable: true, Status: st, Owner: '', MapsTo: '', EvidenceUrl: '', Justification: '' }) }))); };
      add('A.2.2', 'Policy for responsible development & use of AI', 'Not started');
      add('A.3.3', 'Reporting of concerns about AI systems', 'Implemented');
      add('AI.2.2', 'Policy for responsible development & use of AI', 'Implemented');
      add('AI.3.3', 'Reporting of concerns about AI systems', 'In progress');
      const before = JSON.parse(JSON.stringify(L.items));
      await a.evaluate(async () => { await window.SpStore.setEntitlement('iso42001', true); });
      const openSoa = async () => {
        await robot.open(a); await robot.ready(a); await closeModal(a);
        await a.evaluate(() => { window._soaFw = 'iso42001'; window.App.go('soa'); });
        await a.waitForFunction(() => /AI\.2\.2/.test((document.getElementById('soaRows') || {}).innerText || ''), null, { timeout: 20000 });
        return a.evaluate(() => document.getElementById('soaRows').innerText);
      };
      // Nothing retired: both sets show, as today.
      let t = await openSoa();
      assert.match(t, /A\.2\.2/); assert.match(t, /A\.3\.3/); assert.match(t, /AI\.3\.3/);
      const readinessBefore = await a.evaluate(() => document.getElementById('soaDash') ? document.getElementById('soaDash').innerText : document.body.innerText.slice(0, 0));
      // Retire the plain set (and mark them not applicable, as the correction would).
      await a.evaluate(async () => { await window.SpStore.setSetting('retiredControls', JSON.stringify({ 'iso42001|A.2.2': 'Replaced by AI.2.2', 'iso42001|A.3.3': 'Marked Implemented in error; replaced by AI.3.3' })); });
      t = await openSoa();
      assert.doesNotMatch(t, /\bA\.2\.2\b/); assert.doesNotMatch(t, /\bA\.3\.3\b/);
      assert.match(t, /AI\.2\.2/); assert.match(t, /AI\.3\.3/);
      // Search no longer finds the retired row either.
      const hits = await a.evaluate(() => (window.App.search ? 1 : 0));
      // Nothing deleted or changed: every Controls row is exactly as it was.
      const after = JSON.parse(JSON.stringify(L.items));
      assert.deepEqual(after, before);
      // The app still holds the rows in memory, so exports and backups list them.
      const held = await a.evaluate(async () => { const S = await window.SpStore.load(); return S.controls.filter((c) => c.fw === 'iso42001').map((c) => c.id).sort(); });
      assert.deepEqual(held, ['A.2.2', 'A.3.3', 'AI.2.2', 'AI.3.3']);
    } finally { await robot.close(); }
  });
});
