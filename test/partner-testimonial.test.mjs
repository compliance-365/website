// Callum's (CBDM) testimonial on the home page. He is named; nobody from
// Compliance365 is (the site names no one from the firm). It is not marked up
// as a client Review.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const home = readFileSync(new URL('../src/pages/index.astro', import.meta.url), 'utf8');
const start = home.indexOf('<figure class="partner-quote"');
const block = home.slice(start, home.indexOf('</figure>', start));

test('home page carries the testimonial in the Why Compliance365 section', () => {
  assert.ok(start > 0, 'testimonial present');
  const why = home.indexOf('Senior expertise, <em>without the big-firm bill.</em>');
  const faq = home.indexOf('<!-- FAQ -->');
  assert.ok(why > 0 && start > why && start < faq, 'sits in the Why Compliance365 section');
  assert.match(block, /Checkpoint/);
});

test('it is attributed to Callum and CBDM', () => {
  assert.match(block, /<figcaption>[^<]*<strong>Callum[^<]*<\/strong>[^<]*CBDM[^<]*<\/figcaption>/);
});

test('nobody from Compliance365 is named, and it is not marked up as a Review', () => {
  assert.doesNotMatch(block, /\bMatt\b|Nicholas|linkedin\.com\/in\//i);
  assert.doesNotMatch(home, /'@type': 'Review'|"@type":\s*"Review"/);
});
