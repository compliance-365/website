// The home page scoping tool must show the same consulting prices and Checkpoint
// licences as /cost-estimator/ (one source: src/data/cost-estimator.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FRAMEWORKS } from '../src/data/cost-estimator.js';

const src = readFileSync(new URL('../src/components/ScopingWidget.astro', import.meta.url), 'utf8');

test('scoping tool takes estimator frameworks from the estimator, with no typed-in copies', () => {
  assert.match(src, /from '\.\.\/data\/cost-estimator\.js'/);
  const block = src.slice(src.indexOf('var BASE_COST = {'), src.indexOf('var PLATFORM_ANNUAL'));
  for (const k of ['iso27001', 'soc2', 'essential8', 'iso42001', 'nistcsf']) {
    assert.doesNotMatch(block, new RegExp(`\\n\\s+${k}:\\s+\\{ small`), `${k} must not be typed in here`);
  }
});

test('scoping tool size labels match the estimator', () => {
  assert.match(src, />50&ndash;250</);
  assert.match(src, />250&ndash;500</);
  assert.ok(FRAMEWORKS.iso27001.scopes[0].bands.m && FRAMEWORKS.iso27001.scopes[0].bands.l);
});

test('result shows the three ways to buy, with Checkpoint included in the fixed price', () => {
  assert.match(src, /Fixed price with us/);
  assert.match(src, /Consulting and Checkpoint, all included/);
  assert.match(src, /Checkpoint on its own/);
  assert.match(src, /Checkpoint plus consulting days/);
});
