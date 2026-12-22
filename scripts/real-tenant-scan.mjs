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

/* Microsoft's own wording when the tenant lacks a licence, a service or
   a provisioned account. These are gaps in the test tenant, not bugs. */
const LICENCE_GAP = /licen[cs]e|not applicable to target tenant|not provisioned|HostNotFound|not (been )?(enabled|onboarded|enrolled)|requires? (a |an )?(microsoft )?(entra|azure ad|premium|intune|purview|priva|defender)/i;

/* A check is broken when it returned nothing, or when the read itself
   failed for a reason other than a licence gap. A 'manual' result is
   expected on a tenant without the licence; but a 'manual' whose note
   shows Graph refusing the request for some other reason (a bad query,
   a missing permission) is a bug that 'manual' would otherwise hide. */
export function brokenChecks(results, notes, ids) {
  const out = [];
  for (const id of ids) {
    if (results[id] === undefined) { out.push({ id, why: 'no result' }); continue; }
    const note = notes[id] || '';
    if (results[id] === 'manual') {
      if (/Graph (4\d\d|5\d\d) on /.test(note) && !LICENCE_GAP.test(note)) out.push({ id, why: note });
      continue;
    }
    if (/could not (be )?read|not readable|failed|error|unexpected/i.test(note)) out.push({ id, why: note });
  }
  return out;
}

/* The one refusal we accept (Matt, 22 Dec 2026): Microsoft refuses the app-only eDiscovery
   read, with the permission in the token, unless the app is also given a Purview role. We
   chose not to give an unattended app that access. Only this exact answer (401 UnknownError
   with no message, on the case list) is accepted. A missing permission ("Invalid scopes"),
   any other status or wording, and every other check still count as broken. The eDiscovery
   check in the signed-in browser scan is not affected. */
const EDISCOVERY_REFUSAL = /^eDiscovery is not available \([^)]*\): Graph 401 on \/security\/cases\/ediscoveryCases: \{"error":\{"code":"UnknownError","message":"",/;

export function splitAccepted(broken, permissions) {
  const accepted = [];
  const failed = [];
  for (const b of broken) {
    const ok = b.id === 'ediscovery' && (permissions || []).includes('eDiscovery.Read.All') && EDISCOVERY_REFUSAL.test(b.why);
    (ok ? accepted : failed).push(b);
  }
  return { accepted, failed };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { getAppToken, graphClient } = require('../public/checkpoint/azure/lib/graph');
  const monitor = require('../public/checkpoint/azure/PostureMonitor/index.js').__test;
  const appToken = await getAppToken();
  /* Which app this is and which application permissions its token actually carries, so a 403
     can be traced to the right fix. App ID and permission names only; the token is never printed. */
  let permissions = [];
  try {
    const claims = JSON.parse(Buffer.from(String(appToken).split('.')[1], 'base64url').toString('utf8'));
    permissions = (claims.roles || []).slice().sort();
    console.log('Test app name: ' + claims.app_displayname + '\nApp ID: ' + claims.appid + '\nApplication permissions in its token: ' + (permissions.join(', ') || 'none') + '\n');
  } catch (e) { console.log('Could not read the permissions from the token.'); }
  const { g, gAll } = graphClient(appToken);
  const { results, notes } = await monitor.runPostureChecks(g, gAll, {});
  const ids = monitor.SCORED_CHECK_IDS.filter((id) => !monitor.REGISTER_CHECK_IDS.includes(id));
  const { accepted, failed: broken } = splitAccepted(brokenChecks(results, notes, ids), permissions);
  const counts = {};
  Object.values(results).forEach((r) => { counts[r] = (counts[r] || 0) + 1; });
  const lines = ['## Real-tenant posture scan', '', 'Results: ' + Object.entries(counts).map(([k, v]) => v + ' ' + k).join(', '), ''];
  if (broken.length) lines.push('### Checks that broke', '', ...broken.map((b) => '- `' + b.id + '`: ' + String(b.why).replace(/\n/g, ' ')));
  else if (!accepted.length) lines.push('Every check returned a result without an error.');
  else lines.push('Every other check returned a result without an error.');
  if (accepted.length) {
    lines.push('', '### Accepted refusal: NOT tested on the live tenant', '', ...accepted.map((b) => '- `' + b.id + '`: Microsoft refused the app-only read (401), as expected without a Purview role. This run does not prove the monitor\'s eDiscovery read.'));
    console.log('::warning::eDiscovery was NOT tested on the live tenant: Microsoft refused the app-only read (accepted exception).');
  }
  /* Every check with its result and a short note, so a live run shows what
     each one said. Emails and ids are masked: the repository's logs may be
     public. Shown in the log and step summary only, never in the issue. */
  const mask = (t) => String(t || '').replace(/[\w.+-]+@[\w.-]+/g, '[email]').replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, '[id]').replace(/\s+/g, ' ').slice(0, 140);
  const detail = ['', '### Every check', '', '| Check | Result | Note |', '|---|---|---|', ...ids.map((id) => '| `' + id + '` | ' + (results[id] === undefined ? 'none' : results[id]) + ' | ' + mask(notes[id]).replace(/\|/g, '/') + ' |')].join('\n') + '\n';
  /* Which licences and service plans the tenant holds, so each licence-dependent
     check can say "Not licensed" for a tenant without it. Log only. */
  let plans = '';
  try {
    const skus = (await g('/subscribedSkus')).value || [];
    plans = ['', '### Licences (service plans by product)', '', ...skus.map((k) => '- `' + k.skuPartNumber + '` (' + (k.prepaidUnits && k.prepaidUnits.enabled) + ' enabled): ' + (k.servicePlans || []).map((sp) => sp.servicePlanName + (sp.provisioningStatus === 'Success' ? '' : ' [' + sp.provisioningStatus + ']')).join(', '))].join('\n') + '\n';
  } catch (e) { plans = '\n### Licences\n\nCould not read /subscribedSkus: ' + String(e.message || e).slice(0, 200) + '\n'; }
  /* Manual runs only (OAUTH_DIAGNOSTIC): who owns each app holding a high-privilege grant, so a
     Microsoft app that is not being recognised can be seen. App name, app ID, owner tenant and
     how it was consented; no tokens, no people. */
  let oauthDiag = '';
  if (process.env.OAUTH_DIAGNOSTIC) {
    try {
      const HIGH = ['Directory.ReadWrite.All', 'Mail.ReadWrite', 'Mail.Send', 'Files.ReadWrite.All', 'Sites.FullControl.All', 'User.ReadWrite.All'];
      const grants = (await gAll('/oauth2PermissionGrants?$select=clientId,scope,consentType&$top=999')).filter((x) => (x.scope || '').split(' ').some((sc) => HIGH.includes(sc)));
      const rows = [];
      for (const cid of [...new Set(grants.map((x) => x.clientId))]) {
        try {
          const sp = await g('/servicePrincipals/' + cid + '?$select=id,appId,displayName,appOwnerOrganizationId,verifiedPublisher');
          const kinds = grants.filter((x) => x.clientId === cid).map((x) => x.consentType).join('+');
          rows.push('| ' + String(sp.displayName).replace(/\|/g, '/') + ' | `' + sp.appId + '` | `' + sp.appOwnerOrganizationId + '` | ' + ((sp.verifiedPublisher && sp.verifiedPublisher.displayName) || 'unverified') + ' | ' + kinds + ' |');
        } catch (e) { rows.push('| (lookup failed) | | | | ' + String(e.message || e).slice(0, 80).replace(/\|/g, '/') + ' |'); }
      }
      oauthDiag = ['', '### High-privilege grants: app owner tenants', '', '| App | App ID | Owner tenant | Verified publisher | Consent |', '|---|---|---|---|---|', ...rows].join('\n') + '\n';
    } catch (e) { oauthDiag = '\n### High-privilege grants\n\nCould not read: ' + String(e.message || e).slice(0, 200) + '\n'; }
  }
  /* Manual runs only: what the role-change audit rows look like (activity names and the type and
     name of each target; people are shown as "(person)"), to see why some rows read "User". */
  if (process.env.OAUTH_DIAGNOSTIC) {
    try {
      const since = new Date(Date.now() - 30 * 86400000).toISOString();
      const rows = await gAll('/auditLogs/directoryAudits?$filter=' + encodeURIComponent("activityDateTime ge " + since + " and category eq 'RoleManagement'") + '&$top=100');
      const cnt = {};
      for (const r of rows) {
        const key = (r.activityDisplayName || '?') + ' :: ' + (r.targetResources || []).map((t) => t.type + '=' + (t.type === 'User' ? '(person)' : String(t.displayName || t.id || '').slice(0, 40))).join(', ');
        cnt[key] = (cnt[key] || 0) + 1;
      }
      const defs = await gAll('/roleManagement/directory/roleDefinitions?$select=id,displayName,isPrivileged');
      try {
        const bd = await gAll('https://graph.microsoft.com/beta/roleManagement/directory/roleDefinitions?$select=id,displayName,isPrivileged');
        cnt['(beta role definitions: ' + bd.length + ' total, ' + bd.filter((d) => d.isPrivileged === true).length + ' privileged)'] = 1;
      } catch (e) { cnt['(beta role definitions failed: ' + String(e.message || e).slice(0, 80) + ')'] = 1; }
      const userDefs = defs.filter((d) => /^user$/i.test(d.displayName || '')).map((d) => d.displayName + ' priv=' + d.isPrivileged + ' id=' + d.id.slice(0, 8));
      cnt['(role definitions: ' + defs.length + ' total, ' + defs.filter((d) => d.isPrivileged === true).length + ' privileged; named User: ' + (userDefs.join(', ') || 'none') + ')'] = 1;
      oauthDiag += ['', '### Role-change audit rows (30 days)', '', ...Object.entries(cnt).map(([k, v]) => '- ' + v + ' x ' + k)].join('\n') + '\n';
    } catch (e) { oauthDiag += '\n### Role-change audit rows\n\nCould not read: ' + String(e.message || e).slice(0, 200) + '\n'; }
  }
  const md = lines.join('\n') + '\n';
  console.log(md + detail + plans + oauthDiag);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + detail + plans + oauthDiag);
  if (process.env.SUMMARY_FILE) appendFileSync(process.env.SUMMARY_FILE, md);
  if (broken.length) process.exitCode = 1;
}
