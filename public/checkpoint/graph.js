/* ============================================================
   Checkpoint — Microsoft Graph layer
   MSAL.js auth + read-only posture checks against the tenant.
   ============================================================ */
window.Graph = (function () {
  var CONFIG = window.CHECKPOINT_CONFIG;
  var msalApp = null, account = null, lastRedirectError = null;

  /* Redirect flow, not popup: tokens/account state live only in
     sessionStorage (cleared when the tab closes, not just on sign-out),
     and no popup window is ever opened. The tradeoff — see SETUP.md and
     the note above signIn()/token() below — is that both loginRedirect
     and the acquireTokenRedirect fallback navigate the whole page away;
     nothing after those calls executes in the current page load. The
     app picks the session back up via handleRedirectPromise() in init(),
     which every page load (including the one after a redirect) calls
     before deciding whether to show the sign-in gate or go live. */
  /* An MSP engineer or consultant who is a guest in a client's tenant
     signs in to THAT tenant, not their own: the chosen tenant (a domain
     or tenant ID, remembered per browser) becomes the sign-in authority.
     Blank means the normal sign-in to the user's own organisation. */
  var TENANT_KEY = 'cpTenantOverride';
  function tenantOverride() {
    try { var t = localStorage.getItem(TENANT_KEY) || ''; return window.CheckpointLib && window.CheckpointLib.validTenantHint(t) ? t : ''; } catch (e) { return ''; }
  }
  function tenantAuthority() {
    var t = tenantOverride();
    return t ? 'https://login.microsoftonline.com/' + encodeURIComponent(t) : CONFIG.authority;
  }
  function setTenantOverride(t) {
    try {
      if (t) localStorage.setItem(TENANT_KEY, t); else localStorage.removeItem(TENANT_KEY);
      sessionStorage.clear();
    } catch (e) { /* private browsing: the choice lasts this page only */ }
  }

  async function init() {
    if (!CONFIG.clientId) return false;
    msalApp = new msal.PublicClientApplication({
      auth: {
        clientId: CONFIG.clientId,
        authority: tenantAuthority(),
        redirectUri: location.origin + location.pathname
      },
      cache: { cacheLocation: 'sessionStorage', storeAuthStateInCookie: false }
    });
    await msalApp.initialize();
    /* A silent sign-in (signIn({ silent: true }) below) that found no
       Microsoft session comes back with an error rather than an account:
       that is the normal "show the Sign in button" outcome, not a
       failure, so it is recorded and the gate shows as usual. */
    var redirectResult = null;
    try { redirectResult = await msalApp.handleRedirectPromise(); }
    catch (e) { lastRedirectError = e; }
    if (redirectResult && redirectResult.account) {
      account = redirectResult.account;
    } else {
      var accs = msalApp.getAllAccounts();
      if (accs.length) account = accs[0];
    }
    return true;
  }

  /* Navigates the page to Entra's sign-in screen — does not return in the
     usual sense. Whatever follows this call in app.js's App.signIn() only
     runs if the browser hasn't started unloading yet, so don't rely on it;
     the actual "now sign the user in" continuation happens in init()
     above, on the page load Entra redirects back to. */
  /* Sign-in asks for Graph's '.default' (graphTokenScopes() in lib.js):
     whatever the organisation's admin has approved, in one go. Once an
     admin has granted consent nobody sees a permissions screen again;
     before that, an admin sees one screen covering everything. */
  /* opts.selectAccount shows Microsoft's account picker (first set-up,
     or "Use a different account"). A returning user goes straight
     through on the account the browser is already signed in with. */
  /* opts.silent: prompt 'none' — Microsoft returns straight to
     Checkpoint if this browser already has a Microsoft session, and
     with an error (handled in init()) if it does not, never showing a
     page of its own. app.js uses it once per tab for a browser that
     has signed in before, so opening Checkpoint in a new tab needs no
     click. The login hint is the account this browser last signed in
     with, so a browser holding several Microsoft sessions picks the
     right one. */
  async function signIn(opts) {
    opts = opts || {};
    var req = { scopes: scopesFor(CONFIG.scopesReadOnly) };
    var hint = lastLoginHint();
    if (opts.silent) req.prompt = 'none';
    else if (opts.selectAccount !== false) req.prompt = 'select_account';
    if (hint && (opts.silent || opts.selectAccount === false)) req.loginHint = hint;
    if (redirectStarted) return;
    redirectStarted = true;
    try { await msalApp.loginRedirect(req); }
    catch (e) {
      redirectStarted = false;
      if (isInteractionInProgress(e)) return; /* a sign-in is already under way */
      throw e;
    }
  }
  function lastLoginHint() { try { return localStorage.getItem('cpLoginHint') || ''; } catch (e) { return ''; } }
  function rememberLogin() {
    try { if (account && account.username) localStorage.setItem('cpLoginHint', account.username); } catch (e) { /* private browsing */ }
  }
  function redirectError() { return lastRedirectError; }

  function scopesFor(scopes) { return window.CheckpointLib.graphTokenScopes(scopes); }

  /* Signing out also forgets the login hint and the remembered licence
     results, and stops the automatic sign-in until Sign in is clicked. */
  function signOut() {
    var acc = account; account = null;
    try {
      localStorage.removeItem('cpLoginHint');
      localStorage.setItem('cpSignedOut', '1');
      Object.keys(localStorage).forEach(function (k) { if (k.indexOf(CAP_STORE_PREFIX) === 0) localStorage.removeItem(k); });
    } catch (e) { /* private browsing */ }
    return msalApp.logoutRedirect({ account: acc });
  }

  function getAccount() { return account; }
  /* The signed-in person's own addresses (sign-in name, mail, proxy addresses),
     lowercase, so an assignment stored under any of them is theirs. */
  async function myAddresses() {
    var me = await g('/me?$select=userPrincipalName,mail,proxyAddresses');
    return window.CheckpointLib.ownAddressesFromProfile(me);
  }

  /* scopes defaults to the read-only set. Any Graph scopes (read-only,
     scopesProvision, scopesMail) are all served by one Graph '.default'
     token carrying every permission the admin approved, so there is no
     per-feature consent prompt. A permission the admin has not approved
     makes the Graph call fail (403) and shows in Setup health. Other
     resources (scopesAi, scopesSigning) keep their own token. If the
     silent call fails (session expired, MFA needed) the redirect below
     signs the user in again. */
  async function token(scopes) {
    scopes = scopesFor(scopes || CONFIG.scopesReadOnly);
    try {
      return (await msalApp.acquireTokenSilent({ scopes: scopes, account: account })).accessToken;
    } catch (e) {
      return redirectForToken(scopes);
    }
  }

  /* Only one sign-in redirect may run at a time. Several calls can need a
     fresh token together (a few files uploading at once, a double click),
     and MSAL refuses a second redirect while the first is in progress
     ("interaction_in_progress"). So the first call starts the redirect and
     every later call in this page simply waits: the page is about to
     navigate away, so those calls are abandoned with it, and none of them
     goes on to send a request with no token. If another browser tab is
     already signing in, the call stops with a plain message instead (shown
     as "Not saved", not as a sync fault, and not reported as an error). */
  var redirectStarted = false;
  function signInBusyError() {
    var err = new Error('Another Checkpoint window is signing in. Finish that sign-in, then try again.');
    err.userFacing = true; err.code = 'sign_in_in_progress';
    return err;
  }
  function isInteractionInProgress(e) {
    return !!e && (e.errorCode === 'interaction_in_progress' || /interaction_in_progress/.test(String(e.message || '')));
  }
  async function redirectForToken(scopes) {
    /* full-page redirect — the caller's promise chain is abandoned when
       the browser navigates away, same caveat as signIn() above */
    if (redirectStarted) return new Promise(function () {});
    redirectStarted = true;
    try {
      await msalApp.acquireTokenRedirect({ scopes: scopes });
    } catch (e) {
      redirectStarted = false;
      if (isInteractionInProgress(e)) throw signInBusyError();
      throw e;
    }
    return new Promise(function () {});
  }

  /* Graph permissions actually granted to this app in this tenant, read
     from the scp claim of a silently-acquired token (never a redirect —
     this feeds the Setup health check, which must not navigate away).
     null when no token could be read. */
  async function grantedScopes() {
    if (!msalApp || !account) return null;
    try {
      var r = await msalApp.acquireTokenSilent({ scopes: scopesFor(CONFIG.scopesReadOnly), account: account });
      return window.CheckpointLib.scopesFromAccessToken(r.accessToken);
    } catch (e) { return null; }
  }

  /* Incremental-consent token for the client's OWN Azure OpenAI resource
     (CONFIG.scopesAi, https://cognitiveservices.azure.com/.default) —
     requested the first time the AI assistant is actually used, exactly
     like scopesProvision/scopesMail above. Entra ID bearer auth only;
     ai.js never sees or sends an API key. This is the ONLY way ai.js
     acquires a token — it has no MSAL instance of its own. */
  async function aiToken() { return token(CONFIG.scopesAi); }

  /* Azure Resource Manager (1.205.0). connectAzure() asks for consent
     (a redirect, once); the scan only ever asks silently, so a scan never
     navigates away. */
  async function connectAzure() { return token(CONFIG.scopesAzure); }
  async function azureTokenSilent() {
    if (!msalApp || !account || !CONFIG.scopesAzure) return null;
    try { return (await msalApp.acquireTokenSilent({ scopes: CONFIG.scopesAzure, account: account })).accessToken; } catch (e) { return null; }
  }

  /* 1.307.0. Read-only Azure reads for Outside view, with the signed-in person's own Azure
     role (Reader is enough; the same connection the posture scan uses). One value list per
     resource type and subscription, null where that read failed on its own. Follows nextLink
     (at most 10 pages). Returns null when Azure has no sign-in available. */
  async function azureExposure() {
    var tok = await azureTokenSilent();
    if (!tok) return null;
    async function all(path) {
      var url = 'https://management.azure.com' + path, out = [], pages = 0;
      while (url && pages++ < 10) {
        var res = await fetch(url, { headers: { Authorization: 'Bearer ' + tok } });
        if (!res.ok) { var err = new Error('Azure ' + res.status); err.status = res.status; throw err; }
        var j = await res.json();
        out = out.concat(j.value || []);
        url = j.nextLink || '';
      }
      return out;
    }
    async function tryAll(path) { try { return await all(path); } catch (e) { return null; } }
    var subs = (await all('/subscriptions?api-version=2022-12-01')).filter(function (x) { return x.state === 'Enabled'; }).slice(0, 20);
    return Promise.all(subs.map(async function (sub) {
      var base = '/subscriptions/' + sub.subscriptionId + '/providers/';
      var r = await Promise.all([
        tryAll(base + 'Microsoft.Network/publicIPAddresses?api-version=2023-09-01'),
        tryAll(base + 'Microsoft.Network/networkSecurityGroups?api-version=2023-09-01'),
        tryAll(base + 'Microsoft.Storage/storageAccounts?api-version=2023-05-01'),
        tryAll(base + 'Microsoft.Sql/servers?api-version=2021-11-01'),
        tryAll(base + 'Microsoft.Web/sites?api-version=2023-12-01'),
        tryAll(base + 'Microsoft.KeyVault/vaults?api-version=2023-07-01')
      ]);
      var sql = null;
      if (r[3]) {
        sql = await Promise.all(r[3].slice(0, 25).map(async function (sv) {
          var rules = await tryAll(sv.id + '/firewallRules?api-version=2021-11-01');
          return { name: sv.name, publicNetworkAccess: sv.properties && sv.properties.publicNetworkAccess, rules: rules };
        }));
      }
      return { name: sub.displayName || sub.subscriptionId, publicIps: r[0], nsgs: r[1], storage: r[2], sql: sql, web: r[4], kv: r[5] };
    }));
  }
  /* One-click monitor setup (1.207.0). Permissions used only while a
     Global Administrator sets the monitor up, asked for in a pop-up at
     that moment and never part of everyday sign-in: AppRoleAssignment.
     ReadWrite.All and Application.Read.All to give the monitor's
     managed identity its read permissions, Sites.FullControl.All to
     grant it this one SharePoint site. */
  var MONITOR_SETUP_SCOPES = ['https://graph.microsoft.com/AppRoleAssignment.ReadWrite.All', 'https://graph.microsoft.com/Application.Read.All', 'https://graph.microsoft.com/Sites.FullControl.All'];
  async function popupToken(scopes) {
    try { return (await msalApp.acquireTokenSilent({ scopes: scopes, account: account })).accessToken; }
    catch (e) { return (await msalApp.acquireTokenPopup({ scopes: scopes, account: account })).accessToken; }
  }
  async function monitorSetupGraphToken() { return popupToken(MONITOR_SETUP_SCOPES); }
  async function azureTokenForSetup() { return popupToken(CONFIG.scopesAzure); }
  async function armRequest(method, path, tok, body) {
    var res = await fetch('https://management.azure.com' + path, {
      method: method,
      headers: Object.assign({ Authorization: 'Bearer ' + tok }, body ? { 'Content-Type': 'application/json' } : {}),
      body: body ? JSON.stringify(body) : undefined
    });
    var text = await res.text();
    var json = null; try { json = text ? JSON.parse(text) : null; } catch (e) { json = null; }
    if (!res.ok) {
      var msg = (json && json.error && (json.error.message || json.error.code)) || ('Azure ' + res.status);
      var err = new Error(msg); err.status = res.status; err.code = json && json.error && json.error.code; throw err;
    }
    return json;
  }
  async function graphWithToken(method, path, tok, body) {
    var res = await fetch('https://graph.microsoft.com/v1.0' + path, {
      method: method,
      headers: Object.assign({ Authorization: 'Bearer ' + tok }, body ? { 'Content-Type': 'application/json' } : {}),
      body: body ? JSON.stringify(body) : undefined
    });
    var text = await res.text();
    var json = null; try { json = text ? JSON.parse(text) : null; } catch (e) { json = null; }
    if (!res.ok) {
      var err = new Error((json && json.error && json.error.message) || ('Graph ' + res.status)); err.status = res.status; err.code = json && json.error && json.error.code; throw err;
    }
    return json;
  }
  async function arm(path, tok) {
    var res = await fetch('https://management.azure.com' + path, { headers: { Authorization: 'Bearer ' + tok } });
    if (!res.ok) { var err = new Error('Azure ' + res.status); err.status = res.status; throw err; }
    return res.json();
  }

  /* Bearer token for OUR OWN provisioning Lambda's caller-tenant check
     (lambda/provision.js's resolveCallerTenantId()) — the same
     scopesReadOnly token already granted at sign-in, exposed here so
     app.js can forward it as an Authorization header on the self-serve
     activation calls without reaching into this closure's private
     token() itself. Named for the scope it carries, same convention as
     aiToken()/signingToken() below. */
  async function readOnlyToken() { return token(CONFIG.scopesReadOnly); }

  /* Sign-in proof for OUR OWN activation endpoints (1.215.0): the Entra
     ID token, not a Graph access token. An ID token says who signed in
     and to which tenant, is issued to Checkpoint itself, and grants no
     access to Microsoft 365 data, so handing it to our server reveals
     nothing it could use against the tenant. Refreshed silently when it
     is within five minutes of expiry. null when none can be had without
     navigating away; the request then goes unsigned and is refused. */
  async function identityToken() {
    if (!msalApp || !account) return null;
    var fresh = function (t) {
      try {
        var p = JSON.parse(atob(String(t).split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
        return p.exp * 1000 > Date.now() + 5 * 60 * 1000;
      } catch (e) { return false; }
    };
    try {
      var r = await msalApp.acquireTokenSilent({ scopes: scopesFor(CONFIG.scopesReadOnly), account: account });
      if (r && r.idToken && fresh(r.idToken)) return r.idToken;
      r = await msalApp.acquireTokenSilent({ scopes: scopesFor(CONFIG.scopesReadOnly), account: account, forceRefresh: true });
      return r && r.idToken ? r.idToken : null;
    } catch (e) { return null; }
  }

  /* Incremental-consent token for OUR OWN optional signing endpoint
     (CONFIG.scopesSigning) — a small Azure Function in OUR tenant that
     holds the Ed25519 private key in Key Vault and signs an entitlement
     server-side, so the key itself never has to touch this browser. Only
     ever requested by the owner console's "New client" form, and only
     when CONFIG.signingEndpoint.url is actually configured (empty by
     default — see tools/ISSUANCE.md's "signing endpoint" section for the
     trade-off against the always-available CLI-copy path). Entra ID
     bearer auth against that Function's own app registration, scoped so
     only identities in OUR tenant can call it — never a client's. */
  async function signingToken() { return token(CONFIG.scopesSigning); }

  /* Retries `fetchOnce` (a callback performing exactly one HTTP attempt
     and returning its Response) while the response is throttled/
     transiently unavailable — isRetryableGraphStatus() (lib.js) — up to
     GRAPH_MAX_RETRIES times, honouring the server's own Retry-After
     header via graphRetryDelayMs() (lib.js). A posture scan fires
     dozens of Graph calls in quick succession, exactly the shape of
     workload Microsoft Graph throttles (429) — without this, that
     surfaced to a practitioner as checks silently degrading to "Manual"
     or a whole scan failing outright, on precisely the largest, busiest
     tenants most worth getting right. Every other error (400/401/403/
     404/...) is a real failure and returns on the first attempt,
     unchanged — retrying those would only repeat them.

     Deliberately generic (the retry MECHANICS don't care what's being
     fetched or how it's authenticated) rather than inlined into g()
     below, so this loop's own correctness — does it retry the right
     number of times, does it honour Retry-After, does it stop on a real
     error — can be tested directly (see window.Graph.__test) without
     needing a signed-in MSAL session, which g() itself can't run
     without. */
  var GRAPH_MAX_RETRIES = 3;
  async function fetchWithGraphRetry(fetchOnce, maxRetries) {
    var res, attempt = 0;
    var limit = typeof maxRetries === 'number' ? maxRetries : GRAPH_MAX_RETRIES;
    for (;;) {
      res = await fetchOnce();
      if (!window.CheckpointLib.isRetryableGraphStatus(res.status) || attempt >= limit) break;
      var delay = window.CheckpointLib.graphRetryDelayMs(res.headers.get('Retry-After'), attempt);
      await new Promise(function (resolve) { setTimeout(resolve, delay); });
      attempt++;
    }
    return res;
  }

  /* Failed Graph calls since the last takeGraphFailures(), for the
     check after each posture scan (app.js runScan): a wrong address or
     a permission Checkpoint never asked for is reported to Compliance365
     straight away instead of reaching a client as "Not licensed"
     (1.255.0). Address, status and Microsoft's error only: no tenant
     data, and capped. */
  var graphFailures = [];
  function recordGraphFailure(url, method, err) {
    if (graphFailures.length >= 200) return;
    graphFailures.push({ method: method, path: String(url).replace(/^https:\/\/graph\.microsoft\.com/, '').split('?')[0], status: err.status || 0, code: err.code || '', message: String(err.message || '').slice(0, 300) });
  }
  function takeGraphFailures() { var out = graphFailures; graphFailures = []; return out; }

  /* Minimal Graph fetch. path is relative to v1.0 unless it starts with
     http. opts.scopes overrides the default read-only token scope —
     pass CONFIG.scopesProvision for SharePoint calls, CONFIG.scopesMail
     for sendMail. See fetchWithGraphRetry() above for the throttling
     retry this wraps every call in. */
  async function g(path, opts) {
    opts = opts || {};
    var url = path.indexOf('http') === 0 ? path : 'https://graph.microsoft.com/v1.0' + path;
    var res = await fetchWithGraphRetry(async function () {
      var t = await token(opts.scopes);
      return fetch(url, {
        method: opts.method || 'GET',
        headers: Object.assign(
          { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' },
          opts.headers || {}
        ),
        body: opts.body ? JSON.stringify(opts.body) : undefined
      });
    }, opts.retries);
    if (res.status === 204) return null;
    /* Graph's error responses are normally JSON ({error:{code,message,
       innerError}}), but a malformed/oversized request can be rejected
       by a layer in front of Graph that returns an empty or HTML body
       instead — res.json() throwing there used to surface as a raw
       "Unexpected token" SyntaxError, hiding the real HTTP status
       behind a confusing parse error. Read the raw text first so a
       parse failure still reports the status/statusText, and the raw
       body (truncated) for anyone diagnosing it afterwards. */
    var text = await res.text();
    var j = null;
    try { j = text ? JSON.parse(text) : null; } catch (e) { /* handled below via the res.ok branch */ }
    if (!res.ok) {
      var errInfo = j && j.error;
      var errMsg = (errInfo && errInfo.message) || ('Graph error ' + res.status + ' ' + res.statusText);
      /* 1.269.0: a gateway in front of Graph can answer with an HTML page, even
         inside the JSON message. Never show markup; say what the status means. */
      var htmlBody = /^\s*<(!doctype|html|head|body)/i.test(String(errMsg)) || (!j && /^\s*<(!doctype|html|head|body)/i.test(text || ''));
      if (htmlBody) {
        errMsg = (res.status === 401 || res.status === 403)
          ? 'Microsoft refused the request (' + res.status + '). The signed-in account is missing a permission, or an administrator has not consented to it. Check the permissions listed in Integrations, then sign in again and rescan.'
          : 'Microsoft answered with an error page (' + res.status + ') instead of data. Run the scan again; if it repeats, send the error report.';
      }
      var err = new Error(errMsg);
      err.code = errInfo && errInfo.code;
      err.status = res.status;
      /* innerError commonly carries a request-id/date Microsoft support
         can correlate against server-side logs — the top-level message
         alone (e.g. a bare "Invalid request") is often too generic to
         diagnose from on its own. */
      err.requestId = errInfo && errInfo.innerError && (errInfo.innerError['request-id'] || errInfo.innerError.requestId);
      if (!j) err.rawBody = text ? text.slice(0, 500) : '(empty response body)';
      recordGraphFailure(url, opts.method || 'GET', err);
      throw err;
    }
    return j;
  }

  /* Page through a collection */
  /* Page-following loop, split out from gAll() for the same reason
     fetchWithGraphRetry() is split out of g(): the MECHANICS (does it
     follow @odata.nextLink, does it concatenate in order, does it stop)
     don't care how a page is fetched, and pulling them out lets them be
     exercised with a fake fetchPage callback instead of a signed-in
     MSAL session. See window.Graph.__test. */
  async function collectPages(firstUrl, fetchPage) {
    var out = [], url = firstUrl;
    while (url) {
      var j = await fetchPage(url);
      out = out.concat((j && j.value) || []);
      url = (j && j['@odata.nextLink']) || null;
    }
    return out;
  }

  async function gAll(path, opts) {
    return collectPages(path, function (url) { return g(url, opts); });
  }

  /* gAll with a hard row cap, for the one family of Graph resources in
     this app that is genuinely unbounded: the Entra sign-in log. Every
     other gAll() caller reads a configuration collection — policies,
     devices, labels, role assignments — whose size is bounded by how
     the tenant is set up, so following every nextLink is safe. A
     sign-in log is bounded by how much traffic the tenant receives,
     and a tenant under a credential-stuffing run against IMAP can have
     hundreds of thousands of rows in a 30-day window. Unbounded paging
     there would hang the scan on exactly the tenant that most needs
     the answer.

     Returns { rows, truncated } rather than a bare array, because a
     caller that cannot tell a complete result from a capped one will
     eventually report a capped one as complete. */
  async function gCapped(path, maxRows, opts) {
    var out = [], url = path, truncated = false;
    while (url) {
      var j = await g(url, opts);
      out = out.concat((j && j.value) || []);
      if (out.length >= maxRows) { truncated = !!(j && j['@odata.nextLink']); out = out.slice(0, maxRows); break; }
      url = (j && j['@odata.nextLink']) || null;
    }
    return { rows: out, truncated: truncated };
  }

  /* ==========================================================
     Capability detection — so the app is honest about what it can
     check in THIS tenant, rather than a posture check silently
     surfacing a raw Graph error as if it were a finding. Each probe is
     the cheapest possible call for that area ($top=1, response body
     discarded) — this is deliberately a separate, reusable concept
     from the real posture-check calls in runPostureChecks() below,
     even though a couple of them (Conditional Access, Secure Score)
     end up making an equivalent call twice in one scan when the
     capability IS available. That small duplication buys a single,
     well-tested "is this readable in this tenant" layer every caller
     (the Coverage card, the Dashboard summary, runPostureChecks
     itself) can share, instead of each reimplementing its own
     try/catch-and-guess.
     Cached for the lifetime of this page load ("per session" in the
     SPA sense — a fresh page load re-probes, same as every other piece
     of live tenant state this app holds only in memory). Call with
     force:true to re-probe (e.g. a manual "recheck" action). */
  var capabilitiesCache = null;
  /* Which service plans the tenant holds (1.265.0), or null when unreadable. */
  var lastLicencePlans = null;
  /* For the few reads Microsoft publishes only on beta (sensitivity labels). */
  var GRAPH_BETA = 'https://graph.microsoft.com/beta';
  var CAPABILITY_PROBES = [
    { key: 'conditionalAccess', plans: ['AAD_PREMIUM', 'AAD_PREMIUM_P2'], plansExact: true, label: 'Conditional Access', licence: 'Entra ID P1', path: '/identity/conditionalAccess/policies?$top=1',
      note: 'Conditional Access requires Entra ID P1 — MFA, legacy-authentication and privileged-role sign-in checks will show as Manual.' },
    { key: 'identityProtection', plans: ['AAD_PREMIUM_P2'], plansExact: true, label: 'Identity Protection', licence: 'Entra ID P2', path: '/identityProtection/riskyUsers?$top=1',
      note: 'Identity Protection requires Entra ID P2 — the risky-user check will show as Manual.' },
    { key: 'pim', plans: ['AAD_PREMIUM_P2'], plansExact: true, label: 'Privileged Identity Management', licence: 'Entra ID P2 or Microsoft 365 E5', path: '/roleManagement/directory/roleEligibilityScheduleInstances?$top=1',
      note: 'PIM requires Entra ID P2 (or Microsoft 365 E5) — the privileged-role-assignment check will show as Manual.' },
    { key: 'intune', plans: ['INTUNE_A'], plansExact: true, label: 'Intune device management', licence: 'Intune / Microsoft 365 Business Premium+', path: '/deviceManagement/managedDevices?$top=1',
      note: 'No accessible Intune device data — device compliance checks will show as Manual.' },
    { key: 'secureScore', label: 'Microsoft Secure Score', licence: 'Any Microsoft 365 plan with Secure Score', path: '/security/secureScores?$top=1',
      note: 'Secure Score is unavailable — patch, macro, logging, application-control, DLP, encryption and alerting checks will show as Manual.' },
    { key: 'sensitivityLabels', plans: ['MIP_S_CLP1', 'MIP_S_CLP2'], plansExact: false, label: 'Microsoft Purview sensitivity labels', licence: 'Microsoft Purview Information Protection (Microsoft 365 E5, or E3 + a compliance add-on)', notFoundMeansEmpty: true, path: GRAPH_BETA + '/me/security/informationProtection/sensitivityLabels',
      note: 'Sensitivity labels are unavailable — the classification/labelling check will show as Manual.' },
    { key: 'accessReviews', plans: ['AAD_PREMIUM_P2'], plansExact: false, label: 'Microsoft Entra Access Reviews', licence: 'Microsoft Entra ID Governance (Entra ID P2, or the Governance add-on)', path: '/identityGovernance/accessReviews/definitions?$top=1',
      note: 'Access Reviews requires Entra ID Governance — the periodic access-rights-review check will show as Manual.' },
    { key: 'sharePointSettings', label: 'SharePoint tenant sharing settings', licence: 'The signed-in user must hold the SharePoint Administrator (or Global Administrator) role', path: '/admin/sharepoint/settings?$select=sharingCapability',
      note: 'Reading tenant-wide SharePoint sharing settings needs the SharePoint Administrator role specifically — the external-sharing check will show as Manual for a Security Reader-level scan account.' },
    /* Microsoft Graph's /security/incidents is GA on v1.0 (it is the
       Defender XDR incident queue, not the older legacy alerts API).
       A tenant without a Defender XDR plan has no incident queue to
       read at all, so this probe distinguishes "no Defender" from
       "Defender, and genuinely nothing open" — which are the same empty
       array on the wire but opposite compliance answers. */
    { key: 'defenderXdr', plans: ['MTP', 'WINDEFATP', 'ATA', 'ATP_ENTERPRISE', 'THREAT_INTELLIGENCE'], plansExact: true, label: 'Microsoft Defender XDR incidents', licence: 'A Microsoft Defender XDR plan (Defender for Office/Endpoint/Identity, or Microsoft 365 E5)', path: '/security/incidents?$top=1',
      note: 'No readable Defender XDR incident queue — the incident-triage check will show as Manual. If incidents are handled in another product, record that on the check itself rather than leaving it unanswered.' },
    /* Priva subject rights requests. NOTE the /security path: the older
       /privacy/subjectRightsRequests node is deprecated and stopped
       returning data in March 2025, so anything still pointing there
       reads as an empty tenant rather than erroring — which would look
       exactly like "no requests" and quietly score a pass. */
    { key: 'defenderIdentity', plans: ['ATA'], plansExact: false, label: 'Microsoft Defender for Identity', licence: 'Microsoft Defender for Identity (included in Microsoft 365 E5)', path: '/security/identities/sensors',
      note: 'Defender for Identity sensor health is unavailable, so the identity-sensor check will show as Manual.' },
    { key: 'dlpPolicies', plans: ['MICROSOFTENDPOINTDLP', 'COMMUNICATIONS_DLP', 'EXCHANGE_S_ENTERPRISE', 'M365_ADVANCED_AUDITING'], plansExact: false, label: 'Microsoft Purview DLP policies', licence: 'Microsoft Purview Data Loss Prevention (Microsoft 365 E3 or E5)', path: GRAPH_BETA + '/me/informationProtection/dataLossPreventionPolicies',
      note: 'Purview DLP policies are unavailable to read, so the DLP policy check falls back to Secure Score.' },
    { key: 'ediscovery', plans: ['DATA_INVESTIGATIONS', 'EQUIVIO_ANALYTICS', 'LOCKBOX_ENTERPRISE'], plansExact: false, label: 'Microsoft Purview eDiscovery', licence: 'Microsoft Purview eDiscovery (Microsoft 365 E3 or E5)', path: '/security/cases/ediscoveryCases',
      note: 'eDiscovery cases are unavailable, so the eDiscovery check will show as Manual.' },
    { key: 'priva', label: 'Microsoft Priva subject rights requests', licence: 'Microsoft Priva (Subject Rights Requests)', path: '/security/subjectRightsRequests?$top=1',
      note: 'No readable subject rights request queue — the privacy-request check will show as Manual. If data subject requests are tracked in another system, record that on the check itself.' },
    { key: 'recordsManagement', plans: ['RECORDS_MANAGEMENT', 'INFO_GOVERNANCE'], plansExact: false, label: 'Microsoft Purview retention labels', licence: 'Microsoft Purview records management (Microsoft 365 E5, or E3 + a compliance add-on)', path: '/security/labels/retentionLabels',
      /* Microsoft answers a tenant without Purview records management
         with a bare 400 (Matt's own tenant, 20 Dec 2026). */
      licenceOn400: true,
      note: 'No readable retention labels — the retention/disposal check will show as Manual. Delegated access only: this endpoint has no application-permission equivalent, so an unattended scan cannot answer it either.' },
    /* Entra ID Governance's Lifecycle Workflows — GA on v1.0. Reading
       this also needs the signed-in user to hold Global Reader,
       Lifecycle Workflows Administrator, or Global Administrator
       specifically (Global Administrator is a superset of Global
       Reader for this API, so the common "admin runs the scan" case is
       unaffected); a Security Reader-level scan account sees Manual
       here, same shape as the SharePoint settings probe above. */
    { key: 'lifecycleWorkflows', label: 'Entra ID Governance Lifecycle Workflows', licence: 'Microsoft Entra ID Governance (Entra ID P2 + the Governance add-on, or Microsoft Entra Suite)', path: '/identityGovernance/lifecycleWorkflows/workflows?$top=1',
      note: 'Lifecycle Workflows requires Entra ID Governance — the joiner/leaver automation check will show as Manual.' },
    /* Entra sign-in logs. GA on v1.0 (/auditLogs/signIns), but reading
       them at all requires Entra ID P1 or P2 — a free/E1 tenant gets a
       clean 403 here rather than an empty list, which is exactly the
       distinction this probe exists to make: "no licence to see the
       log" and "a licensed tenant with no legacy sign-ins" are opposite
       compliance answers that look identical downstream.
       Deliberately a separate probe from 'conditionalAccess' despite
       sharing the P1 floor — the CA probe can succeed while this one
       403s, because reading sign-in logs also needs the signed-in user
       to hold Reports Reader, Security Reader, Security Administrator
       or Global Reader specifically. */
    { key: 'signInLogs', label: 'Entra ID sign-in logs', licence: 'Entra ID P1 or P2, and a role that can read reports (Reports Reader, Security Reader, Security Administrator or Global Reader)', path: '/auditLogs/signIns?$top=1',
      note: 'Sign-in logs are not readable — the observed-legacy-authentication check will show as Manual. Reading them needs Entra ID P1 and a reports-reading role; without both, the configuration-only legacy-authentication check above is the only answer available.' },
    /* Directory audit logs. Also GA on v1.0, and unlike sign-in logs
       these are available on every Entra tier — so a Manual here is
       almost always a missing role or an unconsented AuditLog.Read.All
       scope rather than a licensing gap. */
    { key: 'directoryAudits', label: 'Entra ID directory audit logs', licence: 'Any Entra ID tier, with a role that can read reports (Reports Reader, Security Reader, Security Administrator or Global Reader)', path: '/auditLogs/directoryAudits?$top=1',
      note: 'Directory audit logs are not readable — the privileged-role-change check will show as Manual. These are available on every Entra tier, so this is usually a missing reports-reading role rather than a licence gap.' },
    /* signInActivity on /users. Deliberately its OWN probe rather than
       being folded into the existing /users read the leaver and
       segregation-of-duties checks share: Graph rejects the WHOLE
       request when signInActivity is selected without Entra ID P1, so
       adding the field to that shared $select would take two working
       checks down on every free-tier tenant to add a third. A separate
       call costs one round trip and cannot regress anything. */
    { key: 'signInActivity', label: 'Entra ID sign-in activity on user accounts', licence: 'Entra ID P1 or P2, and a role that can read reports', path: '/users?$select=id,signInActivity&$top=1',
      note: 'Per-account sign-in activity is not readable — the dormant-account check will show as Manual. It needs Entra ID P1 and a reports-reading role; without it, the leaver check above still covers accounts that were actually disabled.' },
    /* The authentication methods registration report. Needs no premium
       licence — only the AuditLog.Read.All scope and a reports-reading
       role — so unlike the probe above, a Manual here is almost always
       consent or roles rather than tier. */
    /* Defender advanced hunting — POST /security/runHuntingQuery, GA on
       v1.0. The only GA route to Defender Vulnerability Management and
       Defender for Endpoint device state from Graph, which is why the
       'patch' check can finally stop name-matching Secure Score controls
       and the new 'edr-coverage' check exists at all. Probed with the
       cheapest real query rather than a GET, since the endpoint is an
       action: a tenant without Defender for Endpoint P2 (or the
       signed-in user without a Security Reader-level role) fails here,
       not halfway through a scan. */
    { key: 'threatHunting', label: 'Microsoft Defender advanced hunting', licence: 'Microsoft Defender for Endpoint P2 or Defender Vulnerability Management (Microsoft 365 E5 includes both), and a Security Reader-level role', path: '/security/runHuntingQuery',
      opts: { method: 'POST', body: { Query: 'DeviceInfo | take 1' } },
      note: 'Defender advanced hunting is not readable — endpoint sensor coverage will show as Manual and patch currency falls back to the weaker Secure Score signal.' },
    /* Attack simulation training — GA on v1.0. Defender for Office 365
       Plan 2 (included in Microsoft 365 E5). */
    { key: 'attackSimulation', label: 'Defender for Office 365 attack simulation training', licence: 'Microsoft Defender for Office 365 Plan 2 (Microsoft 365 E5 includes it)', path: '/security/attackSimulation/simulations?$top=1',
      note: 'Attack simulation training is not readable — the phishing-simulation check will show as Manual. Awareness training is still scored from the Checkpoint training register.' },
    { key: 'mfaRegistrationReport', label: 'Entra ID authentication methods registration report', licence: 'Any Entra ID tier, with a role that can read reports', path: '/reports/authenticationMethods/userRegistrationDetails?$top=1',
      note: 'The authentication methods registration report is not readable — the MFA-registration-coverage check will show as Manual. The Conditional Access MFA check above still reports what policy REQUIRES; only what users can actually do is unavailable.' }
  ];
  /* One run at a time: sign-in starts this early, and a second caller
     while it is still running waits for the same answer. */
  /* Licence results are remembered in this browser for a day, per
     signed-in account (they depend on the account's roles as well as
     the tenant's licences), so sign-in does not wait on fourteen Graph
     probes every time. A remembered answer is used straight away and
     the probes still run in the background; whatever relies on a
     licence actually being there (the posture scan, the set-up
     wizard's licence step) asks for the fresh answer with
     freshCapabilities(). Only available/not-available results are kept:
     no tenant data. */
  var CAP_STORE_PREFIX = 'cpCapabilities:';
  var CAP_STORE_TTL_MS = 24 * 60 * 60 * 1000;
  var capabilitiesInFlight = null, capabilitiesFromStore = false;
  function capStoreKey() { return account && account.homeAccountId ? CAP_STORE_PREFIX + account.homeAccountId : null; }
  function readStoredCapabilities() {
    var k = capStoreKey(); if (!k) return null;
    try {
      var v = JSON.parse(localStorage.getItem(k) || 'null');
      if (!v || !v.caps || typeof v.at !== 'number' || Date.now() - v.at > CAP_STORE_TTL_MS || Date.now() < v.at) return null;
      if (CAPABILITY_PROBES.some(function (p) { return !v.caps[p.key]; })) return null;
      return v.caps;
    } catch (e) { return null; }
  }
  function storeCapabilities(caps) {
    var k = capStoreKey(); if (!k) return;
    try { localStorage.setItem(k, JSON.stringify({ at: Date.now(), caps: caps })); } catch (e) { /* storage full or disabled */ }
  }
  function probeOnce() {
    if (!capabilitiesInFlight) {
      capabilitiesInFlight = probeCapabilities().then(function (out) {
        capabilitiesFromStore = false;
        /* A busy or failed answer is not remembered: the next sign-in asks again. */
        if (!Object.keys(out).some(function (k) { return out[k] && (out[k].status === 'busy' || out[k].status === 'error'); })) storeCapabilities(out);
        return out;
      }).finally(function () { capabilitiesInFlight = null; });
    }
    return capabilitiesInFlight;
  }
  async function detectCapabilities(force) {
    if (force) return probeOnce();
    if (capabilitiesCache) return capabilitiesCache;
    var stored = readStoredCapabilities();
    if (stored) {
      capabilitiesCache = stored; capabilitiesFromStore = true;
      probeOnce().catch(function () {});
      return stored;
    }
    return probeOnce();
  }
  /* The answer from the probes themselves, never the remembered one. */
  async function freshCapabilities() {
    if (capabilitiesCache && !capabilitiesFromStore && !capabilitiesInFlight) return capabilitiesCache;
    return probeOnce();
  }
  /* The background check started by a remembered answer, if one is
     still running, so app.js can swap in the fresh result. */
  function capabilitiesRefreshing() { return capabilitiesInFlight; }
  async function probeCapabilities() {
    var out = {};
    /* All probes at once, each tried once: a service the tenant is not
       licensed for often answers 503/504, and retrying that with back-off
       on every sign-in was most of the wait before the dashboard. */
    await Promise.all(CAPABILITY_PROBES.map(async function (p) {
      try {
        try { await g(p.path, Object.assign({ retries: 0 }, p.opts || {})); }
        catch (e1) {
          /* Throttled (429) or no answer at all: Microsoft did not say
             no, so ask once more before calling it unavailable. The
             reports endpoints behind four checks throttle hard, and two
             windows signing in together can trip it (1.246.0). */
          if (!(e1 && (e1.status === 429 || !e1.status))) throw e1;
          await new Promise(function (r) { setTimeout(r, 1500); });
          await g(p.path, Object.assign({ retries: 0 }, p.opts || {}));
        }
        out[p.key] = { key: p.key, label: p.label, licence: p.licence, available: true, status: 'available', note: '' };
      } catch (e) {
        if (e && (e.status === 429 || !e.status)) {
          out[p.key] = { key: p.key, label: p.label, licence: p.licence, available: false, status: 'busy', note: 'Microsoft 365 did not answer in time (busy or throttled), so this was not checked. Run the scan again in a few minutes.', error: e && e.message };
          return;
        }
        /* Graph's error shape for "this doesn't exist for this tenant"
           varies by endpoint — a 401/403 most often means the SIGNED-IN
           ACCOUNT lacks the role/access (a non-admin, or a genuinely
           unlicensed feature returning a permission-flavoured error),
           while other statuses (400/404/501-shaped) more often mean the
           underlying SERVICE isn't licensed at all. Either way it's
           surfaced as "not available" — the distinction only changes
           the status label, never whether dependent checks get skipped. */
        /* 1.267.0: a 404 "resource could not be found" on the signed-in user's
           own label list means no label policy is published to that account.
           The service answered, so the data source is available and empty. */
        if (p.notFoundMeansEmpty && e.status === 404) {
          out[p.key] = { key: p.key, label: p.label, licence: p.licence, available: true, status: 'available', note: '' };
          return;
        }
        var status = window.CheckpointLib.capabilityProbeStatus(e.status, e.code, e.message, p.licenceOn400);
        if (status === 'error') {
          out[p.key] = { key: p.key, label: p.label, licence: p.licence, available: false, status: 'error', note: 'Checkpoint could not check this: Microsoft 365 rejected the request (' + e.status + (e.code ? ' ' + e.code : '') + '). This is not a licensing answer. Run the scan again; if it repeats, send the message to Compliance365 support. ' + p.note, error: e.message };
          return;
        }
        /* Says which of the two it was, so a client can tell "my account
           lacks a role" from "we are not licensed" (1.246.0). */
        var why = status === 'noAccess'
          ? ' Microsoft 365 refused the signed-in account (' + e.status + '), which usually means it does not hold the role this needs, or a time-limited (PIM) role has ended.'
          : '';
        out[p.key] = { key: p.key, label: p.label, licence: p.licence, available: false, status: status, note: p.note + why, error: e.message };
      }
    }));
    /* 1.265.0: correct each failed probe with what the tenant is licensed for.
       "Not licensed" only when the plan is truly absent; a held plan that
       still fails is "not ready" (still provisioning, a role, or consent).
       Reading the licences is one call covered by Directory.Read.All; when it
       fails every probe keeps the answer it already had. */
    lastLicencePlans = null;
    try { lastLicencePlans = window.CheckpointLib.licencePlanSet((await g('/subscribedSkus', { retries: 0 })).value); } catch (eLic) { lastLicencePlans = null; }
    CAPABILITY_PROBES.forEach(function (p) {
      var c = out[p.key];
      if (!c || c.available) return;
      var wasRefused = c.status === 'noAccess' && !/not provisioned/i.test(String(c.error || ''));
      var notSetUp = /not provisioned|^Graph error 401/i.test(String(c.error || ''));
      /* 1.275.0: Defender for Identity. Graph Explorer shows the real cause: a 403 "Tenant is not
         onboarded" once the permission is accepted. A bare 401 with no message from Checkpoint
         means the Defender service refused our token, most often a permission not consented on
         the Checkpoint app. Say each plainly instead of the long two-cause text. */
      var mdiNote = null;
      if (p.key === 'defenderIdentity') {
        if (/not onboarded/i.test(String(c.error || ''))) mdiNote = 'This tenant is licensed for Defender for Identity but has not been onboarded to it. Open security.microsoft.com, go to Identities, and complete the first sign-in. Sensors are installed on domain controllers, so a cloud-only tenant shows no sensors. The dependent check shows as Manual until then.';
        else if (/^Graph error 401/i.test(String(c.error || ''))) mdiNote = 'Microsoft refused the Defender for Identity read with no message. Most often the SecurityIdentitiesHealth.Read.All permission is not consented on the Checkpoint app (Entra ID, App registrations, API permissions, Delegated, then Grant admin consent), then sign out and in. If it is consented, the tenant may not be onboarded to Defender for Identity yet (security.microsoft.com, Identities).';
      }
      var adj = window.CheckpointLib.capabilityLicenceStatus(c.status, lastLicencePlans, p);
      if (adj === c.status) return;
      c.status = adj;
      if (adj === 'notReady') {
        c.note = 'This tenant is licensed for it, but Microsoft 365 did not return data' + (c.error ? ' (' + String(c.error).slice(0, 140) + ')' : '') + '. A new licence can take up to a day to start working; after that, check the signed-in account\'s role and that the permission was consented. The dependent checks show as Manual until it answers.' + (wasRefused ? ' Microsoft refused the request, which usually means the permission has not been consented yet: sign out and back in and approve the prompt (tick "consent on behalf of your organisation" as an administrator), or ask an administrator to grant it in Entra ID, App registrations.' : '') + (notSetUp ? ' If the permission is already consented, the Defender service may simply not be set up for this tenant yet: open security.microsoft.com once as a Global Administrator and let it finish provisioning.' : '');
      } else if (adj === 'notLicensed') {
        c.note = 'Not licensed: needs ' + p.licence + '. The dependent checks show as Manual and are left out of the score.';
      }
      if (adj === 'notReady' && mdiNote) c.note = mdiNote;
    });
    var ordered = {};
    CAPABILITY_PROBES.forEach(function (p) { ordered[p.key] = out[p.key]; });
    out = ordered;
    capabilitiesCache = out;
    return out;
  }

  /* ==========================================================
     Three-role model — detects whether the signed-in user is a member of
     the "Checkpoint Viewers" or "Checkpoint Practitioners" SharePoint
     group set up for this tenant (see SETUP.md — Graph has no v1.0
     endpoint to CREATE or list-scope-assign classic SharePoint site
     groups, so that setup step is manual; this probe only reads Entra
     ID group membership, which Graph does support, via the same
     Directory.Read.All scope already consented at sign-in — no
     incremental consent needed). A cheap, read-only call, same shape as
     detectCapabilities() above: try, cache, fail soft.

     Neither Checkpoint group is anything close to universal — both are
     an opt-in a practitioner sets up by hand, and most tenants never
     will. Before the `restricted` branch below existed, that meant
     EVERY signed-in employee who wasn't explicitly a Viewer landed on
     the exact same full admin console as the practitioner running the
     tenant, just to acknowledge a policy or complete a training course.
     Rather than asking for a third group to maintain, `restricted` falls
     back to a signal that needs no Checkpoint-specific setup at all:
     does this person hold ANY Entra directory role? Checkpoint's
     practitioner console has no tenant-level blast radius — everything
     it writes goes to Checkpoint's own SharePoint lists, never to the
     directory — so the bar here is "some administrative footprint in
     this tenant", not "highly privileged"; a narrow role like Helpdesk
     Administrator counts, same as Global Administrator. This only runs
     when neither explicit group matched, so a tenant that HAS set up
     Viewers/Practitioners keeps exactly today's behaviour unchanged.

     SECURITY NOTE — read this before changing anything downstream of
     this function: the result here NEVER grants or restricts access to
     anything. It only tells app.js which nav items and buttons to show
     for a nicer, less noisy session — for a Viewer, or now for someone
     with no directory role who most likely isn't running this tenant's
     compliance programme. The actual enforcement is, and must always
     be, each SharePoint list's own permissions — set by the manual
     steps in SETUP.md, checked by SharePoint itself on every read/write
     Graph call this app makes. If this probe fails, returns stale data,
     or is bypassed entirely (e.g. by calling a Store method directly
     from the console), a genuine Viewer's write attempts still fail at
     SharePoint, and a "restricted" account can still reach anything
     SharePoint itself lets them reach — SharePoint, not this flag, is
     what's actually protecting the data. Never remove SharePoint-side
     permissions and rely on this flag instead. */
  var roleCache = null, roleInFlight = null;
  async function detectRole(force) {
    if (roleCache && !force) return roleCache;
    if (roleInFlight && !force) return roleInFlight;
    roleInFlight = probeRole();
    try { return await roleInFlight; } finally { roleInFlight = null; }
  }
  async function probeRole() {
    try {
      var groups = await gAll('/me/transitiveMemberOf/microsoft.graph.group?$select=displayName');
      var names = groups.map(function (grp) { return grp.displayName; });
      var isViewer = names.indexOf('Checkpoint Viewers') > -1;
      var isPractitioner = names.indexOf('Checkpoint Practitioners') > -1;
      if (isViewer || isPractitioner) {
        roleCache = { readOnly: isViewer && !isPractitioner, detected: true, restricted: false };
        return roleCache;
      }
      var roles = await gAll('/me/memberOf/microsoft.graph.directoryRole?$select=id');
      roleCache = { readOnly: false, detected: false, restricted: !(roles && roles.length) };
    } catch (e) {
      /* Directory.Read.All is already consented (it's in scopesReadOnly,
         requested at sign-in), so a failure here is almost always "this
         tenant hasn't set up the two Checkpoint groups yet" rather than
         a real permission problem — fail OPEN (full access) at this UI
         layer. Safe to fail open: see the note above, this flag only
         ever hides/disables buttons and nav items, it grants nothing. */
      roleCache = { readOnly: false, detected: false, restricted: false, error: e.message };
    }
    return roleCache;
  }

  /* ==========================================================
     Posture checks — each returns 'pass' | 'review' | 'fail' | 'manual'
     plus a human note. Checks Graph attempted but couldn't conclusively
     resolve return 'review'; checks with no Graph signal at all
     (CHECK_DEFS scored:false) return 'manual'. Neither is ever silently
     marked pass.
     ========================================================== */
  async function runPostureChecks(progress, settings, opts) {
    var results = {}, notes = {};
    /* The raw Graph response(s) behind each check, for Evidence auto-
       capture (app.js's runScan) to export as dated JSON files — kept
       separate from results/notes so nothing about the pass/review/
       fail/manual contract changes. Several check ids intentionally
       share the same underlying array (e.g. mfa-all/mfa-priv/legacy all
       evaluate the same Conditional Access policy list) — that's the
       real signal for all three, not a duplication bug. */
    var raw = {};
    function set(id, r, n) { results[id] = r; notes[id] = n || ''; if (progress) progress(id, r, n); }

    /* Per-client thresholds (see THRESHOLD_DEFS in store.js for the UI and
       rationale text) — a value missing from settings (older tenant, demo
       mode) falls back to the same default this check always used. */
    settings = settings || {};
    function num(key, def) {
      var v = settings[key];
      var n = (v !== undefined && v !== null && v !== '') ? Number(v) : NaN;
      return isNaN(n) ? def : n;
    }
    var maxGlobalAdmins = num('maxGlobalAdmins', 4);
    var maxGuests = num('maxGuests', 25);
    var maxPermanentPrivileged = num('maxPermanentPrivileged', 0);
    var deviceCompliancePassPct = num('deviceCompliancePassPct', 95);
    var deviceComplianceReviewPct = num('deviceComplianceReviewPct', 80);
    var riskyUsersReviewMax = num('riskyUsersReviewMax', 3);
    var incidentTriageDays = num('incidentTriageDays', 5);
    var deviceStaleDays = num('deviceStaleDays', 30);
    var auditLogWindowDays = num('auditLogWindowDays', 30);
    var deviceEncryptionPassPct = num('deviceEncryptionPassPct', 100);
    var deviceEncryptionReviewPct = num('deviceEncryptionReviewPct', 95);
    var dormantAccountDays = num('dormantAccountDays', 90);
    var dormantAccountReviewMax = num('dormantAccountReviewMax', 5);
    var mfaCoverageReviewPct = num('mfaCoverageReviewPct', 95);
    var patchExploitWindowDays = num('patchExploitWindowDays', 14);
    var edrCoverageReviewPct = num('edrCoverageReviewPct', 90);
    var phishSimCadenceDays = num('phishSimCadenceDays', 180);
    var phishSimMaxCompromisePct = num('phishSimMaxCompromisePct', 20);

    /* Consulted below so a licence/permission gap this tenant genuinely
       has (no Entra ID P2, no Intune, etc.) shows up as a clean,
       friendly 'manual' result — same contract as any other
       unautomatable check — instead of a raw Graph error surfacing as
       if it were a posture finding. Checks with no dependency here
       (admins, guests, riskyapps — all basic Directory.Read.All reads)
       are unaffected and keep trying/catching exactly as before. */
    var capabilities = await freshCapabilities();
    var licencePlanSet = lastLicencePlans;

    /* --- Conditional Access driven checks --- */
    var policies = [];
    var caFetchFailed = false;
    var securityDefaultsOn = null;
    if (!capabilities.conditionalAccess.available) {
      set('mfa-all', 'manual', capabilities.conditionalAccess.note);
      set('legacy', 'manual', capabilities.conditionalAccess.note);
      set('mfa-priv', 'manual', capabilities.conditionalAccess.note);
      set('ca-device', 'manual', capabilities.conditionalAccess.note);
      set('ca-sif', 'manual', capabilities.conditionalAccess.note);
      set('ca-tou', 'manual', capabilities.conditionalAccess.note);
      set('ca-cas', 'manual', capabilities.conditionalAccess.note);
      set('ca-insider', 'manual', capabilities.conditionalAccess.note);
      set('ca-location', 'manual', capabilities.conditionalAccess.note);
    } else {
      try {
        policies = (await g('/identity/conditionalAccess/policies')).value || [];
        /* No ENFORCED policy (none at all, or only report-only or disabled ones,
           1.264.0): ask whether Security defaults is on (1.262.0).
           Policy.Read.All already covers this. Unreadable stays null. */
        if (!policies.some(function (p) { return p.state === 'enabled'; })) {
          try { securityDefaultsOn = (await g('/policies/identitySecurityDefaultsEnforcementPolicy')).isEnabled === true; } catch (eSd) { securityDefaultsOn = null; }
        }
      } catch (e) {
        caFetchFailed = true;
        set('mfa-all', 'review', 'Could not read Conditional Access policies: ' + e.message);
      }
    }
    var sdOver = window.CheckpointLib.securityDefaultsOverride(policies.filter(function (p) { return p.state === 'enabled'; }).length, securityDefaultsOn, window.CheckpointLib.hasLicencePlan(licencePlanSet, ['AAD_PREMIUM', 'AAD_PREMIUM_P2']));
    if (sdOver) Object.keys(sdOver).forEach(function (id) { set(id, sdOver[id].result, sdOver[id].note); });
    var enabled = policies.filter(function (p) { return p.state === 'enabled'; });
    raw['mfa-all'] = raw['mfa-priv'] = raw['legacy'] = { conditionalAccessPolicies: policies };

    if (capabilities.conditionalAccess.available && !sdOver && (policies.length || results['mfa-all'] === undefined)) {
      var mfaPolicy = enabled.filter(function (p) {
        var grants = (p.grantControls && p.grantControls.builtInControls) || [];
        var users = (p.conditions && p.conditions.users && p.conditions.users.includeUsers) || [];
        var hasStrength = p.grantControls && p.grantControls.authenticationStrength;
        return (grants.indexOf('mfa') > -1 || hasStrength) && users.indexOf('All') > -1;
      }).sort(function (a, b) { return window.CheckpointLib.caPolicyNarrowing(a).length - window.CheckpointLib.caPolicyNarrowing(b).length; })[0];
      if (!mfaPolicy) {
        set('mfa-all', 'fail', 'No enabled CA policy requires MFA for all users');
      } else {
        var mfaCond = (mfaPolicy.conditions && mfaPolicy.conditions.users) || {};
        var exUsers = (mfaCond.excludeUsers || []).length;
        var exGroups = (mfaCond.excludeGroups || []).length;
        var exRoles = (mfaCond.excludeRoles || []).length;
        var exTotal = exUsers + exGroups + exRoles;
        var mfaNarrow = window.CheckpointLib.caPolicyNarrowing(mfaPolicy);
        if (mfaNarrow.length) {
          set('mfa-all', 'review', 'A policy requires MFA for all users, but it covers only part of sign-ins: ' + mfaNarrow.join(', ') + '. Check the policy covers every app and sign-in' + (exTotal > 0 ? '; ' + exTotal + ' principal(s)/group(s)/role(s) are also excluded' : ''));
        } else if (exTotal > 0) {
          set('mfa-all', 'review', 'MFA required for All users, but ' + exTotal + ' principal(s)/group(s)/role(s) excluded — verify break-glass only');
        } else {
          set('mfa-all', 'pass', 'Tenant-wide MFA policy found with no exclusions');
        }
      }

      var legacy = enabled.some(function (p) {
        var apps = (p.conditions && p.conditions.clientAppTypes) || [];
        var grants = (p.grantControls && p.grantControls.builtInControls) || [];
        /* 1.274.0 follow-up: the block must cover all users and all apps, not one group or one app. */
        var lgUsers = (p.conditions && p.conditions.users && p.conditions.users.includeUsers) || [];
        var lgApps = (p.conditions && p.conditions.applications && p.conditions.applications.includeApplications) || [];
        if (lgUsers.indexOf('All') === -1 || lgApps.indexOf('All') === -1) return false;
        return grants.indexOf('block') > -1 &&
          (apps.indexOf('exchangeActiveSync') > -1 || apps.indexOf('other') > -1);
      });
      set('legacy', legacy ? 'pass' : 'fail',
        legacy ? 'Legacy authentication is blocked by CA policy' : 'No CA policy blocks legacy authentication');

      var priv = enabled.some(function (p) {
        var roles = (p.conditions && p.conditions.users && p.conditions.users.includeRoles) || [];
        var strength = p.grantControls && p.grantControls.authenticationStrength;
        var grants = (p.grantControls && p.grantControls.builtInControls) || [];
        return roles.length > 0 && (strength || grants.indexOf('mfa') > -1);
      });
      /* authenticationStrength = genuinely phishing-resistant; plain MFA on roles = review */
      var privStrong = enabled.some(function (p) {
        var roles = (p.conditions && p.conditions.users && p.conditions.users.includeRoles) || [];
        var st = p.grantControls && p.grantControls.authenticationStrength;
        /* 1.274.0 follow-up: a strength only counts when it is provably phishing-resistant
           (built-in id ending 0004, or every allowed method is passkey, Windows Hello or a certificate). */
        var resistant = st && (/0004$/.test(String(st.id || '')) || (Array.isArray(st.allowedCombinations) && st.allowedCombinations.length > 0 &&
          st.allowedCombinations.every(function (x) { return /fido2|windowsHelloForBusiness|x509CertificateMultiFactor/.test(x); })));
        return roles.length > 0 && resistant;
      });
      set('mfa-priv', privStrong ? 'pass' : priv ? 'review' : 'fail',
        privStrong ? 'A phishing-resistant authentication-strength policy covers privileged roles'
          : priv ? 'Privileged roles require MFA, but Checkpoint could not confirm a phishing-resistant method (passkey, Windows Hello or certificate)'
          : 'No CA policy targets privileged directory roles');

      /* ca-device mines the SAME policy array above for a signal nothing
         was reading: whether cloud app access is gated on a compliant
         or hybrid-joined device. No new call, no new scope. */
      raw['ca-device'] = { conditionalAccessPolicies: policies };
      var caDevice = window.CheckpointLib.caDeviceComplianceResult(policies);
      set('ca-device', caDevice.result, caDevice.note);

      /* ca-sif and ca-tou mine sessionControls.signInFrequency and
         grantControls.termsOfUse off the same policy array — two more
         fields nothing was reading. No new call, no new scope. */
      raw['ca-sif'] = { conditionalAccessPolicies: policies };
      var caSif = window.CheckpointLib.caSignInFrequencyResult(policies);
      set('ca-sif', caSif.result, caSif.note);

      raw['ca-tou'] = { conditionalAccessPolicies: policies };
      var caTou = window.CheckpointLib.caTermsOfUseResult(policies);
      set('ca-tou', caTou.result, caTou.note);

      /* ca-cas (A.5.23 — cloud service governance) mines a fourth field
         off the same policy array: sessionControls.cloudAppSecurity. No
         new call, no new scope. */
      raw['ca-cas'] = { conditionalAccessPolicies: policies };
      var caCas = window.CheckpointLib.caCloudAppSecurityResult(policies);
      set('ca-cas', caCas.result, caCas.note);

      /* ca-insider (A.8.16) reads insiderRiskLevels off the same policy
         array. No new call, no new scope. */
      raw['ca-insider'] = { conditionalAccessPolicies: policies };
      var caInsider = window.CheckpointLib.caInsiderRiskResult(policies, window.CheckpointLib.hasLicencePlan(licencePlanSet, ['INSIDER_RISK_MANAGEMENT', 'INSIDER_RISK']));
      set('ca-insider', caInsider.result, caInsider.note);
      raw['ca-location'] = { conditionalAccessPolicies: policies };
      var caLoc = window.CheckpointLib.caLocationResult(policies);
      set('ca-location', caLoc.result, caLoc.note);
      var sdAdvice = window.CheckpointLib.securityDefaultsAdvice(policies.filter(function (p) { return p.state === 'enabled'; }).length, securityDefaultsOn);
      if (sdAdvice) { set('mfa-all', results['mfa-all'], notes['mfa-all'] + sdAdvice); set('legacy', results['legacy'], notes['legacy'] + sdAdvice); }
    }

    /* ca-risk reads the same policy array for Entra ID Protection's
       risk-based conditions (signInRiskLevels/userRiskLevels) — an
       Entra ID P2 feature, so it's gated on identityProtection the same
       way 'riskyusers' already is: a tenant without the licence gets
       'manual', never an invented failure. */
    if (sdOver) {
      /* already set from the Security defaults answer above */
    } else if (!capabilities.identityProtection.available) {
      set('ca-risk', 'manual', capabilities.identityProtection.note);
    } else if (!capabilities.conditionalAccess.available) {
      set('ca-risk', 'manual', capabilities.conditionalAccess.note);
    } else if (caFetchFailed) {
      /* The CA policy fetch above failed (mfa-all landed on 'review'
         from that catch) — an empty policies array here means "we
         don't know", not "no risk-based policy exists". */
      set('ca-risk', 'review', 'Could not read Conditional Access policies for risk-based analysis');
    } else {
      raw['ca-risk'] = { conditionalAccessPolicies: policies };
      var caRisk = window.CheckpointLib.caRiskBasedResult(policies);
      set('ca-risk', caRisk.result, caRisk.note);
    }

    /* --- Global admin count --- */
    var gaMembers = [];
    try {
      var role = await g("/directoryRoles(roleTemplateId='62e90394-69f5-4237-9190-012177145e10')/members?$select=id,displayName,userPrincipalName");
      gaMembers = role.value || [];
      raw['admins'] = { globalAdministrators: gaMembers };
      var n = gaMembers.length;
      set('admins', n <= maxGlobalAdmins ? 'pass' : n <= maxGlobalAdmins * 2 ? 'review' : 'fail',
        n + ' Global Administrator' + (n === 1 ? '' : 's') + ' (target ≤' + maxGlobalAdmins + ' — Microsoft recommends 2–4 emergency-access/Global Admin accounts)');
    } catch (e) {
      set('admins', 'review', 'Could not read directory roles: ' + e.message);
    }

    /* --- 1.265.0 batch A: tenant sign-in and guest settings. Both reads
       use Policy.Read.All, already requested. A failed read is Manual. */
    try {
      var amPol = await g('/policies/authenticationMethodsPolicy');
      raw['auth-methods'] = { authenticationMethodsPolicy: amPol };
      var am = window.CheckpointLib.authMethodsResult(amPol);
      set('auth-methods', am.result, am.note);
    } catch (eAm) { set('auth-methods', 'manual', 'Could not read the sign-in methods policy: ' + (eAm && eAm.message || eAm)); }
    try {
      var acrPol = await g('/policies/adminConsentRequestPolicy');
      raw['admin-consent-flow'] = { adminConsentRequestPolicy: acrPol };
      var acr = window.CheckpointLib.adminConsentFlowResult(acrPol);
      set('admin-consent-flow', acr.result, acr.note);
    } catch (eAcr) { set('admin-consent-flow', 'manual', 'Could not read the admin consent request settings: ' + (eAcr && eAcr.message || eAcr)); }
    try {
      var orgRes = await g('/organization?$select=technicalNotificationMails,securityComplianceNotificationMails,verifiedDomains');
      var orgRow = (orgRes.value || [])[0];
      var scon = window.CheckpointLib.securityContactsResult(orgRow);
      raw['security-contacts'] = { contactCount: scon.result === 'manual' ? 0 : ((orgRow.technicalNotificationMails || []).length + (orgRow.securityComplianceNotificationMails || []).length) };
      set('security-contacts', scon.result, scon.note);
    } catch (eSc) { set('security-contacts', 'manual', 'Could not read the organisation contact details: ' + (eSc && eSc.message || eSc)); }
    try {
      var xtPol = await g('/policies/crossTenantAccessPolicy/default');
      raw['xtenant-policy'] = { crossTenantAccessPolicyDefault: xtPol };
      var xt = window.CheckpointLib.crossTenantPolicyResult(xtPol);
      set('xtenant-policy', xt.result, xt.note);
    } catch (eXt) { set('xtenant-policy', 'manual', 'Could not read the cross-tenant access policy: ' + (eXt && eXt.message || eXt)); }
    try {
      var authz = await g('/policies/authorizationPolicy');
      raw['user-consent'] = { authorizationPolicy: authz };
      var uc = window.CheckpointLib.userConsentResult(authz);
      set('user-consent', uc.result, uc.note);
      var ac = window.CheckpointLib.appCreationResult(authz);
      set('app-creation', ac.result, ac.note);
      var ec = window.CheckpointLib.externalCollabResult(authz);
      set('external-collab', ec.result, ec.note);
    } catch (eAz) {
      set('user-consent', 'manual', 'Could not read the tenant authorization policy: ' + (eAz && eAz.message || eAz));
      set('app-creation', 'manual', 'Could not read the tenant authorization policy: ' + (eAz && eAz.message || eAz));
      set('external-collab', 'manual', 'Could not read the tenant authorization policy: ' + (eAz && eAz.message || eAz));
    }

    /* --- Emergency access (break-glass) accounts (1.205.0): the Global
       Administrators just read, against the enabled CA policies that
       require MFA for all users (already fetched above). Members of
       excluded groups cost one call per group, at most 10 groups. */
    if (!capabilities.conditionalAccess.available) {
      set('break-glass', 'manual', capabilities.conditionalAccess.note);
    } else if (caFetchFailed || !gaMembers.length) {
      set('break-glass', 'manual', 'Conditional Access policies or Global Administrators could not be read.');
    } else {
      var mfaAllPolicies = enabled.filter(function (p) {
        var grants = (p.grantControls && p.grantControls.builtInControls) || [];
        var inc = (p.conditions && p.conditions.users && p.conditions.users.includeUsers) || [];
        return (grants.indexOf('mfa') > -1 || (p.grantControls && p.grantControls.authenticationStrength)) && inc.indexOf('All') > -1;
      });
      var exGroups = {};
      mfaAllPolicies.forEach(function (p) { ((p.conditions && p.conditions.users && p.conditions.users.excludeGroups) || []).forEach(function (gid) { exGroups[gid] = []; }); });
      await Promise.all(Object.keys(exGroups).slice(0, 10).map(async function (gid) {
        try { exGroups[gid] = (await gAll('/groups/' + gid + '/transitiveMembers?$select=id')).map(function (m) { return m.id; }); } catch (e) { /* unreadable group: its members are not counted as excluded */ }
      }));
      var bg = window.CheckpointLib.breakGlassResult(gaMembers, mfaAllPolicies, exGroups, securityDefaultsOn);
      raw['break-glass'] = { accounts: bg.accounts };
      set('break-glass', bg.result, bg.note);
    }

    /* --- PIM: permanent vs eligible privileged role assignments.
       roleAssignmentScheduleInstances covers every currently-active
       assignment, whether it's a standing permanent grant
       (assignmentType 'Assigned') or a temporary activation from an
       eligible assignment (assignmentType 'Activated') — only the
       former counts as "permanent" here. Configurable thresholds below:
       a handful of permanent privileged assignments is normal (service
       accounts, break-glass), a large number suggests PIM isn't
       actually being used for day-to-day privileged access. */
    if (!capabilities.pim.available) {
      set('pim', 'manual', capabilities.pim.note);
    } else {
      try {
        var PIM_PASS_THRESHOLD = maxPermanentPrivileged, PIM_REVIEW_THRESHOLD = maxPermanentPrivileged + 3;
        var permInstances = await gAll('/roleManagement/directory/roleAssignmentScheduleInstances?$select=id,assignmentType,roleDefinitionId');
        var eligInstances = await gAll('/roleManagement/directory/roleEligibilityScheduleInstances?$select=id,roleDefinitionId');
        /* 1.274.0 follow-up: count only roles Microsoft marks isPrivileged. Every role (Directory
           Readers and so on) used to count. If the role list cannot be read, keep the old count. */
        try {
          var privRoleIds = {};
          (await gAll(GRAPH_BETA + '/roleManagement/directory/roleDefinitions?$select=id,isPrivileged')).forEach(function (d) { if (d && d.isPrivileged === true) privRoleIds[d.id] = true; });
          if (Object.keys(privRoleIds).length) {
            permInstances = permInstances.filter(function (i) { return privRoleIds[i.roleDefinitionId]; });
            eligInstances = eligInstances.filter(function (i) { return privRoleIds[i.roleDefinitionId]; });
          }
        } catch (ePr) { /* unreadable role list: all roles, as before */ }
        raw['pim'] = { permanentAssignments: permInstances, eligibleAssignments: eligInstances };
        var permanentCount = permInstances.filter(function (i) { return i.assignmentType === 'Assigned'; }).length;
        var eligibleCount = eligInstances.length;
        var totalPrivileged = permanentCount + eligibleCount;
        if (totalPrivileged === 0) {
          set('pim', 'review', 'No privileged role assignments found — could not determine PIM usage');
        } else {
          var pimStatus = permanentCount <= PIM_PASS_THRESHOLD ? 'pass' : permanentCount <= PIM_REVIEW_THRESHOLD ? 'review' : 'fail';
          set('pim', pimStatus, eligibleCount + ' of ' + totalPrivileged + ' privileged assignment(s) are eligible (PIM); ' + permanentCount + ' remain permanent (target ≤' + maxPermanentPrivileged + ' permanent — Microsoft recommends privileged roles be eligible via PIM rather than standing assignments)');
        }
      } catch (e) {
        set('pim', 'review', 'PIM not licensed or not readable: ' + e.message);
      }
    }

    /* --- Guest / external user count --- */
    try {
      var guests = await gAll("/users?$filter=userType eq 'Guest'&$select=id,displayName,userPrincipalName,mail,createdDateTime&$top=999");
      raw['guests'] = { guestUsers: guests };
      var gn = guests.length;
      set('guests', gn <= maxGuests ? 'pass' : gn <= maxGuests * 3 ? 'review' : 'fail',
        gn + ' guest user' + (gn === 1 ? '' : 's') + ' in the directory (target ≤' + maxGuests + ')');
    } catch (e) {
      set('guests', 'review', 'Could not read guest users: ' + e.message);
    }

    /* --- Leaver hygiene (A.5.11 / A.6.5 / A.5.18) ---

       No new scope and no new licence: Directory.Read.All and
       RoleManagement.Read.Directory are both already granted at sign-in,
       and both endpoint shapes below are ones this file already calls
       elsewhere (the guest check reads /users with a $select, the admin
       check reads /directoryRoles/{...}/members).

       Role membership is gathered per activated role rather than via
       $expand, because the per-role members call is the shape already
       proven to work here. Activated directory roles are typically a few
       dozen at most, and a role whose members cannot be read is skipped
       rather than failing the whole check — a partial privileged set can
       only ever under-report, never invent a finding. */
    /* roleMembersByUser is gathered once here and reused by BOTH the
       leaver check below (flattened to a privileged/not-privileged set,
       its own long-standing shape) and the segregation-of-duties check
       right after it (which needs the per-role names a flat set can't
       give it) — same directory-role/members calls either way, so this
       computes it once rather than twice. */
    var roleMembersByUser = {};
    var roleReadError = '';
    try {
      var allUsers = await gAll('/users?$select=id,displayName,userPrincipalName,accountEnabled,userType,assignedLicenses&$top=999');
      var privilegedIds = {};
      try {
        var roles = await gAll('/directoryRoles?$select=id,displayName');
        for (var ri = 0; ri < roles.length; ri++) {
          try {
            var mem = await gAll('/directoryRoles/' + roles[ri].id + '/members?$select=id,displayName,userPrincipalName');
            for (var mi = 0; mi < mem.length; mi++) {
              if (!mem[mi].id) continue;
              privilegedIds[mem[mi].id] = true;
              var entry = roleMembersByUser[mem[mi].id] || (roleMembersByUser[mem[mi].id] = { name: mem[mi].displayName || mem[mi].userPrincipalName || mem[mi].id, roles: [], odataType: mem[mi]['@odata.type'] || '' });
              entry.roles.push(roles[ri].displayName);
            }
          } catch (e) { roleReadError = roleReadError || e.message; /* skip this role — see note above on under-reporting */ }
        }
      } catch (e) { roleReadError = e.message; /* no role data at all: the licence half of the check still stands */ }

      var lh = window.CheckpointLib.leaverHygieneResult(allUsers, privilegedIds);
      raw['leaver'] = { disabled: lh.disabled, licensed: lh.licensed, privileged: lh.privileged };
      set('leaver', lh.result,
        lh.disabled === 0
          ? 'Not assessed: there are no disabled member accounts to inspect, so this shows nothing about how leavers are handled. Confirm your leaver process (and that departed staff accounts were disabled) yourself.'
          : lh.disabled + ' disabled account(s)' +
            (lh.privileged ? '; ' + lh.privileged + ' STILL HOLD a privileged directory role' : '') +
            (lh.licensed ? '; ' + lh.licensed + ' still hold a paid licence — confirm each is a deliberate retention rather than an unfinished offboarding' : '') +
            (!lh.privileged && !lh.licensed ? ', none retaining licences or privileged roles' : ''));
    } catch (e) {
      set('leaver', 'review', 'Could not read directory accounts: ' + e.message);
    }

    /* --- Segregation of duties (A.5.3) — Privileged Role Administrator
       held alongside any other privileged role. Same roleMembersByUser
       gathered just above for the leaver check; 'manual' rather than a
       guessed pass if that gathering came back empty (no role data
       readable at all, not "checked and found clean"). */
    if (!Object.keys(roleMembersByUser).length) {
      set('sod', 'manual', 'Could not read directory role membership — see the leaver check above for the same underlying read.' + (roleReadError ? ' First error: ' + roleReadError : ''));
    } else {
      var sod = window.CheckpointLib.segregationOfDutiesResult(roleMembersByUser);
      raw['sod'] = { offenders: sod.offenders };
      set('sod', sod.result, sod.note);
    }

    /* --- Risky users (Identity Protection — requires AAD Premium P2) --- */
    if (!capabilities.identityProtection.available) {
      set('riskyusers', 'manual', capabilities.identityProtection.note);
    } else {
      try {
        var risky = await gAll("/identityProtection/riskyUsers?$filter=riskState eq 'atRisk'&$select=id,userDisplayName,riskLevel,riskState,riskLastUpdatedDateTime");
        /* 1.274.0 follow-up: a confirmed compromised user is worse than an at-risk one and was missed. */
        var compromised = await gAll("/identityProtection/riskyUsers?$filter=riskState eq 'confirmedCompromised'&$select=id,userDisplayName,riskLevel,riskState,riskLastUpdatedDateTime");
        raw['riskyusers'] = { riskyUsers: risky.concat(compromised) };
        var rn = risky.length + compromised.length;
        set('riskyusers', compromised.length ? 'fail' : rn === 0 ? 'pass' : rn <= riskyUsersReviewMax ? 'review' : 'fail',
          rn + ' risky user(s) currently flagged and unresolved (review threshold: ' + riskyUsersReviewMax + ')' + (compromised.length ? '. ' + compromised.length + ' confirmed compromised: reset the password and revoke sessions now' : ''));
      } catch (e) {
        set('riskyusers', 'review', 'Identity Protection not licensed or not readable: ' + e.message);
      }
    }

    /* --- Intune device compliance --- */
    if (!capabilities.intune.available) {
      set('device', 'manual', capabilities.intune.note);
      set('compliance-policy', 'manual', capabilities.intune.note);
      set('device-config', 'manual', capabilities.intune.note);
      set('device-checkin', 'manual', capabilities.intune.note);
      set('device-encryption', 'manual', capabilities.intune.note);
      set('device-jailbroken', 'manual', capabilities.intune.note);
    } else {
      var fleetEmpty = false;
      var cfgsForUpdates = null;
      try {
        /* lastSyncDateTime, isEncrypted and jailBroken are added to the
           existing $select rather than fetched separately — same call,
           same permission, three more fields, and they power the
           device-checkin, device-encryption and device-jailbroken
           checks below. All three are GA on Graph v1.0's managedDevice
           resource. */
        var devs = await gAll('/deviceManagement/managedDevices?$select=id,deviceName,operatingSystem,complianceState,lastSyncDateTime,isEncrypted,jailBroken&$top=999');
        raw['device'] = { managedDevices: devs };
        if (!devs.length) {
          fleetEmpty = true;
          set('device', 'manual', 'No Intune-managed devices found. Not assessed: there is nothing to measure until devices are enrolled.');
          set('device-checkin', 'manual', 'No Intune-managed devices found. Not assessed: there is nothing to measure until devices are enrolled.');
          set('device-encryption', 'manual', 'No Intune-managed devices found');
          set('device-jailbroken', 'manual', 'No Intune-managed devices found');
        } else {
          var ok = devs.filter(function (d) { return d.complianceState === 'compliant'; }).length;
          var pct = Math.round(ok / devs.length * 100);
          set('device', pct >= deviceCompliancePassPct ? 'pass' : pct >= deviceComplianceReviewPct ? 'review' : 'fail',
            pct + '% of ' + devs.length + ' devices compliant (target ≥' + deviceCompliancePassPct + '%, review ≥' + deviceComplianceReviewPct + '%)');

          /* A device that has not contacted Intune in weeks is not
             managed in any meaningful sense — it is not receiving
             policy, configuration or updates, and its last reported
             compliance state is stale evidence rather than current
             evidence. That is a distinct finding from "reported
             non-compliant", which is why it is its own check: a fleet
             can read 100% compliant precisely BECAUSE the
             non-compliant devices stopped checking in. */
          var dc = window.CheckpointLib.deviceCheckinResult(devs, deviceStaleDays, Date.now());
          raw['device-checkin'] = { total: dc.total, stale: dc.stale, never: dc.never, staleDays: deviceStaleDays };
          set('device-checkin', dc.result,
            dc.stale || dc.never
              ? dc.stale + ' of ' + dc.total + ' device(s) have not checked in for over ' + deviceStaleDays + ' days' +
                (dc.never ? ' (' + dc.never + ' never have)' : '') + ' — their compliance state is stale evidence'
              : 'All ' + dc.total + ' managed device(s) checked in within ' + deviceStaleDays + ' days');

          /* Disk encryption. Intune's own compliance state does NOT
             answer this — a tenant whose compliance policy never
             required encryption reports 100% compliant with an
             unencrypted fleet, which is exactly the gap worth closing
             and exactly why this is a separate check rather than a
             detail of 'device'. */
          var enc = window.CheckpointLib.deviceEncryptionResult(devs, deviceEncryptionPassPct, deviceEncryptionReviewPct);
          raw['device-encryption'] = { total: enc.total, known: enc.known, encrypted: enc.encrypted, unencrypted: enc.unencrypted, unknown: enc.unknown, pct: enc.pct, unencryptedNames: enc.unencryptedNames };
          set('device-encryption', enc.result,
            enc.result === 'manual'
              ? 'No managed device reports an encryption state — this is "not visible" rather than "not encrypted". Record how disk encryption is verified if it is managed outside Intune.'
              : enc.pct + '% of ' + enc.known + ' device(s) reporting encryption state are encrypted (target ≥' + deviceEncryptionPassPct + '%, review ≥' + deviceEncryptionReviewPct + '%)' +
                (enc.unencrypted
                  ? ' — ' + enc.unencrypted + ' UNENCRYPTED' + (enc.unencryptedNames.length <= 5 ? ': ' + enc.unencryptedNames.join(', ') : '')
                  : '') +
                (enc.unknown ? '. ' + enc.unknown + ' further device(s) do not report the field and are excluded rather than counted against you.' : ''));

          /* Jailbroken/rooted mobile devices. Scoped to iOS/Android in
             lib.js, and 'manual' for a fleet with none — see
             jailbrokenDeviceResult()'s comment. */
          var jb = window.CheckpointLib.jailbrokenDeviceResult(devs);
          raw['device-jailbroken'] = { mobile: jb.mobile, known: jb.known, jailbroken: jb.jailbroken, unknown: jb.unknown, names: jb.names };
          set('device-jailbroken', jb.result,
            jb.result === 'manual'
              ? (jb.mobile
                  ? jb.mobile + ' mobile device(s) enrolled but none report a jailbreak/root state — not visible rather than clean.'
                  : 'No iOS or Android devices are enrolled, so there is no jailbreak/root exposure to measure here.')
              : (jb.jailbroken
                  ? jb.jailbroken + ' of ' + jb.mobile + ' mobile device(s) report as JAILBROKEN/ROOTED' +
                    (jb.names.length <= 5 ? ': ' + jb.names.join(', ') : '') +
                    ' — the compliance state these devices report cannot be trusted, because the controls asserting it can be defeated locally.'
                  : 'None of ' + jb.known + ' mobile device(s) reporting a jailbreak/root state are compromised' +
                    (jb.unknown ? ' (' + jb.unknown + ' further device(s) do not report it)' : ''))); 
        }
      } catch (e) {
        set('device', 'review', 'Could not read Intune devices: ' + e.message);
        set('device-checkin', 'review', 'Could not read Intune devices: ' + e.message);
        set('device-encryption', 'review', 'Could not read Intune devices: ' + e.message);
        set('device-jailbroken', 'review', 'Could not read Intune devices: ' + e.message);
      }

      /* --- Device configuration profiles (A.8.9 configuration management)

         Uses DeviceManagementConfiguration.Read.All, which this app has
         requested at sign-in since long before tonight but never
         actually spent — a granted permission doing nothing.

         IMPORTANT: this check can pass or stay manual, but it can never
         FAIL on an empty result, and that is not timidity. Modern Intune
         tenants increasingly configure everything through the Settings
         Catalog (/deviceManagement/configurationPolicies), which is
         still BETA-only on Graph and therefore off-limits here. A
         Settings-Catalog-only tenant is thoroughly configured and would
         return zero classic profiles, so scoring absence as a failure
         would be a false accusation against exactly the tenants doing
         it the newer way. Absence means "cannot see", which is
         'manual'. */
      try {
        var cfgs = await g('/deviceManagement/deviceConfigurations?$select=id,displayName&$top=50');
        var cfgCount = (cfgs.value || []).length;
        /* 1.278.0: Settings Catalog policies are beta-only. If that read fails, behave as before. */
        var catCount = null;
        try { catCount = (await gAll(GRAPH_BETA + '/deviceManagement/configurationPolicies?$select=id,name&$top=100')).length; } catch (eCat) { catCount = null; }
        cfgsForUpdates = cfgs.value || [];
        raw['device-config'] = { profiles: cfgCount, settingsCatalog: catCount };
        set('device-config', (cfgCount + (catCount || 0)) > 0 ? 'pass' : 'manual',
          (cfgCount + (catCount || 0)) > 0
            ? cfgCount + ' classic device configuration profile(s)' + (catCount === null ? '' : ' and ' + catCount + ' Settings Catalog polic' + (catCount === 1 ? 'y' : 'ies')) + ' deployed (showing first page)'
            : 'No classic device configuration profiles' + (catCount === 0 ? ' and no Settings Catalog policies were found' : ' found, and Settings Catalog policies could not be read') + '. This is "not visible" rather than "not configured" — record how devices are configured if it is done that way.');
      } catch (e) {
        set('device-config', 'review', 'Could not read Intune device configuration profiles: ' + e.message);
      }

      try {
        var pols = await g('/deviceManagement/deviceCompliancePolicies?$select=id,displayName&$top=50');
        raw['compliance-policy'] = { compliancePolicies: pols.value || [] };
        var polCount = (pols.value || []).length;
        set('compliance-policy', polCount > 0 ? 'pass' : fleetEmpty ? 'manual' : 'fail', polCount > 0 ? polCount + ' compliance polic' + (polCount === 1 ? 'y' : 'ies') + ' configured (showing first page)' : fleetEmpty ? 'No Intune device compliance policies found, and no devices are enrolled yet, so nothing is assessed. Set the policies up before the first device is enrolled.' : 'No Intune device compliance policies found');
      } catch (e) {
        set('compliance-policy', 'review', 'Could not read Intune compliance policies: ' + e.message);
      }
    }

    /* --- Risky OAuth app grants (high-privilege scopes) --- */
    try {
      var grants = await gAll('/oauth2PermissionGrants?$select=clientId,resourceId,scope,consentType&$top=999');
      var highPriv = ['Directory.ReadWrite.All', 'Mail.ReadWrite', 'Mail.Send', 'Files.ReadWrite.All', 'Sites.FullControl.All', 'User.ReadWrite.All'];
      var riskyGrants = grants.filter(function (g2) {
        var scopes = (g2.scope || '').split(' ');
        return scopes.some(function (s) { return highPriv.indexOf(s) > -1; });
      });

      /* Resolve the app NAME behind each risky grant — otherwise a
         finding names nothing but a clientId GUID, which is useless to
         whoever has to act on it. Only the risky subset is resolved
         (a handful of grants, not all of them: most tenants have dozens
         of low-privilege consents nobody needs named), one direct
         GET /servicePrincipals/{id} per distinct clientId under the
         Directory.Read.All this app already holds — no new scope, no
         batch $filter query (and its ConsistencyLevel header
         requirements) to get wrong. A failed lookup is skipped, never
         invented: an unresolved app shows its id, not a guessed name. */
      var appNames = {}, appOwners = {}, ownClientIds = {}, appIdOf = {};
      var riskyClientIds = riskyGrants.map(function (g2) { return g2.clientId; })
        .filter(function (id, i, arr) { return id && arr.indexOf(id) === i; });
      for (var ci = 0; ci < riskyClientIds.length; ci++) {
        try {
          var sp = await g('/servicePrincipals/' + riskyClientIds[ci] + '?$select=id,appId,displayName,verifiedPublisher,appOwnerOrganizationId');
          appOwners[riskyClientIds[ci]] = sp && sp.appOwnerOrganizationId;
          appIdOf[riskyClientIds[ci]] = sp && sp.appId ? String(sp.appId).toLowerCase() : '';
          if (sp && sp.appId && CONFIG.clientId && String(sp.appId).toLowerCase() === String(CONFIG.clientId).toLowerCase()) ownClientIds[riskyClientIds[ci]] = true;
          var desc = window.CheckpointLib.describeServicePrincipal(sp);
          if (desc) appNames[riskyClientIds[ci]] = desc;
        } catch (e) { /* skip this app — under-report, never invent */ }
      }
      /* 1.276.0: apps owned by Microsoft itself (Graph Explorer, SharePoint Online Web Client
         Extensibility and so on) are not third-party risk. They are left out of the Fail count
         and mentioned separately. */
      var MS_TENANTS = ['f8cdef31-a31e-4b4a-93e4-5f571e91255a', '72f988bf-86f1-41af-91ab-2d7cd011db47'];
      /* Exact Microsoft app IDs (from Microsoft's first-party apps page) whose owner tenant is not
         one of the two documented ones. Graph Explorer reads as owned by cdc5aeea-... in a live
         tenant, a tenant Microsoft does not document, so that tenant is NOT trusted as a whole. */
      var MS_APP_IDS = ['de8bc8b5-d9f9-48b1-a8ad-b748da725064'];
      var msClientIds = {};
      Object.keys(appOwners).forEach(function (cid) { if (MS_TENANTS.indexOf(String(appOwners[cid]).toLowerCase()) !== -1 || MS_APP_IDS.indexOf(appIdOf[cid]) !== -1) msClientIds[cid] = true; });
      var msGrantCount = riskyGrants.filter(function (g2) { return msClientIds[g2.clientId]; }).length;
      riskyGrants = riskyGrants.filter(function (g2) { return !msClientIds[g2.clientId]; });
      /* 1.278.0: Checkpoint's own admin-consented grants are listed separately (scopes and write
         access stated), not counted as third-party risk. A user-consented one stays counted. */
      var ownSummary = window.CheckpointLib.ownAppGrantSummary(riskyGrants, ownClientIds);
      riskyGrants = riskyGrants.filter(function (g2) { return ownSummary.admin.indexOf(g2) === -1; });
      var riskyGrantCount = riskyGrants.length;
      var unmatchedMsPublisher = [];
      Object.keys(appNames).forEach(function (cid) {
        if (!msClientIds[cid] && !ownClientIds[cid] && /verified: Microsoft Corporation\)/.test(appNames[cid]) && appOwners[cid]) {
          unmatchedMsPublisher.push(appNames[cid].replace(/ \(verified.*$/, '') + ' is verified as Microsoft Corporation but its owner tenant is ' + appOwners[cid]);
        }
      });
      var msNote = msGrantCount ? ' (' + msGrantCount + ' more high-privilege grant(s) belong to Microsoft\'s own apps and are not counted)' : '';
      var namesFor = function (list) {
        return list.map(function (g2) { return appNames[g2.clientId]; }).filter(Boolean)
          .filter(function (n, i, arr) { return arr.indexOf(n) === i; });
      };

      raw['riskyapps'] = { oauthGrants: grants, appNames: appNames };
      var riskyNames = namesFor(riskyGrants);
      set('riskyapps', riskyGrantCount === 0 ? 'pass' : riskyGrantCount <= 3 ? 'review' : 'fail',
        riskyGrantCount + ' app grant(s) with a high-privilege scope (of ' + grants.length + ' total grants)' +
        (riskyNames.length ? ': ' + riskyNames.join(', ') : '') + msNote + ownSummary.note + (unmatchedMsPublisher.length ? ' [' + unmatchedMsPublisher.join('; ') + ']' : ''));

      /* oauth-consent mines consentType from the SAME grants array above
         — already selected, never scored. See lib.js for why a
         user-consented high-privilege grant is a distinct, worse
         signal than an admin-consented one. */
      raw['oauth-consent'] = { oauthGrants: grants, appNames: appNames };
      var consentRisk = window.CheckpointLib.oauthConsentRiskResult(grants, msClientIds);
      var userConsentedNames = namesFor(riskyGrants.filter(function (g2) { return g2.consentType === 'Principal'; }));
      set('oauth-consent', consentRisk.result,
        consentRisk.userConsented === 0
          ? 'No high-privilege OAuth grant was consented to by an end user without admin review'
          : consentRisk.userConsented + ' high-privilege OAuth grant(s) consented to directly by an end user, with no admin review (' + consentRisk.adminConsented + ' other high-privilege grant(s) were admin-consented)' +
            (userConsentedNames.length ? ': ' + userConsentedNames.join(', ') : ''));
    } catch (e) {
      set('riskyapps', 'review', 'Could not read OAuth app grants: ' + e.message);
      set('oauth-consent', 'review', 'Could not read OAuth app grants: ' + e.message);
    }

    /* --- Sensitivity labels (Microsoft Purview Information Protection) —
       classification & labelling evidence (ISO 27001 A.5.12/A.5.13).
       Listing labels is on Microsoft Graph BETA only: the v1.0 address
       answers 400 "Unexpected segment", which the probe used to report
       as "Not licensed" to a Business Premium tenant (MineGuard, Dec
       2026). Delegated permission: InformationProtectionPolicy.Read.
       /me/... returns the labels
       available to the signed-in admin, which for a tenant-wide
       label policy is the same set every user sees — the closest
       delegated-only equivalent to an org-wide label list Graph
       currently exposes (the app-permission-only /security/
       informationProtection/sensitivityLabels needs client-credentials
       auth this app never uses — see SETUP.md, delegated-only by
       design). isActive (Microsoft's property name; isEnabled does not exist there and made the call fail, 1.268.0) distinguishes a published label from one
       still in draft. */
    if (!capabilities.sensitivityLabels.available) {
      set('labels', 'manual', capabilities.sensitivityLabels.note);
    } else {
      try {
        var labels = [];
        /* No query options: on Matt's tenant (21 Dec 2026) the bare call answered and any $select
           was refused by the gateway in front of Graph with an HTML 403. A 404 itemNotFound
           "User not found to have labels, policy is empty" means no label policy is published
           to the signed-in account: an answer, not an error. */
        var noLabelPolicy = false;
        try { labels = await gAll(GRAPH_BETA + '/me/security/informationProtection/sensitivityLabels'); }
        catch (eNone) { if (!(eNone && eNone.status === 404)) throw eNone; labels = []; noLabelPolicy = true; }
        raw['labels'] = { sensitivityLabels: labels };
        var activeLabels = labels.filter(function (l) { return l.isActive !== false && l.isEnabled !== false; });
        if (noLabelPolicy) {
          set('labels', 'review', 'No sensitivity label policy is published to the signed-in account, so no labels were readable. Publish a label policy in Microsoft Purview, or check it is published to this account');
        } else if (!labels.length) {
          set('labels', 'fail', 'No sensitivity labels published — information is not being classified or labelled');
        } else if (!activeLabels.length) {
          set('labels', 'review', labels.length + ' sensitivity label(s) exist but none are enabled/published');
        } else {
          set('labels', 'pass', activeLabels.length + ' active sensitivity label(s) published (of ' + labels.length + ' total)');
        }
      } catch (e) {
        set('labels', 'review', 'Could not read sensitivity labels: ' + e.message);
      }
    }

    /* --- Entra Access Reviews — periodic access-rights review (ISO
       27001 A.5.18/A.8.2). Existence of at least one configured review
       is the signal, same "configuration exists" bar the
       compliance-policy check already uses — it doesn't confirm a
       cycle has actually completed, hence 'pass' rather than a
       stronger claim; a practitioner can verify recency from the
       Entra admin center link this check's note effectively points at
       (SETUP.md). */
    if (!capabilities.accessReviews.available) {
      set('access-review', 'manual', capabilities.accessReviews.note);
    } else {
      try {
        var reviews = await gAll('/identityGovernance/accessReviews/definitions?$select=id,displayName,status');
        raw['access-review'] = { accessReviewDefinitions: reviews };
        /* 1.279.0: a definition that has never started is not a review. Pass needs one that is running or has completed. */
        var arRan = reviews.filter(function (r) { return r && /^(InProgress|Completed|Completing)$/i.test(r.status || ''); }).length;
        set('access-review', arRan ? 'pass' : (reviews.length ? 'review' : 'fail'),
          arRan ? arRan + ' of ' + reviews.length + ' access review definition(s) running or completed'
            : reviews.length ? reviews.length + ' access review definition(s) set up, but none has started or completed a review yet'
            : 'No Entra Access Reviews configured — access rights are not being reviewed at a planned interval');
      } catch (e) {
        set('access-review', 'review', 'Could not read Access Reviews: ' + e.message);
      }
    }

    /* --- Lifecycle Workflows (Entra ID Governance) — joiner/leaver
       automation, ISO 27001 A.5.11/A.5.18/A.6.5, the same controls the
       leaver check reads Directory.Read.All for. This is the
       technically-enforced counterpart: leaver checks whether departed
       accounts were actually disabled and de-privileged; this checks
       whether that offboarding (and onboarding) is automated at all,
       rather than left to whoever remembers on the day. */
    if (!capabilities.lifecycleWorkflows.available) {
      set('lifecycle-workflows', 'manual', capabilities.lifecycleWorkflows.note);
    } else {
      try {
        var workflows = await gAll('/identityGovernance/lifecycleWorkflows/workflows?$select=id,displayName,isEnabled,category');
        raw['lifecycle-workflows'] = { workflows: workflows };
        var lw = window.CheckpointLib.lifecycleWorkflowsResult(workflows);
        set('lifecycle-workflows', lw.result,
          lw.total === 0
            ? 'No Lifecycle Workflows configured — joiner/leaver processing is not automated'
            : lw.enabled + ' of ' + lw.total + ' workflow(s) enabled — joiner ' + (lw.joiner ? 'automated' : 'not automated') +
              ', leaver ' + (lw.leaver ? 'automated' : 'not automated') + ', mover ' + (lw.mover ? 'automated' : 'not automated'));
      } catch (e) {
        set('lifecycle-workflows', 'review', 'Could not read Lifecycle Workflows: ' + e.message);
      }
    }

    /* --- External sharing (SharePoint/OneDrive tenant setting) — ISO
       27001 A.5.14/A.8.3. sharingCapability is the single tenant-wide
       control that decides whether a share link can go to literally
       anyone with no sign-in ('externalUserAndGuestSharing', the
       least restrictive) down to no external sharing at all
       ('disabled', the most restrictive) — a direct, unambiguous
       signal, unlike the DLP/encryption best-effort checks above. */
    if (!capabilities.sharePointSettings.available) {
      set('sharing', 'manual', capabilities.sharePointSettings.note);
    } else {
      try {
        var spSettings = await g('/admin/sharepoint/settings?$select=sharingCapability');
        raw['sharing'] = { sharingCapability: spSettings.sharingCapability };
        var cap = spSettings.sharingCapability;
        if (cap === 'disabled' || cap === 'existingExternalUserSharingOnly') {
          set('sharing', 'pass', 'External sharing is set to "' + (cap === 'disabled' ? 'Only people in your organisation' : 'Existing guests only') + '" — no new external sharing without sign-in');
        } else if (cap === 'externalUserSharingOnly') {
          set('sharing', 'review', 'External sharing allows new guests to be invited: guests must sign in or verify their email (Microsoft setting "New and existing guests")');
        } else {
          set('sharing', 'fail', 'External sharing is set to "' + (cap === 'externalUserAndGuestSharing' ? 'Anyone' : (cap || 'unknown')) + '" — anyone with a link can access shared content without signing in');
        }
      } catch (e) {
        set('sharing', 'review', 'Could not read SharePoint tenant sharing settings: ' + e.message);
      }
    }

    /* --- Secure Score driven checks --- */
    var ss = null, ssMax = {};
    if (capabilities.secureScore.available) {
      try {
        var scores = await g('/security/secureScores?$top=1');
        ss = (scores.value || [])[0] || null;
        /* 1.274.0: a controlScore carries only the points earned, never the maximum. The
           maximum is on the control profile (id = controlName). Without it every control
           looked like 0%, so a passing control showed as Fail. */
        try { ssMax = window.CheckpointLib.secureScoreMaxByName(await gAll('/security/secureScoreControlProfiles')); } catch (eP) { ssMax = {}; }
      } catch (e) { /* handled below — fromSecureScore() already degrades a null ss to a clean 'manual' with its own specific note per check */ }
    }
    raw['mail-forwarding'] = raw['patch'] = raw['macro'] = raw['logging'] = raw['wdac'] = raw['alerts'] = raw['dlp'] = raw['encryption'] = { secureScore: ss };

    /* Map our check ids → Secure Score control names (best-effort — these
       are still just name-based matches, never a guarantee the mapped
       control actually covers the same thing we mean by the check).
       'exact' = stable controlName identifiers, matched case-insensitively
       but as a whole value, not a substring — the confident case.
       'contains' = substring fallback for tenants/API versions where the
       exact identifier doesn't appear; lower confidence, same disclaimer
       either way. */
    var ssMap = {
      patch:   { exact: ['SecurityUpdates'],                                    contains: ['TVM'] },
      macro:   { exact: ['OfficeMacros', 'BlockMacros'],                        contains: ['macro'] },
      logging: { exact: ['AuditLog', 'UnifiedAuditLog'],                        contains: [] },
      wdac:    { exact: ['ApplicationControl'],                                 contains: ['WDAC', 'ASRRules'] },
      alerts:  { exact: ['SafeAttachments', 'SafeLinks', 'AntiPhishingPolicy'], contains: ['ThreatProtection'] },
      /* No verified exact controlName identifiers for these two (unlike
         the entries above) — Microsoft doesn't publish a stable list of
         Secure Score control names, and DLP/encryption coverage isn't
         exposed via any other Graph endpoint this app could call
         instead (see the comment on the old hardcoded 'dlp'/'labels'
         checks this replaced). 'exact' deliberately stays empty rather
         than guessing a wrong identifier and silently never matching —
         these two checks run purely on the substring fallback, so
         treat a pass/fail here as a weaker signal than the exact-match
         checks above and always verify in the Purview portal. */
      dlp:        { exact: [], contains: ['dlp', 'data loss prevention', 'sensitivity label', 'information protection'] },
      encryption: { exact: [], contains: ['encrypt', 'rights management', 'irm', 'byok'] },
      /* External auto-forwarding (1.205.0). Graph exposes no read of the
         outbound spam policy's forwarding setting, so this rests on the
         Secure Score control for it, matched by name, like dlp above. */
      'mail-forwarding': { exact: [], contains: ['forward'] }
    };
    function fromSecureScore(id, manualNote) {
      if (!ss || !ss.controlScores) { set(id, 'manual', manualNote); return; }
      var m = ssMap[id] || { exact: [], contains: [] };
      var exactHits = ss.controlScores.filter(function (c) {
        return m.exact.some(function (k) { return (c.controlName || '').toLowerCase() === k.toLowerCase(); });
      });
      var hits = exactHits.length ? exactHits : ss.controlScores.filter(function (c) {
        var name = (c.controlName || '') + ' ' + (c.controlCategory || '');
        return m.contains.some(function (k) { return name.toLowerCase().indexOf(k.toLowerCase()) > -1; });
      });
      /* no confident match at all — say so, don't guess a pass/fail */
      if (!hits.length) { set(id, 'manual', manualNote); return; }
      var pct = window.CheckpointLib.secureScoreHitsPct(hits, ssMax);
      if (pct === null) { set(id, 'manual', manualNote + ' (Microsoft did not give the maximum points for the matching Secure Score control, so a percentage cannot be worked out)'); return; }
      var matchKind = exactHits.length ? 'exact controlName' : 'best-effort substring';
      /* 1.276.0: a name match on Secure Score controls is a weak signal, so a substring match
         can say Review at worst, never Fail. An exact controlName match can still Fail. */
      /* 1.279.0: a substring-only name match can never Pass, whatever the percentage: it does not say
         what the policy actually does (a DLP policy in test mode scores the same). */
      set(id, pct >= 85 && exactHits.length ? 'pass' : (pct >= 45 || !exactHits.length) ? 'review' : 'fail',
        (exactHits.length ? '' : 'Needs a check by hand: Secure Score control found by name only, so it cannot clear this check on its own. ') +
        Math.round(pct) + '% on ' + hits.length + ' related Secure Score control' + (hits.length > 1 ? 's' : '') +
        ' (' + matchKind + ' match on Secure Score control names — verify in portal)' +
        (id === 'dlp' ? '. Secure Score scores specific recommended DLP policies, so this can differ from the Purview policy check, which reads which policies exist' : ''));
    }
    /* Advanced hunting runner. Returns the result rows, or throws —
       callers decide whether that means Manual or a fallback. */
    async function hunt(query) {
      var r = await g('/security/runHuntingQuery', { method: 'POST', body: { Query: query } });
      return (r && r.results) || [];
    }

    /* 'patch' prefers a DIRECT read of Defender Vulnerability Management
       over the Secure Score name match, same direct-with-fallback shape
       as 'alerts' below: a tenant without advanced hunting keeps exactly
       the signal it had; a licensed one is scored on whether exploitable
       vulnerabilities are actually being fixed inside the window. Only
       CVEs with a known public exploit are read — the ones Essential
       Eight's patching timeframes and A.8.8 care about first. */
    var patchScored = false;
    var huntOk = !!(capabilities.threatHunting && capabilities.threatHunting.available);
    var tvmRows = null, eosRows = null;
    if (huntOk) {
      try {
        /* Grouped by software as well as CVE (Kind = OS or application)
           so the same rows serve 'patch' and its Essential Eight split
           into 'patch-apps' (E8.2) and 'patch-os' (E8.6). */
        tvmRows = await hunt(
          'DeviceTvmSoftwareVulnerabilities' +
          ' | where VulnerabilitySeverityLevel in ("Critical", "High")' +
          ' | join kind=inner (DeviceTvmSoftwareVulnerabilitiesKB | where IsExploitAvailable == true | project CveId, PublishedDate) on CveId' +
          ' | summarize Devices = dcount(DeviceId), PublishedDate = min(PublishedDate) by CveId, Severity = VulnerabilitySeverityLevel, SoftwareName' +
          ' | order by Devices desc | take 1000');
        /* 'patch' keeps its one-row-per-CVE reading: a CVE in two
           products is still one exposure. */
        var byCve = {};
        tvmRows.forEach(function (r) {
          var k = r.CveId, cur = byCve[k];
          if (!cur) byCve[k] = { CveId: r.CveId, Severity: r.Severity, PublishedDate: r.PublishedDate, Devices: Number(r.Devices) || 0 };
          else cur.Devices = Math.max(cur.Devices, Number(r.Devices) || 0);
        });
        var cveRows = Object.keys(byCve).map(function (k) { return byCve[k]; });
        var tvm = window.CheckpointLib.tvmExposureResult(cveRows, patchExploitWindowDays, Date.now());
        raw['patch'] = { source: 'defenderTvm', windowDays: patchExploitWindowDays, summary: tvm, rows: cveRows };
        /* 1.274.0: no exploitable CVEs is only a Pass if Defender is actually watching devices.
           With none onboarded the empty result means nothing was measured. */
        var tvmDevices = null;
        if (tvm.exploitable === 0) {
          try {
            var tvmDev = await hunt('DeviceInfo | where Timestamp > ago(7d) | summarize arg_max(Timestamp, OnboardingStatus) by DeviceId | where OnboardingStatus == "Onboarded" | summarize Devices = count()');
            tvmDevices = Number((tvmDev[0] || {}).Devices) || 0;
          } catch (eDev) { tvmDevices = null; }
        }
        if (tvm.exploitable === 0 && tvmDevices === 0) {
          set('patch', 'manual', 'Defender has no onboarded devices to assess, so patch currency was not measured. Verify patching in Intune or onboard devices to Defender');
        } else
        set('patch', tvm.result, tvm.exploitable === 0
          ? 'No critical or high vulnerabilities with a known exploit on any onboarded device (Defender Vulnerability Management)'
          : tvm.exploitable + ' exploitable critical/high CVE(s) present; ' + tvm.criticalOverdue + ' critical and ' + tvm.highOverdue +
            ' high published more than ' + patchExploitWindowDays + ' days ago' + (tvm.worst.length ? ' (e.g. ' + tvm.worst.join(', ') + ')' : ''));
        patchScored = true;
      } catch (e) { tvmRows = null; /* fall through to the Secure Score proxy — an unreadable hunting query is not evidence of anything */ }
      if (tvmRows) {
        try {
          eosRows = await hunt(
            'DeviceTvmSoftwareInventory' +
            ' | where isnotempty(EndOfSupportStatus) and EndOfSupportStatus !startswith "Upcoming"' +
            ' | summarize Devices = dcount(DeviceId) by SoftwareVendor, SoftwareName, EndOfSupportStatus' +
            ' | order by Devices desc | take 500');
        } catch (e) { eosRows = null; }
      }
    }
    if (!patchScored) fromSecureScore('patch', 'Verify patch currency in Intune / Defender TVM');

    /* Essential Eight's two patching strategies, read separately. */
    [['patch-apps', 'app', 'applications'], ['patch-os', 'os', 'operating systems']].forEach(function (k) {
      if (!tvmRows) {
        var proxyResult = results['patch'] || 'manual';
        raw[k[0]] = { source: 'secureScoreProxy' };
        set(k[0], proxyResult, proxyResult === 'manual'
          ? 'Verify ' + k[2] + ' patching and vendor support in Intune / Defender Vulnerability Management'
          : 'Same reading as OS & application patch currency (Secure Score proxy, which does not separate ' + k[2] + ' from the rest; Defender advanced hunting gives a separate reading): ' + (notes['patch'] || ''));
        return;
      }
      var pk = window.CheckpointLib.patchKindResult(tvmRows, eosRows || [], k[1], patchExploitWindowDays, Date.now());
      raw[k[0]] = { source: 'defenderTvm', windowDays: patchExploitWindowDays, tvm: pk.tvm, eos: eosRows ? pk.eos : null };
      var parts = [];
      parts.push(pk.tvm.exploitable === 0
        ? 'No exploitable critical/high vulnerabilities in ' + k[2]
        : pk.tvm.exploitable + ' exploitable critical/high CVE(s) in ' + k[2] + '; ' + (pk.tvm.criticalOverdue + pk.tvm.highOverdue) + ' published more than ' + patchExploitWindowDays + ' days ago' + (pk.tvm.worst.length ? ' (e.g. ' + pk.tvm.worst.join(', ') + ')' : ''));
      parts.push(!eosRows ? 'end-of-support software not readable'
        : pk.eos.products ? pk.eos.products + ' end-of-support product(s) on ' + pk.eos.devices + ' device install(s), e.g. ' + pk.eos.worst.join(', ')
        : 'no end-of-support ' + k[2] + ' found');
      set(k[0], eosRows ? pk.result : (pk.tvm.result === 'pass' ? 'review' : pk.tvm.result), parts.join('; ') + ' (Defender Vulnerability Management, onboarded devices only)');
    });

    /* Application control: Defender device events say whether App
       Control policies are enforcing (blocks) or only auditing. No
       events at all falls back to the Secure Score name match. */
    var wdacScored = false;
    if (huntOk) {
      try {
        var acRows = await hunt(
          'DeviceEvents | where Timestamp > ago(30d) and ActionType startswith "AppControl"' +
          ' | summarize Blocked = countif(ActionType endswith "Blocked"), Audited = countif(ActionType endswith "Audited"), Loaded = countif(ActionType == "AppControlCodeIntegrityPolicyLoaded") by DeviceId' +
          ' | summarize Devices = count(), Enforced = countif(Blocked > 0), AuditOnly = countif(Blocked == 0 and Audited > 0), LoadedOnly = countif(Blocked == 0 and Audited == 0 and Loaded > 0)');
        var wsRows = await hunt(
          'DeviceInfo | where Timestamp > ago(7d) and OSPlatform startswith "Windows" and DeviceType == "Workstation"' +
          ' | summarize arg_max(Timestamp, OnboardingStatus) by DeviceId | where OnboardingStatus == "Onboarded"' +
          ' | summarize Workstations = count()');
        var ac = window.CheckpointLib.appControlResult(acRows[0], (wsRows[0] || {}).Workstations);
        if (ac) {
          raw['wdac'] = { source: 'defenderEvents', summary: ac };
          set('wdac', ac.result, ac.enforced + ' of ' + ac.workstations + ' Windows workstation(s) blocked an unapproved file in the last 30 days (enforced); ' +
            ac.auditOnly + ' only logged audit events (audit mode, which ML1 does not accept); ' + ac.loadedOnly + ' loaded a policy with no block or audit event. ' +
            'A device with no App Control event at all is not counted as enforced. Defender device events.');
          wdacScored = true;
        }
      } catch (e) { /* fall through to Secure Score */ }
    }
    if (!wdacScored) fromSecureScore('wdac', 'Verify application control (WDAC / App Control for Business)');

    /* Macro settings (E8.3) and Office/PDF attack surface reduction
       rules (E8.4), from Defender's per-device secure configuration
       assessment. One query serves both. */
    var cfgRows = null, cfgMissing = false;
    if (huntOk) {
      try {
        cfgRows = await hunt(
          'DeviceTvmSecureConfigurationAssessment | where IsApplicable == true' +
          ' | join kind=inner (DeviceTvmSecureConfigurationAssessmentKB | project ConfigurationId, ConfigurationName) on ConfigurationId' +
          ' | where ConfigurationName contains "macro" or ConfigurationName contains "child process" or ConfigurationName contains "executable content" or ConfigurationName contains "inject"' +
          ' | summarize Applicable = dcount(DeviceId), Compliant = dcountif(DeviceId, IsCompliant == true) by ConfigurationId, ConfigurationName');
      } catch (e) { cfgRows = null; cfgMissing = window.CheckpointLib.huntTableMissing(e); }
    }
    function cfgNote(r) {
      return r.configs.map(function (c) { return c.name + ': ' + c.pct + '% of ' + c.applicable + ' device(s)'; }).join('; ') + ' (Defender secure configuration assessment)';
    }
    var macroCfg = cfgRows ? window.CheckpointLib.secureConfigResult(cfgRows, 'macro') : null;
    if (macroCfg) { raw['macro'] = { source: 'defenderTvmConfig', configs: macroCfg.configs }; set('macro', macroCfg.result, cfgNote(macroCfg)); }
    else fromSecureScore('macro', 'Verify Office macro hardening policy');
    var asrCfg = cfgRows ? window.CheckpointLib.secureConfigResult(cfgRows, 'asr') : null;
    if (!huntOk) set('asr', 'manual', capabilities.threatHunting ? capabilities.threatHunting.note : 'Defender advanced hunting not probed');
    /* 1.303.1: Defender answers for its device list but has no vulnerability management tables in this
       tenant. Nothing was refused and nothing is wrong with the scan, so say what is missing. */
    else if (cfgMissing) set('asr', 'manual', 'Not checked: Microsoft Defender answered, but this tenant has no Defender Vulnerability Management data yet. This is not a permission Checkpoint is missing. It usually means no device is onboarded to Defender for Endpoint, or the tenant is still on Defender for Business settings after moving to Plan 2 or E5. Check Defender, Settings, Endpoints. Until then, verify the attack surface reduction rules in Intune.');
    else if (!cfgRows) set('asr', 'manual', 'Defender secure configuration assessment could not be read, so this rule set is not checked. Verify the attack surface reduction rules in Intune.');
    else if (!asrCfg) set('asr', 'manual', 'Defender reported no Office or PDF reader attack surface reduction assessment for any device. Verify the rules in Intune.');
    else { raw['asr'] = { source: 'defenderTvmConfig', configs: asrCfg.configs }; set('asr', asrCfg.result, cfgNote(asrCfg)); }
    fromSecureScore('logging',    'Verify unified audit logging in Purview');
    /* 'alerts' prefers a DIRECT read of the Defender XDR alert queue and
       only falls back to the Secure Score proxy below when Defender XDR
       is not available to this tenant.

       Direct-read-with-proxy-fallback rather than a straight
       replacement, deliberately: a tenant without Defender XDR keeps
       exactly the signal it had, so nobody loses coverage, while a
       licensed tenant stops being scored on a name match against
       Secure Score control identifiers and starts being scored on
       whether alerts are actually being worked. Same check, better
       evidence where the evidence exists. */
    var alertsScored = false;
    if (capabilities.defenderXdr.available) {
      try {
        var alertRows = await gAll("/security/alerts_v2?$filter=status eq 'new' or status eq 'inProgress'&$select=id,severity,status,createdDateTime,assignedTo,serviceSource&$top=999");
        var at = window.CheckpointLib.alertTriageResult(alertRows, incidentTriageDays, Date.now());
        raw['alerts'] = { open: at.open, highUntouched: at.highUntouched, stale: at.stale, triageDays: incidentTriageDays, source: 'defenderXdr' };
        set('alerts', at.result, at.open === 0
          ? 'No open Defender XDR alerts awaiting triage'
          : at.open + ' open alert(s), ' + at.highUntouched + ' high severity never opened' +
            (at.stale ? '; ' + at.stale + ' untouched beyond the ' + incidentTriageDays + '-day triage window' : ''));
        alertsScored = true;
      } catch (e) {
        /* Fall through to the Secure Score proxy rather than failing the
           check — an unreadable alert queue is not evidence of anything. */
      }
    }
    if (!alertsScored) fromSecureScore('alerts', 'Verify Defender/Purview threat protection policies and alert triage cadence');
    fromSecureScore('dlp',        'Verify Data Loss Prevention policy coverage in Microsoft Purview');
    fromSecureScore('mail-forwarding', 'Check that automatic forwarding to external addresses is off in the Defender portal (Policies & rules > Threat policies > Anti-spam > outbound policy).');
    /* 'encryption' prefers a DIRECT read of which sensitivity labels
       apply protection (hasProtection on the tenant-wide label list, GA
       on v1.0 and in Microsoft's published v1.0 metadata) over a substring match on Secure Score control names.
       Gated on the same 'sensitivityLabels' capability as the 'labels'
       check; if this particular endpoint is not readable under the
       tenant's consent, the call throws and the check falls back to
       Secure Score exactly as before — never to a guess. */
    var encryptionScored = false;
    if (capabilities.sensitivityLabels && capabilities.sensitivityLabels.available) {
      try {
        var tenantLabels = await gAll('/security/dataSecurityAndGovernance/sensitivityLabels?$select=id,name,displayName,hasProtection');
        var lp = window.CheckpointLib.labelProtectionResult(tenantLabels);
        raw['encryption'] = { source: 'sensitivityLabels', summary: lp };
        if (!lp.total) {
          /* No labels published: nothing to encrypt with, which says nothing about whether
             content is encrypted another way, so it is Manual and not scored (1.268.0). */
          set('encryption', 'manual', 'No sensitivity labels are published, so label encryption is not in use. Confirm sensitive content is encrypted another way (e.g. Purview Message Encryption rules), or publish labels that apply encryption');
        } else
        set('encryption', lp.result, lp.protecting
          ? lp.protecting + ' of ' + lp.total + ' sensitivity label(s) apply encryption (' + lp.names.join(', ') + ') — encryption is available to users; Graph cannot report how much content carries it'
          : 'None of ' + lp.total + ' sensitivity label(s) apply encryption — confirm sensitive content is encrypted another way (e.g. Purview Message Encryption rules)');
        encryptionScored = true;
      } catch (e) { /* fall through to the Secure Score proxy */ }
    }
    if (!encryptionScored) fromSecureScore('encryption', 'Verify encryption of sensitive content (Purview Message Encryption / sensitivity-label encryption)');

    /* --- Defender for Identity sensor health (1.270.0). Plain requests: no query
       options, because several security endpoints refuse them. */
    if (!capabilities.defenderIdentity || !capabilities.defenderIdentity.available) {
      set('mdi-health', 'manual', (capabilities.defenderIdentity && capabilities.defenderIdentity.note) || 'Defender for Identity could not be checked.');
    } else {
      try {
        var mdiSensors = await gAll('/security/identities/sensors');
        var mdiIssues = mdiSensors.length ? await gAll('/security/identities/healthIssues') : [];
        raw['mdi-health'] = { sensors: mdiSensors.length, issues: mdiIssues.length };
        var mdi = window.CheckpointLib.mdiHealthResult(mdiSensors, mdiIssues);
        set('mdi-health', mdi.result, mdi.note);
      } catch (eMdi) { set('mdi-health', 'manual', 'Defender for Identity health not readable: ' + eMdi.message); }
    }

    /* --- PIM role settings (1.278.0): activation rules on the privileged Entra roles. */
    if (!capabilities.pim.available) {
      set('pim-policy', 'manual', capabilities.pim.note);
    } else {
      try {
        var pimAssign = await gAll("/policies/roleManagementPolicyAssignments?$filter=scopeId eq '/' and scopeType eq 'DirectoryRole'&$expand=policy($expand=rules)");
        var pmr = window.CheckpointLib.pimPolicyResult(pimAssign);
        raw['pim-policy'] = { assignments: pimAssign.length };
        set('pim-policy', pmr.result, pmr.note);
      } catch (ePp) { set('pim-policy', 'manual', 'PIM role settings not readable (needs the RoleManagementPolicy.Read.Directory permission): ' + ePp.message); }
    }

    /* --- Windows update rings, feature updates, enrolment restrictions and Autopilot (1.278.0).
       Update rings are device configuration profiles read above; the rest are plain v1.0 reads. */
    if (!capabilities.intune.available) {
      set('update-rings', 'manual', capabilities.intune.note);
      set('enrol-restrict', 'manual', capabilities.intune.note);
    } else {
      try {
        /* Feature update profiles are beta-only; a failed read leaves rings to decide. */
        var fuProfiles = null;
        try { fuProfiles = await gAll(GRAPH_BETA + '/deviceManagement/windowsFeatureUpdateProfiles?$select=id,displayName'); } catch (eFu) { fuProfiles = null; }
        var urr = window.CheckpointLib.updateRingsResult(cfgsForUpdates, fuProfiles, fleetEmpty ? 0 : 1);
        raw['update-rings'] = { featureProfiles: fuProfiles ? fuProfiles.length : null };
        set('update-rings', urr.result, urr.note);
      } catch (eUr) { set('update-rings', 'manual', 'Windows update settings not readable: ' + eUr.message); }
      try {
        var enrolCfgs = await gAll('/deviceManagement/deviceEnrollmentConfigurations');
        var apProfiles = null; /* Autopilot profiles are beta-only; a failed read leaves the restrictions to decide. */
        try { apProfiles = await gAll(GRAPH_BETA + '/deviceManagement/windowsAutopilotDeploymentProfiles'); } catch (eAp) { apProfiles = null; }
        var enr = window.CheckpointLib.enrolmentResult(enrolCfgs, apProfiles, fleetEmpty ? 0 : 1);
        raw['enrol-restrict'] = { configs: enrolCfgs.length, autopilot: apProfiles ? apProfiles.length : null };
        set('enrol-restrict', enr.result, enr.note);
      } catch (eEn) { set('enrol-restrict', 'manual', 'Enrolment restrictions not readable (needs the DeviceManagementServiceConfig.Read.All permission): ' + eEn.message); }
    }

    /* --- Intune app protection and risky service principals (1.271.0). Plain
       requests: no query options. Gated on the Intune and Identity Protection probes. */
    if (!capabilities.intune.available) {
      set('app-protection', 'manual', capabilities.intune.note);
    } else {
      try {
        var apIos = await gAll('/deviceAppManagement/iosManagedAppProtections');
        var apAndroid = await gAll('/deviceAppManagement/androidManagedAppProtections');
        raw['app-protection'] = { ios: apIos.length, android: apAndroid.length };
        var apr = window.CheckpointLib.appProtectionResult(apIos, apAndroid);
        set('app-protection', apr.result, apr.note);
      } catch (eAp) { set('app-protection', 'manual', 'App protection policies not readable: ' + eAp.message); }
    }
    if (!capabilities.identityProtection.available) {
      set('risky-sp', 'manual', capabilities.identityProtection.note);
    } else {
      try {
        var rspRows = await gAll('/identityProtection/riskyServicePrincipals');
        raw['risky-sp'] = { flagged: rspRows.length };
        var rsr = window.CheckpointLib.riskyServicePrincipalResult(rspRows);
        set('risky-sp', rsr.result, rsr.note);
      } catch (eRsp) { set('risky-sp', 'manual', 'Risky service principals not readable: ' + eRsp.message); }
    }

    /* --- Purview DLP policies (signed-in user, beta) and eDiscovery cases (1.272.0). Plain requests. */
    if (capabilities.dlpPolicies && capabilities.dlpPolicies.available) {
      try {
        var dlpRows = await gAll(GRAPH_BETA + '/me/informationProtection/dataLossPreventionPolicies');
        raw['dlp-policies'] = { policies: dlpRows.length };
        var dlpr = window.CheckpointLib.dlpPoliciesResult(dlpRows);
        set('dlp-policies', dlpr.result, dlpr.note);
      } catch (eDlp) { set('dlp-policies', 'manual', 'Purview DLP policies not readable: ' + eDlp.message); }
    } else {
      set('dlp-policies', 'manual', (capabilities.dlpPolicies && capabilities.dlpPolicies.note) || 'Purview DLP policies could not be checked.');
    }
    if (capabilities.ediscovery && capabilities.ediscovery.available) {
      try {
        var edCases = await gAll('/security/cases/ediscoveryCases');
        raw['ediscovery'] = { cases: edCases.length };
        var edr = window.CheckpointLib.ediscoveryResult(edCases, Date.now());
        set('ediscovery', edr.result, edr.note);
      } catch (eEd) { set('ediscovery', 'manual', 'eDiscovery cases not readable: ' + eEd.message); }
    } else {
      set('ediscovery', 'manual', (capabilities.ediscovery && capabilities.ediscovery.note) || 'eDiscovery could not be checked.');
    }

    /* --- Defender XDR incident triage ---

       The first check in Checkpoint that reads real incident records
       rather than inferring from a score. That matters for assurance:
       ISO 27001 A.5.26 and CPS 234's notification obligations are about
       whether incidents are actually RESPONDED TO, and until now the
       only signal for that was a practitioner ticking a box.

       Scored on the age of unresolved high-severity incidents, not on
       incident COUNT. A tenant with many incidents is not less compliant
       than one with none — often the opposite, since it means detection
       is working. What an auditor asks is whether the serious ones get
       worked within a defined timeframe, which is what this measures.

       Deliberately reads only 'active' incidents. A resolved incident is
       evidence the process works; a redirected one has been merged into
       another incident and would double-count. */
    if (!capabilities.defenderXdr.available) {
      set('xdr-incidents', 'manual', capabilities.defenderXdr.note);
    } else {
      try {
        var incidents = await gAll("/security/incidents?$filter=status eq 'active' or status eq 'inProgress'&$select=id,severity,status,createdDateTime,assignedTo,classification&$top=50");
        /* Scoring lives in lib.js's incidentTriageResult() so it is unit
           testable without a Graph call; this function keeps the query
           and the human-readable note.

           index.html loads lib.js BEFORE graph.js precisely so this and
           the other CheckpointLib call sites in this file are safe at
           any point in the lifecycle, not just at scan time. */
        var tri = window.CheckpointLib.incidentTriageResult(incidents, incidentTriageDays, Date.now());
        raw['xdr-incidents'] = { active: tri.active, highOpen: tri.highOpen, overdue: tri.overdue, unassigned: tri.unassigned, triageDays: incidentTriageDays };
        var quietNoDevices = tri.active === 0 && fleetEmpty;
        var incidentNote = tri.active === 0
          ? 'No active incidents in the Defender XDR queue' + (quietNoDevices ? ', so nothing can be assessed: no devices are enrolled in Intune for Defender to watch, and an empty queue proves little. Confirm Defender is switched on and covering your devices.' : '')
          : tri.active + ' active incident(s), ' + tri.highOpen + ' high severity' +
            (tri.overdue ? '; ' + tri.overdue + ' open beyond the ' + incidentTriageDays + '-day triage window' : '') +
            (tri.unassigned ? '; ' + tri.unassigned + ' high-severity unassigned' : '');
        set('xdr-incidents', quietNoDevices && tri.result === 'pass' ? 'manual' : tri.result, incidentNote);
      } catch (e) {
        set('xdr-incidents', 'review', 'Defender XDR incidents not readable: ' + e.message);
      }
    }

    /* --- Defender for Endpoint sensor coverage (advanced hunting) ---
       A.8.7 and A.8.16 are about whether endpoints are actually
       protected and monitored, which a device-compliance percentage
       cannot say: Intune compliance does not require a Defender sensor,
       and Defender's own device discovery sees machines Intune never
       enrolled. Latest state per device over the last 7 days. */
    if (!capabilities.threatHunting || !capabilities.threatHunting.available) {
      set('edr-coverage', 'manual', capabilities.threatHunting ? capabilities.threatHunting.note : 'Defender advanced hunting not probed');
    } else {
      try {
        var edrRows = await hunt(
          'DeviceInfo | where Timestamp > ago(7d)' +
          ' | summarize arg_max(Timestamp, OnboardingStatus, SensorHealthState) by DeviceId' +
          ' | summarize Onboarded = countif(OnboardingStatus == "Onboarded"),' +
          ' CanBeOnboarded = countif(OnboardingStatus == "Can be onboarded"),' +
          ' Inactive = countif(OnboardingStatus == "Onboarded" and SensorHealthState != "Active")');
        var edr = window.CheckpointLib.edrCoverageResult(edrRows[0] || { Onboarded: 0, CanBeOnboarded: 0, Inactive: 0 }, edrCoverageReviewPct);
        raw['edr-coverage'] = edr;
        set('edr-coverage', edr.result, edr.coveragePct === null
          ? 'Defender for Endpoint has seen no onboarded or discoverable devices in the last 7 days. If staff use laptops, onboard them (Defender, Settings, Endpoints, Onboarding); if another endpoint protection product covers them, record that on this check'
          : edr.coveragePct + '% of known devices have a healthy Defender sensor (' + edr.onboarded + ' onboarded, ' + edr.inactive + ' inactive, ' +
            edr.unprotected + ' discovered without a sensor). Unprotected devices only appear when Defender device discovery is enabled.');
      } catch (e) {
        set('edr-coverage', 'review', 'Defender device inventory not readable: ' + e.message);
      }
    }

    /* --- Attack simulation training (Defender for Office 365 P2) ---
       A.6.3 evidence that awareness is tested, not only delivered. The
       compromise rate comes from the most recent completed campaign's
       report overview — one extra call, only for that one campaign. */
    if (!capabilities.attackSimulation || !capabilities.attackSimulation.available) {
      set('phish-sim', 'manual', capabilities.attackSimulation ? capabilities.attackSimulation.note : 'Attack simulation not probed');
    } else {
      try {
        var sims = await gAll('/security/attackSimulation/simulations?$select=id,displayName,status,launchDateTime,completionDateTime');
        var simPick = window.CheckpointLib.attackSimulationResult(sims, phishSimCadenceDays, phishSimMaxCompromisePct, Date.now());
        if (simPick.latestId) {
          try {
            var overview = await g('/security/attackSimulation/simulations/' + encodeURIComponent(simPick.latestId) + '/report/overview');
            sims = sims.map(function (x) { return x.id === simPick.latestId ? Object.assign({}, x, { report: { overview: overview } }) : x; });
          } catch (e) { /* report unreadable — the campaign alone still counts, see attackSimulationResult() */ }
        }
        var sim = window.CheckpointLib.attackSimulationResult(sims, phishSimCadenceDays, phishSimMaxCompromisePct, Date.now());
        raw['phish-sim'] = sim;
        set('phish-sim', sim.result, !sim.completed
          ? 'No completed phishing simulation on record' + (sim.running ? ' (' + sim.running + ' running now)' : '') + ' — the licence to test awareness is there but unused'
          : 'Last completed simulation "' + sim.latestName + '" ' + sim.daysSince + ' day(s) ago' +
            (sim.daysSince > phishSimCadenceDays ? ', outside the ' + phishSimCadenceDays + '-day cadence' :
              (sim.compromisedRate !== null ? '; ' + sim.compromisedRate + '% of targeted users compromised' + (sim.compromisedRate > phishSimMaxCompromisePct ? ' (above the ' + phishSimMaxCompromisePct + '% threshold)' : '') : '')));
      } catch (e) {
        set('phish-sim', 'review', 'Attack simulations not readable: ' + e.message);
      }
    }

    /* --- Entra audit logs: what the tenant actually DID ---------------
       Every other check in this file reads configuration — what the
       tenant is set up to do. These two read the logs — what it did.
       That difference is the reason they exist: configuration can be
       correct and the behaviour still wrong (a CA policy scoped past
       the one mailbox that matters), and only the log can say so.

       Both are bounded by auditLogWindowDays and by $top, because a
       sign-in log is the one Graph resource in this app that can be
       arbitrarily large. The window is a setting rather than a constant
       because it has to line up with whatever review cadence the
       organisation actually committed to in its own ISMS. */
    var auditSince = new Date(Date.now() - auditLogWindowDays * 86400000).toISOString();

    /* legacy-auth-observed — the evidence half of the 'legacy' check
       above. 'legacy' reads Conditional Access and answers "is legacy
       authentication blocked"; this reads the sign-in log and answers
       "did any legacy sign-in get through anyway". A tenant can pass
       the first and fail this one, and when it does, that contradiction
       is the single most useful thing either check produces.

       Filtered server-side on clientAppUsed rather than pulled whole
       and filtered here: the legacy protocols are a known, closed set,
       and fetching a month of ALL sign-ins to discard 99% of them
       client-side would be slow enough that people stop scanning. */
    if (!capabilities.signInLogs.available) {
      set('legacy-auth-observed', 'manual', capabilities.signInLogs.note);
    } else {
      try {
        var legacyApps = ['Exchange ActiveSync', 'IMAP4', 'POP3', 'Authenticated SMTP', 'MAPI Over HTTP', 'Offline Address Book', 'Exchange Web Services', 'Other clients'];
        var legacyFilter = "createdDateTime ge " + auditSince + " and (" +
          legacyApps.map(function (a) { return "clientAppUsed eq '" + a + "'"; }).join(' or ') + ")";
        var legacySelect = '&$select=id,createdDateTime,userPrincipalName,clientAppUsed,status,appDisplayName&$top=200';

        /* Two queries, not one, and the split is what makes the grade
           safe under the row cap.

           The SUCCESSES are asked for separately and server-side
           (status/errorCode eq 0). Successful legacy sign-ins are rare
           even in a tenant with a problem, so this set is small — but
           more importantly, a capped scan of all attempts could easily
           cut off before reaching the one success buried among 50,000
           blocked attempts, and would then grade 'review' on a tenant
           whose legacy auth is demonstrably working. Asking Entra for
           the successes directly means the fail/not-fail decision never
           depends on where the cap fell.

           The second query is for the breakdown only — which protocols,
           how many attempts — and truncation there cannot change the
           grade, because any attempt at all already means at least
           'review'. */
        var successFilter = legacyFilter + ' and status/errorCode eq 0';
        var successPage = await gCapped('/auditLogs/signIns?$filter=' + encodeURIComponent(successFilter) + legacySelect, 200);
        var attemptPage = await gCapped('/auditLogs/signIns?$filter=' + encodeURIComponent(legacyFilter) + legacySelect, 1000);

        var lao = window.CheckpointLib.legacyAuthObservedResult(attemptPage.rows);
        if (successPage.rows.length) {
          /* The server-side answer wins over the capped sample. */
          var sao = window.CheckpointLib.legacyAuthObservedResult(successPage.rows);
          lao.result = 'fail';
          lao.succeeded = Math.max(lao.succeeded, sao.succeeded);
          lao.users = sao.users;
          Object.keys(sao.byApp).forEach(function (a) {
            if (!lao.byApp[a]) lao.byApp[a] = { attempts: 0, succeeded: 0 };
            lao.byApp[a].succeeded = Math.max(lao.byApp[a].succeeded, sao.byApp[a].succeeded);
          });
        }
        var laoTruncated = attemptPage.truncated || successPage.truncated;
        raw['legacy-auth-observed'] = { attempts: lao.attempts, succeeded: lao.succeeded, byApp: lao.byApp, users: lao.users, windowDays: auditLogWindowDays, truncated: laoTruncated };
        var laoApps = Object.keys(lao.byApp).sort();
        var laoNote;
        if (!lao.attempts) {
          laoNote = 'No legacy-authentication sign-ins of any kind in the last ' + auditLogWindowDays + ' days';
        } else if (lao.succeeded) {
          laoNote = lao.succeeded + ' legacy sign-in(s) SUCCEEDED in the last ' + auditLogWindowDays + ' days via ' +
            laoApps.filter(function (a) { return lao.byApp[a].succeeded; }).join(', ') +
            ' — ' + lao.users.length + ' account(s) affected' +
            (lao.users.length <= 5 ? ': ' + lao.users.join(', ') : '') +
            '. These sign-ins bypassed MFA regardless of what policy says.';
        } else {
          laoNote = lao.attempts + ' legacy sign-in attempt(s) in the last ' + auditLogWindowDays + ' days via ' +
            laoApps.join(', ') + ' — all blocked or failed. The control is holding; confirm no real client or service account is still configured this way.';
        }
        if (laoTruncated) laoNote += ' (counts are a lower bound — more rows than this scan reads in one pass)';
        set('legacy-auth-observed', lao.result, laoNote);
      } catch (e) {
        set('legacy-auth-observed', 'review', 'Sign-in logs not readable: ' + e.message);
      }
    }

    /* priv-role-changes — the audit trail an auditor asks for by name.
       Never fails (see privRoleChangeResult()'s comment): a role being
       granted is not a defect, and a check that failed on every
       promotion would be switched off inside a month. The compliance
       value is the evidence, not the grade. */
    if (!capabilities.directoryAudits.available) {
      set('priv-role-changes', 'manual', capabilities.directoryAudits.note);
    } else {
      try {
        var auditFilter = "activityDateTime ge " + auditSince + " and category eq 'RoleManagement'";
        /* Capped for the same reason, though RoleManagement activity is
           far smaller than a sign-in log in any real tenant. Truncation
           cannot change this grade either: one change already means
           'review', and the check never fails. */
        var rolePage = await gCapped('/auditLogs/directoryAudits?$filter=' + encodeURIComponent(auditFilter) + '&$top=200', 1000);
        /* 1.279.0: only changes to roles Microsoft marks isPrivileged. If the list cannot be read, every change counts. */
        var privSet = null;
        try {
          var rdefs = await gAll(GRAPH_BETA + '/roleManagement/directory/roleDefinitions?$select=id,displayName,isPrivileged');
          privSet = { ids: {}, names: {} };
          rdefs.forEach(function (d) { if (d && d.isPrivileged === true) { privSet.ids[d.id] = true; if (d.displayName) privSet.names[String(d.displayName).toLowerCase()] = true; } });
        } catch (ePrivDefs) { privSet = null; }
        var prc = window.CheckpointLib.privRoleChangeResult(rolePage.rows, privSet);
        raw['priv-role-changes'] = { count: prc.count, changes: prc.changes, actors: prc.actors, windowDays: auditLogWindowDays };
        var prcNote = prc.count
          ? prc.count + ' privileged role change(s) in the last ' + auditLogWindowDays + ' days, by ' +
            (prc.actors.length <= 3 ? prc.actors.join(', ') : prc.actors.length + ' different principals') +
            ' — confirm each was authorised. Most recent: ' +
            prc.changes.slice(0, 3).map(function (c) {
              return (c.role || 'a role') + ' → ' + (c.subject || 'unknown') + ' (' + (c.date || '').slice(0, 10) + ')';
            }).join('; ') +
            '. Self-service PIM activations are excluded.'
          : 'No privileged role changes in the last ' + auditLogWindowDays + ' days (self-service PIM activations excluded)';
        if (rolePage.truncated) prcNote += ' (more changes than this scan reads in one pass — the count is a lower bound)';
        set('priv-role-changes', prc.result, prcNote);
      } catch (e) {
        set('priv-role-changes', 'review', 'Directory audit logs not readable: ' + e.message);
      }
    }

    /* dormant-accounts — the other half of the leaver check.
       'leaver' looks at accounts somebody already DISABLED and asks
       whether the rest of the offboarding finished. This finds the
       accounts nobody disabled at all: an enabled credential that has
       not been used in a quarter is an unfinished offboarding, an
       unowned service account, or a contractor whose engagement ended.

       A separate /users read rather than a field on the one the leaver
       check already makes — see the 'signInActivity' probe's comment
       for why folding it in would be a regression on free-tier
       tenants. */
    if (!capabilities.signInActivity.available) {
      set('dormant-accounts', 'manual', capabilities.signInActivity.note);
    } else {
      try {
        var activityUsers = await gAll('/users?$select=id,displayName,userPrincipalName,accountEnabled,userType,createdDateTime,signInActivity&$top=999');
        var dorm = window.CheckpointLib.dormantAccountResult(activityUsers, dormantAccountDays, dormantAccountReviewMax, Date.now());
        raw['dormant-accounts'] = { enabled: dorm.enabled, dormant: dorm.dormant, never: dorm.never, guests: dorm.guests, accounts: dorm.accounts, dormantDays: dormantAccountDays };
        set('dormant-accounts', dorm.result,
          dorm.dormant === 0
            ? 'All ' + dorm.enabled + ' enabled account(s) have signed in within ' + dormantAccountDays + ' days'
            : dorm.dormant + ' of ' + dorm.enabled + ' enabled account(s) have not signed in for over ' + dormantAccountDays + ' days' +
              (dorm.never ? ' (' + dorm.never + ' never have — break-glass accounts legitimately sit here, so check yours before acting)' : '') +
              (dorm.guests ? '; ' + dorm.guests + ' of them are guests' : '') +
              '. Oldest: ' + dorm.accounts.slice(0, 5).map(function (a) {
                return (a.upn || a.name) + ' (' + (a.lastSignIn ? a.lastSignIn.slice(0, 10) : 'never') + ')';
              }).join(', ') + '. Confirm each is deliberate rather than an unfinished offboarding.');
      } catch (e) {
        set('dormant-accounts', 'review', 'Could not read per-account sign-in activity: ' + e.message);
      }
    }

    /* admin-mailbox and admin-inactive (1.299.0): Essential Eight strategy 5, privileged
       accounts. Only run for a tenant licensed for Essential Eight (opts.essential8), so
       nobody else pays for the extra reads or sees a changed result; everyone else
       gets no result for them at all. Both use the directory role members already
       read above (active assignments only; PIM-eligible people who have not activated are
       not seen). */
    if (!(opts && opts.essential8)) {
      /* Writes nothing: a client without Essential Eight gets no extra rows in its saved scan. */
    } else {
      /* People only: not service principals or groups, and not the basic read-only/guest roles. */
      var adminMap = window.CheckpointLib.adminAccountsFrom(roleMembersByUser);
      var adminIds = Object.keys(adminMap);
      var adminGroups = window.CheckpointLib.adminGroupsFrom(roleMembersByUser);
      if (!adminIds.length && !adminGroups.length) {
        var noRoles = 'Could not read directory role members' + (roleReadError ? ': ' + roleReadError : '') + '.';
        set('admin-mailbox', 'manual', noRoles);
        set('admin-inactive', 'manual', noRoles);
      } else {
        try {
          var adminRows = [];
          for (var ai = 0; ai < adminIds.length; ai++) {
            var plans = null;
            try {
              var au = await g('/users/' + encodeURIComponent(adminIds[ai]) + '?$select=id,assignedPlans');
              if (au && Array.isArray(au.assignedPlans)) plans = au.assignedPlans;
            } catch (e) { /* not a user (a service principal can hold a role), or not readable: leave plans null */ }
            adminRows.push({ id: adminIds[ai], name: adminMap[adminIds[ai]].name, roles: adminMap[adminIds[ai]].roles, plans: plans });
          }
          var am = window.CheckpointLib.withUncheckedGroups(window.CheckpointLib.adminMailboxResult(adminRows), adminGroups);
          raw['admin-mailbox'] = { checked: am.checked, accounts: am.accounts };
          set('admin-mailbox', am.result, am.note);
        } catch (e) {
          set('admin-mailbox', 'review', 'Could not read administrator licence plans: ' + e.message);
        }
        if (!capabilities.signInActivity.available) {
          set('admin-inactive', 'manual', capabilities.signInActivity.note);
        } else if (typeof activityUsers === 'undefined' || !Array.isArray(activityUsers)) {
          set('admin-inactive', 'review', 'Could not read per-account sign-in activity, so administrator sign-ins were not checked.');
        } else {
          var ai2 = window.CheckpointLib.withUncheckedGroups(window.CheckpointLib.adminInactiveResult(activityUsers, adminMap, Date.now()), adminGroups);
          raw['admin-inactive'] = { checked: ai2.checked, accounts: ai2.accounts, days: window.CheckpointLib.ADMIN_INACTIVE_DAYS };
          set('admin-inactive', ai2.result, ai2.note);
        }
      }
    }

    /* mfa-registration — the evidence half of 'mfa-all', in the same
       way legacy-auth-observed is the evidence half of 'legacy'.
       'mfa-all' says what Conditional Access REQUIRES; this says
       whether the people it applies to could actually complete it. A
       tenant with a flawless policy and forty unregistered users has
       not protected those accounts, it has arranged for them to be
       locked out — and what follows in practice is an exclusion group
       that quietly undoes the policy. */
    if (!capabilities.mfaRegistrationReport.available) {
      set('mfa-registration', 'manual', capabilities.mfaRegistrationReport.note);
      set('sspr', 'manual', capabilities.mfaRegistrationReport.note);
    } else {
      try {
        var regRows = await gAll('/reports/authenticationMethods/userRegistrationDetails?$top=999');
        /* SSPR readiness from the same report: no extra call. */
        var ssprR = window.CheckpointLib.ssprRegistrationResult(regRows, 80);
        raw['sspr'] = { enabled: ssprR.enabled, pct: ssprR.pct };
        set('sspr', ssprR.result, ssprR.note);
        var mfar = window.CheckpointLib.mfaRegistrationResult(regRows, mfaCoverageReviewPct, results['mfa-all'] === 'pass');
        raw['mfa-registration'] = { total: mfar.total, capable: mfar.capable, notCapable: mfar.notCapable, pct: mfar.pct, admins: mfar.admins, adminsNotCapable: mfar.adminsNotCapable, gaps: mfar.gaps };
        set('mfa-registration', mfar.result,
          mfar.result === 'manual'
            ? 'The Microsoft authentication methods registration report is empty, so MFA registration cannot be measured yet. This is normal on a new tenant or just after a licence change, and the report can take a day or more to fill in. Rescan later; verify in Entra ID, Authentication methods, User registration details.'
            : (mfar.notCapable && !mfar.adminsNotCapable
                ? mfar.notCapable + ' of ' + mfar.total + ' user(s) have no usable MFA method registered' + (mfar.gaps.length <= 5 ? ': ' + mfar.gaps.join(', ') : '') + ' (' + mfar.pct + '% are ready; review floor ' + mfaCoverageReviewPct + '%)'
                : mfar.pct + '% of ' + mfar.total + ' user(s) are MFA-capable (review floor ' + mfaCoverageReviewPct + '%)') +
              (mfar.adminsNotCapable
                ? '. ' + mfar.adminsNotCapable + ' ADMINISTRATOR(S) cannot complete MFA: ' +
                  (mfar.adminGaps.length <= 5 ? mfar.adminGaps.join(', ') : mfar.adminGaps.length + ' accounts') +
                  ' — fixed before anything else here, whatever the overall percentage says.'
                : '') +
              (mfar.notCapable && !mfar.adminsNotCapable
                ? (mfar.result === 'review'
                    ? '. MFA is required of everyone, so they will be asked to register at their next sign-in. Until they do, anyone who has their password could register first. The count includes any shared, service or never-used accounts.'
                    : '. They are covered by policy but cannot satisfy it. The count includes any shared, service or never-used accounts.')
                : ''));
      } catch (e) {
        set('mfa-registration', 'review', 'Could not read the authentication methods registration report: ' + e.message);
        if (results['sspr'] === undefined) set('sspr', 'review', 'Could not read the authentication methods registration report: ' + e.message);
      }
    }

    /* --- Privacy: subject rights requests (Microsoft Priva) --- */
    if (!capabilities.priva.available) {
      set('privacy-srr', 'manual', capabilities.priva.note);
    } else {
      try {
        var srrs = await gAll('/security/subjectRightsRequests?$select=id,status,internalDueDateTime,createdDateTime,type');
        var sr = window.CheckpointLib.subjectRightsResult(srrs, window.CheckpointLib.todayStr());
        raw['privacy-srr'] = sr;
        set('privacy-srr', sr.result, sr.open === 0
          ? 'No open subject rights requests'
          : sr.open + ' open request(s)' +
            (sr.overdue ? '; ' + sr.overdue + ' PAST their statutory due date' : '') +
            (sr.dueSoon ? '; ' + sr.dueSoon + ' due within 7 days' : ''));
      } catch (e) {
        set('privacy-srr', 'review', 'Subject rights requests not readable: ' + e.message);
      }
    }

    /* --- Privacy: retention & disposal (Microsoft Purview) --- */
    if (!capabilities.recordsManagement.available) {
      set('retention', 'manual', capabilities.recordsManagement.note);
    } else {
      try {
        var labels = await gAll('/security/labels/retentionLabels');
        var rl = window.CheckpointLib.retentionLabelResult(labels);
        raw['retention'] = rl;
        set('retention', rl.result, rl.total === 0
          ? 'No retention labels are configured in Microsoft Purview. If records are kept and deleted by other means, record that; otherwise create retention labels for the records you must keep'
          : rl.total + ' retention label(s) found in Microsoft Purview. Microsoft does not say here whether they are published to users, so confirm under Records management, Label policies' +
            (rl.withDisposition ? '. ' + rl.withDisposition + ' with an end-of-retention action' : '. None has an end-of-retention action, so nothing is deleted or sent for review automatically. If keeping records indefinitely is deliberate, record that'));
      } catch (e) {
        set('retention', 'review', 'Retention labels not readable: ' + e.message);
      }
    }

    /* --- Microsoft Defender for Cloud (1.205.0), only once Azure is
       connected in Integrations. Left unset otherwise, so it is not
       shown or scored for a client without Azure. At most 20
       subscriptions. --- */
    if (settings && settings.azureConnected === 'true') {
      var azTok = await azureTokenSilent();
      if (!azTok) {
        set('az-defender', 'manual', 'Azure is connected but no Azure sign-in was available. Reconnect Azure in Integrations.');
        set('az-basics', 'manual', 'Not checked: Azure is connected but no Azure sign-in was available. Reconnect Azure in Integrations.');
      } else {
        try {
          var subs = ((await arm('/subscriptions?api-version=2022-12-01', azTok)).value || []).filter(function (x) { return x.state === 'Enabled'; }).slice(0, 20);
          var azRows = await Promise.all(subs.map(async function (sub) {
            try {
              var sc = await arm('/subscriptions/' + sub.subscriptionId + '/providers/Microsoft.Security/secureScores/ascScore?api-version=2020-01-01', azTok);
              var pct = sc && sc.properties && sc.properties.score && sc.properties.score.percentage;
              return { name: sub.displayName || sub.subscriptionId, pct: typeof pct === 'number' ? Math.round(pct * 100) : null };
            } catch (e) { return { name: sub.displayName || sub.subscriptionId, pct: null }; }
          }));
          var azR = window.CheckpointLib.azureDefenderResult(azRows);
          raw['az-defender'] = { subscriptions: azRows };
          set('az-defender', azR.result, azR.note);
          /* 1.280.0: Azure basics. Three plain reads per subscription, each allowed to fail on its own. */
          var basicRows = await Promise.all(subs.map(async function (sub) {
            var base = '/subscriptions/' + sub.subscriptionId + '/providers/';
            var row = { name: sub.displayName || sub.subscriptionId, plans: null, storage: null, nsg: null };
            try {
              var pr = (await arm(base + 'Microsoft.Security/pricings?api-version=2024-01-01', azTok)).value || [];
              row.plans = { total: pr.length, on: pr.filter(function (x) { return x.properties && x.properties.pricingTier === 'Standard'; }).length };
            } catch (e1) { /* left unread */ }
            try {
              var sa = (await arm(base + 'Microsoft.Storage/storageAccounts?api-version=2023-05-01', azTok)).value || [];
              row.storage = { accounts: sa.length, publicAllowed: sa.filter(function (x) { return x.properties && x.properties.allowBlobPublicAccess === true; }).length };
            } catch (e2) { /* left unread */ }
            try {
              var ng = (await arm(base + 'Microsoft.Network/networkSecurityGroups?api-version=2023-09-01', azTok)).value || [];
              row.nsg = { openPorts: window.CheckpointLib.nsgOpenAdminPorts(ng) };
            } catch (e3) { /* left unread */ }
            return row;
          }));
          var azB = window.CheckpointLib.azureBasicsResult(basicRows);
          raw['az-basics'] = { subscriptions: basicRows.map(function (r) { return { name: r.name, plans: r.plans, storage: r.storage, openPorts: r.nsg ? r.nsg.openPorts.length : null }; }) };
          set('az-basics', azB.result, azB.note);
        } catch (e) {
          set('az-defender', 'manual', 'Azure subscriptions could not be read (' + ((e && e.message) || 'error') + '). The person scanning needs Reader or Security Reader on the subscriptions.');
          set('az-basics', 'manual', 'Not checked: Azure subscriptions could not be read. The person scanning needs Reader or Security Reader on the subscriptions.');
        }
      }
    }

    /* --- Password expiry (1.205.0): Directory.Read.All reads domains. --- */
    try {
      var domRows = await gAll('/domains?$select=id,isVerified,authenticationType,passwordValidityPeriodInDays');
      var pwR = window.CheckpointLib.passwordExpiryResult(domRows);
      raw['password-expiry'] = { domains: domRows.map(function (d) { return { id: d.id, days: d.passwordValidityPeriodInDays }; }) };
      set('password-expiry', pwR.result, pwR.note);
    } catch (e) {
      set('password-expiry', 'manual', 'Domains could not be read (' + ((e && e.message) || 'error') + '). Check the password expiration policy in the Microsoft 365 admin center.');
    }

    /* --- Email authentication: SPF, DMARC, DKIM (1.205.0) ---
       Read from public DNS, the same records any receiving mail server
       reads, through Cloudflare's DNS-over-HTTPS service (no account, no
       key; only the domain names are sent). The domains are the tenant's
       verified ones, minus onmicrosoft.com, which Microsoft runs. At
       most 20, so a tenant with hundreds of parked domains doesn't stall
       the scan. */
    async function dnsTxt(name, type) {
      try {
        var res = await fetch('https://cloudflare-dns.com/dns-query?name=' + encodeURIComponent(name) + '&type=' + (type || 'TXT'),
          { headers: { Accept: 'application/dns-json' } });
        if (!res.ok) return null;
        var j = await res.json();
        if (j.Status !== 0 && j.Status !== 3) return null; /* 3 = no such name: an answer, not a failure */
        return (j.Answer || []).filter(function (a) { return a.type === (type === 'CNAME' ? 5 : 16); })
          .map(function (a) { return String(a.data || '').replace(/^"|"$/g, '').replace(/"\s*"/g, ''); });
      } catch (e) { return null; }
    }
    var mailDomains = [];
    try {
      var tInfo = await tenantInfo();
      mailDomains = ((tInfo && tInfo.verifiedDomains) || [])
        .filter(function (d) { return !/\.onmicrosoft\.com$/i.test(d); }).slice(0, 20);
    } catch (e) { mailDomains = []; }
    if (!mailDomains.length) {
      var noDomains = 'The tenant has no custom domain, so there is no domain of yours to check.';
      set('email-spf', 'manual', noDomains); set('email-dmarc', 'manual', noDomains); set('email-dkim', 'manual', noDomains);
    } else {
      var dnsRows = await Promise.all(mailDomains.map(async function (d) {
        var r = await Promise.all([dnsTxt(d), dnsTxt('_dmarc.' + d), dnsTxt('selector1._domainkey.' + d, 'CNAME'), dnsTxt('selector2._domainkey.' + d, 'CNAME')]);
        return { domain: d, spf: r[0], dmarc: r[1], selector1: r[2] === null ? null : r[2].length > 0, selector2: r[3] === null ? null : r[3].length > 0 };
      }));
      raw['email-spf'] = raw['email-dmarc'] = raw['email-dkim'] = { domains: dnsRows };
      var spfR = window.CheckpointLib.emailSpfResult(dnsRows.map(function (r) { return { domain: r.domain, txt: r.spf }; }));
      var dmarcR = window.CheckpointLib.emailDmarcResult(dnsRows.map(function (r) { return { domain: r.domain, txt: r.dmarc }; }));
      var dkimR = window.CheckpointLib.emailDkimResult(dnsRows);
      set('email-spf', spfR.result, spfR.note);
      set('email-dmarc', dmarcR.result, dmarcR.note);
      set('email-dkim', dkimR.result, dkimR.note);
    }

    /* --- App registration secrets and certificates (1.205.0) ---
       Directory.Read.All, already granted, reads app registrations. */
    try {
      var appRows = await gAll('/applications?$select=displayName,appId,passwordCredentials,keyCredentials&$top=999');
      var appR = window.CheckpointLib.appCredentialResult(appRows, new Date().toISOString(), 30, 730);
      raw['app-credentials'] = { expiring: appR.expiring, longLived: appR.longLived, expiredOnly: appR.expiredOnly, withCredentials: appR.withCreds };
      set('app-credentials', appR.result, appR.note);
    } catch (e) {
      set('app-credentials', 'manual', 'App registrations could not be read (' + ((e && e.message) || 'error') + '). Check expiring secrets under Entra ID > App registrations.');
    }

    /* --- Checks with no MICROSOFT GRAPH signal ---

       These five are not unautomatable — they are scored from
       Checkpoint's own registers instead (Calendar, Documents, Vendors
       and Training), by app.js's applyTrainingCheckResult() and
       applyRegisterCheckResults() immediately after this function
       returns. See lib.js's backupCheckResult() and friends for the
       reasoning; the short version is that the evidence an auditor
       wants for "are backups tested" is a restore-test record, which is
       a Calendar row rather than anything Graph can answer.

       They are seeded 'manual' here anyway, deliberately, for two
       reasons. A stored scan detail stays self-consistent if it is ever
       read without the client-side pass having run; and 'manual' is the
       right answer for a tenant whose registers are empty, which is
       exactly what those functions return in that case. Never seeded
       'pass' — silence is not evidence. --- */
    set('backup',   'manual', 'Backup restore testing is scored from the Checkpoint calendar');
    set('bcp',      'manual', 'Continuity plan and failover testing are scored from the Checkpoint document register and calendar');
    set('supplier', 'manual', 'Supplier assessment currency is scored from the Checkpoint supplier register');
    set('policy',   'manual', 'Policy publication and review cadence are scored from the Checkpoint document register');
    set('training', 'manual', 'Security awareness training completion is scored from the Checkpoint training register');
    set('audit-review',     'manual', 'Independent review currency is scored from the Checkpoint audit programme');
    set('incident-lessons', 'manual', 'Post-incident write-up completeness is scored from the Checkpoint incident register');

    /* Kept with the scan so the scheduled monitor can alert on a new
       Global Administrator or an MFA coverage drop since this scan
       (keyChanges() in azure/PostureMonitor/index.js). */
    var facts = {};
    if (raw['admins'] && raw['admins'].globalAdministrators) facts.globalAdmins = raw['admins'].globalAdministrators.map(function (m) { return m.userPrincipalName || m.id; }).filter(Boolean).sort();
    if (raw['mfa-registration'] && typeof raw['mfa-registration'].pct === 'number') facts.mfaCapablePct = raw['mfa-registration'].pct;
    return { results: results, notes: notes, raw: raw, facts: facts, secureScore: ss ? { current: ss.currentScore, max: ss.maxScore } : null };
  }

  /* Signed-in tenant's identity — id (Entra tenant GUID), displayName,
     and verifiedDomains (every domain name this tenant has verified
     ownership of, e.g. 'contoso.com', 'contoso.onmicrosoft.com') — one
     Graph round trip both tenantName() (display only) and the
     activation system's tenant-binding check (app.js's
     tenantIdsFor()) build on, since an activation file's tenantId can
     legitimately be either the GUID or a verified domain. */
  var tenantInfoCache = null;
  async function tenantInfo(force) {
    if (tenantInfoCache && !force) return tenantInfoCache;
    try {
      var org = await g('/organization?$select=id,displayName,verifiedDomains');
      var o = org.value && org.value[0];
      tenantInfoCache = o ? {
        id: o.id, displayName: o.displayName || '',
        verifiedDomains: (o.verifiedDomains || []).map(function (v) { return v.name; }).filter(Boolean)
      } : null;
    } catch (e) { tenantInfoCache = null; }
    return tenantInfoCache;
  }

  /* Tenant display name for the topbar */
  async function tenantName() {
    var info = await tenantInfo();
    return (info && info.displayName) || '';
  }

  var MAX_SIMPLE_UPLOAD = 4 * 1024 * 1024; /* Graph's simple-PUT upload ceiling */
  var folderIdCache = {}; /* driveId|category -> folder item id, per session */

  /* Category folders keep evidence organised without practitioners
     inventing ad hoc structures per client. Created lazily on first
     upload into that category, then cached for the session. */
  async function ensureFolder(driveId, folderName) {
    var cacheKey = driveId + '|' + folderName;
    if (folderIdCache[cacheKey]) return folderIdCache[cacheKey];
    try {
      var existing = await g('/drives/' + driveId + '/root:/' + encodeURIComponent(folderName), { scopes: CONFIG.scopesProvision });
      folderIdCache[cacheKey] = existing.id;
      return existing.id;
    } catch (e) {
      if (e.status !== 404) throw e;
      var created = await g('/drives/' + driveId + '/root/children', {
        method: 'POST',
        body: { name: folderName, folder: {}, '@microsoft.graph.conflictBehavior': 'rename' },
        scopes: CONFIG.scopesProvision
      });
      folderIdCache[cacheKey] = created.id;
      return created.id;
    }
  }

  /* Real document storage for evidence/policies — a small file (<=4MB,
     which covers the vast majority of policy/evidence documents) goes
     straight up via a single PUT. Larger files are rejected with a
     clear message rather than silently failing or half-uploading. */
  async function uploadSmallFile(driveId, category, filename, file) {
    var folderId = await ensureFolder(driveId, category);
    return uploadSmallFileTo(driveId, folderId, filename, file);
  }

  /* The upload itself, into a folder already resolved to an item id —
     shared by category uploads above and evidence-folder uploads. */
  async function uploadSmallFileTo(driveId, folderId, filename, file) {
    if (file.size > MAX_SIMPLE_UPLOAD) {
      throw new Error('File is larger than 4 MB — upload it directly in SharePoint, then paste its link as evidence instead.');
    }
    var t = await token(CONFIG.scopesProvision);
    var url = 'https://graph.microsoft.com/v1.0/drives/' + driveId + '/items/' + folderId + ':/' + encodeURIComponent(filename) + ':/content';
    var res = await fetch(url, {
      method: 'PUT',
      headers: { Authorization: 'Bearer ' + t, 'Content-Type': file.type || 'application/octet-stream' },
      body: file
    });
    var j = await res.json().catch(function () { return {}; });
    if (!res.ok) throw new Error((j.error && j.error.message) || ('Upload failed: ' + res.status));
    return j;
  }

  /* Any size: a Graph upload session, sent in 3.75 MB chunks (a
     multiple of 320 KiB, as Graph requires). Used for backups, which can
     outgrow the 4 MB single PUT. The upload URL is pre-authorised, so
     the chunks carry no bearer token. */
  async function uploadFileToPath(driveId, segments, filename, blob) {
    var path = segments.concat([filename]).map(encodeURIComponent).join('/');
    var session = await g('/drives/' + driveId + '/root:/' + path + ':/createUploadSession', {
      method: 'POST', body: { item: { '@microsoft.graph.conflictBehavior': 'replace' } }, scopes: CONFIG.scopesProvision
    });
    var CHUNK = 320 * 1024 * 12, size = blob.size, last = null;
    try {
      for (var start = 0; start < size; start += CHUNK) {
        var end = Math.min(start + CHUNK, size), res;
        try {
          res = await fetch(session.uploadUrl, { method: 'PUT', headers: { 'Content-Range': 'bytes ' + start + '-' + (end - 1) + '/' + size }, body: blob.slice(start, end) });
        } catch (netErr) {
          /* "Failed to fetch" / "Load failed": the browser would not send the piece (blocked by the page's security
             policy, or the connection dropped). Say so plainly; nothing reached SharePoint. */
          var plain = new Error('Checkpoint could not send this file to SharePoint (the browser refused or lost the connection to the upload address). Nothing was saved in SharePoint.');
          plain.userFacing = true; plain.code = 'upload_unreachable';
          throw plain;
        }
        last = await res.json().catch(function () { return {}; });
        if (!res.ok && res.status !== 202) throw new Error((last.error && last.error.message) || ('Upload failed: ' + res.status));
      }
      /* Only the last piece answers with the saved file. Anything else is not a saved file. */
      if (!last || !last.id) throw new Error('SharePoint did not confirm the file was saved. Nothing was recorded as saved.');
    } catch (e) {
      /* Ask SharePoint to drop the half-made upload so it leaves no empty placeholder. Best effort. */
      try { await fetch(session.uploadUrl, { method: 'DELETE' }); } catch (ignore) { /* blocked or offline: nothing more to do */ }
      throw e;
    }
    return last;
  }

  /* ============================================================
     Evidence folders (Documents/Evidence/<framework>/<control>) —
     see lib.js's planEvidenceFolders(). A tenant can have several
     hundred applicable controls and clauses across its frameworks, so
     creation and listing go through Graph JSON batching (20 requests a
     round trip) rather than one call per folder.
     ============================================================ */
  var GRAPH_BATCH_MAX = 20;

  /* requests: [{ method, url (relative to v1.0), body }]. Returns the
     responses in the same order, each { status, body }. A request
     throttled inside the batch (429/503) is retried once in the next
     round after the longest Retry-After it was given. */
  async function graphBatch(requests, opts) {
    opts = opts || {};
    var results = new Array(requests.length);
    var pending = requests.map(function (r, i) { return i; });
    for (var round = 0; round < 2 && pending.length; round++) {
      var retry = [], wait = 0;
      for (var start = 0; start < pending.length; start += GRAPH_BATCH_MAX) {
        var chunk = pending.slice(start, start + GRAPH_BATCH_MAX);
        var body = { requests: chunk.map(function (idx) {
          var r = requests[idx];
          var req = { id: String(idx), method: r.method || 'GET', url: r.url };
          if (r.body) { req.body = r.body; req.headers = { 'Content-Type': 'application/json' }; }
          return req;
        }) };
        var j = await g('/$batch', { method: 'POST', body: body, scopes: opts.scopes });
        ((j && j.responses) || []).forEach(function (resp) {
          var idx = parseInt(resp.id, 10);
          if ((resp.status === 429 || resp.status === 503) && round === 0) {
            retry.push(idx);
            var ra = parseInt(resp.headers && (resp.headers['Retry-After'] || resp.headers['retry-after']), 10);
            if (ra > wait) wait = ra;
            return;
          }
          results[idx] = { status: resp.status, body: resp.body };
        });
      }
      pending = retry;
      if (pending.length) await new Promise(function (resolve) { setTimeout(resolve, Math.min(wait || 2, 30) * 1000); });
    }
    pending.forEach(function (idx) { results[idx] = { status: 429, body: null }; });
    return results;
  }

  function driveItemPath(segments) {
    return segments.map(function (s) { return encodeURIComponent(s); }).join('/');
  }

  /* Resolves (creating as needed) a folder path from the library root,
     e.g. ['Evidence', 'ISO-IEC 27001-2022']. Cached per session like
     ensureFolder(). Returns { id, webUrl }. */
  var folderPathCache = {};
  async function ensureFolderPath(driveId, segments) {
    var cacheKey = driveId + '|' + segments.join('/');
    if (folderPathCache[cacheKey]) return folderPathCache[cacheKey];
    var opts = { scopes: CONFIG.scopesProvision };
    var item;
    try {
      item = await g('/drives/' + driveId + '/root:/' + driveItemPath(segments) + '?$select=id,webUrl', opts);
    } catch (e) {
      if (e.status !== 404) throw e;
      var parent = segments.length > 1 ? await ensureFolderPath(driveId, segments.slice(0, -1)) : null;
      var url = parent ? '/drives/' + driveId + '/items/' + parent.id + '/children' : '/drives/' + driveId + '/root/children';
      try {
        item = await g(url, { method: 'POST', body: { name: segments[segments.length - 1], folder: {}, '@microsoft.graph.conflictBehavior': 'fail' }, scopes: CONFIG.scopesProvision });
      } catch (e2) {
        /* created by another tab or person between our read and write */
        if (e2.status !== 409) throw e2;
        item = await g('/drives/' + driveId + '/root:/' + driveItemPath(segments) + '?$select=id,webUrl', opts);
      }
    }
    folderPathCache[cacheKey] = { id: item.id, webUrl: item.webUrl };
    return folderPathCache[cacheKey];
  }

  /* Child folders of one folder: [{ id, name, webUrl, childCount }]. */
  async function listChildFolders(driveId, itemId) {
    var rows = await gAll('/drives/' + driveId + '/items/' + itemId + '/children?$select=id,name,webUrl,folder&$top=200', { scopes: CONFIG.scopesProvision });
    return rows.filter(function (r) { return r.folder; }).map(function (r) {
      return { id: r.id, name: r.name, webUrl: r.webUrl, childCount: (r.folder && r.folder.childCount) || 0 };
    });
  }

  /* Creates the named child folders under parentId. An existing name
     (409) is not an error: it is looked up instead, so running this
     twice, or from two browsers at once, converges on one folder each.
     Returns { name: { id, webUrl } } for every folder that exists
     afterwards; names that failed outright are absent. */
  async function createChildFolders(driveId, parentId, names) {
    var out = {};
    if (!names.length) return out;
    var res = await graphBatch(names.map(function (n) {
      return { method: 'POST', url: '/drives/' + driveId + '/items/' + parentId + '/children', body: { name: n, folder: {}, '@microsoft.graph.conflictBehavior': 'fail' } };
    }), { scopes: CONFIG.scopesProvision });
    var conflicted = [];
    res.forEach(function (r, i) {
      if (r && r.status >= 200 && r.status < 300 && r.body) out[names[i]] = { id: r.body.id, webUrl: r.body.webUrl };
      else if (r && r.status === 409) conflicted.push(names[i]);
    });
    if (conflicted.length) {
      var existing = await listChildFolders(driveId, parentId);
      existing.forEach(function (e) { if (conflicted.indexOf(e.name) !== -1) out[e.name] = { id: e.id, webUrl: e.webUrl }; });
    }
    return out;
  }

  /* Files (and sub-folders, flagged) inside each of several folders,
     batched. Returns { itemId: [{ name, lastModifiedDateTime, webUrl,
     folder }] }. A folder whose listing needs more than one page has
     its remaining pages followed individually. */
  async function listChildrenMany(driveId, itemIds) {
    var out = {};
    if (!itemIds.length) return out;
    var opts = { scopes: CONFIG.scopesProvision };
    var res = await graphBatch(itemIds.map(function (id) {
      return { url: '/drives/' + driveId + '/items/' + id + '/children?$select=id,name,webUrl,lastModifiedDateTime,file,folder&$top=200' };
    }), opts);
    for (var i = 0; i < res.length; i++) {
      var r = res[i];
      if (!r || r.status !== 200 || !r.body) continue;
      var rows = (r.body.value || []).slice();
      var next = r.body['@odata.nextLink'];
      if (next) rows = rows.concat(await collectPages(next, function (u) { return g(u, opts); }));
      out[itemIds[i]] = rows.map(function (f) {
        return { id: f.id, name: f.name, webUrl: f.webUrl, lastModifiedDateTime: f.lastModifiedDateTime || '', folder: !!f.folder };
      });
    }
    return out;
  }

  /* Each returned file carries its underlying SharePoint list item's
     custom fields as `fields` — that's where the document-control
     register (DocOwner/DocVersion/DocStatus/... — see store.js's
     DOC_META_COLUMNS) lives. The $expand is attempted first and the
     plain query is used as a fallback, because a library whose
     register columns were never provisioned (an older tenant, or one
     whose admin locked the schema) can reject the expand outright;
     degrading to blank metadata is strictly better than an empty
     Documents view. */
  async function listDriveFiles(driveId) {
    var provisionOpts = { scopes: CONFIG.scopesProvision };
    var folders = await gAll('/drives/' + driveId + '/root/children?$select=id,name,folder&$top=200', provisionOpts);
    var out = [];
    var select = '$select=id,name,size,webUrl,lastModifiedDateTime';
    for (var i = 0; i < folders.length; i++) {
      var f = folders[i];
      if (!f.folder) continue; /* skip any stray root-level file uploaded before categorisation existed */
      /* Evidence/ holds per-control folders, not documents — it is read
         by the evidence-folder sync, and its framework sub-folders would
         otherwise list here as if they were files. */
      if (f.name === window.CheckpointLib.EVIDENCE_ROOT) continue;
      /* Checkpoint backups/ holds dated zips, not controlled documents. */
      if (f.name === window.CheckpointLib.BACKUP_ROOT) continue;
      /* Copilot briefing/ holds the briefing Checkpoint writes for the
         Microsoft 365 Copilot agent, not a controlled document. */
      if (f.name === window.CheckpointLib.COPILOT_ROOT) continue;
      var base = '/drives/' + driveId + '/items/' + f.id + '/children?' + select;
      var files;
      try {
        files = await gAll(base + ',listItem&$expand=listItem($expand=fields)&$orderby=lastModifiedDateTime desc&$top=200', provisionOpts);
      } catch (e) {
        files = await gAll(base + '&$orderby=lastModifiedDateTime desc&$top=200', provisionOpts);
      }
      /* eslint-disable-next-line no-loop-func */
      files.forEach(function (file) {
        if (!file.name) return;
        out.push({
          id: file.id, name: file.name, url: file.webUrl, size: file.size || 0,
          modified: (file.lastModifiedDateTime || '').slice(0, 10), category: f.name,
          fields: (file.listItem && file.listItem.fields) || {}
        });
      });
    }
    return out;
  }

  /* ============================================================
     Attestation audiences — who a policy has to be acknowledged by.
     Both read-only, both covered by the Directory.Read.All scope the
     app already requests at sign-in, so neither triggers a fresh
     consent prompt.
     ============================================================ */

  /* Enabled member accounts with a mailbox-shaped UPN. Guests
     (userType Guest) are excluded: an external collaborator is not
     "relevant personnel" under A.5.1, and including them would inflate
     every campaign's denominator with people who will never respond.
     Disabled accounts are excluded for the same reason — a leaver
     can't attest, and counting them makes a complete campaign look
     permanently incomplete. */
  async function listTenantUsers() {
    var opts = { scopes: CONFIG.scopesReadOnly };
    var users = await gAll('/users?$select=id,displayName,userPrincipalName,accountEnabled,userType,mail,jobTitle,assignedLicenses&$top=999', opts);
    return users
      .filter(function (u) { return u.accountEnabled !== false && u.userType !== 'Guest' && u.userPrincipalName; })
      .filter(function (u) { return u.userPrincipalName.indexOf('#EXT#') === -1; })
      .map(function (u) {
        return { id: u.id, name: u.displayName || u.userPrincipalName, upn: u.userPrincipalName, mail: u.mail || u.userPrincipalName, jobTitle: u.jobTitle || '', hasMail: !!u.mail, licensed: Array.isArray(u.assignedLicenses) ? u.assignedLicenses.length > 0 : null };
      })
      .sort(function (a, b) { return a.name.localeCompare(b.name); });
  }

  /* Disabled member accounts: the people who have left, for handing
     over what they owned (A.5.11, A.6.5). Read-only. */
  async function listDisabledUsers() {
    var opts = { scopes: CONFIG.scopesReadOnly };
    var users = await gAll('/users?$select=id,displayName,userPrincipalName,accountEnabled,userType,mail,jobTitle&$top=999', opts);
    return users
      .filter(function (u) { return u.accountEnabled === false && u.userType !== 'Guest' && u.userPrincipalName && u.userPrincipalName.indexOf('#EXT#') === -1; })
      .map(function (u) { return { id: u.id, name: u.displayName || u.userPrincipalName, upn: u.userPrincipalName, mail: u.mail || u.userPrincipalName, jobTitle: u.jobTitle || '' }; });
  }

  /* Every account with what the access review needs (A.5.18, A.8.2):
     enabled, member or guest, created, last sign-in, licence count,
     active directory roles and manager. Read-only. Sign-in activity
     needs Entra ID P1 and AuditLog.Read.All; without it the list still
     loads and signInKnown is false. Roles are active assignments only
     (an eligible PIM role is not standing access). */
  async function accountInventory() {
    var opts = { scopes: CONFIG.scopesReadOnly };
    var sel = 'id,displayName,userPrincipalName,mail,accountEnabled,userType,createdDateTime,assignedLicenses';
    var users, signInKnown = true;
    try { users = await gAll('/users?$select=' + sel + ',signInActivity&$top=999', opts); }
    catch (e) { signInKnown = false; users = await gAll('/users?$select=' + sel + '&$top=999', opts); }
    var roles = {}, rolesKnown = true;
    try {
      var names = {};
      (await gAll('/roleManagement/directory/roleDefinitions?$select=id,displayName', opts)).forEach(function (d) { names[d.id] = d.displayName; });
      (await gAll('/roleManagement/directory/roleAssignments?$select=principalId,roleDefinitionId', opts)).forEach(function (a) {
        var n = names[a.roleDefinitionId] || 'Directory role';
        var list = roles[a.principalId] = roles[a.principalId] || [];
        if (list.indexOf(n) === -1) list.push(n);
      });
    } catch (e) { rolesKnown = false; }
    var managers = {};
    try {
      (await gAll('/users?$select=id&$expand=manager($select=displayName,mail,userPrincipalName)&$top=999', opts)).forEach(function (u) {
        if (u.manager) managers[u.id] = { name: u.manager.displayName || '', mail: u.manager.mail || u.manager.userPrincipalName || '' };
      });
    } catch (e) { /* no manager data: reviews go to the review owner */ }
    return {
      signInKnown: signInKnown, rolesKnown: rolesKnown,
      users: users.filter(function (u) { return u.userPrincipalName; }).map(function (u) {
        var si = u.signInActivity || {};
        var last = [si.lastSignInDateTime, si.lastNonInteractiveSignInDateTime, si.lastSuccessfulSignInDateTime].filter(Boolean).sort().pop() || '';
        return { id: u.id, upn: u.userPrincipalName, name: u.displayName || u.userPrincipalName, mail: u.mail || '', type: u.userType === 'Guest' || u.userPrincipalName.indexOf('#EXT#') !== -1 ? 'Guest' : 'Member',
          enabled: u.accountEnabled !== false, created: u.createdDateTime || '', lastSignIn: last, licensed: (u.assignedLicenses || []).length, roles: roles[u.id] || [], manager: managers[u.id] || null };
      })
    };
  }

  /* Free/busy for up to 20 people at a time between two instants
     (POST /me/calendar/getSchedule). Calendars.ReadBasic, requested
     on first use. Returns getSchedule's value array, times in UTC. */
  async function getSchedules(mails, startIso, endIso) {
    var out = [], list = (mails || []).filter(Boolean);
    for (var i = 0; i < list.length; i += 20) {
      var j = await g('/me/calendar/getSchedule', { method: 'POST', scopes: CONFIG.scopesCalendar, body: {
        schedules: list.slice(i, i + 20), startTime: { dateTime: startIso.replace(/Z$/, ''), timeZone: 'UTC' }, endTime: { dateTime: endIso.replace(/Z$/, ''), timeZone: 'UTC' }, availabilityViewInterval: 15 } });
      out = out.concat((j && j.value) || []);
    }
    return out;
  }

  /* The latest completed Defender attack simulation and, per targeted
     person, whether they were compromised (clicked or entered
     credentials) or reported it. AttackSimulation.Read.All, read-only.
     null when no simulation has completed. */
  async function phishingSimulationResults() {
    var opts = { scopes: CONFIG.scopesReadOnly };
    var sims = await gAll('/security/attackSimulation/simulations?$select=id,displayName,status,launchDateTime,completionDateTime', opts);
    var done = sims.filter(function (x) { return String(x.status || '').toLowerCase() === 'succeeded' || x.completionDateTime; })
      .sort(function (a, b) { return String(b.completionDateTime || '').localeCompare(String(a.completionDateTime || '')); });
    if (!done.length) return null;
    var sim = done[0];
    var users = await gAll('/security/attackSimulation/simulations/' + encodeURIComponent(sim.id) + '/report/simulationUsers', opts);
    return {
      sim: { id: sim.id, name: sim.displayName || 'Simulation', launched: String(sim.launchDateTime || '').slice(0, 10), completed: String(sim.completionDateTime || '').slice(0, 10) },
      users: users.map(function (u) {
        var su = u.simulationUser || {};
        return { name: su.displayName || su.email || '', email: su.email || '', compromised: !!(u.isCompromised || u.compromisedDateTime), reported: !!u.reportedPhishDateTime };
      })
    };
  }

  /* Owners and direct members of the chosen groups, for the access
     review's group lines. Read-only (Directory.Read.All). */
  async function groupAccess(groupIds) {
    var opts = { scopes: CONFIG.scopesReadOnly }, out = [];
    for (var i = 0; i < (groupIds || []).length; i++) {
      var id = groupIds[i];
      try {
        var grp = await g('/groups/' + encodeURIComponent(id) + '?$select=id,displayName', opts);
        var owners = await gAll('/groups/' + encodeURIComponent(id) + '/owners/microsoft.graph.user?$select=displayName,mail,userPrincipalName', opts);
        var members = await gAll('/groups/' + encodeURIComponent(id) + '/members/microsoft.graph.user?$select=displayName,mail,userPrincipalName,userType&$top=999', opts);
        out.push({ id: grp.id, name: grp.displayName || id,
          owners: owners.map(function (o) { return { name: o.displayName || '', mail: o.mail || o.userPrincipalName || '' }; }),
          members: members.filter(function (m) { return m.userPrincipalName; }).map(function (m) { return { upn: m.userPrincipalName, name: m.displayName || m.userPrincipalName, mail: m.mail || '', type: m.userType === 'Guest' ? 'Guest' : 'Member' }; }) });
      } catch (e) { /* a group that cannot be read is left out, not guessed */ }
    }
    return out;
  }

  async function listTenantGroups() {
    var opts = { scopes: CONFIG.scopesReadOnly };
    var groups = await gAll('/groups?$select=id,displayName,mailNickname&$top=999', opts);
    return groups
      .map(function (g) { return { id: g.id, name: g.displayName || g.mailNickname || g.id }; })
      .sort(function (a, b) { return a.name.localeCompare(b.name); });
  }

  /* Transitive members so a campaign aimed at "All Staff" still reaches
     everyone when that group is built from nested department groups —
     the common shape in any tenant past a few dozen people, and a
     silent under-count is exactly the failure an attestation register
     must not have. */
  async function listGroupMembers(groupId) {
    var opts = { scopes: CONFIG.scopesReadOnly };
    var members = await gAll('/groups/' + groupId + '/transitiveMembers/microsoft.graph.user?$select=id,displayName,userPrincipalName,accountEnabled,userType,mail,jobTitle,assignedLicenses&$top=999', opts);
    return members
      .filter(function (u) { return u.accountEnabled !== false && u.userType !== 'Guest' && u.userPrincipalName; })
      .filter(function (u) { return u.userPrincipalName.indexOf('#EXT#') === -1; })
      .map(function (u) {
        return { id: u.id, name: u.displayName || u.userPrincipalName, upn: u.userPrincipalName, mail: u.mail || u.userPrincipalName, jobTitle: u.jobTitle || '', hasMail: !!u.mail, licensed: Array.isArray(u.assignedLicenses) ? u.assignedLicenses.length > 0 : null };
      })
      .sort(function (a, b) { return a.name.localeCompare(b.name); });
  }

  /* Writes custom columns onto the SharePoint list item behind a drive
     item — the document-control register's only write path. PATCH is a
     merge, so only the keys passed are touched. */
  async function setDriveItemFields(driveId, itemId, fields) {
    return g('/drives/' + driveId + '/items/' + itemId + '/listItem/fields', {
      method: 'PATCH', body: fields, scopes: CONFIG.scopesProvision
    });
  }

  /* Encodes a sharing URL (any SharePoint/OneDrive webUrl) into the
     token Graph's /shares API expects — documented, GA on v1.0:
     base64, converted to unpadded base64url, prefixed "u!". Lets a
     caller resolve a webUrl straight to a DriveItem without ever
     having stored that item's id — see fetchSharedItemField() below,
     which is exactly why this exists: Controls only ever persisted
     evidenceUrl (the webUrl captureAutoEvidence() got back from the
     upload), never the underlying driveItem id. */
  function encodeSharingUrl(url) {
    var b64 = btoa(unescape(encodeURIComponent(url)));
    var b64url = b64.replace(/=+$/, '').replace(/\//g, '_').replace(/\+/g, '-');
    return 'u!' + b64url;
  }

  /* Reads one custom SharePoint column back off the list item behind a
     webUrl — used by app.js's viewEvidence() to read the JSON
     Store.uploadDocument()'s meta param wrote alongside the
     auto-evidence file itself (see docFieldsFrom() in store.js).
     Deliberately NOT /driveItem/content: confirmed against a real
     tenant, that endpoint redirects to a storage URL that does not
     grant CORS to this app's origin, so a browser fetch() of it fails
     with an opaque network error ("Load failed"/"Failed to fetch")
     before any HTTP response is even seen — a structural limitation of
     reading file BYTES client-side via Graph, not something a retry or
     a header fixes. The driveItem's own JSON representation (this
     call) is a normal Graph resource with no such redirect, same as
     every other Graph call this app already makes successfully. */
  async function fetchSharedItemField(url, fieldName) {
    var j = await g('/shares/' + encodeSharingUrl(url) + '/driveItem?$expand=listItem($expand=fields)', { scopes: CONFIG.scopesProvision });
    var value = j.listItem && j.listItem.fields && j.listItem.fields[fieldName];
    if (!value) throw new Error('No ' + fieldName + ' recorded on this item — it may predate this feature.');
    return value;
  }

  /* Resolves a webUrl (any evidence link this app itself generated —
     a policy document, an uploaded file) to its @microsoft.graph.
     downloadUrl: confirmed via Microsoft's own Graph documentation, a
     short-lived, PRE-AUTHENTICATED URL — once Graph hands it back, no
     further sign-in is required to open it, unlike the document's own
     webUrl. That distinction is the whole point of using this: opening
     a bare SharePoint webUrl in a brand-new tab makes the browser do a
     fresh Microsoft sign-in handshake with SharePoint, and confirmed
     live, Safari's cross-site cookie blocking can strand that handshake
     on a blank page. A downloadUrl has no such handshake to strand —
     it serves the file directly. Callers fall back to the original
     webUrl on any failure (a non-Microsoft URL a human pasted in, a
     document this Graph session can't reach, ...), same as today. */
  async function fetchDownloadUrl(url) {
    var j = await g('/shares/' + encodeSharingUrl(url) + '/driveItem?$select=id,@microsoft.graph.downloadUrl', { scopes: CONFIG.scopesProvision });
    var downloadUrl = j['@microsoft.graph.downloadUrl'];
    if (!downloadUrl) throw new Error('Could not resolve a direct link for this file.');
    return downloadUrl;
  }

  /* Status update email — sent as the signed-in user, via their own
     delegated token. No backend, no service account: Graph's sendMail
     returns 202 with no body, so this uses its own fetch rather than
     g() (which expects a JSON body on success). */
  /* attachments (optional): an array of Graph fileAttachment objects
     ({'@odata.type':'#microsoft.graph.fileAttachment', name,
     contentType, contentBytes}) — used by the owner console's welcome-
     pack send (a quick-start guide, and a signed activation file when
     one was produced via the signing endpoint). Every existing caller
     (status-update email, digest, questionnaire send) passes 3 args and
     is unaffected — attachments is simply omitted from the request body
     when not given. */
  async function sendMail(toCsv, subject, htmlBody, attachments, ccCsv) {
    var recipients = toCsv.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    var cc = String(ccCsv || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    if (!recipients.length) throw new Error('Enter at least one recipient email address.');
    var t = await token(CONFIG.scopesMail);
    var message = {
      subject: subject,
      body: { contentType: 'HTML', content: htmlBody },
      toRecipients: recipients.map(function (addr) { return { emailAddress: { address: addr } }; })
    };
    if (cc.length) message.ccRecipients = cc.map(function (addr) { return { emailAddress: { address: addr } }; });
    if (attachments && attachments.length) message.attachments = attachments;
    var res = await fetch('https://graph.microsoft.com/v1.0/me/sendMail', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: message, saveToSentItems: true })
    });
    if (!res.ok) {
      var j = await res.json().catch(function () { return {}; });
      throw new Error((j.error && j.error.message) || ('Send failed: ' + res.status));
    }
  }

  /* AI Governance discovery (only called while iso42001 is entitled —
     see app.js). Matches enterprise app (service principal) display
     names against known AI product/vendor keywords, reusing the same
     oauth2PermissionGrants data the riskyapps posture check already
     fetched that scan (passed in, not re-fetched) — the only new Graph
     call here is /servicePrincipals, covered by the same Directory.
     Read.All already in scopesReadOnly. Aggregates every grant per app
     so a high-privilege scope on ANY grant to that app is caught, not
     just whichever grant happened to be checked first. */
  var AI_KEYWORDS = [
    'copilot', 'openai', 'chatgpt', 'gpt-4', 'gpt-3', 'anthropic', 'claude',
    'gemini', 'bard', 'vertex ai', 'google ai', 'jasper', 'writer.com',
    'perplexity', 'midjourney', 'stability ai', 'stable diffusion',
    'hugging face', 'cohere', 'ai21', 'replicate', 'runwayml', 'synthesia',
    'elevenlabs', 'character.ai', 'you.com', 'poe', 'azure openai'
  ];
  var HIGH_PRIV_SCOPES = ['Directory.ReadWrite.All', 'Mail.ReadWrite', 'Mail.Send', 'Files.ReadWrite.All', 'Sites.FullControl.All', 'User.ReadWrite.All'];
  /* Asset discovery for the information asset register (A.5.9). Reads
     what Microsoft 365 can see — Intune-managed devices (with their
     primary user as owner), the tenant's own Entra enterprise
     applications, and SharePoint sites — and returns rows in the shape
     lib.js's mergeDiscoveredAssets() takes. Every source is read
     independently and a failure is reported, not thrown: sources that
     failed return no rows, and mergeDiscoveredAssets() only marks an
     asset missing when its OWN source was read successfully.
     All reads, no writes; nothing here needs a new permission. */
  var MICROSOFT_TENANT_IDS = ['f8cdef31-a31e-4b4a-93e4-5f571e91255a', '72f988bf-86f1-41af-91ab-2d7cd011db47'];
  async function discoverAssets() {
    var items = [], errors = {};
    try {
      var devs = await gAll('/deviceManagement/managedDevices?$select=id,deviceName,operatingSystem,osVersion,userPrincipalName,complianceState&$top=999');
      devs.forEach(function (d) {
        items.push({ source: 'Intune', sourceId: d.id, name: d.deviceName || d.id, type: 'Device', owner: d.userPrincipalName || '',
          location: [d.operatingSystem, d.osVersion].filter(Boolean).join(' ') + (d.complianceState ? ' · ' + d.complianceState : '') });
      });
    } catch (e) { errors.Intune = e.message; }
    try {
      var sps;
      try {
        sps = await gAll("/servicePrincipals?$filter=tags/any(t:t eq 'WindowsAzureActiveDirectoryIntegratedApp')&$select=id,displayName,appOwnerOrganizationId,servicePrincipalType&$top=999");
      } catch (e) {
        /* Some tenants reject the tags filter; read a capped page set
           instead and filter here. */
        sps = (await gCapped('/servicePrincipals?$select=id,displayName,appOwnerOrganizationId,servicePrincipalType,tags&$top=999', 5000)).rows
          .filter(function (x) { return (x.tags || []).indexOf('WindowsAzureActiveDirectoryIntegratedApp') !== -1; });
      }
      var apps = sps.filter(function (x) { return x.servicePrincipalType === 'Application' && MICROSOFT_TENANT_IDS.indexOf(x.appOwnerOrganizationId) === -1; });
      /* Each app's owner in Entra, where one is set, fills a blank owner on
         the register (never replaces one). Read in batches; a failure here
         just leaves owners blank. */
      var ownerOf = {};
      try {
        var res = await graphBatch(apps.map(function (x) { return { url: '/servicePrincipals/' + x.id + '/owners?$select=displayName,userPrincipalName,mail&$top=5' }; }));
        res.forEach(function (r, i) {
          var o = r && r.status === 200 && r.body && (r.body.value || []).find(function (u) { return u.userPrincipalName || u.mail; });
          if (o) ownerOf[apps[i].id] = o.userPrincipalName || o.mail;
        });
      } catch (e) { /* owners stay blank */ }
      apps.forEach(function (x) { items.push({ source: 'Entra', sourceId: x.id, name: x.displayName || x.id, type: 'Application', location: 'Entra enterprise application', owner: ownerOf[x.id] || '' }); });
    } catch (e) { errors.Entra = e.message; }
    try {
      var sites = await gAll('/sites?search=*&$select=id,displayName,name,webUrl&$top=999', { scopes: CONFIG.scopesProvision });
      /* A team site's Microsoft 365 group carries its Purview sensitivity
         label; matched by name, the label suggests the site's
         classification (only where none is set yet). */
      var labelOf = {};
      try {
        var grps = await gAll("/groups?$filter=groupTypes/any(c:c eq 'Unified')&$select=displayName,assignedLabels&$top=999");
        grps.forEach(function (gp) { var l = (gp.assignedLabels || [])[0]; if (l && l.displayName) labelOf[String(gp.displayName).toLowerCase()] = l.displayName; });
      } catch (e) { /* no labels read: classification stays blank */ }
      sites.filter(function (x) { return x.webUrl && x.webUrl.indexOf('-my.sharepoint.com') === -1; })
        .forEach(function (x) {
          var nm = x.displayName || x.name || x.webUrl, label = labelOf[String(nm).toLowerCase()] || '';
          items.push({ source: 'SharePoint', sourceId: x.id, name: nm, type: 'Information location', location: x.webUrl,
            classification: window.CheckpointLib.classificationFromLabel(label), label: label });
        });
    } catch (e) { errors.SharePoint = e.message; }
    return { items: items, errors: errors };
  }

  /* Third-party enterprise applications, for vendor discovery: name and
     publisher of every non-Microsoft application service principal.
     Read only. */
  /* Whether an evidence link still resolves, and when the file last
     changed. { ok: false } only for a definite not-found; anything
     else the check could not decide returns null. */
  async function probeEvidence(url) {
    try {
      var j = await g('/shares/' + encodeSharingUrl(url) + '/driveItem?$select=id,lastModifiedDateTime', { scopes: CONFIG.scopesProvision });
      return { ok: true, modified: j.lastModifiedDateTime || '' };
    } catch (e) {
      var st = (e && (e.status || e.statusCode)) || 0;
      if (st === 404 || /itemNotFound|could not be found|404/i.test(String(e && e.message))) return { ok: false };
      return null;
    }
  }

  async function discoverVendorApps() {
    var sps;
    try {
      sps = await gAll("/servicePrincipals?$filter=tags/any(t:t eq 'WindowsAzureActiveDirectoryIntegratedApp')&$select=id,displayName,appOwnerOrganizationId,servicePrincipalType,verifiedPublisher&$top=999");
    } catch (e) {
      sps = (await gCapped('/servicePrincipals?$select=id,displayName,appOwnerOrganizationId,servicePrincipalType,verifiedPublisher,tags&$top=999', 5000)).rows
        .filter(function (x) { return (x.tags || []).indexOf('WindowsAzureActiveDirectoryIntegratedApp') !== -1; });
    }
    return sps.filter(function (x) { return x.servicePrincipalType === 'Application' && MICROSOFT_TENANT_IDS.indexOf(x.appOwnerOrganizationId) === -1; })
      .map(function (x) {
        var pub = (x.verifiedPublisher && x.verifiedPublisher.displayName) || x.publisherName || '';
        return { id: x.id, name: x.displayName || x.id, publisher: /microsoft/i.test(pub) ? '' : pub };
      });
  }

  async function discoverAiSystems(oauthGrants) {
    var sps = await gAll('/servicePrincipals?$select=id,appId,displayName&$top=999');
    var byId = {};
    sps.forEach(function (sp) { byId[sp.id] = sp; });
    var byClient = {};
    (oauthGrants || []).forEach(function (g) {
      if (!byClient[g.clientId]) byClient[g.clientId] = [];
      byClient[g.clientId].push(g);
    });
    var candidates = [];
    Object.keys(byClient).forEach(function (clientId) {
      var sp = byId[clientId];
      if (!sp || !sp.displayName) return;
      var name = sp.displayName.toLowerCase();
      var matched = AI_KEYWORDS.find(function (k) { return name.indexOf(k) > -1; });
      if (!matched) return;
      var allScopes = [];
      byClient[clientId].forEach(function (g) { allScopes = allScopes.concat((g.scope || '').split(' ').filter(Boolean)); });
      var highPrivScopes = allScopes.filter(function (s) { return HIGH_PRIV_SCOPES.indexOf(s) > -1; });
      candidates.push({ id: sp.id, appId: sp.appId, name: sp.displayName, matchedKeyword: matched, scopes: allScopes, highPrivilegeScopes: highPrivScopes });
    });
    return candidates;
  }

  return {
    init: init, signIn: signIn, signOut: signOut, getAccount: getAccount, myAddresses: myAddresses, takeGraphFailures: takeGraphFailures,
    rememberLogin: rememberLogin, redirectError: redirectError,
    freshCapabilities: freshCapabilities, capabilitiesRefreshing: capabilitiesRefreshing,
    g: g, gAll: gAll, runPostureChecks: runPostureChecks, connectAzure: connectAzure, azureExposure: azureExposure, monitorSetupGraphToken: monitorSetupGraphToken, azureTokenForSetup: azureTokenForSetup, armRequest: armRequest, graphWithToken: graphWithToken, tenantName: tenantName, tenantInfo: tenantInfo,
    uploadSmallFile: uploadSmallFile, uploadSmallFileTo: uploadSmallFileTo, uploadFileToPath: uploadFileToPath, listDriveFiles: listDriveFiles,
    batch: graphBatch, grantedScopes: grantedScopes, ensureFolderPath: ensureFolderPath, listChildFolders: listChildFolders, createChildFolders: createChildFolders, listChildrenMany: listChildrenMany,
    setDriveItemFields: setDriveItemFields, fetchSharedItemField: fetchSharedItemField, fetchDownloadUrl: fetchDownloadUrl, sendMail: sendMail,
    listTenantUsers: listTenantUsers, listDisabledUsers: listDisabledUsers, accountInventory: accountInventory, getSchedules: getSchedules, phishingSimulationResults: phishingSimulationResults, groupAccess: groupAccess, discoverVendorApps: discoverVendorApps, probeEvidence: probeEvidence, listTenantGroups: listTenantGroups, listGroupMembers: listGroupMembers,
    discoverAiSystems: discoverAiSystems, discoverAssets: discoverAssets, detectCapabilities: detectCapabilities,
    tenantOverride: tenantOverride, setTenantOverride: setTenantOverride,
    detectRole: detectRole, aiToken: aiToken, signingToken: signingToken, readOnlyToken: readOnlyToken, identityToken: identityToken,
    /* Test-only surface — never used by the app itself. Lets the loop
       mechanics that don't depend on a signed-in MSAL session be
       exercised directly (test/graph-layer.test.mjs loads this file in a
       vm sandbox; Playwright or a browser console work too) with fake
       fetchOnce/fetchPage callbacks, since g() itself can't run in a
       test without a real session. encodeSharingUrl is pure and needs
       no stubbing at all. */
    __test: {
      fetchWithGraphRetry: fetchWithGraphRetry,
      GRAPH_MAX_RETRIES: GRAPH_MAX_RETRIES,
      collectPages: collectPages,
      encodeSharingUrl: encodeSharingUrl,
      token: token,
      setMsalForTest: function (m, acc) { msalApp = m; account = acc || null; redirectStarted = false; }
    }
  };
})();
