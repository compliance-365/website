// 1.303.0 Outside view: what an outsider can see of the organisation's domains.
// Pure rules in lib.js. The website-certificate rules are a copy of the free
// website check's checkWebsite() (public/domain-check.js): compared here so
// the two cannot drift.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import lib from '../public/checkpoint/lib.js';

const has = (list, d) => list.some((x) => x === d);
const require = createRequire(import.meta.url);
const site = require('../public/domain-check.js');

test('domains: verified ones only, never onmicrosoft.com, no repeats, at most five', () => {
  const r = lib.outsideViewDomains(['Acme.com.au', 'acme.onmicrosoft.com', 'acme.com.au', 'x.mail.onmicrosoft.com', 'a.com', 'b.com', 'c.com', 'd.com', 'e.com', 'bad name', 'localhost']);
  assert.deepEqual(r.domains, ['acme.com.au', 'a.com', 'b.com', 'c.com', 'd.com']);
  assert.deepEqual(r.skipped, ['e.com']);
  assert.deepEqual(lib.outsideViewDomains(null).domains, []);
});

test('lookalikes: likeliest slips, bounded, never the real name, all valid host names', () => {
  const l = lib.lookalikeDomains('example.com.au');
  assert.ok(l.length > 20 && l.length <= 60);
  assert.ok(!has(l, 'example.com.au'));
  assert.ok(has(l, 'example.com') && has(l, 'example.net.au'), 'other endings');
  assert.ok(has(l, 'examp1e.com.au'), 'look-alike character');
  assert.ok(has(l, 'exmaple.com.au'), 'swapped letters');
  assert.ok(has(l, 'exampl.com.au'), 'missing letter');
  assert.ok(has(l, 'ex-ample.com.au'), 'hyphen');
  assert.equal(new Set(l).size, l.length);
  l.forEach((d) => assert.match(d, /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9-]+)+$/));
  assert.deepEqual(lib.lookalikeDomains('mail.example.com'), [], 'a subdomain is not a registered name');
  assert.deepEqual(lib.lookalikeDomains('ab.com'), [], 'too short to guess sensibly');
  assert.equal(lib.lookalikeDomains('example.com.au', 5).length, 5);
});

test('lookalike result: registered names ask for a look, mail-capable ones say so, known ones clear it', () => {
  const rows = [{ domain: 'exampel.com.au', exists: true, hasMx: true }, { domain: 'example.net', exists: true, hasMx: false }, { domain: 'exmple.com', exists: false }];
  const r = lib.outsideLookalikeResult('example.com.au', 60, rows, {});
  assert.equal(r.status, 'warn');
  assert.match(r.headline, /2 registered names look like example\.com\.au, 1 able to receive email/);
  assert.deepEqual(r.names.map((n) => n.name), ['exampel.com.au', 'example.net']);
  assert.match(r.detail, /not seen/, 'says what it cannot see');
  const known = { 'lookalike|exampel.com.au': 1, 'lookalike|example.net': 1 };
  assert.equal(lib.outsideLookalikeResult('example.com.au', 60, rows, known).status, 'pass');
  assert.equal(lib.outsideLookalikeResult('example.com.au', 60, [{ domain: 'x.com', exists: null }], {}).status, 'unknown', 'failed lookups are not a pass');
  assert.equal(lib.outsideLookalikeResult('example.com.au', 60, [{ domain: 'x.com', exists: false }], {}).status, 'pass');
});

test('subdomains: names from certificate records, wildcards stripped, apex and www left out', () => {
  const raw = ['example.com.au\nwww.example.com.au', '*.example.com.au\nstaging.example.com.au', 'vpn.example.com.au', 'other.com\nnotexample.com.au', 'Staging.example.com.au'];
  assert.deepEqual(lib.outsideSubdomainNames(raw, 'example.com.au'), ['staging.example.com.au', 'vpn.example.com.au']);
  const r = lib.outsideSubdomainResult('example.com.au', ['staging.example.com.au', 'vpn.example.com.au'], { 'subdomain|vpn.example.com.au': 1 });
  assert.equal(r.status, 'warn');
  assert.match(r.headline, /^1 public subdomain of example\.com\.au to confirm/);
  assert.equal(lib.outsideSubdomainResult('example.com.au', ['a.example.com.au'], { 'subdomain|a.example.com.au': 1 }).status, 'pass');
  assert.equal(lib.outsideSubdomainResult('example.com.au', [], {}).status, 'pass');
  assert.equal(lib.outsideSubdomainResult('example.com.au', null, {}).status, 'unknown', 'service down is not a pass');
});

const facts = {
  expired: { requestedHost: 'a.com', host: 'a.com', https: { reachable: true, authorized: false, authError: 'CERT_HAS_EXPIRED' }, httpRedirect: { reachable: true, toHttps: true }, hsts: { present: false } },
  good: { requestedHost: 'a.com', host: 'a.com', https: { reachable: true, authorized: true, protocol: 'TLSv1.3', daysLeft: 80, issuer: 'Let\'s Encrypt', validTo: '2027-03-15T00:00:00.000Z', keyType: 'RSA', keyBits: 2048 }, httpRedirect: { reachable: true, toHttps: true }, hsts: { present: true, maxAge: 31536000 } },
  soon: { requestedHost: 'a.com', host: 'www.a.com', https: { reachable: true, authorized: true, protocol: 'TLSv1.2', daysLeft: 9, issuer: 'X', validTo: '2027-01-01T00:00:00.000Z' }, httpRedirect: { reachable: true, toHttps: false, status: 200 }, hsts: { present: true, maxAge: 100 } },
  weakKey: { requestedHost: 'a.com', host: 'a.com', https: { reachable: true, authorized: true, protocol: 'TLSv1.2', daysLeft: 200, keyType: 'RSA', keyBits: 1024 }, httpRedirect: { reachable: false }, hsts: { present: false } },
  down: { requestedHost: 'a.com', host: 'a.com', https: { reachable: false, error: 'timeout' } },
  none: { requestedHost: 'a.com', host: 'a.com', error: 'no-address' },
  private: { requestedHost: 'a.com', host: 'a.com', error: 'not-public' }
};
test('website rules are the same as the free website check, so the two cannot drift', () => {
  for (const [name, f] of Object.entries(facts)) {
    const mine = lib.outsideWebsiteResult(f, 'a.com').map((r) => [r.area, r.status, r.headline, r.detail, r.fix || '']);
    const theirs = site.checkWebsite(f).map((r) => [r.id, r.status, r.headline, r.detail || '', r.fix || '']);
    assert.deepEqual(mine, theirs, name);
  }
});
test('website: an expiring certificate carries its expiry so the action is due before it', () => {
  const soon = lib.outsideWebsiteResult({ ...facts.soon, https: { ...facts.soon.https, validTo: '2027-01-01T00:00:00.000Z' } }, 'a.com')[0];
  assert.equal(soon.status, 'fail');
  assert.equal(soon.expires, '2027-01-01');
});

const dnsOk = [{ domain: 'a.com', spf: ['v=spf1 include:spf.protection.outlook.com -all'], dmarc: ['v=DMARC1; p=reject'], selector1: true, selector2: true }];
const dnsBad = [{ domain: 'a.com', spf: [], dmarc: [], selector1: false, selector2: false }];
test('email findings reuse the scan rules, and a failed lookup is unknown, never a pass', () => {
  assert.deepEqual(lib.outsideEmailFindings(dnsOk).map((f) => f.status), ['pass', 'pass', 'pass']);
  assert.deepEqual(lib.outsideEmailFindings(dnsBad).map((f) => f.status), ['fail', 'fail', 'warn']);
  assert.deepEqual(lib.outsideEmailFindings([{ domain: 'a.com', spf: null, dmarc: null, selector1: null, selector2: null }]).map((f) => f.status), ['unknown', 'unknown', 'unknown']);
});

test('findings: stable ids, control and risk on each, one per area and domain', () => {
  const run = { domains: ['a.com'], email: lib.outsideEmailFindings(dnsBad), sites: { 'a.com': facts.expired },
    lookalikes: { 'a.com': { tried: 40, rows: [{ domain: 'b.com', exists: true, hasMx: false }] } }, subdomains: { 'a.com': ['x.a.com'] } };
  const f = lib.outsideViewFindings(run, {});
  const ids = f.map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.includes('spf|*') && ids.includes('cert|a.com') && ids.includes('lookalike|a.com') && ids.includes('subdomain|a.com'));
  f.forEach((x) => { assert.ok(x.control && x.risk, x.id); });
  assert.equal(f.find((x) => x.id === 'dmarc|*').control, 'A.5.14');
  assert.equal(f.find((x) => x.id === 'subdomain|a.com').control, 'A.5.9');
  const s = lib.outsideViewSummary(f);
  assert.ok(s.counts.fail >= 3);
  assert.match(lib.outsideViewSummary([{ status: 'pass' }]).headline, /Nothing wrong found/);
  assert.match(lib.outsideViewSummary([{ status: 'unknown' }]).headline, /could not be completed/);
});

test('an action sits under an open risk of the right kind, with a due date from the finding', () => {
  const risks = [{ id: 'R-001', tpl: 'biz-account-takeover', status: 'Closed' }, { id: 'R-002', tpl: 'biz-account-takeover', status: 'Open' }, { id: 'R-003', tpl: 'biz-data-exposure', status: 'Open' }];
  const dm = { area: 'dmarc', domain: '', status: 'fail', headline: 'No DMARC record on a.com', control: 'A.5.14', risk: 'biz-account-takeover', fix: '' };
  const a = lib.outsideViewActionDraft(dm, risks, '2026-12-23');
  assert.equal(a.risk, 'R-002');
  assert.equal(a.control, 'A.5.14');
  assert.equal(a.pr, 'High');
  assert.equal(a.due, '2027-01-06');
  assert.equal(a.src, 'Outside view');
  const cert = { area: 'cert', domain: 'a.com', status: 'fail', headline: 'The certificate expires in 9 days.', control: 'A.8.24', risk: 'biz-data-exposure', expires: '2027-01-01', fix: 'Renew it.' };
  const c = lib.outsideViewActionDraft(cert, risks, '2026-12-23');
  assert.equal(c.due, '2027-01-01', 'due by the expiry, not after it');
  assert.equal(c.risk, 'R-003');
  assert.equal(lib.outsideViewActionDraft({ ...dm, risk: 'biz-privacy' }, risks, '2026-12-23').risk, '', 'no matching open risk: left for the practitioner to link');
  assert.equal(lib.outsideViewActionDraft({ area: 'lookalike', domain: 'a.com', status: 'warn', headline: '2 registered names look like a.com.', control: 'A.5.7', risk: 'biz-account-takeover' }, risks, '2026-12-23').pr, 'Medium');
});

// ---- the subdomain lookup added to the free domain-check Lambda ----
import { parseCtNames, fetchCtNames, handler } from '../lambda/domain-check.js';

test('lambda: certificate-record rows become sorted public names under the domain only', () => {
  const rows = [{ name_value: 'example.com.au\nwww.example.com.au' }, { name_value: '*.example.com.au\nVPN.example.com.au' }, { name_value: 'notexample.com.au\nexample.com.au.evil.com' }, { name_value: 'bad_name.example.com.au' }, null];
  assert.deepEqual(parseCtNames(rows, 'example.com.au'), ['vpn.example.com.au', 'www.example.com.au']);
  assert.deepEqual(parseCtNames('nope', 'example.com.au'), []);
  const many = Array.from({ length: 800 }, (_, i) => ({ name_value: 'h' + i + '.example.com.au' }));
  assert.equal(parseCtNames(many, 'example.com.au').length, 500, 'capped');
});
test('lambda: a slow, failing or garbled certificate service is "unavailable", never an empty pass', async () => {
  assert.deepEqual(await fetchCtNames('example.com.au', async () => ({ ok: false })), { error: 'ct-unavailable' });
  assert.deepEqual(await fetchCtNames('example.com.au', async () => ({ ok: true, text: async () => '<html>' })), { error: 'ct-unavailable' });
  assert.deepEqual(await fetchCtNames('example.com.au', async () => { throw new Error('x'); }), { error: 'ct-unavailable' });
  const ok = await fetchCtNames('example.com.au', async (url) => { assert.match(url, /crt\.sh\/\?q=%25\.example\.com\.au&output=json/); return { ok: true, text: async () => JSON.stringify([{ name_value: 'a.example.com.au' }]) }; });
  assert.deepEqual(ok, { names: ['a.example.com.au'] });
});
test('lambda: the subdomain mode keeps the same guards as the certificate check', async () => {
  const ev = (qs, origin) => ({ headers: { origin }, queryStringParameters: qs, requestContext: { http: { method: 'GET', sourceIp: '9.9.9.9' } } });
  assert.equal((await handler(ev({ domain: '127.0.0.1', mode: 'subdomains' }, 'https://www.compliance365.com.au'))).statusCode, 400);
  assert.equal((await handler(ev({ domain: 'example.com.au', mode: 'subdomains' }, 'https://evil.example'))).statusCode, 403);
});

// ---- the licence: sharing the AI add-on's key must not hand Outside view to AI clients ----
import { webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';

test('a tenant with the AI assistant but not Outside view is not granted it, and cannot add it', async () => {
  const kp = await webcrypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const pub = Buffer.from(await webcrypto.subtle.exportKey('raw', kp.publicKey)).toString('base64');
  const aiKey = 'AI-KEY';
  const payload = { tenantId: 'contoso.com', type: 'client', frameworks: ['ai', 'iso27001'], issuedAt: '2026-12-01', expiry: '2027-12-01', graceDays: 14, moduleKeys: { ai: aiKey } };
  const signature = await lib.signEntitlementPayload(webcrypto.subtle, kp.privateKey, payload);
  const ev = lib.evaluateEntitlement(payload, ['contoso.com'], '2026-12-23');
  assert.ok(ev.frameworks.includes('ai'), 'the AI add-on still works exactly as before');
  assert.ok(!ev.frameworks.includes('outsideview'), 'Outside view is not granted by holding the AI key');
  assert.deepEqual(Object.keys(ev.moduleKeys), ['ai']);
  // Adding it by hand breaks the signature.
  const forged = { ...payload, frameworks: ['ai', 'iso27001', 'outsideview'], moduleKeys: { ai: aiKey, outsideview: aiKey } };
  assert.equal(await lib.verifyEntitlementSignature(webcrypto.subtle, pub, forged, signature), false);
  assert.equal(await lib.verifyEntitlementSignature(webcrypto.subtle, pub, payload, signature), true);
  // A file that does list it is granted it, with the same key.
  const withIt = { ...payload, frameworks: ['ai', 'iso27001', 'outsideview'], moduleKeys: { ai: aiKey, outsideview: lib.moduleKeyFor({ ai: aiKey }, 'outsideview') } };
  assert.ok(lib.evaluateEntitlement(withIt, ['contoso.com'], '2026-12-23').frameworks.includes('outsideview'));
});

test('the app turns Outside view on only from the signed list, and the AI key alone changes nothing else', () => {
  const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
  assert.match(app, /function outsideOn\(\) \{ return !!\(S && S\.entitlements && S\.entitlements\.outsideview\); \}/);
  assert.match(app, /\(evalResult\.frameworks \|\| \[\]\)\.forEach\(function \(fw\) \{ granted\[fw\] = true; \}\)/);
  assert.match(app, /var shouldBeOn = fw === 'iso27001' \|\| !!granted\[fw\];/);
  assert.equal(lib.moduleKeyFor({ ai: 'k' }, 'ai'), 'k', 'the AI key is found exactly as before');
  assert.equal(lib.moduleKeyFor({ ai: 'k' }, 'soc2'), null, 'no other module borrows it');
});
