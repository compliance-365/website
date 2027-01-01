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
  assert.match(home, /<HomeShowcase \/>/);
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
    assert.match(show, new RegExp(`id: '${id}'`));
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
