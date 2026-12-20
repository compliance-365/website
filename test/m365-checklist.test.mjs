import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';

const page = readFileSync('src/pages/resources/iso-27001-microsoft-365-checklist.astro', 'utf8');
const script = readFileSync('scripts/build-m365-checklist.py', 'utf8');

test('the checklist PDF is built and linked from the page', () => {
  const size = statSync('public/resources/iso-27001-microsoft-365-checklist.pdf').size;
  assert.ok(size > 5000 && size < 300000, `pdf is ${size} bytes`);
  assert.match(page, /resources\/iso-27001-microsoft-365-checklist\.pdf/);
  assert.match(readFileSync('src/pages/resources/index.astro', 'utf8'), /slug: 'iso-27001-microsoft-365-checklist'/);
});

test('the page and PDF stay honest: no certification promise, no named person, licence caveat', () => {
  for (const t of [page, script]) {
    assert.doesNotMatch(t, /(?<!not )guarantee(s|d)? (certification|a pass)|100% (first-time )?pass|first-time pass/i);
    assert.doesNotMatch(t, /\bMatt\b|Nicholas/);
  }
  assert.match(script, /does not certify you/);
  assert.match(script, /check your own licences/);
  assert.match(page, /does not certify you/);
});

test('the PDF names the current version and the 93 / 34 / 59 split adds up', () => {
  assert.match(script, /ISO\/IEC 27001:2022, including Amendment 1:2024/);
  assert.match(script, /93 Annex A controls, 34 are technological/);
  assert.match(script, /other 59/);
  assert.equal(34 + 59, 93);
});

test('Part B row count on the page matches the PDF', () => {
  const rows = (script.match(/^ \('A\.[^']+<br\/>/gm) || []).length;
  const n = Number((page.match(/Part B: (\d+) Microsoft 365 checks/) || [])[1]);
  assert.equal(rows, n);
});

test('the form never blocks the download, and says where details go', () => {
  assert.match(page, /show\(\);\s*\}\);/);
  assert.match(page, /HubSpot, hosted overseas/);
});
