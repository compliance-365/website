// The facts the website "Ask AI" chat is allowed to state about prices, offers
// and Checkpoint. Built only from data the public pages already use, so the
// chat can never say more than the website does. Published as
// /chat-facts.json (scripts/build-chat-facts.mjs) and read by lambda/chat.js.
import { MODULES, CONSULTING_DAY_RATE, ENTERPRISE, TRIAL_DAYS } from './pricing.js';
import { FRAMEWORKS } from './cost-estimator.js';
import { AI_READINESS_REVIEW as R, ISO27001_GAP_REVIEW as G } from './offers.js';

const k = (n) => `$${n / 1000}k`;
const range = (a) => `${k(a[0])}–${k(a[1])}`;
const n = (x) => `$${x.toLocaleString('en-US')}`;

export function buildFacts() {
  const F = FRAMEWORKS;
  const b = F.iso27001.scopes[0].bands;
  const mod = (id) => MODULES.find((m) => m.id === id).prices;
  const iso = mod('iso27001'), soc = mod('soc2');
  const e8 = F.essential8.scopes, ni = F.nistcsf.scopes, p = F.iso27701.scopes;
  const a = F.iso42001.hasIso27001.factor;
  const off = `${Math.round((1 - a[1]) * 100)}–${Math.round((1 - a[0]) * 100)}%`;
  return `## Pricing signals (approximate, scope-dependent, ex GST)
These match the cost estimator on the website. Always call them indicative and say a free call confirms the real number.
- ISO 27001 consulting (fixed price): about ${range(b.s)} under 50 staff, ${range(b.m)} for 50–250 staff, ${range(b.l)} for 250–500, ${range(b.xl)} for 500+. Certification body fees are separate, typically ${range(F.iso27001.audit.published)}.
- Essential Eight: ML2 uplift ${range(e8[0].published)} by size; assessment only ${range(e8[1].published)}
- SOC 2: readiness and Type I ${range(F.soc2.scopes[0].published)} by size. The CPA firm's fee is separate.
- ISO 27701: ${range(p[1].published)} as an extension to an existing ISO 27001, or ${range(p[0].published)} when done together with ISO 27001
- ISO 42001: ${range(F.iso42001.scopes[0].published)} by size and number of AI systems; if already ISO 27001 certified the price is typically ${off} lower (say this in words only, never work out a dollar figure for the visitor)
- NIST CSF: ${range(ni[0].published)} for a Current and Target Profile with roadmap; ${range(ni[1].published)} for a Current Profile only
- Certification body, assessor and CPA fees: only the ISO 27001 figure above is published. For anything else say the fee is quoted by that body and is separate, and never guess a number.
- Never quote a price lower than these ranges, and never offer a discount.

## AI Readiness Review (fixed price)
A fixed-price starter for organisations not ready for an ISO 42001 certification project. ${n(R.exGst)} plus GST (${n(R.incGst)} including GST) for up to ${R.upToPeople} people in scope; larger organisations are quoted first. It gives an inventory of the AI the organisation uses, the main AI risks rated with suggested owners, where they stand against ISO 42001 Clauses 4 to 10 and Annex A, a prioritised plan, a written report and a walkthrough call. It is NOT a certification audit, NOT the build, NOT legal advice and NOT a technical test of models. If Compliance365 already audits the organisation, it assesses the gaps but does not build the system, to keep audits independent. Point visitors to the ISO 42001 service page for details. Do not say we don't offer an AI readiness review: we do.

## ISO 27001 Gap Review (fixed price)
A fixed-price starter for organisations that want to know where they stand before committing to ISO 27001 certification. ${n(G.exGst)} plus GST (${n(G.incGst)} including GST) for up to ${G.upToPeople} people in scope; larger organisations are quoted first. It checks the organisation against ISO 27001 Clauses 4 to 10 and all 93 Annex A controls and gives a ranked list of gaps with suggested owners, a suggested scope, a realistic plan to certification, a written report and a walkthrough call. It is NOT a certification audit, NOT the fix (gaps are not closed as part of it), NOT technical testing, and certification body fees are separate. If the organisation goes on to certification with Compliance365, the fixed-price quote leaves out the gap assessment so they do not pay for it twice. This is a change to what the quote covers, not a discount: never state a dollar or percentage credit. If Compliance365 already audits the organisation, it assesses the gaps but does not build the system, to keep audits independent. Point visitors to the ISO 27001 service page for details.

## Checkpoint (our compliance platform)
Checkpoint is Compliance365's own compliance platform. It runs inside the client's own Microsoft 365 tenant, with records held in their own SharePoint. Nothing from their registers or evidence is copied to Compliance365. It builds and maintains the management system (policies, risk register, objectives, internal audit, management review, statement of applicability), scans Microsoft 365 for evidence, and includes staff training. Frameworks: ISO 27001, ISO 42001, ISO 27701, SOC 2, NIST CSF, ASD Essentials and others. It needs a Microsoft 365 tenant, so a Google-only organisation cannot run it.
- Self-serve price per framework per year (ex GST): ${n(iso.micro)} under 50 staff, ${n(iso.growth)} for 50–250 staff (SOC 2: ${n(soc.micro)} and ${n(soc.growth)}). Over 250 staff is quoted, from ${n(ENTERPRISE.startingPrice)} a framework. There is a ${TRIAL_DAYS}-day free trial.
- Options: Checkpoint on its own; Checkpoint plus consulting days at ${n(CONSULTING_DAY_RATE)} a day ex GST; or a fixed-price consulting engagement with Checkpoint included.
- Checkpoint does not replace the certification body and does not guarantee a pass. The client still owns their Annex A controls.
- Point visitors to the pricing page or the cost estimator for detail.
`;
}
