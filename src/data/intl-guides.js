/**
 * intl-guides.js
 * ==============
 * Copy for the text guides on www.compliance365.io, one per country
 * (rendered by src/components/intl/IntlGuide.astro). Keyed by
 * "<region>/<page>", which must match INTL_GUIDES in site.js.
 *
 * Facts about local schemes come from official sources checked 7 Dec 2026
 * (see the note at the top of regions.js) plus long-standing rules (UK
 * GDPR 72-hour breach reporting; NZ serious-harm breach test; Singapore
 * 500-person breach threshold). They are context for buyers, never a
 * service we certify against. Recheck about yearly.
 * British spelling. No author, no client names.
 */
export const INTL_GUIDE_COPY = {
  'sg/iso-27001-pdpa-cyber-trust': {
    region: 'sg',
    regionName: 'Singapore',
    title: 'ISO 27001, PDPA and Cyber Trust: What Singapore Buyers Ask',
    description: 'How ISO 27001 lines up with the CSA Cyber Trust mark, PDPA accountability and MAS expectations for suppliers, and what one programme can cover.',
    eyebrow: 'Singapore · ISO/IEC 27001 · PDPA · Cyber Trust',
    h1: 'ISO 27001, PDPA and Cyber Trust: ',
    h1em: 'one programme, three questions.',
    lead: 'Singapore buyers rarely ask for “ISO 27001” on its own. They ask about the Cyber Trust mark, about PDPA accountability, and, if they are a financial institution, about the MAS technology risk expectations passed on to suppliers. Most of the evidence is the same. This guide shows where it overlaps and where it does not.',
    sections: [
      { h: 'Cyber Trust mark and ISO 27001', body: [
        'The Cyber Security Agency of Singapore (CSA) runs the Cyber Trust mark, a risk-based standard for organisations of different sizes. Its 2025 edition (SS 712:2025) adds cloud, AI and operational technology security. CSA publishes a mapping between it and ISO/IEC 27001:2022, so an ISO 27001 management system already answers much of it.',
        'The two are separate certifications. Cyber Trust certification comes from a certification body appointed by CSA, which you choose, and ISO 27001 comes from an accredited certification body. Check which one your customer actually names before you spend money.' ] },
      { h: 'What the PDPA expects you to be able to show', body: [
        'The Personal Data Protection Act expects documented data protection policies and practices, a named Data Protection Officer, and a process to assess data breaches. A notifiable breach (one likely to cause significant harm, or affecting 500 or more people) must be reported to the PDPC within three calendar days of the organisation assessing that it is notifiable.',
        'ISO 27001 gives you the security controls and incident process. ISO 27701 adds the privacy records on top of the same management system: what personal data you hold, why, who it goes to, and how you respond to breaches and requests. It is certifiable, but it is not a PDPC scheme, so treat it as evidence and not a substitute for compliance.' ] },
      { h: 'If you supply a bank or insurer', body: [
        'Financial institutions work to the MAS Technology Risk Management Guidelines and its notices on technology risk and cyber hygiene, and they pass those expectations down to suppliers through security reviews. An ISO 27001 management system with a current Statement of Applicability, a risk register and internal audit records answers most of a supplier review in one document set.',
        'It will not answer every question. Reviews often add specific asks, such as resilience testing or exit plans, which you answer separately.' ] },
      { h: 'Where Microsoft 365 helps', body: [
        'Most of the technical controls (multi-factor authentication, conditional access, audit logging, device management, retention) already live in your Microsoft 365 tenant. Reading those settings directly gives evidence that stays current, instead of screenshots gathered the week before an audit.' ] },
    ],
    faq: [
      { q: 'Do we need ISO 27001 or the Cyber Trust mark?', a: 'It depends on who is asking. Ask the customer which they require. If you serve both public-sector and international buyers, ISO 27001 travels further, and CSA’s mapping means the work is not wasted if Cyber Trust is asked for later.' },
      { q: 'Does ISO 27001 make us PDPA compliant?', a: 'No. ISO 27001 secures information, which supports the PDPA’s protection obligation. PDPA compliance also covers consent, purpose, access and correction, retention and transfer rules. ISO 27701 helps you evidence those, but compliance is judged against the law.' },
      { q: 'Can you issue the certificate?', a: 'No. Certificates come from an independent certification body that you engage. We prepare you for the audit and do not certify our own work.' },
    ],
    related: [
      { name: 'Compliance365 in Singapore', href: '/sg/' },
      { name: 'ISO 27001 service', href: 'services/iso27001/' },
      { name: 'ISO 27701 service', href: 'services/iso27701/' },
    ],
    reviewed: '11 December 2026',
  },

  'nz/iso-27001-privacy-act-2020-nzism': {
    region: 'nz',
    regionName: 'New Zealand',
    title: 'ISO 27001, the Privacy Act 2020 and NZISM: A Plain Guide',
    description: 'How ISO 27001 fits with the NZ Privacy Act 2020 (including IPP 3A), the NZISM and buyer security questionnaires, and what it does not cover.',
    eyebrow: 'New Zealand · ISO/IEC 27001 · Privacy Act 2020 · NZISM',
    h1: 'ISO 27001, the Privacy Act and NZISM: ',
    h1em: 'what each one asks of you.',
    lead: 'New Zealand organisations get asked about security from three directions: government agencies working to the NZISM, the Privacy Commissioner under the Privacy Act 2020, and larger customers with security questionnaires. They overlap, but they are not the same thing. This guide sorts out which one answers what.',
    sections: [
      { h: 'Selling to government', body: [
        'Government agencies work to the New Zealand Information Security Manual (NZISM) and the Protective Security Requirements, and the NCSC’s Minimum Cyber Security Standards set baseline controls for mandated agencies. Agencies increasingly ask suppliers to show the same discipline.',
        'ISO 27001 is a well-recognised way to evidence it, but it is not the NZISM, and an agency may still ask for controls that go beyond your certificate. Ask what the agency will accept before you build.' ] },
      { h: 'The Privacy Act 2020, now with IPP 3A', body: [
        'A privacy breach that has caused, or is likely to cause, serious harm must be reported to the Privacy Commissioner, and to affected people, as soon as practicable. Since 1 May 2026, Information Privacy Principle 3A also requires you to tell people when you collect their information from someone else, and biometric systems fall under the Biometric Processing Privacy Code.',
        'ISO 27001 secures the information and gives you an incident process. ISO 27701 adds privacy records on the same system, such as what you hold, where it came from and who sees it. Neither replaces your legal obligations. They help you show you are meeting them.' ] },
      { h: 'Questionnaires from larger and overseas buyers', body: [
        'Enterprise customers, and Australian and other overseas buyers in particular, often ask for ISO 27001 in security reviews. A current certificate and Statement of Applicability answer most of those questions at once, which saves time on each new deal.' ] },
      { h: 'Remote delivery from across the Tasman', body: [
        'The work runs over Microsoft Teams inside your own Microsoft 365, so there is no site visit. The registers and evidence stay in your tenant. The audit itself is done by an independent certification body that you choose.' ] },
    ],
    faq: [
      { q: 'Is ISO 27001 the same as meeting the NZISM?', a: 'No. They are different documents with different controls. ISO 27001 is a management system standard you can be certified against. The NZISM is government guidance. There is overlap, and an ISMS helps, but check what an agency requires.' },
      { q: 'Does ISO 27701 satisfy the Privacy Act?', a: 'No. The Act is law and ISO 27701 is a voluntary standard. ISO 27701 helps you keep the records that show how you handle personal information.' },
      { q: 'Do you issue the certificate?', a: 'No. An independent accredited certification body issues it. We prepare you for that audit.' },
    ],
    related: [
      { name: 'Compliance365 in New Zealand', href: '/nz/' },
      { name: 'ISO 27001 service', href: 'services/iso27001/' },
      { name: 'ISO 27701 service', href: 'services/iso27701/' },
    ],
    reviewed: '11 December 2026',
  },

  'uk/iso-27001-or-cyber-essentials': {
    region: 'uk',
    regionName: 'United Kingdom',
    title: 'ISO 27001 or Cyber Essentials? Which One UK Buyers Mean',
    description: 'How Cyber Essentials, Cyber Essentials Plus and ISO 27001 differ, which a UK buyer usually means, and how UK GDPR fits in. Plain guide for small teams.',
    eyebrow: 'United Kingdom · Cyber Essentials · ISO/IEC 27001 · UK GDPR',
    h1: 'ISO 27001 or Cyber Essentials? ',
    h1em: 'Check which one the buyer means.',
    lead: 'UK customers and tenders ask for “security certification” and mean different things by it. Cyber Essentials is a baseline of five technical controls. ISO 27001 is a management system for all of your information security. Many organisations need both, in a sensible order.',
    sections: [
      { h: 'What each one is', body: [
        'Cyber Essentials is the government-backed scheme run through the NCSC and its delivery partner IASME. It covers five technical controls. The basic level is a self-assessment verified by a certification body. Cyber Essentials Plus adds independent technical testing of your systems.',
        'ISO 27001 is an international standard for an information security management system: risk assessment, policies, a Statement of Applicability, internal audit and management review. It is certified by an accredited certification body and covers people and process as well as technology.' ] },
      { h: 'Which one a buyer usually means', body: [
        'Public-sector contracts and many supply chains name Cyber Essentials or Cyber Essentials Plus as a minimum. Larger enterprise and international customers more often ask for ISO 27001. Read the tender or questionnaire for the exact scheme and level. Do not assume.',
        'A common path is Cyber Essentials first, because it is quick and cheap to start, then ISO 27001 when customers ask for it. Much of the technical evidence carries across.' ] },
      { h: 'Where UK GDPR fits', body: [
        'UK GDPR is law. A personal data breach that is likely to risk people’s rights must be reported to the ICO within 72 hours of becoming aware of it. Neither certificate makes you compliant. ISO 27001 gives you the security and incident process, and ISO 27701 adds privacy records to the same management system.' ] },
      { h: 'Doing it in Microsoft 365', body: [
        'If you run on Microsoft 365, many of the Cyber Essentials and ISO 27001 technical controls can be read from your tenant: multi-factor authentication, device management, patching and audit logging. We have a guide to which Cyber Essentials controls can be checked automatically and which need a person.' ] },
    ],
    faq: [
      { q: 'Does ISO 27001 replace Cyber Essentials?', a: 'No. They are separate schemes. Some buyers require Cyber Essentials specifically, so an ISO 27001 certificate will not always satisfy them. Check the requirement.' },
      { q: 'Which should a small team do first?', a: 'If a tender or customer names one, do that one. Otherwise Cyber Essentials is usually the faster first step, and the work is not wasted if you move to ISO 27001 later.' },
      { q: 'Who issues the certificates?', a: 'Independent certification bodies. Cyber Essentials comes from an IASME-licensed body and ISO 27001 from an accredited certification body. We prepare you and do not certify our own work.' },
    ],
    related: [
      { name: 'Compliance365 in the UK', href: '/uk/' },
      { name: 'Cyber Essentials on Microsoft 365', href: '/uk/cyber-essentials-microsoft-365/' },
      { name: 'Cyber Essentials readiness checker', href: '/uk/cyber-essentials-checker/' },
      { name: 'ISO 27001 service', href: 'services/iso27001/' },
    ],
    reviewed: '11 December 2026',
  },
};
