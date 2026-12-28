// Checkpoint 1.312.2: a management review that agrees two actions while another window has taken the
// first planned number. Before, the second action was never created (found 28 Dec 2026).
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { openRobotWindows } from './helpers/robot-user.mjs';

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
let srv = null, browser = null, url = '';
if (!skipReason) {
  const root = resolve(new URL('../public', import.meta.url).pathname);
  srv = createServer(async (req, res) => {
    const fp = resolve(root, '.' + decodeURIComponent(req.url.split('?')[0]));
    if (!fp.startsWith(root + sep)) { res.writeHead(403); res.end(); return; }
    const st = await stat(fp).catch(() => null);
    if (!st || !st.isFile()) { res.writeHead(404); res.end(); return; }
    let body = await readFile(fp);
    /* Test-only: expose the one function under test. */
    if (fp.endsWith('/checkpoint/app.js')) body = Buffer.from(String(body).replace('  function orgProfileValue(key) {', '  window.__mr = { fin: function (r, p) { return mrFinishActions(r, p); } };\n  function orgProfileValue(key) {'));
    res.writeHead(200, { 'Content-Type': MIME[extname(fp)] || 'application/octet-stream' }); res.end(body);
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  url = 'http://127.0.0.1:' + srv.address().port;
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });

describe('management review actions when a number is taken', { skip: skipReason || false }, () => {
  test('both agreed actions are created, none is left out, and the review lists both', async () => {
    const R = await openRobotWindows(browser, url, { count: 2 });
    const [a, b] = R.pages;
    await R.open(a); await R.ready(a);
    await a.evaluate(async () => { const D = await window.__demoStore.load(); const x = JSON.parse(JSON.stringify(D.actions[0])); delete x._sp; x.id = 'ACT-001'; await window.SpStore.addAction(x); });
    await R.open(b); await R.ready(b);
    /* Window A has not seen what window B saves next. */
    await b.evaluate(async () => { await window.SpStore.addAction({ id: 'ACT-002', title: 'Added by another person', risk: '', control: '', pr: 'High', owner: 'Cem', due: '2027-02-01', status: 'Open', src: 'Manual' }); });
    const out = await a.evaluate(async () => {
      const planned = [{ id: 'ACT-002', title: 'Plan one', owner: '', due: '2027-02-10' }, { id: 'ACT-003', title: 'Plan two', owner: '', due: '2027-02-11' }];
      const r = { id: 'MR-9', record: JSON.stringify({ actionIds: ['ACT-002', 'ACT-003'] }), decisions: '' };
      const missing = await window.__mr.fin(r, planned);
      return { missing, ids: JSON.parse(r.record).actionIds };
    });
    const mine = R.items('Actions').filter((f) => f.Source === 'Management review MR-9');
    assert.deepEqual(mine.map((f) => f.Title).sort(), ['Plan one', 'Plan two'], 'both actions exist in the register');
    assert.equal(new Set(mine.map((f) => f.RefId)).size, 2, 'with different numbers');
    assert.equal(out.missing, 0);
    assert.deepEqual(out.ids.slice().sort(), mine.map((f) => f.RefId).sort(), 'the review lists exactly the actions that exist');
    assert.equal(R.items('Actions').filter((f) => f.RefId === 'ACT-002').length, 1, "the other person's action is untouched");
    await R.close();
  });
});
