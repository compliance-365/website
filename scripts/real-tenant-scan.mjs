#!/usr/bin/env node
/* Monthly real-tenant test (.github/workflows/real-tenant-scan.yml).
 *
 * Runs the scheduled monitor's posture checks, read-only, against a
 * Microsoft 365 test tenant, to catch Microsoft changing what Graph
 * returns: a check that errors, or one that no longer returns a result
 * at all. A check reported manual because the tenant lacks a licence is
 * expected and not a failure. Nothing is written to the tenant: this
 * calls runPostureChecks() only, not the monitor's scan recording.
 *
 * Needs TENANT_ID, CLIENT_ID and CLIENT_SECRET for an app registration
 * in the test tenant with the monitor's application permissions
 * (public/checkpoint/azure/README.md).
 */
import { createRequire } from 'node:module';
import { appendFileSync } from 'node:fs';

const require = createRequire(import.meta.url);

/* A note that says the read itself broke, as opposed to "not licensed". */
export function brokenChecks(results, notes, ids) {
  const out = [];
  for (const id of ids) {
    if (results[id] === undefined) { out.push({ id, why: 'no result' }); continue; }
    if (/could not (be )?read|failed|error|unexpected/i.test(notes[id] || '')) out.push({ id, why: notes[id] });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { getAppToken, graphClient } = require('../public/checkpoint/azure/lib/graph');
  const monitor = require('../public/checkpoint/azure/PostureMonitor/index.js').__test;
  const { g, gAll } = graphClient(await getAppToken());
  const { results, notes } = await monitor.runPostureChecks(g, gAll, {});
  const broken = brokenChecks(results, notes, monitor.SCORED_CHECK_IDS);
  const counts = {};
  Object.values(results).forEach((r) => { counts[r] = (counts[r] || 0) + 1; });
  const lines = ['## Real-tenant posture scan', '', 'Results: ' + Object.entries(counts).map(([k, v]) => v + ' ' + k).join(', '), ''];
  if (broken.length) lines.push('### Checks that broke', '', ...broken.map((b) => '- `' + b.id + '`: ' + String(b.why).replace(/\n/g, ' ')));
  else lines.push('Every check returned a result without an error.');
  const md = lines.join('\n') + '\n';
  console.log(md);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  if (process.env.SUMMARY_FILE) appendFileSync(process.env.SUMMARY_FILE, md);
  if (broken.length) process.exitCode = 1;
}
