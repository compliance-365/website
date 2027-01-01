/* Compliance365 free "Check your domain" tool: the checking logic.
 *
 * Plain script (no build step) so the page can load it and the tests can
 * require() it. Everything here is pure except runEmailChecks(), which
 * takes a DNS lookup function so tests can feed it canned answers.
 *
 * What it reads: public DNS records (SPF, DMARC, DKIM, MX) over DNS-over-HTTPS,
 * plus, from our own Lambda, the facts about the website's certificate and
 * HTTPS set-up. It reads nothing private and tests nothing intrusive.
 *
 * Honesty rules baked in:
 *  - DKIM selector names are chosen by the email provider and cannot be
 *    listed. Not finding a key at common names is "not confirmed", never a fail.
 *  - A lookup that fails or times out is "could not check", never a pass or a fail.
 *  - SPF lookup counting follows only the top level, and says so.
 */
(function (root) {
  'use strict';

  var STATUS_ORDER = { fail: 0, warn: 1, unknown: 2, info: 3, pass: 4 };

  /* ---------- domain input ---------- */
  function normaliseDomain(input) {
    var s = String(input == null ? '' : input).trim().toLowerCase();
    if (!s) return { ok: false, message: 'Type your website or email domain, for example example.com.au.' };
    if (s.indexOf('@') !== -1) s = s.slice(s.lastIndexOf('@') + 1); /* an email address: use the part after @ */
    s = s.replace(/^[a-z][a-z0-9+.-]*:\/\//, ''); /* scheme */
    s = s.split(/[\/?#]/)[0]; /* path, query */
    s = s.replace(/:\d+$/, ''); /* port */
    s = s.replace(/\.$/, '');
    if (/^www\./.test(s)) s = s.slice(4);
    if (s.length > 253 || s.length < 4) return { ok: false, message: 'That does not look like a domain name. Try something like example.com.au.' };
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(s) || s.indexOf(':') !== -1) return { ok: false, message: 'Please enter a domain name, not an IP address.' };
    var labels = s.split('.');
    if (labels.length < 2) return { ok: false, message: 'Please include the ending, for example .com.au or .com.' };
    for (var i = 0; i < labels.length; i++) {
      if (!/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(labels[i])) {
        return { ok: false, message: 'That does not look like a domain name. Try something like example.com.au.' };
      }
    }
    if (/^[0-9]+$/.test(labels[labels.length - 1])) return { ok: false, message: 'That does not look like a domain name.' };
    if (/(^|\.)(localhost|local|internal|lan|home|corp|intranet|test|invalid|example)$/.test(s)) {
      return { ok: false, message: 'That is not a public domain name, so we cannot check it.' };
    }
    return { ok: true, domain: s };
  }

  /* ---------- DNS helpers ---------- */
  function txtValue(data) {
    /* DoH returns TXT as one or more quoted chunks: "abc" "def". Join them. */
    var s = String(data == null ? '' : data).trim();
    var chunks = s.match(/"((?:[^"\\]|\\.)*)"/g);
    if (!chunks) return s;
    return chunks.map(function (c) { return c.slice(1, -1).replace(/\\(.)/g, '$1'); }).join('');
  }
  function txtRecords(answer) {
    return ((answer && answer.answers) || []).filter(function (a) { return a.type === 16; }).map(function (a) { return txtValue(a.data); });
  }

  /* ---------- SPF ---------- */
  function checkSpf(records, ctx) {
    var spf = records.filter(function (r) { return /^v=spf1(\s|$)/i.test(r.trim()); });
    var receivesMail = ctx && ctx.receivesMail;
    var base = { id: 'spf', title: 'SPF: who may send email as you', control: 'ISO 27001 A.5.14' };
    if (!spf.length) {
      return Object.assign(base, receivesMail
        ? { status: 'fail', headline: 'No SPF record found.', detail: 'Without SPF, receiving mail systems cannot tell which servers are allowed to send as your domain, so it is easier for someone to send email that looks like it came from you.', fix: 'Publish one SPF record in DNS that lists your email provider (for Microsoft 365 that is include:spf.protection.outlook.com) and every other service that sends email as you, ending in ~all.'+' First list every service that genuinely sends email as you (email provider, invoicing, newsletters, website forms). Move to -all only once you are sure the list is complete, or real email may be blocked.' }
        : { status: 'warn', headline: 'No SPF record found.', detail: 'This domain does not appear to receive email, but without an SPF record anyone can still send email that claims to be from it.', fix: 'If the domain never sends email, publish: v=spf1 -all' });
    }
    if (spf.length > 1) {
      return Object.assign(base, { status: 'fail', headline: 'More than one SPF record found.', detail: 'A domain may have only one SPF record. With two or more, most receivers treat SPF as broken and ignore it.', fix: 'Merge them into a single record.' });
    }
    var rec = spf[0].trim();
    var terms = rec.split(/\s+/).slice(1);
    var all = null, redirect = false, lookups = 0, hasPtr = false;
    terms.forEach(function (t) {
      var m = /^([+\-~?])?all$/i.exec(t);
      if (m) { all = m[1] || '+'; return; }
      if (/^redirect=/i.test(t)) { redirect = true; lookups++; return; }
      if (/^[+\-~?]?(include:|exists:)/i.test(t)) lookups++;
      else if (/^[+\-~?]?(a|mx)(:|\/|$)/i.test(t)) lookups++;
      else if (/^[+\-~?]?ptr(:|$)/i.test(t)) { lookups++; hasPtr = true; }
    });
    var notes = [];
    if (lookups > 10) {
      return Object.assign(base, { status: 'fail', headline: 'The SPF record needs more than 10 DNS lookups.', detail: 'The limit is 10. Past it, receivers return an error and SPF stops working. This record has ' + lookups + ' at the top level alone.', fix: 'Remove providers you no longer use, or replace include: entries with the provider\'s IP ranges.' });
    }
    notes.push('We counted ' + lookups + ' lookup' + (lookups === 1 ? '' : 's') + ' at the top level. We do not follow each provider\'s own includes, so the real total can be higher.');
    if (hasPtr) notes.push('The ptr mechanism is deprecated; remove it.');
    if (all === '+') {
      return Object.assign(base, { status: 'fail', headline: 'The SPF record allows every server (+all).', detail: 'That tells receivers anyone may send as you, which is the same as having no SPF.', fix: 'Replace +all with ~all.'+' First list every service that genuinely sends email as you (email provider, invoicing, newsletters, website forms). Start with ~all, and move to -all only once you are sure the list is complete, or real email may be blocked.' });
    }
    if (all === '?') {
      return Object.assign(base, { status: 'warn', headline: 'The SPF record ends in ?all, which says nothing either way.', detail: notes.join(' '), fix: 'Change ?all to ~all.'+' First list every service that genuinely sends email as you (email provider, invoicing, newsletters, website forms). Start with ~all, and move to -all only once you are sure the list is complete, or real email may be blocked.' });
    }
    if (all === null && !redirect) {
      return Object.assign(base, { status: 'warn', headline: 'The SPF record has no ending (-all or ~all).', detail: 'Without one, receivers have no instruction for mail from servers you did not list. ' + notes.join(' '), fix: 'Add ~all at the end.'+' First list every service that genuinely sends email as you (email provider, invoicing, newsletters, website forms). Start with ~all, and move to -all only once you are sure the list is complete, or real email may be blocked.' });
    }
    if (all === '-') return Object.assign(base, { status: 'pass', headline: 'SPF is set and rejects unlisted senders (-all).', detail: notes.join(' ') });
    if (all === '~') return Object.assign(base, { status: 'pass', headline: 'SPF is set and flags unlisted senders (~all).', detail: 'Soft fail is accepted practice when DMARC is enforced. ' + notes.join(' ') });
    return Object.assign(base, { status: 'pass', headline: 'SPF is set and hands off to another record (redirect).', detail: notes.join(' ') });
  }

  /* ---------- DMARC ---------- */
  function parseTags(rec) {
    var out = {};
    String(rec).split(';').forEach(function (p) {
      var i = p.indexOf('=');
      if (i > 0) out[p.slice(0, i).trim().toLowerCase()] = p.slice(i + 1).trim();
    });
    return out;
  }
  function checkDmarc(records, ctx) {
    var base = { id: 'dmarc', title: 'DMARC: what happens to fake email', control: 'ISO 27001 A.5.14' };
    var d = records.filter(function (r) { return /^v=dmarc1\s*(;|$)/i.test(r.trim()); });
    var receivesMail = ctx && ctx.receivesMail;
    var inherited = ctx && ctx.inheritedFrom ? ' This record is on ' + ctx.inheritedFrom + ' and covers this domain.' : '';
    if (!d.length) {
      return Object.assign(base, { status: receivesMail ? 'fail' : 'warn', headline: 'No DMARC record found.', detail: 'DMARC tells receiving mail systems what to do with email that fails SPF and DKIM. Without it, forged email that claims to be from you is usually delivered.', fix: 'Publish a DMARC record at _dmarc.' + (ctx && ctx.domain ? ctx.domain : 'your-domain') + ', starting with p=none and an address for reports (rua=), then move to p=quarantine and p=reject once your real senders pass.' });
    }
    if (d.length > 1) {
      return Object.assign(base, { status: 'fail', headline: 'More than one DMARC record found.', detail: 'With two or more, receivers ignore DMARC.', fix: 'Keep a single record.' });
    }
    var t = parseTags(d[0]);
    var p = (t.p || '').toLowerCase();
    var pct = t.pct === undefined ? 100 : parseInt(t.pct, 10);
    var notes = [];
    if (!t.rua) notes.push('There is no rua= address, so you are not receiving reports about who sends as you.');
    var sp = (t.sp || '').toLowerCase();
    if (sp && sp !== p && sp === 'none') notes.push('Subdomains use sp=none, so fake mail from subdomains is not blocked.');
    if (['none', 'quarantine', 'reject'].indexOf(p) === -1) {
      return Object.assign(base, { status: 'fail', headline: 'The DMARC record has no valid policy.', detail: 'A DMARC record needs p=none, p=quarantine or p=reject.' + inherited, fix: 'Correct the p= tag.' });
    }
    if (p === 'none') {
      return Object.assign(base, { status: 'warn', headline: 'DMARC is in monitoring mode (p=none).', detail: 'It collects reports but does not stop forged email. That is the right place to start, not to stay.' + inherited + ' ' + notes.join(' '), fix: 'Once your genuine senders pass, move to p=quarantine, then p=reject.' });
    }
    if (isFinite(pct) && pct < 100) {
      return Object.assign(base, { status: 'warn', headline: 'DMARC is enforced on only ' + pct + '% of email (p=' + p + ').', detail: 'The rest is treated as p=none.' + inherited + ' ' + notes.join(' '), fix: 'Raise pct to 100 when you are confident.' });
    }
    return Object.assign(base, { status: 'pass', headline: 'DMARC is enforced (p=' + p + ').', detail: (p === 'quarantine' ? 'Forged email is sent to spam. p=reject is stricter. ' : 'Forged email is rejected. ') + inherited + ' ' + notes.join(' ') });
  }

  /* ---------- DKIM ---------- */
  var DKIM_SELECTORS = ['selector1', 'selector2', 'google', 'default', 'k1', 'k2', 'k3', 's1', 's2', 'dkim', 'mail', 'smtp', 'mandrill', 'mxvault', 'zoho', 'protonmail', 'protonmail2', 'protonmail3', 'sendgrid', 'em', 'everlytickey1', 'cm', 'fm1', 'fm2', 'fm3'];

  function b64len(s) {
    var clean = String(s).replace(/[^A-Za-z0-9+/=]/g, '');
    if (!clean) return 0;
    var pad = (clean.match(/=+$/) || [''])[0].length;
    return Math.floor(clean.length * 3 / 4) - pad;
  }
  function describeKey(rec) {
    var t = parseTags(rec);
    if (!('p' in t)) return null;
    if (t.p === '') return { revoked: true };
    if ((t.k || '').toLowerCase() === 'ed25519') return { bits: 256, type: 'ed25519' };
    var n = b64len(t.p);
    /* An RSA public key in SubjectPublicKeyInfo form is about 94 bytes for 512 bit, 162 for 1024, 294 for 2048. */
    var bits = n <= 110 ? 512 : n <= 200 ? 1024 : n <= 400 ? 2048 : 4096;
    return { bits: bits, type: 'rsa' };
  }
  function checkDkim(found, ctx) {
    var base = { id: 'dkim', title: 'DKIM: your email is signed', control: 'ISO 27001 A.5.14' };
    var good = found.filter(function (f) { return f.key && !f.key.revoked; });
    var hint = ctx && ctx.provider === 'microsoft365'
      ? 'Your mail looks like Microsoft 365. In the Microsoft 365 Defender portal, go to Email and collaboration, Policies, Email authentication settings, DKIM, and check signing is switched on for this domain.'
      : ctx && ctx.provider === 'google'
        ? 'Your mail looks like Google Workspace. In the Google Admin console, go to Apps, Google Workspace, Gmail, Authenticate email, and check DKIM is switched on.'
        : 'Ask your email provider, or look in its admin settings, for the DKIM selector for this domain.';
    if (!good.length) {
      return Object.assign(base, { status: 'unknown', headline: 'We could not confirm DKIM from outside.', detail: 'DKIM keys sit under a selector name that your email provider chooses, and there is no public way to list them. We tried ' + DKIM_SELECTORS.length + ' common names and found none. That does not mean DKIM is off. ' + hint });
    }
    var weakest = good.reduce(function (m, f) { return Math.min(m, f.key.bits); }, 9999);
    var names = good.map(function (f) { return f.selector; }).join(', ');
    if (weakest < 1024) {
      return Object.assign(base, { status: 'fail', headline: 'A DKIM key is shorter than 1024 bits.', detail: 'Selector ' + names + '. Keys this short can be broken.', fix: 'Replace it with a 2048-bit key.' });
    }
    if (weakest === 1024) {
      return Object.assign(base, { status: 'warn', headline: 'DKIM found, with a 1024-bit key.', detail: 'Selector ' + names + '. 1024-bit keys still work but 2048-bit is the current recommendation. We only saw the selectors we tried, so other keys may exist.', fix: 'Rotate to a 2048-bit key at your next convenient change.' });
    }
    return Object.assign(base, { status: 'pass', headline: 'DKIM keys found (selector ' + names + ').', detail: 'We only know about the selectors we tried. This does not confirm that every system that sends as you signs its email.' });
  }

  function providerFromMx(mxHosts) {
    var s = (mxHosts || []).join(' ').toLowerCase();
    if (/mail\.protection\.outlook\.com/.test(s)) return 'microsoft365';
    if (/(aspmx\.l\.google\.com|googlemail\.com|\.google\.com)/.test(s)) return 'google';
    return mxHosts && mxHosts.length ? 'other' : 'none';
  }

  /* ---------- the email checks, end to end ---------- */
  /* lookup(name, type) -> Promise<{ status, answers:[{type,data}] }> ; rejects on network failure. */
  function runEmailChecks(domain, lookup) {
    var safe = function (name, type) {
      return lookup(name, type).then(function (r) { return { ok: true, r: r }; }, function () { return { ok: false }; });
    };
    var out = [];
    return Promise.all([
      safe(domain, 'MX'),
      safe(domain, 'TXT'),
      safe('_dmarc.' + domain, 'TXT')
    ]).then(function (res) {
      var mx = res[0], txt = res[1], dm = res[2];
      if (mx.ok && mx.r.status === 3 && txt.ok && txt.r.status === 3) {
        return { notFound: true, results: [] };
      }
      var mxHosts = mx.ok ? (mx.r.answers || []).filter(function (a) { return a.type === 15; }).map(function (a) { return String(a.data).split(/\s+/).pop().replace(/\.$/, ''); }) : [];
      var nullMx = mx.ok && (mx.r.answers || []).some(function (a) { return a.type === 15 && /^\s*0\s+\.?\s*$/.test(String(a.data)); });
      var receivesMail = mx.ok ? (mxHosts.length > 0 && !nullMx) : true;
      var provider = mx.ok ? providerFromMx(nullMx ? [] : mxHosts) : 'unknown';
      var ctx = { receivesMail: receivesMail, provider: provider, domain: domain };

      var unavailable = function (id, title) {
        return { id: id, title: title, control: 'ISO 27001 A.5.14', status: 'unknown', headline: 'We could not check this just now.', detail: 'The DNS lookup failed or timed out. Try again in a minute.' };
      };

      out.push(mx.ok
        ? (receivesMail
          ? { id: 'mx', title: 'Email: where your mail is handled', status: 'info', headline: provider === 'microsoft365' ? 'Mail is handled by Microsoft 365.' : provider === 'google' ? 'Mail is handled by Google Workspace.' : 'Mail is handled by ' + mxHosts.slice(0, 2).join(', ') + '.', detail: '' }
          : { id: 'mx', title: 'Email: where your mail is handled', status: 'info', headline: 'This domain does not receive email.', detail: 'Domains that send no email should still publish SPF and DMARC records that say so, because attackers like to forge them.' })
        : { id: 'mx', title: 'Email: where your mail is handled', status: 'unknown', headline: 'We could not look up mail servers just now.', detail: '' });

      out.push(txt.ok ? checkSpf(txtRecords(txt.r), ctx) : unavailable('spf', 'SPF: who may send email as you'));

      var dmarcStep = dm.ok ? Promise.resolve({ recs: txtRecords(dm.r), inheritedFrom: '' }) : Promise.resolve(null);
      dmarcStep = dmarcStep.then(function (d) {
        if (!d) return null;
        var has = d.recs.some(function (r) { return /^v=dmarc1/i.test(r.trim()); });
        var labels = domain.split('.');
        if (has || labels.length < 3) return d;
        var parent = labels.slice(1).join('.');
        return safe('_dmarc.' + parent, 'TXT').then(function (p) {
          if (p.ok && txtRecords(p.r).some(function (r) { return /^v=dmarc1/i.test(r.trim()); })) {
            return { recs: txtRecords(p.r), inheritedFrom: parent };
          }
          return d;
        });
      });

      var dkimStep = Promise.all(DKIM_SELECTORS.map(function (sel) {
        return safe(sel + '._domainkey.' + domain, 'TXT').then(function (r) {
          if (!r.ok) return null;
          var recs = txtRecords(r.r).filter(function (x) { return /(^|;)\s*(v=dkim1|p=)/i.test(x); });
          return recs.length ? { selector: sel, key: describeKey(recs[0]) } : null;
        });
      })).then(function (all) { return all.filter(Boolean); });

      return Promise.all([dmarcStep, dkimStep]).then(function (x) {
        var d = x[0];
        out.push(d ? checkDmarc(d.recs, { receivesMail: receivesMail, inheritedFrom: d.inheritedFrom, domain: domain }) : unavailable('dmarc', 'DMARC: what happens to fake email'));
        out.push(receivesMail || x[1].length ? checkDkim(x[1], ctx) : { id: 'dkim', title: 'DKIM: your email is signed', control: 'ISO 27001 A.5.14', status: 'info', headline: 'Not needed for a domain that sends no email.', detail: '' });
        return { notFound: false, provider: provider, results: out };
      });
    });
  }

  /* ---------- website certificate and HTTPS (facts come from our Lambda) ---------- */
  function checkWebsite(facts) {
    var ctl = 'ISO 27001 A.8.24';
    var out = [];
    if (facts && facts.error === 'not-public') {
      return [{ id: 'cert', title: 'Website certificate', control: ctl, status: 'info', headline: 'We did not check the website.', detail: 'The name points at an address that is not on the public internet, so we do not connect to it.' }];
    }
    if (!facts || facts.error === 'no-address') {
      return [{ id: 'cert', title: 'Website certificate', control: ctl, status: 'info', headline: 'No website found at this name.', detail: 'The domain has no web address (A or AAAA record), so there is no certificate to check. That is normal for a domain used only for email.' }];
    }
    var h = facts.https || {};
    if (!h.reachable) {
      return [{ id: 'cert', title: 'Website certificate', control: ctl, status: 'unknown', headline: 'We could not make a secure connection to ' + (facts.host || 'the website') + '.', detail: 'Either the site does not offer HTTPS on port 443, it blocked us, or it timed out (' + (h.error || 'no detail') + '). We cannot tell which from here, so we have not scored it.' }];
    }
    if (!h.authorized) {
      var why = String(h.authError || '');
      var msg = /EXPIRED/i.test(why) ? 'The certificate has expired.'
        : /SELF.SIGNED|DEPTH_ZERO/i.test(why) ? 'The certificate is self-signed, so browsers will warn visitors.'
        : /HOSTNAME|ALTNAME|MISMATCH/i.test(why) ? 'The certificate was issued for a different name than this website.'
        : /UNABLE_TO_VERIFY|ISSUER|INCOMPLETE/i.test(why) ? 'The certificate chain is incomplete or not from an authority browsers trust.'
        : 'The certificate is not trusted (' + (why || 'unknown reason') + ').';
      out.push({ id: 'cert', title: 'Website certificate', control: ctl, status: 'fail', headline: msg, detail: 'Visitors will see a security warning, and the connection cannot be relied on.', fix: 'Get a certificate from a recognised authority for this exact name, and install the full chain.' });
    } else {
      var d = h.daysLeft;
      var issuer = h.issuer ? ' Issued by ' + h.issuer + '.' : '';
      if (typeof d === 'number' && d < 0) out.push({ id: 'cert', title: 'Website certificate', control: ctl, status: 'fail', headline: 'The certificate has expired.', detail: '', fix: 'Renew it now.' });
      else if (typeof d === 'number' && d <= 14) out.push({ id: 'cert', title: 'Website certificate', control: ctl, status: 'fail', headline: 'The certificate expires in ' + d + ' day' + (d === 1 ? '' : 's') + '.', detail: issuer, fix: 'Renew it, and set up automatic renewal if you can.' });
      else if (typeof d === 'number' && d <= 30) out.push({ id: 'cert', title: 'Website certificate', control: ctl, status: 'warn', headline: 'The certificate expires in ' + d + ' days.', detail: issuer, fix: 'Check that renewal is set up and working.' });
      else out.push({ id: 'cert', title: 'Website certificate', control: ctl, status: 'pass', headline: 'The certificate is valid and trusted' + (typeof d === 'number' ? ', with ' + d + ' days left.' : '.'), detail: issuer.trim() });
    }
    if (h.protocol) {
      var ok13 = /1\.3/.test(h.protocol), ok12 = /1\.2/.test(h.protocol);
      out.push({ id: 'tls', title: 'Encryption strength', control: ctl, status: ok13 || ok12 ? 'pass' : 'warn', headline: 'The connection negotiated ' + h.protocol.replace('TLSv', 'TLS ') + '.', detail: 'We only test the modern protocols a current browser would use. We do not test whether old, weak versions are still switched on.' });
    }
    if (h.keyBits && h.keyType === 'RSA' && h.keyBits < 2048) {
      out.push({ id: 'key', title: 'Certificate key size', control: ctl, status: 'fail', headline: 'The certificate uses a ' + h.keyBits + '-bit RSA key.', detail: '', fix: 'Reissue it with a 2048-bit or larger key.' });
    }
    var r = facts.httpRedirect || {};
    if (r.reachable === false) {
      out.push({ id: 'redirect', title: 'Sending visitors to the secure site', control: 'ISO 27001 A.8.9', status: 'info', headline: 'Plain http:// does not answer.', detail: 'That is acceptable, but a visitor who types http:// may get an error instead of the secure site.' });
    } else if (r.reachable && r.toHttps) {
      out.push({ id: 'redirect', title: 'Sending visitors to the secure site', control: 'ISO 27001 A.8.9', status: 'pass', headline: 'http:// redirects to https://.', detail: '' });
    } else if (r.reachable) {
      out.push({ id: 'redirect', title: 'Sending visitors to the secure site', control: 'ISO 27001 A.8.9', status: 'fail', headline: 'http:// does not redirect to https://.', detail: 'Anyone who types or follows an http:// link gets an unencrypted page' + (r.status ? ' (status ' + r.status + ')' : '') + '.', fix: 'Add a permanent redirect from http to https.' });
    }
    var s = facts.hsts || {};
    if (s.present) {
      var weak = typeof s.maxAge === 'number' && s.maxAge < 15552000;
      out.push({ id: 'hsts', title: 'HSTS: browsers always use the secure site', control: 'ISO 27001 A.8.9', status: weak ? 'warn' : 'pass', headline: weak ? 'HSTS is on but the lifetime is short (' + Math.round(s.maxAge / 86400) + ' days).' : 'HSTS is on.', detail: (weak ? 'Six months or more is the usual recommendation.' : '') + (facts.hstsFrom ? (weak ? ' ' : '') + 'Found on ' + facts.hstsFrom + '. The address without www did not send its own.' : ''), fix: weak ? 'Raise max-age to at least 15552000.' : undefined });
    } else if (h.reachable) {
      out.push({ id: 'hsts', title: 'HSTS: browsers always use the secure site', control: 'ISO 27001 A.8.9', status: 'warn', headline: 'HSTS is not set.', detail: 'Without it, a browser will still try plain http:// first on a visitor\'s first visit.', fix: 'Add the Strict-Transport-Security header once https works everywhere on the site.' });
    }
    if (facts.host && facts.requestedHost && facts.host !== facts.requestedHost) {
      out[0].detail = ((out[0].detail || '') + ' We checked ' + facts.host + ' because ' + facts.requestedHost + ' has no website address.').trim();
    }
    return out;
  }

  /* ---------- summary ---------- */
  function summarise(results) {
    var c = { fail: 0, warn: 0, unknown: 0, pass: 0, info: 0 };
    results.forEach(function (r) { c[r.status] = (c[r.status] || 0) + 1; });
    var headline;
    if (c.fail) headline = c.fail + ' thing' + (c.fail === 1 ? '' : 's') + ' to fix' + (c.warn ? ' and ' + c.warn + ' to improve.' : '.');
    else if (c.warn) headline = c.warn + ' thing' + (c.warn === 1 ? '' : 's') + ' to improve.';
    else if (c.unknown) headline = 'Nothing wrong found, but some checks could not be completed.';
    else headline = 'Nothing wrong found in the checks we can make from outside.';
    return { counts: c, headline: headline };
  }
  function sortResults(results) {
    return results.slice().sort(function (a, b) { return (STATUS_ORDER[a.status] - STATUS_ORDER[b.status]); });
  }

  /* ---------- the lead message (kept short, no private data beyond what was typed) ---------- */
  function leadMessage(domain, results) {
    var s = summarise(results);
    var lines = ['Ran the free domain check on ' + domain + '.', s.headline];
    results.forEach(function (r) { if (r.status === 'fail' || r.status === 'warn') lines.push('- ' + r.status.toUpperCase() + ': ' + r.title + ' (' + r.headline + ')'); });
    return lines.join('\n');
  }


  /* ---------- the report (plain words for a boss and for an IT provider) ---------- */
  var WHY = {
    spf: 'SPF is the list of servers allowed to send email as your domain. A missing or loose list makes it easier for a criminal to send email that looks like it came from you.',
    dmarc: 'DMARC tells the people you email what to do with messages that fail the checks. It is the setting that stops forged invoices and "urgent" requests in your name from reaching your customers.',
    dkim: 'DKIM adds a signature to your email so the receiver can tell it was really sent by you and not changed on the way.',
    mx: 'These records say where your email is delivered. They tell us which email service you use, so the advice above fits it.',
    cert: 'The website certificate is what lets a visitor\'s browser trust your site and keep their connection private. A bad or expired one shows a warning page that sends customers away.',
    tls: 'The version of the encryption your website offers. Old versions can be broken, and browsers are dropping them.',
    key: 'The strength of the certificate\'s key. A weak key can be broken by a determined attacker.',
    redirect: 'If someone types your address without https, they should be sent to the secure site. If not, they can end up on a page that is not private.',
    hsts: 'HSTS tells a browser to always use the secure site, after the first visit. It closes the small gap that remains when someone types a plain http address.'
  };
  function controlLabel(c) { return c ? String(c).replace(/^ISO 27001 /, 'Related ISO 27001 control: ') : ''; }
  function reportModel(domain, results, when) {
    var s = summarise(results);
    var sorted = sortResults(results);
    var LABEL = { pass: 'Good', warn: 'Improve', fail: 'Fix', unknown: 'Could not check', info: 'Note' };
    var items = sorted.map(function (r) {
      return { status: r.status, label: LABEL[r.status] || 'Note', title: r.title, headline: r.headline, why: WHY[r.id] || '', detail: r.detail || '', fix: r.fix || '', control: controlLabel(r.control) };
    });
    var todo = sorted.filter(function (r) { return (r.status === 'fail' || r.status === 'warn') && r.fix; }).map(function (r) { return { status: r.status, title: r.title, fix: r.fix }; });
    var unknown = sorted.filter(function (r) { return r.status === 'unknown'; }).map(function (r) { return r.title; });
    var bossLine;
    if (s.counts.fail) bossLine = 'In short: there ' + (s.counts.fail === 1 ? 'is 1 setting' : 'are ' + s.counts.fail + ' settings') + ' that should be fixed. Most are quick changes for whoever looks after your email and website.';
    else if (s.counts.warn) bossLine = 'In short: nothing is broken, but ' + (s.counts.warn === 1 ? '1 setting' : s.counts.warn + ' settings') + ' could be tighter. These are quick changes for whoever looks after your email and website.';
    else if (s.counts.unknown) bossLine = 'In short: nothing wrong was found, but some checks could not be completed, so this is not a clean bill of health.';
    else bossLine = 'In short: the public settings we can check look right. That is good, but it is only a small part of your security.';
    return { domain: domain, date: when || '', headline: s.headline, counts: s.counts, bossLine: bossLine, items: items, todo: todo, unknown: unknown, cta: ctaFor(results) };
  }
  /* The button beside the results. It has to make sense when nothing is wrong. */
  function ctaFor(results) {
    var s = summarise(results);
    if (s.counts.fail || s.counts.warn) return { heading: 'Want help fixing these?', button: 'Book a call', note: 'A short call, no obligation. We can explain each result and tell you what to ask your IT provider to change.' };
    if (s.counts.unknown) return { heading: 'Want help checking the rest?', button: 'Book a call', note: 'A short call, no obligation. We can help confirm the parts this tool could not check.' };
    return { heading: 'Want to check the rest of your security?', button: 'Book a call', note: 'These settings look right. A short call, no obligation, can cover the parts a public check cannot see.' };
  }

  var api = {
    normaliseDomain: normaliseDomain, txtValue: txtValue, checkSpf: checkSpf, checkDmarc: checkDmarc, checkDkim: checkDkim,
    describeKey: describeKey, providerFromMx: providerFromMx, runEmailChecks: runEmailChecks, checkWebsite: checkWebsite,
    summarise: summarise, sortResults: sortResults, reportModel: reportModel, controlLabel: controlLabel, ctaFor: ctaFor, leadMessage: leadMessage, DKIM_SELECTORS: DKIM_SELECTORS
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.C365DomainCheck = api;
})(typeof window !== 'undefined' ? window : globalThis);
