/**
 * Compliance365 free "Check your domain" tool: website certificate and HTTPS facts.
 *
 * A browser cannot read another site's TLS certificate, so this Lambda does
 * the one thing the page cannot: it opens a TLS connection to the website the
 * visitor typed in and reports what it sees (certificate trusted or not, expiry,
 * protocol, key size), whether http:// redirects to https://, and whether the
 * site sends an HSTS header. Certificate verification stays ON: if the site's
 * certificate is not trusted, the connection fails and the error code tells us why
 * (expired, self-signed, wrong name, incomplete chain), so we never exchange
 * anything with a site we could not verify. The page turns those facts into plain-English
 * findings (public/domain-check.js, checkWebsite). SPF, DMARC and DKIM are
 * looked up in the browser and never come here.
 *
 * It also answers ?mode=subdomains (Checkpoint's Outside view): the host
 * names under a domain that appear in public certificate records, read from
 * crt.sh (free, public). Names only; nothing is connected to.
 *
 * It holds no secret, calls no paid service and stores nothing. It is a public
 * endpoint that connects to a name a stranger supplies, so it is built to be
 * hard to misuse:
 *   - Only a valid public hostname is accepted: no IP addresses, no ports, no
 *     single-label or internal-looking names.
 *   - The name is resolved here, EVERY resolved address must be a public one
 *     (loopback, private, link-local including the cloud metadata address,
 *     carrier-grade NAT, multicast, reserved and IPv4-mapped IPv6 are refused),
 *     and the connection is then made to that address, not the name, so a DNS
 *     answer cannot change between the check and the connection (DNS rebinding).
 *   - Only ports 443 and 80. Redirects are read, never followed.
 *   - Short timeouts and a small cap on bytes read.
 *   - Nothing from the target is echoed back except the fields below, so it
 *     cannot be used to read content from a site.
 *   - A per-address rate limit and a short result cache in memory, and the
 *     deploy notes set API Gateway throttling as the real limit.
 *
 * Deploy: see lambda/DEPLOY-DOMAIN-CHECK.md.
 */
import dns from 'node:dns/promises';
import net from 'node:net';
import tls from 'node:tls';

const ALLOWED_ORIGINS = [
  'https://www.compliance365.com.au',
  'http://localhost:4321',
  'http://localhost:3000',
];
const CONNECT_TIMEOUT_MS = 4000;
const READ_TIMEOUT_MS = 4000;
const MAX_HEADER_BYTES = 16384;
const CACHE_TTL_MS = 10 * 60 * 1000;
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX = 8;

const cache = new Map();   // host -> { at, body }
const hits = new Map();    // ip -> [timestamps]
const ctCache = new Map(); // domain -> { at, body }
const ctHits = new Map();  // ip -> [timestamps] (its own limit: certificate-record lookups are slower)
const CT_URL = 'https://crt.sh/';
const CT_TIMEOUT_MS = 10000;
const CT_CACHE_TTL_MS = 60 * 60 * 1000;
const CT_RATE_MAX = 12;
const CT_MAX_NAMES = 500;

/* ---------- validation ---------- */

export function validHostname(input) {
  const s = String(input == null ? '' : input).trim().toLowerCase();
  if (!s || s.length > 253) return null;
  if (net.isIP(s)) return null;
  if (/[^a-z0-9.-]/.test(s)) return null;
  const labels = s.split('.');
  if (labels.length < 2) return null;
  for (const l of labels) if (!/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(l)) return null;
  if (/^[0-9]+$/.test(labels[labels.length - 1])) return null;
  if (/(^|\.)(localhost|local|internal|lan|home|corp|intranet|test|invalid|example|onion|arpa)$/.test(s)) return null;
  return s;
}

/* True only for an address that is routable on the public internet. */
export function isPublicIp(ip) {
  const v = net.isIP(ip);
  if (v === 4) return isPublicV4(ip);
  if (v === 6) {
    const s = ip.toLowerCase();
    // IPv4-mapped (::ffff:a.b.c.d) and IPv4-compatible forms: judge the embedded IPv4.
    const mapped = /^::(?:ffff:)?(\d+\.\d+\.\d+\.\d+)$/.exec(s);
    if (mapped) return isPublicV4(mapped[1]);
    const mappedHex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(s);
    if (mappedHex) {
      const a = parseInt(mappedHex[1], 16), b = parseInt(mappedHex[2], 16);
      return isPublicV4(`${a >> 8}.${a & 255}.${b >> 8}.${b & 255}`);
    }
    if (s === '::' || s === '::1') return false;
    const first = parseInt(s.split(':')[0] || '0', 16);
    if ((first & 0xffc0) === 0xfe80) return false;          // fe80::/10 link-local
    if ((first & 0xfe00) === 0xfc00) return false;          // fc00::/7 unique local
    if ((first & 0xff00) === 0xff00) return false;          // ff00::/8 multicast
    if (s.startsWith('2001:db8')) return false;             // documentation
    if (s.startsWith('64:ff9b')) return false;              // NAT64
    if (s.startsWith('2002:')) return false;                // 6to4 (embeds IPv4; refuse)
    if (s.startsWith('100:')) return false;                 // discard-only
    // Only global unicast 2000::/3 is acceptable.
    return (first & 0xe000) === 0x2000;
  }
  return false;
}
function isPublicV4(ip) {
  const p = ip.split('.').map(Number);
  if (p.length !== 4 || p.some((n) => !(n >= 0 && n <= 255))) return false;
  const [a, b, c] = p;
  if (a === 0 || a === 10 || a === 127) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;       // CGNAT
  if (a === 169 && b === 254) return false;                 // link-local, cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return false;
  if (a === 192 && b === 88 && c === 99) return false;
  if (a === 192 && b === 168) return false;
  if (a === 198 && (b === 18 || b === 19)) return false;
  if (a === 198 && b === 51 && c === 100) return false;
  if (a === 203 && b === 0 && c === 113) return false;
  if (a >= 224) return false;                               // multicast, reserved, broadcast
  return true;
}

/* ---------- parsing ---------- */

export function parseHeaders(raw) {
  const text = String(raw);
  const end = text.indexOf('\r\n\r\n');
  const head = end === -1 ? text : text.slice(0, end);
  const lines = head.split('\r\n');
  const m = /^HTTP\/\d(?:\.\d)?\s+(\d{3})/.exec(lines[0] || '');
  const headers = {};
  for (const l of lines.slice(1)) {
    const i = l.indexOf(':');
    if (i > 0) headers[l.slice(0, i).trim().toLowerCase()] = l.slice(i + 1).trim();
  }
  return { status: m ? Number(m[1]) : null, headers };
}

export function parseHsts(value) {
  if (!value) return { present: false };
  const age = /max-age\s*=\s*"?(\d+)"?/i.exec(value);
  return {
    present: !!age,
    maxAge: age ? Number(age[1]) : null,
    includeSubDomains: /includesubdomains/i.test(value),
    preload: /;\s*preload/i.test(value),
  };
}

export function redirectsToHttps(status, location, host) {
  if (![301, 302, 303, 307, 308].includes(status) || !location) return false;
  try {
    const u = new URL(location, 'http://' + host + '/');
    return u.protocol === 'https:';
  } catch { return false; }
}

function certFacts(cert) {
  if (!cert || !cert.valid_to) return {};
  const to = new Date(cert.valid_to).getTime();
  const out = {
    validFrom: new Date(cert.valid_from).toISOString(),
    validTo: new Date(cert.valid_to).toISOString(),
    daysLeft: Number.isFinite(to) ? Math.floor((to - Date.now()) / 86400000) : null,
    issuer: cert.issuer ? String(cert.issuer.O || cert.issuer.CN || '').slice(0, 80) : '',
    subject: cert.subject ? String(cert.subject.CN || '').slice(0, 120) : '',
  };
  if (cert.bits) out.keyBits = cert.bits;
  if (cert.asn1Curve || cert.nistCurve) { out.keyType = 'EC'; }
  else if (cert.modulus || cert.bits) out.keyType = 'RSA';
  return out;
}

/* ---------- network ---------- */

async function resolvePublic(host) {
  const found = [];
  for (const type of ['resolve4', 'resolve6']) {
    try { found.push(...(await dns[type](host))); } catch { /* none of this type */ }
  }
  if (!found.length) return { error: 'no-address' };
  if (!found.every(isPublicIp)) return { error: 'not-public' };
  return { addresses: found };
}

export function isCertError(code) {
  return /^(CERT_|ERR_TLS_CERT|DEPTH_ZERO|SELF_SIGNED|UNABLE_TO_(GET|VERIFY)|HOSTNAME_MISMATCH|ERR_SSL_.*CERT)/.test(String(code || ''));
}

function tlsProbe(ip, host) {
  return new Promise((resolve) => {
    const facts = { reachable: false };
    let settled = false, buf = '';
    const done = (extra) => { if (settled) return; settled = true; try { sock.destroy(); } catch {} resolve({ ...facts, ...extra }); };
    const sock = tls.connect({ host: ip, port: 443, servername: host, rejectUnauthorized: true, minVersion: 'TLSv1.2', timeout: CONNECT_TIMEOUT_MS }, () => {
      facts.reachable = true;
      facts.authorized = true; // verification is on, so a connection that opens is a trusted one
      facts.protocol = sock.getProtocol() || '';
      const cert = sock.getPeerCertificate(false);
      Object.assign(facts, certFacts(cert));
      sock.write(`HEAD / HTTP/1.1\r\nHost: ${host}\r\nUser-Agent: Compliance365-domain-check\r\nAccept: */*\r\nConnection: close\r\n\r\n`);
    });
    sock.setTimeout(READ_TIMEOUT_MS, () => done({ ...(facts.reachable ? {} : { error: 'timeout' }) }));
    sock.on('data', (d) => {
      buf += d.toString('latin1');
      if (buf.includes('\r\n\r\n') || buf.length > MAX_HEADER_BYTES) {
        const { status, headers } = parseHeaders(buf.slice(0, MAX_HEADER_BYTES));
        done({ status, hsts: parseHsts(headers['strict-transport-security']) });
      }
    });
    sock.on('error', (e) => {
      if (!facts.reachable && isCertError(e && e.code)) {
        // The server answered but its certificate is not trusted. Verification stays on, so
        // we never talk to a site we cannot verify; the error code is all we report.
        return done({ reachable: true, authorized: false, authError: String(e.code).slice(0, 60) });
      }
      done({ ...(facts.reachable ? {} : { error: String(e && e.code || 'connect-failed').slice(0, 40) }) });
    });
    sock.on('close', () => done({}));
  });
}

function httpProbe(ip, host) {
  return new Promise((resolve) => {
    let settled = false, buf = '';
    const done = (r) => { if (settled) return; settled = true; try { sock.destroy(); } catch {} resolve(r); };
    const sock = net.connect({ host: ip, port: 80, timeout: CONNECT_TIMEOUT_MS }, () => {
      sock.write(`HEAD / HTTP/1.1\r\nHost: ${host}\r\nUser-Agent: Compliance365-domain-check\r\nAccept: */*\r\nConnection: close\r\n\r\n`);
    });
    sock.setTimeout(READ_TIMEOUT_MS, () => done({ reachable: false }));
    sock.on('data', (d) => {
      buf += d.toString('latin1');
      if (buf.includes('\r\n\r\n') || buf.length > MAX_HEADER_BYTES) {
        const { status, headers } = parseHeaders(buf.slice(0, MAX_HEADER_BYTES));
        done({ reachable: true, status, toHttps: redirectsToHttps(status, headers.location, host) });
      }
    });
    sock.on('error', () => done({ reachable: false }));
    sock.on('close', () => done({ reachable: false }));
  });
}

export async function checkHost(requested) {
  let host = requested;
  let r = await resolvePublic(host);
  if (r.error === 'no-address' && !host.startsWith('www.')) {
    const www = 'www.' + host;
    const r2 = await resolvePublic(www);
    if (!r2.error) { host = www; r = r2; }
  }
  if (r.error) return { requestedHost: requested, host, error: r.error };
  // Pin to the first public address we resolved; the name is never used to connect.
  const ip = r.addresses[0];
  const [https, httpRedirect] = await Promise.all([tlsProbe(ip, host), httpProbe(ip, host)]);
  const { hsts, status, ...httpsFacts } = https;
  return {
    requestedHost: requested, host, checkedAt: new Date().toISOString(),
    https: httpsFacts, httpRedirect, hsts: hsts || { present: false },
  };
}

/* ---------- public subdomains (Checkpoint Outside view, 1.301.0) ----------
 * mode=subdomains returns the host names under a domain that appear in
 * public certificate records (crt.sh, free). It reads only information
 * anyone can read there, connects to nothing of the domain's, and returns
 * names only. Checkpoint asks it only for domains the signed-in Microsoft 365
 * tenant has verified; the answer is public data either way. */
export function parseCtNames(rows, domain) {
  const d = String(domain).toLowerCase();
  const seen = new Set();
  for (const r of Array.isArray(rows) ? rows : []) {
    for (let n of String(r && r.name_value || '').split(/\s+/)) {
      n = n.trim().toLowerCase().replace(/^\*\./, '').replace(/\.$/, '');
      if (!n || n === d || n.length > 253) continue;
      if (!n.endsWith('.' + d)) continue;
      if (!/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/.test(n)) continue;
      seen.add(n);
      if (seen.size >= CT_MAX_NAMES) break;
    }
    if (seen.size >= CT_MAX_NAMES) break;
  }
  return [...seen].sort();
}

export async function fetchCtNames(domain, fetchImpl = fetch) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), CT_TIMEOUT_MS);
  try {
    const res = await fetchImpl(CT_URL + '?q=' + encodeURIComponent('%.' + domain) + '&output=json', { signal: ctl.signal, headers: { 'User-Agent': 'Compliance365-outside-view' } });
    if (!res.ok) return { error: 'ct-unavailable' };
    const text = await res.text();
    if (text.length > 20 * 1024 * 1024) return { error: 'ct-too-large' };
    let rows;
    try { rows = JSON.parse(text); } catch { return { error: 'ct-unavailable' }; }
    return { names: parseCtNames(rows, domain) };
  } catch { return { error: 'ct-unavailable' }; } finally { clearTimeout(timer); }
}

/* ---------- rate limit ---------- */

export function rateLimited(ip, now = Date.now(), store = hits, max = RATE_MAX) {
  const list = (store.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  list.push(now);
  store.set(ip, list);
  if (store.size > 5000) for (const [k, v] of store) if (!v.some((t) => now - t < RATE_WINDOW_MS)) store.delete(k);
  return list.length > max;
}

/* ---------- handler ---------- */

export const handler = async (event) => {
  const origin = event.headers?.origin || event.headers?.Origin || '';
  const cors = {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  };
  const method = event.requestContext?.http?.method || event.httpMethod;
  if (method === 'OPTIONS') return { statusCode: 204, headers: cors, body: '' };
  if (method !== 'GET') return { statusCode: 405, headers: cors, body: JSON.stringify({ error: 'method' }) };
  // Browsers always send Origin on this cross-origin call. Refuse other callers.
  if (!ALLOWED_ORIGINS.includes(origin)) return { statusCode: 403, headers: cors, body: JSON.stringify({ error: 'origin' }) };

  const host = validHostname(event.queryStringParameters?.domain);
  if (!host) return { statusCode: 400, headers: cors, body: JSON.stringify({ error: 'domain' }) };

  const ip = event.requestContext?.http?.sourceIp || 'unknown';

  if (event.queryStringParameters?.mode === 'subdomains') {
    if (rateLimited(ip, Date.now(), ctHits, CT_RATE_MAX)) return { statusCode: 429, headers: cors, body: JSON.stringify({ error: 'rate' }) };
    const seen = ctCache.get(host);
    if (seen && Date.now() - seen.at < CT_CACHE_TTL_MS) return { statusCode: 200, headers: cors, body: seen.body };
    const r = await fetchCtNames(host);
    if (r.error) return { statusCode: 502, headers: cors, body: JSON.stringify({ error: r.error }) };
    const body = JSON.stringify({ domain: host, names: r.names, source: 'crt.sh', checkedAt: new Date().toISOString() });
    ctCache.set(host, { at: Date.now(), body });
    if (ctCache.size > 200) ctCache.delete(ctCache.keys().next().value);
    return { statusCode: 200, headers: cors, body };
  }

  if (rateLimited(ip)) return { statusCode: 429, headers: cors, body: JSON.stringify({ error: 'rate' }) };

  const hit = cache.get(host);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return { statusCode: 200, headers: cors, body: hit.body };

  try {
    const result = await checkHost(host);
    const body = JSON.stringify(result);
    cache.set(host, { at: Date.now(), body });
    if (cache.size > 500) cache.delete(cache.keys().next().value);
    return { statusCode: 200, headers: cors, body };
  } catch (e) {
    console.error('domain-check failed', e && e.code ? e.code : 'error'); // never log the domain
    return { statusCode: 502, headers: cors, body: JSON.stringify({ error: 'check-failed' }) };
  }
};
