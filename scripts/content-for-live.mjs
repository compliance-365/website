#!/usr/bin/env node
/* Copies the premium content into the live Checkpoint's build folder (deploy.yml).
 *
 * The live version is older code built with today's content. When a new module is
 * added, its content file arrives before the live version knows the module, and the
 * live build stops with "no module key" (24 Dec 2026: outsideview.json, which uses
 * another module's key through MODULE_KEY_FALLBACK, blocked every publish).
 *
 * So a file is left out only when main can find its key and the live code cannot:
 * that is a module added after the live version, which live could not show anyway.
 * A file neither can find a key for is a missing key. It is still copied, so
 * REQUIRE_ALL_PACKS stops the deploy as before.
 *
 * Usage: node scripts/content-for-live.mjs <content dir> <live checkout> [module keys file]
 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export function filesForLive(files, keys, mainKeyFor, liveKeyFor) {
  const leftOut = files.filter((f) => {
    const id = f.replace(/\.json$/, '');
    return !!mainKeyFor(keys, id) && !liveKeyFor(keys, id);
  });
  return { copy: files.filter((f) => !leftOut.includes(f)), leftOut };
}

export async function copyContentForLive(contentDir, liveDir, keysFile) {
  const lib = async (root) => (await import(pathToFileURL(join(resolve(root), 'public/checkpoint/lib.js')).href)).default;
  const main = await lib(fileURLToPath(new URL('..', import.meta.url)));
  const live = await lib(liveDir);
  const keys = keysFile && existsSync(keysFile) ? JSON.parse(readFileSync(keysFile, 'utf8')) : {};
  /* A live version from before moduleKeyFor() existed read the key by its own name. */
  const liveKeyFor = live.moduleKeyFor || ((k, id) => k[id] || null);
  const r = filesForLive(readdirSync(contentDir).filter((f) => f.endsWith('.json')), keys, main.moduleKeyFor, liveKeyFor);
  const out = join(liveDir, 'checkpoint-content');
  mkdirSync(out, { recursive: true });
  r.copy.forEach((f) => cpSync(join(contentDir, f), join(out, f)));
  return r;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [contentDir, liveDir, keysFile] = process.argv.slice(2);
  if (!contentDir || !liveDir) { console.error('Usage: content-for-live.mjs <content dir> <live checkout> [module keys file]'); process.exit(1); }
  const r = await copyContentForLive(contentDir, liveDir, keysFile);
  console.log('content-for-live: copied ' + r.copy.length + ' file(s)' + (r.leftOut.length ? '; left out ' + r.leftOut.join(', ') + ' (added after the live version, so it does not know it yet)' : ''));
}
