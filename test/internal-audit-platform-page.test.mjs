// The internal audit page for teams already on a compliance platform
// (Drata, Vanta, Secureframe). It sells the normal internal audit service
// at the normal day rate, so it must not invent a separate product or
// price, must stay anonymous, and must be reachable from the site.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const FILE = 'src/pages/resources/internal-audit-on-a-compliance-platform.astro';
const SLUG = 'internal-audit-on-a-compliance-platform';

test('title and description fit what Google shows', () => {
  const src = read(FILE);
  const title = src.match(/const pageTitle = '([^']+)'/)[1];
  const desc = src.match(/const pageDesc =\s*'([^']+)'/)[1];
  assert.match(title, /Internal Audit/);
  assert.match(title, /Drata/);
  assert.match(title, /Vanta/);
  assert.ok(title.length <= 65, `title ${title.length}`);
  assert.ok(desc.length <= 160, `description ${desc.length}`);
});

test('uses the normal day rate, not a separate price', () => {
  const src = read(FILE);
  assert.match(src, /CONSULTING_DAY_RATE/);
  assert.doesNotMatch(src, /\$\d/, 'prices come from pricing.js, never hard-coded');
  assert.match(src, /fixed price/i);
});

test('answers the questions people ask, with the facts right', () => {
  const src = read(FILE);
  assert.match(src, /FAQPage/);
  assert.match(src, /clause 9\.2/i);
  assert.match(src, /17021-1/, 'a certification body cannot do your internal audit');
  assert.match(src, /not affiliated/);
});

test('never names or shows the owner', () => {
  const src = read(FILE);
  assert.doesNotMatch(src, /Matt|Nicholas|linkedin\.com\/in\//i);
});

test('is linked from the resources hub, related resources, the service page and llms.txt', () => {
  for (const p of ['src/pages/resources/index.astro', 'src/components/RelatedResources.astro', 'src/pages/services/internal-audit.astro', 'public/llms.txt']) {
    assert.match(read(p), new RegExp(SLUG), `${p} links the page`);
  }
});
