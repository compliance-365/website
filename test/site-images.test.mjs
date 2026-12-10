// Site imagery: real product screens over stock photos, one picture per
// service, and link-preview cards that show the whole title.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('About shows a real Checkpoint screen, not the stock city photo', () => {
  const about = read('src/pages/about/index.astro');
  assert.doesNotMatch(about, /about\.jpg/);
  assert.match(about, /<CheckpointShot id="internalAudits"/);
  assert.ok(!existsSync(new URL('../src/assets/about.jpg', import.meta.url)));
});

test('IRAP has its own illustration, not the DISP one', () => {
  assert.ok(existsSync(new URL('../public/assets/illus-irap.svg', import.meta.url)));
  assert.match(read('src/pages/services/irap.astro'), /assets\/illus-irap\.svg/);
  const idx = read('src/pages/services/index.astro');
  const irap = idx.slice(idx.indexOf("title: 'IRAP Readiness'"));
  assert.match(irap.slice(0, irap.indexOf('},')), /illus-irap\.svg/);
});

test('cover illustrations use the brand palette and fonts', () => {
  for (const f of ['blog-apra-cps230-e8', 'blog-e8-ml2-vs-ml3', 'blog-asd-essentials-status', 'blog-ransomware-reporting',
    'blog-nis2-exposure', 'blog-iso27001-vs-27701', 'blog-iso27701-2025', 'blog-iso27001-vs-soc2', 'blog-soc2-readiness',
    'blog-disp-certification', 'blog-ism-september-2026']) {
    const svg = read(`public/assets/${f}.svg`);
    assert.match(svg, /viewBox="0 0 960 420"/, `${f} matches the other covers' shape`);
    assert.match(svg, /#BE4A1E/, `${f} uses brand orange`);
    assert.match(svg, /font-family="Manrope/, `${f} names the brand font`);
  }
});

test('link-preview cards fit long titles instead of cutting them mid-sentence', () => {
  const og = read('src/pages/og/[slug].png.ts');
  assert.match(og, /const t = clamp\(title, 120\)/);
  assert.match(og, /fontSize: titleSize/);
  assert.match(og, /lastIndexOf\(' '\)/, 'clamp cuts at a word boundary');
});

test('email signature logo is a small hosted PNG at a fixed address', () => {
  // Email signatures link this file by URL (Gmail, Apollo and Outlook strip
  // embedded data: images). Keep the path stable: sent emails point at it.
  const buf = readFileSync(new URL('../public/assets/email/c365-logo-112.png', import.meta.url));
  assert.equal(buf.toString('ascii', 1, 4), 'PNG');
  assert.equal(buf.readUInt32BE(16), 112, 'width is 2x the 56px display size');
  assert.equal(buf.readUInt32BE(20), 112);
  assert.ok(buf.length < 20 * 1024, 'small enough that mail clients load it quickly');
});
