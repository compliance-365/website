// "Answer the auditor" tour (website-only, /checkpoint-console/auditor-tour/):
// every step's live link opens a screen that exists, every still exists,
// no step promises certification or an invented saving, and the tour never
// touches the Checkpoint app (so it can only run from the website).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const page = readFileSync(new URL('../src/pages/checkpoint-console/auditor-tour.astro', import.meta.url), 'utf8');
const html = readFileSync(new URL('../public/checkpoint/index.html', import.meta.url), 'utf8');
const demoPage = readFileSync(new URL('../src/pages/checkpoint-console/demo.astro', import.meta.url), 'utf8');
const steps = [...page.matchAll(/key: '([^']+)', view: '([^']+)'/g)];

test('five steps, each opens a real demo screen and has both stills', () => {
  assert.equal(steps.length, 5);
  for (const [, key, view] of steps) {
    assert.match(html, new RegExp('data-v="' + view + '"'), view);
    for (const w of [480, 960]) assert.ok(existsSync(new URL(`../public/assets/checkpoint-tour/${key}-${w}.webp`, import.meta.url)), `${key}-${w}`);
  }
});

test('every step says the problem, what Checkpoint does and what it means', () => {
  for (const f of ['q', 'prompt', 'problem', 'does', 'means', 'hotLabel', 'recap', 'alt']) assert.equal([...page.matchAll(new RegExp(`\\n    ${f}: `, 'g'))].length, 5, f);
});

test('no certification promise and no invented numbers', () => {
  const copy = page.split('---')[1];
  assert.doesNotMatch(copy, /guarantee|100%|first[- ]time|pass(ed)? (the )?audit|hours|days|weeks|save[sd]? \$|\$\d/i);
  assert.match(page, /Certification is decided by an accredited certification body/);
  assert.doesNotMatch(page, /Copilot|AI assistant/i, 'AI features are not in the release clients get');
});

test('it ends with a booking link, and the demo page links to the tour', () => {
  assert.match(page, /base \+ 'book\/'/);
  assert.match(demoPage, /checkpoint-console\/auditor-tour\//);
});

test('each still has a tap target, and the recap and booking end the tour', () => {
  const hot = JSON.parse(readFileSync(new URL('../src/data/checkpoint-tour-hot.json', import.meta.url), 'utf8'));
  for (const [, key] of steps) {
    const h = hot[key];
    assert.ok(h && h.w > 15 && h.h > 15 && h.l >= 0 && h.t >= 0 && h.l + h.w <= 100.01 && h.t + h.h <= 100.01, key + ' tap box inside the still');
  }
  assert.match(page, /at-recap/);
  assert.match(page, /of \{steps\.length\}/, 'each step shows its place, like 2 of 5');
});

test('steps can be used without script, with a keyboard and without animation', () => {
  assert.match(page, /classList\.add\('at-on'\)/, 'script only switches on the stepped view');
  assert.match(page, /\.at:not\(\.at-on\) \.at-hot, \.at:not\(\.at-on\) \.at-nav \{ display: none/);
  assert.match(page, /position: sticky; top: var\(--at-top/, 'question stays in view');
  assert.match(page, /prefers-reduced-motion: no-preference/);
  assert.match(page, /<button type="button"/);
});
