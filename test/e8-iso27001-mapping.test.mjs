import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(resolve(root, p), 'utf8');

test('Essential Eight to ISO 27001 mapping covers all eight strategies, uses only real 2022 Annex A codes, and the CSV matches', () => {
  const src = read('src/pages/resources/essential-eight-to-iso27001-annex-a.astro');
  const rows = src.match(/const rows = \[([\s\S]*?)\n\];/)[1].split('\n').filter((l) => l.includes('s:'));
  assert.equal(rows.length, 8);
  const names = ['Application control', 'Patch applications', 'Restrict Microsoft Office macros', 'User application hardening', 'Restrict administrative privileges', 'Patch operating systems', 'Multi-factor authentication', 'Regular backups'];
  for (const n of names) assert.ok(rows.some((r) => r.includes(`"${n}"`)), n);
  // Every code is an ISO/IEC 27001:2022 control that exists (5.x, 8.x), never the 2013 A.9-A.13 numbering
  const codes = [...src.matchAll(/A\.(\d+)\.(\d+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  assert.ok(codes.length > 16);
  for (const [a, b] of codes) {
    assert.ok((a === 5 && b >= 1 && b <= 37) || (a === 8 && b >= 1 && b <= 34), `A.${a}.${b}`);
  }
  assert.doesNotMatch(src, /A\.(9|10|11|12|13)\b(?!\.)/);
  assert.match(src, /It is not an official mapping/);
  assert.doesNotMatch(src, /\$\d/);
  const csv = read('public/resources/essential-eight-to-iso27001-annex-a.csv').trim().split('\n');
  assert.equal(csv.length, 9);
  for (const n of names) assert.ok(csv.some((l) => l.includes(n)), `csv ${n}`);
  for (const p of ['src/components/RelatedResources.astro', 'src/components/FreeResources.astro', 'src/pages/resources/index.astro', 'public/llms.txt', 'src/pages/resources/essential-eight-guide.astro']) {
    assert.match(read(p), /essential-eight-to-iso27001-annex-a/, p);
  }
});

test('the Essential Eight guide no longer claims an unsupported 60% overlap or the old A.9-A.13 numbering', () => {
  const g = read('src/pages/resources/essential-eight-guide.astro');
  assert.doesNotMatch(g, /Approximately 60% of ISO 27001/);
  assert.doesNotMatch(g, /access management \(A\.9\)/);
  assert.doesNotMatch(g, /30[-–]40%/);
  assert.doesNotMatch(g, /About 60%/i);
});

test('audit guide, cost guide and city pages link to each other', () => {
  assert.match(read('src/pages/resources/iso27001-cost-australia.astro'), /resources\/iso27001-audit-australia\//);
  for (const c of ['perth', 'brisbane']) assert.match(read(`src/pages/locations/${c}.astro`), /resources\/iso27001-audit-australia\//);
  assert.match(read('src/pages/services/iso42001.astro'), /resources\/ai-impact-assessment\//);
});
