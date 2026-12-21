import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';

const pages = readdirSync('src/pages/checklist').filter((f) => f.endsWith('.astro') && f !== 'index.astro');
const report = readFileSync('public/assets/checklist-report.js', 'utf8');

test('no checklist page loads the PDF library from a third party', () => {
  assert.equal(pages.length, 7);
  for (const f of pages) assert.doesNotMatch(readFileSync(`src/pages/checklist/${f}`, 'utf8'), /cdn\.jsdelivr\.net|jspdf@/, f);
  assert.doesNotMatch(report, /jsdelivr/);
  assert.match(report, /\/assets\/vendor\/jspdf\.umd\.min\.js/);
  assert.ok(statSync('public/assets/vendor/jspdf.umd.min.js').size > 100000);
});

test('a 15-question self-assessment never calls itself certification-ready', () => {
  for (const f of pages) {
    const t = readFileSync(`src/pages/checklist/${f}`, 'utf8');
    assert.doesNotMatch(t, /label: '(Certification-Ready|Nearly Audit-Ready|IRAP-Ready|ML3-Ready|Nearly ML2-Ready|Audit-Ready|Nearly Ready|Ready)'/, f);
    assert.match(t, /label: 'Strong foundations'/, f);
    assert.match(t, /label: 'Good progress'/, f);
  }
  assert.match(report, /cannot show that you are ready for certification or assessment/);
});

test('the report has a gap tracker, framework links, the answers table and a retake date', () => {
  assert.match(report, /GAP TRACKER/);
  assert.match(report, /EVIDENCE OF DONE/);
  assert.match(report, /KEEP GOING/);
  assert.match(report, /checkpoint\/\?demo=1/);
  assert.match(report, /Every question, as you answered it/);
  assert.match(report, /setDate\(rt\.getDate\(\) \+ 90\)/);
  assert.doesNotMatch(report, /'Prepared for', d\.contact \|\| '—'/);
});

test('every checklist framework has a service page to link to', () => {
  const svc = report.match(/var SVC = (\{[^}]+\})/)[1];
  for (const slug of [...svc.matchAll(/'([a-z0-9-]+)'(?=[,\s}])/g)].map((m) => m[1]).filter((x) => /^[a-z0-9-]+$/.test(x) && !/^(iso|soc|is18)$/.test(x))) {
    if (['ISO 27001','ISO 27701','ISO 42001','SOC 2','Essential Eight','IS18'].includes(slug)) continue;
    assert.ok(statSync(`src/pages/services/${slug}.astro`).isFile(), slug);
  }
});

test('every checklist question carries an effort and an owner for the gap register', () => {
  let total = 0;
  for (const f of pages) {
    const full = readFileSync(`src/pages/checklist/${f}`, 'utf8');
    const fm = full.slice(0, full.indexOf('\n---', 10));
    const q = fm.slice(fm.indexOf('const QUESTIONS'));
    const qs = [...q.matchAll(/id:\s*'([a-z0-9-]+)',\s*group:\s*'[a-z]+',\s*(?:eff:[^\n]*?own:\s*'[^']*',\s*)?label:/g)];
    const withEff = [...q.matchAll(/eff:\s*'(quick|some|programme)',\s*own:\s*'([^']{3,60})'/g)];
    assert.ok(qs.length >= 14, `${f} has ${qs.length} questions`);
    assert.equal(withEff.length, qs.length, `${f}: every question has effort and owner`);
    assert.match(readFileSync(`src/pages/checklist/${f}`, 'utf8'), /eff: q\.eff \|\| "", own: q\.own \|\| ""/, f);
    total += qs.length;
  }
  assert.ok(total >= 120, `${total} questions`);
});

test('the report has a gap register, a road-shaped roadmap and a Checkpoint sample page', () => {
  assert.match(report, /GAP REGISTER/);
  assert.match(report, /Your gaps at a glance/);
  assert.match(report, /THE ROAD AHEAD/);
  assert.match(report, /A suggested order, not a schedule/);       // honest: not a timeline to certification
  assert.match(report, /centre line/);
  assert.match(report, /INDEPENDENT REVIEW/);                       // the end of the road is a review, not "certified"
  assert.doesNotMatch(report, /weeks to certif|certified by/i);
  assert.match(report, /From a list to a live register/);
  assert.match(report, /sample data/);
  for (const k of ['scan', 'risks', 'actions']) {
    const s = statSync(`public/assets/checkpoint-story/${k}-pdf.jpg`).size;
    assert.ok(s > 20000 && s < 150000, `${k}-pdf.jpg is ${s}`);
    assert.match(report, new RegExp(`\\['${k}', `));
  }
});
