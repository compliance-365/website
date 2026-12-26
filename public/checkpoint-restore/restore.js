/* ============================================================
   Checkpoint restore tool: the page.
   ------------------------------------------------------------
   Rules this page keeps:
   - It never deletes. It only adds records that are missing, and, when
     the person ticks them, puts a record's values back to the backup's.
   - Nothing is written until the person presses a button in step 4, and
     before the first write a copy of what Checkpoint holds now downloads,
     in the same format as a backup, so this tool can undo itself.
   - Records are saved through Checkpoint's own store.js (the one the app
     uses), so every column is written exactly as the app writes it.
   - Records travel from the backup file in this browser to the person's
     own SharePoint. The page's security policy allows no other place.
   ============================================================ */
(function () {
  'use strict';
  var Lib = window.CheckpointRestoreLib, CL = window.CheckpointLib, Graph = window.Graph, Store = window.SpStore, CONFIG = window.CHECKPOINT_CONFIG;
  var $ = function (id) { return document.getElementById(id); };
  var st = { backup: null, fileName: '', plan: null, live: null, snapshotDone: false, ticked: {} };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function say(id, msg, cls) { var el = $(id); if (!el) return; el.textContent = msg || ''; el.className = 'small' + (cls ? ' ' + cls : ''); }
  function stage(id, on) { var el = $(id); if (el) el.classList.toggle('on', !!on); }
  function msgOf(e) { return String((e && e.message) || e || 'Something went wrong').slice(0, 300); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }

  /* ---- Signing in and finding the site ---- */
  function tenantKey() { var a = Graph.getAccount(); return (a && (a.tenantId || a.homeAccountId)) || 'default'; }
  async function afterSignIn() {
    var a = Graph.getAccount();
    $('signedOut').hidden = true; $('signInRow').hidden = true;
    $('signedIn').hidden = false; $('signedIn').textContent = 'Signed in as ' + (a.name || a.username) + '.';
    var saved = '';
    try { saved = localStorage.getItem('cpSite:' + tenantKey()) || ''; } catch (e) { /* private browsing */ }
    if (saved) CONFIG.site = saved;
    var site = CONFIG.site;
    if (!saved && (!site || site === 'root')) {
      say('compareMsg', '');
      try {
        var found = await Store.discoverOnboardedSites();
        if (found.length === 1) CONFIG.site = found[0];
      } catch (e) { /* the person can type it */ }
    }
    $('siteRow').hidden = false;
    $('sitePath').value = CONFIG.site === 'root' ? '' : CONFIG.site;
    siteReady();
  }
  function siteReady() {
    $('file').disabled = false; stage('s2', true);
    $('signedIn').textContent = $('signedIn').textContent.replace(/ Checkpoint site:.*$/, '') + ' Checkpoint site: ' + (CONFIG.site === 'root' ? 'the main SharePoint site' : CONFIG.site) + '.';
  }
  async function useSite() {
    var v = $('sitePath').value.trim();
    if (v && v.charAt(0) !== '/') v = '/' + v;
    if (v) {
      try { await Store.validateSitePath(v); } catch (e) { say('compareMsg', 'That site could not be opened: ' + msgOf(e), 'warn'); return; }
    }
    CONFIG.site = v || 'root';
    try { localStorage.setItem('cpSite:' + tenantKey(), CONFIG.site); } catch (e) { /* ignore */ }
    st.plan = null; $('result').innerHTML = '';
    siteReady();
  }

  /* ---- Reading the backup ---- */
  async function inflateRaw(bytes) {
    var ds = new DecompressionStream('deflate-raw');
    var out = new Response(new Blob([bytes]).stream().pipeThrough(ds));
    return new Uint8Array(await out.arrayBuffer());
  }
  async function loadBackup(bytes, name) {
    st.backup = null; st.plan = null; st.ticked = {};
    var files = await Lib.readZip(bytes, inflateRaw);
    var b = Lib.parseBackup(files);
    st.backup = b; st.fileName = name || '';
    var total = 0; Object.keys(b.counts).forEach(function (k) { total += b.counts[k] || 0; });
    $('fileInfo').textContent = 'Backup written ' + (b.created || 'on an unknown date') + (b.client ? ' for ' + b.client : '') + (b.appVersion ? ', Checkpoint ' + b.appVersion : '') + '. It holds ' + total + ' records.';
    stage('s3', true); $('btnCompare').disabled = false;
    return b;
  }
  async function onFile() {
    var f = $('file').files[0];
    if (!f) return;
    try { await loadBackup(await f.arrayBuffer(), f.name); }
    catch (e) { $('fileInfo').textContent = msgOf(e); $('fileInfo').className = 'small warn'; stage('s3', false); }
  }

  /* ---- Comparing (reads only) ---- */
  async function compare() {
    if (!st.backup) throw new Error('Choose a backup first.');
    $('btnCompare').disabled = true; say('compareMsg', 'Reading Checkpoint…');
    try {
      st.live = await Store.load(function (m) { say('compareMsg', m); });
      st.plan = Lib.planRestore(st.backup, st.live);
      render();
      say('compareMsg', 'Compared. Nothing has been changed.');
      stage('s4', true);
      var s = Lib.summary(st.plan);
      $('btnPutBack').disabled = !s.missing;
      $('btnPutDiff').disabled = true;
      return st.plan;
    } catch (e) {
      say('compareMsg', 'Checkpoint could not be read: ' + msgOf(e) + (/Provisioning is blocked|doesn.t exist/.test(msgOf(e)) ? ' A list is missing. Open Checkpoint once so it makes the list again, then come back here.' : ''), 'warn');
      throw e;
    } finally { $('btnCompare').disabled = false; }
  }
  function fmt(v) { var s = typeof v === 'object' && v ? JSON.stringify(v) : String(v == null ? '' : v); return s === '' ? '(blank)' : (s.length > 80 ? s.slice(0, 80) + '…' : s); }
  function render() {
    var p = st.plan, h = '<table><thead><tr><th>Register</th><th class="n">In backup</th><th class="n">In Checkpoint now</th><th class="n">Missing</th><th class="n">Different</th><th class="n">Newer in Checkpoint</th></tr></thead><tbody>';
    p.registers.forEach(function (r) {
      if (!r.inBackup && !r.inLive) return;
      h += '<tr><td>' + esc(r.label) + '</td><td class="n">' + r.inBackup + '</td><td class="n">' + r.inLive + '</td><td class="n">' + (r.missing.length ? '<span class="warn">' + r.missing.length + '</span>' : '0') + (r.notPutBack && r.notPutBack.length ? ' <span class="small">(+' + r.notPutBack.length + ' not made yet)</span>' : '') + '</td><td class="n">' + (r.different.length ? '<span class="warn">' + r.different.length + '</span>' : '0') + '</td><td class="n">' + r.newer + '</td></tr>';
    });
    h += '</tbody></table>';
    var set = p.settings;
    h += '<p class="small">Settings: ' + set.missing.length + ' missing, ' + set.different.length + ' different, ' + set.same + ' the same. Missing settings are put back with the records; different ones are left as they are.</p>';
    h += '<p class="small">Kept in the backup but not written back: ' + p.kept.map(function (k) { return esc(k.label) + ' (' + k.count + ')'; }).join(', ') + '.</p>';
    h += '<p class="small"><b>Newer in Checkpoint</b> means records made after the backup. They are never touched.</p>';
    /* Records whose values differ: a person decides, one by one. */
    var any = p.registers.some(function (r) { return r.different.length; });
    if (any) {
      h += '<h3>Records whose values are different</h3><p class="small">Most of these are normal: someone worked on the record after the backup. Tick one only if you want the backup\'s values back. Nothing is ticked for you.</p>';
      p.registers.forEach(function (r) {
        if (!r.different.length) return;
        var def = Lib.REGISTERS.filter(function (d) { return d.key === r.key; })[0];
        h += '<details><summary>' + esc(r.label) + ': ' + r.different.length + ' different' + (def.upd ? '' : ' (the app cannot change these once saved)') + '</summary>';
        r.different.slice(0, 200).forEach(function (d, i) {
          h += '<div class="diff"><label><input type="checkbox" data-reg="' + esc(r.key) + '" data-i="' + i + '"' + (def.upd ? '' : ' disabled') + '> <b>' + esc(d.id) + '</b></label>: ' + d.fields.slice(0, 6).map(function (f) { return esc(f) + ' now ' + esc(fmt(d.live[f])) + ', backup ' + esc(fmt(d.backup[f])); }).join('; ') + (d.fields.length > 6 ? '; and ' + (d.fields.length - 6) + ' more' : '') + '</div>';
        });
        if (r.different.length > 200) h += '<div class="diff">Only the first 200 are listed.</div>';
        h += '</details>';
      });
    }
    var el = $('result'); el.innerHTML = h;
    Array.prototype.forEach.call(el.querySelectorAll('input[type=checkbox]'), function (cb) {
      cb.addEventListener('change', function () {
        var k = cb.getAttribute('data-reg') + '|' + cb.getAttribute('data-i');
        if (cb.checked) st.ticked[k] = true; else delete st.ticked[k];
        $('btnPutDiff').disabled = !Object.keys(st.ticked).length;
      });
    });
  }

  /* ---- The copy of what Checkpoint holds now (the undo) ---- */
  var REG_KEYS = ['risks', 'opportunities', 'actions', 'actionUpdates', 'controls', 'clauses', 'vendors', 'assets', 'legal', 'aiSystems', 'incidents', 'audits', 'reviews', 'objectives', 'calendar', 'training', 'attestations', 'answers', 'scans', 'auditLog'];
  function snapshotBlob() {
    var regs = {};
    REG_KEYS.forEach(function (k) { if (Array.isArray(st.live[k])) regs[k] = st.live[k]; });
    var files = CL.buildBackupFiles({ created: today(), source: 'manual', appVersion: (window.CHECKPOINT_VERSION || '') + ' (copy taken by the restore tool, before restoring)', client: (st.backup && st.backup.client) || '', registers: regs, settings: st.live.settings || {} });
    return new Blob([CL.buildZip(files)], { type: 'application/zip' });
  }
  function downloadSnapshot() {
    var blob = snapshotBlob(), a = document.createElement('a'), url = URL.createObjectURL(blob);
    a.href = url; a.download = 'checkpoint-before-restore-' + today() + '-' + new Date().toTimeString().slice(0, 8).replace(/:/g, '') + '.zip';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
    st.snapshotDone = true;
    return a.download;
  }

  /* ---- Writing ---- */
  async function audit(action, target, after) {
    var acc = Graph.getAccount() || {};
    try {
      await Store.appendAudit({ actor: acc.name || acc.username || 'Restore tool', actorId: acc.homeAccountId || acc.localAccountId || '', action: action, targetType: 'Backup', targetId: String(target || '').slice(0, 250), before: '', after: String(after || '').slice(0, 1000), entryDateTime: new Date().toISOString() });
    } catch (e) { /* the restore itself is already done; the result shown still says what happened */ }
  }
  function defOf(key) { return Lib.REGISTERS.filter(function (d) { return d.key === key; })[0]; }
  async function putOne(def, rec) {
    var c = clone(rec); delete c._sp;
    if (def.key === 'opportunities') c.type = 'Opportunity';
    if (def.bulk) await Store[def.add]([c]); else await Store[def.add](c);
    /* The app's "add" saves most columns; its "update" saves a few more (an action's evidence link, a training record's quiz log).
       Both are run so the record comes back whole. */
    if (def.upd) await Store[def.upd](c);
  }
  async function putBackMissing() {
    if (!st.plan) throw new Error('Compare first.');
    var out = { added: 0, settings: 0, failed: [], already: 0, snapshot: '' };
    if (!st.snapshotDone) out.snapshot = downloadSnapshot();
    var stop = false;
    for (var oi = 0, order = Lib.putOrder(st.plan); oi < order.length && !stop; oi++) {
      var reg = order[oi], def = defOf(reg.key), streak = 0;
      for (var i = 0; i < reg.missing.length; i++) {
        say('putMsg', 'Putting back ' + reg.label + ' (' + (i + 1) + ' of ' + reg.missing.length + ')…');
        try { await putOne(def, reg.missing[i]); out.added++; streak = 0; }
        catch (e) {
          if (e && e.idTaken) { out.already++; continue; }
          out.failed.push({ register: reg.label, id: def.idOf(reg.missing[i]), why: msgOf(e) });
          if (++streak >= 3) { stop = true; break; }
        }
      }
    }
    var sm = st.plan.settings.missing;
    for (var j = 0; j < sm.length && !stop; j++) {
      try { await Store.setSetting(sm[j].key, sm[j].value); out.settings++; }
      catch (e) { out.failed.push({ register: 'Settings', id: sm[j].key, why: msgOf(e) }); }
    }
    await audit('Restored from backup', st.fileName || (st.backup && st.backup.created), 'Put back ' + out.added + ' records and ' + out.settings + ' settings from the backup of ' + (st.backup && st.backup.created) + (out.failed.length ? '; ' + out.failed.length + ' could not be put back' : ''));
    out.stopped = stop;
    return finish(out);
  }
  async function putBackTicked() {
    if (!st.plan) throw new Error('Compare first.');
    var out = { changed: 0, failed: [], snapshot: '' };
    if (!st.snapshotDone) out.snapshot = downloadSnapshot();
    var keys = Object.keys(st.ticked);
    for (var i = 0; i < keys.length; i++) {
      var parts = keys[i].split('|'), reg = st.plan.registers.filter(function (r) { return r.key === parts[0]; })[0], item = reg && reg.different[Number(parts[1])];
      if (!item) continue;
      var def = defOf(reg.key);
      say('putMsg', 'Putting back values (' + (i + 1) + ' of ' + keys.length + ')…');
      try {
        if (!def.upd) throw new Error('the app cannot change this kind of record once it is saved');
        Object.assign(item.live, Lib.valuesToPutBack(item));
        await Store[def.upd](item.live);
        out.changed++;
      } catch (e) { out.failed.push({ register: reg.label, id: item.id, why: msgOf(e) }); }
    }
    await audit('Values restored from backup', st.fileName || (st.backup && st.backup.created), 'Put back the backup\'s values on ' + out.changed + ' records' + (out.failed.length ? '; ' + out.failed.length + ' could not be put back' : ''));
    st.ticked = {};
    return finish(out);
  }

  /* Reads Checkpoint again and says what is still different: the proof the restore did what it said. */
  async function finish(out) {
    say('putMsg', 'Checking the result…');
    try {
      st.live = await Store.load();
      st.plan = Lib.planRestore(st.backup, st.live);
      render();
    } catch (e) { out.checkError = msgOf(e); }
    var s = st.plan ? Lib.summary(st.plan) : null;
    out.stillMissing = s ? s.missing : null; out.stillDifferent = s ? s.different : null;
    var h = '';
    if (out.added != null) h += '<p class="ok">Put back ' + out.added + ' records' + (out.settings ? ' and ' + out.settings + ' settings' : '') + '.</p>';
    if (out.changed != null) h += '<p class="ok">Put the backup\'s values back on ' + out.changed + ' records.</p>';
    if (out.already) h += '<p class="small">' + out.already + ' were already there (someone else put them back first).</p>';
    if (out.snapshot) h += '<p class="small">A copy of Checkpoint as it was before is in your downloads: <b>' + esc(out.snapshot) + '</b>. Keep it until you are happy.</p>';
    if (out.failed.length) h += '<p class="warn">' + out.failed.length + ' could not be put back' + (out.stopped ? ' (it stopped after three in a row)' : '') + ':</p><ul>' + out.failed.slice(0, 20).map(function (f) { return '<li>' + esc(f.register) + ' ' + esc(f.id) + ': ' + esc(f.why) + '</li>'; }).join('') + '</ul>';
    if (s) h += '<p>Checked again against Checkpoint: <b>' + s.missing + '</b> records still missing, <b>' + s.different + '</b> still different (different usually means worked on since the backup).</p>';
    if (out.checkError) h += '<p class="warn">The check afterwards could not run: ' + esc(out.checkError) + '</p>';
    $('done').innerHTML = h; say('putMsg', 'Finished.');
    $('btnPutBack').disabled = !(s && s.missing);
    $('btnPutDiff').disabled = true;
    return out;
  }

  /* ---- Wiring ---- */
  function guard(fn) { return function () { fn().catch(function (e) { say('putMsg', msgOf(e), 'warn'); }); }; }
  async function boot() {
    $('btnSignIn').addEventListener('click', function () {
      var t = $('tenantHint').value.trim();
      try { Graph.setTenantOverride(CL.validTenantHint(t) ? t : ''); } catch (e) { /* ignore */ }
      Graph.signIn({ selectAccount: true }).catch(function (e) { say('compareMsg', msgOf(e), 'warn'); });
    });
    $('btnSite').addEventListener('click', guard(useSite));
    $('file').addEventListener('change', onFile);
    $('btnCompare').addEventListener('click', function () { compare().catch(function () { /* shown */ }); });
    $('btnPutBack').addEventListener('click', guard(putBackMissing));
    $('btnPutDiff').addEventListener('click', guard(putBackTicked));
    var ok = await Graph.init();
    if (ok && Graph.getAccount()) await afterSignIn();
  }
  /* Used by the tests: the same steps the buttons run. */
  window.CheckpointRestore = { loadBackup: loadBackup, compare: compare, putBackMissing: putBackMissing, putBackTicked: putBackTicked, tick: function (reg, i) { st.ticked[reg + '|' + i] = true; }, state: st, snapshotBlob: snapshotBlob, afterSignIn: afterSignIn, ready: null };
  window.CheckpointRestore.ready = boot().catch(function (e) { say('compareMsg', msgOf(e), 'warn'); });
})();
