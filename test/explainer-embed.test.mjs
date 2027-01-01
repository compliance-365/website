import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/* The old 90-second explainer (an iframe of /brand-explainer.html) is gone
   from the home page and the how-we-work page: it was slow and did not look
   good. Both now show the story film. The static explainer pages stay on
   disk, unlinked, and are still checked for fonts and claims below. */

test('the CSP still lets the site frame its own pages', () => {
  const cfg = readFileSync('astro.config.mjs', 'utf8');
  const frameSrc = cfg.match(/"frame-src ([^"]*)"/);
  assert.ok(frameSrc, 'frame-src directive not found');
  assert.match(frameSrc[1], /'self'/);
});

test('no page embeds the old explainer; the story film is used instead', () => {
  for (const f of ['src/pages/how-we-work.astro', 'src/pages/index.astro']) {
    const s = readFileSync(f, 'utf8');
    assert.doesNotMatch(s, /brand-explainer/, f);
    assert.match(s, /<HomeFilm /, f);
  }
});

test('the explainer pages load no third-party fonts', () => {
  for (const f of ['public/brand-explainer.html', 'public/brand-explainer-vertical.html']) {
    const s = readFileSync(f, 'utf8');
    assert.doesNotMatch(s, /fonts\.googleapis\.com|fonts\.gstatic\.com/, f);
    assert.match(s, /Bricolage Grotesque/, f);
  }
});

test('the old static explainer pages stay noindex and out of the sitemap', () => {
  for (const f of ['public/brand-explainer.html', 'public/brand-explainer-vertical.html']) {
    assert.match(readFileSync(f, 'utf8'), /<meta name="robots" content="noindex"/, f);
  }
  const cfg = readFileSync('astro.config.mjs', 'utf8');
  assert.doesNotMatch(cfg, /brand-explainer/); // public files are never in the generated sitemap
});
