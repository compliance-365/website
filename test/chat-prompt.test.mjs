// The website "Ask AI" chat (lambda/chat.js) must know our current offers and
// must not promise things we can't back up. Prices must match the cost estimator.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MODULES } from '../src/data/pricing.js';
import { FRAMEWORKS } from '../src/data/cost-estimator.js';

const src = readFileSync(new URL('../lambda/chat.js', import.meta.url), 'utf8');

test('chat knows the AI Readiness Review and Checkpoint', () => {
  assert.match(src, /AI Readiness Review/);
  assert.match(src, /\$6,000 plus GST/);
  assert.match(src, /Checkpoint is Compliance365's own compliance platform/);
});

test('chat Checkpoint prices match pricing.js', () => {
  const iso = MODULES.find((m) => m.id === 'iso27001').prices;
  assert.ok(src.includes('$' + iso.micro.toLocaleString('en-US')));
  assert.ok(src.includes('$' + iso.growth.toLocaleString('en-US')));
});

test('chat ISO 27001 bands match the cost estimator', () => {
  const b = FRAMEWORKS.iso27001.scopes[0].bands;
  assert.match(src, new RegExp(`\\$${b.s[0] / 1000}k–\\$${b.s[1] / 1000}k under 50 staff`));
  assert.match(src, new RegExp(`\\$${b.m[0] / 1000}k–\\$${b.m[1] / 1000}k for 50–250`));
});

test('chat does not offer client references', () => {
  assert.match(src, /Never say Compliance365 can share client references/);
  assert.doesNotMatch(src, /\$25k–\$130k/);
});
