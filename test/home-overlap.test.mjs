import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FRAMEWORKS, CONTROL_DOMAINS } from '../src/data/framework-overlap-controls.js';

// The home page tool uses the same rule as /framework-overlap-calculator/:
// control areas in at least one chosen framework, against the sum of each
// framework's own count.
function overlap(sel) {
  const union = CONTROL_DOMAINS.filter((d) => sel.some((f) => d.frameworks[f])).length;
  const separate = sel.reduce((n, f) => n + CONTROL_DOMAINS.filter((d) => d.frameworks[f]).length, 0);
  return { union, separate };
}

test('home overlap tool: default pair gives fewer areas together than apart', () => {
  const { union, separate } = overlap(['iso27001', 'soc2']);
  assert.ok(union < separate);
  assert.ok(union > 0);
});

test('home page includes the overlap tool and the frameworks it offers exist', () => {
  assert.match(readFileSync('src/pages/index.astro', 'utf8'), /<HomeOverlap \/>/);
  const c = readFileSync('src/components/HomeOverlap.astro', 'utf8');
  for (const s of c.match(/const slugs = \[(.*?)\]/)[1].split(',').map((x) => x.trim().replace(/'/g, ''))) assert.ok(FRAMEWORKS[s], s);
  assert.match(c, /Indicative/);
});
