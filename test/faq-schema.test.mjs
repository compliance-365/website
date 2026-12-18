// The FAQ lists on /pricing/, /checkpoint-console/ and /checkpoint-console/for-msps/
// are published twice: as visible questions and as FAQPage structured data.
// This checks the built pages so the two can never disagree.
// Needs a build (npm run build); skipped when dist/ is missing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { faqLd } from '../src/lib/faq.js';

test('faqLd builds FAQPage structured data from the list', () => {
  const ld = faqLd([{ q: 'Q1?', a: 'A1.' }, { q: 'Q2?', a: 'A2.', html: '<a href="/x">A2</a>.' }]);
  assert.equal(ld['@type'], 'FAQPage');
  assert.deepEqual(ld.mainEntity.map((e) => e.name), ['Q1?', 'Q2?']);
  assert.equal(ld.mainEntity[1].acceptedAnswer.text, 'A2.');
  assert.ok(!JSON.stringify(ld).includes('<a '), 'structured data answers are plain text');
});

const decode = (s) => s.replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

for (const page of ['pricing', 'checkpoint-console', 'checkpoint-console/for-msps']) {
  const file = new URL(`../dist/${page}/index.html`, import.meta.url);
  test(`${page}: every FAQ in the structured data is a visible question`, { skip: !existsSync(file) }, () => {
    const html = readFileSync(file, 'utf8');
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    const faq = blocks.flatMap((b) => (Array.isArray(b) ? b : [b])).flatMap((b) => b['@graph'] ?? [b]).find((b) => b['@type'] === 'FAQPage');
    assert.ok(faq, 'FAQPage schema present');
    const visible = [...html.matchAll(/<summary[^>]*>([\s\S]*?)<\/summary>/g)].map((m) => decode(m[1].replace(/<[^>]+>/g, '').trim()));
    assert.ok(faq.mainEntity.length >= 3);
    for (const e of faq.mainEntity) assert.ok(visible.includes(e.name), `visible question missing: ${e.name}`);
  });
}
