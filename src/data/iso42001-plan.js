// The "likely cost" shown in the ISO 42001 personal plan (/checklist/iso42001/).
// It is built only from the cost estimator, so it always matches the cost
// estimator on the service page and the cost guide. Nothing is typed in twice.
//
// Matt's rule (27 Dec 2026): no dollar figures for clients who already hold
// ISO 27001. They see the normal range and "30–40% lower", worked out from the
// estimator's own factor, so the two cannot drift apart.
import { FRAMEWORKS, SIZES, estimate, audRange, aud } from './cost-estimator.js';

const HOLDER = FRAMEWORKS.iso42001.hasIso27001;

/* "30–40% lower", from the estimator's factor (0.6 to 0.7 of the fee). */
export const holderSaving = `${Math.round((1 - HOLDER.factor[1]) * 100)}–${Math.round((1 - HOLDER.factor[0]) * 100)}% lower`;

/* One row per organisation size, as plain text ready to show. */
export function planCosts() {
  const out = {};
  for (const s of SIZES) {
    const ours = estimate({ fw: 'iso42001', size: s.id, approach: 'consulting' });
    const self = estimate({ fw: 'iso42001', size: s.id, approach: 'selfserve' });
    out[s.id] = {
      size: s.label,
      withUs: audRange(ours.year1Ours),
      withUsNote: 'Fixed price. Checkpoint is included for the engagement.',
      selfServe: (self.year1From ? 'from ' : '') + aud(self.year1Ours[0]) + ' a year',
      selfServeNote: 'Checkpoint licence. You do the work, and we can add consulting days when you want help.',
    };
  }
  return out;
}

export const COST_NOTES = {
  audit: FRAMEWORKS.iso42001.auditQuoted,
  holder: `Already certified to ISO 27001? The Compliance365 fixed price is usually ${holderSaving}, because much of the management system is already in place.`,
  estimate: 'These are ranges from our published prices, not a quote. Your real price depends on your scope, so we confirm it in a free call.',
};
