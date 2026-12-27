import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { changedPages, main, parseSitemap } from '../scripts/indexnow-submit.mjs';

const url = (loc, lastmod) => `<url><loc>${loc}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`;
const A = 'https://www.compliance365.com.au/a/';
const B = 'https://www.compliance365.com.au/b/';

test('only new or changed pages are announced', () => {
  const current = parseSitemap(url(A, '2026-12-27T00:00:00.000Z') + url(B));
  assert.deepEqual(current, { [A]: '2026-12-27T00:00:00.000Z', [B]: '' });
  assert.deepEqual(changedPages(current, current), []);
  assert.deepEqual(changedPages(current, { [A]: '2026-12-01T00:00:00.000Z', [B]: '' }), [A]);
  assert.deepEqual(changedPages(current, { [A]: '2026-12-27T00:00:00.000Z' }), [B]);
});

test('with no earlier list, only pages from the last seven days are announced', () => {
  const now = new Date('2026-12-28T00:00:00Z');
  assert.deepEqual(changedPages({ [A]: '2026-12-27T00:00:00Z', [B]: '2026-11-01T00:00:00Z' }, null, now), [A]);
});

test('the saved list moves on only after IndexNow accepts, and nothing is sent twice', async () => {
  const state = join(mkdtempSync(join(tmpdir(), 'indexnow-')), 'state.json');
  const sent = [];
  const fake = (status) => async (target, opts) => {
    if (target.includes('sitemap')) return new Response(url(A, new Date().toISOString().slice(0, 10)));
    sent.push(JSON.parse(opts.body));
    return new Response('', { status });
  };
  await assert.rejects(main(state, fake(500)));
  assert.equal(existsSync(state), false);
  await main(state, fake(202));
  await main(state, fake(202));
  assert.equal(sent.length, 2, 'the failed try and the retry, then nothing');
  assert.deepEqual(sent[1].urlList, [A]);
  assert.equal(readFileSync(`public/${sent[1].key}.txt`, 'utf8').trim(), sent[1].key);
});

test('the release downloads full history, so sitemap dates are per page', () => {
  const deploy = readFileSync('.github/workflows/deploy.yml', 'utf8');
  const [build, intl] = [deploy.slice(0, deploy.indexOf('npx astro build')), deploy.slice(0, deploy.indexOf('npm run build:intl'))];
  assert.match(build, /fetch-depth: 0/);
  assert.match(intl.slice(intl.lastIndexOf('actions/checkout@v4')), /fetch-depth: 0/);
});
