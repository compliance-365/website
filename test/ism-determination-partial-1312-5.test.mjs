// 1.312.5: recording who determined the ISM controls is all or nothing. Before, the three
// values were saved one after another; if the second or third save failed, the first was
// kept, this window believed all three were changed, and the message said "Nothing was
// changed". Live 1.281.1 behaves the old way.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows } from './helpers/robot-user.mjs';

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
const KEYS = ['ismDeterminedBy', 'ismDeterminedDate', 'ismDeterminationBasis'];
const saved = (robot) => { const o = {}; robot.items('Settings').forEach((f) => { if (KEYS.includes(f.SettingKey)) o[f.SettingKey] = f.SettingValue; }); return o; };

async function fill(a, by, date, basis) {
  await a.evaluate(() => { window.App.recordIsmDetermination(); });
  await a.locator('#modalBox.open').waitFor();
  await a.fill('#modalBox input[type=text]', by); await a.fill('#modalBox input[type=date]', date); await a.fill('#modalBox textarea', basis);
  await a.locator('#modalBox .m-btns .btn:not(.ghost)').click();
}

describe('ISM determination saves all three values or none', { skip: skipReason || false }, () => {
  for (const failAt of [2, 3]) {
    test('the save number ' + failAt + ' fails: nothing is kept, the window shows what is saved, and it can be saved again', async () => {
      const robot = await openRobotWindows(browser, base, { count: 1 });
      const [a] = robot.pages;
      await seen(a);
      try {
        await robot.open(a); await robot.ready(a); await closeModal(a);
        // A first, good record.
        await a.evaluate(async () => { const SP = window.SpStore; await SP.setSetting('ismDeterminedBy', 'Old Person, CISO'); await SP.setSetting('ismDeterminedDate', '2026-11-01'); await SP.setSetting('ismDeterminationBasis', 'Old basis'); });
        await until(() => Object.keys(saved(robot)).length === 3);
        assert.equal(saved(robot).ismDeterminedBy, 'Old Person, CISO');
        // Now the failAt-th write of a setting fails, and stays failing until switched off.
        await a.evaluate((failAt) => {
          const real = window.Graph.g; window.__fail = true;
          const bad = failAt === 2 ? '2026-12-20' : 'New basis'; // the value whose save is refused; putting the old values back works
          window.Graph.g = (url, o) => {
            const m = o && String(o.method).toUpperCase(), b = (o && o.body) || {};
            if (window.__fail && m === 'PATCH' && b.SettingValue === bad) { const e = new Error('Graph 500'); e.status = 500; return Promise.reject(e); }
            return real(url, o);
          };
        }, failAt);
        await fill(a, 'New Person, CEO', '2026-12-20', 'New basis');
        await until(async () => /Could not save|Nothing was changed/i.test((await a.locator('.toast, #toast').allInnerTexts()).join(' ')));
        await new Promise((r) => setTimeout(r, 400));
        // SharePoint still holds the whole old record, not a mix.
        assert.deepEqual(saved(robot), { ismDeterminedBy: 'Old Person, CISO', ismDeterminedDate: '2026-11-01', ismDeterminationBasis: 'Old basis' });
        // This window agrees with it.
        await a.evaluate(() => { window.App.recordIsmDetermination(); });
        await a.locator('#modalBox.open').waitFor();
        const inWindow = await a.evaluate(() => [document.querySelector('#modalBox input[type=text]').value, document.querySelector('#modalBox input[type=date]').value, document.querySelector('#modalBox textarea').value]);
        assert.deepEqual(inWindow, ['Old Person, CISO', '2026-11-01', 'Old basis'], 'the box reopens with what is really saved');
        await closeModal(a);
        // And it saves cleanly once SharePoint works again.
        await a.evaluate(() => { window.__fail = false; });
        await fill(a, 'New Person, CEO', '2026-12-20', 'New basis');
        await until(() => { const v = saved(robot); return v.ismDeterminedBy === 'New Person, CEO' && v.ismDeterminedDate === '2026-12-20' && v.ismDeterminationBasis === 'New basis'; });
        assert.deepEqual(saved(robot), { ismDeterminedBy: 'New Person, CEO', ismDeterminedDate: '2026-12-20', ismDeterminationBasis: 'New basis' });
      } finally { await robot.close(); }
    });
  }
});
