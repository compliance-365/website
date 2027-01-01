// The ISO 42001 personal plan (/checklist/iso42001/): the visitor sees their
// gaps, next steps and likely cost on screen with no email, then can ask for
// the branded PDF. Costs come only from the cost estimator, and ISO 27001
// holders get "30–40% lower", never a discounted dollar figure (Matt, 27 Dec).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { planCosts, COST_NOTES, holderSaving } from '../src/data/iso42001-plan.js';
import { FRAMEWORKS, SIZES, estimate, audRange } from '../src/data/cost-estimator.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('plan costs equal the cost estimator for every size', () => {
  const costs = planCosts();
  for (const s of SIZES) {
    const ours = estimate({ fw: 'iso42001', size: s.id, approach: 'consulting' });
    assert.equal(costs[s.id].withUs, audRange(ours.year1Ours));
    assert.equal(costs[s.id].size, s.label);
    const band = FRAMEWORKS.iso42001.scopes[0].bands[s.id];
    assert.equal(costs[s.id].withUs, audRange(band), 'the fee is the published band for that size');
  }
});

test('ISO 27001 holders see a percentage, not a discounted dollar figure', () => {
  assert.equal(holderSaving, '30–40% lower');
  assert.match(COST_NOTES.holder, /30–40% lower/);
  assert.doesNotMatch(COST_NOTES.holder, /\$/);
  const page = read('src/pages/checklist/iso42001.astro');
  assert.doesNotMatch(page, /\* *0\.[67]|\.factor|hasIso27001/, 'the page never multiplies a fee by the holder factor');
});

test('certification body fees are said to be separate, and it is not called a quote', () => {
  assert.match(COST_NOTES.audit, /not included/);
  assert.match(COST_NOTES.estimate, /not a quote/);
});

test('the result is on screen before any details are asked for', () => {
  const page = read('src/pages/checklist/iso42001.astro');
  assert.ok(page.indexOf('id="plan"') > 0 && page.indexOf('id="plan"') < page.indexOf('id="stage-3"'));
  assert.match(page, /id="plan-pdf"/);
  assert.match(page, /id="plan-book"/);
  // The PDF button in the plan is the only thing that leads to the details form.
  assert.match(page, /e\.target\.id === 'plan-pdf'\) document\.getElementById\('pdfBtn'\)\.click\(\)/);
  // The honest line is on the page.
  assert.match(page, /self-check, not an audit/);
  assert.match(page, /does not promise certification/);
});

test('the guided flow opens the plan only on pages that have one', () => {
  const wiz = read('public/assets/checklist-wizard.js');
  assert.match(wiz, /getElementById\('plan'\)/);
  for (const other of ['iso27001', 'iso27701', 'soc2', 'essential-eight', 'disp-ism-irap', 'is18']) {
    assert.doesNotMatch(read(`src/pages/checklist/${other}.astro`), /id="plan"/, other);
  }
});

test('the PDF carries the cost section, and only when a page passes one', () => {
  const js = read('public/assets/checklist-report.js');
  assert.match(js, /if \(d\.cost && d\.cost\.rows/);
  assert.match(read('src/pages/checklist/iso42001.astro'), /cost: costForPdf\(\)/);
});

test('the lead message includes the size and ISO 27001 answers', () => {
  const page = read('src/pages/checklist/iso42001.astro');
  assert.match(page, /Size for cost:/);
  assert.match(page, /Already holds ISO 27001:/);
});

test('the PDF opens with a leadership summary built from the visitor\'s own answers, only when a page asks', () => {
  const js = read('public/assets/checklist-report.js');
  assert.match(js, /if \(d\.summary && d\.answered\)/);
  assert.match(js, /It is not an audit and does not promise certification/);
  assert.match(read('src/pages/checklist/iso42001.astro'), /summary: true/);
  for (const other of ['iso27001', 'iso27701', 'soc2', 'essential-eight', 'disp-ism-irap', 'is18']) {
    assert.doesNotMatch(read(`src/pages/checklist/${other}.astro`), /summary: true/, other);
  }
});

test('the summary and the gap register use one order, and every question has a first step', () => {
  const js = read('public/assets/checklist-report.js');
  assert.match(js, /\(a\.q\.value - b\.q\.value\) \|\| \(EO\[a\.eff\] - EO\[b\.eff\]\) \|\| \(a\.i - b\.i\)/);
  assert.match(js, /if \(d\.summary\) \{ *\/\/ one order everywhere/);
  const page = read('src/pages/checklist/iso42001.astro');
  const ids = [...page.matchAll(/^    id: '([a-z-]+)',$/gm)].map((m) => m[1]);
  assert.equal(ids.length, 18);
  for (const id of ids) assert.match(page, new RegExp(`'${id}': '[^']{20,}'`), `first step for ${id}`);
});
