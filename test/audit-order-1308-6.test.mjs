// Checkpoint 1.308.6: the audit log says what was saved, in the places
// that save a risk or an action and then more records before logging.
//
// For each place, the relevant save is made to fail on the fake tenant and
// the log is compared with what SharePoint holds: the log must not miss
// something that saved, and must not claim something that did not.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { startStaticServer } from './helpers/two-windows.mjs';
import { openRobotWindows, seedFromDemo } from './helpers/robot-user.mjs';

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let srv = null, browser = null;
if (!skipReason) {
  srv = await startStaticServer();
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (srv) srv.server.close(); });

const until = async (fn, ms) => { for (let i = 0; i < (ms || 8000) / 50 && !fn(); i++) await new Promise((r) => setTimeout(r, 50)); };
const settle = (ms) => new Promise((r) => setTimeout(r, ms || 1500));

/* A window on a fake tenant with the demo's registers. `fail` is asked for
   every SharePoint write with how many writes of that kind came before
   (fail('POST', 'Actions', n)); returning true refuses it with a 412. The
   app's own S and TPL are exposed to the test. */
async function setup(fail, seed) {
  const robot = await openRobotWindows(browser, srv.baseUrl, { count: 1 });
  const p = robot.pages[0];
  await p.route(/checkpoint\/app\.js/, async (route) => {
    const resp = await route.fetch(); let body = await resp.text();
    body = body.replace('  function orgProfileValue(key) {', '  window.__S = function () { return S; }; window.__TPL = function () { return TPL; };\n  function orgProfileValue(key) {');
    await route.fulfill({ response: resp, body });
  });
  await robot.open(p); await robot.ready(p);
  if (seed !== false) { await seedFromDemo(p); await robot.open(p); await robot.ready(p); }
  await p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
  const T = robot.T, orig = T.route.bind(T), names = {}, seen = {};
  Object.entries(T.lists).forEach(([id, l]) => { names[id] = l.name.replace(/^Checkpoint /, ''); });
  T.route = (method, url, body) => {
    const m = /\/lists\/([^/]+)\/items/.exec(url);
    if (m && fail && method !== 'GET') {
      const k = method + ' ' + (names[m[1]] || '');
      const n = seen[k] = (seen[k] || 0) + 1;
      if (fail(method, names[m[1]] || '', n - 1)) { const e = new Error('refused for the test'); e.status = 412; throw e; }
    }
    return orig(method, url, body);
  };
  return { robot, p };
}
const auditFor = (robot, re, target) => robot.items('AuditLog').filter((e) => re.test(e.Action || '') && (!target || e.TargetId === target));
const clickConfirm = (p, re) => p.evaluate((src) => { const b = Array.from(document.querySelectorAll('#modalBox button')).find((x) => !x.classList.contains('ghost') && new RegExp(src, 'i').test(x.textContent)); if (b) b.click(); return !!b; }, re || '.');
async function withConfirm(p, startSrc, re) {
  await p.evaluate((src) => { window.__h = (new Function('return ' + src))()(); }, startSrc);
  await p.waitForFunction(() => document.querySelectorAll('#modalBox button').length > 0, null, { timeout: 10000 });
  await clickConfirm(p, re);
  await Promise.race([p.evaluate(() => window.__h), new Promise((r) => setTimeout(r, 20000))]);
}

describe('single finding approved as its own risk (approveProposedTemplate)', { skip: skipReason || false, timeout: 120000 }, () => {
  const TPLSRC = `(() => { const T = window.__TPL(); T['zz-own'] = { ctx: false, risk: { title: 'ZZ own risk', cat: 'Test', L: 3, I: 3, controls: ['A.5.1'], cia: ['C'] }, actions: [{ t: 'ZZ first', control: 'A.5.1', pr: 'High', days: 10 }, { t: 'ZZ second', control: 'A.5.1', pr: 'High', days: 20 }, { t: 'ZZ third', control: 'A.5.1', pr: 'High', days: 30 }] }; window.__S().proposed = ['zz-own']; return window.App.approve('zz-own'); })`;
  test('everything saves: one line naming all three actions', async () => {
    const { robot, p } = await setup(null);
    await p.evaluate((src) => { window.__h = (new Function('return ' + src))()(); }, TPLSRC);
    await settle(3000);
    const lines = auditFor(robot, /Risk approved from scan finding/);
    assert.equal(lines.length, 1);
    assert.equal(robot.items('Actions').filter((f) => /^ZZ /.test(f.Title)).length, 3);
    await robot.close();
  });
  test('the second action save fails: the risk and first action are saved, so one line says exactly that', async () => {
    const { robot, p } = await setup((m, list, n) => list === 'Actions' && m === 'POST' && n === 1);
    await p.evaluate((src) => { window.__h = (new Function('return ' + src))()(); }, TPLSRC);
    await settle(3500);
    const risk = robot.items('Risks').find((f) => f.Title === 'ZZ own risk');
    const acts = robot.items('Actions').filter((f) => /^ZZ /.test(f.Title));
    assert.ok(risk, 'the risk is saved');
    assert.equal(acts.length, 1, 'only the first action is saved');
    const lines = auditFor(robot, /Risk approved from scan finding/, risk.RefId);
    assert.equal(lines.length, 1, 'the saved risk is in the log, once');
    assert.ok(String(lines[0].After).includes(acts[0].RefId), 'it names the action that saved: ' + lines[0].After);
    const unsaved = ['ACT-0']; void unsaved;
    assert.ok(!/ZZ second|ZZ third/.test(lines[0].After));
    const claimed = (String(lines[0].After).match(/ACT-\d+/g) || []);
    assert.deepEqual(claimed.sort(), acts.map((a) => a.RefId).sort(), 'it names only actions that exist');
    await robot.close();
  });
});

describe('the group approval writes its line before the actions save', { skip: skipReason || false, timeout: 120000 }, () => {
  const GRP = `(() => { const T = window.__TPL(); const S = window.__S(); const L = window.CheckpointLib;
    const k = Object.keys(T).find((x) => { const g = L.groupProposals([x], T, [], () => null)[0]; return g && g.biz && g.actions.length >= 3; });
    S.proposed = [k]; const g = L.groupProposals([k], T, S.risks, () => null)[0]; window.__gkey = g.key; return window.App.approve(g.key); })`;
  test('an action save fails: the line names only the actions that saved', async () => {
    const { robot, p } = await setup((m, list, n) => list === 'Actions' && m === 'POST' && n === 1, false);
    await p.evaluate((src) => { window.__h = (new Function('return ' + src))()(); }, GRP);
    await settle(3500);
    const acts = robot.items('Actions');
    const lines = auditFor(robot, /Business risk approved from findings|Findings added to business risk/);
    assert.equal(acts.length, 1, 'one action saved, the second refused');
    assert.equal(lines.length, 1, 'the saved risk is logged once');
    const claimed = (String(lines[0].After).match(/ACT-\d+/g) || []);
    assert.deepEqual(claimed, acts.map((a) => a.RefId), 'the line names only the action that exists: ' + lines[0].After);
    await robot.close();
  });
});

describe('the manual risk form', { skip: skipReason || false, timeout: 120000 }, () => {
  const FORM = `(() => { window.App.go('risks'); window.App.toggleAddRisk(); const v = (id, x) => { const e = document.getElementById(id); if (e) e.value = x; };
    v('nrTitle', 'ZZ manual risk'); v('nrCategory', 'Test'); v('nrOwner', 'Ekin'); v('nrLikelihood', '3'); v('nrImpact', '3'); v('nrTreatment', 'Treat');
    { const c = document.getElementById('nrCiaC'); if (c) c.checked = true; } v('nrActions', 'ZZ do one\\nZZ do two\\nZZ do three'); return window.App.addManualRisk(); })`;
  test('everything saves: logged once', async () => {
    const { robot, p } = await setup(null);
    await p.evaluate((src) => { window.__h = (new Function('return ' + src))()(); }, FORM);
    await settle(3000);
    assert.equal(auditFor(robot, /Risk added manually/).length, 1);
    assert.equal(robot.items('Actions').filter((f) => /^ZZ do/.test(f.Title)).length, 3);
    await robot.close();
  });
  test('the second treatment action fails: the risk and first action are saved, so the risk is logged', async () => {
    const { robot, p } = await setup((m, list, n) => list === 'Actions' && m === 'POST' && n === 1);
    await p.evaluate((src) => { window.__h = (new Function('return ' + src))()(); }, FORM);
    await settle(3500);
    const risk = robot.items('Risks').find((f) => f.Title === 'ZZ manual risk');
    assert.ok(risk, 'the risk is saved');
    assert.equal(robot.items('Actions').filter((f) => /^ZZ do/.test(f.Title)).length, 1);
    assert.equal(auditFor(robot, /Risk added manually/, risk.RefId).length, 1, 'logged once');
    await robot.close();
  });
});

describe('ASD Essentials: raise an action from a rating', { skip: skipReason || false, timeout: 120000 }, () => {
  const find = async (p) => { await p.evaluate(() => { const S = window.__S(); S.entitlements = Object.assign({}, S.entitlements, { asdessentials: true }); window.ASD_ESSENTIALS = window.ASD_ESSENTIALS || window.DEMO_ESSENTIALS; window.App.go('essentials'); }); await settle(1500); return p.evaluate(() => { const b = document.querySelector('[data-action="App.openEssentialsCell"]'); return b ? b.dataset.id : ''; }); };
  test('everything saves: logged once', async () => {
    const { robot, p } = await setup(null);
    const key = await find(p);
    assert.ok(key, 'the Essentials screen offers an action');
    await p.evaluate((k) => { window.__h = window.App.essRaiseAction(k); }, key);
    await settle(3000);
    const acts = robot.items('Actions').filter((f) => /^ASD Essentials/.test(f.Title));
    assert.equal(acts.length, 1);
    assert.equal(auditFor(robot, /Action raised/, acts[0].RefId).length, 1);
    await robot.close();
  });
  test('the ratings save after the action fails: the saved action is still logged', async () => {
    let posted = false;
    const { robot, p } = await setup((m, list) => { if (list === 'Actions' && m === 'POST') { posted = true; return false; } return posted && list === 'Settings'; });
    const key = await find(p);
    assert.ok(key);
    await p.evaluate((k) => { window.__h = window.App.essRaiseAction(k).catch(() => {}); }, key);
    await settle(3500);
    const acts = robot.items('Actions').filter((f) => /^ASD Essentials/.test(f.Title));
    assert.equal(acts.length, 1, 'the action is saved');
    assert.equal(auditFor(robot, /Action raised/, acts[0].RefId).length, 1, 'and logged once');
    await robot.close();
  });
});

describe('grouping risks into a business risk', { skip: skipReason || false, timeout: 120000 }, () => {
  /* Two technical risks whose findings belong to one business risk. */
  const SEED = `(async () => { const T = window.__TPL(), L = window.CheckpointLib;
    const by = {}; Object.keys(T).forEach((k) => { const b = L.businessRiskKeyFor(k); if (b) (by[b] = by[b] || []).push(k); });
    const pick = Object.keys(by).find((b) => by[b].length >= 2 && by[b].indexOf(b) === -1);
    const ks = by[pick].slice(0, 2);
    for (let i = 0; i < 2; i++) {
      await window.SpStore.addRisk({ id: 'R-9' + i + '1', title: 'ZZ tech ' + i, cat: 'Test', cia: ['C'], src: 'Posture scan', L: 3, I: 3, controls: [], owner: 'Ekin', status: 'Open', treat: 'Treat', actions: ['ACT-9' + i + '1'], tpl: ks[i] });
      await window.SpStore.addAction({ id: 'ACT-9' + i + '1', title: 'ZZ act ' + i, risk: 'R-9' + i + '1', control: '', pr: 'High', owner: 'Ekin', due: '2027-02-01', status: 'Open', src: 'Posture scan' });
    }
    return pick; })`;
  async function prepared(fail) {
    const { robot, p } = await setup(null, false);
    await p.evaluate((src) => (new Function('return ' + src))()(), SEED);
    await robot.open(p); await robot.ready(p);
    await p.evaluate(() => { document.getElementById('modalBox').classList.remove('open'); document.getElementById('modalOverlay').classList.remove('open'); });
    const T = robot.T, orig = T.route.bind(T), names = {}, seen = {};
    Object.entries(T.lists).forEach(([id, l]) => { names[id] = l.name.replace(/^Checkpoint /, ''); });
    T.route = (method, url, body) => {
      const m = /\/lists\/([^/]+)\/items/.exec(url);
      if (m && fail && method !== 'GET') { const k = method + ' ' + names[m[1]]; const n = seen[k] = (seen[k] || 0) + 1; if (fail(method, names[m[1]], n - 1)) { const e = new Error('refused'); e.status = 412; throw e; } }
      return orig(method, url, body);
    };
    return { robot, p };
  }
  const GROUP = `() => window.App.groupExistingRisks('*')`;
  test('everything saves: the new business risk is logged once', async () => {
    const { robot, p } = await prepared(null);
    await withConfirm(p, GROUP, 'Group');
    await settle(2000);
    assert.equal(auditFor(robot, /Business risk created by grouping|Risks grouped into business risk/).length, 1);
    assert.equal(auditFor(robot, /Risk merged into business risk/).length, 2);
    await robot.close();
  });
  test('closing the second original fails: the new business risk is saved and logged, naming only what merged', async () => {
    const { robot, p } = await prepared((m, list, n) => list === 'Risks' && m === 'PATCH' && n === 1);
    await withConfirm(p, GROUP, 'Group');
    await settle(3000);
    const biz = robot.items('Risks').filter((f) => !/^ZZ tech/.test(f.Title) && /^R-/.test(f.RefId) && f.RefId !== 'R-901' && f.RefId !== 'R-911');
    assert.equal(biz.length, 1, 'the business risk is saved');
    const lines = auditFor(robot, /Business risk created by grouping|Risks grouped into business risk/, biz[0].RefId);
    assert.equal(lines.length, 1, 'and logged once');
    const merged = auditFor(robot, /Risk merged into business risk/).map((e) => e.TargetId);
    assert.deepEqual((String(lines[0].After).match(/R-9\d1/g) || []).sort(), merged.sort(), 'naming only the risks that merged: ' + lines[0].After);
    await robot.close();
  });
});

/* What the person is told when a save fails part-way. Plain words: what saved,
   what did not, and what to do next, so nobody adds the same thing again. */
const toastText = (p) => p.evaluate(() => document.getElementById('toast').textContent);
const toastErr = (p) => p.evaluate(() => document.getElementById('toast').classList.contains('err'));

describe('messages when a save fails part-way', { skip: skipReason || false, timeout: 120000 }, () => {
  const FORM = `(() => { window.App.go('risks'); window.App.toggleAddRisk(); const v = (id, x) => { const e = document.getElementById(id); if (e) e.value = x; };
    v('nrTitle', 'ZZ manual risk'); v('nrCategory', 'Test'); v('nrOwner', 'Ekin'); v('nrLikelihood', '3'); v('nrImpact', '3'); v('nrTreatment', 'Treat');
    { const c = document.getElementById('nrCiaC'); if (c) c.checked = true; } v('nrActions', 'ZZ do one\\nZZ do two\\nZZ do three'); return window.App.addManualRisk(); })`;
  test('manual risk: a later action fails, so the message says the risk saved and what to do, and Save again cannot add it twice', async () => {
    const { robot, p } = await setup((m, list, n) => list === 'Actions' && m === 'POST' && n === 1);
    await p.evaluate((src) => { window.__h = (new Function('return ' + src))()(); }, FORM);
    await settle(3000);
    const risk = robot.items('Risks').find((f) => f.Title === 'ZZ manual risk');
    assert.ok(risk, 'the risk is saved');
    const t = await toastText(p);
    assert.ok(!/^Could not add the risk\.?$/.test(t.trim()), 'it no longer says the risk was not added: ' + t);
    assert.ok(t.includes(risk.RefId), 'names the risk: ' + t);
    assert.match(t, /saved/i);
    assert.match(t, /1 of 3/, 'says how many actions saved: ' + t);
    assert.ok(t.includes('ZZ do two') && t.includes('ZZ do three'), 'names the actions that did not save: ' + t);
    assert.match(t, /do not add (it|the risk) again/i, 'says what to do next: ' + t);
    assert.ok(await toastErr(p), 'shown as a warning');
    /* Pressing Add again must not make a second copy. */
    const shown = await p.evaluate(() => document.getElementById('addRiskPanel').style.display !== 'none');
    assert.equal(shown, false, 'the form is closed');
    await p.evaluate(() => window.App.addManualRisk());
    await settle(1500);
    assert.equal(robot.items('Risks').filter((f) => f.Title === 'ZZ manual risk').length, 1, 'still one risk');
    await robot.close();
  });
  test('manual risk: the risk itself fails, so the message says nothing saved and the form stays open', async () => {
    const { robot, p } = await setup((m, list) => list === 'Risks' && m === 'POST');
    await p.evaluate((src) => { window.__h = (new Function('return ' + src))()().catch(() => {}); }, FORM);
    await settle(2500);
    assert.equal(robot.items('Risks').filter((f) => f.Title === 'ZZ manual risk').length, 0);
    const t = await toastText(p);
    assert.match(t, /nothing was saved/i, t);
    const shown = await p.evaluate(() => document.getElementById('addRiskPanel').style.display !== 'none');
    assert.equal(shown, true, 'the form stays open to try again');
    await robot.close();
  });
  test('ASD Essentials: the rating link fails, so the message says the action is in the register and not to raise it again', async () => {
    let posted = false;
    const { robot, p } = await setup((m, list) => { if (list === 'Actions' && m === 'POST') { posted = true; return false; } return posted && list === 'Settings'; });
    await p.evaluate(() => { const S = window.__S(); S.entitlements = Object.assign({}, S.entitlements, { asdessentials: true }); window.ASD_ESSENTIALS = window.ASD_ESSENTIALS || window.DEMO_ESSENTIALS; window.App.go('essentials'); });
    await settle(1500);
    const key = await p.evaluate(() => { const b = document.querySelector('[data-action="App.openEssentialsCell"]'); return b ? b.dataset.id : ''; });
    await p.evaluate((k) => { window.__tl = []; new MutationObserver(() => window.__tl.push(document.getElementById('toast').textContent)).observe(document.getElementById('toast'), { childList: true, characterData: true, subtree: true }); window.__h = window.App.essRaiseAction(k).then(() => window.__tl.push('RESOLVED'), (e) => window.__tl.push('REJECTED ' + e.message)); }, key);
    await settle(3500);
    const acts = robot.items('Actions').filter((f) => /^ASD Essentials/.test(f.Title));
    assert.equal(acts.length, 1);
    const t = (await p.evaluate(() => window.__tl)).join(' | ');
    assert.ok(t.includes(acts[0].RefId), 'names the action: ' + t);
    assert.match(t, /already in the Actions register/i, t);
    assert.match(t, /do not raise it again/i, t);
    await robot.close();
  });
  test('treatment action: the risk link fails, so the message says the action saved and is not linked yet', async () => {
    const { robot, p } = await setup((m, list) => list === 'Risks' && m === 'PATCH');
    const rid = await p.evaluate(() => { const r = window.__S().risks.find((x) => x.status !== 'Closed'); return r.id; });
    await p.evaluate((id) => { window.__h = window.App.addTreatmentAction(id); }, rid);
    await p.waitForFunction(() => document.querySelectorAll('#modalBox textarea').length > 0, null, { timeout: 10000 });
    await p.evaluate(() => { const t = document.querySelector('#modalBox textarea'); t.value = 'ZZ treatment'; Array.from(document.querySelectorAll('#modalBox button')).find((x) => !x.classList.contains('ghost') && /Add action/i.test(x.textContent)).click(); });
    await settle(3000);
    const a = robot.items('Actions').find((f) => f.Title === 'ZZ treatment');
    assert.ok(a, 'the action is saved');
    const t = await toastText(p);
    assert.ok(t.includes(a.RefId) && t.includes(rid), t);
    assert.match(t, /not (yet )?linked/i, t);
    await robot.close();
  });
});
