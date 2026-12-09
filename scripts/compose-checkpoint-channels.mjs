#!/usr/bin/env node
/* Staged releases: puts two copies of Checkpoint into one built site.

     /checkpoint/        the version every client uses ("live")
     /checkpoint-next/   the newest code on main, for Matt's own tenant first

   The deploy workflow builds the whole site from main (dist/), and builds
   it a second time from the commit on the checkpoint-live branch (the last
   version Matt promoted). This script then:

   1. moves main's Checkpoint to dist/checkpoint-next/,
   2. puts the live build's Checkpoint at dist/checkpoint/,
   3. copies main's content-hashed files (app.<hash>.js and so on) into
      dist/checkpoint/ where they are missing. The marketing pages and the
      owner console are built from main and load a few shared Checkpoint
      files by absolute or ../ path; a hashed name is unique to its bytes,
      so adding them cannot change what the live app loads,
   4. writes build.json (version and commit) into both, which the Promote
      workflow reads to know exactly what Matt tested,
   5. marks the next copy "(preview)" in its page title,
   6. checks every /checkpoint/ file the site and owner pages reference
      exists, and fails the build if one does not.

   With no live build (the checkpoint-live branch does not exist yet) both
   folders get main's build, which is exactly what production served
   before staged releases.

   Usage: node scripts/compose-checkpoint-channels.mjs <dist> <liveDist|-> <nextCommit> <liveCommit> */
import { cpSync, existsSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve, relative, sep } from 'node:path';

export const HASHED = /\.[0-9a-f]{10}\.[a-z0-9]+$/;

function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}

function versionOf(appDir) {
  const p = join(appDir, 'VERSION');
  return existsSync(p) ? readFileSync(p, 'utf8').trim() : '';
}

/* Every /checkpoint/... path a page outside the app folders loads. */
export function referencedCheckpointFiles(dist) {
  const refs = new Set();
  const skip = [join(dist, 'checkpoint') + sep, join(dist, 'checkpoint-next') + sep];
  for (const file of walk(dist)) {
    if (!file.endsWith('.html') || skip.some((s) => file.startsWith(s))) continue;
    const html = readFileSync(file, 'utf8');
    for (const m of html.matchAll(/(?:src|href)="([^"]*?\/?checkpoint\/[^"?#]+)/g)) {
      const raw = m[1];
      let abs;
      if (raw.startsWith('/checkpoint/')) abs = join(dist, raw);
      else if (raw.startsWith('../checkpoint/') || raw.startsWith('./checkpoint/')) abs = resolve(dirname(file), raw);
      else continue;
      if (relative(join(dist, 'checkpoint'), abs).startsWith('..')) continue;
      if (abs === join(dist, 'checkpoint') || raw.endsWith('/')) continue;
      refs.add(abs);
    }
  }
  return [...refs];
}

export function compose({ dist, liveDist, nextCommit = '', liveCommit = '' }) {
  const app = join(dist, 'checkpoint');
  const next = join(dist, 'checkpoint-next');
  if (!existsSync(join(app, 'index.html'))) throw new Error('compose-checkpoint-channels: ' + app + '/index.html not found. Run after the build.');
  rmSync(next, { recursive: true, force: true });
  renameSync(app, next);

  const liveApp = liveDist ? join(liveDist, 'checkpoint') : null;
  if (liveApp && !existsSync(join(liveApp, 'index.html'))) throw new Error('compose-checkpoint-channels: live build has no checkpoint/index.html at ' + liveApp);
  cpSync(liveApp || next, app, { recursive: true });

  let added = 0;
  for (const file of walk(next)) {
    const rel = relative(next, file);
    if (!HASHED.test(rel)) continue;
    const target = join(app, rel);
    if (!existsSync(target)) { cpSync(file, target); added++; }
  }

  const nextVersion = versionOf(next);
  const liveVersion = versionOf(app);
  writeFileSync(join(next, 'build.json'), JSON.stringify({ channel: 'next', version: nextVersion, commit: nextCommit }) + '\n');
  writeFileSync(join(app, 'build.json'), JSON.stringify({ channel: 'live', version: liveVersion, commit: liveApp ? liveCommit : nextCommit }) + '\n');

  const idx = join(next, 'index.html');
  const html = readFileSync(idx, 'utf8');
  const titled = html.replace(/<title>([^<]*)<\/title>/, (_m, t) => '<title>' + t + ' (preview)</title>');
  if (titled === html) throw new Error('compose-checkpoint-channels: no <title> in ' + idx);
  writeFileSync(idx, titled);

  const missing = referencedCheckpointFiles(dist).filter((p) => !existsSync(p));
  if (missing.length) throw new Error('compose-checkpoint-channels: pages reference Checkpoint files that are not in /checkpoint/: ' + missing.map((p) => relative(dist, p)).join(', '));

  return { nextVersion, liveVersion, added, staged: !!liveApp };
}

if (process.argv[1] && process.argv[1].endsWith('compose-checkpoint-channels.mjs')) {
  const [dist = 'dist', liveArg = '-', nextCommit = '', liveCommit = ''] = process.argv.slice(2);
  const r = compose({ dist, liveDist: liveArg === '-' ? null : liveArg, nextCommit, liveCommit });
  console.log('[compose-checkpoint-channels] /checkpoint/ = ' + r.liveVersion + (r.staged ? '' : ' (no checkpoint-live branch yet, so the same as main)') +
    ', /checkpoint-next/ = ' + r.nextVersion + ', ' + r.added + ' shared hashed files added for the site pages.');
}
