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

  'sg/iso-27001-for-mas-supplier-reviews': {
    region: 'sg',
    regionName: 'Singapore',
    title: 'ISO 27001 for MAS-Driven Supplier Security Reviews in Singapore',
    description: 'Supplying a Singapore bank, insurer or payments firm? How ISO 27001 answers the security review their MAS technology risk duties lead them to send you.',
    eyebrow: 'Singapore · Financial-sector suppliers · ISO/IEC 27001 · MAS TRM',
    h1: 'Supplying a Singapore financial institution? ',
    h1em: 'What the security review is really asking.',
    lead: 'The MAS Technology Risk Management Guidelines apply to the financial institutions MAS regulates, not to their suppliers. But those institutions answer to MAS for the technology they rely on, so they send suppliers security questionnaires and ask for evidence. This guide explains what that review usually looks for and how an ISO 27001 management system answers most of it.',
    sections: [
      { h: 'Who the MAS guidelines apply to', body: [
        'MAS published the current Technology Risk Management Guidelines on 18 January 2021. They apply to regulated entities in banking, insurance, capital markets and payments. A software or service supplier is not regulated by them directly.',
        'The effect on you is indirect. A regulated customer must manage the risk of the technology and third parties it uses, so it asks its suppliers to show how they protect information and keep services running. MAS also has a separate focus area on third-party risk management, which your customer will be working to.' ] },
      { h: 'What a supplier review usually asks for', body: [
        'Reviews differ, but most ask for the same things: your information security policy, how you assess and treat risk, who has access to customer data and how that access is controlled, how you handle incidents, how you test and patch systems, and what happens if you have an outage or leave a contract.',
        'An ISO 27001 management system produces most of those as ordinary records: a risk register, a Statement of Applicability that lists each control with its status and owner, an incident procedure, internal audit reports and management review minutes.' ] },
      { h: 'What ISO 27001 does not cover for you', body: [
        'A certificate is not a pass. Customers often add specific questions, such as resilience testing, exit plans, data location or subcontractors. Answer them from your own records, and do not claim a control you cannot show.',
        'Check what the customer actually accepts. Some ask for the certificate, some for the Statement of Applicability and audit summary, and some want to run their own assessment.' ] },
      { h: 'Keeping the evidence current', body: [
        'The reviews that go badly are the ones answered from out-of-date screenshots. If you run on Microsoft 365, many technical controls (multi-factor authentication, conditional access, audit logging, device management, retention) can be read straight from your tenant, so the answers match what is configured today.' ] },
    ],
    faq: [
      { q: 'Do the MAS guidelines apply to us as a supplier?', a: 'Not directly. They apply to the financial institutions MAS regulates. Your customer will pass its expectations to you through contract terms and security reviews.' },
      { q: 'Is ISO 27001 enough to pass a bank’s review?', a: 'It answers most of the common questions with records you already keep, but reviews often add specific asks. Treat the certificate as a strong start, not a guarantee.' },
      { q: 'Can you issue the certificate?', a: 'No. Certificates come from an independent certification body that you engage. We prepare you for the audit and do not certify our own work.' },
    ],
    related: [
      { name: 'Compliance365 in Singapore', href: '/sg/' },
      { name: 'ISO 27001, PDPA and Cyber Trust', href: '/sg/iso-27001-pdpa-cyber-trust/' },
      { name: 'ISO 27001 service', href: 'services/iso27001/' },
    ],
    reviewed: '19 December 2026',
  },

  'nz/privacy-act-ipp-3a-indirect-collection': {
    region: 'nz',
    regionName: 'New Zealand',
    title: 'Privacy Act IPP 3A: Telling People About Indirect Collection',
    description: 'IPP 3A, in force since May 2026, means telling people when you collect their information from someone else. What it asks and how to keep the records.',
    eyebrow: 'New Zealand · Privacy Act 2020 · IPP 3A · ISO/IEC 27701',
    h1: 'IPP 3A: telling people when you collect their information ',
    h1em: 'from someone else.',
    lead: 'Information privacy principle 3A is new. It applies when your organisation collects personal information about a person from a source other than that person, such as a partner, a data broker or a client who shares their customers’ details. This guide sets out what the principle asks and the records that make it easy to show.',
    sections: [
      { h: 'What IPP 3A asks', body: [
        'When you collect personal information indirectly, you must take reasonable steps to make sure the person knows that it has been collected, why, who it may go to, who is collecting and holding it, and their rights to see and correct it. If the collection is authorised or required by law, you also say which law.',
        'The steps are due as soon as reasonably practicable after collection, unless you took them earlier. The Privacy Commissioner publishes guidance, so read it for your sector.' ] },
      { h: 'When you do not have to', body: [
        'The principle has exceptions. They include the person already knowing those points, the information being publicly available, telling them being not reasonably practicable, and the information not being used in identifiable form. Use an exception only after you have written down why it applies in that case.',
        'Before relying on indirect collection at all, check that you have a proper basis for it under IPP 2.' ] },
      { h: 'The records that make this manageable', body: [
        'You cannot tell people about collection you have not mapped. A record of processing lists what personal information you collect, from whom, for what purpose and who receives it. It tells you which collections are indirect, and gives you the wording for the notice.',
        'ISO 27701 builds exactly those records into a certifiable privacy management system on the same base as ISO 27001. It supports your accountability, but compliance is judged against the Privacy Act and not the certificate.' ] },
      { h: 'Practical first steps', body: [
        'List every place you receive information about people from a third party. Decide, for each, how and when the person will be told, or which exception applies and why. Update your privacy statement and any supplier or partner terms, and keep the decision records.' ] },
    ],
    faq: [
      { q: 'When did IPP 3A start?', a: 'It came into force in May 2026. The Privacy Commissioner’s guidance gives the details for existing information, so check it for your case.' },
      { q: 'Does IPP 3A mean we must notify people about every collection?', a: 'No. There are exceptions, such as the person already knowing, or the information not being used in identifiable form. Record the reason when you rely on one.' },
      { q: 'Does ISO 27701 make us compliant?', a: 'No. It organises the privacy records and controls that help you show compliance. The law is the test, and legal advice is the place to resolve doubtful cases.' },
    ],
    related: [
      { name: 'Compliance365 in New Zealand', href: '/nz/' },
      { name: 'ISO 27001, the Privacy Act 2020 and NZISM', href: '/nz/iso-27001-privacy-act-2020-nzism/' },
      { name: 'What a good record of processing looks like', href: 'resources/what-a-good-ropa-looks-like/' },
      { name: 'ISO 27701 service', href: 'services/iso27701/' },
    ],
    reviewed: '19 December 2026',
  },

  'uk/iso-27701-uk-gdpr': {
    region: 'uk',
    regionName: 'United Kingdom',
    title: 'ISO 27701 and UK GDPR: What the Certificate Does and Does Not Do',
    description: 'ISO 27701 extends ISO 27001 with privacy controls. How it helps with UK GDPR accountability, what the ICO says about certification, and what it will not do.',
    eyebrow: 'United Kingdom · ISO/IEC 27701 · UK GDPR · ICO',
    h1: 'ISO 27701 and UK GDPR: ',
    h1em: 'useful evidence, not a compliance certificate.',
    lead: 'UK customers increasingly ask whether a supplier’s privacy practice is certified. ISO 27701 is the international privacy extension to ISO 27001. It is a good way to organise your privacy records, but it is not the same as complying with UK GDPR. This guide explains the difference in plain terms.',
    sections: [
      { h: 'What ISO 27701 is', body: [
        'ISO 27701 adds privacy controls and requirements to an ISO 27001 information security management system. It covers things such as what personal data you hold and why, who it goes to, how you handle requests and breaches, and the roles you play as controller or processor. Because it sits on the same system, one internal audit and one management review cover both.' ] },
      { h: 'What the ICO says about certification', body: [
        'The ICO describes ISO 27001, ISO 27701 and BS 10012 as management systems that focus on policies and procedures. UK GDPR certification, by contrast, focuses on specific processing operations and is normally for a service rather than a whole organisation. The ICO has approved the criteria for its first UK GDPR certification scheme, and it publishes a register of schemes, so check there for current ones.',
        'The practical result is that an ISO 27701 certificate is useful evidence of good governance, but you should not describe it as UK GDPR certification.' ] },
      { h: 'What it helps you show', body: [
        'UK GDPR expects you to be able to demonstrate accountability: records of processing, documented policies, breach handling, data subject request handling, and contracts with processors. ISO 27701 makes you keep each of those as a controlled record. A personal data breach that is likely to risk people’s rights must still be reported to the ICO within 72 hours of becoming aware of it, and the management system makes sure someone owns that decision.' ] },
      { h: 'Who should consider it', body: [
        'Consider it if customers or tenders ask for privacy assurance, if you act as a processor for other organisations, or if you already hold ISO 27001 and want the privacy records on the same system. If nobody is asking, spend first on your records of processing and your breach process, which you need anyway.' ] },
    ],
    faq: [
      { q: 'Is ISO 27701 a UK GDPR certification?', a: 'No. It is an international management system standard. UK GDPR certification is a separate, ICO-approved type of scheme with its own criteria.' },
      { q: 'Do we need ISO 27001 first?', a: 'ISO 27701 is built as an extension to ISO 27001, so you normally implement them together or add 27701 to an existing ISMS.' },
      { q: 'Can you issue the certificate?', a: 'No. Certificates come from an accredited certification body that you engage. We prepare you for the audit and do not certify our own work.' },
    ],
    related: [
      { name: 'Compliance365 in the UK', href: '/uk/' },
      { name: 'ISO 27001 or Cyber Essentials?', href: '/uk/iso-27001-or-cyber-essentials/' },
      { name: 'ISO 27001 vs ISO 27701: the difference', href: 'blog/iso-27001-vs-iso-27701-australia/' },
      { name: 'ISO 27701 service', href: 'services/iso27701/' },
    ],
    reviewed: '19 December 2026',
  },

  'us/soc-2-vs-iso-27001': {
    region: 'us',
    regionName: 'United States',
    title: 'SOC 2 vs ISO 27001: Which One Do US Buyers Want?',
    description: 'How SOC 2 and ISO 27001 differ, what US enterprise buyers usually ask for, and how one set of controls and evidence can cover both. A plain guide.',
    eyebrow: 'United States · SOC 2 · ISO/IEC 27001',
    h1: 'SOC 2 or ISO 27001? ',
    h1em: 'Ask the buyer, then build once.',
    lead: 'US enterprise customers most often ask for a SOC 2 report. Customers outside the US, and some large ones inside it, ask for ISO 27001. They overlap heavily, so the sensible approach is to find out which your buyers name, then build one control set that serves both.',
    sections: [
      { h: 'The core difference', body: [
        'SOC 2 is an attestation report. An independent CPA firm examines your controls against the AICPA Trust Services Criteria and issues a report that your customers read. A Type I report covers the design of controls at a point in time. A Type II report covers how they operated over an observation period.',
        'ISO 27001 is a certification of a management system. An accredited certification body audits it and issues a certificate, which is renewed through annual surveillance audits and a recertification audit every three years.' ] },
      { h: 'Which one buyers usually mean', body: [
        'In the US, security questionnaires and procurement teams often name SOC 2, and many want a Type II. Buyers in Europe, Asia and the Middle East more often ask for ISO 27001. If you sell in both, the second request often arrives within a year of the first.',
        'Read the contract or questionnaire for the exact one. Do not assume one satisfies the other.' ] },
      { h: 'Where they overlap', body: [
        'Both expect a risk assessment, access control, change management, logging, incident response, vendor management and evidence that you do what you say. A Statement of Applicability under ISO 27001 and the control descriptions in a SOC 2 report are different documents describing largely the same controls.',
        'Where they differ is mostly in form. ISO 27001 requires the management system itself: scope, objectives, internal audit and management review. SOC 2 lets you choose which Trust Services Criteria to include beyond security, and it is written for your customers to read.' ] },
      { h: 'A sensible order', body: [
        'If a customer is waiting on a SOC 2 report, start there, and build the controls so the evidence also supports ISO 27001 later. If your market is mostly outside the US, start with ISO 27001. Either way, keep one evidence set and one risk register.' ] },
    ],
    faq: [
      { q: 'Does ISO 27001 replace SOC 2?', a: 'No. Some US buyers require a SOC 2 report specifically. An ISO 27001 certificate helps, but it will not always satisfy them.' },
      { q: 'Should we start with Type I or Type II?', a: 'A Type I report is quicker and shows the controls are designed. Many buyers want a Type II, which needs an observation period. Ask what your customers will accept.' },
      { q: 'Can you issue the report or certificate?', a: 'No. A SOC 2 report comes from a licensed CPA firm and an ISO 27001 certificate from an accredited certification body. We get you ready and do not assess our own work.' },
    ],
    related: [
      { name: 'Compliance365 in the US', href: '/us/' },
      { name: 'SOC 2 readiness service', href: 'services/soc2/' },
      { name: 'ISO 27001 service', href: 'services/iso27001/' },
      { name: 'Inside a Statement of Applicability', href: 'resources/inside-statement-of-applicability/' },
    ],
    reviewed: '19 December 2026',
  },

  'ae/iso-27001-uae-data-protection': {
    region: 'ae',
    regionName: 'United Arab Emirates',
    title: 'ISO 27001 and UAE Data Protection: PDPL, DIFC and ADGM',
    description: 'How ISO 27001 and ISO 27701 line up with the UAE federal PDPL, the DIFC and ADGM regimes and buyer security reviews, and what one programme can cover.',
    eyebrow: 'United Arab Emirates · ISO/IEC 27001 · ISO/IEC 27701 · PDPL',
    h1: 'ISO 27001 and UAE data protection: ',
    h1em: 'know which rules apply, then build once.',
    lead: 'The UAE has more than one data protection regime, and which one applies depends on where you are set up and who your customer is. Buyers rarely sort that out for you. They ask for ISO 27001 and for evidence of accountable handling of personal data. One management system can answer both.',
    sections: [
      { h: 'Three regimes, one question to ask first', body: [
        'The federal Personal Data Protection Law (Federal Decree-Law 45 of 2021) applies across the UAE outside the financial free zones. The Dubai International Financial Centre has its own Data Protection Law (DIFC Law No. 5 of 2020), and Abu Dhabi Global Market has its own Data Protection Regulations 2021. The federal law excludes government data and data covered by separate rules, such as certain health and banking information.',
        'So the first question is which regime covers you: your licence or registration, and where your customers and the data sit. If you are unsure, get legal advice. We do not give legal advice and do not certify against these laws.' ] },
      { h: 'Where the federal law stands', body: [
        'The PDPL has been in force since 2 January 2022. At our last check (December 2026), published commentary said its implementing regulations had not yet been issued and that the Emirates Data Office, which the law names as regulator, was not yet operating. Check the current position before you rely on this, because it may change.',
        'In the meantime the law’s principles still apply: lawful and transparent handling, purpose limits, security, and accountability for what you hold. A documented programme is the practical way to show it.' ] },
      { h: 'What buyers and tenders ask for', body: [
        'ISO 27001 certification is a common requirement in UAE tenders and enterprise security reviews, and the most widely recognised way to show an information security programme. Government entities and their suppliers may also work to Dubai’s DESC Information Security Regulation or the UAE Information Assurance Standard. Much of what those ask for overlaps with an ISO 27001 management system, but they are separate requirements, so read which one your customer names.',
        'There is no single federal cybersecurity law. Requirements arrive through sector rules, regulators and contracts, which is why the customer’s own document is the one to read.' ] },
      { h: 'How ISO 27701 helps with personal data', body: [
        'ISO 27701 adds privacy records to an ISO 27001 system: what personal data you hold, why, who receives it, how long you keep it, and how you handle breaches and requests. It is certifiable, and it gives you the documented, accountable handling that all three regimes expect. It does not make you compliant with any of them by itself.' ] },
      { h: 'Where Microsoft 365 helps', body: [
        'Most of the technical controls (multi-factor authentication, conditional access, audit logging, device management, retention) already live in your Microsoft 365 tenant. Reading those settings directly gives evidence that stays current, and your registers and evidence stay in your own tenant, which answers the buyer who asks where compliance data is held.' ] },
    ],
    faq: [
      { q: 'Does ISO 27001 make us compliant with the PDPL?', a: 'No. ISO 27001 secures information, which supports the law’s security expectations. Data protection law also covers lawful basis, individual rights, retention and transfers. ISO 27701 helps you document those, and you should take legal advice on what applies to you.' },
      { q: 'Do we need ISO 27001 or a local standard?', a: 'It depends on who is asking. Read the tender or security questionnaire. Government customers may name a local regulation, and many enterprise buyers ask for ISO 27001. Ask which they require before you spend.' },
      { q: 'Can you issue the certificate?', a: 'No. Certificates come from an independent accredited certification body that you engage. We prepare you for the audit and do not certify our own work.' },
    ],
    related: [
      { name: 'Compliance365 in the UAE', href: '/ae/' },
      { name: 'ISO 27001 service', href: 'services/iso27001/' },
      { name: 'ISO 27701 service', href: 'services/iso27701/' },
    ],
    reviewed: '20 December 2026',
  },
};
