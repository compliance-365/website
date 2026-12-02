// One clear next step per page, shorter service pages, consistent call length.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('home hero: one main action, one secondary, one quiet self-serve link', () => {
  const home = read('src/pages/index.astro');
  const hero = home.slice(home.indexOf('<div class="hero-dk-copy">'), home.indexOf('<!-- Proof ledger'));
  assert.equal((hero.match(/class="btn-hdk-primary"/g) || []).length, 1);
  assert.equal((hero.match(/class="btn-hdk-ghost"/g) || []).length, 1);
  assert.doesNotMatch(hero, /Take a free readiness check/, 'the readiness check is offered lower down, not in the hero');
  assert.equal((hero.match(/<a /g) || []).length, 3, 'book a call, cost estimate, demo');
});

test('one floating button: the Ask AI chat, no separate Teams bubble', () => {
  const base = read('src/layouts/BaseLayout.astro');
  assert.doesNotMatch(base, /class="fab-teams"/);
  assert.match(base, /<AIChat \/>/);
  assert.match(read('src/components/AIChat.astro'), /teams\.microsoft\.com\/l\/chat/, 'Teams is still reachable from the chat panel');
});

test('service pages with a priced estimator do not repeat a second calculator', () => {
  for (const n of ['iso27001', 'iso27701', 'iso42001', 'nist-csf', 'soc2', 'essential-eight']) {
    const s = read(`src/pages/services/${n}.astro`);
    assert.match(s, /<CostEstimator/, n);
    assert.doesNotMatch(s, /<ScopingWidget/, n);
  }
});

test('ISO 27001 regional detail is folded by default', () => {
  const s = read('src/pages/services/iso27001.astro');
  assert.match(s, /<details class="region-fold">\s*<summary>/);
  assert.doesNotMatch(s, /<details class="region-fold" open/);
});

test('the call is described the same way everywhere', () => {
  for (const p of ['src/pages/book.astro', 'src/pages/contact.astro']) {
    assert.doesNotMatch(read(p), /15 or 30 minute/, p);
    assert.match(read(p), /30-minute/, p);
  }
});
