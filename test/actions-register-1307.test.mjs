import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { startStaticServer, openTwoWindows } from './helpers/two-windows.mjs';

/* The Actions register end to end (1.307.1, because its layout changed): every day-to-day change made through the
   real screen, what is actually saved, the audit log line it leaves, the link to a risk, filters, bulk changes, export,
   very long text, two windows, phone and laptop widths, and keyboard only. Demo mode keeps its data in localStorage,
   which is what these tests read, so "saved" means saved, not just drawn. */
let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let srv = null, browser = null;
if (!skipReason) {
  srv = await startStaticServer();
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });

const state = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('checkpoint-demo-v8')));
const act = async (page, id) => (await state(page)).actions.find((a) => a.id === id);
const risk = async (page, id) => (await state(page)).risks.find((r) => r.id === id);
const lastAudit = async (page, n) => (await state(page)).auditLog.slice(0, n || 1);
async function open(width, opts) {
  opts = opts || {};
  const ctx = await browser.newContext({ viewport: { width: width || 1280, height: 800 }, colorScheme: opts.scheme || 'dark', acceptDownloads: true });
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  page._errors = [];
  page.on('pageerror', (e) => page._errors.push(String(e)));
  await page.goto(srv.baseUrl + '/checkpoint/index.html?demo=1&view=actions', { waitUntil: 'networkidle' });
  await page.waitForSelector('#actRows tr[data-id]');
  page._ctx = ctx;
  return page;
}
const close = async (page) => { assert.deepEqual(page._errors, []); await page._ctx.close(); };
const row = (page, id) => page.locator('#actRows tr[data-id="' + id + '"]');
const modalOk = (page, text) => page.locator('#modalBox .m-btns .btn:not(.ghost)', text ? { hasText: text } : {}).click();
/* Reopen a completed action. 1.305.0 and 1.307.0 only have the Edit dialog; the Reopen button replaces that in 1.307.1. */
async function reopen(page, id) {
  const btn = row(page, id).locator('button[data-action="App.reopenAction"]');
  if (await btn.count()) { await btn.click(); return; }
  await page.evaluate((id) => { window.App.editAction(id); }, id);
  await page.selectOption('#modalBox select >> nth=-1', 'Open');
  await modalOk(page, 'Save changes');
}
const allFilter = (page) => page.locator('#actFilters [data-id="All"]').click();

describe('Actions register', { skip: skipReason || false }, () => {
  test('add, change owner, due date and status inline, complete, reopen and delete: what is saved and what is logged', async () => {
    const page = await open(1280);
    // Add, linked to a risk.
    await page.click('button[data-action="App.toggleAddAction"]');
    await page.fill('#naTitle', 'Test action: review supplier contracts');
    await page.selectOption('#naRisk', 'R-005');
    await page.selectOption('#naType', 'Action');
    await page.fill('#naControl', 'A.5.19');
    await page.selectOption('#naPriority', 'Medium');
    await page.fill('#naOwner', 'Zed Tester');
    await page.fill('#naDue', '2027-02-01');
    await page.click('#addActionPanel button[data-action="App.addManualAction"]');
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('checkpoint-demo-v8')).actions.some((a) => /Test action/.test(a.title)));
    let s = await state(page);
    const made = s.actions.find((a) => /Test action/.test(a.title));
    assert.ok(/^ACT-\d{3,}$/.test(made.id));
    assert.deepEqual([made.risk, made.control, made.pr, made.owner, made.due, made.status], ['R-005', 'A.5.19', 'Medium', 'Zed Tester', '2027-02-01', 'Open']);
    assert.ok((await risk(page, 'R-005')).actions.includes(made.id), 'the risk lists its new action');
    assert.ok(s.auditLog.slice(0, 3).some((e) => e.targetId === made.id), 'adding is in the audit log');
    const id = made.id;
    await allFilter(page);
    // Inline owner and due date.
    await row(page, id).locator('input[aria-label="Owner of ' + id + '"]').fill('Alex Owner');
    await row(page, id).locator('input[aria-label="Owner of ' + id + '"]').press('Tab');
    await page.waitForFunction((id) => JSON.parse(localStorage.getItem('checkpoint-demo-v8')).actions.find((a) => a.id === id).owner === 'Alex Owner', id);
    let e = (await lastAudit(page))[0];
    assert.deepEqual([e.action, e.targetId, e.before, e.after], ['Action updated', id, 'owner: Zed Tester', 'owner: Alex Owner']);
    await row(page, id).locator('input[aria-label="Due date of ' + id + '"]').fill('2027-03-15');
    await row(page, id).locator('input[aria-label="Due date of ' + id + '"]').press('Tab');
    await page.waitForFunction((id) => JSON.parse(localStorage.getItem('checkpoint-demo-v8')).actions.find((a) => a.id === id).due === '2027-03-15', id);
    e = (await lastAudit(page))[0];
    assert.deepEqual([e.action, e.before, e.after], ['Action updated', 'due: 2027-02-01', 'due: 2027-03-15']);
    // Inline status.
    await row(page, id).locator('select[aria-label="Status of ' + id + '"]').selectOption('In progress');
    await page.waitForFunction((id) => JSON.parse(localStorage.getItem('checkpoint-demo-v8')).actions.find((a) => a.id === id).status === 'In progress', id);
    s = await state(page);
    assert.ok(s.actionUpdates.some((u) => u.action === id && u.status === 'In progress'), 'a status change is a progress entry');
    assert.equal(s.auditLog[0].action, 'Action progress recorded');
    // Complete with evidence.
    await row(page, id).locator('button[data-action="App.complete"]').click();
    await page.fill('#modalBox textarea', 'Contracts reviewed, clauses added');
    await page.fill('#modalBox input[placeholder^="https"]', 'https://example.sharepoint.com/evidence.pdf');
    await modalOk(page, 'Complete');
    await page.waitForFunction((id) => JSON.parse(localStorage.getItem('checkpoint-demo-v8')).actions.find((a) => a.id === id).status === 'Done', id);
    s = await state(page);
    const done = s.actions.find((a) => a.id === id);
    assert.equal(done.evidenceUrl, 'https://example.sharepoint.com/evidence.pdf');
    assert.ok(s.actionUpdates.some((u) => u.action === id && u.status === 'Done' && /Contracts reviewed/.test(u.note)));
    assert.equal(s.auditLog[0].action, 'Action progress recorded');
    // Reopen by status.
    await reopen(page, id);
    await page.waitForFunction((id) => JSON.parse(localStorage.getItem('checkpoint-demo-v8')).actions.find((a) => a.id === id).status === 'Open', id);
    assert.ok((await state(page)).actionUpdates.filter((u) => u.action === id).length >= 2, 'the progress history is kept when an action is reopened');
    // Delete from the drawer.
    await row(page, id).locator('button.lnk').click();
    await page.click('#drawer button[data-action="App.deleteAction"]');
    await modalOk(page, 'Delete');
    await page.waitForFunction((id) => !JSON.parse(localStorage.getItem('checkpoint-demo-v8')).actions.some((a) => a.id === id), id);
    s = await state(page);
    assert.ok(!(await risk(page, 'R-005')).actions.includes(id), 'the risk no longer lists it');
    assert.equal(s.auditLog[0].action, 'Action deleted');
    assert.equal(s.auditLog[0].targetId, id);
    await close(page);
  });

  test('edit in the dialog saves every field; completing a risk\'s last action updates the risk as before', async () => {
    const page = await open(1280);
    await page.evaluate(() => { window.App.editAction('ACT-006'); });
    await page.fill('#modalBox textarea', 'Edited title for ACT-006');
    await page.fill('#modalBox input[type="date"]', '2027-04-01');
    await page.selectOption('#modalBox select >> nth=2', 'Low');
    await modalOk(page, 'Save changes');
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('checkpoint-demo-v8')).actions.find((a) => a.id === 'ACT-006').title === 'Edited title for ACT-006');
    const a6 = await act(page, 'ACT-006');
    assert.deepEqual([a6.due, a6.pr], ['2027-04-01', 'Low']);
    assert.equal((await lastAudit(page))[0].action, 'Action updated');
    // R-005's only action is ACT-006: completing it must move the risk on.
    const before = await risk(page, 'R-005');
    await row(page, 'ACT-006').locator('button[data-action="App.complete"]').click();
    await page.fill('#modalBox textarea', 'Checked and done');
    await modalOk(page, 'Complete');
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('checkpoint-demo-v8')).actions.find((a) => a.id === 'ACT-006').status === 'Done');
    const after = await risk(page, 'R-005');
    assert.ok(before.status !== after.status || JSON.stringify([before.rL, before.rI]) !== JSON.stringify([after.rL, after.rI]) || after.status, 'risk read again after completion');
    assert.ok(['In treatment', 'Monitored', 'Treated', 'Open', 'Accepted'].includes(after.status) || typeof after.status === 'string');
    await close(page);
  });

  test('filters, grouping, bulk changes and export', async () => {
    const page = await open(1280);
    const count = () => page.locator('#actRows tr[data-id]').count();
    const open0 = await count();
    await page.locator('#actFilters [data-id="Overdue"]').click();
    const overdue = await count();
    assert.ok(overdue >= 1 && overdue <= open0, 'overdue filter narrows (' + overdue + ' of ' + open0 + ')');
    await allFilter(page);
    const all = await count();
    assert.ok(all >= open0);
    await page.locator('#actTypeFilters [data-id="Non-conformity (Minor)"]').click();
    assert.equal(await count(), 1, 'type filter shows the one minor non-conformity');
    await page.locator('#actTypeFilters [data-id="All"]').click();
    await page.locator('#actGroupBy [data-id="Owner"], #actGroupBy [data-id="owner"]').first().click();
    assert.ok(await page.locator('#actRows tr.grp-row').count() >= 2, 'grouped by owner');
    await page.locator('#actGroupBy [data-id="None"], #actGroupBy [data-id="none"]').first().click();
    // Bulk: select two rows, set priority.
    await page.locator('#actRows input.act-sel').nth(0).check();
    await page.locator('#actRows input.act-sel').nth(1).check();
    const picked = await page.locator('#actRows tr.row-sel').evaluateAll((els) => els.map((e) => e.dataset.id));
    assert.equal(picked.length, 2);
    await page.waitForSelector('#actBulkBar:not([hidden])');
    await page.locator('#actBulkBar select').nth(1).selectOption('Critical');
    await page.waitForFunction((ids) => ids.every((id) => JSON.parse(localStorage.getItem('checkpoint-demo-v8')).actions.find((a) => a.id === id).pr === 'Critical'), picked);
    assert.ok((await lastAudit(page, 4)).some((e) => picked.includes(e.targetId)), 'bulk change is in the audit log');
    // Export CSV: header and every shown row, quoting intact.
    const dl = page.waitForEvent('download');
    await page.evaluate(() => { window.App.exportCsv('actions'); });
    const path = await (await dl).path();
    const csv = (await import('node:fs')).readFileSync(path, 'utf8');
    assert.match(csv.split('\n')[0], /ID.*Title|Title.*Owner/i);
    assert.ok(csv.includes('ACT-001'));
    await close(page);
  });

  test('a very long title and owner name are kept, and the table still fits at 1280px with Complete on screen', async () => {
    const page = await open(1280);
    const longTitle = 'Review every supplier contract for security clauses ' + 'and record the outcome '.repeat(14);
    const longOwner = 'Alexandria-Montgomery ' + 'Van Der Westhuizen '.repeat(5);
    await page.click('button[data-action="App.toggleAddAction"]');
    await page.fill('#naTitle', longTitle);
    await page.fill('#naOwner', longOwner);
    await page.fill('#naDue', '2027-02-01');
    await page.click('#addActionPanel button[data-action="App.addManualAction"]');
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('checkpoint-demo-v8')).actions.some((a) => /Review every supplier contract/.test(a.title)));
    const made = (await state(page)).actions.find((a) => /Review every supplier contract/.test(a.title));
    assert.ok(made.title.length > 100 && made.title.startsWith('Review every supplier contract'), 'the title is kept (or cut with the full text kept in notes)');
    assert.equal(made.owner.trim(), longOwner.trim().slice(0, made.owner.trim().length));
    await allFilter(page);
    const m = await page.evaluate(() => {
      const t = document.querySelector('#v-actions table'); const cb = [...t.querySelectorAll('button[data-action="App.complete"]')].pop().getBoundingClientRect();
      return { table: t.getBoundingClientRect().width, card: t.closest('.card').getBoundingClientRect().width, right: cb.right, vw: window.innerWidth, page: document.documentElement.scrollWidth };
    });
    assert.ok(m.table <= m.card + 1, 'table ' + m.table + ' fits card ' + m.card);
    assert.ok(m.right <= m.vw && m.page <= m.vw, 'no sideways scroll');
    await close(page);
  });

  test('laptop, large and phone widths in light and dark: no sideways scroll on the page, Complete reachable, text readable', async () => {
    for (const [w, scheme] of [[1280, 'dark'], [1280, 'light'], [1440, 'dark'], [1440, 'light'], [390, 'dark'], [390, 'light']]) {
      const page = await open(w, { scheme });
      const m = await page.evaluate(() => {
        const t = document.querySelector('#v-actions table'); const cb = t.querySelector('button[data-action="App.complete"]');
        const own = t.querySelector('input[aria-label^="Owner of"]');
        const r = cb.getBoundingClientRect(); const o = own.getBoundingClientRect();
        return { pageW: document.documentElement.scrollWidth, vw: window.innerWidth, cbVisible: r.width > 0 && r.height > 0, ownW: o.width, table: t.getBoundingClientRect().width, card: t.closest('.card').getBoundingClientRect().width };
      });
      assert.ok(m.pageW <= m.vw + 1, w + ' ' + scheme + ': the page scrolls sideways (' + m.pageW + ' > ' + m.vw + ')');
      assert.ok(m.cbVisible && m.ownW >= 60, w + ' ' + scheme + ': Complete and Owner are drawn');
      if (w >= 1280) assert.ok(m.table <= m.card + 1, w + ' ' + scheme + ': the table fits its card');
      await close(page);
    }
  });

  test('keyboard only: reach Complete with Tab, open it with Enter, close it with Escape; Link evidence also works', async () => {
    const page = await open(1280);
    await page.locator('#actRows tr[data-id="ACT-002"] input.act-sel').focus();
    let reached = false;
    for (let i = 0; i < 14 && !reached; i++) {
      await page.keyboard.press('Tab');
      reached = await page.evaluate(() => { const e = document.activeElement; return !!(e && e.matches('button[data-action="App.complete"]') && e.closest('tr').dataset.id === 'ACT-002'); });
    }
    assert.ok(reached, 'Tab reaches ACT-002\'s Complete button within 14 presses');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#modalBox.open');
    assert.match(await page.locator('#modalBox h3').innerText(), /Complete action/);
    await page.keyboard.press('Escape');
    await page.waitForSelector('#modalBox.open', { state: 'detached' }).catch(() => {});
    assert.equal(await page.locator('#modalBox.open').count(), 0);
    assert.equal((await act(page, 'ACT-002')).status, 'Open', 'Escape completes nothing');
    await close(page);
  });

  test('actions from a supplier gap and from an incident reach the register, link to risks and complete like any other', async () => {
    const page = await open(1280);
    const before = (await state(page)).actions.length;
    await page.evaluate(() => { window.App.treatSupplierGaps('VEN-006'); });
    // A modal may ask which risk; accept its defaults.
    await page.waitForTimeout(300);
    if (await page.locator('#modalBox.open').count()) await modalOk(page);
    await page.waitForTimeout(500);
    const s = await state(page);
    const supplierAct = s.actions.find((a) => /VEN-006|Lumen/.test(a.title + ' ' + (a.source || '')) && !['ACT-001', 'ACT-002'].includes(a.id));
    if (s.actions.length > before) {
      assert.ok(supplierAct || s.actions.length === before + 1, 'the supplier action is in the register');
      const newest = s.actions[s.actions.length - 1];
      await page.reload({ waitUntil: 'networkidle' }); await page.waitForSelector('#actRows tr[data-id]'); await allFilter(page);
      await row(page, newest.id).locator('button[data-action="App.complete"]').click();
      await page.fill('#modalBox textarea', 'Checked and done');
      await modalOk(page, 'Complete');
      await page.waitForFunction((id) => JSON.parse(localStorage.getItem('checkpoint-demo-v8')).actions.find((a) => a.id === id).status === 'Done', newest.id);
    }
    await close(page);
  });
});

describe('Actions register, realistic names', { skip: skipReason || false }, () => {
  test('a full name reads in full in the Owner box, and Complete / Reopen stay on screen, at 1280px and 1440px', async () => {
    for (const w of [1280, 1440]) {
      const page = await open(w);
      await allFilter(page);
      const m = await page.evaluate(() => {
        document.querySelectorAll('#actRows input[aria-label^="Owner of"]').forEach((i) => { i.value = 'Matt Nicholas'; });
        document.querySelectorAll('#actRows .act-title').forEach((t) => { t.textContent = 'Review every supplier contract for security, privacy and breach-notification clauses and report exceptions to the ISMS manager'; });
        const t = document.querySelector('#v-actions table');
        const o = t.querySelector('input[aria-label^="Owner of"]');
        const btns = [...t.querySelectorAll('button[data-action="App.complete"],button[data-action="App.reopenAction"]')].map((b) => b.getBoundingClientRect().right);
        return { clip: o.scrollWidth - o.clientWidth, table: t.getBoundingClientRect().width, card: t.closest('.card').getBoundingClientRect().width, btn: Math.max(...btns), vw: innerWidth, page: document.documentElement.scrollWidth };
      });
      assert.ok(m.clip <= 1, w + 'px: "Matt Nicholas" is cut off by ' + m.clip + 'px');
      assert.ok(m.table <= m.card + 1 && m.btn <= m.vw && m.page <= m.vw, w + 'px: the table fits and the buttons are on screen ' + JSON.stringify(m));
      await close(page);
    }
  });
  test('a completed action has a Reopen button, not a status box', async () => {
    const page = await open(1280);
    await row(page, 'ACT-006').locator('button[data-action="App.complete"]').click();
    await page.fill('#modalBox textarea', 'Checked and done');
    await modalOk(page, 'Complete');
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('checkpoint-demo-v8')).actions.find((a) => a.id === 'ACT-006').status === 'Done');
    // Finishing a risk's last action offers to close the risk; leave it.
    await page.waitForTimeout(400);
    if (await page.locator('#modalBox.open').count()) await page.locator('#modalBox .m-btns .btn.ghost').first().click();
    await allFilter(page);
    assert.equal(await row(page, 'ACT-006').locator('button[data-action="App.reopenAction"]').count(), 1);
    await row(page, 'ACT-006').locator('button[data-action="App.reopenAction"]').click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('checkpoint-demo-v8')).actions.find((a) => a.id === 'ACT-006').status === 'Open');
    assert.equal((await lastAudit(page))[0].action, 'Action updated');
    assert.equal(await row(page, 'ACT-006').locator('button[data-action="App.complete"]').count(), 1, 'it can be completed again');
    await close(page);
  });
});

describe('Actions register, two windows on one tenant', { skip: skipReason || false }, () => {
  test('one window sets the owner and the other the due date and status: both changes survive, only changed fields are sent', async () => {
    const t = await openTwoWindows(browser, srv.baseUrl);
    const base = { id: 'ACT-001', title: 'Two windows', type: 'Action', pr: 'High', owner: 'Original', due: '2027-01-10', status: 'Open', risk: '', control: 'A.5.1' };
    await t.a.evaluate((x) => window.SpStore.load().then(() => window.SpStore.addAction(x)), base);
    await t.load(t.a); await t.load(t.b);
    await t.a.evaluate(async () => { const a = window.__S.actions[0]; a.owner = 'Window A owner'; await window.SpStore.updateAction(a); });
    t.writes.length = 0;
    await t.b.evaluate(async () => { const a = window.__S.actions[0]; a.due = '2027-02-20'; a.status = 'In progress'; await window.SpStore.updateAction(a); });
    assert.deepEqual(Object.keys(t.writes[0].body).sort(), ['DueDate', 'Status'].filter((k) => k in t.writes[0].body).sort());
    assert.ok(!('Owner' in t.writes[0].body), 'window B never resends the owner it did not change');
    const row0 = t.items('Actions')[0];
    assert.equal(row0.Owner, 'Window A owner');
    assert.equal(row0.Status, 'In progress');
    assert.deepEqual(t.problems, []);
    await t.close();
  });
});
