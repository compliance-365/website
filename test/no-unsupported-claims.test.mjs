import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Marketing claims we cannot back with published evidence must not come back.
const BANNED = [/100% first-time pass/i, /passed (its|their) audit first time/i, /pass(es)? (the |its |their )?(audit )?first[- ]time(?!")/i, /60[–-]80% (less|below)/i, /Below Big 4 fees/i, /100% across all engagements/i, /100% pass rate/i, /first-time passes/i, /first-time (certification )?pass rate/i, /passed first time/i, /passed on the first attempt/i];

function walk(dir, out = []) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(astro|js|mjs|md)$/.test(n)) out.push(p);
  }
  return out;
}

test('site copy has no unsupported pass-rate or Big 4 saving claims', () => {
  const hits = [];
  // lambda/chat.js is the website chat's instructions: it must not state these claims either
  for (const f of [...walk('src'), 'lambda/chat.js']) {
    const t = readFileSync(f, 'utf8');
    for (const re of BANNED) if (re.test(t)) hits.push(`${f}: ${re}`);
  }
  assert.deepEqual(hits, []);
});

test('home page tour clip exists with a transcript', () => {
  const home = readFileSync('src/pages/index.astro', 'utf8');
  assert.match(home, /id="overview-tour"[^>]*transcript=/);
  assert.ok(statSync('public/assets/checkpoint-clips/overview-tour.mp4').size > 10000);
  assert.ok(statSync('public/assets/checkpoint-clips/overview-tour.webp').size > 1000);
});

test('demo clips do not download until they are played (page weight)', () => {
  assert.match(readFileSync('src/components/CheckpointClip.astro', 'utf8'), /preload="none"/);
});

test('phones get swipe rows and tighter sections (service pages were 25-30 screens)', () => {
  const css = readFileSync('src/styles/responsive.css', 'utf8');
  assert.match(css, /scroll-snap-type: x mandatory/);
  assert.match(css, /main \.section\{ padding-block: 2\.75rem; \}/);
});
