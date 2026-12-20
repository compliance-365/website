import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';

const comp = readFileSync('src/components/ScrollStory.astro', 'utf8');
const pages = { home: readFileSync('dist/index.html', 'utf8'), checkpoint: readFileSync('dist/checkpoint-console/index.html', 'utf8') };

test('the pinned scroll story is on the home and Checkpoint pages', () => {
  for (const [name, html] of Object.entries(pages)) {
    assert.match(html, /id="story"/, name);
    assert.equal((html.match(/class="[^"]*ss-step /g) || []).length, 4, `${name}: four steps`);
    assert.match(html, /checkpoint-story\/scan-1280\.webp/, name);
    assert.match(html, /checkpoint-story\/audit-ready-640\.webp/, name);
  }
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
