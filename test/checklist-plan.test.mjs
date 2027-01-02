// "Your plan" on the seven readiness checklists: the result is on screen before
// any email is asked for, each top gap has a first step, and the PDF opens with
// a leadership summary. Costs come only from the cost estimator. A checklist
// whose framework has no estimator entry shows no cost. ISO 27001 holders see
// "30–40% lower" on ISO 42001, never a discounted dollar figure (Matt, 27 Dec).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { planFor, WORDING, holderSaving, COST_NOTES } from '../src/data/checklist-plan.js';
import { FIRST_STEPS } from '../src/data/checklist-first-steps.js';
import { FRAMEWORKS, SIZES, estimate, audRange } from '../src/data/cost-estimator.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const SLUGS = ['iso42001', 'iso27001', 'essential-eight', 'iso27701', 'soc2', 'disp-ism-irap', 'is18', 'nist-csf'];

test('plan costs equal the cost estimator, for every size and every scope', () => {
  for (const slug of SLUGS) {
    const w = WORDING[slug];
    const plan = planFor(slug);
    if (!w.cost) { assert.equal(plan.costs, null, `${slug}: no estimator entry, so no cost`); continue; }
    const f = FRAMEWORKS[w.cost];
    for (const s of SIZES) {
      const us = plan.costs[s.id].rows.filter((r) => r.key === 'us');
      assert.equal(us.length, f.scopes.length);
      f.scopes.forEach((sc, i) => {
        assert.equal(us[i].value, audRange(estimate({ fw: w.cost, size: s.id, approach: 'consulting', scope: sc.id }).year1Ours), `${slug} ${s.id} ${sc.id}`);
        assert.equal(us[i].value, audRange(sc.bands[s.id]), 'the fee is the published band for that size');
      });
      const audit = plan.costs[s.id].rows.find((r) => r.key === 'audit');
      assert.equal(!!audit, !!f.audit, `${slug}: an audit row only where the estimator has one`);
      if (audit) assert.equal(audit.value, audRange(f.audit.bands[s.id]));
    }
  }
});

test('DISP / ISM / IRAP and IS18 show no cost, because the estimator has nothing for them', () => {
  assert.equal(planFor('disp-ism-irap').costs, null);
  assert.equal(planFor('is18').costs, null);
  for (const slug of ['disp-ism-irap', 'is18']) {
    assert.doesNotMatch(read(`src/pages/checklist/${slug}.astro`), /\$\d/, `${slug}: no dollar figure on the page`);
  }
});

test('ISO 27001 holders see a percentage, not a discounted dollar figure', () => {
  assert.equal(holderSaving, '30–40% lower');
  assert.match(COST_NOTES.holder, /30–40% lower/);
  assert.doesNotMatch(COST_NOTES.holder, /\$/);
  assert.ok(planFor('iso42001').holder);
  for (const s of SLUGS.filter((x) => x !== 'iso42001')) assert.equal(planFor(s).holder, null);
  const src = read('src/data/checklist-plan.js') + read('public/assets/checklist-plan.js');
  assert.doesNotMatch(src, /\*\s*\(?[\w.]*factor|\* *0\.[67]/, 'nothing multiplies a fee by the holder factor');
});

test('every cost is said to be a range, not a quote', () => {
  for (const slug of SLUGS.filter((s) => WORDING[s].cost)) assert.match(planFor(slug).foot, /not a quote/, slug);
  assert.match(planFor('iso42001').foot, /not included/);
});

test('each framework says what the result is not, in its own words', () => {
  assert.match(WORDING.soc2.disclaimer, /not a SOC 2 report/);
  assert.match(WORDING['essential-eight'].disclaimer, /does not give you a maturity level/);
  assert.match(WORDING['disp-ism-irap'].disclaimer, /not an IRAP assessment/);
  assert.match(WORDING.is18.disclaimer, /does not show that you comply/);
  for (const s of ['iso42001', 'iso27001', 'iso27701']) assert.match(WORDING[s].disclaimer, /does not promise certification/);
  assert.match(WORDING['nist-csf'].disclaimer, /framework, not a certification/);
  for (const s of ['soc2', 'essential-eight', 'disp-ism-irap', 'is18', 'nist-csf']) assert.doesNotMatch(WORDING[s].disclaimer + WORDING[s].review + WORDING[s].leadership.join(' '), /certification body/, `${s} is not a certification`);
});

test('every question on every checklist has a first step, and none is left over', () => {
  for (const slug of SLUGS) {
    const page = read(`src/pages/checklist/${slug}.astro`);
    const block = page.match(/const QUESTIONS = \[([\s\S]*?)\n\];/)[1];
    const ids = [...block.matchAll(/\bid:\s*'([a-z0-9-]+)'/g)].map((m) => m[1]);
    assert.ok(ids.length >= 15, `${slug}: found its questions`);
    assert.deepEqual(Object.keys(FIRST_STEPS[slug]).sort(), ids.slice().sort(), slug);
    for (const id of ids) assert.ok(FIRST_STEPS[slug][id].length >= 40 && /[.]$/.test(FIRST_STEPS[slug][id]), `${slug}/${id}`);
    assert.match(page, new RegExp(`FIRST_STEPS\\['${slug}'\\]\\[q\\.id\\]`), `${slug}: first steps reach the PDF`);
  }
});

test('the result is on screen before any details are asked for, on every checklist', () => {
  const comp = read('src/components/ChecklistPlan.astro');
  assert.match(comp, /id="plan-pdf"/);
  assert.match(comp, /id="plan-book"/);
  const js = read('public/assets/checklist-plan.js');
  // The PDF button in the plan is the only thing that leads to the details form.
  assert.match(js, /t\.id === 'plan-pdf'\) \$\('pdfBtn'\)\.click\(\)/);
  const wiz = read('public/assets/checklist-wizard.js');
  assert.match(wiz, /getElementById\('plan'\)/);
  for (const slug of SLUGS) {
    const page = read(`src/pages/checklist/${slug}.astro`);
    assert.match(page, new RegExp(`<ChecklistPlan slug="${slug}"`), slug);
    assert.match(page, /window\.c365Checklist = \{ QUESTIONS, GROUPS, state, env, compute, computeSection, getBand \}/, slug);
    assert.match(page, /window\.c365PlanRender\) window\.c365PlanRender\(\)/, slug);
    assert.match(page, /cost: window\.c365PlanCost \? window\.c365PlanCost\(\) : null/, slug);
    assert.match(page, /summary: window\.c365PlanSummary \? window\.c365PlanSummary\(\) : true/, slug);
    assert.match(page, /c365PlanLeadText/, `${slug}: the lead message carries the size and ISO 27001 answers`);
  }
});

test('the PDF opens with a leadership summary, in the same gap order as the register', () => {
  const js = read('public/assets/checklist-report.js');
  assert.match(js, /if \(d\.summary && d\.answered\)/);
  assert.match(js, /sm\.disclaimer \|\|/);
  assert.match(js, /\(a\.q\.value - b\.q\.value\) \|\| \(EO\[a\.eff\] - EO\[b\.eff\]\) \|\| \(a\.i - b\.i\)/);
  assert.match(js, /if \(d\.summary\) \{ *\/\/ one order everywhere/);
  assert.match(js, /if \(d\.cost && d\.cost\.rows/);
});

test('the plan script is loaded by the component, and the on-screen plan is built with textContent', () => {
  assert.match(read('src/components/ChecklistPlan.astro'), /assets\/checklist-plan\.js/);
  const js = read('public/assets/checklist-plan.js');
  assert.doesNotMatch(js, /innerHTML/);
});
