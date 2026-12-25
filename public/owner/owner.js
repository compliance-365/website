function isValidEmail(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s); }

/* Keyboard focus trap for a dialog-like container (the modal box, the
   drawer) — identical to the client app's own copy (public/checkpoint/
   app.js). Small and self-contained enough that duplicating it here
   (rather than reaching into the client bundle) is the right call —
   see the top of owner.js for why this bundle shares no code/state
   with app.js at all. */
function trapFocusKeydown(e, container) {
  if (e.key !== 'Tab') return;
  var focusables = container.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])');
  if (!focusables.length) { e.preventDefault(); return; }
  var first = focusables[0], last = focusables[focusables.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

/* Same modal helper as the client app's app.js — copied, not shared,
   deliberately (see the file-level comment below). */
var _modalFieldIdSeq = 0;
function showModal(opts) {
  return new Promise(function (resolve) {
    var overlay = document.getElementById('modalOverlay');
    var box = document.getElementById('modalBox');
    var hasFields = !!(opts.fields && opts.fields.length);
    var returnFocus = document.activeElement;
    box.innerHTML = '';

    var titleId = 'modalTitle' + (++_modalFieldIdSeq);
    var h3 = document.createElement('h3');
    h3.id = titleId;
    h3.textContent = opts.title || '';
    box.appendChild(h3);
    box.setAttribute('aria-labelledby', titleId);
    box.removeAttribute('aria-describedby');

    if (opts.message) {
      var msgId = 'modalMsg' + _modalFieldIdSeq;
      var msg = document.createElement('p');
      msg.id = msgId;
      msg.className = 'm-msg';
      msg.textContent = opts.message;
      box.appendChild(msg);
      box.setAttribute('aria-describedby', msgId);
    }

    var inputs = {};
    (opts.fields || []).forEach(function (f) {
      var wrap = document.createElement('div');
      wrap.className = 'm-field';
      var fieldId = 'modalField' + (++_modalFieldIdSeq);
      var label = document.createElement('label');
      label.textContent = f.label;
      label.setAttribute('for', fieldId);
      wrap.appendChild(label);
      var el = document.createElement(f.type === 'textarea' ? 'textarea' : f.type === 'select' ? 'select' : 'input');
      el.id = fieldId;
      if (f.type === 'select') {
        (f.options || []).forEach(function (o) {
          var opt = document.createElement('option');
          opt.value = o.value; opt.textContent = o.label;
          if (String(o.value) === String(f.value)) opt.selected = true;
          el.appendChild(opt);
        });
      } else {
        if (f.type && f.type !== 'textarea') el.type = f.type === 'email' ? 'email' : f.type;
        if (f.type === 'file') { if (f.accept) el.accept = f.accept; }
        else el.value = f.value || '';
      }
      if (f.placeholder) el.placeholder = f.placeholder;
      if (f.rows && f.type === 'textarea') el.rows = f.rows;
      wrap.appendChild(el);
      if (f.hint) {
        var hint = document.createElement('div');
        hint.className = 'src';
        hint.style.cssText = 'font-size:11.5px;margin-top:4px';
        hint.textContent = f.hint;
        wrap.appendChild(hint);
      }
      box.appendChild(wrap);
      inputs[f.id] = el;
    });

    var errorEl = document.createElement('div');
    errorEl.className = 'm-error';
    errorEl.setAttribute('role', 'alert');
    box.appendChild(errorEl);

    var btnRow = document.createElement('div');
    btnRow.className = 'm-btns';
    var cancelBtn = document.createElement('button');
    cancelBtn.className = 'btn ghost sm';
    cancelBtn.textContent = opts.cancelText || 'Cancel';
    var confirmBtn = document.createElement('button');
    confirmBtn.className = 'btn sm';
    confirmBtn.textContent = opts.confirmText || 'OK';
    btnRow.appendChild(cancelBtn);
    btnRow.appendChild(confirmBtn);
    box.appendChild(btnRow);

    function close(result) {
      overlay.classList.remove('open');
      box.classList.remove('open');
      document.removeEventListener('keydown', onKey);
      if (returnFocus && document.body.contains(returnFocus)) returnFocus.focus();
      resolve(result);
    }
    function cancelResult() { return hasFields ? null : false; }
    function tryConfirm() {
      var values = {};
      Object.keys(inputs).forEach(function (id) {
        var inp = inputs[id];
        values[id] = inp.type === 'file' ? ((inp.files && inp.files[0]) || null) : inp.value.trim();
      });
      var err = opts.validate ? opts.validate(values) : null;
      if (err) { errorEl.textContent = err; errorEl.classList.add('show'); return; }
      close(hasFields ? values : true);
    }
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); close(cancelResult()); return; }
      trapFocusKeydown(e, box);
      if (e.key === 'Enter' && e.target === cancelBtn) { e.preventDefault(); close(cancelResult()); }
      else if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); tryConfirm(); }
    }
    cancelBtn.addEventListener('click', function () { close(cancelResult()); });
    confirmBtn.addEventListener('click', tryConfirm);
    document.addEventListener('keydown', onKey);

    overlay.classList.add('open');
    box.classList.add('open');
    var firstField = box.querySelector('input:not([type=file]),textarea,select');
    if (firstField) { firstField.focus(); if (firstField.select) firstField.select(); }
    else confirmBtn.focus();
  });
}

/* ============================================================
   Checkpoint — owner console (internal-only)
   ------------------------------------------------------------
   Everything that used to be the client bundle's "Partner Console" —
   the client roster, renewals, module-licensing matrix, per-client
   sync, and the partner-prefixed SharePoint lists behind it — lives
   here now, in its own bundle, loaded only by public/owner/index.html
   (served at /owner/). public/checkpoint/app.js (the client-facing
   bundle) contains none of it.

   Shares config.js/version.js/graph.js/lib.js/devflag.js/
   msal-browser.min.js/styles.css with the client app — same physical
   files, referenced via a relative "../checkpoint/" path (see
   owner/index.html and scripts/hash-checkpoint-assets.mjs) — but talks
   to Microsoft Graph directly (window.Graph.g()/gAll(), the exact
   primitives store.js itself is built on) rather than sharing store.js
   or any of its private state. store.js/app.js/ai.js/report.js/
   guidance.js/templates.js/changelog.js/selftest.js are never loaded
   here at all.

   OPERATIONAL NOTE for whoever deploys this: MSAL's redirect URI is
   computed from the current page's own URL (graph.js's init()/signIn()
   — `location.origin + location.pathname`), so this tenant's Entra app
   registration needs BOTH .../checkpoint/ and .../owner/ listed as
   allowed SPA redirect URIs, not just the former. See SETUP.md.

   Access gate: this whole console only ever renders once a Compliance365
   activation for THIS tenant verifies AND its `type` is 'partner' — a
   signed-in user without one sees nothing but the activation screen
   (#activationGate below), identically to how a client tenant's app.js
   shows #notActivated. There is no separate authorization layer beyond
   that signed, Ed25519-verified file — same trust model as the client
   app, same reasoning (see tools/ISSUANCE.md). */
(function () {
  var CONFIG = window.CHECKPOINT_CONFIG;
  var ENTITLEMENT_STATE = null;
  /* The console's own version, apart from the Checkpoint app's. Fixes and
     polish move the last number; a real new feature moves the middle one.
     Add the newest entry first and change CONSOLE_VERSION to match (a test
     checks they agree). Shown at the foot of every page. */
  var CONSOLE_VERSION = '1.1.1';
  var CONSOLE_CHANGELOG = [
    { v: '1.1.1', d: '2026-12-25', t: 'The console no longer keeps any of a client\'s own wording when it syncs them. It used to save the client\'s scope statement, the scope of their next internal audit and the headlines of up to three audit findings. Now it keeps only scores, counts, percentages, dates and licensed frameworks. The client drawer says whether a scope statement is written, and the audit radar shows counts only. A copy saved earlier is dropped the next time that client\'s row is saved, which includes their next sync. To read the wording, open the client\'s own Checkpoint.' },
    { v: '1.1.0', d: '2026-12-24', t: 'The console now has its own version number and this list of changes. Fixed the Readiness trend column on Client health (it was blank for every client). The Delivery and Module matrix tables now stay inside their cards and scroll sideways when they are wider than the screen. The Attention column on Delivery is wide enough to read. The dashboard list is now headed "Look at these first". In the sample console, clients now show a current Checkpoint version, a sample sync is credited to "MSP account manager" (not "Demo user"), and the licence card, with its "remove licence" button, is hidden. Wording reads naturally ("4 steps", not "4 step(s)"; "17 Feb 2027", not "2027-02-17"), and the Delivery Plan column has room.' },
    { v: '1.0.0', d: '2026-12-24', t: 'Everything up to this date: the client roster and Sync all, Needs attention, Delivery board, Module matrix, Client health, MSP mode and the sample-data demo.' }
  ];
  /* Which console this is (lib ownerConsoleMode): 'full' for a partner
     activation, 'msp' for a managed service provider's. MSP mode shows
     the MSP's own clients and delivery, and none of Compliance365's
     revenue, prices, licence issuing or error reports. */
  var MODE = 'full';
  /* /owner/?demo=1 opens MSP mode on a sample portfolio of fictional
     companies (lib buildMspDemoPortfolio), with no sign-in. Nothing is
     read from or written to Microsoft 365, and a "Sample data" marker
     stays on screen the whole time. */
  var DEMO = /[?&]demo=1(&|#|$)/.test(location.search);
  function isMsp() { return MODE === 'msp'; }
  var siteId = null;
  var lists = {}; /* partner list key -> SharePoint list id, this session */
  var provisionOpts = { scopes: CONFIG.scopesProvision };

  /* Minimal id -> display-name lookup — NOT the full window.FRAMEWORKS
     registry (control sets, blurbs, content-pack wiring) the client
     bundle carries; this console only ever needs a name for a chip/
     column header, never a control list, so duplicating the full
     registry here would be pure bloat working against the whole point
     of a separate, smaller bundle. Keep in sync with store.js's
     FRAMEWORK_ORDER/FRAMEWORKS names by hand if a framework is ever
     added/renamed — a handful of ids, not a maintenance burden. */
  var FRAMEWORK_NAMES = {
    iso27001: 'ISO 27001', soc2: 'SOC 2', essential8: 'Essential Eight', is18: 'IS18 (QGEA)',
    iso42001: 'ISO 42001', iso27701: 'ISO 27701', dispirap: 'DISP / IRAP', nistcsf: 'NIST CSF',
    rffr: 'RFFR (ISM SoA)', cps234: 'CPS 234', privacyact: 'Privacy Act (APPs)',
    asdessentials: 'ASD Essentials', ai: 'AI assistant', outsideview: 'Outside view'
  };
  /* Must match store.js's window.FRAMEWORK_ORDER exactly — enforced by
     test/owner-framework-list.test.mjs, since this copy once fell three
     frameworks behind and they could not be issued from the console. */
  var FRAMEWORK_ORDER = ['iso27001', 'soc2', 'essential8', 'is18', 'iso42001', 'iso27701', 'dispirap', 'nistcsf', 'rffr', 'cps234', 'privacyact'];
  function fwName(fw) { return FRAMEWORK_NAMES[fw] || fw; }

  /* ================= small DOM helpers (same shapes as app.js's) ================= */
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  /* Plain wording for text the shared library writes: "4 step(s)" becomes
     "4 steps" (and "1 step"), and a date such as 2027-02-17 reads 17 Feb 2027.
     Done here, at the point of display, so the client app's own wording is
     not touched. */
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function plain(t) {
    return String(t == null ? '' : t)
      .replace(/(\d+) ([A-Za-z][A-Za-z ]*?)\(s\)/g, function (m, n, w) { return n + ' ' + w + (Number(n) === 1 ? '' : 's'); })
      .replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, function (m, y, mo, d) { return MONTHS[Number(mo) - 1] ? Number(d) + ' ' + MONTHS[Number(mo) - 1] + ' ' + y : m; });
  }
  /* 'T00:00' forces local midnight instead of UTC, but only parses when
     `d` is already date-only — see normaliseDateInput()'s comment for
     the Invalid Date this used to print for every synced client. */
  function fmtDate(d) {
    var s = window.CheckpointLib.normaliseDateInput(d);
    if (!s) return '—';
    return new Date(s + 'T00:00').toLocaleDateString('en-AU', { day: 'numeric', month: 'short' });
  }
  /* With the year — for licence and renewal dates, which span years:
     "10 Jul" issued and "10 Jul" expiry says nothing about which year. */
  function fmtDateY(d) {
    var s = window.CheckpointLib.normaliseDateInput(d);
    if (!s) return '—';
    return new Date(s + 'T00:00').toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function toast(msg) {
    var t = document.getElementById('toast'); t.innerHTML = msg; t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('show'); }, 3400);
  }
  function busy(on) { var el = document.getElementById('busy'); if (el) el.style.display = on ? 'flex' : 'none'; }
  function warn(e) { console.error(e); toast('<b>Sync issue:</b> ' + esc(e.message || e)); }

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function revealRows(container) {
    if (!container) return;
    var rows = container.children;
    if (!rows.length) return;
    if (prefersReducedMotion()) { for (var j = 0; j < rows.length; j++) rows[j].classList.remove('row-reveal'); return; }
    for (var i = 0; i < rows.length; i++) {
      rows[i].classList.add('row-reveal');
      rows[i].style.transitionDelay = Math.min(i * 30, 400) + 'ms';
    }
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        for (var k = 0; k < rows.length; k++) rows[k].classList.add('show');
      });
    });
  }
  function skeletonRows(n, cols) {
    var cells = [];
    for (var c = 0; c < cols; c++) cells.push('<td><div class="skeleton">&nbsp;</div></td>');
    var row = '<tr class="skeleton-row">' + cells.join('') + '</tr>';
    return new Array(n + 1).join(row);
  }

  /* Same count-up KPI animation as the client app's app.js (identical
     implementation, duplicated rather than shared — see this file's
     own top comment on why nothing is imported from app.js). Build
     markup with data-count="N", call runCountUps(container) once right
     after setting innerHTML. .kpi b already has tabular-nums in the
     shared stylesheet, so numbers never jitter width mid-animation. */
  function countUp(el, target) {
    var n = typeof target === 'number' ? target : parseFloat(target);
    if (!el || isNaN(n) || !isFinite(n)) return;
    var tail = '';
    for (var i = 0; i < el.childNodes.length; i++) {
      if (el.childNodes[i].nodeType === 1) tail += el.childNodes[i].outerHTML;
    }
    if (prefersReducedMotion()) { el.innerHTML = n + tail; return; }
    var start = null, duration = 1200;
    function frame(ts) {
      if (start === null) start = ts;
      var t = Math.min((ts - start) / duration, 1);
      var eased = 1 - Math.pow(1 - t, 3);
      el.innerHTML = Math.round(n * eased) + tail;
      if (t < 1) requestAnimationFrame(frame);
      else el.innerHTML = n + tail;
    }
    requestAnimationFrame(frame);
  }
  function runCountUps(root) {
    (root || document).querySelectorAll('[data-count]').forEach(function (el) {
      countUp(el, el.getAttribute('data-count'));
      el.removeAttribute('data-count');
    });
  }

  /* Compact currency formatting for the revenue board's KPI tiles —
     $12.3K/$1.2M style, same rounding convention as the client app's
     fmtUsdCompact(), just currency-aware (PartnerPrices rows can be in
     any currency string; AUD is the only one this console assumes a
     "$" prefix reads naturally for — anything else shows its ISO code
     instead of guessing a symbol). */
  function fmtMoneyCompact(n, currency) {
    n = Math.max(0, Number(n) || 0);
    var prefix = (!currency || currency === 'AUD' || currency === 'USD') ? '$' : (currency + ' ');
    if (n >= 1000000) return prefix + (Math.round(n / 100000) / 10) + 'M';
    if (n >= 1000) return prefix + Math.round(n / 1000) + 'K';
    return prefix + Math.round(n);
  }
  function fmtMoneyFull(n, currency) {
    n = Math.max(0, Number(n) || 0);
    var prefix = (!currency || currency === 'AUD' || currency === 'USD') ? '$' : (currency + ' ');
    return prefix + Math.round(n).toLocaleString('en-AU');
  }

  /* "As at" timestamp — every computed figure in this console names its
     data source AND when it was computed (req: "never render a stale
     number without saying so"), rather than a bare number that looks
     live but might be minutes or days old. */
  function fmtAsAt(d) {
    d = d || new Date();
    return d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }) + ' ' + d.toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' });
  }

  /* Tiny 3-point sparkline (readiness trend) — a handful of SVG line
     segments, no dependency on report.js's chart engine (deliberately
     not loaded here — see this file's top comment). Flat "—" text
     (never a fabricated line) when there's fewer than 2 points. */
  function sparkline(points) {
    if (!points || points.length < 2) return '<span style="color:var(--paper-faint)">—</span>';
    var w = 60, h = 20, pad = 2;
    var max = Math.max(100, Math.max.apply(null, points.map(function (p) { return p.score || 0; })));
    var min = 0;
    var step = (w - pad * 2) / (points.length - 1);
    var coords = points.map(function (p, i) {
      var x = pad + i * step;
      var y = h - pad - ((p.score - min) / (max - min || 1)) * (h - pad * 2);
      return x.toFixed(1) + ',' + y.toFixed(1);
    });
    var last = points[points.length - 1];
    var trendColor = points.length > 1 && last.score >= points[0].score ? 'var(--pass)' : 'var(--warn)';
    return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true"><polyline points="' + coords.join(' ') + '" fill="none" stroke="' + trendColor + '" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }

  var ICONS = {
    check: '<path d="M2.5 7.5l3 3 6-6.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
    close: '<path d="M3 3l8 8M11 3l-8 8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>'
  };
  function icon(name, opts) {
    opts = opts || {};
    var size = opts.size || 14;
    var style = 'display:inline-block;vertical-align:-2px;flex:none' + (opts.style ? ';' + opts.style : '');
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 14 14" style="' + style + '" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  }
  function emptyState(opts) {
    var body = '<div style="text-align:center;padding:34px 12px"><p style="color:var(--paper-faint);font-size:var(--fs-2);max-width:42ch;margin:0 auto">' + esc(opts.text) + '</p>' +
      (opts.cta ? '<button class="btn sm" data-action="' + opts.cta.action + '" style="margin-top:14px">' + esc(opts.cta.label) + '</button>' : '') + '</div>';
    return opts.asRow ? '<tr><td colspan="' + opts.colspan + '">' + body + '</td></tr>' : body;
  }

  var _drawerReturnFocus = null, _drawerKeyHandler = null;
  function openDrawerUi(label) {
    var drawer = document.getElementById('drawer');
    var overlay = document.getElementById('overlay');
    drawer.setAttribute('aria-label', label || 'Details');
    drawer.classList.add('open');
    overlay.classList.add('open');
    _drawerReturnFocus = document.activeElement;
    if (_drawerKeyHandler) document.removeEventListener('keydown', _drawerKeyHandler);
    _drawerKeyHandler = function (e) {
      if (e.key === 'Escape') { e.preventDefault(); OwnerApp.closeDrawer(); return; }
      trapFocusKeydown(e, drawer);
    };
    document.addEventListener('keydown', _drawerKeyHandler);
    var firstFocusable = drawer.querySelector('button,a[href],input,select,textarea');
    (firstFocusable || drawer).focus();
  }
  function closeDrawerUi() {
    var drawer = document.getElementById('drawer');
    var overlay = document.getElementById('overlay');
    drawer.classList.remove('open');
    overlay.classList.remove('open');
    if (_drawerKeyHandler) { document.removeEventListener('keydown', _drawerKeyHandler); _drawerKeyHandler = null; }
    if (_drawerReturnFocus && document.body.contains(_drawerReturnFocus)) _drawerReturnFocus.focus();
    _drawerReturnFocus = null;
  }

  /* ================= activation persistence (7.2's dual-store design, identically) ================= */
  function tenantStorageKey() {
    var acc = Graph.getAccount();
    return (acc && (acc.tenantId || acc.homeAccountId)) || 'default';
  }
  function activationStorageKey() { return 'cpActivation:v1:' + tenantStorageKey(); }
  function readLocalActivation() {
    try { return localStorage.getItem(activationStorageKey()); } catch (e) { return null; }
  }
  function writeLocalActivation(rawText) {
    try { localStorage.setItem(activationStorageKey(), rawText); return true; }
    catch (e) { console.error(e); return false; }
  }
  function removeLocalActivation() {
    try { localStorage.removeItem(activationStorageKey()); return true; }
    catch (e) { console.error(e); return false; }
  }

  /* A bare Graph error message ("Invalid request") is often too
     generic to diagnose on its own — code and requestId (see graph.js's
     g()) are the two things actually worth reporting back to Microsoft
     support or digging into further, so surface them here rather than
     just the top-level message every prior version of this banner
     showed. */
  function describeGraphError(e) {
    var parts = [(e && e.message) || String(e)];
    if (e && e.code) parts.push('code: ' + e.code);
    if (e && e.requestId) parts.push('request-id: ' + e.requestId);
    if (e && e.rawBody) parts.push('raw: ' + e.rawBody);
    return parts.join(' — ');
  }

  var LICENSE_PERSIST_WARNING = null;
  function reportPersistenceFailure(store, message) {
    LICENSE_PERSIST_WARNING = { store: store, message: message };
    toast('<b>Could not save your licence' + (store === 'local' ? ' to this browser' : ' to this tenant\'s Settings list') + ':</b> ' + esc(message) + ' — it is NOT durably saved' + (store === 'tenant' ? ' for your colleagues' : ' in this browser') + ' yet.');
    renderLicensePanel();
  }
  function clearPersistenceFailure(store) {
    if (LICENSE_PERSIST_WARNING && LICENSE_PERSIST_WARNING.store === store) LICENSE_PERSIST_WARNING = null;
  }

  function tenantIdsFor(tenantInfo) {
    if (!tenantInfo) return [];
    return [tenantInfo.id].concat(tenantInfo.verifiedDomains || []).filter(Boolean);
  }

  /* Identical in every respect to app.js's own verifyActivationRaw() —
     same lib.js primitives, same failure messages, deliberately kept a
     byte-for-byte match so the two bundles never disagree about what a
     valid activation file is. Duplicated rather than imported because
     app.js is never loaded here (that's the whole point of this file). */
  async function verifyActivationRaw(rawText, acceptTenantIds) {
    var parsed;
    try { parsed = JSON.parse(rawText); } catch (e) {
      return { ok: false, reason: 'This doesn\'t look like a valid activation file (not valid JSON).' };
    }
    if (!parsed || !parsed.payload || !parsed.signature) {
      return { ok: false, reason: 'Missing payload/signature — this doesn\'t look like a Compliance365 activation file.' };
    }
    var sigOk = false;
    try {
      sigOk = await window.CheckpointLib.verifyEntitlementSignature(crypto.subtle, CONFIG.entitlementPublicKey, parsed.payload, parsed.signature);
    } catch (e) {
      return { ok: false, reason: 'Could not verify signature: ' + (e.message || e) };
    }
    if (!sigOk) {
      return { ok: false, reason: 'Signature verification failed — this file may have been altered, or wasn\'t issued by Compliance365.' };
    }
    var ids = Array.isArray(acceptTenantIds) ? acceptTenantIds : (acceptTenantIds ? [acceptTenantIds] : []);
    if (!ids.filter(Boolean).length) {
      return {
        ok: false,
        reason: 'Could not confirm this tenant\'s identity via Microsoft Graph just now — this may be a transient error, or Directory.Read.All hasn\'t finished consenting. Try again in a moment before assuming this file is wrong.',
        tenantLookupFailed: true
      };
    }
    var today = window.CheckpointLib.todayStr();
    var evalResult = window.CheckpointLib.evaluateEntitlement(parsed.payload, ids, today);
    if (evalResult.status === 'mismatch') {
      return { ok: false, reason: 'This activation file is issued for a different tenant.' };
    }
    return { ok: true, raw: rawText, evalResult: evalResult };
  }

  /* Same reconciliation shape as app.js's resolveBestActivation(), with
     one difference: the "tenant" candidate here is read from the
     regular client-facing 'Checkpoint Settings' list IF it happens to
     exist in this tenant (readClientSettingsEntitlementFile() below,
     read-only, never provisions it) — this console never creates that
     list; provisioning the client-facing lists is app.js's/its
     onboarding wizard's job, out of scope here. If it doesn't exist,
     the tenant leg is simply absent, same as app.js's own design when
     a Settings list can't be read. */
  async function resolveBestActivation(acceptTenantIds, tenantRaw) {
    var localRaw = readLocalActivation();
    var candidates = [];
    if (localRaw) candidates.push({ source: 'local', raw: localRaw });
    if (tenantRaw) candidates.push({ source: 'tenant', raw: tenantRaw });
    var checked = [];
    for (var i = 0; i < candidates.length; i++) {
      var result = await verifyActivationRaw(candidates[i].raw, acceptTenantIds);
      checked.push({ source: candidates[i].source, raw: candidates[i].raw, ok: result.ok, evalResult: result.evalResult, reason: result.reason });
    }
    var reconciled = window.CheckpointLib.reconcileActivationSources(checked);
    return { winner: reconciled.winner, staleSources: reconciled.staleSources, checked: checked, hadAnyCandidate: candidates.length > 0 };
  }

  /* Resolves the site this tenant's Checkpoint (the client app) uses —
     read-only, respects the SAME 'cpSite:<tenant>' localStorage
     preference app.js's applyStoredSitePreference() writes (this is
     genuinely shared: localStorage is per-ORIGIN, not per-path, so a
     choice made in the client app at /checkpoint/ is already visible
     here at /owner/ with no extra plumbing). Falls back to config.js's
     default ('root') exactly like the client app does. */
  async function resolveClientSite() {
    var pref = null;
    try { pref = localStorage.getItem('cpSite:' + tenantStorageKey()); } catch (e) { /* ignore */ }
    var path = pref || CONFIG.site;
    if (path === 'root') return (await Graph.g('/sites/root?$select=id', provisionOpts)).id;
    var host = (await Graph.g('/sites/root?$select=siteCollection,webUrl', provisionOpts)).webUrl.replace(/^https:\/\//, '').split('/')[0];
    return (await Graph.g('/sites/' + host + ':' + path + '?$select=id', provisionOpts)).id;
  }

  /* Read-only lookup of the regular 'Checkpoint Settings' list's
     entitlementFile value, if that list exists at all in this tenant.
     Never creates anything — provisioning the client-facing lists
     belongs to app.js's onboarding wizard, not this console. */
  async function readClientSettingsEntitlementFile(clientSiteId) {
    try {
      var existing = await Graph.gAll('/sites/' + clientSiteId + '/lists?$select=id,displayName&$top=200', provisionOpts);
      var settingsList = existing.find(function (l) { return l.displayName === CONFIG.listPrefix + ' Settings'; });
      if (!settingsList) return null;
      var rows = await Graph.gAll('/sites/' + clientSiteId + '/lists/' + settingsList.id + '/items?$expand=fields&$top=200', provisionOpts);
      var row = rows.find(function (i) { return i.fields.SettingKey === 'entitlementFile'; });
      return { listId: settingsList.id, rowId: row && row.id, raw: (row && row.fields.SettingValue) || null };
    } catch (e) { return null; }
  }
  /* Self-heals two kinds of schema drift a tenant's "Checkpoint
     Settings" list can have relative to what writing this file needs —
     either the column exists as narrow single-line text (SharePoint's
     255-character default, too small for a partner-type activation
     file with every module's key embedded — see store.js's own comment
     on the Settings list), or the column doesn't exist on THIS list at
     all (a Settings list provisioned by an older app version, or one
     set up by hand, before SettingKey/SettingValue were both part of
     its schema). `def` is the exact column definition the client app's
     own DEFS.Settings carries for this column name, so a newly-created
     column here matches what a fresh provision would have made.
     Returns false (nothing to heal, so nothing worth retrying for) if
     the column already exists and is already wide. */
  async function healSettingsColumn(clientSiteId, listId, columnName, def) {
    var cols = await Graph.gAll('/sites/' + clientSiteId + '/lists/' + listId + '/columns?$select=id,name,text', provisionOpts);
    var col = cols.find(function (c) { return c.name === columnName; });
    if (!col) {
      await Graph.g('/sites/' + clientSiteId + '/lists/' + listId + '/columns', { method: 'POST', body: def, scopes: CONFIG.scopesProvision });
      return true;
    }
    if (!col.text || col.text.allowMultipleLines) return false; /* already wide, or not a text column at all (a different problem this can't safely guess how to fix) */
    /* Confirmed against a real tenant: Graph's columns PATCH endpoint
       does not reliably support changing an existing text column's
       allowMultipleLines in place — it 400s. The only Graph-supported
       way to widen it is delete + recreate, which drops every row's
       existing value for this column, not just the row currently being
       written (this is a shared list-wide column, and other Settings
       rows may already have real values in it). So: read every row's
       current value first, delete + recreate the column, then write
       each value back. Bounded and cheap — a Settings list is a small
       key/value store, never a large register. */
    var rows = await Graph.gAll('/sites/' + clientSiteId + '/lists/' + listId + '/items?$expand=fields&$top=200', provisionOpts);
    var preserved = rows
      .map(function (r) { return { id: r.id, value: r.fields[columnName] }; })
      .filter(function (p) { return p.value !== undefined && p.value !== null && p.value !== ''; });
    await Graph.g('/sites/' + clientSiteId + '/lists/' + listId + '/columns/' + col.id, { method: 'DELETE', scopes: CONFIG.scopesProvision });
    await Graph.g('/sites/' + clientSiteId + '/lists/' + listId + '/columns', { method: 'POST', body: def, scopes: CONFIG.scopesProvision });
    for (var i = 0; i < preserved.length; i++) {
      var restoreBody = {}; restoreBody[columnName] = preserved[i].value;
      try {
        await Graph.g('/sites/' + clientSiteId + '/lists/' + listId + '/items/' + preserved[i].id + '/fields', { method: 'PATCH', body: restoreBody, scopes: CONFIG.scopesProvision });
      } catch (e) { /* best-effort restore — one stale row isn't worth failing the whole heal for */ }
    }
    return true;
  }
  async function writeClientSettingsEntitlementFile(clientSiteId, cached, raw) {
    if (!cached || !cached.listId) throw new Error('This tenant has no "Checkpoint Settings" list yet — nothing to sync into (that list is only ever created by the client app\'s own onboarding).');
    async function write() {
      if (cached.rowId) {
        await Graph.g('/sites/' + clientSiteId + '/lists/' + cached.listId + '/items/' + cached.rowId + '/fields', { method: 'PATCH', body: { SettingValue: raw }, scopes: CONFIG.scopesProvision });
      } else {
        await Graph.g('/sites/' + clientSiteId + '/lists/' + cached.listId + '/items', { method: 'POST', body: { fields: { Title: 'entitlementFile', SettingKey: 'entitlementFile', SettingValue: raw } }, scopes: CONFIG.scopesProvision });
      }
    }
    try {
      await write();
    } catch (e) {
      /* One self-heal attempt (both columns — a missing SettingKey
         would fail the POST branch just as surely as a missing/narrow
         SettingValue), then one retry. If both were already fine,
         healing failed, or the retry still fails, the ORIGINAL error
         propagates unchanged (surfaced by the caller's
         reportPersistenceFailure, same as before this fix). */
      var healed = false;
      try {
        var healedValue = await healSettingsColumn(clientSiteId, cached.listId, 'SettingValue', { name: 'SettingValue', text: { allowMultipleLines: true } });
        var healedKey = await healSettingsColumn(clientSiteId, cached.listId, 'SettingKey', { name: 'SettingKey', text: {} });
        healed = healedValue || healedKey;
      } catch (e2) { /* best-effort only */ }
      if (!healed) throw e;
      await write();
    }
  }

  /* Mirrors the winning raw text into whichever store is stale —
     same principle as app.js's mirrorActivationStores(), simplified
     since the tenant leg here is read-only-unless-already-provisioned
     (see readClientSettingsEntitlementFile()'s own comment). */
  async function mirrorActivationStores(resolved, clientSiteId, clientSettingsCache) {
    if (!resolved || !resolved.winner) return;
    var winner = resolved.winner;
    if (readLocalActivation() !== winner.raw) {
      if (writeLocalActivation(winner.raw)) clearPersistenceFailure('local');
      else reportPersistenceFailure('local', 'This browser\'s storage could not be written (private browsing, or storage is full).');
    } else {
      clearPersistenceFailure('local');
    }
    if (clientSettingsCache && clientSettingsCache.listId && (clientSettingsCache.raw || '') !== winner.raw) {
      try {
        await writeClientSettingsEntitlementFile(clientSiteId, clientSettingsCache, winner.raw);
        clientSettingsCache.raw = winner.raw;
        clearPersistenceFailure('tenant');
      } catch (e) {
        reportPersistenceFailure('tenant', describeGraphError(e));
      }
    }
  }

  /* ================= Licence panel (same shape as app.js's) ================= */
  /* Two containers share this markup — #licensePanel (the main console)
     and #licensePanelGate (the activation-gate screen, shown to a
     signed-in user without a verified partner activation yet) — two
     DISTINCT ids, never the same id twice in the DOM, so both can be
     kept in sync with one render call regardless of which screen is
     currently visible. */
  var _clientSiteIdForPanel = null, _clientSettingsCacheForPanel = null;
  function renderLicensePanel() {
    var targets = ['licensePanel', 'licensePanelGate'].map(function (id) { return document.getElementById(id); }).filter(Boolean);
    if (!targets.length) return;
    var localRaw = readLocalActivation();
    var tenantRaw = (_clientSettingsCacheForPanel && _clientSettingsCacheForPanel.raw) || '';
    var inLocal = !!localRaw, inTenant = !!tenantRaw, same = inLocal && inTenant && localRaw === tenantRaw;
    var where = !inLocal && !inTenant ? 'Not stored anywhere yet'
      : (inLocal && inTenant) ? (same ? 'This browser + the tenant\'s Settings list (in sync)' : 'This browser AND the tenant\'s Settings list — <b style="color:var(--warn)">they differ</b>, will reconcile on next successful load')
      : inLocal ? 'This browser only — not yet saved to the tenant\'s Settings list'
      : 'The tenant\'s Settings list only — not yet cached in this browser';
    var warnBanner = '';
    if (LICENSE_PERSIST_WARNING) {
      warnBanner = '<div class="appetite-banner" style="display:block;margin-bottom:10px"><b>Persistence problem:</b> could not save to ' +
        (LICENSE_PERSIST_WARNING.store === 'local' ? 'this browser\'s storage' : 'the tenant\'s Settings list') + ' — ' + esc(LICENSE_PERSIST_WARNING.message) + '.</div>';
    }
    var html;
    if (!ENTITLEMENT_STATE) {
      html = warnBanner + '<p style="color:var(--paper-faint);font-size:12.5px">No activation currently held for this tenant. Stored: ' + where + '.</p>' +
        (inLocal || inTenant ? '<button class="btn ghost sm" data-action="OwnerApp.removeLocalLicense" style="margin-top:8px">Remove licence from this browser</button>' : '');
    } else {
      var note = '';
      if (ENTITLEMENT_STATE.status === 'expired') {
        note = '<div class="appetite-banner" style="display:block;margin-top:10px"><b>Activation expired ' + fmtDateY(ENTITLEMENT_STATE.expiry) + '</b> — renew to keep this console usable.</div>';
      } else if (ENTITLEMENT_STATE.status === 'grace') {
        note = '<div class="appetite-banner" style="display:block;margin-top:10px"><b>Activation expired ' + fmtDateY(ENTITLEMENT_STATE.expiry) + '</b> — in its grace period until <b>' + fmtDateY(ENTITLEMENT_STATE.graceUntil) + '</b>.</div>';
      } else if (!window.CheckpointLib.ownerConsoleMode(ENTITLEMENT_STATE.type)) {
        note = '<div class="appetite-banner" style="display:block;margin-top:10px"><b>This activation is not a partner or MSP licence</b> — the console stays locked until a partner or MSP activation file is applied.</div>';
      }
      html = warnBanner +
        '<div class="d-kv"><span>Type</span><b>' + esc(ENTITLEMENT_STATE.type) + '</b></div>' +
        '<div class="d-kv"><span>Tenant</span><b>' + esc(ENTITLEMENT_STATE.tenantId) + '</b></div>' +
        '<div class="d-kv"><span>Frameworks granted</span><b>' + esc((ENTITLEMENT_STATE.frameworks || []).map(fwName).join(', ') || '—') + '</b></div>' +
        '<div class="d-kv"><span>Issued</span><b>' + fmtDateY(ENTITLEMENT_STATE.issuedAt) + '</b></div>' +
        '<div class="d-kv"><span>Expiry</span><b style="' + (ENTITLEMENT_STATE.status === 'valid' ? '' : 'color:var(--fail)') + '">' + fmtDateY(ENTITLEMENT_STATE.expiry) + '</b></div>' +
        '<div class="d-kv"><span>Verification</span><b>' + esc(ENTITLEMENT_STATE.status) + '</b></div>' +
        '<div class="d-kv"><span>Stored</span><b>' + where + '</b></div>' +
        note +
        '<button class="btn ghost sm" data-action="OwnerApp.removeLocalLicense" style="margin-top:10px">Remove licence from this browser</button>';
    }
    targets.forEach(function (el) { el.innerHTML = html; });
  }

  /* ================= partner-prefixed list provisioning (owner-only) ================= */
  /* Same shape/columns as the client bundle used to carry in store.js's
     PARTNER_DEFS, plus PartnerPrices (new) and this console's own
     AuditLog (new — previously owner actions were logged into the
     TENANT'S regular audit log; now they get their own, matching the
     "plus our own audit log" requirement). */
  var PARTNER_DEFS = {
    PartnerClients: [
      { name: 'ClientName', text: {} }, { name: 'TenantId', text: {} }, { name: 'Status', text: {} },
      /* Server-relative SharePoint site path the client chose in the
         onboarding wizard (e.g. '/sites/compliance'), or blank/'root'
         for the tenant root site. Owner-set — the sync can't discover
         it (a wrong site just looks like "not onboarded"), so it's
         recorded here and used by partnerFetchClientSummary() to look
         in the right site instead of always /sites/root. */
      { name: 'SitePath', text: {} },
      { name: 'ContactName', text: {} }, { name: 'ContactEmail', text: {} }, { name: 'Notes', text: { allowMultipleLines: true } },
      { name: 'Modules', text: {} }, { name: 'LastSynced', text: {} }, { name: 'LastSyncedBy', text: {} },
      { name: 'Onboarded', boolean: {} }, { name: 'PostureScore', number: {} }, { name: 'LastScanDate', text: {} },
      { name: 'Readiness', text: { allowMultipleLines: true } }, { name: 'AppVersion', text: {} },
      { name: 'DriftAlerts', number: {} }, { name: 'SyncError', text: { allowMultipleLines: true } },
      /* --- computed at sync time, from this same sync's own data — see partnerSyncClient() --- */
      { name: 'NextBestModule', text: {} } /* unlicensed framework id with the highest cross-mapped readiness, or blank */,
      { name: 'NextBestModulePct', number: {} },
      { name: 'ScoreHistory', text: { allowMultipleLines: true } } /* JSON array of {date, score}, capped at the last 3 syncs */,
      { name: 'Progress', text: { allowMultipleLines: true } } /* the client's progress snapshot (buildProgressSnapshot() in lib.js), as last synced */,
      { name: 'ProgressHistory', text: { allowMultipleLines: true } } /* JSON array of {d, path, clauses, annexA}, one point per sync where a headline number moved, capped (mergeProgressHistory() in lib.js) */,
      { name: 'PackSentAt', text: {} } /* ISO datetime the welcome pack email was last sent, or blank — the one input to computeClientChecklist() not already derived from a sync */,
      { name: 'RolesConfiguredAt', text: {} } /* ISO datetime the owner last confirmed the client's SharePoint Practitioner/Viewer groups (wizard step 8, SETUP.md §5a) are set up — manual, since this console can't read the client tenant's own SharePoint permissions */,
      /* Licensing scope — owner-set, never inferred from a sync. Feeds
         the Client costs tab alongside PartnerEntitlements/PartnerPrices.
         New columns → added to already-provisioned tenants via
         reconcilePartnerColumns() below, no re-provisioning needed. */
      { name: 'LastAttempted', text: {} } /* ISO datetime of the last sync ATTEMPT, whether or not it worked. LastSynced is now only ever a success, so a failed sync can never make a client look fresh. */,
      { name: 'Headcount', number: {} } /* people in scope, for licensing/quoting */,
      { name: 'Locations', number: {} } /* sites/offices in scope */,
      { name: 'ScopeNotes', text: { allowMultipleLines: true } } /* anything else pertinent to licensing — cloud/on-prem mix, subsidiaries, systems in scope, etc. */,
      /* The most recently signed activation file for this tenant (the
         exact {payload, signature} JSON, whichever path signed it — CLI
         --record or "Sign automatically via endpoint"), persisted here
         rather than trusted only in NEW_CLIENT_SIGNED_FILE (an in-memory
         JS variable that dies on page reload or a new tab/session). A
         real gap this closed: sign → record → come back later to send
         the welcome pack from the roster is a completely normal
         multi-session workflow, and the in-memory variable silently
         disappearing mid-workflow used to make "Send welcome pack" quietly
         omit the activation file with no error — the recipient just got a
         guide and a promise it'd "arrive separately" that never did. */
      { name: 'LastActivationFileJson', text: { allowMultipleLines: true } },
      { name: 'LastActivationFileName', text: {} },
      /* Owner-initiated revocation — deliberately independent of the
         signed activation file's own validity/expiry (a revoked client
         might still be holding a perfectly-valid, unexpired file). Read
         by lambda/provision.js's checkRevocation branch, which the
         client's own Checkpoint app calls on every live-tenant load
         (see app.js's checkAccessRevoked()) — so this is what actually
         cuts off access, not just a roster label the way ManualStatus
         on PartnerEntitlements is. Never touched by a sync; set/cleared
         only from this console's "Revoke access"/"Restore access"
         actions on the client drawer. */
      { name: 'Blocked', boolean: {} },
      { name: 'BlockedAt', text: {} },
      { name: 'BlockedReason', text: { allowMultipleLines: true } }
    ],
    PartnerEntitlements: [
      { name: 'TenantId', text: {} }, { name: 'Type', text: {} }, { name: 'Modules', text: {} },
      { name: 'IssuedAt', text: {} }, { name: 'Expiry', text: {} }, { name: 'EntitlementHash', text: {} },
      /* Owner-set — never inferred, never overwritten by a sync (a sync
         only ever touches PartnerClients, never these fields). */
      { name: 'ManualStatus', text: {} } /* '' | 'Renewed' | 'In discussion' | 'At risk' */,
      { name: 'RenewedBy', text: {} } /* SharePoint item id of the superseding entitlement, once "prepare renewal" records one */,
      /* Payment tracking — see computePaymentStatus() in lib.js.
         PaymentStatus is only ever '' | 'Invoiced' | 'Paid'; "Overdue" is
         always derived from InvoiceDueDate vs. today, never stored, so
         it can never go stale from being forgotten. PaidDate is a
         record-of-fact once marked Paid, not used in any computation. */
      { name: 'PaymentStatus', text: {} }, { name: 'InvoiceDueDate', text: {} }, { name: 'PaidDate', text: {} },
      /* Self-serve only — the Paddle subscription this entitlement was
         issued against, written by the provisioning Lambda (lambda/
         provision.js). Lets the Paddle webhook (lambda/webhook.js) find
         and update this row when the subscription's lifecycle changes
         (trial→paid, cancelled, payment failed) without a human touching
         it. Blank for anything issued the manual/CLI way. PaddleStatus
         is the last status Paddle reported, for the owner's visibility. */
      { name: 'SubscriptionId', text: {} }, { name: 'PaddleStatus', text: {} },
      /* The annual price agreed with this client, when it isn't simply
         the sum of module list prices (a package or a discount). Blank =
         use the price list. Owner-set, never touched by a sync. */
      { name: 'AgreedPrice', number: {} }
    ],
    /* Price book for what each module is actually billed. Read ONLY by
       the owner console's own revenue math (computePartnerRevenue() in
       lib.js) — never by a client tenant, never provisioned or read
       anywhere in public/checkpoint/. Editable in-app (the "Prices"
       tab) rather than only-in-SharePoint now that the revenue board
       depends on it being current. */
    PartnerPrices: [
      { name: 'ModuleId', text: {} }, { name: 'AnnualPrice', number: {} },
      { name: 'Currency', text: {} }, { name: 'Notes', text: { allowMultipleLines: true } }
    ],
    AuditLog: [
      { name: 'Actor', text: {} }, { name: 'ActorId', text: {} }, { name: 'Action', text: {} },
      { name: 'TargetType', text: {} }, { name: 'TargetId', text: {} },
      { name: 'Before', text: { allowMultipleLines: true } }, { name: 'After', text: { allowMultipleLines: true } },
      { name: 'EntryDateTime', text: {} }
    ],
    /* Populated by lambda/report-error.js — the ONLY writer this list
       ever has, since a client tenant's browser has no delegated write
       access to OUR tenant. Every row is a client-side error from the
       Checkpoint app itself (window.onerror/unhandledrejection, plus a
       handful of explicit reportError() calls around genuinely
       unexpected failures — see app.js), never anything from a client's
       own posture/risk/compliance data: only the error text/stack, the
       app's own state (view, version), and the browser's own info. This
       is the one piece of visibility Compliance365 has into failures
       happening in a signed-in practitioner's browser, across every
       client tenant, that nothing else in this app provides. */
    ErrorReports: [
      { name: 'TenantId', text: {} }, { name: 'ClientName', text: {} },
      { name: 'Message', text: { allowMultipleLines: true } }, { name: 'Stack', text: { allowMultipleLines: true } },
      { name: 'Source', text: {} }, { name: 'Context', text: { allowMultipleLines: true } },
      { name: 'AppVersion', text: {} }, { name: 'UserAgent', text: {} }, { name: 'Url', text: {} },
      { name: 'ReportedAt', text: {} }, { name: 'Acknowledged', boolean: {} }
    ],
    /* Populated by lambda/report-error.js's health branch — one row per
       client tenant, replaced by each new report. Each client's
       Checkpoint reports its own Setup health (status flags only: which
       setup checks pass, the app version, the last scan date — never
       register or scan content) when the status changes or every 12
       hours, unless the client switched it off in Settings. Arrives
       whether or not anyone here has synced that client. */
    Health: [
      { name: 'TenantId', text: {} }, { name: 'Domains', text: { allowMultipleLines: true } },
      { name: 'ClientName', text: {} }, { name: 'AppVersion', text: {} },
      { name: 'Status', text: {} }, { name: 'Headline', text: {} },
      { name: 'Flags', text: { allowMultipleLines: true } }, { name: 'Details', text: { allowMultipleLines: true } },
      { name: 'LastScanDate', text: {} }, { name: 'Frameworks', text: {} }, { name: 'ReportedAt', text: {} }
    ]
  };
  function partnerListName(k) { return 'Checkpoint Partner ' + k; }
  /* Lists added after consoles were already in use — see afterSignIn(). */
  var LATE_PARTNER_LISTS = ['ErrorReports', 'Health'];

  async function addItem(listKey, fields) {
    var j = await Graph.g('/sites/' + siteId + '/lists/' + lists[listKey] + '/items', { method: 'POST', body: { fields: fields }, scopes: CONFIG.scopesProvision });
    return j.id;
  }
  async function patchItem(listKey, itemId, fields) {
    await Graph.g('/sites/' + siteId + '/lists/' + lists[listKey] + '/items/' + itemId + '/fields', { method: 'PATCH', body: fields, scopes: CONFIG.scopesProvision });
  }
  /* Every list read goes through the capped reader in lib.js. If a
     list is bigger than the cap (or its paging misbehaves) the rows
     read so far are used and the console says plainly that the view is
     not complete, instead of hanging or quietly showing a part as the
     whole. LOAD_NOTES holds one entry per list that was cut short. */
  var LOAD_NOTES = {};
  async function items(listKey) {
    var r = await window.CheckpointLib.collectPagesCapped(
      '/sites/' + siteId + '/lists/' + lists[listKey] + '/items?$expand=fields&$top=500',
      function (url) { return Graph.g(url, provisionOpts); });
    if (r.truncated) LOAD_NOTES[listKey] = { rows: r.rows.length, reason: r.reason };
    else delete LOAD_NOTES[listKey];
    return r.rows;
  }
  function csv(a) { return (a || []).join(','); }
  function uncsv(s) { return s ? String(s).split(',').map(function (x) { return x.trim(); }).filter(Boolean) : []; }

  /* Read-only — which of PARTNER_DEFS' lists already exist in THIS
     (Compliance365's own) tenant. Never creates anything; the caller
     decides whether to offer one-click provisioning. */
  async function findExistingPartnerLists() {
    siteId = siteId || await Graph.g('/sites/root?$select=id', provisionOpts).then(function (s) { return s.id; });
    var existing = await Graph.gAll('/sites/' + siteId + '/lists?$select=id,displayName&$top=200', provisionOpts);
    var found = {};
    for (var k in PARTNER_DEFS) {
      var match = existing.find(function (l) { return l.displayName === partnerListName(k); });
      if (match) { lists[k] = match.id; found[k] = true; }
    }
    return found;
  }

  /* One-click provisioning — the bootstrap flow (task point 2). Only
     ever called after a verified partner activation is already held
     (checked by the caller), reusing the exact same idempotent
     create-if-missing shape store.js's own ensureLists()/
     ensurePartnerLists() used. */
  async function provisionPartnerLists(onStatus) {
    var existing = await Graph.gAll('/sites/' + siteId + '/lists?$select=id,displayName&$top=200', provisionOpts);
    for (var k in PARTNER_DEFS) {
      var name = partnerListName(k);
      var found = existing.find(function (l) { return l.displayName === name; });
      if (found) { lists[k] = found.id; continue; }
      if (onStatus) onStatus('Creating list “' + name + '”…');
      var created = await Graph.g('/sites/' + siteId + '/lists', {
        method: 'POST', body: { displayName: name, columns: PARTNER_DEFS[k], list: { template: 'genericList' } }, scopes: CONFIG.scopesProvision
      });
      lists[k] = created.id;
    }
  }

  /* Lists whose PARTNER_DEFS schema has grown columns since early
     tenants provisioned the owner console — each is added to an
     existing list if missing, same self-heal idea (and same reasoning)
     as store.js's reconcileColumns() for the client-facing lists. Add a
     list/column here whenever PARTNER_DEFS gains one. */
  var PARTNER_COLUMN_RECONCILE = {
    PartnerClients: ['Headcount', 'Locations', 'ScopeNotes', 'RolesConfiguredAt', 'SitePath', 'LastActivationFileJson', 'LastActivationFileName', 'Blocked', 'BlockedAt', 'BlockedReason', 'Progress', 'ProgressHistory', 'LastAttempted'],
    PartnerEntitlements: ['PaymentStatus', 'InvoiceDueDate', 'PaidDate', 'SubscriptionId', 'PaddleStatus', 'AgreedPrice']
  };
  async function reconcilePartnerColumns(onStatus) {
    for (var k in PARTNER_COLUMN_RECONCILE) {
      if (!lists[k]) continue;
      var want = PARTNER_COLUMN_RECONCILE[k];
      var cols;
      try { cols = await Graph.gAll('/sites/' + siteId + '/lists/' + lists[k] + '/columns?$select=name', provisionOpts); }
      catch (e) { continue; /* can't read columns — leave it; a later write to a missing field surfaces the real error */ }
      var have = {};
      cols.forEach(function (c) { have[c.name] = true; });
      var missing = want.filter(function (n) { return !have[n]; });
      if (!missing.length) continue;
      for (var i = 0; i < missing.length; i++) {
        var def = PARTNER_DEFS[k].find(function (d) { return d.name === missing[i]; });
        if (!def) continue;
        if (onStatus) onStatus('Adding “' + missing[i] + '” to ' + partnerListName(k) + '…');
        try { await Graph.g('/sites/' + siteId + '/lists/' + lists[k] + '/columns', { method: 'POST', body: def, scopes: CONFIG.scopesProvision }); }
        catch (e) { /* best-effort — a genuine failure surfaces when a write to that field later fails */ }
      }
    }
  }

  /* What the console may keep from a client's progress snapshot: numbers,
     percentages, dates, ids, yes/no flags and the console's own wording
     (step and milestone names, health factors). Never wording from the
     client's own records. The snapshot a client's Checkpoint saves in its
     own tenant carries three such texts (the scope statement, the scope
     of the next internal audit, and up to three audit finding headlines)
     because the client's own copy may. They are read during Sync and
     dropped here, so they are never saved on the roster row, and a row
     saved before this change loses them the next time it is read or
     saved. Everything is rebuilt field by field, so a new free-text field
     in the snapshot is dropped too until it is listed here. */
  function partnerSafeProgress(p) {
    if (!p || typeof p !== 'object') return p || null;
    var num = function (v) { return typeof v === 'number' && isFinite(v) ? v : 0; };
    var str = function (v, n) { return typeof v === 'string' ? v.slice(0, n || 80) : ''; };
    var day = function (v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : ''; };
    var oneOf = function (v, list) { return list.indexOf(v) !== -1 ? v : ''; };
    var obj = function (v) { return v && typeof v === 'object' ? v : {}; };
    var out = { v: p.v, path: null, clauses: {}, annexA: {}, docs: null, registers: null, scope: { written: false }, delivery: null };
    if (typeof p.at === 'string') out.at = str(p.at, 40);
    var pa = obj(p.path);
    out.path = { done: num(pa.done), total: num(pa.total), next: pa.next ? { label: str(pa.next.label, 120), phase: str(pa.next.phase, 60) } : null,
      phases: (Array.isArray(pa.phases) ? pa.phases : []).slice(0, 20).map(function (x) { return { phase: str(obj(x).phase, 60), done: num(obj(x).done), total: num(obj(x).total) }; }) };
    Object.keys(obj(p.clauses)).slice(0, 20).forEach(function (fw) {
      var x = obj(p.clauses[fw]);
      out.clauses[str(fw, 30)] = { clauses: num(x.clauses), implemented: num(x.implemented), complete: num(x.complete), reqMet: num(x.reqMet), reqTotal: num(x.reqTotal), pct: typeof x.pct === 'number' ? x.pct : null };
    });
    Object.keys(obj(p.annexA)).slice(0, 20).forEach(function (fw) {
      var x = obj(p.annexA[fw]);
      out.annexA[str(fw, 30)] = { applicable: num(x.applicable), implemented: num(x.implemented), inProgress: num(x.inProgress), notStarted: num(x.notStarted), pct: typeof x.pct === 'number' ? x.pct : null };
    });
    var dc = obj(p.docs); out.docs = { generated: num(dc.generated), approved: num(dc.approved) };
    var rg = obj(p.registers); out.registers = { assets: num(rg.assets), assetsNoOwner: num(rg.assetsNoOwner), openRisks: num(rg.openRisks), overdueActions: num(rg.overdueActions) };
    var sc = obj(p.scope); out.scope = { written: !!(sc.written || (typeof sc.statement === 'string' && sc.statement.trim())) };
    var d = p.delivery;
    if (d && typeof d === 'object') {
      var o = {};
      if (d.plan) { var pl = obj(d.plan); o.plan = { week: num(pl.week), behind: num(pl.behind), readyBy: day(pl.readyBy), target: day(pl.target), atRisk: !!pl.atRisk, milestonesLate: (Array.isArray(pl.milestonesLate) ? pl.milestonesLate : []).slice(0, 12).map(function (m) { return str(m, 80); }) }; } else o.plan = null;
      var bk = obj(d.bookings); o.bookings = {}; ['stage1', 'stage2'].forEach(function (k) { if (day(bk[k])) o.bookings[k] = day(bk[k]); });
      o.certs = {}; Object.keys(obj(d.certs)).slice(0, 20).forEach(function (fw) { var ce = obj(d.certs[fw]); o.certs[str(fw, 30)] = { issued: day(ce.issued), expires: day(ce.expires), nextAudit: str(ce.nextAudit, 60), nextDue: day(ce.nextDue), booked: !!ce.booked }; });
      var ob = obj(d.objectives); o.objectives = { total: num(ob.total), atRisk: num(ob.atRisk) };
      o.ownersOverdue = num(d.ownersOverdue); o.lastActivity = day(d.lastActivity); o.aiUse = oneOf(d.aiUse, ['none', 'tools', 'builds']);
      o.stage1Ready = !!d.stage1Ready; o.stage2Ready = !!d.stage2Ready; o.auditorOverdue = num(d.auditorOverdue);
      if (d.health) { var h = obj(d.health); o.health = { score: num(h.score), band: oneOf(h.band, ['good', 'watch', 'poor']), factors: (Array.isArray(h.factors) ? h.factors : []).slice(0, 4).map(function (f) { return { label: str(obj(f).label, 80), points: num(obj(f).points) }; }) }; } else o.health = null;
      if (d.audit) {
        var au = obj(d.audit), nx = au.next, la = au.last, fi = obj(au.findings), rd = obj(au.radar);
        o.audit = {
          next: nx ? { id: str(nx.id, 20), planned: day(nx.planned), total: num(nx.total), assessed: num(nx.assessed), evidenceAsked: !!nx.evidenceAsked, invitesSent: !!nx.invitesSent, overdue: !!nx.overdue } : null,
          last: la ? { id: str(la.id, 20), completed: day(la.completed), major: num(la.major), minor: num(la.minor), ofi: num(la.ofi), conform: num(la.conform) } : null,
          planned: num(au.planned), findings: { open: num(fi.open), overdue: num(fi.overdue), major: num(fi.major) },
          radar: { major: num(rd.major), minor: num(rd.minor), ofi: num(rd.ofi), fresh: num(rd.fresh) }
        };
      } else o.audit = null;
      if (d.essentials) { var es = obj(d.essentials); o.essentials = { pct: num(es.pct), assessed: num(es.assessed), cells: num(es.cells), gaps: num(es.gaps), reviewsDue: num(es.reviewsDue), domains: (Array.isArray(es.domains) ? es.domains : []).slice(0, 20).map(function (x) { return { id: str(obj(x).id, 30), pct: num(obj(x).pct) }; }) }; } else o.essentials = null;
      out.delivery = o;
    }
    return out;
  }

  function mapPartnerClient(i) {
    var f = i.fields;
    var readiness = {}, scoreHistory = [];
    try { readiness = JSON.parse(f.Readiness || '{}'); } catch (e) { }
    try { scoreHistory = JSON.parse(f.ScoreHistory || '[]'); } catch (e) { }
    var progressHistory = [];
    try { progressHistory = JSON.parse(f.ProgressHistory || '[]'); } catch (e) { }
    return {
      _sp: i.id, name: f.ClientName || f.Title || '', tenantId: f.TenantId || '', status: f.Status || 'Prospect',
      /* cleaned on read, so a row saved with a stray full stop or a
         pasted URL (before the Edit form cleaned input) still works */
      sitePath: window.CheckpointLib.normaliseSitePath(f.SitePath) || '',
      contactName: f.ContactName || '', contactEmail: f.ContactEmail || '', notes: f.Notes || '',
      modules: uncsv(f.Modules), lastSynced: f.LastSynced || '', lastAttempted: f.LastAttempted || '', lastSyncedBy: f.LastSyncedBy || '',
      onboarded: !!f.Onboarded, score: typeof f.PostureScore === 'number' ? f.PostureScore : null,
      lastScanDate: f.LastScanDate || '', readinessByFw: readiness, appVersion: f.AppVersion || '',
      driftAlerts: typeof f.DriftAlerts === 'number' ? f.DriftAlerts : 0, syncError: f.SyncError || '',
      nextBestModule: f.NextBestModule || '', nextBestModulePct: typeof f.NextBestModulePct === 'number' ? f.NextBestModulePct : null,
      scoreHistory: Array.isArray(scoreHistory) ? scoreHistory : [], packSentAt: f.PackSentAt || '',
      progress: partnerSafeProgress(window.CheckpointLib.parseProgressSnapshot(f.Progress)),
      progressHistory: Array.isArray(progressHistory) ? progressHistory : [],
      headcount: typeof f.Headcount === 'number' ? f.Headcount : null,
      locations: typeof f.Locations === 'number' ? f.Locations : null,
      scopeNotes: f.ScopeNotes || '',
      rolesConfiguredAt: f.RolesConfiguredAt || '',
      lastActivationFileJson: f.LastActivationFileJson || '',
      lastActivationFileName: f.LastActivationFileName || '',
      blocked: !!f.Blocked, blockedAt: f.BlockedAt || '', blockedReason: f.BlockedReason || ''
    };
  }
  function mapPartnerEntitlement(i) {
    var f = i.fields;
    return {
      _sp: i.id, tenantId: f.TenantId || '', type: f.Type || 'client', modules: uncsv(f.Modules),
      issuedAt: f.IssuedAt || '', expiry: f.Expiry || '', hash: f.EntitlementHash || '',
      manualStatus: f.ManualStatus || '', renewedBy: f.RenewedBy || '',
      paymentStatus: f.PaymentStatus || '', invoiceDueDate: f.InvoiceDueDate || '', paidDate: f.PaidDate || '',
      agreedPrice: typeof f.AgreedPrice === 'number' ? f.AgreedPrice : null
    };
  }
  function mapPartnerPrice(i) {
    var f = i.fields;
    return { _sp: i.id, moduleId: f.ModuleId || '', annualPrice: typeof f.AnnualPrice === 'number' ? f.AnnualPrice : 0, currency: f.Currency || 'AUD', notes: f.Notes || '' };
  }

  function mapErrorReport(i) {
    var f = i.fields;
    return {
      _sp: i.id, tenantId: f.TenantId || '', clientName: f.ClientName || '',
      message: f.Message || '', stack: f.Stack || '', source: f.Source || 'unknown',
      context: f.Context || '', appVersion: f.AppVersion || '', userAgent: f.UserAgent || '',
      url: f.Url || '', reportedAt: f.ReportedAt || (i.createdDateTime || ''), acknowledged: !!f.Acknowledged
    };
  }

  function mapHealthReport(i) {
    var f = i.fields, flags = {};
    try { flags = JSON.parse(f.Flags || '{}'); } catch (e) { flags = {}; }
    return {
      _sp: i.id, tenantId: f.TenantId || '', domains: uncsv(f.Domains), clientName: f.ClientName || '',
      appVersion: f.AppVersion || '', status: f.Status || '', headline: f.Headline || '', flags: flags,
      details: String(f.Details || '').split('\n').filter(Boolean), lastScanDate: f.LastScanDate || '',
      frameworks: uncsv(f.Frameworks), reportedAt: f.ReportedAt || ''
    };
  }

  async function loadPartnerConsoleData() {
    var clientItems = await items('PartnerClients');
    var entItems = await items('PartnerEntitlements');
    var priceItems = await items('PartnerPrices');
    /* ErrorReports is the newest list here and the only one this console
       never WRITES rows into (lambda/report-error.js is the sole
       writer) — resolved leniently so a console that hasn't re-run
       provisioning since this list was added still loads everything
       else instead of failing the whole load. */
    var errorItems = lists.ErrorReports ? await items('ErrorReports') : [];
    /* Same leniency for Health, newer still. */
    var healthItems = [];
    if (lists.Health) { try { healthItems = await items('Health'); } catch (e) { healthItems = []; } }
    return {
      clients: clientItems.map(mapPartnerClient), entitlements: entItems.map(mapPartnerEntitlement),
      prices: priceItems.map(mapPartnerPrice), errorReports: errorItems.map(mapErrorReport),
      health: healthItems.map(mapHealthReport)
    };
  }
  async function acknowledgeErrorReport(r) {
    await patchItem('ErrorReports', r._sp, { Acknowledged: true });
  }
  async function addPartnerClient(c) {
    c._sp = await addItem('PartnerClients', { Title: c.name, ClientName: c.name, TenantId: c.tenantId, Status: c.status || 'Prospect', SitePath: c.sitePath || '', ContactName: c.contactName || '', ContactEmail: c.contactEmail || '', Notes: c.notes || '', Headcount: c.headcount, Locations: c.locations, ScopeNotes: c.scopeNotes || '', LastActivationFileJson: c.lastActivationFileJson || '', LastActivationFileName: c.lastActivationFileName || '' });
  }
  async function updatePartnerClient(c) {
    await patchItem('PartnerClients', c._sp, {
      Title: c.name, ClientName: c.name, TenantId: c.tenantId, Status: c.status || 'Prospect',
      SitePath: c.sitePath || '',
      ContactName: c.contactName || '', ContactEmail: c.contactEmail || '', Notes: c.notes || '',
      Modules: csv(c.modules), LastSynced: c.lastSynced || '', LastAttempted: c.lastAttempted || '', LastSyncedBy: c.lastSyncedBy || '',
      Onboarded: !!c.onboarded, PostureScore: c.score, LastScanDate: c.lastScanDate || '',
      Readiness: JSON.stringify(c.readinessByFw || {}), AppVersion: c.appVersion || '',
      DriftAlerts: c.driftAlerts || 0, SyncError: c.syncError || '',
      NextBestModule: c.nextBestModule || '', NextBestModulePct: c.nextBestModulePct,
      ScoreHistory: JSON.stringify(c.scoreHistory || []), PackSentAt: c.packSentAt || '',
      Progress: c.progress ? JSON.stringify(c.progress) : '',
      ProgressHistory: JSON.stringify(c.progressHistory || []),
      Headcount: c.headcount, Locations: c.locations, ScopeNotes: c.scopeNotes || '',
      RolesConfiguredAt: c.rolesConfiguredAt || '',
      LastActivationFileJson: c.lastActivationFileJson || '', LastActivationFileName: c.lastActivationFileName || '',
      Blocked: !!c.blocked, BlockedAt: c.blockedAt || '', BlockedReason: c.blockedReason || ''
    });
  }
  async function deletePartnerClient(c) {
    await Graph.g('/sites/' + siteId + '/lists/' + lists.PartnerClients + '/items/' + c._sp, { method: 'DELETE', scopes: CONFIG.scopesProvision });
  }
  async function addPartnerEntitlementRecord(e) {
    e._sp = await addItem('PartnerEntitlements', {
      Title: e.tenantId, TenantId: e.tenantId, Type: e.type, Modules: csv(e.modules), IssuedAt: e.issuedAt, Expiry: e.expiry,
      EntitlementHash: e.hash || '', ManualStatus: e.manualStatus || '', RenewedBy: e.renewedBy || '',
      PaymentStatus: e.paymentStatus || '', InvoiceDueDate: e.invoiceDueDate || '', PaidDate: e.paidDate || '',
      AgreedPrice: window.CheckpointLib.isAgreedPrice(e.agreedPrice) ? Number(e.agreedPrice) : null
    });
  }
  async function updatePartnerEntitlementRecord(e) {
    await patchItem('PartnerEntitlements', e._sp, {
      ManualStatus: e.manualStatus || '', RenewedBy: e.renewedBy || '',
      PaymentStatus: e.paymentStatus || '', InvoiceDueDate: e.invoiceDueDate || '', PaidDate: e.paidDate || '',
      AgreedPrice: window.CheckpointLib.isAgreedPrice(e.agreedPrice) ? Number(e.agreedPrice) : null
    });
  }
  async function addPartnerPrice(p) {
    p._sp = await addItem('PartnerPrices', { Title: p.moduleId, ModuleId: p.moduleId, AnnualPrice: p.annualPrice || 0, Currency: p.currency || 'AUD', Notes: p.notes || '' });
  }
  async function updatePartnerPrice(p) {
    await patchItem('PartnerPrices', p._sp, { Title: p.moduleId, ModuleId: p.moduleId, AnnualPrice: p.annualPrice || 0, Currency: p.currency || 'AUD', Notes: p.notes || '' });
  }
  async function deletePartnerPrice(p) {
    await Graph.g('/sites/' + siteId + '/lists/' + lists.PartnerPrices + '/items/' + p._sp, { method: 'DELETE', scopes: CONFIG.scopesProvision });
  }

  /* This console's OWN audit log — "plus our own audit log" (task point
     2) — distinct from the tenant's regular 'Checkpoint AuditLog' list
     (which tracks THIS tenant's own compliance activity in the client
     app, if it runs the client app on itself). Every owner-console
     action (client added/removed/synced, entitlement recorded,
     activation applied/renewed/removed) lands here instead. Never
     blocks the action it's recording — a logging failure is a
     non-blocking toast, same convention as the client app's own
     audit(). */
  function audit(action, targetType, targetId, before, after) {
    var acc = Graph.getAccount();
    var entry = {
      Title: action, Actor: (acc && (acc.name || acc.username)) || 'Practitioner', ActorId: (acc && (acc.homeAccountId || acc.localAccountId)) || '',
      Action: action, TargetType: targetType, TargetId: String(targetId || ''),
      Before: before === undefined || before === null ? '' : String(before),
      After: after === undefined || after === null ? '' : String(after),
      EntryDateTime: new Date().toISOString()
    };
    if (!lists.AuditLog) return; /* not provisioned yet — nothing to write to */
    Graph.g('/sites/' + siteId + '/lists/' + lists.AuditLog + '/items', { method: 'POST', body: { fields: entry }, scopes: CONFIG.scopesProvision })
      .catch(function (e) { console.error(e); toast('<b>Audit log entry not recorded:</b> ' + esc(e.message || e)); });
  }

  /* ================= legacy migration (task point 3) ================= */
  /* The only genuine "old storage" left to migrate: 'checkpoint-portfolio-
     v1', a browser-local relic from BEFORE the Partner Console existed at
     all (a standalone "Portfolio" view). Everything the Partner Console
     itself ever stored already lives in these same 'Checkpoint Partner
     ...' SharePoint lists (same list names, provisioned by the OLD
     in-app console with the identical shape) — there is nothing else to
     migrate for that. Naturally idempotent: once the legacy key is
     migrated and removed, there's nothing left to find on a later
     load, in this or any other browser (localStorage was always
     per-browser, so no OTHER browser ever had this key to begin with). */
  async function migrateLegacyPortfolioIfNeeded() {
    var raw;
    try { raw = localStorage.getItem('checkpoint-portfolio-v1'); } catch (e) { raw = null; }
    if (!raw) return;
    var data = null;
    try { data = JSON.parse(raw); } catch (e) { data = null; }
    var oldClients = (data && data.clients) || [];
    for (var i = 0; i < oldClients.length; i++) {
      var old = oldClients[i];
      var c = {
        name: old.name || old.tenantId, tenantId: old.tenantId,
        status: old.lastSynced ? (old.onboarded === false ? 'Prospect' : 'Active') : 'Prospect',
        contactName: '', contactEmail: '', notes: 'Migrated from the old Portfolio view.',
        modules: [], lastSynced: old.lastSynced || '', lastSyncedBy: '', onboarded: !!old.onboarded,
        score: typeof old.score === 'number' ? old.score : null, lastScanDate: '',
        readinessByFw: typeof old.readiness === 'number' ? { iso27001: old.readiness } : {},
        appVersion: '', driftAlerts: old.criticalRisks || 0, syncError: old.error || ''
      };
      try { await addPartnerClient(c); } catch (e) { warn(e); }
    }
    try { localStorage.removeItem('checkpoint-portfolio-v1'); } catch (e) { /* private browsing etc. — not fatal */ }
    if (oldClients.length) audit('Legacy Portfolio data migrated', 'PartnerClient', '', '', oldClients.length + ' client(s) migrated');
  }

  /* ================= rendering: the console itself ================= */
  var PARTNER_DATA = null;
  function todayStr() { return window.CheckpointLib.todayStr(); }
  /* The client-facing Checkpoint address, which is also the redirect
     the consent flow returns to. Derived from this console's own
     location rather than hardcoded — the two are served from the same
     site, and hardcoding it would silently break on a staging or
     preview host. Must match a redirect URI registered on the app
     registration, which it does: the client app itself uses
     location.origin + location.pathname for exactly this. */
  function checkpointAppUrl() {
    return location.origin + location.pathname.replace(/\/owner\/?$/, '/checkpoint/');
  }

  function adminConsentUrl(tenantId) {
    return window.CheckpointLib.buildAdminConsentUrl(CONFIG.clientId, tenantId, checkpointAppUrl());
  }

  function adminConsentSection(c) {
    if (!CONFIG.clientId) {
      return '<div class="d-sec"><h4>Admin consent</h4><div class="src">No app registration is configured in config.js, so a consent link cannot be built.</div></div>';
    }
    var url = adminConsentUrl(c.tenantId);
    var pinned = !!String(c.tenantId || '').trim();
    return '<div class="d-sec"><h4>Admin consent link</h4>' +
      '<p style="font-size:12px;color:var(--paper-dim);margin:0 0 8px;line-height:1.6">Send this to the client\'s Global Administrator. They approve once, for the whole tenant. ' +
      (pinned
        ? 'Pinned to this client\'s tenant, so it cannot consent the wrong one.'
        : '<b style="color:var(--warn)">No tenant recorded for this client</b>, so this falls back to the generic link — it will consent whichever tenant the admin happens to be signed into. Add the tenant via Edit first.') +
      '</p>' +
      '<div style="word-break:break-all;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;color:var(--paper-dim);background:rgba(255,255,255,.03);border:1px solid var(--line);border-radius:3px;padding:9px 11px;margin-bottom:9px">' + esc(url) + '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<button class="btn ghost sm" data-action="OwnerApp.copyConsentLink" data-id="' + esc(c._sp) + '">Copy link</button>' +
      '<a class="btn ghost sm" href="' + esc(url) + '" target="_blank" rel="noopener">Open</a>' +
      '</div>' +
      '<p style="font-size:11.5px;color:var(--paper-faint);margin:9px 0 0;line-height:1.6">After approving, the admin lands back on Checkpoint with <code>?admin_consent=True&amp;tenant=…</code> in the address bar. That value is the tenant identifier needed to issue their activation file.</p>' +
      '</div>';
  }

  /* What a client has switched on (from their own tenant, via Sync) or,
     until the first sync, what their latest licence grants — so a new
     client's row shows its frameworks instead of "None". */
  function clientModulesFor(c) {
    if (c.modules && c.modules.length) return c.modules;
    var ent = partnerLatestEntitlementFor(c.tenantId);
    return (ent && ent.modules) || [];
  }
  function partnerModuleChips(moduleIds) {
    if (!moduleIds || !moduleIds.length) return '<span style="color:var(--paper-faint);font-size:11px">None</span>';
    return '<span class="fw-chips">' + moduleIds.map(function (fw) { return '<span>' + esc(fwName(fw)) + '</span>'; }).join('') + '</span>';
  }
  /* Payment status chip + its one relevant next action — Not invoiced ->
     "Mark invoiced", Invoiced/Overdue -> "Mark paid", Paid -> "Reset"
     (for correcting a mistake). See computePaymentStatus() in lib.js —
     "Overdue" is always derived from the due date, never a separate
     flag this console could forget to update. No entitlement at all
     (never billed, or a trial) renders as "—", never a fabricated
     status. */
  function renderPaymentCell(ent) {
    if (!ent) return '<span class="src">—</span>';
    var p = window.CheckpointLib.computePaymentStatus(ent, todayStr());
    var cls = p.status === 'Paid' ? 'st-Implemented' : p.status === 'Overdue' ? 'st-Open' : p.status === 'Invoiced' ? 'st-Intreatment' : 'st-Notstarted';
    var label = p.status === 'Overdue' ? p.status + ' · ' + p.daysOverdue + 'd' : p.status;
    var actionBtn = p.status === 'Paid'
      ? '<button class="btn ghost sm" data-action="OwnerApp.partnerResetPayment" data-id="' + esc(ent._sp) + '">Reset</button>'
      : (p.status === 'Not invoiced'
        ? '<button class="btn ghost sm" data-action="OwnerApp.partnerMarkInvoiced" data-id="' + esc(ent._sp) + '">Mark invoiced</button>'
        : '<button class="btn sm" data-action="OwnerApp.partnerMarkPaid" data-id="' + esc(ent._sp) + '">Mark paid</button>');
    return '<span class="chip ' + cls + '">' + esc(label) + '</span><div style="margin-top:6px">' + actionBtn + '</div>';
  }
  function partnerDaysUntil(dateStr) {
    if (!dateStr) return null;
    return window.CheckpointLib.daysBetweenDateStr(todayStr(), dateStr);
  }
  function partnerRenewalFlag(days) {
    if (days == null) return { color: 'var(--paper-faint)', label: 'No record' };
    if (days < 0) return { color: 'var(--fail)', label: 'Expired ' + Math.abs(days) + 'd ago' };
    if (days <= 30) return { color: 'var(--fail)', label: days + 'd remaining' };
    if (days <= 60) return { color: 'var(--warn)', label: days + 'd remaining' };
    if (days <= 90) return { color: 'var(--gold-light)', label: days + 'd remaining' };
    return { color: 'var(--paper-dim)', label: days + 'd remaining' };
  }
  function partnerLatestEntitlementFor(tenantId) {
    var matches = (PARTNER_DATA.entitlements || []).filter(function (e) { return e.tenantId === tenantId; });
    if (!matches.length) return null;
    return matches.slice().sort(function (a, b) { return (b.issuedAt || '').localeCompare(a.issuedAt || ''); })[0];
  }
  /* No ring-gauge glyph here (that's report.js's ReportEngine.charts.
     fingerprint(), deliberately not loaded in this bundle — pulling in
     the whole report engine for one small chart would defeat the point
     of a separate, smaller console) — just the plain average percentage. */
  function partnerAvgReadiness(c) {
    var vals = Object.keys(c.readinessByFw || {}).map(function (fw) { return Number(c.readinessByFw[fw]) || 0; });
    if (!vals.length) return null;
    return Math.round(vals.reduce(function (a, b) { return a + b; }, 0) / vals.length);
  }

  /* { [moduleId]: annualPrice } for computePartnerRevenue() — modules
     used by any entitlement but with NO PartnerPrices row at all (as
     opposed to a deliberate $0 price) are flagged separately by
     priceGaps() below so the revenue board can say so honestly rather
     than silently treating "no price on file" the same as "free". */
  function pricesMap() {
    var map = {};
    (PARTNER_DATA.prices || []).forEach(function (p) { if (p.moduleId) map[p.moduleId] = p.annualPrice; });
    return map;
  }
  function priceGaps() {
    var known = {};
    (PARTNER_DATA.prices || []).forEach(function (p) { known[p.moduleId] = true; });
    var used = {};
    (PARTNER_DATA.entitlements || []).forEach(function (e) { (e.modules || []).forEach(function (m) { used[m] = true; }); });
    return Object.keys(used).filter(function (m) { return !known[m]; });
  }

  /* Composite health for one client — thin wrapper around lib.js's
     computeClientHealth(), assembling its input from this client's own
     PartnerClients snapshot plus their latest PartnerEntitlements
     record. Used by the roster row dot, the Module Adoption Matrix's
     dormancy check, the Client Health Strip, and the summary card, so
     all four always agree with each other. */
  /* The roster row for a tenant: an exact match, or — when the row
     holds a domain and we have the tenant ID — the row whose domain the
     tenant's own setup-health report lists among its verified domains. */
  function findRosterClientForTenant(tenantId) {
    var id = String(tenantId || '').trim().toLowerCase();
    var clients = (PARTNER_DATA && PARTNER_DATA.clients) || [];
    var exact = clients.find(function (x) { return String(x.tenantId || '').toLowerCase() === id; });
    if (exact) return exact;
    var rep = ((PARTNER_DATA && PARTNER_DATA.health) || []).find(function (r) { return String(r.tenantId || '').toLowerCase() === id; });
    if (!rep) return null;
    return clients.find(function (x) {
      var t = String(x.tenantId || '').toLowerCase();
      return t && rep.domains.some(function (d) { return String(d).toLowerCase() === t; });
    }) || null;
  }
  function setupReportFor(c) {
    return window.CheckpointLib.matchHealthReport(c, (PARTNER_DATA && PARTNER_DATA.health) || []);
  }
  function clientHealthFor(c) {
    var ent = partnerLatestEntitlementFor(c.tenantId);
    var today = todayStr();
    var rep = setupReportFor(c);
    /* the tenant's own report may know about a newer scan than our last sync */
    var lastScan = [c.lastScanDate || '', (rep && rep.lastScanDate) || ''].sort().pop();
    /* Payment status only means something for a real client-type
       entitlement — a trial/demo has nothing to invoice. */
    var pay = (ent && ent.type === 'client') ? window.CheckpointLib.computePaymentStatus(ent, today) : null;
    return window.CheckpointLib.computeClientHealth({
      syncError: c.syncError, lastSynced: c.lastSynced, lastScanDate: lastScan,
      score: c.score, driftAlerts: c.driftAlerts,
      setupStatus: rep ? rep.status : '', setupReason: rep ? rep.headline : '', lastSeen: rep ? rep.reportedAt : '',
      entitlementStatus: ent ? (ent.expiry && ent.expiry < today ? 'expired' : 'valid') : null,
      entitlementExpiry: ent ? ent.expiry : null,
      manualStatus: ent ? ent.manualStatus : '',
      paymentOverdue: pay ? pay.overdue : false,
      paymentOverdueDays: pay ? pay.daysOverdue : 0
    }, today);
  }
  var HEALTH_COLOR_VAR = { red: 'var(--fail)', amber: 'var(--warn)', green: 'var(--pass)', unknown: 'var(--paper-faint)' };

  /* ================= View 0: Dashboard ================= */
  /* Nothing computed here is new — every number is the same Revenue,
     Renewals, Module matrix and Client health computation their own
     tabs already make (clientHealthFor, computePartnerRevenue,
     rankUpsellOpportunities, partnerDaysUntil). This view just puts
     what's actionable across all of them in one place, capped and
     sorted so the highest-value item is always first. Lists are capped
     at DASH_CAP rows with an explicit "+N more" note — never a silent
     truncation that reads as "that's everything." */
  var DASH_CAP = 6;
  /* Command centre (1.201.0): client health as a picture. A stacked
     bar of red / amber / green / not yet known across the whole roster,
     then the clients in the worst shape, each with its posture score as
     a bar and its recorded trend. Ordering and trend come from
     CheckpointLib.clientHealthBars and scoreSparkline (tested). */
  function clientHealthChartHtml(withHealth) {
    var L = window.CheckpointLib;
    var counts = { red: 0, amber: 0, green: 0, unknown: 0 };
    withHealth.forEach(function (r) { var k = counts[r.health.color] != null ? r.health.color : 'unknown'; counts[k]++; });
    var total = withHealth.length || 1;
    var seg = [['red', 'Red'], ['amber', 'Amber'], ['green', 'Green'], ['unknown', 'Not yet known']].filter(function (s) { return counts[s[0]]; });
    var bar = '<div class="cc-hb-stack" role="img" aria-label="' + seg.map(function (s) { return counts[s[0]] + ' ' + s[1].toLowerCase(); }).join(', ') + '">' +
      seg.map(function (s) { return '<i class="cc-hb-' + s[0] + '" style="flex-grow:' + counts[s[0]] + '"></i>'; }).join('') + '</div>' +
      '<div class="cc-hb-keys">' + seg.map(function (s) { return '<span><i class="cc-hb-' + s[0] + '"></i>' + counts[s[0]] + ' ' + esc(s[1].toLowerCase()) + ' (' + Math.round(counts[s[0]] * 100 / total) + '%)</span>'; }).join('') + '</div>';
    /* Where clients are on the path, largest group first. */
    var stages = {};
    deliveryRows().forEach(function (r) { stages[r.stage] = (stages[r.stage] || 0) + 1; });
    var stageList = Object.keys(stages).sort(function (a, b) { return stages[b] - stages[a] || a.localeCompare(b); }).slice(0, 6);
    var stageMax = stageList.length ? stages[stageList[0]] : 1;
    var stageHtml = stageList.length ? '<h3 class="cc-sub">Where clients are</h3>' + stageList.map(function (s) {
      return '<div class="cc-bar-row"><span>' + esc(s) + '</span><span class="cc-bar"><i style="width:' + Math.round(stages[s] * 100 / stageMax) + '%"></i></span><b>' + stages[s] + '</b></div>';
    }).join('') : '';
    var rows = L.clientHealthBars(withHealth.map(function (r) { return { name: r.c.name, score: r.c.score, health: r.health.color, scoreHistory: r.c.scoreHistory, _sp: r.c._sp }; }), 8);
    var bySp = {}; withHealth.forEach(function (r) { bySp[r.c.name] = r.c._sp; });
    var list = rows.length ? rows.map(function (r) {
      var hs = r.history.map(function (h) { return Number(h.score); });
      var sp = L.scoreSparkline(r.history, 64, 20, 2, hs.length ? [Math.min.apply(null, hs) - 5, Math.max.apply(null, hs) + 5] : null);
      return '<div class="cc-hb-row"><i class="dot cc-hb-' + (r.health || 'unknown') + '"></i>' +
        '<button class="lnk" data-action="OwnerApp.partnerOpenClientDrawer" data-id="' + esc(bySp[r.name] || '') + '">' + esc(r.name) + '</button>' +
        '<span class="cc-bar"><i style="width:' + r.score + '%"></i></span><b>' + r.score + '</b>' +
        '<svg class="cc-hb-spark" viewBox="0 0 64 20" aria-hidden="true">' + (sp.n > 1 ? '<path d="' + sp.line + '" class="cc-spark-line"/>' : '') + '</svg>' +
        '<span class="cc-hb-change">' + (r.change > 0 ? '+' + r.change : r.change < 0 ? String(r.change) : '') + '</span></div>';
    }).join('') : '<p class="src">No posture scores synced yet.</p>';
    return '<div class="grid dash-2 cc-msp" id="ccClientHealth" style="margin-bottom:20px">' +
      '<div class="card cc-card"><h3>Client health</h3>' + bar + stageHtml + '</div>' +
      '<div class="card cc-card"><h3>Look at these first <span class="src">worst health first, then lowest score</span></h3>' + list + '</div>' +
      '</div>';
  }

  function renderDashboard() {
    var el = document.getElementById('ownerDashboardWrap');
    if (!el) return;
    var clients = (PARTNER_DATA && PARTNER_DATA.clients) || [];
    if (!clients.length) {
      el.innerHTML = emptyState({ text: 'No clients yet — add your first client to see upsell and retention insights here.', cta: { label: '+ Add client', action: 'OwnerApp.partnerPromptAddClient' } });
      return;
    }
    var prices = pricesMap();
    var rev = window.CheckpointLib.computePartnerRevenue(PARTNER_DATA.entitlements, prices, todayStr());
    var RANK = { red: 0, amber: 1, unknown: 2, green: 3 };

    var withHealth = clients.map(function (c) {
      var ent = partnerLatestEntitlementFor(c.tenantId);
      return { c: c, ent: ent, health: clientHealthFor(c), days: ent ? partnerDaysUntil(ent.expiry) : null };
    });
    var atRisk = withHealth.filter(function (r) { return r.health.color === 'red' || r.health.color === 'amber'; })
      .sort(function (a, b) { return RANK[a.health.color] - RANK[b.health.color]; });
    var upsell = window.CheckpointLib.rankUpsellOpportunities(clients, prices, 50);
    var dueSoon = withHealth.filter(function (r) { return r.days != null && r.days <= 90; })
      .sort(function (a, b) { return a.days - b.days; });
    var upsellTotal = upsell.reduce(function (s, u) { return s + (u.value || 0); }, 0);

    function overflowNote(list) { return list.length > DASH_CAP ? '<div class="src" style="margin-top:8px">+' + (list.length - DASH_CAP) + ' more — see the full tab</div>' : ''; }

    var atRiskHtml = atRisk.length
      ? '<div class="card" style="padding:0 10px"><table><thead><tr><th scope="col">Client</th><th scope="col"></th><th scope="col">Why</th><th scope="col"></th></tr></thead><tbody>' +
        atRisk.slice(0, DASH_CAP).map(function (r) {
          return '<tr>' +
            '<td class="id-t"><button class="lnk" data-action="OwnerApp.partnerOpenClientDrawer" data-id="' + esc(r.c._sp) + '" style="font-weight:700">' + esc(r.c.name) + '</button></td>' +
            '<td><i class="dot" style="background:' + HEALTH_COLOR_VAR[r.health.color] + ';vertical-align:middle"></i></td>' +
            '<td style="font-size:12.5px;color:var(--paper-dim)">' + esc(plain(r.health.reason)) + '</td>' +
            '<td style="white-space:nowrap"><button class="btn ghost sm" data-action="OwnerApp.partnerOpenClientDrawer" data-id="' + esc(r.c._sp) + '">Open</button></td>' +
            '</tr>';
        }).join('') + '</tbody></table></div>' + overflowNote(atRisk)
      : '<p style="color:var(--paper-faint);font-size:12.5px">No clients flagged red or amber right now.</p>';

    var upsellHtml = upsell.length
      ? '<div class="card" style="padding:0 10px"><table><thead><tr><th scope="col">Client</th><th scope="col">Suggested module</th><th scope="col">Readiness</th>' + (isMsp() ? '' : '<th scope="col">Opportunity</th>') + '</tr></thead><tbody>' +
        upsell.slice(0, DASH_CAP).map(function (u) {
          return '<tr>' +
            '<td class="id-t"><button class="lnk" data-action="OwnerApp.partnerOpenClientDrawerByTenant" data-id="' + esc(u.tenantId) + '" style="font-weight:700">' + esc(u.name) + '</button></td>' +
            '<td>' + esc(fwName(u.moduleId)) + '</td>' +
            '<td style="font-variant-numeric:tabular-nums"><b>' + u.pct + '%</b></td>' +
            (isMsp() ? '' : '<td style="font-variant-numeric:tabular-nums;font-weight:700">' + (u.value == null ? '<span class="src" title="No price on file for this module — add one in Prices">Unpriced</span>' : esc(fmtMoneyFull(u.value))) + '</td>') +
            '</tr>';
        }).join('') + '</tbody></table></div>' + overflowNote(upsell)
      : '<p style="color:var(--paper-faint);font-size:12.5px">No strong upsell signal yet — a client needs at least a few synced controls cross-mapped to an unlicensed framework before a suggestion appears here.</p>';

    var dueSoonHtml = dueSoon.length
      ? '<div class="card" style="padding:0 10px"><table><thead><tr><th scope="col">Client</th><th scope="col">Days left</th><th scope="col">Status</th></tr></thead><tbody>' +
        dueSoon.slice(0, DASH_CAP).map(function (r) {
          var flag = partnerRenewalFlag(r.days);
          return '<tr>' +
            '<td class="id-t"><button class="lnk" data-action="OwnerApp.partnerOpenClientDrawer" data-id="' + esc(r.c._sp) + '" style="font-weight:700">' + esc(r.c.name) + '</button></td>' +
            '<td style="color:' + flag.color + ';font-weight:700">' + r.days + 'd</td>' +
            '<td>' + esc(r.ent.manualStatus || '—') + '</td>' +
            '</tr>';
        }).join('') + '</tbody></table></div>' + overflowNote(dueSoon)
      : '<p style="color:var(--paper-faint);font-size:12.5px">Nothing renewing in the next 90 days.</p>';

    var flagged = deliveryRows().filter(function (r) { return r.flags.length; })
      .sort(function (a, b) { return a.rank - b.rank; });
    var deliveryHtml = flagged.length
      ? '<div class="card" style="padding:0 10px"><table><thead><tr><th scope="col">Client</th><th scope="col">Stage</th><th scope="col">What needs attention</th><th scope="col"></th></tr></thead><tbody>' +
        flagged.slice(0, DASH_CAP).map(function (r) {
          return '<tr>' +
            '<td class="id-t"><button class="lnk" data-action="OwnerApp.partnerOpenClientDrawer" data-id="' + esc(r.c._sp) + '" style="font-weight:700">' + esc(r.c.name) + '</button></td>' +
            '<td style="font-size:12.5px">' + esc(r.stage) + '</td>' +
            '<td>' + flagList(r.flags) + '</td>' +
            '<td style="white-space:nowrap"><button class="btn ghost sm" data-action="OwnerApp.partnerStatusNote" data-id="' + esc(r.c._sp) + '">Status note</button></td>' +
            '</tr>';
        }).join('') + '</tbody></table></div>' + overflowNote(flagged)
      : '<p style="color:var(--paper-faint);font-size:12.5px">Every client is on track against plan.</p>';

    el.innerHTML =
      '<div class="src" style="margin-bottom:14px">As at ' + esc(fmtAsAt()) + '.' + (DEMO ? ' <b>Sample data: every company here is fictional.</b>' : '') + '</div>' +
      '<div class="grid kpis" style="margin-bottom:24px">' +
      '<div class="card kpi"><div class="kpi-num"><b>' + clients.length + '</b></div><span>Clients on the roster</span></div>' +
      (isMsp()
        ? '<div class="card kpi"><div class="kpi-num"><b style="color:var(--pass)">' + deliveryRows().filter(function (r) { return r.stage === 'Certified'; }).length + '</b></div><span>Certified</span></div>'
        : '<div class="card kpi"><div class="kpi-num"><b>' + esc(fmtMoneyCompact(rev.activeAnnualRevenue)) + '</b></div><span>Active annualised revenue</span></div>') +
      '<div class="card kpi"><div class="kpi-num"><b style="color:' + (atRisk.length ? 'var(--fail)' : 'var(--pass)') + '">' + atRisk.length + '</b></div><span>Clients needing attention</span><div class="sub">Red + amber health</div></div>' +
      (isMsp()
        ? '<div class="card kpi"><div class="kpi-num"><b style="color:var(--gold-light)">' + upsell.length + '</b></div><span>Ready for another framework</span><div class="sub">From each client\'s own readiness</div></div>'
        : '<div class="card kpi"><div class="kpi-num"><b style="color:var(--gold-light)">' + esc(fmtMoneyCompact(upsellTotal)) + '</b></div><span>Upsell opportunity</span><div class="sub">' + upsell.length + ' client(s), priced modules only</div></div>') +
      '</div>' +
      clientHealthChartHtml(withHealth) +
      '<div class="grid dash-2" style="margin-bottom:20px">' +
      '<div><h3 style="margin-bottom:10px">Needs attention</h3>' + atRiskHtml + '</div>' +
      '<div><h3 style="margin-bottom:10px">' + (isMsp() ? 'Ready for another framework' : 'Upsell opportunities') + '</h3>' + upsellHtml + '</div>' +
      '</div>' +
      '<div style="margin-bottom:20px"><h3 style="margin-bottom:10px">Delivery: clients off track</h3>' + deliveryHtml + '</div>' +
      '<div><h3 style="margin-bottom:10px">Renewals due within 90 days</h3>' + dueSoonHtml + '</div>';
  }

  /* ================= Delivery: progress across the portfolio =================
     From each client's synced progress snapshot and its history. Flags
     and the status note are computed in lib (clientAttentionFlags,
     clientStatusNote) so they are tested and the same everywhere. */
  var FLAG_COLOR = { red: 'var(--fail)', amber: 'var(--warn)', info: 'var(--gold-light)' };
  var FLAG_RANK = { red: 0, amber: 1, info: 2 };
  function flagList(flags) {
    if (!flags.length) return '<span style="color:var(--pass);font-size:12.5px">On track</span>';
    return flags.map(function (f) { return '<div style="font-size:12.5px;line-height:1.5"><i class="dot" style="background:' + FLAG_COLOR[f.level] + ';margin-right:6px;vertical-align:middle"></i>' + esc(plain(f.text)) + '</div>'; }).join('');
  }
  function deliveryRows() {
    var today = todayStr();
    return ((PARTNER_DATA && PARTNER_DATA.clients) || []).filter(function (c) { return c.status !== 'Churned' && c.status !== 'Prospect'; }).map(function (c) {
      var ent = partnerLatestEntitlementFor(c.tenantId);
      var flags = window.CheckpointLib.clientAttentionFlags({ name: c.name, modules: ent ? ent.modules : (c.modules || []), progress: c.progress, progressHistory: c.progressHistory, lastSynced: c.lastSynced }, today);
      var head = window.CheckpointLib.progressHeadline(c.progress);
      var d = (c.progress && c.progress.delivery) || {};
      return {
        c: c, flags: flags, stage: window.CheckpointLib.clientStage(c.progress), head: head, d: d,
        rank: flags.length ? Math.min.apply(null, flags.map(function (f) { return FLAG_RANK[f.level]; })) : 3
      };
    });
  }
  /* Up to 26 synced points as a tiny line: Annex A % over time. */
  /* Progress sparkline for the Delivery board. Named apart from sparkline()
     above: two functions with one name meant this one won everywhere, and the
     Client health tab's Readiness trend column was blank for every client. */
  function progressSparkline(hist, key) {
    var pts = (hist || []).filter(function (h) { return typeof h[key] === 'number'; });
    if (pts.length < 2) return '';
    var w = 80, h = 20;
    var xy = pts.map(function (p, i) { return (i / (pts.length - 1) * w).toFixed(1) + ',' + (h - p[key] / 100 * h).toFixed(1); }).join(' ');
    return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true" style="vertical-align:middle;margin-left:6px"><polyline points="' + xy + '" fill="none" stroke="var(--gold)" stroke-width="1.5"/></svg>';
  }
  /* The month across the portfolio, for the partner: headline counts,
     one line per client, then each client's status note with a link
     that opens it as an email draft. Nothing is sent from here. */
  function portfolioReportHtml(rows, today) {
    var e = esc, month = new Date(today + 'T00:00:00').toLocaleDateString('en-AU', { month: 'long', year: 'numeric' });
    var count = function (f) { return rows.filter(f).length; };
    var red = count(function (r) { return r.flags.some(function (f) { return f.level === 'red'; }); });
    var behind = count(function (r) { return r.d.plan && r.d.plan.behind > 0; });
    var cert = count(function (r) { return r.stage === 'Certified'; });
    var in30 = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    var iaDue = count(function (r) { var nx = r.d.audit && r.d.audit.next; return !!(nx && nx.planned && nx.planned <= in30); });
    var pct = function (v) { return typeof v === 'number' ? v + '%' : '—'; };
    var anyEss = rows.some(function (r) { return !!essOf(r.c); });
    var kpi = function (n, label) { return '<div class="k"><b>' + n + '</b><span>' + label + '</span></div>'; };
    var sorted = rows.slice().sort(function (a, b) { return a.rank - b.rank || a.c.name.localeCompare(b.c.name); });
    return '<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><title>Portfolio report ' + e(month) + '</title><style>' +
      'body{font-family:Manrope,Segoe UI,Arial,sans-serif;color:#0B0B0C;background:#FAF7F1;margin:0;padding:32px;font-size:13px;line-height:1.5}' +
      'h1{font-size:24px;margin:0 0 4px}h2{font-size:16px;margin:28px 0 10px}.sub{color:#6B6860;margin:0 0 20px}' +
      '.kpis{display:grid;grid-template-columns:repeat(5,1fr);gap:10px}.k{background:#fff;border:1px solid #E9E3D9;border-radius:10px;padding:12px}.k b{display:block;font-size:22px;color:#A63A12}.k span{color:#6B6860;font-size:12px}' +
      'table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #E9E3D9}th{background:#BE4A1E;color:#fff;text-align:left;padding:7px 9px;font-size:12px}td{padding:7px 9px;border-top:1px solid #EFEAE2;vertical-align:top}' +
      '.flag{display:block;font-size:12px}.red{color:#9B1C2E}.amber{color:#A63A12}.note{background:#fff;border:1px solid #E9E3D9;border-radius:10px;padding:14px;margin:0 0 12px;break-inside:avoid}.note h3{margin:0 0 6px;font-size:14px}.note pre{white-space:pre-wrap;font:inherit;margin:0 0 8px}' +
      'a.btn{display:inline-block;background:#BE4A1E;color:#fff;text-decoration:none;padding:5px 10px;border-radius:6px;font-size:12px;font-weight:700}.muted{color:#6B6860;font-size:12px}' +
      '@media print{body{padding:0}a.btn,.noprint{display:none}}</style></head><body>' +
      '<p class="noprint" style="text-align:right"><a class="btn" href="#" onclick="window.print();return false">Print or save as PDF</a></p>' +
      '<h1>Portfolio report: ' + e(month) + '</h1><p class="sub">' + rows.length + ' active client' + (rows.length === 1 ? '' : 's') + ', from each client’s last sync. Generated ' + e(today) + '.' + (DEMO ? ' <b>Sample data: every company in this report is fictional.</b>' : '') + '</p>' +
      '<div class="kpis">' + kpi(rows.length, 'Active clients') + kpi(cert, 'Certified') + kpi(behind, 'Behind plan') + kpi(red, 'Need attention now') + kpi(iaDue, 'Internal audits in 30 days') + '</div>' +
      '<h2>Clients</h2><table><thead><tr><th>Client</th><th>Stage</th><th>Path</th><th>Annex A</th>' + (anyEss ? '<th>ASD Essentials</th>' : '') + '<th>Last sync</th><th>Needs attention</th></tr></thead><tbody>' +
      sorted.map(function (r) {
        return '<tr><td><b>' + e(r.c.name) + '</b></td><td>' + e(r.stage) + '</td><td>' + pct(r.head && r.head.path) + '</td><td>' + pct(r.head && r.head.annexA) + '</td>' + (anyEss ? '<td>' + (essOf(r.c) ? e(essOf(r.c).pct + '% effective, ' + essOf(r.c).assessed + ' of ' + essOf(r.c).cells + ' rated') : '\u2014') + '</td>' : '') + '<td>' + e(r.c.lastSynced ? String(r.c.lastSynced).slice(0, 10) : 'Never') + '</td><td>' +
          (r.flags.length ? r.flags.slice(0, 4).map(function (f) { return '<span class="flag ' + (f.level === 'red' ? 'red' : f.level === 'amber' ? 'amber' : '') + '">' + e(plain(f.text)) + '</span>'; }).join('') : '<span class="muted">Nothing</span>') + '</td></tr>';
      }).join('') + '</tbody></table>' +
      '<h2>Status notes to send</h2><p class="muted noprint">Drafted from each client’s records. Read each one before sending: the link opens it as an email draft in your mail app.</p>' +
      sorted.map(function (r) {
        var note = window.CheckpointLib.clientStatusNote(r.c, today);
        var mail = r.c.contactEmail ? 'mailto:' + encodeURIComponent(r.c.contactEmail) + '?subject=' + encodeURIComponent('Your ISMS status: ' + month) + '&body=' + encodeURIComponent(note) : '';
        return '<div class="note"><h3>' + e(r.c.name) + (r.c.contactName ? ' <span class="muted">to ' + e(r.c.contactName) + '</span>' : '') + '</h3><pre>' + e(note) + '</pre>' +
          (mail ? '<a class="btn noprint" href="' + e(mail) + '">Open as email draft</a>' : '<span class="muted noprint">No contact email recorded for this client.</span>') + '</div>';
      }).join('') + '</body></html>';
  }
  var _deliveryFilter = 'all', _deliverySort = 'attention';
  /* The client's ISMS health (lib ismsHealthScore), from its last sync. */
  function ismsScore(r) { var h = r.d && r.d.health; return h && typeof h.score === 'number' ? h.score : 101; }
  function ismsHealthCell(r) {
    var h = r.d && r.d.health;
    if (!h || typeof h.score !== 'number') return '<span style="color:var(--paper-faint)">—</span>';
    var col = h.band === 'good' ? 'var(--pass)' : h.band === 'watch' ? 'var(--warn)' : 'var(--fail)';
    return '<b style="color:' + col + '">' + h.score + '</b>' + ((h.factors || [])[0] ? '<div class="src">' + esc(h.factors[0].label) + '</div>' : '');
  }
  function renderDeliveryBoard() {
    var el = document.getElementById('deliveryBoardWrap');
    if (!el) return;
    var rows = deliveryRows();
    if (!rows.length) { el.innerHTML = emptyState({ text: 'No active clients yet.', cta: { label: '+ Add client', action: 'OwnerApp.partnerPromptAddClient' } }); return; }
    var shown = _deliveryFilter === 'attention' ? rows.filter(function (r) { return r.rank < 2; }) : _deliveryFilter === 'upsell' ? rows.filter(function (r) { return r.flags.some(function (f) { return f.key === 'iso42001'; }); }) : rows;
    var pathPct = function (r) { return r.head ? r.head.path : -1; };
    shown.sort(function (a, b) {
      if (_deliverySort === 'progress') return pathPct(b) - pathPct(a);
      if (_deliverySort === 'name') return a.c.name.localeCompare(b.c.name);
      if (_deliverySort === 'health') return ismsScore(a) - ismsScore(b);
      return a.rank - b.rank || pathPct(a) - pathPct(b);
    });
    var count = function (pred) { return rows.filter(pred).length; };
    var opt = function (v, label, cur) { return '<option value="' + v + '"' + (cur === v ? ' selected' : '') + '>' + label + '</option>'; };
    var anyEss = rows.some(function (r) { return !!essOf(r.c); });
    var pct = function (n) { return n == null ? '<span style="color:var(--paper-faint)">—</span>' : '<b>' + n + '%</b>'; };
    el.innerHTML =
      '<div class="grid kpis" style="margin-bottom:20px">' +
      '<div class="card kpi"><div class="kpi-num"><b>' + rows.length + '</b></div><span>Active clients</span></div>' +
      '<div class="card kpi"><div class="kpi-num"><b style="color:var(--pass)">' + count(function (r) { return r.stage === 'Certified'; }) + '</b></div><span>Certified</span></div>' +
      '<div class="card kpi"><div class="kpi-num"><b style="color:' + (count(function (r) { return r.rank === 0; }) ? 'var(--fail)' : 'var(--pass)') + '">' + count(function (r) { return r.rank === 0; }) + '</b></div><span>Off track</span><div class="sub">At least one red flag</div></div>' +
      '<div class="card kpi"><div class="kpi-num"><b style="color:var(--gold-light)">' + count(function (r) { return r.flags.some(function (f) { return f.key === 'iso42001'; }); }) + '</b></div><span>ISO 42001 opportunities</span><div class="sub">Certified and using AI</div></div>' +
      '</div>' +
      '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:12px;align-items:center">' +
      '<label class="src">Show <select class="mini" id="deliveryFilter" data-change-action="OwnerApp.setDeliveryFilter">' + opt('all', 'All clients', _deliveryFilter) + opt('attention', 'Needs attention', _deliveryFilter) + opt('upsell', 'ISO 42001 opportunities', _deliveryFilter) + '</select></label>' +
      '<label class="src">Sort by <select class="mini" id="deliverySort" data-change-action="OwnerApp.setDeliverySort">' + opt('attention', 'Most urgent first', _deliverySort) + opt('progress', 'Most progress first', _deliverySort) + opt('health', 'Lowest ISMS health first', _deliverySort) + opt('name', 'Name', _deliverySort) + '</select></label>' +
      '<button class="btn sm" style="margin-left:auto" data-action="OwnerApp.partnerMonthlyReport">Monthly report</button>' +
      '</div>' +
      (shown.length ? '<div class="card" style="padding:0 10px"><table id="deliveryTable"><thead><tr><th scope="col">Client</th><th scope="col">Stage</th><th scope="col">Path</th><th scope="col">Clauses 4–10</th><th scope="col">Annex A</th><th scope="col">Plan</th><th scope="col">Audits</th><th scope="col">Internal audit</th>' + (anyEss ? '<th scope="col">ASD Essentials</th>' : '') + '<th scope="col">ISMS health</th><th scope="col">Attention</th><th scope="col"></th></tr></thead><tbody>' +
        shown.map(function (r) {
          var d = r.d, plan = d.plan, b = d.bookings || {};
          var moved = (r.c.progressHistory || []).length ? r.c.progressHistory[r.c.progressHistory.length - 1].d : '';
          return '<tr data-client="' + esc(r.c._sp) + '">' +
            '<td class="id-t"><button class="lnk" data-action="OwnerApp.partnerOpenClientDrawer" data-id="' + esc(r.c._sp) + '" style="font-weight:700">' + esc(r.c.name) + '</button>' + (moved ? '<div class="src">moved ' + esc(fmtDate(moved)) + '</div>' : '') + '</td>' +
            '<td style="font-size:12.5px">' + esc(r.stage) + '</td>' +
            '<td style="white-space:nowrap">' + (r.head ? pct(r.head.path) + progressSparkline(r.c.progressHistory, 'path') : pct(null)) + '</td>' +
            '<td>' + pct(r.head && r.head.clauses) + '</td>' +
            '<td style="white-space:nowrap">' + pct(r.head && r.head.annexA) + progressSparkline(r.c.progressHistory, 'annexA') + '</td>' +
            '<td style="font-size:12.5px">' + (plan ? 'Week ' + esc(String(plan.week)) + (plan.behind ? ', <span style="color:var(--warn)">' + esc(String(plan.behind)) + ' behind</span>' : ', on plan') + (plan.target && r.stage !== 'Certified' ? '<div class="src">' + (plan.atRisk ? '<span style="color:var(--fail)">Stage 1 target ' + esc(fmtDate(plan.target)) + ' at risk</span>' : 'Stage 1 target ' + esc(fmtDate(plan.target))) + '</div>' : plan.readyBy && r.stage !== 'Certified' ? '<div class="src">ready ' + esc(fmtDate(plan.readyBy)) + '</div>' : '') : '—') + '</td>' +
            '<td style="font-size:12.5px">' + ([b.stage1 ? 'S1 ' + esc(fmtDate(b.stage1)) : '', b.stage2 ? 'S2 ' + esc(fmtDate(b.stage2)) : ''].filter(Boolean).join('<br>') || '—') + '</td>' +
            '<td style="font-size:12.5px">' + internalAuditCell(r) + '</td>' +
            (anyEss ? '<td style="font-size:12.5px">' + essentialsCell(r.c) + '</td>' : '') +
            '<td style="font-size:12.5px">' + ismsHealthCell(r) + '</td>' +
            '<td>' + flagList(r.flags) + '</td>' +
            '<td style="white-space:nowrap"><button class="btn ghost sm" data-action="OwnerApp.partnerStatusNote" data-id="' + esc(r.c._sp) + '">Status note</button></td>' +
            '</tr>';
        }).join('') + '</tbody></table></div>'
        : '<p style="color:var(--paper-faint);font-size:12.5px">No clients match this filter.</p>') +
      internalAuditPortfolio(rows);
  }
  /* A client's internal audit at a glance: the next one, how far it is,
     and the radar's major and minor counts. */
  function radarChips(rd) {
    if (!rd) return '';
    return [['major', 'sev-Critical', 'major'], ['minor', 'sev-High', 'minor']].filter(function (k) { return rd[k[0]]; })
      .map(function (k) { return '<span class="chip ' + k[1] + '" style="margin-right:4px">' + rd[k[0]] + ' ' + k[2] + '</span>'; }).join('');
  }
  /* ASD Essentials, from clients on Checkpoint 1.183.0 or later. */
  function essOf(c) { var p = c && c.progress; return (p && p.delivery && p.delivery.essentials) || null; }
  function essentialsCell(c) {
    var es = essOf(c);
    if (!es) return '<span style="color:var(--paper-faint)">\u2014</span>';
    return '<b>' + es.pct + '%</b> effective<div class="src">' + es.assessed + ' of ' + es.cells + ' rated' + (es.reviewsDue ? ', <span style="color:var(--warn)">' + es.reviewsDue + ' due for review</span>' : '') + '</div>';
  }
  function internalAuditCell(r) {
    var au = r.d && r.d.audit;
    if (!au) return '<span style="color:var(--paper-faint)">\u2014</span>';
    var nx = au.next;
    return (nx ? (nx.overdue ? '<span style="color:var(--fail)">' + esc(nx.id) + ' overdue</span>' : esc(nx.id) + ' ' + esc(fmtDate(nx.planned))) +
        (nx.total ? '<div class="src">' + nx.assessed + ' of ' + nx.total + ' recorded</div>' : '')
      : '<span class="src">None scheduled</span>') +
      (au.radar && (au.radar.major || au.radar.minor) ? '<div style="margin-top:3px">' + radarChips(au.radar) + '</div>' : '');
  }
  /* Every client's internal audit, soonest first: what is due, whether
     it is ready (evidence asked for, invites out, lines recorded), the
     last result, open findings, and what the radar would raise. */
  function internalAuditPortfolio(rows) {
    var list = rows.filter(function (r) { return r.d && r.d.audit; });
    if (!list.length) return '<div class="card" style="margin-top:20px"><h3 style="margin:0 0 6px">Internal audits</h3><p class="src" style="margin:0">Clients report their internal audits and audit radar here from Checkpoint 1.176.0, at their next Sync.</p></div>';
    var today = todayStr(), in30 = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    var key = function (r) { var nx = r.d.audit.next; return nx ? (nx.overdue ? '0' : '1') + (nx.planned || '9999') : '2'; };
    list.sort(function (a, b) { return key(a).localeCompare(key(b)) || a.c.name.localeCompare(b.c.name); });
    var sum = function (f) { return list.reduce(function (n, r) { return n + (f(r.d.audit) || 0); }, 0); };
    var due30 = list.filter(function (r) { var nx = r.d.audit.next; return nx && nx.planned && nx.planned >= today && nx.planned <= in30; }).length;
    var tick = function (ok, label) { return '<span style="color:' + (ok ? 'var(--pass)' : 'var(--paper-faint)') + '">' + (ok ? '\u2713 ' : '\u25cb ') + label + '</span>'; };
    return '<h2 style="margin:28px 0 12px">Internal audits</h2>' +
      '<div class="grid kpis" style="margin-bottom:16px">' +
      '<div class="card kpi"><div class="kpi-num"><b>' + due30 + '</b></div><span>Due in the next 30 days</span></div>' +
      '<div class="card kpi"><div class="kpi-num"><b style="color:' + (sum(function (a) { return a.next && a.next.overdue ? 1 : 0; }) ? 'var(--fail)' : 'var(--pass)') + '">' + sum(function (a) { return a.next && a.next.overdue ? 1 : 0; }) + '</b></div><span>Overdue</span></div>' +
      '<div class="card kpi"><div class="kpi-num"><b>' + sum(function (a) { return a.findings && a.findings.open; }) + '</b></div><span>Open audit findings</span><div class="sub">' + sum(function (a) { return a.findings && a.findings.overdue; }) + ' past due</div></div>' +
      '<div class="card kpi"><div class="kpi-num"><b style="color:' + (sum(function (a) { return a.radar && a.radar.major; }) ? 'var(--fail)' : 'var(--pass)') + '">' + sum(function (a) { return a.radar && a.radar.major; }) + '</b></div><span>Major issues on client radars</span><div class="sub">' + sum(function (a) { return a.radar && a.radar.minor; }) + ' minor</div></div>' +
      '</div>' +
      '<div class="card" style="padding:0 10px"><table id="internalAuditTable"><thead><tr><th scope="col">Client</th><th scope="col">Next internal audit</th><th scope="col">Ready?</th><th scope="col">Last audit</th><th scope="col">Open findings</th><th scope="col">Audit radar</th></tr></thead><tbody>' +
      list.map(function (r) {
        var au = r.d.audit, nx = au.next, la = au.last, f = au.findings || {}, rd = au.radar || {};
        return '<tr><td class="id-t"><button class="lnk" data-action="OwnerApp.partnerOpenClientDrawer" data-id="' + esc(r.c._sp) + '" style="font-weight:700">' + esc(r.c.name) + '</button></td>' +
          '<td style="font-size:12.5px">' + (nx ? '<b' + (nx.overdue ? ' style="color:var(--fail)"' : '') + '>' + esc(nx.id) + '</b> ' + (nx.planned ? esc(fmtDate(nx.planned)) + (nx.overdue ? ' (overdue)' : '') : 'no date') : '<span class="src">None scheduled</span>') + '</td>' +
          '<td style="font-size:12px;line-height:1.7">' + (nx ? tick(nx.evidenceAsked, 'evidence requested') + '<br>' + tick(nx.invitesSent, 'invites sent') + '<br>' + tick(nx.total && nx.assessed === nx.total, nx.assessed + ' of ' + nx.total + ' recorded') : '\u2014') + '</td>' +
          '<td style="font-size:12.5px">' + (la ? esc(la.id) + ' ' + esc(fmtDate(la.completed)) + '<div class="src">' + la.major + ' major, ' + la.minor + ' minor, ' + la.ofi + ' improve</div>' : '<span class="src">None yet</span>') + '</td>' +
          '<td style="font-size:12.5px">' + (f.open ? f.open + ' open' + (f.overdue ? ', <span style="color:var(--warn)">' + f.overdue + ' past due</span>' : '') + (f.major ? '<div style="color:var(--fail)">' + f.major + ' major</div>' : '') : '<span class="src">None</span>') + '</td>' +
          '<td style="font-size:12.5px">' + (rd.major || rd.minor || rd.ofi ? radarChips(rd) + (rd.ofi ? '<span class="chip sev-Medium">' + rd.ofi + ' improve</span>' : '') + (rd.fresh ? '<div class="src">' + rd.fresh + ' new since the last audit</div>' : '') + (rd.top && rd.top[0] ? '<div class="src" style="margin-top:3px">' + esc(rd.top[0].ref) + ': ' + esc(rd.top[0].title) + '</div>' : '') : '<span style="color:var(--pass)">Clear</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  /* Roster search, filter, sort and paging (1.253.0). The controls are
     fixed markup in index.html so typing never rebuilds the box being
     typed in; only the rows, the count and the pager are redrawn. The
     logic is CheckpointLib.rosterView(). */
  var ROSTER_VIEW = { query: '', status: '', health: '', sort: 'name', dir: 'asc', page: 1, pageSize: 25 };
  function rosterRecordFor(c) {
    var ent = partnerLatestEntitlementFor(c.tenantId);
    var days = ent ? partnerDaysUntil(ent.expiry) : null;
    var health = clientHealthFor(c);
    var sync = window.CheckpointLib.syncStatusFor(c, todayStr());
    return {
      c: c, ent: ent, days: days, health: health, sync: sync,
      id: c._sp, name: c.name, tenantId: c.tenantId, contactName: c.contactName, contactEmail: c.contactEmail,
      modules: clientModulesFor(c), status: c.status, healthColor: health.color,
      readiness: partnerAvgReadiness(c), renewalDays: days, succeededAt: sync.succeededAt, syncFailed: sync.failed
    };
  }
  function syncCell(r) {
    var c = r.c, sy = r.sync;
    var okLine = '<span title="' + esc(sy.succeededAt ? fmtDateTime(sy.succeededAt) : '') + '">' + esc(sy.lines[0]) + '</span>';
    return '<i class="dot" style="background:' + HEALTH_COLOR_VAR[r.health.color] + ';margin-right:6px;vertical-align:middle" title="' + esc(plain(r.health.reason)) + '"></i>' + okLine +
      (sy.failed ? '<div class="src" style="color:var(--fail)" title="' + esc(sy.attemptedAt ? fmtDateTime(sy.attemptedAt) : '') + '">' + esc(sy.lines[1]) + ': ' + esc(sy.error) + '</div>' : '') +
      (!sy.failed && c.lastSyncedBy && sy.succeededAt ? '<div class="src">by ' + esc(c.lastSyncedBy) + '</div>' : '') + setupLine(c);
  }
  async function renderPartnerClientRows() {
    var tbody = document.getElementById('partnerClientRows');
    if (!tbody) return;
    var clients = (PARTNER_DATA && PARTNER_DATA.clients) || [];
    var countEl = document.getElementById('rosterCount'), pagerEl = document.getElementById('rosterPager');
    if (!clients.length) {
      tbody.innerHTML = emptyState({ asRow: true, colspan: 7, text: 'No clients yet.', cta: { label: '+ Add client', action: 'OwnerApp.partnerPromptAddClient' } });
      if (countEl) countEl.textContent = '';
      if (pagerEl) pagerEl.innerHTML = '';
      return;
    }
    var records = clients.map(rosterRecordFor);
    var v = window.CheckpointLib.rosterView(records, ROSTER_VIEW);
    ROSTER_VIEW.page = v.page;
    var filtering = !!(ROSTER_VIEW.query || ROSTER_VIEW.status || ROSTER_VIEW.health);
    if (countEl) countEl.textContent = v.matched
      ? 'Showing ' + v.from + '–' + v.to + ' of ' + v.matched + (filtering ? ' matching (' + v.total + ' clients in all)' : ' clients')
      : '';
    var dirBtn = document.getElementById('rosterDirBtn');
    if (dirBtn) { dirBtn.textContent = v.dir === 'asc' ? 'Ascending' : 'Descending'; dirBtn.setAttribute('aria-label', 'Sort order: ' + v.dir + 'ending. Press to reverse.'); }
    if (pagerEl) {
      pagerEl.innerHTML = v.pageCount > 1
        ? '<button class="btn ghost sm" data-action="OwnerApp.rosterPrev"' + (v.page <= 1 ? ' disabled' : '') + '>Previous</button> <span class="src">Page ' + v.page + ' of ' + v.pageCount + '</span> <button class="btn ghost sm" data-action="OwnerApp.rosterNext"' + (v.page >= v.pageCount ? ' disabled' : '') + '>Next</button>'
        : '';
    }
    if (!v.rows.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="color:var(--paper-faint)">No clients match. <button class="lnk" data-action="OwnerApp.rosterClear">Clear the search and filters</button></td></tr>';
      return;
    }
    tbody.innerHTML = v.rows.map(function (r) {
      var c = r.c, ent = r.ent;
      var flag = partnerRenewalFlag(r.days);
      var avg = r.readiness;
      return '<tr>' +
        '<td class="id-t"><button class="lnk" data-action="OwnerApp.partnerOpenClientDrawer" data-id="' + esc(c._sp) + '" style="font-weight:700;font-size:var(--fs-2)">' + esc(c.name) + '</button>' +
        '<div class="src">' + esc(c.tenantId) + '</div></td>' +
        '<td>' + (avg == null ? '<span style="color:var(--paper-faint)">—</span>' : '<b>' + avg + '%</b> avg') + '</td>' +
        '<td><select class="mini" data-change-action="OwnerApp.partnerSetClientStatus" data-id="' + esc(c._sp) + '">' +
        ['Prospect', 'Trial', 'Active', 'Expired', 'Churned'].map(function (s) { return '<option' + (c.status === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') +
        '</select></td>' +
        '<td>' + partnerModuleChips(clientModulesFor(c)) + (!(c.modules && c.modules.length) && clientModulesFor(c).length ? '<div class="src">licensed, not yet synced</div>' : '') + '</td>' +
        '<td style="color:' + flag.color + ';white-space:nowrap">' + (ent ? esc(fmtDateY(ent.expiry)) : 'No record') + (ent ? '<div class="src" style="color:' + flag.color + '">' + esc(flag.label) + '</div>' : '') + '</td>' +
        '<td>' + syncCell(r) + '</td>' +
        /* Details is the visible way into the client panel (Edit, welcome
           pack, consent link) — the name link alone was easy to miss. */
        '<td style="white-space:nowrap"><button class="btn ghost sm" data-action="OwnerApp.partnerOpenClientDrawer" data-id="' + esc(c._sp) + '">Details</button> <button class="btn sm" data-action="OwnerApp.partnerSyncClient" data-id="' + esc(c._sp) + '" id="partnerSync-' + esc(c._sp) + '">Sync</button> <button class="btn ghost sm" data-action="OwnerApp.partnerRemoveClient" data-id="' + esc(c._sp) + '">Remove</button></td>' +
        '</tr>';
    }).join('');
    revealRows(tbody);
  }

  /* ================= Needs attention (1.253.0) =================
     One list of everything that wants a decision: overdue payments,
     renewals, failing or old syncs, clients who have gone quiet and
     unread error reports. The rules are CheckpointLib.
     buildAttentionItems(); this only gathers the facts and draws the
     list. In the MSP console there are no payments or Compliance365
     error reports, so those two kinds are left out. */
  var ATTN = { kind: '', shown: 50 };
  function attentionResult() {
    var L = window.CheckpointLib, today = todayStr();
    var clients = ((PARTNER_DATA && PARTNER_DATA.clients) || []).filter(function (c) { return c.status !== 'Churned'; }).map(function (c) {
      var ent = partnerLatestEntitlementFor(c.tenantId);
      var rep = setupReportFor(c);
      var pay = ent && ent.type === 'client' ? L.computePaymentStatus(ent, today) : null;
      return {
        id: c._sp, name: c.name, tenantId: c.tenantId, sync: L.syncStatusFor(c, today),
        renewalDays: ent ? partnerDaysUntil(ent.expiry) : null, renewed: !!(ent && ent.manualStatus === 'Renewed'), entType: ent ? ent.type : '',
        paymentOverdue: pay ? pay.overdue : false, paymentDays: pay ? pay.daysOverdue : 0, lastSeen: rep ? rep.reportedAt : ''
      };
    });
    return L.buildAttentionItems({ today: today, clients: clients, errors: (PARTNER_DATA && PARTNER_DATA.errorReports) || [] }, { payments: !isMsp(), errors: !isMsp() });
  }
  function renderAttention() {
    var wrap = document.getElementById('attentionWrap');
    var badge = document.getElementById('attentionBadge');
    if (!wrap) return;
    if (!PARTNER_DATA) { wrap.innerHTML = '<p class="src">Loading…</p>'; return; }
    var L = window.CheckpointLib, res = attentionResult();
    if (badge) { badge.textContent = String(res.counts.total); badge.style.display = res.counts.total ? '' : 'none'; }
    var kinds = L.ATTENTION_KINDS.filter(function (k) { return !isMsp() || (k !== 'payment' && k !== 'error'); });
    if (ATTN.kind && kinds.indexOf(ATTN.kind) === -1) ATTN.kind = '';
    var chips = '<button class="chip' + (!ATTN.kind ? ' on' : '') + '" data-action="OwnerApp.attentionFilter" data-id="" aria-pressed="' + (!ATTN.kind) + '">All <b>' + res.counts.total + '</b></button> ' +
      kinds.map(function (k) {
        return '<button class="chip' + (ATTN.kind === k ? ' on' : '') + '" data-action="OwnerApp.attentionFilter" data-id="' + k + '" aria-pressed="' + (ATTN.kind === k) + '">' + esc(L.ATTENTION_KIND_LABEL[k]) + ' <b>' + res.counts[k] + '</b></button>';
      }).join(' ');
    var list = res.items.filter(function (i) { return !ATTN.kind || i.kind === ATTN.kind; });
    var body;
    if (!list.length) {
      body = '<p style="color:var(--paper-faint);font-size:12.5px">' + (res.counts.total ? 'Nothing in this group.' : 'Nothing needs your attention right now.') + '</p>';
    } else {
      var shown = list.slice(0, ATTN.shown);
      body = '<div class="card" style="padding:0 10px"><table id="attentionTable"><thead><tr><th scope="col">Client</th><th scope="col">Type</th><th scope="col">What needs doing</th><th scope="col"></th></tr></thead><tbody>' +
        shown.map(function (i) {
          var open = i.kind === 'error' && !i.clientId
            ? '<button class="btn ghost sm" data-action="OwnerApp.go" data-id="errors">View errors</button>'
            : '<button class="btn ghost sm" data-action="OwnerApp.partnerOpenClientDrawer" data-id="' + esc(i.clientId) + '">Open</button>';
          return '<tr><td class="id-t"><i class="dot" style="background:' + (i.level === 'red' ? 'var(--fail)' : 'var(--warn)') + ';margin-right:8px;vertical-align:middle" title="' + (i.level === 'red' ? 'Act now' : 'Keep an eye on it') + '"></i>' +
            (i.clientId ? '<button class="lnk" data-action="OwnerApp.partnerOpenClientDrawer" data-id="' + esc(i.clientId) + '" style="font-weight:700">' + esc(i.name) + '</button>' : '<b>' + esc(i.name) + '</b>') + '</td>' +
            '<td>' + esc(L.ATTENTION_KIND_LABEL[i.kind]) + '</td><td style="font-size:12.5px;color:var(--paper-dim)">' + esc(plain(i.text)) + '</td>' +
            '<td style="white-space:nowrap">' + open + '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        (list.length > shown.length ? '<div style="margin-top:10px"><span class="src">Showing ' + shown.length + ' of ' + list.length + '. </span><button class="btn ghost sm" data-action="OwnerApp.attentionMore">Show more</button></div>' : '');
    }
    var s = res.settings;
    wrap.innerHTML = '<div class="src" style="margin-bottom:12px">As at ' + esc(fmtAsAt()) + '.' + (DEMO ? ' <b>Sample data: every company here is fictional.</b>' : '') + ' ' + res.counts.clients + ' client' + (res.counts.clients === 1 ? '' : 's') + ' affected; ' + res.counts.red + ' to act on now.</div>' +
      '<div class="attn-chips">' + chips + '</div>' + body +
      '<p class="src" style="margin-top:14px">Renewals are listed from ' + s.renewalDays + ' days out, a client counts as gone quiet after ' + s.quietDays + ' days without opening Checkpoint, and figures are called out of date after ' + s.staleSyncDays + ' days without a successful sync. Clients marked Churned are left out.</p>';
  }

  /* A list that was cut short by the reader's cap says so, on every tab. */
  function renderLoadNotice() {
    var el = document.getElementById('loadNotice');
    if (!el) return;
    var keys = Object.keys(LOAD_NOTES);
    if (!keys.length) { el.hidden = true; el.innerHTML = ''; return; }
    var NAMES = { PartnerClients: 'client roster', PartnerEntitlements: 'entitlements', PartnerPrices: 'prices', ErrorReports: 'error reports', Health: 'setup health reports' };
    el.hidden = false;
    el.innerHTML = '<b>This view may be incomplete.</b> ' + keys.map(function (k) {
      var n = LOAD_NOTES[k];
      return 'The ' + esc(NAMES[k] || k) + ' list was cut short after ' + n.rows.toLocaleString('en-AU') + ' rows' + (n.reason === 'repeat' ? ' because SharePoint returned the same page twice' : '') + '.';
    }).join(' ') + (LOAD_NOTES.ErrorReports ? ' Tidy old error reports on the Errors tab to bring it back under the limit.' : '');
  }

  /* The client's own Setup health report, under the sync date. */
  var SETUP_STATUS_LABEL = { healthy: 'Setup healthy', warning: 'Setup: check', failing: 'Setup: fix needed' };
  var SETUP_STATUS_COLOR = { healthy: 'var(--pass)', warning: 'var(--warn)', failing: 'var(--fail)' };
  function setupLine(c) {
    var r = setupReportFor(c);
    if (!r) return '<div class="src">No setup report yet</div>';
    return '<div class="src"><span style="color:' + (SETUP_STATUS_COLOR[r.status] || 'inherit') + ';font-weight:700">' + esc(SETUP_STATUS_LABEL[r.status] || r.status) + '</span>' +
      (r.status !== 'healthy' && r.headline ? ' — ' + esc(r.headline) : '') +
      (r.reportedAt ? '<br>seen ' + esc(fmtDate(r.reportedAt.slice(0, 10))) : '') + (r.appVersion ? ' · v' + esc(r.appVersion) : '') + '</div>';
  }
  /* How far the client has got — from the snapshot their own Checkpoint
     saves (buildProgressSnapshot() in lib.js). Clauses 4-10 and the
     Annex A controls are separate measures, as the auditor tests them. */
  var PROGRESS_FW_LABEL = { iso27001: 'ISO 27001', iso42001: 'ISO 42001', iso27701: 'ISO 27701' };
  function progressBar(done, total) {
    var pct = total ? Math.round(done / total * 100) : 0;
    return '<div style="height:6px;border-radius:3px;background:var(--line);margin:4px 0 8px"><div style="height:6px;border-radius:3px;width:' + pct + '%;background:var(--gold)"></div></div>';
  }
  function progressSection(c) {
    var p = c.progress;
    if (!p) return '<div class="d-sec"><h4>Progress</h4><div class="src">No progress yet. It arrives on the next Sync after someone at the client opens Checkpoint 1.112 or later.</div></div>';
    var kv = function (k, v) { return '<div class="d-kv"><span>' + k + '</span><b>' + v + '</b></div>'; };
    var fwLabel = function (fw) { return PROGRESS_FW_LABEL[fw] || fw; };
    var html = '<div class="d-sec"><h4>Progress' + (p.at ? ' <span class="src" style="font-weight:400;text-transform:none;letter-spacing:0">as of ' + esc(fmtDate(String(p.at).slice(0, 10))) + '</span>' : '') + '</h4>';
    html += kv('Path to certification', esc(p.path.done + ' of ' + p.path.total + ' steps')) + progressBar(p.path.done, p.path.total);
    if (p.path.next) html += '<div class="src" style="margin:-4px 0 8px">Next: <b>' + esc(p.path.next.label) + '</b> (' + esc(p.path.next.phase) + ')</div>';
    Object.keys(p.clauses || {}).forEach(function (fw) {
      var x = p.clauses[fw];
      html += kv(esc(fwLabel(fw)) + ' clauses 4–10', esc((typeof x.pct === 'number' ? x.pct + '% · ' : '') + x.reqMet + ' of ' + x.reqTotal + ' requirements met') + '<div class="src" style="font-weight:400">' + esc(x.complete + ' of ' + x.clauses + ' clauses fully evidenced, ' + x.implemented + ' marked Implemented') + '</div>') + progressBar(x.reqMet, x.reqTotal);
    });
    Object.keys(p.annexA || {}).forEach(function (fw) {
      var x = p.annexA[fw];
      html += kv(esc(fwLabel(fw)) + ' Annex A controls', esc(x.pct + '% · ' + x.implemented + ' of ' + x.applicable + ' implemented') + '<div class="src" style="font-weight:400">' + esc(x.inProgress + ' in progress, ' + x.notStarted + ' not started') + '</div>') + progressBar(x.implemented, x.applicable);
    });
    var d = p.delivery;
    if (d) {
      if (d.plan) html += kv('Plan', esc('Week ' + d.plan.week + (d.plan.behind ? ', ' + d.plan.behind + ' ' + (d.plan.behind === 1 ? 'step' : 'steps') + ' behind' : ', on plan') + (d.plan.target ? ', Stage 1 target ' + fmtDate(d.plan.target) + (d.plan.atRisk ? ' (at risk' + (d.plan.milestonesLate && d.plan.milestonesLate.length ? ': ' + d.plan.milestonesLate.join(', ') + ' late' : '') + ')' : '') : d.plan.readyBy ? ', ready for Stage 1 by ' + fmtDate(d.plan.readyBy) : '')));
      if (d.bookings && (d.bookings.stage1 || d.bookings.stage2)) html += kv('Audits booked', esc([d.bookings.stage1 ? 'Stage 1 ' + fmtDate(d.bookings.stage1) : '', d.bookings.stage2 ? 'Stage 2 ' + fmtDate(d.bookings.stage2) : ''].filter(Boolean).join(', ')));
      Object.keys(d.certs || {}).forEach(function (fw) {
        var ce = d.certs[fw];
        html += kv(esc(fwLabel(fw)) + ' certificate', esc('Issued ' + fmtDateY(ce.issued) + ', expires ' + fmtDateY(ce.expires)) + (ce.nextAudit ? '<div class="src" style="font-weight:400">' + esc('Next: ' + ce.nextAudit + (ce.nextDue ? ' by ' + fmtDate(ce.nextDue) : '') + (ce.booked ? ' (booked)' : '')) + '</div>' : ''));
      });
      if (d.objectives && d.objectives.total) html += kv('Objectives', esc(d.objectives.total + (d.objectives.atRisk ? ', ' + d.objectives.atRisk + ' at risk' : ', none at risk')));
      if (d.ownersOverdue) html += kv('Owners with overdue tasks', '<span style="color:var(--warn)">' + esc(String(d.ownersOverdue)) + '</span>');
      if (d.lastActivity) html += kv('Last activity in Checkpoint', esc(fmtDate(d.lastActivity)));
    }
    var hist = c.progressHistory || [];
    if (hist.length > 1) html += kv('Trend', esc('Path ' + hist[0].path + '% → ' + hist[hist.length - 1].path + '% since ' + fmtDate(hist[0].d)) + progressSparkline(hist, 'path'));
    html += kv('Documents', esc(p.docs.approved + ' approved of ' + p.docs.generated + ' generated'));
    html += kv('Assets', esc(p.registers.assets + (p.registers.assetsNoOwner ? ', ' + p.registers.assetsNoOwner + ' without an owner' : '')));
    html += kv('Open risks', esc(String(p.registers.openRisks)));
    html += kv('Overdue actions', p.registers.overdueActions ? '<span style="color:var(--warn)">' + esc(String(p.registers.overdueActions)) + '</span>' : '0');
    html += kv('Scope statement', p.scope && p.scope.written ? 'Written. Open the client\'s Checkpoint to read it.' : '<span class="src">Not written yet</span>');
    return html + '</div>';
  }
  function setupSection(c) {
    var r = setupReportFor(c);
    if (!r) return '<div class="d-sec"><h4>Setup health (reported by the client)</h4><div class="src">No report yet. Reports arrive when someone at the client opens Checkpoint 1.105 or later, unless they have switched sharing off in Settings.</div></div>';
    var names = { activation: 'Activation', permissions: 'Graph permissions', lists: 'SharePoint lists', library: 'Documents library', packs: 'Framework content', evidence: 'Evidence folders', scan: 'Posture scan', capabilities: 'M365 capabilities' };
    var word = { pass: 'OK', warn: 'Check', fail: 'Fix', info: 'Info' };
    var col = { pass: 'var(--pass)', warn: 'var(--warn)', fail: 'var(--fail)', info: 'var(--paper-faint)' };
    return '<div class="d-sec"><h4>Setup health (reported by the client)</h4>' +
      '<div class="d-kv"><span>Status</span><b style="color:' + (SETUP_STATUS_COLOR[r.status] || 'inherit') + '">' + esc(SETUP_STATUS_LABEL[r.status] || r.status) + '</b></div>' +
      '<div class="d-kv"><span>Last seen</span><b>' + (r.reportedAt ? esc(fmtDate(r.reportedAt.slice(0, 10))) : '—') + '</b></div>' +
      '<div class="d-kv"><span>App version</span><b>' + esc(r.appVersion || '—') + '</b></div>' +
      Object.keys(names).filter(function (k) { return r.flags[k]; }).map(function (k) {
        return '<div class="d-kv"><span>' + esc(names[k]) + '</span><b style="color:' + col[r.flags[k]] + '">' + esc(word[r.flags[k]] || r.flags[k]) + '</b></div>';
      }).join('') +
      (r.details.length ? '<ul style="font-size:12px;color:var(--paper-dim);margin:8px 0 0 16px;line-height:1.6">' + r.details.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ul>' : '') +
      '</div>';
  }

  /* ================= View 1: Revenue board ================= */
  /* Works from PartnerEntitlements x PartnerPrices alone — issuance
     records, never sync data — so this view is always fully computable
     even for a client that's never been synced (task req). */
  function renderRevenueBoard() {
    var el = document.getElementById('revenueBoardWrap');
    if (!el) return;
    var prices = pricesMap();
    var rev = window.CheckpointLib.computePartnerRevenue(PARTNER_DATA.entitlements, prices, todayStr());
    var gaps = priceGaps();
    var moduleIds = Object.keys(rev.revenueByModule).sort(function (a, b) { return rev.revenueByModule[b] - rev.revenueByModule[a]; });
    var maxModuleRev = Math.max(1, moduleIds.reduce(function (m, k) { return Math.max(m, rev.revenueByModule[k]); }, 0));
    var barsHtml = moduleIds.length ? moduleIds.map(function (m) {
      var val = rev.revenueByModule[m];
      var pct = Math.round(val / maxModuleRev * 100);
      return '<div style="display:flex;align-items:center;gap:12px;margin-bottom:10px">' +
        '<div style="width:110px;flex:none;font-size:12.5px;color:var(--paper-dim)">' + esc(fwName(m)) + '</div>' +
        '<div style="flex:1;height:14px;background:var(--line);border-radius:4px;overflow:hidden"><div style="height:100%;width:' + pct + '%;background:var(--gold);border-radius:4px"></div></div>' +
        '<div style="width:70px;flex:none;text-align:right;font-weight:700;font-variant-numeric:tabular-nums">' + esc(fmtMoneyCompact(val)) + '</div>' +
        '</div>';
    }).join('') : '<p style="color:var(--paper-faint);font-size:12.5px">No active client revenue yet — add clients and record entitlements to see it here.</p>';

    el.innerHTML =
      '<div class="src" style="margin-bottom:14px">Source: PartnerEntitlements × PartnerPrices, latest entitlement per tenant only — as at ' + esc(fmtAsAt()) + '.' +
      (gaps.length ? ' <b style="color:var(--warn)">No price on file for: ' + esc(gaps.map(fwName).join(', ')) + '</b> — counted as $0 until priced in the Prices tab.' : '') + '</div>' +
      '<div class="grid kpis" style="margin-bottom:24px">' +
      '<div class="card kpi"><div class="kpi-num"><b>' + esc(fmtMoneyCompact(rev.activeAnnualRevenue)) + '</b></div><span>Active annualised revenue</span><div class="sub">Unexpired client entitlements, latest per tenant</div></div>' +
      '<div class="card kpi"><div class="kpi-num"><b style="color:var(--pass)">' + esc(fmtMoneyCompact(rev.committedNext12Months)) + '</b></div><span>Committed next 12 months</span><div class="sub">Not expiring within a year, or already renewed</div></div>' +
      '<div class="card kpi"><div class="kpi-num"><b style="color:var(--warn)">' + esc(fmtMoneyCompact(rev.expiringUnrenewed)) + '</b></div><span>Expiring, unrenewed</span><div class="sub">Renews within 12 months, nothing recorded yet</div></div>' +
      '<div class="card kpi"><div class="kpi-num"><b style="color:var(--gold-light)">' + esc(fmtMoneyCompact(rev.trialPipelineValue)) + '</b></div><span>Trial pipeline value</span><div class="sub">Active demo entitlements × list price</div></div>' +
      '</div>' +
      '<h3 style="margin-bottom:10px">Revenue by module</h3>' +
      '<div class="card" style="padding:18px">' + barsHtml + '</div>';
  }

  /* ================= View 2: Renewals runway ================= */
  function renderRenewalsRunway() {
    var el = document.getElementById('renewalsRunwayWrap');
    if (!el) return;
    var prices = pricesMap();
    var rev = window.CheckpointLib.computePartnerRevenue(PARTNER_DATA.entitlements, prices, todayStr());
    var byTenant = window.CheckpointLib.latestEntitlementsByTenant((PARTNER_DATA.entitlements || []).filter(function (e) { return e.type === 'client'; }));
    var clientsByTenant = {};
    (PARTNER_DATA.clients || []).forEach(function (c) { clientsByTenant[c.tenantId] = c; });

    var items = Object.keys(byTenant).map(function (tenantId) {
      var ent = byTenant[tenantId];
      var days = partnerDaysUntil(ent.expiry);
      if (days == null || days > 365) return null;
      var client = clientsByTenant[tenantId];
      var value = window.CheckpointLib.entitlementAnnualValue(ent.modules, prices, ent.agreedPrice);
      return { tenantId: tenantId, client: client, ent: ent, days: days, value: value };
    }).filter(Boolean).sort(function (a, b) { return a.days - b.days; });

    var timelineHtml = items.length ? '<div style="position:relative;height:36px;margin-bottom:18px;background:var(--line);border-radius:4px">' +
      [30, 60, 90].map(function (band) {
        var leftPct = Math.min(100, band / 365 * 100);
        return '<div style="position:absolute;left:' + leftPct.toFixed(2) + '%;top:0;bottom:0;width:1px;background:rgba(255,255,255,.18)"></div>';
      }).join('') +
      items.map(function (it) {
        var flag = partnerRenewalFlag(it.days);
        var leftPct = Math.min(100, Math.max(0, it.days / 365 * 100));
        return '<div title="' + esc((it.client ? it.client.name : it.tenantId) + ' — ' + it.days + 'd') + '" style="position:absolute;left:' + leftPct.toFixed(2) + '%;top:50%;transform:translate(-50%,-50%);width:11px;height:11px;border-radius:50%;background:' + flag.color + ';border:2px solid var(--ink-2);cursor:pointer" data-action="OwnerApp.partnerOpenClientDrawerByTenant" data-id="' + esc(it.tenantId) + '"></div>';
      }).join('') +
      '</div><div style="display:flex;justify-content:space-between;font-size:10.5px;color:var(--paper-faint);margin-bottom:20px"><span>Today</span><span>30d</span><span>60d</span><span>90d</span><span>12 months</span></div>'
      : '';

    var rowsHtml = items.length ? items.map(function (it) {
      var flag = partnerRenewalFlag(it.days);
      var status = it.ent.manualStatus || '';
      return '<tr>' +
        '<td class="id-t"><button class="lnk" data-action="OwnerApp.partnerOpenClientDrawerByTenant" data-id="' + esc(it.tenantId) + '" style="font-weight:700">' + esc(it.client ? it.client.name : it.tenantId) + '</button><div class="src">' + esc(it.tenantId) + '</div></td>' +
        '<td>' + partnerModuleChips(it.ent.modules) + '</td>' +
        '<td style="font-variant-numeric:tabular-nums">' + esc(fmtMoneyFull(it.value)) + '</td>' +
        '<td style="color:' + flag.color + ';font-weight:700;white-space:nowrap">' + esc(flag.label) + '<div class="src" style="color:' + flag.color + '">' + esc(fmtDateY(it.ent.expiry)) + '</div></td>' +
        '<td><select class="mini" data-change-action="OwnerApp.partnerSetManualStatus" data-id="' + esc(it.ent._sp) + '">' +
        ['', 'In discussion', 'Renewed', 'At risk'].map(function (s) { return '<option value="' + esc(s) + '"' + (status === s ? ' selected' : '') + '>' + (s || '—') + '</option>'; }).join('') +
        '</select></td>' +
        '<td style="white-space:nowrap"><button class="btn sm" data-action="OwnerApp.partnerPrepareRenewal" data-id="' + esc(it.ent._sp) + '">Prepare renewal</button></td>' +
        '</tr>';
    }).join('') : '<tr><td colspan="6">' + emptyState({ text: 'Nothing expiring in the next 12 months.' }) + '</td></tr>';

    el.innerHTML =
      '<div class="src" style="margin-bottom:14px">Source: PartnerEntitlements, latest per tenant — as at ' + esc(fmtAsAt()) + '.</div>' +
      '<div class="grid kpis" style="margin-bottom:20px">' +
      '<div class="card kpi"><div class="kpi-num"><b style="color:' + (rev.expiringIn30Days > 0 ? 'var(--fail)' : 'var(--pass)') + '">' + esc(fmtMoneyCompact(rev.expiringIn30Days)) + '</b></div><span>Expiring in 30 days, unrenewed</span><div class="sub">The cash-flow number — act on this now</div></div>' +
      '</div>' +
      timelineHtml +
      '<div class="card" style="padding:0 10px"><table><thead><tr><th scope="col">Client</th><th scope="col">Modules</th><th scope="col">Annual value</th><th scope="col">Days left</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>';
  }

  /* ================= Client costs — per-client cost + licensing scope ================= */
  /* One row per client on the roster: which frameworks they're
     subscribed to, what that costs annually (from the latest client-type
     entitlement × PartnerPrices), and the licensing scope you've
     recorded for them (headcount, locations, free-text scope notes) —
     everything relevant to what you're billing/licensing them for, in
     one place. A client whose latest entitlement is a trial (demo-type)
     shows those modules with $0 booked cost and a Trial chip, rather
     than being hidden or mixed in with real revenue. */
  function renderClientCosts() {
    var el = document.getElementById('clientCostsWrap');
    if (!el || !PARTNER_DATA) return;
    var prices = pricesMap();
    var clientEnts = window.CheckpointLib.latestEntitlementsByTenant((PARTNER_DATA.entitlements || []).filter(function (e) { return e.type === 'client'; }));
    var demoEnts = window.CheckpointLib.latestEntitlementsByTenant((PARTNER_DATA.entitlements || []).filter(function (e) { return e.type === 'demo'; }));

    var rows = (PARTNER_DATA.clients || []).map(function (c) {
      var ent = clientEnts[c.tenantId];
      var trial = !ent && demoEnts[c.tenantId];
      var modules = ent ? ent.modules : (trial ? trial.modules : []);
      var value = ent ? window.CheckpointLib.entitlementAnnualValue(ent.modules, prices, ent.agreedPrice) : 0;
      var expiry = ent ? ent.expiry : (trial ? trial.expiry : '');
      return { c: c, ent: ent, trial: !!trial, modules: modules || [], value: value, expiry: expiry };
    }).sort(function (a, b) { return b.value - a.value; });

    var totalValue = rows.reduce(function (s, r) { return s + r.value; }, 0);
    var billedCount = rows.filter(function (r) { return r.ent; }).length;
    var gaps = priceGaps();
    var overdueRows = rows.filter(function (r) { return r.ent && window.CheckpointLib.computePaymentStatus(r.ent, todayStr()).overdue; });
    var overdueTotal = overdueRows.reduce(function (s, r) { return s + r.value; }, 0);

    var rowsHtml = rows.map(function (r) {
      var c = r.c;
      return '<tr>' +
        '<td class="id-t"><button class="lnk" data-action="OwnerApp.partnerOpenClientDrawer" data-id="' + esc(c._sp) + '" style="font-weight:700">' + esc(c.name) + '</button><div class="src">' + esc(c.tenantId) + '</div></td>' +
        '<td>' + (r.modules.length ? partnerModuleChips(r.modules) : '<span class="src">None</span>') + (r.trial ? ' <span class="chip st-Intreatment">Trial</span>' : '') + '</td>' +
        '<td style="font-variant-numeric:tabular-nums;font-weight:700">' + (r.ent ? esc(fmtMoneyFull(r.value)) : '<span class="src">—</span>') + '</td>' +
        '<td>' + renderPaymentCell(r.ent) + '</td>' +
        '<td style="font-variant-numeric:tabular-nums">' + (c.headcount != null ? c.headcount : '<span class="src">—</span>') + '</td>' +
        '<td style="font-variant-numeric:tabular-nums">' + (c.locations != null ? c.locations : '<span class="src">—</span>') + '</td>' +
        '<td>' + (r.expiry ? fmtDateY(r.expiry) : '<span class="src">—</span>') + '</td>' +
        '<td style="max-width:220px"><span title="' + esc(c.scopeNotes || '') + '" style="font-size:12px;color:var(--paper-dim);display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(c.scopeNotes || '—') + '</span></td>' +
        '<td><button class="btn ghost sm" data-action="OwnerApp.partnerEditClient" data-id="' + esc(c._sp) + '">Edit scope</button></td>' +
        '</tr>';
    }).join('');

    el.innerHTML =
      '<div class="src" style="margin-bottom:14px">Source: PartnerClients × PartnerEntitlements (latest client-type per tenant) × PartnerPrices — as at ' + esc(fmtAsAt()) + '. Payment status is owner-set (no accounting integration) — "Overdue" is computed from the invoice due date you record, never a separate flag to forget.' +
      (gaps.length ? ' <b style="color:var(--warn)">No price on file for: ' + esc(gaps.map(fwName).join(', ')) + '</b> — counted as $0 until priced in the Prices tab.' : '') + '</div>' +
      '<div class="grid kpis" style="margin-bottom:20px">' +
      '<div class="card kpi"><div class="kpi-num"><b>' + esc(fmtMoneyCompact(totalValue)) + '</b></div><span>Total annual cost across all clients</span><div class="sub">' + billedCount + ' client(s) with a booked entitlement, of ' + rows.length + ' on the roster</div></div>' +
      '<div class="card kpi"><div class="kpi-num"><b style="color:' + (overdueRows.length ? 'var(--fail)' : 'var(--pass)') + '">' + esc(fmtMoneyCompact(overdueTotal)) + '</b></div><span>Overdue payments</span><div class="sub">' + overdueRows.length + ' client(s) past their invoice due date, unpaid</div></div>' +
      '</div>' +
      (rows.length
        ? '<div class="card" style="padding:0 10px"><table><thead><tr><th scope="col">Client</th><th scope="col">Frameworks subscribed</th><th scope="col">Annual cost</th><th scope="col">Payment</th><th scope="col">Headcount</th><th scope="col">Locations</th><th scope="col">Renewal</th><th scope="col">Scope notes</th><th scope="col">Actions</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>'
        : emptyState({ text: 'No clients on the roster yet.', cta: { label: '+ Add client', action: 'OwnerApp.partnerPromptAddClient' } }));
    var tbody = el.querySelector('tbody');
    if (tbody) revealRows(tbody);
  }

  /* ================= View 3: Module adoption matrix ================= */
  /* Three states per cell: Licensed+Active (recent scan activity),
     Licensed+Dormant (licensed, but no scan in 30+ days), Not licensed.
     A licensed module for a client that's NEVER been synced gets its
     own fourth, explicitly-labelled state ("Licensed — never synced")
     rather than being guessed as either Active or Dormant (task req:
     never fabricate activity that was never observed). */
  function renderModuleMatrix() {
    var el = document.getElementById('partnerMatrixWrap');
    if (!el) return;
    var clients = (PARTNER_DATA && PARTNER_DATA.clients) || [];
    if (!clients.length) { el.innerHTML = '<p style="color:var(--paper-faint);font-size:12.5px;padding:16px">No clients yet.</p>'; return; }
    el.innerHTML =
      '<div class="src" style="margin-bottom:10px">Source: last-synced Entitlements/Controls per client — as at each client\'s own "Last synced" date (shown per row). "Dormant" = no scan activity in 30+ days.</div>' +
      '<table><thead><tr><th scope="col">Client</th>' + FRAMEWORK_ORDER.map(function (fw) { return '<th scope="col" style="text-align:center">' + esc(fwName(fw)) + '</th>'; }).join('') + '<th scope="col">Next best module</th></tr></thead><tbody>' +
      clients.map(function (c) {
        var ent = partnerLatestEntitlementFor(c.tenantId);
        var licensed = ent ? ent.modules : c.modules;
        var neverSynced = !c.lastSynced;
        var dormant = !neverSynced && (!c.lastScanDate || window.CheckpointLib.daysBetweenDateStr(c.lastScanDate, todayStr()) > 30);
        var cells = FRAMEWORK_ORDER.map(function (fw) {
          if (licensed.indexOf(fw) === -1) return '<td style="text-align:center;color:var(--paper-faint)" title="Not licensed">—</td>';
          if (neverSynced) return '<td style="text-align:center;color:var(--paper-faint)" title="Licensed, but this client has never been synced — activity unknown">◌</td>';
          return dormant
            ? '<td style="text-align:center;color:var(--warn);font-weight:800" title="Licensed, but no scan activity in 30+ days — churn risk">◐</td>'
            : '<td style="text-align:center;color:var(--pass);font-weight:800" title="Licensed and recently active">●</td>';
        }).join('');
        var nextBestCell = c.nextBestModule
          ? '<span title="Based on cross-mapped readiness from their last sync">' + esc(fwName(c.nextBestModule)) + ' <b>(' + c.nextBestModulePct + '%)</b></span>'
          : (neverSynced ? '<span style="color:var(--paper-faint)">Never synced</span>' : '<span style="color:var(--paper-faint)">—</span>');
        return '<tr><td><b>' + esc(c.name) + '</b><div class="src">' + (neverSynced ? 'Never synced' : 'Synced ' + esc(fmtDate(c.lastSynced))) + '</div></td>' + cells + '<td>' + nextBestCell + '</td></tr>';
      }).join('') + '</tbody></table>' +
      '<p style="font-size:11px;color:var(--paper-faint);margin-top:10px">● Licensed &amp; active &nbsp; ◐ Licensed &amp; dormant (churn risk) &nbsp; ◌ Licensed, never synced &nbsp; — Not licensed</p>';
  }

  /* ================= View 4: Client health strip ================= */
  function renderClientHealthStrip() {
    var el = document.getElementById('clientHealthStripWrap');
    if (!el) return;
    var clients = (PARTNER_DATA && PARTNER_DATA.clients) || [];
    var RANK = { red: 0, amber: 1, unknown: 2, green: 3 };
    var rows = clients.map(function (c) {
      var ent = partnerLatestEntitlementFor(c.tenantId);
      var health = clientHealthFor(c);
      var days = ent ? partnerDaysUntil(ent.expiry) : null;
      return { c: c, ent: ent, health: health, days: days };
    }).sort(function (a, b) { return RANK[a.health.color] - RANK[b.health.color]; });

    if (!rows.length) { el.innerHTML = '<p style="color:var(--paper-faint);font-size:12.5px;padding:16px">No clients yet.</p>'; return; }

    el.innerHTML =
      '<div class="src" style="margin-bottom:10px">Source: last sync per client (or "Never synced" if none) × latest PartnerEntitlements record — as at ' + esc(fmtAsAt()) + '. Sorted worst-first.</div>' +
      '<div class="card" style="padding:0 10px"><table><thead><tr><th scope="col">Client</th><th scope="col">R/A/G</th><th scope="col">Readiness trend</th><th scope="col">Last scan</th><th scope="col">Drift alerts</th><th scope="col">Renewal</th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr>' +
          '<td class="id-t"><button class="lnk" data-action="OwnerApp.partnerOpenClientDrawer" data-id="' + esc(r.c._sp) + '" style="font-weight:700">' + esc(r.c.name) + '</button></td>' +
          '<td><i class="dot" style="background:' + HEALTH_COLOR_VAR[r.health.color] + ';margin-right:6px;vertical-align:middle"></i>' + esc(plain(r.health.reason)) + '</td>' +
          '<td>' + sparkline(r.c.scoreHistory) + '</td>' +
          '<td>' + (r.c.lastScanDate ? esc(fmtDate(r.c.lastScanDate)) : (r.c.lastSynced ? 'Never scanned' : 'Never synced')) + '</td>' +
          '<td style="' + ((r.c.driftAlerts || 0) > 0 ? 'color:var(--fail);font-weight:700' : '') + '">' + (r.c.lastSynced ? (r.c.driftAlerts || 0) : '—') + '</td>' +
          '<td>' + (r.ent ? r.days + 'd (' + esc(fmtDateY(r.ent.expiry)) + ')' : 'No record') + '</td>' +
          '</tr>';
      }).join('') + '</tbody></table></div>';

    renderHealthSummaryCard(rows);
  }

  /* Compact summary at the top of the portal — "2 clients red, 3
     renewals in 60 days worth $X" — computed from the SAME rows the
     full health strip just built, so the two never disagree. */
  function renderHealthSummaryCard(rows) {
    var el = document.getElementById('healthSummaryCard');
    if (!el) return;
    var prices = pricesMap();
    var redCount = rows.filter(function (r) { return r.health.color === 'red'; }).length;
    var unknownCount = rows.filter(function (r) { return r.health.color === 'unknown'; }).length;
    var renewals60 = rows.filter(function (r) { return r.days != null && r.days <= 60 && r.days >= 0 && r.ent && r.ent.manualStatus !== 'Renewed'; });
    var renewals60Value = renewals60.reduce(function (sum, r) {
      return sum + (r.ent.modules || []).reduce(function (s, m) { return s + (Number(prices[m]) || 0); }, 0);
    }, 0);
    el.innerHTML =
      '<span class="chip" style="' + (redCount ? 'color:var(--fail);border-color:var(--fail)' : '') + '"><b data-count="' + redCount + '">0</b> client' + (redCount === 1 ? '' : 's') + ' red</span> ' +
      '<span class="chip">' + renewals60.length + ' renewal' + (renewals60.length === 1 ? '' : 's') + ' in 60 days' + (isMsp() ? '' : ' worth ' + esc(fmtMoneyCompact(renewals60Value))) + '</span> ' +
      (unknownCount ? '<span class="chip" style="color:var(--paper-faint)">' + unknownCount + ' never synced</span>' : '');
    runCountUps(el);
  }

  /* ================= Prices settings (task point 1) ================= */
  function renderPartnerPrices() {
    var tbody = document.getElementById('partnerPriceRows');
    if (!tbody) return;
    var prices = (PARTNER_DATA && PARTNER_DATA.prices) || [];
    if (!prices.length) { tbody.innerHTML = emptyState({ asRow: true, colspan: 5, text: 'No prices on file yet — the revenue board treats every module as $0 until priced.', cta: { label: '+ Add price', action: 'OwnerApp.partnerPromptAddPrice' } }); return; }
    tbody.innerHTML = prices.slice().sort(function (a, b) { return a.moduleId.localeCompare(b.moduleId); }).map(function (p) {
      return '<tr>' +
        '<td><b>' + esc(fwName(p.moduleId)) + '</b><div class="src">' + esc(p.moduleId) + '</div></td>' +
        '<td style="font-variant-numeric:tabular-nums">' + esc(fmtMoneyFull(p.annualPrice, p.currency)) + '</td>' +
        '<td>' + esc(p.currency) + '</td>' +
        '<td style="color:var(--paper-dim)">' + esc(p.notes || '—') + '</td>' +
        '<td style="white-space:nowrap"><button class="btn ghost sm" data-action="OwnerApp.partnerEditPrice" data-id="' + esc(p._sp) + '">Edit</button> <button class="btn ghost sm" data-action="OwnerApp.partnerRemovePrice" data-id="' + esc(p._sp) + '">Remove</button></td>' +
        '</tr>';
    }).join('');
    revealRows(tbody);
  }

  function fmtDateTime(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  /* The one view in this console with no client-tenant data behind it
     at all — every row here is an error the Checkpoint browser app
     reported about ITSELF (window.onerror/unhandledrejection, or an
     explicit reportError() call — see app.js), across every client
     tenant, written by lambda/report-error.js. Sorted newest first;
     acknowledged rows fade rather than disappear, so a resolved issue
     stays visible as "seen" instead of vanishing the moment it's
     triaged. */
  function renderErrorReports() {
    var tbody = document.getElementById('errorReportRows');
    if (!tbody) return;
    var reports = (PARTNER_DATA && PARTNER_DATA.errorReports) || [];
    var badgeEl = document.getElementById('errorReportsBadge');
    var openCount = reports.filter(function (r) { return !r.acknowledged; }).length;
    if (badgeEl) {
      badgeEl.textContent = String(openCount);
      badgeEl.style.display = openCount ? '' : 'none';
    }
    if (!reports.length) { tbody.innerHTML = emptyState({ asRow: true, colspan: 5, text: 'No client-side errors reported yet — that\'s either good news or the reporting endpoint isn\'t configured (public/checkpoint/config.js errorReportUrl).' }); return; }
    var sorted = reports.slice().sort(function (a, b) { return (b.reportedAt || '').localeCompare(a.reportedAt || ''); });
    var ERROR_ROWS_SHOWN = 100;
    var noteEl = document.getElementById('errorReportNote');
    if (noteEl) {
      var plan = window.CheckpointLib.errorReportsToTrim(reports, todayStr());
      noteEl.innerHTML = (sorted.length > ERROR_ROWS_SHOWN ? 'Showing the newest ' + ERROR_ROWS_SHOWN + ' of ' + sorted.length + ' reports. ' : '') +
        plan.trim.length + ' acknowledged report' + (plan.trim.length === 1 ? '' : 's') + ' older than ' + plan.keepDays + ' days can be tidied away' +
        (plan.unreadOld ? '; ' + plan.unreadOld + ' older unread one' + (plan.unreadOld === 1 ? ' is' : 's are') + ' left alone until acknowledged' : '') + '.';
      var tb = document.getElementById('tidyErrorsBtn');
      if (tb) tb.disabled = !plan.trim.length;
    }
    sorted = sorted.slice(0, ERROR_ROWS_SHOWN);
    tbody.innerHTML = sorted.map(function (r) {
      return '<tr style="' + (r.acknowledged ? 'opacity:.5' : '') + '">' +
        '<td style="white-space:nowrap;color:var(--paper-dim)">' + esc(fmtDateTime(r.reportedAt)) + '</td>' +
        '<td>' + esc(r.clientName || r.tenantId || 'Unknown tenant') + '</td>' +
        '<td><button class="lnk" data-action="OwnerApp.viewErrorReport" data-id="' + esc(r._sp) + '" style="text-align:left"><b>' + esc(r.message.slice(0, 140)) + '</b></button>' + (r.url ? '<div class="src">' + esc(r.url) + '</div>' : '') + '</td>' +
        '<td>' + esc(r.source) + '</td>' +
        '<td style="white-space:nowrap">' + (r.acknowledged ? '<span style="color:var(--paper-dim)">Acknowledged</span>' : '<button class="btn ghost sm" data-action="OwnerApp.ackErrorReport" data-id="' + esc(r._sp) + '">Acknowledge</button>') + '</td>' +
        '</tr>';
    }).join('');
    revealRows(tbody);
  }

  /* ================= New client (post-purchase issuance flow) =================
     One form for the whole "we just closed a deal" workflow: pick
     modules/term/type, generate the exact issue-entitlement.mjs command
     (this console never holds the Ed25519 private key — see
     tools/ISSUANCE.md — so it can never sign a file itself), record the
     resulting entitlement + roster row, then send a welcome pack. The
     SAME form (not a separate one) also handles "prepare renewal" (task
     7.4/7.5) — partnerPrepareRenewal() below just pre-fills it and sets
     NEW_CLIENT_PREFILL.renewsEntitlementId before switching to this tab. */
  var NEW_CLIENT_MODULE_IDS = FRAMEWORK_ORDER.concat(['asdessentials', 'ai', 'outsideview']);
  /* { renewsEntitlementId, tenantId, modules, type, termMonths,
     clientName, previousIssuedAt } while preparing a renewal; null for a
     brand-new client. */
  var NEW_CLIENT_PREFILL = null;
  /* The plan built by the last "Generate" click (window.CheckpointLib.
     buildClientIssuancePlan()'s return value, plus the form's own
     client/contact/notes fields) — awaiting either a CLI run + manual
     "Record entitlement" confirmation, or a signing-endpoint round trip.
     Cleared once recorded or the form is reset. */
  var NEW_CLIENT_PLAN = null;
  /* { tenantId, json, outFile } once the signing endpoint has produced a
     real signed file for THIS plan's tenant — tenant-tagged so a stale
     file from a previous client's session can never be attached to the
     wrong welcome pack. null on the CLI-only path. */
  var NEW_CLIENT_SIGNED_FILE = null;

  function issuanceFieldVal(id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; }
  function checkedModuleIds() {
    return Array.prototype.slice.call(document.querySelectorAll('.nc-module:checked')).map(function (cb) { return cb.value; });
  }
  function issuanceTotalFromSet(set, prices) {
    return Object.keys(set).reduce(function (sum, m) { return sum + (Number(prices[m]) || 0); }, 0);
  }
  function issuanceTotal() { return issuanceTotalFromSet(checkedModuleIds().reduce(function (s, m) { s[m] = true; return s; }, {}), pricesMap()); }

  function renderNewClientForm() {
    var el = document.getElementById('newClientWrap');
    if (!el || !PARTNER_DATA) return;
    var prefill = NEW_CLIENT_PREFILL;
    var prices = pricesMap();
    var existing = prefill ? (PARTNER_DATA.clients || []).find(function (c) { return c.tenantId === prefill.tenantId; }) : null;
    var checkedSet = {};
    (prefill ? prefill.modules : ['iso27001']).forEach(function (m) { checkedSet[m] = true; });
    var labelStyle = 'display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--paper-faint);margin-bottom:6px';

    var moduleRowsHtml = NEW_CLIENT_MODULE_IDS.map(function (id) {
      var price = prices[id];
      var priceHtml = price == null ? '<span style="color:var(--warn);font-weight:400">no price on file</span>' : esc(fmtMoneyCompact(price));
      return '<label style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--line);cursor:pointer">' +
        '<input type="checkbox" class="nc-module" value="' + esc(id) + '"' + (checkedSet[id] ? ' checked' : '') + ' data-change-action="OwnerApp.partnerRecalcIssuanceTotal">' +
        '<span style="flex:1">' + esc(fwName(id)) + '</span>' +
        '<b style="font-variant-numeric:tabular-nums">' + priceHtml + '</b>' +
        '</label>';
    }).join('');

    el.innerHTML =
      (prefill ? '<div class="card" style="margin-bottom:16px;border-color:var(--gold)">' +
        '<b>Preparing a renewal' + (existing ? ' for ' + esc(existing.name) : ' for ' + esc(prefill.tenantId)) + '</b>' +
        '<p style="font-size:12.5px;color:var(--paper-dim);margin:6px 0 0">Confirming below records a new entitlement and marks the one issued ' + fmtDate(prefill.previousIssuedAt) + ' as renewed.' +
        ' <button class="btn ghost sm" data-action="OwnerApp.newClientReset" style="margin-left:6px">Cancel, start a new client instead</button></p></div>'
        : '') +
      '<div class="card" style="max-width:720px;padding:22px">' +
      '<div style="margin-bottom:14px"><label style="' + labelStyle + '" for="ncName">Client name</label><input class="mini" id="ncName" style="width:100%" value="' + esc((existing && existing.name) || (prefill && prefill.clientName) || '') + '"></div>' +
      '<div style="margin-bottom:4px"><label style="' + labelStyle + '" for="ncTenantId">Tenant ID or verified domain</label><input class="mini" id="ncTenantId" style="width:100%" value="' + esc((prefill && prefill.tenantId) || '') + '"' + (prefill ? ' disabled' : ' data-input-action="OwnerApp.partnerTenantFieldChanged"') + '></div>' +
      '<div id="ncDupWarning" style="font-size:12px;margin-bottom:14px"></div>' +
      '<div id="ncConsentLink" style="margin-bottom:14px"></div>' +
      '<div style="display:flex;gap:14px;flex-wrap:wrap;margin-bottom:14px">' +
      '<div style="flex:1;min-width:200px"><label style="' + labelStyle + '" for="ncContactName">Contact name (optional)</label><input class="mini" id="ncContactName" style="width:100%" value="' + esc((existing && existing.contactName) || '') + '"></div>' +
      '<div style="flex:1;min-width:200px"><label style="' + labelStyle + '" for="ncContactEmail">Contact email (optional)</label><input class="mini" id="ncContactEmail" type="email" style="width:100%" value="' + esc((existing && existing.contactEmail) || '') + '"></div>' +
      '</div>' +
      '<div style="margin-bottom:14px"><label style="' + labelStyle + '">Modules</label>' + moduleRowsHtml +
      '<div style="display:flex;justify-content:space-between;padding-top:10px;font-weight:700"><span>Total (annual, client)</span><span id="ncTotal" style="font-variant-numeric:tabular-nums">' + esc(fmtMoneyFull(issuanceTotalFromSet(checkedSet, prices))) + '</span></div>' +
      '<p style="font-size:11.5px;color:var(--paper-dim);margin-top:8px">A trial activation technically unlocks every module for the trial period regardless of what\'s ticked here — ticked modules are recorded as this prospect\'s pipeline of interest for the Revenue board.</p>' +
      '<p style="font-size:11.5px;color:var(--paper-dim);margin-top:6px">IS18 (QGEA) and RFFR are bundles: issuing either automatically adds ISO 27001 and Essential Eight to the file (both are defined as an ISO 27001-aligned ISMS plus Essential Eight uplift). Tick just the bundle and price it as one — don\'t also tick the bundled two unless you\'re charging for them separately.</p>' +
      '</div>' +
      '<div style="display:flex;gap:14px;flex-wrap:wrap;margin-bottom:14px">' +
      '<div style="flex:1;min-width:160px"><label style="' + labelStyle + '" for="ncTerm">Term</label><select class="mini" id="ncTerm" style="width:100%">' +
      /* "d7" = 7 days (trials); plain numbers are months. */
      [7, 14, 30].map(function (d) { return '<option value="d' + d + '">' + d + ' days (trial)</option>'; }).join('') +
      [12, 24, 36].map(function (m) { return '<option value="' + m + '"' + ((prefill ? prefill.termMonths : 12) === m ? ' selected' : '') + '>' + m + ' months</option>'; }).join('') +
      '</select></div>' +
      '<div style="flex:1;min-width:160px"><label style="' + labelStyle + '" for="ncType">Type</label><select class="mini" id="ncType" style="width:100%">' +
      '<option value="client"' + (!prefill || prefill.type !== 'demo' ? ' selected' : '') + '>Client</option>' +
      '<option value="trial"' + (prefill && prefill.type === 'demo' ? ' selected' : '') + '>Trial</option>' +
      '</select></div>' +
      '</div>' +
      '<div style="margin-bottom:18px"><label style="' + labelStyle + '" for="ncNotes">Notes (optional)</label><textarea class="mini" id="ncNotes" style="width:100%;min-height:60px">' + esc((existing && existing.notes) || '') + '</textarea></div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" data-action="OwnerApp.partnerGenerateIssuance">Generate</button>' +
      (prefill ? '' : '<button class="btn ghost" data-action="OwnerApp.newClientReset">Reset</button>') + '</div>' +
      '</div>' +
      '<div id="ncResult" style="max-width:720px;margin-top:18px"></div>';

    if (NEW_CLIENT_PLAN) renderIssuanceResult();
    if (prefill && prefill.tenantId) OwnerApp.partnerTenantFieldChanged(prefill.tenantId);
  }

  function renderIssuanceResult() {
    var resEl = document.getElementById('ncResult');
    if (!resEl || !NEW_CLIENT_PLAN) return;
    var plan = NEW_CLIENT_PLAN;
    var hasEndpoint = !!(CONFIG.signingEndpoint && CONFIG.signingEndpoint.url);
    var signedForThisTenant = NEW_CLIENT_SIGNED_FILE && NEW_CLIENT_SIGNED_FILE.tenantId === plan.entitlementRecord.tenantId;
    /* With the signing endpoint configured, creating the file is one
       button: sign, verify against our own public key, download. The
       command-line route stays available underneath for when the
       endpoint is down or not set up. */
    var cliBlock =
      '<p style="font-size:12.5px;color:var(--paper-dim);margin-bottom:10px">This console never holds the Ed25519 private key (see tools/ISSUANCE.md). Copy this command, run it wherever the key lives, then record the entitlement below. <code>--record</code> registers it automatically if that succeeds.</p>' +
      '<textarea class="mini" id="ncCommand" readonly aria-label="Issuance command to run locally" style="width:100%;min-height:70px;font-family:monospace;font-size:12px">' + esc(plan.command) + '</textarea>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px"><button class="btn ghost sm" data-action="OwnerApp.partnerCopyIssuanceCommand">Copy command</button></div>';
    resEl.innerHTML =
      '<div class="card" style="padding:20px">' +
      (hasEndpoint
        ? '<h3 style="margin-bottom:10px">Create the activation file</h3>' +
          '<p style="font-size:12.5px;color:var(--paper-dim);margin-bottom:12px">Signed by Compliance365\u2019s signing service, checked against the public key Checkpoint trusts, and downloaded. Then send it to the client (or apply it yourself in Checkpoint, Frameworks, Licence) and record the entitlement.</p>' +
          '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
          (signedForThisTenant
            ? '<button class="btn sm" data-action="OwnerApp.partnerDownloadSignedFile">Download the activation file again</button>'
            : '<button class="btn sm" data-action="OwnerApp.partnerSignViaEndpoint">Create and download the activation file</button>') +
          '<button class="btn ghost sm" data-action="OwnerApp.partnerRecordIssuance">Record entitlement' + (NEW_CLIENT_PREFILL ? ' (renewal)' : '') + '</button>' +
          '</div>' +
          (signedForThisTenant ? '<div style="margin-top:12px;color:var(--pass);font-size:12.5px">Created and downloaded. Record the entitlement so the roster and renewals pick it up.</div>' : '') +
          '<details style="margin-top:16px"><summary style="cursor:pointer;font-size:12.5px;color:var(--paper-dim)">Signing service unavailable? Use the command line instead</summary><div style="margin-top:10px">' + cliBlock + '</div></details>'
        : '<h3 style="margin-bottom:10px">Run this locally to issue the signed file</h3>' + cliBlock +
          '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px"><button class="btn sm" data-action="OwnerApp.partnerRecordIssuance">Record entitlement' + (NEW_CLIENT_PREFILL ? ' (renewal)' : '') + '</button></div>') +
      '</div>';
  }

  /* ================= Welcome pack (task point 3) =================
     Brand tokens lifted directly from src/layouts/BaseLayout.astro's
     :root custom properties and the site header's .brand-name/.brand-365
     styling, so this email and its PDF attachment actually match the
     site rather than approximating it — see PDF_COLORS below for the
     same palette translated to 0-1 RGB for pdf-lib. */
  var BRAND = {
    ink: '#0B0B0C', gold: '#BE4A1E', goldDark: '#A63A12', goldLight: '#F0A97F',
    cream: '#FAF7F1', border: '#DDD8CF', muted: '#6B6860',
    fontBody: "Manrope, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif",
    fontHeading: "Georgia, 'Times New Roman', serif" /* email-safe stand-in for Bricolage Grotesque — see the PDF's use of the real font-shape equivalent (Times-Bold) for the same reason */
  };

  /* The welcome email. Steps come from lib.js welcomeGuideContent(), the
     same list the quick-start PDF prints, so the two always agree with
     each other and with the setup wizard's real order. o: { clientName,
     onboardingLink, bookingLink, note (plain text, optional), guide
     (welcomeGuideContent result), hasActivationFile, activationFileName }. */
  function buildWelcomeEmailHtml(o) {
    var logoUrl = new URL('/assets/logo-192.png', location.href).href;
    var btn = 'display:inline-block;background:' + BRAND.gold + ';color:' + BRAND.ink + ';font-family:' + BRAND.fontBody + ';font-weight:700;font-size:14px;text-decoration:none;padding:12px 26px;border-radius:4px';
    var p = 'font-family:' + BRAND.fontBody + ';font-size:14px;color:' + BRAND.ink + ';line-height:1.6';
    var noteHtml = o.note
      ? '<tr><td style="' + p + ';padding-bottom:18px">' + o.note.split(/\n{2,}/).map(function (para) { return '<p style="margin:0 0 12px">' + esc(para).replace(/\n/g, '<br>') + '</p>'; }).join('') + '</td></tr>'
      : '';
    var fileBox = o.hasActivationFile
      ? '<tr><td style="background:' + BRAND.cream + ';border-left:3px solid ' + BRAND.gold + ';padding:14px 16px;font-family:' + BRAND.fontBody + ';font-size:13px;color:' + BRAND.ink + '"><b>Your activation file is attached</b>' + (o.activationFileName ? ' (' + esc(o.activationFileName) + ')' : '') + '. Keep this email handy, as setup asks you to upload it.</td></tr>'
      : '<tr><td style="background:' + BRAND.cream + ';border-left:3px solid ' + BRAND.gold + ';padding:14px 16px;font-family:' + BRAND.fontBody + ';font-size:13px;color:' + BRAND.ink + '"><b>Your activation file will follow in a separate email.</b> Setup asks you to upload it.</td></tr>';
    var stepsHtml = o.guide.steps.map(function (s, i) {
      return '<tr><td style="padding:14px 0;border-bottom:1px solid ' + BRAND.border + '">' +
        '<table role="presentation" cellpadding="0" cellspacing="0"><tr>' +
        '<td valign="top" style="width:34px"><div style="width:26px;height:26px;border-radius:50%;background:' + BRAND.gold + ';color:' + BRAND.ink + ';font-family:' + BRAND.fontBody + ';font-weight:800;font-size:13px;text-align:center;line-height:26px">' + (i + 1) + '</div></td>' +
        '<td valign="top">' +
        '<div style="font-family:' + BRAND.fontBody + ';font-weight:700;font-size:14px;color:' + BRAND.ink + '">' + esc(s[0]) + '</div>' +
        '<div style="font-family:' + BRAND.fontBody + ';font-size:13px;color:' + BRAND.muted + ';line-height:1.6;margin-top:3px">' + esc(s[1]) + '</div>' +
        '</td></tr></table>' +
        '</td></tr>';
    }).join('');
    return '<div style="font-family:' + BRAND.fontBody + ';color:' + BRAND.ink + ';max-width:600px;margin:0 auto">' +
      '<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;background:' + BRAND.ink + ';border-radius:6px 6px 0 0"><tr><td style="padding:24px 28px">' +
      '<img src="' + logoUrl + '" width="36" height="36" alt="" style="vertical-align:middle;border-radius:6px">' +
      '<span style="font-family:' + BRAND.fontBody + ';font-size:18px;vertical-align:middle;margin-left:10px"><span style="color:' + BRAND.cream + ';font-weight:300">COMPLIANCE</span><span style="color:' + BRAND.gold + ';font-weight:800">365</span></span>' +
      '</td></tr></table>' +
      '<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border:1px solid ' + BRAND.border + ';border-top:0;border-radius:0 0 6px 6px"><tr><td style="padding:28px">' +
      '<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%"><tr><td style="font-family:' + BRAND.fontHeading + ';font-size:22px;color:' + BRAND.ink + ';padding-bottom:12px">Welcome to Checkpoint, ' + esc(o.clientName) + '</td></tr>' +
      noteHtml +
      '<tr><td style="font-family:' + BRAND.fontBody + ';font-size:14px;color:' + BRAND.muted + ';padding-bottom:18px">Here are your next steps. ' + esc(o.guide.before) + ' A one-page quick-start guide with the same steps is attached.</td></tr>' +
      fileBox +
      '<tr><td style="height:8px"></td></tr>' +
      stepsHtml +
      '<tr><td style="' + p + ';padding-top:16px">' + esc(o.guide.after) + '</td></tr>' +
      '<tr><td style="padding:22px 0 10px;text-align:center"><a href="' + esc(o.onboardingLink) + '" style="' + btn + '">Start setup</a></td></tr>' +
      '<tr><td style="text-align:center;font-family:' + BRAND.fontBody + ';font-size:11px;color:' + BRAND.muted + ';word-break:break-all;padding-bottom:8px">or paste this link into your browser: ' + esc(o.onboardingLink) + '</td></tr>' +
      (o.bookingLink ? '<tr><td style="text-align:center;font-family:' + BRAND.fontBody + ';font-size:13px;color:' + BRAND.muted + ';padding-top:6px"><a href="' + esc(o.bookingLink) + '" style="color:' + BRAND.gold + '">Book a session</a> to go through your first results together.</td></tr>' : '') +
      '<tr><td style="border-top:1px solid ' + BRAND.border + ';padding-top:16px;margin-top:20px;font-family:' + BRAND.fontBody + ';font-size:12px;color:' + BRAND.muted + '">Any questions, just reply to this email.</td></tr>' +
      '</table></td></tr></table>' +
      '</div>';
  }

  /* ============== Quick-start guide PDF (window.PDFLib) ==============
     A real PDF attachment, not an HTML file some mail security policies
     flag or strip as a phishing-adjacent attachment type — built
     client-side with pdf-lib (vendored, see index.html's script tag
     comment) rather than a server round trip, consistent with this
     console never needing a backend beyond the client's own Graph API
     and the two purpose-built signing/provisioning Lambdas. */
  var PDF_COLORS = {
    ink: [0.043, 0.043, 0.047], gold: [0.663, 0.506, 0.180], goldDark: [0.545, 0.408, 0.125],
    cream: [0.980, 0.969, 0.945], border: [0.867, 0.847, 0.812], muted: [0.420, 0.408, 0.376],
    white: [1, 1, 1]
  };
  function pdfRgb(c) { return window.PDFLib.rgb(c[0], c[1], c[2]); }

  /* Greedy word-wrap against a font's actual measured width — pdf-lib has
     no built-in text-wrapping, unlike a browser's <textarea>/CSS. */
  function wrapPdfText(font, text, size, maxWidth) {
    var words = text.split(/\s+/).filter(Boolean);
    var lines = [], cur = '';
    words.forEach(function (w) {
      var test = cur ? cur + ' ' + w : w;
      if (cur && font.widthOfTextAtSize(test, size) > maxWidth) { lines.push(cur); cur = w; }
      else cur = test;
    });
    if (cur) lines.push(cur);
    return lines;
  }

  async function buildQuickStartGuidePdfBytes(clientName, onboardingLink, bookingLink, guide) {
    var PDFDocument = window.PDFLib.PDFDocument, StandardFonts = window.PDFLib.StandardFonts;
    var doc = await PDFDocument.create();
    doc.setTitle('Checkpoint quick-start guide — ' + clientName);
    doc.setAuthor('Compliance365');

    var body = await doc.embedFont(StandardFonts.Helvetica);
    var bodyBold = await doc.embedFont(StandardFonts.HelveticaBold);
    var heading = await doc.embedFont(StandardFonts.TimesRomanBold);

    var pageW = 595.28, pageH = 841.89; // A4 portrait, points
    var marginX = 50, contentW = pageW - marginX * 2;
    var page = doc.addPage([pageW, pageH]);

    // Header band
    var headerH = 96;
    page.drawRectangle({ x: 0, y: pageH - headerH, width: pageW, height: headerH, color: pdfRgb(PDF_COLORS.ink) });
    var logoSize = 40, logoX = marginX, logoY = pageH - headerH + (headerH - logoSize) / 2;
    try {
      var logoRes = await fetch(new URL('/assets/logo-192.png', location.href).href);
      var logoImg = await doc.embedPng(new Uint8Array(await logoRes.arrayBuffer()));
      page.drawImage(logoImg, { x: logoX, y: logoY, width: logoSize, height: logoSize });
    } catch (e) { /* logo is decorative — a failed fetch (offline, blocked) should never stop the PDF from being produced */ }
    var wmX = logoX + logoSize + 14, wmY = pageH - headerH / 2 - 7, wmSize = 18;
    page.drawText('COMPLIANCE', { x: wmX, y: wmY, size: wmSize, font: body, color: pdfRgb(PDF_COLORS.cream) });
    page.drawText('365', { x: wmX + body.widthOfTextAtSize('COMPLIANCE', wmSize), y: wmY, size: wmSize, font: bodyBold, color: pdfRgb(PDF_COLORS.gold) });

    var y = pageH - headerH - 44;
    page.drawText('Quick-start guide', { x: marginX, y: y, size: 25, font: heading, color: pdfRgb(PDF_COLORS.ink) });
    y -= 22;
    page.drawText('Prepared for ' + clientName, { x: marginX, y: y, size: 12, font: body, color: pdfRgb(PDF_COLORS.muted) });
    y -= 18;
    page.drawLine({ start: { x: marginX, y: y }, end: { x: pageW - marginX, y: y }, thickness: 1.5, color: pdfRgb(PDF_COLORS.gold) });
    y -= 26;

    // "Before you start" callout
    var beforeLines = wrapPdfText(body, guide.before, 10.5, contentW - 34);
    var beforeH = 22 + beforeLines.length * 14;
    page.drawRectangle({ x: marginX, y: y - beforeH, width: 5, height: beforeH, color: pdfRgb(PDF_COLORS.gold) });
    page.drawRectangle({ x: marginX + 5, y: y - beforeH, width: contentW - 5, height: beforeH, color: pdfRgb(PDF_COLORS.cream) });
    page.drawText('Before you start', { x: marginX + 18, y: y - 16, size: 11.5, font: bodyBold, color: pdfRgb(PDF_COLORS.ink) });
    beforeLines.forEach(function (line, i) { page.drawText(line, { x: marginX + 18, y: y - 32 - i * 14, size: 10.5, font: body, color: pdfRgb(PDF_COLORS.ink) }); });
    y -= beforeH + 30;

    // Numbered steps
    var steps = guide.steps;
    var badgeR = 11;
    steps.forEach(function (s, i) {
      var titleY = y;
      page.drawCircle({ x: marginX + badgeR, y: titleY - badgeR + 4, size: badgeR, color: pdfRgb(PDF_COLORS.gold) });
      page.drawText(String(i + 1), { x: marginX + badgeR - (i + 1 < 10 ? 3 : 6), y: titleY - badgeR - 1, size: 11, font: bodyBold, color: pdfRgb(PDF_COLORS.ink) });
      page.drawText(s[0], { x: marginX + badgeR * 2 + 12, y: titleY, size: 12.5, font: bodyBold, color: pdfRgb(PDF_COLORS.ink) });
      var descLines = wrapPdfText(body, s[1], 10.5, contentW - (badgeR * 2 + 12));
      descLines.forEach(function (line, li) {
        page.drawText(line, { x: marginX + badgeR * 2 + 12, y: titleY - 16 - li * 13.5, size: 10.5, font: body, color: pdfRgb(PDF_COLORS.muted) });
      });
      y = titleY - 16 - descLines.length * 13.5 - 16;
    });
    if (guide.after) {
      var afterLines = wrapPdfText(body, guide.after, 10.5, contentW);
      afterLines.forEach(function (line, li) { page.drawText(line, { x: marginX, y: y - li * 13.5, size: 10.5, font: body, color: pdfRgb(PDF_COLORS.ink) }); });
      y -= afterLines.length * 13.5 + 12;
    }
    y -= 6;
    // Start-here box with a real clickable link annotation
    var startH = 54;
    page.drawRectangle({ x: marginX, y: y - startH, width: contentW, height: startH, borderColor: pdfRgb(PDF_COLORS.gold), borderWidth: 1.2, color: pdfRgb(PDF_COLORS.white) });
    page.drawText('Start here', { x: marginX + 16, y: y - 20, size: 11, font: bodyBold, color: pdfRgb(PDF_COLORS.ink) });
    var linkY = y - 38, linkSize = 10.5;
    page.drawText(onboardingLink, { x: marginX + 16, y: linkY, size: linkSize, font: body, color: pdfRgb(PDF_COLORS.goldDark) });
    try {
      var linkW = body.widthOfTextAtSize(onboardingLink, linkSize);
      var linkAnnot = doc.context.obj({
        Type: 'Annot', Subtype: 'Link',
        Rect: [marginX + 16, linkY - 2, marginX + 16 + linkW, linkY + linkSize],
        Border: [0, 0, 0],
        A: { Type: 'Action', S: 'URI', URI: window.PDFLib.PDFString.of(onboardingLink) }
      });
      page.node.set(window.PDFLib.PDFName.of('Annots'), doc.context.obj([doc.context.register(linkAnnot)]));
    } catch (e) { /* the visible URL text above is still fully usable if the link annotation can't be attached */ }
    y -= startH + (bookingLink ? 22 : 10);

    if (bookingLink) {
      page.drawText('Book a session to go through your first results together: ' + bookingLink, { x: marginX, y: y, size: 10, font: body, color: pdfRgb(PDF_COLORS.muted) });
      y -= 20;
    }

    // Footer
    page.drawLine({ start: { x: marginX, y: 60 }, end: { x: pageW - marginX, y: 60 }, thickness: 0.75, color: pdfRgb(PDF_COLORS.border) });
    page.drawText('Prepared by Compliance365 for ' + clientName + ' on ' + todayStr() + '. Questions? Reply to the email this guide was attached to.', { x: marginX, y: 44, size: 8.5, font: body, color: pdfRgb(PDF_COLORS.muted) });

    return doc.save();
  }

  async function buildWelcomeAttachments(clientName, signedFileJson, outFile, guide, bookingLink) {
    var onboardingLink = new URL('../checkpoint/', location.href).href;
    var pdfBytes = await buildQuickStartGuidePdfBytes(clientName, onboardingLink, bookingLink || CONFIG.bookingLink || '', guide);
    var atts = [{
      '@odata.type': '#microsoft.graph.fileAttachment', name: 'quick-start-guide.pdf', contentType: 'application/pdf',
      contentBytes: window.CheckpointLib.bytesToBase64(pdfBytes)
    }];
    if (signedFileJson) {
      atts.push({
        '@odata.type': '#microsoft.graph.fileAttachment', name: outFile || 'activation.json', contentType: 'application/json',
        contentBytes: window.CheckpointLib.bytesToBase64(new TextEncoder().encode(signedFileJson))
      });
    }
    return atts;
  }

  /* Re-renders every view against the current in-memory PARTNER_DATA —
     called after any mutation (add/remove/sync/record/reprice) so
     every insight view always reflects the latest data, not just the
     one tab currently visible (a background tab re-rendered now costs
     nothing and never shows stale numbers when the practitioner
     switches to it). */
  function refreshInsightViews() {
    renderLoadNotice();
    renderDashboard();
    renderDeliveryBoard();
    renderAttention();
    renderPartnerClientRows();
    renderClientCosts();
    renderModuleMatrix();
    renderRevenueBoard();
    renderRenewalsRunway();
    renderClientHealthStrip();
    renderPartnerPrices();
    renderNewClientForm();
    renderErrorReports();
  }

  async function renderConsole() {
    var rowsEl = document.getElementById('partnerClientRows');
    if (!rowsEl) return;
    rowsEl.innerHTML = skeletonRows(3, 6);
    try {
      await migrateLegacyPortfolioIfNeeded();
      /* Self-heal for a whole MISSING list, not just missing columns on
         one that already exists. provisionPartnerLists() is the same
         idempotent create-if-missing pass the one-time setup gate uses —
         but that gate only ever fires once, on a console's very first
         run, before it holds any data. A console already past it never
         sees it again, so a list added to PARTNER_DEFS after that
         point (ErrorReports, provisioned well after most consoles
         already existed) was never created for them and reconcilePartner
         Columns() has nothing to reconcile columns ONTO. Re-running the
         create-if-missing pass on every load closes that gap the same
         way the column reconcile below already does for its own case. */
      try { await provisionPartnerLists(); } catch (e) { /* best-effort — a genuine failure surfaces when a later read/write to that list needs it */ }
      try { await reconcilePartnerColumns(); } catch (e) { /* best-effort — see reconcilePartnerColumns()'s own comment */ }
      PARTNER_DATA = await loadPartnerConsoleData();
    } catch (e) {
      warn(e);
      rowsEl.innerHTML = '<tr><td colspan="6" style="color:var(--fail)">Could not load console data: ' + esc(e.message || e) + '</td></tr>';
      return;
    }
    refreshInsightViews();
  }

  /* Delegated sign-in TO THE CLIENT TENANT, read-only, reading their own
     Checkpoint lists — identical logic to what used to be app.js's
     partnerFetchClientSummary(). Its own throwaway MSAL instance
     (sessionStorage cache) never touches this console's own signed-in
     session. */
  /* One client's sync, shared by the single-row button and the
     roster-wide run so the two can never drift on WHICH fields a sync
     writes — the bug that shape invites is a bulk run quietly leaving
     nextBestModule or scoreHistory stale on every client it touched.

     Never throws: a roster walk must not stop because one client's
     tenant is unreachable, and the failure is recorded on the row
     itself (syncError, shown in the roster's health dot) exactly as it
     always was. */
  async function syncOneClient(c, opts) {
    /* Demo: no tenant to sign in to. Says so rather than pretending. */
    if (DEMO) {
      await new Promise(function (r) { setTimeout(r, 120); });
      c.lastSynced = c.lastAttempted = new Date().toISOString(); c.lastSyncedBy = 'MSP account manager'; c.syncError = '';
      return { ok: true, id: c._sp, name: c.name, demo: true };
    }
    try {
      var summary = await partnerFetchClientSummary(c.tenantId, c.sitePath, opts || {});
      c.name = summary.name || c.name;
      c.modules = summary.modules; c.lastSynced = c.lastAttempted = new Date().toISOString(); c.lastSyncedBy = summary.signedInAs;
      c.onboarded = summary.onboarded; c.score = summary.score; c.lastScanDate = summary.scanDate || '';
      c.readinessByFw = summary.readinessByFw; c.appVersion = summary.appVersion; c.driftAlerts = summary.driftAlerts;
      if (summary.progress) {
        c.progress = partnerSafeProgress(summary.progress);
        c.progressHistory = window.CheckpointLib.mergeProgressHistory(c.progressHistory, summary.progress, window.CheckpointLib.todayStr()).history;
      }
      c.syncError = '';
      /* Next-best-module and readiness trend are both computed HERE,
         from this same sync's own fetched data, then persisted as
         plain summary fields — never recomputed from stale data
         later, and never touching the full framework/control
         registry this bundle deliberately doesn't carry (see
         computeNextBestModule()'s own comment in lib.js). */
      var nextBest = window.CheckpointLib.computeNextBestModule(summary.controlRows, summary.modules);
      c.nextBestModule = nextBest ? nextBest.moduleId : '';
      c.nextBestModulePct = nextBest ? nextBest.pct : null;
      var history = (c.scoreHistory || []).slice();
      history.push({ date: window.CheckpointLib.todayStr(), score: summary.score });
      c.scoreHistory = history.slice(-3);
      await updatePartnerClient(c);
      audit('Partner client synced', 'PartnerClient', c._sp, '', (summary.name || c.name) + ' — score ' + summary.score + ', synced by ' + summary.signedInAs);
      return { ok: true, id: c._sp, name: c.name };
    } catch (e) {
      /* MSAL reports a browser-suppressed popup with its own error
         codes rather than a thrown DOM error; the roster runner needs
         to tell that apart from a real failure. */
      var code = (e && e.errorCode) || '';
      var blocked = code === 'popup_window_error' || code === 'empty_window_error';
      /* A blocked popup never reached the client's tenant, so nothing
         about the CLIENT has been learned and nothing should be
         written to their row, not even an attempt time: that would send
         the one client we most want to retry to the back of the
         stalest-first queue on resume. */
      if (blocked) return { ok: false, id: c._sp, name: c.name, error: 'Browser blocked the sign-in window', popupBlocked: true };
      var wasFailingBeforeAttemptTimes = !!c.syncError && !c.lastAttempted;
      c.syncError = code === 'user_cancelled' ? 'Sign-in cancelled'
        : String(e && e.message ? e.message : e); /* callers add their own "Sync failed" / "Sync error" label */
      /* Only the ATTEMPT is stamped. "Last synced" stays at the last
         time a sync actually worked, so a failing client reads as
         stale, never as fresh. A row that was already failing under the
         old behaviour holds a failed attempt in lastSynced; clear it
         rather than keep passing it off as a success. */
      if (wasFailingBeforeAttemptTimes) c.lastSynced = '';
      c.lastAttempted = new Date().toISOString();
      try { await updatePartnerClient(c); } catch (e2) { warn(e2); }
      audit('Partner client sync failed', 'PartnerClient', c._sp, '', c.syncError);
      return { ok: false, id: c._sp, name: c.name, error: c.syncError, popupBlocked: blocked };
    }
  }

  /* Progress for a roster-wide run. Its own state rather than a
     re-render of the roster, because the roster rows are rewritten
     after every client and a progress line living inside them would
     be destroyed mid-run. */
  var SYNC_ALL = { running: false, cancelled: false, done: 0, total: 0, skipped: 0, results: [], blockedOn: null, current: '', summary: null };

  function renderSyncAllBar() {
    var el = document.getElementById('partnerSyncAllBar');
    var btn = document.getElementById('partnerSyncAllBtn');
    if (btn) btn.textContent = SYNC_ALL.running ? 'Stop syncing' : 'Sync all';
    if (!el) return;
    if (SYNC_ALL.running) {
      el.hidden = false;
      el.innerHTML = '<b>Syncing ' + (SYNC_ALL.done + 1) + ' of ' + SYNC_ALL.total + '</b>' +
        (SYNC_ALL.current ? ' — ' + esc(SYNC_ALL.current) : '') +
        '<div class="src">Each client that needs a fresh sign-in opens its own window. Stop at any time — everything synced so far is saved.</div>';
      return;
    }
    if (SYNC_ALL.blockedOn) {
      /* The browser refused a popup outside a user gesture. One more
         click is a gesture, so the run can pick up exactly where it
         stopped — and because the clients already done are recorded,
         resuming re-queues only what is left (stalest first, as
         before). */
      el.hidden = false;
      el.innerHTML = '<b>Your browser blocked the sign-in window for ' + esc(SYNC_ALL.blockedOn) + '.</b>' +
        '<div class="src">Browsers only allow a sign-in window to open from a click. ' +
        SYNC_ALL.done + ' of ' + SYNC_ALL.total + ' synced so far — continue to carry on from here, or allow pop-ups for this site to run the rest in one go.</div>' +
        '<button class="btn sm" data-action="OwnerApp.partnerSyncAll" style="margin-top:8px">Continue</button>';
      return;
    }
    if (SYNC_ALL.summary) {
      el.hidden = false;
      el.innerHTML = '<b>' + esc(SYNC_ALL.summary.message) + '</b>' +
        (SYNC_ALL.summary.failed ? '<div class="src">Failed clients keep their reason in the Last sync / health column.</div>' : '');
      return;
    }
    el.hidden = true;
    el.innerHTML = '';
  }

  async function partnerFetchClientSummary(tenantId, sitePath, opts) {
    opts = opts || {};
    if (!CONFIG.clientId) throw new Error('No app registration configured');
    var msalApp = new msal.PublicClientApplication({
      auth: { clientId: CONFIG.clientId, authority: 'https://login.microsoftonline.com/' + tenantId, redirectUri: location.origin + location.pathname },
      cache: { cacheLocation: 'sessionStorage' }
    });
    await msalApp.initialize();
    /* Only scopes the client's admin has already consented to (the
       Checkpoint app's own list — config.js scopesReadOnly/
       scopesProvision). Sites.Read.All is not on that list, so asking
       for it sent every sync to a "Need admin approval" screen in a
       client tenant. What the token can actually do is still limited
       by the signed-in account's own SharePoint access — give the
       partner's guest account Visitor (read) on the Checkpoint site. */
    var SYNC_SCOPES = ['User.Read'].concat(CONFIG.scopesProvision || ['Sites.Manage.All']);
    var res = null;
    /* Accounts already signed in before this sync (the partner's own).
       Only an account this sync added is cleared at the end. */
    var accountsBefore = {};
    try { (msalApp.getAllAccounts() || []).forEach(function (a) { accountsBefore[a.homeAccountId] = true; }); } catch (e) { /* none */ }

    /* Try a cached token before opening a popup. This is what makes
       "Sync all" viable rather than just automated: a browser only
       reliably allows a popup inside the user gesture that triggered
       it, so the SECOND popup in a loop is routinely blocked. Every
       client we can satisfy silently is one that never needs a gesture
       at all, and re-running a roster sync in the same browser session
       becomes largely silent.

       Deliberately not attempted for a single-row Sync (silentFirst is
       only passed by the bulk runner): clicking Sync on one client is
       often exactly how a partner switches which account they are
       using for that tenant, and silently reusing yesterday's token
       would quietly ignore them. The bulk run has no such intent
       behind it — it just wants the roster current. */
    if (opts.silentFirst) {
      var cached = [];
      try { cached = msalApp.getAllAccounts() || []; } catch (e) { cached = []; }
      for (var ai = 0; ai < cached.length && !res; ai++) {
        try {
          res = await msalApp.acquireTokenSilent({ scopes: SYNC_SCOPES, account: cached[ai] });
        } catch (e) {
          /* Wrong tenant for this authority, expired refresh token,
             consent revoked — all mean "this account can't answer for
             this client", never a reason to abandon the sync. Fall
             through to the next cached account, then to the popup. */
          res = null;
        }
      }
    }

    /* prompt:'select_account' only on the interactive path, and kept
       there: a tenant we have no usable token for is one where the
       partner genuinely has to say which account to use. */
    if (!res) res = await msalApp.loginPopup({ scopes: SYNC_SCOPES, prompt: 'select_account' });
    var token = res.accessToken;
    var signedInAs = (res.account && (res.account.username || res.account.name)) || 'Unknown';

    async function g(path) {
      var r = await fetch('https://graph.microsoft.com/v1.0' + path, { headers: { Authorization: 'Bearer ' + token } });
      if (!r.ok) { var e = new Error('Graph ' + r.status); e.status = r.status; throw e; }
      return r.json();
    }

    var out = { name: '', onboarded: false, modules: [], score: null, scanDate: null, readinessByFw: {}, driftAlerts: 0, appVersion: '', signedInAs: signedInAs, controlRows: [], progress: null };
    try { var org = await g('/organization?$select=displayName'); out.name = (org.value && org.value[0] && org.value[0].displayName) || tenantId; } catch (e) { /* keep tenantId as the display name */ }

    /* The client's Checkpoint lists live wherever their onboarding
       wizard put them — the tenant root site by default, or the
       server-relative path recorded on the roster row (SitePath).
       Resolving root-then-host mirrors store.js's own resolveSiteId()
       so both apps agree on what a path like '/sites/compliance'
       means.

       Deliberately OUTSIDE any try/catch here, unlike the per-list reads
       below: the tenant root site always resolves for a real tenant, so
       a failure at this step is never "this client hasn't onboarded
       yet" (that case just means siteLists below won't contain any
       "Checkpoint ..." list — no exception at all). It can only mean a
       wrong/stale SitePath on our OWN roster row, a permissions problem,
       or a typo'd tenant — every one of those is a real fault the
       partner needs to see and fix, not something that should read
       identically to "client hasn't started" in the roster. Letting it
       throw here hands it to partnerSyncClient's own catch, which
       already surfaces "Sync failed: <message>" and records syncError —
       exactly the right place for this, not silence. */
    var site;
    var path = window.CheckpointLib.normaliseSitePath(sitePath) || '';
    /* Plain-language reasons for the failures a partner can act on —
       a bare "Graph 403" gave no hint that the fix is SharePoint access
       on the client's side. */
    function syncStepError(e, what) {
      var st = e && e.status;
      var where = path ? 'the SharePoint site ' + path : 'the client\'s root SharePoint site';
      if (st === 401 || st === 403) return new Error('Your account (' + signedInAs + ') can\'t open ' + where + ' (' + what + ', HTTP ' + st + '). Ask the client to give this account at least Visitor (read) access to that site, then Sync again.');
      if (st === 404) return new Error(where.charAt(0).toUpperCase() + where.slice(1) + ' was not found in this tenant. Check the SharePoint site on the client\'s roster row (Details, then Edit).');
      return e;
    }
    if (!path || path === 'root') {
      try { site = await g('/sites/root?$select=id'); } catch (e) { throw syncStepError(e, 'reading the site'); }
    } else {
      /* The hostname, for a /sites/... path. Reading the root site is the
         usual way, but a guest account (how a partner signs in to a
         client tenant) is normally not allowed to open the root site, so
         fall back to the tenant's initial domain: contoso.onmicrosoft.com
         -> contoso.sharepoint.com. */
      var host = '';
      try {
        var rootSite = await g('/sites/root?$select=webUrl');
        host = String(rootSite.webUrl || '').replace(/^https:\/\//, '').split('/')[0];
      } catch (e) { host = ''; }
      if (!host) {
        try {
          var orgDomains = await g('/organization?$select=verifiedDomains');
          host = window.CheckpointLib.sharePointHostFromDomains((orgDomains.value && orgDomains.value[0] && orgDomains.value[0].verifiedDomains) || []);
        } catch (e) { host = ''; }
      }
      if (!host) throw new Error('Could not work out the client\'s SharePoint address to open ' + path + '. Your account may not have access to their tenant\'s directory.');
      try { site = await g('/sites/' + host + ':' + path + '?$select=id'); } catch (e) { throw syncStepError(e, 'opening the site'); }
    }
    var siteLists;
    try { siteLists = (await g('/sites/' + site.id + '/lists?$select=id,displayName&$top=200')).value || []; }
    catch (e) { throw syncStepError(e, 'reading its lists'); }
    function findList(suffix) { return siteLists.find(function (l) { return l.displayName === CONFIG.listPrefix + ' ' + suffix; }); }
    var ctlList = findList('Controls'), entList = findList('Entitlements'), scanList = findList('Scans'), setList = findList('Settings'), alertList = findList('Alerts');

    /* Each list's item read stays in its OWN try/catch, though: once the
       site itself is confirmed reachable, a single list failing (renamed,
       a permissions quirk on just that list, a transient Graph error)
       should degrade that one section, never wipe out everything else
       already fetched or flip onboarded back to false. */
    if (ctlList) {
      out.onboarded = true;
      try {
        var ctlItems = (await g('/sites/' + site.id + '/lists/' + ctlList.id + '/items?$expand=fields&$top=400')).value || [];
        var byFw = {};
        ctlItems.forEach(function (i) {
          var f = i.fields, fw = f.Framework || 'iso27001';
          if (!f.Applicable) return;
          (byFw[fw] = byFw[fw] || []).push(f.Status === 'Implemented');
        });
        Object.keys(byFw).forEach(function (fw) {
          var arr = byFw[fw];
          out.readinessByFw[fw] = arr.length ? Math.round(arr.filter(Boolean).length / arr.length * 100) : 0;
        });
        /* Just enough per-control data for lib.js's computeNextBestModule()
           — applicable/status/mapsTo, never the control text/registry
           itself (this bundle never loads that at all — see owner.js's
           file-level comment). */
        out.controlRows = ctlItems.map(function (i) {
          return { applicable: !!i.fields.Applicable, status: i.fields.Status || '', mapsTo: i.fields.MapsTo || '' };
        });
      } catch (e) { /* Controls list exists but the read failed partway — onboarded stays true, readiness/controlRows stay at their defaults */ }
    }
    if (entList) {
      try {
        var entItems = (await g('/sites/' + site.id + '/lists/' + entList.id + '/items?$expand=fields&$top=200')).value || [];
        out.modules = entItems.filter(function (i) { return i.fields.Enabled; }).map(function (i) { return i.fields.FrameworkId; }).filter(Boolean);
      } catch (e) { /* best-effort — modules stays [] */ }
    }
    if (scanList) {
      try {
        var scanItems = (await g('/sites/' + site.id + '/lists/' + scanList.id + '/items?$expand=fields&$top=200')).value || [];
        scanItems.sort(function (a, b) { return (a.fields.ScanDate || '').localeCompare(b.fields.ScanDate || ''); });
        var last = scanItems[scanItems.length - 1];
        if (last) { out.score = last.fields.Score || 0; out.scanDate = last.fields.ScanDate || null; }
      } catch (e) { /* best-effort — score/scanDate stay null */ }
    }
    if (setList) {
      try {
        var setItems = (await g('/sites/' + site.id + '/lists/' + setList.id + '/items?$expand=fields&$top=200')).value || [];
        var verRow = setItems.find(function (i) { return i.fields.SettingKey === 'lastSeenVersion'; });
        out.appVersion = (verRow && verRow.fields.SettingValue) || '';
        var progRow = setItems.find(function (i) { return i.fields.SettingKey === 'progressSnapshot'; });
        out.progress = window.CheckpointLib.parseProgressSnapshot(progRow && progRow.fields.SettingValue);
      } catch (e) { /* best-effort — appVersion stays '' */ }
    }
    if (alertList) {
      try {
        var alertItems = (await g('/sites/' + site.id + '/lists/' + alertList.id + '/items?$expand=fields&$top=200')).value || [];
        out.driftAlerts = alertItems.filter(function (i) { return !i.fields.Acknowledged; }).length;
      } catch (e) { /* best-effort — driftAlerts stays 0 */ }
    }

    /* The cache is deliberately not cleared here. This instance shares its cache with
       the console's own sign-in (same app, same sessionStorage), so
       clearing it also threw away the partner's own tokens. Saving the
       synced row then needed a fresh token, MSAL tried a hidden iframe,
       the page's CSP blocked it, and Sync stuck on "Syncing…". The
       tokens stay for this browser tab only, and let "Sync all" reuse
       them silently. An account signed in only for this sync (not the
       partner's own) is still removed, so the console never picks it
       up as its own sign-in on the next page load. */
    if (res.account && !accountsBefore[res.account.homeAccountId]) {
      try { await msalApp.clearCache({ account: res.account }); } catch (e) { /* best-effort teardown only */ }
    }
    return out;
  }

  /* Foot of every page: the console's version and what changed. */
  function renderConsoleFoot() {
    var el = document.getElementById('consoleFoot');
    if (!el) return;
    var app = String(window.CHECKPOINT_VERSION || ''); /* the build fills this in; never show the raw placeholder */
    if (/^_/.test(app)) app = '';
    el.innerHTML = '<details><summary>' + (isMsp() ? 'MSP' : 'Owner') + ' console version ' + esc(CONSOLE_VERSION) + (app ? ' · Checkpoint app ' + esc(app) : '') + ' · what changed</summary><ul>' +
      CONSOLE_CHANGELOG.map(function (c) { return '<li><b>' + esc(c.v) + '</b> (' + esc(fmtDateY(c.d)) + '): ' + esc(c.t) + '</li>'; }).join('') + '</ul></details>';
  }
  /* ================= bootstrap ================= */
  /* Shows or hides what only Compliance365's own console has. Elements
     marked data-full-only in index.html are hidden by CSS in MSP mode. */
  function applyMode() {
    document.body.classList.toggle('msp-mode', isMsp());
    document.body.classList.toggle('demo-mode', DEMO);
    var label = document.getElementById('ownerProdLabel');
    if (label) label.textContent = isMsp() ? 'MSP Console' : 'Owner Console';
    var badge = document.getElementById('demoBadge');
    if (badge) badge.hidden = !DEMO;
    renderConsoleFoot();
    document.title = (isMsp() ? 'Checkpoint MSP Console' : 'Checkpoint Owner Console') + (DEMO ? ' (sample data)' : '') + ' — Compliance365';
    /* A tab hidden in this mode must not stay selected. */
    var on = document.querySelector('.owner-tab.on');
    if (on && on.hasAttribute('data-full-only') && isMsp()) OwnerApp.go('dashboard');
  }

  /* Demo: every Graph call is answered here, so nothing can reach a
     tenant. Writes succeed in memory only (an edit shows until the page
     is reloaded); reads fail, which nothing in demo mode makes. */
  function installDemoGraph() {
    var n = 0;
    var stub = async function (path, opts) {
      var m = opts && opts.method ? String(opts.method).toUpperCase() : 'GET';
      if (m !== 'GET') return { id: 'demo-new-' + (++n) };
      throw new Error('Sample data: nothing is read from Microsoft 365 in the demo');
    };
    window.Graph.g = stub;
    window.Graph.gAll = function () { return stub('', {}); };
    window.Graph.getAccount = function () { return { name: 'MSP account manager', username: 'demo' }; };
  }
  /* The sample portfolio, showing the Checkpoint version clients really run
     (the shared builder still says 1.198.0, which made the demo look years
     old). Kept here so the client app's code and version are untouched. */
  var DEMO_CLIENT_APP_VERSION = '1.281.1';
  function demoPortfolio() {
    var d = window.CheckpointLib.buildMspDemoPortfolio(todayStr());
    (d.clients || []).forEach(function (c) { if (c.appVersion) c.appVersion = DEMO_CLIENT_APP_VERSION; });
    (d.health || []).forEach(function (h) { if (h.appVersion) h.appVersion = DEMO_CLIENT_APP_VERSION; });
    return d;
  }
  function startDemo() {
    installDemoGraph();
    MODE = 'msp';
    ENTITLEMENT_STATE = { status: 'valid', type: 'msp', frameworks: ['iso27001'], tenantId: 'Sample MSP (demo)', issuedAt: todayStr(), expiry: addDaysLocal(todayStr(), 365) };
    PARTNER_DATA = demoPortfolio();
    applyMode();
    renderLicensePanel();
    showScreen('appShell');
    refreshInsightViews();
  }
  function addDaysLocal(d, n) { return window.CheckpointLib.addDaysToDateStr(d, n); }

  function showScreen(id) {
    /* The gate screens are centred flex columns per their CSS
       (.gate{display:flex;flex-direction:column;...}); appShell is a
       plain stacked block layout (header, tabs, section content) and
       must never get display:flex — that turns its direct children
       into side-by-side flex columns instead of a stacked page. */
    ['gate', 'activationGate', 'provisionGate', 'appShell'].forEach(function (s) {
      var el = document.getElementById(s);
      if (el) el.style.display = s !== id ? 'none' : (s === 'appShell' ? 'block' : 'flex');
    });
  }

  function simulatedDevBypass() {
    return window.CheckpointLib.isDevBypassActive(window.CHECKPOINT_DEV_BYPASS, location.hostname);
  }

  async function afterSignIn() {
    busy(true);
    var tenantInfo = await Graph.tenantInfo();
    var acceptIds = tenantIdsFor(tenantInfo);

    _clientSiteIdForPanel = await resolveClientSite().catch(function () { return null; });
    _clientSettingsCacheForPanel = _clientSiteIdForPanel ? await readClientSettingsEntitlementFile(_clientSiteIdForPanel) : null;
    var tenantRaw = _clientSettingsCacheForPanel && _clientSettingsCacheForPanel.raw;

    var resolved = await resolveBestActivation(acceptIds, tenantRaw);
    var verified = !!(resolved.winner && window.CheckpointLib.ownerConsoleMode(resolved.winner.evalResult.type));

    /* Local-dev-only preview (never in a real build — see devflag.js) —
       lets a developer see this console's UI on a real test tenant
       without a genuine signed partner file lying around. */
    if (!verified && simulatedDevBypass()) {
      ENTITLEMENT_STATE = { status: 'valid', type: 'partner', frameworks: [], tenantId: (tenantInfo && tenantInfo.id) || 'dev', issuedAt: window.CheckpointLib.todayStr(), expiry: '2099-01-01' };
      verified = true;
    } else if (resolved.winner) {
      ENTITLEMENT_STATE = resolved.winner.evalResult;
      await mirrorActivationStores(resolved, _clientSiteIdForPanel, _clientSettingsCacheForPanel);
    } else {
      ENTITLEMENT_STATE = null;
    }

    renderLicensePanel();
    busy(false);

    if (!verified) { showScreen('activationGate'); return; }
    MODE = window.CheckpointLib.ownerConsoleMode(ENTITLEMENT_STATE && ENTITLEMENT_STATE.type) || 'full';
    applyMode();

    busy(true);
    var found = await findExistingPartnerLists().catch(function () { return {}; });
    /* Only the core lists gate the console. Lists added later
       (ErrorReports, Health) are created automatically on load by
       renderConsole(), so a console provisioned before they existed
       goes straight in rather than back to the one-time setup screen. */
    var allProvisioned = Object.keys(PARTNER_DEFS).filter(function (k) { return LATE_PARTNER_LISTS.indexOf(k) === -1; }).every(function (k) { return found[k]; });
    busy(false);
    if (!allProvisioned) { showScreen('provisionGate'); return; }

    showScreen('appShell');
    await renderConsole();
  }

  window.OwnerApp = {
    signIn: async function () {
      try { busy(true); await Graph.signIn(); }
      catch (e) { busy(false); if (e.errorCode !== 'user_cancelled') toast('<b>Sign-in failed:</b> ' + esc(e.message || e)); }
    },

    backToClientConsole: function () { location.href = '../checkpoint/'; },

    /* Tab switching between the four insight views + roster + prices —
       same .view/.on toggle convention as the client app's own
       App.go(), just flat tabs instead of a sidebar (this console has
       one screen's worth of navigation, not dozens of views). */
    setDeliveryFilter: function (v) { _deliveryFilter = v || 'all'; renderDeliveryBoard(); },
    setDeliverySort: function (v) { _deliverySort = v || 'attention'; renderDeliveryBoard(); },
    /* A plain-English progress note for the client contact, to review,
       copy and send from the partner's own mailbox. Never sent from here. */
    /* The month's portfolio report in a new tab, ready to print. */
    partnerMonthlyReport: function () {
      var rows = deliveryRows();
      if (!rows.length) { toast('No active clients to report on yet.'); return; }
      var w = window.open('', '_blank');
      if (!w) { toast('Allow pop-ups for this site to open the report.'); return; }
      w.opener = null;
      w.document.open(); w.document.write(portfolioReportHtml(rows, todayStr())); w.document.close();
    },
    partnerStatusNote: async function (id) {
      var c = (PARTNER_DATA.clients || []).find(function (x) { return x._sp === id; });
      if (!c) return;
      var note = window.CheckpointLib.clientStatusNote(c, todayStr());
      var v = await showModal({
        title: 'Status note for ' + c.name,
        message: 'Review and edit, then copy it into an email' + (c.contactEmail ? ' to ' + c.contactEmail : '') + '. Nothing is sent from here.',
        fields: [{ id: 'note', label: 'Note', type: 'textarea', value: note }],
        confirmText: 'Copy'
      });
      if (!v) return;
      if (!navigator.clipboard) { toast('Select the text and copy it manually.'); return; }
      navigator.clipboard.writeText(v.note).then(function () { toast('Status note copied.'); }, function () { toast('Copy failed: select the text and copy it manually.'); });
    },
    go: function (id) {
      document.querySelectorAll('.owner-tab').forEach(function (t) {
        var on = t.dataset.ov === id;
        t.classList.toggle('on', on);
        if (on) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
      });
      document.querySelectorAll('#appShell .view').forEach(function (v) { v.classList.toggle('on', v.id === 'ov-' + id); });
    },

    /* The one-click provisioning action (task point 2) — only ever
       reachable once afterSignIn() has already confirmed a verified
       'partner' activation, per showScreen('provisionGate') above. */
    provisionLists: async function () {
      var msgEl = document.getElementById('provisionMsg');
      busy(true);
      try {
        await provisionPartnerLists(function (m) { if (msgEl) msgEl.textContent = m; });
        audit('Owner console provisioned', 'PartnerConsole', '', '', 'PartnerClients/PartnerEntitlements/PartnerPrices/AuditLog created');
        showScreen('appShell');
        await renderConsole();
      } catch (e) {
        warn(e);
        if (msgEl) msgEl.innerHTML = 'Something went wrong: ' + esc(e.message || e) + '.<br><button class="btn ghost sm" data-action="OwnerApp.provisionLists" style="margin-top:14px">Try again</button>';
      }
      busy(false);
    },

    applyActivationFile: async function () {
      var fileInput = document.getElementById('actFileInput');
      var textInput = document.getElementById('actPasteInput');
      var statusEl = document.getElementById('actStatus');
      var file = fileInput && fileInput.files && fileInput.files[0];
      var rawText;
      if (file) { rawText = await file.text(); }
      else if (textInput && textInput.value.trim()) { rawText = textInput.value.trim(); }
      else { toast('Choose a file or paste the activation JSON first.'); return; }

      busy(true);
      var tenantInfo = await Graph.tenantInfo();
      var acceptIds = tenantIdsFor(tenantInfo);
      var result = await verifyActivationRaw(rawText, acceptIds);
      if (!result.ok) {
        busy(false);
        if (statusEl) statusEl.innerHTML = '<span style="color:var(--fail)">Activation rejected: ' + esc(result.reason) + '</span>';
        return;
      }
      if (result.evalResult.type !== 'partner') {
        busy(false);
        if (statusEl) statusEl.innerHTML = '<span style="color:var(--fail)">This activation verifies, but its type is "' + esc(result.evalResult.type) + '", not "partner" — it cannot unlock the owner console.</span>';
        return;
      }
      /* Durable local persistence FIRST, before any network write —
         same ordering, same reasoning, as app.js's own fix. */
      if (writeLocalActivation(result.raw)) clearPersistenceFailure('local');
      else reportPersistenceFailure('local', 'This browser\'s storage could not be written (private browsing, or storage is full).');
      ENTITLEMENT_STATE = result.evalResult;
      audit('Activation applied', 'Activation', 'file', '', result.evalResult.status + ' until ' + result.evalResult.expiry);
      if (statusEl) statusEl.innerHTML = '<span style="color:var(--pass)">Verified.</span>';
      renderLicensePanel();
      toast('Activation verified — loading the owner console…');
      busy(false);
      await afterSignIn();
    },

    removeLocalLicense: DEMO ? function () { toast('The sample console has no licence to remove.'); } : function () {
      removeLocalActivation();
      clearPersistenceFailure('local');
      audit('Activation removed', 'Activation', 'file', ENTITLEMENT_STATE ? ENTITLEMENT_STATE.expiry : '', 'Removed from this browser\'s local storage only.');
      toast('Licence removed from this browser. The tenant\'s own copy (if any) is unaffected.');
      renderLicensePanel();
    },

    partnerRefresh: async function () {
      if (DEMO) { PARTNER_DATA = demoPortfolio(); refreshInsightViews(); toast('Sample data reloaded'); return; }
      PARTNER_DATA = null; await renderConsole();
    },

    partnerPromptAddClient: async function () {
      var v = await showModal({
        title: 'Add client',
        fields: [
          { id: 'name', label: 'Client name', placeholder: 'e.g. Meridian Health SaaS' },
          { id: 'tenantId', label: 'Their tenant ID or a verified domain', placeholder: 'e.g. contoso.onmicrosoft.com' },
          { id: 'contactName', label: 'Contact name (optional)' },
          { id: 'contactEmail', label: 'Contact email (optional)', type: 'email' }
        ],
        confirmText: 'Add',
        validate: function (v) {
          if (!v.name) return 'Enter a client name.';
          if (!v.tenantId) return 'Enter their tenant ID or a verified domain.';
          if (v.contactEmail && !isValidEmail(v.contactEmail)) return 'Enter a valid contact email, or leave it blank.';
          return null;
        }
      });
      if (!v) return;
      var c = { name: v.name, tenantId: v.tenantId, status: 'Prospect', contactName: v.contactName || '', contactEmail: v.contactEmail || '', notes: '', modules: [], lastSynced: '', lastSyncedBy: '', onboarded: false, score: null, lastScanDate: '', readinessByFw: {}, appVersion: '', driftAlerts: 0, syncError: '' };
      try { await addPartnerClient(c); } catch (e) { warn(e); toast('Could not add client: ' + esc(e.message || e)); return; }
      PARTNER_DATA.clients.push(c);
      audit('Partner client added', 'PartnerClient', c._sp, '', c.name + ' (' + c.tenantId + ')');
      toast('<b>' + esc(c.name) + '</b> added');
      refreshInsightViews();
    },

    partnerRemoveClient: async function (id) {
      var c = (PARTNER_DATA.clients || []).find(function (x) { return x._sp === id; });
      if (!c) return;
      var ok = await showModal({ title: 'Remove client?', message: 'Remove ' + c.name + ' from the owner console? This only removes the roster row and cached snapshot in OUR tenant — nothing in their tenant is affected.', confirmText: 'Remove' });
      if (!ok) return;
      try { await deletePartnerClient(c); } catch (e) { warn(e); toast('Could not remove client: ' + esc(e.message || e)); return; }
      PARTNER_DATA.clients = PARTNER_DATA.clients.filter(function (x) { return x._sp !== id; });
      audit('Partner client removed', 'PartnerClient', id, c.name, '');
      toast('Removed');
      refreshInsightViews();
    },

    partnerSetClientStatus: async function (id, status) {
      var c = (PARTNER_DATA.clients || []).find(function (x) { return x._sp === id; });
      if (!c) return;
      var before = c.status;
      c.status = status;
      try { await updatePartnerClient(c); } catch (e) { warn(e); c.status = before; toast('Could not save status'); renderPartnerClientRows(); return; }
      audit('Partner client status changed', 'PartnerClient', id, before, status);
    },

    /* Cuts a client's Checkpoint access off immediately — independent of
       whatever activation file is currently sitting, perfectly valid,
       in their tenant. The client's own app checks this flag against
       the provisioning Lambda on every live-tenant load
       (checkAccessRevoked() in app.js) and shows a distinct "access
       revoked" screen instead of the app when set, regardless of
       signature/expiry. This is a real access control, not a roster
       label like PartnerEntitlements' ManualStatus — so it asks for a
       reason (shown back to you on the client drawer, not to the
       client) and takes effect the next time their app loads, not
       instantly mid-session for anyone already using it. */
    partnerRevokeAccess: async function (id) {
      var c = (PARTNER_DATA.clients || []).find(function (x) { return x._sp === id; });
      if (!c) return;
      var v = await showModal({
        title: 'Revoke access — ' + (c.name || c.tenantId),
        message: 'This cuts off Checkpoint access for this tenant the next time anyone there loads the app — regardless of any activation file already applied. It does not affect their Paddle subscription (cancel that separately if relevant) or delete any of their data.',
        confirmText: 'Revoke access',
        fields: [{ id: 'reason', label: 'Reason (for your own records — not shown to the client)', type: 'textarea' }],
        validate: function (vals) { return vals.reason ? null : 'A reason is required.'; }
      });
      if (!v) return;
      var before = { blocked: c.blocked, blockedAt: c.blockedAt, blockedReason: c.blockedReason };
      c.blocked = true; c.blockedAt = new Date().toISOString(); c.blockedReason = v.reason;
      try { await updatePartnerClient(c); }
      catch (e) { warn(e); Object.assign(c, before); toast('Could not revoke access'); return; }
      audit('Client access revoked', 'PartnerClient', id, '', v.reason);
      closeDrawerUi();
      toast('Access revoked for <b>' + esc(c.name || c.tenantId) + '</b>');
      refreshInsightViews();
    },

    partnerRestoreAccess: async function (id) {
      var c = (PARTNER_DATA.clients || []).find(function (x) { return x._sp === id; });
      if (!c) return;
      var ok = await showModal({
        title: 'Restore access — ' + (c.name || c.tenantId),
        message: 'This tenant will regain Checkpoint access the next time anyone there loads the app, using whatever activation file already applies to them.',
        confirmText: 'Restore access'
      });
      if (!ok) return;
      var before = { blocked: c.blocked, blockedAt: c.blockedAt, blockedReason: c.blockedReason };
      c.blocked = false; c.blockedAt = ''; c.blockedReason = '';
      try { await updatePartnerClient(c); }
      catch (e) { warn(e); Object.assign(c, before); toast('Could not restore access'); return; }
      audit('Client access restored', 'PartnerClient', id, before.blockedReason || '', '');
      closeDrawerUi();
      toast('Access restored for <b>' + esc(c.name || c.tenantId) + '</b>');
      refreshInsightViews();
    },

    partnerEditClient: async function (id) {
      var c = (PARTNER_DATA.clients || []).find(function (x) { return x._sp === id; });
      if (!c) return;
      var v = await showModal({
        title: 'Edit client',
        message: 'Contact details and licensing scope — headcount, locations and anything else relevant to what you\'re licensing/billing this client for.',
        fields: [
          { id: 'contactName', label: 'Contact name', value: c.contactName },
          { id: 'contactEmail', label: 'Contact email', value: c.contactEmail, type: 'email' },
          { id: 'sitePath', label: 'SharePoint site (e.g. /sites/compliance, or paste the site\'s address; blank = root site)', value: c.sitePath, placeholder: '/sites/compliance' },
          { id: 'headcount', label: 'Headcount (people in scope)', value: c.headcount != null ? c.headcount : '', type: 'number' },
          { id: 'locations', label: 'Locations (sites/offices in scope)', value: c.locations != null ? c.locations : '', type: 'number' },
          { id: 'scopeNotes', label: 'Scope notes (cloud/on-prem, subsidiaries, systems in scope, etc.)', value: c.scopeNotes, type: 'textarea' },
          { id: 'notes', label: 'Notes', value: c.notes, type: 'textarea' }
        ],
        confirmText: 'Save',
        validate: function (v) {
          if (v.contactEmail && !isValidEmail(v.contactEmail)) return 'Enter a valid contact email, or leave it blank.';
          if (window.CheckpointLib.normaliseSitePath(v.sitePath) === null) return 'Enter the site as /sites/name, paste its SharePoint address, or leave blank for the root site.';
          if (v.headcount && (isNaN(Number(v.headcount)) || Number(v.headcount) < 0)) return 'Headcount must be a non-negative number, or left blank.';
          if (v.locations && (isNaN(Number(v.locations)) || Number(v.locations) < 0)) return 'Locations must be a non-negative number, or left blank.';
          return null;
        }
      });
      if (!v) return;
      c.contactName = v.contactName; c.contactEmail = v.contactEmail; c.notes = v.notes;
      /* Accepts a pasted URL or stray punctuation — a trailing full stop
         once made Sync look for a site that doesn't exist. */
      c.sitePath = window.CheckpointLib.normaliseSitePath(v.sitePath) || '';
      c.headcount = v.headcount ? Number(v.headcount) : null;
      c.locations = v.locations ? Number(v.locations) : null;
      c.scopeNotes = v.scopeNotes;
      try { await updatePartnerClient(c); } catch (e) { warn(e); toast('Could not save'); return; }
      audit('Partner client details edited', 'PartnerClient', id, '', c.contactName);
      closeDrawerUi();
      toast('Saved');
      refreshInsightViews();
    },

    partnerPromptAddEntitlement: async function () {
      var v = await showModal({
        title: 'Record an entitlement',
        message: 'Use this only if an activation was issued without --record, or automatic recording failed — the CLI prints this same row as JSON for exactly this situation (see tools/ISSUANCE.md).',
        fields: [
          { id: 'tenantId', label: 'Tenant ID or domain' },
          { id: 'type', label: 'Type (client / partner / demo)', value: 'client' },
          { id: 'modules', label: 'Modules (comma-separated)', placeholder: 'iso27001,soc2' },
          { id: 'issuedAt', label: 'Issued', type: 'date' },
          { id: 'expiry', label: 'Expiry', type: 'date' }
        ],
        confirmText: 'Record',
        validate: function (v) {
          if (!v.tenantId) return 'Enter a tenant ID or domain.';
          if (['client', 'partner', 'demo'].indexOf(v.type) === -1) return 'Type must be client, partner or demo.';
          if (!v.expiry) return 'Enter an expiry date.';
          return null;
        }
      });
      if (!v) return;
      var e = { tenantId: v.tenantId, type: v.type, modules: v.modules.split(',').map(function (s) { return s.trim(); }).filter(Boolean), issuedAt: v.issuedAt || window.CheckpointLib.todayStr(), expiry: v.expiry };
      try { await addPartnerEntitlementRecord(e); } catch (ex) { warn(ex); toast('Could not record entitlement: ' + esc(ex.message || ex)); return; }
      PARTNER_DATA.entitlements.push(e);
      audit('Partner entitlement recorded', 'PartnerEntitlement', e._sp, '', v.tenantId + ' — ' + v.type + ' until ' + v.expiry);
      toast('Entitlement recorded');
      refreshInsightViews();
    },

    partnerSyncClient: async function (id) {
      var c = (PARTNER_DATA.clients || []).find(function (x) { return x._sp === id; });
      if (!c) return;
      var btn = document.getElementById('partnerSync-' + id);
      if (btn) { btn.disabled = true; btn.textContent = 'Syncing…'; }
      var r = await syncOneClient(c, {});
      toast(r.ok ? (r.demo ? 'Sample client: nothing was contacted. A real sync reads the client\'s own Checkpoint.' : 'Synced <b>' + esc(c.name) + '</b>') : '<b>Sync failed:</b> ' + esc(r.error));
      refreshInsightViews();
    },

    /* Walk the whole roster. See syncAllQueue() in lib.js for why the
       order is stalest-first, and partnerFetchClientSummary()'s
       silentFirst branch for why this is not simply fourteen popups in
       a row. */
    partnerSyncAll: async function () {
      if (SYNC_ALL.running) { SYNC_ALL.cancelled = true; renderSyncAllBar(); return; }
      /* PARTNER_DATA is null until the console finishes loading. Every
         other client action lives on a roster ROW, which cannot exist
         before the data does; this one sits in the toolbar and is
         reachable the moment the view is shown, so it is the only one
         that has to say so rather than throwing on a null. */
      if (!PARTNER_DATA) { toast('Still loading the roster — try again in a moment.'); return; }
      /* Resuming after a blocked popup continues the SAME run rather
         than starting a new one: the clients already done this run are
         held aside so they are not signed into twice. Any other entry
         to this action is a fresh run and clears that. */
      var resuming = !!SYNC_ALL.blockedOn;
      var carried = resuming ? (SYNC_ALL.results || []) : [];
      var alreadyDone = {};
      carried.forEach(function (r) { if (r && r.id) alreadyDone[r.id] = true; });
      var roster = (PARTNER_DATA.clients || []).filter(function (c) { return c && !alreadyDone[c._sp]; });
      var plan = window.CheckpointLib.syncAllQueue(roster);
      if (!plan.queue.length) {
        toast(plan.skipped.length
          ? 'Nothing to sync — every roster row is missing a tenant ID.'
          : 'No clients on the roster yet.');
        return;
      }
      SYNC_ALL = {
        running: true, cancelled: false,
        done: carried.length, total: plan.queue.length + carried.length,
        skipped: plan.skipped.length, results: carried.slice(),
        blockedOn: null, current: '', summary: null
      };
      renderSyncAllBar();
      for (var i = 0; i < plan.queue.length; i++) {
        if (SYNC_ALL.cancelled) break;
        var client = plan.queue[i];
        SYNC_ALL.current = client.name || client.tenantId;
        renderSyncAllBar();
        var res = await syncOneClient(client, { silentFirst: true });
        SYNC_ALL.results.push(res);
        SYNC_ALL.done++;
        /* A blocked popup is not a failed client — it is the browser
           refusing to open a window outside a user gesture, which is
           exactly what happens from the second iteration onward when
           no cached token was available. Stopping here and asking for
           one more click is honest; carrying on would produce a row of
           identical failures against clients that are perfectly fine.
           The already-synced ones keep their results. */
        if (res.popupBlocked) {
          SYNC_ALL.blockedOn = client.name || client.tenantId;
          SYNC_ALL.results.pop();
          SYNC_ALL.done--;
          break;
        }
        renderSyncAllBar();
        refreshInsightViews();
      }
      SYNC_ALL.running = false;
      SYNC_ALL.current = '';
      var sum = window.CheckpointLib.syncAllSummary(SYNC_ALL.results, SYNC_ALL.total, SYNC_ALL.skipped);
      SYNC_ALL.summary = sum;
      audit('Partner roster sync', 'PartnerClient', 'all', '', sum.message);
      toast((sum.complete ? 'Roster synced — ' : 'Roster sync finished — ') + esc(sum.message));
      renderSyncAllBar();
      refreshInsightViews();
    },

    /* ---- admin consent link ----
       The client's Global Administrator has to approve Checkpoint's
       Graph permissions once before anything works, and the link that
       does it is a URL built by hand from the app's own client id plus
       the tenant. Hand-building it per client is exactly the kind of
       thing that produces a pasted-in wrong GUID, so the console builds
       it from the roster row it already holds.

       Pinned to this client's tenant rather than the generic
       /organizations/ form on purpose: consultants and MSPs are
       routinely signed into several tenants at once, and the generic
       link will happily consent whichever one the browser picks —
       undoing that means hunting down an enterprise application in a
       tenant nobody meant to touch. */
    copyConsentLink: function (id) {
      var c = (PARTNER_DATA.clients || []).find(function (x) { return x._sp === id; });
      if (!c) return;
      var url = adminConsentUrl(c.tenantId);
      if (!navigator.clipboard) { toast('Select the link text and copy it manually.'); return; }
      navigator.clipboard.writeText(url)
        .then(function () { toast('Consent link copied.'); })
        .catch(function () { toast('Could not copy — select the link and copy manually.'); });
    },

    partnerOpenClientDrawer: function (id) {
      var c = (PARTNER_DATA.clients || []).find(function (x) { return x._sp === id; });
      if (!c) return;
      var ent = partnerLatestEntitlementFor(c.tenantId);
      var annualCost = ent && ent.type === 'client' && !isMsp() ? window.CheckpointLib.entitlementAnnualValue(ent.modules, pricesMap(), ent.agreedPrice) : null;
      var hasAgreed = !!(ent && window.CheckpointLib.isAgreedPrice(ent.agreedPrice));
      var clausePct = (c.progress && c.progress.clauses) || {};
      var readinessRows = Object.keys(c.readinessByFw || {}).map(function (fw) {
        var cp = clausePct[fw] && typeof clausePct[fw].pct === 'number' ? '<div class="d-kv"><span>' + esc(fwName(fw)) + ' clauses 4–10</span><b>' + clausePct[fw].pct + '%</b></div>' : '';
        return cp + '<div class="d-kv"><span>' + esc(fwName(fw)) + (clausePct[fw] ? ' Annex A controls' : '') + '</span><b>' + c.readinessByFw[fw] + '%</b></div>';
      }).join('') || '<div class="d-kv"><span>No synced readiness data yet</span></div>';
      var checklist = window.CheckpointLib.computeClientChecklist(c);
      var checklistRows = checklist.map(function (s) {
        return '<div class="d-kv"><span>' + (s.done ? '<span style="color:var(--pass)">✓</span> ' : '<span style="color:var(--paper-faint)">○</span> ') + esc(s.label) + '</span><b>' + (s.done && s.at ? fmtDate(s.at.slice(0, 10)) : (s.done ? 'Done' : 'Not yet')) + '</b></div>';
      }).join('');
      document.getElementById('drawer').innerHTML =
        '<button class="x" data-action="OwnerApp.closeDrawer">' + icon('close') + '</button>' +
        '<div class="id-t">' + esc(c.tenantId) + '</div><h2>' + esc(c.name) + '</h2>' +
        (c.demo ? '<div class="chip" style="margin-bottom:10px">Sample data: fictional company</div>' : '') +
        (function () { var fl = window.CheckpointLib.clientAttentionFlags({ name: c.name, modules: ent ? ent.modules : (c.modules || []), progress: c.progress, progressHistory: c.progressHistory, lastSynced: c.lastSynced }, todayStr()); return fl.length ? '<div class="d-sec"><h4>Needs attention</h4>' + flagList(fl) + '</div>' : ''; })() +
        '<div class="d-sec"><h4>Onboarding progress</h4>' + checklistRows + '</div>' +
        '<div class="d-sec"><h4>Licence</h4>' +
        '<div class="d-kv"><span>Status</span><b>' + esc(c.status) + '</b></div>' +
        (ent ? '<div class="d-kv"><span>Type</span><b>' + esc(ent.type) + '</b></div><div class="d-kv"><span>Expiry</span><b>' + fmtDateY(ent.expiry) + '</b></div>'
          : '<div class="d-kv"><span>Entitlement record</span><b>' + (isMsp() ? 'None on file' : 'None — record one from the console or via the CLI\'s --record flag') + '</b></div>') +
        '<div class="d-kv"><span>Modules licensed (frameworks subscribed)</span><b>' + partnerModuleChips(ent ? ent.modules : []) + '</b></div>' +
        (annualCost != null ? '<div class="d-kv"><span>Annual cost</span><b>' + esc(fmtMoneyFull(annualCost)) +
          '<div class="src" style="font-weight:400">' + (hasAgreed ? 'agreed price' : 'from the price list') + '</div>' +
          '<button class="btn ghost sm" style="margin-top:4px" data-action="OwnerApp.partnerEditAgreedPrice" data-id="' + esc(ent._sp) + '">' + (hasAgreed ? 'Change' : 'Set agreed price') + '</button></b></div>' : '') +
        (ent && ent.type === 'client' && !isMsp() ? '<div class="d-kv"><span>Payment</span><b>' + renderPaymentCell(ent) + '</b></div>' : '') +
        (c.blocked
          ? '<div class="d-kv"><span>Access</span><b style="color:var(--fail)">Revoked' + (c.blockedAt ? ' — ' + fmtDate(c.blockedAt.slice(0, 10)) : '') + '</b></div>' + (c.blockedReason ? '<div class="src" style="margin-top:2px">Reason: ' + esc(c.blockedReason) + '</div>' : '')
          : '') +
        '</div>' +
        '<div class="d-sec"><h4>Licensing scope</h4>' +
        '<div class="d-kv"><span>Headcount</span><b>' + (c.headcount != null ? c.headcount : '—') + '</b></div>' +
        '<div class="d-kv"><span>Locations</span><b>' + (c.locations != null ? c.locations : '—') + '</b></div>' +
        (c.scopeNotes ? '<p style="font-size:12px;color:var(--paper-dim);margin-top:8px;line-height:1.6">' + esc(c.scopeNotes) + '</p>' : '<div class="src">No scope notes on file — add via Edit.</div>') +
        '</div>' +
        '<div class="d-sec"><h4>Health (as of last sync)</h4>' +
        '<div class="d-kv"><span>Last synced</span><b>' + (c.lastSynced ? fmtDate(c.lastSynced) : 'Never') + '</b></div>' +
        '<div class="d-kv"><span>SharePoint site</span><b>' + (c.sitePath ? esc(c.sitePath) : 'Root site') + '</b></div>' +
        (c.lastSyncedBy ? '<div class="d-kv"><span>Synced by</span><b>' + esc(c.lastSyncedBy) + '</b></div>' : '') +
        '<div class="d-kv"><span>Last scan</span><b>' + (c.lastScanDate ? fmtDate(c.lastScanDate) : '—') + '</b></div>' +
        '<div class="d-kv"><span>Posture score</span><b>' + (c.score != null ? c.score + '/100' : '—') + '</b></div>' +
        '<div class="d-kv"><span>App version last seen</span><b>' + esc(c.appVersion || '—') + '</b></div>' +
        '<div class="d-kv"><span>Drift alerts outstanding</span><b style="' + (c.driftAlerts ? 'color:var(--fail)' : '') + '">' + c.driftAlerts + '</b></div>' +
        (c.syncError ? '<div class="d-kv"><span>Last sync error</span><b style="color:var(--fail)">' + esc(c.syncError) + '</b></div>' : '') +
        '</div>' +
        setupSection(c) +
        progressSection(c) +
        '<div class="d-sec"><h4>Readiness</h4>' + readinessRows + '</div>' +
        adminConsentSection(c) +
        (c.notes ? '<div class="d-sec"><h4>Notes</h4><p style="font-size:13px;color:var(--paper-dim)">' + esc(c.notes) + '</p></div>' : '') +
        '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px">' +
        '<button class="btn sm" data-action="OwnerApp.partnerSyncClient" data-id="' + esc(c._sp) + '">Sync now</button>' +
        '<button class="btn ghost sm" data-action="OwnerApp.partnerEditClient" data-id="' + esc(c._sp) + '">Edit</button>' +
        '<button class="btn ghost sm" data-action="OwnerApp.partnerStatusNote" data-id="' + esc(c._sp) + '">Status note</button>' +
        (isMsp() ? '' : '<button class="btn ghost sm" data-action="OwnerApp.partnerPromptWelcomePack" data-id="' + esc(c._sp) + '">Send welcome pack</button>') +
        (c.rolesConfiguredAt
          ? '<button class="btn ghost sm" data-action="OwnerApp.partnerResetRolesConfigured" data-id="' + esc(c._sp) + '">Roles configured ✓ (undo)</button>'
          : '<button class="btn ghost sm" data-action="OwnerApp.partnerMarkRolesConfigured" data-id="' + esc(c._sp) + '">Mark roles configured</button>') +
        (isMsp() ? '' : c.blocked
          ? '<button class="btn sm" data-action="OwnerApp.partnerRestoreAccess" data-id="' + esc(c._sp) + '">Restore access</button>'
          : '<button class="btn ghost sm" style="color:var(--fail);border-color:var(--fail)" data-action="OwnerApp.partnerRevokeAccess" data-id="' + esc(c._sp) + '">Revoke access</button>') +
        '</div>';
      openDrawerUi(c.name);
    },

    /* The Renewals Runway's timeline dots and rows key by tenantId
       (an entitlement, not a client roster row), so this looks the
       client up by tenantId first — a no-op toast if this tenant has
       no roster row yet (an entitlement can exist before its client is
       added to the roster; nothing to open a drawer for). */
    partnerOpenClientDrawerByTenant: function (tenantId) {
      var c = (PARTNER_DATA.clients || []).find(function (x) { return x.tenantId === tenantId; });
      if (!c) { toast('No client roster entry for this tenant yet — add one from the roster tab.'); return; }
      OwnerApp.partnerOpenClientDrawer(c._sp);
    },

    partnerSetManualStatus: async function (entId, status) {
      var e = (PARTNER_DATA.entitlements || []).find(function (x) { return x._sp === entId; });
      if (!e) return;
      var before = e.manualStatus;
      e.manualStatus = status;
      try { await updatePartnerEntitlementRecord(e); } catch (ex) { warn(ex); e.manualStatus = before; toast('Could not save status'); return; }
      audit('Renewal status changed', 'PartnerEntitlement', entId, before, status);
      renderRenewalsRunway();
      renderClientHealthStrip();
    },

    /* ================= Payment tracking (owner-set, no accounting integration) =================
       Reconciling means periodically checking this against whatever you
       actually invoice through and clicking the one relevant action —
       there's no Xero/QuickBooks/Stripe connection here (see
       computePaymentStatus()'s own comment in lib.js for why this
       console stays at "mark it when you see it" rather than pulling in
       a second API surface and, likely, a backend to hold its
       credentials). "Overdue" itself is never set by hand — it's always
       derived from today vs. the due date you record here, so it can't
       go stale from being forgotten. */
    /* The client's agreed annual price — replaces the price-list sum
       for this licence everywhere revenue is shown (annual cost,
       revenue board, renewals, client costs). Blank clears it. */
    partnerEditAgreedPrice: async function (entId) {
      var e = (PARTNER_DATA.entitlements || []).find(function (x) { return x._sp === entId; });
      if (!e) return;
      var c = (PARTNER_DATA.clients || []).find(function (x) { return x.tenantId === e.tenantId; });
      var listValue = window.CheckpointLib.entitlementAnnualValue(e.modules, pricesMap());
      var v = await showModal({
        title: 'Agreed annual price' + (c ? ' — ' + c.name : ''),
        message: 'What this client pays per year for this licence. It replaces the price-list total (' + fmtMoneyFull(listValue) + ') in annual cost, revenue and renewals. Leave blank to use the price list.',
        fields: [{ id: 'price', label: 'Annual price (ex GST)', type: 'number', value: window.CheckpointLib.isAgreedPrice(e.agreedPrice) ? e.agreedPrice : '', placeholder: 'e.g. 5000' }],
        confirmText: 'Save',
        validate: function (v) { return v.price === '' || window.CheckpointLib.isAgreedPrice(v.price) ? null : 'Enter an amount of 0 or more, or leave blank.'; }
      });
      if (!v) return;
      var prev = e.agreedPrice;
      e.agreedPrice = v.price === '' ? null : Number(v.price);
      try { await updatePartnerEntitlementRecord(e); } catch (ex) { e.agreedPrice = prev; warn(ex); toast('Could not save'); return; }
      audit('Agreed price changed', 'PartnerEntitlement', e._sp, prev == null ? '(price list)' : String(prev), e.agreedPrice == null ? '(price list)' : String(e.agreedPrice));
      toast(e.agreedPrice == null ? 'Using the price list again.' : 'Agreed price saved: ' + esc(fmtMoneyFull(e.agreedPrice)));
      refreshInsightViews();
      if (c) OwnerApp.partnerOpenClientDrawer(c._sp);
    },

    partnerMarkInvoiced: async function (entId) {
      var e = (PARTNER_DATA.entitlements || []).find(function (x) { return x._sp === entId; });
      if (!e) return;
      var v = await showModal({
        title: 'Mark invoiced',
        message: 'This console has no accounting integration — recording a due date here is what lets it work out "Overdue" for you later. Mark it Paid yourself once you see the payment land.',
        fields: [{ id: 'dueDate', label: 'Invoice due date', type: 'date', value: e.invoiceDueDate || window.CheckpointLib.addDaysToDateStr(todayStr(), 14) }],
        confirmText: 'Mark invoiced',
        validate: function (v) { return v.dueDate ? null : 'Enter the invoice due date.'; }
      });
      if (!v) return;
      var before = e.paymentStatus || 'Not invoiced';
      e.paymentStatus = 'Invoiced'; e.invoiceDueDate = v.dueDate; e.paidDate = '';
      try { await updatePartnerEntitlementRecord(e); } catch (ex) { warn(ex); e.paymentStatus = before; toast('Could not save'); return; }
      audit('Entitlement marked invoiced', 'PartnerEntitlement', entId, before, 'Invoiced, due ' + v.dueDate);
      toast('Marked invoiced — due ' + esc(fmtDate(v.dueDate)));
      refreshInsightViews();
    },

    partnerMarkPaid: async function (entId) {
      var e = (PARTNER_DATA.entitlements || []).find(function (x) { return x._sp === entId; });
      if (!e) return;
      var before = e.paymentStatus || 'Not invoiced';
      e.paymentStatus = 'Paid'; e.paidDate = todayStr();
      try { await updatePartnerEntitlementRecord(e); } catch (ex) { warn(ex); e.paymentStatus = before; e.paidDate = ''; toast('Could not save'); return; }
      audit('Entitlement marked paid', 'PartnerEntitlement', entId, before, 'Paid ' + e.paidDate);
      toast('Marked paid');
      refreshInsightViews();
    },

    /* Correcting a mistake — clears back to "Not invoiced" rather than
       leaving a wrong Paid/Invoiced/due-date on record. */
    partnerResetPayment: async function (entId) {
      var e = (PARTNER_DATA.entitlements || []).find(function (x) { return x._sp === entId; });
      if (!e) return;
      var ok = await showModal({ title: 'Reset payment status?', message: 'Clears the payment status for this entitlement back to "Not invoiced".', confirmText: 'Reset', cancelText: 'Cancel' });
      if (!ok) return;
      var before = e.paymentStatus || 'Not invoiced';
      e.paymentStatus = ''; e.invoiceDueDate = ''; e.paidDate = '';
      try { await updatePartnerEntitlementRecord(e); } catch (ex) { warn(ex); e.paymentStatus = before; toast('Could not save'); return; }
      audit('Payment status reset', 'PartnerEntitlement', entId, before, 'Not invoiced');
      toast('Payment status reset');
      refreshInsightViews();
    },

    /* "Prepare renewal" — pre-fills the SAME "New client" form (task
       7.5) with this entitlement's own terms and a 12-month-out term,
       rather than its own bespoke dialog. Generating + recording from
       there links the new entitlement back via RenewedBy on the OLD one
       — see partnerRecordIssuance() below. */
    partnerPrepareRenewal: function (entId) {
      var e = (PARTNER_DATA.entitlements || []).find(function (x) { return x._sp === entId; });
      if (!e) return;
      var client = (PARTNER_DATA.clients || []).find(function (x) { return x.tenantId === e.tenantId; });
      NEW_CLIENT_PREFILL = {
        renewsEntitlementId: e._sp, tenantId: e.tenantId, modules: (e.modules || []).slice(),
        type: e.type, termMonths: 12, clientName: client ? client.name : e.tenantId, previousIssuedAt: e.issuedAt
      };
      NEW_CLIENT_PLAN = null; NEW_CLIENT_SIGNED_FILE = null;
      OwnerApp.go('newclient');
      toast('Renewal pre-filled from the existing entitlement — review and Generate below.');
    },

    /* ================= New client form actions (task point 1-2) ================= */
    newClientReset: function () {
      NEW_CLIENT_PREFILL = null; NEW_CLIENT_PLAN = null; NEW_CLIENT_SIGNED_FILE = null;
      renderNewClientForm();
    },

    partnerRecalcIssuanceTotal: function () {
      var el = document.getElementById('ncTotal');
      if (el) el.textContent = fmtMoneyFull(issuanceTotal());
    },

    partnerCheckDuplicateTenant: function (value) {
      var el = document.getElementById('ncDupWarning');
      if (!el) return;
      var v = (value || '').trim();
      if (!v) { el.innerHTML = ''; return; }
      if (!window.CheckpointLib.isValidTenantIdentifier(v)) {
        el.innerHTML = '<span style="color:var(--warn)">Doesn\'t look like a tenant GUID or a verified domain (e.g. contoso.onmicrosoft.com) — double check before generating.</span>';
        return;
      }
      var dup = window.CheckpointLib.findDuplicateTenantClient(v, PARTNER_DATA.clients);
      el.innerHTML = dup ? '<span style="color:var(--warn)">Already on the roster as <b>' + esc(dup.name) + '</b> — generating adds another entitlement for the same tenant (e.g. a renewal), not a duplicate client row.</span>' : '';
    },

    /* The New client form's tenant field is often filled in BEFORE a
       roster row exists — this is frequently the first place a
       consultant has typed the tenant at all, ahead of an
       activation file that needs the same value. Live-updates the
       consent link as they type, same trigger as the duplicate check. */
    partnerTenantFieldChanged: function (value) {
      OwnerApp.partnerCheckDuplicateTenant(value);
      var el = document.getElementById('ncConsentLink');
      if (!el) return;
      var v = (value || '').trim();
      if (!v || !CONFIG.clientId) { el.innerHTML = ''; return; }
      var url = adminConsentUrl(v);
      el.innerHTML =
        '<label style="' + 'display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--paper-faint);margin-bottom:6px' + '">Admin consent link for this tenant</label>' +
        '<div style="word-break:break-all;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;color:var(--paper-dim);background:rgba(255,255,255,.03);border:1px solid var(--line);border-radius:3px;padding:9px 11px;margin-bottom:8px">' + esc(url) + '</div>' +
        '<button class="btn ghost sm" type="button" data-action="OwnerApp.copyConsentLinkForValue" data-id="' + esc(v) + '">Copy link</button>';
    },

    copyConsentLinkForValue: function (tenantValue) {
      var url = adminConsentUrl(tenantValue);
      if (!navigator.clipboard) { toast('Select the link text and copy it manually.'); return; }
      navigator.clipboard.writeText(url)
        .then(function () { toast('Consent link copied.'); })
        .catch(function () { toast('Could not copy — select the link and copy manually.'); });
    },

    partnerGenerateIssuance: function () {
      var prefill = NEW_CLIENT_PREFILL;
      var name = issuanceFieldVal('ncName');
      var tenantId = prefill ? prefill.tenantId : issuanceFieldVal('ncTenantId');
      var contactName = issuanceFieldVal('ncContactName');
      var contactEmail = issuanceFieldVal('ncContactEmail');
      var notes = issuanceFieldVal('ncNotes');
      var modules = checkedModuleIds();
      var termRaw = String(issuanceFieldVal('ncTerm') || '12');
      var termDays = /^d\d+$/.test(termRaw) ? Number(termRaw.slice(1)) : 0;
      var termMonths = termDays ? 0 : (Number(termRaw) || 12);
      var type = issuanceFieldVal('ncType') || 'client';

      if (!name) { toast('Enter a client name.'); return; }
      if (!window.CheckpointLib.isValidTenantIdentifier(tenantId)) { toast('Enter a valid tenant ID (GUID) or verified domain.'); return; }
      if (contactEmail && !isValidEmail(contactEmail)) { toast('Enter a valid contact email, or leave it blank.'); return; }
      if (!modules.length) { toast('Select at least one module.'); return; }
      /* A trial measured in months, or a paid licence measured in days, is
         almost certainly a mis-click — say so before anything is signed. */
      if (type === 'trial' && !termDays) { toast('Choose a trial length (7, 14 or 30 days) for a trial.'); return; }
      if (type !== 'trial' && termDays) { toast('Day-length terms are for trials. Choose Trial, or a term in months.'); return; }

      var plan = window.CheckpointLib.buildClientIssuancePlan({
        tenantId: tenantId, modules: modules, termMonths: termMonths, termDays: termDays, type: type,
        renewsEntitlementId: prefill ? prefill.renewsEntitlementId : ''
      }, todayStr());
      plan.clientName = name; plan.contactName = contactName; plan.contactEmail = contactEmail; plan.notes = notes;
      NEW_CLIENT_PLAN = plan;
      renderIssuanceResult();
    },

    partnerCopyIssuanceCommand: function () {
      if (!NEW_CLIENT_PLAN) return;
      if (!navigator.clipboard) { toast('Select the command text and copy it manually.'); return; }
      navigator.clipboard.writeText(NEW_CLIENT_PLAN.command)
        .then(function () { toast('Command copied.'); })
        .catch(function () { toast('Could not copy — select the text and copy manually.'); });
    },

    /* Records the plan built by "Generate": creates/updates the
       PartnerClients roster row (Prospect -> Active), adds the
       PartnerEntitlements row, and — for a renewal — marks the
       superseded entitlement's ManualStatus/RenewedBy. Never signs or
       applies anything to the client's own tenant; that only ever
       happens once the CLI command (or the signing endpoint) has
       actually produced a file and the client applies it themselves. */
    partnerRecordIssuance: async function () {
      if (!NEW_CLIENT_PLAN) return;
      var plan = NEW_CLIENT_PLAN;
      var prefill = NEW_CLIENT_PREFILL;
      busy(true);
      try {
        var c = findRosterClientForTenant(plan.entitlementRecord.tenantId);
        if (c && c.tenantId !== plan.entitlementRecord.tenantId) {
          /* The row was entered by domain; the entitlement is recorded
             against the tenant ID, and entitlements are matched to rows
             by exact tenant — so move the row to the ID rather than
             adding a second row for the same client. */
          c.tenantId = plan.entitlementRecord.tenantId;
        }
        if (!c) {
          c = {
            name: plan.clientName, tenantId: plan.entitlementRecord.tenantId, status: 'Prospect',
            sitePath: '',
            contactName: plan.contactName || '', contactEmail: plan.contactEmail || '', notes: plan.notes || '',
            modules: [], lastSynced: '', lastSyncedBy: '', onboarded: false, score: null, lastScanDate: '',
            readinessByFw: {}, appVersion: '', driftAlerts: 0, syncError: '', packSentAt: '', rolesConfiguredAt: '',
            lastActivationFileJson: '', lastActivationFileName: ''
          };
          await addPartnerClient(c);
          PARTNER_DATA.clients.push(c);
        } else {
          if (plan.contactName) c.contactName = plan.contactName;
          if (plan.contactEmail) c.contactEmail = plan.contactEmail;
          if (plan.notes) c.notes = plan.notes;
        }
        c.status = 'Active';
        // Persist the signed file to SharePoint if this "Record" corresponds
        // to the tenant just signed via the endpoint — see the
        // LastActivationFileJson field comment (PARTNER_DEFS above) for why
        // this can't just live in the in-memory NEW_CLIENT_SIGNED_FILE.
        if (NEW_CLIENT_SIGNED_FILE && NEW_CLIENT_SIGNED_FILE.tenantId === plan.entitlementRecord.tenantId) {
          c.lastActivationFileJson = NEW_CLIENT_SIGNED_FILE.json;
          c.lastActivationFileName = NEW_CLIENT_SIGNED_FILE.outFile || '';
        }
        await updatePartnerClient(c);

        /* A renewal keeps the client's agreed price unless someone changes it. */
        var renewed = prefill && prefill.renewsEntitlementId ? (PARTNER_DATA.entitlements || []).find(function (x) { return x._sp === prefill.renewsEntitlementId; }) : null;
        var e = {
          tenantId: plan.entitlementRecord.tenantId, type: plan.entitlementRecord.type, modules: plan.entitlementRecord.modules,
          issuedAt: plan.entitlementRecord.issuedAt, expiry: plan.entitlementRecord.expiry, manualStatus: '', renewedBy: '',
          agreedPrice: renewed && window.CheckpointLib.isAgreedPrice(renewed.agreedPrice) ? renewed.agreedPrice : null
        };
        await addPartnerEntitlementRecord(e);
        PARTNER_DATA.entitlements.push(e);

        if (prefill && prefill.renewsEntitlementId) {
          var old = (PARTNER_DATA.entitlements || []).find(function (x) { return x._sp === prefill.renewsEntitlementId; });
          if (old) {
            old.manualStatus = 'Renewed'; old.renewedBy = e._sp;
            try { await updatePartnerEntitlementRecord(old); } catch (ex) { warn(ex); }
          }
        }

        audit(prefill ? 'Renewal issued' : 'Entitlement issued', 'PartnerEntitlement', e._sp, prefill ? prefill.previousIssuedAt : '', e.tenantId + ' — ' + e.type + ' until ' + e.expiry);
        toast('<b>' + esc(c.name) + '</b> recorded — run the command shown (if you haven\'t already) to actually issue the signed file.');
        NEW_CLIENT_PLAN = null; NEW_CLIENT_PREFILL = null;
        refreshInsightViews();
      } catch (ex) {
        warn(ex);
        toast('Could not record: ' + esc(ex.message || ex));
      }
      busy(false);
    },

    /* The optional fast path (task point 2's "small signing endpoint") —
       only ever shown/usable when CONFIG.signingEndpoint.url is
       configured. Verifies the response against our own public key
       before trusting it, exactly as if it were a pasted activation
       file — never blindly trusts a network response, even from our own
       endpoint. */
    partnerSignViaEndpoint: async function () {
      if (!NEW_CLIENT_PLAN) return;
      if (!CONFIG.signingEndpoint || !CONFIG.signingEndpoint.url) { toast('No signing endpoint configured — see tools/ISSUANCE.md.'); return; }
      var plan = NEW_CLIENT_PLAN;
      busy(true);
      try {
        var t = await Graph.signingToken();
        var res = await fetch(CONFIG.signingEndpoint.url, {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tenantId: plan.entitlementRecord.tenantId, frameworks: plan.entitlementRecord.modules,
            expiry: plan.entitlementRecord.expiry, type: plan.entitlementRecord.type
          })
        });
        if (!res.ok) throw new Error('Signing endpoint returned HTTP ' + res.status);
        var file = await res.json();
        if (!file || !file.payload || !file.signature) throw new Error('Signing endpoint response was not a valid activation file.');
        var ok = await window.CheckpointLib.verifyEntitlementSignature(crypto.subtle, CONFIG.entitlementPublicKey, file.payload, file.signature);
        if (!ok) throw new Error('The returned file did not verify against our own public key — refusing to use it.');
        NEW_CLIENT_SIGNED_FILE = { tenantId: plan.entitlementRecord.tenantId, json: JSON.stringify(file, null, 2), outFile: plan.outFile };
        OwnerApp.partnerDownloadSignedFile();
        toast('Activation file created and downloaded.');
        renderIssuanceResult();
      } catch (e) {
        warn(e);
        toast('Could not create the file through the signing service: ' + esc(e.message || e) + '. The command-line route is under \u201cSigning service unavailable?\u201d.');
      }
      busy(false);
    },

    partnerDownloadSignedFile: function () {
      if (!NEW_CLIENT_SIGNED_FILE) return;
      var blob = new Blob([NEW_CLIENT_SIGNED_FILE.json], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = NEW_CLIENT_SIGNED_FILE.outFile || 'activation.json';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      URL.revokeObjectURL(url);
    },

    /* ================= Welcome pack (task point 3) ================= */
    partnerPromptWelcomePack: async function (id) {
      var c = (PARTNER_DATA.clients || []).find(function (x) { return x._sp === id; });
      if (!c) return;
      var onboardingLink = new URL('../checkpoint/', location.href).href;
      // Prefer the in-memory copy only when it's actually fresher/matches
      // this tenant (same session, just signed); otherwise fall back to
      // what was persisted at "Record entitlement" time, which survives
      // page reloads and separate sessions — see LastActivationFileJson's
      // field comment in PARTNER_DEFS above. When neither exists (a file
      // issued with the CLI), the form asks for the file instead.
      var signedInMemory = NEW_CLIENT_SIGNED_FILE && NEW_CLIENT_SIGNED_FILE.tenantId === c.tenantId;
      var storedJson = signedInMemory ? NEW_CLIENT_SIGNED_FILE.json : (c.lastActivationFileJson || '');
      var storedName = signedInMemory ? NEW_CLIENT_SIGNED_FILE.outFile : (c.lastActivationFileName || '');
      var frameworks = clientModulesFor(c).filter(function (m) { return m !== 'ai'; }).map(fwName);
      /* Consent has almost always happened by now: issuing a licence
         needs the tenant ID, and the consent redirect is where it comes
         from. A roster row keyed by domain may not have been through it. */
      var consentDefault = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(c.tenantId) ? 'done' : 'include';
      var firstName = String(c.contactName || '').trim().split(/\s+/)[0] || '';
      var fields = [
        { id: 'to', label: 'To (comma-separate several)', value: c.contactEmail || '' },
        { id: 'cc', label: 'Cc (optional)', value: '' },
        { id: 'subject', label: 'Subject', value: 'Your Checkpoint access is ready: next steps' },
        { id: 'note', label: 'Personal note (optional, shown above the steps)', type: 'textarea', rows: 4,
          value: (firstName ? 'Hi ' + firstName + ',' : 'Hi,') + '\n\nYour Checkpoint access is ready, and Checkpoint guides you through each step of setup.' },
        { id: 'consent', label: 'Admin consent', type: 'select', value: consentDefault, options: [
          { value: 'done', label: 'Already granted: leave the consent step out' },
          { value: 'include', label: 'Not yet granted: include it as the first step' }
        ] },
        { id: 'bookingLink', label: 'Booking link (optional)', value: CONFIG.bookingLink || '' }
      ];
      if (!storedJson) {
        fields.push({ id: 'file', label: 'Activation file (.json)', type: 'file', accept: '.json,application/json',
          hint: 'This console has no stored copy of their licence (it was issued with the command line). Choose the file to attach it, or leave empty to say it will follow separately.' });
      }
      var v = await showModal({
        title: 'Send welcome pack — ' + c.name,
        message: 'Sends from your own mailbox. Attached: quick-start guide (PDF)' + (storedJson ? ' and their activation file (' + (storedName || 'activation.json') + ')' : '') + '. ' +
          'The steps name their SharePoint site ' + (c.sitePath ? '(' + c.sitePath + ')' : '(none set, so they are asked to choose one)') + ' and ' + (frameworks.length ? frameworks.join(', ') : 'their frameworks') + '.',
        fields: fields,
        confirmText: 'Send',
        validate: function (v) {
          var addrs = function (s) { return String(s || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); };
          if (!addrs(v.to).length || !addrs(v.to).every(isValidEmail)) return 'Enter valid recipient email addresses, separated by commas.';
          if (v.cc && !addrs(v.cc).every(isValidEmail)) return 'Enter valid Cc addresses, separated by commas.';
          if (v.file && v.file.size > 64 * 1024) return 'That file is too large to be an activation file.';
          return null;
        }
      });
      if (!v) return;
      busy(true);
      try {
        var fileJson = storedJson, fileName = storedName;
        if (!fileJson && v.file) {
          fileJson = await v.file.text();
          fileName = v.file.name;
          var parsed = null;
          try { parsed = JSON.parse(fileJson); } catch (e) { parsed = null; }
          if (!parsed || !parsed.payload || !parsed.signature) throw new Error('That file is not a Checkpoint activation file.');
          var fileTenant = String(parsed.payload.tenantId || '').toLowerCase();
          if (fileTenant && c.tenantId && fileTenant !== String(c.tenantId).toLowerCase()) {
            throw new Error('That activation file is for tenant ' + fileTenant + ', not ' + c.tenantId + '.');
          }
        }
        var hasFile = !!fileJson;
        var guide = window.CheckpointLib.welcomeGuideContent({
          consentDone: v.consent === 'done', hasActivationFile: hasFile, activationFileName: fileName || '',
          sitePath: c.sitePath || '', frameworks: frameworks
        });
        var body = buildWelcomeEmailHtml({ clientName: c.name, onboardingLink: onboardingLink, bookingLink: v.bookingLink, note: v.note, guide: guide, hasActivationFile: hasFile, activationFileName: fileName || '' });
        var attachments = await buildWelcomeAttachments(c.name, hasFile ? fileJson : null, hasFile ? (fileName || 'activation.json') : null, guide, v.bookingLink);
        await Graph.sendMail(v.to, v.subject, body, attachments, v.cc);
        c.packSentAt = new Date().toISOString();
        await updatePartnerClient(c);
        audit('Welcome pack sent', 'PartnerClient', c._sp, '', v.to + (v.cc ? ' (cc ' + v.cc + ')' : '') + (hasFile ? ', with activation file' : ''));
        toast('Welcome pack sent to ' + esc(v.to));
        refreshInsightViews();
      } catch (e) {
        warn(e);
        toast('Could not send: ' + esc(e.message || e));
      }
      busy(false);
    },
    /* Manual confirmation that the client's own SharePoint Practitioner/
       Viewer groups (wizard step 8, SETUP.md §5a) are set up — this
       console has no permission to read another tenant's SharePoint
       site permissions, so it can never detect this itself. Shown as a
       checklist item (computeClientChecklist() in lib.js) alongside the
       rest of onboarding progress. */
    partnerMarkRolesConfigured: async function (id) {
      var c = (PARTNER_DATA.clients || []).find(function (x) { return x._sp === id; });
      if (!c) return;
      var ok = await showModal({
        title: 'Mark roles configured — ' + c.name,
        message: 'Confirms the "Checkpoint Practitioners" and "Checkpoint Viewers" SharePoint groups (SETUP.md §5a) are set up in this client\'s own tenant, with the right people in each. This console can\'t verify that itself — only tick this once you or the client has actually done it.',
        confirmText: 'Confirm', cancelText: 'Cancel'
      });
      if (!ok) return;
      var before = c.rolesConfiguredAt || '';
      c.rolesConfiguredAt = new Date().toISOString();
      try { await updatePartnerClient(c); } catch (e) { warn(e); c.rolesConfiguredAt = before; toast('Could not save'); return; }
      audit('Roles configured (confirmed)', 'PartnerClient', c._sp, before, c.rolesConfiguredAt);
      closeDrawerUi();
      toast('Marked roles configured for ' + esc(c.name));
      refreshInsightViews();
    },

    /* Correcting a mistake — clears back to "not confirmed" rather than
       leaving a wrong confirmation on record. */
    partnerResetRolesConfigured: async function (id) {
      var c = (PARTNER_DATA.clients || []).find(function (x) { return x._sp === id; });
      if (!c) return;
      var before = c.rolesConfiguredAt || '';
      c.rolesConfiguredAt = '';
      try { await updatePartnerClient(c); } catch (e) { warn(e); c.rolesConfiguredAt = before; toast('Could not save'); return; }
      audit('Roles configured reset', 'PartnerClient', c._sp, before, '');
      closeDrawerUi();
      toast('Reset');
      refreshInsightViews();
    },

    /* ================= Prices (task point 1) ================= */
    partnerPromptAddPrice: async function () {
      var v = await showModal({
        title: 'Add a module price',
        fields: [
          { id: 'moduleId', label: 'Module id', placeholder: 'iso27001, soc2, asdessentials, essential8, is18, iso42001, iso27701, dispirap, nistcsf, ai, or outsideview' },
          { id: 'annualPrice', label: 'Annual price', type: 'number', placeholder: '5000' },
          { id: 'currency', label: 'Currency', value: 'AUD' },
          { id: 'notes', label: 'Notes (optional)', type: 'textarea' }
        ],
        confirmText: 'Add',
        validate: function (v) {
          if (!v.moduleId) return 'Enter a module id.';
          if ((PARTNER_DATA.prices || []).some(function (p) { return p.moduleId === v.moduleId; })) return 'A price for "' + v.moduleId + '" already exists — edit it instead.';
          if (!v.annualPrice || isNaN(Number(v.annualPrice))) return 'Enter a numeric annual price.';
          return null;
        }
      });
      if (!v) return;
      var p = { moduleId: v.moduleId, annualPrice: Number(v.annualPrice), currency: v.currency || 'AUD', notes: v.notes || '' };
      try { await addPartnerPrice(p); } catch (e) { warn(e); toast('Could not add price: ' + esc(e.message || e)); return; }
      PARTNER_DATA.prices.push(p);
      audit('Partner price added', 'PartnerPrice', p._sp, '', p.moduleId + ' = ' + p.annualPrice + ' ' + p.currency);
      toast('Price added');
      renderPartnerPrices();
      renderRevenueBoard();
      renderRenewalsRunway();
    },

    partnerEditPrice: async function (id) {
      var p = (PARTNER_DATA.prices || []).find(function (x) { return x._sp === id; });
      if (!p) return;
      var v = await showModal({
        title: 'Edit price — ' + fwName(p.moduleId),
        fields: [
          { id: 'annualPrice', label: 'Annual price', type: 'number', value: p.annualPrice },
          { id: 'currency', label: 'Currency', value: p.currency },
          { id: 'notes', label: 'Notes', value: p.notes, type: 'textarea' }
        ],
        confirmText: 'Save',
        validate: function (v) { return (!v.annualPrice || isNaN(Number(v.annualPrice))) ? 'Enter a numeric annual price.' : null; }
      });
      if (!v) return;
      var before = p.annualPrice;
      p.annualPrice = Number(v.annualPrice); p.currency = v.currency || 'AUD'; p.notes = v.notes || '';
      try { await updatePartnerPrice(p); } catch (e) { warn(e); toast('Could not save'); return; }
      audit('Partner price changed', 'PartnerPrice', id, before, p.annualPrice + ' ' + p.currency);
      toast('Saved');
      renderPartnerPrices();
      renderRevenueBoard();
      renderRenewalsRunway();
    },

    partnerRemovePrice: async function (id) {
      var p = (PARTNER_DATA.prices || []).find(function (x) { return x._sp === id; });
      if (!p) return;
      var ok = await showModal({ title: 'Remove price?', message: 'Remove the price on file for ' + fwName(p.moduleId) + '? The revenue board will treat it as $0 until re-priced.', confirmText: 'Remove' });
      if (!ok) return;
      try { await deletePartnerPrice(p); } catch (e) { warn(e); toast('Could not remove price: ' + esc(e.message || e)); return; }
      PARTNER_DATA.prices = PARTNER_DATA.prices.filter(function (x) { return x._sp !== id; });
      audit('Partner price removed', 'PartnerPrice', id, p.moduleId, '');
      toast('Removed');
      renderPartnerPrices();
      renderRevenueBoard();
      renderRenewalsRunway();
    },

    ackErrorReport: async function (id) {
      var r = (PARTNER_DATA.errorReports || []).find(function (x) { return x._sp === id; });
      if (!r) return;
      try { await acknowledgeErrorReport(r); } catch (e) { warn(e); toast('Could not acknowledge: ' + esc(e.message || e)); return; }
      r.acknowledged = true;
      audit('Error report acknowledged', 'ErrorReport', id, '', r.message.slice(0, 140));
      toast('Acknowledged');
      renderErrorReports();
      renderAttention();
    },

    /* Delete acknowledged error reports older than the keep period.
       Unread ones are never touched. SharePoint keeps deleted items in
       its recycle bin for a while, so a mistake can be undone there. */
    tidyErrorReports: async function () {
      var reports = (PARTNER_DATA && PARTNER_DATA.errorReports) || [];
      var plan = window.CheckpointLib.errorReportsToTrim(reports, todayStr());
      if (!plan.trim.length) { toast('Nothing to tidy: no acknowledged reports are older than ' + plan.keepDays + ' days.'); return; }
      var yes = await showModal({
        title: 'Delete ' + plan.trim.length + ' old error report' + (plan.trim.length === 1 ? '' : 's') + '?',
        message: 'These have been acknowledged and are more than ' + plan.keepDays + ' days old. Unread reports are not touched. Deleted items stay in the SharePoint recycle bin for a while.',
        confirmText: 'Delete'
      });
      if (!yes) return;
      busy(true);
      var gone = {}, failed = null, queue = plan.trim.slice();
      async function worker() {
        while (queue.length && !failed) {
          var r = queue.shift();
          try {
            await Graph.g('/sites/' + siteId + '/lists/' + lists.ErrorReports + '/items/' + r._sp, { method: 'DELETE', scopes: CONFIG.scopesProvision });
            gone[r._sp] = true;
          } catch (e) { failed = e; }
        }
      }
      await Promise.all([worker(), worker(), worker(), worker()]);
      busy(false);
      var n = Object.keys(gone).length;
      PARTNER_DATA.errorReports = reports.filter(function (r) { return !gone[r._sp]; });
      if (n) audit('Old error reports tidied', 'ErrorReports', '', '', n + ' acknowledged report(s) older than ' + plan.keepDays + ' days deleted');
      if (failed) { warn(failed); toast('Deleted ' + n + ', then stopped: ' + esc(failed.message || failed)); }
      else toast('Deleted ' + n + ' old error report' + (n === 1 ? '' : 's') + '.');
      refreshInsightViews();
    },

    /* ---- roster search, filter, sort, paging ---- */
    rosterSearch: function (v) { ROSTER_VIEW.query = String(v || '').trim(); ROSTER_VIEW.page = 1; renderPartnerClientRows(); },
    rosterStatus: function (v) { ROSTER_VIEW.status = v || ''; ROSTER_VIEW.page = 1; renderPartnerClientRows(); },
    rosterHealth: function (v) { ROSTER_VIEW.health = v || ''; ROSTER_VIEW.page = 1; renderPartnerClientRows(); },
    rosterSort: function (v) { ROSTER_VIEW.sort = v || 'name'; ROSTER_VIEW.page = 1; renderPartnerClientRows(); },
    rosterToggleDir: function () { ROSTER_VIEW.dir = ROSTER_VIEW.dir === 'asc' ? 'desc' : 'asc'; ROSTER_VIEW.page = 1; renderPartnerClientRows(); },
    rosterPageSize: function (v) { ROSTER_VIEW.pageSize = parseInt(v, 10) || 25; ROSTER_VIEW.page = 1; renderPartnerClientRows(); },
    rosterPrev: function () { ROSTER_VIEW.page = Math.max(1, ROSTER_VIEW.page - 1); renderPartnerClientRows(); },
    rosterNext: function () { ROSTER_VIEW.page += 1; renderPartnerClientRows(); },
    rosterClear: function () {
      ROSTER_VIEW.query = ''; ROSTER_VIEW.status = ''; ROSTER_VIEW.health = ''; ROSTER_VIEW.page = 1;
      ['rosterSearch', 'rosterStatus', 'rosterHealth'].forEach(function (id) { var el = document.getElementById(id); if (el) el.value = ''; });
      renderPartnerClientRows();
    },

    /* ---- needs attention ---- */
    attentionFilter: function (k) { ATTN.kind = k || ''; ATTN.shown = 50; renderAttention(); },
    attentionMore: function () { ATTN.shown += 50; renderAttention(); },

    viewErrorReport: function (id) {
      var r = (PARTNER_DATA.errorReports || []).find(function (x) { return x._sp === id; });
      if (!r) return;
      var ctxPretty = r.context;
      try { ctxPretty = JSON.stringify(JSON.parse(r.context), null, 2); } catch (e) { /* not JSON — show as-is */ }
      document.getElementById('drawer').innerHTML =
        '<button class="x" data-action="OwnerApp.closeDrawer" aria-label="Close">' + icon('close') + '</button>' +
        '<h3>' + esc(r.message.slice(0, 200)) + '</h3>' +
        '<div class="d-sec"><h4>Where</h4>' +
        '<div class="d-kv"><span>Tenant</span><b>' + esc(r.clientName || r.tenantId || 'Unknown') + '</b></div>' +
        '<div class="d-kv"><span>When</span><b>' + esc(fmtDateTime(r.reportedAt)) + '</b></div>' +
        '<div class="d-kv"><span>Source</span><b>' + esc(r.source) + '</b></div>' +
        '<div class="d-kv"><span>App version</span><b>' + esc(r.appVersion || '—') + '</b></div>' +
        (r.url ? '<div class="d-kv"><span>URL</span><b style="word-break:break-all">' + esc(r.url) + '</b></div>' : '') +
        '</div>' +
        (r.stack ? '<div class="d-sec"><h4>Stack</h4><pre style="white-space:pre-wrap;font-size:11.5px;color:var(--paper-dim);background:var(--surface-2);border-radius:6px;padding:8px">' + esc(r.stack) + '</pre></div>' : '') +
        (r.context ? '<div class="d-sec"><h4>Context</h4><pre style="white-space:pre-wrap;font-size:11.5px;color:var(--paper-dim);background:var(--surface-2);border-radius:6px;padding:8px">' + esc(ctxPretty) + '</pre></div>' : '') +
        (r.userAgent ? '<div class="d-sec"><h4>Browser</h4><p style="font-size:12px;color:var(--paper-dim);word-break:break-all">' + esc(r.userAgent) + '</p></div>' : '') +
        '<div style="margin-top:16px">' +
        (r.acknowledged ? '' : '<button class="btn sm" data-action="OwnerApp.ackErrorReport" data-id="' + esc(r._sp) + '">Acknowledge</button>') +
        '</div>';
      openDrawerUi('Error report');
    },

    closeDrawer: function () { closeDrawerUi(); }
  };

  document.querySelectorAll('.owner-tab').forEach(function (t) {
    t.addEventListener('click', function () { OwnerApp.go(t.dataset.ov); });
  });

  /* ================= event delegation (same pattern as app.js) ================= */
  function resolvePath(path) {
    var parts = path.split('.'), obj = window;
    for (var i = 0; i < parts.length; i++) { if (!obj) return null; obj = obj[parts[i]]; }
    return typeof obj === 'function' ? obj : null;
  }
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]');
    if (!el) return;
    var fn = resolvePath(el.dataset.action);
    if (!fn) return;
    if (el.tagName === 'A') e.preventDefault();
    fn(el.dataset.id);
  });
  document.addEventListener('change', function (e) {
    var el = e.target.closest('[data-change-action]');
    if (!el) return;
    var fn = resolvePath(el.dataset.changeAction);
    if (!fn) return;
    if (el.dataset.id !== undefined) fn(el.dataset.id, el.value);
    else fn(el.value);
  });
  /* Separate from 'change' above on purpose. 'change' only fires once a
     text field loses focus, which is the right behaviour for most of
     this console's fields but wrong for anything described as updating
     "as you type" — the tenant field's consent-link preview being the
     case that prompted this. A field wired to data-change-action still
     waits for blur; data-input-action fires on every keystroke. */
  document.addEventListener('input', function (e) {
    var el = e.target.closest('[data-input-action]');
    if (!el) return;
    var fn = resolvePath(el.dataset.inputAction);
    if (!fn) return;
    if (el.dataset.id !== undefined) fn(el.dataset.id, el.value);
    else fn(el.value);
  });

  (async function init() {
    if (DEMO) { startDemo(); return; }
    var hasMsal = typeof msal !== 'undefined';
    if (!CONFIG.clientId || !hasMsal) {
      var note = document.getElementById('gateNote');
      if (note) note.textContent = 'No app registration configured yet — see SETUP.md to connect a tenant.';
      showScreen('gate');
      return;
    }
    var ok = await Graph.init();
    if (ok && Graph.getAccount()) {
      try { await afterSignIn(); return; } catch (e) { console.error(e); busy(false); }
    }
    var signInBtn = document.getElementById('btnGateSignIn');
    if (signInBtn) signInBtn.style.display = '';
    showScreen('gate');
  })();
})();
