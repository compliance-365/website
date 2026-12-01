#!/usr/bin/env node
/* Monthly check that Checkpoint's ISM content is current (see
 * .github/workflows/ism-release.yml). Compares the newest release tag of
 * the ACSC's OSCAL ISM (github.com/AustralianCyberSecurityCentre/ism-oscal,
 * tags like v2026.09.4) with the ISM release the DISP/IRAP pack was built
 * from (extra.ismVersion in checkpoint-content/dispirap.json).
 *
 *   node scripts/check-ism-release.mjs <content dir> <tags file>
 *
 * The tags file is `git ls-remote --tags` output. Prints a JSON verdict
 * { latest, disp, rffr, behind }. Exits 0 either way: the workflow
 * decides what to do with it.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export function latestIsmTag(lsRemote) {
  const versions = [...String(lsRemote).matchAll(/refs\/tags\/v(\d{4})\.(\d{1,2})\.(\d+)(?:\^\{\})?$/gm)]
    .map((m) => ({ v: `${m[1]}.${m[2].padStart(2, '0')}.${m[3]}`, key: [Number(m[1]), Number(m[2]), Number(m[3])] }));
  versions.sort((a, b) => a.key[0] - b.key[0] || a.key[1] - b.key[1] || a.key[2] - b.key[2]);
  return versions.length ? versions[versions.length - 1].v : null;
}

/* Releases compared by year and month: the third part is a day or build
   number the ACSC uses inconsistently. */
export function ismBehind(packVersion, latest) {
  const ym = (v) => { const m = /^(\d{4})\.(\d{1,2})/.exec(String(v || '')); return m ? Number(m[1]) * 100 + Number(m[2]) : null; };
  const a = ym(packVersion), b = ym(latest);
  return a !== null && b !== null && b > a;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [contentDir, tagsFile] = process.argv.slice(2);
  const latest = latestIsmTag(readFileSync(tagsFile, 'utf8'));
  const pack = (f) => { try { return JSON.parse(readFileSync(join(contentDir, f), 'utf8')); } catch (e) { return null; } };
  const disp = ((pack('dispirap.json') || {}).extra || {}).ismVersion || null;
  const rffr = ((pack('rffr.json') || {}).extra || {}).ismVersion || null;
  console.log(JSON.stringify({ latest, disp, rffr, behind: ismBehind(disp, latest) }));
}
