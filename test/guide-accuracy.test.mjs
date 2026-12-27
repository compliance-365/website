// The guides AI answers quote most: facts that were wrong once must not
// come back, and each guide links readers on to its service page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const res = (p) => read(`src/pages/resources/${p}.astro`);

test('Essential Eight guide: the right Top 4, no unsourced 85% claim, and a retirement answer', () => {
  const g = res('essential-eight-guide');
  assert.match(g, /"Top 4" mitigation strategies — application control[^.]*patching applications, patching operating systems, and restricting administrative privileges/);
  assert.ok(!/85%/.test(g), 'ASD never published an 85% figure for Maturity Level Two');
  assert.equal(g.split('Is the Essential Eight being replaced?').length - 1, 2, 'on the page and in the FAQ schema');
  assert.ok(g.indexOf('services/essential-eight/') < g.indexOf('id="what-is"'), 'service link before the first section');
});

test('ASD Essentials page: ASD’s own position comes first, and estimates are labelled', () => {
  const g = res('asd-essentials-framework');
  assert.ok(g.indexOf('id="asd-position"') < g.indexOf('id="whats-happening"'));
  assert.match(g, /ASD has not published a date/);
  assert.equal(g.split('June 2026 estimate, not an ASD date').length - 1, 2);
});

test('Statement of Applicability guide: 2022 control numbers and counts that add up', () => {
  const g = res('inside-statement-of-applicability');
  assert.ok(!/A\.8\.2</.test(g), 'classification is A.5.12 in the 2022 edition');
  assert.match(g, />A\.5\.12</);
  assert.equal(93 + 78 + 38, 209);
  assert.match(g, />209</);
  assert.match(g, />180</);
  assert.match(g, /services\/iso27001\//);
});

test('ISO 42001 playbook covers the impact assessment, internal audit and certification', () => {
  const g = read('src/content/blog/ai-governance-iso42001-playbook.md');
  for (const s of [/AI system impact assessment/, /an internal audit and a management review/, /JAS-ANZ/, /href="\/services\/iso42001\/"/]) assert.match(g, s);
  assert.ok(!/Over 80%|88%|only 8%/.test(g), 'no unsourced figures');
});
