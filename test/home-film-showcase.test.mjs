import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';

const home = readFileSync('src/pages/index.astro', 'utf8');
const film = readFileSync('src/components/HomeFilm.astro', 'utf8');
const show = readFileSync('src/components/HomeShowcase.astro', 'utf8');
const A = 'public/assets/home-film/';
const CLIPS = ['posture-scan', 'training', 'suppliers', 'incidents', 'automation'];

test('the home page has the story film and the five clips, and the old black explainer box is gone', () => {
  assert.match(home, /<HomeFilm \/>/);
  assert.match(home, /<HomeShowcase cta=\{false\} \/>/);
  assert.doesNotMatch(home, /HomeExplainer/);
});

test('nothing downloads until play: posters only, preload none', () => {
  assert.match(film, /preload="none"/);
  assert.match(film, /poster=/);
  assert.doesNotMatch(show.split('<style>')[0], /<video|<source/);
  assert.match(show, /loading="lazy"/);
});

test('the film has a captions track and a transcript, and says the voice is AI', () => {
  assert.match(film, /<track kind="captions" srclang="en-AU"/);
  assert.match(film, /Read the transcript/);
  assert.match(film, /AI voice/);
  assert.match(show, /AI voice/);
  assert.ok(existsSync(A + 'story-film.en-AU.vtt'));
});

test('every clip has a video and a poster, and stays small', () => {
  for (const id of CLIPS) {
    assert.ok(existsSync(`${A}clip-${id}.mp4`), id);
    assert.ok(existsSync(`${A}clip-${id}.webp`), id);
    assert.ok(statSync(`${A}clip-${id}.mp4`).size < 2_000_000, id + ' under 2 MB');
    assert.match(readFileSync('src/data/videos.js', 'utf8'), new RegExp(`id: '${id}'`));
  }
  assert.ok(statSync(A + 'story-film.mp4').size < 3_000_000);
});

test('the one-click demo button is there, and the swipe row cannot push the page sideways', () => {
  assert.match(show, /checkpoint\/\?demo=1/);
  assert.match(show, /Try Checkpoint now/);
  assert.match(show, /\.hs-row \{[^}]*overflow-x:auto/);
});

test('no matt name, no pass-rate claims in the new film and clips copy', () => {
  for (const t of [film, show].map((x) => x.split('<style>')[0])) {
    assert.doesNotMatch(t, /Matt|Nicholas/);
    assert.doesNotMatch(t, /first.?time|100%|passed first|pass rate/i);
  }
});

// ---- Video pages for search (watch pages, structured data, sitemap) ----
const watch = readFileSync('src/pages/watch/[slug].astro', 'utf8');
const vids = readFileSync('src/data/videos.js', 'utf8');
const vsm = readFileSync('src/pages/video-sitemap.xml.ts', 'utf8');
const robots = readFileSync('public/robots.txt', 'utf8');

test('every video has a watch page with VideoObject data, a thumbnail, a file URL and a transcript', () => {
  for (const id of ['story-film', ...CLIPS]) assert.match(vids, new RegExp(`id: '${id}'`));
  for (const f of ['thumbnailUrl', 'uploadDate', 'duration', 'contentUrl', 'transcript', "'@type': 'VideoObject'"]) assert.ok(watch.includes(f), f);
  assert.match(watch, /What is said/);
  assert.match(watch, /<video[^>]*preload="none"/);
  assert.match(watch, /<h1>/);
});

test('video data: unique slugs, ISO durations that match the labels, files exist', () => {
  const slugs = [...vids.matchAll(/slug: '([^']+)'/g)].map((m) => m[1]);
  assert.equal(slugs.length, 6);
  assert.equal(new Set(slugs).size, 6);
  for (const m of vids.matchAll(/secs: (\d+), duration: 'PT(\d+)S', file: '([^']+)', poster: '([^']+)'/g)) {
    assert.equal(m[1], m[2], 'label matches duration');
    assert.ok(existsSync(A + m[3]) && existsSync(A + m[4]), m[3]);
  }
});

test('the video sitemap lists every watch page and is named in robots.txt; the home page and Checkpoint page link to watch pages', () => {
  assert.match(vsm, /video:content_loc/);
  assert.match(vsm, /video:thumbnail_loc/);
  assert.match(robots, /Sitemap: https:\/\/www\.compliance365\.com\.au\/video-sitemap\.xml/);
  assert.match(show, /watch\/\$\{c\.slug\}/);
  assert.match(readFileSync('src/pages/checkpoint-console/index.astro', 'utf8'), /<HomeShowcase /);
  assert.match(readFileSync('src/pages/services/iso27001.astro', 'utf8'), /<HomeFilm /);
});

test('video copy makes no pass-rate claims, names no one, and says the voice is AI', () => {
  assert.doesNotMatch(vids, /\bMatt\b|Nicholas|first.?time|100%|pass rate/i);
  assert.match(watch, /AI voice/);
});
