/* ============================================================
   Checkpoint restore tool: the logic that needs no browser or sign-in.
   ------------------------------------------------------------
   A Checkpoint backup (checkpoint-backup-YYYY-MM-DD.zip) holds
   checkpoint-backup.json: every register's records and the settings.
   This file reads that zip, checks it really is a backup, and works out
   what a restore would do, record by record, WITHOUT writing anything:

     missing    in the backup, not in Checkpoint now  -> put back
     different  in both, with different values        -> report, and only
                                                         put back if chosen
     same       in both, identical
     newer      in Checkpoint now, not in the backup   -> never touched

   Nothing here deletes anything. The page (restore.js) does the writing,
   one record at a time, through Checkpoint's own store.js, so every
   record is saved exactly as the app itself would save it.
   Loaded by the page and by the tests (Node: require()).
   ============================================================ */
(function (root) {
  'use strict';

  /* ---- Reading the zip ----
     Checkpoint writes its zips "stored" (not compressed), but a backup that
     has been unzipped and re-zipped on a Mac or in Windows is compressed,
     so both are read. inflate (bytes -> bytes) is only needed for those. */
  function u16(b, o) { return b[o] | (b[o + 1] << 8); }
  function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }
  async function readZip(bytes, inflate) {
    var b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    var eocd = -1, i;
    for (i = b.length - 22; i >= Math.max(0, b.length - 22 - 65535); i--) {
      if (b[i] === 0x50 && b[i + 1] === 0x4b && b[i + 2] === 5 && b[i + 3] === 6) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('This is not a zip file.');
    var count = u16(b, eocd + 10), at = u32(b, eocd + 16), files = {}, dec = new TextDecoder();
    for (i = 0; i < count; i++) {
      if (u32(b, at) !== 0x02014b50) throw new Error('The zip file is damaged.');
      var method = u16(b, at + 10), csize = u32(b, at + 20), nlen = u16(b, at + 28), xlen = u16(b, at + 30), clen = u16(b, at + 32), loc = u32(b, at + 42);
      var name = dec.decode(b.subarray(at + 46, at + 46 + nlen));
      if (u32(b, loc) !== 0x04034b50) throw new Error('The zip file is damaged.');
      var start = loc + 30 + u16(b, loc + 26) + u16(b, loc + 28);
      var raw = b.subarray(start, start + csize);
      if (name.charAt(name.length - 1) !== '/') {
        if (method === 0) files[name] = raw;
        else if (method === 8 && inflate) files[name] = await inflate(raw);
        else throw new Error('The zip uses a compression this tool cannot read (' + method + ').');
      }
      at += 46 + nlen + xlen + clen;
    }
    return files;
  }

  /* ---- Checking it is a backup ---- */
  function parseBackup(files) {
    var f = files && files['checkpoint-backup.json'];
    if (!f) throw new Error('This zip has no checkpoint-backup.json, so it is not a Checkpoint backup.');
    var j;
    try { j = JSON.parse(new TextDecoder().decode(f)); } catch (e) { throw new Error('checkpoint-backup.json could not be read.'); }
    if (!j || j.format !== 'checkpoint-backup') throw new Error('checkpoint-backup.json is not in the Checkpoint backup format.');
    if (j.formatVersion !== 1) throw new Error('This backup is format ' + j.formatVersion + ', which this tool does not know. Ask Compliance365 for a newer tool.');
    if (!j.registers || typeof j.registers !== 'object') throw new Error('The backup holds no registers.');
    return { created: j.created || '', source: j.source || '', appVersion: j.appVersion || '', client: j.client || '', counts: j.counts || {}, registers: j.registers, settings: j.settings || {} };
  }

  /* ---- The registers ----
     key       the backup's name for it (and the store's, S[key])
     add/upd   store.js functions that save a new record / change one
     bulk      the store adds these in one call: add(rows)
     idOf      how a record is told apart
     put       'add'  : missing records are added; 'update': rows always exist
                        (controls, clauses), so only their values are put back
     Not restored, on purpose: scans (history of Microsoft 365 checks) and the
     activity log (a chain of signed entries: writing old entries back would
     break the chain). Both stay in the backup. */
  function idOf(r) { return r && r.id != null ? String(r.id) : ''; }
  function fwIdOf(r) { return r && r.id != null ? (r.fw || 'iso27001') + '|' + r.id : ''; }
  var REGISTERS = [
    { key: 'risks', label: 'Risks', put: 'add', add: 'addRisk', upd: 'updateRisk', idOf: idOf },
    { key: 'opportunities', label: 'Opportunities', put: 'add', add: 'addRisk', upd: 'updateRisk', idOf: idOf },
    { key: 'actions', label: 'Actions', put: 'add', add: 'addAction', upd: 'updateAction', idOf: idOf },
    { key: 'actionUpdates', label: 'Action progress notes', put: 'add', add: 'addActionUpdate', upd: null, idOf: idOf },
    { key: 'controls', label: 'Controls (Annex A and the other frameworks)', put: 'update', upd: 'updateControl', idOf: fwIdOf },
    { key: 'clauses', label: 'Management system clauses', put: 'update', upd: 'updateClause', idOf: fwIdOf },
    { key: 'vendors', label: 'Suppliers', put: 'add', add: 'addVendor', upd: 'updateVendor', idOf: idOf },
    { key: 'assets', label: 'Assets', put: 'add', add: 'addAsset', upd: 'updateAsset', idOf: idOf },
    { key: 'legal', label: 'Legal and contract requirements', put: 'add', add: 'addLegal', upd: 'updateLegal', idOf: idOf },
    { key: 'aiSystems', label: 'AI systems', put: 'add', add: 'addAiSystem', upd: 'updateAiSystem', idOf: idOf },
    { key: 'incidents', label: 'Incidents', put: 'add', add: 'addIncident', upd: 'updateIncident', idOf: idOf },
    { key: 'audits', label: 'Internal audits', put: 'add', add: 'addAudit', upd: 'updateAudit', idOf: idOf },
    { key: 'reviews', label: 'Management reviews', put: 'add', add: 'addReview', upd: 'updateReview', idOf: idOf },
    { key: 'objectives', label: 'Objectives', put: 'add', add: 'addObjective', upd: 'updateObjective', idOf: idOf },
    { key: 'calendar', label: 'Compliance calendar', put: 'add', add: 'addCalendarItem', upd: 'updateCalendarItem', idOf: idOf },
    { key: 'training', label: 'Training records', put: 'add', add: 'addTrainingAssignments', bulk: true, upd: 'updateTrainingRecord', idOf: idOf },
    { key: 'attestations', label: 'Policy acknowledgements', put: 'add', add: 'addAttestations', bulk: true, upd: 'updateAttestation', idOf: idOf },
    { key: 'answers', label: 'Questionnaire answer library', put: 'add', add: 'addAnswer', upd: 'updateAnswer', idOf: idOf }
  ];
  /* In the backup but never written back by this tool. */
  var KEPT_ONLY = [
    { key: 'scans', label: 'Microsoft 365 check history' },
    { key: 'auditLog', label: 'Activity log' },
    { key: 'documentRegister', label: 'Document register (the files themselves are in SharePoint)' }
  ];
  /* Settings never written back: the signed licence file is checked against
     the tenant by the app itself, and these are bookkeeping of the backup. */
  var SETTINGS_SKIP = /^(entitlementFile|backupLast\w*|backupEnabled)$/;

  /* ---- Comparing two records ----
     Only the fields the backup holds are compared: a column added since the
     backup is not a difference. Blank, null and missing are the same thing. */
  function plain(v) {
    if (v === undefined || v === null || v === '') return '';
    if (Array.isArray(v)) return v.length ? '[' + v.map(plain).join(',') + ']' : '';
    if (typeof v === 'object') {
      var ks = Object.keys(v).filter(function (k) { return k.charAt(0) !== '_' && k.charAt(0) !== '@' && plain(v[k]) !== ''; }).sort();
      return ks.length ? '{' + ks.map(function (k) { return JSON.stringify(k) + ':' + plain(v[k]); }).join(',') + '}' : '';
    }
    if (typeof v === 'boolean') return v ? 'true' : '';
    return String(v);
  }
  /* Controls: SharePoint holds a title to 255 characters, so the app shows the full title from its own copy, and the 30 withdrawn
     ISM rows carry in-memory-only fields (withdrawnIsm, and the Applicable and Justification the app derives from it). None of
     those is a saved value, so none is a difference (found on the first real-tenant run, 26 Dec 2026: 167 false differences). */
  function ignoredFor(key, rec) {
    if (key !== 'controls' && key !== 'clauses') return null;
    return function (k) { return k === 't' || k === 'withdrawnIsm' || (rec && rec.withdrawnIsm && (k === 'app' || k === 'just')); };
  }
  function differingFields(backupRec, liveRec, key) {
    var out = [], skip = ignoredFor(key, backupRec);
    Object.keys(backupRec || {}).forEach(function (k) {
      if (k.charAt(0) === '_' || k.charAt(0) === '@') return;
      if (skip && skip(k)) return;
      if (plain(backupRec[k]) !== plain(liveRec ? liveRec[k] : undefined)) out.push(k);
    });
    return out;
  }

  /* ---- What a restore would do ----
     backupRegs: the backup's registers. live: Checkpoint now (S). Returns
     { registers: [ { key, label, put, inBackup, inLive, missing: [rec],
     different: [{ id, backup, live, fields }], same, newer, noId } ],
     kept: [{ key, label, count }], settings: { missing: [{key,value}],
     different: [key], same } } */
  function planRestore(backup, live) {
    var regs = (backup && backup.registers) || {}, L = live || {};
    var out = REGISTERS.map(function (def) {
      var b = Array.isArray(regs[def.key]) ? regs[def.key] : [], l = Array.isArray(L[def.key]) ? L[def.key] : [];
      var liveById = {}, seen = {};
      l.forEach(function (r) { var id = def.idOf(r); if (id && !liveById[id]) liveById[id] = r; });
      var res = { key: def.key, label: def.label, put: def.put, inBackup: b.length, inLive: l.length, missing: [], different: [], same: 0, newer: 0, noId: 0, repeated: 0 };
      b.forEach(function (rec) {
        var id = def.idOf(rec);
        if (!id) { res.noId++; return; }
        if (seen[id]) { res.repeated++; return; }
        seen[id] = true;
        var cur = liveById[id];
        if (!cur) { res.missing.push(rec); return; }
        var fields = differingFields(rec, cur, def.key);
        if (fields.length) res.different.push({ id: id, backup: rec, live: cur, fields: fields });
        else res.same++;
      });
      Object.keys(liveById).forEach(function (id) { if (!seen[id]) res.newer++; });
      /* A control or clause row that is gone is reported, never invented: Checkpoint makes these itself when it opens. */
      if (def.put !== 'add') { res.notPutBack = res.missing; res.missing = []; } else res.notPutBack = [];
      return res;
    });
    var bs = backup && backup.settings || {}, ls = (L && L.settings) || {}, sm = [], sd = [], ss = 0;
    Object.keys(bs).forEach(function (k) {
      if (SETTINGS_SKIP.test(k)) return;
      if (ls[k] === undefined || ls[k] === null) sm.push({ key: k, value: bs[k] });
      else if (plain(ls[k]) !== plain(bs[k])) sd.push(k);
      else ss++;
    });
    return {
      registers: out,
      kept: KEPT_ONLY.map(function (k) { return { key: k.key, label: k.label, count: Array.isArray(regs[k.key]) ? regs[k.key].length : 0 }; }),
      settings: { missing: sm, different: sd, same: ss }
    };
  }

  /* The fields to put on a live record to bring it back to the backup:
     only those that differ, taken from the backup's copy. */
  function valuesToPutBack(item) {
    var o = {};
    item.fields.forEach(function (k) { o[k] = JSON.parse(JSON.stringify(item.backup[k] === undefined ? '' : item.backup[k])); });
    return o;
  }

  /* One record order that keeps every link whole: an action before its notes. */
  var ORDER = ['risks', 'opportunities', 'actions', 'actionUpdates', 'vendors', 'assets', 'legal', 'aiSystems', 'incidents', 'audits', 'reviews', 'objectives', 'calendar', 'answers', 'training', 'attestations'];
  function putOrder(plan) {
    return ORDER.map(function (k) { return plan.registers.filter(function (r) { return r.key === k; })[0]; }).filter(Boolean);
  }

  /* A short line for a person: what is in the plan. */
  function summary(plan) {
    var miss = 0, diff = 0;
    plan.registers.forEach(function (r) { miss += r.missing.length; diff += r.different.length; });
    return { missing: miss + plan.settings.missing.length, different: diff };
  }

  var api = { readZip: readZip, parseBackup: parseBackup, REGISTERS: REGISTERS, KEPT_ONLY: KEPT_ONLY, SETTINGS_SKIP: SETTINGS_SKIP, plain: plain, differingFields: differingFields, planRestore: planRestore, valuesToPutBack: valuesToPutBack, putOrder: putOrder, summary: summary };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CheckpointRestoreLib = api;
})(typeof window !== 'undefined' ? window : this);
