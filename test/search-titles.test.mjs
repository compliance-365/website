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
  { file: 'src/pages/locations/adelaide.astro', must: [/ISO 27001/, /Consultant/, /Adelaide/, /SA/] },
  // 28 Dec 2026 Search Console: people type the state ("iso 27001 certification qld / nsw / vic / act")
  // and Perth's "& WA" title already ranks for those. Same pattern for the other capitals.
  { file: 'src/pages/locations/brisbane.astro', must: [/ISO 27001/, /Brisbane/, /QLD/] },
  { file: 'src/pages/locations/sydney.astro', must: [/ISO 27001/, /Sydney/, /NSW/] },
  { file: 'src/pages/locations/melbourne.astro', must: [/ISO 27001/, /Melbourne/, /VIC/] },
  { file: 'src/pages/locations/canberra.astro', must: [/ISO 27001/, /Canberra/, /ACT/] },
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

// The RFFR guide answers "what is rffr", "rffr meaning" and "rffr milestone
// 3", which had impressions but no page. Its facts come from DEWR's RFFR
// pages; these pin the ones a provider plans around.
test('the RFFR guide exists, cites DEWR and is linked from the RFFR pages', () => {
  const src = read('src/pages/resources/rffr-guide.astro');
  const title = pick(src, /const pageTitle = '([^']+)'/);
  const desc = pick(src, /const pageDesc = '([^']+)'/);
  assert.match(title, /What Is RFFR\?/);
  assert.match(title, /Right Fit For Risk/);
  assert.ok(title.length <= 65 && desc.length <= 160, `${title.length} / ${desc.length}`);
  assert.match(src, /dewr\.gov\.au\/right-fit-risk-cyber-security-accreditation/);
  for (const fact of [/within 9 months of the Deed Commencement Date/, /2,000 or more/, /Milestones 1, 2 and 3/, /within 5 business days/i, /third anniversary/]) {
    assert.match(src, fact);
  }
  assert.match(src, /FAQPage/);
  for (const p of ['src/pages/services/rffr.astro', 'src/pages/resources/index.astro', 'src/components/RelatedResources.astro']) {
    assert.match(read(p), /rffr-guide/, `${p} links the guide`);
  }
});

test('the ISO 27001 cost guide adds up and answers the cost question', () => {
  const src = read('src/pages/resources/iso27001-cost-australia.astro');
  // Components 1 and 2 ($25k–$85k + $8k–$22k) must sum to the stated sub-total.
  assert.match(src, /Mid-market range: \$25,000–\$85,000/);
  assert.match(src, /Mid-market range: \$8,000–\$22,000/);
  assert.match(src, /\$33,000–\$107,000 for readiness and the certification audit \(Components 1 and 2\)/);
  assert.doesNotMatch(src, /\$40,000–\$130,000 in external costs \(Components 1\+2\)/);
  assert.match(src, /FAQPage/);
  assert.match(src, /How much does ISO 27001 certification cost in Australia\?/);
});

test('the ISO 27001 cost guide opens with the answer and makes no claim we cannot source', () => {
  const src = read('src/pages/resources/iso27001-cost-australia.astro');
  const title = src.match(/const pageTitle = '((?:[^'\\]|\\.)*)'/)[1].replace(/\\'/g, "'");
  const desc = src.match(/const pageDesc = '((?:[^'\\]|\\.)*)'/)[1];
  assert.match(title, /ISO 27001 Cost in Australia 2026/);
  assert.ok(title.length <= 65 && desc.length <= 160, `${title.length} / ${desc.length}`);
  const hero = src.slice(src.indexOf('<h1'), src.indexOf('AT A GLANCE'));
  assert.match(hero, /ISO 27001 cost in Australia \(2026\)/);
  assert.match(hero, /\$40,000–\$130,000/, 'the year-one answer is in the first screen');
  assert.match(src, /What it costs, at a glance/);
  for (const q of [/How do I get ISO 27001 certified in Australia\?/, /Who can certify us/, /Is “ISO accreditation” a cost I pay\?/]) {
    assert.match(src, q);
  }
  // Removed 26 Dec 2026: competitor quotes and claims with no source behind them.
  for (const gone of [/\$148,000/, /Big 4 firms? (quote|came in)/, /\$115,000/, /Checkpoint included/, /included in a Compliance365 engagement/, /A real engagement shape/]) {
    assert.doesNotMatch(src, gone);
  }
  assert.match(src, /not an invoice from a real client/);
  for (const p of ['src/pages/services/iso27001.astro', 'src/components/RelatedResources.astro']) {
    assert.match(read(p), /resources\/iso27001-cost-australia/, `${p} links the guide`);
  }
});

test('the Essential Eight page is about reaching ML2, with the DISP requirement sourced', () => {
  const src = read('src/pages/services/essential-eight.astro');
  const [, title] = src.match(/<Base\s+title="([^"]*)"/);
  const [, desc] = src.match(/<Base[\s\S]*?description="([^"]*)"/);
  assert.match(title, /Essential Eight ML2/);
  assert.match(title, /DISP/);
  assert.ok(title.length <= 65 && desc.length <= 160, `${title.length} / ${desc.length}`);
  assert.match(src, /What is Essential Eight Maturity Level 2\?/);
  assert.match(src, /id="disp-ml2"/);
  assert.match(src, /DISP-member-requirements-factsheet\.pdf/, 'cites Defence');
  assert.match(src, /cyber\.gov\.au\/sites\/default\/files\/2026-10\/Essential%20Eight%20maturity%20model%20FAQ/, 'cites ASD');
  assert.equal((src.match(/Do DISP members need Essential Eight ML2\?/g) || []).length, 2, 'on the page and in the FAQ data');
  // Wrong or unsourced, removed Dec 2026. ASD does not recommend ML2 for everyone, and ML1 is not a half-finished ML2.
  for (const gone of [/ASD-recommended baseline/, /partially implemented/, /30–40%/, /closer than you think/, /Self-attestation isn't sufficient/]) {
    assert.doesNotMatch(src, gone);
  }
});

test('the ISO 42001 page makes no claim we cannot source', () => {
  const src = read('src/pages/services/iso42001.astro');
  for (const gone of [/88%/, /only 8%/, /immature/, /satisfies all of them/, /fastest path to demonstrating/, /Nobody else gives you/, /Combined engagements typically reduce total cost/]) {
    assert.doesNotMatch(src, gone);
  }
  assert.equal((src.match(/certification does not prove you comply with the Act/g) || []).length, 2, 'on the page and in the FAQ data');
});

test('the RFFR guide describes the SoA template as DEWR issues it', () => {
  const src = read('src/pages/resources/rffr-guide.astro');
  const rffr = JSON.parse(read('src/data/rffr-controls.json'));
  // Counts come from the control data the SoA library uses, so the two pages agree.
  assert.match(src, /\{c\.ismTotal\}/);
  assert.match(src, /\{c\.rffrCore\}/);
  assert.equal(rffr.counts.deeds, 7);
  assert.equal((src.match(/^  '[^']+',$/gm) || []).length, rffr.counts.deeds, 'one line per deed obligation');
  for (const fact of [/Category 1 completes three worksheets and Category 2A completes two/, /risk can't be transferred/, /very few outstanding controls at the final milestone/, /ISO\/IEC 27001:2022/, /What is RFFR Milestone 3\?/, /formally called the Accreditation stage/, /External Systems Assurance Framework \(ESAF\)/]) {
    assert.match(src, fact);
  }
});

// Service pages rework (Matt, 26 Dec 2026): each page's title names the search
// it should win, and pages that used to compete point at one main page.
for (const [file, title] of [
  ['src/pages/services/iso27001.astro', /ISO 27001 Certification Consulting Australia/],
  ['src/pages/services/internal-audit.astro', /ISO 27001 Internal Audit Services Australia/],
  ['src/pages/services/irap.astro', /IRAP Assessment Readiness Australia/],
  ['src/pages/services/disp-ism-irap.astro', /DISP Membership and ISM Compliance/],
  ['src/pages/services/rffr.astro', /RFFR Accreditation.*Right Fit For Risk/],
  ['src/pages/services/is18.astro', /IS18 Compliance.*Annual Return/],
]) {
  test(`${file}: title names the search and fits in Google`, () => {
    const t = readFileSync(new URL('../' + file, import.meta.url), 'utf8').match(/\n {2}title="([^"]+)"/)[1];
    assert.match(t, title);
    assert.ok(t.length <= 65, `${t.length} characters`);
  });
}

test('each city page explains who does what, and never says we certify', () => {
  for (const c of ['adelaide', 'brisbane', 'canberra', 'melbourne', 'perth', 'sydney']) {
    const s = readFileSync(new URL(`../src/pages/locations/${c}.astro`, import.meta.url), 'utf8');
    assert.match(s, /<CityIso27001 city=/, c);
    assert.doesNotMatch(s, /weeks to certificate|30–40%/, c);
  }
});

test('the DISP page sends IRAP work to the IRAP page and its timeline agrees with it', () => {
  const s = readFileSync(new URL('../src/pages/services/disp-ism-irap.astro', import.meta.url), 'utf8');
  assert.match(s, /services\/irap\//);
  assert.doesNotMatch(s, /10–16 weeks|failing IRAP|ASD-authorised/);
});
