/* Checkpoint — today's date where the organisation is, for the
 * scheduled monitor and the submit Functions, which run in Azure on UTC.
 * todayInZone is a copy of the same function in public/checkpoint/lib.js
 * (the Function and the browser share no module);
 * test/monitor-local-date-1249.test.mjs fails if they differ.
 * The zone comes from the CHECKPOINT_TIME_ZONE app setting (an IANA name,
 * set at deployment), Australia/Brisbane when it is not set.
 */
  function todayInZone(tz, d) {
    var x = d instanceof Date ? d : new Date();
    if (isNaN(x)) return '';
    var zone = tz || 'Australia/Brisbane';
    var parts;
    try { parts = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(x); }
    catch (e) { parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Brisbane', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(x); }
    var get = function (t) { var p = parts.find(function (q) { return q.type === t; }); return p ? p.value : ''; };
    return get('year') + '-' + get('month') + '-' + get('day');
  }

function today(d) { return todayInZone(process.env.CHECKPOINT_TIME_ZONE || '', d); }

module.exports = { todayInZone, today };
