// Titles for pages that Search Console shows close to page one for these
// searches. Each title names the search people actually type, and stays
// short enough that Google shows it whole (about 65 characters) with a
// description it doesn't cut off (about 160).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const pick = (src, re) => (src.match(re) || [])[1];

const PAGES = [
  { file: 'src/pages/locations/perth.astro', must: [/ISO 27001/, /Consultant/, /Perth/, /WA/] },
  { file: 'src/pages/locations/adelaide.astro', must: [/ISO 27001/, /Consultant/, /Adelaide/] },
  { file: 'src/pages/services/iso27701.astro', must: [/ISO 27701/, /Certification/, /Australia/] },
  { file: 'src/pages/resources/is18-guide.astro', must: [/IS18/, /QGISCF/] },
];

for (const { file, must } of PAGES) {
  test(`${file}: title names the search and fits`, () => {
    const src = read(file);
    const title = pick(src, /const pageTitle = '([^']+)'/) || pick(src, /\btitle="([^"]+)"/);
    const desc = pick(src, /const pageDesc = '([^']+)'/) || pick(src, /\bdescription="([^"]+)"/);
    assert.ok(title, 'title found');
    for (const re of must) assert.match(title, re);
    assert.ok(title.length <= 65, `title is ${title.length} characters`);
    assert.ok(desc && desc.length <= 160, `description is ${desc?.length} characters`);
  });
}
