// The ISO 42001 cost and audit guides, and the free resources every service
// page links to (Matt, 27 Dec 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const exists = (p) => existsSync(new URL('../' + p, import.meta.url));
const COST = 'src/pages/resources/iso42001-cost-australia.astro';
const AUDIT = 'src/pages/resources/iso42001-audit-australia.astro';

for (const [file, words] of [[COST, /ISO 42001 Certification Cost in Australia/], [AUDIT, /ISO 42001 Audit in Australia/]]) {
  test(`${file}: title and description fit, and other pages link to it`, () => {
    const src = read(file);
    const title = src.match(/const pageTitle = '([^']+)'/)[1];
    const desc = src.match(/const pageDesc = '([^']+)'/)[1];
    assert.match(title, words);
    assert.ok(title.length <= 65, `title is ${title.length}`);
    assert.ok(desc.length <= 160, `description is ${desc.length}`);
    assert.match(src, /FAQPage/);
    const slug = file.match(/([^/]+)\.astro$/)[1];
    for (const p of ['src/pages/services/iso42001.astro', 'src/pages/resources/index.astro', 'src/components/RelatedResources.astro', 'src/components/FreeResources.astro', 'public/llms.txt', 'src/content/blog/ai-governance-iso42001-playbook.md']) {
      assert.ok(read(p).includes(slug), `${p} links ${slug}`);
    }
  });
}

test('the cost guide takes our prices from the estimator and names whose audit estimate it quotes', () => {
  const src = read(COST);
  assert.match(src, /from '\.\.\/\.\.\/data\/cost-estimator\.js'/);
  assert.match(src, /bands\.s\)/);
  assert.match(src, /These are its figures, not ours/);
  assert.match(src, /certbetter\.com/);
  // Matt, 27 Dec 2026: say 30–40% lower for ISO 27001 holders, but no dollar figures.
  assert.match(src, /typically 30–40% lower/);
  assert.doesNotMatch(src, /factor|r\.plus/);
});

test('the cost guide opens with a first-year total that matches our price plus the audit estimate', async () => {
  const src = read(COST);
  const { FRAMEWORKS } = await import('../src/data/cost-estimator.js');
  const [lo, hi] = FRAMEWORKS.iso42001.scopes[0].bands.s;
  const [auditLo, auditHi] = src.match(/AUDIT_ESTIMATE = \[(\d+), (\d+)\]/).slice(1).map(Number);
  const k = (n) => `$${n / 1000}k`;
  const desc = src.match(/const pageDesc = '([^']+)'/)[1];
  assert.ok(desc.includes(`${k(lo + auditLo)}–${k(hi + auditHi)} in year one`), desc);
  assert.ok(desc.includes(`${k(lo)}–${k(hi)} to get ready`), desc);
  assert.ok(src.indexOf('{firstYear}</strong>') < src.indexOf('id="prices"'), 'the total is in the first lines');
});

test('the audit guide says consultants cannot certify and sources each accreditation', () => {
  const src = read(AUDIT);
  assert.match(src, /Consultants, including us, cannot issue the certificate/);
  assert.match(src, /does not prove you comply with the Act/);
  const bodies = src.match(/const bodies = \[([\s\S]*?)\n\];/)[1].split('\n').filter((l) => l.includes('name:'));
  assert.ok(bodies.length >= 3);
  for (const b of bodies) assert.match(b, /url: 'https:\/\//);
});

test('every service page links its free resources, and every link exists', () => {
  const comp = read('src/components/FreeResources.astro');
  const pages = readdirSync(new URL('../src/pages/services/', import.meta.url)).filter((f) => f.endsWith('.astro') && f !== 'index.astro');
  assert.ok(pages.length >= 14);
  for (const f of pages) {
    const fw = (read('src/pages/services/' + f).match(/<FreeResources fw="([^"]+)" \/>/) || [])[1];
    assert.ok(fw, `${f} shows the free resources`);
    assert.match(comp, new RegExp(`^  '?${fw}'?: \\[`, 'm'), `${fw} has a list`);
  }
  const urls = [...comp.matchAll(/u: '([^']+)'/g)].map((m) => m[1].split('#')[0].replace(/\/$/, ''));
  assert.ok(urls.length > 20);
  for (const u of urls) {
    const ok = exists(`src/pages/${u}.astro`) || exists(`src/pages/${u}/index.astro`) || (u.startsWith('blog/') && exists(`src/content/${u}.md`));
    assert.ok(ok, `${u} exists`);
  }
});

test('the ISO 27001 pages answer "do we need SOC 2 too?"', () => {
  for (const p of ['src/pages/services/iso27001.astro', 'src/pages/resources/iso27001-cost-australia.astro']) {
    assert.match(read(p), /id="soc2-too"/, p);
  }
});

test('the ASD Essentials timeline stacks on phones instead of pushing the page sideways', () => {
  const src = read('src/pages/resources/asd-essentials-framework.astro');
  assert.ok((src.match(/class="tl-row"/g) || []).length >= 4);
  assert.match(src, /\.tl-row \{ flex-direction: column/);
});

test('the ISO 42001 vs ISO 27001 guide answers which one, and prints no discounted dollars', () => {
  const src = read('src/pages/resources/iso42001-vs-iso27001.astro');
  const title = src.match(/\btitle="([^"]+)"/)[1];
  const desc = src.match(/\bdescription="([^"]+)"/)[1];
  assert.match(title, /ISO 42001 vs ISO 27001/);
  assert.ok(title.length <= 65 && desc.length <= 160, `${title.length} / ${desc.length}`);
  for (const fact of [/38 Annex A controls/, /93 Annex A controls/, /clauses 6\.1\.4 and 8\.4/, /ISO 42001 can be certified on its own/]) assert.match(src, fact);
  assert.doesNotMatch(src, /\$\d/);
  for (const p of ['src/components/RelatedResources.astro', 'src/pages/services/iso42001.astro', 'src/pages/resources/index.astro', 'public/llms.txt']) {
    assert.match(read(p), /iso42001-vs-iso27001/, p);
  }
});

test('the "who needs ISO 42001" guide says it is voluntary, sources each buyer and prints no dollars', () => {
  const src = read('src/pages/resources/who-needs-iso42001.astro');
  const title = src.match(/const pageTitle = '([^']+)'/)[1];
  const desc = src.match(/const pageDesc = '([^']+)'/)[1].replace(/\\u2019/g, '’');
  assert.match(title, /Who Needs ISO 42001/);
  assert.ok(title.length <= 65 && desc.length <= 160, `${title.length} / ${desc.length}`);
  assert.match(src, /no law in Australia makes you get it/);
  assert.match(src, /one of two ways to meet it, not the only one/);
  assert.match(src, /does not prove you comply with the Act/);
  const asks = src.match(/const asks = \[([\s\S]*?)\n\];/)[1].split('\n').filter((l) => l.includes('who:'));
  assert.equal(asks.length, 4);
  for (const a of asks) assert.match(a, /src: 'https:\/\//);
  assert.doesNotMatch(src, /\$\d/);
  for (const p of ['src/components/RelatedResources.astro', 'src/components/FreeResources.astro', 'src/pages/services/iso42001.astro', 'src/pages/resources/index.astro', 'public/llms.txt']) {
    assert.match(read(p), /who-needs-iso42001/, p);
  }
});

test('the AI impact assessment guide has the template, a clearly made-up example and the right clauses', () => {
  const src = read('src/pages/resources/ai-impact-assessment.astro');
  const title = src.match(/const pageTitle = '([^']+)'/)[1];
  const desc = src.match(/const pageDesc = '([^']+)'/)[1];
  assert.match(title, /AI Impact Assessment/);
  assert.ok(title.length <= 65 && desc.length <= 160, `${title.length} / ${desc.length}`);
  assert.match(src, /This example is made up\./);
  for (const c of [/6\.1\.4/, /8\.4/, /A\.5\.2/, /A\.5\.3/, /A\.5\.4/, /A\.5\.5/]) assert.match(src, c);
  assert.equal(src.match(/const parts = \[([\s\S]*?)\n\];/)[1].trim().split('\n').length, 10, 'the page says ten headings');
  assert.match(read('src/pages/resources/iso42001-vs-nist-ai-rmf-eu-ai-act.astro'), /Clause 6\.1\.4 — AI system impact assessment/);
  for (const p of ['src/components/RelatedResources.astro', 'src/components/FreeResources.astro', 'src/pages/resources/index.astro', 'src/content/blog/ai-governance-iso42001-playbook.md', 'public/llms.txt']) {
    assert.match(read(p), /ai-impact-assessment/, p);
  }
});

test('the Annex A controls guide lists all 38 once, in our words, and other pages link to it', () => {
  const src = read('src/pages/resources/iso42001-annex-a-controls.astro');
  const title = src.match(/const pageTitle = '([^']+)'/)[1];
  const desc = src.match(/const pageDesc = '([^']+)'/)[1];
  assert.match(title, /ISO 42001 Annex A Controls/);
  assert.ok(title.length <= 65 && desc.length <= 160, `${title.length} / ${desc.length}`);
  const refs = [...src.matchAll(/\{ ref: '(A\.\d+\.[\d.]+)', name: '[^']+', ask: '[^']+', keep: '[^']+', who: '(?:all|build|sell)' \}/g)].map((m) => m[1]);
  const run = (p, to) => Array.from({ length: to - 1 }, (_, i) => `${p}.${i + 2}`);
  // The first number in each group is its objective, so controls start at 2.
  assert.deepEqual(refs, [...run('A.2', 4), ...run('A.3', 3), ...run('A.4', 6), ...run('A.5', 5), ...run('A.6.1', 3), ...run('A.6.2', 8), ...run('A.7', 6), ...run('A.8', 5), ...run('A.9', 4), ...run('A.10', 4)]);
  assert.equal(refs.length, 38);
  assert.match(src, /This example is made up\./);
  assert.doesNotMatch(src, /\$\d/);
  for (const p of ['src/components/RelatedResources.astro', 'src/components/FreeResources.astro', 'src/pages/services/iso42001.astro', 'src/pages/resources/index.astro', 'src/pages/resources/iso42001-audit-australia.astro', 'src/content/blog/ai-governance-iso42001-playbook.md', 'public/llms.txt']) {
    assert.match(read(p), /iso42001-annex-a-controls/, p);
  }
});

test('the Microsoft 365 guide says settings are not compliance, sources its plan facts and other pages link to it', () => {
  const src = read('src/pages/resources/iso42001-microsoft-365.astro');
  const title = src.match(/const pageTitle = '([^']+)'/)[1];
  const desc = src.match(/const pageDesc = '([^']+)'/)[1];
  assert.match(title, /ISO 42001 on Microsoft 365/);
  assert.ok(title.length <= 65 && desc.length <= 160, `${title.length} / ${desc.length}`);
  assert.equal([...src.matchAll(/\{ id: '[^']+', name: '[^']+', refs: 'A\.[^']+', plan: '[^']+'/g)].length, 7, 'the page says seven steps');
  assert.match(src, /No setting makes you compliant by itself/);
  assert.match(src, /That doesn't cover you/);
  // Every plan claim comes from a Microsoft page the reader can open.
  for (const u of ['offering-iso-42001', 'audit-copilot', 'audit-solutions-overview', 'dlp-microsoft365-copilot-location-learn-about', 'sharepoint-advanced-management-licensing', 'guidance/Microsoft-Purview']) assert.ok(src.includes(u), u);
  assert.doesNotMatch(src, /\$\d/);
  for (const p of ['src/components/RelatedResources.astro', 'src/components/FreeResources.astro', 'src/pages/services/iso42001.astro', 'src/pages/resources/index.astro', 'src/pages/resources/iso42001-annex-a-controls.astro', 'src/content/blog/ai-governance-iso42001-playbook.md', 'public/llms.txt']) {
    assert.match(read(p), /iso42001-microsoft-365/, p);
  }
});
