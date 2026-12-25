// The threat intel feed (1.309.7): older Checkpoints (1.281.1 and the like) must get exactly the reply they
// always got. Only a request that asks for ?feed=wide gets the wider vendor list and the newest 80.
// test/helpers/threat-intel-lambda-1308-1.mjs is the Lambda as it stood before the wider feed.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

const day = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
const entry = (i, vendor) => ({ cveID: 'CVE-2026-' + (1000 + i), vendorProject: vendor, product: 'P' + i, vulnerabilityName: 'n' + i, shortDescription: 'd', dateAdded: day(i % 170), dueDate: day(-10), requiredAction: 'Patch', knownRansomwareCampaignUse: 'Unknown' });
const vendors = ['Microsoft', 'Mitel', 'Cisco', 'Acronis', 'Acme Widgets', 'Fortinet', 'ConnectWise'];
const vulns = Array.from({ length: 300 }, (_, i) => entry(i, vendors[i % vendors.length]));
let fetches = 0;
globalThis.fetch = async () => { fetches++; return { ok: true, json: async () => ({ vulnerabilities: vulns }) }; };

const fresh = async (path) => import(path + '?' + Math.random());
const call = async (mod, q) => { const r = await mod.handler({ headers: {}, queryStringParameters: q }); return JSON.parse(r.body); };
const ids = (b) => b.items.map((i) => i.cveId);

describe('threat intel feed: standard and wide replies', () => {
  test('a request that does not ask for the wide feed gets exactly the reply the old Lambda gave', async () => {
    const oldMod = await fresh('./helpers/threat-intel-lambda-1308-1.mjs');
    const mod = await fresh('../lambda/threat-intel.js');
    const before = await call(oldMod, undefined);
    for (const q of [undefined, null, {}, { feed: '' }, { feed: 'standard' }, { feed: 'other' }, { x: 'wide' }]) {
      const now = await call(mod, q);
      assert.deepEqual(now.items, before.items, JSON.stringify(q));
      assert.equal(now.items.length, 40);
      assert.ok(!now.items.some((i) => /mitel|acronis|connectwise/i.test(i.vendor)), 'no vendor from the wider list');
    }
  });
  test('?feed=wide gets the wider vendor list and up to 80', async () => {
    const mod = await fresh('../lambda/threat-intel.js');
    const wide = await call(mod, { feed: 'wide' });
    assert.equal(wide.items.length, 80);
    assert.ok(wide.items.some((i) => /mitel/i.test(i.vendor)) && wide.items.some((i) => /acronis/i.test(i.vendor)));
    assert.ok(!wide.items.some((i) => /acme/i.test(i.vendor)), 'an unrelated vendor is still dropped');
    assert.deepEqual((await call(mod, { feed: 'WIDE' })).items, wide.items);
  });
  test('caching cannot mix the two replies, in either order, and CISA is fetched once', async () => {
    const oldMod = await fresh('./helpers/threat-intel-lambda-1308-1.mjs');
    const expected = ids(await call(oldMod, undefined));
    for (const order of [['wide', undefined, 'wide', undefined], [undefined, 'wide', undefined, 'wide']]) {
      const mod = await fresh('../lambda/threat-intel.js');
      fetches = 0; let wideIds = null;
      for (const f of order) {
        const b = await call(mod, f ? { feed: f } : undefined);
        if (f) { assert.equal(b.items.length, 80); wideIds = wideIds || ids(b); assert.deepEqual(ids(b), wideIds); }
        else assert.deepEqual(ids(b), expected);
      }
      assert.equal(fetches, 1, 'one fetch of CISA serves both');
    }
  });
  test('an outage serves each kind its own last good reply', async () => {
    const mod = await fresh('../lambda/threat-intel.js');
    const std = await call(mod, undefined), wide = await call(mod, { feed: 'wide' });
    const realNow = Date.now; Date.now = () => realNow() + 7 * 3600 * 1000; // past the cache time
    const realFetch = globalThis.fetch; globalThis.fetch = async () => ({ ok: false, status: 503 });
    try {
      const s2 = await call(mod, undefined), w2 = await call(mod, { feed: 'wide' });
      assert.deepEqual(ids(s2), ids(std)); assert.deepEqual(ids(w2), ids(wide)); assert.equal(s2.stale, true); assert.equal(w2.stale, true);
    } finally { Date.now = realNow; globalThis.fetch = realFetch; }
  });
});
