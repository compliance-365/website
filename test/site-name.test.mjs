import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync('src/layouts/BaseLayout.astro', 'utf8');

test('WebSite structured data names the site "Compliance365" with alternate names', () => {
  const block = src.slice(src.indexOf('const WEBSITE = {'), src.indexOf("if (VARIANT === 'intl') delete WEBSITE"));
  assert.match(block, /"name": "Compliance365"/);
  assert.match(block, /"alternateName": \[[^\]]*"Compliance 365"/);
  assert.match(block, /"url": SITE_ORIGIN/);
});

test('og:site_name is Compliance365', () => {
  assert.match(src, /og:site_name" content="Compliance365"/);
});

// Only a certification body certifies. Titles must say we consult or help
// you get certified, not that the page is "X Certification | Brand".
import { readdirSync, statSync } from 'node:fs';
function walk(d) { return readdirSync(d).flatMap(f => { const p = d + '/' + f; return statSync(p).isDirectory() ? walk(p) : [p]; }); }
test('no bare "X Certification" page titles on service and location pages', () => {
  const files = [...walk('src/pages/services'), ...walk('src/pages/locations')].filter(f => f.endsWith('.astro'));
  for (const f of files) {
    const s = readFileSync(f, 'utf8');
    const t = (s.match(/const pageTitle = '([^']+)'/) || s.match(/\btitle="([^"]+)"/) || [])[1];
    if (!t) continue;
    assert.doesNotMatch(t, /Certification (Australia|Brisbane|Sydney|Melbourne|Perth|Adelaide|Canberra)\b(?! Consulting)/, `${f}: ${t}`);
    assert.doesNotMatch(t, /: Certification\b/, `${f}: ${t}`);
    assert.doesNotMatch(t, /Certification \|/, `${f}: ${t}`);
    assert.ok(t.length <= 65, `${f}: ${t.length}`);
  }
});

// The animated explainer pages must not carry the claims removed from the site.
test('brand explainer pages carry no unsupported claims', () => {
  for (const f of ['public/brand-explainer.html', 'public/brand-explainer-vertical.html']) {
    const s = readFileSync(f, 'utf8');
    assert.doesNotMatch(s, /first-time pass|FIRST-TIME|one hundred percent|60.80%|Big 4|Big Four|eighty percent/i, f);
    assert.match(s, /10–14/, f);
  }
});
