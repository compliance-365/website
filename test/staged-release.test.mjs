// Staged releases: every Checkpoint change reaches /checkpoint-next/ (Matt's
// own tenant) first, and reaches /checkpoint/ (every client) only when Matt
// runs the "Promote Checkpoint to all clients" workflow.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compose, referencedCheckpointFiles } from '../scripts/compose-checkpoint-channels.mjs';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');

function put(base, rel, text) {
  const p = join(base, rel);
  mkdirSync(join(p, '..'), { recursive: true });
  writeFileSync(p, text);
}

/* A built site: Checkpoint at `version` with hashed app file `hash`, an
   owner console and a marketing page that both load a shared hashed file. */
function site(version, hash) {
  const d = mkdtempSync(join(tmpdir(), 'cp-site-'));
  put(d, 'checkpoint/index.html', '<html><head><title>Checkpoint — Compliance365 Console</title></head><body><script src="app.' + hash + '.js"></script></body></html>');
  put(d, 'checkpoint/app.' + hash + '.js', 'app ' + version);
  put(d, 'checkpoint/lib.' + hash + '.js', 'lib ' + version);
  put(d, 'checkpoint/VERSION', version + '\n');
  put(d, 'checkpoint/packs/manifest.json', '{"v":"' + version + '"}');
  put(d, 'owner/index.html', '<script src="../checkpoint/app.' + hash + '.js"></script><link rel="stylesheet" href="../checkpoint/VERSION">');
  put(d, 'tools/eu-ai-act/index.html', '<script src="/checkpoint/lib.' + hash + '.js"></script><a href="/checkpoint/">Open</a><a href="/checkpoint/?demo=1">Demo</a>');
  return d;
}

describe('compose-checkpoint-channels', () => {
  test('clients keep the promoted version; main goes to /checkpoint-next/', () => {
    const dist = site('1.251.0', 'bbbbbbbbbb');
    const live = site('1.250.0', 'aaaaaaaaaa');
    const r = compose({ dist, liveDist: live, nextCommit: 'n1', liveCommit: 'l1' });
    assert.equal(r.liveVersion, '1.250.0');
    assert.equal(r.nextVersion, '1.251.0');
    assert.match(readFileSync(join(dist, 'checkpoint/index.html'), 'utf8'), /app\.aaaaaaaaaa\.js/);
    assert.match(readFileSync(join(dist, 'checkpoint-next/index.html'), 'utf8'), /app\.bbbbbbbbbb\.js/);
    assert.equal(readFileSync(join(dist, 'checkpoint/packs/manifest.json'), 'utf8'), '{"v":"1.250.0"}', 'live keeps its own content packs');
    assert.deepEqual(JSON.parse(readFileSync(join(dist, 'checkpoint/build.json'), 'utf8')), { channel: 'live', version: '1.250.0', commit: 'l1' });
    assert.deepEqual(JSON.parse(readFileSync(join(dist, 'checkpoint-next/build.json'), 'utf8')), { channel: 'next', version: '1.251.0', commit: 'n1' });
  });

  test('pages built from main still find their shared hashed files under /checkpoint/', () => {
    const dist = site('1.251.0', 'bbbbbbbbbb');
    const live = site('1.250.0', 'aaaaaaaaaa');
    compose({ dist, liveDist: live });
    assert.ok(existsSync(join(dist, 'checkpoint/app.bbbbbbbbbb.js')));
    assert.ok(existsSync(join(dist, 'checkpoint/lib.bbbbbbbbbb.js')));
    assert.ok(referencedCheckpointFiles(dist).every((p) => existsSync(p)));
  });

  test('the preview copy says so in its title; the live copy does not', () => {
    const dist = site('1.251.0', 'bbbbbbbbbb');
    compose({ dist, liveDist: site('1.250.0', 'aaaaaaaaaa') });
    assert.match(readFileSync(join(dist, 'checkpoint-next/index.html'), 'utf8'), /<title>[^<]*\(preview\)<\/title>/);
    assert.doesNotMatch(readFileSync(join(dist, 'checkpoint/index.html'), 'utf8'), /\(preview\)/);
  });

  test('with no checkpoint-live branch yet, both copies are main (same as before)', () => {
    const dist = site('1.251.0', 'bbbbbbbbbb');
    const r = compose({ dist, liveDist: null, nextCommit: 'n1' });
    assert.equal(r.staged, false);
    assert.equal(r.liveVersion, '1.251.0');
    assert.equal(JSON.parse(readFileSync(join(dist, 'checkpoint/build.json'), 'utf8')).commit, 'n1');
  });

  test('fails the build if a page references a Checkpoint file that is not deployed', () => {
    const dist = site('1.251.0', 'bbbbbbbbbb');
    put(dist, 'about/index.html', '<script src="/checkpoint/missing.js"></script>');
    assert.throws(() => compose({ dist, liveDist: site('1.250.0', 'aaaaaaaaaa') }), /missing\.js/);
  });
});

describe('deploy and promote workflows', () => {
  const deploy = read('.github/workflows/deploy.yml');
  const promote = read('.github/workflows/promote-checkpoint.yml');

  test('deploy builds the live copy from the checkpoint-live branch and composes both', () => {
    assert.match(deploy, /checkpoint-live/);
    assert.match(deploy, /node scripts\/compose-checkpoint-channels\.mjs dist/);
    // Compose runs after the content packs are built (they belong to each copy)
    // and before the Pages upload.
    assert.ok(deploy.indexOf('build-content-packs.mjs') < deploy.indexOf('compose-checkpoint-channels.mjs'));
    assert.ok(deploy.indexOf('compose-checkpoint-channels.mjs') < deploy.indexOf('upload-pages-artifact'));
  });

  test('promote is manual, asks for the version Matt tested and moves only checkpoint-live', () => {
    assert.match(promote, /workflow_dispatch:/);
    assert.doesNotMatch(promote, /^\s*(push|pull_request|schedule):/m);
    assert.match(promote, /version:[\s\S]*required: true/);
    assert.match(promote, /checkpoint-next\/build\.json/);
    assert.match(promote, /refs\/heads\/checkpoint-live/);
    assert.doesNotMatch(promote, /refs\/heads\/main/);
    assert.match(promote, /gh workflow run deploy\.yml/);
  });

  test('the first promote works when checkpoint-live does not exist yet', () => {
    // gh api prints the 404 body on stdout, so reading the branch with
    // git/ref/heads/... put that JSON into OLD and the first run tried to
    // PATCH a branch that did not exist. matching-refs returns [] instead.
    assert.doesNotMatch(promote, /git\/ref\/heads\/checkpoint-live/);
    assert.match(promote, /git\/matching-refs\/heads\/checkpoint-live/);
  });
});
