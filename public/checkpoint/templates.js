/* ============================================================
   Checkpoint — Policy Template Library
   window.POLICY_TEMPLATES: starter policy/plan/management-system
   documents, written in our own words — no standard text, no vendor
   boilerplate copied in. The information-security documents assume a
   Microsoft 365 environment; the AI-management documents are platform-
   neutral (AI governance is about the organisation's own AI systems,
   built or procured, not a single vendor). The library covers:
     A. ISO 27001 — the Annex A control policies and the ISMS clause
        documents (see the two-part breakdown below); and
     B. ISO 42001 — the AI Management System (AIMS) set: the AI Policy,
        AIMS Scope (Clause 4.3), AI Risk Management Framework (6.1.2/
        6.1.3), AI System Impact Assessment Process, AI System Lifecycle
        Policy, AI Data Governance Policy, AI Transparency & Information
        Policy, and AI Objectives & Metrics — plus the existing AI
        Acceptable Use Policy. AI-clause documents (AIMS Scope, AI Risk
        Framework) carry empty `controls` for the same reason the ISO
        27001 clause documents do; the AI Annex A documents map to the
        AI.x.x controls; and
   C. ISO 27701 — the PIMS (privacy information management) documents
        beyond what it inherits from ISO 27001: Record of Processing
        Activities & Data Handling Procedure, PII Principal Rights
        Procedure, Consent Management Procedure, Data Protection Impact
        Assessment Process, International PII Transfer Policy, and PII
        Processor Obligations Policy (Clause 8 — only relevant when the
        organisation processes PII on behalf of a customer, e.g. as a
        SaaS vendor, rather than only as controller of its own data).
        Several of these are also tagged 'iso42001', not by assumption
        but because store.js's own control map cross-references them
        (e.g. A.1.2.6 Privacy impact assessment maps to AI.5.2 AI system
        impact assessment) — the same underlying discipline serves both
        frameworks' risk-to-individuals concern.
   The ISO 27001 portion covers two things:
     1. The policy-shaped controls across ISO 27001:2022 Annex A that a
        typical cloud-based organisation needs documented (governance,
        access, cryptography, logging, vulnerability & patch, malware,
        HR, assets, change, physical, supplier, classification,
        development, continuity, incident response) plus AI use and
        privacy; and
     2. The management-system clause documents ISO 27001 requires as
        documented information, or that an auditor expects to see as a
        written procedure, but that aren't Annex A controls — the
        Organisational Context & Interested Parties (4.1/4.2), the ISMS
        Scope (4.3), the Risk Management Framework (6.1.2/6.1.3), the
        Information Security Objectives & Metrics (6.2/9.1), the ISMS
        Change Planning Procedure (6.3), the Competence, Training &
        Awareness Plan (7.2/7.3), the Communication Plan (7.4), the
        Document & Records Control Procedure (7.5), the Internal Audit
        Procedure & Programme (9.2), the Management Review Procedure
        (9.3) and the Nonconformity & Corrective Action Procedure
        (10.1/10.2). These mostly carry an empty `controls` array because
        the frameworks model Annex A controls, not clauses — the clause
        each satisfies is named in its own purpose instead. The records
        these procedures produce — the Statement of Applicability, Risk
        Treatment Plan, audit and review results, corrective actions —
        live in Checkpoint's own registers, not as templates here; the
        procedures say how those registers are used.
   Each entry:
     {
       id,               // stable key, used as the SharePoint filename stem
       title,            // document title
       purpose,          // 2-4 sentence "why this document exists"
       scope,            // 2-4 sentence "who/what this applies to"
       leadershipCommitment, // optional; only the Information Security
                          // Policy carries one today. A first-person,
                          // leadership-authored foreword — ISO 27001
                          // Clause 5.1 asks for top management to
                          // demonstrate commitment, and a document a
                          // CEO has visibly signed is stronger evidence
                          // of that than a policy they merely approved
                          // in a workflow. Rendered right after the
                          // document-control block, signed with the
                          // SAME approvedBy/approval-date the document
                          // register already captures — no separate
                          // signature field to keep in sync (see
                          // buildTemplateHtml()'s leadershipHtml).
       policyStatements, // the actual policy — an array of individual
                          // statements, rendered as a numbered list
       reviewCadence,    // when the document itself must be revisited
       controls,         // control codes this document helps satisfy —
                          // ISO 27001 Annex A ('A.x.x'), ISO 42001 ('AI.x.x')
                          // or ISO 27701 ('P.x.x.x') codes that exist in
                          // S.controls (see store.js's per-framework
                          // control lists). Used by App.generateTemplate()
                          // to offer linking the generated document as
                          // evidence to those exact controls once saved.
       frameworks        // which entitled frameworks make this document
                          // relevant, used to group/filter the template
                          // picker to what a client is actually licensed
                          // for (renderTemplatesPicker() in app.js).
                          // Assigned from real evidence, not guesswork:
                          // the framework(s) whose code system a doc's
                          // own `controls` use, plus any framework store.js's
                          // control `map:` field cross-references for
                          // those exact codes (e.g. a control mapped
                          // "SOC2 CC6.1" earns 'soc2'). ISO 27701 is
                          // included on every non-AI, non-privacy-only
                          // document: a PIMS needs the same base
                          // management-system documents, whether it runs
                          // alongside ISO 27001 or (2025 edition) on its
                          // own. A doc can
                          // belong to several frameworks; the picker
                          // shows it once, under the first of its tagged
                          // frameworks in FRAMEWORK_ORDER that the client
                          // is entitled to.
     }
   Deliberately generic on organisation specifics ("the organisation")
   rather than a {TOKEN} mail-merge — personalisation happens through the
   generated document's own header (organisation name, document owner,
   review date), not by rewriting the policy text itself. A generated
   document is a genuinely useful first draft, not a finished, board-
   approved policy — every template ends with the same expectation: a
   practitioner reviews and tailors it before relying on it, which is
   exactly what the DRAFT watermark on the generated document exists to
   flag until someone does. */

window.POLICY_TEMPLATES = [
  {
    id: 'infosec-policy',
    title: 'Information Security Policy',
    purpose: 'This policy sets out the organisation’s commitment to protecting the confidentiality, integrity and availability of the information it holds, and establishes the framework of subordinate policies, roles and controls used to manage information security risk.',
    scope: 'Applies to every employee, contractor and third party who accesses the organisation’s systems or data, and to every information asset the organisation owns, processes or is otherwise responsible for.',
    leadershipCommitment: 'Information security is a leadership responsibility, not a delegated one. We commit the resources this programme needs, hold the people who run it accountable, and expect information security to be a normal part of how we decide things as leaders — a new product, a new supplier, a new market — not a review raised after the decision is already made.\n\nWe expect to be told when something is wrong. A risk or a near-miss reported early is this programme working as intended; one hidden to avoid an awkward conversation is a failure of it, whoever caused it.',
    whyItMatters: 'This is the policy the others hang off, so most of what it asks of you is indirect. The part that is not: the organisation has decided to treat security as something managed deliberately rather than left to individual judgement, which means when you are unsure, there is a documented answer and a named person to ask rather than a guess you have to defend later.\n\nIt also commits the organisation in the other direction. Security measures have to be proportionate to real risk, and you are entitled to ask why a control exists and to have that answered. A control nobody can explain is a control worth challenging.',
    inPractice: [
      'You are asked to do something that seems to conflict with a security requirement. Raise it rather than quietly working around it — the exception route below exists precisely for this, and a documented exception is safer for everyone than an undocumented workaround.',
      'You spot a security problem outside your own area. Report it anyway. Nobody is expected to know whose responsibility something is before flagging it.',
      'A new project or tool is being considered. Security is expected to be part of that conversation from the start, not a sign-off at the end — bringing it up early is cheaper for everyone than retrofitting.'
    ],
    policyStatements: [
      {
        label: 'Managed as a continuous programme',
        rule: 'Information security is managed as a continuous programme, with a named executive sponsor accountable for the management system as a whole.',
        because: 'Without a single accountable owner, security decisions default to whoever happens to notice, and gaps between teams stay unowned indefinitely.'
      },
      {
        label: 'Risk management',
        rule: 'Risks to information are identified, assessed and treated through a documented risk register, reviewed {{cadence:risk-review}} and whenever there is significant change.',
        because: 'A register that is written once and never revisited describes the organisation as it was, not as it is, and is worse than none because it looks like control.'
      },
      {
        label: 'Security awareness training',
        rule: 'Every employee and contractor completes security awareness training before being granted system access, with refresher training {{cadence:awareness}}.',
        because: 'Most successful attacks arrive through a person, so awareness is a control in its own right rather than an administrative formality.'
      },
      {
        label: 'Least privilege access',
        rule: 'Access to systems and data follows the principle of least privilege, granted per role and reviewed on a regular cycle.',
        because: 'It bounds the damage from any single compromised account, and access accumulates silently through role changes unless something forces a review.'
      },
      {
        label: 'Reporting incidents',
        rule: 'Security incidents are reported through the defined incident response process the moment they are suspected — reporting early is never penalised.',
        because: 'The gap between an incident and a near-miss is almost always how quickly someone spoke up, and a culture that punishes reports simply stops receiving them.'
      },
      {
        label: 'Policy review',
        rule: 'This policy, and every subordinate policy it references, is reviewed by management {{cadence:document-review}}, or sooner after a material change to the business or its risk profile.',
        because: 'A policy describing an organisation that no longer exists cannot direct behaviour, and stale documented information is a finding in its own right.'
      },
      {
        label: 'Purpose of the ISMS',
        rule: 'The ISMS exists to protect the confidentiality, integrity and availability of the organisation’s information by identifying, analysing, evaluating and treating the risks to it. This policy is appropriate to the purpose of the organisation and to the information it holds, and provides the framework for setting information security objectives in support of that aim: each is measurable, owned, dated and reviewed at management review, as described in the Information Security Objectives & Metrics.',
        because: 'ISO/IEC 27001 Clause 5.2 a) and b): the policy must fit the organisation and give the framework its objectives are set within. The current objectives are: {{register:objectives}}.'
      },
      {
        label: 'Meeting requirements',
        rule: 'The organisation commits to satisfying the requirements that apply to its information security: legal, regulatory and contractual obligations and the requirements of its interested parties.',
        because: 'Clause 5.2 c) requires this commitment in the policy itself.'
      },
      {
        label: 'Continual improvement',
        rule: 'The organisation commits to the continual improvement of the information security management system.',
        because: 'Clause 5.2 d) requires this commitment in the policy itself; Clause 10.1 is where it is carried out.'
      },
      {
        label: 'Leadership',
        rule: 'Top management demonstrates leadership of the ISMS: it ensures this policy and the objectives are compatible with the organisation’s strategic direction; integrates the ISMS requirements into the organisation’s processes; provides the resources needed; communicates why effective information security and conformity with the ISMS matter; ensures the ISMS achieves its intended outcomes; directs and supports the people who contribute to it; promotes continual improvement; and supports other managers to demonstrate leadership in their areas.',
        because: 'Clause 5.1 a) to h) list what top management must do; an auditor tests each by interview and by the records of management review.'
      },
      {
        label: 'Resources',
        rule: 'The resources needed to establish, implement, maintain and continually improve the ISMS (people, time, budget, tools and external expertise) are determined and provided, and are reviewed at each management review.',
        because: 'Clause 7.1 requires the resources to be determined and provided, not assumed.'
      },
      {
        label: 'Communicating this policy',
        rule: 'This policy is available as documented information, communicated within the organisation (every person in scope acknowledges it), and made available to interested parties, such as customers and auditors, on request as appropriate.',
        because: 'Clause 5.2 e) to g): a policy nobody has seen does not direct anyone.'
      },
      {
        requiresFw: 'iso27701',
        label: 'Privacy policy for ISO 27701',
        rule: 'This policy is also the organisation\u2019s privacy policy for its privacy information management system (ISO/IEC 27701). It covers the processing of personal information within the scope, where the organisation acts {{register:piiRole}}. The organisation commits to satisfying the privacy requirements that apply to that processing (privacy law, contracts and the expectations of the people the information is about), provides the framework for setting privacy objectives alongside its information security objectives, and commits to the continual improvement of the privacy information management system.',
        because: 'ISO/IEC 27701:2025 Clause 5.2 requires a privacy policy with these commitments. Keeping it in this policy means one document, approved once. The published Privacy Policy is a notice to the public and does not replace it.'
      }
    ],
    roles: [
      {
        role: 'Executive sponsor',
        responsibility: 'Owns the management system, approves this policy and the risk appetite, and provides the resources the programme needs.'
      },
      {
        role: 'ISMS manager',
        responsibility: 'Runs the programme day to day: risk register, internal audit schedule, corrective actions, and the review cycle for every subordinate policy. Has the responsibility and authority to ensure the ISMS conforms to ISO/IEC 27001, and reports on its performance to top management.'
      },
      {
        role: 'System and information owners',
        responsibility: 'Accountable for the security of the systems and information in their area, including access decisions and evidence that controls are operating.'
      },
      {
        role: 'All personnel',
        responsibility: 'Follow this policy and its subordinate policies, complete assigned training, and report suspected incidents promptly.'
      }
    ],
    exceptions: 'Any exception must be requested in writing before the fact, describe the business reason and the compensating controls, and be approved by the ISMS manager with the executive sponsor informed. Exceptions are time-limited, recorded on the risk register, and reviewed at expiry rather than rolling over automatically.',
    nonCompliance: 'Deliberate or repeated disregard of this policy is handled through the organisation\'s disciplinary process, proportionate to the circumstances and the harm caused. Reporting a genuine mistake, a near-miss or a false alarm is expressly not treated as a breach of this policy — that is the behaviour the organisation wants.',
    relatedDocuments: [
      'Acceptable Use Policy',
      'Access Control Policy',
      'Incident Response Plan',
      'Risk Management Framework',
      'ISMS Scope Document'
    ],
    reviewCadence: '{{Interval:document-review}}, or immediately following a material change to the organisation’s structure, technology estate or risk profile — whichever comes first.',
    /* A.5.2 added alongside A.5.1/A.5.4 — this is the one template
       whose generated document actually contains a named roles/
       responsibilities section (see the `roles` array above), so
       linking it as A.5.2's evidence too is earned, not claimed: any
       OTHER policy template with no roles section stays unmapped. */
    controls: ['A.5.1', 'A.5.2', 'A.5.4', 'CPS234.13', 'CPS234.14', 'CPS234.15', 'CPS234.18', 'CPS234.19', 'A.3.3', 'A.3.4'],
    frameworks: ['iso27001', 'iso27701', 'soc2', 'nistcsf', 'cps234']
  },
  {
    id: 'acceptable-use-policy',
    title: 'Acceptable Use Policy',
    purpose: 'This policy sets out the acceptable use of the organisation’s devices, accounts, email, internet access and Microsoft 365 services, so that everyone understands what is — and isn’t — permitted use of the organisation’s technology.',
    scope: 'Applies to everyone issued an organisation device, account or Microsoft 365 licence, including remote and hybrid workers, and to any personal device used to access company data.',
    whyItMatters: 'This policy is mostly about keeping the line between "your device and accounts" and "the organisation\'s data" somewhere you can actually see it. That protects you as much as the organisation: where the boundary is clear, ordinary personal use is genuinely fine and nobody is examining your browsing.\n\nThe practical benefit is that following it removes ambiguity if something goes wrong. Work data in approved systems can be recovered, investigated and defended. The same data in a personal account cannot, and the person who put it there is the one who has to explain it.',
    inPractice: [
      'You want to finish something at the weekend and think about emailing a file to your personal account. Use the approved remote access instead — the file in a personal mailbox is outside every protection the organisation has and outside its ability to retrieve it.',
      'You need a tool the organisation does not have. Ask before signing up, especially with a corporate card. Approval is usually quick; unpicking a supplier relationship formed after the data has already gone is not.',
      'Reasonable personal use of your work device is fine. Installing unapproved software on it is not, because that is the route by which most endpoint compromises actually begin.'
    ],
    policyStatements: [
      {
        label: 'Business use of systems',
        rule: 'Organisational systems and accounts are provided for business use; incidental personal use is permitted where it does not interfere with work, consume significant resources, or introduce risk.',
        because: 'A blanket ban on personal use is universally ignored, which teaches people that the policy as a whole is optional.'
      },
      {
        label: 'Where data is stored',
        rule: 'Organisational data is stored and shared only in approved systems, never in personal cloud storage, personal email, or unmanaged removable media.',
        because: 'Only approved systems carry the organisation\'s access controls, logging and retention — and only they can be searched or purged when that is legally required.'
      },
      {
        label: 'Approved software and services',
        rule: 'Software, browser extensions and online services are installed or adopted only where approved; new tools handling organisational data are assessed before use, not after.',
        because: 'An unassessed service is an undisclosed supplier relationship, and browser extensions in particular hold broad access to everything the browser can see.'
      },
      {
        label: 'Credentials and accounts',
        rule: 'Credentials are never shared, and no one shares an account with another person.',
        because: 'A shared login makes every action unattributable, which removes both the deterrent and the ability to show that a specific person did not do something.'
      },
      {
        label: 'Device care',
        rule: 'Devices are locked when unattended, kept current with organisational updates, and reported immediately if lost or stolen.',
        because: 'A remote wipe is only useful in the window before someone else has had time with the device.'
      },
      {
        label: 'Security controls',
        rule: 'Users must not attempt to bypass, disable or test security controls without explicit authorisation.',
        because: 'Well-intentioned testing is indistinguishable from an attack in the logs, and consumes the response capacity a real incident would need.'
      },
      {
        when: { orgAiUse: ['tools', 'builds'] },
        label: 'AI tools',
        rule: 'Only AI tools approved by the organisation are used with organisational information, and confidential or personal information is not entered into public AI services.',
        because: 'Information typed into a public AI tool may be retained and used by its provider, outside the organisation’s control.'
      }
    ],
    roles: [
      {
        role: 'All personnel',
        responsibility: 'Follow this policy on every device and account used for work, including personally-owned devices where these are permitted.'
      },
      {
        role: 'Line managers',
        responsibility: 'Ensure their teams have the tools they need through approved routes, so unapproved ones are not the path of least resistance.'
      },
      {
        role: 'IT / ISMS manager',
        responsibility: 'Maintains the approved software and service list, and assesses new requests within a reasonable time.'
      }
    ],
    exceptions: 'Requests for software or services outside the approved list are made to the ISMS manager before adoption, with a note of what data the tool would touch. Approved exceptions are added to the supplier and asset records rather than tracked informally.',
    nonCompliance: 'Breaches are handled through the disciplinary process, proportionate to the circumstances. Disclosing an unapproved tool already in use is treated as putting things right, not as an offence — the register needs to be honest more than it needs to be flattering.',
    relatedDocuments: [
      'Information Security Policy',
      'Data Classification & Handling Policy',
      'AI Acceptable Use Policy',
      'Asset Management Policy'
    ],
    reviewCadence: '{{Interval:document-review}}, or when the organisation’s Microsoft 365 device or access policies change materially.',
    controls: ['A.5.10', 'A.6.7'],
    frameworks: ['iso27001', 'iso27701']
  },
  {
    id: 'access-control-policy',
    title: 'Access Control Policy',
    purpose: 'This policy establishes how access to the organisation’s systems and information is requested, granted, reviewed and revoked, so that people only ever hold the access their role genuinely requires.',
    scope: 'Applies to every user, administrative and service account across the organisation’s Microsoft 365 tenant and any connected systems.',
    whyItMatters: 'This policy limits what any single account can reach, including yours. If your credentials are ever captured — a convincing sign-in page is all it takes — the damage is bounded by the access that account held. Holding less access is not a judgement about how far you are trusted; it is what keeps a single mistake small.\n\nNamed accounts work in your favour as well. Where a login is shared, nobody can establish who did what; where it is yours alone, the record can show what you did and what you did not. Access reviews work in both directions — they remove access you no longer need, and they restore access you lost in a role change and have been working around ever since.',
    inPractice: [
      'A senior colleague asks to borrow your login for the afternoon. Decline, and ask for access to be granted to them directly — it takes minutes, and it keeps your name off actions that were not yours.',
      'You move teams and keep your previous team\'s access in case it is needed. This is exactly the accumulation the policy exists to prevent; flag it so it can be removed.',
      'You need administrative rights for a one-off task. Activate them for the period you need rather than holding them permanently.',
      'You are asked to approve someone\'s access request. Approve the access the role needs, not the access they asked for — those are frequently different, and you are the control.'
    ],
    policyStatements: [
      {
        label: 'Least privilege',
        rule: 'Access is granted on the principle of least privilege and need-to-know, requested and approved before provisioning — never after.',
        because: 'Access granted first and reviewed later is almost never reviewed, and retrospective approval records a decision that was not actually made.'
      },
      {
        label: 'Privileged roles',
        rule: 'Privileged (administrative) roles are held by as few named people as the work needs, using separate administrator accounts where practical, and activated for a limited time through Microsoft Entra Privileged Identity Management where the licence includes it, rather than held as standing rights.',
        because: 'A standing administrative account is valuable to an attacker continuously; an activated one is valuable only during the window it is in use.'
      },
      {
        label: 'Multi-factor authentication',
        rule: 'Multi-factor authentication is required on every account, with no standing exceptions for legacy or service accounts capable of supporting it.',
        because: 'A password alone is one leaked breach corpus away from being public, and exceptions are precisely where attackers look first.'
      },
      {
        label: 'Access reviews',
        rule: 'Access rights are formally reviewed {{cadence:access-review}}, and immediately on role change or termination; each review is recorded with the accounts confirmed or removed.',
        because: 'Entitlements accumulate silently as people move around, and a leaver\'s live account is the single most exploitable artefact an organisation leaves lying about.'
      },
      {
        label: 'No shared accounts',
        rule: 'Shared or generic accounts are not used for individual access; every action taken on a system must be attributable to a named person.',
        because: 'Attribution is what makes logging useful — and it is what allows someone to demonstrate that an action was not theirs.'
      },
      {
        label: 'Guest access',
        rule: 'Guest access to Microsoft 365 resources is time-limited, reviewed periodically, and removed the moment it is no longer required.',
        because: 'Guest access outlives the project that justified it by default, leaving external parties holding access nobody remembers granting.'
      },
      {
        label: 'Identity lifecycle',
        rule: 'Every identity is created only against an approved request for a named person, changed when their role changes, and disabled on the day they leave; accounts unused for {{cadence:dormant-account}} are reviewed and disabled if not needed.',
        because: 'Identity lifecycle is where access goes wrong quietly: accounts created informally and never removed outlive everyone who remembers why they exist.'
      },
      {
        label: 'Passwords',
        rule: 'Passwords are long passphrases that are not reused across services and are stored only in an approved password manager; administrators use phishing-resistant authentication (passkeys or security keys), and temporary credentials are changed at first use.',
        because: 'Authentication information is the key to every other control, and phishing-resistant methods remove the attack that defeats most other multi-factor methods.'
      },
      {
        label: 'Emergency (break-glass) accounts',
        rule: 'At least one emergency (break-glass) administrator account is kept for when normal sign-in fails: cloud-only, with a long credential held securely offline, its sign-ins alerted, and its use tested and recorded as part of each access review.',
        because: 'Without a tested way back in, a misconfigured sign-in policy or a lost authenticator locks the organisation out of its own tenant.'
      },
      {
        label: 'Source code and production access',
        rule: 'Access to source code repositories, production environments and powerful administrative tools is restricted to named people who need it, and included in every access review.',
        because: 'These are the paths by which a single compromised account can change the product or reach every customer’s data.'
      },
      {
        label: 'Separation of duties',
        rule: 'Conflicting duties are separated: no one person can request, approve and carry out a sensitive change on their own. Where the organisation is too small to separate them, the activity is logged and reviewed by someone else.',
        because: 'Segregation stops one mistake or one bad actor going unnoticed; independent review of the log is the accepted substitute when headcount does not allow it.'
      }
    ],
    roles: [
      {
        role: 'System owners',
        responsibility: 'Approve access requests for their systems, and complete the periodic review of who currently holds access.'
      },
      {
        role: 'IT / administrators',
        responsibility: 'Provision and revoke access only against an approved request, and maintain the privileged access configuration.'
      },
      {
        role: 'Line managers',
        responsibility: 'Initiate access changes on joining, role change and leaving — the same day, in the leaver case.'
      },
      {
        role: 'All personnel',
        responsibility: 'Use only their own accounts, and report access they hold but no longer need.'
      }
    ],
    exceptions: 'Where a system genuinely cannot support multi-factor authentication or named accounts, the exception is documented with compensating controls (such as network restriction, additional monitoring, or credential rotation), approved by the ISMS manager, recorded on the risk register, and reviewed {{cadence:risk-review}}.',
    nonCompliance: 'Sharing credentials, retaining access after being asked to relinquish it, or bypassing the approval process is handled through the disciplinary process. Reporting that you hold access you should not is not a breach — it is the review working.',
    relatedDocuments: [
      'Information Security Policy',
      'Human Resources Security Policy',
      'Cryptography Policy',
      'Logging & Monitoring Policy'
    ],
    reviewCadence: '{{Interval:document-review}}, or sooner following a significant access-related incident.',
    controls: ['A.5.15', 'A.5.16', 'A.5.18', 'A.3.8', 'A.3.9', 'A.5.3', 'A.5.17', 'A.8.2', 'A.8.3', 'A.8.4', 'A.8.5', 'A.8.18'],
    frameworks: ['iso27001', 'iso27701', 'soc2', 'nistcsf']
  },
  {
    id: 'incident-response-plan',
    title: 'Incident Response Plan',
    purpose: 'This plan defines how the organisation detects, responds to and recovers from information security incidents, so that impact is contained quickly and consistently, regardless of who is on shift when it happens.',
    scope: 'Covers any suspected or confirmed security incident affecting the organisation’s systems, data or Microsoft 365 tenant, including breaches, malware, unauthorised access and data loss.',
    whyItMatters: 'The single most valuable thing in this plan is the reporting step, and it is the one that depends entirely on you. Almost every incident that stayed small did so because somebody said something quickly, and almost every one that did not was known about by somebody who waited.\n\nYou are not expected to diagnose anything. You are not expected to be sure. Deciding whether something is serious is somebody else\'s job, and they would far rather assess ten false alarms than miss the one that mattered. Reporting a mistake you made yourself is explicitly protected — the first hour is usually when a compromise can still be contained completely, and that hour is worth more than any explanation offered afterwards.',
    inPractice: [
      'You clicked a link and entered your password, and realised twenty minutes later. Report it now. That is usually well inside the window where resetting the password and revoking sessions ends the whole thing.',
      'You sent a file to the wrong external recipient. Report it and preserve the evidence — do not delete the sent message, because it is what the assessment is based on.',
      'Something feels off but you cannot say why, and you do not want to waste anyone\'s time. Report it anyway. Pattern-spotting across several vague reports is how real intrusions get found.',
      'It is Friday evening. Report it anyway rather than letting a weekend pass on a suspected compromise.',
      'You are asked whether something is "material" before anyone notifies a regulator. Flag it up rather than settling it alone — several regimes start their clock at the point someone became aware, and some are triggered by an incident being reported to any other regulator anywhere, which is not a judgement any one person makes off the cuff.'
    ],
    policyStatements: [
      {
        label: 'Reporting',
        rule: 'All suspected security incidents are reported immediately through the defined channel, regardless of certainty or perceived severity.',
        because: 'Triage requires the report to exist; a threshold applied by the person who noticed filters out precisely the ambiguous cases that matter most.'
      },
      {
        label: 'Triage and ownership',
        rule: 'Incidents are triaged and categorised by severity on receipt (Critical, High, Medium or Low, the scale used in the Incidents register), with a defined owner assigned to each.',
        because: 'An incident without a named owner is an incident everyone assumes someone else is handling.'
      },
      {
        label: 'Containment first',
        rule: 'Containment takes priority over investigation: affected accounts are disabled, sessions revoked and access removed before root cause is established.',
        because: 'Every minute spent understanding an active compromise before stopping it is a minute the attacker keeps using.'
      },
      {
        label: 'Preserving evidence',
        rule: 'Evidence is preserved before remediation where practicable — logs, messages and affected files are captured rather than deleted.',
        because: 'Remediation routinely destroys the only record of what happened, and both the assessment and any notification obligation depend on it.'
      },
      {
        label: 'Escalation',
        rule: 'Incidents meeting the defined threshold are escalated to management, and where personal information is involved, assessed against the applicable breach-notification obligations without delay.',
        because: 'Notification clocks start at suspicion rather than confirmation, so time spent deciding whether to start the assessment is time already on the clock.'
      },
      {
        label: 'Notification obligations',
        rule: 'Every external notification obligation the organisation is subject to is identified in this plan before an incident occurs, recording for each one its recipient, its trigger and its deadline. The obligations that apply here arise under: {{regulatory}}. Where an obligation sets a fixed deadline, that deadline runs from the point of becoming aware, not from confirmation, classification or the completion of any investigation.',
        because: 'The shortest of these deadlines is routinely measured in hours, and an organisation discovering mid-incident which regulator it owes what has already spent the part of the window that mattered. Recording them in advance turns a research task into a lookup.'
      },
      {
        label: 'Control weaknesses',
        rule: 'A material information security control weakness the organisation expects it will not be able to remediate in a timely manner is notified to the relevant regulator, where one requires it, on its own deadline, independently of whether any incident has occurred.',
        because: 'This obligation is triggered by an unfixable weakness rather than by an event, so a plan organised entirely around incidents will never fire it — which is precisely why it is the one most often missed.'
      },
      {
        label: 'Post-incident review',
        rule: 'Every incident is reviewed after closure, with lessons recorded and corrective actions raised where a control failed.',
        because: 'An incident that produces no change is one the organisation has paid for and learned nothing from.'
      },
      {
        requiresFw: 'iso27701',
        label: 'Personal information breaches',
        rule: 'An incident that involves personal information is assessed for what was exposed, whose it is and who must be told, which may include the customer (where the organisation is their processor), the regulator and the people affected, and the assessment is recorded even where no notification is needed.',
        because: 'Notification deadlines run from the time the organisation becomes aware, and a processor is generally expected to tell its customer without undue delay.'
      }
    ],
    roles: [
      {
        role: 'All personnel',
        responsibility: 'Report suspected incidents immediately, preserve evidence, and do not communicate externally about an incident before the response is coordinated.'
      },
      {
        role: 'Incident owner',
        responsibility: 'Runs the response for a given incident: containment, investigation, recovery, and the post-incident review.'
      },
      {
        role: 'ISMS manager',
        responsibility: 'Maintains this plan and the list of external notification obligations within it, triages incoming reports, assesses breach-notification obligations, and tracks corrective actions to closure.'
      },
      {
        role: 'Executive sponsor',
        responsibility: 'Decides on external communication and any material business decision arising from an incident, and is accountable for each regulatory notification being made within its own deadline.'
      }
    ],
    exceptions: 'There are no exceptions to the reporting requirement. Where containment would cause greater harm than the incident itself — for example taking a safety-critical system offline — the incident owner may defer containment with the executive sponsor\'s agreement, recording the decision and its reasoning at the time.',
    nonCompliance: 'Concealing or delaying the report of a known incident is treated as a serious matter, precisely because early reporting is the control this plan depends on. Making the mistake that caused the incident is not: reporting your own error promptly is the outcome this plan is designed to produce.',
    relatedDocuments: [
      'Information Security Policy',
      'Business Continuity & Disaster Recovery Plan',
      'Logging & Monitoring Policy',
      'Privacy Policy'
    ],
    reviewCadence: '{{Interval:document-review}}, and after every incident classified as major, incorporating the lessons learned from it.',
    /* A.5.27/A.5.28/A.6.8 added — each has its own explicit statement
       here: "All suspected security incidents are reported immediately
       through the defined channel" is A.6.8 (event reporting), "Evidence
       is preserved before remediation... logs, messages and affected
       files are captured rather than deleted" is A.5.28 (collection of
       evidence), and "Every incident is reviewed after closure, with
       lessons recorded and corrective actions raised" is A.5.27
       (learning from incidents). */
    /* A.5.5 (contact with authorities) and CPS234.35/.36 added with the
       two notification statements above. The deadlines themselves are
       deliberately NOT written into the statements: this template is
       shared by every framework, and hard-coding "72 hours" would have
       an ISO-only client committing to a prudential deadline that does
       not apply to them. {{regulatory}} renders the tenant's own
       declared obligations instead, so an APRA-regulated client sees
       APRA named and everyone else sees their own regime. The specific
       clocks live in the CPS 234 pack's guidance, which is where
       framework-specific numbers belong. */
    controls: ['A.5.5', 'A.5.24', 'A.5.25', 'A.5.26', 'A.5.27', 'A.5.28', 'A.6.8', 'CPS234.23', 'CPS234.24', 'CPS234.25', 'CPS234.26', 'CPS234.35', 'CPS234.36', 'A.3.11', 'A.3.12'],
    frameworks: ['iso27001', 'iso27701', 'soc2', 'nistcsf', 'dispirap', 'cps234']
  },
  {
    id: 'bcp-dr-plan',
    title: 'Business Continuity & Disaster Recovery Plan',
    purpose: 'This plan sets out how the organisation maintains and recovers its critical business functions and IT services following a disruptive event, minimising downtime and data loss.',
    scope: 'Covers every business-critical process, application and piece of infrastructure the organisation depends on, including Microsoft 365 services and any on-premises or third-party hosted systems.',
    whyItMatters: 'This plan exists so that when something significant fails, the decisions have already been made and nobody is improvising under pressure. If you have a role in recovery you should know it before the day, and if you do not, the useful thing is knowing where to look for instructions and who is coordinating.\n\nThe testing requirement is the part that matters most and gets skipped most. An untested recovery plan is a document that describes what somebody hoped would work, and the failures it hides are usually mundane — the backup that never included the right database, the credentials nobody outside one person holds.',
    inPractice: [
      'A system you depend on is down and you do not know if it is a general outage. Say so early rather than waiting to see; several people reporting the same thing is how the scale of an event becomes clear.',
      'You are asked to take part in a recovery test. Treat it as real, including the parts that are inconvenient — a test where everyone helps it succeed tells you nothing.',
      'You maintain a workaround that only you know about. Write it down. Continuity planning fails on undocumented knowledge held by whoever is on leave that week.'
    ],
    policyStatements: [
      {
        label: 'Recovery objectives',
        rule: 'Critical business processes and the systems supporting them are identified, with a recovery time objective and recovery point objective agreed for each.',
        because: 'Without agreed targets, recovery priorities are decided during the incident by whoever is loudest, and everything is claimed as critical.'
      },
      {
        label: 'Backups',
        rule: 'Backups are taken on a defined schedule, held with at least one copy isolated from the production environment, and encrypted at rest.',
        because: 'Ransomware deliberately targets reachable backups, so a backup an attacker can also reach is not a backup.'
      },
      {
        label: 'Restore testing',
        rule: 'Backup restoration is tested {{cadence:backup-restore}}, and after any significant change to the backup arrangement, with the test result recorded.',
        because: 'Backup jobs report success on backups that cannot actually be restored, and restoration is the only step that proves otherwise.'
      },
      {
        label: 'Exercising the plan',
        rule: 'The continuity and recovery plan is exercised {{cadence:bcp-test}}, including the communication and decision-making steps, not only the technical restore.',
        because: 'Most recovery failures are coordination failures rather than technical ones, and only an exercise that includes people surfaces them.'
      },
      {
        label: 'Emergency contacts',
        rule: 'Emergency contact details, escalation paths and recovery instructions are maintained somewhere accessible when primary systems are unavailable.',
        because: 'A recovery plan stored only in the system that is down is not available at the moment it is needed.'
      },
      {
        label: 'Third-party dependencies',
        rule: 'Recovery dependencies on third parties are documented, with the supplier\'s own commitments and contact routes recorded alongside.',
        because: 'Recovery targets that assume a supplier will respond faster than their contract requires are aspirations, not plans.'
      },
      {
        label: 'Backup coverage',
        rule: 'Backups cover every critical data set, including data held in Microsoft 365 and other SaaS applications and the source code of any software the organisation develops; a provider’s retention or recycle bin is not treated as a backup.',
        because: 'Cloud services keep data available, but they do not protect it from deletion, ransomware or a compromised account, and the restore you need is usually the one nobody set up.'
      },
      {
        label: 'Security during disruption',
        rule: 'Information security is maintained during a disruption: security controls stay in force unless the continuity plan says otherwise, and any temporary relaxation is approved, time-limited and reversed once normal operation resumes.',
        because: 'Disruption is when attackers and mistakes thrive, and a control switched off to restore service is easy to forget to switch back on.'
      },
      {
        label: 'Capacity monitoring',
        rule: 'The capacity of critical services (storage, licences, compute and service limits) is monitored, with alerts before limits are reached and capacity planned for known growth.',
        because: 'Running out of capacity is an availability incident, and one that monitoring nearly always makes avoidable.'
      },
      {
        requiresFw: 'iso27701',
        label: 'Backups of personal information',
        rule: 'Backups that hold personal information follow the same retention and deletion rules as the source, and a restore that brings personal information back is recorded.',
        because: 'A deleted record that comes back from a backup undoes the deletion the individual asked for.'
      }
    ],
    roles: [
      {
        role: 'Executive sponsor',
        responsibility: 'Declares a continuity event, approves recovery priorities where they conflict, and owns external communication.'
      },
      {
        role: 'Recovery coordinator',
        responsibility: 'Runs the recovery: sequencing, status, and the decision log that records what was done and why.'
      },
      {
        role: 'System owners',
        responsibility: 'Maintain recovery procedures for their systems, and take part in scheduled restore and failover tests.'
      },
      {
        role: 'All personnel',
        responsibility: 'Follow instructions issued during a continuity event, and know how to reach the coordinator when normal systems are unavailable.'
      }
    ],
    exceptions: 'Where a system cannot meet its recovery objective with current arrangements, the shortfall is recorded on the risk register with its business impact and either accepted formally or funded for remediation. An objective nobody can meet is not left standing on paper as though it were achievable.',
    nonCompliance: 'Failure to participate in scheduled testing, or to maintain recovery documentation for a system you own, is addressed with the system owner and escalated to the executive sponsor where it persists.',
    relatedDocuments: [
      'Incident Response Plan',
      'Information Security Policy',
      'Supplier Security Policy',
      'Asset Management Policy'
    ],
    reviewCadence: '{{Interval:document-review}}, and after any exercise or real invocation that surfaces a material gap.',
    controls: ['A.5.29', 'A.5.30', 'A.8.14', 'A.8.13', 'A.8.6'],
    frameworks: ['iso27001', 'iso27701', 'soc2', 'nistcsf']
  },
  {
    id: 'supplier-security-policy',
    title: 'Supplier Security Policy',
    purpose: 'This policy sets the minimum security expectations the organisation places on suppliers and third parties who access its systems, data or Microsoft 365 environment, so third-party risk is managed consistently rather than case by case.',
    scope: 'Applies to every supplier, contractor or third-party service provider with access to the organisation’s information, systems or premises, including cloud and SaaS providers.',
    whyItMatters: 'Most of the organisation\'s data risk now sits with suppliers rather than inside its own walls, and most supplier relationships begin with somebody adopting a tool that solves a real problem. This policy exists to make that route fast rather than to block it — an assessment before the data goes is quick, and unpicking a relationship after it has is not.\n\nWhat it means for you day to day is small: raise a new tool before loading real data into it, and tell someone if a supplier reports a problem. Accountability for data does not transfer to the supplier, so a supplier\'s breach is our breach to assess as well as theirs.',
    inPractice: [
      'You find a tool that would genuinely save your team time. Raise it before signing up, particularly before paying with a corporate card — a low-risk tool touching no personal data is usually approved quickly.',
      'A supplier emails to say they have had a security incident affecting customer data. Escalate immediately rather than waiting for their investigation to conclude; our own assessment clock may already be running.',
      'A supplier asks for access to a system so they can help troubleshoot. Named, time-limited access through the normal process — not a shared login, and not left in place afterwards.'
    ],
    policyStatements: [
      {
        label: 'Assessing suppliers',
        rule: 'Suppliers with access to organisational data or systems are risk-assessed before onboarding, proportionate to the sensitivity of the data and the criticality of the service.',
        because: 'The assessment can influence the contract only while the contract is still being negotiated.'
      },
      {
        label: 'Contract terms',
        rule: 'Security and, where relevant, data protection obligations are set out in the contract before any data is shared.',
        because: 'Without contractual obligations there is no basis to require anything of the supplier, including telling us when something goes wrong.'
      },
      {
        label: 'Supplier register',
        rule: 'A register of suppliers is maintained, recording what data each can access, their criticality, and the date of their last review.',
        because: 'An organisation that cannot list who holds its data cannot assess the impact of any supplier breach, or answer the question at audit.'
      },
      {
        label: 'Supplier reviews',
        rule: 'Critical and high-criticality suppliers are reviewed {{cadence:supplier-review}}, including any certifications, assurance reports or questionnaire responses they provide.',
        because: 'A supplier\'s security posture at onboarding says nothing about their posture three years and one acquisition later.'
      },
      {
        label: 'Incident notification',
        rule: 'Suppliers are required to notify the organisation of security incidents affecting its data without undue delay.',
        because: 'Our own notification obligations can be triggered by their breach, and we cannot meet a deadline we learn about late.'
      },
      {
        label: 'Ending a supplier relationship',
        rule: 'On termination, supplier access is revoked and the return or deletion of organisational data is confirmed.',
        because: 'Access and data both persist by default after a relationship ends unless someone explicitly closes them out.'
      },
      {
        label: 'Subcontractors',
        rule: 'Suppliers that process organisational data are required to apply equivalent security requirements to their own subcontractors and subprocessors, and to notify the organisation before adding or changing any that will handle its data.',
        because: 'Most supply-chain incidents arrive through a supplier’s supplier; the organisation cannot assess a party it does not know exists.'
      },
      {
        label: 'Changes to a supplier',
        rule: 'Changes to a supplier’s service, ownership, hosting location or security posture are assessed for their effect on the organisation before they are accepted.',
        because: 'A supplier assessed once and never again is assessed against a service that may no longer exist in that form.'
      },
      {
        requiresFw: 'iso27701',
        label: 'Suppliers handling personal information',
        rule: 'The organisation knows which suppliers handle personal information and where, and binds each by written terms covering the purpose, security, subcontractors, return or deletion, and help with requests from individuals and with breaches.',
        because: 'The organisation stays answerable for personal information it has handed to a supplier.'
      }
    ],
    roles: [
      {
        role: 'Relationship owner',
        responsibility: 'Named for each supplier; owns the supplier’s review {{cadence:supplier-review}}, the accuracy of the register entry, and escalating supplier incidents.'
      },
      {
        role: 'ISMS manager',
        responsibility: 'Sets the assessment approach, reviews high-criticality assessments, and maintains the supplier register.'
      },
      {
        role: 'Anyone adopting a tool or service',
        responsibility: 'Raises it before organisational data is placed in it, including free and trial services.'
      }
    ],
    exceptions: 'Urgent adoption ahead of full assessment requires the ISMS manager\'s approval, is limited to non-sensitive data, and carries a deadline for completing the assessment. The exception is recorded on the risk register rather than agreed informally.',
    nonCompliance: 'Placing organisational data with an unassessed supplier is a breach of this policy. Disclosing a tool already in use so it can be assessed is not — the register needs to be accurate more than it needs to be clean.',
    relatedDocuments: [
      'Information Security Policy',
      'Data Classification & Handling Policy',
      'Acceptable Use Policy',
      'Business Continuity & Disaster Recovery Plan'
    ],
    reviewCadence: '{{Interval:document-review}}, or when the organisation’s supplier base or tolerance for supplier risk changes materially.',
    controls: ['A.5.19', 'A.5.20', 'A.5.22', 'CPS234.16', 'CPS234.22', 'CPS234.28', 'A.3.10', 'A.5.21'],
    frameworks: ['iso27001', 'iso27701', 'soc2', 'nistcsf', 'dispirap', 'cps234']
  },
  {
    id: 'data-classification-policy',
    title: 'Data Classification & Handling Policy',
    purpose: 'This policy defines how information at the organisation is classified by sensitivity, and how each classification must be labelled, stored, shared and disposed of.',
    scope: 'Applies to all information created, received or held by the organisation, in any format, across Microsoft 365 and any other system it is stored in.',
    whyItMatters: 'Classification is how the organisation avoids two equally bad outcomes: treating everything as highly sensitive, which makes ordinary work slow enough that people route around it, and treating nothing as sensitive, which is how data ends up somewhere it should not be.\n\nFor you it comes down to a judgement you already make informally — how much would it matter if this got out — made explicit and consistent. Where labels are in use they are worth applying, because the label carries protection with the file long after you have stopped thinking about it: encryption, sharing limits and retention apply automatically wherever the file travels.',
    inPractice: [
      'You are about to share a document externally. Check the classification first — that is the moment the label is designed for, and the moment misdirected sharing usually happens.',
      'You are unsure between two classifications. Choose the higher one and ask; over-protecting a document is a nuisance, under-protecting it can be a notifiable breach.',
      'You need to send sensitive information to a client. Use the approved sharing route with specific recipients and an expiry, rather than an attachment that will sit in a mailbox indefinitely.'
    ],
    policyStatements: [
      {
        label: 'Classification scheme',
        rule: 'All information is classified according to the organisation\'s classification scheme, based on the impact of its unauthorised disclosure, modification or loss.',
        because: 'Protection proportionate to impact is the only way to apply strong controls where they matter without applying them everywhere, which is unaffordable and unfollowed.'
      },
      {
        label: 'Applying classification',
        rule: 'Classification is applied at creation by the person creating the information, and reviewed when its sensitivity materially changes.',
        because: 'Nobody is better placed to judge sensitivity than the author, and retrospective classification of an existing estate rarely happens.'
      },
      {
        label: 'Handling rules',
        rule: 'Handling rules — storage, sharing, transmission, retention and disposal — are defined for each classification level and applied accordingly.',
        because: 'A classification with no handling consequence is a label, not a control.'
      },
      {
        label: 'Sensitivity labels',
        rule: 'Where sensitivity labels are available in Microsoft 365, they are used to enforce protection technically rather than relying on user behaviour alone.',
        because: 'Technical enforcement travels with the file and keeps working after the author has forgotten it exists.'
      },
      {
        label: 'Retention',
        rule: 'Information is retained only as long as there is a business or legal requirement, then securely deleted or de-identified.',
        because: 'Data held past its purpose carries all of the breach risk and none of the value, and is disclosable in a breach regardless.'
      },
      {
        label: 'Disposal',
        rule: 'Physical and electronic disposal uses methods appropriate to the classification, with secure destruction for anything above the lowest level.',
        because: 'Discarded media and paper are among the least defended and most easily obtained sources of organisational data.'
      },
      {
        label: 'Data loss prevention',
        rule: 'Data loss prevention is used where the platform allows it to detect and block sensitive information leaving through email, sharing links or endpoints, and its alerts are reviewed.',
        because: 'Classification tells people how to handle information; data loss prevention catches the occasions when they do not.'
      },
      {
        label: 'Masking and de-identification',
        rule: 'Where personal or sensitive information is used outside the system that holds it, for reporting, analytics, support or testing, it is masked, pseudonymised or de-identified unless the full data is genuinely required.',
        because: 'Every extra copy of identifiable data is another place it can leak from; most uses do not need the identifiable version.'
      },
      {
        requiresFw: 'iso27701',
        label: 'Personal information',
        rule: 'Personal information, including sensitive information, is identified in the classification scheme, with handling rules that follow from the record of processing.',
        because: 'If personal information is not recognised as a category, it receives the same handling as ordinary business data.'
      }
    ],
    roles: [
      {
        role: 'Information owners',
        responsibility: 'Define the classification of the information in their area and approve exceptions to its handling rules.'
      },
      {
        role: 'All personnel',
        responsibility: 'Classify information they create, apply the handling rules for its level, and apply labels where these are in use.'
      },
      {
        role: 'ISMS manager',
        responsibility: 'Maintains the classification scheme and its handling rules, and monitors that labelling is actually being applied.'
      }
    ],
    exceptions: 'Where a handling rule prevents a legitimate business activity, the information owner may approve a documented, time-limited alternative with compensating controls. Reclassifying information downwards to avoid a handling rule requires the information owner\'s explicit approval and a recorded reason.',
    nonCompliance: 'Deliberately mishandling classified information, or reclassifying it to avoid controls, is addressed through the disciplinary process. Misjudging a classification in good faith is not — that is what the review and the ask-if-unsure route are for.',
    relatedDocuments: [
      'Acceptable Use Policy',
      'Access Control Policy',
      'Cryptography Policy',
      'Record of Processing Activities & Data Handling Procedure'
    ],
    reviewCadence: '{{Interval:document-review}}, or when a new category of sensitive information is introduced into the business.',
    controls: ['A.5.12', 'A.5.13', 'A.5.14', 'CPS234.20', 'A.3.5', 'A.3.6', 'A.3.7', 'A.8.10', 'A.8.11', 'A.8.12'],
    frameworks: ['iso27001', 'iso27701', 'soc2', 'cps234']
  },
  {
    id: 'secure-development-policy',
    /* Generated in a document set only where the scope & context answers say it applies (lib statementApplies). */
    when: { orgDevelops: ['yes', 'outsourced'] },
    title: 'Secure Development Policy',
    purpose: 'This policy sets out the security requirements the organisation applies when developing, testing or modifying software and systems, so security is built in from the start rather than retrofitted afterwards.',
    scope: 'Applies to all in-house and outsourced software development, including internal tools, customer-facing applications, and any automation built on Microsoft 365 or Power Platform.',
    whyItMatters: 'Security defects are ordinary defects with a worse discovery process: instead of a user reporting them, someone exploits them. Everything in this policy is aimed at finding them at the point where fixing them is routine, which is during development rather than after disclosure.\n\nIf you write or review code, the practical effect is that security is part of the definition of done rather than a separate gate at the end. That is faster, not slower — a design flaw caught in review costs a conversation, and the same flaw caught in production costs an incident.',
    inPractice: [
      'A dependency update fails your build and the deadline is close. Do not pin to the vulnerable version and move on — raise it, because that pin will outlive everyone\'s memory of why it is there.',
      'You need production-like data to test with. Use synthetic or de-identified data; copying live customer data into a test environment moves it somewhere with weaker controls and no retention.',
      'A secret needs to be available to the application. Use the secrets store, never source control — and if one has already been committed, say so, because rotating it is the fix and deleting the commit is not.'
    ],
    policyStatements: [
      {
        label: 'Security by design',
        rule: 'Security requirements are defined at design time, and significant changes are threat-modelled before implementation.',
        because: 'Design flaws cannot be patched out later without rework, unlike implementation bugs.'
      },
      {
        label: 'Code review',
        rule: 'All code is peer-reviewed before merge, with the review explicitly covering security-relevant changes such as authentication, authorisation and data handling.',
        because: 'A second reader catches the assumptions the author could not see, which is exactly where authorisation bugs live.'
      },
      {
        label: 'Secrets management',
        rule: 'Secrets, credentials and keys are never committed to source control; they are held in an approved secrets store and rotated on a defined schedule.',
        because: 'Repository history is effectively permanent, so a committed secret must be treated as disclosed even after it is deleted.'
      },
      {
        label: 'Dependencies',
        rule: 'Dependencies are inventoried and scanned for known vulnerabilities, with a defined timeframe for remediating findings by severity.',
        because: 'Most of the code in a modern application is somebody else\'s, and its vulnerabilities become ours on the day they are published.'
      },
      {
        label: 'Separate environments',
        rule: 'Development, test and production environments are separated, and production data is not used in lower environments without de-identification.',
        because: 'Lower environments are consistently less protected and more widely accessible, so live data placed there quietly increases exposure.'
      },
      {
        label: 'Controlled deployment',
        rule: 'Changes are deployed through a controlled pipeline with an auditable record of what was released, by whom, and when.',
        because: 'Recovering from a bad release requires knowing exactly what changed, and attributing a change is a control in its own right.'
      },
      {
        label: 'Secure coding standard',
        rule: 'Developers follow a defined secure coding standard, based on the OWASP Top 10 and Application Security Verification Standard, covering input validation, authentication, session and error handling, and the use of approved libraries.',
        because: 'A standard is what code review checks against; without one, “secure” means whatever the reviewer happens to remember.'
      },
      {
        label: 'Repository access',
        rule: 'Access to source code repositories is limited to named individuals, protected by multi-factor authentication and branch protection, and included in each access review.',
        because: 'Source code is both intellectual property and a map of the product’s weaknesses; write access to it is write access to production.'
      },
      {
        label: 'Security testing',
        rule: 'Security testing is part of every release: automated static analysis and dependency scanning in the pipeline, security-focused testing of significant changes, and independent penetration testing of internet-facing services at an interval proportionate to their risk and before major releases. Findings are fixed before release according to their severity.',
        because: 'Testing before release is far cheaper than finding the same flaw in production, and an independent test is the evidence customers and auditors ask for.'
      },
      {
        label: 'Product changes',
        rule: 'Changes to the product follow the Change Management Policy: reviewed, tested, approved and deployed through the controlled pipeline, with the ability to roll back.',
        because: 'Release discipline is where secure development becomes observable, and an unrecorded change cannot be investigated afterwards.'
      },
      {
        when: { orgDevelops: ['outsourced'] },
        label: 'Outsourced development',
        rule: 'Outsourced development is governed by a written agreement covering secure coding, confidentiality, intellectual property ownership, vulnerability notification and the return or deletion of code and data at the end of the engagement. External developers use named, least-privilege accounts, their work is reviewed and tested exactly as in-house work is, and their access is removed when the engagement ends.',
        because: 'An external developer has the same reach into the product as an employee, but sits outside the organisation’s day-to-day oversight; the contract and the access model are what close that gap.'
      },
      {
        label: 'Test data',
        rule: 'Personal or confidential production data is not copied into development or test. Where realistic data is genuinely needed, it is masked or de-identified first, and its use is approved and recorded.',
        because: 'Test environments are less protected than production by design, so real data placed there is exposed by design too.'
      },
      {
        label: 'Testing live systems',
        rule: 'Security testing and audit activity against live systems is planned and authorised in advance, scheduled to minimise disruption, and limited to read-only access wherever possible.',
        because: 'A test that takes production down, or an auditor’s tool left with broad access, creates the incident the test was meant to prevent.'
      },
      {
        requiresFw: 'iso27701',
        label: 'Privacy by design',
        rule: 'Privacy is considered when systems are designed or changed: only the personal information needed is collected, and real personal information is not used for testing unless it is protected to the same standard as production.',
        because: 'Test environments are usually the weakest place personal information sits.'
      }
    ],
    roles: [
      {
        role: 'Engineering lead',
        responsibility: 'Owns the secure development practices for their team, including review standards and the remediation timeframes actually being met.'
      },
      {
        role: 'Developers',
        responsibility: 'Follow secure coding practices, participate in review, and raise security concerns rather than working around them.'
      },
      {
        role: 'ISMS manager',
        responsibility: 'Agrees the remediation timeframes by severity, and reviews that scanning and review evidence exists.'
      }
    ],
    exceptions: 'Deploying with a known unremediated vulnerability requires documented approval from the engineering lead, a compensating control or mitigation, and a remediation date. The exception goes on the risk register; it is not carried informally in a backlog ticket.',
    nonCompliance: 'Bypassing review or deployment controls is addressed with the individual and their lead. Disclosing a committed secret or an introduced vulnerability is treated as putting it right — rotation and remediation are the response, not blame.',
    relatedDocuments: [
      'Change Management Policy',
      'Vulnerability & Patch Management Policy',
      'Cryptography Policy',
      'Information Security Policy'
    ],
    reviewCadence: '{{Interval:document-review}}, or when the development toolchain or hosting environment changes materially.',
    /* A.8.26/A.8.27/A.8.33 added — each has its own explicit statement
       here, not just a family resemblance to A.8.25/A.8.28/A.8.31:
       "Security requirements are defined at design time" is A.8.26,
       "significant changes are threat-modelled before implementation"
       is A.8.27, and "production data is not used in lower environments
       without de-identification" is A.8.33 (test information). */
    controls: ['A.8.25', 'A.8.26', 'A.8.27', 'A.8.28', 'A.8.31', 'A.8.33', 'A.3.27', 'A.3.28', 'A.3.29', 'A.3.31', 'A.8.4', 'A.8.11', 'A.8.29', 'A.8.30', 'A.8.32', 'A.8.34'],
    frameworks: ['iso27001', 'iso27701', 'soc2']
  },
  {
    id: 'ai-acceptable-use-policy',
    title: 'AI Acceptable Use Policy',
    purpose: 'This policy sets out how employees may use AI tools — including Microsoft Copilot and any third-party generative AI service — in the course of their work, balancing the productivity these tools offer against data protection and accuracy risk.',
    scope: 'Applies to every employee and contractor using an AI tool, whether organisation-provisioned or brought in independently, on any organisation device, account or data.',
    whyItMatters: 'AI tools are genuinely useful and the organisation is not trying to discourage them. What it needs is to know which ones are in use and what data goes into them, because it stays accountable for both regardless of which tool produced the output.\n\nTwo things are worth internalising. Anything you put into an unapproved AI service should be treated as disclosed — you cannot retrieve it, and you frequently cannot establish whether it was retained or used for training. And output you accept becomes your work: "the model produced it" is not a position anyone can defend to a client or a regulator, so the verification step is protecting you as much as anyone.',
    inPractice: [
      'You want to summarise a long document quickly. Check whether the tool is approved before uploading it — uploading the whole file submits everything in it, including attachments, comments and tracked changes you were not thinking about.',
      'An AI assistant gives you a confident answer with figures and sources. Verify them before they leave you; fabricated citations are produced in exactly the same fluent, correctly-formatted style as real ones.',
      'A tool you already use quietly switches on an AI feature — a meeting note-taker, a summariser. Raise it, because the original approval did not cover a system now processing conversations.'
    ],
    policyStatements: [
      {
        label: 'Approved AI tools',
        rule: 'Only approved AI tools are used for work, and new AI tools or newly-enabled AI features are raised for assessment before organisational data is placed in them.',
        because: 'The organisation cannot assess, secure or answer for a system it does not know exists, and AI features increasingly arrive switched on inside already-approved products.'
      },
      {
        label: 'What not to enter',
        rule: 'Personal information, confidential information, credentials and unreleased commercial information are not entered into AI tools that have not been assessed and contracted for that purpose.',
        because: 'Submission to an external service is a disclosure to that service, and consumer tiers commonly retain input or use it for training.'
      },
      {
        label: 'Checking AI output',
        rule: 'AI output is verified before it is relied on, published, or used to support a decision — the user remains the author and is accountable for the result.',
        because: 'Models produce plausible text rather than true text, and state fabricated facts in the same confident tone as established ones.'
      },
      {
        label: 'Decisions about people',
        rule: 'AI is not used as the sole basis for a decision that materially affects an individual; a person with authority to reach a different conclusion reviews it.',
        because: 'Accountability for an outcome cannot be delegated to a system, and a review nobody has time to perform properly is not a review.'
      },
      {
        label: 'Disclosure',
        rule: 'Where AI has materially contributed to work provided to a client or published externally, that is disclosed where the client or the context requires it.',
        because: 'Undisclosed AI involvement damages trust disproportionately when it is discovered rather than declared.'
      },
      {
        label: 'AI system register',
        rule: 'AI tools in use are recorded in the organisation\'s AI system register, with their purpose, the data they touch and their owner.',
        because: 'The register is what makes every other control here enforceable, and it is the first thing an assessor asks to see.'
      }
    ],
    roles: [
      {
        role: 'AI system owner',
        responsibility: 'Named for each approved tool; owns its register entry, its purpose and data scope, and its periodic review.'
      },
      {
        role: 'All personnel',
        responsibility: 'Use approved tools only, verify output before relying on it, and disclose AI tools or features already in use so they can be assessed.'
      },
      {
        role: 'AIMS manager',
        responsibility: 'Assesses new AI tools, maintains the register, and determines when an impact assessment is required.'
      }
    ],
    exceptions: 'Evaluating an unapproved tool is permitted using synthetic or public data only, with no organisational data of any kind, and is raised before any move to real use. Any other exception requires the AIMS manager\'s written approval and a record on the risk register.',
    nonCompliance: 'Entering confidential or personal information into an unapproved AI service is a breach of this policy and may also be a data breach requiring assessment. Disclosing a tool already in use is expressly not a breach — an honest register is worth more than a flattering one.',
    relatedDocuments: [
      'Acceptable Use Policy',
      'Data Classification & Handling Policy',
      'AI Policy',
      'AI System Impact Assessment Process'
    ],
    reviewCadence: '{{Interval:document-review}}, or sooner given how quickly AI tooling and organisational usage of it are evolving.',
    controls: ['AI.2.2', 'AI.3.2'],
    frameworks: ['iso42001']
  },
  {
    id: 'privacy-policy-skeleton',
    /* Titled as the document the client will actually publish, not as
       what it is on the shelf. The title renders on the face of the
       generated file and becomes its SharePoint filename, so a
       "(Skeleton)" suffix would be renamed by every client on first
       use — and the register, attestation records and audit log all key
       off that filename. Its unfinished state is carried by the DRAFT
       watermark, the purpose below, and the explicit placeholder
       statement, which is where that warning belongs. The id stays
       privacy-policy-skeleton: that is the stable key. */
    title: 'Privacy Policy',
    purpose: 'This document outlines how the organisation collects, uses, discloses and protects personal information, in line with its obligations under applicable privacy law and its own privacy commitments. It is a starting skeleton, not a finished policy — it must be completed with the organisation’s specific data-handling practices before publication.',
    scope: 'Applies to personal information the organisation collects from customers, employees, job applicants and any other individual, across every system and process that handles it, including Microsoft 365.',
    whyItMatters: 'This is the organisation\'s external statement about how it handles personal information, so unlike most policies here its audience is customers and the public. That makes accuracy the whole point: a privacy statement describing practices the organisation does not actually follow is worse than a vague one, because it is a representation regulators and customers can hold it to.\n\nIf you work with personal information, the useful thing is knowing that this document is a promise made on your behalf, and that changes to what you collect or who you share it with need to be reflected here.',
    inPractice: [
      'A new integration or supplier will receive customer personal information. Check whether this statement still describes reality, and flag it if not.',
      'A customer asks what the organisation does with their data. Point them here rather than improvising — informal answers create expectations the organisation may not meet.',
      'You are drafting a new collection form. Only collect fields there is a purpose for, and make sure the purpose is one this statement covers.'
    ],
    policyStatements: [
      {
        label: 'Collection',
        rule: 'Personal information is only collected for a clearly identified, lawful purpose, and only the information reasonably necessary for that purpose is collected.',
        because: 'Every field collected is one to secure, retain, disclose in a breach and account for later; "it might be useful" is not a purpose.'
      },
      {
        label: 'Notice at collection',
        rule: 'Individuals are told, at or before the point of collection, what personal information is collected, why, and how to contact the organisation about it.',
        because: 'Transparency at collection is what makes every later use defensible, and it cannot be applied retrospectively.'
      },
      {
        label: 'Use and disclosure',
        rule: 'Personal information is not used or disclosed for a purpose other than the one it was collected for, without consent or another lawful basis.',
        because: 'Purpose creep is the most common privacy failure, and it happens gradually through reasonable-seeming individual decisions.'
      },
      {
        label: 'Access and correction',
        rule: 'Individuals may ask to access or correct the personal information the organisation holds about them. Requests are answered within a reasonable period, free of charge for correction, and any refusal is explained in writing with how to complain.',
        because: 'APPs 12 and 13 give these rights, and the OAIC treats 30 days as the benchmark for a reasonable period. The Privacy Act gives no general right to have information deleted, so this statement does not promise one; where the organisation does delete on request, it says so here.'
      },
      {
        label: 'Retention',
        rule: 'Personal information is retained only for as long as necessary for the purpose it was collected, then securely destroyed or de-identified.',
        because: 'Data held past its purpose carries all of the breach exposure and none of the value.'
      },
      {
        label: 'Data breaches',
        rule: 'Any suspected or confirmed breach involving personal information is assessed against notification obligations without delay.',
        because: 'Assessment clocks run from suspicion, not confirmation, so time spent deciding whether to start is time already spent.'
      },
      {
        label: 'Privacy obligations',
        rule: 'The privacy obligations this organisation operates under include: {{regulatory}}. The specific personal-information categories collected, and every third party they are disclosed to, must be listed here before this policy is published externally.',
        because: 'A published privacy statement is a representation the organisation can be held to, so a generic one is a promise nobody has checked it keeps.'
      },
      {
        label: 'What this policy covers',
        rule: 'This policy states: the kinds of personal information the organisation collects and holds; how it collects and holds it; the purposes for which it collects, holds, uses and discloses it; how an individual can access and seek correction of it; how an individual can complain about a breach of the Australian Privacy Principles and how the organisation will deal with the complaint; and whether it is likely to disclose personal information to overseas recipients and, if practicable, the countries they are in. [To be completed: the kinds of personal information, how it is collected and held, the purposes, and the overseas countries]',
        because: 'APP 1.4 lists what an APP privacy policy must contain. A policy missing one of these items does not comply, however well the rest is written.',
        requiresFw: 'privacyact'
      },
      {
        label: 'Automated decisions',
        rule: 'Where a computer program uses personal information to make, or substantially make, a decision that could significantly affect an individual’s rights or interests, this policy says which kinds of personal information are used, which kinds of decisions are made solely by the program, and which kinds of decisions the program does something substantially and directly related to making. [To be completed: the automated decisions the organisation makes; if it makes none, delete this statement]',
        because: 'APP 1.7 to 1.9, added by the Privacy and Other Legislation Amendment Act 2024, apply from 10 December 2026. They cover decisions made by any computer program, including rules-based software, not only AI.',
        requiresFw: 'privacyact'
      },
      {
        label: 'Availability',
        rule: 'This policy is available free of charge, on the organisation’s website, and in another form on request.',
        because: 'APP 1.5 and 1.6 require the policy to be available free of charge and in an appropriate form.',
        requiresFw: 'privacyact'
      }
    ],
    roles: [
      {
        role: 'Privacy contact / officer',
        responsibility: 'Owns this statement, keeps it accurate as practices change, and handles individuals\' rights requests and complaints.'
      },
      {
        role: 'Process and system owners',
        responsibility: 'Tell the privacy contact when what they collect, how they use it, or who they share it with changes.'
      },
      {
        role: 'All personnel',
        responsibility: 'Handle personal information consistently with what this statement says, and recognise and pass on rights requests promptly.'
      }
    ],
    exceptions: 'This is an external statement rather than an internal control, so it has no exception route. Where practice and statement diverge, the statement is corrected — practice is not exempted from it.',
    nonCompliance: 'Handling personal information inconsistently with this statement may constitute a regulatory breach as well as a policy breach, and is escalated to the privacy contact immediately.',
    relatedDocuments: [
      'Record of Processing Activities & Data Handling Procedure',
      'PII Principal Rights Procedure',
      'Data Classification & Handling Policy',
      'Incident Response Plan'
    ],
    reviewCadence: '{{Interval:document-review}}, or whenever privacy law or the organisation’s data handling practices change materially.',
    controls: ['A.1.2.3', 'APP1.3', 'APP1.4', 'APP1.5', 'APP1.7'],
    frameworks: ['iso27701', 'privacyact']
  },
  {
    id: 'cryptography-policy',
    title: 'Cryptography Policy',
    purpose: 'This policy sets out how the organisation uses cryptography to protect the confidentiality and integrity of its information, and how the keys and certificates that make that protection possible are managed through their life.',
    scope: 'Applies to all organisation information that requires cryptographic protection in transit or at rest, and to every key, certificate and secret used to provide it, across Microsoft 365 and any connected system.',
    whyItMatters: 'Encryption is the control that still works after every other one has failed. If a laptop is stolen, a backup is copied, or a mailbox is exported, encryption is what determines whether that is an inconvenience or a notifiable breach.\n\nFor most people the practical effect is invisible, which is the intent — device encryption and encrypted connections should not require you to do anything. The two places it becomes visible are when you are asked not to disable something, and when you are tempted to move data through an unencrypted route because it is quicker. Both are worth the friction.',
    inPractice: [
      'You need to send sensitive information to someone outside the organisation. Use the approved encrypted route rather than a plain attachment — an emailed file is stored unencrypted in however many mailboxes it passes through.',
      'A device prompts you about encryption or a certificate warning appears on a network. Stop and report it rather than clicking through; a certificate warning is exactly what an interception attempt looks like.',
      'You are handling a key, certificate or connection string. It belongs in the approved secrets store, never in a document, a chat message or source control.'
    ],
    policyStatements: [
      {
        label: 'Encryption',
        rule: 'Information classified above the lowest level is encrypted at rest and in transit using current, industry-accepted algorithms and key lengths.',
        because: 'Encryption is the last control standing when physical or access controls fail, and it is what determines whether a loss is reportable.'
      },
      {
        label: 'Full-disk encryption',
        rule: 'All organisational endpoints and removable media use full-disk encryption.',
        because: 'A lost unencrypted device is a disclosure of everything on it; an encrypted one is usually a hardware replacement.'
      },
      {
        label: 'Key management',
        rule: 'Cryptographic keys, certificates and secrets are generated, stored and rotated through approved key management, never held in documents, code or messages.',
        because: 'A key held somewhere convenient is a key held somewhere copyable, and its exposure invalidates the encryption it protects.'
      },
      {
        label: 'Deprecated algorithms',
        rule: 'Deprecated protocols and algorithms are disabled, and the estate is reviewed against current guidance whenever this policy is reviewed.',
        because: 'Cryptography degrades over time as attacks improve, so a configuration that was strong at deployment silently becomes weak.'
      },
      {
        label: 'Certificates',
        rule: 'Certificate expiry is monitored and renewal planned ahead of time.',
        because: 'An expired certificate is an outage that also trains users to click through security warnings.'
      },
      {
        label: 'Encryption of personal information',
        rule: 'Where encryption is used to protect personal information, the arrangement is recorded so it can be relied on when assessing a breach.',
        because: 'Effective encryption can be the difference between a breach that must be notified and one that need not be, but only if it can be evidenced.'
      }
    ],
    roles: [
      {
        role: 'IT / platform owner',
        responsibility: 'Implements and maintains encryption across the estate, monitors certificate expiry, and reviews the approved algorithms and key lengths {{cadence:document-review}} and when guidance changes.'
      },
      {
        role: 'Developers',
        responsibility: 'Use approved libraries and the secrets store; never implement bespoke cryptography.'
      },
      {
        role: 'All personnel',
        responsibility: 'Use approved encrypted routes for sensitive information and never disable device encryption.'
      }
    ],
    exceptions: 'A legacy system unable to support current encryption standards requires a documented exception with compensating controls — network isolation, restricted access, or additional monitoring — approved by the ISMS manager, recorded on the risk register and reviewed {{cadence:risk-review}} against a plan to retire or upgrade it.',
    nonCompliance: 'Disabling encryption, or moving sensitive information through an unencrypted route to save time, is addressed through the disciplinary process where deliberate.',
    relatedDocuments: [
      'Data Classification & Handling Policy',
      'Access Control Policy',
      'Secure Development Policy',
      'Asset Management Policy'
    ],
    reviewCadence: '{{Interval:document-review}}, or sooner if a cryptographic weakness is disclosed that affects the algorithms or protocols the organisation relies on.',
    controls: ['A.8.24', 'A.3.26'],
    frameworks: ['iso27001', 'iso27701', 'soc2', 'nistcsf']
  },
  {
    id: 'logging-monitoring-policy',
    title: 'Logging & Monitoring Policy',
    purpose: 'This policy defines what security-relevant activity the organisation records, how those records are protected and monitored, and how they support the detection of and response to security events.',
    scope: 'Applies to all organisation systems and Microsoft 365 services that generate security-relevant logs, and to everyone responsible for reviewing them.',
    whyItMatters: 'Logging is what makes it possible to answer the questions that matter after an incident: what happened, how far it went, and — often most importantly — what was not affected. Without it, the honest answer to "was customer data accessed?" is "we cannot tell", and that answer is treated as a yes.\n\nLogs also protect individuals. Where activity is attributable, the record can establish that a particular person did not do something. Monitoring here is aimed at systems and security events, not at watching how people spend their day.',
    inPractice: [
      'You are asked to preserve evidence during an incident. Do not delete the message, file or log entry — remediation routinely destroys the only record of what happened.',
      'You notice an alert that looks like a false positive. Say so rather than silently ignoring it; tuning noise out is how the real alerts stay visible.',
      'You are setting up a new system. Ask what it logs and where those logs go before it goes live, because retrofitting logging after an incident is too late to help with that incident.'
    ],
    policyStatements: [
      {
        label: 'What is logged',
        rule: 'Security-relevant events — authentication, privilege use, configuration change and data access — are logged across systems holding or processing organisational information.',
        because: 'These four categories are what an investigation actually reconstructs an incident from; anything not logged is unknowable afterwards.'
      },
      {
        label: 'Log retention and protection',
        rule: 'Logs are retained for a defined period appropriate to the system and any legal or contractual requirement, and protected against alteration and deletion.',
        because: 'Intrusions are frequently discovered months after the fact, and a log an attacker can edit proves nothing.'
      },
      {
        label: 'Microsoft 365 audit logging',
        rule: 'Unified audit logging is enabled across the Microsoft 365 tenant and is not disabled without documented approval.',
        because: 'It is off or partial by default in some configurations, and its absence is only discovered at the point it is needed.'
      },
      {
        label: 'Alerts',
        rule: 'Alerts are configured for defined high-risk events and are triaged within a defined timeframe, with the outcome recorded.',
        because: 'An alert nobody acts on is worse than no alert, because it creates a documented record that the organisation was told and did nothing.'
      },
      {
        label: 'Administrator activity',
        rule: 'Administrator and privileged activity is logged and reviewed independently of the administrators themselves.',
        because: 'Self-review by the people with the most capability to cause or conceal harm is not a control.'
      },
      {
        label: 'Limits on monitoring',
        rule: 'Monitoring is directed at systems and security events; it is not used for general surveillance of individuals, and any monitoring of personal data respects the applicable privacy obligations.',
        because: 'Monitoring that exceeds its stated purpose is both a privacy problem and the fastest way to lose the goodwill the reporting culture depends on.'
      },
      {
        label: 'Clock synchronisation',
        rule: 'System clocks are synchronised to an authoritative time source, so that events can be correlated reliably across systems and providers.',
        because: 'An investigation that cannot put events from different systems in order cannot establish what happened.'
      },
      {
        label: 'Log review',
        rule: 'Security logs and alerts are reviewed {{cadence:log-review}} by a named person, the review is recorded, and anything significant is raised as an incident or action.',
        because: 'Logs that are collected but never read provide evidence only after the fact, and only if someone thinks to look.'
      }
    ],
    roles: [
      {
        role: 'IT / platform owner',
        responsibility: 'Configures logging and alerting, maintains retention, and ensures logs are protected from tampering.'
      },
      {
        role: 'ISMS manager',
        responsibility: 'Defines which events are alertable and the triage timeframe, and reviews privileged-activity logs independently.'
      },
      {
        role: 'System owners',
        responsibility: 'Confirm that systems in their area log the required events before those systems go live.'
      }
    ],
    exceptions: 'Where a system cannot produce the required logs, the gap is documented with compensating controls and recorded on the risk register. Disabling unified audit logging, even temporarily, requires the ISMS manager\'s written approval with a defined end date.',
    nonCompliance: 'Disabling logging, altering log data, or failing to triage alerts within the agreed timeframe is addressed with the system owner and escalated where it persists.',
    relatedDocuments: [
      'Incident Response Plan',
      'Access Control Policy',
      'Information Security Policy',
      'Cryptography Policy'
    ],
    reviewCadence: '{{Interval:document-review}}, or when the organisation’s logging tooling, retention obligations or monitored event set changes materially.',
    controls: ['A.8.15', 'A.8.16', 'A.8.17', 'A.3.25'],
    frameworks: ['iso27001', 'iso27701', 'soc2', 'nistcsf']
  },
  {
    id: 'vulnerability-patch-policy',
    title: 'Vulnerability & Patch Management Policy',
    purpose: 'This policy sets out how the organisation finds, prioritises and fixes technical vulnerabilities, and keeps its systems on a secure, supported and consistently configured baseline.',
    scope: 'Applies to all organisation-managed devices, Microsoft 365 services, applications and infrastructure the organisation is responsible for maintaining.',
    whyItMatters: 'Almost every intrusion that does not start with a person starts with an unpatched system. Patching is unglamorous, endlessly deferrable, and the highest-value routine work the organisation does.\n\nFor most people this means one thing: let updates install. The prompt you keep dismissing is usually the fix for something already being exploited elsewhere, and the window between a patch being published and being attacked is now measured in days.',
    inPractice: [
      'Your device asks to restart for updates and you keep deferring it. Restart it — the patch is not applied until you do, so a downloaded update sitting unapplied protects nothing.',
      'You are running software the organisation no longer supports because it is the only thing that does a job. Say so; an unsupported application receiving no security fixes is a risk that needs recording, not hiding.',
      'A supplier tells you a vulnerability affects a product you use. Pass it on rather than assuming IT already knows.'
    ],
    policyStatements: [
      {
        label: 'Supported versions and patching',
        rule: 'Operating systems, applications and firmware are kept on supported versions and patched on a defined schedule.',
        because: 'An unsupported version receives no security fixes at all, so its known vulnerabilities are permanent.'
      },
      {
        label: 'Remediation timeframes',
        rule: 'Vulnerabilities are remediated within timeframes set by severity, counted from when the finding is raised: Critical {{within:remediation-critical}}, High {{within:remediation-high}}, Medium {{within:remediation-medium}} and Low {{within:remediation-low}}. A critical vulnerability with a known exploit is patched {{within:patch-exploit}} of the fix being published (and never later than the Critical timeframe above, where that is sooner), and critical vulnerabilities in internet-facing systems are treated as urgent.',
        because: 'Exploitation of a published critical vulnerability typically begins within days, and internet-facing systems are found by automated scanning almost immediately.'
      },
      {
        label: 'Vulnerability scanning',
        rule: 'The estate is scanned or assessed for known vulnerabilities on a recurring basis, with results tracked to closure.',
        because: 'A finding that is identified but not tracked is indistinguishable from one that was never found, except that the organisation is now on record as having known.'
      },
      {
        label: 'Managed deployment',
        rule: 'Patches are applied through managed deployment rather than left to individual users where the platform allows it.',
        because: 'Voluntary patching produces a long tail of unpatched devices, and one is enough.'
      },
      {
        label: 'Emergency patches',
        rule: 'Emergency patches for actively exploited vulnerabilities may bypass the normal change window, with the change recorded retrospectively.',
        because: 'The normal change process is designed for planned risk, and applying it unchanged to active exploitation costs more than it protects.'
      },
      {
        label: 'Systems that cannot be patched',
        rule: 'Systems that cannot be patched are isolated, compensated for, and scheduled for replacement.',
        because: 'An unpatchable system does not stop being exploitable because patching it is inconvenient.'
      },
      {
        label: 'Secure configuration',
        rule: 'Secure configuration baselines are defined for endpoints, Microsoft 365 and any cloud infrastructure; configuration is checked against them regularly (for example by Checkpoint’s posture scan) and drift is corrected or recorded as an accepted exception.',
        because: 'Most breaches exploit a setting rather than a missing patch, and a baseline is what makes a setting checkable.'
      }
    ],
    roles: [
      {
        role: 'IT / platform owner',
        responsibility: 'Runs patch deployment and vulnerability scanning, and reports remediation against the agreed timeframes.'
      },
      {
        role: 'System owners',
        responsibility: 'Own remediation for their systems, including approving emergency patching and planning replacement of unpatchable systems.'
      },
      {
        role: 'All personnel',
        responsibility: 'Allow updates to install and restart devices when prompted; report software that is no longer supported.'
      }
    ],
    exceptions: 'Deferring a patch beyond its severity timeframe requires documented approval from the system owner with a compensating control and a remediation date, recorded on the risk register. Unsupported software remaining in use requires the same, plus a replacement plan.',
    nonCompliance: 'Persistently deferring updates or disabling managed patching is addressed with the individual and their manager. Systems repeatedly outside remediation timeframes are escalated to the executive sponsor as a risk decision rather than a technical one.',
    relatedDocuments: [
      'Malware & Endpoint Protection Policy',
      'Change Management Policy',
      'Asset Management Policy',
      'Secure Development Policy'
    ],
    reviewCadence: '{{Interval:document-review}}, or when the organisation’s patching tooling, device management approach or risk tolerance changes.',
    controls: ['A.8.8', 'A.8.9'],
    frameworks: ['iso27001', 'iso27701', 'soc2', 'essential8', 'nistcsf']
  },
  {
    id: 'malware-protection-policy',
    title: 'Malware & Endpoint Protection Policy',
    purpose: 'This policy sets out how the organisation protects its devices, accounts and Microsoft 365 services against malware, phishing and other malicious activity.',
    scope: 'Applies to every organisation-managed device and Microsoft 365 account, and to the email and collaboration services the organisation operates.',
    whyItMatters: 'Endpoint protection is the control that catches what gets past everything else, and it works best when it is left alone. Most of what it asks of you is passive — do not disable it, do not install unapproved software, do not run things from untrusted sources.\n\nThe one active part is telling someone when it fires. An alert on your device is information about an attempt that may also be reaching other people, and it is far more useful the same hour than in a monthly report.',
    inPractice: [
      'A security warning appears and you are fairly sure it is a false positive. Report it anyway — determining that is quick, and being wrong is expensive.',
      'You need a utility to do something quickly and find one online. Do not run it; unapproved downloads are one of the most reliable ways an endpoint gets compromised.',
      'A document asks you to enable macros or enable editing to see the content. That prompt is the attack, not an obstacle to the content.'
    ],
    policyStatements: [
      {
        label: 'Endpoint protection',
        rule: 'Endpoint protection is deployed on all organisational devices, kept current, and configured so that users cannot disable it.',
        because: 'Protection a user can turn off is protection that will be turned off during exactly the task that most needed it.'
      },
      {
        label: 'Application control',
        rule: 'Application control is used where the platform supports it, so that only approved software executes.',
        because: 'Preventing unapproved code from running stops entire classes of attack that detection-based controls only catch after execution.'
      },
      {
        label: 'Office macros',
        rule: 'Office macros from the internet are blocked, with exceptions granted only where there is a genuine business need and the source is trusted.',
        because: 'Macro-enabled documents remain one of the most durable initial-access techniques precisely because the prompt looks routine.'
      },
      {
        label: 'Investigating detections',
        rule: 'Malware detections are logged, triaged and investigated rather than only cleaned.',
        because: 'A detection is evidence of an attempt that reached the endpoint, which says something about the controls in front of it.'
      },
      {
        label: 'Web and email filtering',
        rule: 'Web and email filtering is applied to reduce exposure to known-malicious content before it reaches the user.',
        because: 'Removing the message is more reliable than expecting every recipient to make the right judgement every time.'
      },
      {
        label: 'Removable media',
        rule: 'Removable media use is restricted and, where permitted, scanned.',
        because: 'Removable media bypasses network-level controls entirely by design.'
      }
    ],
    roles: [
      {
        role: 'IT / platform owner',
        responsibility: 'Deploys and maintains endpoint protection, application control and filtering, and triages detections.'
      },
      {
        role: 'All personnel',
        responsibility: 'Leave protection enabled, install only approved software, and report alerts and suspicious content promptly.'
      },
      {
        role: 'ISMS manager',
        responsibility: 'Reviews detection trends for patterns indicating a broader campaign or a control gap.'
      }
    ],
    exceptions: 'A business need for macros, removable media or specific software is requested through the ISMS manager, granted narrowly to the users and sources that need it, time-limited, and reviewed at expiry.',
    nonCompliance: 'Disabling endpoint protection or circumventing application control is treated seriously, because it removes the control that catches what everything else missed.',
    relatedDocuments: [
      'Acceptable Use Policy',
      'Vulnerability & Patch Management Policy',
      'Incident Response Plan',
      'Asset Management Policy'
    ],
    reviewCadence: '{{Interval:document-review}}, or when the organisation’s endpoint or email security tooling changes materially.',
    controls: ['A.8.7', 'A.8.19', 'A.8.23', 'A.7.10'],
    frameworks: ['iso27001', 'iso27701', 'soc2', 'essential8', 'nistcsf']
  },
  {
    id: 'hr-security-policy',
    title: 'Human Resources Security Policy',
    purpose: 'This policy sets out the information security responsibilities that apply across the employment life cycle — before, during and after employment — so that security is a condition of holding access, not an afterthought.',
    scope: 'Applies to all employees and contractors of the organisation, from pre-employment screening through to the return of access and assets on departure.',
    whyItMatters: 'Most of this policy applies at three moments: when you join, when your role changes, and when you leave. It exists because those transitions are where access, equipment and obligations quietly fall out of step with reality.\n\nThe part that persists is confidentiality, and it outlasts employment. The part worth knowing is that the disciplinary process referenced here is aimed at deliberate or repeated disregard, not at honest mistakes — the organisation would far rather hear about an error than discover it.',
    inPractice: [
      'You change roles and your old access is still working. Flag it. Retaining it "just in case" is the accumulation that access reviews exist to catch.',
      'A colleague is leaving. Their access should end on their last working day, not whenever someone gets to it — if you manage them, that is yours to initiate.',
      'You are asked for organisational information after leaving, or by someone who has left. Confidentiality obligations continue; route it through a current contact rather than answering directly.'
    ],
    policyStatements: [
      {
        label: 'Background checks',
        rule: 'Background verification proportionate to the role is completed before access to organisational information is granted.',
        because: 'Checks completed after access has been granted cannot influence the decision they exist to inform.'
      },
      {
        label: 'Terms of employment',
        rule: 'Employment terms and contractor agreements set out information security responsibilities and confidentiality obligations that survive termination.',
        because: 'Without a contractual basis there is no enforceable obligation, and the risk from a departing individual persists well beyond their last day.'
      },
      {
        label: 'Awareness training',
        rule: 'Security awareness training is completed at induction, before or immediately on being granted access, and refreshed {{cadence:awareness}}.',
        because: 'The riskiest period is the first weeks, when someone has access, does not yet know the norms, and is inclined to say yes to requests.'
      },
      {
        label: 'Role change and termination',
        rule: 'A defined process governs role change and termination: access is amended or revoked, assets returned, and obligations reconfirmed.',
        because: 'Leavers and movers are the most common source of orphaned access, and orphaned access is unattributable by definition.'
      },
      {
        label: 'Revoking access',
        rule: 'On termination, access is revoked no later than the end of the individual\'s last working day, and immediately where the departure is involuntary.',
        because: 'The window between departure and revocation is the period of highest motive and unchanged capability.'
      },
      {
        label: 'Disciplinary process',
        rule: 'A disciplinary process applies to deliberate or repeated breaches of information security policy, applied proportionately and consistently.',
        because: 'A policy with no consequence for deliberate disregard is advisory, and inconsistent application is worse than none.'
      }
    ],
    roles: [
      {
        role: 'HR',
        responsibility: 'Runs pre-employment verification, ensures agreements carry the security and confidentiality terms, and notifies IT of joiners, movers and leavers in time to act.'
      },
      {
        role: 'Line managers',
        responsibility: 'Initiate access changes on role change and departure, confirm asset return, and ensure induction training is completed.'
      },
      {
        role: 'ISMS manager',
        responsibility: 'Owns the awareness training programme and evidence of completion.'
      },
      {
        role: 'All personnel',
        responsibility: 'Complete assigned training, return assets, and observe confidentiality obligations during and after employment.'
      }
    ],
    exceptions: 'Granting access before verification completes requires the ISMS manager\'s approval, is limited to what the role minimally requires, and carries a deadline for completing the check. Extending access beyond a departure date requires documented approval and an end date.',
    nonCompliance: 'Deliberate or repeated breaches are handled through the disciplinary process, proportionate to the circumstances and harm. Honest mistakes reported promptly are not treated as disciplinary matters.',
    relatedDocuments: [
      'Access Control Policy',
      'Acceptable Use Policy',
      'Asset Management Policy',
      'Information Security Policy'
    ],
    reviewCadence: '{{Interval:document-review}}, or when the organisation’s employment, onboarding or offboarding processes change materially.',
    /* A.6.3 added — this document's own policyStatements commit to
       "Security awareness training... completed at induction... and
       refreshed at least annually", which is A.6.3 verbatim. */
    controls: ['A.6.1', 'A.6.2', 'A.6.3', 'A.6.4', 'A.6.5', 'A.6.6', 'A.3.17', 'A.3.18'],
    frameworks: ['iso27001', 'iso27701', 'soc2', 'dispirap']
  },
  {
    id: 'asset-management-policy',
    title: 'Asset Management Policy',
    purpose: 'This policy sets out how the organisation identifies, owns and looks after the devices, software, cloud services and information it depends on, so that nothing important is unaccounted for or unprotected.',
    scope: 'Applies to all organisation hardware, software, cloud and SaaS services, and information assets, wherever they are held.',
    whyItMatters: 'You cannot protect what nobody has written down. The asset inventory is the unglamorous foundation the rest of the programme sits on — patching, access reviews, incident scoping and breach assessment all begin by asking what exists and who owns it.\n\nFor you it is mostly about the equipment you hold and the data you create. Tell someone when you receive or return a device, and do not create long-lived copies of information in places nobody is tracking.',
    inPractice: [
      'You are issued a laptop or phone. Confirm it is recorded against you — the inventory is how it gets wiped remotely if it is later lost.',
      'You export a report to a spreadsheet for a one-off piece of analysis. That copy is now an information asset nobody is tracking; delete it when you are done rather than leaving it in your own storage.',
      'You are leaving or changing role. Return equipment through the process rather than passing it directly to a colleague, so the record follows the device.'
    ],
    policyStatements: [
      {
        label: 'Asset inventory',
        rule: 'An inventory of information assets and the hardware, systems and services processing them is maintained and kept current.',
        because: 'Every downstream control depends on knowing what exists; an asset missing from the inventory is unpatched, unreviewed and unscoped in an incident.'
      },
      {
        label: 'Asset owners',
        rule: 'Every asset has a named owner accountable for its classification, protection and lifecycle.',
        because: 'Unowned assets are the ones that go unpatched and unreviewed, because responsibility for them is genuinely nobody\'s.'
      },
      {
        label: 'Classification',
        rule: 'Assets are classified in line with the classification scheme, and handled according to that classification.',
        because: 'Protection has to be proportionate to what the asset holds, and that requires knowing what it holds.'
      },
      {
        label: 'Issued assets',
        rule: 'Assets issued to individuals are recorded against them, and returned on termination or role change.',
        because: 'An unreturned device holds organisational data indefinitely, outside every control, and its absence is only noticed when it matters.'
      },
      {
        label: 'End of life',
        rule: 'Assets are securely wiped or destroyed at end of life, using a method appropriate to the classification of the data they held.',
        because: 'Decommissioned equipment is among the easiest routes to organisational data, and reformatting is not erasure.'
      },
      {
        label: 'Cloud services',
        rule: 'Cloud services and data stores are inventoried alongside physical assets.',
        because: 'Most organisational data now sits in services rather than on devices, and an inventory covering only hardware describes a minority of the estate.'
      },
      {
        label: 'Equipment maintenance',
        rule: 'Equipment is maintained in line with the supplier’s recommendations, repaired only by authorised providers, and has organisational data removed or protected before it leaves for repair.',
        because: 'A device sent for repair with its data intact is a disclosure waiting to happen, and unmaintained equipment fails when it is needed most.'
      }
    ],
    roles: [
      {
        role: 'Asset owners',
        responsibility: 'Accountable for classification, protection and lifecycle of the assets in their area, including cloud services.'
      },
      {
        role: 'IT',
        responsibility: 'Maintains the inventory, issues and recovers equipment, and performs secure wipe or destruction at end of life.'
      },
      {
        role: 'All personnel',
        responsibility: 'Look after issued assets, report loss immediately, return them when required, and avoid creating untracked copies of organisational data.'
      }
    ],
    exceptions: 'Personally-owned devices used for work are permitted only where the organisation\'s mobile management and separation requirements are met, and are recorded in the inventory as such. Any other exception requires the ISMS manager\'s approval.',
    nonCompliance: 'Failure to return assets, or repeated failure to maintain inventory accuracy for owned assets, is addressed with the individual and their manager.',
    relatedDocuments: [
      'Data Classification & Handling Policy',
      'Acceptable Use Policy',
      'Human Resources Security Policy',
      'Cryptography Policy'
    ],
    reviewCadence: '{{Interval:document-review}}, or when the organisation’s device management or asset tracking approach changes materially.',
    controls: ['A.5.9', 'A.5.11', 'CPS234.21', 'A.7.13', 'A.7.14'],
    frameworks: ['iso27001', 'iso27701', 'soc2', 'nistcsf', 'cps234']
  },
  {
    id: 'change-management-policy',
    title: 'Change Management Policy',
    purpose: 'This policy sets out how the organisation controls changes to its systems and Microsoft 365 configuration, so that changes deliver what they intend without quietly undermining security.',
    scope: 'Applies to changes to production systems, Microsoft 365 tenant and security configuration, applications and infrastructure the organisation is responsible for.',
    whyItMatters: 'Change control has a bad reputation because it is often implemented as a queue. The point is narrower than that: know what changed, be able to undo it, and do not let one person make an unreviewed change to something everyone depends on.\n\nThat pays back mostly during incidents. The first useful question when something breaks is almost always "what changed?", and an accurate answer turns hours of investigation into minutes.',
    inPractice: [
      'You make a small configuration change to fix something urgently. Record it afterwards even though it worked — the record is what makes the next outage diagnosable.',
      'You are reviewing someone\'s change. Ask how it gets rolled back. A change with no rollback is a change that commits the organisation to living with whatever it does.',
      'A change looks routine but touches authentication, permissions or anything internet-facing. Treat it as significant regardless of how small the diff is.'
    ],
    policyStatements: [
      {
        label: 'Approval before change',
        rule: 'Changes to production systems are requested, assessed for risk and impact, and approved before implementation.',
        because: 'Unassessed change is the most common cause of self-inflicted outage, and the assessment is where the security implications surface.'
      },
      {
        label: 'Change records',
        rule: 'Every change is recorded with what changed, who made it, when, and how to reverse it.',
        because: 'The first question in any incident is what changed, and reconstructing that after the fact is slow and unreliable.'
      },
      {
        label: 'Testing',
        rule: 'Significant changes are tested before deployment, and security implications are considered as part of the assessment.',
        because: 'Security consequences of a change are rarely obvious from the change itself, particularly for permissions and network configuration.'
      },
      {
        label: 'Emergency changes',
        rule: 'Emergency changes may be implemented ahead of approval where needed to restore service or contain an incident, and are recorded and reviewed retrospectively without exception.',
        because: 'A process that cannot accommodate emergencies is bypassed during them, and then bypassed generally.'
      },
      {
        label: 'Separation of duties',
        rule: 'Segregation is maintained between the person requesting a change and the person approving it, wherever the size of the organisation allows.',
        because: 'Self-approval removes the only independent check on both intent and error.'
      },
      {
        label: 'Post-change review',
        rule: 'Changes are reviewed after implementation for unintended effects, particularly on access and data flows.',
        because: 'Permission and data-flow side effects rarely announce themselves and are typically found much later, by someone else.'
      },
      {
        label: 'Security in projects',
        rule: 'Information security is built into project management: every project that introduces or changes systems, suppliers or the handling of information identifies its security requirements and risks at the start and confirms they are met before go-live.',
        because: 'Security added at the end of a project is either expensive or skipped; added at the start, it is usually just a design decision.'
      }
    ],
    roles: [
      {
        role: 'Change requester',
        responsibility: 'Describes the change, its risk and its rollback, and implements only after approval except in a genuine emergency.'
      },
      {
        role: 'Change approver',
        responsibility: 'Assesses risk and security impact, and is a different person from the requester wherever practicable.'
      },
      {
        role: 'System owners',
        responsibility: 'Own the change record for their systems and the post-implementation review.'
      }
    ],
    exceptions: 'Emergency changes are the standing exception and are governed by the statement above: implement, then record and review. Any standing exemption for a class of routine low-risk change requires the ISMS manager\'s approval and a defined boundary for what qualifies.',
    nonCompliance: 'Making unrecorded production changes, or approving one\'s own change where segregation was practicable, is addressed with the individual and their lead.',
    relatedDocuments: [
      'Secure Development Policy',
      'Vulnerability & Patch Management Policy',
      'Logging & Monitoring Policy',
      'Business Continuity & Disaster Recovery Plan'
    ],
    reviewCadence: '{{Interval:document-review}}, or when the organisation’s change or release process changes materially.',
    controls: ['A.8.32', 'A.5.8', 'A.5.3'],
    frameworks: ['iso27001', 'iso27701', 'soc2']
  },
  {
    id: 'physical-security-policy',
    title: 'Physical & Environmental Security Policy',
    purpose: 'This policy sets out how the organisation protects its premises, equipment and information from physical threats — theft, damage, unauthorised access and environmental hazards — including in remote and home-working settings.',
    scope: 'Applies to the organisation’s offices and equipment, and to any location, including home offices, where company equipment or information is used.',
    whyItMatters: 'Physical security tends to feel disproportionate in a small or largely remote organisation, and the honest position is that it should be proportionate — the controls here scale to the risk rather than assuming a data centre.\n\nWhat is not optional is the human part, and it is genuinely awkward: challenging someone you do not recognise, or declining to hold a door. Tailgating works because it exploits politeness, and an organisation where nobody will ask has no physical control at all regardless of what it has installed.',
    inPractice: [
      'Someone follows you through a secured door without badging. Ask who they are visiting and direct them to reception. It is uncomfortable once and routine after that.',
      'You are working in a cafe or on a train. Assume the screen is readable by the person behind you, and take calls about sensitive matters where they cannot be overheard.',
      'You print something sensitive. Collect it immediately — an unattended printer tray is an unsupervised copy of whatever was on it.'
    ],
    policyStatements: [
      {
        when: { orgWorkModel: ['office', 'hybrid'] },
        whenApplicable: ['A.7.1', 'A.7.2', 'A.7.3', 'A.7.6'],
        label: 'Secure areas',
        rule: 'Areas holding sensitive information or equipment are secured, with access restricted to those who need it.',
        because: 'Physical access usually defeats logical controls entirely, given time alone with a device.'
      },
      {
        when: { orgWorkModel: ['office', 'hybrid'] },
        whenApplicable: ['A.7.2'],
        label: 'Visitors',
        rule: 'Visitors to secured areas are identified, recorded and accompanied.',
        because: 'An unaccompanied visitor is indistinguishable from an intruder, and the record is what makes an incident reconstructable.'
      },
      {
        when: { orgWorkModel: ['office', 'hybrid'] },
        whenApplicable: ['A.7.2', 'A.7.3'],
        label: 'Challenging strangers',
        rule: 'Personnel challenge or report unrecognised individuals in secured areas, and do not allow others to follow them through access-controlled doors.',
        because: 'Tailgating relies on social pressure, so the control only exists if challenging is expected and supported.'
      },
      {
        whenApplicable: ['A.7.7'],
        label: 'Clear desk and clear screen',
        rule: 'A clear desk and clear screen standard applies to sensitive information, including in home and shared workspaces.',
        because: 'Home and shared workspaces have the same exposure and none of the physical controls of an office.'
      },
      {
        whenApplicable: ['A.7.5', 'A.7.8', 'A.7.11'],
        label: 'Environmental protection',
        rule: 'Equipment is protected against environmental risk appropriate to its criticality, including power, temperature and water.',
        because: 'Environmental failure causes at least as much unplanned downtime as attack, and is more predictable.'
      },
      {
        label: 'Devices away from the office',
        rule: 'Devices are not left unattended in public places or vehicles, and are reported immediately if lost or stolen.',
        because: 'Opportunistic theft is the most common way an organisational device is lost, and remote wipe depends on prompt reporting.'
      },
      {
        when: { orgWorkModel: ['remote'] },
        label: 'No premises of its own',
        rule: 'Where the organisation has no premises of its own, these requirements apply to the places people work, including home workspaces and shared spaces, and the physical security of cloud providers’ facilities is assured through their certifications and assurance reports.',
        because: 'Being office-free removes the office, not the physical risk: it moves to the laptop, the home desk and the provider’s data centre.'
      }
    ],
    roles: [
      {
        role: 'Facilities / office manager',
        responsibility: 'Maintains physical access controls, the visitor process and environmental protections at each location.'
      },
      {
        role: 'Line managers',
        responsibility: 'Ensure their teams understand the clear desk and screen standard, including for remote working.'
      },
      {
        role: 'All personnel',
        responsibility: 'Challenge or report unrecognised individuals, secure their workspace, and report lost or stolen equipment immediately.'
      }
    ],
    exceptions: 'Where a location cannot support a control — a shared or serviced office, for example — the ISMS manager records the limitation with compensating controls such as device encryption, screen privacy or restrictions on what may be handled there.',
    nonCompliance: 'Propping secured doors, allowing tailgating, or repeatedly leaving sensitive material unattended is addressed with the individual and their manager.',
    relatedDocuments: [
      'Asset Management Policy',
      'Acceptable Use Policy',
      'Data Classification & Handling Policy',
      'Business Continuity & Disaster Recovery Plan'
    ],
    reviewCadence: '{{Interval:document-review}}, or after any change to the organisation’s premises, or a physical security incident.',
    /* A.7.5 added — "Equipment is protected against environmental risk
       appropriate to its criticality, including power, temperature and
       water" is A.7.5's own definition (protecting against physical and
       environmental threats), not just a paraphrase of A.7.1/A.7.2/A.7.7. */
    controls: ['A.7.1', 'A.7.2', 'A.7.4', 'A.7.5', 'A.7.7', 'A.3.19', 'A.7.3', 'A.7.8', 'A.7.11'],
    frameworks: ['iso27001', 'iso27701', 'dispirap']
  },
  {
    id: 'control-testing-policy',
    title: 'Control Testing & Independent Assurance Policy',
    purpose: 'This policy establishes how the effectiveness of information security controls is tested, who may perform that testing, and how deficiencies are escalated — so that the organisation\u2019s view of its own control environment rests on evidence rather than on the assumption that a control still works because it once did.',
    scope: 'Applies to every information security control the organisation relies on, whether operated internally or by a related or third party, and to every person or firm engaged to test or provide assurance over those controls.',
    whyItMatters: 'A control nobody tests is a control nobody can vouch for. This policy exists because the gap between "we implemented that" and "that still works" is where most audit findings live, and it is rarely closed by the team that owns the control noticing the problem themselves.\n\nThe part that affects you directly is independence. If you own a control, you are not the right person to sign off that it is effective — not because your judgement is doubted, but because nobody is well placed to find the gaps in something they built. Expect to be asked for evidence by someone outside your reporting line, and expect that to be routine rather than an accusation.',
    inPractice: [
      'A test finds a deficiency in a control you own. The finding is the policy working, not a failure on your part. What matters next is whether it can be remediated in time — and if it cannot, it gets escalated rather than quietly carried.',
      'You are asked to test a control your own team operates. Say so. The testing needs someone whose reporting line is separate, and a test run by the control owner does not satisfy this policy even when it is done well.',
      'A supplier offers their own test report as evidence. It can be used, but it is assessed for whether its scope and frequency are adequate before it is relied on — accepting the report as-is is the gap this policy is written to prevent.',
      'The testing program has not changed in two years while the business has. That is itself a finding: the program\u2019s sufficiency is reviewed on its own cycle, separately from running the tests in it.'
    ],
    policyStatements: [
      {
        label: 'Testing programme',
        rule: 'Control effectiveness is tested through a documented, systematic program rather than ad hoc exercises, with the nature and frequency of testing set against the rate of change in threats, the criticality and sensitivity of the assets protected, the consequences of an incident, the risk arising from environments where the organisation cannot enforce its own policies, and the materiality and frequency of change to the assets themselves.',
        because: 'A schedule assembled from whatever was tested last year describes the organisation\u2019s habits rather than its risk, and an annual penetration test on its own leaves everything it did not cover untested indefinitely.'
      },
      {
        label: 'Independent testers',
        rule: 'Testing is performed by personnel who are appropriately skilled and functionally independent of the function that owns the control under test; an internal team qualifies where its reporting line is genuinely separate from that function.',
        because: 'Independence is about the reporting line, not the employment contract — a tester who ultimately answers to the control owner is being asked to report on their own manager.'
      },
      {
        label: 'Relying on others\u2019 testing',
        rule: 'Where the organisation relies on a related or third party\u2019s own control testing, the adequacy of that testing is assessed against the same factors before it is relied upon, and the assessment is recorded.',
        because: 'A supplier\u2019s report describes what the supplier chose to test; relying on it without checking that scope against the organisation\u2019s own risk transfers the judgement without transferring the accountability.'
      },
      {
        label: 'Escalating deficiencies',
        rule: 'Any testing result identifying a control deficiency that cannot be remediated in a timely manner is escalated and reported to the Board or senior management, whatever the assessed severity of the deficiency.',
        because: 'The trigger is that the deficiency will persist, not that it is severe — a minor weakness nobody can close is a standing exposure, and severity-based escalation is exactly how those stay invisible.'
      },
      {
        label: 'Reviewing the programme',
        rule: 'The sufficiency of the testing program itself is reviewed whenever this policy is reviewed, and on material change to the organisation\u2019s information assets or business environment.',
        because: 'Reviewing the programme is a different exercise from running the tests in it; a programme that is executed faithfully can still be aimed at last year\u2019s environment.'
      },
      {
        label: 'Skilled assurance',
        rule: 'Assurance over information security controls is provided by personnel with demonstrable skill in the area being assured, and specialist capability is co-sourced where it is not available internally.',
        because: 'An assurance opinion is only worth the expertise behind it, and a generalist review of a specialist control produces a clean report that means very little.'
      },
      {
        label: 'Management checks',
        rule: 'Managers regularly check that the policies, rules and standards applying to their area are being followed; non-compliance found is recorded as a nonconformity, its cause addressed, and the result reported to management review.',
        because: 'Policies are only as good as their observance, and Clause 9 expects the organisation to look for its own departures before an auditor does.'
      }
    ],
    roles: [
      {
        role: 'Control owner',
        responsibility: 'Maintains the control, supplies evidence to testers on request, and remediates deficiencies raised against it — but does not test or sign off the effectiveness of a control they own.'
      },
      {
        role: 'ISMS manager',
        responsibility: 'Maintains the testing program and its schedule, assesses the adequacy of third-party test reports before they are relied on, and tracks deficiencies through to closure.'
      },
      {
        role: 'Independent tester or assurance provider',
        responsibility: 'Performs testing to the agreed scope, reports findings without filtering by expected reception, and states plainly where scope or access prevented a conclusion.'
      },
      {
        role: 'Executive sponsor',
        responsibility: 'Receives escalated deficiencies that cannot be remediated in time, approves the periodic review of the testing program, and authorises co-sourcing where internal capability is insufficient.'
      }
    ],
    exceptions: 'A control may be excluded from a testing cycle where testing would itself create unacceptable risk — for example a destructive test against a safety-critical system — provided the exclusion, its reasoning and the compensating assurance relied on instead are recorded at the time and reviewed at the next program review. Lack of time or resource is not an exception; it is a deficiency, and is escalated as one.',
    nonCompliance: 'Signing off the effectiveness of a control one owns, or reporting a test as passed without performing it, undermines every downstream statement the organisation makes about its control environment and is treated as a serious matter. Reporting that a test could not be completed, or that its result was inconclusive, is not: an honest gap is usable and a false pass is not.',
    relatedDocuments: [
      'Information Security Policy',
      'Risk Management Framework',
      'Supplier Security Policy',
      'Information Security Objectives & Metrics'
    ],
    reviewCadence: '{{Interval:document-review}}, and on material change to the organisation\u2019s information assets or business environment.',
    /* A.5.35 (independent review of information security) had no
       template at all before this one, which also left six CPS 234
       paragraphs with no documented home. Five are claimed here.
       CPS234.32 is not: it obliges INTERNAL AUDIT\u2019s own activities to
       cover control design and operating effectiveness, which is a
       statement about audit coverage rather than a rule this policy
       can carry \u2014 see CPS234_NOT_A_DOCUMENT_CLAIM in
       test/content-library.test.mjs. */
    controls: ['A.5.35', 'CPS234.27', 'CPS234.29', 'CPS234.30', 'CPS234.31', 'CPS234.33', 'A.5.36'],
    frameworks: ['iso27001', 'soc2', 'nistcsf', 'cps234']
  },
  {
    id: 'legal-regulatory-policy',
    title: 'Legal, Regulatory & Contractual Requirements Policy',
    purpose: 'This policy sets out how the organisation identifies, records and keeps current the legal, statutory, regulatory and contractual requirements relevant to information security, and how it protects the records those requirements oblige it to keep.',
    scope: 'Applies to every obligation relevant to information security and privacy that the organisation is subject to, including legislation, regulator requirements, industry codes, and security and privacy terms in customer and supplier contracts. The obligations currently identified include: {{regulatory}}.',
    whyItMatters: 'Much of what the security programme does exists because a law, regulator or customer contract requires it. If nobody knows which obligations apply, the organisation can be fully compliant with its own policies and still in breach of a contract it signed last month.\n\nMost people never need to read legislation. What matters is recognising when something you are doing creates or changes an obligation — signing a contract with security terms, collecting a new kind of personal information, or entering a new market — and telling the person who keeps the register.',
    inPractice: [
      'A customer contract you are negotiating includes security requirements, audit rights or breach-notification timeframes. Send it to the legal / compliance lead before signing so the obligation is recorded and someone owns meeting it.',
      'A regulator publishes new guidance, or the organisation starts operating in a new jurisdiction. Flag it so the register and affected policies are updated rather than discovered at audit.',
      'You are asked to delete records to free up space. Check the retention requirement first; some records must be kept for a legally set period.'
    ],
    policyStatements: [
      {
        label: 'Requirements register',
        rule: 'A register of legal, statutory, regulatory and contractual requirements relevant to information security and privacy is maintained, recording each requirement, its source, the policies or controls that meet it, and its owner.',
        because: 'An obligation not written down is one nobody can show they are meeting.'
      },
      {
        label: 'Register review',
        rule: 'The register is reviewed {{cadence:legal-review}} and whenever the organisation enters a new market, begins a new type of processing, signs a contract with material security terms, or learns of a change in law or regulation.',
        because: 'Obligations change on outside timetables, and a register reviewed only on schedule misses the change that matters.'
      },
      {
        label: 'Contract review',
        rule: 'Security and privacy terms in contracts are reviewed before signature, and any commitment beyond existing controls is recorded in the register and assigned an owner.',
        because: 'A contract can quietly commit the organisation to controls it does not have, with the gap found only when the customer audits.'
      },
      {
        label: 'Records',
        rule: 'Records required by law, regulation or contract are identified, retained for the required period, and protected from loss, destruction, falsification and unauthorised access or release.',
        because: 'Records that must be kept are evidence, and evidence altered or lost when needed is worse than none.'
      },
      {
        label: 'Intellectual property',
        rule: 'Intellectual property rights are respected, including software licensing terms, and only legitimately licensed software and content are used.',
        because: 'Licence breaches are a legal exposure, and unlicensed software is a common way malware enters an organisation.'
      },
      {
        label: 'Checking compliance',
        rule: 'Compliance with the requirements in the register is checked through internal audit and reported to management review.',
        because: 'Identifying an obligation is only half the requirement; the other half is being able to show it is met.'
      },
      {
        label: 'Personal information',
        rule: 'Personal information is identified wherever the organisation holds it, and is collected, used, disclosed, retained and protected in line with the privacy laws and contractual obligations recorded in the register, including the Privacy Act 1988 (Cth) and the Australian Privacy Principles where they apply.',
        because: 'Privacy obligations sit alongside security ones in ISO/IEC 27001 (A.5.34); naming them here keeps them inside the information security management system rather than beside it.'
      }
    ],
    roles: [
      {
        role: 'Legal / compliance lead',
        responsibility: 'Maintains the requirements register, reviews contracts for security and privacy terms, and tracks changes in law and regulation.'
      },
      {
        role: 'ISMS manager',
        responsibility: 'Maps each requirement to the policies and controls that meet it, and includes compliance in internal audit and management review.'
      },
      {
        role: 'Contract owners',
        responsibility: 'Route contracts with security or privacy terms for review before signature, and notify the legal / compliance lead of changes.'
      }
    ],
    exceptions: 'Where the organisation cannot immediately meet a newly identified obligation, the gap is recorded on the risk register with a treatment plan and a date, and escalated to the executive sponsor. An obligation is never treated as optional.',
    nonCompliance: 'Signing a contract with security commitments without review, or destroying records that must be retained, is addressed through the disciplinary process where deliberate and raised as a corrective action in every case.',
    relatedDocuments: [
      'Organisational Context & Interested Parties',
      'Document & Records Control Procedure',
      'Privacy Policy',
      'Supplier Security Policy'
    ],
    reviewCadence: '{{Interval:document-review}}, and on any material change in law, regulation, jurisdiction or contractual commitment.',
    controls: ['A.5.31', 'A.5.32', 'A.5.33', 'A.3.13', 'A.3.14', 'A.5.34'],
    frameworks: ['iso27001', 'iso27701']
  },
  {
    id: 'remote-working-policy',
    /* Generated in a document set only where the scope & context answers say it applies (lib statementApplies). */
    when: { orgWorkModel: ['hybrid', 'remote'] },
    title: 'Remote Working & Mobile Device Policy',
    purpose: 'This policy sets out the security requirements for working away from the organisation’s premises and for the laptops, phones and tablets used to access organisation information, whether issued by the organisation or personally owned.',
    scope: 'Applies to all personnel working remotely, whether at home, while travelling or at another organisation’s premises, and to every endpoint device used to access organisation information, including personal devices enrolled for work use.',
    whyItMatters: 'Working away from the office means leaving behind most of the protections the office provides without anyone noticing: controlled entry, a managed network, a locked cabinet. The device and the way it is used become the whole of the security.\n\nThe requirements here are mostly about keeping the device managed and the screen private. A managed device can be located, wiped and kept patched; an unmanaged one cannot. A conversation or screen in a public place is disclosed to whoever is nearby.',
    inPractice: [
      'You want to check work email on a personal phone. Enrol it through the approved method first — that allows work data to be removed from the phone if it is lost, without touching your personal data.',
      'You are working on a train or in a café. Position your screen so it cannot be read by others, lock it whenever you step away, and avoid discussing sensitive matters where you can be overheard.',
      'Your laptop or phone is lost or stolen. Report it immediately, even if you think it will turn up; the sooner it is reported, the sooner it can be locked or wiped.'
    ],
    policyStatements: [
      {
        label: 'Managed devices',
        rule: 'Organisation information is accessed only from devices that are managed by the organisation or enrolled in its device management, meet its compliance policy, and are encrypted, patched and protected against malware.',
        because: 'A device that is not managed cannot be checked, patched or wiped, so any data on it is out of the organisation’s control.'
      },
      {
        label: 'Personal devices',
        rule: 'Personally owned devices used for work are enrolled under the organisation’s app or device protection policy, so work data stays separate from personal data and can be removed selectively.',
        because: 'Separating work data from personal data allows it to be protected and removed without intruding on the owner’s personal data.'
      },
      {
        label: 'Screen lock',
        rule: 'Devices lock automatically after a short period of inactivity and require authentication to unlock; screens are locked whenever left unattended.',
        because: 'An unlocked device left alone for a minute gives anyone nearby the user’s access.'
      },
      {
        label: 'Remote access',
        rule: 'Remote access to organisation systems uses multi-factor authentication and approved, encrypted connections.',
        because: 'Remote access is the most attacked entry point, and a password alone is not enough to protect it.'
      },
      {
        label: 'Surroundings',
        rule: 'Remote workers take reasonable care over their surroundings: preventing screens and conversations being overlooked or overheard, and not leaving devices unattended in public places or vehicles.',
        because: 'Physical exposure outside the office is as real as network exposure, and harder to detect afterwards.'
      },
      {
        label: 'Lost or stolen devices',
        rule: 'Lost or stolen devices are reported immediately so they can be locked or wiped remotely.',
        because: 'The window between loss and remote wipe is when the data is most exposed.'
      },
      {
        label: 'Working overseas',
        rule: 'Working from outside the country for extended periods requires prior approval.',
        because: 'Access from another jurisdiction can conflict with data-residency, export or privacy obligations and can trigger security alerts.'
      }
    ],
    roles: [
      {
        role: 'IT / platform owner',
        responsibility: 'Maintains device management, compliance and app protection policies, and performs remote lock and wipe when a device is reported lost.'
      },
      {
        role: 'Line managers',
        responsibility: 'Approve remote working arrangements and extended overseas work for their team.'
      },
      {
        role: 'All personnel',
        responsibility: 'Keep devices enrolled, updated and locked, work in a way that keeps information private, and report lost devices immediately.'
      }
    ],
    exceptions: 'A device that cannot meet the compliance policy (for example specialised equipment) requires a documented exception with compensating controls, approved by the ISMS manager and reviewed {{cadence:risk-review}}.',
    nonCompliance: 'Accessing organisation information from an unmanaged device, or failing to report a lost device, is addressed through the disciplinary process where deliberate.',
    relatedDocuments: [
      'Acceptable Use Policy',
      'Access Control Policy',
      'Malware & Endpoint Protection Policy',
      'Asset Management Policy'
    ],
    reviewCadence: '{{Interval:document-review}}, or when the organisation’s device platform or working arrangements change materially.',
    controls: ['A.6.7', 'A.8.1', 'A.7.9', 'A.3.22'],
    frameworks: ['iso27001', 'iso27701']
  },
  {
    id: 'information-transfer-policy',
    title: 'Information Transfer Policy',
    purpose: 'This policy sets out how organisation information is transferred securely — within the organisation and to or from external parties — by email, file sharing, messaging, removable media or physical means.',
    scope: 'Applies to all transfers of organisation information by any means, and to everyone who sends or receives it, including through Microsoft 365 email, Teams, SharePoint and OneDrive sharing.',
    whyItMatters: 'Most data leaks are not break-ins; they are information sent to the wrong person, shared with a link that works for anyone, or copied somewhere it should not be. Every one of those happens during a transfer.\n\nThe rules here make the safe route the normal route: share through the organisation’s platforms with named people rather than sending copies, and check who you are sending to before you send. Sensitive information needs a little more care, as its classification label says.',
    inPractice: [
      'You need to send a large or sensitive file to a client. Share it from SharePoint or OneDrive with the named recipient rather than attaching a copy; access can be removed later, whereas an attachment cannot be taken back.',
      'Email autocomplete suggests a recipient. Check the full address before sending anything sensitive; autocomplete is one of the most common causes of misdirected email.',
      'A partner asks you to upload files to their portal or a personal file-sharing service. Check it is approved before using it.'
    ],
    policyStatements: [
      {
        label: 'Approved channels',
        rule: 'Information is transferred using approved channels only: the organisation’s email, Microsoft 365 sharing, and other services approved under the Cloud Services Security Policy.',
        because: 'An unapproved channel is one the organisation cannot monitor, secure or recover information from.'
      },
      {
        label: 'Rules by classification',
        rule: 'Transfer requirements follow the information’s classification: information above the lowest classification is shared with named recipients only, encrypted in transit, and not sent through anonymous or organisation-wide links.',
        because: 'A link anyone can use is a disclosure to whoever it gets forwarded to.'
      },
      {
        label: 'Transfer agreements',
        rule: 'Regular or bulk transfers of information to external parties are covered by an agreement setting out the security responsibilities of each party.',
        because: 'The organisation stays accountable for information after it is sent, and an agreement is how that accountability continues.'
      },
      {
        label: 'Technical enforcement',
        rule: 'External sharing settings, data loss prevention and sensitivity labels are configured to enforce these rules where the platform allows, and exceptions are monitored.',
        because: 'Technical enforcement catches the mistakes that policy alone does not.'
      },
      {
        label: 'Physical transfer',
        rule: 'Removable media and physical transfer of information are used only where no approved electronic route exists, with encryption and tracked delivery for anything classified above the lowest level.',
        because: 'Physical media is easily lost and rarely logged, which makes it the hardest channel to account for.'
      },
      {
        label: 'Misdirected information',
        rule: 'Information sent to the wrong recipient, or shared more widely than intended, is reported as an information security incident.',
        because: 'Many misdirected transfers can be contained if reported quickly, and some are notifiable breaches.'
      }
    ],
    roles: [
      {
        role: 'IT / platform owner',
        responsibility: 'Configures sharing, data loss prevention and labelling controls to enforce this policy, and monitors external sharing.'
      },
      {
        role: 'Information owners',
        responsibility: 'Decide who may receive their information and ensure transfer agreements are in place for regular external transfers.'
      },
      {
        role: 'All personnel',
        responsibility: 'Use approved channels, check recipients, and report misdirected information immediately.'
      }
    ],
    exceptions: 'A business need to use a non-approved channel is raised with the ISMS manager, and approved only with compensating controls and a review date.',
    nonCompliance: 'Deliberately transferring information through unapproved channels, or failing to report a known misdirected transfer, is addressed through the disciplinary process.',
    relatedDocuments: [
      'Data Classification & Handling Policy',
      'Cryptography Policy',
      'Cloud Services Security Policy',
      'Incident Response Plan'
    ],
    reviewCadence: '{{Interval:document-review}}, or when sharing platforms or data loss prevention controls change materially.',
    controls: ['A.5.14', 'A.3.7', 'A.8.12'],
    frameworks: ['iso27001', 'iso27701']
  },
  {
    id: 'cloud-services-policy',
    title: 'Cloud Services Security Policy',
    purpose: 'This policy sets out how the organisation selects, approves, uses, manages and exits cloud services, so that information held in them is protected to the same standard as information held anywhere else.',
    scope: 'Applies to every cloud service used to process organisation information, including Microsoft 365 and Azure, software-as-a-service applications, and free or trial services adopted by individual teams.',
    whyItMatters: 'Signing up for a cloud service takes a minute and a credit card, and that is exactly the risk: organisation data can end up in a service nobody has assessed, with nobody able to get it back when the person who signed up leaves.\n\nThis policy does not stop teams using good tools. It asks that a new service is checked and approved before organisation data goes into it, so security, privacy and exit are considered while there is still a choice.',
    inPractice: [
      'Your team finds a useful online tool and wants to upload client data to it. Request approval first; the check covers where the data is stored, who can access it and how to get it back.',
      'A free trial asks you to sign in with your work account. Starting a trial is fine, but it still counts as a new service once organisation data goes in, so request approval before uploading any.',
      'A service you use is being replaced or cancelled. Make sure the data is exported and deleted from the old service under the exit plan, not simply abandoned.'
    ],
    policyStatements: [
      {
        label: 'Approving cloud services',
        rule: 'A cloud service is approved before organisation information is placed in it, based on an assessment of its security, data location, certifications, access controls and exit arrangements.',
        because: 'The assessment is the only point at which the organisation can still decline a service that does not meet its requirements.'
      },
      {
        label: 'Recording approved services',
        rule: 'Approved cloud services are recorded in the supplier register with an owner, the classification of the information they hold, and their review date.',
        because: 'A service nobody knows the organisation uses is one nobody is reviewing, and its data is left behind when staff leave.'
      },
      {
        label: 'Shared responsibility',
        rule: 'The division of security responsibilities between the organisation and the provider is understood and recorded, and the organisation’s share is configured and maintained — including identity, access, logging and data protection settings.',
        because: 'Most cloud breaches are caused by the customer’s own configuration, not the provider’s infrastructure.'
      },
      {
        label: 'Single sign-on and MFA',
        rule: 'Access to cloud services uses the organisation’s single sign-on and multi-factor authentication wherever the service supports it.',
        because: 'Separate accounts with separate passwords are not removed when someone leaves.'
      },
      {
        label: 'Unapproved services',
        rule: 'Use of unapproved cloud services is monitored through the tools available, and discovered services are either approved or retired.',
        because: 'Discovery is the only reliable way to find the services adopted without approval.'
      },
      {
        label: 'Exit plans',
        rule: 'Each approved service holding significant organisation information has an exit plan covering data return in a usable format and confirmed deletion.',
        because: 'The time to negotiate getting data back is before signing, not when the relationship ends.'
      },
      {
        label: 'Network security',
        rule: 'Networks and network services are secured: only intended services are reachable from the internet, management interfaces are not publicly exposed, production is separated from development and test, and the security commitments of network and connectivity providers are recorded.',
        because: 'In a cloud environment the network boundary is a configuration, and one mistaken setting can expose a whole environment.'
      }
    ],
    roles: [
      {
        role: 'ISMS manager',
        responsibility: 'Owns the cloud service approval process and reviews the register of approved services.'
      },
      {
        role: 'IT / platform owner',
        responsibility: 'Assesses services technically, integrates them with single sign-on, configures the organisation’s side of the shared responsibility, and runs discovery.'
      },
      {
        role: 'Service owners',
        responsibility: 'Request approval before adoption, keep the service’s configuration and users current, and carry out the exit plan when it is retired.'
      }
    ],
    exceptions: 'A service that cannot support single sign-on or meet another requirement may be approved with compensating controls recorded on the risk register and reviewed {{cadence:risk-review}}.',
    nonCompliance: 'Placing organisation information in an unapproved cloud service is treated as an information security incident, and addressed through the disciplinary process where deliberate.',
    relatedDocuments: [
      'Supplier Security Policy',
      'Information Transfer Policy',
      'Access Control Policy',
      'Data Classification & Handling Policy'
    ],
    reviewCadence: '{{Interval:document-review}}, and whenever a significant new cloud platform is adopted.',
    controls: ['A.5.23', 'A.8.20', 'A.8.21', 'A.8.22'],
    frameworks: ['iso27001', 'iso27701']
  },
  {
    id: 'threat-intelligence-procedure',
    title: 'Threat Intelligence Procedure',
    purpose: 'This procedure sets out how the organisation collects, analyses and acts on information about threats relevant to it, so that security decisions are made with knowledge of what attackers are actually doing rather than on assumption.',
    scope: 'Applies to threat information from all sources the organisation uses — including Checkpoint’s Threat intel view (CISA’s Known Exploited Vulnerabilities catalogue, filtered to the organisation’s technology and industry), Microsoft Defender and Entra alerts, government advisories and supplier notifications — and to everyone responsible for acting on it.',
    whyItMatters: 'Most successful attacks use weaknesses that were already public: a vulnerability with a patch available, a phishing technique already circulating, a supplier breach already announced. Threat intelligence is simply making sure the organisation hears about those in time to act.\n\nFor most people this is invisible. Where it touches your work is when you are asked to patch something urgently, to watch for a particular kind of email, or to report something unusual — those requests usually come from exactly this process, and the urgency is real.',
    inPractice: [
      'A supplier your team relies on announces an actively exploited vulnerability. It appears in Checkpoint’s Threat intel view; the IT owner assesses whether the organisation runs the affected product and, if so, patches it within the timeframe the Vulnerability & Patch Management Policy sets for exploited vulnerabilities.',
      'You receive a warning about a phishing campaign targeting your industry. Treat similar emails with extra care and report any you receive — reports from staff are one of the best sources of intelligence the organisation has.',
      'A supplier notifies the organisation of a breach. That notification is threat intelligence too: it goes to the ISMS manager so the organisation can assess its own exposure, not just file the email.'
    ],
    policyStatements: [
      {
        label: 'Sources',
        rule: 'Threat information relevant to the organisation is collected from defined sources, including Checkpoint’s Threat intel view, Microsoft security alerts and advisories, the Australian Cyber Security Centre, and supplier notifications.',
        because: 'Intelligence that depends on someone happening to read the right article arrives late or not at all; defined sources make it routine.'
      },
      {
        label: 'Keeping the profile current',
        rule: 'The organisation’s technology stack and industry are kept current in Checkpoint, so that threat information is filtered to what actually applies to it.',
        because: 'Unfiltered threat feeds produce more noise than anyone can read, and the relevant item is lost among the irrelevant ones.'
      },
      {
        label: 'Review',
        rule: 'Threat information is reviewed as it arrives, with a summary review {{cadence:threat-intel}}, and immediately when an actively exploited vulnerability affects a product the organisation uses.',
        because: 'The time between public disclosure and mass exploitation is often days, so a monthly review is too slow for the items that matter most.'
      },
      {
        label: 'Assessing exposure',
        rule: 'Each relevant item is assessed for exposure and, where the organisation is affected, results in an action with an owner and due date — patching, a configuration change, a detection rule or a staff warning.',
        because: 'Intelligence that does not change anything is reading, not a control.'
      },
      {
        label: 'Risk register',
        rule: 'Significant threats are recorded on the risk register or used to update existing risks, and threat trends are an input to management review.',
        because: 'The risk assessment is only as current as the threat picture behind it.'
      },
      {
        label: 'Staff awareness',
        rule: 'Staff are made aware of threats relevant to their roles — for example active phishing campaigns — through the organisation’s normal communication channels.',
        because: 'People are often the target, and a warned person is much harder to deceive.'
      },
      {
        label: 'Special interest groups',
        rule: 'The organisation maintains contact with relevant special interest groups and security forums, such as the ACSC Partnership Program, an industry or peer information-sharing group, and its key suppliers’ security bulletins, and records which it belongs to.',
        because: 'Early warning usually arrives through these channels first, and contact established before an incident is far more useful than contact sought during one.'
      }
    ],
    roles: [
      {
        role: 'ISMS manager',
        responsibility: 'Owns this procedure, reviews threat information as it arrives, and ensures relevant items become actions or risk updates.'
      },
      {
        role: 'IT / platform owner',
        responsibility: 'Assesses exposure to technical threats and delivers the resulting patches and configuration changes.'
      },
      {
        role: 'All personnel',
        responsibility: 'Report suspicious emails and activity, and act on threat warnings they receive.'
      }
    ],
    exceptions: 'Where an affected product cannot be patched in the required time, the exposure is recorded on the risk register with compensating controls and a date for resolution, approved by the ISMS manager.',
    nonCompliance: 'Failing to act on a known, relevant, actively exploited vulnerability is treated as an information security incident and raised as a corrective action.',
    relatedDocuments: [
      'Vulnerability & Patch Management Policy',
      'Incident Response Plan',
      'Risk Management Framework',
      'Communication Plan'
    ],
    reviewCadence: '{{Interval:document-review}}, or when the organisation’s threat sources or technology stack change materially.',
    controls: ['A.5.7', 'A.5.6'],
    frameworks: ['iso27001', 'iso27701']
  },
  {
    id: 'privacy-management-plan',
    title: 'Privacy Management Plan',
    purpose: 'This plan sets out how the organisation meets its obligations under the Privacy Act 1988 (Cth) — the 13 Australian Privacy Principles (APPs) and the Notifiable Data Breaches (NDB) scheme — including who is accountable, how requests from individuals are answered, and what happens when personal information may have been compromised.',
    scope: 'Applies to all personal information the organisation collects, holds, uses or discloses, in every system and by every employee, contractor and supplier acting for it, including information held overseas by service providers.',
    whyItMatters: 'Australians have a legal right to know how their personal information is handled, to see it and to have it corrected. When personal information is compromised in a way likely to cause serious harm, the law requires the organisation to tell them and the Office of the Australian Information Commissioner (OAIC), and to assess suspected breaches within 30 days.\n\nFor most people this plan matters in two moments: when someone asks what information the organisation holds about them, and when something goes wrong. In both cases the first step is the same — tell the privacy officer straight away.',
    inPractice: [
      'A customer emails asking for a copy of everything the organisation holds about them. Forward it to the privacy officer the same day; the 30-day clock the OAIC measures against has already started.',
      'A spreadsheet of customer details is emailed to the wrong recipient. Report it as a security incident immediately — the privacy officer decides whether it is an eligible data breach, and that assessment must be finished within 30 days.',
      'A team wants to start using a new cloud service that will hold customer information overseas. Before any data is loaded, the privacy officer confirms the contract binds the provider to handle it consistently with the APPs.'
    ],
    policyStatements: [
      {
        label: 'Privacy officer',
        rule: 'A privacy officer is appointed, with authority to handle privacy enquiries and complaints and to lead the response to suspected data breaches.',
        because: 'APP 1.2 requires practices, procedures and systems for complying with the APPs and handling complaints, and that needs a named owner.'
      },
      {
        label: 'Privacy impact assessments',
        rule: 'A privacy impact assessment is completed before any new project, system or supplier that changes how personal information is collected, used or disclosed.',
        because: 'Privacy problems are cheapest to fix before the system is built, and the assessment is the evidence that reasonable steps were taken.'
      },
      {
        label: 'Collection and notice',
        rule: 'The organisation collects only the personal information it reasonably needs, tells individuals about the collection, and uses or discloses it only for the purpose it was collected for or a purpose the APPs permit.',
        because: 'APPs 3, 5 and 6 limit collection and use, and information that is never collected cannot be misused or breached.'
      },
      {
        label: 'Access and correction requests',
        rule: 'Requests from individuals to access or correct their personal information are logged, answered within a reasonable period (the OAIC treats 30 days as the benchmark, and response times are measured against it), and refused only for a reason the APPs permit, with written reasons and information about how to complain.',
        because: 'APPs 12 and 13 give individuals these rights; the OAIC treats 30 days as the benchmark for a reasonable period.'
      },
      {
        label: 'Overseas disclosure',
        rule: 'Personal information is disclosed to an overseas recipient only after reasonable steps — usually contract terms — ensure it will be handled consistently with the APPs.',
        because: 'Under APP 8 and section 16C the organisation remains accountable for how an overseas recipient handles the information.'
      },
      {
        label: 'Security and disposal',
        rule: 'Personal information is protected by the organisation’s information security management system, and destroyed or de-identified when it is no longer needed and no law requires it to be kept.',
        because: 'APP 11 requires reasonable technical and organisational measures to protect personal information, and its secure disposal.'
      },
      {
        label: 'Suspected breaches',
        rule: 'A suspected data breach involving personal information is reported to the privacy officer immediately, contained, and assessed within 30 days to decide whether it is an eligible data breach.',
        because: 'Section 26WH of the Privacy Act requires a reasonable and expeditious assessment completed within 30 days.'
      },
      {
        label: 'Notifiable data breaches',
        rule: 'Where an eligible data breach has occurred, the OAIC and the individuals at risk of serious harm are notified as soon as practicable, with the information the Act requires and the steps individuals should take.',
        because: 'Sections 26WK and 26WL make notification mandatory, and prompt notice lets people protect themselves.'
      },
      {
        label: 'Review',
        rule: 'This plan, the privacy policy and the data breach response process are reviewed {{cadence:document-review}} and after any eligible data breach or change to privacy law.',
        because: 'The Privacy Act changed materially in 2024 and further reforms are expected; an out-of-date plan is a compliance gap.'
      }
    ],
    roles: [
      {
        role: 'Privacy officer',
        responsibility: 'Owns this plan; handles privacy enquiries, complaints and requests from individuals; leads data breach assessments and notifications.'
      },
      {
        role: 'ISMS manager',
        responsibility: 'Ensures the information security controls protecting personal information are in place, and treats suspected breaches as security incidents.'
      },
      {
        role: 'Executive management',
        responsibility: 'Approves this plan, receives reports of eligible data breaches, and ensures the privacy officer has the resources to act.'
      },
      {
        role: 'All personnel',
        responsibility: 'Handle personal information only as their role requires, and report requests from individuals and suspected breaches to the privacy officer immediately.'
      }
    ],
    exceptions: 'Any exception to this plan must be approved in writing by the privacy officer, recorded with its reason and review date, and must not breach the Privacy Act.',
    nonCompliance: 'Mishandling personal information, or failing to report a suspected breach, may lead to disciplinary action, and is recorded as an information security incident.',
    relatedDocuments: [
      'Privacy Policy',
      'Incident Response Plan',
      'International PII Transfer Policy',
      'Information Security Policy',
      'Legal, Regulatory & Contractual Requirements Policy'
    ],
    reviewCadence: '{{Interval:document-review}}, after any eligible data breach, and when privacy law changes.',
    controls: ['APP1.2', 'APP3.2', 'APP5.1', 'APP6.1', 'APP8.1', 'APP11.1', 'APP11.2', 'APP12.1', 'APP12.4', 'APP12.9', 'APP13.1', 'APP13.3', 'APP13.5', 'NDB.26WH', 'NDB.26WK', 'NDB.26WL'],
    frameworks: ['privacyact', 'iso27701']
  },
  {
    id: 'isms-scope',
    title: 'ISMS Scope Document',
    purpose: 'This document defines the scope and boundaries of the organisation’s information security management system (ISMS): the legal entity, products and services, business functions, people, locations and technology it covers, the interfaces with other organisations, and anything deliberately excluded. It records how the issues (Clause 4.1) and interested parties’ requirements (Clause 4.2) shaped that scope, and satisfies the ISO/IEC 27001 Clause 4.3 requirement to determine and document it.',
    scope: 'This document describes the ISMS itself: what it does and does not cover — the business units, locations and services in scope, and anything deliberately excluded.',
    /* 1.230.0: the key facts, shown in a box before section 1. */
    atAGlance: [
      { label: 'Scope statement', value: '{{scopeStatement}}' },
      { label: 'Organisation', value: '{{legalName}}' },
      { label: 'Products and services', value: '{{services}}' },
      { label: 'Locations', value: '{{locations}}' }
    ],
    policyStatements: [
      {
        label: 'Scope statement',
        rule: 'Scope statement: {{scopeStatement}}',
        because: 'A one-sentence statement is what appears on a certificate and in customer assurance, so it must name the legal entity and agree with the detailed scope below.'
      },
      {
        label: 'Legal entity and services',
        rule: 'The ISMS is that of {{legalName}}. It covers the following products and services: {{services}}.',
        because: 'The certificate is issued to a legal entity for what it delivers, so both are stated exactly.'
      },
      {
        label: 'Business units and functions in scope',
        rule: 'Business units and functions in scope: {{businessUnits}}.',
        because: 'A scope stated only in general terms cannot be audited, and cannot tell anyone whether a given team is inside it.'
      },
      {
        label: 'People in scope',
        rule: 'People in scope: {{people}}',
        because: 'Contractors are where scopes most often go wrong: they are either personnel working under the organisation’s controls or suppliers overseen through agreements, and the auditor will ask which.'
      },
      {
        label: 'Locations in scope',
        rule: 'Locations in scope: {{locations}}. Remote working environments are in scope for the controls the organisation applies to them, though the premises themselves are not under its control.',
        because: 'Where work happens decides which physical and remote-working controls apply.'
      },
      {
        label: 'Technology in scope',
        rule: 'Technology in scope: {{technology}} Each system is recorded in the asset register with an owner and a classification.',
        because: 'The systems that hold the organisation’s and its customers’ information are what the controls protect; a scope that does not name them cannot show they are covered.'
      },
      {
        requiresFw: 'iso27701',
        label: 'Privacy information management (ISO/IEC 27701)',
        rule: 'Privacy information management (ISO/IEC 27701): the management system also covers the processing of personal information within this scope. For that processing the organisation acts {{register:piiRole}}. The role for each processing activity is recorded in the record of processing activities.',
        because: 'ISO/IEC 27701 Clause 4.3 requires the scope to include the processing of personal information and state the organisation\u2019s role, because a PII controller and a PII processor carry different obligations.'
      },
      {
        requiresFw: 'iso27701',
        label: 'People the information is about',
        rule: 'The people the personal information is about (PII principals) are interested parties, and the privacy obligations owed to them under law, regulation and contracts are recorded with the other interested parties\u2019 requirements.',
        because: 'A privacy management system exists to protect those people, so their requirements have to shape the scope (ISO/IEC 27701 Clause 4.2).'
      },
      {
        requiresFw: 'iso27701',
        label: 'Statements of Applicability',
        rule: 'Two Statements of Applicability apply within this scope: ISO/IEC 27001 Annex A for information security, and ISO/IEC 27701 Annex A for the privacy controls that match the organisation\u2019s PII role. The two are kept consistent.',
        because: 'The certification body audits each standard against its own Statement of Applicability; a control excluded in one and relied on in the other is a finding.'
      },
      {
        label: 'Issues considered',
        rule: 'In determining this scope, the external and internal issues identified under Clause 4.1 were considered (Clause 4.3 a). External issues: {{externalIssues}} Internal issues: {{internalIssues}}',
        because: 'The scope has to follow from the organisation’s situation, not from which systems are easiest to assess.'
      },
      {
        label: 'Interested parties considered',
        rule: 'The requirements of interested parties identified under Clause 4.2 were considered (Clause 4.3 b). The interested parties are {{interestedParties}}. Their requirements: {{partyRequirements}} The obligations include {{regulatory}}.',
        because: 'A scope drawn without reference to who depends on the organisation tends to exclude precisely what they care about.'
      },
      {
        label: 'Climate change',
        rule: '{{climate}}',
        because: 'Since ISO/IEC 27001:2022 Amendment 1 (2024), the organisation must determine whether climate change is a relevant issue and consider whether interested parties have climate-related requirements.'
      },
      {
        label: 'Interfaces and dependencies',
        rule: 'The interfaces and dependencies between activities performed by the organisation and those performed by other organisations (Clause 4.3 c) are: {{interfaces}} The boundary of the ISMS is drawn at these points: the organisation is responsible for its side of each, and oversees the other through the Supplier Security Policy and the supplier register.',
        because: 'Accountability for outsourced processing stays with the organisation, so these interfaces are where the ISMS boundary is tested.'
      },
      {
        label: 'Excluded from the scope',
        rule: 'Excluded from the scope: {{exclusions}}. Any exclusion is stated explicitly with a justification, and no exclusion leaves a real information risk unmanaged.',
        because: 'An unstated exclusion is indistinguishable from an oversight, and an unjustified one is a finding.'
      },
      {
        label: 'Annex A controls not applicable',
        rule: 'Annex A controls determined not applicable in the Statement of Applicability (Clause 6.1.3 d): {{register:exclusions}}',
        because: 'The Statement of Applicability is where exclusions are justified; stating them here keeps the scope and the SoA telling the same story.'
      },
      {
        label: 'Operating the ISMS',
        rule: 'The organisation establishes, implements, maintains and continually improves the ISMS within this scope, including the processes needed and their interactions (Clause 4.4).',
        because: 'The scope is only meaningful if the management system is actually operated across all of it.'
      },
      {
        label: 'Approval and control',
        rule: 'This scope is documented, approved by management, and maintained as controlled documented information available to those who need it.',
        because: 'Clause 4.3 requires the scope to be available as documented information; an approved scope nobody can find does not satisfy it.'
      },
      {
        label: 'Reviewing the scope',
        rule: 'The scope is reviewed as an input to each management review, and whenever the organisation’s structure, products, locations, people, technology, contractors or key suppliers change materially.',
        because: 'Organisations change faster than their documentation, and a scope describing last year\'s business quietly excludes this year\'s systems.'
      }
    ],
    roles: [
      {
        role: 'Executive sponsor',
        responsibility: 'Approves the scope and any change to it, and confirms the resources needed to operate the management system within it.'
      },
      {
        role: 'ISMS manager',
        responsibility: 'Maintains this document, reviews the scope at each management review and after any material business change, and ensures interfaces and dependencies stay accurate.'
      },
      {
        role: 'System and process owners',
        responsibility: 'Notify the ISMS manager when a system, location, service or supplier relationship inside the scope changes materially.'
      }
    ],
    exceptions: 'Exclusions from scope are stated explicitly in this document with their justification, rather than left implicit. An exclusion that cannot be justified on a defensible basis is not an exclusion; it is a gap, and it belongs on the risk register instead.',
    nonCompliance: 'Operating a system or process that should be within scope outside the management system is a management-system nonconformity, raised as a corrective action under Clause 10.2.',
    relatedDocuments: [
      'Information Security Policy',
      'Risk Management Framework',
      'Statement of Applicability',
      'Information Security Objectives & Metrics'
    ],
    reviewCadence: '{{Interval:document-review}}, or on any material change to the organisation’s structure, locations, services or risk profile.',
    controls: [],
    frameworks: ['iso27001', 'iso27701']
  },
  {
    id: 'risk-management-framework',
    title: 'Risk Management Framework',
    purpose: 'This document defines how the organisation manages information security risk, so that risk is identified, analysed, evaluated and treated consistently and repeatably, and two people assessing the same risk reach comparable results. It follows ISO 31000:2018 (its principles, framework and process), applied to information security as ISO/IEC 27005:2022 describes, and satisfies the ISO/IEC 27001 Clause 6.1.2 (risk assessment), 6.1.3 (risk treatment), 8.2 and 8.3 requirements.',
    scope: 'Applies to all information security risks to assets within the ISMS scope, and to everyone who identifies, owns or treats those risks. The organisation’s live risk register, action register and Risk Treatment Plan are maintained in this console.',
    policyStatements: [
      {
        label: 'ISO 31000 principles',
        rule: 'Risk management follows the principles of ISO 31000: it is integrated into all organisational activities; structured and comprehensive; customised to the organisation; inclusive of the people affected; dynamic as the organisation and its threats change; based on the best available information; mindful of human and cultural factors; and continually improved.',
        because: 'The principles are what make the process worth running; an assessment done once, alone and from assumptions satisfies none of them.'
      },
      {
        label: 'Leadership commitment',
        rule: 'Top management leads and commits to risk management (ISO 31000 framework): it approves this framework and the risk appetite, assigns the authority and accountability for managing risk, provides the resources needed, and reviews risk at management review.',
        because: 'Clause 5.1 of ISO/IEC 27001 and clause 5.2 of ISO 31000 both start with leadership: risks are decided by the people accountable for the business, not only by the security function.'
      },
      {
        label: 'Integration',
        rule: 'Risk management is integrated into how the organisation works: planning and objectives, change management, product and project delivery, procurement and supplier onboarding, and the introduction of new systems or AI services all include a risk assessment before commitment.',
        because: 'Risk found after a decision is made is risk the organisation has already accepted without meaning to.'
      },
      {
        label: 'The risk process',
        rule: 'Risk is managed through the ISO 31000 process: communication and consultation; establishing the scope, context and criteria; risk assessment (identification, analysis and evaluation); risk treatment; monitoring and review; and recording and reporting. The process is integrated into how the organisation plans, changes and operates, not run as a separate exercise.',
        because: 'A defined process is what makes results comparable across people and over time (ISO/IEC 27001 Clause 6.1.2 b).'
      },
      {
        label: 'Scope, context and criteria',
        rule: 'The scope, context and criteria are established before risks are assessed. The context is the organisation’s external and internal issues and interested parties’ requirements, recorded in the Organisational Context & Interested Parties document; the criteria are the consequence and likelihood scales, the risk level matrix, the risk appetite and the response required at each level, set out in the tables below.',
        because: 'Criteria set after the risks are known tend to be fitted to the answer; ISO/IEC 27001 Clause 6.1.2 a) requires them first.'
      },
      {
        label: 'Risk criteria',
        rule: 'Risk criteria are defined before risks are assessed. Likelihood is rated 1–5 (1 Rare, 2 Unlikely, 3 Possible, 4 Likely, 5 Almost certain) and consequence 1–5 (1 Negligible, 2 Minor, 3 Moderate, 4 Major, 5 Severe). Their product gives the risk level: 1–4 Low, 5–9 Medium, 10–14 High, 15–25 Critical. Where a scenario has consequences in more than one area, the most severe applies.',
        because: 'A shared scale is what lets a risk raised by engineering be compared with one raised by finance.'
      },
      {
        label: 'Risk acceptance',
        rule: 'Risk acceptance criteria follow the organisation’s risk appetite, set in this console. A risk whose residual level is within appetite may be retained by its risk owner. A risk above appetite must be treated further, or its retention accepted and recorded by the executive sponsor with a named accepter, a date and a review point. An acceptance is revisited at the next review of that risk, and lapses earlier if the risk level changes.',
        because: 'ISO/IEC 27001 Clause 6.1.2 a) 1) requires acceptance criteria, and an acceptance with no end date is a decision nobody revisits.'
      },
      {
        label: 'When risks are assessed',
        rule: 'Risk assessments are carried out at planned intervals (every open risk is reviewed {{cadence:risk-review}}) and whenever there is a significant change: a new system, supplier, AI service, product feature, process or site; a security incident; an audit finding; or a change in the threat landscape or in legal requirements.',
        because: 'ISO/IEC 27001 Clause 8.2 requires assessment at planned intervals and on significant change.'
      },
      {
        label: 'Identifying risks',
        rule: 'Risks are identified using both approaches ISO/IEC 27005 describes. Asset-based: the assets in the asset register, the threats to them and the vulnerabilities those threats could exploit. Event-based: the risk sources and events that could affect the organisation, and their consequences. Each risk is recorded as a scenario (the assets affected, the threat or risk source, the vulnerability, and the consequence for the confidentiality, integrity or availability of information).',
        because: 'A scenario is what can be analysed and treated; a heading such as "cyber attack" cannot.'
      },
      {
        label: 'Sources of information',
        rule: 'Risks are identified from the best available information: posture scan findings, security incidents and near misses, internal and external audit findings, supplier and third-party assessments, threat intelligence, changes to legal and contractual obligations, new products and systems, self-assessments, and reports from staff.',
        because: 'Each source sees risks the others miss; relying on one produces a register that reflects where the organisation looked, not where the risk is.'
      },
      {
        label: 'Opportunities',
        rule: 'Opportunities are identified and recorded alongside risks: uncertainty that could benefit the organisation or its information security, rated by likelihood and benefit, with a named owner and a response (pursue, share, retain or decline). They are reviewed with the risks and kept separate from risk levels and the risk appetite.',
        because: 'ISO 31000 defines risk as the effect of uncertainty on objectives, positive or negative, and ISO/IEC 27001 Clause 6.1.1 asks for both.'
      },
      {
        label: 'Risk owners',
        rule: 'Every risk has a named risk owner, accountable for the treatment decision and for the residual risk that remains after it.',
        because: 'ISO/IEC 27001 Clause 6.1.2 c) 2) requires risk owners; a risk owned by a team is owned by nobody.'
      },
      {
        label: 'Analysing risks',
        rule: 'Risks are analysed by assessing the realistic likelihood of the scenario and the consequences if it happens, taking account of the controls already in place and how well they work, the people and culture involved, and the uncertainty in the information used. They are then evaluated against the acceptance criteria and prioritised for treatment by risk level.',
        because: 'Analysis that ignores existing controls overstates risk; analysis that assumes they work understates it.'
      },
      {
        label: 'Treatment options',
        rule: 'Each risk above the acceptance criteria receives one of the ISO/IEC 27005 treatment options, recorded in the register as: Treat (risk modification: reduce likelihood or consequence with controls), Terminate (risk avoidance: stop or change the activity that gives rise to it), Transfer (risk sharing: share it with a third party, for example through insurance or an outsourced provider) or Tolerate (risk retention: accept it, within the acceptance criteria above).',
        because: 'Naming the option makes the decision explicit and auditable.'
      },
      {
        label: 'Comparing with Annex A',
        rule: 'The controls needed to implement each treatment are determined and compared with ISO/IEC 27001 Annex A, so no necessary control is omitted. Treatment decisions, controls, actions and owners are recorded in the Risk Treatment Plan, and every Annex A control is recorded in the Statement of Applicability with a justification for its inclusion or exclusion and whether it is implemented.',
        because: 'ISO/IEC 27001 Clause 6.1.3 b) to d) require the comparison with Annex A and the Statement of Applicability.'
      },
      {
        label: 'Treatment actions',
        rule: 'Each treatment action records what will be done, who is responsible, the due date and the risk it treats. Its effect is judged by re-rating the risk once the action is done. Where a treatment has a long lead time, interim measures are put in place and recorded until it is complete.',
        because: 'ISO 31000 clause 6.5.3 sets out what a treatment plan contains; a plan without owners and dates is an intention.'
      },
      {
        label: 'Approval and residual risk',
        rule: 'Risk owners approve the treatment plan for their risks. Once treatment is in place, the residual risk is re-assessed (likelihood and consequence with the treatment working) and the risk owner records their acceptance of it.',
        because: 'ISO/IEC 27001 Clause 6.1.3 f) requires risk owners to approve the plan and accept the residual risk.'
      },
      {
        label: 'Monitoring and review',
        rule: 'Risks, their treatment and the effectiveness of controls are monitored and reviewed: residual risk {{cadence:risk-review}} and after any material change, treatment actions until closed and verified, and the register in full at each management review, considering the issues of the past year, changes in the business and in regulation, and how well the method worked.',
        because: 'Risks change, cease and emerge; a register reviewed only when an auditor is due describes the past.'
      },
      {
        label: 'Consultation',
        rule: 'Risk owners and the people who know the processes and systems concerned are consulted when risks are assessed and treatment is chosen, and risk status is reported to top management through the management review and the risk register reports.',
        because: 'Consultation brings the knowledge the assessment needs; reporting gives the decisions to the people accountable for them.'
      },
      {
        label: 'Risk records',
        rule: 'Risk records are kept in the risk register and action register in this console. Each risk records at least: the scenario and the information and assets affected; which of confidentiality, integrity and availability it threatens; the owner; the likelihood, consequence and level before treatment; the existing controls; the treatment option, actions and linked Annex A controls; the residual likelihood, consequence and level; the acceptance with its date; and the date of the last review.',
        because: 'ISO/IEC 27001 Clauses 6.1.2 e), 8.2 and 8.3 require the assessment and treatment results to be retained as documented information.'
      },
      {
        label: 'Improving the framework',
        rule: 'The framework itself is evaluated and improved (ISO 31000 clauses 5.6 and 5.7): at each management review its performance is measured by risks reviewed on time, treatment actions overdue, residual risks above appetite, and incidents that arose from risks nobody had recorded; the scales, appetite and method are adjusted when they no longer fit.',
        because: 'A method that is never measured cannot be shown to work, and ISO/IEC 27001 Clause 10.1 requires continual improvement.'
      },
      {
        label: 'Planning the ISMS',
        rule: 'When planning the ISMS, the organisation considers the issues in Clause 4.1 and the requirements in Clause 4.2 and determines the risks and opportunities that need to be addressed, so that the ISMS achieves its intended outcomes, undesired effects are prevented or reduced, and it continually improves. The actions to address them are planned, integrated into the ISMS processes (the risk treatment plan, objectives, policies and actions), and evaluated for effectiveness at management review (Clause 6.1.1).',
        because: 'Clause 6.1.1 is the planning step that ties context to action; the risk and opportunity registers are where it is carried out.'
      },
      {
        requiresFw: 'iso27701',
        label: 'Risks to individuals',
        rule: 'The assessment of risks to personal information considers the risk to the people the information is about, such as losing control of it, being harmed by its misuse, or being identified when they should not be, as well as the risk to the organisation, using the same likelihood and consequence scales.',
        because: 'A breach of personal information harms the individual first, so a risk rated only on its effect on the organisation understates it.'
      },
      {
        requiresFw: 'iso27701',
        label: 'Privacy controls',
        rule: 'Controls for privacy risks are chosen from ISO/IEC 27701 Annex A as well as ISO/IEC 27001 Annex A, and the reason each is included or left out is recorded in the Statement of Applicability for the organisation’s PII role.',
        because: 'The privacy controls that apply depend on whether the organisation decides how personal information is used or only processes it for someone else.'
      }
    ],
    tables: [
      {
        title: 'Consequence criteria',
        intro: 'The consequence of a risk scenario is rated on the most severe of these areas.',
        head: ['Level', 'Financial', 'Legal and regulatory', 'Reputation', 'Customers and service', 'Information', 'People'],
        rows: [
          ['1 Negligible', 'Absorbed within normal budgets', 'No breach of law or contract', 'Internal only', 'No noticeable effect', 'No information exposed or corrupted', 'No harm'],
          ['2 Minor', 'Small unplanned cost', 'Minor breach, not reportable', 'Limited external awareness, no media', 'Brief degradation of a service', 'Internal information exposed within the organisation', 'Minor injury or distress'],
          ['3 Moderate', 'Noticeable cost needing reallocation', 'Reportable breach, no penalty', 'Short-term negative coverage', 'Outage of a service for some customers', 'Confidential or personal information of a few people exposed', 'Injury needing treatment; wellbeing affected'],
          ['4 Major', 'Material to annual results', 'Notifiable data breach, or penalty or regulatory action', 'Sustained coverage; customers question trust', 'Prolonged outage of key services, or loss of a major customer', 'Sensitive or customer information exposed at scale', 'Serious injury or harm'],
          ['5 Severe', 'Threatens the organisation’s viability', 'Loss of licence, major penalties or prosecution', 'Lasting damage to trust in the organisation', 'Services cannot be delivered; widespread customer loss', 'Large-scale breach or loss of critical information', 'Death or permanent disability']
        ],
        note: 'Financial thresholds: {{riskFinancial}}'
      },
      {
        title: 'Likelihood criteria',
        intro: 'Likelihood is the realistic chance the scenario happens, taking account of the controls in place.',
        head: ['Level', 'Description', 'Indicative frequency'],
        rows: [
          ['1 Rare', 'May occur only in exceptional circumstances', 'Less than once in 5 years'],
          ['2 Unlikely', 'Could occur but is not expected', 'Once in 3 to 5 years'],
          ['3 Possible', 'Might occur; has happened in similar organisations', 'Once in 1 to 3 years'],
          ['4 Likely', 'Will probably occur in most circumstances', 'About once a year'],
          ['5 Almost certain', 'Expected to occur, or already occurring', 'Several times a year']
        ]
      },
      {
        title: 'Risk level matrix',
        intro: 'Risk level is likelihood multiplied by consequence: 1–4 Low, 5–9 Medium, 10–14 High, 15–25 Critical.',
        head: ['Consequence \u2193 / Likelihood \u2192', '1 Rare', '2 Unlikely', '3 Possible', '4 Likely', '5 Almost certain'],
        rows: [
          ['5 Severe', 'Medium 5', 'High 10', 'Critical 15', 'Critical 20', 'Critical 25'],
          ['4 Major', 'Low 4', 'Medium 8', 'High 12', 'Critical 16', 'Critical 20'],
          ['3 Moderate', 'Low 3', 'Medium 6', 'Medium 9', 'High 12', 'Critical 15'],
          ['2 Minor', 'Low 2', 'Low 4', 'Medium 6', 'Medium 8', 'High 10'],
          ['1 Negligible', 'Low 1', 'Low 2', 'Low 3', 'Low 4', 'Medium 5']
        ]
      },
      {
        title: 'Response at each risk level',
        intro: 'What each level requires. Levels above the risk appetite set in this console must be treated, or their retention accepted by the executive sponsor. Treatment actions are due within the remediation windows the organisation has set for each priority, which are the same windows the Actions register applies.',
        head: ['Level', 'Response', 'Reported to', 'Treatment actions due', 'Retention accepted by'],
        rows: [
          ['Critical', 'Not acceptable. Highest priority; interim measures immediately', 'Executive sponsor, as soon as it is identified', '{{Within:remediation-critical}} of being raised', 'Executive sponsor only, and revisited at the next review of that risk'],
          ['High', 'Not acceptable without treatment. Priority action', 'Executive sponsor', '{{Within:remediation-high}} of being raised', 'Executive sponsor'],
          ['Medium', 'Tolerable where further reduction is not reasonably practicable; treat where the benefit justifies it', 'ISMS manager; management review', 'Where treated, {{within:remediation-medium}} of being raised', 'Risk owner, if within appetite; otherwise the executive sponsor'],
          ['Low', 'Acceptable. Monitor to confirm it stays low', 'Risk register reports', 'Where treated, {{within:remediation-low}} of being raised', 'Risk owner']
        ]
      }
    ],
    roles: [
      {
        role: 'Executive sponsor',
        responsibility: 'Approves this framework and the risk appetite, provides the resources to manage risk, and formally accepts residual risks that exceed the appetite.'
      },
      {
        role: 'ISMS manager',
        responsibility: 'Owns this framework and the risk register, facilitates assessment, measures how well the framework works, and reports risk status to management review.'
      },
      {
        role: 'Risk owners',
        responsibility: 'Named for each risk; accountable for its assessment remaining current, for approving and delivering its treatment, and for accepting its residual risk.'
      },
      {
        role: 'All personnel',
        responsibility: 'Raise risks they become aware of, rather than assuming they are already known.'
      }
    ],
    exceptions: 'Retention of a risk above the risk appetite is the only exception, and it follows the acceptance rules above: a named accepter, a date and a review point. It is revisited at the next review of that risk, and lapses if the risk level changes.',
    nonCompliance: 'Operating a new system, supplier or process without the risk assessment this framework requires, or leaving a risk above appetite untreated and unaccepted, is a management-system nonconformity, raised as a corrective action under Clause 10.2.',
    relatedDocuments: [
      'ISMS Scope Document',
      'Organisational Context & Interested Parties',
      'Statement of Applicability',
      'Information Security Objectives & Metrics',
      'Management Review Procedure',
      'Nonconformity & Corrective Action Procedure'
    ],
    reviewCadence: '{{Interval:document-review}} as part of management review, and whenever the risk appetite, scales or method change or the organisation changes materially.',
    controls: [],
    frameworks: ['iso27001', 'iso27701']
  },

  {
    id: 'infosec-objectives-metrics',
    title: 'Information Security Objectives & Metrics',
    purpose: 'This document sets the measurable information security objectives the organisation is working towards, and the metrics it uses to monitor, measure and evaluate how well the ISMS is performing. It satisfies the ISO/IEC 27001 Clause 6.2 (objectives) and Clause 9.1 (monitoring, measurement, analysis and evaluation) requirements.',
    scope: 'Applies to the information security management system and the objectives set for it. Many of the metrics below are computed live by this console; the specific objectives and targets must be set by the organisation.',
    policyStatements: [
      {
        label: 'Setting objectives',
        rule: 'Information security objectives are set at relevant functions and levels, are measurable, are consistent with the information security policy, are aligned to the organisation’s highest-priority risks, and are kept as documented information in this document and the objectives register.',
        because: 'An objective that is not measurable cannot be shown to have been met, and Clause 6.2 requires objectives at relevant functions and levels, available as documented information.'
      },
      {
        label: 'What each objective records',
        rule: 'Each objective records what will be achieved, what resource it needs, who is responsible, when it is due, and how the result will be evaluated.',
        because: 'These five are exactly what Clause 6.2 enumerates, and an objective missing the resource or the owner is an aspiration.'
      },
      {
        label: 'Tied to confidentiality, integrity, availability',
        rule: 'Each objective records which of confidentiality, integrity and availability it protects, and the coverage of the three is reviewed whenever the objectives are reviewed, so none is left without an objective.',
        because: 'Those three are what the ISMS exists to protect, so an objective that protects none of them is not an information security objective.'
      },
      {
        label: 'Metrics',
        rule: 'Performance is measured using defined metrics — for example: percentage of accounts with multi-factor authentication enabled; mean time to remediate critical vulnerabilities; overdue high-risk remediation actions; phishing-simulation failure rate; percentage of staff completing security training on time; and the number of corrective actions open past their due date.',
        because: 'Metrics chosen after the results are known are chosen to flatter; defining them in advance is what makes them evidence.'
      },
      {
        label: 'Producing metrics',
        rule: 'Metrics are produced on a defined cadence — this console computes many of them live, including the posture score, framework readiness percentage, drift alerts and overdue actions — and are reviewed by the person accountable for the ISMS.',
        because: 'A metric produced but never read tells nobody anything, and Clause 9.1 asks for evaluation rather than collection.'
      },
      {
        label: 'Comparing results',
        rule: 'Results are compared against the objectives and their thresholds; where a metric shows the ISMS underperforming, a corrective action is raised and tracked to closure.',
        because: 'Measurement without a consequence is reporting, not management, and an unmet threshold with no action is a documented decision to do nothing.'
      },
      {
        label: 'Management review',
        rule: 'Objectives and metrics are a standing input to the management review, and are revised when an objective is met, ceases to be relevant, or the organisation’s risk profile changes.',
        because: 'Objectives that outlive their relevance crowd out the ones that matter and make the whole set easy to ignore.'
      },
      {
        label: 'Inputs to objectives',
        rule: 'Objectives take into account the applicable information security requirements and the results of risk assessment and treatment, are monitored against their measures, and are communicated to the people responsible for achieving them and to top management.',
        because: 'Clause 6.2 c), d) and e) require objectives to reflect requirements and risk, to be monitored, and to be communicated.'
      },
      {
        label: 'Monitoring and measurement',
        rule: 'For each metric, the organisation determines what is monitored and measured, the method (so results are valid, comparable and reproducible), when it is measured, who measures it, and when and by whom the results are analysed and evaluated. The evaluation covers both the performance and the effectiveness of the ISMS.',
        because: 'Clause 9.1 a) to f) set out exactly these determinations, and require methods that give comparable results over time.'
      },
      {
        requiresFw: 'iso27701',
        label: 'Privacy objectives',
        rule: 'Privacy objectives are set in the same way, for the processing of personal information within the scope, and are recorded in the objectives register alongside the information security objectives.',
        because: 'ISO/IEC 27701:2025 Clause 6.2 requires privacy objectives that meet the same tests: measurable, owned, dated, resourced and monitored.'
      }
    ],
    roles: [
      {
        role: 'Executive sponsor',
        responsibility: 'Approves the objectives and the resources to pursue them, and reviews performance against them at management review.'
      },
      {
        role: 'ISMS manager',
        responsibility: 'Maintains this document, collects the measurements, and reports trends rather than single points.'
      },
      {
        role: 'Objective owners',
        responsibility: 'Named for each objective; accountable for the plan to achieve it and for the accuracy of its measurement.'
      }
    ],
    exceptions: 'An objective that turns out to be unachievable or no longer relevant is formally revised or retired at management review, with the reason recorded. It is not quietly dropped, and it is not left standing as an unmet target nobody intends to pursue.',
    nonCompliance: 'Reporting a measurement known to be inaccurate, or an objective going unmeasured for a full review cycle, is a management-system nonconformity raised as a corrective action.',
    relatedDocuments: [
      'Information Security Policy',
      'Risk Management Framework',
      'ISMS Scope Document'
    ],
    reviewCadence: '{{Interval:document-review}}, and at each management review, or when an objective is met or superseded.',
    controls: [],
    frameworks: ['iso27001', 'iso27701']
  },
  {
    /* Unlike every other template here, this one's `roles` field below
       is never actually rendered as-is — effectivePolicyContent() in
       app.js special-cases this id and replaces it with a table
       freshly assembled from every OTHER template's own "Who is
       responsible" roles, deduplicated by role name. That is the
       entire point of the document: Clause 5.3 asks who holds
       authority across the whole ISMS, and every policy already
       answers that for its own slice — nobody had put the answers in
       one place. See aggregateRolesAndResponsibilities() in app.js.
       The roles array below is real content in its own right (who is
       accountable for THIS register, not for the ISMS at large) — it
       is just never what actually renders. */
    id: 'roles-responsibilities',
    title: 'Roles & Responsibilities',
    purpose: 'This document consolidates who is accountable for what across the information security management system into a single register. It is assembled automatically from the "Who is responsible" table of every generated policy, procedure and plan, so it reflects the current state of the policy set rather than a point-in-time write-up done once and left to go stale. It satisfies the ISO/IEC 27001 Clause 5.3 requirement that roles relevant to information security are assigned and communicated.',
    scope: 'Every role named as responsible for something in any of this organisation’s generated policies, procedures and plans. A role appearing in more than one document is listed once here, with its responsibilities from each source combined.',
    policyStatements: [
      {
        label: 'How this register is built',
        rule: 'This register is regenerated from the current roles table of every other policy, procedure and plan, rather than authored and maintained as its own separate document.',
        because: 'A hand-maintained copy of information every other document already states drifts from those documents the first time one of them changes and this one does not.'
      },
      {
        label: 'Roles in several documents',
        rule: 'A role named as responsible for something in more than one source document appears here once, with its responsibilities from each source combined and each source named.',
        because: 'The same title doing different things in different documents is exactly what Clause 5.3 asks an organisation to be able to show, not hide behind one line per document.'
      },
      {
        label: 'ISMS conformance and reporting',
        rule: 'The responsibility and authority for ensuring the ISMS conforms to ISO/IEC 27001, and for reporting on its performance to top management, are assigned to the ISMS manager, as recorded below.',
        because: 'Clause 5.3 a) and b) name these two responsibilities specifically; an auditor asks who holds them.'
      },
      {
        label: 'Communicating roles',
        rule: 'Roles and responsibilities are communicated within the organisation: this register is published with the policy set, and people are told of the roles they hold when they are assigned.',
        because: 'Clause 5.3 requires responsibilities to be assigned and communicated; a role nobody knows they hold is not assigned.'
      },
      {
        requiresFw: 'iso27701',
        label: 'Privacy roles',
        rule: 'Roles and authority for privacy are assigned: who owns the record of processing, who handles requests and complaints from individuals, who decides whether a privacy impact assessment is needed, and who deals with regulators and customers on privacy matters.',
        because: 'A privacy duty with no named owner is the one that is missed when it matters.'
      }
    ],
    roles: [
      {
        role: 'ISMS manager',
        responsibility: 'Regenerates this register whenever a source policy\'s roles table changes, so it stays current, and raises it at management review if a role or responsibility looks wrong or missing.'
      },
      {
        role: 'Document owners',
        responsibility: 'Keep their own policy\'s "Who is responsible" table accurate — the source this register is built from, not something they maintain here directly.'
      }
    ],
    exceptions: 'None — this register has no content of its own to except from; any exception belongs to the source policy the responsibility is drawn from.',
    nonCompliance: 'A source policy\'s roles table left inaccurate after a role changes is a Clause 5.3 gap in that policy, surfaced here as soon as this register is next regenerated.',
    relatedDocuments: [
      'Information Security Policy',
      'ISMS Scope Document'
    ],
    reviewCadence: 'Regenerate whenever a policy\'s roles table changes, so this register never drifts from the documents it is drawn from — at minimum, at each management review.',
    controls: ['A.5.2', 'A.3.4'],
    frameworks: ['iso27001', 'iso27701', 'soc2', 'iso42001']
  },
  {
    id: 'context-interested-parties',
    title: 'Organisational Context & Interested Parties',
    purpose: 'This document records the internal and external issues that affect the organisation’s ability to achieve the intended outcomes of its information security management system, the interested parties relevant to it, and what those parties require. It satisfies the ISO/IEC 27001 Clause 4.1 (context) and Clause 4.2 (interested parties) requirements, and is the input the ISMS Scope Document draws its boundaries from.',
    scope: 'Applies to the information security management system as a whole. It describes the situation of the organisation as it delivers {{services}}, and is revisited whenever that situation changes.',
    policyStatements: [
      {
        label: 'External issues',
        rule: 'External issues relevant to information security are identified and recorded. Those currently identified are: {{externalIssues}}',
        because: 'Clause 4.1 asks what outside the organisation shapes its security outcomes; an ISMS designed without that view protects against the wrong things.'
      },
      {
        label: 'Internal issues',
        rule: 'Internal issues relevant to information security are identified and recorded. Those currently identified are: {{internalIssues}}',
        because: 'An organisation’s own constraints decide what controls it can realistically operate, which is as important to the design as the threats it faces.'
      },
      {
        label: 'Interested parties',
        rule: 'The interested parties relevant to the ISMS are identified. They include: {{interestedParties}}.',
        because: 'Security obligations come from people and bodies outside the security function, and a party nobody has named is a requirement nobody is tracking.'
      },
      {
        label: 'Their requirements',
        rule: 'The relevant requirements of each interested party are recorded. {{partyRequirements}}',
        because: 'Clause 4.2 asks not just who the interested parties are but what they require of the organisation.'
      },
      {
        label: 'Legal, regulatory and contractual',
        rule: 'Legal, regulatory and contractual obligations are recorded among those requirements. These include: {{regulatory}}. The Legal, Regulatory & Contractual Requirements Policy governs how these obligations are kept current.',
        because: 'Clause 4.2 asks not just who the interested parties are but which of their requirements the ISMS will address — the list of obligations is what the controls are ultimately accountable to.'
      },
      {
        label: 'How requirements are addressed',
        rule: 'For each requirement, the organisation records which of them will be addressed through the ISMS, and where (a policy, a control, a contract clause or an objective).',
        because: 'The 2022 edition added this explicitly: a requirement identified but not traced to anything that meets it is a known gap.'
      },
      {
        label: 'Climate change',
        rule: '{{climate}}',
        because: 'Since ISO/IEC 27001:2022 Amendment 1 (2024), the organisation must determine whether climate change is a relevant issue and consider whether interested parties have climate-related requirements, and auditors now ask to see both.'
      },
      {
        label: 'Review',
        rule: 'Context and interested parties are a standing input to management review, and this document is updated whenever a material change in either is identified.',
        because: 'Context changes — a new regulator, a major customer, an acquisition — are exactly the changes that make last year’s scope and risk assessment wrong.'
      },
      {
        requiresFw: 'iso42001',
        label: 'Context for AI',
        rule: 'Context and interested parties are also determined for the AI management system, including the organisation’s role in relation to AI systems, the people affected by those systems, and the legal, regulatory and contractual requirements that apply to AI.',
        because: 'ISO/IEC 42001 Clauses 4.1 and 4.2 ask for context specific to AI, which differs from the context of information security.'
      },
      {
        requiresFw: 'iso27701',
        label: 'Context for privacy',
        rule: 'Context and interested parties are also determined for the privacy information management system: the role the organisation plays for personal information (PII controller, PII processor or both), the people the information is about, customers who rely on the organisation as their processor, regulators, and the privacy law and contracts that apply.',
        because: 'ISO/IEC 27701 asks for context specific to privacy, which differs from the context of information security.'
      }
    ],
    roles: [
      {
        role: 'Executive sponsor',
        responsibility: 'Confirms the strategic context and the interested parties the ISMS must serve, and approves this document.'
      },
      {
        role: 'ISMS manager',
        responsibility: 'Maintains this document, brings changes in context to management review, and ensures the scope and risk assessment reflect them.'
      },
      {
        role: 'Legal / compliance lead',
        responsibility: 'Identifies new or changed legal, regulatory and contractual obligations and notifies the ISMS manager.'
      }
    ],
    exceptions: 'None — this document records facts about the organisation rather than rules to be excepted from. A requirement the organisation has decided not to address is recorded here with the reason, not omitted.',
    nonCompliance: 'Failing to reflect a known material change in context or in an interested party’s requirements is a management-system nonconformity, raised as a corrective action under Clause 10.2.',
    relatedDocuments: [
      'ISMS Scope Document',
      'Legal, Regulatory & Contractual Requirements Policy',
      'Risk Management Framework',
      'Management Review Procedure'
    ],
    reviewCadence: '{{Interval:document-review}} as a management review input, and whenever the organisation’s structure, market, regulatory environment or key relationships change materially.',
    controls: [],
    frameworks: ['iso27001', 'iso27701']
  },
  {
    id: 'isms-change-planning',
    title: 'ISMS Change Planning Procedure',
    purpose: 'This procedure defines how changes to the information security management system itself — its scope, structure, policies, processes, roles or resources — are planned and carried out in a controlled way. It satisfies the ISO/IEC 27001 Clause 6.3 (planning of changes) requirement. Changes to IT systems are governed separately by the Change Management Policy.',
    scope: 'Applies to any change to the ISMS: a scope change, a reorganisation affecting security roles, a new or retired policy or process, a change of key supplier or platform that the ISMS depends on, or a change of certification framework.',
    policyStatements: [
      {
        label: 'Identifying changes',
        rule: 'A change to the ISMS is identified as such before it is made, and recorded with its purpose and its potential consequences for information security.',
        because: 'Clause 6.3 requires changes to be carried out in a planned manner; a reorganisation that quietly removes a control owner is still a change to the ISMS, whoever made it.'
      },
      {
        label: 'Planning a change',
        rule: 'Each planned change records what will change, why, who is responsible, the resources needed, when it will take effect, and how the ISMS will continue to function during the transition.',
        because: 'Most management-system failures happen in the gap between the old arrangement ending and the new one starting.'
      },
      {
        label: 'Effect on the ISMS',
        rule: 'The effect of the change on the scope, the risk assessment, the Statement of Applicability and existing objectives is assessed, and each is updated where affected.',
        because: 'The core ISMS documents reference one another; changing one without the others leaves them contradicting each other in front of an auditor.'
      },
      {
        label: 'Approval',
        rule: 'Significant ISMS changes are approved by the executive sponsor before implementation and reported to the next management review.',
        because: 'Top management owns the ISMS under Clause 5.1, so a significant change to it is their decision, not an operational one.'
      },
      {
        label: 'Review after the change',
        rule: 'Once implemented, the change is reviewed to confirm it achieved its purpose without weakening information security.',
        because: 'A change is not complete when it is made; it is complete when it is known to have worked.'
      },
      {
        requiresFw: 'iso42001',
        label: 'Changes to the AIMS',
        rule: 'Changes to the AI management system, including new AI systems, new AI suppliers and changes to the AI policy or objectives, are planned, assigned and recorded in the same way as changes to the ISMS.',
        because: 'ISO/IEC 42001 Clause 6.3 requires changes to the AI management system to be carried out in a planned manner.'
      },
      {
        requiresFw: 'iso27701',
        label: 'Changes affecting privacy',
        rule: 'Changes that alter how personal information is collected, used, stored, shared or sent abroad, such as a new system, supplier, purpose or hosting location, are planned with a privacy review before they go ahead.',
        because: 'This is the point at which a privacy impact assessment is triggered, and it cannot influence a design that has already been built.'
      }
    ],
    roles: [
      {
        role: 'Executive sponsor',
        responsibility: 'Approves significant changes to the ISMS and the resources they need.'
      },
      {
        role: 'ISMS manager',
        responsibility: 'Identifies ISMS changes, plans them under this procedure, updates the affected documents and reports outcomes to management review.'
      },
      {
        role: 'Department and process owners',
        responsibility: 'Notify the ISMS manager before making organisational or process changes that affect security roles, controls or scope.'
      }
    ],
    exceptions: 'An urgent change needed to contain an incident may be made first and planned retrospectively, provided it is recorded under this procedure within five working days and reviewed at the next management review.',
    nonCompliance: 'Making a significant change to the ISMS without planning or recording it is a management-system nonconformity, raised as a corrective action under Clause 10.2.',
    relatedDocuments: [
      'Change Management Policy',
      'ISMS Scope Document',
      'Risk Management Framework',
      'Management Review Procedure'
    ],
    reviewCadence: '{{Interval:document-review}}, alongside the management review.',
    controls: [],
    frameworks: ['iso27001', 'iso27701']
  },  {
    id: 'operational-planning-control',
    title: 'Operational Planning & Control Procedure',
    purpose: 'This procedure describes how the organisation plans, implements and controls the processes its information security management system needs, so that they run as intended and meet the ISMS requirements. It satisfies ISO/IEC 27001 Clause 8.1.',
    scope: 'Applies to every process that implements the ISMS, including those carried out for the organisation by suppliers, and to planned and unplanned changes to them.',
    policyStatements: [
      {
        label: 'Processes',
        rule: 'The processes needed to meet the ISMS requirements and to carry out the actions determined in planning (Clause 6) are identified: risk assessment and treatment, the controls in the Statement of Applicability, training and awareness, supplier management, incident management, monitoring and measurement, internal audit, management review and corrective action.',
        because: 'Clause 8.1 starts with knowing which processes the ISMS depends on.'
      },
      {
        label: 'Process criteria',
        rule: 'Each process has criteria it must meet, set in the policy or procedure that governs it (for example review cadences, response times, approval rules and the thresholds in the risk framework), and is operated in line with those criteria.',
        because: 'Clause 8.1 requires criteria for the processes and control of the processes in accordance with them.'
      },
      {
        label: 'Records',
        rule: 'Documented information is kept to the extent needed to have confidence that the processes have been carried out as planned: the registers, scan results, training records, approvals, actions and the audit log kept in this console.',
        because: 'An auditor tests operation by sampling these records; a process with no trace cannot be shown to have run.'
      },
      {
        label: 'Planned changes',
        rule: 'Planned changes are controlled through the change management process and, where they affect the ISMS itself, the ISMS Change Planning procedure. The consequences of unintended changes, such as configuration drift detected by the posture scan, are reviewed and action is taken to mitigate any adverse effects.',
        because: 'Clause 8.1 requires planned changes to be controlled and unintended ones to be reviewed.'
      },
      {
        label: 'External providers',
        rule: 'Externally provided processes, products or services relevant to the ISMS, including cloud platforms, AI services and outsourced work, are determined and controlled through the Supplier Security Policy and the supplier register: requirements are set in agreements, and suppliers are assessed before use and reviewed while in use.',
        because: 'Clause 8.1 requires externally provided processes to be controlled; outsourcing a process does not outsource accountability for it.'
      },
      {
        label: 'Confirming operation',
        rule: 'Process owners confirm their processes are operating to their criteria, and exceptions are raised in the Actions register and handled under the Nonconformity & Corrective Action Procedure.',
        because: 'Control means knowing when a process is not operating as planned, and acting on it.'
      },
      {
        requiresFw: 'iso42001',
        label: 'Operational control of AI',
        rule: 'Operational controls for AI systems, including the life cycle controls chosen through AI risk treatment and AI systems and services provided by suppliers, are planned, implemented, controlled and monitored under this document, and unintended changes are reviewed.',
        because: 'ISO/IEC 42001 Clause 8.1 requires the controls determined in risk treatment to be operated and externally provided AI to be controlled.'
      },
      {
        requiresFw: 'iso27701',
        label: 'Privacy processes',
        rule: 'Processes that handle personal information, such as collection, consent, requests from individuals, disclosure, transfer and retention, are planned and controlled like other management system processes, including the parts carried out by suppliers.',
        because: 'A privacy process that nobody planned is one nobody can show was followed.'
      }
    ],
    roles: [
      {
        role: 'ISMS manager',
        responsibility: 'Maintains the list of ISMS processes and their criteria, and reports on their operation to management review.'
      },
      {
        role: 'Process owners',
        responsibility: 'Operate their processes to the defined criteria, keep the records that show it, and raise exceptions.'
      },
      {
        role: 'Supplier owners',
        responsibility: 'Control the externally provided processes and services they are responsible for, under the Supplier Security Policy.'
      }
    ],
    exceptions: 'A process that cannot meet its criteria is recorded as an exception with its reason and compensating measures, approved by the ISMS manager, and tracked in the Actions register until resolved.',
    nonCompliance: 'Operating an ISMS process outside its criteria without an approved exception is a management-system nonconformity, raised as a corrective action under Clause 10.2.',
    relatedDocuments: [
      'ISMS Change Planning Procedure',
      'Change Management Policy',
      'Supplier Security Policy',
      'Risk Management Framework',
      'Nonconformity & Corrective Action Procedure'
    ],
    reviewCadence: '{{Interval:document-review}}, and whenever the ISMS processes, key suppliers or the organisation change materially.',
    controls: ['A.5.37'],
    frameworks: ['iso27001', 'iso27701']
  },

  {
    id: 'competence-awareness-plan',
    title: 'Competence, Training & Awareness Plan',
    purpose: 'This plan defines how the organisation determines the competence needed by people whose work affects information security, ensures they have it, and makes everyone working under its control aware of the information security policy and their part in it. It satisfies the ISO/IEC 27001 Clause 7.2 (competence) and Clause 7.3 (awareness) requirements and supports Annex A control A.6.3.',
    scope: 'Applies to all employees and contractors working under the organisation’s control, with additional competence requirements for roles named in the Roles & Responsibilities register.',
    policyStatements: [
      {
        label: 'Required competence',
        rule: 'The competence required for each role with information security responsibilities is determined and recorded — in terms of education, training, experience or certification — starting from the roles named in the Roles & Responsibilities register.',
        because: 'Clause 7.2 starts with determining what competence is necessary; without that, there is nothing to measure people against.'
      },
      {
        label: 'Closing gaps',
        rule: 'Where a gap exists between required and current competence, action is taken — training, mentoring, reassignment or recruitment — and its effectiveness is evaluated.',
        because: 'Attendance is not competence; the standard asks whether the action worked, not whether it happened.'
      },
      {
        label: 'Evidence of competence',
        rule: 'Evidence of competence (training completion, qualifications, certifications and relevant experience) is retained as documented information.',
        because: 'Competence that cannot be evidenced cannot be audited, and Clause 7.2 explicitly requires it to be retained.'
      },
      {
        label: 'Awareness training',
        rule: 'All personnel complete information security awareness training on joining and {{cadence:awareness}}, tracked in this console’s training register, covering the information security policy, their contribution to the ISMS, and the consequences of not conforming.',
        because: 'These three topics are exactly what Clause 7.3 requires people to be aware of; an awareness programme that omits one leaves a finding.'
      },
      {
        label: 'Ongoing awareness',
        rule: 'Awareness is reinforced between formal training through targeted communications and exercises — for example phishing simulations — with results reported as a metric in the Information Security Objectives & Metrics.',
        because: 'Annual training alone decays quickly; measuring behaviour shows whether awareness is actually changing anything.'
      },
      {
        label: 'Programme review',
        rule: 'The training and awareness programme is reviewed at each management review and after significant incidents, and updated to reflect new threats and changes in policy.',
        because: 'Incidents caused by human error are the clearest signal of where the programme is not working.'
      },
      {
        requiresFw: 'iso42001',
        label: 'Competence and awareness for AI',
        rule: 'Competence is determined for people whose work affects the organisation’s AI performance, including those who approve, operate or oversee AI systems, and awareness covers the AI policy, each person’s contribution to the AI management system, and the consequences of not conforming with it.',
        because: 'ISO/IEC 42001 Clauses 7.2 and 7.3 apply to the AI management system as well, and awareness of the AI policy is checked by interviewing staff.'
      },
      {
        requiresFw: 'iso27701',
        label: 'Privacy competence',
        rule: 'People whose work affects how personal information is handled are competent in privacy, and awareness training covers the privacy policy, how to recognise a request from an individual or a suspected breach, and what happens when personal information is mishandled.',
        because: 'Most privacy failures begin with a person not recognising a request or a breach when it arrives.'
      }
    ],
    roles: [
      {
        role: 'ISMS manager',
        responsibility: 'Owns this plan, determines role competence requirements with managers, and reports training completion and effectiveness to management review.'
      },
      {
        role: 'People / HR lead',
        responsibility: 'Ensures awareness training is part of onboarding, retains competence records, and supports recruitment or development where gaps are found.'
      },
      {
        role: 'Line managers',
        responsibility: 'Ensure their people complete required training on time and raise competence gaps in their teams.'
      },
      {
        role: 'All personnel',
        responsibility: 'Complete assigned training and apply it in their work.'
      }
    ],
    exceptions: 'Training deadlines may be extended for personnel on extended leave, with the new completion date agreed and recorded when the person returns. Competence requirements for a role are not waived; a gap is recorded with a plan to close it.',
    nonCompliance: 'Persistent failure to complete mandatory training is escalated to the line manager and addressed under the Human Resources Security Policy. A role operated without its required competence is raised as a corrective action.',
    relatedDocuments: [
      'Roles & Responsibilities',
      'Human Resources Security Policy',
      'Information Security Objectives & Metrics',
      'Communication Plan'
    ],
    reviewCadence: '{{Interval:document-review}}, and after any significant incident attributed to human error.',
    controls: ['A.6.3', 'A.3.17'],
    frameworks: ['iso27001', 'iso27701']
  },
  {
    id: 'communication-plan',
    title: 'Communication Plan',
    purpose: 'This plan defines what the organisation communicates about information security, when, to whom, how, and who is responsible — internally and externally. It satisfies the ISO/IEC 27001 Clause 7.4 (communication) requirement.',
    scope: 'Applies to planned internal and external communication relevant to the information security management system. Communication during an incident is governed by the Incident Response Plan, and notification of personal-information breaches by the Privacy Policy.',
    policyStatements: [
      {
        label: 'Communication schedule',
        rule: 'Planned ISMS communications are recorded in a communication schedule stating, for each one, what is communicated, when, to whom, how, and who communicates it.',
        because: 'These five questions are exactly what Clause 7.4 asks the organisation to determine.'
      },
      {
        label: 'Internal communications',
        rule: 'Internal communications include at minimum: the information security policy and material changes to it; new or changed policies relevant to each audience; security objectives and performance; lessons learned from incidents; and reminders ahead of recurring obligations such as training and access reviews.',
        because: 'People cannot follow a policy they have not been told about, and changes are the communications most often missed.'
      },
      {
        label: 'External communications',
        rule: 'External communications include, where relevant: security commitments to customers and in contracts; responses to customer security questionnaires; notifications to regulators and affected parties; and security requirements communicated to suppliers.',
        because: 'External parties make decisions based on what the organisation tells them, so those statements must be accurate and authorised.'
      },
      {
        label: 'Who speaks for the organisation',
        rule: 'Only authorised people make external statements about the organisation’s information security posture, certifications or incidents.',
        because: 'An inaccurate claim about security made by the wrong person can become a contractual or misleading-conduct problem.'
      },
      {
        label: 'Records',
        rule: 'Communication records are retained for significant communications, such as policy publication and regulator or customer notifications.',
        because: 'When asked whether staff were told about a policy, or when a regulator was notified, a record is the only answer that holds up.'
      },
      {
        requiresFw: 'iso42001',
        label: 'Communication about AI',
        rule: 'Communications relevant to the AI management system are included in this plan, including what is disclosed to customers and users about AI use, how concerns about AI systems are raised, and external reporting of AI incidents, with what, when, with whom and how for each.',
        because: 'ISO/IEC 42001 Clause 7.4 asks for the same four elements for the AI management system, and Annex A adds disclosure and incident communication.'
      },
      {
        requiresFw: 'iso27701',
        label: 'Privacy communication',
        rule: 'What is communicated, to whom and by whom also covers privacy: notices to the people the information is about, replies to their requests and complaints, notifications to regulators and customers, and customer questions about how the organisation handles personal information.',
        because: 'Privacy law and contracts set what must be said and by when, so these communications cannot be left to chance.'
      }
    ],
    roles: [
      {
        role: 'ISMS manager',
        responsibility: 'Owns this plan and the communication schedule, and ensures planned communications happen.'
      },
      {
        role: 'Executive sponsor',
        responsibility: 'Communicates the importance of information security and the policy to the organisation, and authorises significant external statements.'
      },
      {
        role: 'Communications / marketing lead',
        responsibility: 'Ensures public statements about security and certifications are accurate and approved before release.'
      }
    ],
    exceptions: 'Urgent communications during an incident follow the Incident Response Plan rather than this schedule.',
    nonCompliance: 'An unauthorised or inaccurate external statement about information security is treated as an incident and reviewed; planned communications repeatedly missed are raised as a corrective action.',
    relatedDocuments: [
      'Information Security Policy',
      'Incident Response Plan',
      'Competence, Training & Awareness Plan',
      'Supplier Security Policy'
    ],
    reviewCadence: '{{Interval:document-review}}, alongside the management review.',
    controls: [],
    frameworks: ['iso27001', 'iso27701']
  },
  {
    id: 'document-control-procedure',
    title: 'Document & Records Control Procedure',
    purpose: 'This procedure defines how the organisation creates, approves, publishes, changes, protects, retains and disposes of the documented information its information security management system needs. It satisfies the ISO/IEC 27001 Clause 7.5 (documented information) requirements.',
    scope: 'Applies to all ISMS documents (policies, procedures, plans, registers) and records (evidence that an activity happened, such as audit reports, review minutes, training records and scan results), whether held in this console, in SharePoint or elsewhere.',
    policyStatements: [
      {
        label: 'Controlled documents',
        rule: 'Documents and records required by the ISMS are identified, and the list of controlled documents is kept current in this console’s document register.',
        because: 'Clause 7.5.1 requires the documented information the standard and the organisation need; a list is the only way to know whether it all exists.'
      },
      {
        label: 'Document identification',
        rule: 'Each controlled document carries a title, owner, version, status, classification, approval date and next review date.',
        because: 'Clause 7.5.2 requires appropriate identification; an undated, unowned document cannot be shown to be current.'
      },
      {
        label: 'Review and approval',
        rule: 'Documents are reviewed and approved for suitability and adequacy by an authorised approver before publication, and after every material change.',
        because: 'Approval is the evidence that management accepted a document as the rule, rather than a draft someone wrote.'
      },
      {
        label: 'Current versions only',
        rule: 'Only the current approved version is published to its audience; previous versions are retained but clearly marked superseded, and drafts are marked as drafts.',
        because: 'Clause 7.5.3 requires the relevant version to be available where needed, and an out-of-date copy being followed is a common audit finding.'
      },
      {
        label: 'Protection',
        rule: 'Documented information is protected against loss of confidentiality, improper use and loss of integrity, with access set according to its classification and changes tracked through version history.',
        because: 'The ISMS’s own records are evidence; if they can be altered without trace, they stop being evidence.'
      },
      {
        label: 'Retention',
        rule: 'Records are retained for defined periods — at minimum the current certification cycle plus one year, or longer where law or contract requires — and then disposed of securely.',
        because: 'Auditors sample records across the certification cycle, and keeping records indefinitely creates its own privacy and discovery risk.'
      },
      {
        label: 'External documents',
        rule: 'Documents of external origin needed by the ISMS (for example standards, regulatory guidance and supplier assurance reports) are identified and controlled.',
        because: 'Clause 7.5.3 applies to external documents too; a policy that cites an outdated standard leaves the organisation meeting the wrong requirement.'
      },
      {
        label: 'Format and media',
        rule: 'Documented information has an appropriate format (language, software version, graphics) and media (electronic by default), and is available and suitable for use where and when it is needed.',
        because: 'Clause 7.5.2 b) and 7.5.3 a) require the right format and media, and availability at the point of use.'
      },
      {
        label: 'Distribution and storage',
        rule: 'Distribution, access, retrieval and use are controlled; documented information is stored and preserved, including its legibility, for as long as it is retained; and changes are controlled through version history.',
        because: 'Clause 7.5.3 lists distribution, access, retrieval, use, storage, preservation, legibility and change control as activities to address.'
      },
      {
        requiresFw: 'iso42001',
        label: 'AIMS documents',
        rule: 'Documents of the AI management system, including the AI policy, AI system impact assessments and the AI systems register, are identified, approved, version-controlled and protected under this procedure in the same way as other management system documents.',
        because: 'ISO/IEC 42001 Clauses 7.5.2 and 7.5.3 apply to every document the AI management system relies on.'
      },
      {
        requiresFw: 'iso27701',
        label: 'Privacy records',
        rule: 'Privacy records, such as the record of processing, consent records, the request log, disclosure records and privacy impact assessments, are controlled like other documented information, and are not kept longer than the purpose they serve needs, because many of them contain personal information themselves.',
        because: 'A record of processing is only evidence while it is current and attributable, and a log of requests is itself a store of personal information.'
      }
    ],
    roles: [
      {
        role: 'ISMS manager',
        responsibility: 'Maintains the document register and this procedure, and monitors review dates.'
      },
      {
        role: 'Document owners',
        responsibility: 'Keep their documents accurate, submit changes for approval, and review them by their due date.'
      },
      {
        role: 'Approvers',
        responsibility: 'Review documents for suitability and adequacy before approving them.'
      }
    ],
    exceptions: 'Working notes and drafts not yet relied on as ISMS rules or evidence are outside this procedure until published or used as a record.',
    nonCompliance: 'Publishing an unapproved document as policy, or altering a record after the fact, is a management-system nonconformity raised as a corrective action; deliberate alteration of records is also addressed through the disciplinary process.',
    relatedDocuments: [
      'Information Security Policy',
      'Data Classification & Handling Policy',
      'Legal, Regulatory & Contractual Requirements Policy'
    ],
    reviewCadence: '{{Interval:document-review}}.',
    controls: [],
    frameworks: ['iso27001', 'iso27701']
  },
  {
    id: 'internal-audit-procedure',
    title: 'Internal Audit Procedure & Programme',
    purpose: 'This procedure defines how the organisation plans and carries out internal audits of its information security management system, so that it knows — independently of any certification body — whether the ISMS conforms to its own requirements and to ISO/IEC 27001, and whether it is effectively implemented and maintained. It satisfies the ISO/IEC 27001 Clause 9.2 requirements.',
    scope: 'Applies to the whole ISMS within the scope defined in the ISMS Scope Document: Clauses 4 to 10 and every applicable Annex A control in the Statement of Applicability. Audits are scheduled and recorded in this console’s internal audit register.',
    policyStatements: [
      {
        label: 'Audit programme',
        rule: 'An audit programme is maintained covering the full ISMS scope within each three-year certification cycle, with all management-system clauses audited {{cadence:internal-audit}}.',
        because: 'Clause 9.2.2 requires a programme, not an event, and a certification body will expect to see all of it covered before recertification.'
      },
      {
        label: 'Frequency and depth',
        rule: 'The frequency and depth of audit for each area reflect its importance and risk, the results of previous audits, and recent changes and incidents.',
        because: 'The standard asks the programme to consider importance and previous results, so high-risk and previously nonconforming areas are audited more often.'
      },
      {
        label: 'Criteria and scope',
        rule: 'Each audit has defined criteria and scope, recorded before it starts.',
        because: 'An audit without stated criteria cannot produce a finding anyone can check.'
      },
      {
        label: 'Auditor competence and impartiality',
        rule: 'Auditors are competent in auditing and in ISO/IEC 27001, and are objective and impartial: no one audits their own work. Where the organisation is too small to achieve this internally, an external auditor is engaged.',
        because: 'Clause 9.2.2 requires objectivity and impartiality; self-audit is one of the most common reasons an internal audit programme is rejected.'
      },
      {
        label: 'Reporting results',
        rule: 'Audit results are reported to relevant management, and each nonconformity is raised in the Actions register and handled under the Nonconformity & Corrective Action Procedure.',
        because: 'Findings that go no further than the audit report do not change anything.'
      },
      {
        label: 'Records',
        rule: 'The audit programme, audit plans and audit reports are retained as documented information, and the programme’s results are an input to management review.',
        because: 'Clause 9.2.2 requires evidence of both the programme and its results, and Clause 9.3 requires audit results to reach top management.'
      },
      {
        label: 'What the programme defines',
        rule: 'The audit programme defines the frequency, methods, responsibilities, planning requirements and reporting for audits.',
        because: 'Clause 9.2.2 requires the programme to include each of these.'
      },
      {
        label: 'What each audit checks',
        rule: 'Each audit determines whether the ISMS conforms to the organisation’s own requirements and to ISO/IEC 27001, and whether it is effectively implemented and maintained.',
        because: 'Clause 9.2.1 states what internal audit must provide information on.'
      },
      {
        requiresFw: 'iso27701',
        label: 'Privacy management system',
        rule: 'The audit programme also covers the privacy information management system: its management-system requirements, the ISO/IEC 27701 Annex A controls in its Statement of Applicability, and the privacy law that applies. Auditors for that work are competent in ISO/IEC 27701 and privacy law as well.',
        because: 'ISO/IEC 27701:2025 Clause 9.2 requires internal audit of the privacy management system against its own requirements. An audit programme that names only ISO/IEC 27001 leaves it unaudited.'
      },
      {
        requiresFw: 'iso42001',
        label: 'AIMS audited too',
        rule: 'The audit programme also covers the AI management system: its management-system requirements, the controls in its Statement of Applicability, and the AI policy and objectives. Auditors for that work are competent in ISO/IEC 42001 and understand the organisation’s AI systems. Audits of the two management systems may be combined into one programme where each is covered fully and reported separately.',
        because: 'ISO/IEC 42001 Clause 9.2 requires internal audit of the AI management system against its own requirements. A programme that names only the ISMS leaves it unaudited, and a certification body will ask to see it covered.'
      }
    ],
    roles: [
      {
        role: 'ISMS manager',
        responsibility: 'Maintains the audit programme and schedule, arranges competent and impartial auditors, and reports results to management review.'
      },
      {
        role: 'Internal auditors',
        responsibility: 'Plan and conduct audits against defined criteria, record objective evidence, and report findings impartially.'
      },
      {
        role: 'Auditees and process owners',
        responsibility: 'Provide access and evidence, and own the corrective action for findings in their area.'
      },
      {
        role: 'Executive sponsor',
        responsibility: 'Provides the resources for the audit programme and reviews its results.'
      }
    ],
    exceptions: 'A scheduled audit may be deferred once, with the reason recorded and a new date set within the same audit cycle. An area may not go unaudited for a full cycle.',
    nonCompliance: 'Missing the planned coverage of management-system clauses, or using an auditor who audits their own work, is a management-system nonconformity raised as a corrective action.',
    relatedDocuments: [
      'ISMS Scope Document',
      'Nonconformity & Corrective Action Procedure',
      'Management Review Procedure',
      'Control Testing & Independent Assurance Policy'
    ],
    reviewCadence: 'The programme is reviewed at each management review and after each certification or surveillance audit; this procedure {{cadence:document-review}}.',
    controls: [],
    frameworks: ['iso27001', 'iso27701']
  },
  {
    id: 'management-review-procedure',
    title: 'Management Review Procedure',
    purpose: 'This procedure defines how top management reviews the information security management system at planned intervals to confirm it remains suitable, adequate and effective, and what that review must consider and decide. It satisfies the ISO/IEC 27001 Clause 9.3 requirements and is the main mechanism for continual improvement under Clause 10.1.',
    scope: 'Applies to the executive team and the ISMS manager. Reviews are recorded in this console’s management review register, which pre-populates many of the required inputs.',
    policyStatements: [
      {
        label: 'Frequency',
        rule: 'Management review is held {{cadence:management-review}}, and more often during the first year of certification or after significant change.',
        because: 'Clause 9.3.1 requires planned intervals. Certification bodies expect at least one review between surveillance audits, so an interval longer than 12 months needs a reason.'
      },
      {
        label: 'Attendance',
        rule: 'The review is attended by top management with authority over the ISMS, not delegated entirely to the security function.',
        because: 'The purpose is for top management to review the ISMS; a review attended only by the people who run it is a self-assessment.'
      },
      {
        label: 'Inputs',
        rule: 'The review considers, at minimum: the status of actions from previous reviews; changes in external and internal issues; changes in interested parties’ needs; nonconformities and corrective actions; monitoring and measurement results; audit results; fulfilment of objectives; feedback from interested parties; the results of risk assessment and the status of risk treatment; and opportunities for continual improvement.',
        because: 'These are the inputs Clause 9.3.2 lists; a review that skips one leaves that part of the ISMS unexamined by the people accountable for it.'
      },
      {
        label: 'Decisions',
        rule: 'The review records decisions on continual improvement opportunities and on any needed changes to the ISMS, including resources.',
        because: 'Clause 9.3.3 requires outputs, not just discussion; a review that decides nothing produces no evidence of management direction.'
      },
      {
        label: 'Actions',
        rule: 'Every decision requiring action is raised in the Actions register with an owner and due date, and its status is reported to the next review.',
        because: 'Tracking previous decisions is the first input to the next review, which is only possible if they were recorded as actions.'
      },
      {
        label: 'Minutes',
        rule: 'Minutes recording attendees, inputs considered, decisions and actions are retained as documented information.',
        because: 'Clause 9.3.3 requires evidence of the results, and minutes are what an auditor asks for first.'
      },
      {
        requiresFw: 'iso27701',
        label: 'Privacy',
        rule: 'The review considers privacy as well as information security under each input, such as privacy incidents and data breaches, requests and complaints from the people the information is about, changes in privacy law, and progress on privacy objectives.',
        because: 'ISO/IEC 27701:2025 Clause 9.3 requires top management to review the privacy information management system. Recording privacy under each input is the evidence that it did.'
      },
      {
        requiresFw: 'iso42001',
        label: 'AIMS reviewed too',
        rule: 'Management review also covers the AI management system: the AI policy and objectives, the results of AI risk assessments and impact assessments, AI incidents and concerns raised, audit results, and changes in AI use, suppliers or regulation. The review may be held together with the ISMS review where both are covered and the decisions for each are recorded.',
        because: 'ISO/IEC 42001 Clause 9.3 requires top management to review the AI management system. Without it in the agenda, the minutes show only one management system was reviewed.'
      }
    ],
    roles: [
      {
        role: 'Executive sponsor',
        responsibility: 'Chairs the review, ensures top management attends, and owns its decisions.'
      },
      {
        role: 'ISMS manager',
        responsibility: 'Prepares the inputs, records the minutes and actions, and follows actions through to the next review.'
      },
      {
        role: 'Action owners',
        responsibility: 'Deliver actions assigned at the review by their due date.'
      }
    ],
    exceptions: 'A review may be rescheduled with the executive sponsor’s agreement, and the new date and the reason are recorded. The planned interval is not waived.',
    nonCompliance: 'Missing a planned review, or holding one that does not consider the required inputs, is a management-system nonconformity raised as a corrective action.',
    relatedDocuments: [
      'Information Security Objectives & Metrics',
      'Internal Audit Procedure & Programme',
      'Nonconformity & Corrective Action Procedure',
      'Organisational Context & Interested Parties'
    ],
    reviewCadence: '{{Interval:document-review}}.',
    controls: [],
    frameworks: ['iso27001', 'iso27701']
  },
  {
    id: 'nonconformity-corrective-action',
    title: 'Nonconformity & Corrective Action Procedure',
    purpose: 'This procedure defines how the organisation responds when it finds that something does not conform to its own requirements, to ISO/IEC 27001 or to its obligations, and how it improves the ISMS continually. It satisfies the ISO/IEC 27001 Clause 10.2 (nonconformity and corrective action) and Clause 10.1 (continual improvement) requirements.',
    scope: 'Applies to nonconformities from any source — internal and external audits, incidents, monitoring, management review, complaints and self-identified gaps. Nonconformities are recorded in this console’s Actions register, where each one carries its corrective-action record.',
    policyStatements: [
      {
        label: 'Recording nonconformities',
        rule: 'Every nonconformity is recorded in the Actions register with its source, description, owner and due date, and categorised as major or minor.',
        because: 'A nonconformity that is not recorded cannot be tracked, trended or shown to an auditor as handled.'
      },
      {
        label: 'Reacting',
        rule: 'The organisation reacts to each nonconformity by taking action to control and correct it, and deals with its consequences.',
        because: 'Clause 10.2(a) requires the immediate fix first, before the investigation.'
      },
      {
        label: 'Finding the cause',
        rule: 'The cause of each nonconformity is determined, and the organisation checks whether similar nonconformities exist or could occur elsewhere.',
        because: 'Correcting a symptom without its root cause means the same nonconformity returns, which auditors treat as more serious the second time.'
      },
      {
        label: 'Corrective action',
        rule: 'Corrective action proportionate to the effects of the nonconformity is taken to eliminate its cause, and the ISMS is changed where necessary.',
        because: 'Clause 10.2 requires the action to be appropriate to the effect: a minor slip does not need a new process, and a systemic failure is not fixed by a reminder email.'
      },
      {
        label: 'Checking effectiveness',
        rule: 'Once the corrective action is complete, its effectiveness is reviewed and recorded; a nonconformity is closed only after that review confirms the cause has been removed.',
        because: 'Closing on completion rather than on effectiveness is the most common corrective-action finding.'
      },
      {
        label: 'Records',
        rule: 'The nature of each nonconformity, the actions taken and the results are retained as documented information.',
        because: 'Clause 10.2 explicitly requires this evidence.'
      },
      {
        label: 'Trends',
        rule: 'Trends in nonconformities, incidents, audit results and metrics are reviewed at management review to identify opportunities for continual improvement, and improvement actions are recorded in the Actions register.',
        because: 'Clause 10.1 asks for the suitability, adequacy and effectiveness of the ISMS to be improved continually, not only when something breaks.'
      },
      {
        label: 'Continual improvement',
        rule: 'The organisation continually improves the suitability, adequacy and effectiveness of the ISMS, using corrective actions, audit and monitoring results, and management review decisions as the drivers.',
        because: 'Clause 10.1 requires continual improvement of the ISMS itself, not only the correction of individual nonconformities.'
      },
      {
        requiresFw: 'iso42001',
        label: 'AIMS nonconformities',
        rule: 'Nonconformities in the AI management system, including AI incidents or concerns that reveal a gap in a control, are handled by this procedure in the same way as ISMS nonconformities: reacted to, investigated for cause, corrected, checked for effectiveness and recorded.',
        because: 'ISO/IEC 42001 Clause 10.2 asks for the same handling as the ISMS, and one procedure applied to both is simpler than two.'
      },
      {
        requiresFw: 'iso27701',
        label: 'Privacy nonconformities',
        rule: 'Privacy incidents, complaints from the people the information is about, and findings from privacy audits or from customers’ assessments are handled as nonconformities, with the cause and the corrective action recorded.',
        because: 'Privacy failures that are fixed but not recorded cannot be shown to an auditor, and tend to come back.'
      }
    ],
    roles: [
      {
        role: 'ISMS manager',
        responsibility: 'Maintains this procedure, ensures every nonconformity is recorded and progressed, and reports trends to management review.'
      },
      {
        role: 'Nonconformity owners',
        responsibility: 'Correct the nonconformity, determine its root cause, deliver the corrective action and support the effectiveness review.'
      },
      {
        role: 'Executive sponsor',
        responsibility: 'Ensures resources for corrective action and decides on improvement opportunities at management review.'
      }
    ],
    exceptions: 'A due date may be extended once with the ISMS manager’s approval and a recorded reason. A major nonconformity raised by a certification body follows that body’s required timescales.',
    nonCompliance: 'Closing a nonconformity without root-cause analysis or an effectiveness review, or leaving it without an owner, is itself a nonconformity.',
    relatedDocuments: [
      'Internal Audit Procedure & Programme',
      'Management Review Procedure',
      'Incident Response Plan',
      'Information Security Objectives & Metrics'
    ],
    reviewCadence: '{{Interval:document-review}}.',
    controls: [],
    frameworks: ['iso27001', 'iso27701']
  },
  {
    id: 'ai-policy',
    title: 'AI Policy',
    purpose: 'This policy sets out the organisation’s commitment to developing, procuring and using artificial intelligence responsibly, and establishes the objectives, roles and controls used to govern AI across its life cycle. It is the top-level policy of the organisation’s AI management system (AIMS), consistent with ISO/IEC 42001. It is distinct from the AI Acceptable Use Policy, which governs how employees use AI tools day to day.',
    scope: 'Applies to every AI system the organisation develops, deploys, procures or operates, and to everyone involved in governing, building or using those systems.',
    whyItMatters: 'This policy commits the organisation to using AI in ways it could defend publicly, which is a higher bar than using it legally. The practical consequence for you is that AI decisions affecting people are expected to be explainable and challengeable, and that you are entitled to ask how a system reached a conclusion before acting on it.\n\nThe part worth remembering is the reporting channel. If an AI system behaves in a way that looks unfair, unsafe or simply wrong, raising it is expected and protected. Those reports are the main way problems in AI systems are found at all — the systems do not report themselves, and the people affected by them are usually not in the room.',
    inPractice: [
      'An AI system produces an output that looks wrong or unfair for a particular person or group. Raise it, even as a single example — a pattern is only ever visible once someone reports the first instance.',
      'You are asked to adopt an AI system that will influence decisions about people. Ask whether an impact assessment has been done before it goes live, not after.',
      'You are unsure whether something counts as an AI system. Raise it anyway; the register is easier to trim than to reconstruct.'
    ],
    policyStatements: [
      {
        label: 'Responsible AI commitment',
        rule: 'The organisation is committed to developing and using AI in a way that is lawful, ethical, transparent and accountable, and that respects the rights and safety of the individuals affected by it.',
        because: 'AI failures damage the people subject to a system rather than the organisation running it, so lawfulness alone is not a sufficient standard.'
      },
      {
        label: 'Alignment with other policies',
        rule: 'AI governance is aligned with the organisation’s other policies — information security, privacy, data governance and risk — so AI is not managed in isolation from the rest of the business.',
        because: 'A separate AI governance track duplicates effort and produces two answers to the same question about the same data.'
      },
      {
        label: 'Accountability',
        rule: 'Accountability for the AI management system sits with a named executive sponsor; roles and responsibilities for AI governance, development and oversight are defined and assigned.',
        because: 'Accountability for an AI outcome cannot be delegated to the system or its supplier, so it has to rest with a named person.'
      },
      {
        label: 'Impact assessment',
        rule: 'Every AI system is assessed for its potential impact on individuals, groups and society before deployment, proportionate to its risk — see the AI System Impact Assessment Process.',
        because: 'Impact assessed after deployment describes harm that has already happened to real people.'
      },
      {
        label: 'Raising concerns',
        rule: 'Concerns about an AI system — unexpected behaviour, potential harm, bias or misuse — can be raised through a defined reporting channel, and raising them is never penalised.',
        because: 'AI systems do not report their own failures, and the people best placed to notice are the ones using them daily.'
      },
      {
        label: 'Policy review',
        rule: 'This policy is reviewed by management {{cadence:document-review}}, and sooner in response to significant changes in the organisation’s AI use, the regulatory landscape, or AI technology itself.',
        because: 'Both the technology and the law around it are moving faster than a routine review cycle assumes.'
      },
      {
        label: 'Framework for objectives',
        rule: 'This policy is the framework for setting the organisation’s AI objectives: objectives are set consistently with it, are measurable where practicable, and are monitored and updated as set out in the AI Objectives & Metrics document.',
        because: 'The AI policy is the standing statement of direction, and objectives are how that direction is turned into things that can be checked.'
      },
      {
        label: 'Applicable requirements',
        rule: 'The organisation is committed to identifying and meeting the legal, regulatory, contractual and other requirements that apply to its AI systems, and to keeping that list current.',
        because: 'AI-specific obligations are changing quickly, and a commitment with no list behind it cannot be shown to be met.'
      },
      {
        label: 'Continual improvement',
        rule: 'The organisation is committed to continually improving the suitability, adequacy and effectiveness of its AI management system, using audit results, management review, incidents and concerns raised.',
        because: 'An AI management system that is not improved falls behind the systems and risks it is meant to govern.'
      },
      {
        label: 'Communication and availability',
        rule: 'This policy is documented, approved by management, communicated to everyone within its scope, and made available to interested parties where appropriate, for example customers, regulators and suppliers on request.',
        because: 'A policy people have not been told about does not change what they do, and those affected by the organisation’s AI are entitled to see how it is governed.'
      }
    ],
    roles: [
      {
        role: 'Executive sponsor',
        responsibility: 'Accountable for the AI management system, approves this policy and the AI risk appetite, and owns decisions on high-impact systems.'
      },
      {
        role: 'AI system owners',
        responsibility: 'Named for each system; accountable for its impact assessment, its documentation, its oversight arrangements and its ongoing monitoring.'
      },
      {
        role: 'ISMS / AIMS manager',
        responsibility: 'Maintains the AI system register and the risk register, and determines when an impact assessment is required.'
      },
      {
        role: 'All personnel',
        responsibility: 'Use AI within this policy, apply meaningful oversight to outputs they act on, and raise concerns through the defined channel.'
      }
    ],
    exceptions: 'Deploying an AI system before its impact assessment is complete requires the executive sponsor\'s written approval, is limited to a defined trial scope that excludes decisions affecting individuals and uses no personal information, and carries a completion deadline. The exception is recorded on the AI risk register.',
    nonCompliance: 'Deploying or using an AI system outside this policy is addressed through the disciplinary process where deliberate. Raising a concern about an AI system, including one you introduced, is expressly protected.',
    relatedDocuments: [
      'AI Acceptable Use Policy',
      'AI System Impact Assessment Process',
      'AI Management System Scope',
      'AI Risk Management Framework'
    ],
    reviewCadence: '{{Interval:document-review}}, or sooner following a material change to the organisation’s AI use, applicable AI regulation, or the technology itself.',
    controls: ['AI.2.2', 'AI.2.3', 'AI.2.4', 'AI.3.2', 'AI.3.3'],
    frameworks: ['iso42001']
  },
  {
    id: 'aims-scope',
    title: 'AI Management System Scope',
    purpose: 'This document defines the scope and boundaries of the organisation’s AI management system (AIMS) — which AI systems, activities, functions and locations it covers, and anything excluded. It satisfies the ISO/IEC 42001 Clause 4.3 requirement to determine and document the scope of the AIMS, drawing on the context determined under Clauses 4.1 and 4.2.',
    scope: 'This document describes the AIMS itself: the AI systems and activities it covers, the organisation’s role for them, and anything deliberately excluded.',
    /* 1.230.0: the key facts, shown in a box before section 1. */
    atAGlance: [
      { label: 'Scope statement', value: '{{aimsScopeStatement}}' },
      { label: 'Organisation', value: '{{legalName}}' },
      { label: 'AI systems in scope', value: '{{aiSystems}}' }
    ],
    policyStatements: [
      {
        label: 'Scope statement',
        rule: 'Scope statement: {{aimsScopeStatement}}',
        because: 'A one-sentence statement is what customers and certification bodies read first, so it must agree with the detail below.'
      },
      {
        label: 'AI systems in scope',
        rule: 'The AI systems in scope are: {{aiSystems}} Each is recorded in the AI system register with its purpose, owner, data sources and risk tier.',
        because: 'A scope that does not name systems cannot answer whether a given tool is governed, which is the only question anyone asks of it.'
      },
      {
        label: 'The organisation\u2019s AI role',
        rule: 'The organisation’s role for AI is identified, because different obligations follow from each role. {{aiRole}}',
        because: 'Provider and deployer obligations differ substantially under both ISO 42001 and emerging AI regulation, and the wrong assumption misses whole duties.'
      },
      {
        label: 'Issues considered',
        rule: 'The issues that affect how the organisation governs AI have been determined. They include: {{aiIssues}}',
        because: 'ISO 42001 Clause 4.1 asks what shapes the intended outcomes of the AIMS, and those issues are what its risk assessment must answer to.'
      },
      {
        label: 'Climate change',
        rule: 'Climate change has been considered for the AI management system as well as the ISMS. {{climate}}',
        because: 'ISO/IEC 42001:2023 Amendment 1 (2024) adds the same climate change determination to Clause 4.1, and the note on climate-related requirements to Clause 4.2, as ISO 27001.'
      },
      {
        label: 'Interested parties',
        rule: 'The needs and expectations of interested parties affected by the organisation’s AI — {{interestedParties}} — have been considered in setting this scope, including individuals subject to AI-driven outputs and decisions.',
        because: 'The people most affected by an AI system are rarely the people who chose it, so their interests only enter the scope deliberately.'
      },
      {
        label: 'Third-party AI',
        rule: 'Dependencies on third-party AI systems, models and providers are in scope for oversight and governed through supplier arrangements, even where the organisation does not build the model itself.',
        because: 'Most organisations consume AI rather than build it, so a scope covering only in-house development covers almost nothing.'
      },
      {
        label: 'Exclusions',
        rule: 'Any AI system or activity excluded from the scope is stated explicitly with a justification, and no exclusion leaves a material AI risk ungoverned.',
        because: 'An unstated exclusion cannot be reviewed, and shadow AI is exactly what accumulates in the space it leaves.'
      },
      {
        label: 'Approval and review',
        rule: 'The scope is documented, approved by management, and reviewed when the organisation’s AI use, systems or risk profile change materially.',
        because: 'AI adoption moves faster than any other technology change, so an annual-only review is behind almost immediately.'
      }
    ],
    roles: [
      {
        role: 'Executive sponsor',
        responsibility: 'Approves the AIMS scope and any change to it.'
      },
      {
        role: 'AIMS manager',
        responsibility: 'Maintains this document and the AI system register it depends on, and reviews scope as AI use changes.'
      },
      {
        role: 'AI system owners',
        responsibility: 'Notify the AIMS manager when a system in their area changes purpose, data or role.'
      }
    ],
    exceptions: 'Exclusions are stated in this document with justification rather than left implicit. An AI system excluded because it is low-impact is reassessed if its use changes — exclusion is a decision with a review date, not a permanent status.',
    nonCompliance: 'Operating an AI system that should be within scope outside the management system is a management-system nonconformity, raised as a corrective action.',
    relatedDocuments: [
      'AI Policy',
      'AI Risk Management Framework',
      'AI System Impact Assessment Process',
      'Supplier Security Policy'
    ],
    reviewCadence: '{{Interval:document-review}}, or on any material change to the organisation’s AI systems, use cases or role (provider/deployer).',
    controls: [],
    frameworks: ['iso42001']
  },
  {
    id: 'ai-risk-framework',
    title: 'AI Risk Management Framework',
    purpose: 'This document defines how the organisation identifies, analyses, evaluates and treats risks arising from its AI systems — including risks to individuals, groups and society, not only to the organisation itself. It satisfies the ISO/IEC 42001 Clause 6.1.2 (risk assessment) and Clause 6.1.3 (risk treatment) requirements.',
    scope: 'Applies to all risks arising from AI systems within the AIMS scope, across their life cycle, and to everyone who identifies, owns or treats those risks.',
    whyItMatters: 'AI can harm the people it is used on, not only the organisation using it. This framework is how the organisation decides, in a consistent way, which AI risks matter most and what to do about them before something goes wrong.\n\nFor most people the practical part is small: if you own or propose an AI system, you help describe what could go wrong and who it could affect, and you agree what will be done about it. The rest is for the people who keep the register.',
    inPractice: [
      'You want to start using a new AI tool. Describe what it will be used for and who could be affected, so its risks can be rated before it goes live.',
      'An AI risk you own is rated above the level the organisation accepts. Agree a treatment, or ask for a decision to accept it in writing, rather than leaving it open.',
      'A tool you already use changes what it does or how it handles information. Tell the AIMS manager so the risk is looked at again.'
    ],
    policyStatements: [
      {
        label: 'Identifying AI risks',
        rule: 'AI risks are identified across the AI life cycle and — unlike ordinary information security risk — expressly include potential harm to individuals, groups, society and the environment, not just to the organisation. The objectives and risk sources listed in Annex C of ISO/IEC 42001 (for example fairness, safety, transparency, level of automation and system complexity) are used as prompts, not as a checklist.',
        because: 'This is the defining difference between AI risk and security risk, and a framework that omits it simply reproduces the security register.'
      },
      {
        label: 'Analysing risks',
        rule: 'Each risk is analysed for its realistic likelihood and the severity of its consequences for the organisation, for individuals and for society, using defined, consistent scales, so AI risks are prioritised on evidence rather than instinct.',
        because: 'AI risk discussion tends toward the speculative, and consistent scales are what keep it anchored to consequence.'
      },
      {
        label: 'Acceptance criteria',
        rule: 'Risks are evaluated against documented risk acceptance criteria, with a defined threshold above which a risk must be treated before the AI system proceeds.',
        because: 'Without a threshold set in advance, the decision to proceed is made under delivery pressure by the people most invested in proceeding.'
      },
      {
        label: 'Risk owners',
        rule: 'Every AI risk has a named owner accountable for the treatment decision and for the residual risk that remains.',
        because: 'Accountability for an AI outcome cannot sit with the system, the supplier or the model.'
      },
      {
        label: 'Treatment',
        rule: 'Risks above the threshold are treated by modifying the system or its controls, avoiding a use case, sharing the risk, or — only with documented management sign-off — accepting it; the AI System Impact Assessment feeds directly into this.',
        because: 'Declining a use case is a legitimate treatment for AI risk and is frequently the correct one, so it has to be named as an option.'
      },
      {
        label: 'Review',
        rule: 'Residual AI risk is reviewed {{cadence:risk-review}} and after any material change to a system, its data, its use or its operating context.',
        because: 'Model behaviour drifts with changing inputs, so an AI risk assessment decays even when nobody changes the system.'
      },
      {
        label: 'Aligned with policy and objectives',
        rule: 'The AI risk assessment process is informed by and aligned with the AI policy and the AI objectives, and is designed so that repeated assessments give consistent, valid and comparable results.',
        because: 'Risks are only meaningful measured against what the organisation is trying to achieve, and results that cannot be compared cannot show whether risk is rising or falling.'
      },
      {
        label: 'Planned assessments',
        rule: 'AI risk assessments are carried out at planned intervals and whenever significant changes are proposed or occur, and the results of every assessment are retained.',
        because: 'A single assessment at launch describes a system that no longer exists once it has changed.'
      },
      {
        label: 'Annex A and the SoA',
        rule: 'For the treatment options chosen, the controls needed are determined and compared with the controls in Annex A of ISO/IEC 42001 so that none is omitted, additional controls are identified where Annex A is not enough, and a Statement of Applicability records each control, whether it is included, and the justification for inclusion or exclusion. The implementation guidance in Annex B is considered when the chosen controls are put into practice.',
        because: 'The Statement of Applicability is how an auditor sees that the controls follow from the risks rather than from a checklist.'
      },
      {
        label: 'Treatment plan and residual risk',
        rule: 'An AI risk treatment plan is formulated and approved by the designated management, who also accept the residual AI risk, and the necessary controls are communicated within the organisation and made available to interested parties where appropriate.',
        because: 'Residual risk belongs to the people with authority to accept it, and an unapproved plan is an intention.'
      },
      {
        label: 'Verifying treatment',
        rule: 'The treatment plan is implemented and its effectiveness verified; where a treatment is not effective it is reviewed and revalidated, the plan is updated, and new risks that need treatment go through the same process.',
        because: 'A control that was chosen but never shown to work is an untested assumption.'
      }
    ],
    roles: [
      {
        role: 'Executive sponsor',
        responsibility: 'Sets the AI risk appetite and formally accepts residual AI risk above it.'
      },
      {
        role: 'AIMS manager',
        responsibility: 'Owns this framework and the AI risk register, and reports AI risk status to management review.'
      },
      {
        role: 'AI risk owners',
        responsibility: 'Named per risk; accountable for keeping the assessment current and delivering the treatment.'
      }
    ],
    exceptions: 'Proceeding with an AI system carrying untreated risk above the threshold requires the executive sponsor\'s recorded acceptance, naming the accepter, the date, the affected parties and a review point. Risk to individuals is never accepted implicitly by proceeding.',
    nonCompliance: 'Deploying an AI system with a known untreated risk above threshold, without recorded acceptance, is a management-system nonconformity raised as a corrective action.',
    relatedDocuments: [
      'AI Policy',
      'AI System Impact Assessment Process',
      'Risk Management Framework',
      'AI System Lifecycle Policy'
    ],
    reviewCadence: '{{Interval:document-review}}, or when the organisation’s AI risk appetite, scales or method change materially.',
    controls: [],
    frameworks: ['iso42001']
  },
  {
    id: 'ai-impact-assessment',
    title: 'AI System Impact Assessment Process',
    readFirst: 'This is the procedure: how the organisation decides when an impact assessment is needed, who does it and how it is reviewed. It is not the assessment form. The assessment for each AI system is completed under AI systems: open the system and record its impact assessment there.',
    purpose: 'This document defines how and when the organisation assesses the potential impacts of an AI system — on individuals, groups, society and the environment — before and during its use. The AI system impact assessment is a defining requirement of ISO/IEC 42001 and satisfies its Annex A controls for assessing AI system impacts.',
    scope: 'Applies to every AI system within the AIMS scope, proportionate to its potential for harm, across its life cycle.',
    whyItMatters: 'An impact assessment is where somebody asks, before deployment rather than after, what happens to a real person if the system gets it wrong. If you own or are adopting an AI system, this is the process that stands between a reasonable idea and an avoidable harm.\n\nIt is deliberately proportionate. A summarisation tool with no bearing on anyone\'s outcomes needs a short assessment; something influencing whether a person receives a service needs a real one. The question to hold throughout is not whether the system is accurate on average, but who is affected when it is not, and whether they would ever know.',
    inPractice: [
      'You are scoping an AI system. Start the assessment during design, not before launch — the mitigations it identifies are usually design changes, and by launch they are rework.',
      'The system will influence a decision about a person. Establish who reviews it, whether they can realistically reach a different conclusion, and how the person contests it. If you cannot answer all three, the assessment is not finished.',
      'A system already in use changes purpose or data source. That is a material change and triggers a reassessment, even though nothing about the model itself changed.'
    ],
    policyStatements: [
      {
        label: 'When an assessment is needed',
        rule: 'An impact assessment is carried out for each AI system before it is deployed, and revisited when the system, its data, or its intended use changes materially.',
        because: 'An assessment after deployment documents harm rather than preventing it.'
      },
      {
        label: 'What it considers',
        rule: 'The assessment considers the system’s intended purpose and its foreseeable misuse, the individuals and groups it affects, the technical and societal context in which it is deployed, the jurisdictions that apply, and the ways it could cause harm — including unfair bias, inaccurate or unsafe outputs, loss of privacy, and lack of transparency or recourse.',
        because: 'Naming the harm categories explicitly prevents an assessment quietly narrowing to the ones the team already thought about.'
      },
      {
        label: 'Impact on individuals and groups',
        rule: 'Impacts on individuals and groups are assessed specifically, including whether the AI makes or materially influences decisions affecting people, and whether meaningful human oversight is in place.',
        because: 'Oversight that exists on paper but not in the workload is the single most common failure in AI governance.'
      },
      {
        label: 'Societal and environmental impact',
        rule: 'Broader societal and environmental impacts — including effects on vulnerable groups and the resource cost of the system — are considered proportionate to the system’s scale and use.',
        because: 'ISO 42001 requires consideration beyond the organisation\'s own interests, and average performance routinely conceals poor performance for specific groups.'
      },
      {
        label: 'Sharing results',
        rule: 'Where appropriate, the results of an impact assessment are made available to the interested parties the organisation has identified, for example the people the system affects or a customer relying on it.',
        because: 'People affected by an AI system are better placed than its owner to say whether the assessment missed something.'
      },
      {
        label: 'Decision and records',
        rule: 'Each assessment is documented, records the mitigations put in place, and results in a clear decision to proceed, proceed with conditions, or not proceed.',
        because: 'An assessment with no decision recorded is a discussion, and "proceed with conditions" is the outcome that most often gets lost.'
      },
      {
        label: 'Feeding risk and review',
        rule: 'Impact assessments feed the AI risk register and are an input to management review; higher-impact systems are reassessed on a defined cycle.',
        because: 'An assessment filed and never revisited describes the system as launched rather than as it now operates.'
      }
    ],
    roles: [
      {
        role: 'AI system owner',
        responsibility: 'Completes the assessment, implements the mitigations, and records the proceed decision.'
      },
      {
        role: 'AIMS manager',
        responsibility: 'Determines when an assessment is required and at what depth, and reviews completed assessments for higher-impact systems.'
      },
      {
        role: 'Privacy contact',
        responsibility: 'Coordinates with the DPIA process where personal information is involved, so the two assessments are one piece of work seen through two lenses.'
      },
      {
        role: 'Executive sponsor',
        responsibility: 'Decides on systems assessed as high-impact, including whether they proceed at all.'
      }
    ],
    exceptions: 'A limited trial may proceed ahead of a completed assessment where it excludes decisions affecting individuals and uses no personal information, with the executive sponsor\'s approval and a completion deadline. There is no exception for a system that makes or influences decisions about people.',
    nonCompliance: 'Deploying an in-scope AI system without an assessment is a management-system nonconformity, raised as a corrective action and reported at management review.',
    relatedDocuments: [
      'AI Policy',
      'AI Risk Management Framework',
      'Data Protection Impact Assessment (DPIA) Process',
      'AI System Lifecycle Policy'
    ],
    reviewCadence: 'The process is reviewed {{cadence:document-review}}; individual assessments are revisited whenever the AI system, its data or its use changes materially.',
    controls: ['AI.5.2', 'AI.5.3', 'AI.5.4', 'AI.5.5'],
    frameworks: ['iso42001']
  },
  {
    id: 'ai-lifecycle-policy',
    title: 'AI System Lifecycle Policy',
    purpose: 'This policy sets out the requirements the organisation applies across the life cycle of an AI system — from design and development through verification, deployment, operation and monitoring — so that responsibility and quality are built in at every stage. It satisfies the ISO/IEC 42001 Annex A controls for the AI system life cycle.',
    scope: 'Applies to every AI system the organisation designs, develops, deploys or operates, whether built in-house or materially configured from a third-party model.',
    whyItMatters: 'This policy applies the same discipline to AI systems that the organisation applies to any other production system — requirements before build, testing before release, monitoring after — with two additions that matter specifically for AI: you have to be able to withdraw it, and you have to keep watching it.\n\nThat second point is the one that catches people. Conventional software behaves the same way in year two as on release day. An AI system\'s behaviour drifts as the world its inputs come from changes, so "it was tested and it worked" has a shelf life.',
    inPractice: [
      'You are building or configuring an AI system. Write down its intended purpose and its known limitations at the start — that document is what the reviewers, the operators and your successor rely on.',
      'You are about to release. Confirm there is a way to withdraw or roll back the system quickly, and that someone knows how.',
      'A system has been running well for months. Check the monitoring is still being looked at — drift is gradual and nobody notices the day it starts.'
    ],
    policyStatements: [
      {
        label: 'Objectives and requirements',
        rule: 'Objectives and requirements for each AI system — its intended purpose, performance expectations and constraints — are defined and documented before development begins.',
        because: 'Without a stated purpose there is nothing to validate against, and scope expands into uses nobody assessed.'
      },
      {
        label: 'Design and development',
        rule: 'AI systems are designed and developed through a responsible, documented process, with design decisions, the data used, and known limitations recorded.',
        because: 'Limitations that live only in the builder\'s head leave with them, and operators then rely on the system beyond what it can do.'
      },
      {
        label: 'Verification and validation',
        rule: 'AI systems are verified and validated against their requirements before deployment, including testing for accuracy, robustness and — where relevant — bias, with results recorded.',
        because: 'Aggregate accuracy conceals uneven performance across groups, which is precisely the failure that causes harm to people.'
      },
      {
        label: 'Controlled deployment',
        rule: 'Deployment is controlled: a system is released only once its impact assessment, verification and approvals are complete, and a way to withdraw or roll it back is available.',
        because: 'The ability to stop a system quickly is the last line of defence when a harm appears that testing did not predict.'
      },
      {
        label: 'Monitoring in operation',
        rule: 'Deployed AI systems are monitored in operation for performance drift, unexpected behaviour and emerging harms, and event logs are retained to support investigation and accountability.',
        because: 'AI behaviour changes as its inputs change even when the system does not, so testing at release does not stay true.'
      },
      {
        label: 'Bought-in AI systems',
        rule: 'Where an AI system is bought in or used as a service rather than built, the same stages apply in proportion: the intended use and limits are defined before adoption, the supplier’s documentation and assurances are reviewed, the organisation tests the system for its own use before relying on it, and monitoring covers how the organisation uses it. Where the organisation cannot test or change the model itself, it records what it relies on the supplier for.',
        because: 'A commitment to validate and monitor every system is only credible if it says what that means for a tool the organisation does not build.'
      },
      {
        label: 'Technical documentation',
        rule: 'Technical documentation for each AI system is maintained and kept current through its life, so the system stays understandable to those who operate and oversee it.',
        because: 'Oversight of a system nobody understands is nominal, and understanding decays fastest exactly where it matters most.'
      }
    ],
    roles: [
      {
        role: 'AI system owner',
        responsibility: 'Owns the system through its life: requirements, documentation, validation evidence, monitoring and eventual retirement.'
      },
      {
        role: 'Development team',
        responsibility: 'Follows the documented process, records design decisions and limitations, and produces validation evidence.'
      },
      {
        role: 'AIMS manager',
        responsibility: 'Confirms that impact assessment, validation and approvals are complete before release.'
      }
    ],
    exceptions: 'Releasing without complete validation evidence requires the AI system owner and executive sponsor to record what was not tested, why, and the compensating monitoring in place — with a deadline for completing it. Releasing without a rollback route is not permitted.',
    nonCompliance: 'Deploying outside this process, or allowing monitoring to lapse on a deployed system, is a management-system nonconformity raised as a corrective action.',
    relatedDocuments: [
      'AI Policy',
      'AI System Impact Assessment Process',
      'AI Data Governance Policy',
      'Change Management Policy'
    ],
    reviewCadence: '{{Interval:document-review}}, or when the organisation’s AI development or deployment practices change materially.',
    controls: ['AI.6.1.3', 'AI.6.2.2', 'AI.6.2.4', 'AI.6.2.5', 'AI.6.2.6', 'AI.6.2.8'],
    frameworks: ['iso42001']
  },
  {
    id: 'ai-data-governance-policy',
    title: 'AI Data Governance Policy',
    purpose: 'This policy sets out how the organisation governs the data used to develop, train, tune and operate its AI systems, so that data is appropriate, lawful, of adequate quality, and traceable. It satisfies the ISO/IEC 42001 Annex A controls for data resources and data for AI systems.',
    scope: 'Applies to all data used to develop, enhance or operate AI systems within the AIMS scope, including training, tuning, testing and input data.',
    whyItMatters: 'An AI system is mostly its data, and almost every property people worry about in AI — accuracy, bias, privacy — is inherited from what it was trained or grounded on. Governing the data is therefore the highest-leverage thing available, and it is much easier to do at the point data is acquired than to reconstruct afterwards.\n\nIf you supply or prepare data for an AI system, the questions that matter are: are we allowed to use this for this purpose, does it represent the people it will be applied to, and can we say where it came from.',
    inPractice: [
      'You have a dataset that would improve a model. Check the basis for using it for that purpose before it is loaded — data lawfully collected for one purpose is not automatically available for another.',
      'You are preparing training or evaluation data. Record what you removed, relabelled or filtered; those choices shape the system\'s behaviour and are invisible afterwards.',
      'A dataset under-represents a group the system will be applied to. Say so before deployment rather than discovering it through complaints.'
    ],
    policyStatements: [
      {
        label: 'Documenting data',
        rule: 'The data used for each AI system is documented — its sources, categories, and the purpose it serves in the system.',
        because: 'Undocumented training data makes every later question about bias, privacy or provenance unanswerable.'
      },
      {
        label: 'Lawful acquisition',
        rule: 'Data is acquired lawfully and ethically, with the right to use it for the intended AI purpose confirmed, including any personal-information obligations under the organisation’s Privacy Policy.',
        because: 'Data collected lawfully for one purpose is not automatically available for AI development, and consent rarely covers it.'
      },
      {
        label: 'Data quality',
        rule: 'Data used to develop or evaluate AI systems is assessed for quality — accuracy, completeness, relevance and representativeness — appropriate to the system’s purpose and risk.',
        because: 'Representativeness is the property that determines whether the system works for everyone it is applied to, and it is the one most often skipped.'
      },
      {
        label: 'Provenance',
        rule: 'The provenance of data is recorded, so that where data came from and how it has been transformed can be traced.',
        because: 'When a system behaves unexpectedly, provenance is what makes the cause findable rather than guessable.'
      },
      {
        label: 'Data preparation',
        rule: 'Data is prepared — cleaned, labelled, and where appropriate minimised or de-identified — in a documented way, so that preparation choices affecting the system’s behaviour are visible.',
        because: 'Preparation decisions embed assumptions into the system as firmly as the model architecture does, and leave no trace unless recorded.'
      },
      {
        label: 'Bought-in AI systems',
        rule: 'Where an AI system is bought in, the organisation documents the data it puts in or connects to the system, confirms it may use that data for the purpose, and asks the supplier for what it can say about the data the model was built on, recording what was provided and what was not. The statements on data quality, provenance and preparation apply to data the organisation supplies, tunes or evaluates with.',
        because: 'The organisation cannot inspect a supplier’s training data, but it controls what it feeds in and can record what the supplier would and would not say.'
      },
      {
        label: 'Alignment with other policies',
        rule: 'Data governance for AI is aligned with the organisation’s Data Classification & Handling and Privacy policies, not managed separately from them.',
        because: 'Personal information does not lose its protections by being used to train something.'
      }
    ],
    roles: [
      {
        role: 'AI system owner',
        responsibility: 'Accountable for the data used by their system: its basis for use, its quality assessment and its documentation.'
      },
      {
        role: 'Data preparers',
        responsibility: 'Record preparation and labelling decisions, and raise representativeness concerns before deployment.'
      },
      {
        role: 'Privacy contact',
        responsibility: 'Confirms the basis for using personal information for an AI purpose, and whether a DPIA is required.'
      }
    ],
    exceptions: 'Using personal information for AI development beyond its original collection purpose requires the privacy contact\'s assessment and, where required, a DPIA — it is not something a project can decide for itself.',
    nonCompliance: 'Using data in an AI system without an established basis, or without documenting its source, is a management-system nonconformity and may also be a privacy breach requiring assessment.',
    relatedDocuments: [
      'AI System Lifecycle Policy',
      'Data Classification & Handling Policy',
      'Record of Processing Activities & Data Handling Procedure',
      'Data Protection Impact Assessment (DPIA) Process'
    ],
    reviewCadence: '{{Interval:document-review}}, or when the organisation’s AI data sources or handling practices change materially.',
    controls: ['AI.4.3', 'AI.7.2', 'AI.7.3', 'AI.7.4', 'AI.7.5', 'AI.7.6'],
    frameworks: ['iso42001']
  },
  {
    id: 'ai-transparency-policy',
    title: 'AI Transparency & Information Policy',
    purpose: 'This policy sets out what the organisation tells the people affected by its AI systems, and what information it provides to users and other interested parties, so that AI is used transparently and its outputs can be understood and challenged. It satisfies the ISO/IEC 42001 Annex A controls for information for interested parties.',
    scope: 'Applies to every AI system within the AIMS scope that interacts with, makes decisions about, or produces output relied on by people inside or outside the organisation.',
    whyItMatters: 'Transparency is what gives a person affected by an AI system somewhere to go. Being told "the system decided" with no explanation and no route to a human is the outcome this policy exists to prevent, and it is the thing that turns an ordinary error into a complaint or a regulatory matter.\n\nFor you the practical points are small but specific: do not let people believe they are talking to a person when they are not, and know how someone contests an outcome before you put a system in front of them.',
    inPractice: [
      'You are deploying a chatbot or automated responder. Make it clear it is automated, at the start rather than in a footer.',
      'A customer asks why a decision went the way it did. Do not improvise an explanation of the model — use the defined route, because a wrong explanation is worse than a delayed one.',
      'An AI system behaves in a way that could have harmed someone. Report it through the incident process; AI incidents follow the same route as security incidents.'
    ],
    policyStatements: [
      {
        label: 'Telling people about AI',
        rule: 'People are informed when they are interacting with an AI system rather than a human and, where an AI system materially affects them, are told in plain terms what it does.',
        because: 'Discovering undisclosed automation after the fact damages trust far more than the automation itself ever would.'
      },
      {
        label: 'Information for users',
        rule: 'Users of an AI system are given the information they need to use it appropriately — its intended purpose, its limitations, and the level of human oversight that applies.',
        because: 'Misuse of AI systems is usually a documentation failure rather than a user failure.'
      },
      {
        label: 'Explaining decisions',
        rule: 'Where an AI system makes or influences a decision affecting an individual, there is a defined way for that person to seek an explanation or to challenge the outcome.',
        because: 'Recourse is what makes an automated decision acceptable, and increasingly what makes it lawful.'
      },
      {
        label: 'Keeping information current',
        rule: 'Information provided to users and interested parties is accurate and kept current as the AI system changes.',
        because: 'Documentation describing a previous version of a system misleads more effectively than none, because it is trusted.'
      },
      {
        label: 'AI incidents',
        rule: 'Significant AI incidents — harmful, unsafe or seriously unexpected behaviour — are communicated to affected parties and, where required, reported externally, in line with the incident response process.',
        because: 'AI incidents affect the people subject to the system, who will not learn of them any other way.'
      },
      {
        label: 'External reporting',
        rule: 'Any external reporting obligations that apply to the organisation’s AI systems are identified and met.',
        because: 'AI-specific reporting duties are emerging quickly and are easy to miss because they sit outside established compliance calendars.'
      }
    ],
    roles: [
      {
        role: 'AI system owner',
        responsibility: 'Maintains user-facing information about the system, and the explanation and challenge route for affected individuals.'
      },
      {
        role: 'AIMS manager',
        responsibility: 'Identifies applicable external reporting obligations and confirms they are met.'
      },
      {
        role: 'All personnel',
        responsibility: 'Do not represent AI output as human, and route explanation requests through the defined channel.'
      }
    ],
    exceptions: 'Withholding detail about how a system works may be justified where disclosure would enable the system to be gamed or would reveal genuinely confidential information — but never to the point of removing the individual\'s route to an explanation and a human review. Any such limitation is approved by the executive sponsor and recorded.',
    nonCompliance: 'Presenting AI output as human, or deploying a system affecting individuals with no route to challenge it, is a management-system nonconformity and is escalated to the executive sponsor.',
    relatedDocuments: [
      'AI Policy',
      'AI System Impact Assessment Process',
      'Incident Response Plan',
      'PII Principal Rights Procedure'
    ],
    reviewCadence: '{{Interval:document-review}}, or when the organisation’s AI systems or the transparency obligations that apply to them change.',
    controls: ['AI.8.2', 'AI.8.3', 'AI.8.4', 'AI.8.5'],
    frameworks: ['iso42001']
  },
  {
    id: 'ai-concerns-incidents-procedure',
    title: 'AI Concerns & Incidents Procedure',
    purpose: 'This procedure sets out how concerns and incidents involving AI systems are raised, triaged, handled and learned from, whether the system is built by the organisation or bought in from a supplier. It supports the ISO/IEC 42001 Annex A controls for reporting concerns about AI systems, external reporting and communication of incidents, and works alongside the Incident Response Plan rather than replacing it.',
    scope: 'Applies to every AI system within the AIMS scope, including AI tools bought in from suppliers, and to everyone who uses, operates or is affected by them.',
    whyItMatters: 'AI systems do not report their own failures. A wrong answer that was relied on, a tool that produced something biased, or client information typed into a tool that was not approved will usually only be found by the person who saw it, and only if they know where to say so.\n\nFor you the practical consequence is simple: if something an AI tool did looks wrong, unsafe or unfair, or you put information into one that you should not have, say so through the channel in this procedure. Raising it is expected and is never held against you.',
    inPractice: [
      'An AI tool gives an answer that looks wrong or unfair about a person. Report it, even as a single example, and keep the prompt and the output.',
      'You realise you pasted client information into a tool that is not approved. Report it straight away, because the earlier it is known the more can be done about it.',
      'A supplier tells the organisation that its AI feature changed or had a fault. Pass the notice on to the AI system owner so it is assessed and recorded.'
    ],
    policyStatements: [
      {
        label: 'Reporting channel',
        rule: 'A defined channel exists for anyone to raise a concern about an AI system, and it is made known to personnel and, where relevant, to customers and other affected people. The channel is: {{aiConcernsChannel}}',
        because: 'A concern that has nowhere to go is never raised, and the people best placed to notice are the ones using the system.'
      },
      {
        label: 'No reprisal',
        rule: 'Raising a concern in good faith is never penalised, including a concern about a system the person introduced or a mistake the person made.',
        because: 'People who fear blame report late or not at all.'
      },
      {
        label: 'Triage',
        rule: 'Each report is recorded, assessed by the AI system owner and the person accountable for the AIMS, and classed as a concern, an incident or a significant incident, with the reasoning recorded.',
        because: 'Consistent classification decides who must be told and how fast, and gives an auditor a record to test.'
      },
      {
        label: 'What counts as an AI incident',
        rule: 'An AI incident includes harmful, unsafe, biased or seriously unexpected output that was relied on, personal or confidential information disclosed through an AI system, and use of an AI system outside its approved purpose.',
        because: 'Naming the cases removes the argument about whether something is reportable.'
      },
      {
        label: 'Containment',
        rule: 'Where an AI system is causing harm, the AI system owner may suspend its use immediately, and the suspension is recorded and reviewed.',
        because: 'The ability to switch a system off quickly is the control that limits harm.'
      },
      {
        label: 'Suppliers',
        rule: 'Where an AI system is supplied by a third party, the supplier is notified of a fault or incident affecting it, and supplier notices about faults, model changes or incidents are passed to the AI system owner and assessed.',
        because: 'The organisation depends on the supplier for the model, so neither side can resolve a problem alone.'
      },
      {
        label: 'Telling others',
        rule: 'Affected individuals, customers, and where required regulators are told of a significant AI incident, and the obligations that apply to the organisation are identified and recorded in advance.',
        because: 'Reporting duties for AI are emerging quickly and are easy to miss because they sit outside established compliance calendars.'
      },
      {
        label: 'Learning',
        rule: 'Each incident is closed with a recorded root cause and lessons learned, and any action raised, and reports and incidents are reviewed {{cadence:management-review}} for patterns that should change the AI policy, the register or the controls.',
        because: 'The value of a reporting channel is the improvements that come from it, and a handful of minor reports is the healthiest evidence it works.'
      }
    ],
    roles: [
      {
        role: 'AI system owner',
        responsibility: 'Triages reports about the system, decides on containment, and records the outcome and actions.'
      },
      {
        role: 'AIMS manager',
        responsibility: 'Keeps the reporting channel working and known, maintains the record of external reporting obligations, and reports patterns to management review.'
      },
      {
        role: 'All personnel',
        responsibility: 'Raise concerns and incidents promptly through the channel, and keep the evidence.'
      }
    ],
    exceptions: 'No exception applies to reporting. A report may be made anonymously where the channel allows it. Where an incident also involves a personal data breach, the Incident Response Plan and the organisation’s privacy obligations apply at the same time.',
    nonCompliance: 'Failing to report a known AI incident, or penalising someone for raising a concern, is addressed through the disciplinary process and raised as a nonconformity.',
    relatedDocuments: [
      'AI Policy',
      'Incident Response Plan',
      'AI Transparency & Information Policy',
      'AI Acceptable Use Policy'
    ],
    reviewCadence: '{{Interval:document-review}}, or when the reporting channel, the AI systems in use or the external reporting obligations change.',
    controls: ['AI.3.3', 'AI.8.3', 'AI.8.4'],
    frameworks: ['iso42001']
  },
  {
    id: 'ai-supplier-assessment-procedure',
    title: 'AI Supplier Assessment Procedure',
    purpose: 'This procedure sets out how the organisation assesses, approves and reviews suppliers of AI systems and AI components, including AI features added to tools it already uses. It supports the ISO/IEC 42001 Annex A controls for suppliers, the allocation of responsibilities between the organisation and its AI providers, and the acquisition of data, and builds on the Supplier Security Policy rather than creating a parallel process.',
    scope: 'Applies to every supplier that provides an AI system, an AI model or an AI feature to the organisation, whether bought as a product, used as a service or switched on inside an existing tool.',
    whyItMatters: 'Most organisations now use AI through suppliers, and many suppliers add AI features to tools that were already approved. The risk sits in what the supplier does with the information put into the tool, and in changes the supplier makes without telling anyone.\n\nFor you the practical consequence is that a new AI tool, or a new AI feature in an existing tool, is assessed before it is used for anything that matters. Ask the AI system owner first; the assessment is short for low-risk use.',
    inPractice: [
      'You want to start using an AI tool you found. Ask the AI system owner to run the assessment first, and use only test content until it is approved.',
      'A tool you already use announces a new AI feature. Tell the AI system owner, because the feature may use information in ways the earlier approval did not cover.',
      'A supplier asks to change its terms or its model. Pass the notice on so the change is assessed rather than accepted by default.'
    ],
    policyStatements: [
      {
        label: 'Identifying AI suppliers',
        rule: 'Suppliers that provide AI systems or AI features are identified and flagged in the supplier register, including suppliers that have added AI to a tool already in use.',
        because: 'A supplier that is not recognised as an AI supplier is never assessed as one.'
      },
      {
        label: 'Assessment before use',
        rule: 'An AI supplier is assessed before its system is used, in proportion to the sensitivity of the information involved and the effect of its output on people, and the decision to approve is recorded.',
        because: 'Proportionate assessment keeps low-risk use quick while giving high-risk use the attention it needs.'
      },
      {
        label: 'What the assessment covers',
        rule: 'The assessment covers the supplier’s security assurance, whether it uses the organisation’s inputs to train its models and on which plan, where information is processed and stored, its subprocessors, how it notifies incidents and model changes, and what documentation it provides about the system.',
        because: 'These are the points on which AI suppliers differ most, and which determine what happens to the organisation’s information.'
      },
      {
        label: 'Contract and terms',
        rule: 'The contract or terms of use for an AI supplier are checked for restrictions on training with the organisation’s data, notice of material changes to the system, incident notification and the split of responsibilities between supplier and organisation, and the terms relied on are recorded with the date they were checked.',
        because: 'Supplier terms change, so an approval is only as good as the date on which the terms were read.'
      },
      {
        label: 'Responsibilities',
        rule: 'For each AI supplier the split of responsibilities is recorded, including who configures the system, who monitors its output, who handles incidents and complaints, and who answers regulators.',
        because: 'Failures happen at the boundary where each side assumes the other is responsible.'
      },
      {
        label: 'Review',
        rule: 'AI suppliers are reviewed {{cadence:supplier-review}} and when the supplier announces a material change to its system or terms, and the outcome is recorded.',
        because: 'AI systems change under the customer more often than conventional software does.'
      },
      {
        label: 'Exit',
        rule: 'Where an AI supplier is withdrawn or replaced, access is removed and the organisation’s information held by the supplier is retrieved or deleted, and the register entry is updated.',
        because: 'Information left with a former supplier is still the organisation’s risk.'
      }
    ],
    roles: [
      {
        role: 'AI system owner',
        responsibility: 'Runs the assessment for the system, records the decision and the terms relied on, and keeps the supplier’s entry current.'
      },
      {
        role: 'AIMS manager',
        responsibility: 'Maintains the AI supplier flag in the supplier register and reports AI supplier risk to management review.'
      },
      {
        role: 'Executive sponsor',
        responsibility: 'Approves AI suppliers that handle sensitive information or whose output affects individuals.'
      }
    ],
    exceptions: 'Evaluating an unassessed AI system with synthetic or public content only is allowed under the AI Acceptable Use Policy. Any other use before the assessment is complete requires the executive sponsor’s written approval, is limited to content that is not sensitive, carries a completion date, and is recorded.',
    nonCompliance: 'Using an AI system that has not been assessed for sensitive information is addressed through the disciplinary process where deliberate and is otherwise raised as a nonconformity.',
    relatedDocuments: [
      'AI Policy',
      'Supplier Security Policy',
      'AI Data Governance Policy',
      'AI Acceptable Use Policy'
    ],
    reviewCadence: '{{Interval:document-review}}, or when the AI suppliers in use or their terms change materially.',
    controls: ['AI.10.2', 'AI.10.3', 'AI.7.3'],
    frameworks: ['iso42001']
  },
  {
    id: 'ai-objectives-metrics',
    title: 'AI Objectives & Metrics',
    purpose: 'This document sets the measurable objectives the organisation pursues for the responsible development and use of AI, and the metrics used to monitor how well the AI management system is performing. It satisfies the ISO/IEC 42001 Clause 6.2 (objectives) and Clause 9.1 (monitoring and measurement) requirements, together with its Annex A objectives controls.',
    scope: 'Applies to the AI management system and the objectives set for it. The specific objectives and targets must be set by the organisation.',
    whyItMatters: 'Objectives and measures are how the organisation can show that its AI governance is working rather than only written down. A short list that someone actually reads is worth more than a long one nobody opens.\n\nIf you own an objective, your part is to say how it will be measured, keep the measure up to date and tell management when it is slipping.',
    inPractice: [
      'You are asked to own an AI objective. Agree what will be measured, how often it is looked at, and what resources you need.',
      'A measure is going the wrong way. Say so before the next management review, and raise a corrective action if it points to a gap.',
      'An objective is no longer relevant because AI use has changed. Ask for it to be revised or retired, with the reason recorded.'
    ],
    policyStatements: [
      {
        label: 'Setting objectives',
        rule: 'Objectives for the responsible development and use of AI are set that are measurable where practicable, consistent with the AI Policy, take account of applicable requirements, and are aligned to the organisation’s highest AI risks. The examples of AI objectives in Annex C of ISO/IEC 42001 are considered when setting them.',
        because: 'An unmeasurable AI objective cannot be shown to have been met, which is what Clause 6.2 asks for.'
      },
      {
        label: 'What each objective records',
        rule: 'Each objective records what will be achieved, what resources it needs, who is responsible, when it is due, and how the result will be evaluated.',
        because: 'An objective without resources, an owner and an evaluation method is a statement of intent.'
      },
      {
        label: 'Metrics',
        rule: 'Performance is measured using defined metrics — for example: the proportion of in-scope AI systems with a completed impact assessment; the number of AI systems in operation without current documentation; AI-related concerns raised and their resolution time; and monitoring alerts for model drift or unexpected behaviour.',
        because: 'These measure whether governance is actually operating, which is different from measuring whether the models perform well.'
      },
      {
        label: 'Producing metrics',
        rule: 'Metrics are produced on a defined cadence and reviewed by the person accountable for the AIMS.',
        because: 'A metric collected but unread satisfies nothing, and Clause 9.1 asks for evaluation rather than collection.'
      },
      {
        label: 'Corrective action',
        rule: 'Where a metric shows the AIMS underperforming — for example an AI system running without an impact assessment — a corrective action is raised and tracked to closure.',
        because: 'A known governance gap with no action attached is a documented decision to tolerate it.'
      },
      {
        label: 'Communicating objectives',
        rule: 'The AI objectives are communicated to the people responsible for them and to the personnel whose work they affect, and the communication is recorded.',
        because: 'An objective only its owner has seen is unlikely to be met, and Clause 6.2 asks for objectives to be communicated.'
      },
      {
        label: 'Management review',
        rule: 'Objectives and metrics are a standing input to management review, and are revised when met, superseded, or when the organisation’s AI use or risk profile changes.',
        because: 'AI use changes quickly, so objectives set against last year\'s estate measure the wrong things.'
      }
    ],
    roles: [
      {
        role: 'Executive sponsor',
        responsibility: 'Approves the AI objectives and reviews performance against them at management review.'
      },
      {
        role: 'AIMS manager',
        responsibility: 'Maintains this document, collects the measurements and reports trends.'
      },
      {
        role: 'Objective owners',
        responsibility: 'Named per objective; accountable for the plan and the accuracy of its measurement.'
      }
    ],
    exceptions: 'An objective that becomes unachievable or irrelevant is formally revised or retired at management review with the reason recorded, rather than quietly dropped or left standing unmet.',
    nonCompliance: 'An objective going unmeasured for a full review cycle, or a reported measurement known to be inaccurate, is a management-system nonconformity raised as a corrective action.',
    relatedDocuments: [
      'AI Policy',
      'AI Risk Management Framework',
      'AI Management System Scope',
      'Information Security Objectives & Metrics'
    ],
    reviewCadence: '{{Interval:document-review}}, and at each management review, or when an objective is met or superseded.',
    controls: ['AI.6.1.2', 'AI.9.3'],
    frameworks: ['iso42001']
  },
  {
    id: 'ropa-data-handling-procedure',
    title: 'Record of Processing Activities & Data Handling Procedure',
    purpose: 'This document sets out how the organisation identifies and documents its purposes for processing personal information (PII), and the data-minimisation, accuracy and retention discipline that applies once it is collected. The Record of Processing Activities (RoPA) it establishes is the foundational register of ISO/IEC 27701 — almost every other privacy control depends on it existing and being current.',
    scope: 'Applies to all personal information the organisation processes as controller, across every system and process that handles it, including Microsoft 365.',
    whyItMatters: 'The record of processing is the map everything else in privacy depends on. Answering a rights request, assessing a breach, or telling a customer where their data goes all start with knowing what processing exists — and an organisation that cannot answer that is slow at exactly the moments where speed is a legal obligation.\n\nWhat it asks of you is narrow: if you start doing something new with personal information, or start using a new system that holds it, say so. New processing that nobody records is the main way the map goes out of date.',
    inPractice: [
      'You start using a new system, spreadsheet or supplier that holds personal information. Tell the privacy contact so the record is updated — this is the single most common gap.',
      'You are asked to use existing customer data for something new. Check the recorded purpose first; a different purpose usually needs a fresh basis.',
      'You export personal information for a piece of analysis. Delete the export when you are done — a copy nobody is tracking is outside retention and invisible in a breach.'
    ],
    policyStatements: [
      {
        label: 'Record of processing',
        rule: 'Every processing activity involving personal information is identified and documented in the RoPA — its purpose, the categories of PII and individuals involved, and the lawful basis relied on — maintained as a controlled register in this console.',
        because: 'The record is the only artefact that can answer a regulator, a customer or a breach assessment about what the organisation actually does with personal data.'
      },
      {
        label: 'Specific purposes',
        rule: 'Purposes are specific enough to test against (“payroll administration”, not “business operations”), because every downstream privacy control keys off the stated purpose.',
        because: 'A vague purpose permits anything, which means it constrains nothing and cannot be assessed.'
      },
      {
        label: 'Collection limits',
        rule: 'Collection is limited to what is adequate and relevant to the stated purpose, and processing does not extend beyond that purpose without a fresh lawful basis or consent.',
        because: 'Purpose creep happens through a series of individually reasonable decisions, none of which anyone would defend as a whole.'
      },
      {
        label: 'Accuracy',
        rule: 'Personal information is kept accurate and up to date, with a way for individuals and internal processes to flag and correct inaccuracies.',
        because: 'Decisions made on inaccurate personal information harm the individual concerned and are difficult to unwind.'
      },
      {
        label: 'Retention',
        rule: 'Retention periods are defined per category of personal information and enforced — PII is de-identified or disposed of once its purpose is fulfilled, and temporary files created while processing it are cleared within a defined period.',
        because: 'Retention is where most organisations quietly fail: data accumulates by default and nothing prompts its removal.'
      },
      {
        label: 'Secure disposal',
        rule: 'Personal information and the media holding it are disposed of securely at the end of retention, and PII sent over data networks is protected so it reaches only its intended destination.',
        because: 'Disposal and transmission are the two points where data leaves the organisation\'s controlled environment.'
      },
      {
        label: 'Processor contracts',
        rule: 'Contracts with any processor engaged to handle personal information on the organisation’s behalf include appropriate data protection terms, and responsibilities are documented explicitly where PII is jointly controlled with another party.',
        because: 'Accountability does not transfer with the data, so an undocumented arrangement leaves the organisation answerable for something it cannot direct.'
      },
      {
        label: 'Review',
        rule: 'The RoPA is reviewed {{cadence:document-review}}, and updated whenever a new processing activity, system or PII category is introduced.',
        because: 'A record that lags reality is worse than none, because it is relied on during a breach assessment when there is no time to verify it.'
      },
      {
        label: 'Minimisation objectives',
        rule: 'Objectives for keeping personal information to the minimum are set and recorded, for example what the organisation will not collect and when it removes or de-identifies data, and are reviewed with the record of processing.',
        because: 'Minimisation does not happen on its own, and an objective is what an auditor can test it against.'
      }
    ],
    roles: [
      {
        role: 'Privacy contact / officer',
        responsibility: 'Owns the RoPA, reviews it {{cadence:document-review}}, and assesses new processing activities as they are raised.'
      },
      {
        role: 'Process and system owners',
        responsibility: 'Notify the privacy contact of new or changed processing, and own retention enforcement in their systems.'
      },
      {
        role: 'All personnel',
        responsibility: 'Collect only what is needed, use it for the recorded purpose, and avoid creating untracked copies.'
      }
    ],
    exceptions: 'Retaining personal information beyond its defined period requires a documented reason — a legal hold or a live dispute, for example — recorded against the retention schedule with a review date, rather than an indefinite extension.',
    nonCompliance: 'Processing personal information outside a recorded purpose, or without a lawful basis, may be a regulatory breach as well as a policy breach and is escalated to the privacy contact immediately.',
    relatedDocuments: [
      'Privacy Policy',
      'PII Principal Rights Procedure',
      'Data Classification & Handling Policy',
      'International PII Transfer Policy'
    ],
    reviewCadence: '{{Interval:document-review}}, or whenever a new processing activity, system or category of personal information is introduced.',
    controls: ['A.1.2.2', 'A.1.2.3', 'A.1.2.7', 'A.1.2.8', 'A.1.2.9', 'A.1.4.2', 'A.1.4.3', 'A.1.4.4', 'A.1.4.5', 'A.1.4.6', 'A.1.4.7', 'A.1.4.8', 'A.1.4.9', 'A.1.4.10'],
    frameworks: ['iso27701']
  },
  {
    id: 'pii-principal-rights-procedure',
    title: 'PII Principal Rights Procedure',
    purpose: 'This procedure sets out how the organisation meets the rights of the individuals (“PII principals”) whose personal information it holds — being told what is collected and why, accessing, correcting or erasing their information, objecting to its use, and understanding decisions made about them by automated means.',
    scope: 'Applies to every request an individual makes about their own personal information, and to every system holding personal information the request could touch.',
    whyItMatters: 'People have rights over their own information, and those rights come with deadlines that start the moment the request is made — not when it reaches the right person, and not when it arrives in the right format.\n\nThat is why the most important thing here applies to everyone rather than just the privacy team: recognise a request and pass it on the same day. A request does not have to be formal, use the right words, or come through the right channel to be valid. It can arrive in a support chat or on a phone call, and it counts.',
    inPractice: [
      'A customer mentions in passing that they want to know what you hold about them. That is an access request. Pass it on the same day rather than answering informally.',
      'Someone asks to be deleted. Do not action it yourself in the one system you can see — deletion has to reach every system, and partial deletion is worse than none because it looks complete.',
      'Someone withdraws consent to marketing. Route it properly, because withdrawal has to reach every system relying on that consent, not just the one they mentioned it in.'
    ],
    policyStatements: [
      {
        label: 'Notice',
        rule: 'Individuals are told, at or before collection, what personal information is being collected, why, and how to exercise their rights over it.',
        because: 'Rights nobody has been told about are rights nobody can use, and transparency at collection cannot be applied retrospectively.'
      },
      {
        label: 'Request channel',
        rule: 'A single, well-publicised channel exists for individuals to make a privacy request, and every request is logged, acknowledged, and actioned within the timeframe applicable under the relevant privacy law.',
        because: 'Statutory deadlines run from receipt, so a request sitting unrouted in a personal mailbox is already consuming the clock.'
      },
      {
        label: 'Access requests',
        rule: 'Access requests are fulfilled by providing the individual a copy of the personal information the organisation holds about them, in an understandable form.',
        because: 'A response the individual cannot interpret does not discharge the obligation.'
      },
      {
        label: 'Correction and erasure',
        rule: 'Correction and erasure requests are actioned across every system holding the information, and any third party the information was previously disclosed to is notified of the correction, deletion or restriction, where required.',
        because: 'Partial deletion leaves the data in circulation while creating a record suggesting it was handled.'
      },
      {
        label: 'Consent and objection',
        rule: 'Individuals are given a clear way to withdraw or change previously given consent, and to object to processing carried out on another lawful basis; an objection is honoured unless the organisation has an overriding lawful ground to continue.',
        because: 'Consent that cannot practically be withdrawn was never freely given.'
      },
      {
        label: 'Automated decisions',
        rule: 'Where a decision about an individual is made solely by automated means and significantly affects them, the individual is told this is happening and given meaningful information about the logic involved.',
        because: 'Automated decisions without explanation or recourse are the specific harm both privacy and AI regulation target.'
      },
      {
        label: 'Records',
        rule: 'Every request and its outcome is recorded, so the organisation can demonstrate it consistently meets its obligations to PII principals, not just occasionally.',
        because: 'Compliance is demonstrated by the pattern across all requests, which only a record can show.'
      },
      {
        label: 'Obligations to individuals',
        rule: 'The obligations the organisation owes to individuals, whether from law, contracts or its own commitments, are identified and recorded, and each has a way of being met.',
        because: 'A right that has not been identified has no process behind it, and the first request exposes that.'
      },
      {
        label: 'Identity checks',
        rule: 'Before personal information is disclosed, changed or deleted at an individual’s request, the organisation takes reasonable steps to confirm that the person asking is the person the information is about, asking for no more than is needed.',
        because: 'Giving one person’s information to someone pretending to be them is itself a breach.'
      },
      {
        label: 'Complaints',
        rule: 'An individual can complain about how their personal information is handled, the complaint is recorded and answered in writing, and the individual is told they can take it to the regulator if they remain unsatisfied.',
        because: 'A complaint with no route onward is one the individual is likely to take to the regulator unprompted.'
      }
    ],
    roles: [
      {
        role: 'Privacy contact / officer',
        responsibility: 'Owns the request channel, logs and acknowledges requests, coordinates fulfilment across systems, and tracks the deadline.'
      },
      {
        role: 'System owners',
        responsibility: 'Locate, extract, correct or delete personal information in their systems when asked, within the time the privacy contact specifies.'
      },
      {
        role: 'All personnel',
        responsibility: 'Recognise a rights request however informally it arrives, and pass it to the privacy contact the same day.'
      }
    ],
    exceptions: 'Refusing or partially fulfilling a request — where an exemption applies, or where fulfilling it would disclose another individual\'s information — is decided by the privacy contact, recorded with its reasoning, and communicated to the individual with their route to complain.',
    nonCompliance: 'Failing to pass on a request, or actioning one partially without coordination, risks a regulatory breach and is escalated to the privacy contact immediately.',
    relatedDocuments: [
      'Privacy Policy',
      'Consent Management Procedure',
      'Record of Processing Activities & Data Handling Procedure',
      'AI Transparency & Information Policy'
    ],
    reviewCadence: '{{Interval:document-review}}, or whenever the organisation’s systems or the privacy law governing individual rights change materially.',
    controls: ['A.1.3.2', 'A.1.3.3', 'A.1.3.4', 'A.1.3.5', 'A.1.3.6', 'A.1.3.7', 'A.1.3.8', 'A.1.3.9', 'A.1.3.10', 'A.1.3.11'],
    frameworks: ['iso27701']
  },
  {
    id: 'consent-management-procedure',
    title: 'Consent Management Procedure',
    purpose: 'This procedure sets out when the organisation relies on consent as its lawful basis for processing personal information, how that consent is obtained and recorded, and how an individual can withdraw it.',
    scope: 'Applies to every processing activity where consent is the lawful basis relied on, including marketing communications, cookies and any optional data collection.',
    whyItMatters: 'Consent is only one of several lawful bases, and it is the most fragile: it has to be freely given, it can be withdrawn at any time, and if it was not properly obtained then everything relying on it is unsupported.\n\nThe practical implication is that consent should be used where it genuinely is a choice, and not stretched to cover things the person had no real option about. If you are building a form or a sign-up flow, that distinction is decided by you at design time.',
    inPractice: [
      'You are designing a sign-up form. Do not pre-tick the marketing box, and do not bundle marketing consent into accepting the terms — neither produces valid consent.',
      'Someone asks to stop receiving something. Treat it as a withdrawal and route it, rather than removing them from one list you happen to control.',
      'You are unsure whether consent is the right basis. Ask — often it is not, and using a more appropriate basis is both more robust and less work.'
    ],
    policyStatements: [
      {
        label: 'When consent is used',
        rule: 'Consent is used as the lawful basis only where it is the appropriate mechanism — genuinely optional, specific, and not a condition of receiving an unrelated service.',
        because: 'Consent that cannot realistically be refused is not consent, and everything relying on it is unsupported.'
      },
      {
        label: 'Informed consent',
        rule: 'Before consent is sought, the individual is told what they are consenting to, in plain language, separate from other terms they may be agreeing to at the same time.',
        because: 'Consent bundled into general terms cannot be shown to be specific or informed.'
      },
      {
        label: 'Clear affirmative action',
        rule: 'Consent is obtained through a clear, affirmative action — silence, pre-ticked boxes or inactivity are never treated as consent.',
        because: 'A pre-ticked box records the absence of an objection, which is a different thing from agreement.'
      },
      {
        label: 'Recording consent',
        rule: 'Each instance of consent is recorded — what was consented to, when, and how — so the organisation can demonstrate consent was actually given, not just assumed.',
        because: 'The burden of demonstrating consent falls on the organisation, and an unrecorded consent cannot be evidenced.'
      },
      {
        label: 'Withdrawing consent',
        rule: 'Individuals are given a way to withdraw consent that is as easy as the way they gave it, and withdrawal is actioned promptly across every system relying on that consent.',
        because: 'Withdrawal that is harder than granting undermines the validity of the original consent.'
      },
      {
        label: 'Stopping processing',
        rule: 'Where consent is the basis for a particular use of personal information, processing for that use stops once consent is withdrawn, without affecting processing that relies on a different, valid lawful basis.',
        because: 'Conflating the two either over-deletes data the organisation must keep, or ignores a withdrawal that should have taken effect.'
      }
    ],
    roles: [
      {
        role: 'Privacy contact / officer',
        responsibility: 'Decides whether consent is the appropriate basis, approves consent wording, and owns the consent record.'
      },
      {
        role: 'Process and system owners',
        responsibility: 'Implement consent capture and withdrawal in their systems, and action withdrawals promptly.'
      },
      {
        role: 'All personnel',
        responsibility: 'Route withdrawal requests properly rather than handling them locally.'
      }
    ],
    exceptions: 'Continuing to process after a withdrawal is permitted only where a different, valid lawful basis genuinely applies — identified and recorded by the privacy contact at the time, not asserted afterwards.',
    nonCompliance: 'Processing on the basis of consent that was not validly obtained, or continuing after withdrawal without another basis, may be a regulatory breach and is escalated immediately.',
    relatedDocuments: [
      'Privacy Policy',
      'PII Principal Rights Procedure',
      'Record of Processing Activities & Data Handling Procedure'
    ],
    reviewCadence: '{{Interval:document-review}}, or when the organisation introduces a new consent-based processing activity or its consent mechanism changes.',
    controls: ['A.1.2.4', 'A.1.2.5', 'A.1.3.5'],
    frameworks: ['iso27701']
  },
  {
    id: 'privacy-impact-assessment-process',
    title: 'Data Protection Impact Assessment (DPIA) Process',
    purpose: 'This document defines when and how the organisation assesses the privacy risk of a new or changed processing activity before it proceeds, so that privacy risks to individuals are identified and mitigated at design time rather than discovered afterwards.',
    scope: 'Applies to any new system, project or change that involves processing personal information, assessed proportionately to its privacy risk.',
    whyItMatters: 'A DPIA is the mechanism for thinking about risk to people before a project creates it, rather than after. It is not paperwork attached to a decision already taken — its value is entirely in being done early enough that the answer can still be "not like that".\n\nIf you are scoping something that involves personal information at scale, sensitive categories, or monitoring, this is the step that most affects whether the project causes harm later.',
    inPractice: [
      'You are planning something involving personal information at scale, sensitive categories, or monitoring of people. Raise a DPIA at design, not before launch.',
      'The assessment identifies a risk you cannot mitigate. That is a legitimate outcome — "do not proceed" and "proceed differently" are real answers, and finding that out early is the point.',
      'The project also involves an AI system. Say so, so the assessment looks at how the system uses personal information rather than leaving that to chance.'
    ],
    policyStatements: [
      {
        label: 'When a DPIA is needed',
        rule: 'A Data Protection Impact Assessment (DPIA) is triggered for any processing activity likely to result in higher privacy risk — for example large-scale processing, sensitive information categories, or systematic monitoring — before that processing begins.',
        because: 'The assessment can only influence design while the design is still open.'
      },
      {
        label: 'Describing the processing',
        rule: 'The assessment describes the processing, its purpose and lawful basis, and evaluates its necessity and proportionality against that purpose.',
        because: 'Necessity and proportionality are where most higher-risk processing genuinely fails, and they are skipped if not asked explicitly.'
      },
      {
        label: 'Risks to individuals',
        rule: 'Risks to individuals — from unauthorised access to loss of control over their own information — are identified and rated, using the same likelihood/consequence approach as the organisation’s general risk assessment.',
        because: 'The relevant risk is to the individual, not to the organisation, and using one method keeps the ratings comparable.'
      },
      {
        label: 'Mitigations and decision',
        rule: 'Mitigations are identified for each material risk, and the assessment records a clear decision to proceed, proceed with conditions, or not proceed, made by an accountable owner.',
        because: 'An assessment with no recorded decision leaves the project to proceed by default, which is the outcome it exists to prevent.'
      },
      {
        requiresFw: 'iso42001',
        label: 'AI systems',
        rule: 'Where an AI system is involved, the DPIA is coordinated with the AI System Impact Assessment Process rather than duplicating it — one assessment, viewed through both lenses.',
        because: 'Two overlapping assessments produce two partial answers and neither team reads the other\'s.'
      },
      {
        label: 'Records and review',
        rule: 'Completed assessments are retained as evidence, and a DPIA is revisited when the processing activity it covers changes materially.',
        because: 'An assessment describes the processing as designed, which stops being true as soon as it changes.'
      }
    ],
    roles: [
      {
        role: 'Privacy contact / officer',
        responsibility: 'Determines when a DPIA is required, facilitates it, and reviews the outcome before processing begins.'
      },
      {
        role: 'Project / processing owner',
        responsibility: 'Completes the assessment, implements the mitigations, and records the decision.'
      },
      {
        role: 'Executive sponsor',
        responsibility: 'Decides where a DPIA identifies high residual risk that cannot be mitigated.'
      }
    ],
    exceptions: 'There is no exception to completing a DPIA before higher-risk processing begins. Where a regulator must be consulted because high residual risk remains, that consultation happens before processing rather than alongside it.',
    nonCompliance: 'Beginning higher-risk processing without a completed DPIA is a regulatory exposure as well as a policy breach, and is escalated to the privacy contact and executive sponsor.',
    relatedDocuments: [
      'Record of Processing Activities & Data Handling Procedure',
      'AI System Impact Assessment Process',
      'Risk Management Framework',
      'Privacy Policy'
    ],
    reviewCadence: 'The process is reviewed {{cadence:document-review}}; individual assessments are revisited whenever the processing activity they cover changes materially.',
    controls: ['A.1.2.6'],
    frameworks: ['iso27701']
  },
  {
    id: 'international-transfer-policy',
    title: 'International PII Transfer Policy',
    purpose: 'This policy sets out how the organisation manages personal information that is transferred, stored or accessed across national borders, so that transfers have a lawful basis and are visible rather than an unplanned side effect of using cloud services.',
    scope: 'Applies to any personal information transferred outside the jurisdiction in which it was originally collected, including transfers arising from Microsoft 365 or other cloud services’ hosting locations.',
    whyItMatters: 'Most cross-border transfers are not deliberate decisions to send data overseas — they are the by-product of choosing a tool. A SaaS product hosted in another region is an overseas disclosure whether or not anyone thought of it that way.\n\nThat is why this policy matters to anyone adopting tools rather than only to the privacy team: the transfer happens at the moment of adoption, and the obligations attach then. In most cases the organisation stays accountable for what the overseas recipient does with the data.',
    inPractice: [
      'You are evaluating a new SaaS tool. Find out where it stores data before loading personal information into it — the hosting region is part of the assessment, not a detail.',
      'A supplier changes their hosting region or adds a subprocessor overseas. Pass it on; it changes the transfer position even though nothing on our side changed.',
      'You are asked to send personal information to an overseas office or partner. Check the basis first rather than after it has been sent.'
    ],
    policyStatements: [
      {
        label: 'Basis for transfer',
        rule: 'A basis for each cross-border transfer of personal information is identified before the transfer takes place: under the Australian Privacy Principles, reasonable steps to make sure the overseas recipient handles the information consistently with them, or one of the exceptions the principles allow; and, where other laws apply, a transfer mechanism those laws recognise, such as contract clauses or the individual’s informed consent.',
        because: 'The basis must exist before the transfer; establishing one afterwards does not make the transfer lawful in the meantime.'
      },
      {
        label: 'Transfer destinations',
        rule: 'A current list of the countries and organisations personal information may be transferred to is maintained, including transfers arising from the hosting locations of Microsoft 365 and any other cloud or SaaS providers used.',
        because: 'Most transfers arise from hosting decisions rather than deliberate sends, so a list covering only intentional transfers misses the majority.'
      },
      {
        label: 'Assessing recipients',
        rule: 'Recipients of transferred personal information are assessed for the privacy protections they apply, proportionate to the sensitivity of the information involved.',
        because: 'The obligation follows the data, so the recipient\'s practices become the organisation\'s exposure.'
      },
      {
        label: 'Disclosure log',
        rule: 'Disclosures of personal information to third parties, including cross-border recipients, are logged — the recipient, the information disclosed, and the legal basis for the disclosure.',
        because: 'Individuals can ask who their information has been disclosed to, and the answer has to come from a record rather than a recollection.'
      },
      {
        label: 'Legal requirements',
        rule: 'Where applicable law requires it — such as the Australian Privacy Principles’ requirements on overseas disclosure — the organisation takes reasonable steps to ensure an overseas recipient does not breach the individual’s privacy protections.',
        because: 'Under APP 8 the organisation generally remains accountable for the overseas recipient\'s handling, so the steps taken are what limit its liability.'
      },
      {
        label: 'Review',
        rule: 'The list of transfer destinations and their basis is reviewed {{cadence:document-review}}, and whenever a new cloud service, supplier or hosting location is introduced.',
        because: 'Providers change hosting regions and add subprocessors without the customer deciding anything.'
      }
    ],
    roles: [
      {
        role: 'Privacy contact / officer',
        responsibility: 'Determines the basis for each transfer, maintains the destination list, and reviews it {{cadence:document-review}}.'
      },
      {
        role: 'Relationship / system owners',
        responsibility: 'Report hosting locations and subprocessor changes for the services they own.'
      },
      {
        role: 'Anyone adopting a tool',
        responsibility: 'Establishes where the service stores data before placing personal information in it.'
      }
    ],
    exceptions: 'A transfer without an established basis is not permitted. Where a service\'s hosting arrangements cannot be determined, the service is not used for personal information until they can.',
    nonCompliance: 'Transferring personal information overseas without an identified basis may be a regulatory breach and is escalated to the privacy contact immediately.',
    relatedDocuments: [
      'Record of Processing Activities & Data Handling Procedure',
      'Supplier Security Policy',
      'Privacy Policy',
      'PII Processor Obligations Policy'
    ],
    reviewCadence: '{{Interval:document-review}}, or whenever a new cross-border processing arrangement, supplier or hosting location is introduced.',
    controls: ['A.1.5.2', 'A.1.5.3', 'A.1.5.4', 'A.1.5.5', 'APP8.1'],
    frameworks: ['iso27701', 'privacyact']
  },
  {
    id: 'pii-processor-obligations-policy',
    title: 'PII Processor Obligations Policy',
    purpose: 'This policy applies only where the organisation processes personal information on behalf of a customer — for example as a SaaS or service provider — rather than as controller of its own data. It sets out the additional obligations ISO/IEC 27701:2025 Annex A (Table A.2, controls for PII processors) places on an organisation acting as a PII processor.',
    scope: 'Applies to every engagement where the organisation processes personal information on a customer’s instructions, and to the systems and subcontractors involved in that processing.',
    whyItMatters: 'This policy applies where the organisation handles personal information on a customer\'s behalf rather than for its own purposes — as a service provider. In that role the rules are different and, in some respects, stricter: the data is not ours to make decisions about.\n\nThe practical test is simple. If a use is not covered by the customer\'s instructions or the contract, the answer is no until the customer says otherwise — including uses that would obviously benefit them.',
    inPractice: [
      'Someone suggests using customer data to improve the product, train a model, or build a case study. Check the contract first; a benefit to the customer is not the same as an instruction from them.',
      'You want to bring in a new subcontractor who would touch customer data. That needs the customer\'s prior authorisation, not just an internal approval.',
      'A customer instruction looks like it might breach data protection law. Say so before carrying it out — that notification is itself an obligation.'
    ],
    policyStatements: [
      {
        label: 'Customer instructions',
        rule: 'Personal information is processed only on the customer’s documented instructions and only for the purposes agreed in the customer contract — never repurposed for the organisation’s own marketing or advertising without the customer’s explicit instruction.',
        because: 'As processor the organisation has no independent purpose of its own, so any use outside instructions is unauthorised however reasonable it seems.'
      },
      {
        label: 'Unlawful instructions',
        rule: 'If an instruction from the customer would require processing that infringes applicable data protection law, the customer is notified before that instruction is carried out.',
        because: 'Following an unlawful instruction does not transfer liability, and the notification is a distinct obligation in its own right.'
      },
      {
        label: 'Customer agreement',
        rule: 'The customer agreement sets out both parties’ obligations for the personal information being processed, and records of processing carried out on the customer’s behalf are maintained and available to the customer.',
        because: 'The customer is accountable to the individuals and cannot discharge that without a record of what was done on their behalf.'
      },
      {
        label: 'Subcontractors',
        rule: 'Subcontractors engaged to process personal information on the customer’s behalf are disclosed to the customer, and a new subcontractor is engaged only with the customer’s prior authorisation — with the customer able to object to a proposed change.',
        because: 'Undisclosed subprocessing removes the customer\'s ability to assess their own supply chain, which they remain accountable for.'
      },
      {
        label: 'End of contract',
        rule: 'Personal information processed on the customer’s behalf is disposed of, returned or transferred securely at the end of the engagement, using a policy disclosed to the customer in advance.',
        because: 'Retention past the engagement is processing without instruction, and the customer needs to know the arrangement before it applies.'
      },
      {
        label: 'Disclosure requests',
        rule: 'Legally binding requests to disclose personal information processed on a customer’s behalf are notified to the customer where permitted, and any disclosure legally required is recorded and limited to what the law requires.',
        because: 'The customer may have grounds to challenge a request the processor cannot, and over-disclosure is not protected by the compulsion.'
      },
      {
        label: 'Cross-border transfers',
        rule: 'Cross-border transfers of personal information processed on a customer’s behalf follow the same lawful-basis and destination-list discipline as the organisation’s own transfers, disclosed to the customer.',
        because: 'The customer inherits the transfer exposure and cannot assess it without knowing where the data goes.'
      },
      {
        label: 'Information for customers',
        rule: 'The customer is given the information it needs to show that it meets its own obligations, such as the security measures in place, the subcontractors used, and any assessment or audit reports the organisation holds.',
        because: 'The customer remains accountable to the individuals and regulators, and cannot answer them without the processor’s help.'
      },
      {
        label: 'Help with individuals’ requests',
        rule: 'The customer is given the means to meet its obligations to the individuals concerned, such as finding, correcting, returning or deleting an individual’s information, and a request received directly from an individual is passed to the customer rather than answered by the organisation.',
        because: 'Only the controller decides how a request is answered, and answering it from the processor side can contradict the customer.'
      },
      {
        label: 'Temporary files',
        rule: 'Temporary files, exports and copies created while processing a customer’s personal information are deleted within the period the organisation has set, and are not kept as a working archive.',
        because: 'Copies made for convenience are processing the customer never instructed and cannot see.'
      },
      {
        label: 'Transmission',
        rule: 'A customer’s personal information sent over a network is protected so that it reaches only its intended destination, using the methods agreed with the customer.',
        because: 'Transmission is a point where the data leaves the environment the customer has assessed.'
      }
    ],
    roles: [
      {
        role: 'Privacy contact / officer',
        responsibility: 'Owns processor obligations, the subprocessor disclosure list, and the response to legally binding disclosure requests.'
      },
      {
        role: 'Account / relationship owners',
        responsibility: 'Ensure customer instructions are documented, and raise any proposed use not covered by the contract.'
      },
      {
        role: 'Product and engineering',
        responsibility: 'Do not use customer personal information for development, training or analytics without a documented instruction permitting it.'
      }
    ],
    exceptions: 'Any use of customer personal information beyond documented instructions requires the customer\'s explicit written instruction. Internal convenience, product improvement and anonymisation intentions are not exceptions to this.',
    nonCompliance: 'Processing customer personal information outside instructions is a contractual and potentially regulatory breach, escalated immediately to the privacy contact and the account owner.',
    relatedDocuments: [
      'Record of Processing Activities & Data Handling Procedure',
      'International PII Transfer Policy',
      'Supplier Security Policy',
      'AI Data Governance Policy'
    ],
    reviewCadence: '{{Interval:document-review}}, or whenever the organisation takes on a new processor engagement or subcontractor arrangement.',
    controls: ['A.2.2.2', 'A.2.2.3', 'A.2.2.4', 'A.2.2.5', 'A.2.2.6', 'A.2.2.7', 'A.2.3.2', 'A.2.4.2', 'A.2.4.3', 'A.2.4.4', 'A.2.5.2', 'A.2.5.3', 'A.2.5.4', 'A.2.5.5', 'A.2.5.6', 'A.2.5.7', 'A.2.5.8', 'A.2.5.9'],
    frameworks: ['iso27701']
  },
  /* ── DISP / IRAP: the system-level documents the ISM expects (1.291.0).
     Each is written around what the ISM says the document must cover,
     names no frequency or person (those come from the cadence settings
     and the system questions), and is offered only to a tenant that
     holds DISP/IRAP. ISM text is © Commonwealth of Australia, CC BY 4.0. */
  {
    id: 'cyber-security-incident-response-plan',
    title: 'Cyber Security Incident Response Plan (system)',
    purpose: 'This plan sets out how a cyber security incident affecting {{systemName}} is recognised, reported, investigated and recovered from, and when outside authorities are brought in. It covers the points the Information Security Manual expects an incident response plan to include.',
    scope: 'Covers {{systemName}} and the people who run and use it, including any supplier that holds or processes its information.',
    whyItMatters: 'An assessor reads this plan against a fixed list: what counts as an incident, who to tell, who investigates, and when to call in law enforcement or ASD. A plan that leaves one of those out is a finding even if the team would handle the incident well.',
    inPractice: [
      'You see something odd on the system. Report it straight away through the reporting channel set out in this plan, even if you are not sure it is an incident.',
      'A supplier tells you they have had an incident. That is a reportable event for this system too, so pass it on rather than waiting to see if it reaches you.',
      'Before anyone rebuilds or wipes a machine, the evidence is captured so it can still be relied on later.'
    ],
    policyStatements: [
      { label: 'What counts as an incident', rule: 'A cyber security incident is any event that compromises, or is reasonably suspected to compromise, the confidentiality, integrity or availability of {{systemName}} or the information it handles. This plan gives examples so that staff can recognise one without waiting for it to be confirmed.', because: 'The ISM expects the plan to give guidelines on what constitutes an incident; staff cannot report what they cannot recognise.' },
      { label: 'Incident types and responses', rule: 'The plan lists the types of incident likely to be met on this system (for example account compromise, malware, data loss, loss or theft of a device, supplier incident, denial of service) and the expected response to each.', because: 'A fixed response per type is quicker and more consistent than deciding under pressure.' },
      { label: 'Reporting inside the organisation', rule: 'Every suspected incident is reported to the person or channel named in this plan as soon as it is noticed, whatever the hour and whatever the person\'s role.', because: 'Response time is set by when someone first speaks up.' },
      { label: 'Reporting to authorities and other parties', rule: 'The plan names the authorities that must or may be told (including the ASD Australian Cyber Security Centre), the customers and other parties who need to be informed, and the contract and legal obligations that set when and how.', because: 'The ISM expects both external reporting and the other parties who need to know to be identified in advance.' },
      { label: 'Who investigates and responds', rule: 'The plan names the authority or authorities responsible for investigating and responding to incidents, and who can decide to isolate or shut down the system.', because: 'Without a named decision-maker, containment waits.' },
      { label: 'When to ask for outside investigation', rule: 'The plan sets the criteria for asking a law enforcement agency, ASD or another relevant authority to investigate an incident.', because: 'The decision to escalate is easier and faster when the criteria were agreed before the incident.' },
      { label: 'Integrity of evidence', rule: 'The steps needed to keep evidence intact are followed before remediation: logs and affected systems are preserved, and who handled them and when is recorded.', because: 'Evidence that cannot be shown to be untouched cannot support an investigation or a prosecution.' },
      { label: 'System contingency measures', rule: 'The plan sets out the contingency measures for {{systemName}}, or points to the document that does (such as the business continuity and disaster recovery plan).', because: 'The ISM expects the plan to cover contingency or to refer to where it is covered.' },
      { label: 'Review and exercise', rule: 'The plan is reviewed at the interval the organisation has set, after every significant incident, and is exercised so that the people named in it know their part.', because: 'A plan nobody has practised fails on first use.' }
    ],
    roles: [
      { role: 'System owner', responsibility: 'Owns this plan, makes sure the people named in it know their part, and reports significant incidents to the authorising officer.' },
      { role: 'Authorising officer', responsibility: 'Approves this plan, and is told of incidents that change the risk the system was authorised to operate at.' },
      { role: 'All personnel', responsibility: 'Report suspected incidents straight away and preserve evidence.' }
    ],
    exceptions: 'Where an obligation to report cannot be met within its deadline, the reason is recorded and the relevant authority is told as soon as possible.',
    nonCompliance: 'Failing to report a suspected incident, or tampering with evidence, is treated as a breach of the information security policy.',
    relatedDocuments: ['Incident Response Plan', 'Business Continuity & Disaster Recovery Plan', 'System Security Plan'],
    reviewCadence: '{{Interval:document-review}}, and after every significant incident.',
    controls: ['DISP-ISM-0043'],
    frameworks: ['dispirap']
  },
  {
    id: 'change-configuration-management-plan',
    title: 'Change and Configuration Management Plan (system)',
    purpose: 'This plan sets out how changes to the configuration of {{systemName}} are requested, assessed, approved, made and recorded, and how its approved baseline configurations are kept.',
    scope: 'Covers the configuration of {{systemName}}: its servers, endpoints, network and cloud services, applications and security settings.',
    whyItMatters: 'The ISM expects a system to have a baseline that is written down and a defined way of changing it. An assessor will ask to see the baseline and a recent change that followed this plan.',
    inPractice: [
      'You need to change a firewall rule or a cloud setting. Raise the request first, so someone else can check it and it is on record.',
      'A security patch is urgent. The urgent path in this plan lets you move faster, but the change is still recorded and reviewed afterwards.',
      'A setting has drifted from the baseline. Either put it back or approve the change and update the baseline.'
    ],
    policyStatements: [
      { label: 'Authorised baselines', rule: 'An authorised baseline configuration is established and maintained for each class of component in {{systemName}}, and recorded where the assessor can see it.', because: 'A change cannot be judged, and drift cannot be seen, without a baseline to compare with.' },
      { label: 'Routine and urgent changes', rule: 'The plan defines what is a routine change and what is an urgent change, and the path each one follows.', because: 'The ISM expects both to be defined, so urgency is not a reason to skip control.' },
      { label: 'Requesting, tracking and documenting', rule: 'Every change is requested, tracked and documented in the change record, with what changed, why, who made it and when.', because: 'An unrecorded change cannot be investigated or reversed.' },
      { label: 'Consultation', rule: 'The people who must be consulted before a routine or urgent change are identified for each type of change.', because: 'The person who knows what depends on a component is rarely the person changing it.' },
      { label: 'Approval', rule: 'The people who approve routine and urgent changes are named by role, and nobody approves their own change.', because: 'Separation of duties is what makes approval a check.' },
      { label: 'Notification', rule: 'The people who must be told of a routine or urgent change, including users and the authorising officer where the change affects the risk the system was authorised at, are identified in advance.', because: 'A change that alters the risk should reach whoever accepted it.' },
      { label: 'Before, during and after', rule: 'The plan lists the extra steps for a change: testing and a backout plan before, monitoring while it is made, and verification and updating of the baseline and security documentation after.', because: 'Most failed changes fail at the steps around them.' }
    ],
    roles: [
      { role: 'System owner', responsibility: 'Owns this plan and the baselines, and decides which changes need the authorising officer.' },
      { role: 'Change approver', responsibility: 'Reviews and approves changes in line with this plan, other than their own.' },
      { role: 'Administrators', responsibility: 'Make changes only through the process, and record them.' }
    ],
    exceptions: 'A change made in an emergency without prior approval is recorded straight afterwards and reviewed at the next opportunity.',
    nonCompliance: 'Making changes outside this process is treated as a breach of the information security policy.',
    relatedDocuments: ['Change Management Policy', 'System Security Plan', 'Continuous Monitoring Plan (system)'],
    reviewCadence: '{{Interval:document-review}}, or when the way the system is built or run changes materially.',
    controls: ['DISP-ISM-0912'],
    frameworks: ['dispirap']
  },
  {
    id: 'continuous-monitoring-plan',
    title: 'Continuous Monitoring Plan (system)',
    purpose: 'This plan sets out how the organisation keeps watching the security of {{systemName}} between assessments: finding vulnerabilities, working out what they mean, and acting on them.',
    scope: 'Covers {{systemName}} and the services it relies on.',
    whyItMatters: 'A security assessment is a snapshot. The ISM expects the system to be checked on an ongoing basis, with findings analysed and fixed by risk, so that the picture an assessor saw does not quietly go out of date.',
    inPractice: [
      'Scan results and alerts are looked at at the interval in this plan, not only when something breaks.',
      'A vulnerability is found. Someone works out how much it matters for this system before deciding how fast to fix it.',
      'What cannot be fixed is recorded on the plan of action and milestones with an owner and a date.'
    ],
    policyStatements: [
      { label: 'Security assessment activities', rule: 'Security assessment activities are carried out to identify vulnerabilities in {{systemName}}: vulnerability scanning, configuration review, review of the logs and alerts, and the assessments the organisation has set. How often each is run is set by the organisation in its recurring activities, not fixed here.', because: 'The ISM expects the plan to describe how vulnerabilities are identified.' },
      { label: 'Analysing impact', rule: 'Each vulnerability identified is analysed to work out its potential impact on {{systemName}} and the information it handles.', because: 'The same finding matters differently on different systems.' },
      { label: 'Mitigation by risk, effectiveness and cost', rule: 'Mitigations are chosen based on risk, effectiveness and cost, and applied within the timeframes the organisation has set for each severity (critical findings within {{within:remediation-critical}}).', because: 'The ISM expects mitigation to be proportionate, not automatic.' },
      { label: 'Plan of action and milestones', rule: 'A finding that is not fixed straight away is recorded in the plan of action and milestones with an owner, a date and the risk accepted in the meantime.', because: 'The ISM expects a plan of action and milestones after a security control assessment.' },
      { label: 'Reporting', rule: 'Results of monitoring are reported to the system owner at the interval the organisation has set, and to the authorising officer where they change the risk the system was authorised at.', because: 'The person who accepted the risk should hear when it changes.' }
    ],
    roles: [
      { role: 'System owner', responsibility: 'Owns this plan and makes sure the activities in it are carried out and the results acted on.' },
      { role: 'Authorising officer', responsibility: 'Is told of results that change the risk the system was authorised at.' },
      { role: 'Administrators', responsibility: 'Run the activities and record the results.' }
    ],
    exceptions: 'A monitoring activity that cannot be carried out when due is recorded with the reason and rescheduled.',
    nonCompliance: 'Not acting on findings within the agreed timeframes is raised with the system owner.',
    relatedDocuments: ['Vulnerability & Patch Management Policy', 'Logging & Monitoring Policy', 'System Security Plan', 'Change and Configuration Management Plan (system)'],
    reviewCadence: '{{Interval:document-review}}, or when the system changes materially.',
    controls: ['DISP-ISM-1163', 'DISP-ISM-1564'],
    frameworks: ['dispirap']
  },
  {
    id: 'cyber-security-strategy',
    title: 'Cyber Security Strategy',
    purpose: 'This strategy sets out what the organisation is trying to achieve with its cyber security, how it will get there and how it will know. It is the organisation-level document the Information Security Manual expects every organisation to develop, implement and maintain.',
    scope: 'Covers the organisation and the systems it runs, including {{systemName}}.',
    whyItMatters: 'An assessor looks for a strategy that someone owns and acts on. A strategy that is only a page, or that says things the organisation is not doing, is worse than none, so this one is a short list of what the organisation has actually decided.',
    inPractice: [
      'The strategy names the outcomes the organisation wants, and each one has an owner and a date.',
      'It is reviewed at the interval the organisation has set and updated when the risks change.',
      'It is communicated to the people it affects, not filed.'
    ],
    policyStatements: [
      { label: 'Direction', rule: 'The organisation states its cyber security objectives, tied to confidentiality, integrity and availability, with an owner and a date for each.', because: 'An objective without an owner or a date does not get done.' },
      { label: 'Risk-based priorities', rule: 'Priorities follow the risk register and the controls that apply to the organisation\'s systems, rather than a general list.', because: 'The strategy should say what the organisation will do first and why.' },
      { label: 'Resourcing', rule: 'The people, time and budget needed to carry out the strategy are identified and approved by management.', because: 'A strategy without resources is a wish list.' },
      { label: 'Implementation and measurement', rule: 'Progress against the strategy is measured and reported to management at the interval the organisation has set.', because: 'The ISM expects the strategy to be implemented, not just written.' },
      { label: 'Maintenance and communication', rule: 'The strategy is reviewed at the interval the organisation has set, kept current as at a stated date, approved by the chief information security officer, and communicated to stakeholders.', because: 'The ISM expects documentation to be reviewed, approved and communicated.' }
    ],
    roles: [
      { role: 'Chief information security officer', responsibility: 'Approves the strategy and is accountable for it being carried out.' },
      { role: 'Executive management', responsibility: 'Provides the resources the strategy needs.' }
    ],
    exceptions: 'Where an objective cannot be met by its date, the reason and the new date are recorded and approved.',
    nonCompliance: 'Not carrying out an owned objective is raised at the next management review.',
    relatedDocuments: ['Information Security Policy', 'Risk Management Framework', 'System Security Plan'],
    reviewCadence: '{{Interval:document-review}}, or when the organisation\'s risks or systems change materially.',
    controls: ['DISP-ISM-0039'],
    frameworks: ['dispirap']
  },
  /* ── IS18 (Queensland Government) documents.
     IS18 asks the agency to run an ISMS based on ISO 27001, so the
     ISO 27001 documents already do that job and are not repeated here.
     These five cover what IS18 adds: the annual return and attestation,
     the maturity uplift plan the attestation must acknowledge, incident
     reporting to the Cyber Defence Centre and the yearly simulation,
     applicability and departures, and the Essential Eight target.
     Each is written from the published policy and its supporting
     standards and guidelines on the Queensland Government "For
     government" site, and names no frequency except where IS18 itself
     sets one. */
  {
    id: 'is18-annual-return-attestation-procedure',
    title: 'IS18 Annual Return and Attestation Procedure',
    purpose: 'This procedure sets out how the organisation prepares, endorses and submits its Information and cyber security annual return under IS18, and how the accountable officer’s attestation is prepared, endorsed and published.',
    scope: 'Applies to the person who leads IS18 reporting, the people who supply evidence for the return, the audit and risk committee, and the accountable officer.',
    whyItMatters: 'The annual return and the attestation are the two things the Queensland Government Cyber Security Unit actually receives. A return that is late, built on the wrong evidence for the assurance type chosen, or endorsed without the accountable officer seeing the gaps, undoes a year of good work.\n\nThis procedure makes the steps routine, so the return is assembled from records the organisation already keeps rather than written in a rush before the deadline.',
    inPractice: [
      'Early in the financial year, the organisation records which assurance type it will use for the return and who made that decision, so the right evidence is collected as the year goes.',
      'Before the accountable officer endorses the return, they are shown every requirement not yet met and every control marked not applicable, with the reason recorded for each.',
      'The person who leads IS18 reporting is the only one with access to the submission folder unless access is requested in writing, so a plan for their absence is in place before the deadline.'
    ],
    policyStatements: [
      { label: 'Assurance type', rule: 'For each financial year the organisation chooses and records one of the four assurance types the return allows (self-assurance audit, internal audit, independent third-party audit, or ISO 27001 certified audit), and who approved the choice.', because: 'What must be submitted differs by assurance type, so the choice decides what evidence has to be ready.' },
      { label: 'The annual return', rule: 'For each financial year ending 30 June, an annual return endorsed by the accountable officer is submitted to the Queensland Government Cyber Security Unit by 30 September, using the current data submission template as a spreadsheet and the current ISMS assurance audit report template.', because: 'IS18 sets the date and the Cyber Security Unit checks file names, formats and duplicates before it accepts a submission.' },
      { label: 'Evidence submitted', rule: 'The submission contains what the chosen assurance type requires: the ISMS assurance audit report, the accountable officer’s attestation, the ongoing incident reports, and the data submission template sections that apply. Under self-assurance it also contains the supporting ISMS documents: the information security policy, Statement of Applicability, objectives, ISMS scope, risk appetite and tolerance, risk assessment and treatment method, risk treatment plan and risk register. Under ISO 27001 certification it contains the certificate.', because: 'The Cyber Security Unit lists the required documents for each assurance type and asks for missing ones back.' },
      { label: 'Essential Eight in the return', rule: 'The Essential Eight section of the return uses the same assessment, maturity targets and figures as the organisation’s Essential Eight target maturity statement, and the assessment is dated.', because: 'Two sets of figures for the same thing is an audit finding waiting to happen.' },
      { label: 'IS18 lead', rule: 'One named person leads IS18 reporting, submits the return and notifies the Cyber Security Unit once files are uploaded. Anyone else who needs access to the submission folder is requested in writing, and a deputy is named for when the lead is away.', because: 'By default only the IS18 lead can open the submission folder.' },
      { label: 'Review before endorsement', rule: 'Before endorsing the return, the accountable officer is given every requirement not yet met and every control marked not applicable, with the reason recorded and any open action.', because: 'An endorsement is only worth something if the person giving it has seen what is not yet done.' },
      { label: 'ICT profiling', rule: 'The information security reporting that the Queensland Government ICT profiling standard asks for is supplied in the form and by the date that standard sets.', because: 'IS18 lists it as a separate reporting requirement.' },
      { label: 'Reporting offshore storage', rule: 'Before plans are carried out, any information classified as having a high or medium business impact level that is proposed to be stored or processed outside Australia is reported to the Cyber Security Unit.', because: 'IS18 requires the report at the earliest opportunity and before the plans are executed.' },
      { label: 'The attestation', rule: 'The accountable officer attests to the organisation’s information security posture and the compliance of its ISMS. The attestation covers the current ISMS, acknowledges that an approved operational maturity uplift plan exists, is endorsed through the corporate audit and risk committee, and is published in the annual report. Publishing it in other public places such as the website is considered.', because: 'These are the things IS18 says the attestation must cover and how it must be endorsed and published.' },
      { label: 'Using the department’s example', rule: 'The attestation is drafted from the department’s agency information security attestation statement example, with the facts changed to match this organisation.', because: 'The example is the form the department expects to see, and the facts must be this organisation’s own.' }
    ],
    roles: [
      { role: 'Accountable officer', responsibility: 'Endorses the return and gives the attestation, having seen the gaps and departures.' },
      { role: 'Audit and risk committee', responsibility: 'Endorses the attestation before it is published.' },
      { role: 'IS18 lead', responsibility: 'Prepares the return, uploads the evidence, notifies the Cyber Security Unit and keeps the records of what was submitted.' },
      { role: 'Control owners', responsibility: 'Keep their control status and evidence current so the return reflects the real position.' }
    ],
    exceptions: 'A requirement that cannot be met by the return date is recorded with the reason and an action in the operational maturity uplift plan, and the accountable officer is told before endorsing.',
    nonCompliance: 'A late or incomplete return is raised with the accountable officer and the audit and risk committee.',
    relatedDocuments: ['Operational Maturity Uplift Plan', 'Essential Eight Target Maturity Statement (IS18)', 'IS18 Applicability, Departures and Change Procedure', 'Incident Reporting and Simulation Procedure (IS18)', 'Internal Audit Procedure & Programme', 'Management Review Procedure'],
    reviewCadence: '{{Interval:document-review}}, and when the department changes the return templates or reporting requirements.',
    controls: ['IS18.7.1', 'IS18.7.4', 'IS18.7.6', 'IS18.6.4'],
    frameworks: ['is18']
  },
  {
    id: 'operational-maturity-uplift-plan',
    title: 'Operational Maturity Uplift Plan',
    purpose: 'This plan sets out how the organisation is lifting the maturity of its information security where it is below where it needs to be, with an owner, a date and the resources for each step. It is the plan the accountable officer’s IS18 attestation acknowledges.',
    scope: 'Covers the organisation’s ISMS and the controls, risks and requirements it has not yet fully met.',
    whyItMatters: 'IS18 does not expect an agency to be perfect. It expects the agency to know where it falls short, to have a plan to close the gaps, and for the accountable officer to say that the plan exists. A plan that is only a list, with no owners or dates, will not stand up when someone asks about it.',
    inPractice: [
      'The plan is built from records the organisation already keeps: open treatment actions, objectives not yet met, gaps between current and target Essential Eight maturity, audit findings and approved departures. It is not a separate list to be kept up to date by hand.',
      'Every item has a named owner, a date and the people, time or money it needs. An item with none of these is not yet part of the plan.',
      'When the accountable officer attests, they point to this plan and the date it was last approved.'
    ],
    policyStatements: [
      { label: 'What goes in the plan', rule: 'The plan contains each risk treatment not yet complete, each information security objective not yet met, each gap between the current and target Essential Eight maturity, each open audit or review finding, and each approved departure that has an end date.', because: 'IS18 refers to ISO 27001 clauses 6 and 8.1, which are about planning actions to address risks and objectives and carrying them out.' },
      { label: 'Owner, date and resources', rule: 'Each item has a named owner, a due date, the resources needed and approved, and the risk or requirement it addresses.', because: 'An uplift item without these does not get done.' },
      { label: 'Priority', rule: 'Items are ordered by the risk they reduce and the requirement they close, not by the order they were raised.', because: 'The scarce resource is usually people’s time, so it should go where it reduces the most risk.' },
      { label: 'Approval', rule: 'The plan is approved at a level that matches the resources it commits, and the approval and its date are recorded.', because: 'The attestation acknowledges an approved plan, so there has to be an approval to point to.' },
      { label: 'Progress', rule: 'Progress against the plan is reported to management at the interval the organisation has set, and delays and changes to dates are recorded with the reason.', because: 'A plan that is not tracked becomes out of date quietly.' },
      { label: 'Acknowledgement in the attestation', rule: 'The accountable officer’s attestation states that the approved plan exists, and the version attested to is retained.', because: 'IS18 requires the attestation to acknowledge the plan.' },
      { label: 'Keeping it current', rule: 'The plan is updated when risks, requirements or the organisation’s circumstances change, including after a significant incident or a change to a standard IS18 refers to.', because: 'A plan for last year’s risks does not protect against this year’s.' }
    ],
    roles: [
      { role: 'Accountable officer', responsibility: 'Approves the plan, or confirms a delegate has, and acknowledges it in the attestation.' },
      { role: 'ISMS manager', responsibility: 'Keeps the plan complete and current from the registers, and reports progress.' },
      { role: 'Item owners', responsibility: 'Deliver their items by the dates set, or raise a change in good time.' }
    ],
    exceptions: 'An item that cannot be delivered by its date is changed through the plan’s approval route, with the reason recorded, rather than left overdue.',
    nonCompliance: 'Items overdue without an approved change are raised at the next management review.',
    relatedDocuments: ['IS18 Annual Return and Attestation Procedure', 'Risk Management Framework', 'Information Security Objectives & Metrics', 'Management Review Procedure'],
    reviewCadence: '{{Interval:document-review}}, and whenever the plan changes materially.',
    controls: ['IS18.7.7'],
    frameworks: ['is18']
  },
  {
    id: 'is18-incident-reporting-simulation-procedure',
    title: 'Incident Reporting and Simulation Procedure (IS18)',
    purpose: 'This procedure sets out how the organisation records information security incidents, decides when and how to report them to the Queensland Government Cyber Defence Centre, and tests its response plans through simulations.',
    scope: 'Applies to everyone who may detect, record, decide on or report an information security incident, including those working for suppliers on the organisation’s behalf.',
    whyItMatters: 'IS18 makes reporting to the Cyber Defence Centre mandatory and fixes how fast it must happen. The organisation’s own incident response plan covers how to deal with an incident. This procedure covers the extra step: deciding how serious it is for the Government and reporting it the right way, on time, with the right approval.',
    inPractice: [
      'You suspect an incident. Tell the person named in the incident response plan straight away. Do not wait to be sure, and do not report it to the Cyber Defence Centre yourself.',
      'A supplier tells you they have had an incident. It is assessed for its effect on the organisation in the same way as any other, and reported if the table says so.',
      'An event turns out to be a false alarm. It still goes in the incident register, with the reason.'
    ],
    policyStatements: [
      { label: 'Incident register', rule: 'Every information security incident, including false positives, is recorded in an auditable incident register.', because: 'The incident reporting standard requires the register to cover all incidents, including false positives.' },
      { label: 'Business impact level', rule: 'The owners of the affected information and system set the business impact level for each, using the Queensland Government information security classification framework. Where none has been assigned, they are asked when the incident is assessed.', because: 'The reporting obligation depends on the level, so it needs an owner’s decision.' },
      { label: 'When to report', rule: 'An incident is reported to the Cyber Defence Centre in the timeframe the standard’s reporting table sets for its business impact level and breadth: immediately where it affects information or a system with a medium or high impact level, or more than one system or agency, and within the shorter period the table allows for a low impact level.', because: 'The standard fixes these timeframes and the organisation cannot choose different ones.' },
      { label: 'How to report', rule: 'Reports are made through the incident reporting portal. The manual reporting form is used by email only where the portal cannot be reached. A report by phone is followed by a formal report as soon as reasonably practicable. Other channels are not used to report incidents.', because: 'The standard names these channels and discourages others because incidents sent elsewhere may not be triaged.' },
      { label: 'Approval and content', rule: 'Each report is approved by the accountable officer or a suitably senior delegate (for example the chief information security officer or chief information officer) and fills in as many of the mandatory reporting fields as is possible at that stage, marking any that are unknown or not yet confirmed. The report is updated when the missing information is available, and given a final closure when it is confirmed that it will not be.', because: 'The standard requires approval, accepts that not everything is known early, and requires the report to be updated and closed out.' },
      { label: 'Out of hours', rule: 'Where urgent assistance is needed outside ordinary business hours, the report is followed by a phone call to the Cyber Defence Centre.', because: 'The standard asks for this so the report is seen promptly.' },
      { label: 'Post-incident report', rule: 'For an incident the organisation coordinates that has a medium or high business impact level and needed help from the Cyber Security Unit or Cyber Defence Centre, a copy of the post-incident report is provided to them.', because: 'The standard requires a copy in these cases.' },
      { label: 'Other reporting duties', rule: 'Where the incident also triggers other duties (for example reporting to the Australian Cyber Security Centre for critical infrastructure, or notifying the Information Commissioner and affected people under privacy law), they are identified at the time of assessment and carried out alongside the report.', because: 'IS18 reporting complements these duties and does not replace them.' },
      { label: 'Notable events', rule: 'Notable or trending events that are not incidents are recorded, and reported where sharing them would help others.', because: 'The standard encourages sharing of useful information.' },
      { label: 'Simulations', rule: 'Cyber incident simulations are carried out at least once a year to test the response plans. Each one has a recorded scenario, the people who took part, what happened, and the actions that followed.', because: 'IS18 requires simulations at least annually, and the record is what shows they happened.' },
      { label: 'Learning', rule: 'Lessons from incidents and simulations are turned into actions in the action register, with an owner and a date.', because: 'A simulation that changes nothing has not tested anything.' }
    ],
    roles: [
      { role: 'Accountable officer', responsibility: 'Approves incident reports, or delegates approval to a named senior role.' },
      { role: 'Incident manager', responsibility: 'Keeps the register, sets the business impact level with the owners, and lodges reports.' },
      { role: 'Information and system owners', responsibility: 'Decide the business impact level of what they own.' },
      { role: 'All personnel', responsibility: 'Report suspected incidents straight away through the internal channel.' }
    ],
    exceptions: 'If the reporting portal cannot be reached and the manual form cannot be used, the Cyber Defence Centre is phoned and the reason is recorded in the register.',
    nonCompliance: 'Failing to report or to record an incident is treated as a breach of the information security policy and raised with the accountable officer.',
    relatedDocuments: ['Incident Response Plan', 'IS18 Annual Return and Attestation Procedure', 'Business Continuity & Disaster Recovery Plan', 'Data Classification & Handling Policy'],
    reviewCadence: '{{Interval:document-review}}, after every significant incident or simulation, and when the Cyber Security Unit changes its reporting standard.',
    controls: ['IS18.5.1', 'IS18.5.3', 'IS18.5.5'],
    frameworks: ['is18']
  },
  {
    id: 'is18-applicability-departures-procedure',
    title: 'IS18 Applicability, Departures and Change Procedure',
    purpose: 'This procedure sets out how the organisation records why IS18 applies to it, how it handles a departure from part of a mandated standard, and how it responds when a standard IS18 refers to is updated.',
    scope: 'Applies to the accountable officer, the ISMS manager and the control owners.',
    whyItMatters: 'IS18 is applied differently to different bodies, allows an accountable officer to sign off a departure from a single requirement, and expects the agency to keep pace when the standards it refers to change. An auditor will ask to see each of these decisions written down, with the reason and the person who made it.',
    inPractice: [
      'The organisation has a short written statement of why IS18 applies to it (or why it is applied as better practice), kept with the ISMS scope.',
      'A control cannot be met in full. The departure is written down, with the risk and what is done instead, and the accountable officer signs it.',
      'A new version of ISO 27001 or the Essential Eight is published. The organisation compares it with what it does now and writes a transition plan, rather than waiting for the next audit.'
    ],
    policyStatements: [
      { label: 'Applicability', rule: 'The organisation records whether IS18 must be applied to it, must be had regard to, or is applied as better practice, and the basis for that (for example its status under the Public Sector Act 2022 or a direction from its minister or responsible head). Where it must only have regard to IS18, the record shows that the contents were considered and whether they were applied. A decision not to follow IS18 rests on a risk assessment signed off by the accountable officer. The record is reviewed when the organisation’s structure changes.', because: 'The department’s applicability guideline explains that having regard to IS18 means a conscious, documented decision, and recommends a signed-off risk assessment for a decision not to follow it.' },
      { label: 'Exceptions', rule: 'Where the organisation cannot comply with one or more policy or reporting requirements, it applies for an exception through the Queensland Government Enterprise Architecture alignment and exception process, with a risk assessment of the impact on the organisation, other agencies and whole-of-government that is signed off by the accountable officer or a nominated delegate. The application and the answer are kept.', because: 'IS18 and its applicability guideline set out this process, and the exception is endorsed outside the organisation.' },
      { label: 'Departures', rule: 'A departure from a sub-requirement of a mandated standard or framework (for example a single control) is written down with its reason, a risk assessment, any measures used instead, who approved it and when, and a date to review it. The risk assessment is approved by the accountable officer.', because: 'IS18 allows an agency to depart from a single control on an approved risk assessment, without whole-of-government endorsement, and says the record is useful audit evidence.' },
      { label: 'When departures become an exception', rule: 'Where departures together affect whole-of-government operations or more than one agency, involve exceptional complexity, carry significant risk that needs wider consideration, or could affect audit reports, the organisation applies for an exception instead.', because: 'The applicability guideline lists these as the signs that departures have become an exception.' },
      { label: 'Departures and the attestation', rule: 'Departures in force are listed for the accountable officer before they endorse the annual return and give the attestation.', because: 'The attestation covers the compliance of the ISMS, so the departures belong in front of the person attesting.' },
      { label: 'Changes to referenced standards', rule: 'When IS18 or a standard it refers to (such as ISO 27001 or the Essential Eight) is updated, a gap analysis is carried out and a transition plan is written, based on a risk assessment, and signed off by the accountable officer or a nominated delegate. The transition timeframe set by the standard’s owner is taken into account.', because: 'This is what IS18 says agencies should do when requirements change.' },
      { label: 'Carrying it forward', rule: 'Actions from a transition plan are added to the operational maturity uplift plan with an owner and a date.', because: 'One plan is easier to keep than two.' }
    ],
    roles: [
      { role: 'Accountable officer', responsibility: 'Signs off departures and transition plans, or nominates a delegate for transition plans.' },
      { role: 'ISMS manager', responsibility: 'Keeps the applicability record and the departures list, and runs the gap analysis when a standard changes.' },
      { role: 'Control owners', responsibility: 'Raise a departure before they stop meeting a requirement, not after.' }
    ],
    exceptions: 'None. A departure is the exception process.',
    nonCompliance: 'A requirement not met without a recorded departure is treated as a gap and added to the operational maturity uplift plan.',
    relatedDocuments: ['IS18 Annual Return and Attestation Procedure', 'Operational Maturity Uplift Plan', 'ISMS Scope Document', 'ISMS Change Planning Procedure'],
    reviewCadence: '{{Interval:document-review}}, and when IS18 or a standard it refers to is updated.',
    controls: ['IS18.1.4', 'IS18.7.5'],
    frameworks: ['is18']
  },
  {
    id: 'is18-essential-eight-target-statement',
    title: 'Essential Eight Target Maturity Statement (IS18)',
    purpose: 'This statement records the Essential Eight maturity level the organisation is aiming for in each part of its environment, how that was decided, how progress is assessed, and how gaps are handled.',
    scope: 'Covers the organisation’s systems and environments, and each of the eight strategies.',
    whyItMatters: 'IS18 does not set a maturity level for everyone. It expects each agency to choose its own, based on risk, and write the choice down. Queensland’s approach is also based on how effective a control is against the risk, rather than all-or-nothing compliance, which only works if the reasoning is recorded.',
    inPractice: [
      'Most of the environment may have one target, and one system holding more sensitive information may have a higher one. The statement says which and why.',
      'A gap between where the organisation is and where it aims to be is either on the uplift plan, or has a risk assessment saying it has been accepted and when it will be looked at again.',
      'The figures in this statement are the ones used in the annual return.'
    ],
    policyStatements: [
      { label: 'Choosing targets', rule: 'A target maturity level is chosen for each environment or system following a risk assessment that considers the classification of the information, how critical its confidentiality, integrity and availability are, the threat actors likely to target it, and the cost and complexity of the controls.', because: 'These are the factors the Queensland Government Essential Eight guideline lists for choosing a level.' },
      { label: 'Recording the decision', rule: 'The targets, the assessment behind them, and who approved them and when are recorded, in line with the organisation’s risk appetite.', because: 'IS18 requires the targets to be selected with the control selection guided by the guideline and the agency’s risk appetite.' },
      { label: 'Reaching the target', rule: 'Each maturity level is implemented in turn until the target is reached. A requirement of a higher level may be implemented earlier where that is more efficient, for example choosing phishing-resistant multi-factor authentication when a higher level is planned.', because: 'The guideline recommends planning progressively and choosing methods that will not need to be redone.' },
      { label: 'Assessing progress', rule: 'The current maturity of each strategy is assessed against its target and the assessment is dated. It is carried out by qualified people at planned intervals and when the maturity model changes.', because: 'The guideline asks for regular assurance by qualified personnel, and the figures go into the return.' },
      { label: 'Accepting a gap', rule: 'A gap between current state and target may be formally accepted only where a risk assessment shows why, who accepted it, and a date to reassess it. The control is then treated as not applicable for that period, with the evidence kept.', because: 'The guideline says a risk-accepted control without evidence of the assessment counts as not implemented, which lowers the overall maturity.' },
      { label: 'Compensating controls', rule: 'A compensating control is used only where it meets the intent of the control it replaces, and is assessed and approved by an experienced Essential Eight assessor. Where there is doubt, a formal risk decision is recorded.', because: 'The guideline distinguishes a compensating control from one that only mitigates.' }
    ],
    roles: [
      { role: 'Accountable officer', responsibility: 'Approves the target levels, or confirms a delegate has.' },
      { role: 'ISMS manager', responsibility: 'Keeps the statement and assessments current and aligned with the IS18 return.' },
      { role: 'System owners', responsibility: 'Provide the facts about their systems and carry out the controls.' }
    ],
    exceptions: 'A target that cannot be reached is changed through the approval route above, with the reason recorded.',
    nonCompliance: 'Accepted gaps without a recorded risk assessment are treated as not implemented and added to the operational maturity uplift plan.',
    relatedDocuments: ['IS18 Annual Return and Attestation Procedure', 'Operational Maturity Uplift Plan', 'Vulnerability & Patch Management Policy', 'Malware & Endpoint Protection Policy', 'Risk Management Framework'],
    reviewCadence: '{{Interval:document-review}}, and when the Essential Eight maturity model or the organisation’s risk changes.',
    controls: ['IS18.4.9'],
    frameworks: ['is18']
  },
  /* ── RFFR (DEWR Right Fit For Risk) documents.
     DEWR publishes its own templates for the Provider Security Plan,
     the Plan Annex (which replaces the Statement of Applicability),
     the Security Assessment Questionnaire and the Change of
     Circumstances form, and those are the ones submitted. These four
     documents are the organisation's own working procedures behind
     them: the security programme description, notifications and lifecycle,
     third parties, AI and data sovereignty, and personnel screening.
     ISMS scope, risk, incident and access documents come from the
     shared ISO 27001 set. */
  {
    id: 'rffr-security-programme-description',
    title: 'RFFR Security Programme Description',
    purpose: 'This document describes the organisation’s operating environment, IT environment and security programme in the order DEWR’s Provider Security Plan asks for them, so it can be used to complete that plan and kept consistent with the Plan Annex.',
    scope: 'Covers each program or deed the organisation delivers to the department, and the people, locations, systems and third parties used to deliver it.',
    whyItMatters: 'The department reads the Provider Security Plan to understand how services are delivered and how security is managed. It asks for a high-level, accurate picture in its own order, and the person who approves the plan attests that it is true and complete. A description kept up to date between submissions is far easier to attest to than one rebuilt at the deadline.',
    inPractice: [
      'This document records what the organisation really does today. Where something is not yet in place, it says so and points to the treatment plan.',
      'When something changes (a system, a subcontractor, a location), this document is updated and the change is listed under notable changes for the next submission.',
      'The department’s own Provider Security Plan template is the form that is submitted. This document is the working copy behind it.'
    ],
    policyStatements: [
      { label: 'Provider overview', rule: 'For each program or deed delivered, the organisation records its full name, annual participant volume, the types of information handled, whether subcontractors are used, and whether an RFFR accredited third-party employment and skills system is used.', because: 'These are the facts section 1 of the Provider Security Plan asks for, one table per program or deed.' },
      { label: 'Operational environment', rule: 'The organisation records the internal teams and the external parties (government departments, managed service providers, cloud providers, subcontractors) involved in delivery and what each is responsible for, the physical locations and whether IT systems are hosted at each, and how information moves from collection to storage and transfer between internal and external functions, with a data flow diagram.', because: 'This is section 2 of the Provider Security Plan.' },
      { label: 'Operational exclusions', rule: 'Anything left out of the scope of accreditation, including functions and locations, is listed with the reason it is out, such as no access to participant information.', because: 'The department asks for a justification for each exclusion.' },
      { label: 'IT environment', rule: 'Every system used to support delivery is recorded with its purpose, where it is hosted, whether it stores program information, and whether it connects directly to the department’s systems, with a diagram showing the boundaries and connections. The same is recorded for any system excluded, with the reason. Endpoints, network devices, cloud services and AI platforms are included.', because: 'This is section 3 of the Provider Security Plan.' },
      { label: 'Notable changes', rule: 'Changes to services, structure, systems, hosting, subcontractors or locations since the previous assessment are recorded as they happen, with the date and whether the department was notified.', because: 'Section 4 of the plan asks for notable changes, and changes of circumstance must be notified in any case.' },
      { label: 'Security governance', rule: 'The organisation describes its security policies and governance arrangements and who owns each, security roles and accountability, personnel security and training, security oversight and management review, oversight of subcontractors and other third parties, and how security is considered when changes are made.', because: 'This is section 5.1 of the plan.' },
      { label: 'Risk management', rule: 'The organisation describes how security risks are identified, assessed, managed, monitored, reviewed and reported.', because: 'This is section 5.2 of the plan.' },
      { label: 'Information management', rule: 'The organisation describes the types of information it handles and how sensitivity is identified, how information is managed through collection, storage, use, transmission, retention and disposal, and the controls that protect it.', because: 'This is section 5.3 of the plan.' },
      { label: 'Monitoring and improvement', rule: 'The organisation describes how controls are monitored for effectiveness, how vulnerabilities and weaknesses are found, assessed, prioritised and fixed, how findings from incidents, audits and reviews are dealt with, and how improvements are made.', because: 'This is section 5.4 of the plan.' },
      { label: 'Incident response and continuity', rule: 'The organisation describes how incidents are identified, reported, managed and recovered from, how services continue during a disruption, and how these arrangements are tested and reviewed.', because: 'This is section 5.5 of the plan.' },
      { label: 'Treatment plans', rule: 'For each applicable control not yet fully implemented, a treatment plan records what will be done, who owns it, by when, and what is in place in the meantime. The plans are kept in the action register and submitted with the Plan Annex.', because: 'The External Systems Assurance Framework requires the Plan Annex to be accompanied by a treatment plan for controls not yet fully implemented.' },
      { label: 'Approval and accuracy', rule: 'The person who approves the Provider Security Plan is authorised to do so and attests that it is true, accurate and complete and reflects the systems, information and security arrangements in use. The organisation keeps it accurate and tells the department of material changes.', because: 'This is the executive approval and attestation the template contains.' },
      { label: 'Consistency', rule: 'This description, the Provider Security Plan, the Plan Annex and the evidence held agree. When one changes, the others are checked.', because: 'The department reads them together, and differences between them are what draw questions.' }
    ],
    roles: [
      { role: 'Chief information security officer (or equivalent)', responsibility: 'Owns this description and approves it for submission, or confirms who is authorised to approve the plan.' },
      { role: 'System owners', responsibility: 'Provide and confirm the facts about the systems they own.' },
      { role: 'RFFR security contact', responsibility: 'Uses this description to complete the department’s templates and keeps it aligned with what was submitted.' }
    ],
    exceptions: 'Where something cannot be described accurately yet, the gap is stated plainly and an action is raised, rather than leaving it out or describing it as in place.',
    nonCompliance: 'A difference between this description and what is found in practice is raised with the chief information security officer and added to the action register.',
    relatedDocuments: ['ISMS Scope Document', 'Risk Management Framework', 'Incident Response Plan', 'Business Continuity & Disaster Recovery Plan', 'Access Control Policy', 'Logging & Monitoring Policy', 'RFFR Personnel Screening Procedure', 'RFFR Notifications and Lifecycle Procedure'],
    reviewCadence: '{{Interval:document-review}}, and before each submission to the department.',
    controls: ['ISM-1203', 'ISM-1526', 'ISM-0576'],
    frameworks: ['rffr']
  },
  {
    id: 'rffr-notifications-lifecycle-procedure',
    title: 'RFFR Notifications and Lifecycle Procedure',
    purpose: 'This procedure sets out what the organisation must tell the department, and when, and how it keeps track of the dates in its RFFR accreditation: security breaches, changes of circumstances, and the documents due at each stage.',
    scope: 'Applies to the RFFR security contact and anyone who may notice a breach or a change that has to be reported.',
    whyItMatters: 'The department’s assurance framework says that failing to meet a timeframe may breach the agreement, and that accreditation can be revoked for a late or missed notification or submission. Most of the dates are set by the framework, not by the organisation, so the risk is forgetting them rather than disagreeing with them.',
    inPractice: [
      'You notice a suspected breach of an IT system used for the services, including one run by a supplier or by someone planning to breach it. Tell the security contact straight away. The security contact reports it to the department.',
      'The organisation is about to sign a new subcontractor or move to a new system. That is a change of circumstances, so the security contact is told when the change is made, and the department within five business days.',
      'The next accreditation date comes from the department’s correspondence and the framework. It is on the compliance calendar with the submission due date six weeks earlier.'
    ],
    policyStatements: [
      { label: 'Security contact', rule: 'One or more security contacts are named to the department and kept current. They are responsible for the organisation’s compliance with the department’s security policies and for communicating with the department about IT security matters.', because: 'The External Systems Assurance Framework defines the security contact this way and requires breaches to be reported through them.' },
      { label: 'Reporting security breaches', rule: 'Every actual or suspected breach of IT security, including a breach of an external IT system, and including where personnel or a subcontractor suspect a breach has occurred or may be planned, is reported to the department promptly through the security contact, whether or not it involves the department’s information. Reports are made [To be completed: write “within 24 hours” if the organisation holds DEWR ISMS Scheme certification, or “promptly” if it does not].', because: 'The framework requires prompt reporting through the security contact, and the DEWR ISMS Scheme overview requires certified providers to report within 24 hours. Failing to report on time is a ground for revoking accreditation.' },
      { label: 'After a report', rule: 'The organisation provides the incident report and any further information the department asks for, and carries out any corrective actions, independent audit or other action the department requires, within the timeframes it sets.', because: 'The framework lets the department review the report and Provider documents and act on the result.' },
      { label: 'Changes of circumstances', rule: 'The department is told within five business days, on its change of circumstances form, of any change that may alter the organisation’s risk profile. This includes entering or ending an agreement; changes to legal entity details, corporate structure or key personnel or governance roles such as the chief executive or chief information security officer; changes to market share or the locations services are delivered from; changes to how or how much information is handled; changes of subcontractor, or a new one; changes to IT systems, infrastructure or online services; changes to third-party IT vendors; and introducing AI in service delivery.', because: 'These are the notice period and the triggers in the framework, and the department decides whether a change needs out-of-cycle reaccreditation or recategorisation.' },
      { label: 'Tracking the lifecycle', rule: 'The organisation records its assurance category and the dates of its next stage and submission, taken from the department’s correspondence and the framework, and checks them against the compliance calendar. Categorisation is completed within one month of an agreement commencing, and accreditation is obtained within nine months of it.', because: 'The framework sets these stages and says a provider that is not accredited in nine months must stop using the relevant system.' },
      { label: 'Submitting on time', rule: 'The deliverables for the next stage are submitted at least six weeks before they are due, using the department’s current templates, and reflect the current operating environment. They include the Provider Security Plan and Plan Annex with treatment plans, and for organisations that must be certified, the audit reports and any corrective actions plan.', because: 'The framework lists the deliverables by category and the department updates the templates as the framework changes.' },
      { label: 'Extensions', rule: 'A request for more time is made in writing to the department, explains why more time is needed, shows progress to date and proposes a new date. No extension is assumed until the department confirms it in writing.', because: 'The framework says extensions are granted only in exceptional circumstances, for the minimum time needed, and decided in writing.' },
      { label: 'Accuracy of what is given', rule: 'Information given to the department is accurate and not misleading, and further information it asks for is supplied within its timeframe.', because: 'Providing false or misleading assurance information, or failing to provide information on time, are grounds for revocation.' },
      { label: 'Keeping records', rule: 'What was reported or submitted, when, by whom and the department’s reply are recorded.', because: 'The record is the evidence that the notice was given on time.' }
    ],
    roles: [
      { role: 'RFFR security contact', responsibility: 'Makes notifications and submissions to the department, and keeps the lifecycle dates and records.' },
      { role: 'Chief information security officer (or equivalent)', responsibility: 'Approves what is reported and submitted.' },
      { role: 'All personnel and suppliers', responsibility: 'Tell the security contact of suspected breaches and planned changes.' }
    ],
    exceptions: 'None. Where a date cannot be met, the department is asked for an extension in writing before it passes.',
    nonCompliance: 'A late or missed notification is raised with the chief information security officer and recorded as an incident or nonconformity.',
    relatedDocuments: ['Incident Response Plan', 'RFFR Third Party, AI and Data Sovereignty Procedure', 'RFFR Security Programme Description', 'Communication Plan'],
    reviewCadence: '{{Interval:document-review}}, and when the department changes its framework, templates or notice periods.',
    controls: ['ISM-0123', 'ISM-0125'],
    frameworks: ['rffr']
  },
  {
    id: 'rffr-third-party-ai-sovereignty-procedure',
    title: 'RFFR Third Party, AI and Data Sovereignty Procedure',
    purpose: 'This procedure sets out how the organisation keeps data relating to the services in Australia, how it checks third parties against RFFR requirements, and how it gets approval before using AI in service delivery.',
    scope: 'Applies to every subcontractor, third-party IT vendor, cloud service, support arrangement and AI service that handles, stores or can reach data relating to the services.',
    whyItMatters: 'Two of the department’s firmest rules are that service data stays in Australia without its written approval, and that AI is used in service delivery only with its approval for each use case. Both are easily broken by a supplier’s support team in another country, a backup location, or an AI feature or meeting recorder switched on by default.',
    inPractice: [
      'Before a new supplier or tool is used with service data, the question is asked: where is the data stored, who can reach it, and from where.',
      'A feature that sends content to an AI service is treated as a new AI use case, even if it arrived as an update to a tool already in use.',
      'AI note-takers and meeting recorders are not switched on in meetings with participants unless the department has approved that in writing.'
    ],
    policyStatements: [
      { label: 'Data stays in Australia', rule: 'Data relating to the services is not accessible from outside Australia, and is not transferred or stored outside Australia, without the department’s prior written approval.', because: 'This is one of the obligations in the RFFR deed, and the approval is written and given beforehand.' },
      { label: 'Where it applies', rule: 'The rule applies to storage, backups, support and administrative access, replication, and services run for the organisation by third parties, as well as to the organisation’s own systems. It covers access by the organisation’s own people and by subcontractors, not only by outsiders.', because: 'Data is most often exposed by access and support arrangements rather than by where the main system sits, and the department’s guidelines for third-party IT vendors apply the same rule to access by their own staff and any subcontractor.' },
      { label: 'Third-party assessment', rule: 'Each third-party IT vendor and subcontractor is identified and assessed before use against the RFFR requirements, including data sovereignty, with regard to the department’s guidelines for third-party IT vendors. The result is recorded in the supplier register.', because: 'The department’s framework applies to third-party IT used to deliver the services, and its scope template asks how providers check that suppliers meet RFFR requirements.' },
      { label: 'Contracts', rule: 'Agreements with third parties carry the obligations that apply to them, including where data is stored, who can access it, and the duty to report breaches.', because: 'An obligation the supplier has not agreed to cannot be relied on.' },
      { label: 'AI approval', rule: 'AI is used in service delivery only after the department has given explicit approval for the specific use case. The request is made on the department’s application form, sent to the department’s security compliance team with the contract manager copied, and shows in detail how each condition is met. A change to what the AI does or what data it sees is treated as a new use case. Approval of a supplier’s AI product is not approval of the organisation’s use of it, and approved AI is monitored while it is in use.', because: 'The External Systems Assurance Framework sets this process, the department’s guidelines for third-party IT vendors say a vendor’s approval does not approve a provider’s use, and introducing AI is also a change of circumstances.' },
      { label: 'AI conditions', rule: 'An AI use case does not involve technology banned by the Australian Government, safeguards personal, sensitive and protected information, does not compromise privacy, does not involve automated decision-making, keeps detailed records, and meets the Information Security Manual and Protective Security Policy Framework requirements for the systems it runs on.', because: 'These are the conditions the framework sets for approval.' },
      { label: 'Banned technology', rule: 'AI technologies banned by the Australian Government or advised by the department are not used. The department currently advises products and web services from DeepSeek and Kaspersky Lab. The list is checked when a new product is considered.', because: 'The framework names these and says the list may change.' },
      { label: 'Meeting recorders', rule: 'AI bots are not used to record meetings with the department. They are used to record meetings with participants only with the department’s prior written approval.', because: 'The framework prohibits the first and requires prior written approval for the second.' },
      { label: 'AI outside service delivery', rule: 'AI used for functions not directly related to delivering the services is kept isolated from all aspects of service delivery. Where isolation cannot be ensured, the AI is not used without the department’s approval.', because: 'The framework allows this use only on that condition.' },
      { label: 'Changes are notified', rule: 'A new subcontractor, third-party vendor, system or AI use is notified to the department as a change of circumstances within five business days.', because: 'The framework treats each of these as a trigger.' }
    ],
    roles: [
      { role: 'Chief information security officer (or equivalent)', responsibility: 'Approves third-party and AI use for service data.' },
      { role: 'RFFR security contact', responsibility: 'Asks the department for approvals and notifies changes.' },
      { role: 'Supplier owners', responsibility: 'Check where data lives and who can reach it before and during use.' }
    ],
    exceptions: 'There are none for data leaving Australia without the department’s written approval. Other requirements may be varied only where the department agrees in writing.',
    nonCompliance: 'Data held or accessed outside Australia without approval, or AI used without approval, is treated as a security breach and reported to the department.',
    relatedDocuments: ['Supplier Security Policy', 'Cloud Services Security Policy', 'AI Acceptable Use Policy', 'RFFR Notifications and Lifecycle Procedure'],
    reviewCadence: '{{Interval:document-review}}, and when a supplier, system or AI use changes.',
    controls: ['RFFR-D7', 'ISM-1631', 'ISM-1452', 'ISM-1569'],
    frameworks: ['rffr']
  },
  {
    id: 'rffr-personnel-screening-procedure',
    title: 'RFFR Personnel Screening Procedure',
    purpose: 'This procedure sets out the checks the organisation carries out before offering employment, and keeps up while people are employed, to meet the personnel obligations in its RFFR deed.',
    scope: 'Applies to everyone who works on the services, including employees, contractors and those with administrator access to IT systems.',
    whyItMatters: 'The deed sets personnel checks as obligations, not as good practice, and an assessor will ask to see the record for a sample of people. The checks also have to be proportionate and fair, so they are tied to the requirements of the job.',
    inPractice: [
      'The checks are done before an offer is made, and the record shows when, by whom and the result.',
      'A police check or Working with Vulnerable People check that expires, or a visa that runs out, is picked up from the record before the date, not afterwards.',
      'A check result is used only for what it says about the person’s ability to do the inherent requirements of the job.'
    ],
    policyStatements: [
      { label: 'Identity', rule: 'Before offering employment, and as required to maintain employment, the individual’s identity is positively confirmed.', because: 'This is deed obligation D1.' },
      { label: 'Competency', rule: 'Before offering employment, and as required to maintain employment, the individual’s competency is verified against the qualifications, certifications and experience on their CV.', because: 'This is deed obligation D2.' },
      { label: 'Police and vulnerable people checks', rule: 'Before offering employment, and as required to maintain employment, a police check and a Working with Vulnerable People check are completed in line with the requirements of each state and territory.', because: 'This is deed obligation D3.' },
      { label: 'Right to work', rule: 'Before offering employment, and as required to maintain employment, it is confirmed that the individual has a valid right to work in Australia.', because: 'This is deed obligation D4.' },
      { label: 'Using the results fairly', rule: 'In considering the results of checks (for example a criminal record), only information that affects the person’s ability to perform the inherent requirements of the job is considered, consistently with anti-discrimination legislation.', because: 'This is deed obligation D5.' },
      { label: 'IT administrators', rule: 'People with IT administrator access to systems used for the services are Australian citizens or permanent residents, to give them a sufficient connection with Australia.', because: 'This is deed obligation D6.' },
      { label: 'Keeping checks current', rule: 'The date and result of each check, and the date it expires or must be repeated, are recorded. Checks are repeated at the interval the organisation has set and whenever one expires or a person’s role changes.', because: 'The obligations apply to maintaining employment as well as to starting it.' },
      { label: 'Records and privacy', rule: 'The record shows that each check was done and the result, and holds only what is needed. Personal information collected in checks is handled under the organisation’s privacy policy.', because: 'Screening records are sensitive personal information.' }
    ],
    roles: [
      { role: 'HR manager', responsibility: 'Carries out and records the checks and their expiry dates.' },
      { role: 'Hiring managers', responsibility: 'Do not make an offer or give access until the checks are complete.' },
      { role: 'IT manager', responsibility: 'Confirms administrator eligibility before administrator access is granted.' }
    ],
    exceptions: 'None for the deed obligations. Where the organisation’s legal advisers advise that an obligation, such as the administrator requirement, must be applied differently for a person, the advice and the department’s agreement are recorded first.',
    nonCompliance: 'A person found without a required check is not given or does not keep access until it is complete, and the gap is raised with the chief information security officer.',
    relatedDocuments: ['Human Resources Security Policy', 'Access Control Policy', 'Competence, Training & Awareness Plan', 'RFFR Security Programme Description'],
    reviewCadence: '{{Interval:document-review}}, and when the deed obligations change.',
    controls: ['RFFR-D1', 'RFFR-D2', 'RFFR-D3', 'RFFR-D4', 'RFFR-D5', 'RFFR-D6'],
    frameworks: ['rffr']
  }
];

/* ============================================================
   Organisation profile — the facts a generated document needs
   that no template can know.

   Every template above is deliberately generic ("the organisation").
   That is right for the parts of a policy that are genuinely
   universal, and wrong for the handful of places ISO 27001 expects
   an organisation to be specific: Clause 4.3's scope boundaries,
   Clause 4.2's interested parties, and the regulatory obligations
   that sit behind both. Those places used to carry wording like
   "to be completed with the specific business units, teams,
   locations and services in scope" — a to-do item shipped inside a
   document, which a practitioner then had to retype into every
   other document that referenced the same facts.

   ORG_PROFILE_FIELDS defines those facts once. They are stored as
   ordinary Settings rows (SettingKey/SettingValue), so this needs
   no new SharePoint list and no schema migration — a tenant
   provisioned before this existed picks it up with no
   re-provisioning, same as any other setting.

   `token` is what a template writes as {{token}}; resolveOrgTokens()
   in app.js substitutes it. A field left blank falls back to its
   `fallback` text, never to an empty gap or a literal "{{token}}"
   leaking into an approved policy.

   `required: true` marks the facts ISO 27001 and ISO 42001 expect the
   organisation to have actually determined (Clause 4). Generic
   wording there would claim a determination nobody made, which is
   the first thing an auditor tests, so a blank required field renders
   as a visible "[To be completed: …]" marker instead, and a document
   carrying one cannot be approved. Their `fallback` is kept only as
   the wording to show in the questionnaire as an example. */
window.ORG_PROFILE_FIELDS = [
  {
    key: 'orgIndustry', token: 'industry', label: 'Industry',
    type: 'select',
    hint: 'Drives the suggested interested parties and regulatory obligations below.',
    fallback: 'the organisation’s sector'
  },
  {
    required: true,
    key: 'orgBusinessUnits', token: 'businessUnits', label: 'Business units and teams in scope',
    type: 'textarea',
    hint: 'The parts of the business the ISMS covers — e.g. "Engineering, Customer Support, Finance". Clause 4.3.',
    fallback: 'all of them — no business unit or team is excluded'
  },
  {
    required: true,
    key: 'orgLocations', token: 'locations', label: 'Locations in scope',
    type: 'textarea',
    hint: 'Offices, sites or "remote-first" — wherever work in scope actually happens.',
    fallback: 'all locations from which the organisation operates'
  },
  {
    required: true,
    key: 'orgServices', token: 'services', label: 'Products or services in scope',
    type: 'textarea',
    hint: 'What the organisation actually delivers to its customers.',
    fallback: 'the services the organisation delivers'
  },
  {
    key: 'orgRiskFinancial', token: 'riskFinancial', label: 'Financial consequence thresholds (risk criteria)',
    type: 'textarea',
    hint: 'The dollar amounts that make a financial consequence Minor, Moderate, Major or Severe for this organisation. Leave blank to use the percentage-of-revenue scale.',
    fallback: 'Negligible under 0.1% of annual revenue; Minor 0.1% to 0.5%; Moderate 0.5% to 2%; Major 2% to 5%; Severe over 5%, or as set by the executive sponsor.'
  },
  {
    required: true,
    key: 'orgLegalName', token: 'legalName', label: 'Legal name of the organisation',
    type: 'text',
    hint: 'As registered, with the ABN or company number. This is the name a certificate is issued to. Clause 4.3.',
    fallback: 'the organisation'
  },
  {
    required: true,
    key: 'orgPeople', token: 'people', label: 'People in scope',
    type: 'textarea',
    hint: 'Employees and contractors who work inside the ISMS. Say how contractors are treated: in scope as personnel (company accounts and devices, bound by the policies), or managed as suppliers through the Supplier Security Policy.',
    fallback: 'All employees, and contractors who work under the organisation’s policies using its accounts and devices.'
  },
  {
    required: true,
    key: 'orgTechnology', token: 'technology', label: 'Technology in scope',
    type: 'textarea',
    hint: 'Where the products and information live: hosting platform and region, code repositories, AI or other key services, Microsoft 365, business applications and endpoints. The asset register holds the detail.',
    fallback: 'The organisation’s cloud platforms, business applications and endpoints, as recorded in the asset register.'
  },
  {
    required: true,
    key: 'orgInterestedParties', token: 'interestedParties', label: 'Interested parties',
    type: 'textarea',
    hint: 'Who depends on the organisation, or has a say in how it handles information. Clause 4.2. Pre-filled from your industry — edit freely.',
    fallback: 'customers, regulators, employees and key suppliers'
  },
  {
    required: true,
    key: 'orgRegulatory', token: 'regulatory', label: 'Regulatory and contractual obligations',
    type: 'textarea',
    hint: 'The laws, standards and contract terms that bind this organisation. Pre-filled from your industry — edit freely.',
    fallback: 'applicable Australian privacy law and its customer contracts'
  },
  {
    key: 'orgExclusions', token: 'exclusions', label: 'Deliberate exclusions from scope',
    type: 'textarea',
    hint: 'Anything explicitly outside the ISMS, and why. Leave blank if nothing is excluded — that is a valid and common answer.',
    fallback: 'nothing — the ISMS covers the whole of the organisation described above'
  },
  /* The Clause 4 context facts below are drafted by the scope & context
     questionnaire (App.orgProfileWizard → CheckpointLib.
     buildOrgContextDraft()) from plain-English answers, then edited
     before saving. Each value is one or more complete sentences, so
     every token sits at the end of a statement and its fallback is a
     complete sentence too. */
  {
    required: true,
    key: 'orgExternalIssues', token: 'externalIssues', label: 'External issues (Clause 4.1)',
    type: 'textarea',
    hint: 'What outside the organisation affects its information security: sector, regulation, threats, customers, suppliers.',
    fallback: 'The regulatory environment, the threat landscape facing the sector, customer and market expectations, and dependence on cloud and other third-party providers.'
  },
  {
    required: true,
    key: 'orgInternalIssues', token: 'internalIssues', label: 'Internal issues (Clause 4.1)',
    type: 'textarea',
    hint: 'What inside the organisation affects it: size, structure, ways of working, capability, change.',
    fallback: 'The organisation’s structure, culture, capability and capacity, its technology estate, and the maturity of its existing controls.'
  },
  {
    required: true,
    key: 'orgPartyRequirements', token: 'partyRequirements', label: 'What interested parties require (Clause 4.2)',
    type: 'textarea',
    hint: 'What each interested party needs or expects of the organisation’s information security.',
    fallback: 'Customers expect confidentiality and availability of their information and services; regulators expect compliance with applicable law; employees expect their personal information to be protected; and owners expect information risk to be managed within appetite.'
  },
  {
    required: true,
    key: 'orgClimate', token: 'climate', label: 'Climate change determination (Clause 4.1/4.2)',
    type: 'textarea',
    hint: 'ISO/IEC 27001:2022 and ISO/IEC 42001:2023 Amendment 1 (2024) require the organisation to determine whether climate change is a relevant issue, and to consider whether interested parties have climate-related requirements. Say what was decided and why.',
    fallback: 'Whether climate change is a relevant issue has been considered, as ISO/IEC 27001:2022 Amendment 1 requires, and the determination is revisited at each management review.'
  },
  {
    required: true,
    key: 'orgInterfaces', token: 'interfaces', label: 'Interfaces and dependencies (Clause 4.3 c)',
    type: 'textarea',
    hint: 'Where the organisation’s activities meet those performed by others, naming each provider: product hosting, AI or other platform services, code repositories, Microsoft 365, IT providers, contractors, customers and remote working. Say what the organisation is responsible for at each.',
    fallback: 'Microsoft 365 and other cloud services, the organisation’s IT and other suppliers, and the customers and partners with whom information is exchanged.'
  },
  {
    required: true,
    key: 'orgScopeStatement', token: 'scopeStatement', label: 'Scope statement',
    type: 'textarea',
    hint: 'One sentence summarising the scope — the form a certification body prints on the certificate.',
    fallback: 'The information security management system of the organisation, covering the services it delivers, in accordance with the current Statement of Applicability.'
  },
  /* ISO 42001 counterparts, drafted by the questionnaire's AI step
     (CheckpointLib.buildAimsContextDraft()) for tenants entitled to
     ISO 42001, and used by the AI Management System Scope. */
  {
    aims: true,
    required: true,
    key: 'orgAiSystems', token: 'aiSystems', label: 'AI systems in scope',
    type: 'textarea',
    hint: 'Pre-filled from the AI system register. Name each system and what it is used for.',
    fallback: 'The AI systems recorded in the organisation’s AI system register, whether developed, procured or used by staff.'
  },
  {
    aims: true,
    required: true,
    key: 'orgAiRole', token: 'aiRole', label: 'The organisation’s role for AI',
    type: 'textarea',
    hint: 'Provider (it supplies AI systems to others), user/deployer (it uses AI systems provided by others), or both. ISO 42001 Clause 4.1.',
    fallback: 'The organisation’s role for each AI system in scope — as a provider, a user (deployer), or both — is recorded in the AI system register.'
  },
  {
    aims: true,
    required: true,
    key: 'orgAiIssues', token: 'aiIssues', label: 'AI-specific issues (ISO 42001 Clause 4.1)',
    type: 'textarea',
    hint: 'What inside and outside the organisation affects how it governs AI: regulation, providers, adoption, data.',
    fallback: 'Emerging AI regulation and customer expectations, dependence on third-party AI providers, and the pace at which AI tools are being adopted.'
  },
  {
    aims: true,
    required: true,
    key: 'orgAiConcernsChannel', token: 'aiConcernsChannel', label: 'Where AI concerns are reported',
    type: 'textarea',
    hint: 'The channel anyone uses to raise a concern about an AI system, for example a shared mailbox, a form or a named person. An auditor asks where it is. ISO 42001 control A.3.3.',
    fallback: 'A channel the organisation names and tells its personnel about.'
  },
  {
    aims: true,
    required: true,
    key: 'orgAimsScopeStatement', token: 'aimsScopeStatement', label: 'AI management system scope statement',
    type: 'textarea',
    hint: 'One sentence summarising the scope of the AI management system.',
    fallback: 'The AI management system of the organisation, covering the AI systems it develops, provides or uses in support of the services it delivers.'
  },
  /* DISP/IRAP system questions (1.291.0): what the system security plan and
     the system-level documents say about the real system. Asked only of a
     tenant that holds DISP/IRAP. Blank answers show as "[To be completed]"
     and block approval, because a plan that invents a boundary or a data
     flow is the first thing an assessor catches. The fallback is only an
     example to prompt the answer. */
  {
    irap: true, required: true,
    key: 'orgSysName', token: 'systemName', label: 'System name',
    type: 'text',
    hint: 'The name the authorising officer and the assessor will use for the system being assessed.',
    fallback: 'the system'
  },
  {
    irap: true, required: true,
    key: 'orgSysClassification', token: 'systemClassification', label: 'Highest classification of the information it handles',
    type: 'text',
    hint: 'For example OFFICIAL: Sensitive or PROTECTED. This decides which ISM controls apply. State what the system actually handles, not what you hope to win.',
    fallback: 'the highest classification of the information the system handles'
  },
  {
    irap: true, required: true,
    key: 'orgSysPurpose', token: 'systemPurpose', label: 'What the system is for',
    type: 'textarea',
    hint: 'Its purpose and the business it supports, in a sentence or two.',
    fallback: 'the purpose of the system'
  },
  {
    irap: true, required: true,
    key: 'orgSysBoundary', token: 'systemBoundary', label: 'System boundary',
    type: 'textarea',
    hint: 'What is inside the system and what is outside it: the components, the environments, the locations and the cloud services, and what you rely on but do not control.',
    fallback: 'what is inside and outside the boundary of the system'
  },
  {
    irap: true, required: true,
    key: 'orgSysUsers', token: 'systemUsers', label: 'Users and connected systems',
    type: 'textarea',
    hint: 'Who uses the system (staff, customers, suppliers, administrators) and every system it connects to, with the direction of the connection.',
    fallback: 'who uses the system and what it connects to'
  },
  {
    irap: true, required: true,
    key: 'orgSysArchitecture', token: 'systemArchitecture', label: 'Security architecture',
    type: 'textarea',
    hint: 'How the system is built and where its security comes from: hosting and region, network zones, identity and access, encryption, logging and monitoring, and the services provided by others. A diagram can be attached to the document.',
    fallback: 'how the system is built and secured'
  },
  {
    irap: true, required: true,
    key: 'orgSysDataFlows', token: 'systemDataFlows', label: 'How information moves through the system',
    type: 'textarea',
    hint: 'Where classified information comes in, where it is stored and processed, where it leaves, and who can reach it at each step.',
    fallback: 'how information enters, moves through and leaves the system'
  },
  {
    irap: true, required: true,
    key: 'orgSysOwner', token: 'systemOwner', label: 'System owner',
    type: 'text',
    hint: 'The role or person who is responsible for the system day to day.',
    fallback: 'the system owner'
  },
  {
    irap: true, required: true,
    key: 'orgSysAO', token: 'authorisingOfficer', label: 'Authorising officer',
    type: 'text',
    hint: 'The person who accepts the security risk and authorises the system to operate. This is not the assessor.',
    fallback: 'the authorising officer'
  }
];

/* Which management-system clauses each generated document evidences —
   read by CheckpointLib.clauseUpdatesForDocument() (lib.js), which
   links the document to those clauses in the register automatically.

   `implements: true` only where writing and approving the document IS
   what the clause requires: determining the context (4.1/4.2), the
   scope (4.3), the policy (5.2), assigning roles (5.3), and determining
   communications (7.4). Everywhere else the document defines a process
   the clause also requires to be OPERATED — risks actually assessed,
   audits actually run, reviews actually held — so an approved procedure
   is evidence towards the clause, not proof it is met. Those clauses
   get the evidence link and move to In progress; marking them
   Implemented stays a practitioner's call, made once the records exist. */
window.CLAUSE_DOCUMENT_MAP = {
  'context-interested-parties': [{ fw: 'iso27001', code: '4.1', implements: true }, { fw: 'iso27001', code: '4.2', implements: true }],
  'isms-scope': [{ fw: 'iso27001', code: '4.3', implements: true }],
  'infosec-policy': [{ fw: 'iso27001', code: '5.2', implements: true }, { fw: 'iso27001', code: '5.1', implements: false }, { fw: 'iso27001', code: '7.1', implements: false }],
  'roles-responsibilities': [{ fw: 'iso27001', code: '5.3', implements: true }, { fw: 'iso42001', code: '5.3', implements: true }],
  'risk-management-framework': [{ fw: 'iso27001', code: '6.1.1', implements: false }, { fw: 'iso27001', code: '6.1.2', implements: false }, { fw: 'iso27001', code: '6.1.3', implements: false }, { fw: 'iso27001', code: '8.2', implements: false }, { fw: 'iso27001', code: '8.3', implements: false }],
  'infosec-objectives-metrics': [{ fw: 'iso27001', code: '6.2', implements: false }, { fw: 'iso27001', code: '9.1', implements: false }],
  'isms-change-planning': [{ fw: 'iso27001', code: '6.3', implements: false }],
  'operational-planning-control': [{ fw: 'iso27001', code: '8.1', implements: false }],
  'competence-awareness-plan': [{ fw: 'iso27001', code: '7.2', implements: false }, { fw: 'iso27001', code: '7.3', implements: false }],
  'communication-plan': [{ fw: 'iso27001', code: '7.4', implements: true }],
  'document-control-procedure': [{ fw: 'iso27001', code: '7.5.2', implements: false }, { fw: 'iso27001', code: '7.5.3', implements: false }],
  'internal-audit-procedure': [{ fw: 'iso27001', code: '9.2', implements: false }],
  'management-review-procedure': [{ fw: 'iso27001', code: '9.3', implements: false }, { fw: 'iso27001', code: '10.1', implements: false }],
  'nonconformity-corrective-action': [{ fw: 'iso27001', code: '10.2', implements: false }],
  'aims-scope': [{ fw: 'iso42001', code: '4.3', implements: true }, { fw: 'iso42001', code: '4.1', implements: false }, { fw: 'iso42001', code: '4.2', implements: false }],
  'ai-policy': [{ fw: 'iso42001', code: '5.2', implements: true }],
  'ai-risk-framework': [{ fw: 'iso42001', code: '6.1.2', implements: false }, { fw: 'iso42001', code: '6.1.3', implements: false }],
  'ai-impact-assessment': [{ fw: 'iso42001', code: '6.1.4', implements: false }],
  'ai-objectives-metrics': [{ fw: 'iso42001', code: '6.2', implements: false }]
};

/* The scope & context questionnaire — plain-English questions a client
   can answer without knowing ISO 27001, each one feeding
   CheckpointLib.buildOrgContextDraft() (lib.js), which drafts the
   Clause 4 fields above from them. Stored as ordinary Settings rows
   under `key` so the questionnaire re-opens with its previous answers.
   An empty answer ('') contributes nothing to the draft. */
window.ORG_CONTEXT_QUESTIONS = [
  { id: 'size', key: 'orgSize', label: 'How many people work for the organisation?', options: [
    { value: 'micro', label: 'Fewer than 20' }, { value: 'small', label: '20 to 99' },
    { value: 'medium', label: '100 to 499' }, { value: 'large', label: '500 or more' }] },
  { id: 'workModel', key: 'orgWorkModel', label: 'Where do people work?', options: [
    { value: 'office', label: 'Mainly in our own offices' }, { value: 'hybrid', label: 'A mix of office and home or remote' },
    { value: 'remote', label: 'Fully remote' }] },
  /* Drives the suggested Annex A exclusions (CheckpointLib.
     suggestedExclusions): no premises supports excluding the physical
     perimeter, entry, office, monitoring, secure area, utilities and
     cabling controls. */
  { id: 'premises', key: 'orgPremises', label: 'Does the organisation have premises of its own?', options: [
    { value: 'none', label: 'No: no office, server room or other site' }, { value: 'office', label: 'An office, but no server room or other secure area' },
    { value: 'onsite', label: 'Yes, including a server room, comms room or other secure area' }] },
  { id: 'itModel', key: 'orgItModel', label: 'Who runs the organisation’s IT?', options: [
    { value: 'inhouse', label: 'Our own IT staff' }, { value: 'msp', label: 'A managed service provider (MSP)' },
    { value: 'mixed', label: 'A mix of our own staff and an MSP' }] },
  { id: 'cloud', key: 'orgCloud', label: 'Which cloud services hold the organisation’s information?', options: [
    { value: 'm365', label: 'Microsoft 365 only' }, { value: 'saas', label: 'Microsoft 365 plus other online (SaaS) applications' },
    { value: 'iaas', label: 'All of those, plus our own servers in Azure, AWS or similar' }] },
  { id: 'develops', key: 'orgDevelops', label: 'Does the organisation develop its own software?', options: [
    { value: 'no', label: 'No' }, { value: 'yes', label: 'Yes, with our own developers' },
    { value: 'outsourced', label: 'Yes, partly or wholly through an external development partner' }] },
  { id: 'personalData', key: 'orgPersonalData', label: 'What personal information does it hold?', options: [
    { value: 'staff', label: 'Only about our own staff' }, { value: 'customers', label: 'About customers or members of the public' },
    { value: 'sensitive', label: 'Sensitive information, such as health or financial records' }] },
  { id: 'customerDemand', key: 'orgCustomerDemand', label: 'Do customers ask for evidence of your security?', options: [
    { value: 'rarely', label: 'Rarely' }, { value: 'often', label: 'Often — security questionnaires, due diligence' },
    { value: 'contract', label: 'It is written into our contracts, or certification is required' }] },
  { id: 'ai', key: 'orgAiUse', label: 'How does the organisation use AI?', options: [
    { value: 'none', label: 'It does not' }, { value: 'tools', label: 'Staff use AI tools such as Copilot or ChatGPT' },
    { value: 'builds', label: 'We build AI into our own products or services' }] },
  { id: 'change', key: 'orgChange', label: 'Is the organisation going through change?', options: [
    { value: 'stable', label: 'No — broadly stable' }, { value: 'growing', label: 'Growing quickly' },
    { value: 'major', label: 'Major change, such as a restructure, merger or system migration' }] },
  { id: 'climate', key: 'orgClimateRelevant', label: 'Could climate change (for example extreme weather) disrupt the organisation, its sites or its key suppliers?', options: [
    { value: 'relevant', label: 'Yes, it could' }, { value: 'not-relevant', label: 'No — not materially' }] },
  /* ISO/IEC 27701:2025 Clause 4.1 — asked only of tenants entitled to
     ISO 27701 (the `fw` filter in App.orgProfileWizard). */
  { id: 'piiRole', key: 'orgPiiRole', fw: 'iso27701', label: 'For the personal information it handles, does the organisation decide why and how it is used (a PII controller), or process it on someone else\u2019s instructions (a PII processor)?', options: [
    { value: 'controller', label: 'We decide (PII controller)' }, { value: 'processor', label: 'We process it for our customers, on their instructions (PII processor)' },
    { value: 'both', label: 'Both, for different activities' }] },
  /* Privacy Act screening (1.304.0): asked only of tenants entitled to the Privacy Act module. A screening
     question from the OAIC's published tests, not legal advice; it never switches anything off. */
  { id: 'privacyActApplies', key: 'orgPrivacyActApplies', fw: 'privacyact', label: 'Does the Privacy Act 1988 apply to the organisation? This is a screening question using the OAIC\u2019s published tests. It is not legal advice, so choose \u201cNot sure\u201d if in doubt.', options: [
    { value: 'agency', label: 'Yes: we are a federal government agency' },
    { value: 'turnover', label: 'Yes: our annual turnover has been over $3 million in any financial year since 2002 (turnover means all income, not profit)' },
    { value: 'other-test', label: 'Yes: another test applies (we provide a health service, buy or sell personal information, deliver a Commonwealth contract, run a tenancy or credit reporting database, are an AML/CTF reporting entity, hold tax file numbers, or have opted in)' },
    { value: 'state', label: 'We are a state or territory agency (a state privacy law usually applies instead)' },
    { value: 'probably-not', label: 'Probably not: turnover under $3 million and none of those other tests' },
    { value: 'unsure', label: 'Not sure' }] },
  { id: 'climateReqs', key: 'orgClimatePartyReqs', label: 'Do customers, regulators or other interested parties have climate-related requirements of the organisation (for example services that withstand extreme weather, or climate reporting)?', options: [
    { value: 'yes', label: 'Yes, some do' }, { value: 'no', label: 'No — none we are aware of' }] }
];

/* Australian-market industry presets. These pre-fill the two fields
   practitioners most often stall on — interested parties (Clause
   4.2) and regulatory obligations — with the ones that actually
   apply to that sector here, rather than a generic list.

   Everything here is a STARTING POINT the practitioner edits, not
   an assertion that a given law binds a given client: whether the
   Privacy Act's small-business exemption applies, whether an entity
   is APRA-regulated, and whether a system is SOCI-critical are all
   organisation-specific determinations no preset can make. The
   wizard says so on the same screen. */
window.INDUSTRY_PROFILES = [
  {
    id: 'saas', label: 'Technology / SaaS',
    interestedParties: 'Enterprise and SMB customers, prospective customers’ procurement and security teams, investors, employees, cloud and sub-processor suppliers, and the regulators of the markets the product is sold into.',
    regulatory: 'Privacy Act 1988 (Cth) and the Australian Privacy Principles; the Notifiable Data Breaches scheme; customer contractual security schedules and DPAs; where customers are overseas, GDPR or equivalent obligations flowed down by contract.',
    externalIssues: 'a competitive SaaS market in which buyers expect independent security assurance, and customers in several jurisdictions each bringing their own privacy obligations'
  },
  {
    id: 'healthcare', label: 'Healthcare / Medical',
    interestedParties: 'Patients and their families, treating clinicians and referrers, Medicare and private health insurers, the Australian Digital Health Agency, state health departments, employees, and clinical-system and pathology suppliers.',
    regulatory: 'Privacy Act 1988 (Cth) — noting health information is sensitive information and the small-business exemption does not apply to health service providers; My Health Records Act 2012; state health records legislation; the Notifiable Data Breaches scheme.',
    externalIssues: 'a sector heavily targeted by ransomware because clinical services cannot tolerate downtime, with strict expectations for health information privacy'
  },
  {
    id: 'finserv', label: 'Financial services',
    interestedParties: 'Retail and wholesale customers, APRA and ASIC, AUSTRAC, the board and risk committee, employees, outsourced service providers and material service providers, and scheme or clearing counterparties.',
    regulatory: 'APRA CPS 234 (Information Security) and CPS 230 (Operational Risk Management) where APRA-regulated; AFSL obligations; AML/CTF Act 2006 and AUSTRAC reporting; Privacy Act 1988 (Cth); the Notifiable Data Breaches scheme.',
    externalIssues: 'prudential and conduct regulation (APRA and ASIC) with explicit information security and operational resilience expectations, and persistent fraud and account-takeover attempts'
  },
  {
    id: 'government', label: 'Government / public sector',
    interestedParties: 'Citizens and service recipients, the responsible minister and department, the relevant Auditor-General, other agencies sharing data, employees, and contracted service providers.',
    regulatory: 'The Protective Security Policy Framework (PSPF) and the ISM where applicable; state equivalents such as Queensland’s IS18 or the NSW Cyber Security Policy; Privacy Act 1988 (Cth) or the state privacy act that applies; public-records and archives legislation.',
    externalIssues: 'government security policy (the PSPF and the ISM, or the state equivalent) with annual reporting obligations, and high public and ministerial scrutiny of any data breach'
  },
  {
    id: 'defence', label: 'Defence industry',
    interestedParties: 'The Department of Defence and its Defence Industry Security Office, prime contractors and their supply chains, security-cleared personnel, the Australian Signals Directorate, and subcontractors handling controlled information.',
    regulatory: 'Defence Industry Security Program (DISP) membership conditions; the Information Security Manual (ISM); the Defence Security Principles Framework; export-control obligations under the Defence Trade Controls Act 2012; Privacy Act 1988 (Cth).',
    externalIssues: 'security requirements set by Defence (DISP and the ISM) as a condition of contracts, targeting by state-sponsored actors, and export-control obligations on technical data'
  },
  {
    id: 'education', label: 'Education / training',
    interestedParties: 'Students and, where students are minors, their parents or guardians; academic and professional staff; accrediting and regulatory bodies such as TEQSA or ASQA; funding departments; alumni; and learning-platform suppliers.',
    regulatory: 'Privacy Act 1988 (Cth) or the applicable state privacy act; the ESOS Act and National Code where international students are enrolled; state child-safety and working-with-children obligations; the Notifiable Data Breaches scheme.',
    externalIssues: 'large and changing user populations of students and staff, duty-of-care expectations where students are minors, and a sector frequently targeted by credential theft'
  },
  {
    id: 'critical-infra', label: 'Critical infrastructure / utilities',
    interestedParties: 'End consumers and connected communities, the Cyber and Infrastructure Security Centre, sector regulators, state emergency and essential-services bodies, employees, and operational-technology and maintenance suppliers.',
    regulatory: 'Security of Critical Infrastructure Act 2018 (SOCI) — including the critical infrastructure risk management program and mandatory cyber incident reporting obligations where the entity is a responsible entity; sector-specific licence conditions; Privacy Act 1988 (Cth).',
    externalIssues: 'obligations under the Security of Critical Infrastructure Act, targeting by state-sponsored and criminal actors, and the safety consequences of disruption to operational technology'
  },
  {
    /* Consultancies, accountants, engineers, IT and other advisers.
       Kept free of anything only a law firm has (trust accounts, legal
       professional privilege, a law society): those live in the Legal
       services preset below, so an adviser is not handed obligations
       that do not bind it. */
    id: 'proserv', label: 'Professional services / consulting',
    interestedParties: 'Clients and prospective clients (including their procurement and security teams), employees and contractors, professional indemnity and cyber insurers, any professional body the organisation or its people belong to, and the platform and hosting suppliers that hold client material.',
    regulatory: 'Privacy Act 1988 (Cth) and the Notifiable Data Breaches scheme where they apply; confidentiality and security terms in client contracts and engagement terms; and any professional code of conduct the organisation or its people are bound by.',
    externalIssues: 'clients entrusting confidential material to their advisers and increasingly asking for evidence of their security, and business email compromise targeting invoices and payments'
  },
  {
    id: 'legal', label: 'Legal services',
    interestedParties: 'Clients and their own regulators, the courts, the state law society or legal services regulator, professional indemnity insurers, employees and contractors, and the practice-management, document and hosting suppliers that hold client material.',
    regulatory: 'Privacy Act 1988 (Cth) and the Notifiable Data Breaches scheme; legal professional privilege and the duty of confidentiality; the Legal Profession Uniform Law or the state equivalent, including trust account rules; client contractual security and confidentiality terms.',
    externalIssues: 'clients entrusting privileged and confidential material and increasingly assessing their lawyers’ security, and business email compromise targeting settlements and trust account payments'
  },
  {
    id: 'notforprofit', label: 'Not-for-profit / community',
    interestedParties: 'Service recipients and their families, donors and members, the ACNC, grant-funding bodies and government departments, volunteers and employees, and service-delivery partners.',
    regulatory: 'Privacy Act 1988 (Cth) where it applies; ACNC governance standards; grant and funding-agreement security conditions; state child-safety obligations where services are delivered to minors.',
    externalIssues: 'limited funding for security, funders and grant bodies attaching security conditions, and the trust of donors and vulnerable service recipients'
  },
  {
    id: 'other', label: 'Other / general',
    interestedParties: 'Customers, regulators, employees, shareholders or owners, and key suppliers.',
    regulatory: 'Privacy Act 1988 (Cth) and the Notifiable Data Breaches scheme where applicable, and the organisation’s customer contractual obligations.',
    externalIssues: 'the regulatory environment and customer expectations of the markets the organisation operates in'
  }
];

/* Preset wording Checkpoint used to ship and has since replaced. A
   saved Clause 4 field that still reads exactly like one of these was
   never edited by anyone, so re-running the questionnaire may replace
   it with the current preset for the industry chosen now
   (CheckpointLib.isPresetText). Append an entry here whenever a preset
   above is reworded, or tenants keep the old text forever. */
window.INDUSTRY_PROFILES_RETIRED = [
  {
    /* Professional services before 1.225.0: written for law firms. */
    id: 'proserv',
    interestedParties: 'Clients and their own regulators, professional and registration bodies, insurers, employees and contractors, and the platform and hosting suppliers that hold client material.',
    regulatory: 'Privacy Act 1988 (Cth); professional confidentiality and, where legal services are provided, legal professional privilege obligations; client contractual security and confidentiality terms; the Notifiable Data Breaches scheme.',
    externalIssues: 'clients entrusting confidential material and increasingly assessing their advisers’ security, and business email compromise targeting payments and trust accounts'
  }
];

/* Self-declared technology checklist for the Threat intel view
   (app.js's renderThreatIntel()). Checkpoint's own posture checks only
   ever see what Microsoft Graph exposes about a tenant's Microsoft 365
   estate — it has no way to discover what's running at the network edge
   or on-premises, so unlike orgIndustry above (which drives real
   regulatory text), this is a short, practitioner-ticked list rather
   than anything inferred. Each option's `tags` match the topic tags
   lambda/threat-intel.js attaches to CISA KEV entries (see its TAG_RULES)
   — lib.js's rankThreatIntelItems() surfaces an entry first when its
   tags overlap with whatever's ticked here. */
window.TECH_STACK_OPTIONS = [
  /* Every tag here must be one lambda/threat-intel.js's TAG_RULES can
     actually emit, and every tag TAG_RULES emits (bar its 'general'
     fallback) must appear here — otherwise the checkbox is inert or the
     advisory is unreachable. test/threat-intel-vocabulary.test.mjs
     holds both directions; see its header for how that drifted. */
  { id: 'microsoft-estate', label: 'Microsoft Windows, Office, Exchange or SharePoint', tags: ['microsoft'] },
  { id: 'network-edge', label: 'Firewall / VPN / network edge appliance', tags: ['network-edge'] },
  { id: 'virtualization', label: 'On-premises virtualization (VMware, Hyper-V)', tags: ['virtualization'] },
  { id: 'onprem-identity', label: 'On-premises Active Directory / ADFS', tags: ['identity'] },
  { id: 'storage-nas', label: 'Network storage appliances (NAS/SAN)', tags: ['storage-nas'] },
  { id: 'ics-ot', label: 'Industrial control / operational technology systems', tags: ['ics-ot'] },
  { id: 'file-transfer', label: 'Managed file transfer software', tags: ['file-transfer'] },
  { id: 'collaboration', label: 'Atlassian (Jira/Confluence) or similar collaboration tools', tags: ['collaboration'] },
  { id: 'browser', label: 'Chrome, Edge, Firefox or Safari as a managed browser', tags: ['browser'] }
];
