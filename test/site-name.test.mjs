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
