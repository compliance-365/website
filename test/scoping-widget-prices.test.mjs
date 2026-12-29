// The home page scoping tool shows the Checkpoint licence only (from
// src/data/pricing.js via the cost estimator). Consulting is a fixed price worked
// out after scoping, so no consulting range or day rate may appear in it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkpointLicence } from '../src/data/cost-estimator.js';
import { MODULES } from '../src/data/pricing.js';

const src = readFileSync(new URL('../src/components/ScopingWidget.astro', import.meta.url), 'utf8');

test('scoping tool takes Checkpoint licences from the shared data', () => {
  assert.match(src, /checkpointLicence/);
  assert.match(src, /Checkpoint licence \(ex GST\)/);
  for (const [fw, id] of [['iso27001', 'iso27001'], ['soc2', 'soc2'], ['iso42001', 'iso42001']]) {
    const m = MODULES.find((x) => x.id === id);
    assert.equal(checkpointLicence(fw, 's').amount, m.prices.micro);
  }
});

test('scoping tool shows no consulting prices', () => {
  assert.doesNotMatch(src, /BASE_COST/);
  assert.doesNotMatch(src, /Compliance365 fee/);
  assert.doesNotMatch(src, /a day/);
  assert.match(src, /fixed price, worked out after a short scoping call/);
  assert.match(src, /Quoted after scoping/);
});

test('size buttons match the estimator', () => {
  assert.match(src, />50&ndash;250</);
  assert.match(src, />250&ndash;500</);
});

test('Essential Eight shows "Quoted after scoping", not a Checkpoint price (Matt, 29 Dec)', () => {
  const line = src.split('\n').find((l) => l.startsWith('const WIDGET_FW'));
  assert.ok(line && !/essential8/.test(line));
});
