/**
 * Compliance365 Checkpoint — threat intel feed proxy
 *
 * Serves a filtered, tagged slice of the U.S. Cybersecurity and
 * Infrastructure Security Agency's (CISA) Known Exploited
 * Vulnerabilities (KEV) catalog — the closest thing to a single,
 * authoritative "this is being actively exploited right now" feed
 * that's public, free, and stable enough to build a client-side panel
 * on. Checkpoint's own posture checks only ever read a client's own
 * Microsoft 365 tenant (see graph.js); this is the one piece of the app
 * that looks OUTWARD, at the general threat landscape, rather than at
 * any one tenant — so it deliberately never receives or needs a Graph
 * token, a tenant ID, or anything else about the caller. Every browser
 * hitting this endpoint gets the exact same response.
 *
 * "Customised for industry and technical stack" (see the Threat intel
 * view in public/checkpoint/app.js) happens entirely CLIENT-SIDE, in
 * lib.js's rankThreatIntelItems() — this Lambda only tags each entry
 * with a small set of generic topic tags (see TAG_RULES below); the
 * browser already knows the signed-in tenant's declared industry
 * (orgIndustry) and self-declared tech stack (orgTechStack) and uses
 * those tags to sort "relevant to you" to the top. Nothing about a
 * client's industry or stack is ever sent to this endpoint, and nothing
 * this endpoint returns is tenant-specific — it's safe to cache and
 * safe to over-share, unlike every other Lambda in this directory.
 *
 * Deploy steps:
 *   1. Create a new Lambda function (Node.js 20.x runtime)
 *   2. Paste this file as index.mjs (or zip and upload)
 *   3. Rename the handler to `index.handler`
 *   4. No environment variables and no Entra app registration needed —
 *      this Lambda calls no Microsoft API and holds no secret.
 *   5. Add an API Gateway HTTP API trigger: GET /threat-intel
 *   6. Enable CORS on the route:
 *        Allow-Origin: https://www.compliance365.com.au
 *        Allow-Methods: GET, OPTIONS
 *      The CORS headers this file returns do NOT apply once the gateway
 *      handles CORS — it strips them. See lambda/CORS.md; verify with
 *      `npm run check:cors` rather than assuming.
 *   6b. Configuration -> General configuration -> Edit -> Timeout: 10
 *       sec. AWS's 3-second default is not enough to fetch and parse
 *       CISA's KEV catalog from ap-southeast-2 on a cold start; left at
 *       3s the invocation times out before the try/catch below ever
 *       runs, and API Gateway reports a bare 500 with no detail.
 *   7. Copy the endpoint URL into public/checkpoint/config.js's
 *      threatIntelUrl. Leave it blank and this feature is simply never
 *      attempted — the Threat intel view shows its "not configured"
 *      state, exactly like every other optional endpoint in this repo.
 */

const KEV_URL = 'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json';
const MAX_AGE_DAYS = 180;
const MAX_ITEMS = 40;
const WIDE_MAX_ITEMS = 80;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // a warm container re-serves this from memory instead of re-fetching CISA on every page load across every tenant

/* Vendors an M365-centric SMB/mid-market IT stack is actually likely to
   run. CISA's KEV catalog lists thousands of entries across every
   vendor imaginable — most of them (a niche industrial sensor brand, a
   consumer router nobody here runs) would just be noise in a panel
   meant to be scanned in a few seconds. A curated allowlist, not a
   claim that these are the only vendors that matter: it's the
   difference between a useful ~15-item list and an unreadable
   thousand-item one. */
const VENDOR_ALLOWLIST = [
  'microsoft', 'cisco', 'fortinet', 'ivanti', 'citrix', 'vmware', 'palo alto',
  'sonicwall', 'f5', 'juniper', 'check point', 'barracuda', 'apple', 'google',
  'mozilla', 'adobe', 'oracle', 'atlassian', 'zoho', 'progress software',
  'progress', 'fortra', 'accellion', 'qnap', 'synology', 'schneider electric',
  'siemens', 'rockwell automation', 'd-link', 'netgear', 'draytek', 'zyxel',
  'watchguard', 'sophos', 'pulse secure', 'sap', 'ibm', 'veeam', 'zimbra'
];

/* The wider feed (1.309.7). Only a request that asks for it (?feed=wide, which
   Checkpoint 1.309.7 and later send) gets these extra vendors and the larger cap.
   Every other request, including every older Checkpoint, gets exactly the reply
   it always had: the vendor list above and the newest 40. A comparison with
   CISA's own list found most recent entries were being hidden: remote-support
   and IT-management tools, backup and phone-system vendors that small and
   mid-sized organisations and their managed service providers run. */
const WIDE_EXTRA_VENDORS = [
  'connectwise', 'kaseya', 'solarwinds', 'servicenow', 'mitel', 'acronis', 'trend micro',
  'dell', 'hewlett packard', 'commvault', 'teamviewer', '3cx', 'wordpress', 'gitlab',
  'jenkins', 'splunk', 'red hat', 'openssl', 'samsung'
];

/* Topic tags, matched against "<vendorProject> <product>" lowercased.
   Order doesn't matter — an entry can (and often should) carry more
   than one tag, since lib.js's rankThreatIntelItems() (browser side)
   only cares whether ANY tag matches a tenant's declared stack or
   industry, not which. */
/* Exported so test/threat-intel-lambda.test.mjs can enumerate the tags
   and assert each one is actually reachable from a vendor/product
   string as CISA really writes it. A rule whose match terms never fire
   is invisible otherwise: it costs nothing, throws nothing, and simply
   stops a whole category of advisory from ever being marked relevant. */
export const TAG_RULES = [
  { tag: 'microsoft', match: ['microsoft'] },
  /* 'entra' and 'azure ad' are both here because Microsoft renamed
     Azure AD to Entra ID in 2023 and CISA writes whichever name the
     advisory used — an entry for Entra ID matched none of the original
     terms, so cloud identity tagged as 'microsoft' alone while the
     on-premises equivalent tagged 'identity' too. */
  { tag: 'identity', match: ['active directory', 'ad fs', 'adfs', 'identity', 'entra', 'azure ad', 'okta', 'duo ', 'ping identity'] },
  { tag: 'network-edge', match: ['cisco', 'fortinet', 'ivanti', 'citrix', 'palo alto', 'sonicwall', 'f5', 'juniper', 'check point', 'barracuda', 'watchguard', 'sophos', 'pulse secure', 'zyxel', 'draytek', 'd-link'] },
  { tag: 'virtualization', match: ['vmware', 'hyper-v', 'hypervisor', 'esxi', 'nutanix'] },
  { tag: 'ics-ot', match: ['schneider electric', 'siemens', 'rockwell automation', 'honeywell', 'mitsubishi electric', 'delta electronics', 'moxa'] },
  { tag: 'storage-nas', match: ['qnap', 'synology', 'netgear'] },
  /* 'chromium' as well as 'chrome': CISA files these as "Google /
     Chromium V8", and "chromium" does not contain the substring
     "chrome". Every Chromium entry in the catalogue therefore fell
     through to 'general' and this rule matched nothing at all, which
     cost the three industry profiles that list 'browser'. */
  { tag: 'browser', match: ['chrome', 'chromium', 'firefox', 'safari', 'edge browser'] },
  { tag: 'collaboration', match: ['atlassian', 'confluence', 'jira', 'zimbra'] },
  { tag: 'file-transfer', match: ['progress software', 'moveit', 'fortra', 'goanywhere', 'accellion'] }
];

/* Pure — exported for testing without a network call. Always returns at
   least ['general'] so nothing in the browser renders with an empty tag
   list. */
export function tagEntry(vendorProject, product) {
  const haystack = (String(vendorProject || '') + ' ' + String(product || '')).toLowerCase();
  const tags = TAG_RULES.filter((r) => r.match.some((m) => haystack.indexOf(m) !== -1)).map((r) => r.tag);
  return tags.length ? tags : ['general'];
}

function isAllowedVendor(vendorProject, wide) {
  const v = String(vendorProject || '').toLowerCase();
  return (wide ? VENDOR_ALLOWLIST.concat(WIDE_EXTRA_VENDORS) : VENDOR_ALLOWLIST).some((allowed) => v.indexOf(allowed) !== -1);
}

/* Pure — the entire "what does CISA's raw feed become for this app"
   decision, exported for testing against fixture JSON (real or
   malformed) without a network call. Never throws: a feed that doesn't
   parse the way this function expects returns an empty item list rather
   than propagating an error, which is what lets the caller fall back to
   whatever it already had cached instead of a 500. */
export function shapeKevResponse(raw, opts) {
  opts = opts || {};
  const maxAgeDays = opts.maxAgeDays || MAX_AGE_DAYS;
  const maxItems = opts.maxItems || (opts.wide ? WIDE_MAX_ITEMS : MAX_ITEMS);
  const now = opts.now ? new Date(opts.now) : new Date();
  const cutoff = new Date(now.getTime() - maxAgeDays * 24 * 60 * 60 * 1000);

  const vulns = (raw && Array.isArray(raw.vulnerabilities)) ? raw.vulnerabilities : [];
  const items = [];
  for (const v of vulns) {
    if (!v || typeof v !== 'object') continue;
    if (!isAllowedVendor(v.vendorProject, opts.wide)) continue;
    const added = new Date(v.dateAdded);
    if (isNaN(added.getTime()) || added < cutoff) continue;
    items.push({
      cveId: String(v.cveID || ''),
      vendor: String(v.vendorProject || ''),
      product: String(v.product || ''),
      name: String(v.vulnerabilityName || v.cveID || ''),
      description: String(v.shortDescription || ''),
      dateAdded: v.dateAdded,
      dueDate: v.dueDate || '',
      requiredAction: String(v.requiredAction || '').slice(0, 400),
      knownRansomwareUse: String(v.knownRansomwareCampaignUse || '').toLowerCase() === 'known',
      tags: tagEntry(v.vendorProject, v.product),
      url: v.cveID ? 'https://nvd.nist.gov/vuln/detail/' + v.cveID : ''
    });
  }
  items.sort((a, b) => String(b.dateAdded).localeCompare(String(a.dateAdded)));
  return items.slice(0, maxItems);
}

/* Two caches, one for each kind of reply, so a wide reply can never be served to
   a request that did not ask for it, or the other way round. */
const caches = { standard: { at: 0, items: [] }, wide: { at: 0, items: [] } };
let rawCache = { at: 0, raw: null };

export function feedKind(event) {
  const q = (event && event.queryStringParameters) || {};
  return String(q.feed || '').toLowerCase() === 'wide' ? 'wide' : 'standard';
}

async function loadItems(kind) {
  const cache = caches[kind];
  if (Date.now() - cache.at < CACHE_TTL_MS && cache.items.length) return cache.items;
  let raw;
  if (rawCache.raw && Date.now() - rawCache.at < CACHE_TTL_MS) raw = rawCache.raw;
  else {
    const res = await fetch(KEV_URL);
    if (!res.ok) throw new Error('CISA KEV fetch failed: ' + res.status);
    raw = await res.json();
    rawCache = { at: Date.now(), raw };
  }
  const items = shapeKevResponse(raw, { wide: kind === 'wide' });
  caches[kind] = { at: Date.now(), items };
  return items;
}

export const handler = async (event) => {
  const origin = event.headers?.origin || event.headers?.Origin || '';
  const allowed = [
    'https://www.compliance365.com.au',
    'http://localhost:4321',
    'http://localhost:3000',
  ];
  const corsHeaders = {
    'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : allowed[0],
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Content-Type': 'application/json',
  };

  if (event.requestContext?.http?.method === 'OPTIONS' || event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: corsHeaders, body: '' };
  }

  try {
    const kind = feedKind(event);
    const items = await loadItems(kind);
    const cache = caches[kind];
    return { statusCode: 200, headers: corsHeaders, body: JSON.stringify({ updatedAt: new Date(cache.at).toISOString(), items }) };
  } catch (e) {
    // Serve whatever's cached, even if stale, rather than an error — this
    // is a "nice to have" panel, never something a practitioner's workflow
    // depends on (the "manual is never a failure" design note that runs
    // through this whole app applies here too: a feed outage degrades to
    // stale or empty, never to a broken view).
    const cache = caches[feedKind(event)];
    if (cache.items.length) {
      return { statusCode: 200, headers: corsHeaders, body: JSON.stringify({ updatedAt: new Date(cache.at).toISOString(), items: cache.items, stale: true }) };
    }
    console.error('threat-intel: failed to load KEV feed:', e && e.message ? e.message : e);
    return { statusCode: 200, headers: corsHeaders, body: JSON.stringify({ updatedAt: null, items: [] }) };
  }
};
