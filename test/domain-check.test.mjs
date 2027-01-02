// Tests for the free domain check: public/domain-check.js (the findings) and
// lambda/domain-check.js (the part that connects to a stranger's website).
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { isCertError, isPublicIp, validHostname, parseHeaders, parseHsts, redirectsToHttps, rateLimited, handler } from '../lambda/domain-check.js';

const require = createRequire(import.meta.url);
const C = require('../public/domain-check.js');
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const q = (s) => '"' + s + '"';

describe('domain input', () => {
  test('accepts and cleans typical input', () => {
    for (const [i, d] of [['example.com.au', 'example.com.au'], ['https://www.Example.com.au/about?x=1', 'example.com.au'], ['jo@Example.com', 'example.com'], ['example.com:8443', 'example.com'], ['example.com.', 'example.com']]) {
      assert.deepEqual(C.normaliseDomain(i), { ok: true, domain: d }, i);
    }
  });
  test('refuses things that are not public domain names', () => {
    for (const i of ['', 'localhost', 'intranet', '10.0.0.1', '[::1]', 'a b.com', 'foo.local', 'x.internal', '-bad.com', 'a..com', 'example.123']) assert.equal(C.normaliseDomain(i).ok, false, i);
  });
});

describe('SPF', () => {
  const spf = (r, ctx) => C.checkSpf(r, ctx || { receivesMail: true });
  test('missing is a fail when the domain takes mail, a warning when it does not', () => {
    assert.equal(spf([]).status, 'fail');
    assert.equal(spf([], { receivesMail: false }).status, 'warn');
  });
  test('two records fail', () => assert.equal(spf(['v=spf1 -all', 'v=spf1 ~all']).status, 'fail'));
  test('endings', () => {
    assert.equal(spf(['v=spf1 include:spf.protection.outlook.com -all']).status, 'pass');
    assert.equal(spf(['v=spf1 include:a.com ~all']).status, 'pass');
    assert.equal(spf(['v=spf1 include:a.com ?all']).status, 'warn');
    assert.equal(spf(['v=spf1 include:a.com']).status, 'warn');
    assert.equal(spf(['v=spf1 +all']).status, 'fail');
    assert.equal(spf(['v=spf1 all']).status, 'fail');
  });
  test('more than 10 top-level lookups fails; otherwise it says nested ones are not followed', () => {
    const many = 'v=spf1 ' + Array.from({ length: 11 }, (_, i) => `include:s${i}.com`).join(' ') + ' -all';
    assert.equal(spf([many]).status, 'fail');
    assert.match(spf(['v=spf1 include:a.com -all']).detail, /do not follow/);
  });
  test('a record that only looks like SPF is ignored', () => assert.equal(spf(['v=spf10 -all']).status, 'fail'));
});

describe('DMARC', () => {
  const dm = (r, ctx) => C.checkDmarc(r, ctx || { receivesMail: true, domain: 'a.com' });
  test('missing fails', () => assert.equal(dm([]).status, 'fail'));
  test('policies', () => {
    assert.equal(dm(['v=DMARC1; p=reject; rua=mailto:a@a.com']).status, 'pass');
    assert.equal(dm(['v=DMARC1; p=quarantine']).status, 'pass');
    assert.equal(dm(['v=DMARC1; p=none; rua=mailto:a@a.com']).status, 'warn');
    assert.equal(dm(['v=DMARC1; p=reject; pct=25']).status, 'warn');
    assert.equal(dm(['v=DMARC1; rua=mailto:a@a.com']).status, 'fail');
    assert.equal(dm(['v=DMARC1; p=reject', 'v=DMARC1; p=none']).status, 'fail');
  });
  test('missing rua is noted, not failed', () => assert.match(dm(['v=DMARC1; p=reject']).detail, /no rua/));
});

describe('DKIM', () => {
  const key = (bytes) => 'v=DKIM1; k=rsa; p=' + Buffer.alloc(bytes, 1).toString('base64');
  test('describes key size', () => {
    assert.equal(C.describeKey(key(294)).bits, 2048);
    assert.equal(C.describeKey(key(162)).bits, 1024);
    assert.equal(C.describeKey(key(94)).bits, 512);
    assert.equal(C.describeKey('v=DKIM1; p=').revoked, true);
    assert.equal(C.describeKey('v=DKIM1; k=ed25519; p=' + Buffer.alloc(32).toString('base64')).type, 'ed25519');
  });
  test('not finding a key is never a fail', () => {
    const r = C.checkDkim([], { provider: 'microsoft365' });
    assert.equal(r.status, 'unknown');
    assert.match(r.detail, /does not mean DKIM is off/);
    assert.match(r.detail, /Microsoft 365/);
  });
  test('found keys', () => {
    assert.equal(C.checkDkim([{ selector: 'selector1', key: C.describeKey(key(294)) }], {}).status, 'pass');
    assert.equal(C.checkDkim([{ selector: 's1', key: C.describeKey(key(162)) }], {}).status, 'warn');
    assert.equal(C.checkDkim([{ selector: 's1', key: C.describeKey(key(94)) }], {}).status, 'fail');
    assert.equal(C.checkDkim([{ selector: 's1', key: { revoked: true } }], {}).status, 'unknown');
  });
});

describe('email checks end to end, from canned DNS answers', () => {
  const dns = (table) => (name, type) => {
    const k = type + ' ' + name;
    if (table[k] instanceof Error) return Promise.reject(table[k]);
    return Promise.resolve(table[k] || { status: 0, answers: [] });
  };
  const txt = (...v) => ({ status: 0, answers: v.map((x) => ({ type: 16, data: q(x) })) });
  test('a healthy Microsoft 365 domain', async () => {
    const out = await C.runEmailChecks('good.com.au', dns({
      'MX good.com.au': { status: 0, answers: [{ type: 15, data: '0 good-com-au.mail.protection.outlook.com.' }] },
      'TXT good.com.au': txt('v=spf1 include:spf.protection.outlook.com -all'),
      'TXT _dmarc.good.com.au': txt('v=DMARC1; p=reject; rua=mailto:r@good.com.au'),
      'TXT selector1._domainkey.good.com.au': txt('v=DKIM1; k=rsa; p=' + Buffer.alloc(294, 1).toString('base64'))
    }));
    assert.equal(out.provider, 'microsoft365');
    const by = Object.fromEntries(out.results.map((r) => [r.id, r.status]));
    assert.deepEqual(by, { mx: 'info', spf: 'pass', dmarc: 'pass', dkim: 'pass' });
  });
  test('a domain with nothing set up', async () => {
    const out = await C.runEmailChecks('bare.com.au', dns({ 'MX bare.com.au': { status: 0, answers: [{ type: 15, data: '10 mx.example.net.' }] } }));
    const by = Object.fromEntries(out.results.map((r) => [r.id, r.status]));
    assert.equal(by.spf, 'fail'); assert.equal(by.dmarc, 'fail'); assert.equal(by.dkim, 'unknown');
  });
  test('a failed lookup is "could not check", never a pass or fail', async () => {
    const boom = new Error('timeout');
    const out = await C.runEmailChecks('flaky.com.au', dns({ 'TXT flaky.com.au': boom, 'TXT _dmarc.flaky.com.au': boom }));
    const by = Object.fromEntries(out.results.map((r) => [r.id, r.status]));
    assert.equal(by.spf, 'unknown'); assert.equal(by.dmarc, 'unknown');
  });
  test('a domain that does not exist', async () => {
    const nx = { status: 3, answers: [] };
    const out = await C.runEmailChecks('nope.example.org', dns({ 'MX nope.example.org': nx, 'TXT nope.example.org': nx }));
    assert.equal(out.notFound, true);
  });
  test('a null-MX domain is treated as not receiving mail', async () => {
    const out = await C.runEmailChecks('quiet.com.au', dns({ 'MX quiet.com.au': { status: 0, answers: [{ type: 15, data: '0 .' }] }, 'TXT quiet.com.au': txt('v=spf1 -all'), 'TXT _dmarc.quiet.com.au': txt('v=DMARC1; p=reject') }));
    assert.equal(out.results.find((r) => r.id === 'dkim').status, 'info');
  });
  test('DMARC on the parent domain covers a subdomain and says so', async () => {
    const out = await C.runEmailChecks('mail.good.com.au', dns({
      'MX mail.good.com.au': { status: 0, answers: [{ type: 15, data: '10 mx.example.net.' }] },
      'TXT mail.good.com.au': txt('v=spf1 -all'),
      'TXT _dmarc.good.com.au': txt('v=DMARC1; p=reject')
    }));
    const d = out.results.find((r) => r.id === 'dmarc');
    assert.equal(d.status, 'pass'); assert.match(d.detail, /good\.com\.au/);
  });
  test('multi-chunk TXT records are joined', () => assert.equal(C.txtValue('"v=spf1 include:a.com " "-all"'), 'v=spf1 include:a.com -all'));
});

describe('website findings', () => {
  const good = { host: 'a.com', requestedHost: 'a.com', https: { reachable: true, authorized: true, protocol: 'TLSv1.3', daysLeft: 80, issuer: 'Let\'s Encrypt', keyType: 'RSA', keyBits: 2048 }, httpRedirect: { reachable: true, status: 301, toHttps: true }, hsts: { present: true, maxAge: 31536000 } };
  const by = (f) => Object.fromEntries(C.checkWebsite(f).map((r) => [r.id, r.status]));
  test('healthy', () => assert.deepEqual(by(good), { cert: 'pass', tls: 'pass', redirect: 'pass', hsts: 'pass' }));
  test('HSTS found on www is reported as on, and says where it was found', () => {
    const r = C.checkWebsite({ ...good, hsts: { present: true, maxAge: 31556952 }, hstsFrom: 'www.a.com' }).find((x) => x.id === 'hsts');
    assert.equal(r.status, 'pass'); assert.match(r.detail, /Found on www\.a\.com/);
  });
  test('expiry bands', () => {
    const w = (d) => by({ ...good, https: { ...good.https, daysLeft: d } }).cert;
    assert.equal(w(25), 'warn'); assert.equal(w(10), 'fail'); assert.equal(w(-3), 'fail');
  });
  test('untrusted certificate fails with the reason', () => {
    const r = C.checkWebsite({ ...good, https: { reachable: true, authorized: false, authError: 'DEPTH_ZERO_SELF_SIGNED_CERT', protocol: 'TLSv1.2' } })[0];
    assert.equal(r.status, 'fail'); assert.match(r.headline, /self-signed/);
  });
  test('no redirect fails, no HSTS warns, port 80 closed is only a note', () => {
    assert.equal(by({ ...good, httpRedirect: { reachable: true, status: 200, toHttps: false } }).redirect, 'fail');
    assert.equal(by({ ...good, hsts: { present: false } }).hsts, 'warn');
    assert.equal(by({ ...good, httpRedirect: { reachable: false } }).redirect, 'info');
  });
  test('cannot connect is "could not check", no website is a note', () => {
    assert.equal(C.checkWebsite({ host: 'a.com', https: { reachable: false, error: 'ETIMEDOUT' }, httpRedirect: {} })[0].status, 'unknown');
    assert.equal(C.checkWebsite({ error: 'no-address', host: 'a.com' })[0].status, 'info');
    assert.equal(C.checkWebsite({ error: 'not-public', host: 'a.com' })[0].status, 'info');
  });
  test('says when www was checked instead', () => assert.match(C.checkWebsite({ ...good, host: 'www.a.com', requestedHost: 'a.com' })[0].detail, /www\.a\.com/));
});

describe('summary', () => {
  test('counts and headline', () => {
    const s = C.summarise([{ status: 'fail' }, { status: 'warn' }, { status: 'pass' }, { status: 'unknown' }]);
    assert.equal(s.headline, '1 thing to fix and 1 to improve.');
    assert.match(C.summarise([{ status: 'pass' }, { status: 'unknown' }]).headline, /could not be completed/);
  });
  test('the lead message lists only problems and names the domain', () => {
    const m = C.leadMessage('a.com', [{ status: 'fail', title: 'SPF', headline: 'No SPF' }, { status: 'pass', title: 'DMARC', headline: 'ok' }]);
    assert.match(m, /a\.com/); assert.match(m, /FAIL: SPF/); assert.doesNotMatch(m, /DMARC/);
  });
});

describe('lambda: never connects to internal addresses', () => {
  test('public and non-public IPv4', () => {
    for (const ip of ['1.1.1.1', '8.8.8.8', '203.2.218.1']) assert.equal(isPublicIp(ip), true, ip);
    for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '255.255.255.255', '192.0.2.1', '198.18.0.1']) assert.equal(isPublicIp(ip), false, ip);
    assert.equal(isPublicIp('172.32.0.1'), true);
  });
  test('IPv6, including mapped forms', () => {
    assert.equal(isPublicIp('2606:4700:4700::1111'), true);
    for (const ip of ['::1', '::', 'fe80::1', 'fc00::1', 'fd12::1', 'ff02::1', '::ffff:127.0.0.1', '::ffff:10.0.0.1', '::ffff:a9fe:a9fe', '2001:db8::1', '64:ff9b::7f00:1', '2002:7f00:1::1']) assert.equal(isPublicIp(ip), false, ip);
    assert.equal(isPublicIp('not an ip'), false);
  });
  test('hostnames', () => {
    assert.equal(validHostname('Example.com.au'), 'example.com.au');
    for (const h of ['localhost', '127.0.0.1', '[::1]', 'a.com:443', 'a.com/x', 'intranet', 'foo.internal', 'a b.com', '', null, 'x'.repeat(300) + '.com', 'metadata.google.internal', '1.2.3.4', 'a_b.com']) assert.equal(validHostname(h), null, String(h));
  });
  test('the handler refuses a bad domain, a foreign origin and a loopback target before connecting', async () => {
    const ev = (qs, origin) => ({ headers: { origin }, requestContext: { http: { method: 'GET', sourceIp: '9.9.9.9' } }, queryStringParameters: qs });
    assert.equal((await handler(ev({ domain: '127.0.0.1' }, 'https://www.compliance365.com.au'))).statusCode, 400);
    assert.equal((await handler(ev({ domain: 'example.com.au' }, 'https://evil.example'))).statusCode, 403);
    assert.equal((await handler(ev({}, 'https://www.compliance365.com.au'))).statusCode, 400);
    const pre = await handler({ headers: {}, requestContext: { http: { method: 'OPTIONS' } } });
    assert.equal(pre.statusCode, 204);
  });
  test('the rate limit trips', () => {
    const store = new Map(); let hit = false;
    for (let i = 0; i < 9; i++) hit = rateLimited('1.2.3.4', 1000 + i, store);
    assert.equal(hit, true);
    assert.equal(rateLimited('1.2.3.4', 1000 + 61000, store), false, 'window slides');
  });
});

describe('lambda: certificate errors', () => {
  test('verification stays on, and trust failures are recognised by code', () => {
    assert.doesNotMatch(read('lambda/domain-check.js'), /rejectUnauthorized:\s*false/);
    for (const c of ['CERT_HAS_EXPIRED', 'DEPTH_ZERO_SELF_SIGNED_CERT', 'SELF_SIGNED_CERT_IN_CHAIN', 'ERR_TLS_CERT_ALTNAME_INVALID', 'UNABLE_TO_VERIFY_LEAF_SIGNATURE']) assert.equal(isCertError(c), true, c);
    for (const c of ['ECONNREFUSED', 'ETIMEDOUT', 'ENOTFOUND', undefined]) assert.equal(isCertError(c), false, String(c));
  });
  test('the page turns each code into a plain reason', () => {
    const w = (code) => C.checkWebsite({ host: 'a.com', https: { reachable: true, authorized: false, authError: code }, httpRedirect: {} })[0].headline;
    assert.match(w('CERT_HAS_EXPIRED'), /expired/);
    assert.match(w('DEPTH_ZERO_SELF_SIGNED_CERT'), /self-signed/);
    assert.match(w('ERR_TLS_CERT_ALTNAME_INVALID'), /different name/);
    assert.match(w('UNABLE_TO_VERIFY_LEAF_SIGNATURE'), /incomplete|trust/);
  });
});

describe('lambda: parsing', () => {
  test('headers and HSTS', () => {
    const p = parseHeaders('HTTP/1.1 301 Moved Permanently\r\nLocation: https://a.com/\r\nStrict-Transport-Security: max-age=31536000; includeSubDomains; preload\r\n\r\nbody');
    assert.equal(p.status, 301);
    assert.deepEqual(parseHsts(p.headers['strict-transport-security']), { present: true, maxAge: 31536000, includeSubDomains: true, preload: true });
    assert.equal(parseHsts(undefined).present, false);
  });
  test('redirect targets', () => {
    assert.equal(redirectsToHttps(301, 'https://a.com/', 'a.com'), true);
    assert.equal(redirectsToHttps(301, '/login', 'a.com'), false);
    assert.equal(redirectsToHttps(200, 'https://a.com/', 'a.com'), false);
    assert.equal(redirectsToHttps(302, 'http://a.com/x', 'a.com'), false);
  });
});

describe('page wiring', () => {
  const page = read('src/pages/check-your-domain.astro');
  test('page is linked, uses the lead path, and builds results with textContent', () => {
    assert.match(read('src/components/Header.astro'), /check-your-domain\//);
    assert.match(read('src/components/Footer.astro'), /check-your-domain\//);
    assert.match(read('src/pages/resources/index.astro'), /check-your-domain\//);
    assert.match(page, /c365SendLead\(/);
    assert.match(page, /leadType: 'domain_check'/);
    assert.doesNotMatch(page, /innerHTML/, 'results are built with textContent, never innerHTML');
  });
  test('the page says honestly it cannot see every DKIM key, and has no Matt name', () => {
    assert.match(page, /not a fail/);
    assert.doesNotMatch(page + read('public/domain-check.js') + read('lambda/domain-check.js'), /Nicholas|Matthew|Matt /);
  });
  test('privacy policy covers the tool', () => {
    const pv = read('src/pages/privacy.astro');
    assert.match(pv, /free domain check/);
    assert.match(pv, /<strong>Cloudflare:<\/strong>/);
  });
});

test('home page hero has a domain strip that opens the real check, and the tool runs ?d= on arrival', async () => {
  const { readFileSync } = await import('node:fs');
  const home = readFileSync('src/pages/index.astro', 'utf8');
  assert.match(home, /<form[^>]*action=\{`\$\{base\}check-your-domain\/`\}[^>]*method="get"[^>]*id="hdkDom"/);
  assert.match(home, /name="d"/);
  const tool = readFileSync('src/pages/check-your-domain.astro', 'utf8');
  assert.match(tool, /URLSearchParams\(location\.search\)\.get\('d'\)/);
  assert.doesNotMatch(home, /passed on the first attempt/);
});

test('the tool also looks at www when the typed name sends no HSTS', async () => {
  const { readFileSync } = await import('node:fs');
  const tool = readFileSync('src/pages/check-your-domain.astro', 'utf8');
  assert.match(tool, /websiteFacts\('www\.' \+ domain\)/);
  assert.match(tool, /hstsFrom/);
});

test('home hero headline is option A and the old strapline is gone', async () => {
  const { readFileSync } = await import('node:fs');
  const home = readFileSync('src/pages/index.astro', 'utf8');
  assert.match(home, /Get (<span style="white-space:nowrap">)?audit-ready(<\/span>)? in the/);
  assert.match(home, /Microsoft 365 you already use\./);
  assert.match(home, /We do the heavy lifting for a fixed price, published up front\. Everything we build stays with you\./);
  assert.doesNotMatch(home, /Owned by you,/);
  assert.doesNotMatch(home, /Audit-ready in weeks\./);
});

describe('domain check report', () => {
  const mk = (id, status, extra = {}) => ({ id, title: id, headline: id + ' headline', status, control: 'ISO 27001 A.5.14', ...extra });
  test('report model puts fixes first and lists what to do', () => {
    const m = C.reportModel('example.com.au', [mk('spf', 'pass'), mk('dmarc', 'fail', { fix: 'Add a DMARC record.' }), mk('hsts', 'warn', { fix: 'Turn on HSTS.' })], '1 January 2027');
    assert.equal(m.items[0].id, undefined);
    assert.equal(m.items[0].status, 'fail');
    assert.deepEqual(m.todo.map((t) => t.fix), ['Add a DMARC record.', 'Turn on HSTS.']);
    assert.match(m.bossLine, /1 setting that should be fixed/);
    assert.match(m.items[0].why, /DMARC/);
    assert.equal(m.cta.heading, 'Want help fixing these?');
  });
  test('when nothing is wrong the button wording still makes sense', () => {
    const m = C.reportModel('example.com.au', [mk('spf', 'pass'), mk('dmarc', 'pass')], 'today');
    assert.equal(m.todo.length, 0);
    assert.doesNotMatch(m.cta.heading, /fixing/);
    assert.match(m.bossLine, /look right/);
    assert.match(m.bossLine, /small part/);
  });
  test('could-not-check is never presented as a pass or a fail', () => {
    const m = C.reportModel('example.com.au', [mk('spf', 'pass'), mk('cert', 'unknown')], 'today');
    assert.deepEqual(m.unknown, ['cert']);
    assert.match(m.bossLine, /not a clean bill of health/);
    assert.doesNotMatch(m.cta.heading, /fixing/);
  });
  test('report and page carry no personal branding and keep the honesty lines', () => {
    const src = read('public/domain-check-report.js') + read('src/pages/check-your-domain.astro');
    assert.doesNotMatch(src, /\bMatt\b|Nicholas|linkedin/i);
    assert.match(read('public/domain-check-report.js'), /not an audit, a security assessment/);
    assert.match(read('src/pages/check-your-domain.astro'), /dc-pdf/);
  });
});

describe('SPF advice does not risk blocking real email', () => {
  test('fixes say to list every sender and start with ~all', () => {
    for (const recs of [['v=spf1 +all'], ['v=spf1 ?all'], ['v=spf1 include:a.com'], []]) {
      const r = C.checkSpf(recs, { receivesMail: true });
      assert.ok(r.fix, 'has fix');
      assert.match(r.fix, /every service that genuinely sends email/);
      assert.match(r.fix, /~all/);
      assert.doesNotMatch(r.fix, /^Change the ending to -all/);
    }
  });
  test('control label is spelled out', () => {
    assert.equal(C.controlLabel('ISO 27001 A.5.14'), 'Related ISO 27001 control: A.5.14');
  });
});
