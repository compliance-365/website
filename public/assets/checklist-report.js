/* Compliance365 readiness checklist report: one PDF design for every
   checklist. Each checklist page gathers its answers and calls
   window.c365ChecklistReport(data); this file draws the report with
   jsPDF (already loaded by the page) in the brand fonts and colours.

   Fonts: jsPDF cannot read woff2 or variable fonts, so static Latin
   instances of Manrope (400, 700) and Bricolage Grotesque (700) sit in
   /assets/fonts/pdf/ (SIL Open Font License, copies alongside). They are
   fetched once, as soon as this script loads; if they cannot be fetched
   the report falls back to Helvetica rather than failing.

   data = {
     title, framework, fileStem,            e.g. 'IS18 readiness report', 'IS18', 'is18_readiness_'
     org, contact, details: [[label, value]],
     score, answered, total, band: { label, desc },
     groups: [{ key, title, pct }],         pct null when nothing answered
     questions: [{ id, group, label, value }]  value 2 yes, 1 partial, 0 no, undefined unanswered
   }
   Guidance (why it matters, what good looks like) is read from the page's
   <script type="application/json" id="cl-guidance">, keyed by question id. */
(function () {
  var FONT_BASE = '/assets/fonts/pdf/';
  var FONTS = [
    ['manrope-regular.ttf', 'Manrope', 'normal'],
    ['manrope-bold.ttf', 'Manrope', 'bold'],
    ['bricolage-bold.ttf', 'Bricolage', 'bold']
  ];
  var fontData = null;
  function b64(buf) {
    var bytes = new Uint8Array(buf), s = '', CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return btoa(s);
  }
  var fontsReady = Promise.all(FONTS.map(function (f) {
    return fetch(FONT_BASE + f[0]).then(function (r) { if (!r.ok) throw new Error(f[0]); return r.arrayBuffer(); }).then(b64);
  })).then(function (list) { fontData = list; }).catch(function () { fontData = null; });

  var C = {
    ink: [11, 11, 12], paper: [250, 247, 241], accent: [190, 74, 30], accentInk: [166, 58, 18],
    peach: [240, 169, 127], tint: [251, 239, 232], track: [237, 232, 224], rule: [221, 216, 207],
    sub: [87, 83, 75], muted: [107, 104, 96], green: [4, 106, 78], greenTint: [226, 241, 235],
    amber: [214, 150, 38], amberInk: [146, 98, 0], amberTint: [253, 243, 222], white: [255, 255, 255]
  };
  var W = 210, H = 297, M = 18, CW = W - 2 * M;

  function colFor(p) { return p == null ? C.muted : p >= 75 ? C.green : p >= 50 ? C.amber : C.accent; }
  function inkFor(p) { return p == null ? C.muted : p >= 75 ? C.green : p >= 50 ? C.amberInk : C.accentInk; }

  /* jsPDF is served from this site (/assets/vendor/) and loaded only when
     it is first needed: on the first answer, or when the report is asked
     for. Nothing is fetched from a third party. */
  var libP = null, shots = null;
  function loadLib() {
    if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve();
    if (libP) return libP;
    libP = new Promise(function (res, rej) {
      var el = document.createElement('script');
      el.src = '/assets/vendor/jspdf.umd.min.js';
      el.onload = function () { res(); };
      el.onerror = function () { libP = null; rej(new Error('jspdf')); };
      document.head.appendChild(el);
    });
    return libP;
  }
  document.addEventListener('click', function (e) {
    if (e.target && e.target.closest && e.target.closest('.opt')) loadLib().catch(function () {});
  }, { passive: true });
  /* Three sample screens from the Checkpoint demo, for the "what a managed
     register looks like" page. If they cannot be fetched the page is left out. */
  var SHOTS = [['scan', 'Scan'], ['risks', 'Risks'], ['actions', 'Actions']];
  function loadShots() {
    return Promise.all(SHOTS.map(function (sh) {
      return fetch('/assets/checkpoint-story/' + sh[0] + '-pdf.jpg').then(function (r) { if (!r.ok) throw new Error(sh[0]); return r.blob(); }).then(function (b) {
        return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = rej; fr.readAsDataURL(b); });
      });
    })).catch(function () { return null; });
  }
  window.c365ChecklistReport = function (data) {
    return Promise.all([loadLib(), fontsReady, loadShots()]).then(function (r) { shots = r[2]; build(window.jspdf.jsPDF, data); }).catch(function () {
      alert('We could not build the PDF just now. Please try again, or email info@compliance365.com.au and we will send your report.');
    });
  };

  function build(JS, d) {
    var doc = new JS('p', 'mm', 'a4');
    var BODY = 'helvetica', HEAD = 'helvetica';
    if (fontData) {
      FONTS.forEach(function (f, i) { doc.addFileToVFS(f[0], fontData[i]); doc.addFont(f[0], f[1], f[2]); });
      BODY = 'Manrope'; HEAD = 'Bricolage';
    }
    var guide = {};
    try { guide = JSON.parse((document.getElementById('cl-guidance') || {}).textContent || '{}'); } catch (e) { guide = {}; }

    function font(fam, style, size, col) { doc.setFont(fam, style); doc.setFontSize(size); doc.setTextColor.apply(doc, col || C.ink); }
    function fill(col) { doc.setFillColor.apply(doc, col); }
    function draw(col) { doc.setDrawColor.apply(doc, col); }
    function spaced(text, x, y, sp) { doc.setCharSpace(sp || 0); doc.text(text, x, y); doc.setCharSpace(0); }
    /* An arc as a polyline: angles in degrees, 0 at the top, clockwise. */
    function arc(cx, cy, r, a0, a1, width, col) {
      if (a1 - a0 < 0.5) return;
      var pts = [], step = 2;
      for (var a = a0; a < a1; a += step) pts.push(a);
      pts.push(a1);
      var P = pts.map(function (a) { var t = (a - 90) * Math.PI / 180; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; });
      var rel = [];
      for (var i = 1; i < P.length; i++) rel.push([P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]]);
      draw(col); doc.setLineWidth(width); doc.setLineCap('round');
      doc.lines(rel, P[0][0], P[0][1], [1, 1], 'S', false);
      doc.setLineCap('butt');
    }
    function logo(x, y, s, ring, dot) {   // the Compliance365 mark: an open ring and a dot
      arc(x, y, s, 120, 420, s * 0.16, ring);
      fill(dot); doc.circle(x + s, y, s * 0.15, 'F');
    }
    function pill(text, x, y, bg, fg) {    // returns width
      font(BODY, 'bold', 7.5, fg);
      var w = doc.getTextWidth(text) + 6;
      fill(bg); doc.roundedRect(x, y - 3.6, w, 5.4, 2.7, 2.7, 'F');
      doc.text(text, x + 3, y);
      return w;
    }

    var today = new Date().toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' });
    var org = d.org || 'Your organisation';
    var rt = new Date(); rt.setDate(rt.getDate() + 90);
    var retake = rt.toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' });
    var pageUrl = (location.origin + location.pathname).replace(/^https?:\/\//, '');
    var aboutDone = false;
    var y;
    function newPage() { doc.addPage(); y = 22; }
    function need(h) { if (y + h > H - 22) newPage(); }

    /* ---------- Page 1: cover band ---------- */
    fill(C.ink); doc.rect(0, 0, W, 62, 'F');
    fill(C.accent); doc.rect(0, 62, W, 1.4, 'F');
    logo(M + 4.5, 17, 4.5, C.paper, C.accent);
    font(BODY, 'normal', 10, C.paper); spaced('COMPLIANCE', M + 13, 18.6, 0.9);
    var cw = doc.getTextWidth('COMPLIANCE') + 0.9 * 10;
    font(BODY, 'bold', 10, C.peach); doc.text('365', M + 13.6 + cw, 18.6);
    font(BODY, 'bold', 8, C.peach); spaced((d.framework + ' · readiness report').toUpperCase(), M, 34, 1.1);
    var ts = 22; font(HEAD, 'bold', ts, C.white);
    while (doc.getTextWidth(d.title) > CW && ts > 14) { ts -= 1; doc.setFontSize(ts); }
    doc.text(d.title, M, 45);
    font(BODY, 'normal', 9.5, [201, 195, 184]); doc.text(org + '   ·   ' + today, M, 54);

    /* Details */
    y = 74;
    var det = [['Organisation', org]].concat(d.contact ? [['Prepared for', d.contact]] : []).concat((d.details || []).filter(function (r) { return r[1]; }));
    var colW = CW / 2;
    det.forEach(function (r, i) {
      var x = M + (i % 2) * colW, yy = y + Math.floor(i / 2) * 11;
      font(BODY, 'bold', 6.8, C.muted); spaced(r[0].toUpperCase(), x, yy, 0.6);
      font(BODY, 'normal', 9, C.ink);
      doc.text(doc.splitTextToSize(String(r[1]), colW - 6)[0], x, yy + 4.6);
    });
    y += Math.ceil(det.length / 2) * 11 + 3;
    draw(C.rule); doc.setLineWidth(0.3); doc.line(M, y, W - M, y);
    y += 8;

    /* ---------- Score panel ---------- */
    var counts = { yes: 0, partial: 0, no: 0, none: 0 };
    d.questions.forEach(function (q) { if (q.value === 2) counts.yes++; else if (q.value === 1) counts.partial++; else if (q.value === 0) counts.no++; else counts.none++; });
    var sc = d.answered ? d.score : 0, sCol = colFor(d.answered ? sc : null);
    fill(C.paper); doc.roundedRect(M, y, CW, 54, 3, 3, 'F');
    var gx = M + 27, gy = y + 27;
    arc(gx, gy, 17, 0, 360, 5, C.track);
    arc(gx, gy, 17, 0, 3.6 * sc, 5, sCol);
    font(HEAD, 'bold', 20, C.ink); var st = sc + '%'; doc.text(st, gx - doc.getTextWidth(st) / 2, gy + 2.5);
    font(BODY, 'bold', 6.5, C.muted); var ol = 'OVERALL'; spaced(ol, gx - (doc.getTextWidth(ol) + 0.5 * 6) / 2, gy + 8, 0.5);
    var tx = M + 56;
    font(BODY, 'bold', 7, inkFor(d.answered ? sc : null)); spaced('READINESS', tx, y + 12, 0.8);
    font(HEAD, 'bold', 17, C.ink); doc.text(d.band.label, tx, y + 20);
    font(BODY, 'normal', 9, C.sub);
    var dl = doc.splitTextToSize(d.band.desc + '.', CW - 60); doc.text(dl.slice(0, 2), tx, y + 26.5);
    /* answer mix: one stacked bar and a legend */
    var bx = tx, by = y + 37, bw = CW - 62, total = d.total || d.questions.length;
    var segs = [[counts.yes, C.green, 'In place'], [counts.partial, C.amber, 'Partly'], [counts.no, C.accent, 'Not in place'], [counts.none, C.track, 'Not answered']];
    var sx = bx;
    fill(C.track); doc.roundedRect(bx, by, bw, 3.6, 1.8, 1.8, 'F');
    segs.forEach(function (s) { if (!s[0]) return; var w = bw * s[0] / total; fill(s[1]); doc.rect(sx, by, w, 3.6, 'F'); sx += w; });
    var lx = bx;
    segs.filter(function (s) { return s[0] || s[2] !== 'Not answered'; }).forEach(function (s) {
      fill(s[1]); doc.circle(lx + 1.3, by + 9, 1.3, 'F');
      font(BODY, 'normal', 7.5, C.sub); var t = s[2] + ' ' + s[0]; doc.text(t, lx + 4, by + 10);
      lx += doc.getTextWidth(t) + 9;
    });
    y += 62;

    /* Key points */
    var answeredGroups = d.groups.filter(function (g) { return g.pct != null; });
    var gaps = d.questions.filter(function (q) { return q.value === 0 || q.value === 1; });
    if (answeredGroups.length) {
      var best = answeredGroups.slice().sort(function (a, b) { return b.pct - a.pct; })[0];
      var worst = answeredGroups.slice().sort(function (a, b) { return a.pct - b.pct; })[0];
      var kp = [
        ['Strongest area', best.title + ' (' + best.pct + '%)', C.green],
        worst.pct === 100 ? ['Most to do', 'Nothing outstanding', C.green] : ['Most to do', worst.title + ' (' + worst.pct + '%)', C.accent],
        gaps.length ? ['Priority gaps', counts.no + ' not in place, ' + counts.partial + ' partly in place', C.amber] : ['Priority gaps', 'None recorded', C.green]
      ];
      need(26);
      var kw = (CW - 8) / 3;
      kp.forEach(function (k, i) {
        var x = M + i * (kw + 4);
        fill(C.paper); doc.roundedRect(x, y, kw, 22, 2.5, 2.5, 'F');
        fill(k[2]); doc.rect(x, y + 3, 1.2, 16, 'F');
        font(BODY, 'bold', 6.8, C.muted); spaced(k[0].toUpperCase(), x + 5, y + 7, 0.5);
        font(BODY, 'bold', 8.8, C.ink); doc.text(doc.splitTextToSize(k[1], kw - 8).slice(0, 2), x + 5, y + 12.5);
      });
      y += 29;
    }

    /* ---------- Domain breakdown ---------- */
    font(HEAD, 'bold', 13, C.ink); doc.text('Where you stand, area by area', M, y); y += 7;
    var nameW = 74, barX = M + nameW + 4, barW = CW - nameW - 20;
    var rowH = Math.max(6.5, Math.min(9, (H - 22 - y - 9) / d.groups.length));
    d.groups.forEach(function (g) {
      var p = g.pct, col = colFor(p);
      font(BODY, 'bold', 9, C.ink);
      var nl = doc.splitTextToSize(g.title, nameW);
      doc.text(nl[0], M, y + 3.2);
      fill(C.track); doc.roundedRect(barX, y, barW, 4.2, 2.1, 2.1, 'F');
      if (p) { fill(col); doc.roundedRect(barX, y, Math.max(4.2, barW * p / 100), 4.2, 2.1, 2.1, 'F'); }
      font(BODY, 'bold', 9, inkFor(p)); var pt = p == null ? '—' : p + '%'; doc.text(pt, W - M - doc.getTextWidth(pt), y + 3.4);
      y += rowH;
    });
    /* scale marks */
    font(BODY, 'normal', 6.5, C.muted);
    [0, 50, 75, 100].forEach(function (m) { var t = m + '%'; doc.text(t, barX + barW * m / 100 - doc.getTextWidth(t) / 2, y + 1); });
    y += 7;
    /* The self-assessment note sits at the foot of page 1 when there is room. */
    if (y + 24 <= H - 22) { y = Math.max(y + 2, H - 22 - 20); aboutBlock(); }

    function aboutBlock() {
      font(BODY, 'normal', 7.6);
      var ab = doc.splitTextToSize('This report is generated from the answers given in the Compliance365 ' + d.framework + ' readiness checklist on ' + today + '. It is a self-assessment of ' + d.total + ' questions, so it shows where to look first. It cannot show that you are ready for certification or assessment, and it is not an audit or a formal assessment. Its results depend on the accuracy of the answers.', CW);
      if (y + 6 + ab.length * 3.6 > H - 17) newPage();
      font(BODY, 'bold', 6.8, C.muted); spaced('ABOUT THIS REPORT', M, y, 0.6); y += 4.5;
      font(BODY, 'normal', 7.6, C.muted); doc.text(ab, M, y); y += ab.length * 3.6 + 4;
      aboutDone = true;
    }
    /* ---------- Summary for leadership (only for pages that pass d.summary) ---------- */
    if (d.summary && d.answered) {
      newPage();
      var EO = { quick: 0, some: 1, programme: 2 };
      var sm = (d.summary && d.summary !== true) ? d.summary : {};
      /* Same order as the gap register that follows: not in place before partly, then quick wins first, then the checklist's own order. */
      var top3 = gaps.map(function (q, i) { var g = guide[q.id] || {}; return { q: q, i: i, eff: g.eff || 'some', own: g.own || '', ex: (g.examples || [])[0] || '', start: g.start || '' }; })
        .sort(function (a, b) { return (a.q.value - b.q.value) || (EO[a.eff] - EO[b.eff]) || (a.i - b.i); }).slice(0, 3);
      var sp = function (t) { return String(t).split(' \u2014 ')[0].split(' - ')[0]; };
      var para = function (txt, size, col, gap) { font(BODY, 'normal', size, col || C.ink); var L = doc.splitTextToSize(txt, CW); doc.text(L, M, y); y += L.length * (size * 0.47) + (gap == null ? 3 : gap); };
      var head = function (t) { font(BODY, 'bold', 7.5, C.accentInk); spaced(t, M, y, 1); y += 6; };
      font(BODY, 'bold', 7.5, C.accentInk); spaced('SUMMARY FOR YOUR LEADERSHIP', M, y, 1); y += 7;
      font(HEAD, 'bold', 17, C.ink); doc.text('Where you stand and what to do first', M, y); y += 9;
      var bestG = answeredGroups.slice().sort(function (a, b) { return b.pct - a.pct; })[0];
      var worstG = answeredGroups.slice().sort(function (a, b) { return a.pct - b.pct; })[0];
      var sum1 = org + ' scored ' + d.score + '% (' + d.band.label + '). ' +
        (gaps.length
          ? counts.no + ' of ' + d.total + ' areas are not in place and ' + counts.partial + ' are partly in place. ' + (bestG && worstG && bestG.pct !== worstG.pct ? bestG.title + ' is the strongest area. ' + (worstG.pct < 100 ? worstG.title + ' needs the most work.' : '') : '')
          : 'Every area is marked as in place. The next job is to prove it with evidence.');
      para(sum1, 10.5, C.ink, 2);
      para(sm.disclaimer || 'This is a self-check built from your own answers. It is not an audit and does not promise certification.', 8.6, C.muted, 6);

      if (top3.length) {
        head('THE BIGGEST GAPS, AND HOW TO START');
        top3.forEach(function (t, i) {
          font(BODY, 'bold', 9.6, C.ink); var tl = doc.splitTextToSize((i + 1) + '.  ' + sp(t.q.label), CW);
          font(BODY, 'normal', 8.8); var stl = t.start ? doc.splitTextToSize('First step: ' + t.start, CW - 6) : [];
          var hl = t.ex ? doc.splitTextToSize('What good looks like: ' + t.ex, CW - 6) : [];
          var hh = tl.length * 4.4 + stl.length * 4 + hl.length * 4 + (t.own ? 4.4 : 0) + 3;
          need(hh + 2);
          font(BODY, 'bold', 9.6, C.ink); doc.text(tl, M, y); y += tl.length * 4.4;
          if (stl.length) { font(BODY, 'bold', 8.8, C.ink); doc.text(stl, M + 6, y); y += stl.length * 4; }
          if (hl.length) { font(BODY, 'normal', 8.8, C.sub); doc.text(hl, M + 6, y); y += hl.length * 4; }
          if (t.own) { font(BODY, 'normal', 8.2, C.muted); doc.text('Suggested owner: ' + t.own, M + 6, y); y += 4.4; }
          y += 3;
        });
        y += 2;
      }

      if (d.cost && d.cost.rows && d.cost.rows.length) {
        head('LIKELY COST');
        if (d.cost.title !== 'By organisation size') {
          para((d.cost.ours && d.cost.ours.length ? d.cost.ours : d.cost.rows.map(function (r) { return r[0] + ': ' + r[1]; })).join('. ') + '.' + (d.cost.tail != null ? d.cost.tail : ' Fees paid to an outside auditor are separate.') + ' Ranges from our published prices, not a quote. Details are on the cost page.', 9, C.ink, 5);
        } else {
          para('Ranges by organisation size are on the cost page of this report. They come from our published prices and are not a quote.', 9, C.ink, 5);
        }
      }

      head('WHAT WE NEED FROM LEADERSHIP');
      (sm.leadership || [
        'Name an executive sponsor and confirm what is in scope.',
        'Give the owners above time, and a date for each gap.',
        'Ask for an independent review before you commit to an audit or assessment.'
      ]).forEach(function (t) {
        need(8); fill(C.accent); doc.circle(M + 1.2, y - 1, 0.8, 'F');
        font(BODY, 'normal', 9, C.ink); var bl = doc.splitTextToSize(t, CW - 6); doc.text(bl, M + 5, y); y += bl.length * 4.2 + 1.6;
      });
    }
    /* ---------- Priority gaps ---------- */
    function cardParts(q) {
      var gd = guide[q.id] || {}, tw = CW - 20;
      font(BODY, 'bold', 9.2); var L = doc.splitTextToSize(q.label, tw);
      font(BODY, 'normal', 8.2); var Hn = gd.hint ? doc.splitTextToSize(gd.hint, tw - 2) : [];
      var Ex = (gd.examples || []).slice(0, 3).map(function (e) { return doc.splitTextToSize(e, tw - 6); });
      var exLines = Ex.reduce(function (n, e) { return n + e.length; }, 0);
      return { L: L, Hn: Hn, Ex: Ex, h: 9 + L.length * 4.3 + (Hn.length ? 5 + Hn.length * 3.8 : 0) + (Ex.length ? 5.5 + exLines * 3.8 : 0) + 1 };
    }
    function cardH(q) { return cardParts(q).h; }

    /* ---------- Gap register and the road ahead ---------- */
    var EFF = { quick: ['Quick win', C.greenTint, C.green], some: ['Some work', C.amberTint, C.amberInk], programme: ['Programme', C.ink, C.white] };
    function clip2(txt, w, n) {   // up to n lines, with an ellipsis when cut
      var L = doc.splitTextToSize(txt, w);
      if (L.length <= n) return L;
      L = L.slice(0, n); L[n - 1] = L[n - 1].replace(/[\s,;:\-]+$/, '');
      while (doc.getTextWidth(L[n - 1] + '\u2026') > w && L[n - 1].length > 3) L[n - 1] = L[n - 1].slice(0, -1).replace(/\s+$/, '');
      L[n - 1] += '\u2026'; return L;
    }
    function short(t) { return String(t).split(' \u2014 ')[0].split(' - ')[0]; }
    var ordered = [];
    [0, 1].forEach(function (val) { d.groups.forEach(function (g) { gaps.filter(function (q) { return q.value === val && q.group === g.key; }).forEach(function (q) { ordered.push(q); }); }); });
    if (d.summary) {   // one order everywhere: not in place first, then quick wins first, then the checklist's own order
      var EO2 = { quick: 0, some: 1, programme: 2 };
      ordered = gaps.map(function (q, i) { q.i = i; return q; }).sort(function (a, b) { return (a.value - b.value) || (EO2[(guide[a.id] || {}).eff || 'some'] - EO2[(guide[b.id] || {}).eff || 'some']) || (a.i - b.i); });
    }
    ordered.forEach(function (q, i) { q.n = i + 1; q.eff = (guide[q.id] || {}).eff || 'some'; q.own = (guide[q.id] || {}).own || ''; });
    if (ordered.length) {
      newPage();
      font(BODY, 'bold', 7.5, C.accentInk); spaced('GAP REGISTER', M, y, 1); y += 7;
      font(HEAD, 'bold', 17, C.ink); doc.text('Your gaps at a glance', M, y); y += 7;
      font(BODY, 'normal', 8.6, C.sub);
      var rl = doc.splitTextToSize('Numbers match the detail pages that follow. Effort is our typical estimate for a small or mid-size organisation, so treat it as a guide: a quick win is days of writing and approving, some work is a few weeks, and a programme takes months.', CW);
      doc.text(rl, M, y); y += rl.length * 4 + 3;
      function regHead() {
        fill(C.ink); doc.rect(M, y, CW, 6.5, 'F'); font(BODY, 'bold', 6.8, C.white);
        [[M + 2, 'GAP'], [M + 96, 'STATUS'], [M + 122, 'EFFORT'], [M + 146, 'OWNER']].forEach(function (c) { spaced(c[1], c[0], y + 4.4, 0.5); });
        y += 6.5;
      }
      regHead();
      ordered.forEach(function (q, i) {
        font(BODY, 'bold', 8.2); var ql = clip2(short(q.label), 82, 2);
        font(BODY, 'normal', 7.2); var ow = doc.splitTextToSize(q.own, 27).slice(0, 2);
        var rh = Math.max(10.5, Math.max(ql.length, ow.length) * 3.7 + 5);
        if (y + rh > H - 22) { newPage(); regHead(); }
        if (i % 2 === 0) { fill(C.paper); doc.rect(M, y, CW, rh, 'F'); }
        var ci = q.value === 0 ? C.accent : C.amber;
        fill(ci); doc.circle(M + 4.2, y + rh / 2, 2.9, 'F');
        font(BODY, 'bold', 7.6, C.white); var nn = String(q.n); doc.text(nn, M + 4.2 - doc.getTextWidth(nn) / 2, y + rh / 2 + 1);
        font(BODY, 'bold', 8.2, C.ink); doc.text(ql, M + 9.5, y + rh / 2 - (ql.length - 1) * 1.85 + 1);
        pill(q.value === 0 ? 'Not in place' : 'Partly', M + 96, y + rh / 2 + 1.1, q.value === 0 ? C.tint : C.amberTint, q.value === 0 ? C.accentInk : C.amberInk);
        var e = EFF[q.eff] || EFF.some; pill(e[0], M + 122, y + rh / 2 + 1.1, e[1], e[2]);
        font(BODY, 'normal', 7.2, C.sub); doc.text(ow, M + 146, y + rh / 2 - (ow.length - 1) * 1.7 + 1);
        draw(C.rule); doc.setLineWidth(0.2); doc.line(M, y + rh, W - M, y + rh);
        y += rh;
      });
      y += 8;

      /* The road ahead: three stops, quickest first. A suggested order, not a schedule. */
      need(100);
      font(BODY, 'bold', 7.5, C.accentInk); spaced('THE ROAD AHEAD', M, y, 1); y += 7;
      font(HEAD, 'bold', 17, C.ink); doc.text('A suggested route', M, y); y += 6;
      var y0 = y + 2, cy = y0 + 17, amp = 9;
      function ry(x) { return cy - amp * Math.sin((x - M) / CW * 2 * Math.PI * 1.0 + 0.5); }
      var pts = [], steps = 120;
      for (var k = 0; k <= steps; k++) { var px = M + 8 + (CW - 16) * k / steps; pts.push([px, ry(px)]); }
      function strokePath(width, col, dash) {
        draw(col); doc.setLineWidth(width); doc.setLineCap('round'); doc.setLineJoin('round');
        if (dash) doc.setLineDashPattern(dash, 0);
        var rel = []; for (var j = 1; j < pts.length; j++) rel.push([pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]]);
        doc.lines(rel, pts[0][0], pts[0][1], [1, 1], 'S');
        if (dash) doc.setLineDashPattern([], 0);
      }
      strokePath(12.5, [60, 56, 51]);              // kerb
      strokePath(11, [34, 32, 30]);                // tarmac
      strokePath(0.55, C.paper, [2.6, 2.6]);       // centre line
      doc.setLineCap('butt');
      /* start and finish */
      var sx = pts[0][0], sy = pts[0][1];
      fill(C.accent); doc.circle(sx - 0.5, sy, 2.2, 'F');
      font(BODY, 'bold', 6.8, C.muted); spaced('YOU ARE HERE', M, sy - 14, 0.5);
      font(BODY, 'bold', 9, C.ink); doc.text((d.answered ? d.score : 0) + '%', M, sy - 9.2);
      var fx = pts[pts.length - 1][0], fy = pts[pts.length - 1][1];
      draw(C.ink); doc.setLineWidth(0.5); doc.line(fx + 1, fy + 5, fx + 1, fy - 9);
      for (var fr = 0; fr < 3; fr++) for (var fc = 0; fc < 4; fc++) { fill((fr + fc) % 2 ? C.white : C.ink); doc.rect(fx + 1 + fc * 1.8, fy - 9 + fr * 1.8, 1.8, 1.8, 'F'); }
      draw(C.ink); doc.setLineWidth(0.2); doc.rect(fx + 1, fy - 9, 7.2, 5.4, 'S');
      font(BODY, 'bold', 6.8, C.muted); var ft = 'INDEPENDENT REVIEW'; doc.text(ft, W - M - doc.getTextWidth(ft), fy - 11.5);
      /* three stops */
      var STOPS = [['Start now', 'Quick wins: mostly writing and approving', 'quick', C.green], ['Next', 'Some work: a few weeks each', 'some', C.amber], ['Then', 'Programmes: months, so start planning early', 'programme', C.ink]];
      var cwid = (CW - 8) / 3, cy2 = cy + amp + 9, maxH = 0;
      var cols3 = STOPS.map(function (st) {
        var its = ordered.filter(function (q) { return q.eff === st[2]; });
        font(BODY, 'normal', 7.4);
        var shown = its.slice(0, 5).map(function (q) { return { n: q.n, l: clip2(short(q.label), cwid - 14, 2) }; });
        var h = 21 + (shown.length ? shown.reduce(function (a, b) { return a + b.l.length * 3.4 + 2; }, 0) : 6) + (its.length > 5 ? 5 : 0);
        maxH = Math.max(maxH, h);
        return { st: st, its: its, shown: shown };
      });
      cols3.forEach(function (c, i) {
        var x = M + i * (cwid + 4), mx = x + cwid / 2, my = ry(mx);
        fill(c.st[3]); doc.circle(mx, my, 4.2, 'F'); draw(C.white); doc.setLineWidth(0.8); doc.circle(mx, my, 4.2, 'S');
        font(BODY, 'bold', 9, C.white); var si = String(i + 1); doc.text(si, mx - doc.getTextWidth(si) / 2, my + 1.4);
        draw(c.st[3]); doc.setLineWidth(0.5); doc.line(mx, my + 4.2, mx, cy2);
        fill(C.white); draw(C.rule); doc.setLineWidth(0.25); doc.roundedRect(x, cy2, cwid, maxH, 2.5, 2.5, 'FD');
        fill(c.st[3]); doc.roundedRect(x, cy2, cwid, 11, 2.5, 2.5, 'F'); doc.rect(x, cy2 + 5, cwid, 6, 'F');
        font(HEAD, 'bold', 10, C.white); doc.text(c.st[0] + '  \u00b7  ' + c.its.length + (c.its.length === 1 ? ' gap' : ' gaps'), x + 4, cy2 + 5.4);
        font(BODY, 'normal', 6.4, [235, 230, 222]); doc.text(doc.splitTextToSize(c.st[1], cwid - 8)[0], x + 4, cy2 + 9.2);
        var iy = cy2 + 17;
        if (!c.shown.length) { font(BODY, 'normal', 7.4, C.muted); doc.text('Nothing in this stop for you.', x + 4, iy); }
        c.shown.forEach(function (it) {
          fill(C.tint); doc.circle(x + 6, iy - 0.9, 2.3, 'F'); font(BODY, 'bold', 6.8, C.accentInk); var ns2 = String(it.n); doc.text(ns2, x + 6 - doc.getTextWidth(ns2) / 2, iy - 0.1);
          font(BODY, 'normal', 7.4, C.ink); doc.text(it.l, x + 10.5, iy); iy += it.l.length * 3.4 + 2;
        });
        if (c.its.length > 5) { font(BODY, 'normal', 6.8, C.muted); doc.text('+ ' + (c.its.length - 5) + ' more in the register above', x + 4, iy + 0.5); }
      });
      y = cy2 + maxH + 5;
      font(BODY, 'normal', 7.4, C.muted);
      var rn = doc.splitTextToSize('A suggested order, not a schedule. Put real dates in the gap tracker. Programmes take longest, so begin planning them early, alongside the quick wins.', CW);
      doc.text(rn, M, y); y += rn.length * 3.6 + 2;
    }
    if (gaps.length) {
      if (ordered.length) { need(70); y += 6; } else newPage();
      font(BODY, 'bold', 7.5, C.accentInk); spaced('PRIORITY GAPS', M, y, 1); y += 7;
      font(HEAD, 'bold', 17, C.ink); doc.text('What to close first', M, y); y += 6;
      font(BODY, 'normal', 9, C.sub);
      var intro = doc.splitTextToSize('Controls marked not in place come first, then those partly in place, grouped by area. For each one: why it matters, and what an assessor or auditor will expect to see.', CW);
      doc.text(intro, M, y); y += intro.length * 4.4 + 4;
      var order = d.groups.map(function (g) { return g.key; });
      var n = 0;
      [0, 1].forEach(function (val) {
        order.forEach(function (gk) {
          var inGroup = gaps.filter(function (q) { return q.value === val && q.group === gk; });
          if (!inGroup.length) return;
          var g = d.groups.filter(function (x) { return x.key === gk; })[0];
          need(6 + cardH(inGroup[0]) + 4);
          font(BODY, 'bold', 7, C.muted); spaced((g ? g.title : gk).toUpperCase() + (val === 0 ? '  ·  NOT IN PLACE' : '  ·  PARTLY IN PLACE'), M, y + 2, 0.6);
          y += 6;
          inGroup.forEach(function (q) {
            n++;
            var c = cardParts(q), L = c.L, Hn = c.Hn, Ex = c.Ex, h = c.h;
            need(h + 3);
            var col = val === 0 ? C.accent : C.amber, colInk = val === 0 ? C.accentInk : C.amberInk, tintc = val === 0 ? C.tint : C.amberTint;
            fill(C.white); draw(C.rule); doc.setLineWidth(0.25); doc.roundedRect(M, y, CW, h, 2.5, 2.5, 'FD');
            fill(col); doc.rect(M, y + 2.5, 1.2, h - 5, 'F');
            fill(tintc); doc.circle(M + 8.5, y + 7, 3.6, 'F');
            font(BODY, 'bold', 8.5, colInk); var ns = String(n); doc.text(ns, M + 8.5 - doc.getTextWidth(ns) / 2, y + 8.3);
            var ix = M + 16, iy = y + 7.6;
            font(BODY, 'bold', 9.2, C.ink); doc.text(L, ix, iy);
            iy += L.length * 4.3 + 1;
            if (Hn.length) {
              font(BODY, 'bold', 6.6, colInk); spaced('WHY IT MATTERS', ix, iy + 1.6, 0.5); iy += 5;
              font(BODY, 'normal', 8.2, C.sub); doc.text(Hn, ix, iy); iy += Hn.length * 3.8;
            }
            if (Ex.length) {
              iy += 0.5;
              font(BODY, 'bold', 6.6, C.green); spaced('WHAT GOOD LOOKS LIKE', ix, iy + 1.6, 0.5); iy += 5;
              Ex.forEach(function (e) {
                fill(C.green); doc.circle(ix + 1, iy - 1.1, 0.7, 'F');
                font(BODY, 'normal', 8.2, C.sub); doc.text(e, ix + 4, iy); iy += e.length * 3.8;
              });
            }
            y += h + 3.5;
          });
          y += 2;
        });
      });
    }

    /* ---------- What a managed register looks like (Checkpoint demo, sample data) ---------- */
    if (shots) {
      newPage();
      font(BODY, 'bold', 7.5, C.accentInk); spaced('WHAT COMES NEXT', M, y, 1); y += 7;
      font(HEAD, 'bold', 17, C.ink); doc.text('From a list to a live register', M, y); y += 7;
      font(BODY, 'normal', 9, C.sub);
      var ci0 = doc.splitTextToSize('A checklist shows where to look. Day to day, the gaps live in a register that someone owns. This is how that looks in Checkpoint, our compliance platform.', CW);
      doc.text(ci0, M, y); y += ci0.length * 4.4 + 6;
      var CAP = [
        ['Scan', 'A read-only scan of your Microsoft 365 settings turns failing checks into proposed risks. Nothing is added until you approve it.'],
        ['Risks', 'Each risk is written in plain English, with an owner, a rating and a treatment, so the register can be read by the people who sign it off.'],
        ['Actions', 'Every action has an owner and a due date, and the register shows what is overdue.']
      ];
      shots.forEach(function (img, i) {
        var iw = 100, ih = iw * 688 / 1100;
        fill(C.white); draw(C.rule); doc.setLineWidth(0.3); doc.roundedRect(M - 0.6, y - 0.6, iw + 1.2, ih + 1.2, 1.6, 1.6, 'FD');
        doc.addImage(img, 'JPEG', M, y, iw, ih);
        var tx = M + iw + 8;
        font(BODY, 'bold', 7.2, C.accentInk); spaced(String(i + 1) + '  \u00b7  ' + CAP[i][0].toUpperCase(), tx, y + 8, 0.8);
        font(BODY, 'normal', 9, C.ink); doc.text(doc.splitTextToSize(CAP[i][1], CW - iw - 8), tx, y + 15);
        y += ih + 9;
      });
      font(BODY, 'normal', 7.6, C.muted);
      doc.text('Screens recorded in the Checkpoint demo, using sample data.', M, y); y += 5;
      font(BODY, 'bold', 9, C.accentInk); doc.textWithLink('Try the demo yourself, free and with no sign-up', M, y, { url: 'https://www.compliance365.com.au/checkpoint/?demo=1' }); y += 8;
    }
    /* ---------- Likely cost (only for checklists that pass d.cost) ---------- */
    if (d.cost && d.cost.rows && d.cost.rows.length) {
      need(30 + d.cost.rows.length * 17);
      if (y > 40) y += 4;
      font(BODY, 'bold', 7.5, C.accentInk); spaced('LIKELY COST', M, y, 1); y += 7;
      font(HEAD, 'bold', 17, C.ink); doc.text('What it may cost: ' + d.cost.title, M, y); y += 8;
      d.cost.rows.forEach(function (r) {
        font(BODY, 'normal', 8.2); var nl = doc.splitTextToSize(String(r[2] || ''), CW - 12);
        var rh = 13 + nl.length * 3.8;
        need(rh + 3);
        fill(C.paper); draw(C.rule); doc.setLineWidth(0.3); doc.roundedRect(M, y, CW, rh, 2, 2, 'FD');
        font(BODY, 'bold', 7, C.muted); spaced(String(r[0]).toUpperCase(), M + 5, y + 5.4, 0.5);
        font(HEAD, 'bold', 13, C.accentInk); doc.text(String(r[1]), M + 5, y + 11.6);
        font(BODY, 'normal', 8.2, C.sub); doc.text(nl, M + 5, y + 16.2);
        y += rh + 3;
      });
      if (d.cost.foot) {
        font(BODY, 'normal', 7.8, C.muted); var fl = doc.splitTextToSize(d.cost.foot, CW);
        need(fl.length * 3.6 + 4); doc.text(fl, M, y + 2); y += fl.length * 3.6 + 6;
      }
    }
    /* ---------- Next steps ---------- */
    need(46);
    if (y > 40) y += 4;
    font(BODY, 'bold', 7.5, C.accentInk); spaced('NEXT STEPS', M, y, 1); y += 7;
    font(HEAD, 'bold', 17, C.ink); doc.text('Turning this into a plan', M, y); y += 8;
    var steps = [
      ['Confirm the facts', 'Check each gap with the person who owns that area. A control that is in place but has no evidence is an evidence gap, usually much quicker to close than a missing control.'],
      ['Put owners and dates on the gaps', 'Use the gap tracker below. Start with the not-in-place items in your weakest area. Give each an owner, a realistic date and the evidence that will show it is done.'],
      ['Check progress before it matters', 'Re-run this checklist around ' + retake + ', or have an independent review, before the audit, assessment or deadline that is driving this work. The checklist is at ' + pageUrl + '.']
    ];
    steps.forEach(function (s, i) {
      font(BODY, 'normal', 8.8); var sl = doc.splitTextToSize(s[1], CW - 16);
      var h = 8 + sl.length * 4.2;
      need(h + 6);
      fill(C.ink); doc.circle(M + 3.6, y + 2.6, 3.6, 'F');
      font(BODY, 'bold', 9, C.white); var ns = String(i + 1); doc.text(ns, M + 3.6 - doc.getTextWidth(ns) / 2, y + 3.9);
      font(BODY, 'bold', 10, C.ink); doc.text(s[0], M + 11, y + 3.8);
      font(BODY, 'normal', 8.8, C.sub); doc.text(sl, M + 11, y + 9);
      y += h + 4;
    });
    y += 2;
    /* call to action */
    need(46);
    fill(C.ink); doc.roundedRect(M, y, CW, 38, 3, 3, 'F');
    fill(C.accent); doc.rect(M, y + 4, 1.4, 30, 'F');
    font(BODY, 'bold', 7.5, C.peach); spaced('TALK IT THROUGH', M + 8, y + 9, 1);
    font(HEAD, 'bold', 14, C.white); doc.text('A free 30-minute call on your results', M + 8, y + 17);
    font(BODY, 'normal', 8.8, [201, 195, 184]);
    doc.text(doc.splitTextToSize('We will go through your top gaps, what each involves and a realistic timeline. No obligation, and we reply within one business day.', CW - 70), M + 8, y + 23.5);
    var bx2 = W - M - 52, by2 = y + 13;
    fill(C.accent); doc.roundedRect(bx2, by2, 46, 11, 2, 2, 'F');
    font(BODY, 'bold', 9, C.white); var bt = 'Book a call'; doc.text(bt, bx2 + 23 - doc.getTextWidth(bt) / 2, by2 + 7.1);
    doc.link(bx2, by2, 46, 11, { url: 'https://www.compliance365.com.au/book/' });
    font(BODY, 'normal', 7.5, [201, 195, 184]);
    var ct = 'info@compliance365.com.au'; doc.text(ct, bx2 + 23 - doc.getTextWidth(ct) / 2, by2 + 17);
    y += 44;

    /* ---------- Where to go next: links that belong to this framework ---------- */
    var SVC = { 'ISO 27001': 'iso27001', 'ISO 27701': 'iso27701', 'ISO 42001': 'iso42001', 'NIST CSF': 'nist-csf', 'SOC 2': 'soc2', 'Essential Eight': 'essential-eight', 'IS18': 'is18', 'DISP / ISM / IRAP': 'disp-ism-irap' };
    var more = [];
    if (SVC[d.framework]) more.push([d.framework + ': how we deliver it', 'https://www.compliance365.com.au/services/' + SVC[d.framework] + '/']);
    more.push(['Try Checkpoint, our compliance platform, free with sample data', 'https://www.compliance365.com.au/checkpoint/?demo=1']);
    if (d.framework === 'ISO 27001') more.push(['Free checklist: ISO 27001 in Microsoft 365 (PDF)', 'https://www.compliance365.com.au/resources/iso-27001-microsoft-365-checklist/']);
    more.push(['All our free checklists and guides', 'https://www.compliance365.com.au/resources/']);
    need(10 + more.length * 6);
    font(BODY, 'bold', 7.5, C.accentInk); spaced('KEEP GOING', M, y, 1); y += 6;
    more.forEach(function (m) {
      fill(C.accent); doc.circle(M + 1.2, y - 1, 0.8, 'F');
      font(BODY, 'normal', 9, C.accentInk);
      doc.textWithLink(m[0], M + 5, y, { url: m[1] });
      y += 6;
    });
    y += 4;

    /* ---------- Gap tracker: somewhere to put owners and dates ---------- */
    if (gaps.length) {
      need(70); if (y > 40) y += 6;
      font(BODY, 'bold', 7.5, C.accentInk); spaced('GAP TRACKER', M, y, 1); y += 7;
      font(HEAD, 'bold', 17, C.ink); doc.text('Who will close each gap, and by when', M, y); y += 7;
      font(BODY, 'normal', 9, C.sub);
      var tin = doc.splitTextToSize('Fill this in with the person who owns each area. Write down the evidence that will show the gap is closed, not only the date.', CW);
      doc.text(tin, M, y); y += tin.length * 4.4 + 4;
      var cols = [[M, 'GAP', 80], [M + 80, 'OWNER', 28], [M + 108, 'DUE', 22], [M + 130, 'EVIDENCE OF DONE', CW - 130]];
      function trackerHead() {
        fill(C.ink); doc.rect(M, y, CW, 6.5, 'F');
        font(BODY, 'bold', 6.8, C.white);
        cols.forEach(function (c) { spaced(c[1], c[0] + 2, y + 4.4, 0.5); });
        y += 6.5;
      }
      trackerHead();
      ordered.slice().forEach(function (q, i) {
        font(BODY, 'normal', 8); var gl = doc.splitTextToSize(q.label, 76).slice(0, 3);
        var rh = Math.max(12, gl.length * 3.7 + 5);
        if (y + rh > H - 22) { newPage(); trackerHead(); }
        if (i % 2 === 0) { fill(C.paper); doc.rect(M, y, CW, rh, 'F'); }
        font(BODY, 'normal', 8, C.ink); doc.text(gl, M + 2, y + 4.6);
        draw(C.rule); doc.setLineWidth(0.2); doc.line(M, y + rh, W - M, y + rh);
        cols.slice(1).forEach(function (c) { doc.line(c[0], y, c[0], y + rh); });
        y += rh;
      });
      y += 6;
    }


    /* ---------- All answers, so the report stands on its own ---------- */
    if (d.questions.length) {
      need(30);
      font(BODY, 'bold', 7.5, C.accentInk); spaced('YOUR ANSWERS', M, y, 1); y += 6;
      font(HEAD, 'bold', 14, C.ink); doc.text('Every question, as you answered it', M, y); y += 7;
      d.groups.forEach(function (g) {
        var qs = d.questions.filter(function (q) { return q.group === g.key; });
        if (!qs.length) return;
        need(14);
        font(BODY, 'bold', 7, C.muted); spaced(g.title.toUpperCase(), M, y, 0.6); y += 4.5;
        qs.forEach(function (q) {
          font(BODY, 'normal', 8); var ql = doc.splitTextToSize(q.label, CW - 28);
          var rh = ql.length * 3.6 + 2.6;
          need(rh + 1);
          var v = q.value, tx = v === 2 ? 'In place' : v === 1 ? 'Partly' : v === 0 ? 'Not in place' : 'Not answered';
          var col = v === 2 ? C.green : v === 1 ? C.amberInk : v === 0 ? C.accentInk : C.muted;
          font(BODY, 'normal', 8, C.ink); doc.text(ql, M, y + 2.6);
          font(BODY, 'bold', 7.6, col); doc.text(tx, W - M - doc.getTextWidth(tx), y + 2.6);
          draw(C.rule); doc.setLineWidth(0.2); doc.line(M, y + rh, W - M, y + rh);
          y += rh + 0.6;
        });
        y += 3;
      });
    }
    if (!aboutDone) aboutBlock();

    /* ---------- Running header and footer ---------- */
    var pages = doc.getNumberOfPages();
    for (var p = 1; p <= pages; p++) {
      doc.setPage(p);
      if (p > 1) {
        logo(M + 2.2, 11, 2.2, C.ink, C.accent);
        font(BODY, 'bold', 7.5, C.ink); doc.text(d.title, M + 7, 11.9);
        font(BODY, 'normal', 7.5, C.muted); doc.text(org, W - M - doc.getTextWidth(org), 11.9);
        draw(C.rule); doc.setLineWidth(0.25); doc.line(M, 15, W - M, 15);
      }
      draw(C.rule); doc.setLineWidth(0.25); doc.line(M, H - 14, W - M, H - 14);
      font(BODY, 'normal', 7, C.muted);
      doc.text('Compliance365  ·  compliance365.com.au', M, H - 9);
      var pg = 'Page ' + p + ' of ' + pages; doc.text(pg, W - M - doc.getTextWidth(pg), H - 9);
      var conf = 'Prepared for ' + org; doc.text(conf, W / 2 - doc.getTextWidth(conf) / 2, H - 9);
    }
    doc.save(d.fileStem + (org.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'report') + '.pdf');
  }
})();
