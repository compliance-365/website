// Every redirect in astro.config.mjs must point away from a page that no
// longer exists, and its source URL must stay out of the sitemap. A
// redirect whose source is still a live page, or that is still listed in
// the sitemap, sends Google two answers for one URL.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const config = read('astro.config.mjs');

const redirectBlock = config.match(/redirects:\s*\{([\s\S]*?)\n\s*\},/)[1];
const redirects = [...redirectBlock.matchAll(/^\s*'([^']+)':\s*'([^']+)'/gm)].map((m) => [m[1], m[2]]);
const excludeBlock = config.match(/const SITEMAP_EXCLUDE = \[([\s\S]*?)\];/)[1];
const excluded = new Set([...excludeBlock.matchAll(/'([^']+)'/g)].map((m) => m[1]));

const sourceFor = (path) => {
  const h = path.replace(/^\/|\/$/g, '');
  const cands = [`src/pages/${h}.astro`, `src/pages/${h}/index.astro`];
  if (h.startsWith('blog/')) cands.push(`src/content/blog/${h.slice(5)}.md`);
  if (h.startsWith('case-studies/')) cands.push(`content/case-studies/${h.slice(13)}.md`);
  return cands.find((c) => existsSync(new URL('../' + c, import.meta.url)));
};
// A target may also be built from a data list by a [slug].astro route (for
// example /checkpoint-console/compare/grc-platforms/): the slug must then
// appear in that route's source or the data it imports.
const targetExists = (path) => {
  if (path === '/' || sourceFor(path)) return true;
  const h = path.replace(/^\/|\/$/g, '');
  const parts = h.split('/');
  const route = `src/pages/${parts.slice(0, -1).join('/')}/[slug].astro`;
  if (!existsSync(new URL('../' + route, import.meta.url))) return false;
  const slug = parts.at(-1);
  const src = read(route);
  const imports = [...src.matchAll(/from\s+'(\.{1,2}\/[^']+)'/g)]
    .flatMap((m) => ['', '.ts', '.js', '.mjs'].map((ext) => new URL(m[1] + ext, new URL('../' + route, import.meta.url))));
  return [src, ...imports.filter((u) => existsSync(u) && !statSync(u).isDirectory()).map((u) => readFileSync(u, 'utf8'))].some((t) => t.includes(`'${slug}'`) || t.includes(`"${slug}"`));
};

test('redirects were found in astro.config.mjs', () => {
  assert.ok(redirects.length >= 10, `found ${redirects.length}`);
});

test('no redirect source is still a live page', () => {
  for (const [from] of redirects) assert.equal(sourceFor(from), undefined, `${from} still has a source file`);
});

test('every redirect target is a real page', () => {
  for (const [from, to] of redirects) assert.ok(targetExists(to), `${from} -> ${to}: no page for the target`);
  assert.equal(targetExists('/blog/no-such-post/'), false);
  assert.equal(targetExists('/checkpoint-console/compare/no-such-page/'), false);
});

test('the ASD Essentials news post points at the fuller guide', () => {
  const pair = redirects.find(([from]) => from === '/blog/asd-essentials-published/');
  assert.deepEqual(pair, ['/blog/asd-essentials-published/', '/resources/asd-essentials-framework/']);
  assert.ok(excluded.has('https://www.compliance365.com.au/blog/asd-essentials-published/'));
});

test('no page on the site still links to the retired ASD Essentials post', () => {
  for (const p of ['src/content/blog/essentials-series-status-october-2026.md', 'src/data/compliance-calendar.js', 'public/llms.txt', 'src/pages/resources/index.astro']) {
    assert.ok(!read(p).includes('blog/asd-essentials-published'), p);
  }
});
