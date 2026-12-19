// SEO changes of 11 Dec 2026: visible links to the country pages, breadcrumbs
// on the main pages, three country guides, four blog posts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { INTL_GUIDES, INTL_PATHS, REGIONS } from '../src/data/site.js';
import { INTL_GUIDE_COPY } from '../src/data/intl-guides.js';
import { REGION_COPY } from '../src/data/regions.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('the Australian footer links to every country page', () => {
  const f = read('src/components/Footer.astro');
  for (const r of Object.keys(REGIONS)) assert.match(f, new RegExp(`INTL_ORIGIN \\+ '/${r}/'`), r);
  assert.match(f, /VARIANT !== 'intl'/, 'not shown on the international site itself');
});

test('the contact page links to the country pages', () => {
  const c = read('src/pages/contact.astro');
  for (const r of Object.keys(REGIONS)) assert.ok(c.includes(`compliance365.io/${r}/`), r);
});

test('main pages carry breadcrumbs', () => {
  for (const p of ['about/index', 'book', 'contact', 'how-we-work', 'pricing', 'security/index', 'services/index',
    'services/integrated-iso', 'training/index', 'government', 'case-studies/index', 'posture-scan/index', 'checklist/index']) {
    assert.match(read(`src/pages/${p}.astro`), /breadcrumbs=\{\[/, p);
  }
});

test('contact service area includes Singapore and New Zealand', () => {
  assert.match(read('src/layouts/BaseLayout.astro'), /"areaServed": \["AU", "US", "GB", "AE", "SG", "NZ"\]/);
});

test('each country guide is a real intl page, has copy, and is linked from its country page', () => {
  for (const slug of Object.keys(INTL_GUIDE_COPY)) {
    const [region, page] = slug.split('/');
    assert.ok(INTL_GUIDES.some((g) => g.region === region && g.page === page), `${slug} in INTL_GUIDES`);
    assert.ok(INTL_PATHS.includes(`/${slug}/`));
    assert.ok(REGION_COPY[region].guides.some((g) => g.href === `/${slug}/`), `${slug} linked from /${region}/`);
    const g = INTL_GUIDE_COPY[slug];
    assert.ok(g.description.length >= 70 && g.description.length <= 165, `${slug} description length`);
    assert.ok(g.faq.length >= 3 && g.sections.length >= 3);
  }
});

test('guides and posts name no person and make no list or assessor claims', () => {
  const texts = [JSON.stringify(INTL_GUIDE_COPY)];
  for (const f of ['how-long-does-iso-27001-take-australia', 'iso-27001-for-small-business-australia',
    'choose-iso-27001-certification-body-australia', 'iso-27001-internal-audit-guide']) {
    assert.ok(existsSync(new URL(`../src/content/blog/${f}.md`, import.meta.url)), f);
    texts.push(read(`src/content/blog/${f}.md`));
  }
  for (const t of texts) {
    assert.doesNotMatch(t, /Matt|Nicholas|Callum|\bpreferred (supplier|provider)|approved (supplier|vendor)|\bpanel member/i);
    assert.doesNotMatch(t, /100% first-time pass/i);
  }
});

test('new blog posts have their own cover image', () => {
  for (const c of ['iso27001-timeline', 'iso27001-small-business', 'iso27001-cert-body', 'iso27001-internal-audit']) {
    assert.ok(existsSync(new URL(`../public/assets/blog-${c}.svg`, import.meta.url)), c);
  }
});

test('19 Dec overseas guides: one per target country, linked from AU posts', () => {
  for (const s of ['sg/iso-27001-for-mas-supplier-reviews', 'nz/privacy-act-ipp-3a-indirect-collection', 'uk/iso-27701-uk-gdpr', 'us/soc-2-vs-iso-27001']) {
    assert.ok(INTL_GUIDE_COPY[s], s);
    const found = ['iso27001-vs-soc2-australia', 'iso-27001-vs-iso-27701-australia'].some((f) => read(`src/content/blog/${f}.md`).includes(`compliance365.io/${s}/`));
    assert.ok(found, `${s} linked from an AU post`);
  }
});
