// Partner testimonial on the home page. It comes from an assessment partner,
// not a client, so it must say so and must not be marked up as a Review.
// No individual or partner firm is named: the site names no individual, and
// the assessor's independence must not be implied away.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const home = readFileSync(new URL('../src/pages/index.astro', import.meta.url), 'utf8');
const block = home.slice(home.indexOf('<figure class="partner-quote"'), home.indexOf('</figure>', home.indexOf('<figure class="partner-quote"')));

test('home page carries the partner testimonial in the Why Compliance365 section', () => {
  assert.ok(block.length > 0, 'partner quote present');
  const why = home.indexOf('Senior expertise, <em>without the big-firm bill.</em>');
  const faq = home.indexOf('<!-- FAQ -->');
  const at = home.indexOf('<figure class="partner-quote"');
  assert.ok(why > 0 && at > why && at < faq, 'sits in the Why Compliance365 section');
  assert.match(block, /Checkpoint/);
});

test('it is labelled as a partner, not presented as a client review', () => {
  assert.match(block, /not a client/);
  assert.match(block, /<figcaption>Principal, independent cyber security consultancy<\/figcaption>/);
  assert.doesNotMatch(home, /"@type":\s*'Review'|'@type': 'Review'/, 'no Review schema on the home page');
});

test('no person or partner firm is named', () => {
  assert.doesNotMatch(block, /Matt|Nicholas|Callum|CBDM|linkedin\.com\/in\//i);
});
