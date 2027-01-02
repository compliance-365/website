// What each readiness checklist shows in "Your plan" (on screen) and in the
// PDF summary and cost page. One place, so the seven checklists say the same
// kind of thing in the wording that fits each framework.
//
// Costs come only from the cost estimator (src/data/cost-estimator.js), so
// they always match the cost estimator on the service page. A checklist whose
// framework has no estimator entry (DISP / ISM / IRAP and IS18) shows no cost
// at all. We do not make one up.
//
// Matt's rule (27 Dec 2026): no dollar figure for ISO 27001 holders on ISO
// 42001. They see the normal range and "30–40% lower", worked out from the
// estimator's own factor, so the two cannot drift apart.
import { FRAMEWORKS, SIZES, estimate, audRange, aud } from './cost-estimator.js';
import { AI_READINESS_REVIEW } from './offers.js';

const HOLDER = FRAMEWORKS.iso42001.hasIso27001;

/* "30–40% lower", from the estimator's factor (0.6 to 0.7 of the fee). */
export const holderSaving = `${Math.round((1 - HOLDER.factor[1]) * 100)}–${Math.round((1 - HOLDER.factor[0]) * 100)}% lower`;

const DEFAULT_ASKS = (first) => [first, 'Give the owners above time, and a date for each gap.'];

/* Wording per checklist. `disclaimer` says what the result is not. `review` is
   the last step, and the last ask of leadership. */
export const WORDING = {
  iso42001: {
    name: 'ISO 42001', cost: 'iso42001', noun: 'certification',
    disclaimer: 'This is a self-check built from your own answers. It is not an audit and does not promise certification.',
    review: 'ask for an independent review before you book a certification body.',
    leadership: [...DEFAULT_ASKS('Name an executive sponsor and confirm which AI systems and uses are in scope.'), 'Ask for an independent review before you book a certification body.'],
  },
  iso27001: {
    name: 'ISO 27001', cost: 'iso27001', noun: 'certification',
    disclaimer: 'This is a self-check built from your own answers. It is not an audit and does not promise certification.',
    review: 'ask for an independent review before you book a certification body.',
    leadership: [...DEFAULT_ASKS('Name an executive sponsor and confirm the scope of the ISMS.'), 'Ask for an independent review before you book a certification body.'],
  },
  iso27701: {
    name: 'ISO 27701', cost: 'iso27701', noun: 'certification',
    disclaimer: 'This is a self-check built from your own answers. It is not an audit and does not promise certification.',
    review: 'ask for an independent review before you book a certification body.',
    leadership: [...DEFAULT_ASKS('Name a privacy lead and confirm which products, systems and regions handle personal information.'), 'Ask for an independent review before you book a certification body.'],
  },
  soc2: {
    name: 'SOC 2', cost: 'soc2', noun: 'report',
    disclaimer: 'This is a self-check built from your own answers. It is not an audit and it is not a SOC 2 report. Only an independent CPA firm can issue a SOC 2 report.',
    review: 'talk to an auditor about the report type and audit period before you agree any dates.',
    leadership: [...DEFAULT_ASKS('Name an executive sponsor and confirm the system and the criteria in scope.'), 'Talk to an auditor about the report type and audit period before you agree any dates.'],
  },
  'essential-eight': {
    name: 'Essential Eight', cost: 'essential8', noun: 'maturity level',
    disclaimer: 'This is a self-check built from your own answers. It is not an assessment against the ASD Essential Eight maturity model, and it does not give you a maturity level.',
    review: 'ask an independent assessor to check your position before you tell customers where you stand.',
    leadership: ['Agree which maturity level you are aiming for.', ...DEFAULT_ASKS('').slice(1), 'Ask an independent assessor to check your position before you tell customers where you stand.'],
  },
  'disp-ism-irap': {
    name: 'DISP / ISM / IRAP', cost: null, noun: 'assessment',
    disclaimer: 'This is a self-check built from your own answers. It is not an IRAP assessment, and it does not decide DISP membership. Only an IRAP assessor can assess your system against the ISM, and Defence decides DISP membership.',
    review: 'agree your IRAP scope and assessor before you commit to any dates.',
    leadership: ['Confirm the DISP level and the classification you are aiming for.', ...DEFAULT_ASKS('').slice(1), 'Agree your IRAP scope and assessor before you commit to any dates.'],
  },
  'nist-csf': {
    name: 'NIST CSF', cost: 'nistcsf', noun: 'profile',
    disclaimer: 'This is a self-check built from your own answers. NIST CSF is a framework, not a certification, so there is no audit and no pass mark. It is not a formal assessment.',
    review: 'ask an independent reviewer to check your Current Profile before you report it to the board or a customer.',
    leadership: ['Name an executive owner for cyber risk and agree the Target Profile.', ...DEFAULT_ASKS('').slice(1), 'Ask an independent reviewer to check your Current Profile before you report it to the board or a customer.'],
  },
  is18: {
    name: 'IS18', cost: null, noun: 'compliance',
    disclaimer: 'This is a self-check built from your own answers. It is not an audit and it does not show that you comply with IS18.',
    review: 'check what your contracts and agency customers ask you to evidence.',
    leadership: ['Name the accountable officer for information security.', ...DEFAULT_ASKS('').slice(1), 'Check what your Queensland Government contracts ask you to evidence, and by when.'],
  },
};

const US_NOTE = 'Fixed price. Checkpoint is included for the engagement.';
const SELF_NOTE = 'Checkpoint licence. You do the work, and we can add consulting days when you want help.';

/* One row per size: what Compliance365 charges, what an outside auditor
   charges (paid to them), and Checkpoint on its own. Null if the estimator
   has no entry for the framework. */
function costsFor(fwKey) {
  const f = fwKey && FRAMEWORKS[fwKey];
  if (!f) return null;
  const out = {};
  for (const s of SIZES) {
    const rows = [];
    for (const scope of f.scopes) {
      const e = estimate({ fw: fwKey, size: s.id, approach: 'consulting', scope: scope.id });
      rows.push({ key: 'us', title: 'With Compliance365 doing the work' + (f.scopes.length > 1 ? ' (' + scope.label + ')' : ''), value: audRange(e.year1Ours), note: US_NOTE });
    }
    const self = estimate({ fw: fwKey, size: s.id, approach: 'selfserve', scope: f.scopes[0].id });
    rows.push({ key: 'self', title: 'Doing it yourself with Checkpoint', value: (self.year1From ? 'from ' : '') + aud(self.year1Ours[0]) + ' a year', note: SELF_NOTE });
    if (f.audit) rows.push({ key: 'audit', title: f.audit.label, value: audRange(f.audit.bands[s.id]), note: 'Paid directly to the firm that audits you, not to Compliance365.' });
    if (f.later) rows.push({ key: 'later', title: f.later.label, value: audRange(f.later.bands[s.id]) + ' a year', note: 'Paid directly to the firm that audits you, not to Compliance365.' });
    out[s.id] = { size: s.label, rows };
  }
  return out;
}

const ESTIMATE_NOTE = 'These are ranges from our published prices, not a quote. Your real price depends on your scope, so we confirm it in a free call.';

/* Everything the plan block and the PDF need for one checklist. */
export function planFor(slug) {
  const w = WORDING[slug];
  if (!w) throw new Error(`checklist-plan: no wording for "${slug}"`);
  const f = w.cost && FRAMEWORKS[w.cost];
  const costs = costsFor(w.cost);
  const foot = [];
  if (f && f.auditQuoted) foot.push(f.auditQuoted);
  if (f) foot.push(...(f.notes || []));
  if (costs) foot.push(ESTIMATE_NOTE);
  const holder = slug === 'iso42001'
    ? { label: 'We already hold ISO 27001 certification', note: `You already hold ISO 27001, so expect the Compliance365 price to be ${holderSaving}.`, hint: `Already certified to ISO 27001? The Compliance365 fixed price is usually ${holderSaving}, because much of the management system is already in place.` }
    : null;
  return {
    slug, name: w.name, noun: w.noun, disclaimer: w.disclaimer, review: w.review, leadership: w.leadership,
    costs, foot: foot.join(' '), holder,
    tail: f && (f.audit || f.auditQuoted) ? ' Fees paid to an outside auditor are separate.' : '',
    review42001: slug === 'iso42001' ? { exGst: AI_READINESS_REVIEW.exGst, upTo: AI_READINESS_REVIEW.upToPeople } : null,
  };
}

/* Kept for the ISO 42001 tests: the notes the plan shows. */
export const COST_NOTES = {
  audit: FRAMEWORKS.iso42001.auditQuoted,
  holder: planFor('iso42001').holder.hint,
  estimate: ESTIMATE_NOTE,
};
