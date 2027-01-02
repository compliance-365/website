/* "Your plan" on the readiness checklists: the result shown on screen after
   "See my results", with no email asked. It lists the biggest gaps, next steps
   and (where the cost estimator supports it) a likely cost. The PDF button in
   it is what asks for name and email.

   A page opts in by including <ChecklistPlan> (src/components/ChecklistPlan.astro),
   which holds the markup and a JSON block #plan-data, and by publishing its own
   scoring as window.c365Checklist. Nothing here scores anything itself. */
(function () {
  'use strict';

  var EFF_ORDER = { quick: 0, some: 1, programme: 2 };
  var EFF_WORD = { quick: 'quick win', some: 'some work', programme: 'bigger project' };
  var planState = { size: '', holder: false };
  var PLAN = null, GUIDE = {};
  var opened = false, shown = false;

  function $(id) { return document.getElementById(id); }
  function el(tag, text, style) { var n = document.createElement(tag); if (text != null) n.textContent = text; if (style) n.style.cssText = style; return n; }
  function shortLabel(t) { return String(t).split(' \u2014 ')[0].split(' - ')[0]; }
  function cl() { return window.c365Checklist; }

  function load() {
    if (PLAN) return true;
    try { PLAN = JSON.parse($('plan-data').textContent); } catch (e) { return false; }
    try { GUIDE = JSON.parse($('cl-guidance').textContent); } catch (e) { GUIDE = {}; }
    return true;
  }

  function rankedGaps() {
    var c = cl();
    return c.QUESTIONS.map(function (q, i) {
      var v = c.state[q.id], g = GUIDE[q.id] || {};
      return { id: q.id, i: i, label: shortLabel(q.label), value: v, eff: g.eff || 'some', own: g.own || '', start: g.start || '' };
    }).filter(function (g) { return g.value === 0 || g.value === 1; })
      .sort(function (a, b) { return (a.value - b.value) || (EFF_ORDER[a.eff] - EFF_ORDER[b.eff]) || (a.i - b.i); });
  }

  function renderCost() {
    var box = $('plan-cost');
    if (!box) return;
    box.textContent = '';
    var c = PLAN.costs && PLAN.costs[planState.size];
    if (!c) { box.appendChild(el('p', 'Choose your size to see a range.', 'margin:0;color:#6B6860;')); return; }
    c.rows.forEach(function (r, i) {
      var d = el('div', null, 'border:1px solid #DDD8CF;border-radius:10px;padding:1rem 1.25rem;margin-bottom:.6rem;background:white;');
      d.appendChild(el('div', r.title, 'font-size:.75rem;text-transform:uppercase;letter-spacing:1px;color:#6B6860;font-weight:700;'));
      d.appendChild(el('div', r.value, 'font-size:1.5rem;font-weight:800;color:#A63A12;line-height:1.3;'));
      d.appendChild(el('div', r.note + (i === 0 && PLAN.holder && planState.holder ? ' ' + PLAN.holder.note : ''), 'font-size:.85rem;color:#3A3632;line-height:1.5;'));
      box.appendChild(d);
    });
  }

  /* What the PDF shows: the chosen size, or every size if none was chosen. */
  window.c365PlanCost = function () {
    if (!load() || !PLAN.costs) return null;
    var c = PLAN.costs[planState.size], rows, title;
    if (c) {
      title = c.size;
      rows = c.rows.map(function (r, i) { return [r.title, r.value, r.note + (i === 0 && PLAN.holder && planState.holder ? ' ' + PLAN.holder.note : '')]; });
    } else {
      title = 'By organisation size';
      rows = Object.keys(PLAN.costs).map(function (k) {
        var x = PLAN.costs[k], us = x.rows.filter(function (r) { return r.key === 'us'; }), self = x.rows.filter(function (r) { return r.key === 'self'; })[0];
        return [x.size + ': with Compliance365', us.map(function (r) { return r.value; }).join(' / '), 'Doing it yourself with Checkpoint: ' + self.value];
      });
    }
    var foot = [PLAN.holder ? (planState.holder ? PLAN.holder.note : PLAN.holder.hint) : '', PLAN.foot].filter(Boolean).join(' ');
    /* The summary page quotes only what Compliance365 charges, not outside auditors. */
    var ours = c ? c.rows.filter(function (r) { return r.key === 'us' || r.key === 'self'; }).map(function (r) { return r.title + ': ' + r.value; }) : [];
    return { title: title, rows: rows, foot: foot, ours: ours, tail: PLAN.tail };
  };

  /* What the PDF summary page says about the result and what leadership must do. */
  window.c365PlanSummary = function () {
    if (!load()) return true;
    return { disclaimer: PLAN.disclaimer, leadership: PLAN.leadership };
  };

  window.c365PlanLeadText = function () {
    if (!load() || !PLAN.costs) return '';
    var c = PLAN.costs[planState.size];
    return '\nSize for cost: ' + (c ? c.size : 'not chosen') + (PLAN.holder ? '\nAlready holds ISO 27001: ' + (planState.holder ? 'yes' : 'not ticked') : '') + '\n';
  };

  window.c365PlanRender = function () {
    var plan = $('plan');
    if (!plan || !cl() || !load()) return;
    var c = cl(), total = c.QUESTIONS.length, comp = c.compute();
    /* With the guided flow the plan opens on "See my results"; without it, once every question is answered. */
    var open = opened || !document.documentElement.classList.contains('cl-wizard');
    if (comp.answered < total || !open) { plan.style.display = 'none'; shown = false; return; }

    var band = c.getBand(comp.score, comp.answered), gaps = rankedGaps();
    var no = gaps.filter(function (g) { return g.value === 0; }).length, part = gaps.length - no;
    var secs = c.GROUPS.map(function (g) { return { t: g.title, p: c.computeSection(g.key).pct }; }).sort(function (a, b) { return a.p - b.p; });
    $('plan-summary').textContent = 'You scored ' + comp.score + '% (' + band.label + '). ' +
      (gaps.length ? no + ' of ' + total + ' areas are not in place and ' + part + ' are partly in place. Your weakest area is ' + secs[0].t + '.' : 'Every area is in place. The next job is to prove it with evidence.');

    var gl = $('plan-gaps'); gl.textContent = '';
    gaps.slice(0, 5).forEach(function (g) {
      var li = el('li', null, 'margin-bottom:.6rem;');
      li.appendChild(el('strong', g.label));
      li.appendChild(document.createTextNode(' (' + (g.value === 0 ? 'not in place' : 'partly in place') + ', ' + EFF_WORD[g.eff] + (g.own ? ', owner: ' + g.own : '') + ')'));
      if (g.start) li.appendChild(el('div', 'First step: ' + g.start, 'color:#3A3632;font-size:.92rem;margin-top:.15rem;'));
      gl.appendChild(li);
    });
    if (!gaps.length) gl.appendChild(el('li', 'No gaps from your answers.'));
    if (gaps.length > 5) gl.appendChild(el('li', '\u2026and ' + (gaps.length - 5) + ' more, listed in the PDF.', 'list-style:none;margin-left:-1.2rem;color:#6B6860;'));

    var q = gaps.filter(function (g) { return g.eff === 'quick'; }).length, big = gaps.filter(function (g) { return g.eff === 'programme'; }).length;
    var steps = gaps.length ? [
      q ? 'Start with the ' + q + ' quick win' + (q === 1 ? '' : 's') + '. They are mostly writing and approving, so you can show progress in days.' : 'Start with the top gap above. Write down what good looks like, then fill it.',
      'Give every gap an owner and a date. Write down the evidence that will show it is closed.',
      big ? 'Plan early for the ' + big + ' bigger project' + (big === 1 ? '' : 's') + '. They take months, not weeks.' : 'Work through the rest in order, weakest area first.',
      'Re-run this check in about 90 days, then ' + PLAN.review
    ] : [
      'Check each answer against real evidence. A control with no evidence is still a gap in an audit.',
      'Then ' + PLAN.review
    ];
    var sl = $('plan-steps'); sl.textContent = '';
    steps.forEach(function (t) { sl.appendChild(el('li', t, 'margin-bottom:.4rem;')); });

    renderCost();
    plan.style.display = '';
    if (!shown) {
      shown = true;
      if (typeof window.c365Track === 'function') window.c365Track('checklist_plan_viewed', { framework: PLAN.name, score: comp.score });
      setTimeout(function () { try { plan.scrollIntoView({ behavior: 'smooth', block: 'start' }); plan.focus({ preventScroll: true }); } catch (e) {} }, 150);
    }
  };

  document.addEventListener('cl:results', function () { opened = true; window.c365PlanRender(); });
  document.addEventListener('click', function (e) {
    var t = e.target;
    var b = t.closest && t.closest('.plan-size-btn');
    if (b) {
      planState.size = b.dataset.size;
      document.querySelectorAll('.plan-size-btn').forEach(function (x) {
        var on = x === b;
        x.setAttribute('aria-pressed', on ? 'true' : 'false');
        x.style.background = on ? '#BE4A1E' : 'white';
        x.style.color = on ? 'var(--on-accent)' : '#0B0B0C';
        x.style.borderColor = on ? '#BE4A1E' : '#C8C3B8';
      });
      renderCost();
    }
    if (t && t.id === 'plan-pdf') $('pdfBtn').click();
    if (t && t.id === 'plan-edit') {
      opened = false;
      document.documentElement.classList.remove('cl-plan');
      window.c365PlanRender();
      var h = document.querySelector('.clw-head'); if (h) h.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
  document.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'plan-holder') { planState.holder = !!e.target.checked; renderCost(); }
  });
})();
