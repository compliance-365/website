/* 1.307.5: a client that holds only ISO 27001 must not see checks for Essential Eight or ISO 42001
   named as monitoring its controls (SoA reasons and the Controls export) or counted on Integrations. */
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows } from './helpers/robot-user.mjs';

const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
describe('checks for a framework the client does not hold', () => {
  test('the SoA reason index and the Integrations count skip them (source)', () => {
    assert.match(app, /function checkIdsByControl\(\) \{[\s\S]{0,400}def\.requiresModule && !\(S && S\.entitlements && S\.entitlements\[def\.requiresModule\]\)/);
    assert.match(app, /var checks = function \(prefix\) \{[^\n]*c\.requiresModule && !\(S\.entitlements/);
  });
  describe('on an ISO 27001-only tenant', () => {
    let srv, browser, robot, page;
    before(async () => {
      srv = await startStaticServer();
      browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined });
      robot = await openRobotWindows(browser, srv.baseUrl, { count: 1 });
      page = robot.pages[0];
      await robot.open(page); await robot.ready(page);
      await page.evaluate(() => { for (const id of ['modalBox', 'modalOverlay']) { const e = document.getElementById(id); if (e) e.classList.remove('open'); } });
    });
    after(async () => { await browser.close(); srv.server.close(); });
    test('only ISO 27001 is held', async () => {
      const ent = await page.evaluate(async () => (await window.SpStore.load()).entitlements);
      assert.equal(ent.iso27001, true); assert.equal(!!ent.essential8, false); assert.equal(!!ent.iso42001, false);
    });
    test('the Controls export never names an Essential Eight or ISO 42001 check', async () => {
      const dl = page.waitForEvent('download', { timeout: 15000 });
      await page.evaluate(() => { window.App.exportCsv('controls'); });
      const csv = readFileSync(await (await dl).path(), 'utf8');
      assert.ok(/A\.8\.2,/.test(csv), 'export has the ISO 27001 rows');
      assert.ok(!/Administrator accounts have no mailbox licence|No administrator account unused for 45 days|AI apps in use are recorded|AI systems have current impact|AI suppliers have a current|AI incidents are closed/.test(csv));
    });
    test('Integrations counts only the checks this client can run', async () => {
      const r = await page.evaluate(() => {
        const defs = window.CHECK_DEFS.filter((c) => !/^(aws|gh|az)-/.test(c.id));
        const gated = defs.filter((c) => c.requiresModule).length;
        window.App.go('integrations');
        return { total: defs.length, gated, text: document.getElementById('v-integrations').innerText };
      });
      assert.ok(r.gated >= 6, 'six module-only checks exist');
      const n = Number((r.text.match(/(\d+) checks ·/) || [])[1]);
      assert.equal(n, r.total - r.gated);
    });
  });
});
