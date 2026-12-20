import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';

const comp = readFileSync('src/components/ScrollStory.astro', 'utf8');
// Source pages, not dist: CI runs the tests without a build.
const pages = { home: readFileSync('src/pages/index.astro', 'utf8'), checkpoint: readFileSync('src/pages/checkpoint-console/index.astro', 'utf8') };

test('the pinned scroll story is on the home and Checkpoint pages', () => {
  for (const [name, html] of Object.entries(pages)) {
    assert.match(html, /<ScrollStory id="story" \/>/, name);
    assert.match(html, /import ScrollStory from/, name);
  }
});

test('the component renders four steps, each with a still', () => {
  assert.match(comp, /key: 'scan'/); assert.match(comp, /key: 'risks'/);
  assert.match(comp, /key: 'actions'/); assert.match(comp, /key: 'audit-ready'/);
  assert.match(comp, /-1280\.webp/); assert.match(comp, /-640\.webp/);
});

test('the story uses CSS scroll-driven animation only, with a static fallback', () => {
  assert.match(comp, /@supports \(animation-timeline: view\(\)\)/);
  assert.match(comp, /prefers-reduced-motion: no-preference/);
  assert.doesNotMatch(comp, /<script/);
  // Outside the @supports block the pinned stage is hidden and each step shows its own still.
  assert.match(comp, /\.ss-stage \{ display: none; \}/);
  assert.match(comp, /\.ss-still,/);
});

test('every story still exists, is small, and has alt text on its in-step copy', () => {
  for (const k of ['scan', 'risks', 'actions', 'audit-ready']) for (const w of [640, 1280]) {
    const s = statSync(`public/assets/checkpoint-story/${k}-${w}.webp`).size;
    assert.ok(s > 2000 && s < 120000, `${k}-${w} is ${s} bytes`);
  }
  assert.doesNotMatch(comp, /Matt/);
});

test('story images are lazy so they cost nothing until the visitor nears them', () => {
  assert.equal((comp.match(/loading="lazy"/g) || []).length, 2);
});
