/* Domain check report: a branded PDF made entirely in the visitor's browser.
   Nothing is sent or stored anywhere. Uses the self-hosted jsPDF and the
   PDF fonts the readiness checklists already use. Falls back to Helvetica if
   the fonts cannot be fetched.
   window.c365DomainReport(model) where model is C365DomainCheck.reportModel(...). */
(function () {
  var FONT_BASE = '/assets/fonts/pdf/';
  var FONTS = [['manrope-regular.ttf', 'Manrope', 'normal'], ['manrope-bold.ttf', 'Manrope', 'bold'], ['bricolage-bold.ttf', 'Bricolage', 'bold']];
  var fontData = null, fontsP = null, libP = null;
  function b64(buf) {
    var bytes = new Uint8Array(buf), s = '', CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return btoa(s);
  }
  function loadFonts() {
    if (!fontsP) fontsP = Promise.all(FONTS.map(function (f) {
      return fetch(FONT_BASE + f[0]).then(function (r) { if (!r.ok) throw new Error(f[0]); return r.arrayBuffer(); }).then(b64);
    })).then(function (l) { fontData = l; }).catch(function () { fontData = null; });
    return fontsP;
  }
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
  /* Start fetching when the page is ready, so the button is quick. */
  window.c365DomainReportWarm = function () { loadLib().catch(function () {}); loadFonts(); };

  var C = {
    ink: [11, 11, 12], paper: [250, 247, 241], accent: [190, 74, 30], accentInk: [166, 58, 18], peach: [240, 169, 127],
    rule: [221, 216, 207], sub: [74, 71, 64], muted: [107, 104, 96], white: [255, 255, 255],
    pass: [4, 106, 78], warn: [214, 150, 38], fail: [185, 28, 28], unknown: [107, 104, 96]
  };
  var W = 210, H = 297, M = 18, CW = W - 2 * M;
  var SITE = 'www.compliance365.com.au', BOOK = 'https://www.compliance365.com.au/book/';

  function build(JS, m) {
    var doc = new JS('p', 'mm', 'a4');
    var BODY = 'helvetica', HEAD = 'helvetica';
    if (fontData) {
      FONTS.forEach(function (f, i) { doc.addFileToVFS(f[0], fontData[i]); doc.addFont(f[0], f[1], f[2]); });
      BODY = 'Manrope'; HEAD = 'Bricolage';
    }
    function font(fam, style, size, col) { doc.setFont(fam, style); doc.setFontSize(size); doc.setTextColor.apply(doc, col || C.ink); }
    function fill(c) { doc.setFillColor.apply(doc, c); }
    function draw(c) { doc.setDrawColor.apply(doc, c); }
    function spaced(t, x, y, sp) { doc.setCharSpace(sp || 0); doc.text(t, x, y); doc.setCharSpace(0); }
    function arc(cx, cy, r, a0, a1, width, col) {
      var P = [], a;
      for (a = a0; a < a1; a += 2) P.push(a);
      P.push(a1);
      P = P.map(function (d) { var t = (d - 90) * Math.PI / 180; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; });
      var rel = [];
      for (var i = 1; i < P.length; i++) rel.push([P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]]);
      draw(col); doc.setLineWidth(width); doc.setLineCap('round');
      doc.lines(rel, P[0][0], P[0][1], [1, 1], 'S', false);
      doc.setLineCap('butt');
    }
    function logo(x, y, s, ring, dot) { arc(x, y, s, 120, 420, s * 0.16, ring); fill(dot); doc.circle(x + s, y, s * 0.15, 'F'); }
    var y = 0;
    function newPage() { doc.addPage(); y = 22; }
    function need(h) { if (y + h > H - 20) newPage(); }
    /* Paragraph that can run over a page break. */
    function para(text, size, style, col, x, w, lh) {
      if (!text) return;
      font(BODY, style, size, col);
      var lines = doc.splitTextToSize(text, w);
      lines.forEach(function (ln) { need(lh); doc.text(ln, x, y); y += lh; });
    }
    function tag(text, x, yy, col) {
      font(BODY, 'bold', 7, C.white);
      var w = doc.getTextWidth(text.toUpperCase()) + 0.3 * text.length + 7;
      fill(col); doc.roundedRect(x, yy - 3.8, w, 5.6, 1.6, 1.6, 'F');
      spaced(text.toUpperCase(), x + 3.5, yy, 0.3);
      return w;
    }

    /* ---------- cover ---------- */
    fill(C.ink); doc.rect(0, 0, W, 64, 'F');
    fill(C.accent); doc.rect(0, 64, W, 1.4, 'F');
    logo(M + 4.5, 17, 4.5, C.paper, C.accent);
    font(BODY, 'normal', 10, C.paper); spaced('COMPLIANCE', M + 13, 18.6, 0.9);
    var cw = doc.getTextWidth('COMPLIANCE') + 9;
    font(BODY, 'bold', 10, C.peach); doc.text('365', M + 13.6 + cw, 18.6);
    font(BODY, 'bold', 8, C.peach); spaced('EMAIL AND WEBSITE CHECK · PUBLIC RECORDS', M, 34, 1.1);
    font(HEAD, 'bold', 22, C.white); doc.text('Domain check report', M, 45);
    var dsz = 13; font(BODY, 'bold', dsz, C.paper);
    while (doc.getTextWidth(m.domain) > CW && dsz > 8) { dsz -= 1; doc.setFontSize(dsz); }
    doc.text(m.domain, M, 54);
    font(BODY, 'normal', 9, [201, 195, 184]); doc.text('Checked ' + m.date, M, 60);

    /* ---------- summary panel ---------- */
    y = 76;
    var top = m.counts.fail ? C.fail : m.counts.warn ? C.warn : m.counts.unknown ? C.unknown : C.pass;
    fill(C.paper); doc.roundedRect(M, y, CW, 40, 3, 3, 'F');
    fill(top); doc.rect(M, y + 4, 1.8, 32, 'F');
    font(BODY, 'bold', 7, C.muted); spaced('RESULT', M + 7, y + 9, 0.8);
    font(HEAD, 'bold', 16, C.ink);
    doc.text(doc.splitTextToSize(m.headline, CW - 14).slice(0, 2), M + 7, y + 17);
    font(BODY, 'normal', 9.5, C.sub);
    doc.text(doc.splitTextToSize(m.bossLine, CW - 14).slice(0, 3), M + 7, y + 28);
    y += 48;

    /* counts */
    var boxes = [['Fix', m.counts.fail, C.fail], ['Improve', m.counts.warn, C.warn], ['Could not check', m.counts.unknown, C.unknown], ['Good', m.counts.pass, C.pass]];
    var bw = (CW - 9) / 4;
    boxes.forEach(function (b, i) {
      var x = M + i * (bw + 3);
      draw(C.rule); doc.setLineWidth(0.3); fill(C.white); doc.roundedRect(x, y, bw, 17, 2, 2, 'FD');
      font(HEAD, 'bold', 17, b[2]); doc.text(String(b[1]), x + 4, y + 11.5);
      font(BODY, 'bold', 7.5, C.sub); doc.text(b[0], x + 13, y + 10.8);
    });
    y += 27;

    /* what to do first */
    if (m.todo.length) {
      font(HEAD, 'bold', 13, C.ink); doc.text('What to do first', M, y); y += 6.5;
      font(BODY, 'normal', 9, C.sub); doc.text('Send this page to whoever looks after your email and website.', M, y); y += 6.5;
      m.todo.forEach(function (t, i) {
        var lines = doc.splitTextToSize(t.fix, CW - 16);
        need(8 + lines.length * 4.6);
        fill(t.status === 'fail' ? C.fail : C.warn); doc.circle(M + 3.5, y - 1, 3.5, 'F');
        font(BODY, 'bold', 8.5, C.white); doc.text(String(i + 1), M + 3.5 - doc.getTextWidth(String(i + 1)) / 2, y + 0.4);
        font(BODY, 'bold', 9.2, C.ink); doc.text(doc.splitTextToSize(t.title, CW - 16)[0], M + 11, y);
        y += 5;
        font(BODY, 'normal', 9, C.sub); doc.text(lines, M + 11, y); y += lines.length * 4.6 + 3;
      });
      y += 2;
    } else if (!m.counts.unknown) {
      font(BODY, 'normal', 9.5, C.sub);
      doc.text(doc.splitTextToSize('Nothing needs changing from these checks. Keep the settings as they are, and check again after any change to your email or website provider.', CW), M, y); y += 14;
    }
    if (m.unknown.length) {
      need(16);
      font(HEAD, 'bold', 11, C.ink); doc.text('Not checked', M, y); y += 5.5;
      para('We could not complete: ' + m.unknown.join('; ') + '. This does not mean there is a problem. Ask your IT provider to confirm these, or run the check again.', 9, 'normal', C.sub, M, CW, 4.6);
      y += 3;
    }

    /* ---------- findings ---------- */
    newPage();
    font(HEAD, 'bold', 15, C.ink); doc.text('What we found', M, y); y += 5;
    font(BODY, 'normal', 9, C.muted); doc.text('Most urgent first. Each item says why it matters and what to do.', M, y); y += 8;
    m.items.forEach(function (r) {
      var col = C[r.status] || C.muted;
      font(BODY, 'normal', 9, C.sub);
      var est = 24 + doc.splitTextToSize(r.headline + ' ' + r.detail + ' Why it matters: ' + r.why, CW).length * 4.6 + (r.fix ? doc.splitTextToSize(r.fix, CW - 8).length * 4.5 + 9 : 0);
      need(Math.min(est, 80));
      draw(C.rule); doc.setLineWidth(0.2); doc.line(M, y - 3, W - M, y - 3);
      var tw = tag(r.label, M, y + 1, col);
      font(BODY, 'bold', 7.2, C.accentInk); spaced(r.title.toUpperCase(), M + tw + 4, y + 0.8, 0.4);
      y += 7;
      para(r.headline, 10.5, 'bold', C.ink, M, CW, 5);
      if (r.detail) { y += 0.8; para(r.detail, 9, 'normal', C.sub, M, CW, 4.5); }
      if (r.why && (r.status === 'fail' || r.status === 'warn' || r.status === 'unknown')) { y += 1.2; para('Why it matters: ' + r.why, 9, 'normal', C.sub, M, CW, 4.5); }
      if (r.fix) {
        y += 1.6;
        var fl = doc.splitTextToSize(r.fix, CW - 8);
        need(fl.length * 4.5 + 9);
        fill(C.paper); doc.roundedRect(M, y - 3.6, CW, fl.length * 4.5 + 8, 1.8, 1.8, 'F');
        font(BODY, 'bold', 7.5, C.accentInk); spaced('WHAT TO DO', M + 4, y, 0.5);
        y += 4.6;
        font(BODY, 'normal', 9, C.ink); doc.text(fl, M + 4, y);
        y += fl.length * 4.5 + 1;
      }
      if (r.control) { y += 2.5; para(r.control, 7.5, 'normal', C.muted, M, CW, 3.8); }
      y += 5;
    });

    /* ---------- about + next step ---------- */
    need(95);
    y += 2;
    font(HEAD, 'bold', 13, C.ink); doc.text('About this report', M, y); y += 6.5;
    [
      'This report looks only at public records: your domain\'s DNS settings and what your website shows to any visitor. This PDF was made in your browser.',
      'It is not an audit, a security assessment or a penetration test. It does not test your network, your staff accounts or your systems, so a good result does not mean you are secure. A "could not check" result is not a failure.',
      'Results are a snapshot of ' + m.date + '. Settings can change, so check again after any change to your email or website provider.'
    ].forEach(function (t) { para(t, 9, 'normal', C.sub, M, CW, 4.5); y += 2; });
    y += 4;
    need(34);
    fill(C.ink); doc.roundedRect(M, y, CW, 30, 3, 3, 'F');
    font(HEAD, 'bold', 13, C.white); doc.text(m.cta.heading, M + 7, y + 11);
    font(BODY, 'normal', 9, [201, 195, 184]); doc.text(doc.splitTextToSize(m.cta.note, CW - 14).slice(0, 2), M + 7, y + 17.5);
    font(BODY, 'bold', 9.5, C.peach); doc.textWithLink(m.cta.button + ': ' + BOOK.replace('https://', ''), M + 7, y + 26, { url: BOOK });
    y += 36;

    /* footers */
    var n = doc.getNumberOfPages();
    for (var p = 1; p <= n; p++) {
      doc.setPage(p);
      draw(C.rule); doc.setLineWidth(0.2); doc.line(M, H - 14, W - M, H - 14);
      font(BODY, 'normal', 7.5, C.muted);
      doc.text('Compliance365 · ' + SITE + ' · Domain check for ' + m.domain, M, H - 9);
      var pt = 'Page ' + p + ' of ' + n; doc.text(pt, W - M - doc.getTextWidth(pt), H - 9);
    }
    var stem = m.domain.replace(/[^a-z0-9.-]/gi, '-').replace(/\./g, '-');
    doc.save('domain-check-' + stem + '.pdf');
    return doc;
  }

  window.c365DomainReport = function (model) {
    return Promise.all([loadLib(), loadFonts()]).then(function () { return build(window.jspdf.jsPDF, model); }).catch(function () {
      alert('We could not build the PDF just now. Please try again in a minute, or email info@compliance365.com.au and we will help.');
    });
  };
})();
