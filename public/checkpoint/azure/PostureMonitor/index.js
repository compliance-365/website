/* Checkpoint — scheduled posture monitor.
 *
 * Runs entirely inside the CLIENT tenant (this Function App is deployed
 * into their Azure subscription, not Compliance365's). It authenticates
 * to Microsoft Graph with application (client-credentials) permissions —
 * no user is present for a timer trigger — re-runs the same posture
 * checks the interactive browser app runs, writes a Scan record to the
 * "Checkpoint Scans" SharePoint list, and appends a row to "Checkpoint
 * Alerts" for every check whose result DEGRADED against the previous
 * scan — any downgrade along fail < review < pass, not just pass to
 * fail; see isDowngrade().
 *
 * This intentionally mirrors public/checkpoint/graph.js's
 * runPostureChecks() and public/checkpoint/store.js's CHECK_DEFS/
 * threshold-settings logic. There is no shared module between the
 * browser bundle and this Function (different runtimes, different auth
 * models) — if you change one, change the other and note it in both
 * places. See ../README.md for the app-role justification for every
 * permission this identity holds.
 */

const { today: localToday } = require('../lib/localDate');
const { getAppToken, graphClient, resolveSiteId, resolveOptionalLists } = require('../lib/graph');
const { mintEvidenceToken } = require('../lib/evidenceToken');
const { mintVendorToken } = require('../lib/vendorToken');
const { ownerWorkItems, matchOwnerToUser, ownerDigestHtml, notifyPref } = require('../lib/ownerDigest');
const { vendorRenewalState, questionnaireChaseState } = require('../lib/vendorRenewal');
const { supplierFormFrom } = require('../lib/vendorQuestions');
/* A person who asked for the weekly digest only gets no instant email:
   the same work reaches them in the digest. */
function weeklyOnly(settings, owner, email) {
  let prefs = {};
  try { prefs = JSON.parse(settings.notifyPrefs || '{}') || {}; } catch (e) { prefs = {}; }
  return notifyPref(prefs, owner, email, (settings.ownerDigestEnabled || '') === 'true') === 'weekly';
}
const SR = require('../lib/securityReview');
const BK = require('../lib/backup');
const ACK = require('../lib/acknowledgements');

/* A Graph refusal (401/403) or a feature the tenant has no licence for
   (400/404/501) is 'manual', the same as the browser scan gives when a
   capability is missing; only an unexpected error stays 'review'.
   Before 1.248.0 these were 'review', so a check flipped between
   'review' (scheduled scan) and 'manual' (browser scan) on a tenant
   without Entra ID P2 or Purview (MineGuard, 8 Dec 2026). */
function notAvailable(e) {
  if (!e) return false;
  if ([400, 401, 403, 404, 501].indexOf(e.status) > -1) return true;
  /* A service the tenant was never provisioned for can answer 500 with
     "HostNotFound" (Priva's subject rights requests on a tenant without
     Priva: "Target 'privacy.trafficmanager.net' is not found", 20 Dec
     2026). That is the tenant's answer, not a fault. Mirrors
     lib.js capabilityProbeStatus(), where any 5xx is "not licensed". */
  return e.status === 500 && /HostNotFound/.test(String(e.message || ''));
}

/* Licences (1.265.0): mirrors lib.js licencePlanSet() and hasLicencePlan() exactly
   (test/licence-layer-1265.test.mjs compares them). */
function licencePlanSet(skus) {
  if (!Array.isArray(skus)) return null;
  var out = {};
  skus.forEach(function (k) {
    var units = k && k.prepaidUnits && k.prepaidUnits.enabled;
    if (!k || !(units > 0)) return;
    (k.servicePlans || []).forEach(function (sp) {
      if (sp && sp.servicePlanName && sp.provisioningStatus === 'Success') out[sp.servicePlanName] = true;
    });
  });
  return out;
}
/* true / false, or null when the licences are unknown. */
function hasLicencePlan(planSet, names) {
  if (!planSet) return null;
  return (names || []).some(function (n) { return planSet[n] === true; });
}

/* Security defaults (1.262.0): mirrors lib.js securityDefaultsOverride() and
   securityDefaultsAdvice() exactly (test/security-defaults-1262.test.mjs
   compares them); change one, change the other. */
function securityDefaultsOverride(policyCount, sdEnabled, hasP1) {
  if (policyCount > 0 || sdEnabled !== true) return null;
  /* 1.265.0: say why. With Entra ID P1 the tenant could use Conditional
     Access but has chosen Security defaults, which cannot run alongside it;
     without P1 the feature is not licensed. Unknown licence keeps the old
     wording. */
  var p1 = hasP1 === true
    ? 'Not checked: Security defaults is on, and it cannot be used together with Conditional Access. This tenant is licensed for Conditional Access (Entra ID P1); turn Security defaults off to use it.'
    : hasP1 === false
      ? 'Not licensed: Conditional Access needs Entra ID P1. This tenant relies on Security defaults.'
      : 'Needs Entra ID P1 (Conditional Access policies). This tenant has none and relies on Security defaults, which cannot be used together with them.';
  return {
    'mfa-all': { result: 'pass', note: 'Security defaults is on, which requires MFA for all users' },
    'legacy': { result: 'pass', note: 'Security defaults is on, which blocks legacy authentication' },
    'mfa-priv': { result: 'review', note: 'Security defaults requires MFA for administrators, but not a phishing-resistant method (that needs Entra ID P1)' },
    'ca-device': { result: 'manual', note: p1 },
    'ca-sif': { result: 'manual', note: p1 },
    'ca-tou': { result: 'manual', note: p1 },
    'ca-cas': { result: 'manual', note: p1 },
    'ca-insider': { result: 'manual', note: p1 },
    'ca-location': { result: 'manual', note: p1 },
    'ca-risk': { result: 'manual', note: hasP1 === true ? p1 : 'Risk-based Conditional Access needs Entra ID P1 (Conditional Access policies) and Entra ID P2 (Identity Protection). This tenant has no policies and relies on Security defaults.' }
  };
}

/* 1.265.0 batch A: four Entra settings read with Policy.Read.All, no new
   permission. Duplicated exactly in azure/PostureMonitor/index.js
   (test/entra-settings-1265.test.mjs compares them). */
function authMethodsResult(policy) {
  var cfgs = policy && policy.authenticationMethodConfigurations;
  if (!Array.isArray(cfgs)) return { result: 'manual', note: 'The sign-in methods policy could not be read. Check Entra ID, Protection, Authentication methods.' };
  var on = function (id) { return cfgs.some(function (c) { return c && String(c.id).toLowerCase() === id.toLowerCase() && c.state === 'enabled'; }); };
  var strong = ['Fido2', 'MicrosoftAuthenticator', 'X509Certificate'].filter(on);
  var weak = ['Sms', 'Voice'].filter(on);
  if (!strong.length) return { result: 'review', note: 'No phishing-resistant or app-based sign-in method is enabled (passkeys, Microsoft Authenticator or certificates). Turn on at least one in Entra ID, Protection, Authentication methods' };
  if (weak.length) return { result: 'review', note: 'Strong sign-in methods are enabled (' + strong.join(', ') + '), but ' + weak.join(' and ') + ' is still allowed. Text and voice codes can be intercepted. Turn them off once staff are registered for the app' };
  return { result: 'pass', note: 'Strong sign-in methods are enabled (' + strong.join(', ') + ') and text and voice codes are off' };
}
function userConsentResult(authz) {
  if (!authz || typeof authz !== 'object') return { result: 'manual', note: 'The user consent settings could not be read. Check Entra ID, Enterprise applications, Consent and permissions.' };
  /* 1.276.0: no defaultUserRolePermissions in the answer means Microsoft did not tell us, not that consent is off. */
  if (!authz.defaultUserRolePermissions) return { result: 'manual', note: 'Microsoft did not return the user consent setting. Check Entra ID, Enterprise applications, Consent and permissions.' };
  var assigned = (authz.defaultUserRolePermissions && authz.defaultUserRolePermissions.permissionGrantPoliciesAssigned) || [];
  var legacy = assigned.some(function (p) { return /microsoft-user-default-legacy/i.test(p); });
  if (legacy || authz.allowUserConsentForRiskyApps === true) {
    return { result: 'fail', note: legacy ? 'Any user can approve any app to read company data without an administrator. Change user consent to verified publishers with low-risk permissions, or turn it off, in Entra ID, Enterprise applications, Consent and permissions' : 'Users can approve apps Microsoft rates as risky. Turn this off in Entra ID, Enterprise applications, Consent and permissions' };
  }
  if (!assigned.length) return { result: 'pass', note: 'Users cannot approve apps themselves. An administrator reviews every request' };
  var known = assigned.every(function (p) { return /microsoft-user-default-(low|recommended)/i.test(p); });
  if (!known) return { result: 'review', note: 'Users can approve apps under a custom consent policy. Confirm it limits them to verified publishers and low-risk permissions (Entra ID, Enterprise applications, Consent and permissions)' };
  return { result: 'pass', note: 'Users can only approve apps from verified publishers with low-risk permissions' };
}
function externalCollabResult(authz) {
  if (!authz || typeof authz !== 'object') return { result: 'manual', note: 'The guest access settings could not be read. Check Entra ID, External Identities, External collaboration settings.' };
  var MEMBER = 'a0b1b346-4d3e-4e8b-98f8-753987be4970';
  if (String(authz.guestUserRoleId || '').toLowerCase() === MEMBER) {
    return { result: 'fail', note: 'Guests have the same directory access as staff and can list all users and groups. Set guest access to limited or restricted in Entra ID, External Identities, External collaboration settings' };
  }
  /* 1.276.0: say so when Microsoft returned neither setting, instead of passing. */
  if (!authz.guestUserRoleId && !authz.allowInvitesFrom) return { result: 'manual', note: 'Microsoft did not return the guest access settings. Check Entra ID, External Identities, External collaboration settings.' };
  if (authz.allowInvitesFrom === 'adminsGuestInvitersAndAllMembers') {
    return { result: 'review', note: 'Any staff member can invite guests. Limit invitations to admins and the Guest Inviter role in Entra ID, External Identities, External collaboration settings if you want tighter control' };
  }
  if (authz.allowInvitesFrom === 'everyone') {
    return { result: 'review', note: 'Anyone, including guests, can invite more guests. Limit invitations to admins and the Guest Inviter role in Entra ID, External Identities, External collaboration settings' };
  }
  return { result: 'pass', note: 'Guest access is limited and guest invitations are restricted' };
}
function caLocationResult(policies) {
  var enabled = (policies || []).filter(function (p) { return p && p.state === 'enabled'; });
  var uses = enabled.filter(function (p) {
    var l = p.conditions && p.conditions.locations;
    if (!l) return false;
    var inc = l.includeLocations || [], exc = l.excludeLocations || [];
    return inc.some(function (x) { return x !== 'All'; }) || (inc.indexOf('All') > -1 && exc.length > 0);
  });
  if (uses.length) return { result: 'pass', note: 'A Conditional Access policy uses named or trusted locations' };
  return { result: 'review', note: 'No Conditional Access policy uses named or trusted locations. If you restrict sign-ins by country or office network, add a location condition. If not, record why it is not needed' };
}

/* 1.270.0: Microsoft Defender for Identity sensor health. Duplicated exactly in
   azure/PostureMonitor/index.js (test/mdi-health-1270.test.mjs compares them). */
function mdiHealthResult(sensors, issues) {
  if (!Array.isArray(sensors) || !Array.isArray(issues)) return { result: 'manual', note: 'Defender for Identity sensor health could not be read. Check security.microsoft.com, Settings, Identities, Health issues.' };
  if (!sensors.length) return { result: 'manual', note: 'No Defender for Identity sensors are deployed. If you run Active Directory on premises, install sensors on the domain controllers; a cloud-only tenant has nothing to deploy.' };
  var open = issues.filter(function (i) { return i && String(i.status || '').toLowerCase() === 'open'; });
  var high = open.filter(function (i) { return String(i.severity || '').toLowerCase() === 'high'; });
  if (!open.length) return { result: 'pass', note: sensors.length + ' Defender for Identity sensor(s) deployed with no open health issues' };
  var note = sensors.length + ' sensor(s) deployed; ' + open.length + ' open health issue(s)' + (high.length ? ', ' + high.length + ' high severity' : '') + '. A sensor with a health issue may not be detecting attacks on your domain controllers';
  return { result: high.length ? 'fail' : 'review', note: note };
}

/* 1.271.0: Intune app protection and risky service principals. Duplicated exactly in
   azure/PostureMonitor/index.js (test/e5-batch-c-1271.test.mjs compares them). */
/* 1.274.0: Secure Score maximum from the control profile (duplicated exactly from lib.js; see test). */
function secureScoreMaxByName(profiles) {
  var out = {};
  (profiles || []).forEach(function (p) { if (p && p.id && typeof p.maxScore === 'number' && p.maxScore > 0) out[String(p.id).toLowerCase()] = p.maxScore; });
  return out;
}
function secureScoreHitsPct(hits, maxByName) {
  var known = 0, sum = 0;
  (hits || []).forEach(function (c) {
    var max = c.controlMaximumScore || c.maxScore || (maxByName || {})[String(c.controlName || '').toLowerCase()] || 0;
    if (!max) return;
    known++;
    sum += Math.min(1, (typeof c.score === 'number' ? c.score : 0) / max);
  });
  return known ? sum / known * 100 : null;
}
function caPolicyNarrowing(p) {
  var c = (p && p.conditions) || {}, gc = (p && p.grantControls) || {}, why = [];
  var apps = (c.applications && c.applications.includeApplications) || [];
  if (apps.length && apps.indexOf('All') === -1) why.push('only some apps');
  var builtIn = gc.builtInControls || [];
  if (String(gc.operator || '').toUpperCase() === 'OR' && (builtIn.length + (gc.customAuthenticationFactors || []).length + (gc.termsOfUse || []).length) > 1) why.push('another control can be used instead of this one');
  var plats = c.platforms && c.platforms.includePlatforms;
  if (plats && plats.length && plats.map(String).map(function (x) { return x.toLowerCase(); }).indexOf('all') === -1) why.push('only some device platforms');
  var locs = c.locations;
  if (locs && (locs.includeLocations || []).length && locs.includeLocations.indexOf('All') === -1) why.push('only some locations');
  if (locs && (locs.excludeLocations || []).length) why.push('some locations are excluded');
  if (c.devices && c.devices.deviceFilter) why.push('only some devices');
  if ((c.userRiskLevels || []).length || (c.signInRiskLevels || []).length) why.push('only risky sign-ins');
  return why;
}
function newestSignIn(act) {
  var best = null, bt = -Infinity;
  [act && act.lastSignInDateTime, act && act.lastNonInteractiveSignInDateTime, act && act.lastSuccessfulSignInDateTime].forEach(function (v) {
    var t = v ? Date.parse(v) : NaN;
    if (!isNaN(t) && t > bt) { bt = t; best = v; }
  });
  return best;
}
function appProtectionResult(ios, android) {
  if (!Array.isArray(ios) || !Array.isArray(android)) return { result: 'manual', note: 'App protection policies could not be read. Check Intune, Apps, App protection policies.' };
  /* 1.274.0: a policy with isAssigned false is assigned to nobody and protects nothing. */
  var live = function (p) { return p && p.isAssigned !== false; };
  var iosA = ios.filter(live), andA = android.filter(live);
  var unassigned = (ios.length - iosA.length) + (android.length - andA.length);
  if (!ios.length && !android.length) return { result: 'review', note: 'No Intune app protection policies. If staff open company email or files on personal or unmanaged phones, add policies (Intune, Apps, App protection policies). If nobody does, record that' };
  if (!iosA.length && !andA.length) return { result: 'review', note: (ios.length + android.length) + ' Intune app protection policy(ies) exist but none is assigned to any users or groups, so they protect nothing. Assign them in Intune, Apps, App protection policies' };
  if (iosA.length && andA.length) return { result: 'pass', note: iosA.length + ' iOS and ' + andA.length + ' Android app protection policy(ies) are assigned and protect company data inside mobile apps' + (unassigned ? ' (' + unassigned + ' more not assigned to anyone)' : '') };
  return { result: 'review', note: 'An assigned app protection policy exists for ' + (iosA.length ? 'iOS' : 'Android') + ' but not ' + (iosA.length ? 'Android' : 'iOS') + '. Add or assign a policy for the other platform if staff use it' };
}
function riskyServicePrincipalResult(rows) {
  if (!Array.isArray(rows)) return { result: 'manual', note: 'Risky service principals could not be read. Check Entra ID, Protection, Risky workload identities.' };
  var live = rows.filter(function (r) { return r && (r.riskState === 'atRisk' || r.riskState === 'confirmedCompromised'); });
  var bad = live.filter(function (r) { return r.riskState === 'confirmedCompromised' || String(r.riskLevel || '').toLowerCase() === 'high'; });
  if (!live.length) return { result: 'pass', note: 'No apps or service principals are flagged as risky by Entra ID Protection' };
  return { result: bad.length ? 'fail' : 'review', note: live.length + ' app(s) or service principal(s) flagged as risky' + (bad.length ? ', ' + bad.length + ' confirmed compromised or high risk' : '') + '. Review them in Entra ID, Protection, Risky workload identities' };
}

function ediscoveryResult(cases, nowMs) {
  if (!Array.isArray(cases)) return { result: 'manual', note: 'eDiscovery cases could not be read. Check Microsoft Purview, eDiscovery.' };
  if (!cases.length) return { result: 'manual', note: 'eDiscovery is available and no cases exist yet. Confirm someone knows how to place a legal hold and preserve evidence (ISO 27001 A.5.28) when needed' };
  var stale = cases.filter(function (c) {
    if (!c || String(c.status || '').toLowerCase() !== 'active') return false;
    var t = Date.parse(c.createdDateTime || '');
    return !isNaN(t) && (nowMs - t) > 365 * 86400000;
  });
  if (stale.length) return { result: 'review', note: stale.length + ' eDiscovery case(s) have been open for over a year. An old case can keep data on hold longer than needed. Close any that are finished' };
  return { result: 'pass', note: cases.length + ' eDiscovery case(s) recorded, none open for more than a year' };
}

/* Insider risk (1.264.0): mirrors lib.js caInsiderRiskResult() exactly
   (test/ca-insider-1264.test.mjs compares them); change one, change the other. */
function caInsiderRiskResult(policies, hasPlan) {
  var levelsOf = function (p) {
    var v = p && p.conditions && p.conditions.insiderRiskLevels;
    if (Array.isArray(v)) return v.filter(Boolean);
    return String(v || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
  };
  var acts = function (p) {
    var g = (p && p.grantControls) || {};
    return (g.builtInControls || []).length > 0 || !!g.authenticationStrength || (g.termsOfUse || []).length > 0 || !!(p && p.sessionControls);
  };
  var list = (policies || []).filter(function (p) { return p && levelsOf(p).length > 0 && acts(p); });
  if (list.some(function (p) { return p.state === 'enabled'; })) {
    return { result: 'pass', note: 'A Conditional Access policy responds to insider risk levels from Microsoft Purview (Adaptive Protection)' };
  }
  if (list.some(function (p) { return p.state === 'enabledForReportingButNotEnforced'; })) {
    return { result: 'review', note: 'A Conditional Access policy for insider risk levels exists but is report-only, so it is not enforcing yet. Turn it On once the report shows it behaves as intended' };
  }
  /* 1.265.0: a tenant without the licence is told so, and is not asked to
     record anything. Unknown licence keeps the neutral wording. */
  if (hasPlan === false) {
    return { result: 'manual', note: 'Not licensed: Microsoft Purview Insider Risk Management (with Adaptive Protection) needs Microsoft 365 E5 or E5 Compliance. Nothing to do unless you add it.' };
  }
  return { result: 'manual', note: 'No Conditional Access policy responds to insider risk levels. Microsoft Purview Insider Risk Management with Adaptive Protection needs Microsoft 365 E5 or E5 Compliance; set it up there, then add a Conditional Access policy for elevated insider risk' };
}
function securityDefaultsAdvice(policyCount, sdEnabled) {
  return policyCount === 0 && sdEnabled === false
    ? ' Security defaults is also off. Turn it on (Microsoft Entra, Properties, Manage security defaults) for free MFA for all users and legacy authentication blocked, or license Entra ID P1 and create policies.'
    : '';
}

/* Where the owner-driven evidence page lives — Compliance365's own
   public site (GitHub Pages, per RELEASE.md), the same domain the
   interactive app is hosted from, NOT this Function App. The page is
   static and holds no secrets of its own; it calls back into THIS
   Function App's own EvidenceSubmit endpoint (via the `api` query
   parameter below) to verify the token and read/write the one action
   it names. One fixed URL for every tenant — nothing here needs
   configuring per deployment. */
const EVIDENCE_PAGE_URL = 'https://www.compliance365.com.au/checkpoint/evidence.html';

/* Builds the personal, no-sign-in evidence link for one action, or null
   if the prerequisites for it aren't there yet (an older deployment
   that hasn't been redeployed with the EVIDENCE_LINK_SECRET app
   setting, or the rare case WEBSITE_HOSTNAME isn't set) — callers fall
   back to the plain "Open Checkpoint" text in that case, never a
   broken link. WEBSITE_HOSTNAME is set automatically by Azure App
   Service to this Function App's own <name>.azurewebsites.net; nothing
   the practitioner has to configure. */
function buildEvidenceLink(itemId) {
  const secret = process.env.EVIDENCE_LINK_SECRET;
  const apiHost = process.env.WEBSITE_HOSTNAME;
  if (!secret || !apiHost || !itemId) return null;
  const token = mintEvidenceToken(itemId, secret, 30);
  return EVIDENCE_PAGE_URL + '?token=' + encodeURIComponent(token) + '&api=' + encodeURIComponent(apiHost);
}

/* Same pattern as EVIDENCE_PAGE_URL/buildEvidenceLink() above, for the
   vendor self-service questionnaire form — Compliance365's own public
   site, not this Function App; the page is static and holds no
   secrets, the per-vendor token in its own URL is the real boundary
   (see lib/vendorToken.js). Returns null (never a broken link) if
   VENDOR_LINK_SECRET or WEBSITE_HOSTNAME aren't set — an older
   deployment not yet redeployed with this app setting. */
const VENDOR_QUESTIONNAIRE_PAGE_URL = 'https://www.compliance365.com.au/checkpoint/vendor-questionnaire.html';
/* Where a Teams card's "Open Checkpoint" button goes. */
const CHECKPOINT_APP_URL = process.env.CHECKPOINT_URL || 'https://www.compliance365.com.au/checkpoint/';
/* The questionnaire email, first send or reminder. Names the
   organisation asking (supplierFormFrom) so it does not read as an
   unsolicited request from an unknown sender, and says who to contact. */
function supplierQuestionnaireEmail(from, name, service, link, reminder, sentDate) {
  const who = from && from.name ? '<b>' + esc(from.name) + '</b>' : 'We';
  return '<p>Hello,</p>' +
    (reminder
      ? '<p>A reminder: ' + (from && from.name ? who + ' is' : 'we are') + ' still waiting for answers to the security questionnaire for <b>' + esc(name) + '</b>' + (service ? ' (' + esc(service) + ')' : '') + (sentDate ? ', sent on ' + esc(sentDate) : '') + '. It takes about 10 minutes, and your answers are saved as you go.</p>'
      : '<p>' + who + ' review' + (from && from.name ? 's' : '') + ' the security of the suppliers ' + (from && from.name ? 'it works' : 'we work') + ' with each year, and ' + (from && from.name ? 'asks' : 'ask') + ' you to answer a short set of security, privacy and AI questions for <b>' + esc(name) + '</b>' + (service ? ' (' + esc(service) + ')' : '') + '. It takes about 10 minutes, and you can add a comment or a link to any answer.</p>') +
    '<p><a href="' + esc(link) + '">Answer the questionnaire →</a></p>' +
    '<p style="color:#666;font-size:12px">The link is personal to your organisation, needs no account, and works for 14 days.' +
    (from && from.contact ? ' Questions about it: ' + esc(from.contact) + '.' : ' Reply to this email if it stops working.') + '</p>';
}
function buildVendorLink(vendorItemId) {
  const secret = process.env.VENDOR_LINK_SECRET;
  const apiHost = process.env.WEBSITE_HOSTNAME;
  if (!secret || !apiHost || !vendorItemId) return null;
  const token = mintVendorToken(vendorItemId, secret, 14);
  return VENDOR_QUESTIONNAIRE_PAGE_URL + '?token=' + encodeURIComponent(token) + '&api=' + encodeURIComponent(apiHost);
}

/* Most of CHECK_DEFS's scored:true entries in store.js.

   'training' is the one original scored:true check with no Graph signal:
   it is computed from the tenant's own Checkpoint Training list, which
   this Function reads too (see runTrainingCheck() below). It used to be
   skipped here entirely — which meant the unattended score and the
   interactive one were computed over different denominators, so every
   automated scan landed at a different number from a browser scan of the
   identical tenant and the Dashboard sparkline showed drift that never
   happened. The same reasoning is why the sixteen ids below it were
   added: backup/bcp/supplier/policy/audit-review/incident-lessons read
   Checkpoint's own SharePoint registers (Calendar, Documents, Vendors,
   Audits, Incidents) rather than Graph — no licence gate, no new
   permission, same 'manual' on an empty register the browser app uses —
   and ca-device/ca-risk/ca-sif/ca-tou/ca-cas/oauth-consent/leaver/sod/
   device-checkin/device-config all mine fields off Graph responses this
   Function was already fetching for an older check, or reuse a
   permission already granted for one. See runRegisterChecks() and the
   relevant blocks in runPostureChecks() below for exactly which existing
   fetch each one reuses, and ../README.md's permission table for the
   accounting.

   xdr-incidents/privacy-srr/lifecycle-workflows were added in a second
   batch, each needing a genuinely NEW application permission
   (SecurityIncident.Read.All, SubjectRightsRequest.Read.All,
   LifecycleWorkflows.Read.All respectively) this identity did not
   originally request — see ../README.md's permission table for the
   accounting and consent steps.

   Two scored:true, capability-backed checks are deliberately not
   mirrored here, both for the same shape of reason — an app-only,
   client-credentials identity can't reuse the delegated call the
   interactive browser app makes:
     - 'labels': its signal comes from /me/security/informationProtection/
       sensitivityLabels (graph.js), which needs a signed-in user.
       The app-permission alternative (/security/informationProtection/
       sensitivityLabels + InformationProtectionPolicy.Read.All) is
       described in real-world reports as inconsistent under app-only
       auth.
     - 'sharing': /admin/sharepoint/settings requires the CALLING
       IDENTITY to hold the SharePoint Administrator role — a
       delegated-user role assignment that has no clean equivalent for
       a client-credentials service principal.
   'retention' is the one check that can NEVER move here, permission
   decision or not: its Graph permission, RecordsManagement.Read.All,
   has no Application permission type at all in Entra ID — delegated
   only, a Microsoft platform limitation, not a scoping choice. See
   config.js's own comment on this scope and graph.js's capabilities
   table entry for 'recordsManagement', both of which said so before
   this Function existed.
   Rather than ship an unattended timer trigger against an endpoint
   nobody's confident works unattended, 'labels'/'sharing'/'retention'
   stay interactive-app-only permanently; this Function reports them as
   absent from Detail, same as any other check it doesn't run. */
const SCORED_CHECK_IDS = [
  'mfa-all', 'mfa-priv', 'legacy', 'admins', 'pim', 'guests', 'riskyusers', 'access-review',
  'device', 'compliance-policy', 'patch', 'wdac', 'macro', 'riskyapps', 'dlp', 'encryption',
  'logging', 'alerts', 'training',
  'ca-device', 'ca-risk', 'ca-sif', 'ca-tou', 'ca-cas', 'ca-insider', 'ca-location', 'xtenant-policy', 'app-creation', 'admin-consent-flow', 'security-contacts', 'auth-methods', 'user-consent', 'external-collab', 'oauth-consent', 'leaver', 'sod',
  'device-checkin', 'device-config',
  'backup', 'bcp', 'supplier', 'policy', 'audit-review', 'incident-lessons',
  'xdr-incidents', 'mdi-health', 'app-protection', 'update-rings', 'enrol-restrict', 'pim-policy', 'risky-sp', 'ediscovery', 'privacy-srr', 'lifecycle-workflows',
  'legacy-auth-observed', 'priv-role-changes',
  'device-encryption', 'device-jailbroken', 'dormant-accounts', 'mfa-registration'
];
/* Checks the monitor works out from the client's Checkpoint registers in
   SharePoint (runRegisterChecks and the training list), not from
   Microsoft Graph alone. A run of runPostureChecks() by itself, such as
   the real-tenant test, never produces these, so it must not expect them. */
const REGISTER_CHECK_IDS = ['training', 'backup', 'bcp', 'supplier', 'policy', 'audit-review', 'incident-lessons'];
const CHECK_LABELS = {
  'mfa-all': 'MFA enforced — all users',
  'mfa-priv': 'Phishing-resistant MFA — privileged roles',
  'legacy': 'Legacy authentication blocked',
  'admins': 'Global admin count within threshold',
  'pim': 'Privileged roles use eligible (PIM) assignment',
  'guests': 'External guest user count within threshold',
  'riskyusers': 'Risky sign-ins & risky users addressed',
  'access-review': 'Periodic access-rights review configured',
  'device': 'Device compliance policies enforced',
  'compliance-policy': 'Compliance policies configured for the device fleet',
  'patch': 'OS & application patch currency',
  'wdac': 'Application control (WDAC) deployed',
  'macro': 'Office macro settings hardened',
  'riskyapps': 'No high-privilege, unreviewed OAuth app grants',
  'dlp': 'Data loss prevention policy coverage',
  'encryption': 'Sensitive content encryption in use',
  'logging': 'Unified audit logging enabled',
  'alerts': 'Security alerts triaged & threat protection enabled',
  'training': 'Security awareness training completion',
  'ca-device': 'Cloud app access requires a managed device',
  'ca-risk': 'Risk-based Conditional Access enforced',
  'ca-sif': 'Sign-in frequency enforced for privileged roles',
  'ca-tou': 'Terms of Use required at sign-in',
  'ca-cas': 'Cloud app usage governed by Defender for Cloud Apps session control',
  'ca-insider': 'Insider risk acted on by Conditional Access (Adaptive Protection)',
  'ca-location': 'Conditional Access uses named or trusted locations',
  'xtenant-policy': 'Cross-tenant access settings reviewed',
  'app-creation': 'Ordinary users cannot register apps or create tenants',
  'admin-consent-flow': 'Admin consent request workflow on, with reviewers',
  'security-contacts': 'Technical and security contacts set',
  'auth-methods': 'Strong sign-in methods on, text and voice codes off',
  'user-consent': 'Users cannot approve risky apps themselves',
  'external-collab': 'Guest access limited and invitations restricted',
  'oauth-consent': 'No high-privilege app grant consented by an end user',
  'leaver': 'Departed accounts fully offboarded',
  'sod': 'No Privileged Role Administrator holds another directory role',
  'device-checkin': 'Managed devices checking in with Intune',
  'device-config': 'Device configuration profiles deployed',
  'backup': 'Backup coverage & restore testing',
  'bcp': 'Business continuity / disaster recovery plan documented & tested',
  'supplier': 'Supplier security assessments current',
  'policy': 'Information security policy published & reviewed',
  'audit-review': 'Independent internal review completed within cadence',
  'incident-lessons': 'Closed incidents have a recorded root cause and lessons learned',
  'xdr-incidents': 'Security incidents triaged within cadence',
  'mdi-health': 'Defender for Identity sensors healthy',
  'app-protection': 'Mobile app protection policies cover iOS and Android',
  'update-rings': 'Windows update rings managed in Intune',
  'enrol-restrict': 'Device enrolment restricted or automated',
  'pim-policy': 'Privileged roles need MFA and a time limit to activate',
  'risky-sp': 'No risky apps or service principals flagged',
  'ediscovery': 'eDiscovery cases kept current',
  'privacy-srr': 'Subject rights requests answered within statutory deadline',
  'lifecycle-workflows': 'Joiner/leaver processing technically automated',
  'legacy-auth-observed': 'No legacy authentication observed in sign-in logs',
  'priv-role-changes': 'Privileged role changes reviewed',
  'device-encryption': 'Disk encryption enforced across the fleet',
  'device-jailbroken': 'No jailbroken or rooted mobile devices enrolled',
  'dormant-accounts': 'No dormant enabled accounts',
  'mfa-registration': 'MFA registration coverage'
};

async function resolveLists(g, siteId) {
  const prefix = process.env.LIST_PREFIX || 'Checkpoint';
  const lists = await g(`/sites/${siteId}/lists?$select=id,displayName&$top=200`);
  const byName = {};
  (lists.value || []).forEach(l => { byName[l.displayName] = l.id; });
  const need = ['Scans', 'Alerts', 'Settings'];
  const ids = {};
  need.forEach(n => {
    const full = prefix + ' ' + n;
    if (!byName[full]) throw new Error(`List "${full}" not found — has the browser app been run at least once to provision the Checkpoint lists in this site?`);
    ids[n] = byName[full];
  });
  return ids;
}

/* The 'training' posture check — the one scored:true check with no
   Graph signal behind it. Mirrors CheckpointLib.trainingCheckResult()
   (public/checkpoint/lib.js) exactly, including its thresholds and its
   two deliberate rules: Exempt records leave the denominator, and any
   overdue incomplete assignment caps the result at 'fail' regardless
   of the completion percentage. No training records at all resolves to
   'manual', never 'fail' — a client running awareness training in a
   separate LMS is doing the control properly while leaving no trace
   here, and "we couldn't measure it" must never be scored as "it
   failed" (same rule computeScore() applies below).

   Returns null when this tenant has no Training list at all (an older
   Checkpoint version), so the check is simply absent from the run
   rather than reported as an unmeasured failure. If you change the
   thresholds or the rules here, change lib.js too — same
   mirror-by-hand contract as runPostureChecks() above. */
const TRAINING_PASS_PCT = 90;
const TRAINING_REVIEW_PCT = 70;

async function runTrainingCheck(g, context, siteId, trainingListId, today) {
  if (!trainingListId) return null;
  let rows = [];
  try {
    const items = await g(`/sites/${siteId}/lists/${trainingListId}/items?$expand=fields&$top=999`);
    rows = (items.value || []).map(i => i.fields || {});
  } catch (e) {
    context.log.error('Checkpoint posture monitor: could not read the training register: ' + (e && e.message ? e.message : e));
    return null;
  }
  const list = rows.filter(r => r.Status !== 'Exempt');
  if (!list.length) {
    return { result: 'manual', note: 'No training records in Checkpoint — assign a course here, or keep completion evidence in whatever system you use.' };
  }
  const completed = list.filter(r => r.Status === 'Completed').length;
  const overdue = list.filter(r => r.Status !== 'Completed' && r.DueDate && r.DueDate < today).length;
  const pct = Math.round((completed / list.length) * 100);
  let result = pct >= TRAINING_PASS_PCT ? 'pass' : pct >= TRAINING_REVIEW_PCT ? 'review' : 'fail';
  if (overdue) result = 'fail';
  return {
    result,
    note: completed + ' of ' + list.length + ' assigned training records complete (' + pct + '%)' +
      (overdue ? ' — ' + overdue + ' past their due date' : '') + '.'
  };
}

/* ============================================================
   Register-derived posture checks — backup, bcp, supplier, policy,
   audit-review, incident-lessons.

   Same idea as runTrainingCheck() above, computed from Checkpoint's OWN
   SharePoint registers (Calendar, Documents, Vendors, Audits, Incidents)
   rather than Graph — no licence gate, no new permission beyond the
   Sites.Selected grant already needed for Scans/Alerts/Settings, since
   these are just more lists on that same one site.

   AN EMPTY REGISTER IS 'manual', NEVER 'fail' — same honesty rule as
   every check in this file: Checkpoint cannot tell "this organisation
   doesn't do X" from "this organisation does X and records it
   elsewhere", so an empty register costs a tenant nothing.

   Mirrors lib.js's backupCheckResult()/bcpCheckResult()/
   supplierCheckResult()/policyCheckResult()/independentReviewResult()/
   incidentLessonsResult() (and their recurringActivityState()/
   documentRegisterSummary()/documentReviewState() helpers) exactly — if
   you change the thresholds or the rules there, change them here too.

   Reads Calendar/Vendors/Audits/Incidents/Documents independently of
   runGovernanceSweep()'s own reads of Vendors/Incidents/Documents below
   — a handful of extra GET requests to lists that are typically small,
   once per day, rather than reworking a function with its own
   well-covered test suite to share pre-fetched rows across both. */

function recurringActivityState(calendar, category, today) {
  const rows = (calendar || []).filter(c => c && c.category === category && c.status !== 'Retired' && c.status !== 'Inactive' && c.status !== 'Closed' && c.status !== 'Done');
  if (!rows.length) return null;
  const overdue = rows.filter(c => c.nextDue && c.nextDue < today).length;
  const neverDone = rows.filter(c => !c.lastCompleted).length;
  return { total: rows.length, overdue, neverDone };
}

function backupCheckResult(calendar, today) {
  const st = recurringActivityState(calendar, 'Backup restore test', today);
  if (!st) return { result: 'manual', note: 'No backup restore test scheduled in Checkpoint\'s calendar — add one, or keep restore-test evidence in whatever system you use.' };
  if (st.overdue) return { result: 'fail', note: st.overdue + ' of ' + st.total + ' scheduled backup restore test(s) overdue — an untested backup is not a demonstrated one.' };
  if (st.neverDone) return { result: 'review', note: st.total + ' backup restore test(s) scheduled, but ' + st.neverDone + ' has never been completed.' };
  return { result: 'pass', note: st.total + ' scheduled backup restore test(s), all completed within cadence.' };
}

function bcpCheckResult(calendar, docs, today) {
  const st = recurringActivityState(calendar, 'BCP/DR test', today);
  const plan = (docs || []).filter(d => d && d.tplId === 'bcp-dr-plan' && d.status !== 'Superseded');
  const planApproved = plan.filter(d => d.status === 'Approved');
  const planOverdue = planApproved.filter(d => d.nextReview && d.nextReview < today);

  if (!st && !plan.length) return { result: 'manual', note: 'No BCP/DR plan document and no failover test scheduled in Checkpoint — add them, or keep continuity evidence in whatever system you use.' };
  if (st && st.overdue) return { result: 'fail', note: st.overdue + ' BCP/DR failover test(s) overdue' + (planApproved.length ? ' (the plan itself is approved — an untested plan is the finding here)' : ' and no approved plan document') + '.' };
  if (plan.length && !planApproved.length) return { result: 'fail', note: 'A BCP/DR plan exists but is not approved — a draft plan is not an operative one.' };
  if (planOverdue.length) return { result: 'fail', note: 'The BCP/DR plan is past its review date.' };
  if (!st) return { result: 'review', note: 'A BCP/DR plan is approved and current, but no failover test is scheduled — the plan is untested.' };
  if (st.neverDone) return { result: 'review', note: 'A BCP/DR failover test is scheduled but has never been completed.' };
  if (!planApproved.length) return { result: 'review', note: 'Failover tests are current, but there is no approved BCP/DR plan document in the register.' };
  return { result: 'pass', note: 'BCP/DR plan approved and in review cadence, with failover testing current.' };
}

/* A supplier whose relationship has ended (the Exit column holds JSON
   with ended: true) is kept in the register but is not checked, and is
   never sent a reminder. Same rule as lib.js supplierEnded(). */
function vendorExit(raw) {
  let o = raw;
  if (typeof raw === 'string') { try { o = raw ? JSON.parse(raw) : {}; } catch (e) { o = {}; } }
  return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
}
function supplierEnded(v) {
  return !!(v && ((v.exit && v.exit.ended === true) || v.status === 'Retired' || v.status === 'Offboarded'));
}
function supplierCheckResult(vendors, today) {
  const list = (vendors || []).filter(v => v && !supplierEnded(v));
  if (!list.length) return { result: 'manual', note: 'No suppliers recorded in Checkpoint\'s supplier register — add them, or keep supplier assurance evidence in whatever system you use.' };
  const overdue = list.filter(v => v.nextReviewDue && v.nextReviewDue < today);
  const keyOverdue = overdue.filter(v => v.criticality === 'Critical' || v.criticality === 'High');
  const neverReviewed = list.filter(v => !v.lastReviewed);
  const keyNeverReviewed = neverReviewed.filter(v => v.criticality === 'Critical' || v.criticality === 'High');

  if (keyOverdue.length || keyNeverReviewed.length) {
    const n = keyOverdue.length || keyNeverReviewed.length;
    return { result: 'fail', note: n + ' critical/high-criticality supplier(s) ' + (keyOverdue.length ? 'overdue for review' : 'never reviewed') + ', of ' + list.length + ' recorded.' };
  }
  if (overdue.length || neverReviewed.length) {
    return { result: 'review', note: (overdue.length || neverReviewed.length) + ' lower-criticality supplier(s) ' + (overdue.length ? 'overdue for review' : 'never reviewed') + ', of ' + list.length + ' recorded.' };
  }
  return { result: 'pass', note: 'All ' + list.length + ' recorded supplier(s) reviewed within cadence.' };
}

function documentReviewState(doc, today, warnDays) {
  const d = doc || {};
  let warn = (warnDays == null || warnDays === '') ? 30 : Number(warnDays);
  if (isNaN(warn)) warn = 30;
  if (d.status === 'Superseded') return { state: 'superseded' };
  if (!d.nextReview) return { state: 'none' };
  const days = daysBetween(today, d.nextReview);
  if (days < 0) return { state: 'overdue' };
  if (days <= warn) return { state: 'due' };
  return { state: 'current' };
}

function documentRegisterSummary(docs, today, opts) {
  const o = opts || {};
  const controlledCats = o.controlledCategories || [];
  const warn = o.warnDays;
  const out = { total: 0, controlled: 0, approved: 0, overdue: 0, due: 0, noReviewDate: 0, unversioned: 0, unowned: 0 };
  (docs || []).forEach(d => {
    out.total++;
    const isControlled = !!d.status || controlledCats.indexOf(d.category) > -1;
    if (!isControlled) return;
    out.controlled++;
    if (d.status === 'Approved') out.approved++;
    if (d.status === 'Superseded') return;
    if (!d.version) out.unversioned++;
    if (!d.owner) out.unowned++;
    const rv = documentReviewState(d, today, warn);
    if (rv.state === 'overdue') out.overdue++;
    else if (rv.state === 'due') out.due++;
    else if (rv.state === 'none') out.noReviewDate++;
  });
  return out;
}

function policyCheckResult(docs, today, opts) {
  const o = opts || {};
  const summary = documentRegisterSummary(docs, today, { controlledCategories: o.controlledCategories || ['Policies & Procedures'], warnDays: o.warnDays });
  if (!summary.controlled) return { result: 'manual', note: 'No controlled documents in Checkpoint\'s register — generate or upload your policy set here, or keep it in whatever system you use.' };
  if (!summary.approved) return { result: 'fail', note: summary.controlled + ' controlled document(s), none approved — an unapproved policy has not been issued.' };
  if (summary.overdue) return { result: 'fail', note: summary.overdue + ' of ' + summary.approved + ' approved document(s) past their review date.' };
  if (summary.noReviewDate || summary.unversioned || summary.unowned) {
    const gaps = [];
    if (summary.noReviewDate) gaps.push(summary.noReviewDate + ' with no review date');
    if (summary.unversioned) gaps.push(summary.unversioned + ' unversioned');
    if (summary.unowned) gaps.push(summary.unowned + ' with no named owner');
    return { result: 'review', note: summary.approved + ' approved document(s), but ' + gaps.join(', ') + ' — each fails Clause 7.5.2 on its face.' };
  }
  /* 1.276.0: Pass needs the information security policy itself (duplicated from lib.js). */
  var hasTop = (docs || []).some(function (d) { return d && d.tplId === 'infosec-policy' && d.status === 'Approved'; });
  if (!hasTop) return { result: 'review', note: summary.approved + ' approved document(s) are in date, but none is the information security policy itself. Generate or upload it here, or record where it is held.' };
  return { result: 'pass', note: 'The information security policy is approved' + (summary.approved > 1 ? ', with ' + (summary.approved - 1) + ' other approved document(s),' : '') + ' and every approved document is versioned, owned and within review cadence.' };
}

/* An internal audit counts as held (Clause 9.2) only if it recorded
   something: at least one result against the workpack, or a written
   summary of its outcome. Duplicated exactly from lib.js auditHeld(). */
function auditHeld(a) {
  if (!a || a.status !== 'Completed') return false;
  const res = a.results && typeof a.results === 'object' ? a.results : {};
  const n = Object.keys(res).filter(k => res[k] && res[k].r).length;
  return n > 0 || !!String(a.summary || '').trim();
}

function independentReviewResult(audits, today, cadenceDays) {
  cadenceDays = cadenceDays > 0 ? cadenceDays : 365;
  const list = (audits || []).filter(a => a);
  if (!list.length) return { result: 'manual', note: 'No internal audits recorded in Checkpoint\'s audit programme — schedule one, or keep independent-review evidence in whatever system you use.' };
  const completed = list.filter(a => auditHeld(a) && a.completed);
  if (!completed.length) {
    const bare = list.filter(a => a.status === 'Completed' && a.completed).length;
    return { result: 'review', note: bare ? bare + ' internal audit(s) marked completed, but none recorded a result or a summary, so they do not show an audit took place. Open it and record what was audited.' : list.length + ' internal audit(s) scheduled, but none completed yet.' };
  }
  const mostRecent = completed.reduce((m, a) => (!m || a.completed > m.completed ? a : m), null);
  const ageDays = daysBetween(mostRecent.completed, today);
  if (ageDays > cadenceDays) return { result: 'fail', note: 'The most recent completed internal audit was ' + ageDays + ' days ago (' + mostRecent.completed + ') — independent review is not current (target ≤' + cadenceDays + ' days).' };
  return { result: 'pass', note: completed.length + ' internal audit(s) completed, most recently ' + ageDays + ' day(s) ago, within the ' + cadenceDays + '-day review cadence.' };
}

function incidentLessonsResult(incidents) {
  const list = (incidents || []).filter(n => n && n.status !== 'Not an incident');
  const closed = list.filter(n => n.status === 'Closed');
  if (!closed.length) {
    return { result: 'manual', note: list.length ? list.length + ' incident(s) recorded, none closed out yet — this scores once at least one is.' : 'No incidents recorded in Checkpoint\'s incident register — nothing to review yet.' };
  }
  const missing = closed.filter(n => !n.rootCause || !n.lessonsLearned);
  const missingHigh = missing.filter(n => n.severity === 'Critical' || n.severity === 'High');
  if (missingHigh.length) return { result: 'fail', note: missingHigh.length + ' Critical/High-severity closed incident(s) have no recorded root cause or lessons learned, of ' + closed.length + ' closed.' };
  if (missing.length) return { result: 'review', note: missing.length + ' lower-severity closed incident(s) have no recorded root cause or lessons learned, of ' + closed.length + ' closed.' };
  return { result: 'pass', note: 'All ' + closed.length + ' closed incident(s) have a recorded root cause and lessons learned.' };
}

/* Runs the six register-derived checks and merges their results/notes
   into the caller's `results`/`notes` objects (same set()-writes-in-
   place contract runPostureChecks() uses). Never throws: a register that
   is momentarily unreadable degrades that one check to 'review', not the
   whole scan. */
async function runRegisterChecks(g, gAll, context, siteId, optional, settings, results, notes, today) {
  function set(id, r, n) { results[id] = r; notes[id] = n || ''; }
  const docReviewWarnDays = numSetting(settings, 'docReviewWarnDays', 30);

  let calendar = [];
  if (optional.Calendar) {
    try {
      const items = await g(`/sites/${siteId}/lists/${optional.Calendar}/items?$expand=fields&$top=999`);
      calendar = (items.value || []).map(i => {
        const f = i.fields || {};
        return { category: f.Category || 'Other', status: f.Status || 'Active', nextDue: f.NextDue || '', lastCompleted: f.LastCompleted || '' };
      });
    } catch (e) { context.log.error('Checkpoint posture monitor: could not read the calendar: ' + (e && e.message ? e.message : e)); }
  }

  let docs = [];
  if (optional.Documents) {
    try { docs = await readDocumentRegister(g, gAll, siteId, optional.Documents); }
    catch (e) { context.log.error('Checkpoint posture monitor: could not read the document register: ' + (e && e.message ? e.message : e)); }
  }

  let vendors = [];
  if (optional.Vendors) {
    try {
      const items = await g(`/sites/${siteId}/lists/${optional.Vendors}/items?$expand=fields&$top=999`);
      vendors = (items.value || []).map(i => {
        const f = i.fields || {};
        return { criticality: f.Criticality || 'Medium', lastReviewed: f.LastReviewed || '', nextReviewDue: f.NextReviewDue || '', exit: vendorExit(f.Exit) };
      });
    } catch (e) { context.log.error('Checkpoint posture monitor: could not read the supplier register: ' + (e && e.message ? e.message : e)); }
  }

  let audits = [];
  if (optional.Audits) {
    try {
      const items = await g(`/sites/${siteId}/lists/${optional.Audits}/items?$expand=fields&$top=999`);
      audits = (items.value || []).map(i => {
        const f = i.fields || {};
        let results = {};
        try { const o = JSON.parse(f.Results || '{}'); if (o && typeof o === 'object' && !Array.isArray(o)) results = o; } catch (e) { results = {}; }
        return { status: f.Status || 'Planned', completed: f.CompletedDate || '', summary: f.Summary || '', results };
      });
    } catch (e) { context.log.error('Checkpoint posture monitor: could not read the audit programme: ' + (e && e.message ? e.message : e)); }
  }

  let incidents = [];
  if (optional.Incidents) {
    try {
      const items = await g(`/sites/${siteId}/lists/${optional.Incidents}/items?$expand=fields&$top=999`);
      incidents = (items.value || []).map(i => {
        const f = i.fields || {};
        return { status: f.Status || 'Open', severity: f.Severity || 'Medium', rootCause: f.RootCause || '', lessonsLearned: f.LessonsLearned || '' };
      });
    } catch (e) { context.log.error('Checkpoint posture monitor: could not read the incident register: ' + (e && e.message ? e.message : e)); }
  }

  const backup = backupCheckResult(calendar, today);
  set('backup', backup.result, backup.note);

  const bcp = bcpCheckResult(calendar, docs, today);
  set('bcp', bcp.result, bcp.note);

  const supplier = supplierCheckResult(vendors, today);
  set('supplier', supplier.result, supplier.note);

  const policy = policyCheckResult(docs, today, { warnDays: docReviewWarnDays });
  set('policy', policy.result, policy.note);

  /* No third argument: independentReviewResult()'s own 365-day default
     applies, exactly matching app.js's call — there is no separate
     tenant-configurable setting for this cadence in the browser app
     either, unlike controlReviewCadenceDays (a different concept: how
     often an Implemented control needs re-verification). */
  const auditReview = independentReviewResult(audits, today);
  set('audit-review', auditReview.result, auditReview.note);

  const incidentLessons = incidentLessonsResult(incidents);
  set('incident-lessons', incidentLessons.result, incidentLessons.note);
}

async function readSettings(g, siteId, settingsListId) {
  const items = await g(`/sites/${siteId}/lists/${settingsListId}/items?$expand=fields&$top=999`);
  const settings = {};
  (items.value || []).forEach(i => { if (i.fields && i.fields.SettingKey) settings[i.fields.SettingKey] = i.fields.SettingValue; });
  return settings;
}

/* Mirrors lib.js's PRIV_ROLE_ACTIVITY_EXCLUDE exactly. Self-service PIM
   activations are excluded from the privileged-role-change list: a user
   elevating into a role they are already eligible for is the control
   working as designed — the very thing the 'pim' check rewards a tenant
   for having — and folding routine activations in would bury the
   assignment changes that actually alter who holds what. */
const PRIV_ROLE_ACTIVITY_EXCLUDE = /^add member to role completed \(pim activation\)$|^add member to role requested \(pim activation\)$|^remove member from role \(pim activation\)$|pim activation|^add role from template$/i;

/* gAll with a hard row cap. The shared client's gAll() follows every
   nextLink, which is correct for every configuration collection this
   Function reads — their size is bounded by how the tenant is set up.
   The Entra sign-in log is the exception: it is bounded by how much
   TRAFFIC the tenant receives, and a tenant under a credential-stuffing
   run against IMAP can have hundreds of thousands of rows in a 30-day
   window. Unbounded paging there would hang the nightly run on exactly
   the tenant that most needs the answer.

   Mirrors graph.js's gCapped(), including returning { rows, truncated }
   rather than a bare array — a caller that cannot tell a complete
   result from a capped one will eventually report a capped one as
   complete. */
async function gCapped(g, path, maxRows) {
  let out = [], url = path, truncated = false;
  for (;;) {
    const page = await g(url);
    out = out.concat((page && page.value) || []);
    if (out.length >= maxRows) { truncated = !!(page && page['@odata.nextLink']); out = out.slice(0, maxRows); break; }
    url = (page && page['@odata.nextLink']) || null;
    if (!url) break;
  }
  return { rows: out, truncated };
}

function numSetting(settings, key, def) {
  const v = settings[key];
  const n = (v !== undefined && v !== null && v !== '') ? Number(v) : NaN;
  return isNaN(n) ? def : n;
}

/* Mirrors graph.js's runPostureChecks() — see that file for the
   line-by-line rationale behind each check; comments here are kept
   short since the full reasoning lives there. */
/* Mirrors lib.js's ownAppGrantSummary() exactly (1.278.0). */
function ownAppGrantSummary(grants, ownClientIds) {
    var HIGH_PRIV = ['Directory.ReadWrite.All', 'Mail.ReadWrite', 'Mail.Send', 'Files.ReadWrite.All', 'Sites.FullControl.All', 'User.ReadWrite.All'];
    var admin = (grants || []).filter(function (g) {
      return g && ownClientIds && ownClientIds[g.clientId] && g.consentType === 'AllPrincipals' &&
        (g.scope || '').split(' ').some(function (s) { return HIGH_PRIV.indexOf(s) > -1; });
    });
    var scopes = [];
    admin.forEach(function (g) { (g.scope || '').split(' ').forEach(function (s) { if (HIGH_PRIV.indexOf(s) > -1 && scopes.indexOf(s) === -1) scopes.push(s); }); });
    return { admin: admin, scopes: scopes,
      note: admin.length ? ' Checkpoint itself (this compliance tool) holds ' + admin.length + ' admin-consented high-privilege grant(s), shown here and not counted above: ' + scopes.join(', ') + '. All of these are write access, so confirm you accept them.' : '' };
  }

/* Mirrors lib.js exactly (1.280.0). */
function appCreationResult(authz) {
  var d = authz && typeof authz === 'object' ? authz.defaultUserRolePermissions : null;
  if (!d || typeof d !== 'object') return { result: 'manual', note: 'Microsoft did not return what ordinary users are allowed to create. Check Entra ID, Users, User settings.' };
  var open = [];
  if (d.allowedToCreateApps === true) open.push('register apps');
  if (d.allowedToCreateTenants === true) open.push('create new tenants');
  if (!open.length) return { result: 'pass', note: 'Ordinary users cannot register apps or create tenants' };
  return { result: 'review', note: 'Any user can ' + open.join(' and ') + '. App registrations are how outside apps get a foothold, so most organisations limit this to administrators (Entra ID, Users, User settings; and Entra ID, Overview, Properties).' };
}
function adminConsentFlowResult(policy) {
  if (!policy || typeof policy !== 'object' || typeof policy.isEnabled !== 'boolean') return { result: 'manual', note: 'The admin consent request settings could not be read. Check Entra ID, Enterprise apps, Consent and permissions, Admin consent settings.' };
  if (!policy.isEnabled) return { result: 'review', note: 'The admin consent workflow is off, so staff who cannot approve an app have no way to ask for it and may look for a way around the block. Turn it on and name reviewers (Entra ID, Enterprise apps, Consent and permissions, Admin consent settings).' };
  var reviewers = Array.isArray(policy.reviewers) ? policy.reviewers.length : 0;
  if (!reviewers) return { result: 'review', note: 'The admin consent workflow is on but names no reviewers, so requests have nobody to answer them. Add reviewers (Entra ID, Enterprise apps, Consent and permissions, Admin consent settings).' };
  return { result: 'pass', note: 'Staff can request admin approval for an app, and ' + reviewers + ' reviewer(s) are named to answer' };
}
function securityContactsResult(org) {
  if (!org || typeof org !== 'object') return { result: 'manual', note: 'The organisation contact details could not be read. Check Microsoft 365 admin centre, Settings, Org settings, Organization profile.' };
  var seen = {}, mails = [];
  ['technicalNotificationMails', 'securityComplianceNotificationMails'].forEach(function (k) {
    (Array.isArray(org[k]) ? org[k] : []).forEach(function (m) { var v = String(m || '').trim().toLowerCase(); if (v && !seen[v]) { seen[v] = true; mails.push(v); } });
  });
  if (!mails.length) return { result: 'review', note: 'No technical or security contact is set, so Microsoft has nobody to warn about security and service problems. Add a monitored address (Microsoft 365 admin centre, Settings, Org settings, Organization profile).' };
  var domains = {};
  (Array.isArray(org.verifiedDomains) ? org.verifiedDomains : []).forEach(function (d) { if (d && d.name) domains[String(d.name).toLowerCase()] = true; });
  var outside = mails.filter(function (m) { return !domains[m.split('@')[1] || '']; });
  if (Object.keys(domains).length && outside.length) return { result: 'review', note: outside.length + ' of ' + mails.length + ' contact address(es) are outside your own domains, so check they still belong to someone who works for you.' };
  return { result: 'pass', note: mails.length + ' technical or security contact address(es) are set, all on your own domains. Confirm each is monitored.' };
}
/* Mirrors lib.js exactly (1.279.0). */
function crossTenantPolicyResult(policy) {
  if (!policy || typeof policy !== 'object') return { result: 'manual', note: 'The cross-tenant access policy could not be read. Check Entra ID, External Identities, Cross-tenant access settings.' };
  var BLOCKED = function (cfg) { return !!cfg && String(cfg.accessType || '').toLowerCase() === 'blocked'; };
  var NARROW = function (cfg) {
    if (!cfg || !Array.isArray(cfg.targets) || !cfg.targets.length) return false;
    return !cfg.targets.some(function (t) { return t && (t.target === 'AllUsers' || t.target === 'AllApplications'); });
  };
  var restricts = false;
  ['b2bCollaborationInbound', 'b2bCollaborationOutbound', 'b2bDirectConnectInbound', 'b2bDirectConnectOutbound'].forEach(function (k) {
    var s = policy[k];
    if (!s) return;
    [s.usersAndGroups, s.applications].forEach(function (c) { if (BLOCKED(c) || NARROW(c)) restricts = true; });
  });
  if (policy.isServiceDefault === true) {
    return { result: 'review', note: 'Cross-tenant access is still on Microsoft\'s defaults, so people in any other Microsoft organisation can be invited in and your staff can be invited into any other. Decide which organisations you trust, then set that in Entra ID, External Identities, Cross-tenant access settings (or record that the defaults are intended).' };
  }
  if (restricts) return { result: 'pass', note: 'Cross-tenant access has been changed from the Microsoft defaults and restricts some access. Confirm the settings match the organisations you work with.' };
  return { result: 'review', note: 'Cross-tenant access settings have been changed, but the defaults still allow all users and applications in both directions. Confirm that is intended.' };
}

/* Mirrors lib.js exactly (1.278.0). */
function pimPolicyResult(assignments) {
  var PRIV = {
    '62e90394-69f5-4237-9190-012177145e10': 'Global Administrator', 'e8611ab8-c189-46e8-94e1-60213ab1f814': 'Privileged Role Administrator',
    '194ae4cb-b126-40b2-bd5b-6091b380977d': 'Security Administrator', '29232cdf-9323-42fd-ade2-1d097af3e4de': 'Exchange Administrator',
    'f28a1f50-f6e7-4571-818b-6a12f2af6b6c': 'SharePoint Administrator', 'fe930be7-5e62-47db-91af-98c3a49a38b1': 'User Administrator',
    'b1be1c3e-b65d-4f19-8427-f6fa0d97feb9': 'Conditional Access Administrator', '3a2c62db-5318-420d-8d74-23affee5d9d5': 'Intune Administrator'
  };
  if (!Array.isArray(assignments)) return { result: 'manual', note: 'PIM role settings could not be read. Check Entra ID, Privileged Identity Management, Roles, Role settings.' };
  var hours = function (d) {
    var m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?$/.exec(String(d || ''));
    return m ? (Number(m[1] || 0) * 24 + Number(m[2] || 0) + Number(m[3] || 0) / 60) : null;
  };
  var seen = 0, noMfa = [], long = [];
  assignments.forEach(function (a) {
    var role = a && PRIV[String(a.roleDefinitionId || '').toLowerCase()];
    var rules = a && a.policy && a.policy.rules;
    if (!role || !Array.isArray(rules)) return;
    seen++;
    var en = rules.filter(function (r) { return r && r.id === 'Enablement_EndUser_Assignment'; })[0];
    var ex = rules.filter(function (r) { return r && r.id === 'Expiration_EndUser_Assignment'; })[0];
    if (!en || (en.enabledRules || []).indexOf('MultiFactorAuthentication') === -1) noMfa.push(role);
    var h = ex ? hours(ex.maximumDuration) : null;
    if (h === null || h > 8) long.push(role);
  });
  if (!seen) return { result: 'manual', note: 'No role settings were returned for the privileged Entra roles, so activation rules cannot be assessed.' };
  if (!noMfa.length && !long.length) return { result: 'pass', note: seen + ' privileged role(s) require MFA to activate and limit activation to 8 hours or less' };
  return { result: 'review', note: 'Of ' + seen + ' privileged role(s): ' + (noMfa.length ? noMfa.length + ' do not require MFA on activation (' + noMfa.slice(0, 3).join(', ') + ')' : 'all require MFA on activation') + '; ' + (long.length ? long.length + ' allow activation longer than 8 hours or have no stated limit' : 'all limit activation to 8 hours or less') + '. Review the role settings in Entra ID, Privileged Identity Management.' };
}

function updateRingsResult(configs, featureProfiles, deviceCount) {
  if (!Array.isArray(configs)) return { result: 'manual', note: 'Windows update settings could not be read. Check Intune, Devices, Windows updates.' };
  /* Feature update profiles are beta-only in Graph. featureProfiles is null when that read failed. */
  var feat = Array.isArray(featureProfiles) ? featureProfiles : [];
  var rings = configs.filter(function (c) { return c && /windowsUpdateForBusinessConfiguration/i.test(String(c['@odata.type'] || '')); });
  if (rings.length || feat.length) {
    return { result: 'pass', note: rings.length + ' Windows update ring(s) and ' + (Array.isArray(featureProfiles) ? feat.length + ' feature update profile(s)' : 'feature update profiles not readable') + ' are configured in Intune, so Windows devices have a managed update schedule' };
  }
  if (!deviceCount) return { result: 'manual', note: 'Not assessed: no Windows update rings exist, and no devices are enrolled in Intune for them to apply to. Add update rings (Intune, Devices, Windows updates) before the first device is enrolled.' };
  return { result: 'review', note: 'No Windows update ring' + (Array.isArray(featureProfiles) ? ' or feature update profile' : ' exists (feature update profiles could not be read)') + ' exists in Intune, so Windows devices are updating on Microsoft defaults only. Add an update ring (Intune, Devices, Windows updates), or record how Windows updates are managed.' };
}
function enrolmentResult(enrolConfigs, autopilotProfiles, deviceCount) {
  if (!Array.isArray(enrolConfigs)) return { result: 'manual', note: 'Enrolment restrictions could not be read. Check Intune, Devices, Enrollment.' };
  /* Autopilot profiles are beta-only in Graph. autopilotProfiles is null when that read failed. */
  var autop = Array.isArray(autopilotProfiles) ? autopilotProfiles : [];
  var restrictions = enrolConfigs.filter(function (c) { return c && /PlatformRestriction/i.test(String(c['@odata.type'] || '')); });
  /* The built-in default has priority 0; any restriction a person added has a higher number. */
  var custom = restrictions.filter(function (c) { return Number(c.priority) > 0; });
  if (custom.length || autop.length) {
    return { result: 'pass', note: custom.length + ' custom enrolment restriction(s) and ' + (Array.isArray(autopilotProfiles) ? autop.length + ' Windows Autopilot profile(s)' : 'Autopilot profiles not readable') + ' are configured, so enrolment is controlled rather than left on defaults' };
  }
  if (!deviceCount) return { result: 'manual', note: 'Not assessed: only the default enrolment restrictions exist, and no devices are enrolled in Intune yet. Set restrictions (Intune, Devices, Enrollment) before enrolling devices.' };
  return { result: 'review', note: 'Only the default enrolment restrictions exist and there is no Autopilot profile, so any device type, including personal ones, can enrol. Add restrictions or an Autopilot profile (Intune, Devices, Enrollment), or record why defaults are acceptable.' };
}
async function runPostureChecks(g, gAll, settings) {
  const results = {}, notes = {};
  /* Facts kept with the scan so the next run can spot key changes that
     don't move a check's result (see keyChanges()). */
  const facts = {};
  function set(id, r, n) { results[id] = r; notes[id] = n || ''; }

  const maxGlobalAdmins = numSetting(settings, 'maxGlobalAdmins', 4);
  const maxGuests = numSetting(settings, 'maxGuests', 25);
  const maxPermanentPrivileged = numSetting(settings, 'maxPermanentPrivileged', 0);
  const deviceCompliancePassPct = numSetting(settings, 'deviceCompliancePassPct', 95);
  const deviceComplianceReviewPct = numSetting(settings, 'deviceComplianceReviewPct', 80);
  const riskyUsersReviewMax = numSetting(settings, 'riskyUsersReviewMax', 3);

  let policies = [];
  try { policies = (await g('/identity/conditionalAccess/policies')).value || []; }
  catch (e) { set('mfa-all', 'review', 'Could not read Conditional Access policies: ' + e.message); }
  const enabled = policies.filter(p => p.state === 'enabled');

  /* No ENFORCED policy (none at all, or only report-only or disabled ones,
     1.264.0): is Security defaults on? Unreadable stays null. */
  let securityDefaultsOn = null;
  if (!enabled.length && results['mfa-all'] === undefined) {
    try { securityDefaultsOn = (await g('/policies/identitySecurityDefaultsEnforcementPolicy')).isEnabled === true; } catch (eSd) { securityDefaultsOn = null; }
  }
  /* Licences (1.265.0): which service plans the tenant holds. Unreadable stays null. */
  let licencePlans = null;
  try { licencePlans = licencePlanSet((await g('/subscribedSkus')).value); } catch (eLic) { licencePlans = null; }
  const sdOver = securityDefaultsOverride(enabled.length, securityDefaultsOn, hasLicencePlan(licencePlans, ['AAD_PREMIUM', 'AAD_PREMIUM_P2']));
  if (sdOver) Object.keys(sdOver).forEach(id => set(id, sdOver[id].result, sdOver[id].note));

  if (!sdOver && (policies.length || results['mfa-all'] === undefined)) {
    const mfaPolicy = enabled.filter(p => {
      const grants = (p.grantControls && p.grantControls.builtInControls) || [];
      const users = (p.conditions && p.conditions.users && p.conditions.users.includeUsers) || [];
      const hasStrength = p.grantControls && p.grantControls.authenticationStrength;
      return (grants.indexOf('mfa') > -1 || hasStrength) && users.indexOf('All') > -1;
    }).sort((a, b) => caPolicyNarrowing(a).length - caPolicyNarrowing(b).length)[0];
    if (!mfaPolicy) {
      set('mfa-all', 'fail', 'No enabled CA policy requires MFA for all users');
    } else {
      const mfaCond = (mfaPolicy.conditions && mfaPolicy.conditions.users) || {};
      const exTotal = (mfaCond.excludeUsers || []).length + (mfaCond.excludeGroups || []).length + (mfaCond.excludeRoles || []).length;
      const narrow = caPolicyNarrowing(mfaPolicy);
      set('mfa-all', (exTotal > 0 || narrow.length) ? 'review' : 'pass',
        narrow.length ? 'A policy requires MFA for all users, but it covers only part of sign-ins: ' + narrow.join(', ') + '. Check the policy covers every app and sign-in' + (exTotal > 0 ? '; ' + exTotal + ' principal(s)/group(s)/role(s) are also excluded' : '')
          : exTotal > 0 ? 'MFA required for All users, but ' + exTotal + ' principal(s)/group(s)/role(s) excluded — verify break-glass only' : 'Tenant-wide MFA policy found with no exclusions');
    }

    const legacy = enabled.some(p => {
      const apps = (p.conditions && p.conditions.clientAppTypes) || [];
      const grants = (p.grantControls && p.grantControls.builtInControls) || [];
      const lgUsers = (p.conditions && p.conditions.users && p.conditions.users.includeUsers) || [];
      const lgApps = (p.conditions && p.conditions.applications && p.conditions.applications.includeApplications) || [];
      if (lgUsers.indexOf('All') === -1 || lgApps.indexOf('All') === -1) return false;
      return grants.indexOf('block') > -1 && (apps.indexOf('exchangeActiveSync') > -1 || apps.indexOf('other') > -1);
    });
    set('legacy', legacy ? 'pass' : 'fail', legacy ? 'Legacy authentication is blocked by CA policy' : 'No CA policy blocks legacy authentication');

    const priv = enabled.some(p => {
      const roles = (p.conditions && p.conditions.users && p.conditions.users.includeRoles) || [];
      const strength = p.grantControls && p.grantControls.authenticationStrength;
      const grants = (p.grantControls && p.grantControls.builtInControls) || [];
      return roles.length > 0 && (strength || grants.indexOf('mfa') > -1);
    });
    const privStrong = enabled.some(p => {
      const roles = (p.conditions && p.conditions.users && p.conditions.users.includeRoles) || [];
      const st = p.grantControls && p.grantControls.authenticationStrength;
      const resistant = st && (/0004$/.test(String(st.id || '')) || (Array.isArray(st.allowedCombinations) && st.allowedCombinations.length > 0 &&
        st.allowedCombinations.every(x => /fido2|windowsHelloForBusiness|x509CertificateMultiFactor/.test(x))));
      return roles.length > 0 && resistant;
    });
    set('mfa-priv', privStrong ? 'pass' : priv ? 'review' : 'fail',
      privStrong ? 'A phishing-resistant authentication-strength policy covers privileged roles' : priv ? 'Privileged roles require MFA, but Checkpoint could not confirm a phishing-resistant method (passkey, Windows Hello or certificate)' : 'No CA policy targets privileged directory roles');

    /* ca-device / ca-risk / ca-sif / ca-tou / ca-cas mine five more
       fields off the SAME `enabled` policy array above — nothing new on
       the wire, just fields nothing here was reading yet. Mirrors
       lib.js's caDeviceComplianceResult() / caRiskBasedResult() /
       caSignInFrequencyResult() / caTermsOfUseResult() /
       caCloudAppSecurityResult() exactly; change one, change the other.

       ca-risk has no capability gate here (unlike the interactive app's
       identityProtection probe, which shows 'manual' rather than a
       computed result on a tenant with no Entra ID P2). This Function
       does not do capability probing for ANY check — 'riskyusers' below
       has the identical gap already (a 403 lands in its catch as
       'review', not 'manual') — so an unlicensed tenant scoring 'fail'
       here instead of 'manual' is a pre-existing class of drift, not a
       new one introduced by this check. */
    const deviceGate = p => {
      const grants = (p.grantControls && p.grantControls.builtInControls) || [];
      return grants.indexOf('compliantDevice') > -1 || grants.indexOf('domainJoinedDevice') > -1;
    };
    const caDeviceAllApps = enabled.some(p => {
      const apps = (p.conditions && p.conditions.applications && p.conditions.applications.includeApplications) || [];
      return apps.indexOf('All') > -1 && deviceGate(p);
    });
    const caDeviceSomeApps = enabled.some(deviceGate);
    set('ca-device', caDeviceAllApps ? 'pass' : caDeviceSomeApps ? 'review' : 'fail',
      caDeviceAllApps ? 'A Conditional Access policy requires a compliant or hybrid-joined device for all cloud apps'
        : caDeviceSomeApps ? 'Device compliance is required by at least one Conditional Access policy, but not for all cloud apps'
        : 'No Conditional Access policy requires a compliant or hybrid-joined device for cloud app access');

    const signInRisk = enabled.some(p => {
      const levels = (p.conditions && p.conditions.signInRiskLevels) || [];
      const grants = (p.grantControls && p.grantControls.builtInControls) || [];
      return levels.length > 0 && (grants.indexOf('block') > -1 || grants.indexOf('mfa') > -1);
    });
    const userRisk = enabled.some(p => {
      const levels = (p.conditions && p.conditions.userRiskLevels) || [];
      const grants = (p.grantControls && p.grantControls.builtInControls) || [];
      return levels.length > 0 && (grants.indexOf('block') > -1 || grants.indexOf('passwordChange') > -1);
    });
    /* Risk conditions only work with Identity Protection (Entra ID P2).
       Without it the browser scan says Manual; so does this (1.248.0). */
    let identityProtection = true;
    try { await g('/identityProtection/riskyUsers?$top=1'); } catch (e) { if (notAvailable(e)) identityProtection = false; }
    if (!identityProtection) {
      set('ca-risk', 'manual', 'Risk-based Conditional Access needs Microsoft Entra ID P2 (Identity Protection), which this tenant or identity cannot read.');
    } else {
    set('ca-risk', (signInRisk && userRisk) ? 'pass' : (signInRisk || userRisk) ? 'review' : 'fail',
      (signInRisk && userRisk) ? 'Conditional Access enforces both sign-in-risk and user-risk based access controls'
        : (signInRisk || userRisk) ? (signInRisk ? 'Sign-in-risk' : 'User-risk') + ' is enforced by Conditional Access, but not both'
        : 'No Conditional Access policy enforces sign-in-risk or user-risk based access controls');
    }

    const caSif = enabled.some(p => {
      const roles = (p.conditions && p.conditions.users && p.conditions.users.includeRoles) || [];
      const sif = p.sessionControls && p.sessionControls.signInFrequency;
      return roles.length > 0 && !!(sif && sif.isEnabled);
    });
    set('ca-sif', caSif ? 'pass' : 'fail',
      caSif ? 'A Conditional Access policy enforces periodic re-authentication (sign-in frequency) for privileged directory roles'
        : 'No Conditional Access policy enforces sign-in frequency for privileged directory roles — a stolen or persisted admin session can remain valid indefinitely');

    const caTou = enabled.some(p => ((p.grantControls && p.grantControls.termsOfUse) || []).length > 0);
    set('ca-tou', caTou ? 'pass' : 'review',
      caTou ? 'A Conditional Access policy requires Terms of Use acceptance at sign-in'
        : 'No Conditional Access policy requires Terms of Use acceptance — confirm acceptable-use acknowledgment is captured another way (e.g. HR onboarding, a signed policy register)');

    const caCas = enabled.some(p => !!(p.sessionControls && p.sessionControls.cloudAppSecurity && p.sessionControls.cloudAppSecurity.isEnabled));
    set('ca-cas', caCas ? 'pass' : 'review',
      caCas ? 'A Conditional Access policy applies Defender for Cloud Apps session control, governing cloud app usage'
        : 'No Conditional Access policy applies Defender for Cloud Apps session control — confirm cloud service adoption is governed another way (e.g. a supplier-review gate, or Defender for Cloud Apps discovery run separately)');
    const caInsider = caInsiderRiskResult(policies, hasLicencePlan(licencePlans, ['INSIDER_RISK_MANAGEMENT', 'INSIDER_RISK']));
    set('ca-insider', caInsider.result, caInsider.note);
    const caLoc = caLocationResult(policies);
    set('ca-location', caLoc.result, caLoc.note);
    const sdAdvice = securityDefaultsAdvice(enabled.length, securityDefaultsOn);
    if (sdAdvice) { set('mfa-all', results['mfa-all'], notes['mfa-all'] + sdAdvice); set('legacy', results['legacy'], notes['legacy'] + sdAdvice); }
  }

  /* 1.279.0: cross-tenant access policy (Policy.Read.All). */
  try { const xt = crossTenantPolicyResult(await g('/policies/crossTenantAccessPolicy/default')); set('xtenant-policy', xt.result, xt.note); }
  catch (e) { set('xtenant-policy', 'manual', 'Could not read the cross-tenant access policy: ' + e.message); }

  /* 1.280.0: admin consent workflow (Policy.Read.All) and technical/security contacts (Directory.Read.All). */
  try { const cf = adminConsentFlowResult(await g('/policies/adminConsentRequestPolicy')); set('admin-consent-flow', cf.result, cf.note); }
  catch (e) { set('admin-consent-flow', 'manual', 'Could not read the admin consent request settings: ' + e.message); }
  try { const sc = securityContactsResult(await g('/organization?$select=technicalNotificationMails,securityComplianceNotificationMails,verifiedDomains').then(r => (r.value || [])[0])); set('security-contacts', sc.result, sc.note); }
  catch (e) { set('security-contacts', 'manual', 'Could not read the organisation contact details: ' + e.message); }

  /* 1.265.0 batch A: tenant sign-in and guest settings (Policy.Read.All). */
  try { const am = authMethodsResult(await g('/policies/authenticationMethodsPolicy')); set('auth-methods', am.result, am.note); }
  catch (e) { set('auth-methods', 'manual', 'Could not read the sign-in methods policy: ' + e.message); }
  try {
    const authz = await g('/policies/authorizationPolicy');
    const uc = userConsentResult(authz); set('user-consent', uc.result, uc.note);
    const ac = appCreationResult(authz); set('app-creation', ac.result, ac.note);
    const ec = externalCollabResult(authz); set('external-collab', ec.result, ec.note);
  } catch (e) {
    set('user-consent', 'manual', 'Could not read the tenant authorization policy: ' + e.message);
    set('app-creation', 'manual', 'Could not read the tenant authorization policy: ' + e.message);
    set('external-collab', 'manual', 'Could not read the tenant authorization policy: ' + e.message);
  }

  try {
    const role = await g("/directoryRoles(roleTemplateId='62e90394-69f5-4237-9190-012177145e10')/members?$select=id,userPrincipalName");
    const n = (role.value || []).length;
    facts.globalAdmins = (role.value || []).map(m => m.userPrincipalName || m.id).filter(Boolean).sort();
    set('admins', n <= maxGlobalAdmins ? 'pass' : n <= maxGlobalAdmins * 2 ? 'review' : 'fail',
      n + ' Global Administrator' + (n === 1 ? '' : 's') + ' (target ≤' + maxGlobalAdmins + ' — Microsoft recommends 2–4 emergency-access/Global Admin accounts)');
  } catch (e) { set('admins', 'review', 'Could not read directory roles: ' + e.message); }

  try {
    const PIM_PASS = maxPermanentPrivileged, PIM_REVIEW = maxPermanentPrivileged + 3;
    let permInstances = await gAll('/roleManagement/directory/roleAssignmentScheduleInstances?$select=id,assignmentType,roleDefinitionId');
    let eligInstances = await gAll('/roleManagement/directory/roleEligibilityScheduleInstances?$select=id,roleDefinitionId');
    try {
      const privRoleIds = {};
      (await gAll('https://graph.microsoft.com/beta/roleManagement/directory/roleDefinitions?$select=id,isPrivileged')).forEach(d => { if (d && d.isPrivileged === true) privRoleIds[d.id] = true; });
      if (Object.keys(privRoleIds).length) {
        permInstances = permInstances.filter(i => privRoleIds[i.roleDefinitionId]);
        eligInstances = eligInstances.filter(i => privRoleIds[i.roleDefinitionId]);
      }
    } catch (ePr) { /* unreadable role list: all roles, as before */ }
    const permanentCount = permInstances.filter(i => i.assignmentType === 'Assigned').length;
    const eligibleCount = eligInstances.length;
    const total = permanentCount + eligibleCount;
    if (total === 0) set('pim', 'review', 'No privileged role assignments found — could not determine PIM usage');
    else set('pim', permanentCount <= PIM_PASS ? 'pass' : permanentCount <= PIM_REVIEW ? 'review' : 'fail',
      eligibleCount + ' of ' + total + ' privileged assignment(s) are eligible (PIM); ' + permanentCount + ' remain permanent (target ≤' + maxPermanentPrivileged + ' permanent)');
  } catch (e) { set('pim', notAvailable(e) ? 'manual' : 'review', (notAvailable(e) ? 'PIM is not available to this identity (needs Entra ID P2 and RoleManagement.Read.Directory): ' : 'Could not read PIM: ') + e.message); }

  /* leaver (A.5.11/A.5.18/A.6.5) and sod (A.5.3) share one Graph read —
     every user plus, per activated directory role, that role's members —
     exactly the shape graph.js's leaver-hygiene block already proved out
     interactively. No new scope: User.Read.All and
     RoleManagement.Read.Directory are both already granted above (for
     guests/admins/pim). A role whose members can't be read is skipped,
     never invented — a partial privileged set can only under-report,
     never manufacture a finding. Mirrors lib.js's leaverHygieneResult()
     and segregationOfDutiesResult() exactly. */
  try {
    const allUsers = await gAll('/users?$select=id,displayName,userPrincipalName,accountEnabled,userType,assignedLicenses&$top=999');
    const privilegedIds = {};
    const roleMembersByUser = {};
    let roleReadError = '';
    try {
      const roles = await gAll('/directoryRoles?$select=id,displayName');
      for (const role of roles) {
        try {
          const mem = await gAll('/directoryRoles/' + role.id + '/members?$select=id,displayName,userPrincipalName');
          for (const m of mem) {
            if (!m.id) continue;
            privilegedIds[m.id] = true;
            const entry = roleMembersByUser[m.id] || (roleMembersByUser[m.id] = { name: m.displayName || m.userPrincipalName || m.id, roles: [] });
            entry.roles.push(role.displayName);
          }
        } catch (e) { roleReadError = roleReadError || e.message; /* skip this one role — see comment above */ }
      }
    } catch (e) { roleReadError = e.message; /* no role data at all: the leaver check's licence half still stands, sod goes 'manual' below */ }

    const members = allUsers.filter(u => u && u.userType !== 'Guest');
    const disabled = members.filter(u => u.accountEnabled === false);
    if (!disabled.length) {
      set('leaver', 'manual', 'Not assessed: there are no disabled member accounts to inspect, so this shows nothing about how leavers are handled. Confirm your leaver process (and that departed staff accounts were disabled) yourself.');
    } else {
      const stillPrivileged = disabled.filter(u => u.id && privilegedIds[u.id]);
      const stillLicensed = disabled.filter(u => Array.isArray(u.assignedLicenses) && u.assignedLicenses.length > 0);
      set('leaver', stillPrivileged.length ? 'fail' : (stillLicensed.length ? 'review' : 'pass'),
        disabled.length + ' disabled account(s)' +
          (stillPrivileged.length ? '; ' + stillPrivileged.length + ' STILL HOLD a privileged directory role' : '') +
          (stillLicensed.length ? '; ' + stillLicensed.length + ' still hold a paid licence — confirm each is a deliberate retention rather than an unfinished offboarding' : '') +
          (!stillPrivileged.length && !stillLicensed.length ? ', none retaining licences or privileged roles' : ''));
    }

    if (!Object.keys(roleMembersByUser).length) {
      set('sod', 'manual', 'Could not read directory role membership — see the leaver check above for the same underlying read.' + (roleReadError ? ' First error: ' + roleReadError : ''));
    } else {
      const PRA = 'Privileged Role Administrator';
      const offenders = [];
      Object.keys(roleMembersByUser).forEach(id => {
        const u = roleMembersByUser[id];
        if (u.roles.indexOf(PRA) === -1) return;
        const others = u.roles.filter(r => r !== PRA);
        if (others.length) offenders.push({ name: u.name || id, roles: others });
      });
      if (!offenders.length) {
        set('sod', 'pass', 'No Privileged Role Administrator also holds another directory role.');
      } else {
        const shown = offenders.slice(0, 5).map(o => o.name + ' (also: ' + o.roles.join(', ') + ')').join('; ');
        set('sod', 'fail', offenders.length + ' Privileged Role Administrator' + (offenders.length === 1 ? '' : 's') +
          ' also hold another directory role — self-escalating, since Privileged Role Administrator can grant itself any other role: ' + shown +
          (offenders.length > 5 ? ', +' + (offenders.length - 5) + ' more' : ''));
      }
    }
  } catch (e) {
    set('leaver', 'review', 'Could not read directory accounts: ' + e.message);
    set('sod', 'review', 'Could not read directory accounts: ' + e.message);
  }

  try {
    const guests = await gAll("/users?$filter=userType eq 'Guest'&$select=id&$top=999");
    const gn = guests.length;
    set('guests', gn <= maxGuests ? 'pass' : gn <= maxGuests * 3 ? 'review' : 'fail', gn + ' guest user' + (gn === 1 ? '' : 's') + ' in the directory (target ≤' + maxGuests + ')');
  } catch (e) { set('guests', 'review', 'Could not read guest users: ' + e.message); }

  try {
    const risky = await gAll("/identityProtection/riskyUsers?$filter=riskState eq 'atRisk'&$select=id");
    const compromised = await gAll("/identityProtection/riskyUsers?$filter=riskState eq 'confirmedCompromised'&$select=id");
    const rn = risky.length + compromised.length;
    set('riskyusers', compromised.length ? 'fail' : rn === 0 ? 'pass' : rn <= riskyUsersReviewMax ? 'review' : 'fail', rn + ' risky user(s) currently flagged and unresolved (review threshold: ' + riskyUsersReviewMax + ')' + (compromised.length ? '. ' + compromised.length + ' confirmed compromised: reset the password and revoke sessions now' : ''));
  } catch (e) { set('riskyusers', notAvailable(e) ? 'manual' : 'review', (notAvailable(e) ? 'Identity Protection is not available (needs Entra ID P2): ' : 'Could not read risky users: ') + e.message); }

  let fleetEmpty = false;
  let cfgsForUpdates = null;
  try {
    /* lastSyncDateTime, isEncrypted and jailBroken are added to the
       existing $select rather than fetched separately — same call, same
       permission, three more fields, powering device-checkin,
       device-encryption and device-jailbroken below. deviceName and
       operatingSystem come along because the latter two need to name
       the offending devices and to tell a phone from a laptop. Mirrors
       graph.js exactly. */
    const devs = await gAll('/deviceManagement/managedDevices?$select=deviceName,operatingSystem,complianceState,lastSyncDateTime,isEncrypted,jailBroken&$top=999');
    if (!devs.length) {
      fleetEmpty = true;
      set('device', 'manual', 'No Intune-managed devices found. Not assessed: there is nothing to measure until devices are enrolled.');
      set('device-checkin', 'manual', 'No Intune-managed devices found. Not assessed: there is nothing to measure until devices are enrolled.');
      set('device-encryption', 'manual', 'No Intune-managed devices found');
      set('device-jailbroken', 'manual', 'No Intune-managed devices found');
    } else {
      const ok = devs.filter(d => d.complianceState === 'compliant').length;
      const pct = Math.round(ok / devs.length * 100);
      set('device', pct >= deviceCompliancePassPct ? 'pass' : pct >= deviceComplianceReviewPct ? 'review' : 'fail', pct + '% of ' + devs.length + ' devices compliant');

      /* device-checkin — mirrors lib.js's deviceCheckinResult() exactly:
         proportional, not absolute (a fifth of the fleet silently
         unmanaged is the finding, one stale laptop isn't). */
      const staleDays = numSetting(settings, 'deviceStaleDays', 30);
      const staleLimitMs = staleDays * 86400000;
      const nowMs = Date.now();
      const neverCheckedIn = devs.filter(d => !d.lastSyncDateTime).length;
      const stale = devs.filter(d => {
        if (!d.lastSyncDateTime) return true;
        const t = Date.parse(d.lastSyncDateTime);
        return !isNaN(t) && (nowMs - t) > staleLimitMs;
      }).length;
      const stalePct = stale / devs.length;
      set('device-checkin', stalePct === 0 ? 'pass' : (stalePct <= 0.1 ? 'review' : 'fail'),
        stale || neverCheckedIn
          ? stale + ' of ' + devs.length + ' device(s) have not checked in for over ' + staleDays + ' days' +
            (neverCheckedIn ? ' (' + neverCheckedIn + ' never have)' : '') + ' — their compliance state is stale evidence'
          : 'All ' + devs.length + ' managed device(s) checked in within ' + staleDays + ' days');

      /* device-encryption — mirrors lib.js's deviceEncryptionResult().
         Devices that do not report isEncrypted are excluded from the
         denominator rather than scored as unencrypted: the field is not
         populated for every platform and management mode, and inventing
         a failure from a field we could not read is how a posture score
         loses its credibility. Nothing reporting it at all is 'manual'. */
      const encPass = numSetting(settings, 'deviceEncryptionPassPct', 100);
      const encReview = numSetting(settings, 'deviceEncryptionReviewPct', 95);
      const encKnown = devs.filter(d => typeof d.isEncrypted === 'boolean');
      const encUnknown = devs.length - encKnown.length;
      if (!encKnown.length) {
        set('device-encryption', 'manual', 'No managed device reports an encryption state — "not visible" rather than "not encrypted".');
      } else {
        const bare = encKnown.filter(d => d.isEncrypted === false);
        const encPct = Math.round((encKnown.length - bare.length) / encKnown.length * 100);
        const bareNames = bare.map(d => d.deviceName).filter(Boolean).sort();
        set('device-encryption', encPct >= encPass ? 'pass' : (encPct >= encReview ? 'review' : 'fail'),
          encPct + '% of ' + encKnown.length + ' device(s) reporting encryption state are encrypted (target ≥' + encPass + '%, review ≥' + encReview + '%)' +
          (bare.length ? ' — ' + bare.length + ' UNENCRYPTED' + (bareNames.length <= 5 ? ': ' + bareNames.join(', ') : '') : '') +
          (encUnknown ? '. ' + encUnknown + ' further device(s) do not report the field and are excluded rather than counted against you.' : ''));
      }

      /* device-jailbroken — mirrors lib.js's jailbrokenDeviceResult().
         iOS/Android only, and 'manual' for a fleet with no mobile
         devices: a permanently green check for a question that does not
         apply misleads as much as a red one. Graph reports jailBroken as
         a STRING ("True"/"False"/"Unknown"), so the parse is explicit —
         a truthiness test would score every device as jailbroken. */
      const mobile = devs.filter(d => /^(ios|ipados|android)$/i.test(String(d.operatingSystem || '').trim()));
      const jbYes = mobile.filter(d => /^true$/i.test(String(d.jailBroken || '').trim()));
      const jbNo = mobile.filter(d => /^false$/i.test(String(d.jailBroken || '').trim()));
      const jbKnown = jbYes.length + jbNo.length;
      if (!mobile.length) {
        set('device-jailbroken', 'manual', 'No iOS or Android devices are enrolled, so there is no jailbreak/root exposure to measure here.');
      } else if (!jbKnown) {
        set('device-jailbroken', 'manual', mobile.length + ' mobile device(s) enrolled but none report a jailbreak/root state — not visible rather than clean.');
      } else {
        const jbNames = jbYes.map(d => d.deviceName).filter(Boolean).sort();
        set('device-jailbroken', jbYes.length ? 'fail' : 'pass',
          jbYes.length
            ? jbYes.length + ' of ' + mobile.length + ' mobile device(s) report as JAILBROKEN/ROOTED' +
              (jbNames.length <= 5 ? ': ' + jbNames.join(', ') : '') +
              ' — the compliance state these devices report cannot be trusted, because the controls asserting it can be defeated locally.'
            : 'None of ' + jbKnown + ' mobile device(s) reporting a jailbreak/root state are compromised' +
              (mobile.length - jbKnown ? ' (' + (mobile.length - jbKnown) + ' further device(s) do not report it)' : ''));
      }
    }
  } catch (e) {
    const devState = notAvailable(e) ? 'manual' : 'review';
    const devNote = (notAvailable(e) ? 'Intune is not available to this tenant: ' : 'Could not read Intune devices: ') + e.message;
    set('device', devState, devNote);
    set('device-checkin', devState, devNote);
    set('device-encryption', devState, devNote);
    set('device-jailbroken', devState, devNote);
  }

  try {
    const pols = await g('/deviceManagement/deviceCompliancePolicies?$select=id&$top=1');
    const n = (pols.value || []).length;
    set('compliance-policy', n > 0 ? 'pass' : fleetEmpty ? 'manual' : 'fail', n > 0 ? n + ' compliance polic' + (n === 1 ? 'y' : 'ies') + ' configured (showing first page)' : fleetEmpty ? 'No Intune device compliance policies found, and no devices are enrolled yet, so nothing is assessed. Set the policies up before the first device is enrolled.' : 'No Intune device compliance policies found');
  } catch (e) { set('compliance-policy', notAvailable(e) ? 'manual' : 'review', (notAvailable(e) ? 'Intune is not available to this tenant: ' : 'Could not read Intune compliance policies: ') + e.message); }

  try {
    /* device-config can pass or stay MANUAL, never fail on an empty
       result — Graph v1.0 cannot read Settings Catalog policies, so a
       tenant configured entirely through the newer Settings Catalog
       would return zero classic profiles here and does not deserve a
       false finding for it. Mirrors graph.js exactly. */
    const cfgs = await g('/deviceManagement/deviceConfigurations?$select=id,displayName&$top=50');
    const cfgCount = (cfgs.value || []).length;
    /* 1.278.0: Settings Catalog policies are beta-only. If that read fails, behave as before. */
    let catCount = null;
    try { catCount = (await gAll('https://graph.microsoft.com/beta/deviceManagement/configurationPolicies?$select=id,name&$top=100')).length; } catch (eCat) { catCount = null; }
    cfgsForUpdates = cfgs.value || [];
    set('device-config', (cfgCount + (catCount || 0)) > 0 ? 'pass' : 'manual',
      (cfgCount + (catCount || 0)) > 0
        ? cfgCount + ' classic device configuration profile(s)' + (catCount === null ? '' : ' and ' + catCount + ' Settings Catalog polic' + (catCount === 1 ? 'y' : 'ies')) + ' deployed (showing first page)'
        : 'No classic device configuration profiles' + (catCount === 0 ? ' and no Settings Catalog policies were found' : ' found, and Settings Catalog policies could not be read') + '. This is "not visible" rather than "not configured" — record how devices are configured if it is done that way.');
  } catch (e) { set('device-config', notAvailable(e) ? 'manual' : 'review', (notAvailable(e) ? 'Intune is not available to this tenant: ' : 'Could not read Intune device configuration profiles: ') + e.message); }

  try {
    const grants = await gAll('/oauth2PermissionGrants?$select=clientId,resourceId,scope,consentType&$top=999');
    const highPriv = ['Directory.ReadWrite.All', 'Mail.ReadWrite', 'Mail.Send', 'Files.ReadWrite.All', 'Sites.FullControl.All', 'User.ReadWrite.All'];
    const isHighPriv = g2 => (g2.scope || '').split(' ').some(s => highPriv.indexOf(s) > -1);
    /* 1.276.0: apps owned by Microsoft itself are not third-party risk (mirrors graph.js). */
    const MS_TENANTS = ['f8cdef31-a31e-4b4a-93e4-5f571e91255a', '72f988bf-86f1-41af-91ab-2d7cd011db47'];
    /* Mirrors graph.js: exact Microsoft app IDs whose owner tenant is not a documented Microsoft one. */
    const MS_APP_IDS = ['de8bc8b5-d9f9-48b1-a8ad-b748da725064'];
    const msClientIds = {};
    /* 1.278.0: the Checkpoint sign-in app's own ID, set by CHECKPOINT_APP_CLIENT_ID. Without it nothing is set aside. */
    const ownAppId = String(process.env.CHECKPOINT_APP_CLIENT_ID || '').toLowerCase();
    const ownClientIds = {};
    const riskyClientIds = grants.filter(isHighPriv).map(g2 => g2.clientId).filter((id, i, arr) => id && arr.indexOf(id) === i);
    for (const cid of riskyClientIds) {
      try {
        const sp = await g('/servicePrincipals/' + cid + '?$select=id,appId,appOwnerOrganizationId');
        if (MS_TENANTS.indexOf(String(sp && sp.appOwnerOrganizationId).toLowerCase()) !== -1 || MS_APP_IDS.indexOf(String(sp && sp.appId).toLowerCase()) !== -1) msClientIds[cid] = true;
        if (sp && sp.appId && ownAppId && String(sp.appId).toLowerCase() === ownAppId) ownClientIds[cid] = true;
      } catch (eSp) { /* unresolved: counted, never guessed */ }
    }
    const ownSummary = ownAppGrantSummary(grants.filter(isHighPriv), ownClientIds);
    const thirdParty = grants.filter(g2 => !msClientIds[g2.clientId] && ownSummary.admin.indexOf(g2) === -1);
    const msCount = grants.filter(g2 => isHighPriv(g2) && msClientIds[g2.clientId]).length;
    const riskyCount = thirdParty.filter(isHighPriv).length;
    set('riskyapps', riskyCount === 0 ? 'pass' : riskyCount <= 3 ? 'review' : 'fail', riskyCount + ' app grant(s) with a high-privilege scope (of ' + grants.length + ' total grants)' + (msCount ? ' (' + msCount + ' more high-privilege grant(s) belong to Microsoft\'s own apps and are not counted)' : '') + ownSummary.note);

    /* oauth-consent mines the SAME grants array for consentType. Mirrors lib.js's oauthConsentRiskResult(). */
    const userConsented = thirdParty.filter(g2 => isHighPriv(g2) && g2.consentType === 'Principal').length;
    const adminConsented = thirdParty.filter(g2 => isHighPriv(g2) && g2.consentType === 'AllPrincipals').length;
    set('oauth-consent', userConsented === 0 ? 'pass' : userConsented === 1 ? 'review' : 'fail',
      userConsented + ' high-privilege OAuth grant(s) consented to directly by an end user, with no admin review' +
        (adminConsented ? ' (' + adminConsented + ' other high-privilege grant(s) were admin-consented)' : ''));
  } catch (e) {
    set('riskyapps', 'review', 'Could not read OAuth app grants: ' + e.message);
    set('oauth-consent', 'review', 'Could not read OAuth app grants: ' + e.message);
  }

  try {
    const reviews = await gAll('/identityGovernance/accessReviews/definitions?$select=id,displayName,status&$top=100');
    const arRan = reviews.filter(r => r && /^(InProgress|Completed|Completing)$/i.test(r.status || '')).length;
    set('access-review', arRan ? 'pass' : (reviews.length ? 'review' : 'fail'),
      arRan ? arRan + ' of ' + reviews.length + ' access review definition(s) running or completed'
        : reviews.length ? reviews.length + ' access review definition(s) set up, but none has started or completed a review yet'
        : 'No Entra Access Reviews configured — access rights are not being reviewed at a planned interval');
  } catch (e) { set('access-review', notAvailable(e) ? 'manual' : 'review', (notAvailable(e) ? 'Access Reviews are not available (needs Entra ID P2 or Governance): ' : 'Could not read Access Reviews: ') + e.message); }

  let ss = null;
  let ssMax = {};
  try { const scores = await g('/security/secureScores?$top=1'); ss = (scores.value || [])[0] || null; try { ssMax = secureScoreMaxByName(await gAll('/security/secureScoreControlProfiles')); } catch (eP) { ssMax = {}; } } catch (e) { /* handled below */ }
  const ssMap = {
    patch: { exact: ['SecurityUpdates'], contains: ['TVM'] },
    macro: { exact: ['OfficeMacros', 'BlockMacros'], contains: ['macro'] },
    logging: { exact: ['AuditLog', 'UnifiedAuditLog'], contains: [] },
    wdac: { exact: ['ApplicationControl'], contains: ['WDAC', 'ASRRules'] },
    alerts: { exact: ['SafeAttachments', 'SafeLinks', 'AntiPhishingPolicy'], contains: ['ThreatProtection'] },
    /* No verified exact controlName identifiers for these two — see
       graph.js's ssMap comment (this Function mirrors it verbatim). */
    dlp: { exact: [], contains: ['dlp', 'data loss prevention', 'sensitivity label', 'information protection'] },
    encryption: { exact: [], contains: ['encrypt', 'rights management', 'irm', 'byok'] }
  };
  function fromSecureScore(id, manualNote) {
    if (!ss || !ss.controlScores) { set(id, 'manual', manualNote); return; }
    const m = ssMap[id] || { exact: [], contains: [] };
    const exactHits = ss.controlScores.filter(c => m.exact.some(k => (c.controlName || '').toLowerCase() === k.toLowerCase()));
    const hits = exactHits.length ? exactHits : ss.controlScores.filter(c => {
      const name = (c.controlName || '') + ' ' + (c.controlCategory || '');
      return m.contains.some(k => name.toLowerCase().indexOf(k.toLowerCase()) > -1);
    });
    if (!hits.length) { set(id, 'manual', manualNote); return; }
    const pct = secureScoreHitsPct(hits, ssMax);
    if (pct === null) { set(id, 'manual', manualNote + ' (Microsoft did not give the maximum points for the matching Secure Score control)'); return; }
    const matchKind = exactHits.length ? 'exact controlName' : 'best-effort substring';
    set(id, pct >= 85 && exactHits.length ? 'pass' : (pct >= 45 || !exactHits.length) ? 'review' : 'fail', (exactHits.length ? '' : 'Needs a check by hand: Secure Score control found by name only, so it cannot clear this check on its own. ') + Math.round(pct) + '% on ' + hits.length + ' related Secure Score control' + (hits.length > 1 ? 's' : '') + ' (' + matchKind + ' match — verify in portal)');
  }
  /* 1.276.0: the browser scan answers these from Defender data. The monitor used to guess from
     Secure Score instead, so the same tenant got two different answers and a false drift alert.
     Leave them unmeasured here. */
  function browserOnly(id, manualNote) {
    set(id, 'manual', manualNote + '. The signed-in scan checks this from Defender data; the scheduled monitor does not read it.');
  }
  browserOnly('patch', 'Verify patch currency in Intune / Defender TVM');
  browserOnly('macro', 'Verify Office macro hardening policy');
  fromSecureScore('logging', 'Verify unified audit logging in Purview');
  browserOnly('wdac', 'Verify application control (WDAC / App Control for Business)');
  browserOnly('alerts', 'Verify Defender/Purview threat protection policies and alert triage cadence');
  fromSecureScore('dlp', 'Verify Data Loss Prevention policy coverage in Microsoft Purview');
  browserOnly('encryption', 'Verify encryption of sensitive content (Purview Message Encryption / sensitivity-label encryption)');

  /* --- xdr-incidents (Defender XDR incident triage) — needs the
     SecurityIncident.Read.All application permission, added specifically
     for this check; see README.md. Mirrors graph.js/lib.js's
     incidentTriageResult() exactly: deliberately reads only 'active'
     incidents (a resolved one is evidence the process works; a
     redirected one has been merged into another and would double-count),
     and never invents an overdue finding from an unparseable
     createdDateTime. No capability probe here (this Function doesn't do
     capability probing for any check) — a tenant with no Defender XDR
     plan gets a 403 caught below as 'review', not the interactive app's
     'manual'; same pre-existing class of drift as riskyusers/ca-risk
     above, not new. */
  try {
    const incidentTriageDays = numSetting(settings, 'incidentTriageDays', 5);
    const incidents = await gAll("/security/incidents?$filter=status eq 'active' or status eq 'inProgress'&$select=id,severity,status,createdDateTime,assignedTo,classification&$top=50");
    const active = incidents.filter(i => i && (i.status === 'active' || i.status === 'inProgress'));
    const highOpen = active.filter(i => i.severity === 'high');
    const overdueMs = incidentTriageDays * 86400000;
    const nowMs = Date.now();
    const overdue = highOpen.filter(i => {
      if (i.status === 'inProgress') return false;
      const created = Date.parse(i.createdDateTime || '');
      return !isNaN(created) && (nowMs - created) > overdueMs;
    });
    const unassigned = highOpen.filter(i => !i.assignedTo);
    const quietNoDevices = active.length === 0 && fleetEmpty;
    set('xdr-incidents', quietNoDevices && !overdue.length ? 'manual' : overdue.length ? 'fail' : (unassigned.length ? 'review' : 'pass'),
      active.length === 0
        ? 'No active incidents in the Defender XDR queue' + (quietNoDevices ? ', so nothing can be assessed: no devices are enrolled in Intune for Defender to watch, and an empty queue proves little. Confirm Defender is switched on and covering your devices.' : '')
        : active.length + ' active incident(s), ' + highOpen.length + ' high severity' +
          (overdue.length ? '; ' + overdue.length + ' open beyond the ' + incidentTriageDays + '-day triage window' : '') +
          (unassigned.length ? '; ' + unassigned.length + ' high-severity unassigned' : ''));
  } catch (e) { set('xdr-incidents', notAvailable(e) ? 'manual' : 'review', (notAvailable(e) ? 'Defender XDR incidents are not available (needs a Defender XDR plan): ' : 'Defender XDR incidents not readable: ') + e.message); }

  /* --- mdi-health (1.270.0): Defender for Identity sensors and their open health
     issues. Needs SecurityIdentitiesHealth.Read.All. Plain requests: no query options. */
  try {
    const sensors = await gAll('/security/identities/sensors');
    const issues = sensors.length ? await gAll('/security/identities/healthIssues') : [];
    const mh = mdiHealthResult(sensors, issues);
    set('mdi-health', mh.result, mh.note);
  } catch (e) { set('mdi-health', 'manual', (notAvailable(e) ? 'Defender for Identity is not available (needs a Defender for Identity plan and the SecurityIdentitiesHealth.Read.All permission): ' : 'Defender for Identity health not readable: ') + e.message); }

  /* --- Windows update rings, feature updates, enrolment restrictions and Autopilot (1.278.0). Mirrors graph.js. */
  try {
    let fuProfiles = null;
    try { fuProfiles = await gAll('https://graph.microsoft.com/beta/deviceManagement/windowsFeatureUpdateProfiles?$select=id,displayName'); } catch (eFu) { fuProfiles = null; }
    const urr = updateRingsResult(cfgsForUpdates, fuProfiles, fleetEmpty ? 0 : 1);
    set('update-rings', urr.result, urr.note);
  } catch (e) { set('update-rings', 'manual', (notAvailable(e) ? 'Windows update settings are not available (needs Intune): ' : 'Windows update settings not readable: ') + e.message); }
  try {
    const enrolCfgs = await gAll('/deviceManagement/deviceEnrollmentConfigurations');
    let apProfiles = null;
    try { apProfiles = await gAll('https://graph.microsoft.com/beta/deviceManagement/windowsAutopilotDeploymentProfiles'); } catch (eAp) { apProfiles = null; }
    const enr = enrolmentResult(enrolCfgs, apProfiles, fleetEmpty ? 0 : 1);
    set('enrol-restrict', enr.result, enr.note);
  } catch (e) { set('enrol-restrict', 'manual', (notAvailable(e) ? 'Enrolment restrictions are not available (needs Intune and the DeviceManagementServiceConfig.Read.All permission): ' : 'Enrolment restrictions not readable: ') + e.message); }

  /* --- PIM role settings (1.278.0). Mirrors graph.js. */
  try {
    const pimAssign = await gAll("/policies/roleManagementPolicyAssignments?$filter=scopeId eq '/' and scopeType eq 'DirectoryRole'&$expand=policy($expand=rules)");
    const pp = pimPolicyResult(pimAssign);
    set('pim-policy', pp.result, pp.note);
  } catch (e) { set('pim-policy', 'manual', (notAvailable(e) ? 'PIM role settings are not available (needs the RoleManagementPolicy.Read.Directory permission): ' : 'PIM role settings not readable: ') + e.message); }

  /* --- app-protection and risky-sp (1.271.0). Plain requests: no query options.
     Needs DeviceManagementApps.Read.All and IdentityRiskyServicePrincipal.Read.All. */
  try {
    const ios = await gAll('/deviceAppManagement/iosManagedAppProtections');
    const android = await gAll('/deviceAppManagement/androidManagedAppProtections');
    const ap = appProtectionResult(ios, android);
    set('app-protection', ap.result, ap.note);
  } catch (e) { set('app-protection', 'manual', (notAvailable(e) ? 'App protection policies are not available (needs Intune and the DeviceManagementApps.Read.All permission): ' : 'App protection policies not readable: ') + e.message); }
  try {
    const rsp = riskyServicePrincipalResult(await gAll('/identityProtection/riskyServicePrincipals'));
    set('risky-sp', rsp.result, rsp.note);
  } catch (e) { set('risky-sp', 'manual', (notAvailable(e) ? 'Risky service principals are not available (needs Entra ID P2 and the IdentityRiskyServicePrincipal.Read.All permission): ' : 'Risky service principals not readable: ') + e.message); }

  /* --- ediscovery (1.272.0): Purview eDiscovery cases. Needs eDiscovery.Read.All. Plain request. */
  try {
    const ed = ediscoveryResult(await gAll('/security/cases/ediscoveryCases'), Date.now());
    set('ediscovery', ed.result, ed.note);
  } catch (e) { set('ediscovery', 'manual', (notAvailable(e) ? 'eDiscovery is not available (needs Microsoft Purview eDiscovery and the eDiscovery.Read.All permission): ' : 'eDiscovery cases not readable: ') + e.message); }

  /* --- Entra audit logs: legacy-auth-observed + priv-role-changes ----
     Both need the AuditLog.Read.All application permission, added
     specifically for these two; see README.md. Mirrors graph.js's two
     checks and lib.js's legacyAuthObservedResult() /
     privRoleChangeResult() exactly — test/posture-monitor-parity.test.mjs
     feeds both sides identical fixtures and asserts they agree.

     These are the first checks in this Function that read what the
     tenant DID rather than how it is CONFIGURED, and that is worth the
     new permission precisely here: a legacy sign-in succeeding
     overnight is exactly the kind of thing the unattended monitor
     should email about, and it is invisible to every configuration
     check in this file.

     Unlike every other check here, a 401/403 sets 'manual' rather than
     'review'. The rest of this file has no capability probing and
     degrades a permission error to 'review' (see xdr-incidents'
     comment). That is tolerable for a check whose licence most tenants
     hold; it is not for sign-in logs, which need Entra ID P1 AND a
     reports-reading role, so a free-tier tenant would otherwise carry a
     permanent nightly 'review' — half a point off its score every run
     for a question it was never able to answer. 'manual' is the honest
     answer and score() excludes it from the denominator. */
  const auditWindowDays = numSetting(settings, 'auditLogWindowDays', 30);
  const auditSince = new Date(Date.now() - auditWindowDays * 86400000).toISOString();
  const legacyApps = ['Exchange ActiveSync', 'IMAP4', 'POP3', 'Authenticated SMTP', 'MAPI Over HTTP', 'Offline Address Book', 'Exchange Web Services', 'Other clients'];

  try {
    const legacyFilter = 'createdDateTime ge ' + auditSince + ' and (' +
      legacyApps.map(a => "clientAppUsed eq '" + a + "'").join(' or ') + ')';
    const sel = '&$select=id,createdDateTime,userPrincipalName,clientAppUsed,status,appDisplayName&$top=200';
    /* Two queries for the same reason graph.js uses two: a capped scan
       of all attempts could cut off before reaching the one success
       buried among 50,000 blocked attempts, and would then grade
       'review' on a tenant whose legacy auth demonstrably works. Asking
       Entra for the successes directly means the fail decision never
       depends on where the cap fell. */
    const successes = await gCapped(g, '/auditLogs/signIns?$filter=' + encodeURIComponent(legacyFilter + ' and status/errorCode eq 0') + sel, 200);
    const attempts = await gCapped(g, '/auditLogs/signIns?$filter=' + encodeURIComponent(legacyFilter) + sel, 1000);

    const succeeded = successes.rows;
    const users = [...new Set(succeeded.map(r => r.userPrincipalName).filter(Boolean))].sort();
    const byApp = {};
    attempts.rows.forEach(r => {
      const app = r.clientAppUsed || 'Unknown client';
      if (!byApp[app]) byApp[app] = { attempts: 0, succeeded: 0 };
      byApp[app].attempts++;
      if (r.status && r.status.errorCode === 0) byApp[app].succeeded++;
    });
    succeeded.forEach(r => {
      const app = r.clientAppUsed || 'Unknown client';
      if (!byApp[app]) byApp[app] = { attempts: 0, succeeded: 0 };
      if (!byApp[app].succeeded) byApp[app].succeeded = 1;
    });
    const apps = Object.keys(byApp).sort();

    let note;
    if (succeeded.length) {
      note = succeeded.length + ' legacy sign-in(s) SUCCEEDED in the last ' + auditWindowDays + ' days via ' +
        apps.filter(a => byApp[a].succeeded).join(', ') + ' — ' + users.length + ' account(s) affected' +
        (users.length <= 5 ? ': ' + users.join(', ') : '') +
        '. These sign-ins bypassed MFA regardless of what policy says.';
    } else if (attempts.rows.length) {
      note = attempts.rows.length + ' legacy sign-in attempt(s) in the last ' + auditWindowDays + ' days via ' +
        apps.join(', ') + ' — all blocked or failed. The control is holding; confirm no real client or service account is still configured this way.';
    } else {
      note = 'No legacy-authentication sign-ins of any kind in the last ' + auditWindowDays + ' days';
    }
    if (attempts.truncated || successes.truncated) note += ' (counts are a lower bound — more rows than this run reads in one pass)';
    /* Attempts alone are review, never fail: a blocked attempt is the
       control working, and grading it as a failure would mean the only
       route to 'pass' is for the internet to stop scanning you. */
    set('legacy-auth-observed', succeeded.length ? 'fail' : (attempts.rows.length ? 'review' : 'pass'), note);
  } catch (e) {
    if (e && (e.status === 401 || e.status === 403)) {
      set('legacy-auth-observed', 'manual', 'Sign-in logs are not readable by this identity — reading them needs Entra ID P1 and the AuditLog.Read.All application permission. The configuration-only legacy-authentication check is the only answer available.');
    } else {
      set('legacy-auth-observed', 'review', 'Sign-in logs not readable: ' + e.message);
    }
  }

  /* Never fails, by design — see lib.js's privRoleChangeResult(). A role
     being granted is not a defect; what the standards require is that
     the change was authorised and reviewed, which no API can decide. The
     compliance value here is the evidence, not the grade. */
  try {
    const roleFilter = 'activityDateTime ge ' + auditSince + " and category eq 'RoleManagement'";
    const rolePage = await gCapped(g, '/auditLogs/directoryAudits?$filter=' + encodeURIComponent(roleFilter) + '&$top=200', 1000);
    /* 1.279.0: only changes to roles Microsoft marks isPrivileged; mirrors lib.js's privRoleChangeResult(). */
    let privSet = null;
    try {
      const rdefs = await gAll('https://graph.microsoft.com/beta/roleManagement/directory/roleDefinitions?$select=id,displayName,isPrivileged');
      privSet = { ids: {}, names: {} };
      rdefs.forEach(d => { if (d && d.isPrivileged === true) { privSet.ids[d.id] = true; if (d.displayName) privSet.names[String(d.displayName).toLowerCase()] = true; } });
    } catch (ePrivDefs) { privSet = null; }
    const hasPriv = !!(privSet && Object.keys(privSet.ids).length);
    const changes = rolePage.rows.filter(r => {
      if (!r || PRIV_ROLE_ACTIVITY_EXCLUDE.test(r.activityDisplayName || '')) return false;
      if (!hasPriv) return true;
      const rt = (r.targetResources || []).find(t => t && t.type === 'Role');
      if (!rt || !(rt.displayName || rt.id)) return true;
      return !!(privSet.ids[rt.id] || (rt.displayName && privSet.names[String(rt.displayName).toLowerCase()]));
    }).map(r => {
      let actor = '';
      if (r.initiatedBy) {
        if (r.initiatedBy.user) actor = r.initiatedBy.user.userPrincipalName || r.initiatedBy.user.displayName || '';
        else if (r.initiatedBy.app) actor = r.initiatedBy.app.displayName || '';
      }
      const targets = r.targetResources || [];
      /* Picked by type, not position — Entra orders targetResources
         inconsistently across activity types. */
      const roleT = targets.find(t => t && t.type === 'Role');
      const subjectT = targets.find(t => t && (t.type === 'User' || t.type === 'ServicePrincipal'));
      return {
        date: r.activityDateTime || '',
        actor,
        role: (roleT && (roleT.displayName || roleT.id)) || '',
        subject: (subjectT && (subjectT.userPrincipalName || subjectT.displayName || subjectT.id)) || ''
      };
    });
    changes.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const actors = [...new Set(changes.map(c => c.actor).filter(Boolean))].sort();
    let prcNote = changes.length
      ? changes.length + ' privileged role change(s) in the last ' + auditWindowDays + ' days, by ' +
        (actors.length <= 3 ? actors.join(', ') : actors.length + ' different principals') +
        ' — confirm each was authorised. Most recent: ' +
        changes.slice(0, 3).map(c => (c.role || 'a role') + ' → ' + (c.subject || 'unknown') + ' (' + (c.date || '').slice(0, 10) + ')').join('; ') +
        '. Self-service PIM activations are excluded.'
      : 'No privileged role changes in the last ' + auditWindowDays + ' days (self-service PIM activations excluded)';
    if (rolePage.truncated) prcNote += ' (more changes than this run reads in one pass — the count is a lower bound)';
    set('priv-role-changes', changes.length ? 'review' : 'pass', prcNote);
  } catch (e) {
    if (e && (e.status === 401 || e.status === 403)) {
      set('priv-role-changes', 'manual', 'Directory audit logs are not readable by this identity — needs the AuditLog.Read.All application permission. Available on every Entra tier, so this is a permission gap rather than a licence gap.');
    } else {
      set('priv-role-changes', 'review', 'Directory audit logs not readable: ' + e.message);
    }
  }

  /* --- dormant-accounts + mfa-registration -------------------------
     Both spend the AuditLog.Read.All application permission added for
     the two audit-log checks above — no new consent decision, and the
     same 401/403-is-'manual' handling for the same reason: sign-in
     activity needs Entra ID P1, and a free-tier tenant should not lose
     half a point every night for a question it could never answer.

     dormant-accounts uses its OWN /users read rather than adding
     signInActivity to the one the leaver check makes just above.
     Graph rejects the WHOLE request when signInActivity is selected
     without P1, so folding it in would take two working checks down on
     every free-tier tenant in order to add a third. Mirrors graph.js,
     which splits it for the same reason. */
  try {
    const dormantDays = numSetting(settings, 'dormantAccountDays', 90);
    const dormantMax = numSetting(settings, 'dormantAccountReviewMax', 5);
    const activityUsers = await gAll('/users?$select=id,displayName,userPrincipalName,accountEnabled,userType,createdDateTime,signInActivity&$top=999');
    const enabledUsers = activityUsers.filter(u => u && u.accountEnabled === true);
    const dormantLimit = dormantDays * 86400000;
    const nowD = Date.now();
    const dormant = [];
    let neverSignedIn = 0, dormantGuests = 0;
    enabledUsers.forEach(u => {
      const act = u.signInActivity || {};
      const last = newestSignIn(act);
      const t = last ? Date.parse(last) : NaN;
      /* A new account has had no time to sign in: not dormant. */
      if (!last && u.createdDateTime && (nowD - Date.parse(u.createdDateTime)) <= dormantLimit) return;
      /* An unparseable timestamp counts as never, not as recent —
         reading it as recent would hide the very accounts this finds. */
      const isNever = !last || isNaN(t);
      if (!isNever && (nowD - t) <= dormantLimit) return;
      if (isNever) neverSignedIn++;
      if (String(u.userType || '').toLowerCase() === 'guest') dormantGuests++;
      dormant.push({ upn: u.userPrincipalName || u.displayName || u.id, last: isNever ? null : last });
    });
    dormant.sort((a, b) => (a.last || '').localeCompare(b.last || ''));
    set('dormant-accounts', dormant.length === 0 ? 'pass' : (dormant.length <= dormantMax ? 'review' : 'fail'),
      dormant.length === 0
        ? 'All ' + enabledUsers.length + ' enabled account(s) have signed in within ' + dormantDays + ' days'
        : dormant.length + ' of ' + enabledUsers.length + ' enabled account(s) have not signed in for over ' + dormantDays + ' days' +
          (neverSignedIn ? ' (' + neverSignedIn + ' never have — break-glass accounts legitimately sit here, so check yours before acting)' : '') +
          (dormantGuests ? '; ' + dormantGuests + ' of them are guests' : '') +
          '. Oldest: ' + dormant.slice(0, 5).map(a => a.upn + ' (' + (a.last ? a.last.slice(0, 10) : 'never') + ')').join(', ') +
          '. Confirm each is deliberate rather than an unfinished offboarding.');
  } catch (e) {
    if (e && (e.status === 401 || e.status === 403)) {
      set('dormant-accounts', 'manual', 'Per-account sign-in activity is not readable by this identity — it needs Entra ID P1 and the AuditLog.Read.All application permission. The leaver check above still covers accounts that were actually disabled.');
    } else {
      set('dormant-accounts', 'review', 'Could not read per-account sign-in activity: ' + e.message);
    }
  }

  /* mfa-registration scores isMfaCapable, not isMfaRegistered:
     registered says a method exists on the account, capable says it is
     one the tenant's policy will actually accept, and capable is what
     predicts whether the sign-in succeeds. An ADMIN who is not capable
     fails the check outright whatever the overall percentage —
     averaging a Global Administrator into a fleet-wide figure is how
     the most valuable account in the tenant gets rounded away.
     Mirrors lib.js's mfaRegistrationResult(). */
  try {
    const mfaReviewPct = numSetting(settings, 'mfaCoverageReviewPct', 95);
    const regRows = (await gAll('/reports/authenticationMethods/userRegistrationDetails?$top=999')).filter(r => r && typeof r === 'object');
    if (!regRows.length) {
      set('mfa-registration', 'manual', 'The Microsoft authentication methods registration report is empty, so MFA registration cannot be measured yet. This is normal on a new tenant or just after a licence change, and the report can take a day or more to fill in. Rescan later; verify in Entra ID, Authentication methods, User registration details.');
    } else {
      const notCapable = regRows.filter(r => r.isMfaCapable !== true);
      const adminGaps = notCapable.filter(r => r.isAdmin === true);
      const mfaPct = Math.round((regRows.length - notCapable.length) / regRows.length * 100);
      facts.mfaCapablePct = mfaPct;
      const adminNames = adminGaps.map(r => r.userPrincipalName).filter(Boolean).sort();
      const gapNames = notCapable.map(r => r.userPrincipalName).filter(Boolean).sort();
      let mfaResult;
      if (adminGaps.length) mfaResult = 'fail';
      else if (!notCapable.length) mfaResult = 'pass';
      else mfaResult = (mfaPct >= mfaReviewPct || results['mfa-all'] === 'pass') ? 'review' : 'fail';
      set('mfa-registration', mfaResult,
        (notCapable.length && !adminGaps.length
          ? notCapable.length + ' of ' + regRows.length + ' user(s) have no usable MFA method registered' + (gapNames.length <= 5 ? ': ' + gapNames.join(', ') : '') + ' (' + mfaPct + '% are ready; review floor ' + mfaReviewPct + '%)'
          : mfaPct + '% of ' + regRows.length + ' user(s) are MFA-capable (review floor ' + mfaReviewPct + '%)') +
        (adminGaps.length
          ? '. ' + adminGaps.length + ' ADMINISTRATOR(S) cannot complete MFA: ' +
            (adminNames.length <= 5 ? adminNames.join(', ') : adminGaps.length + ' accounts') +
            ' — fixed before anything else here, whatever the overall percentage says.'
          : '') +
        (notCapable.length && !adminGaps.length
          ? (mfaResult === 'review'
              ? '. MFA is required of everyone, so they will be asked to register at their next sign-in. Until they do, anyone who has their password could register first. The count includes any shared, service or never-used accounts.'
              : '. They are covered by policy but cannot satisfy it. The count includes any shared, service or never-used accounts.')
          : ''));
    }
  } catch (e) {
    if (e && (e.status === 401 || e.status === 403)) {
      set('mfa-registration', 'manual', 'The authentication methods registration report is not readable by this identity — it needs the AuditLog.Read.All application permission. The Conditional Access MFA check still reports what policy REQUIRES.');
    } else {
      set('mfa-registration', 'review', 'Could not read the authentication methods registration report: ' + e.message);
    }
  }

  /* --- privacy-srr (Microsoft Priva subject rights requests) — needs
     the SubjectRightsRequest.Read.All application permission. Mirrors
     lib.js's subjectRightsResult() exactly: scored against the tenant's
     OWN recorded dueDateTime rather than assuming a jurisdiction, since
     Priva carries a due date per request already. */
  try {
    const today = localToday();
    const srrs = await gAll('/security/subjectRightsRequests?$select=id,status,internalDueDateTime,createdDateTime,type');
    const open = srrs.filter(r => r && r.status !== 'closed' && r.status !== 'Closed');
    const overdue = open.filter(r => { const d = (r.internalDueDateTime || r.dueDateTime || '').slice(0, 10); return d && d < today; });
    const soon = open.filter(r => { const d = (r.internalDueDateTime || r.dueDateTime || '').slice(0, 10); return d && d >= today && daysBetween(today, d) <= 7; });
    set('privacy-srr', overdue.length ? 'fail' : (soon.length ? 'review' : 'pass'),
      open.length === 0
        ? 'No open subject rights requests'
        : open.length + ' open request(s)' +
          (overdue.length ? '; ' + overdue.length + ' PAST their statutory due date' : '') +
          (soon.length ? '; ' + soon.length + ' due within 7 days' : ''));
  } catch (e) { set('privacy-srr', notAvailable(e) ? 'manual' : 'review', (notAvailable(e) ? 'Subject rights requests are not available (needs Microsoft Priva / Purview): ' : 'Could not read subject rights requests: ') + e.message); }

  /* --- lifecycle-workflows (Entra ID Governance) — needs the
     LifecycleWorkflows.Read.All application permission. Mirrors lib.js's
     lifecycleWorkflowsResult() exactly: joiner AND leaver both automated
     and enabled passes; either alone is a review; neither is a fail.
     Read-only visibility into whether joiner/mover/leaver automation is
     configured — never provisions a workflow on the tenant's behalf. */
  try {
    const workflows = await gAll('/identityGovernance/lifecycleWorkflows/workflows?$select=id,displayName,isEnabled,category');
    const list = workflows.filter(w => w);
    const enabled = list.filter(w => w.isEnabled === true);
    const hasEnabledCategory = cat => enabled.some(w => w.category === cat);
    const joiner = hasEnabledCategory('joiner');
    const leaver = hasEnabledCategory('leaver');
    const mover = hasEnabledCategory('mover');
    set('lifecycle-workflows', (joiner && leaver) ? 'pass' : (joiner || leaver) ? 'review' : 'fail',
      list.length === 0
        ? 'No Lifecycle Workflows configured — joiner/leaver processing is not automated'
        : enabled.length + ' of ' + list.length + ' workflow(s) enabled — joiner ' + (joiner ? 'automated' : 'not automated') +
          ', leaver ' + (leaver ? 'automated' : 'not automated') + ', mover ' + (mover ? 'automated' : 'not automated'));
  } catch (e) { set('lifecycle-workflows', notAvailable(e) ? 'manual' : 'review', (notAvailable(e) ? 'Lifecycle Workflows are not available (needs Entra ID Governance): ' : 'Could not read Lifecycle Workflows: ') + e.message); }

  return { results, notes, facts };
}

/* Does a check's result represent a control getting WORSE?
 *
 * Mirrors lib.js's scanDrift()/DRIFT_RANK exactly — same ranking, same
 * treatment of 'manual', same treatment of unrecognised values — so the
 * unattended monitor and the browser's drift card never disagree about
 * what counts as a regression. test/posture-monitor-parity.test.mjs
 * asserts the two agree across every ordered pair of statuses; change
 * one and change the other.
 *
 * This used to be an inline `prev === 'pass' && next === 'fail'`, which
 * meant the monitor stayed silent through exactly the degradations a
 * periodic review is meant to surface: a control slipping from pass to
 * review, or from review to outright fail. Neither ever reached anyone's
 * inbox, and neither appeared in the alert queue, so a control could
 * walk pass -> review -> fail across two runs without raising a single
 * alert on either step.
 *
 * 'manual' is not a downgrade in either direction. A check going manual
 * means the signal stopped being readable — a licence lapsed, this
 * identity lost an app role — not that a control changed. Emailing that
 * with the same urgency as MFA being switched off is how an alert queue
 * stops being read. */
/* Key changes (1.205.0): changes worth an alert even when no check's
 * result moves. A new Global Administrator while the count is still
 * under the limit, or MFA coverage slipping a few points within the
 * same band, would never show as drift. Compared only against a
 * previous scan that recorded the same fact, so the first run after
 * this ships is silent. Mirrored by lib.js's keyChanges(). */
function keyChanges(prevFacts, facts, mfaDropPts) {
  const out = [];
  const p = prevFacts || {}, f = facts || {};
  if (Array.isArray(p.globalAdmins) && Array.isArray(f.globalAdmins)) {
    const added = f.globalAdmins.filter(x => p.globalAdmins.indexOf(x) === -1);
    if (added.length) out.push({ id: 'admins', label: 'New Global Administrator' + (added.length === 1 ? '' : 's'), from: p.globalAdmins.length + ' admins', to: f.globalAdmins.length + ' admins', note: 'Added since the last scan: ' + added.join(', ') + '. Confirm each was approved.' });
  }
  const drop = Number(mfaDropPts) > 0 ? Number(mfaDropPts) : 5;
  if (typeof p.mfaCapablePct === 'number' && typeof f.mfaCapablePct === 'number' && p.mfaCapablePct - f.mfaCapablePct >= drop) {
    out.push({ id: 'mfa-registration', label: 'MFA coverage dropped', from: p.mfaCapablePct + '%', to: f.mfaCapablePct + '%', note: 'The share of users able to complete MFA fell by ' + (p.mfaCapablePct - f.mfaCapablePct) + ' points since the last scan.' });
  }
  return out;
}

const DRIFT_RANK = { fail: 0, review: 1, pass: 2 };
function isDowngrade(prev, next) {
  if (prev === undefined || next === undefined || prev === next) return false;
  if (prev === 'manual' || next === 'manual') return false;
  const b = DRIFT_RANK[prev], a = DRIFT_RANK[next];
  if (b === undefined || a === undefined) return false;
  return a < b;
}

function computeScore(results) {
  const measured = SCORED_CHECK_IDS.map(id => results[id]).filter(r => r !== undefined && r !== 'manual');
  if (!measured.length) return 100;
  const pts = measured.reduce((s, r) => s + (r === 'pass' ? 1 : r === 'review' ? 0.5 : 0), 0);
  return Math.max(5, Math.round(pts / measured.length * 100));
}

/* ============================================================
   Governance sweep — policy review dates and attestation campaigns.

   The posture checks above answer "is the tenant configured safely
   today". This answers the other half of an audit: "is the management
   system actually being operated on its own cadence" — ISO 27001
   Clause 7.5.2 c) (documented information reviewed and re-approved),
   A.5.1 (policies communicated and acknowledged).

   Both are date-driven, which is exactly the kind of thing nobody
   notices until an auditor does, and exactly what an unattended timer
   is for. Findings are written to the same Checkpoint Alerts list the
   drift detection uses, so the Dashboard surfaces them with no new UI.
   ============================================================ */

const DOC_REVIEW_WARN_DAYS = 30;      /* mirrors store.js's DOC_REVIEW_WARN_DAYS */
const CAMPAIGN_STALL_DAYS = 21;       /* a campaign still incomplete this long after launch is stalled */
const CONTROLLED_DOC_CATEGORIES = ['Policies & Procedures', 'Risk & Treatment'];
/* How early a privacy-breach assessment deadline starts being chased.
   Warning before the date matters more here than anywhere else in this
   file: an assessment window is statutory, and finding out you missed it
   the day after is worth nothing. */
const INCIDENT_ASSESSMENT_WARN_DAYS = 7;
/* How early a vendor's next review or certification/report expiry
   starts being chased — same 30-day horizon as a controlled document
   review, since both are "someone needs to go re-confirm something
   before a date passes" in shape. */
const VENDOR_WARN_DAYS = 30;
/* Horizon the digest reports upcoming (not yet overdue) actions over. */
const DIGEST_DUE_SOON_DAYS = 14;
/* Default control re-verification cadence — mirrors
   CheckpointLib.controlReviewStatus()'s own default; a tenant that has
   set controlReviewCadenceDays overrides it. */
const DEFAULT_CONTROL_REVIEW_CADENCE_DAYS = 90;

/* Everything this file puts into an HTML email body — control codes,
   action titles, document names, owner names — is tenant-controlled
   text, so it is escaped rather than concatenated raw. */
function esc(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function daysBetween(fromIso, toIso) {
  return Math.round((new Date(toIso + 'T00:00:00Z') - new Date(fromIso + 'T00:00:00Z')) / 86400000);
}

/* Every file in the Documents library, with its register columns and
   its containing folder (the folder name IS the category, matching how
   the browser app organises the library). */
async function readDocumentRegister(g, gAll, siteId, documentsListId) {
  const drive = await g(`/sites/${siteId}/lists/${documentsListId}?$expand=drive`);
  const driveId = drive.drive && drive.drive.id;
  if (!driveId) return [];
  const folders = await gAll(`/drives/${driveId}/root/children?$select=id,name,folder&$top=200`);
  const out = [];
  for (const f of folders) {
    if (!f.folder) continue;
    if (f.name === BK.BACKUP_ROOT) continue; /* backups are not controlled documents */
    let files;
    try {
      files = await gAll(`/drives/${driveId}/items/${f.id}/children?$select=id,name,webUrl,listItem&$expand=listItem($expand=fields)&$top=200`);
    } catch (e) {
      continue; /* a library without the register columns can't be swept — skip, don't fail the run */
    }
    for (const file of files) {
      const fl = (file.listItem && file.listItem.fields) || {};
      out.push({
        name: file.name, url: file.webUrl, category: f.name,
        owner: fl.DocOwner || '', version: fl.DocVersion || '', status: fl.DocStatus || '',
        nextReview: fl.DocNextReview || '', tplId: fl.DocTplId || ''
      });
    }
  }
  return out;
}

/* Existing unacknowledged alerts, keyed by CheckId — the dedupe source.
   Using the Alerts list itself rather than diffing against the previous
   scan means a policy that has been overdue for three weeks produces
   ONE alert someone still has to acknowledge, not twenty-one identical
   ones that train everybody to ignore the list. */
async function openAlertKeys(g, siteId, alertsListId) {
  const items = await g(`/sites/${siteId}/lists/${alertsListId}/items?$expand=fields&$top=999`);
  const keys = new Set();
  (items.value || []).forEach(i => {
    const f = i.fields || {};
    if (f.CheckId && !f.Acknowledged) keys.add(f.CheckId);
  });
  return keys;
}

async function writeAlert(g, siteId, alertsListId, alert) {
  await g(`/sites/${siteId}/lists/${alertsListId}/items`, {
    method: 'POST',
    body: { fields: {
      Title: alert.label,
      CheckId: alert.checkId,
      CheckLabel: alert.label,
      PreviousStatus: alert.prev,
      NewStatus: alert.next,
      Note: alert.note,
      DetectedDate: alert.date,
      Acknowledged: false
    } }
  });
}

/* Optional notification email + Teams message. Email requires BOTH the
   Mail.Send application permission and a NOTIFY_FROM mailbox to send as
   — an app-only identity has no mailbox of its own. Teams requires only
   an Incoming Webhook URL (TEAMS_WEBHOOK_URL) — no Graph permission at
   all, since it's a plain HTTPS POST to a URL whose secrecy is the only
   auth. The two channels are independently optional and independently
   best-effort: a tenant can configure either, both, or neither, and a
   failure in one never blocks or rolls back the other. Left entirely
   off unless configured, so the default deployment needs no mail
   permission and no webhook at all; see ../README.md. Never throws: an
   alert that was written to SharePoint must not be rolled back by a
   notification failure. */
async function notify(g, context, subject, htmlBody) {
  let sent = false;
  const from = process.env.NOTIFY_FROM;
  const to = process.env.NOTIFY_TO;
  if (from && to) {
    try {
      await g(`/users/${encodeURIComponent(from)}/sendMail`, {
        method: 'POST',
        body: {
          message: {
            subject: subject,
            body: { contentType: 'HTML', content: htmlBody },
            toRecipients: to.split(',').map(a => ({ emailAddress: { address: a.trim() } })).filter(r => r.emailAddress.address)
          },
          saveToSentItems: false
        }
      });
      sent = true;
    } catch (e) {
      context.log.error('Checkpoint governance sweep: notification email failed: ' + (e && e.message ? e.message : e));
    }
  }
  if (await notifyTeams(context, subject, htmlBody)) sent = true;
  if (await notifySlack(context, subject, htmlBody)) sent = true;
  return sent;
}

/* Microsoft Teams notifications.

   Office 365 Connectors — the classic "Incoming Webhook" — were retired
   from Teams in May 2026; those URLs no longer deliver. Their
   replacement is a webhook created by the Teams Workflows app ("Post to
   a channel when a webhook request is received"), which takes an
   Adaptive Card wrapped in a message envelope. Every Teams post below
   is built by buildTeamsCard() in that shape.

   The webhook URL comes from, in order: the TEAMS_WEBHOOK_URL app
   setting (set by whoever deployed this Function), then the
   teamsWebhookUrl Checkpoint setting (set by the practitioner in
   Settings → Microsoft Teams, so no Azure portal visit is needed).
   Resolved once per run by configureTeams(). Either way it is a plain
   HTTPS POST whose URL is the only credential — no Graph permission.

   What is sent is governed by two Checkpoint settings, both on unless
   set to 'false': teamsAlerts (drift and governance alerts, as they
   are raised) and teamsDigest (the periodic digest). */
let TEAMS = { url: '', alerts: true, digest: true };

function configureTeams(settings) {
  const s = settings || {};
  const url = (process.env.TEAMS_WEBHOOK_URL || s.teamsWebhookUrl || '').trim();
  TEAMS = {
    url: /^https:\/\//i.test(url) ? url : '',
    alerts: s.teamsAlerts !== 'false',
    digest: s.teamsDigest !== 'false'
  };
  return TEAMS;
}

/* An Adaptive Card in the envelope Teams Workflows webhooks accept.
   `sections` is [{ heading, lines: [string] }] or a plain text string;
   `facts` is [[label, value]]. Text is plain — Adaptive Card TextBlocks
   render a small markdown subset, so ** is used for emphasis. */
function buildTeamsCard(title, opts) {
  const o = opts || {};
  const body = [{ type: 'TextBlock', text: title, weight: 'Bolder', size: 'Medium', wrap: true }];
  if (o.subtitle) body.push({ type: 'TextBlock', text: o.subtitle, isSubtle: true, spacing: 'None', wrap: true });
  if (o.facts && o.facts.length) {
    body.push({ type: 'FactSet', facts: o.facts.map(f => ({ title: String(f[0]), value: String(f[1]) })) });
  }
  if (typeof o.text === 'string' && o.text) body.push({ type: 'TextBlock', text: o.text, wrap: true });
  (o.sections || []).forEach(sec => {
    body.push({ type: 'TextBlock', text: sec.heading, weight: 'Bolder', spacing: 'Medium', wrap: true });
    const lines = sec.lines && sec.lines.length ? sec.lines : ['None.'];
    body.push({ type: 'TextBlock', text: lines.map(l => '- ' + l).join('\n'), wrap: true, spacing: 'Small' });
  });
  return {
    type: 'message',
    attachments: [{
      contentType: 'application/vnd.microsoft.card.adaptive',
      contentUrl: null,
      content: {
        $schema: 'http://adaptivecards.io/schemas/adaptive-card.json',
        type: 'AdaptiveCard',
        version: '1.4',
        body: body,
        actions: (o.actions && o.actions.length ? o.actions : [{ title: 'Open Checkpoint', url: o.url || CHECKPOINT_APP_URL }])
          .map(a => ({ type: 'Action.OpenUrl', title: a.title, url: a.url }))
      }
    }]
  };
}

/* POSTs one card. Never throws — a Teams failure must never roll back an
   alert already written to SharePoint. Returns '' on success or the
   error message, which the run records as teamsLastError so the
   practitioner sees a broken webhook in Checkpoint rather than never
   hearing about it. */
async function postTeams(context, card) {
  if (!TEAMS.url) return 'no webhook configured';
  try {
    const res = await fetch(TEAMS.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(card) });
    if (!res.ok) throw new Error('Teams webhook returned ' + res.status);
    TEAMS.lastError = '';
    return '';
  } catch (e) {
    const msg = (e && e.message) ? e.message : String(e);
    context.log.error('Checkpoint: Teams notification failed: ' + msg);
    TEAMS.lastError = msg;
    return msg;
  }
}

/* An alert notification (drift or governance) as a Teams card. The
   email HTML is flattened to text, same content, one channel post. */
async function notifyTeams(context, subject, htmlBody) {
  if (!TEAMS.url || !TEAMS.alerts) return false;
  return (await postTeams(context, buildTeamsCard(subject, { text: htmlToTeamsText(htmlBody) }))) === '';
}

/* Crude HTML->text for the Teams cards above. Every htmlBody this file
   builds is always simple <p>/<ul>/<li>/<b> markup, never arbitrary
   content, so a full parser would be solving a problem that doesn't
   exist here — same reasoning as esc() being a plain replace chain
   rather than a library. */
function htmlToTeamsText(html) {
  return String(html || '')
    .replace(/<li>/gi, '\n- ')
    .replace(/<\/(p|li)>/gi, '\n')
    .replace(/<b>/gi, '**').replace(/<\/b>/gi, '**')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/* Slack notifications: the same alerts and digest as Teams, posted to a
   channel through a Slack incoming webhook (a Slack app with Incoming
   Webhooks turned on, added to the channel). The URL comes from the
   SLACK_WEBHOOK_URL app setting, then the slackWebhookUrl Checkpoint
   setting, and is the only credential, as for Teams. Unlike a Teams
   Workflows URL, whose host varies by tenant, a Slack incoming webhook
   is always https://hooks.slack.com/services/..., so anything else is
   refused: this function never posts a setting's contents to an
   arbitrary address. slackAlerts and slackDigest (on unless 'false')
   choose what is sent. */
let SLACK = { url: '', alerts: true, digest: true };

function slackWebhookOk(url) {
  try {
    const u = new URL(String(url || '').trim());
    return u.protocol === 'https:' && u.hostname === 'hooks.slack.com' && /^\/services\/[A-Za-z0-9/_-]+$/.test(u.pathname) && !u.search && !u.username;
  } catch (e) { return false; }
}
function configureSlack(settings) {
  const s = settings || {};
  const url = (process.env.SLACK_WEBHOOK_URL || s.slackWebhookUrl || '').trim();
  SLACK = { url: slackWebhookOk(url) ? url : '', alerts: s.slackAlerts !== 'false', digest: s.slackDigest !== 'false' };
  return SLACK;
}

/* Slack mrkdwn from the small markdown the Teams cards use: &, < and >
   escaped as Slack requires, [text](url) as <url|text>, **bold** as
   *bold*. */
function slackText(t) {
  return String(t == null ? '' : t)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/\[([^\]]*)\]\((https:\/\/[^)\s|]+)\)/g, (m, txt, url) => '<' + url + '|' + txt.replace(/\|/g, '/') + '>')
    .replace(/\*\*([^*]+)\*\*/g, '*$1*');
}
const clip = (t, n) => { const x = String(t); return x.length > n ? x.slice(0, n - 1) + '…' : x; };

/* The same opts as buildTeamsCard(), as a Slack Block Kit message, with
   Slack's limits applied (header 150 characters, a text block 3,000,
   ten fields, button labels 75). `text` is the notification fallback. */
function buildSlackMessage(title, opts) {
  const o = opts || {};
  const blocks = [{ type: 'header', text: { type: 'plain_text', text: clip(title, 150), emoji: false } }];
  if (o.subtitle) blocks.push({ type: 'context', elements: [{ type: 'mrkdwn', text: clip(slackText(o.subtitle), 3000) }] });
  if (o.facts && o.facts.length) {
    blocks.push({ type: 'section', fields: o.facts.slice(0, 10).map(f => ({ type: 'mrkdwn', text: clip('*' + slackText(f[0]) + '*\n' + slackText(f[1]), 2000) })) });
  }
  if (typeof o.text === 'string' && o.text) blocks.push({ type: 'section', text: { type: 'mrkdwn', text: clip(slackText(o.text), 3000) } });
  (o.sections || []).forEach(sec => {
    const lines = sec.lines && sec.lines.length ? sec.lines : ['None.'];
    blocks.push({ type: 'section', text: { type: 'mrkdwn', text: clip('*' + slackText(sec.heading) + '*\n' + lines.map(l => '• ' + slackText(l)).join('\n'), 3000) } });
  });
  const actions = o.actions && o.actions.length ? o.actions : [{ title: 'Open Checkpoint', url: o.url || CHECKPOINT_APP_URL }];
  blocks.push({ type: 'actions', elements: actions.slice(0, 5).map((a, i) => ({ type: 'button', text: { type: 'plain_text', text: clip(a.title, 75) }, url: a.url, action_id: 'open_' + i })) });
  return { text: clip(title, 300), blocks: blocks };
}

/* POSTs one message. Never throws, for the same reason as postTeams().
   Slack answers 200 "ok", or an error status with a short reason
   (no_service, invalid_payload, channel_is_archived) that is kept as
   slackLastError. */
async function postSlack(context, msg) {
  if (!SLACK.url) return 'no webhook configured';
  try {
    const res = await fetch(SLACK.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(msg) });
    if (!res.ok) {
      let why = '';
      try { why = String(await res.text()).slice(0, 80); } catch (e) { /* status alone */ }
      throw new Error('Slack webhook returned ' + res.status + (why ? ' (' + why + ')' : ''));
    }
    SLACK.lastError = '';
    return '';
  } catch (e) {
    const msg2 = (e && e.message) ? e.message : String(e);
    context.log.error('Checkpoint: Slack notification failed: ' + msg2);
    SLACK.lastError = msg2;
    return msg2;
  }
}
async function notifySlack(context, subject, htmlBody) {
  if (!SLACK.url || !SLACK.alerts) return false;
  return (await postSlack(context, buildSlackMessage(subject, { text: htmlToTeamsText(htmlBody) }))) === '';
}

async function runGovernanceSweep(g, gAll, context, siteId, lists, optional, settings, today) {
  const findings = [];
  const cadenceDays = numSetting(settings, 'controlReviewCadenceDays', DEFAULT_CONTROL_REVIEW_CADENCE_DAYS);
  /* Raw material for the periodic digest, filled in as each register is
     read below — so the digest costs no extra Graph calls. */
  const digestData = { overdueActions: [], dueSoonActions: [], staleControls: 0, awaitingApproval: [] };
  /* Per-owner overdue chases, filled by the actions sweep below and
     sent only for findings that survive alert dedup. */
  const ownerChases = [];

  if (optional.Documents) {
    let docs = [];
    try { docs = await readDocumentRegister(g, gAll, siteId, optional.Documents); }
    catch (e) { context.log.error('Checkpoint governance sweep: could not read the document register: ' + e.message); }

    for (const d of docs) {
      const controlled = !!d.status || CONTROLLED_DOC_CATEGORIES.indexOf(d.category) > -1;
      if (!controlled || d.status === 'Superseded') continue;
      /* Digest only: a controlled document still in Draft or In review
         has not been issued, and approval is usually the one step
         waiting on someone specific. */
      if (d.status === 'Draft' || d.status === 'In review') {
        digestData.awaitingApproval.push(String(d.name || '').replace(/\.html$/i, '') + (d.owner ? ' (owner ' + d.owner + ')' : ''));
      }

      /* A controlled policy with no review date at all is its own
         finding — Clause 7.5.2 c) is not satisfied by a document
         nobody has committed to re-reviewing. Reported once, at the
         same severity as an overdue one, because in practice it is
         indistinguishable from "never reviewed". */
      if (!d.nextReview) {
        findings.push({
          checkId: 'doc-noreview:' + d.name,
          label: 'No review date set: ' + d.name,
          prev: 'controlled document', next: 'no review cadence',
          note: 'This document is under document control but has no next-review date. ISO 27001 clause 7.5.2 c) expects documented information to be reviewed and re-approved on a defined cadence.' + (d.owner ? ' Owner: ' + d.owner + '.' : ' No owner is recorded either.'),
          date: today
        });
        continue;
      }

      const days = daysBetween(today, d.nextReview);
      if (days < 0) {
        findings.push({
          checkId: 'doc-overdue:' + d.name,
          label: 'Policy review overdue: ' + d.name,
          prev: 'review due ' + d.nextReview, next: Math.abs(days) + ' days overdue',
          note: 'Review was due ' + d.nextReview + '.' + (d.owner ? ' Owner: ' + d.owner + '.' : ' No owner recorded.') + (d.version ? ' Current version ' + d.version + '.' : ''),
          date: today
        });
      } else if (days <= DOC_REVIEW_WARN_DAYS) {
        findings.push({
          checkId: 'doc-due:' + d.name,
          label: 'Policy review due in ' + days + ' days: ' + d.name,
          prev: 'current', next: 'due ' + d.nextReview,
          note: (d.owner ? 'Owner: ' + d.owner + '. ' : '') + 'Re-review and re-approve before ' + d.nextReview + ' to keep the register clean.',
          date: today
        });
      }
    }
  }

  if (optional.Attestations) {
    let rows = [];
    try {
      const items = await g(`/sites/${siteId}/lists/${optional.Attestations}/items?$expand=fields&$top=999`);
      rows = (items.value || []).map(i => i.fields || {});
    } catch (e) { context.log.error('Checkpoint governance sweep: could not read attestations: ' + e.message); }

    const byCampaign = {};
    rows.forEach(r => {
      const key = r.Campaign || '(none)';
      const c = byCampaign[key] || (byCampaign[key] = { id: key, doc: r.DocName || '', launched: '', outstanding: 0, acknowledged: 0 });
      if (r.Status === 'Acknowledged') c.acknowledged++;
      else if (r.Status !== 'Exempt') c.outstanding++;
      if (r.AssignedDate && (!c.launched || r.AssignedDate < c.launched)) c.launched = r.AssignedDate;
    });

    Object.keys(byCampaign).forEach(k => {
      const c = byCampaign[k];
      if (!c.outstanding || !c.launched) return;
      const age = daysBetween(c.launched, today);
      if (age < CAMPAIGN_STALL_DAYS) return;
      findings.push({
        checkId: 'attest-stalled:' + c.id,
        label: 'Attestation campaign stalled: ' + (c.doc || c.id),
        prev: 'launched ' + c.launched, next: c.outstanding + ' still outstanding after ' + age + ' days',
        note: c.acknowledged + ' of ' + (c.acknowledged + c.outstanding) + ' people have acknowledged ' + (c.doc || c.id) + '. ISO 27001 A.5.1 expects policies to be acknowledged by relevant personnel — chase the remainder from the Policy attestation view.',
        date: today
      });
    });
  }

  /* ---- Overdue remediation actions ----
     The gap this closes is the difference between a tool that tells you
     what is wrong and one that makes sure something happens about it.
     An overdue action used to sit in a register with an owner's name
     against it and nobody was ever told. One alert per action, keyed by
     RefId so it is raised once and acknowledged once, not re-raised
     every night for as long as it stays overdue. */
  if (optional.Actions) {
    let rows = [];
    try {
      const items = await g(`/sites/${siteId}/lists/${optional.Actions}/items?$expand=fields&$top=999`);
      /* Keeps the SharePoint item id (i.id — a numeric "42", not the
         human RefId like "ACT-003") alongside each row's fields: the
         owner-evidence token below is minted against this id, since
         that's what a Graph GET/PATCH on /items/{id} actually needs. */
      rows = (items.value || []).map(i => Object.assign({}, i.fields, { _itemId: i.id }));
    } catch (e) { context.log.error('Checkpoint governance sweep: could not read the actions register: ' + e.message); }

    rows.forEach(a => {
      if (a.Status === 'Done' || a.Status === 'Cancelled') return;
      if (!a.DueDate) return;
      if (a.DueDate >= today) {
        /* not overdue, but the digest still reports what lands soon */
        if (daysBetween(today, a.DueDate) <= DIGEST_DUE_SOON_DAYS) {
          digestData.dueSoonActions.push({ ref: a.RefId || '', title: a.Title || '', due: a.DueDate, owner: a.Owner || '' });
        }
        return;
      }
      const days = Math.abs(daysBetween(today, a.DueDate));
      digestData.overdueActions.push({ ref: a.RefId || '', title: a.Title || '', days: days, owner: a.Owner || '' });
      /* Chase the owner directly, not just the ISMS manager. Only when
         the action carries an OwnerEmail: Owner itself is free text
         ("Facilities team", an external contractor), so there is
         nothing safe to resolve it to, and guessing an address for a
         compliance nudge is worse than not sending one. Collected here
         and sent after the alert-dedup pass below, so an owner is
         emailed on the run that first raises the alert and not again
         every night afterwards. */
      if (a.OwnerEmail) {
        ownerChases.push({
          to: String(a.OwnerEmail).trim(),
          checkId: 'action-overdue:' + (a.RefId || a.Title),
          ref: a.RefId || '', title: a.Title || '', due: a.DueDate,
          days: days, priority: a.Priority || '', owner: a.Owner || '',
          itemId: a._itemId
        });
      }
      findings.push({
        checkId: 'action-overdue:' + (a.RefId || a.Title),
        label: 'Remediation action overdue: ' + (a.RefId || '') + ' ' + (a.Title || ''),
        prev: 'due ' + a.DueDate, next: days + ' days overdue',
        note: (a.Owner ? 'Owner: ' + a.Owner + '. ' : 'No owner recorded. ') +
          (a.Priority ? 'Priority ' + a.Priority + '. ' : '') +
          (a.RiskRef ? 'Treating risk ' + a.RiskRef + '. ' : '') +
          'Auditors read sustained overdue remediation as a control-effectiveness problem, not a scheduling one.',
        date: today
      });
    });
  }

  /* ---- Controls overdue for re-verification ----
     A control self-reported as Implemented, with evidence, that nobody
     has re-confirmed within this tenant's cadence. The browser app
     counts these on the Dashboard; nothing chased them. Mirrors
     CheckpointLib.controlReviewStatus() (lib.js) — applicable +
     Implemented only, never-verified counts as due, cadence from the
     tenant's own controlReviewCadenceDays setting.

     Deliberately ONE rolled-up alert rather than one per control: a
     mature tenant can carry dozens at a time, and thirty alerts nobody
     can action individually is how an alert list gets ignored. */
  if (optional.Controls) {
    let rows = [];
    try {
      const items = await g(`/sites/${siteId}/lists/${optional.Controls}/items?$expand=fields&$top=999`);
      rows = (items.value || []).map(i => i.fields || {});
    } catch (e) { context.log.error('Checkpoint governance sweep: could not read the controls register: ' + e.message); }

    const stale = rows.filter(c => {
      if (!c.Applicable || c.Status !== 'Implemented') return false;
      if (!c.LastVerified) return true;
      return daysBetween(c.LastVerified, today) > cadenceDays;
    });
    digestData.staleControls = stale.length;
    if (stale.length) {
      const worst = stale.slice()
        .sort((a, b) => (a.LastVerified || '').localeCompare(b.LastVerified || ''))
        .slice(0, 5)
        .map(c => c.Code + (c.LastVerified ? ' (last verified ' + c.LastVerified + ')' : ' (never verified)'));
      findings.push({
        checkId: 'controls-stale-verification',
        label: stale.length + ' control' + (stale.length === 1 ? '' : 's') + ' overdue for re-verification',
        prev: 'cadence ' + cadenceDays + ' days', next: stale.length + ' past it',
        note: 'Self-reported as Implemented with evidence on file, but not re-confirmed within this tenant\'s ' + cadenceDays +
          '-day review cadence. A stale attestation reads the same as a false one to an auditor. Oldest: ' + worst.join('; ') +
          (stale.length > 5 ? '; +' + (stale.length - 5) + ' more' : '') + '.',
        date: today
      });
    }
  }

  /* ---- Privacy-breach assessment clocks ----
     The highest-stakes date in the whole app: an incident flagged as a
     privacy breach carries a statutory assessment deadline (30 days by
     default, per the Privacy Act 1988 NDB scheme — each tenant should
     confirm its own jurisdiction). Rare and individually serious, so
     unlike the controls sweep above this raises one alert per incident,
     and it warns BEFORE the deadline as well as after. */
  if (optional.Incidents) {
    let rows = [];
    try {
      const items = await g(`/sites/${siteId}/lists/${optional.Incidents}/items?$expand=fields&$top=999`);
      rows = (items.value || []).map(i => i.fields || {});
    } catch (e) { context.log.error('Checkpoint governance sweep: could not read the incident register: ' + e.message); }

    rows.forEach(inc => {
      if (!inc.IsPrivacyBreach || inc.AssessmentComplete) return;
      if (!inc.AssessmentDueDate) return;
      const days = daysBetween(today, inc.AssessmentDueDate);
      if (days > INCIDENT_ASSESSMENT_WARN_DAYS) return;
      const overdue = days < 0;
      findings.push({
        checkId: 'incident-assessment:' + (inc.RefId || inc.Title),
        label: (overdue ? 'Privacy-breach assessment OVERDUE: ' : 'Privacy-breach assessment due in ' + days + ' days: ') + (inc.RefId || '') + ' ' + (inc.Title || ''),
        prev: 'due ' + inc.AssessmentDueDate, next: overdue ? Math.abs(days) + ' days overdue' : days + ' days remaining',
        note: 'This incident is flagged as involving personal information and its assessment is not recorded as complete. ' +
          'Recording an assessment note — even "assessed, no notification required" — completes it; it does not require notifying anyone. ' +
          'Confirm your own jurisdiction\'s deadline: the date here is this tenant\'s configured default, not legal advice.',
        date: today
      });
    });
  }

  /* ---- Vendor review & certification/report expiry ----
     The Vendors register already has NextReviewDue and Certifications
     fields, populated by hand from the interactive app — nothing chased
     either. Two independent checks per vendor, same "warn ahead, then
     overdue" shape as the document-review check above:
       - NextReviewDue: the vendor's own reassessment cadence.
       - CertExpiryDate: expiry of whatever's recorded in Certifications
         (a SOC 2 report, an ISO 27001 certificate, etc.) — optional,
         since not every vendor's certifications carry a single expiry
         a tenant has bothered to record.
     One alert per vendor per check, not rolled up: unlike stale
     controls, a mature tenant only has a handful of vendors, and WHICH
     vendor needs following up is the entire point of the alert. */
  let vendorRows = [];
  if (optional.Vendors) {
    let rows = [];
    try {
      const items = await g(`/sites/${siteId}/lists/${optional.Vendors}/items?$expand=fields&$top=999`);
      /* _itemId (not just .fields) kept on the row itself now — the
         questionnaire-link step below needs it for the Graph PATCH/the
         token, same as the review/expiry alerts below only ever needed
         the field values. */
      rows = (items.value || []).map(i => Object.assign({ _itemId: i.id }, i.fields));
    } catch (e) { context.log.error('Checkpoint governance sweep: could not read the supplier register: ' + e.message); }
    vendorRows = rows;

    rows.forEach(v => {
      if (vendorExit(v.Exit).ended) return;
      const name = v.Service || v.RefId || '(unnamed supplier)';

      if (v.NextReviewDue) {
        const days = daysBetween(today, v.NextReviewDue);
        if (days < 0) {
          findings.push({
            checkId: 'vendor-review-overdue:' + (v.RefId || name),
            label: 'Supplier review overdue: ' + name,
            prev: 'review due ' + v.NextReviewDue, next: Math.abs(days) + ' days overdue',
            note: (v.Criticality ? v.Criticality + '-criticality supplier. ' : '') +
              (v.Owner ? 'Owner: ' + v.Owner + '. ' : 'No owner recorded. ') +
              'Reassessment was due ' + v.NextReviewDue + '.',
            date: today
          });
        } else if (days <= VENDOR_WARN_DAYS) {
          findings.push({
            checkId: 'vendor-review-due:' + (v.RefId || name),
            label: 'Supplier review due in ' + days + ' days: ' + name,
            prev: 'current', next: 'due ' + v.NextReviewDue,
            note: (v.Owner ? 'Owner: ' + v.Owner + '. ' : '') + 'Reassess before ' + v.NextReviewDue + ' to keep the register clean.',
            date: today
          });
        }
      }

      if (v.CertExpiryDate) {
        const days = daysBetween(today, v.CertExpiryDate);
        if (days < 0) {
          findings.push({
            checkId: 'vendor-cert-expired:' + (v.RefId || name),
            label: 'Supplier certification/report expired: ' + name,
            prev: 'expired ' + v.CertExpiryDate, next: Math.abs(days) + ' days ago',
            note: (v.Certifications ? v.Certifications + ' recorded for this supplier. ' : '') +
              (v.Owner ? 'Owner: ' + v.Owner + '. ' : 'No owner recorded. ') +
              'Whatever evidence this tenant relies on for this supplier (a SOC 2 report, an ISO certificate) is now stale.',
            date: today
          });
        } else if (days <= VENDOR_WARN_DAYS) {
          findings.push({
            checkId: 'vendor-cert-due:' + (v.RefId || name),
            label: 'Supplier certification/report expires in ' + days + ' days: ' + name,
            prev: 'current', next: 'expires ' + v.CertExpiryDate,
            note: (v.Certifications ? v.Certifications + '. ' : '') + (v.Owner ? 'Owner: ' + v.Owner + '. ' : '') + 'Request the renewed evidence before ' + v.CertExpiryDate + '.',
            date: today
          });
        }
      }
    });
  }

  /* ---- Vendor questionnaire self-service links ----
     Independent of the findings/alerts above — sending a requested
     questionnaire link isn't a governance finding, it's fulfilling
     something a practitioner already asked for by clicking "Request
     self-service link" in the browser app (which only ever sets
     QuestionnaireStatus to 'Link requested', a plain field write; it
     cannot mint a token itself, since that would mean shipping
     VENDOR_LINK_SECRET to the browser). Runs every sweep regardless of
     whether any governance finding fired, and regardless of
     NOTIFY_FROM/VENDOR_LINK_SECRET being configured — buildVendorLink()
     returning null and notifyOwner() returning false both fail closed,
     so a tenant without either configured just never sends, no error,
     the vendor stays at 'Link requested' until it is. */
  let questionnaireLinksSent = 0;
  const from = supplierFormFrom(settings);
  const linkRequested = vendorRows.filter(v => v.QuestionnaireStatus === 'Link requested' && v.ContactEmail);
  for (const v of linkRequested) {
    const link = buildVendorLink(v._itemId);
    if (!link) continue;
    const name = v.Title || v.RefId || '(unnamed supplier)';
    const body = supplierQuestionnaireEmail(from, name, v.Service, link, false, '');
    if (await notifyOwner(g, context, v.ContactEmail, (from.name ? from.name + ': security questionnaire for ' : 'Security questionnaire — ') + name, body)) {
      try {
        await g(`/sites/${siteId}/lists/${optional.Vendors}/items/${encodeURIComponent(v._itemId)}/fields`, {
          method: 'PATCH', body: { QuestionnaireStatus: 'Sent', QuestionnaireSentDate: today }
        });
        questionnaireLinksSent++;
      } catch (e) { context.log.error('Checkpoint governance sweep: sent a questionnaire link to ' + v.ContactEmail + ' but could not update the supplier record: ' + (e && e.message ? e.message : e)); }
    }
  }
  if (questionnaireLinksSent) context.log('Checkpoint governance sweep: sent ' + questionnaireLinksSent + ' supplier questionnaire link(s).');

  /* ---- Reminders for unanswered questionnaires ----
     A supplier still at 'Sent' gets a reminder with a fresh link 7 days
     after it went out and again 7 days later, then no more
     (questionnaireChaseState). Each is recorded as a
     [questionnaire-reminder YYYY-MM-DD] line in Notes, as the renewal
     requests below are, so it is sent once. */
  let questionnaireReminders = 0;
  for (const v of vendorRows) {
    if (!optional.Vendors) break;
    if (vendorExit(v.Exit).ended) continue;
    const st = questionnaireChaseState({ status: v.QuestionnaireStatus, sentDate: v.QuestionnaireSentDate, contactEmail: v.ContactEmail, notes: v.Notes }, today);
    if (!st.due) continue;
    const link = buildVendorLink(v._itemId);
    if (!link) continue;
    const name = v.Title || v.RefId || '(unnamed supplier)';
    const body = supplierQuestionnaireEmail(from, name, v.Service, link, true, v.QuestionnaireSentDate);
    if (await notifyOwner(g, context, v.ContactEmail, 'Reminder: ' + (from.name ? from.name + ' security questionnaire for ' : 'security questionnaire — ') + name, body)) {
      try {
        await g(`/sites/${siteId}/lists/${optional.Vendors}/items/${encodeURIComponent(v._itemId)}/fields`, {
          method: 'PATCH', body: { Notes: (v.Notes ? v.Notes + '\n' : '') + '[questionnaire-reminder ' + today + ']' }
        });
        questionnaireReminders++;
      } catch (e) { context.log.error('Checkpoint governance sweep: reminded ' + v.ContactEmail + ' about the questionnaire but could not record it: ' + (e && e.message ? e.message : e)); }
    }
  }
  if (questionnaireReminders) context.log('Checkpoint governance sweep: reminded ' + questionnaireReminders + ' supplier(s) about an unanswered questionnaire.');

  /* ---- Supplier certificate renewals ----
     A supplier whose certificate or assurance report expires within
     VENDOR_WARN_DAYS (or expired in the last 30 days) is asked for the
     renewed one through its own no-sign-in link, at most once every 30
     days and not while a reply waits to be accepted. The request is
     recorded as a marker line in the vendor's Notes. */
  let renewalsRequested = 0;
  for (const v of vendorRows) {
    if (!v.CertExpiryDate || !v.ContactEmail || !optional.Vendors) continue;
    if (vendorExit(v.Exit).ended) continue;
    const days = daysBetween(today, v.CertExpiryDate);
    if (days > VENDOR_WARN_DAYS || days < -30) continue;
    if (!vendorRenewalState(v.Notes, today).canRequest) continue;
    const base = buildVendorLink(v._itemId);
    if (!base) continue;
    const name = v.Title || v.RefId || '(unnamed supplier)';
    const body = '<p>Hello,</p>' +
      '<p>Our records show that the ' + esc(v.Certifications || 'security certificate or assurance report') + ' we hold for <b>' + esc(name) + '</b> ' + (days < 0 ? 'expired on ' : 'expires on ') + esc(v.CertExpiryDate) + '.</p>' +
      '<p>Please tell us when the renewed one is valid until and share a link to it.</p>' +
      '<p><a href="' + esc(base + '&mode=renewal') + '">Send the renewed certificate →</a></p>' +
      '<p style="color:#666;font-size:12px">This link is personal to your organisation and does not need an account. It expires after a while; reply to this email if it stops working.</p>';
    if (await notifyOwner(g, context, v.ContactEmail, 'Certificate renewal — ' + name, body)) {
      try {
        await g(`/sites/${siteId}/lists/${optional.Vendors}/items/${encodeURIComponent(v._itemId)}/fields`, {
          method: 'PATCH', body: { Notes: (v.Notes ? v.Notes + '\n' : '') + '[renewal-requested ' + today + ']' }
        });
        renewalsRequested++;
      } catch (e) { context.log.error('Checkpoint governance sweep: asked ' + v.ContactEmail + ' for a renewed certificate but could not record it: ' + (e && e.message ? e.message : e)); }
    }
  }
  if (renewalsRequested) context.log('Checkpoint governance sweep: asked ' + renewalsRequested + ' supplier(s) for a renewed certificate.');

  /* Same shape as the full return below — a caller reading
     ownersChased must not get undefined just because a quiet night
     took the early exit. */
  if (!findings.length) return { written: 0, digest: digestData, ownersChased: 0, questionnaireLinksSent, questionnaireReminders, renewalsRequested };

  const alreadyOpen = await openAlertKeys(g, siteId, lists.Alerts);
  const fresh = findings.filter(f => !alreadyOpen.has(f.checkId));
  for (const f of fresh) await writeAlert(g, siteId, lists.Alerts, f);

  if (fresh.length) {
    await notify(g, context,
      'Checkpoint: ' + fresh.length + ' governance item' + (fresh.length === 1 ? '' : 's') + ' need attention',
      '<p>The Checkpoint scheduled monitor raised the following on ' + today + ':</p><ul>' +
        fresh.map(f => '<li><b>' + esc(f.label) + '</b><br>' + esc(f.note) + '</li>').join('') +
        '</ul><p>Open Checkpoint to acknowledge or action these.</p>');
  }

  /* Send the per-owner chases whose alert was raised on THIS run. An
     owner who has been sitting on an overdue action for three weeks
     gets one email, not twenty-one — same dedup that keeps the alert
     list readable. Best-effort per recipient: one bad address must not
     stop the rest, and none of it can roll back an alert already
     written to SharePoint. */
  const chasesToSend = ownerChases.filter(c => fresh.some(f => f.checkId === c.checkId) && !weeklyOnly(settings, c.owner, c.to));
  let chased = 0;
  for (const c of chasesToSend) {
    const link = buildEvidenceLink(c.itemId);
    const body = '<p>Hello' + (c.owner ? ' ' + esc(c.owner) : '') + ',</p>' +
      '<p>A remediation action assigned to you is now <b>' + c.days + ' day' + (c.days === 1 ? '' : 's') + ' overdue</b>.</p>' +
      '<p><b>' + esc(c.ref) + '</b> ' + esc(c.title) + '<br>' +
      'Due: ' + esc(c.due) + (c.priority ? ' &middot; Priority: ' + esc(c.priority) : '') + '</p>' +
      (link
        ? '<p><a href="' + esc(link) + '">Record progress or attach evidence →</a></p>' +
          '<p style="color:#666;font-size:12px">This link is personal to this one action and expires in 30 days — no Checkpoint sign-in needed. Recording a short note counts: an action nobody has updated reads to an auditor exactly like one nobody has worked on.</p>'
        : '<p>Open Checkpoint to record progress, attach evidence, or change the date if it is no longer realistic. ' +
          'Recording a short note counts — an action nobody has updated reads to an auditor exactly like one nobody has worked on.</p>');
    if (await notifyOwner(g, context, c.to, 'Overdue: ' + (c.ref ? c.ref + ' — ' : '') + (c.title || 'a Checkpoint action'), body)) chased++;
  }
  if (chased) context.log('Checkpoint governance sweep: chased ' + chased + ' action owner(s) directly.');

  return { written: fresh.length, digest: digestData, ownersChased: chased, questionnaireLinksSent, questionnaireReminders, renewalsRequested };
}

/* Emails one named action owner. Separate from notify() because that
   sends to the fixed NOTIFY_TO address list; this addresses whoever the
   register says owns the work. Shares NOTIFY_FROM (an app-only identity
   has no mailbox of its own) and the same never-throw contract. */
async function notifyOwner(g, context, to, subject, htmlBody) {
  const from = process.env.NOTIFY_FROM;
  if (!from || !to) return false;
  try {
    await g(`/users/${encodeURIComponent(from)}/sendMail`, {
      method: 'POST',
      body: {
        message: {
          subject: subject,
          body: { contentType: 'HTML', content: htmlBody },
          toRecipients: [{ emailAddress: { address: to } }]
        },
        saveToSentItems: false
      }
    });
    return true;
  } catch (e) {
    context.log.error('Checkpoint governance sweep: could not chase owner ' + to + ': ' + (e && e.message ? e.message : e));
    return false;
  }
}

/* ============================================================
   Periodic compliance digest.

   SETUP.md has said for a while that the browser app's digest is "a
   nudge on load, not a schedule" — a tab that is closed cannot send
   mail, so the reminder only ever reached someone already looking at
   the Dashboard, which is precisely the person who did not need
   reminding. This is the unattended half: same four Settings keys the
   browser app writes (digestEnabled / digestFrequency /
   digestRecipients / digestLastSent), evaluated here on the same
   daysSince arithmetic, and sent from the same NOTIFY_FROM mailbox the
   alert notifications use.

   Composed ENTIRELY from data this run already read for the posture
   scan and governance sweep — no extra Graph calls to build it.
   digestLastSent is written back only after a successful send, so a
   failed send is retried on the next run rather than silently skipping
   a period.
   ============================================================ */
const DIGEST_FREQ_DAYS = { Weekly: 7, Monthly: 30 };

function digestDue(settings, today, channelAvailable) {
  if ((settings.digestEnabled || '') !== 'true') return false;
  const to = (settings.digestRecipients || '').trim();
  /* Needs somewhere to go: email recipients, or a Teams or Slack channel. */
  if (!to && !channelAvailable) return false;
  const every = DIGEST_FREQ_DAYS[settings.digestFrequency] || DIGEST_FREQ_DAYS.Weekly;
  const last = settings.digestLastSent;
  if (!last) return true;
  return daysBetween(last, today) >= every;
}

/* A guided client's current step (settings.buildNextStep, written by the
   browser app when the step changes), or null. Not for a tenant that has
   switched guided mode off (settings.guidedClient = 'false'), nor before
   the browser app has stored a step. */
function digestNextStep(settings) {
  if (!settings || settings.guidedClient === 'false') return null;
  let x = null;
  try { x = JSON.parse(settings.buildNextStep || 'null'); } catch (e) { x = null; }
  if (!x || x.complete || !x.label) return null;
  return x;
}
const CHECKPOINT_URL = 'https://www.compliance365.com.au/checkpoint/';

function buildDigestHtml(d, today, settings) {
  const section = (heading, body) => '<h3 style="margin:18px 0 6px">' + heading + '</h3>' + body;
  const next = digestNextStep(settings);
  const list = (items) => items.length ? '<ul>' + items.map(i => '<li>' + i + '</li>').join('') + '</ul>' : '<p>None.</p>';

  const overdue = (d.overdueActions || []).slice(0, 10).map(a =>
    '<b>' + esc(a.ref) + '</b> ' + esc(a.title) + ' — ' + a.days + ' days overdue' + (a.owner ? ', owner ' + esc(a.owner) : ''));
  const dueSoon = (d.dueSoonActions || []).slice(0, 10).map(a =>
    '<b>' + esc(a.ref) + '</b> ' + esc(a.title) + ' — due ' + esc(a.due) + (a.owner ? ', owner ' + esc(a.owner) : ''));
  const alerts = (d.openAlerts || []).slice(0, 10).map(a => esc(a));

  return '<div style="font-family:Segoe UI,Arial,sans-serif;font-size:14px;line-height:1.6">' +
    '<h2 style="margin-bottom:2px">Checkpoint compliance digest</h2>' +
    '<p style="color:#666;margin-top:0">' + esc(today) + ' · generated by the scheduled monitor running in your own tenant</p>' +
    (next ? '<div style="border:1px solid #BE4A1E;border-radius:8px;padding:12px 16px;margin:14px 0">' +
      '<p style="margin:0;color:#A63A12;font-size:12px;letter-spacing:.08em;text-transform:uppercase"><b>Your next step · ' + esc(String(next.n)) + ' of ' + esc(String(next.of)) + ': ' + esc(next.title || '') + '</b></p>' +
      '<p style="margin:6px 0 4px;font-size:16px"><b>' + esc(next.label) + '</b></p>' +
      (next.why ? '<p style="margin:0 0 10px;color:#444">' + esc(next.why) + '</p>' : '') +
      '<p style="margin:0"><a href="' + CHECKPOINT_URL + '" style="background:#BE4A1E;color:#fff;padding:8px 14px;border-radius:6px;text-decoration:none;display:inline-block">Open Checkpoint</a></p></div>' : '') +
    '<p><b>Posture score:</b> ' + d.score + '/100' +
      (typeof d.prevScore === 'number' ? ' (' + (d.score >= d.prevScore ? '+' : '') + (d.score - d.prevScore) + ' since the previous scan)' : '') + '</p>' +
    section('Overdue remediation actions (' + (d.overdueActions || []).length + ')', list(overdue)) +
    section('Due in the next 14 days (' + (d.dueSoonActions || []).length + ')', list(dueSoon)) +
    section('Open drift alerts (' + (d.openAlerts || []).length + ')', list(alerts)) +
    section('Documents waiting for approval (' + (d.awaitingApproval || []).length + ')', list((d.awaitingApproval || []).slice(0, 10).map(n => esc(n)))) +
    section('Controls overdue for re-verification', '<p>' + (d.staleControls || 0) + '</p>') +
    '<p style="color:#666;margin-top:22px">Every figure above is computed from this tenant\'s own Checkpoint registers. ' +
    'Turn this digest off, or change who receives it, from the Settings view in Checkpoint.</p></div>';
}

async function setSetting(g, siteId, settingsListId, key, value) {
  const items = await g(`/sites/${siteId}/lists/${settingsListId}/items?$expand=fields&$top=999`);
  const existing = (items.value || []).find(i => i.fields && i.fields.SettingKey === key);
  if (existing) {
    await g(`/sites/${siteId}/lists/${settingsListId}/items/${existing.id}/fields`, { method: 'PATCH', body: { SettingValue: value } });
  } else {
    await g(`/sites/${siteId}/lists/${settingsListId}/items`, { method: 'POST', body: { fields: { Title: key, SettingKey: key, SettingValue: value } } });
  }
}

/* The digest as a Teams card — the same figures as the email, laid out
   for a channel: headline facts, then the lists people act on. */
/* A link that opens Checkpoint on a screen, and on one item where
   given (app.js applyDeepLink: ?view=actions&item=ACT-012). */
function checkpointLink(view, item) {
  return CHECKPOINT_APP_URL + (CHECKPOINT_APP_URL.indexOf('?') === -1 ? '?' : '&') + 'view=' + encodeURIComponent(view) +
    (item ? '&item=' + encodeURIComponent(item) : '');
}
/* Markdown link text for a Teams TextBlock: brackets would end it early. */
function mdLinkText(t) { return String(t || '').replace(/[\[\]]/g, ''); }

/* The digest's title and content, shared by the Teams card and the
   Slack message so the two channels always say the same thing. */
function digestMessage(d, today, settings) {
  const next = digestNextStep(settings);
  const scoreFact = d.score + '/100' +
    (typeof d.prevScore === 'number' ? ' (' + (d.score >= d.prevScore ? '+' : '') + (d.score - d.prevScore) + ')' : '');
  const top = (arr, fmt) => (arr || []).slice(0, 8).map(fmt);
  return { title: 'Checkpoint compliance digest — ' + today, opts: {
    subtitle: 'Generated by the scheduled monitor running in your own tenant.',
    facts: [
      ['Posture score', scoreFact],
      ['Overdue actions', (d.overdueActions || []).length],
      ['Due in 14 days', (d.dueSoonActions || []).length],
      ['Open drift alerts', (d.openAlerts || []).length],
      ['Awaiting approval', (d.awaitingApproval || []).length],
      ['Controls overdue for re-verification', d.staleControls || 0]
    ],
    sections: [
      ...(next ? [{ heading: 'Your next step', lines: ['Step ' + next.n + ' of ' + next.of + ': ' + next.label] }] : []),
      { heading: 'Overdue', lines: top(d.overdueActions, a => (a.ref ? '[**' + mdLinkText(a.ref) + '**](' + checkpointLink('actions', a.ref) + ') ' : '') + a.title + ' — ' + a.days + ' days overdue' + (a.owner ? ', ' + a.owner : '')) },
      { heading: 'Due soon', lines: top(d.dueSoonActions, a => (a.ref ? '[**' + mdLinkText(a.ref) + '**](' + checkpointLink('actions', a.ref) + ') ' : '') + a.title + ' — due ' + a.due + (a.owner ? ', ' + a.owner : '')) },
      { heading: 'Waiting for approval', lines: top(d.awaitingApproval, n => '[' + mdLinkText(n) + '](' + checkpointLink('documents') + ')') }
    ],
    /* Each button goes straight to the screen that needs attention. */
    actions: [
      ...((d.overdueActions || []).length || (d.dueSoonActions || []).length ? [{ title: 'Open actions', url: checkpointLink('actions') }] : []),
      ...((d.awaitingApproval || []).length ? [{ title: 'Approve documents', url: checkpointLink('documents') }] : []),
      { title: 'Open Checkpoint', url: CHECKPOINT_APP_URL }
    ]
  } };
}
function buildDigestTeamsCard(d, today, settings) {
  const m = digestMessage(d, today, settings);
  return buildTeamsCard(m.title, m.opts);
}
function buildDigestSlackMessage(d, today, settings) {
  const m = digestMessage(d, today, settings);
  return buildSlackMessage(m.title, m.opts);
}

/* Sends the digest by email (NOTIFY_FROM + digestRecipients) and/or to
   Teams (webhook + teamsDigest), whichever are configured. Either
   succeeding counts as sent; digestLastSent is stamped only then, so a
   digest that reached nobody is retried next run rather than silently
   skipped. */
async function sendDigest(g, context, siteId, lists, settings, digestData, today) {
  const to = (settings.digestRecipients || '').trim();
  const from = process.env.NOTIFY_FROM;
  let ok = false;
  if (to && !from) {
    context.log('Checkpoint digest has email recipients but NOTIFY_FROM is not set — an app-only identity has no mailbox of its own, so it cannot email. See azure/README.md.');
  }
  if (to && from) {
    try {
      await g(`/users/${encodeURIComponent(from)}/sendMail`, {
        method: 'POST',
        body: {
          message: {
            subject: 'Checkpoint compliance digest — ' + today,
            body: { contentType: 'HTML', content: buildDigestHtml(digestData, today, settings) },
            toRecipients: to.split(',').map(a => ({ emailAddress: { address: a.trim() } })).filter(r => r.emailAddress.address)
          },
          saveToSentItems: false
        }
      });
      ok = true;
    } catch (e) {
      context.log.error('Checkpoint digest email failed (will retry next run): ' + (e && e.message ? e.message : e));
    }
  }
  if (TEAMS.url && TEAMS.digest) {
    if ((await postTeams(context, buildDigestTeamsCard(digestData, today, settings))) === '') ok = true;
  }
  if (SLACK.url && SLACK.digest) {
    if ((await postSlack(context, buildDigestSlackMessage(digestData, today, settings))) === '') ok = true;
  }
  if (!ok) return false;
  /* Only stamped after a successful send — a failed send must be
     retried next run, not silently counted as done. */
  try { await setSetting(g, siteId, lists.Settings, 'digestLastSent', today); }
  catch (e) { context.log.error('Checkpoint digest sent but digestLastSent could not be recorded (it may send again next run): ' + (e && e.message ? e.message : e)); }
  return true;
}

/* Called once per run, after settings are read. The first time a given
   webhook URL is seen, posts a short "connected" card, so whoever set it
   up sees it working without waiting for an alert, and records
   teamsConnectedAt / teamsConnectedUrl (a hash, never the URL itself).
   At the end of the run, recordTeamsStatus() writes teamsLastError when
   it changed, so Checkpoint's Settings can show a failing webhook. */
function teamsUrlFingerprint(url) {
  return require('crypto').createHash('sha256').update(String(url)).digest('hex').slice(0, 16);
}
async function announceTeamsConnection(g, context, siteId, lists, settings, today) {
  if (!TEAMS.url) return;
  const fp = teamsUrlFingerprint(TEAMS.url);
  if (settings.teamsConnectedUrl === fp) return;
  const err = await postTeams(context, buildTeamsCard('Checkpoint is connected to this channel', {
    text: 'This channel will receive ' + [TEAMS.alerts ? 'compliance alerts as they are raised' : '', TEAMS.digest ? 'the periodic compliance digest' : ''].filter(Boolean).join(' and ') +
      ' from the Checkpoint monitor running in your Microsoft 365 tenant. Change this in Checkpoint → Settings → Microsoft Teams.'
  }));
  if (err) return;
  try {
    await setSetting(g, siteId, lists.Settings, 'teamsConnectedUrl', fp);
    await setSetting(g, siteId, lists.Settings, 'teamsConnectedAt', today);
  } catch (e) { context.log.error('Checkpoint: Teams connected but the confirmation could not be recorded: ' + (e && e.message ? e.message : e)); }
}
/* The Slack counterparts: a confirmation the first time a webhook is
   seen (slackConnectedAt / slackConnectedUrl, a hash of the URL), and
   slackLastError recorded at the end of the run. */
async function announceSlackConnection(g, context, siteId, lists, settings, today) {
  if (!SLACK.url) return;
  const fp = teamsUrlFingerprint(SLACK.url);
  if (settings.slackConnectedUrl === fp) return;
  const err = await postSlack(context, buildSlackMessage('Checkpoint is connected to this channel', {
    text: 'This channel will receive ' + [SLACK.alerts ? 'compliance alerts as they are raised' : '', SLACK.digest ? 'the periodic compliance digest' : ''].filter(Boolean).join(' and ') +
      ' from the Checkpoint monitor running in your Microsoft 365 tenant. Change this in Checkpoint → Settings → Slack.'
  }));
  if (err) return;
  try {
    await setSetting(g, siteId, lists.Settings, 'slackConnectedUrl', fp);
    await setSetting(g, siteId, lists.Settings, 'slackConnectedAt', today);
  } catch (e) { context.log.error('Checkpoint: Slack connected but the confirmation could not be recorded: ' + (e && e.message ? e.message : e)); }
}
async function recordSlackStatus(g, context, siteId, lists, settings) {
  if (!SLACK.url || SLACK.lastError === undefined) return;
  const value = SLACK.lastError ? localToday() + ': ' + SLACK.lastError : '';
  if ((settings.slackLastError || '') === value) return;
  try { await setSetting(g, siteId, lists.Settings, 'slackLastError', value); }
  catch (e) { context.log.error('Checkpoint: could not record the Slack delivery status: ' + (e && e.message ? e.message : e)); }
}
async function recordTeamsStatus(g, context, siteId, lists, settings) {
  if (!TEAMS.url || TEAMS.lastError === undefined) return;
  const value = TEAMS.lastError ? localToday() + ': ' + TEAMS.lastError : '';
  if ((settings.teamsLastError || '') === value) return;
  try { await setSetting(g, siteId, lists.Settings, 'teamsLastError', value); }
  catch (e) { context.log.error('Checkpoint: could not record the Teams delivery status: ' + (e && e.message ? e.message : e)); }
}

/* Owner reminders — each named owner emailed their own list once a
   week (settings.ownerDigestEnabled), the unattended half of the
   browser's Settings › Owner reminders. Needs NOTIFY_FROM like the
   digest. Owners are matched to directory users by exact name, mail or
   UPN; anyone unmatched is skipped, never guessed. ownerDigestLastSent
   is stamped only after a send so a failed run tries again tomorrow. */
function ownerRemindersDue(settings, today) {
  if ((settings.ownerDigestEnabled || '') !== 'true') return false;
  const last = settings.ownerDigestLastSent;
  return !last || daysBetween(last, today) >= 7;
}
async function sendOwnerReminders(g, gAll, context, siteId, lists, optional, settings, today) {
  const from = process.env.NOTIFY_FROM;
  if (!from) { context.log('Checkpoint owner reminders are on but NOTIFY_FROM is not set, so they cannot be emailed. See azure/README.md.'); return 0; }
  const read = async (id) => {
    if (!id) return [];
    try { return (await gAll(`/sites/${siteId}/lists/${id}/items?$expand=fields&$top=999`)).map(i => i.fields || {}); }
    catch (e) { context.log.error('Checkpoint owner reminders: could not read a register: ' + e.message); return []; }
  };
  const actions = (await read(optional.Actions)).map(f => ({ id: f.RefId || '', title: f.Title || '', owner: f.Owner || '', ownerEmail: f.OwnerEmail || '', due: f.DueDate || '', status: f.Status || 'Open' }));
  const calendar = (await read(optional.Calendar)).map(f => ({ id: f.RefId || '', title: f.Title || '', owner: f.Owner || '', nextDue: f.NextDue || '', status: f.Status || 'Active' }));
  const objectives = (await read(optional.Objectives)).map(f => ({ id: f.RefId || '', title: f.Title || '', owner: f.Owner || '', status: f.Status || '' }));
  let docs = [];
  if (optional.Documents) { try { docs = await readDocumentRegister(g, gAll, siteId, optional.Documents); } catch (e) { docs = []; } }
  let requests = {};
  try { requests = JSON.parse(settings.evidenceRequests || '{}') || {}; } catch (e) { requests = {}; }
  const controls = Object.keys(requests).length ? await read(optional.Controls) : [];
  const evidence = Object.keys(requests).map(k => {
    const [fw, code] = k.split('|');
    const c = controls.find(x => (x.Framework || 'iso27001') === fw && x.Code === code);
    if (!c || (c.EvidenceUrl && c.Status === 'Implemented' && requests[k].reason !== 'out of date')) return null;
    return { control: code, title: (requests[k].reason === 'out of date' ? 'Out of date: ' : '') + (c.Title || ''), owner: requests[k].owner, email: requests[k].email || '', requested: requests[k].date || '' };
  }).filter(Boolean);
  let approvals = [];
  try { approvals = JSON.parse(settings.approvalRequests || '[]'); } catch (e) { approvals = []; }
  if (!Array.isArray(approvals)) approvals = [];
  const list = ownerWorkItems({ actions, calendar, objectives, docs, evidence, approvals }, today);
  if (!list.length) return 0;
  let users = [];
  try { users = await gAll('/users?$select=displayName,mail,userPrincipalName&$top=999'); } catch (e) { context.log.error('Checkpoint owner reminders: could not read the directory: ' + e.message); }
  const label = settings.clientDisplayName || 'Checkpoint';
  let sent = 0;
  for (const o of list) {
    const u = matchOwnerToUser(o.owner, users);
    const to = o.email || (u && (u.mail || u.userPrincipalName));
    if (!to) continue;
    try {
      await g(`/users/${encodeURIComponent(from)}/sendMail`, { method: 'POST', body: { message: {
        subject: 'Your security tasks — ' + label,
        body: { contentType: 'HTML', content: ownerDigestHtml(o, label, 'https://www.compliance365.com.au/checkpoint/') },
        toRecipients: [{ emailAddress: { address: to } }] }, saveToSentItems: false } });
      sent++;
    } catch (e) { context.log.error('Checkpoint owner reminder to ' + o.owner + ' failed: ' + (e && e.message ? e.message : e)); }
  }
  if (sent) {
    try { await setSetting(g, siteId, lists.Settings, 'ownerDigestLastSent', today); }
    catch (e) { context.log.error('Checkpoint owner reminders sent but ownerDigestLastSent could not be recorded: ' + e.message); }
  }
  return sent;
}

/* Weekly backup — every Checkpoint list's items, the settings (secrets
   left out) and an evidence index, zipped into the client's own
   Documents library under "Checkpoint backups", once every 7 days
   (settings.backupEnabled 'false' turns it off). Older dated backups
   beyond settings.backupKeep (default 13) are deleted. backupLastRun is
   stamped only after the upload succeeds, so a failed week retries
   tomorrow. Returns the file name, or '' when nothing was due. */
async function runWeeklyBackup(g, gAll, context, siteId, lists, optional, settings, today) {
  if (!BK.backupDue(settings, today)) return '';
  if (!optional.Documents) { context.log('Checkpoint backup skipped: the Documents library was not found.'); return ''; }
  const prefix = process.env.LIST_PREFIX || 'Checkpoint';
  const all = await g(`/sites/${siteId}/lists?$select=id,displayName,list&$top=200`);
  const registers = {};
  for (const l of (all.value || [])) {
    if (!l.displayName || l.displayName.indexOf(prefix + ' ') !== 0) continue;
    if (l.list && l.list.template === 'documentLibrary') continue;
    const key = l.displayName.slice(prefix.length + 1);
    /* Settings goes in once, through backupSafeSettings: the raw list
       holds webhook URLs and other secrets. */
    if (key === 'Settings') continue;
    try { registers[key] = (await gAll(`/sites/${siteId}/lists/${l.id}/items?$expand=fields&$top=999`)).map(i => i.fields || {}); }
    catch (e) { context.log.error('Checkpoint backup: could not read ' + l.displayName + ': ' + e.message); registers[key] = []; }
  }
  const evidence = [];
  ['Controls', 'Clauses'].forEach(k => (registers[k] || []).forEach(f => {
    if (k === 'Controls' && f.Applicable === false) return;
    evidence.push({ framework: f.Framework || 'iso27001', ref: f.Code || '', title: f.Title || '', status: f.Status || '', url: f.EvidenceUrl || '', verified: f.LastVerified || '' });
  }));
  let docs = [];
  try { docs = await readDocumentRegister(g, gAll, siteId, optional.Documents); } catch (e) { docs = []; }
  registers.DocumentRegister = docs;
  const files = BK.buildBackupFiles({ created: today, source: 'scheduled', client: settings.clientDisplayName || '', registers, settings, evidence });
  const bytes = Buffer.from(BK.buildZip(files));
  const name = BK.backupFileName(today, 'scheduled');
  const drive = await g(`/sites/${siteId}/lists/${optional.Documents}?$expand=drive`);
  const driveId = drive.drive && drive.drive.id;
  if (!driveId) return '';
  const path = encodeURIComponent(BK.BACKUP_ROOT) + '/' + encodeURIComponent(name);
  const session = await g(`/drives/${driveId}/root:/${path}:/createUploadSession`, { method: 'POST', body: { item: { '@microsoft.graph.conflictBehavior': 'replace' } } });
  const CHUNK = 320 * 1024 * 12;
  for (let start = 0; start < bytes.length; start += CHUNK) {
    const end = Math.min(start + CHUNK, bytes.length);
    const res = await fetch(session.uploadUrl, { method: 'PUT', headers: { 'Content-Length': String(end - start), 'Content-Range': `bytes ${start}-${end - 1}/${bytes.length}` }, body: bytes.subarray(start, end) });
    if (!res.ok && res.status !== 202) throw new Error('Backup upload failed: ' + res.status + ' ' + await res.text());
  }
  await setSetting(g, siteId, lists.Settings, 'backupLastRun', today);
  await setSetting(g, siteId, lists.Settings, 'backupLastFile', name);
  try {
    const kids = await gAll(`/drives/${driveId}/root:/${encodeURIComponent(BK.BACKUP_ROOT)}:/children?$select=id,name&$top=200`);
    const prune = BK.backupsToPrune(kids.map(k => k.name), settings.backupKeep);
    for (const n of prune) {
      const item = kids.find(k => k.name === n);
      if (item) await g(`/drives/${driveId}/items/${item.id}`, { method: 'DELETE' });
    }
  } catch (e) { context.log.error('Checkpoint backup written, but old backups could not be tidied: ' + e.message); }
  return name;
}

/* Policy acknowledgement chase — anyone who has not acknowledged a
   policy a week after it was sent gets one email a week listing every
   policy they still owe, until the campaign reaches 100%. Needs
   NOTIFY_FROM. settings.attestChaseEnabled 'false' turns it off;
   settings.attestChaseLog records the date each campaign was last
   chased so the browser can show it. People no longer enabled in the
   directory are skipped. Returns the number of people emailed. */
async function chaseAcknowledgements(g, gAll, context, siteId, lists, optional, settings, today) {
  if (settings.attestChaseEnabled === 'false' || !optional.Attestations) return 0;
  const from = process.env.NOTIFY_FROM;
  if (!from) return 0;
  const rows = (await gAll(`/sites/${siteId}/lists/${optional.Attestations}/items?$expand=fields&$top=999`)).map(i => {
    const f = i.fields || {};
    return { id: f.RefId || '', campaign: f.Campaign || '', docName: f.DocName || '', docVersion: f.DocVersion || '', docUrl: f.DocUrl || '', upn: f.UserUpn || '', userName: f.UserName || '', assigned: f.AssignedDate || '', acknowledged: f.AcknowledgedDate || '', status: f.Status || 'Assigned' };
  });
  const log = parseJsonSetting(settings.attestChaseLog, {});
  const chase = ACK.attestationsToChase(rows, today, log, 7, 7);
  if (!chase.length) return 0;
  let enabled = null;
  try {
    const users = await gAll('/users?$select=userPrincipalName,accountEnabled&$top=999');
    enabled = {};
    users.forEach(u => { if (u.accountEnabled !== false && u.userPrincipalName) enabled[u.userPrincipalName.toLowerCase()] = true; });
  } catch (e) { enabled = null; }
  const label = settings.clientDisplayName || 'your organisation';
  let sent = 0;
  for (const person of ACK.ackChaseByPerson(chase)) {
    if (enabled && !enabled[String(person.upn).toLowerCase()]) continue;
    try {
      await g(`/users/${encodeURIComponent(from)}/sendMail`, { method: 'POST', body: { message: {
        subject: 'Reminder: please acknowledge ' + (person.policies.length === 1 ? person.policies[0].name : person.policies.length + ' policies'),
        body: { contentType: 'HTML', content: ACK.ackChaseHtml(person, label, 'https://www.compliance365.com.au/checkpoint/') },
        toRecipients: [{ emailAddress: { address: person.upn } }] }, saveToSentItems: false } });
      sent++;
    } catch (e) { context.log.error('Checkpoint acknowledgement reminder to ' + person.upn + ' failed: ' + (e && e.message ? e.message : e)); }
  }
  chase.forEach(c => { log[c.campaign] = today; });
  try { await setSetting(g, siteId, lists.Settings, 'attestChaseLog', JSON.stringify(log)); }
  catch (e) { context.log.error('Checkpoint acknowledgement reminders sent but attestChaseLog could not be recorded: ' + e.message); }
  return sent;
}

/* Monthly security review — the unattended half of the review card on
   Checkpoint's Management review page. Reads securityReviewSetup and
   securityReviews from Settings, decides with the same
   securityReviewDue() the browser uses (lib/securityReview.js, kept
   identical and tested), and:
   - prepares the meeting two working days before, from the registers
     this function can read (risks above appetite need the browser's
     scoring, so the scheduled pack leaves that figure out);
   - sends the agenda with a calendar invite when autoSend is on;
   - reminds the ISMS owner the day after the meeting if the minutes are
     not recorded.
   Writes securityReviews back only when something changed. Never throws. */
function parseJsonSetting(v, d) { try { const o = JSON.parse(v || ''); return o == null ? d : o; } catch (e) { return d; } }
async function buildScheduledReviewPack(g, gAll, context, siteId, optional, today, since, score, prevScore, extra) {
  const read = async (id) => {
    if (!id) return [];
    try { return (await gAll(`/sites/${siteId}/lists/${id}/items?$expand=fields&$top=999`)).map(i => i.fields || {}); }
    catch (e) { context.log.error('Checkpoint security review: could not read a register: ' + e.message); return []; }
  };
  const actions = (await read(optional.Actions)).map(f => ({ id: f.RefId || '', title: f.Title || '', owner: f.Owner || '', due: f.DueDate || '', status: f.Status === 'Closed' ? 'Cancelled' : (f.Status || 'Open'), src: f.Source || '' }));
  const open = actions.filter(a => !SR.DONE_ACTION(a) && a.status !== 'Closed');
  const overdue = open.filter(a => a.due && a.due < today).sort((a, b) => a.due.localeCompare(b.due));
  const incidents = (await read(optional.Incidents)).map(f => ({ id: f.RefId || '', title: f.Title || '', severity: f.Severity || '', status: f.Status || 'Open', detected: String(f.DetectedDate || '').slice(0, 10), risks: String(f.RiskRefs || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 4) }));
  const inc = incidents.filter(n => n.detected >= since);
  const risks = (await read(optional.Risks)).filter(f => (f.Status || 'Open') !== 'Closed');
  const vendors = (await read(optional.Vendors)).filter(v => !vendorExit(v.Exit).ended);
  const soon = SR.addDaysIso(today, 60), month = SR.addDaysIso(today, 30);
  const calendar = await read(optional.Calendar);
  const access = calendar.filter(c => /\[rhythm:access-review\]/.test(c.Notes || '') || c.Category === 'Access control review').map(c => String(c.LastCompleted || '')).sort().pop() || '';
  const objectives = (await read(optional.Objectives)).filter(o => o.Status !== 'Achieved' && o.Status !== 'Closed');
  const controls = (await read(optional.Controls)).filter(c => (c.Framework || 'iso27001') === 'iso27001' && c.Applicable);
  let docs = [];
  if (optional.Documents) { try { docs = await readDocumentRegister(g, gAll, siteId, optional.Documents); } catch (e) { docs = []; } }
  const short = a => ({ id: a.id, title: a.title, owner: a.owner, due: a.due, status: a.status });
  return {
    today, since, periodic: ((extra && extra.periodic) || []).slice(0, 4),
    attendance: { missedTwice: (((extra && extra.absences) || {}).missedTwice || []).slice(0, 4), lastQuorum: ((extra && extra.absences) || {}).lastQuorum !== false },
    posture: { score: typeof score === 'number' ? score : null, prev: typeof prevScore === 'number' ? prevScore : null, failing: null, failingTop: ((extra && extra.failingTop) || []).slice(0, 3) },
    actions: { open: open.length, overdue: overdue.length, closedSince: 0, overdueList: overdue.slice(0, 8).map(short), prior: [],
      stuck: extra && extra.lastHeld ? overdue.filter(a => a.due < extra.lastHeld).slice(0, 6).map(short) : [] },
    incidents: { since: inc.slice(0, 8).map(n => ({ id: n.id, title: n.title, severity: n.severity, status: n.status, risks: n.risks })), count: inc.length, unlinked: inc.filter(n => !n.risks.length).length, open: incidents.filter(n => n.status !== 'Closed' && n.status !== 'Not an incident').length },
    risks: { open: risks.length, aboveAppetite: null, aboveList: [], added: 0, changed: 0 },
    certification: { readiness: controls.length ? Math.round(controls.filter(c => c.Status === 'Implemented').length / controls.length * 100) : null, docsAwaiting: docs.filter(d => d.status && d.status !== 'Approved').length, nextAudit: '', certified: !!(extra && extra.certified) },
    people: { handovers: 0, retired: 0, vendorsAdded: 0, certsExpiring: vendors.filter(v => v.CertExpiryDate && v.CertExpiryDate >= today && v.CertExpiryDate <= soon).map(v => v.Title).slice(0, 6),
      supplierGaps: SR.supplierGapStatus(vendors.map(v => { let answers = {}; try { answers = JSON.parse(v.QuestionnaireAnswers || '{}'); } catch (e) { answers = {}; } return { id: v.RefId || '', name: v.Title || '', criticality: v.Criticality || '', questionnaireAnswers: answers }; }), actions)
        .filter(x => !x.treated).slice(0, 6).map(x => ({ id: x.id, name: x.name, count: x.gaps.length })) },
    quarterly: { accessReview: access, suppliersDue: vendors.filter(v => v.NextReviewDue && v.NextReviewDue <= month).length, objectives: { open: objectives.length, atRisk: objectives.filter(o => /risk|behind|off/i.test(o.Status || '')).length }, attestPct: null },
    scheduled: true
  };
}
async function runSecurityReview(g, gAll, context, siteId, lists, optional, settings, today, score, extra) {
  const setup = parseJsonSetting(settings.securityReviewSetup, null);
  if (!setup || typeof setup !== 'object') return [];
  let reviews = parseJsonSetting(settings.securityReviews, []);
  if (!Array.isArray(reviews)) reviews = [];
  const due = SR.securityReviewDue(setup, reviews, today);
  if (!due) return [];
  const from = process.env.NOTIFY_FROM;
  const label = settings.clientDisplayName || 'Checkpoint';
  const done = [];
  let rec = due.rec ? reviews.find(r => r.id === due.rec.id) : null;
  if (due.prepare) {
    const held = reviews.filter(r => r.status === 'Held').sort((a, b) => b.date.localeCompare(a.date))[0];
    const prevScore = held && held.pack && held.pack.posture ? held.pack.posture.score : null;
    rec = { id: 'SR-' + String(due.n).padStart(3, '0'), n: due.n, kind: SR.securityReviewKind(due.n, setup.mrEvery), date: due.date, time: setup.time || '10:00', status: 'Prepared',
      preparedAt: today, preparedBy: 'scheduled', pack: await buildScheduledReviewPack(g, gAll, context, siteId, optional, today, held ? held.date : SR.addDaysIso(today, -31), score, prevScore, Object.assign({ certified: !!(parseJsonSetting(settings.certRecords, {}).iso27001 || {}).issued, lastHeld: held ? held.date : '', absences: SR.securityReviewAbsences(reviews, setup), periodic: SR.securityReviewPeriodic(reviews, [], today, setup.mrEvery) }, extra || {})) };
    reviews.push(rec);
    done.push('prepared ' + rec.id);
  }
  /* The chair's plain-English month, once per meeting, when its pack
     is ready. */
  if (rec && rec.status !== 'Held' && !rec.chairSummarySent && from && setup.chair) {
    let users = [];
    try { users = await gAll('/users?$select=displayName,mail,userPrincipalName&$top=999'); } catch (e) { users = []; }
    const u = matchOwnerToUser(setup.chair, users);
    const chairTo = u && (u.mail || u.userPrincipalName);
    if (chairTo) {
      let approvals = [];
      try { approvals = JSON.parse(settings.approvalRequests || '[]'); } catch (e) { approvals = []; }
      const chairLc = String(setup.chair).toLowerCase();
      const sum = SR.chairSummary(rec.pack, { approvals: (Array.isArray(approvals) ? approvals : []).filter(r => String(r.approver || '').toLowerCase() === chairLc).map(r => r.name),
        trend: SR.securityReviewTrend(reviews.filter(r => r.status === 'Held')).slice(-6) });
      if (await notifyOwner(g, context, chairTo, label + ': the month in brief', SR.chairSummaryHtml(sum, { org: label, chair: setup.chair, date: SR.srDate(today), appUrl: 'https://www.compliance365.com.au/checkpoint/' }))) {
        rec.chairSummarySent = today;
        done.push('chair summary ' + rec.id);
      }
    }
  }
  const to = String(setup.emails || '').split(/[,;\s]+/).filter(x => /@/.test(x));
  if (due.send && rec && rec.status === 'Prepared' && from && to.length) {
    const agenda = SR.securityReviewAgenda(setup, rec.n, rec.pack, rec);
    agenda.asOf = rec.preparedAt;
    const meta = { org: label, date: SR.srDate(rec.date), time: rec.time, teamsLink: setup.teamsLink, appUrl: 'https://www.compliance365.com.au/checkpoint/' };
    const status = SR.securityReviewStatus(rec.pack);
    const html = SR.securityReviewEmailHtml(agenda, meta, status);
    const startUtc = SR.wallTimeToUtc(rec.date, rec.time || setup.time, setup.timeZone);
    const ics = SR.securityReviewIcs({ uid: 'checkpoint-' + rec.id + '-' + rec.date, sequence: 1, startUtc, endUtc: new Date(Date.parse(startUtc) + agenda.minutes * 60000).toISOString(), stampUtc: new Date().toISOString(),
      summary: label + ' leadership security meeting ' + rec.n + ' (' + agenda.label + ')', description: SR.securityReviewInviteText(agenda, status, meta), html,
      location: /^https:\/\//i.test(setup.teamsLink || '') ? setup.teamsLink : 'Microsoft Teams' });
    try {
      await g(`/users/${encodeURIComponent(from)}/sendMail`, { method: 'POST', body: { message: {
        subject: label + ' leadership security meeting ' + rec.n + ' \u2014 ' + SR.srDate(rec.date),
        body: { contentType: 'HTML', content: html },
        toRecipients: to.map(address => ({ emailAddress: { address } })),
        attachments: SR.securityReviewInviteAttached(parseJsonSetting(settings.securityReviewBooked, null), rec) ? [{ '@odata.type': '#microsoft.graph.fileAttachment', name: 'security-review-' + rec.n + '.ics', contentType: 'text/calendar', contentBytes: Buffer.from(ics, 'utf8').toString('base64') }] : [] }, saveToSentItems: false } });
      rec.status = 'Sent'; rec.sentAt = today; rec.sentTo = to.join(', ');
      done.push('sent ' + rec.id);
    } catch (e) { context.log.error('Checkpoint security review: could not send the agenda: ' + (e && e.message ? e.message : e)); }
  } else if (due.send && !from) {
    context.log('Checkpoint security review is set to send automatically but NOTIFY_FROM is not set. See azure/README.md.');
  }
  if (due.remindMinutes && rec && setup.ownerEmail) {
    const e = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const ok = await notifyOwner(g, context, setup.ownerEmail, 'Record the minutes: ' + label + ' leadership security meeting ' + rec.n,
      '<div style="font-family:Arial,sans-serif;color:#222;max-width:600px"><p>Hi ' + e(setup.owner || '') + ',</p><p>Security review ' + rec.n + ' was held on ' + e(SR.srDate(rec.date)) + '. Record the minutes and decisions in Checkpoint so each decision becomes an action with an owner, and the minutes are filed as evidence.</p>' +
      '<p><a href="https://www.compliance365.com.au/checkpoint/">Open Checkpoint</a> \u203a Management review \u203a Record minutes.</p></div>');
    if (ok) { rec.minutesReminded = today; done.push('minutes reminder ' + rec.id); }
  }
  /* A week after a meeting: a nudge to owners of its decisions still Open. */
  if (from && optional.Actions) {
    let regActions = [];
    try { regActions = (await gAll(`/sites/${siteId}/lists/${optional.Actions}/items?$expand=fields&$top=999`)).map(i => i.fields || {}).map(f => ({ id: f.RefId || '', title: f.Title || '', owner: f.Owner || '', ownerEmail: f.OwnerEmail || '', due: f.DueDate || '', status: f.Status || 'Open' })); }
    catch (e) { context.log.error('Checkpoint security review: could not read actions for follow-ups: ' + e.message); }
    const fu = regActions.length ? SR.securityReviewFollowUps(reviews, regActions, today) : null;
    if (fu) {
      let users = [];
      if (fu.owners.some(o => !o.email)) { try { users = await gAll('/users?$select=displayName,mail,userPrincipalName&$top=999'); } catch (e) { users = []; } }
      let nudged = 0;
      for (const o of fu.owners) {
        const u = o.email ? null : matchOwnerToUser(o.owner, users);
        const to = o.email || (u && (u.mail || u.userPrincipalName));
        if (to && !weeklyOnly(settings, o.owner, to) && await notifyOwner(g, context, to, 'Your actions from the leadership security meeting on ' + SR.srDate(fu.review.date), SR.securityReviewFollowUpHtml(o, fu.review, { org: label, appUrl: 'https://www.compliance365.com.au/checkpoint/' }))) nudged++;
      }
      const held = reviews.find(r => r.id === fu.review.id);
      if (held) { held.followUpSent = today; done.push('follow-ups ' + held.id + ' (' + nudged + ')'); }
    }
  }
  if (done.length) {
    try { await setSetting(g, siteId, lists.Settings, 'securityReviews', JSON.stringify(reviews)); }
    catch (e) { context.log.error('Checkpoint security review: could not record ' + done.join(', ') + ': ' + e.message); }
  }
  return done;
}

module.exports = async function (context, myTimer) {
  /* Today where the organisation is, not in UTC (1.249.0). */
  const today = localToday();
  try {
    const token = await getAppToken();
    const { g, gAll } = graphClient(token);
    const siteId = await resolveSiteId(g);
    const lists = await resolveLists(g, siteId);

    const settings = await readSettings(g, siteId, lists.Settings);
    configureTeams(settings);
    await announceTeamsConnection(g, context, siteId, lists, settings, today);
    configureSlack(settings);
    await announceSlackConnection(g, context, siteId, lists, settings, today);
    /* Resolved once, up front, and shared by the training check and the
       governance sweep below — both need the same lenient lookup, and
       resolving it here means the training result lands in `results`
       before the score is computed and the scan row written. Failure to
       resolve is logged, never thrown: these lists are optional, and a
       posture scan must still run and be recorded for a tenant whose
       list collection was momentarily unreadable. */
    let optional = { Documents: null, Attestations: null, Training: null, Vendors: null, Calendar: null, Audits: null, Actions: null, Controls: null, Incidents: null, Objectives: null, Risks: null };
    try {
      optional = await resolveOptionalLists(g, siteId);
    } catch (e) {
      context.log.error('Checkpoint posture monitor: could not resolve the optional lists — training check, register-derived checks and governance sweep skipped this run: ' + (e && e.message ? e.message : e));
    }
    const { results, notes, facts } = await runPostureChecks(g, gAll, settings);

    const training = await runTrainingCheck(g, context, siteId, optional.Training, today);
    if (training) { results.training = training.result; notes.training = training.note; }

    /* backup/bcp/supplier/policy/audit-review/incident-lessons — same
       "lands in `results` before the score is computed" contract as
       training above. Never throws: an unreadable register degrades
       that one check to a caught error inside runRegisterChecks, not a
       skipped scan. */
    await runRegisterChecks(g, gAll, context, siteId, optional, settings, results, notes, today);

    const score = computeScore(results);

    /* previous scan, for drift detection — same "read everything, sort
       client-side" approach the browser app uses, since this list is
       small and SharePoint's $orderby on a custom text column is
       inconsistent across tenants */
    const prevScans = await g(`/sites/${siteId}/lists/${lists.Scans}/items?$expand=fields&$top=999`);
    const sorted = (prevScans.value || []).slice().sort((a, b) => (a.fields.ScanDate || '').localeCompare(b.fields.ScanDate || ''));
    const prev = sorted[sorted.length - 1];
    let prevResults = {}, prevFacts = {};
    if (prev && prev.fields.Detail) { try { const pd = JSON.parse(prev.fields.Detail); prevResults = pd.results || {}; prevFacts = pd.facts || {}; } catch (e) { /* ignore malformed prior detail */ } }

    const drifted = [];
    for (const id of SCORED_CHECK_IDS) {
      if (!isDowngrade(prevResults[id], results[id])) continue;
      await g(`/sites/${siteId}/lists/${lists.Alerts}/items`, {
        method: 'POST',
        body: { fields: {
          Title: 'Drift: ' + (CHECK_LABELS[id] || id),
          CheckId: id,
          CheckLabel: CHECK_LABELS[id] || id,
          PreviousStatus: prevResults[id],
          NewStatus: results[id],
          Note: notes[id] || '',
          DetectedDate: today,
          Acknowledged: false
        } }
      });
      drifted.push({ label: CHECK_LABELS[id] || id, note: notes[id] || '', from: prevResults[id], to: results[id] });
    }
    for (const c of keyChanges(prevFacts, facts, numSetting(settings, 'mfaDropAlertPts', 5))) {
      await g(`/sites/${siteId}/lists/${lists.Alerts}/items`, {
        method: 'POST',
        body: { fields: {
          Title: 'Change: ' + c.label,
          CheckId: c.id,
          CheckLabel: c.label,
          PreviousStatus: c.from,
          NewStatus: c.to,
          Note: c.note,
          DetectedDate: today,
          Acknowledged: false
        } }
      });
      drifted.push({ label: c.label, note: c.note, from: c.from, to: c.to });
    }
    const alertsWritten = drifted.length;

    /* Drift is emailed on the same NOTIFY_FROM/NOTIFY_TO settings the
       governance sweep uses. It previously wasn't — only the sweep's
       findings were — which left the monitor's single most urgent
       signal (a security control that was passing and is now failing)
       sitting silently in a SharePoint list until somebody happened to
       open the Dashboard, while a policy review due in 30 days did
       reach their inbox. Sent before the scan row is written, so a
       failure recording the scan can't cost the operator the warning;
       notify() never throws. */
    if (drifted.length) {
      await notify(g, context,
        'Checkpoint: ' + drifted.length + ' security change' + (drifted.length === 1 ? '' : 's') + ' to review',
        '<p>The Checkpoint scheduled monitor detected the following on ' + today + ' (tenant posture score ' + score + '/100):</p><ul>' +
          drifted.map(d => '<li><b>' + esc(d.label) + '</b> — ' + esc(d.from) + ' &rarr; ' + esc(d.to) + (d.note ? '<br>' + esc(d.note) : '') + '</li>').join('') +
          '</ul><p>Open Checkpoint to acknowledge or action these.</p>');
    }

    await g(`/sites/${siteId}/lists/${lists.Scans}/items`, {
      method: 'POST',
      body: { fields: {
        Title: 'Scan ' + today,
        ScanDate: today,
        Score: score,
        Detail: JSON.stringify({ results, notes, facts, source: 'automated' })
      } }
    });

    /* Governance sweep runs after the scan is recorded, and its own
       failures are caught here rather than allowed to propagate: a
       posture scan that completed and was written must not be reported
       as a failed execution because the document register was
       momentarily unreadable. */
    let governanceAlerts = 0;
    let digestData = null;
    try {
      const sweep = await runGovernanceSweep(g, gAll, context, siteId, lists, optional, settings, today);
      governanceAlerts = sweep.written;
      digestData = sweep.digest;
    } catch (e) {
      context.log.error('Checkpoint governance sweep failed (posture scan was still recorded): ' + (e && e.message ? e.message : e));
    }

    /* Periodic digest — the unattended half of the browser app's
       "Compliance digest is due" banner, which could never actually
       send while nobody had the tab open. Runs last and never throws:
       a scan that completed and was recorded must not be reported as a
       failed execution because a mailbox was briefly unavailable. */
    let digestSent = false;
    try {
      if (digestData && digestDue(settings, today, !!((TEAMS.url && TEAMS.digest) || (SLACK.url && SLACK.digest)))) {
        const openAlertLabels = [];
        try {
          const alertItems = await g(`/sites/${siteId}/lists/${lists.Alerts}/items?$expand=fields&$top=999`);
          (alertItems.value || []).forEach(i => {
            const f = i.fields || {};
            if (!f.Acknowledged && f.CheckLabel) openAlertLabels.push(f.CheckLabel);
          });
        } catch (e) { /* an unreadable alert list costs the digest one section, not the digest */ }
        digestData.score = score;
        digestData.prevScore = prev && typeof prev.fields.Score === 'number' ? prev.fields.Score : undefined;
        digestData.openAlerts = openAlertLabels;
        digestSent = await sendDigest(g, context, siteId, lists, settings, digestData, today);
      }
    } catch (e) {
      context.log.error('Checkpoint digest step failed (posture scan was still recorded): ' + (e && e.message ? e.message : e));
    }

    let ownersReminded = 0;
    try {
      if (ownerRemindersDue(settings, today)) {
        ownersReminded = await sendOwnerReminders(g, gAll, context, siteId, lists, optional, settings, today);
      }
    } catch (e) {
      context.log.error('Checkpoint owner reminders failed (posture scan was still recorded): ' + (e && e.message ? e.message : e));
    }
    if (ownersReminded) context.log(`Checkpoint owner reminders sent to ${ownersReminded} owner(s).`);

    try {
      const chased = await chaseAcknowledgements(g, gAll, context, siteId, lists, optional, settings, today);
      if (chased) context.log(`Checkpoint acknowledgement reminders sent to ${chased} people.`);
    } catch (e) {
      context.log.error('Checkpoint acknowledgement chase failed (posture scan was still recorded): ' + (e && e.message ? e.message : e));
    }

    try {
      const backup = await runWeeklyBackup(g, gAll, context, siteId, lists, optional, settings, today);
      if (backup) context.log('Checkpoint weekly backup written: ' + backup + '.');
    } catch (e) {
      context.log.error('Checkpoint weekly backup failed (posture scan was still recorded; it retries tomorrow): ' + (e && e.message ? e.message : e));
    }

    try {
      const failingTop = Object.keys(results || {}).filter(k => results[k] === 'fail').map(k => CHECK_LABELS[k] || k).slice(0, 3);
      const sr = await runSecurityReview(g, gAll, context, siteId, lists, optional, settings, today, score, { failingTop });
      if (sr.length) context.log('Checkpoint security review: ' + sr.join(', ') + '.');
    } catch (e) {
      context.log.error('Checkpoint security review step failed (posture scan was still recorded): ' + (e && e.message ? e.message : e));
    }

    await recordTeamsStatus(g, context, siteId, lists, settings);
    await recordSlackStatus(g, context, siteId, lists, settings);
    context.log(`Checkpoint posture monitor: scored ${score}, ${alertsWritten} drift alert(s) and ${governanceAlerts} governance alert(s) written${digestSent ? ', digest sent' : ''}.`);
  } catch (e) {
    context.log.error('Checkpoint posture monitor failed: ' + (e && e.message ? e.message : e));
    throw e; /* surface as a failed function execution so Azure Monitor/alerting can catch it */
  }
};

/* Test-only surface. The Azure Functions host invokes the default export
   above and never looks at these; exporting them lets the date and
   escaping logic that decides whether mail goes out — the parts where an
   off-by-one means a digest sends every night or never at all — be
   covered by test/posture-monitor.test.mjs without standing up a
   Function host or a tenant. */
module.exports.__test = {
  ownerRemindersDue, sendOwnerReminders, runSecurityReview, buildScheduledReviewPack,
  digestDue, buildDigestHtml, digestNextStep, esc, daysBetween, computeScore, DIGEST_FREQ_DAYS, htmlToTeamsText, runGovernanceSweep,
  configureTeams, buildTeamsCard, buildDigestTeamsCard, checkpointLink, notifyTeams, sendDigest, announceTeamsConnection, recordTeamsStatus, teamsUrlFingerprint,
  configureSlack, slackWebhookOk, slackText, buildSlackMessage, buildDigestSlackMessage, notifySlack, announceSlackConnection, recordSlackStatus,
  securityDefaultsOverride, securityDefaultsAdvice, crossTenantPolicyResult, appCreationResult, adminConsentFlowResult, securityContactsResult, caInsiderRiskResult, ediscoveryResult, appProtectionResult, caPolicyNarrowing, ownAppGrantSummary, updateRingsResult, enrolmentResult, pimPolicyResult, secureScoreMaxByName, secureScoreHitsPct, riskyServicePrincipalResult, mdiHealthResult, authMethodsResult, userConsentResult, externalCollabResult, caLocationResult, licencePlanSet, hasLicencePlan, runPostureChecks, runRegisterChecks, readDocumentRegister,
  backupCheckResult, bcpCheckResult, supplierCheckResult, supplierEnded, vendorExit, policyCheckResult, independentReviewResult, incidentLessonsResult,
  recurringActivityState, documentRegisterSummary, documentReviewState,
  SCORED_CHECK_IDS, REGISTER_CHECK_IDS, CHECK_LABELS, buildEvidenceLink, EVIDENCE_PAGE_URL, isDowngrade, keyChanges, gCapped, PRIV_ROLE_ACTIVITY_EXCLUDE,
  buildVendorLink, VENDOR_QUESTIONNAIRE_PAGE_URL, runWeeklyBackup, chaseAcknowledgements, supplierQuestionnaireEmail
};
