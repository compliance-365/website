// Website conversion paths: a call button stays in view on phones and
// tablets, the Checkpoint demo opens in one click, pages that had no next
// step now have one, and the homepage's 3D ring no longer downloads on a
// phone before the visitor gets near it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('the compact menu keeps a Book a call button in the header', () => {
  const h = read('src/components/Header.astro');
  assert.match(h, /<a href=\{ctaUrl\} class="btn-cta-compact">Book a call<\/a>/);
  // Hidden on desktop (the full nav has its own button), shown in the compact menu range.
  assert.match(h, /\.btn-cta-compact \{ display: none; \}/);
  const compact = h.slice(h.indexOf('@media (max-width: 1180px)'));
  assert.match(compact, /\.btn-cta-compact \{\s*display: inline-flex;/);
  // Between 340 and 369px the brand and button tighten so the button still shows;
  // only below 340px (too narrow for brand + button + toggle) does it wait in the menu.
  assert.match(h, /@media \(max-width: 339px\) \{\s*\.btn-cta-compact \{ display: none; \}/);
  assert.match(h, /@media \(max-width: 369px\) \{[\s\S]*?padding: 7px 9px;/);
});

test('every "Try the live demo" on the Checkpoint page opens the demo directly', () => {
  const p = read('src/pages/checkpoint-console/index.astro');
  assert.ok(!/href="#demo"/.test(p), 'no demo button stops at the in-page section first');
  const direct = [...p.matchAll(/<a href=\{demoUrl\} target="_blank" rel="noopener"[^>]*>([^<]+)<\/a>/g)].map((m) => m[1]);
  assert.ok(direct.filter((t) => /live demo/i.test(t)).length >= 2, direct.join(' | '));
});

test('the compare hub and the glossary end with a next step', () => {
  const cmp = read('src/pages/checkpoint-console/compare/index.astro');
  assert.match(cmp, /href=\{base \+ 'checkpoint\/\?demo=1'\}/);
  assert.match(cmp, /href=\{base \+ 'book\/'\}/);
  const gl = read('src/pages/glossary.astro');
  assert.match(gl, /href=\{base \+ 'checklist\/'\}/);
  assert.match(gl, /href=\{base \+ 'book\/'\}/);
});

test('the homepage ring waits for interaction and for the ring to be near the viewport', () => {
  const p = read('src/pages/index.astro');
  assert.match(p, /function go\(\)\{\s*if \(!woke \|\| !near\) return;/);
  assert.match(p, /new IntersectionObserver\([\s\S]*?io\.observe\(stage\)/);
  assert.match(p, /function wake\(\)\{ woke = true; go\(\); \}/);
});

test('a For MSPs page opens the sample MSP console and is linked from Checkpoint and the footer', () => {
  const p = read('src/pages/checkpoint-console/for-msps.astro');
  assert.match(p, /const mspDemo = `\$\{base\}owner\/\?demo=1`/);
  assert.match(p, /href=\{mspDemo\}/);
  assert.match(p, /fictional sample clients/, 'the demo is presented as sample data');
  assert.match(p, /Google Workspace/, 'says plainly that a Microsoft 365 tenant is needed');
  assert.ok(!/\$\d/.test(p.replace(/\$\{[^}]+\}/g, '')), 'channel prices are not published on the page');
  assert.match(read('src/components/Footer.astro'), /checkpoint-console\/for-msps\//);
  assert.match(read('src/pages/checkpoint-console/index.astro'), /checkpoint-console\/for-msps\//);
});
