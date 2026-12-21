import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const comp = readFileSync('src/components/HomeExplainer.astro', 'utf8');
const home = readFileSync('src/pages/index.astro', 'utf8');

test('the home page has the explainer, and it loads nothing until play is pressed', () => {
  assert.match(home, /<HomeExplainer \/>/);
  assert.doesNotMatch(comp.split('<style>')[0], /<iframe|<video|<audio|<img/);
  assert.match(comp, /createElement\('iframe'\)/);
});

test('captions are available as a transcript and a no-script link exists', () => {
  assert.match(comp, /Read the transcript/);
  assert.match(comp, /<noscript>/);
  assert.doesNotMatch(comp, /first-time pass|Big 4|Big Four/i);
});

test('the iframe is sized by a :global rule (it is created by script)', () => {
  assert.match(comp, /\.hx-frame :global\(iframe\)\s*\{[^}]*width:\s*100%[^}]*height:\s*100%/);
});
