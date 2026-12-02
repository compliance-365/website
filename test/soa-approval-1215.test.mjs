// Checkpoint 1.215.0.
// 1. Approved, versioned Statement of Applicability: the fingerprint,
//    the diff since the last approved version, and the version history.
// 2. Activation endpoints accept the Entra ID token as sign-in proof, so
//    the browser no longer sends its Graph access token. The verifier is
//    duplicated in both Lambdas and must stay identical.
// 3. Phones: stacked register cards no longer overlap what follows.
// 4. The public demo's lead form does not name a person.
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateKeyPairSync, createSign } from 'node:crypto';
import Lib from '../public/checkpoint/lib.js';
import * as Prov from '../lambda/provision.js';
import * as Mkt from '../lambda/marketplace-fulfillment.js';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const html = read('../public/checkpoint/index.html');
const appJs = read('../public/checkpoint/app.js');

describe('SoA approval logic', () => {
  const rows = [
    { id: 'A.5.1', app: true, st: 'Implemented', just: 'Policy set' },
    { id: 'A.5.2', app: true, st: 'In progress', just: '' },
    { id: 'A.7.4', app: false, st: 'Not started', just: 'No premises' }
  ];
  test('a fingerprint records applicability, status and a justification hash per control', () => {
    const snap = Lib.soaSnapshot(rows);
    assert.deepEqual(Object.keys(snap), ['A.5.1', 'A.5.2', 'A.7.4']);
    assert.match(snap['A.5.1'], /^1\|I\|[0-9a-z]+$/);
    assert.match(snap['A.7.4'], /^0\|N\|[0-9a-z]+$/);
    assert.equal(Lib.soaTextHash(' a  b '), Lib.soaTextHash('a b'), 'whitespace alone is not a change');
  });
  test('the first approval is version 1, and nothing has changed straight after it', () => {
    const snap = Lib.soaSnapshot(rows);
    const r = Lib.addSoaApproval('[]', { fw: 'iso27001', by: 'Jo Smith', date: '2026-12-02', note: 'MR-004', snap });
    assert.equal(r.entry.version, 1);
    assert.deepEqual(r.entry.changes, ['First approved version']);
    const st = Lib.soaApprovalState(JSON.stringify(r.list), 'iso27001', snap);
    assert.equal(st.current, true);
    assert.equal(st.nextVersion, 2);
    assert.deepEqual(st.lines, []);
  });
  test('changes since approval are counted and described in plain English', () => {
    const v1 = Lib.addSoaApproval('[]', { fw: 'iso27001', by: 'Jo', date: '2026-11-01', snap: Lib.soaSnapshot(rows) }).list;
    const live = Lib.soaSnapshot([
      { id: 'A.5.1', app: true, st: 'Implemented', just: 'Policy set and reviewed' },
      { id: 'A.5.2', app: true, st: 'Implemented' },
      { id: 'A.7.4', app: true, st: 'Not started', just: 'No premises' },
      { id: 'A.8.1', app: true, st: 'Not started' }
    ]);
    const st = Lib.soaApprovalState(v1, 'iso27001', live);
    assert.equal(st.current, false);
    assert.equal(st.diff.total, 4);
    assert.deepEqual(st.diff.nowApplicable, ['A.7.4']);
    assert.deepEqual(st.diff.status, ['A.5.2']);
    assert.deepEqual(st.diff.justification, ['A.5.1']);
    assert.deepEqual(st.diff.added, ['A.8.1']);
    assert.deepEqual(st.lines, [
      '1 control now applicable (A.7.4)',
      '1 implementation status changed (A.5.2)',
      '1 justification reworded (A.5.1)',
      '1 control added (A.8.1)'
    ]);
    const v2 = Lib.addSoaApproval(v1, { fw: 'iso27001', by: 'Jo', date: '2026-12-02', snap: live });
    assert.equal(v2.entry.version, 2);
    assert.deepEqual(v2.entry.changes, st.lines);
  });
  test('frameworks are versioned separately, and old fingerprints are trimmed but history kept', () => {
    let list = '[]';
    for (let i = 0; i < 5; i++) list = Lib.addSoaApproval(list, { fw: 'iso27001', by: 'Jo', date: '2026-12-0' + (i + 1), snap: { ['A.' + i]: '1|I|' } }).list;
    list = Lib.addSoaApproval(list, { fw: 'soc2', by: 'Jo', date: '2026-12-02', snap: {} }).list;
    const iso = list.filter((x) => x.fw === 'iso27001');
    assert.deepEqual(iso.map((x) => x.version), [1, 2, 3, 4, 5]);
    assert.deepEqual(iso.map((x) => !!x.snap), [false, false, true, true, true]);
    assert.equal(list.find((x) => x.fw === 'soc2').version, 1);
    assert.equal(Lib.soaApprovalState(list, 'iso27001', { 'A.4': '1|I|' }).current, true);
  });
  test('a long list of changes is shortened, and bad stored data reads as no approvals', () => {
    const d = Lib.soaSnapshotDiff({}, Object.fromEntries(Array.from({ length: 9 }, (_, i) => ['C' + i, '1|N|'])));
    assert.deepEqual(Lib.soaDiffLines(d), ['9 controls added (C0, C1, C2, C3, C4, C5 and 3 more)']);
    assert.deepEqual(Lib.parseSoaApprovals('not json'), []);
    assert.equal(Lib.soaApprovalState('', 'iso27001', {}).latest, null);
  });
  test('the SoA view has the approval card, the action is a mutating one, and the report carries document control', () => {
    assert.match(html, /<div id="soaApproval"><\/div>/);
    assert.match(appJs, /'acceptRisk', 'addTreatmentAction', 'approveSoa',/);
    assert.match(appJs, /sections: \[soaDocumentControlSection\(activeFw\), \{ heading: 'Control applicability'/);
  });
});

describe('ID token sign-in proof', () => {
  const tid = '11111111-2222-3333-4444-555555555555';
  const clientId = 'e335e243-0417-4eac-b2d6-8f894891da33';
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = Object.assign(publicKey.export({ format: 'jwk' }), { kid: 'k1' });
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Date.parse('2026-12-02T12:00:00Z');
  const sign = (claims, header) => {
    const h = b64(Object.assign({ alg: 'RS256', kid: 'k1', typ: 'JWT' }, header || {}));
    const p = b64(Object.assign({ aud: clientId, tid, iss: 'https://login.microsoftonline.com/' + tid + '/v2.0', exp: now / 1000 + 3600, nbf: now / 1000 - 60 }, claims));
    const s = createSign('RSA-SHA256').update(h + '.' + p).sign(privateKey).toString('base64url');
    return h + '.' + p + '.' + s;
  };
  const deps = { jwksFetch: async () => [jwk], now };
  for (const [name, M] of [['provision', Prov], ['marketplace', Mkt]]) {
    test(name + ': a genuine ID token gives its tenant, without calling Graph', async () => {
      let graphCalled = false;
      const t = await M.callerTenantFromBearer(sign({}), Object.assign({ graphFetch: async () => { graphCalled = true; } }, deps));
      assert.equal(t, tid);
      assert.equal(graphCalled, false);
    });
    test(name + ': forged, expired, wrong-issuer and unknown-key tokens are refused', async () => {
      const good = sign({});
      const forged = good.split('.').slice(0, 2).join('.') + '.' + sign({ tid: '99999999-2222-3333-4444-555555555555' }).split('.')[2];
      await assert.rejects(() => M.verifyIdToken(forged, deps), M.AuthError);
      await assert.rejects(() => M.verifyIdToken(sign({ exp: now / 1000 - 3600 }), deps), /expired/);
      await assert.rejects(() => M.verifyIdToken(sign({ iss: 'https://evil.example/v2.0' }), deps), /issuer/);
      await assert.rejects(() => M.verifyIdToken(sign({}, { kid: 'nope' }), deps), /current Microsoft key/);
      await assert.rejects(() => M.verifyIdToken(sign({}, { alg: 'none' }), deps), M.AuthError);
      await assert.rejects(() => M.verifyIdToken('a.b', deps), M.AuthError);
    });
    test(name + ': an access token for Graph still goes the Graph route', async () => {
      const access = b64({ alg: 'none' }) + '.' + b64({ aud: 'https://graph.microsoft.com', tid }) + '.x';
      const t = await M.callerTenantFromBearer(access, { graphFetch: async () => ({ value: [{ id: tid }] }) });
      assert.equal(t, tid);
    });
  }
  test('the verifier is identical in both Lambdas', () => {
    const block = (f) => { const s = read(f); return s.slice(s.indexOf('// ---- BEGIN shared: ID token'), s.indexOf('// ---- END shared: ID token')); };
    const a = block('../lambda/provision.js'), b = block('../lambda/marketplace-fulfillment.js');
    assert.ok(a.length > 1000);
    assert.equal(a, b);
  });
  test('the browser sends the ID token first and the access token only to an endpoint that answers 401', () => {
    const fn = appJs.slice(appJs.indexOf('async function postWithSignInProof'), appJs.indexOf('async function refreshSelfServeEntitlementOnLoad'));
    assert.match(fn, /Graph\.identityToken/);
    assert.match(fn, /res\.status !== 401/);
    assert.equal((appJs.match(/Graph\.readOnlyToken\(\)/g) || []).length, 1, 'readOnlyToken is used only as the fallback');
    assert.equal((appJs.match(/postWithSignInProof\(CONFIG\./g) || []).length, 3);
  });
});

describe('demo lead form', () => {
  test('names Compliance365, not a person', () => {
    const p = html.slice(html.indexOf('id="demoLeadText"'), html.indexOf('</p>', html.indexOf('id="demoLeadText"')));
    assert.doesNotMatch(p, /\bMatt\b/);
    assert.doesNotMatch(appJs, /Matt will email/);
  });
});

let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
const PUBLIC_DIR = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
let server = null, baseUrl = '', browser = null;
if (!skipReason) {
  server = createServer(async (req, res) => {
    let filePath = join(PUBLIC_DIR, decodeURIComponent(req.url.split('?')[0]));
    let st = await stat(filePath).catch(() => null);
    if (st && st.isDirectory()) { filePath = join(filePath, 'index.html'); st = await stat(filePath).catch(() => null); }
    if (!st) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] || 'application/octet-stream' });
    res.end(await readFile(filePath));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  baseUrl = 'http://127.0.0.1:' + server.address().port;
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); }
  catch (e) { skipReason = 'Chromium not found'; }
}
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

describe('in the demo', { skip: skipReason || false }, () => {
  test('SoA: approve version 1, then a change shows and version 2 can be approved', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1&view=soa', { waitUntil: 'networkidle' });
    await page.waitForSelector('#v-soa.on #soaApproval .soa-appr');
    await page.evaluate(() => App.setSoaFw('iso27001'));
    await page.waitForSelector('#soaApproval .soa-appr-none');
    await page.locator('#soaApproval [data-action="App.approveSoa"]').click();
    await page.locator('.modal-box button', { hasText: 'Approve version 1' }).click();
    await page.waitForSelector('#soaApproval .soa-appr-ok');
    assert.match(await page.locator('#soaApproval summary').textContent(), /Version 1 approved/);
    // Exclude a control, with a reason: the card counts the change and
    // offers version 2.
    const pill = page.locator('#soaRows .scope-pill.in').first();
    assert.ok(await pill.count(), 'the demo has an in-scope ISO 27001 control');
    {
      await pill.click();
      await page.locator('.modal-box textarea').fill('Not relevant to this organisation (test).');
      await page.locator('.modal-box button', { hasText: /^Exclude$/ }).click();
      await page.waitForSelector('#soaApproval .soa-appr-due', { timeout: 5000 });
      assert.match(await page.locator('#soaApproval summary').textContent(), /Version 1 approved, 1 change since/);
      assert.match(await page.locator('#soaApproval .soa-appr-changes').textContent(), /now excluded/);
      await page.locator('#soaApproval [data-action="App.approveSoa"]').click();
      await page.locator('.modal-box button', { hasText: 'Approve version 2' }).click();
      await page.waitForSelector('#soaApproval .soa-appr-ok');
      assert.equal(await page.locator('#soaApproval .soa-appr-hist tbody tr').count(), 2);
    }
    assert.deepEqual(errors, []);
    await ctx.close();
  });
  test('Phone: the Risk register cards end before the charts begin', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1&view=risks', { waitUntil: 'networkidle' });
    await page.waitForSelector('#v-risks.on #riskRows tr');
    const gap = await page.evaluate(() => {
      const card = document.getElementById('riskRows').closest('.card');
      const tbl = card.querySelector('table');
      return { cardBottom: card.getBoundingClientRect().bottom, tableBottom: tbl.getBoundingClientRect().bottom, chartsTop: document.getElementById('riskCharts').getBoundingClientRect().top };
    });
    assert.ok(gap.tableBottom <= gap.cardBottom + 1, JSON.stringify(gap));
    assert.ok(gap.cardBottom <= gap.chartsTop, JSON.stringify(gap));
    await ctx.close();
  });
});

describe('1.215.0 part 2: demo story, shorter Dashboard, Areas for new clients', () => {
  const store = read('../public/checkpoint/store.js');
  test('the demo has answered the scope questions and has no legal requirement left to confirm', () => {
    assert.match(store, /orgScopeStatement: 'The information security management system covering/);
    const legal = store.slice(store.indexOf('      legal: ['), store.indexOf('      ],', store.indexOf('      legal: [')));
    assert.doesNotMatch(legal, /applies: 'To confirm'/);
  });
  test('Do next sits straight under the charts, before the cards and the readiness tiles', () => {
    const dash = html.slice(html.indexOf('id="v-dash"'));
    assert.ok(dash.indexOf('id="dashCharts"') < dash.indexOf('id="dashHero"'));
    assert.ok(dash.indexOf('id="dashHero"') < dash.indexOf('id="dashStack"'));
    assert.ok(dash.indexOf('id="dashHero"') < dash.indexOf('id="kpiRow"'));
  });
  test('a first setup with no menu chosen saves Areas; a re-run of setup does not', () => {
    assert.match(appJs, /if \(!_rerunningSetup && !\(S\.settings && S\.settings\.menuLayout\)\) \{\s*try \{ await Store\.setSetting\('menuLayout', 'areas'\)/);
    assert.equal(Lib.menuLayoutOf(undefined, null), 'list', 'an existing tenant with nothing saved keeps the List menu');
  });
});

describe('1.215.0 part 2 in the demo', { skip: skipReason || false }, () => {
  test('Next step is no longer the first step, the score shows once, and Regulatory updates are folded', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1&view=actions', { waitUntil: 'networkidle' });
    await page.waitForSelector('#v-actions.on .next-step-bar');
    const bar = await page.locator('.next-step-bar').innerText();
    assert.doesNotMatch(bar, /scope & context questionnaire/);
    assert.doesNotMatch(bar, /1 OF 10/i);
    await page.evaluate(() => App.go('dash'));
    await page.waitForSelector('#v-dash.on #nextActionsCard', { state: 'visible' });
    assert.equal(await page.locator('#heroScore').isVisible(), false, 'the trend card already shows the score');
    assert.match(await page.locator('#dashCharts').innerText(), /Posture score/);
    assert.equal(await page.locator('#regUpdatesCard details.reg-upd').getAttribute('open'), null);
    assert.match(await page.locator('#regUpdatesCard summary').first().innerText(), /Regulatory updates\s+\d+ to review|All reviewed/);
    assert.deepEqual(errors, []);
    await ctx.close();
  });
});
