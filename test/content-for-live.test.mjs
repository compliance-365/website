// 24 Dec 2026: outsideview.json merged into the content repo while clients were on 1.281.1, which does not know
// that module. The live half of the deploy stopped with "no module key" and nothing could be published.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import CheckpointLib from '../public/checkpoint/lib.js';
import { copyContentForLive } from '../scripts/content-for-live.mjs';

/* A live checkout whose lib.js knows only the asdessentials fallback, like 1.281.1. */
function setup(files, keys) {
  const d = mkdtempSync(join(tmpdir(), 'cp-live-'));
  const content = join(d, 'content'), live = join(d, 'live');
  mkdirSync(content); mkdirSync(join(live, 'public/checkpoint'), { recursive: true });
  writeFileSync(join(live, 'public/checkpoint/lib.js'), "module.exports = { moduleKeyFor: (k, id) => k[id] || (id === 'asdessentials' ? k.essential8 : null) || null };");
  files.forEach((f) => writeFileSync(join(content, f + '.json'), '{"moduleId":"' + f + '"}'));
  writeFileSync(join(content, 'README.md'), 'x');
  writeFileSync(join(d, 'keys.json'), JSON.stringify(keys));
  return { content, live, keys: join(d, 'keys.json'), copied: () => readdirSync(join(live, 'checkpoint-content')).sort() };
}
const KEYS = { ai: 'k1', essential8: 'k2', soc2: 'k3' };

test('main knows Outside view through another module\'s key', () => {
  assert.equal(CheckpointLib.moduleKeyFor(KEYS, 'outsideview'), 'k1');
});
test('a module added after the live version is left out of the live build', async () => {
  const s = setup(['ai', 'asdessentials', 'essential8', 'outsideview', 'soc2'], KEYS);
  const r = await copyContentForLive(s.content, s.live, s.keys);
  assert.deepEqual(r.leftOut, ['outsideview.json']);
  assert.deepEqual(s.copied(), ['ai.json', 'asdessentials.json', 'essential8.json', 'soc2.json']);
});
test('a framework with no key anywhere is still copied, so the deploy still stops on it', async () => {
  const s = setup(['ai', 'rffr'], KEYS);
  const r = await copyContentForLive(s.content, s.live, s.keys);
  assert.deepEqual(r.leftOut, []);
  assert.deepEqual(s.copied(), ['ai.json', 'rffr.json']);
});
test('no keys file: everything is copied and the build decides', async () => {
  const s = setup(['ai', 'outsideview'], KEYS);
  await copyContentForLive(s.content, s.live, s.keys + '.none');
  assert.deepEqual(s.copied(), ['ai.json', 'outsideview.json']);
});
test('the deploy uses it for the live build and still requires every pack', () => {
  const yml = readFileSync(new URL('../.github/workflows/deploy.yml', import.meta.url), 'utf8');
  const step = yml.slice(yml.indexOf('- name: Build the live Checkpoint'), yml.indexOf('- name: Put both versions'));
  assert.match(step, /node scripts\/content-for-live\.mjs checkpoint-content "\$live" tools\/module-keys\.json/);
  assert.match(step, /REQUIRE_ALL_PACKS: '1'/);
  assert.doesNotMatch(step, /ln -s/);
});
