/* ============================================================
   Checkpoint — configuration
   ------------------------------------------------------------
   1. Register a multi-tenant app in Microsoft Entra (see SETUP.md)
   2. Paste its Application (client) ID below
   3. Redeploy. Until a clientId is set, the app runs in demo mode.

   NOTE: index.html loads this (and graph.js/store.js/app.js) with a
   "?v=N" cache-buster. Bump N in index.html whenever any of these
   four files change, or browsers/CDN may keep serving a stale copy.
   ============================================================ */
window.CHECKPOINT_CONFIG = {
  /* Application (client) ID from your Entra app registration.
     Empty string = demo mode only. */
  clientId: 'e335e243-0417-4eac-b2d6-8f894891da33',

  /* 'organizations' = any Entra work/school tenant (multi-tenant).
     To lock to a single tenant during testing, put the tenant ID here. */
  authority: 'https://login.microsoftonline.com/organizations',

  /* Delegated Graph scopes, split so sign-in only ever asks for what's
     needed right now (incremental consent) rather than everything up
     front:
     - scopesReadOnly: requested at sign-in. Posture checks only —
       nothing here can write anything.
     - scopesProvision: requested the first time this tenant's
       SharePoint lists are provisioned/read/written (Store.load()).
       Granted once per tenant; silent after that, same as any other
       scope MSAL has already been consented for.
     - scopesMail: requested the first time "Email status update"
       (Board view), "Send questionnaire" (Vendor risk view), or the
       opt-in email digest (Frameworks/Settings view) is used. */
  scopesReadOnly: [
    'User.Read',
    'Directory.Read.All',
    'Policy.Read.All',
    'SecurityEvents.Read.All',
    'DeviceManagementManagedDevices.Read.All',
    'DeviceManagementConfiguration.Read.All',
    'RoleManagement.Read.Directory',
    'IdentityRiskyUser.Read.All',
    /* Added for the labelling/DLP/encryption + access-review posture
       checks (SETUP.md's API permissions table) — see graph.js's
       CAPABILITY_PROBES ('sensitivityLabels', 'accessReviews'). Any
       tenant that already consented to the scopes above hits Entra's
       incremental-consent prompt once, the next time it signs in, for
       just these two — same one-time re-consent shape as adding any
       other delegated scope here, never a breaking change to what's
       already granted. */
    'SensitivityLabels.Read.All',
    /* Listing the sensitivity labels published to users (the labelling
       check) is on Graph beta and needs this one, not the scope above
       (1.254.0). One more incremental-consent prompt, read-only. */
    'InformationProtectionPolicy.Read',
    'AccessReview.Read.All',
    /* Added for the external-sharing posture check — reads
       /admin/sharepoint/settings' sharingCapability (graph.js's
       'sharePointSettings' capability probe). Needs the signed-in
       user to hold the SharePoint Administrator (or Global
       Administrator) role specifically — narrower than the
       Security-Reader-level access every other read-only check here
       tolerates — so this one commonly shows Manual for a
       security-reader-only scan account, which is expected, not a
       bug; see graph.js's capability note. */
    'SharePointTenantSettings.Read.All',
    /* Added for the Defender XDR incident-triage check (graph.js's
       'defenderXdr' capability probe). Same one-time incremental-consent
       prompt on next sign-in as the two scopes above — never a breaking
       change to what a tenant has already granted.

       Least privilege for reading incidents: SecurityIncident.Read.All,
       not the ReadWrite variant. Checkpoint reports on incidents and
       never touches them — assigning, classifying or resolving an
       incident is the SOC's job in Defender, and a compliance tool that
       could quietly close incidents would be a genuinely bad idea. */
    'SecurityIncident.Read.All',
    /* Paired with SecurityIncident.Read.All above — incidents and alerts
       are separate Graph permissions even though both come from Defender
       XDR and both are gated by the same 'defenderXdr' capability probe.
       Read-only for the same reason: Checkpoint reports on the alert
       queue and never triages, assigns or closes anything in it. */
    'SecurityAlert.Read.All',
    /* 1.270.0: Defender for Identity sensor health (mdi-health), read-only. */
    'SecurityIdentitiesHealth.Read.All',
    /* 1.271.0: Intune app protection policies and Entra ID Protection risky workload identities, read-only. */
    'DeviceManagementApps.Read.All',
    'IdentityRiskyServicePrincipal.Read.All',
    /* 1.272.0: Purview eDiscovery cases, read-only. */
    'eDiscovery.Read.All',
    /* 1.278.0: Intune enrolment restrictions and Windows Autopilot profiles, read-only. */
    'DeviceManagementServiceConfig.Read.All',
    /* 1.278.0: PIM role settings (activation rules), read-only. */
    'RoleManagementPolicy.Read.Directory',
    /* Privacy. Both are read-only and both are separately licensed, so
       most tenants will see their checks degrade to Manual rather than
       fail — which is the correct answer for a capability they do not
       have. RecordsManagement.Read.All has no application-permission
       equivalent at all (delegated only), which is why the retention
       check can never move into the unattended Azure Function monitor
       the way the Graph posture checks did. */
    'SubjectRightsRequest.Read.All',
    'RecordsManagement.Read.All',
    /* Entra ID Governance's Lifecycle Workflows (graph.js's
       'lifecycleWorkflows' capability probe) — read-only visibility
       into whether joiner/mover/leaver automation is actually
       configured and enabled, never provisioning a workflow on the
       tenant's behalf. Separately licensed (Entra ID Governance —
       P2 + the Governance add-on, or Microsoft Entra Suite), so most
       tenants degrade to Manual here too. Reading this endpoint also
       needs the signed-in user to hold Global Reader, Lifecycle
       Workflows Administrator, or Global Administrator specifically —
       Global Administrator is a superset of Global Reader for this
       API, so the common "admin runs the scan" case is unaffected;
       a security-reader-only scan account will see Manual here,
       same expected shape as the SharePoint settings check above. */
    'LifecycleWorkflows.Read.All',
    /* Entra audit logs — the only scope here that buys visibility into
       what the tenant DID rather than how it is CONFIGURED. Covers both
       /auditLogs/signIns (graph.js's 'signInLogs' probe, backing the
       observed-legacy-authentication check) and
       /auditLogs/directoryAudits ('directoryAudits', backing the
       privileged-role-change check) — Graph gates both behind this one
       scope, so consenting to it enables both checks or neither.

       Read-only, and nothing in Checkpoint ever writes to or purges an
       audit log; the logs are the evidence, and software that could
       alter its own evidence would be worthless as an audit input.

       Same one-time incremental-consent prompt on next sign-in as every
       scope added above it, never a breaking change to what is already
       granted. Note that the scope alone is not sufficient: reading
       either log also needs the signed-in user to hold Reports Reader,
       Security Reader, Security Administrator or Global Reader, and
       sign-in logs additionally need Entra ID P1 — which is why both
       checks are capability-probed rather than assumed. */
    'AuditLog.Read.All',
    /* Defender depth. ThreatHunting.Read.All runs read-only KQL against
       Defender advanced hunting (graph.js's 'threatHunting' probe) —
       the only GA v1.0 route to Defender Vulnerability Management and
       endpoint sensor state. AttackSimulation.Read.All reads phishing
       simulation campaigns and their reports ('attackSimulation').
       Both read-only: Checkpoint never launches a simulation or runs
       anything but the fixed queries in graph.js. Same one-time
       incremental-consent prompt on next sign-in as every scope above;
       an unlicensed tenant sees Manual, never a failure. */
    'ThreatHunting.Read.All',
    'AttackSimulation.Read.All'
  ],
  scopesProvision: ['Sites.Manage.All'],
  scopesMail: ['Mail.Send'],
  /* Requested the first time interview times are fitted around people's
     calendars (Internal audits, Send invites). Free/busy only: Calendars.
     ReadBasic cannot read a meeting's subject, body or attendees, and
     getSchedule returns only busy/free blocks. */
  scopesCalendar: ['Calendars.ReadBasic'],
  /* Requested the first time the AI assistant is used (incremental
     consent, same pattern as scopesProvision/scopesMail) — Entra ID
     bearer auth against the client's OWN Azure OpenAI resource in
     THEIR tenant (see AI-SETUP.md). '.default' means "whatever this
     app is already assigned" — RBAC (Cognitive Services OpenAI User)
     is what actually grants access, not this scope string. No API key
     is ever used or stored; this is the only auth path ai.js has. */
  scopesAi: ['https://cognitiveservices.azure.com/.default'],
  /* Requested only when someone connects Azure in Integrations (opt-in,
     1.205.0). Azure Resource Manager, delegated: Checkpoint reads the
     Defender for Cloud secure score of each subscription the signed-in
     person can see (Reader or Security Reader), nothing else. */
  scopesAzure: ['https://management.azure.com/user_impersonation'],
  /* Requested only by the owner console's "New client" form, only when
     signingEndpoint.url below is actually configured — an App ID URI
     scope (e.g. 'api://<function-app-id>/Sign.Entitlement') on OUR OWN
     signing endpoint's Entra app registration, not a Graph scope. Empty
     by default (disabled). See ISSUANCE.md's "signing endpoint" section. */
  scopesSigning: ['api://946504dc-6983-46aa-b81c-45e62de3efb0/Sign.Entitlement'],

  /* Optional: a small serverless function, Entra-auth-protected so only
     an identity in OUR OWN tenant (specifically, the owner console's own
     app registration, admin-consented once) can call it, that signs an
     activation file server-side — sparing whoever's running the owner
     console from a CLI session with the private key file on disk for
     routine issuances. Empty url = disabled (default); the "New client"
     form always falls back to generating the exact issue-entitlement.mjs
     CLI command instead, which never requires this endpoint at all.
     See lambda/sign.js + lambda/DEPLOY-SIGN.md for a ready-to-deploy
     implementation (an AWS Lambda, same account as the self-serve
     provisioning Lambda below — the Entra app registration only defines
     the protected scope, it doesn't require the code that validates a
     token for that scope to run on Azure) and tools/ISSUANCE.md for the
     HTTP contract and the trade-off between the two paths. Deliberately
     opt-in, never required. */
  signingEndpoint: {
    url: 'https://h1bocfvysl.execute-api.ap-southeast-2.amazonaws.com/default/compliance365-sign',
    scope: 'api://946504dc-6983-46aa-b81c-45e62de3efb0/Sign.Entitlement'
  },

  /* Optional: the self-serve trial provisioning Lambda's endpoint (see
     lambda/provision.js, tools/SELF-SERVE-SETUP.md). Empty = disabled —
     app.js's attemptSelfServeActivation() simply never runs, and anyone
     landing on /checkpoint/?activate=1 falls through to the normal
     manual-paste wizard step exactly as if that query param weren't
     there. Only ever called for a customer who just completed a Paddle
     checkout (arrives with Paddle's own ?_ptxn=... transaction id), and
     it never receives a Graph token from this app — it only verifies
     the Paddle transaction and returns a signed activation file, which
     THIS app then applies through the exact same code path as a
     manually pasted file (runWizardActivationCheck) — no separate,
     unaudited SharePoint-writing logic lives in the Lambda. */
  selfServeActivateUrl: 'https://rha5tsq48h.execute-api.ap-southeast-2.amazonaws.com/default/compliance365-provision',

  /* The website's contact endpoint (the same one /contact/ posts to),
     used only by the demo's optional "send me pricing" prompt. Empty
     string = the prompt never shows. */
  contactUrl: 'https://zzb9g575zh.execute-api.ap-southeast-2.amazonaws.com/Prod/contact-us',

  /* Booking page for the free 30-minute setup call every self-serve
     purchase includes, offered as soon as the purchase is confirmed. */
  setupCallUrl: 'https://outlook.office.com/book/Compliance3652@compliance365.com.au/?ismsaljsauthenabled',

  /* Microsoft Marketplace SaaS fulfillment endpoint (lambda/
     marketplace-fulfillment.js). Empty string = the Marketplace path is
     simply never attempted, exactly as an empty selfServeActivateUrl
     disables the Paddle one — a half-configured deploy must not leave a
     buyer staring at a broken activation screen. Fill this in with the
     API Gateway invoke URL once that Lambda is deployed; see
     lambda/DEPLOY-MARKETPLACE.md. */
  marketplaceFulfillmentUrl: 'https://ef6k1tyuhi.execute-api.ap-southeast-2.amazonaws.com/default/compliance365-marketplace',

  /* Optional client-side error reporting endpoint (lambda/
     report-error.js). Empty string = disabled — app.js's window.onerror/
     unhandledrejection handlers and its reportError() calls simply
     never fire a request, exactly like every other optional endpoint
     above. Never sends anything from a client's own posture/risk/
     compliance data — only the error text/stack, the app's own state
     (current view, app version), and the browser's own info, all POSTed
     to Compliance365's OWN Lambda, never a client's tenant. See
     lambda/DEPLOY-ERROR-REPORTING.md and the owner console's "Errors"
     tab, which is the only place this data is ever read back. */
  errorReportUrl: 'https://chlzljct24.execute-api.ap-southeast-2.amazonaws.com/default/Compliance365-Checkpoint-Error',

  /* Optional threat intel feed endpoint (lambda/threat-intel.js) — a
     filtered, tagged slice of CISA's Known Exploited Vulnerabilities
     catalog, re-sorted client-side by a tenant's declared industry
     (orgIndustry) and self-declared tech stack (orgTechStack) so the
     entries most likely to matter surface first. Empty string =
     disabled — the Threat intel view (Risk & posture) simply shows its
     "not configured" state, exactly like every other optional endpoint
     above. This endpoint is stateless and never tenant-specific: it
     receives no Graph token, no tenant ID and nothing about a client's
     industry or stack, so it's safe to point every deployment at the
     same shared Lambda rather than standing up one per client. See
     lambda/DEPLOY-THREAT-INTEL.md. */
  /* Outside view (1.303.0): the free website check's Lambda. Same one the public Check your domain page uses: it reads a website's certificate and, with mode=subdomains, the public certificate records. */
  domainCheckUrl: 'https://up3izt5pnk.execute-api.ap-southeast-2.amazonaws.com/domain-check',
  threatIntelUrl: 'https://nwz245iqz4.execute-api.ap-southeast-2.amazonaws.com/default/Compliance365_Threat_Intel',

  /* Optional scheduling-link URL (e.g. a Microsoft Bookings page) shown
     as a default in the owner console's welcome-pack email draft —
     always editable per-send in that draft, so leaving this blank just
     means starting from an empty field rather than a pre-filled one. */
  bookingLink: '',

  /* SharePoint site that holds the Checkpoint lists — the deploy-time
     default. 'root' = the tenant root site (https://contoso.sharepoint.com).
     Or a server-relative path like '/sites/compliance'.
     For a live tenant, the first-run onboarding wizard's site-selection
     step (app.js Wizard, SETUP.md §4a) lets each client choose root or
     their own path, validates it, and overrides this value for that
     tenant/browser going forward (see applyStoredSitePreference() in
     app.js) — this default only matters before a tenant has onboarded,
     or if the wizard's choice was never made (e.g. demo mode, which
     never touches SharePoint at all). */
  site: 'root',

  /* Prefix for the SharePoint lists Checkpoint provisions. */
  listPrefix: 'Checkpoint',

  /* Compliance365's Ed25519 public key (raw, 32 bytes, base64) —
     verifies signed activation files (app.js, lib.js's
     verifyEntitlementSignature()). A valid, current activation now
     licenses the WHOLE app for a real tenant: SpStore refuses to
     provision a brand-new tenant without one (store.js's
     assertActivationAuthorizesProvisioning()), and an already-live
     tenant goes read-only once its activation expires past its grace
     period — see SETUP.md §7a and tools/ISSUANCE.md for the full
     design and issuance runbook. The matching private key is
     generated and held by us (tools/issue-entitlement.mjs keygen),
     never shipped anywhere near this file. Rotate this (and every
     client's issued file) only if the private key is ever exposed —
     see ISSUANCE.md §2.
     The placeholder below verifies nothing real; replace it with your
     own generated key before issuing activation files for a client.
     Until then, every real tenant fails activation (the "missing/
     invalid" state — demo mode only, with a paste-activation entry
     point) exactly as if a genuine file had failed to verify, so a
     placeholder key is safe to ship — it can't accidentally grant
     anything. */
  entitlementPublicKey: 'FthfwLl7pr71JRMyOvT4Bh/VKQ7sUgt6uRmenn+kJwU='
};
