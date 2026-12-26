/* ============================================================
   Checkpoint — data layer
   Two interchangeable stores:
     DemoStore — localStorage, seeded demo data (no sign-in)
     SpStore   — SharePoint lists in the signed-in client tenant,
                 provisioned on first run via Microsoft Graph
   Both expose the same async interface used by app.js.
   ============================================================ */
/* The user's own calendar date as YYYY-MM-DD (1.228.0) — the same as
   CheckpointLib.todayStr(), kept here so store.js stands alone. */
function storeToday(d) {
  var x = d instanceof Date ? d : new Date();
  return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
}

/* ============================================================
   Framework registry — each entry is a purchasable module.
   Add a new framework by adding a key here (+ its control set)
   and adding its id to FRAMEWORK_ORDER. Nothing else in the app
   needs to change — the sidebar, SoA and reports all read from
   this registry plus each client's Entitlements list.
   ============================================================ */
window.FRAMEWORKS = {
  iso27001: {
    id: 'iso27001', name: 'ISO 27001', tag: 'Security',
    edition: "ISO/IEC 27001:2022",
    blurb: 'Information security management system — the full 93-control Annex A (2022 revision), across Organizational, People, Physical and Technological themes.',
    controls: [
      /* A.5 — Organizational controls (37) */
      { code: 'A.5.1',  t: 'Policies for information security',                              app: true, map: 'SOC2 CC1.1 · NIST GV.PO · ISO27701 A.3.3' },
      { code: 'A.5.2',  t: 'Information security roles and responsibilities',                app: true, map: 'ISO42001 AI.3.2 · NIST GV.RR · ISO27701 A.3.4' },
      { code: 'A.5.3',  t: 'Segregation of duties',                                          app: true, map: 'SOC2 CC5.2' },
      { code: 'A.5.4',  t: 'Management responsibilities',                                    app: true, map: 'SOC2 CC1.1' },
      { code: 'A.5.5',  t: 'Contact with authorities',                                       app: true, map: 'DISP.30' },
      { code: 'A.5.6',  t: 'Contact with special interest groups',                           app: true, map: '' },
      { code: 'A.5.7',  t: 'Threat intelligence',                                            app: true, map: 'NIST ID.RA' },
      { code: 'A.5.8',  t: 'Information security in project management',                     app: true, map: 'SOC2 CC2.1' },
      { code: 'A.5.9',  t: 'Inventory of information and other associated assets',           app: true, map: 'SOC2 CC6.1 · NIST ID.AM' },
      { code: 'A.5.10', t: 'Acceptable use of information and other associated assets',      app: true, map: '' },
      { code: 'A.5.11', t: 'Return of assets',                                               app: true, map: '' },
      { code: 'A.5.12', t: 'Classification of information',                                  app: true, map: 'ISO27701 A.3.5' },
      { code: 'A.5.13', t: 'Labelling of information',                                        app: true, map: 'ISO27701 A.3.6' },
      { code: 'A.5.14', t: 'Information transfer',                                            app: true, map: 'SOC2 CC6.7 · ISO27701 A.3.7' },
      { code: 'A.5.15', t: 'Access control',                                                  app: true, map: 'SOC2 CC6.1 · NIST PR.AA' },
      { code: 'A.5.16', t: 'Identity management',                                             app: true, map: 'SOC2 CC6.2 · NIST PR.AA · ISO27701 A.3.8' },
      { code: 'A.5.17', t: 'Authentication information',                                      app: true, map: 'SOC2 CC6.1 · E8.7' },
      { code: 'A.5.18', t: 'Access rights',                                                   app: true, map: 'SOC2 CC6.3 · ISO27701 A.3.9' },
      { code: 'A.5.19', t: 'Information security in supplier relationships',                  app: true, map: 'SOC2 CC9.2 · DISP.26' },
      { code: 'A.5.20', t: 'Addressing information security within supplier agreements',      app: true, map: 'SOC2 CC9.2 · ISO27701 A.3.10' },
      { code: 'A.5.21', t: 'Managing information security in the ICT supply chain',           app: true, map: 'DISP.26' },
      { code: 'A.5.22', t: 'Monitoring, review and change management of supplier services',   app: true, map: 'SOC2 CC9.2' },
      { code: 'A.5.23', t: 'Information security for use of cloud services',                  app: true, map: 'SOC2 CC6.7 · NIST PR.DS' },
      { code: 'A.5.24', t: 'Information security incident management planning & preparation', app: true, map: 'NIST RS.MA · ISO27701 A.3.11' },
      { code: 'A.5.25', t: 'Assessment and decision on information security events',          app: true, map: 'NIST DE.AE' },
      { code: 'A.5.26', t: 'Response to information security incidents',                      app: true, map: 'NIST RS.CO · DISP.34 · ISO27701 A.3.12' },
      { code: 'A.5.27', t: 'Learning from information security incidents',                    app: true, map: 'NIST ID.IM' },
      { code: 'A.5.28', t: 'Collection of evidence',                                          app: true, map: '' },
      { code: 'A.5.29', t: 'Information security during disruption',                          app: true, map: 'NIST RC.RP' },
      { code: 'A.5.30', t: 'ICT readiness for business continuity',                           app: true, map: 'SOC2 A1.2 · NIST RC.RP' },
      { code: 'A.5.31', t: 'Legal, statutory, regulatory and contractual requirements',       app: true, map: 'ISO27701 A.3.13' },
      { code: 'A.5.32', t: 'Intellectual property rights',                                    app: true, map: '' },
      { code: 'A.5.33', t: 'Protection of records',                                           app: true, map: 'ISO27701 A.3.14' },
      { code: 'A.5.34', t: 'Privacy and protection of PII',                                   app: true, map: 'ISO27701 A.1.2.3 · A.3.13' },
      { code: 'A.5.35', t: 'Independent review of information security',                      app: true, map: 'SOC2 CC4.1 · ISO27701 A.3.15' },
      { code: 'A.5.36', t: 'Compliance with policies, rules and standards',                   app: true, map: 'SOC2 CC4.1 · ISO27701 A.3.16' },
      { code: 'A.5.37', t: 'Documented operating procedures',                                 app: true, map: 'SOC2 CC5.2' },
      /* A.6 — People controls (8) */
      { code: 'A.6.1',  t: 'Screening',                                                       app: true, map: 'DISP.4' },
      { code: 'A.6.2',  t: 'Terms and conditions of employment',                              app: true, map: '' },
      { code: 'A.6.3',  t: 'Information security awareness, education and training',          app: true, map: 'SOC2 CC1.4 · NIST PR.AT · ISO27701 A.3.17' },
      { code: 'A.6.4',  t: 'Disciplinary process',                                            app: true, map: '' },
      { code: 'A.6.5',  t: 'Responsibilities after termination or change of employment',      app: true, map: 'SOC2 CC6.3' },
      { code: 'A.6.6',  t: 'Confidentiality or non-disclosure agreements',                    app: true, map: 'DISP.4 · ISO27701 A.3.18' },
      { code: 'A.6.7',  t: 'Remote working',                                                  app: true, map: '' },
      { code: 'A.6.8',  t: 'Information security event reporting',                            app: true, map: 'ISO42001 AI.3.3 · ISO42001 AI.8.3' },
      /* A.7 — Physical controls (14) */
      { code: 'A.7.1',  t: 'Physical security perimeters',                                    app: true, map: 'DISP.12' },
      { code: 'A.7.2',  t: 'Physical entry',                                                  app: true, map: 'DISP.15' },
      { code: 'A.7.3',  t: 'Securing offices, rooms and facilities',                          app: true, map: '' },
      { code: 'A.7.4',  t: 'Physical security monitoring',                                    app: true, map: '' },
      { code: 'A.7.5',  t: 'Protecting against physical and environmental threats',           app: true, map: '' },
      { code: 'A.7.6',  t: 'Working in secure areas',                                         app: true, map: 'DISP.13' },
      { code: 'A.7.7',  t: 'Clear desk and clear screen',                                     app: true, map: 'ISO27701 A.3.19' },
      { code: 'A.7.8',  t: 'Equipment siting and protection',                                 app: true, map: '' },
      { code: 'A.7.9',  t: 'Security of assets off-premises',                                 app: true, map: '' },
      { code: 'A.7.10', t: 'Storage media',                                                   app: true, map: 'SOC2 CC6.7 · ISO27701 A.3.20' },
      { code: 'A.7.11', t: 'Supporting utilities',                                            app: true, map: '' },
      { code: 'A.7.12', t: 'Cabling security',                                                app: true, map: '' },
      { code: 'A.7.13', t: 'Equipment maintenance',                                           app: true, map: '' },
      { code: 'A.7.14', t: 'Secure disposal or re-use of equipment',                          app: true, map: 'ISO27701 A.3.21' },
      /* A.8 — Technological controls (34) */
      { code: 'A.8.1',  t: 'User endpoint devices',                                           app: true, map: 'NIST PR.PS · ISO27701 A.3.22' },
      { code: 'A.8.2',  t: 'Privileged access rights',                                        app: true, map: 'SOC2 CC6.3 · E8.5 · NIST PR.AA' },
      { code: 'A.8.3',  t: 'Information access restriction',                                  app: true, map: 'SOC2 CC6.1' },
      { code: 'A.8.4',  t: 'Access to source code',                                            app: true, map: 'SOC2 CC8.1' },
      { code: 'A.8.5',  t: 'Secure authentication',                                            app: true, map: 'SOC2 CC6.1 · E8.7 · NIST PR.AA · ISO27701 A.3.23' },
      { code: 'A.8.6',  t: 'Capacity management',                                             app: true, map: '' },
      { code: 'A.8.7',  t: 'Protection against malware',                                      app: true, map: 'SOC2 CC6.8 · E8.1 · NIST DE.CM' },
      { code: 'A.8.8',  t: 'Management of technical vulnerabilities',                         app: true, map: 'SOC2 CC7.1 · E8.2 · NIST ID.RA' },
      { code: 'A.8.9',  t: 'Configuration management',                                        app: true, map: 'SOC2 CC5.2' },
      { code: 'A.8.10', t: 'Information deletion',                                            app: true, map: 'ISO27701 A.1.4.6' },
      { code: 'A.8.11', t: 'Data masking',                                                     app: true, map: 'ISO27701 A.1.4.5' },
      { code: 'A.8.12', t: 'Data leakage prevention',                                          app: true, map: 'NIST PR.DS' },
      { code: 'A.8.13', t: 'Information backup',                                              app: true, map: 'SOC2 A1.2 · E8.8 · NIST PR.DS · ISO27701 A.3.24' },
      { code: 'A.8.14', t: 'Redundancy of information processing facilities',                 app: true, map: 'NIST PR.IR' },
      { code: 'A.8.15', t: 'Logging',                                                         app: true, map: 'SOC2 CC7.2 · NIST DE.AE · ISO27701 A.3.25' },
      { code: 'A.8.16', t: 'Monitoring activities',                                           app: true, map: 'SOC2 CC4.1 · NIST DE.CM' },
      { code: 'A.8.17', t: 'Clock synchronization',                                           app: true, map: '' },
      { code: 'A.8.18', t: 'Use of privileged utility programs',                              app: true, map: 'SOC2 CC6.3' },
      { code: 'A.8.19', t: 'Installation of software on operational systems',                 app: true, map: 'SOC2 CC6.8 · E8.1' },
      { code: 'A.8.20', t: 'Networks security',                                               app: true, map: 'NIST PR.IR' },
      { code: 'A.8.21', t: 'Security of network services',                                    app: true, map: '' },
      { code: 'A.8.22', t: 'Segregation of networks',                                         app: true, map: 'NIST PR.IR' },
      { code: 'A.8.23', t: 'Web filtering',                                                   app: true, map: '' },
      { code: 'A.8.24', t: 'Use of cryptography',                                             app: true, map: 'SOC2 CC6.7 · NIST PR.DS · ISO27701 A.3.26' },
      { code: 'A.8.25', t: 'Secure development life cycle',                                   app: true, map: 'ISO42001 AI.6.1.3 · ISO27701 A.3.27' },
      { code: 'A.8.26', t: 'Application security requirements',                               app: true, map: 'SOC2 CC8.1 · ISO27701 A.3.28' },
      { code: 'A.8.27', t: 'Secure system architecture and engineering principles',           app: true, map: 'ISO27701 A.3.29' },
      { code: 'A.8.28', t: 'Secure coding',                                                   app: true, map: 'SOC2 CC8.1' },
      { code: 'A.8.29', t: 'Security testing in development and acceptance',                  app: true, map: 'ISO42001 AI.6.2.4' },
      { code: 'A.8.30', t: 'Outsourced development',                                          app: true, map: 'SOC2 CC9.2 · ISO27701 A.3.30' },
      { code: 'A.8.31', t: 'Separation of development, test and production environments',     app: true, map: '' },
      { code: 'A.8.32', t: 'Change management',                                               app: true, map: 'SOC2 CC8.1 · ISO42001 AI.6.2.3' },
      { code: 'A.8.33', t: 'Test information',                                                app: true, map: 'ISO27701 A.3.31' },
      { code: 'A.8.34', t: 'Protection of information systems during audit testing',          app: true, map: 'DISP.16' }
    ]
  },
  soc2: {
    id: "soc2", name: "SOC 2", tag: "Trust",
    edition: "AICPA Trust Services Criteria 2017 (points of focus revised 2022)",
    blurb: "Trust Services Criteria (2017, revised 2022) — the full mandatory Common Criteria (Security) series plus Availability, Confidentiality, Processing Integrity and Privacy, across control environment, communication, risk assessment, monitoring, control activities, access controls, system operations, change management and the four optional categories. The certification US and global enterprise buyers require before signing SaaS contracts.",
    /* Full control set ships as an encrypted content pack (checkpoint-content/soc2.json -> dist/checkpoint/packs/) -- merged in at runtime by mergeLicensedPacks() in app.js the moment a verified activation licenses this module. Empty here (rather than absent) so every place that reads window.FRAMEWORKS[fw].controls before a pack ever loads (or when it's unlicensed) gets a safe, empty array instead of a crash. */
    controls: []
  },
  essential8: {
    id: "essential8", name: "Essential Eight", tag: "Cyber Controls",
    edition: "Essential Eight Maturity Model, November 2023",
    blurb: "ASD's eight mitigation strategies, assessed against the ACSC Essential Eight Maturity Model's three maturity levels (ML1-ML3) per strategy rather than as a flat checklist — set the client's target level in Settings. Maturity Level Two is mandatory for Commonwealth entities and increasingly required across government supply chains.",
    /* Full control set ships as an encrypted content pack (checkpoint-content/essential8.json -> dist/checkpoint/packs/) -- merged in at runtime by mergeLicensedPacks() in app.js the moment a verified activation licenses this module. Empty here (rather than absent) so every place that reads window.FRAMEWORKS[fw].controls before a pack ever loads (or when it's unlicensed) gets a safe, empty array instead of a crash. */
    controls: []
  },
  is18: {
    id: "is18", name: "IS18 (QGEA)", tag: "Qld Government",
    edition: "IS18 v10.0.0 (issued 17 June 2026)",
    blurb: "Queensland Government Information and cyber security policy (IS18) v10.0.0, issued 17 June 2026 under the QGEA. Organised by its five policy requirements (an ISMS based on ISO 27001, security risk management, minimum security requirements, security assurance for systems, and the accountable officer’s attestation) plus its four reporting requirements, so an agency, or a supplier to one, prepares for the 30 September annual return in one register. Cross-mapped to ISO 27001 and the Essential Eight so nothing is done twice.",
    /* Full control set ships as an encrypted content pack (checkpoint-content/is18.json -> dist/checkpoint/packs/) -- merged in at runtime by mergeLicensedPacks() in app.js the moment a verified activation licenses this module. Empty here (rather than absent) so every place that reads window.FRAMEWORKS[fw].controls before a pack ever loads (or when it's unlicensed) gets a safe, empty array instead of a crash. */
    controls: []
  },
  iso42001: {
    id: "iso42001", name: "ISO 42001", tag: "AI Governance",
    edition: "ISO/IEC 42001:2023",
    blurb: "AI management system — the full Annex A control set (2023), across policies, resourcing, impact assessment, life cycle, data, disclosure, use and third-party relationships. Early-mover certification enterprise AI buyers are starting to demand.",
    /* Full control set ships as an encrypted content pack (checkpoint-content/iso42001.json -> dist/checkpoint/packs/) -- merged in at runtime by mergeLicensedPacks() in app.js the moment a verified activation licenses this module. Empty here (rather than absent) so every place that reads window.FRAMEWORKS[fw].controls before a pack ever loads (or when it's unlicensed) gets a safe, empty array instead of a crash. */
    controls: []
  },
  iso27701: {
    id: "iso27701", name: "ISO 27701", tag: "Privacy",
    edition: "ISO/IEC 27701:2025",
    blurb: "Privacy Information Management System (ISO/IEC 27701:2025) — a standalone privacy management system, certifiable on its own or alongside ISO 27001, for organisations handling personal information under the Privacy Act, GDPR or health regulation. Clauses 4–10 plus the 78 Annex A controls: 31 for PII controllers (Table A.1), 18 for PII processors (Table A.2) and 29 shared information security controls (Table A.3), each A.3 control mapped to its ISO 27001 counterpart.",
    /* Full control set ships as an encrypted content pack (checkpoint-content/iso27701.json -> dist/checkpoint/packs/) -- merged in at runtime by mergeLicensedPacks() in app.js the moment a verified activation licenses this module. Empty here (rather than absent) so every place that reads window.FRAMEWORKS[fw].controls before a pack ever loads (or when it's unlicensed) gets a safe, empty array instead of a crash. */
    controls: []
  },
  dispirap: {
    id: "dispirap", name: "DISP / IRAP", tag: "Defence",
    edition: "DISP membership requirements",
    blurb: "Defence Industry Security Program (DISP) membership obligations across the four security domains — Governance, Personnel, Physical and ICT/Cyber — organised by membership level (Entry, Level 1, Level 2, Level 3) so a client only sees what applies to the level they hold or are pursuing. ICT controls carry an ISM chapter reference for IRAP-facing engagements.",
    /* Full control set ships as an encrypted content pack (checkpoint-content/dispirap.json -> dist/checkpoint/packs/) -- merged in at runtime by mergeLicensedPacks() in app.js the moment a verified activation licenses this module. Empty here (rather than absent) so every place that reads window.FRAMEWORKS[fw].controls before a pack ever loads (or when it's unlicensed) gets a safe, empty array instead of a crash. */
    controls: []
  },
  nistcsf: {
    id: "nistcsf", name: "NIST CSF", tag: "Risk Framework",
    edition: "NIST CSF 2.0 (February 2024)",
    blurb: "Cybersecurity Framework 2.0 — the full set of 22 categories across Govern, Identify, Protect, Detect, Respond and Recover. Favoured by boards and US-aligned partners, mapped to ISO 27001 and Essential Eight so nothing is done twice.",
    /* Full control set ships as an encrypted content pack (checkpoint-content/nistcsf.json -> dist/checkpoint/packs/) -- merged in at runtime by mergeLicensedPacks() in app.js the moment a verified activation licenses this module. Empty here (rather than absent) so every place that reads window.FRAMEWORKS[fw].controls before a pack ever loads (or when it's unlicensed) gets a safe, empty array instead of a crash. */
    controls: []
  },
  cps234: {
    id: "cps234", name: "CPS 234", tag: "APRA Regulated",
    edition: "APRA CPS 234 (effective July 2019)",
    blurb: "APRA Prudential Standard CPS 234 Information Security — all 24 requirements (paragraphs 13-36) across roles and responsibilities, information security capability, policy framework, asset identification and classification, implementation of controls, incident management, testing control effectiveness, internal audit, and APRA notification. Mandatory for every APRA-regulated entity: banks, insurers, superannuation funds and their service providers. Cross-mapped to ISO 27001 and NIST CSF so the prudential obligation and the certification are prepared once, not twice.",
    /* Full control set ships as an encrypted content pack (checkpoint-content/cps234.json -> dist/checkpoint/packs/) -- merged in at runtime by mergeLicensedPacks() in app.js the moment a verified activation licenses this module. Empty here (rather than absent) so every place that reads window.FRAMEWORKS[fw].controls before a pack ever loads (or when it's unlicensed) gets a safe, empty array instead of a crash. */
    controls: []
  },
  privacyact: {
    id: "privacyact", name: "Privacy Act (APPs)", tag: "AU Privacy",
    edition: "Privacy Act 1988 and the APPs, as amended in 2024",
    blurb: "Privacy Act 1988 (Cth) — the 13 Australian Privacy Principles broken into their operative requirements, plus the Notifiable Data Breaches duties, as amended in 2024. Mapped to ISO 27001 so the ISMS evidences APP 11, and shows a live scan signal beside the few requirements Microsoft 365 can speak to (it does not score them).",
    /* Full control set ships as an encrypted content pack (checkpoint-content/privacyact.json -> dist/checkpoint/packs/) -- merged in at runtime by mergeLicensedPacks() in app.js once a verified activation licenses this module. Empty here for the same reason as every other premium framework. */
    controls: []
  },
  rffr: {
    id: "rffr", name: "RFFR (ISM SoA)", tag: "Cth Employment",
    edition: "RFFR Statement of Applicability, on the ISM June 2026 release",
    blurb: "Right Fit For Risk — the DEWR cyber-security accreditation for Employment Services providers, delivered as one Statement of Applicability: the 7 program-deed obligations plus all 989 Australian Government ISM (June 2026) controls applicable to Non-Classified and OFFICIAL: Sensitive information, with cross-references to ISO 27001 and the Essential Eight for navigation only. A cross-reference is not evidence: each ISM control is assessed against the ISM itself, and ISO 27001 does not meet it. RFFR Core Expectations are flagged for milestone prioritisation.",
    /* Full control set ships as an encrypted content pack (checkpoint-content/rffr.json -> dist/checkpoint/packs/) -- merged in at runtime by mergeLicensedPacks() in app.js the moment a verified activation licenses this module. Empty here (rather than absent) so every place that reads window.FRAMEWORKS[fw].controls before a pack ever loads (or when it's unlicensed) gets a safe, empty array instead of a crash. */
    controls: []
  }
};
/* Sidebar / tab display order. Add new framework ids here. */
window.FRAMEWORK_ORDER = ['iso27001', 'soc2', 'essential8', 'is18', 'iso42001', 'iso27701', 'dispirap', 'nistcsf', 'rffr', 'cps234', 'privacyact'];

/* Purchasable add-on capabilities that are NOT compliance frameworks —
   they never appear in the sidebar's framework list, the Statement of
   Applicability, or a report, so they deliberately live in their own
   list rather than FRAMEWORK_ORDER. Granted/revoked through the exact
   same entitlement mechanism as a framework (an id in the signed
   activation's `frameworks` array — see tools/issue-entitlement.mjs's
   GRANTABLE_IDS — and, for 'ai', a content-pack module key the same
   way soc2/essential8/etc. get one), just checked as
   S.entitlements.<id> instead of gating a framework's control set.
   'ai' ships a small encrypted pack (checkpoint-content/ai.json) whose
   payload isn't a framework/control set at all — see
   mergeLicensedPacks()'s 'ai' branch in app.js. */
/* 'asdessentials' is ASD Essentials for enterprise IT: a framework, but
   one rated per action and domain on its own screen (#v-essentials), not
   as Statement of Applicability rows, so it is gated here like an add-on
   and its pack merges into window.ASD_ESSENTIALS (see mergeLicensedPacks). */
window.ADDON_MODULES = ['ai', 'asdessentials', 'outsideview'];
/* Display name for an add-on module id, for anywhere that currently
   calls fwName(id) / expects a human label — e.g. toggleEntitlement()'s
   toast in app.js. Frameworks use window.FRAMEWORKS[fw].name; add-ons
   aren't in that dict at all (see ADDON_MODULES's comment above), so
   they get their own tiny lookup instead. */
window.ADDON_MODULE_NAMES = { ai: 'AI assistant', asdessentials: 'ASD Essentials', outsideview: 'Outside view' };

/* Flattened { fw, code, t, app, map } rows across every registered
   framework — used to seed the Controls list on first provisioning.
   Control codes must be unique across the WHOLE registry (not just
   within one framework) — they double as lookup keys for risks. */
function allControlSeeds() {
  var out = [];
  window.FRAMEWORK_ORDER.forEach(function (fw) {
    window.FRAMEWORKS[fw].controls.forEach(function (c) {
      out.push({ fw: fw, code: c.code, t: c.t, app: c.app, map: c.map, cat: c.cat, lvl: c.lvl, domain: c.domain, membershipLevel: c.membershipLevel, ismChapter: c.ismChapter });
    });
  });
  return out;
}
window.allControlSeeds = allControlSeeds;

/* ISO/IEC 27001:2022 Clauses 4-10 — the management-system requirements
   themselves, as distinct from the Annex A controls above. Every one
   of these is mandatory: there is no "Not Applicable" for a clause the
   way there is for a control (ISO 27001 Clause 6.1.3(d) only permits
   excluding an ANNEX A control, never a clause), which is exactly why
   these live in their own list rather than as extra rows in Controls —
   mixing them into the Statement of Applicability would give every one
   of them a meaningless Applicable toggle and break the toggle's own
   meaning for the controls around it.

   Clause 10 (Improvement) was originally left out on the reasoning that
   the Actions register's CAPA fields (capaStatus() in lib.js) already
   evidence it. They evidence 10.2 — but an auditor still tests 10.1 and
   10.2 as clauses in their own right, and a register that stops at 9.3
   reads as a management system with no improvement clause at all. So
   both are rows here like any other, with a `hint` saying where the
   evidence actually lives rather than duplicating it: the 10.2 row
   points at the Actions register's corrective-action loop (and
   renderClauses() shows its live open count), and 10.1 at the
   management review outputs that drive continual improvement. Note the
   2022 numbering: 10.1 is Continual improvement and 10.2 is
   Nonconformity and corrective action — the reverse of the 2013 edition.

   Sub-clause granularity throughout (6.1.1/6.1.2/6.1.3, 7.5.1/7.5.2/
   7.5.3) rather than one row per top-level clause — an auditor tests
   against the sub-clause, and a single "Clause 6" row could show
   Implemented on the strength of risk assessment alone while risk
   TREATMENT (6.1.3) had nothing behind it.

   Framework is part of every row's identity, not decoration. ISO 42001
   is a separate management system (the AIMS) with its own Clauses
   4-10 in the same Harmonized Structure as 27001 — so its codes
   collide with 27001's ("4.1" exists in both), and every lookup is by
   fw|code, never code alone (see clauseKey() in app.js). 42001 adds
   two requirements 27001 has no equivalent of: 6.1.4 and 8.4, the AI
   system impact assessment. Its rows are seeded for every tenant like
   27001's, and shown only when the tenant is entitled to ISO 42001.
   ISO/IEC 27701:2025 is a standalone privacy information management
   system (PIMS) with its own Clauses 4-10 in the same structure, so it
   has its own rows too (the 2019 edition was an extension of the ISMS
   and had none). Seeded for every tenant, shown only when entitled. */
window.CLAUSE_DEFS = [
  { code: '4.1', t: 'Understanding the organization and its context', fw: 'iso27001' },
  { code: '4.2', t: 'Understanding the needs and expectations of interested parties', fw: 'iso27001' },
  { code: '4.3', t: 'Determining the scope of the information security management system', fw: 'iso27001' },
  { code: '4.4', t: 'Information security management system', fw: 'iso27001' },
  { code: '5.1', t: 'Leadership and commitment', fw: 'iso27001' },
  { code: '5.2', t: 'Policy', fw: 'iso27001' },
  { code: '5.3', t: 'Organizational roles, responsibilities and authorities', fw: 'iso27001' },
  { code: '6.1.1', t: 'Actions to address risks and opportunities — general', fw: 'iso27001' },
  { code: '6.1.2', t: 'Information security risk assessment', fw: 'iso27001' },
  { code: '6.1.3', t: 'Information security risk treatment', fw: 'iso27001' },
  { code: '6.2', t: 'Information security objectives and planning to achieve them', fw: 'iso27001' },
  { code: '6.3', t: 'Planning of changes', fw: 'iso27001' },
  { code: '7.1', t: 'Resources', fw: 'iso27001' },
  { code: '7.2', t: 'Competence', fw: 'iso27001' },
  { code: '7.3', t: 'Awareness', fw: 'iso27001' },
  { code: '7.4', t: 'Communication', fw: 'iso27001' },
  { code: '7.5.1', t: 'Documented information — general', fw: 'iso27001' },
  { code: '7.5.2', t: 'Creating and updating documented information', fw: 'iso27001' },
  { code: '7.5.3', t: 'Control of documented information', fw: 'iso27001' },
  { code: '8.1', t: 'Operational planning and control', fw: 'iso27001' },
  { code: '8.2', t: 'Information security risk assessment', fw: 'iso27001' },
  { code: '8.3', t: 'Information security risk treatment', fw: 'iso27001' },
  { code: '9.1', t: 'Monitoring, measurement, analysis and evaluation', fw: 'iso27001' },
  { code: '9.2', t: 'Internal audit', fw: 'iso27001' },
  { code: '9.3', t: 'Management review', fw: 'iso27001' },
  { code: '10.1', t: 'Continual improvement', fw: 'iso27001',
    hint: 'Evidenced by management review outputs and the improvement actions they raise — see the Management Review Procedure and the Actions register.' },
  { code: '10.2', t: 'Nonconformity and corrective action', fw: 'iso27001',
    hint: 'Evidenced by the corrective-action loop on each nonconformity in the Actions register — see the Nonconformity & Corrective Action Procedure.' },
  { code: '4.1', t: 'Understanding the organization and its context', fw: 'iso42001' },
  { code: '4.2', t: 'Understanding the needs and expectations of interested parties', fw: 'iso42001' },
  { code: '4.3', t: 'Determining the scope of the AI management system', fw: 'iso42001' },
  { code: '4.4', t: 'AI management system', fw: 'iso42001' },
  { code: '5.1', t: 'Leadership and commitment', fw: 'iso42001' },
  { code: '5.2', t: 'AI policy', fw: 'iso42001' },
  { code: '5.3', t: 'Roles, responsibilities and authorities', fw: 'iso42001' },
  { code: '6.1.1', t: 'Actions to address risks and opportunities — general', fw: 'iso42001' },
  { code: '6.1.2', t: 'AI risk assessment', fw: 'iso42001' },
  { code: '6.1.3', t: 'AI risk treatment', fw: 'iso42001' },
  { code: '6.1.4', t: 'AI system impact assessment', fw: 'iso42001' },
  { code: '6.2', t: 'AI objectives and planning to achieve them', fw: 'iso42001' },
  { code: '6.3', t: 'Planning of changes', fw: 'iso42001' },
  { code: '7.1', t: 'Resources', fw: 'iso42001' },
  { code: '7.2', t: 'Competence', fw: 'iso42001' },
  { code: '7.3', t: 'Awareness', fw: 'iso42001' },
  { code: '7.4', t: 'Communication', fw: 'iso42001' },
  { code: '7.5.1', t: 'Documented information — general', fw: 'iso42001' },
  { code: '7.5.2', t: 'Creating and updating documented information', fw: 'iso42001' },
  { code: '7.5.3', t: 'Control of documented information', fw: 'iso42001' },
  { code: '8.1', t: 'Operational planning and control', fw: 'iso42001' },
  { code: '8.2', t: 'AI risk assessment', fw: 'iso42001' },
  { code: '8.3', t: 'AI risk treatment', fw: 'iso42001' },
  { code: '8.4', t: 'AI system impact assessment', fw: 'iso42001' },
  { code: '9.1', t: 'Monitoring, measurement, analysis and evaluation', fw: 'iso42001' },
  { code: '9.2', t: 'Internal audit', fw: 'iso42001' },
  { code: '9.3', t: 'Management review', fw: 'iso42001' },
  { code: '10.1', t: 'Continual improvement', fw: 'iso42001',
    hint: 'Evidenced by management review outputs and the improvement actions they raise — see the Management Review Procedure and the Actions register.' },
  { code: '10.2', t: 'Nonconformity and corrective action', fw: 'iso42001',
    hint: 'Evidenced by the corrective-action loop on each nonconformity in the Actions register — see the Nonconformity & Corrective Action Procedure.' },
  { code: '4.1', t: 'Understanding the organization and its context', fw: 'iso27701' },
  { code: '4.2', t: 'Understanding the needs and expectations of interested parties', fw: 'iso27701' },
  { code: '4.3', t: 'Determining the scope of the privacy information management system', fw: 'iso27701' },
  { code: '4.4', t: 'Privacy information management system', fw: 'iso27701' },
  { code: '5.1', t: 'Leadership and commitment', fw: 'iso27701' },
  { code: '5.2', t: 'Privacy policy', fw: 'iso27701' },
  { code: '5.3', t: 'Roles, responsibilities and authorities', fw: 'iso27701' },
  { code: '6.1.1', t: 'Actions to address risks and opportunities — general', fw: 'iso27701' },
  { code: '6.1.2', t: 'Privacy risk assessment', fw: 'iso27701' },
  { code: '6.1.3', t: 'Privacy risk treatment', fw: 'iso27701' },
  { code: '6.2', t: 'Privacy objectives and planning to achieve them', fw: 'iso27701' },
  { code: '6.3', t: 'Planning of changes', fw: 'iso27701' },
  { code: '7.1', t: 'Resources', fw: 'iso27701' },
  { code: '7.2', t: 'Competence', fw: 'iso27701' },
  { code: '7.3', t: 'Awareness', fw: 'iso27701' },
  { code: '7.4', t: 'Communication', fw: 'iso27701' },
  { code: '7.5.1', t: 'Documented information — general', fw: 'iso27701' },
  { code: '7.5.2', t: 'Creating and updating documented information', fw: 'iso27701' },
  { code: '7.5.3', t: 'Control of documented information', fw: 'iso27701' },
  { code: '8.1', t: 'Operational planning and control', fw: 'iso27701' },
  { code: '8.2', t: 'Privacy risk assessment', fw: 'iso27701' },
  { code: '8.3', t: 'Privacy risk treatment', fw: 'iso27701' },
  { code: '9.1', t: 'Monitoring, measurement, analysis and evaluation', fw: 'iso27701' },
  { code: '9.2', t: 'Internal audit', fw: 'iso27701' },
  { code: '9.3', t: 'Management review', fw: 'iso27701' },
  { code: '10.1', t: 'Continual improvement', fw: 'iso27701',
    hint: 'Evidenced by management review outputs and the improvement actions they raise — see the Management Review Procedure and the Actions register.' },
  { code: '10.2', t: 'Nonconformity and corrective action', fw: 'iso27701',
    hint: 'Evidenced by the corrective-action loop on each nonconformity in the Actions register — see the Nonconformity & Corrective Action Procedure.' }
];

/* A small, deliberately-partial illustrative slice (~10 real controls
   each, out of each framework's full 22-51) for the 6 premium
   frameworks, used ONLY to seed demo mode's example tenant — never the
   full paid registry, which ships only as an encrypted content pack
   (checkpoint-content/*.json) to a genuinely licensed real tenant. This
   is what lets a prospect explore every framework's structure and the
   app's UI in demo mode without this file (which DOES ship in the
   bundle) containing the complete premium content an unlicensed copy
   of the app shouldn't have. Same seed-row shape as allControlSeeds()'s
   output, so DemoStore's seed() can treat them identically. */
window.DEMO_FRAMEWORK_SEEDS = {
  soc2: [
    { fw: "soc2", code: "CC1.1", t: "Commitment to integrity and ethical values", app: true, map: "ISO27001 A.5.1 · NIST GV.PO", cat: "CC" },
    { fw: "soc2", code: "CC2.1", t: "Communication of internal control information", app: true, map: "ISO27001 A.5.1", cat: "CC" },
    { fw: "soc2", code: "CC3.4", t: "Identification and assessment of changes", app: true, map: "ISO27001 A.8.32", cat: "CC" },
    { fw: "soc2", code: "CC5.3", t: "Deployment through policies and procedures", app: true, map: "ISO27001 A.5.37", cat: "CC" },
    { fw: "soc2", code: "CC6.6", t: "Logical access boundary protections", app: true, map: "ISO27001 A.8.7 · E8.1", cat: "CC" },
    { fw: "soc2", code: "CC7.3", t: "Evaluation of security incidents", app: true, map: "ISO27001 A.5.25", cat: "CC" },
    { fw: "soc2", code: "A1.1", t: "Capacity monitoring and forecasting against current and projected demand", app: true, map: "ISO27001 A.8.6", cat: "A" },
    { fw: "soc2", code: "PI1.1", t: "Data quality requirements defined for processing inputs", app: true, map: "ISO42001 AI.7.4", cat: "PI" },
    { fw: "soc2", code: "P2.1", t: "Choice and consent obtained for collection and use of personal information", app: true, map: "ISO27701 A.1.2.4 · A.1.2.5", cat: "P" },
    { fw: "soc2", code: "P8.1", t: "Ongoing monitoring and enforcement of privacy commitments, including complaint handling", app: true, map: "ISO27001 A.5.35", cat: "P" }
  ],
  /* Three strategies carry their COMPLETE ML1-ML3 ladder; the other
     five are parent-only, which renders as "Not assessed" — a fair
     picture of a tenant partway through, and still under half the
     module's 32 rows.
     The completeness matters: renderEssential8Rows() draws children
     only up to the tenant's e8TargetLevel, which defaults to ML2, so
     the previous slice — scattered single levels, ML3 on strategies
     with no ML1 or ML2 — drew eight strategies with almost nothing
     beneath them. The maturity ladder is the single most distinctive
     thing about this module and it was the one thing the demo could
     not show. Keeping ML3 on these three also means raising the
     target in Settings visibly does something. */
  essential8: [
    { fw: "essential8", code: "E8.1", t: "Application control", app: true, map: "ISO27001 A.8.19 · SOC2 CC6.8" },
    { fw: "essential8", code: "E8.1-ML1", t: "Approved application execution enforced on workstations; rule-set reviewed at least annually", app: true, map: "", lvl: 1 },
    { fw: "essential8", code: "E8.1-ML2", t: "Coverage extended to internet-facing servers; allowed and blocked execution events logged", app: true, map: "", lvl: 2 },
    { fw: "essential8", code: "E8.1-ML3", t: "Coverage extended to all servers with hash/publisher rules; execution logs centrally analysed", app: true, map: "", lvl: 3 },
    { fw: "essential8", code: "E8.2", t: "Patch applications", app: true, map: "ISO27001 A.8.8 · SOC2 CC7.1" },
    { fw: "essential8", code: "E8.2-ML1", t: "Fortnightly vulnerability scans; internet-facing app patches within 2 weeks (48h if extreme risk)", app: true, map: "", lvl: 1 },
    { fw: "essential8", code: "E8.2-ML2", t: "Weekly scans; extreme-risk patches applied within 48 hours across internet-facing and office apps", app: true, map: "", lvl: 2 },
    { fw: "essential8", code: "E8.2-ML3", t: "Daily scans for internet-facing services; 48-hour extreme-risk patching extended to all applications", app: true, map: "", lvl: 3 },
    { fw: "essential8", code: "E8.7", t: "Multi-factor authentication", app: true, map: "ISO27001 A.8.5 · SOC2 CC6.1" },
    { fw: "essential8", code: "E8.7-ML1", t: "MFA required for the organisation’s online services and third-party services holding its data, and for all remote access", app: true, map: "", lvl: 1 },
    { fw: "essential8", code: "E8.7-ML2", t: "Phishing-resistant MFA required for privileged users and for workstation logon; MFA on all important data repositories", app: true, map: "", lvl: 2 },
    { fw: "essential8", code: "E8.7-ML3", t: "Phishing-resistant MFA enforced for every user on every system, including data repositories; MFA events centrally logged and analysed", app: true, map: "", lvl: 3 },
    { fw: "essential8", code: "E8.3", t: "Configure Microsoft Office macro settings", app: true, map: "ISO27001 A.8.7" },
    { fw: "essential8", code: "E8.4", t: "User application hardening", app: true, map: "ISO27001 A.8.7 · SOC2 CC6.6" },
    { fw: "essential8", code: "E8.5", t: "Restrict administrative privileges", app: true, map: "ISO27001 A.8.2 · SOC2 CC6.3" },
    { fw: "essential8", code: "E8.6", t: "Patch operating systems", app: true, map: "ISO27001 A.8.8 · NIST ID.RA" },
    { fw: "essential8", code: "E8.8", t: "Regular backups", app: true, map: "ISO27001 A.8.13 · SOC2 A1.2" }
  ],
  is18: [
    { fw: "is18", code: "IS18.1.1", t: "ISMS implemented and operated, based on the current version of ISO 27001, with a scope covering all services, information, application and technology assets", app: true, map: "ISO27001 A.5.1 · A.5.35", cat: "is18Isms" },
    { fw: "is18", code: "IS18.1.2", t: "Information security policy and risk appetite endorsed by the accountable officer (Director-General or delegate)", app: true, map: "ISO27001 A.5.1 · A.5.4", cat: "is18Isms" },
    { fw: "is18", code: "IS18.3.1", t: "Queensland Government Information Security Classification Framework (QGISCF) complied with: information assets classified and recorded in a maintained information asset register", app: true, map: "ISO27001 A.5.9 · A.5.12", cat: "is18Minimum" },
    { fw: "is18", code: "IS18.3.3", t: "Handling, storage, transfer and sharing controls match each asset's classification, including data loss prevention and external-sharing governance", app: true, map: "ISO27001 A.5.10 · A.5.14", cat: "is18Minimum" },
    { fw: "is18", code: "IS18.4.1", t: "Essential Eight — application control implemented to the agency's endorsed target maturity level", app: true, map: "ISO27001 A.8.19", cat: "is18Minimum" },
    { fw: "is18", code: "IS18.4.7", t: "Essential Eight — multi-factor authentication enforced for users, privileged roles and remote access", app: true, map: "ISO27001 A.8.5", cat: "is18Minimum" },
    { fw: "is18", code: "IS18.4.9", t: "Essential Eight Maturity Level target(s) selected, with control selection guided by the QGEA Essential Eight guideline and the agency’s risk appetite", app: true, map: "ISO27001 A.5.36", cat: "is18Minimum" },
    { fw: "is18", code: "IS18.5.3", t: "Applicable incidents reported to the Cyber Security Unit at the earliest opportunity, in the format and timeframes of the QGEA Information Security Incident Reporting Standard", app: true, map: "ISO27001 A.5.25 · A.6.8", cat: "is18Reporting" },
    { fw: "is18", code: "IS18.7.1", t: "Information and cyber security annual return for the financial year ending 30 June endorsed by the accountable officer and submitted to the Cyber Security Unit by 30 September", app: true, map: "ISO27001 A.5.36", cat: "is18Reporting" }
  ],
  iso42001: [
    { fw: "iso42001", code: "AI.2.2", t: "Policy for responsible development & use of AI", app: true, map: "ISO27001 A.5.1 · EU AI Act Art.9" },
    { fw: "iso42001", code: "AI.3.3", t: "Reporting of concerns about AI systems", app: true, map: "ISO27001 A.6.8" },
    { fw: "iso42001", code: "AI.4.4", t: "Tooling resources", app: true, map: "" },
    { fw: "iso42001", code: "AI.5.3", t: "Documentation of AI system impact assessment", app: true, map: "" },
    { fw: "iso42001", code: "AI.6.1.3", t: "Processes for responsible design and development", app: true, map: "ISO27001 A.8.25" },
    { fw: "iso42001", code: "AI.6.2.5", t: "AI system deployment", app: true, map: "" },
    { fw: "iso42001", code: "AI.7.3", t: "Acquisition of data", app: true, map: "" },
    { fw: "iso42001", code: "AI.8.2", t: "System documentation & information for AI users", app: true, map: "ISO27001 A.5.9" },
    { fw: "iso42001", code: "AI.9.2", t: "Processes for responsible use of AI systems", app: true, map: "ISO27001 A.5.2" },
    { fw: "iso42001", code: "AI.10.4", t: "Customers", app: true, map: "" }
  ],
  iso27701: [
    { fw: "iso27701", code: "A.3.3", t: "Policies for information security", app: true, map: "ISO27001 A.5.1" },
    { fw: "iso27701", code: "A.1.2.6", t: "Privacy impact assessment", app: true, map: "ISO42001 AI.5.2" },
    { fw: "iso27701", code: "A.1.3.4", t: "Providing information to PII principals", app: true, map: "ISO42001 AI.9.3" },
    { fw: "iso27701", code: "A.1.3.9", t: "Providing copy of PII processed", app: true, map: "" },
    { fw: "iso27701", code: "A.1.4.5", t: "PII minimization objectives", app: true, map: "ISO42001 AI.7.4" },
    { fw: "iso27701", code: "A.1.4.10", t: "PII transmission controls", app: true, map: "ISO27001 A.5.14" },
    { fw: "iso27701", code: "A.2.2.3", t: "Organization’s purposes", app: true, map: "ISO27001 A.5.19" },
    { fw: "iso27701", code: "A.2.3.2", t: "Comply with obligations to PII principals", app: true, map: "ISO42001 AI.9.2" },
    { fw: "iso27701", code: "A.2.5.3", t: "Countries and international organizations for PII transfer", app: true, map: "ISO27001 A.5.31" },
    { fw: "iso27701", code: "A.2.5.9", t: "Change of subcontractor to process PII", app: true, map: "ISO27001 A.5.22" }
  ],
  dispirap: [
    { fw: "dispirap", code: "DISP.1", t: "Membership eligibility criteria maintained (Australian entity, ownership/control disclosed, no adverse security information)", app: true, map: "ISO27001 A.5.1", domain: "Governance", membershipLevel: "Entry", cat: "dispMembership" },
    { fw: "dispirap", code: "DISP.4", t: "Personnel security policy mandating screening, vetting and confidentiality agreements established", app: true, map: "ISO27001 A.6.1 · A.6.6", domain: "Governance", membershipLevel: "Entry", cat: "dispMembership" },
    { fw: "dispirap", code: "DISP.26", t: "Supply chain and subcontractor security risk assessed", app: true, map: "SOC2 CC9.2 · ISO27001 A.5.19", domain: "Governance", membershipLevel: "L1", cat: "dispMembership" },
    { fw: "dispirap", code: "DISP.30", t: "Notifiable changes (ownership, CSO, address, adverse security information) reported to Defence within required timeframe", app: true, map: "ISO27001 A.5.5", domain: "Governance", membershipLevel: "Entry", cat: "dispMembership" },
    { fw: "dispirap", code: "DISP.9", t: "Confidentiality / non-disclosure agreements executed for personnel with access to Defence information", app: true, map: "ISO27001 A.6.6", domain: "Personnel", membershipLevel: "Entry", cat: "dispMembership" },
    { fw: "dispirap", code: "DISP.32", t: "Contact reporting obligations communicated to and actioned by cleared personnel (unauthorised contact / elicitation attempts)", app: true, map: "ISO27001 A.5.5", domain: "Personnel", membershipLevel: "L1", cat: "dispMembership" },
    { fw: "dispirap", code: "DISP.15", t: "Visitor and access control at facilities holding classified material", app: true, map: "ISO27001 A.7.2", domain: "Physical", membershipLevel: "L1", cat: "dispMembership" },
    { fw: "dispirap", code: "DISP.17", t: "System security plan maintained per the ISM", app: true, map: "ISO27001 A.8.15", domain: "ICT", membershipLevel: "L1", ismChapter: "Guidelines for Cyber Security Documentation", cat: "dispMembership" },
    { fw: "dispirap", code: "DISP.21", t: "Cross-domain solution controls where systems of different classifications are connected", app: true, map: "ISO27001 A.8.22", domain: "ICT", membershipLevel: "L3", ismChapter: "Guidelines for Gateways", cat: "dispMembership" },
    { fw: "dispirap", code: "DISP.34", t: "ICT security incident detection and reporting per the ISM", app: true, map: "ISO27001 A.5.24 · NIST RS.CO", domain: "ICT", membershipLevel: "L1", ismChapter: "Guidelines for Cyber Security Incidents", cat: "dispMembership" }
  ],
  nistcsf: [
    { fw: "nistcsf", code: "GV.OC", t: "Organizational context", app: true, map: "DISP.3" },
    { fw: "nistcsf", code: "GV.RR", t: "Roles, responsibilities and authorities", app: true, map: "ISO27001 A.5.2 · SOC2 CC1.3" },
    { fw: "nistcsf", code: "GV.OV", t: "Oversight", app: true, map: "SOC2 CC1.2" },
    { fw: "nistcsf", code: "ID.RA", t: "Risk assessment", app: true, map: "ISO27001 A.8.8 · E8.2" },
    { fw: "nistcsf", code: "PR.AA", t: "Identity management, authentication & access control", app: true, map: "ISO27001 A.5.15 · SOC2 CC6.1" },
    { fw: "nistcsf", code: "PR.DS", t: "Data security", app: true, map: "ISO27001 A.8.24 · SOC2 CC6.7" },
    { fw: "nistcsf", code: "DE.CM", t: "Continuous monitoring", app: true, map: "ISO27001 A.8.16 · E8.1" },
    { fw: "nistcsf", code: "RS.MA", t: "Incident management", app: true, map: "ISO27001 A.5.24 · SOC2 CC7.4" },
    { fw: "nistcsf", code: "RS.CO", t: "Incident response reporting & communication", app: true, map: "DISP.27" },
    { fw: "nistcsf", code: "RC.CO", t: "Incident recovery communication", app: true, map: "" }
  ],
  rffr: [
    { fw: "rffr", code: "RFFR-D1", t: "Prior to offering employment, and on-going requirements to maintain employment, the individual's identity is proven", app: true, map: "ISO27001 A.6.1 · A.5.31", cat: "deeds" },
    { fw: "rffr", code: "ISM-1997", t: "The board of directors or executive committee defines clear roles and responsibilities for cyber security", app: true, map: "", cat: "roles" },
    { fw: "rffr", code: "ISM-0576", t: "A cyber security incident management policy, and associated cyber security incident response plan, is developed", app: true, map: "", cat: "incidents" },
    { fw: "rffr", code: "ISM-0252", t: "Cyber security awareness training is undertaken annually by all personnel", app: true, map: "", cat: "personnel" },
    { fw: "rffr", code: "ISM-1973", t: "Non-classified systems are secured in suitably secure facilities", app: true, map: "", cat: "physical" },
    { fw: "rffr", code: "ISM-1504", t: "Multi-factor authentication is used to authenticate users to their organisation's online services", app: true, map: "ISO27001 A.5.15 · A.8.5 · E8.7", cat: "hardening" },
    { fw: "rffr", code: "ISM-0843", t: "Application control is implemented on workstations", app: true, map: "ISO27001 A.8.19 · A.8.7 · E8.1", cat: "hardening" },
    { fw: "rffr", code: "ISM-1876", t: "Patches, updates or other vendor mitigations for vulnerabilities in online services are applied within 48 hours", app: true, map: "ISO27001 A.8.8 · E8.2 · E8.6", cat: "sys-mgmt" },
    { fw: "rffr", code: "ISM-1405", t: "A centralised event logging facility is implemented", app: true, map: "ISO27001 A.8.15", cat: "assurance" }
  ],
  /* CPS 234 was the one framework in FRAMEWORK_ORDER with no demo
     slice, so enabling it would have shown a prospect an empty
     register. One control from each of its nine categories — the
     smallest slice that still lets the grouped Statement of
     Applicability draw the shape APRA actually organises it by.

     Ten controls, not nine: CPS234.16 is a second entry in
     cpsCapability, and the exception is deliberate. Third parties run
     through CPS 234 as one of its defining concerns — six of its
     twenty-four paragraphs are about assessing a related or third
     party — and picking the first control of each category left that
     theme unrepresented in the demo entirely. It also has a visible
     consequence: the Supplier Security Policy cites only CPS234.16,
     .22 and .28, so with none of them in the slice it was the one
     CPS 234 policy missing from the picker's CPS 234 group, which
     lists a template under a framework whose controls it cites.
     Adding the foundational third-party obligation fixes both. */
  cps234: [
    { fw: "cps234", code: "CPS234.13", t: "Board ultimately responsible for information security", app: true, map: "ISO27001 A.5.4 · NIST GV.RR", cat: "cpsRoles" },
    { fw: "cps234", code: "CPS234.15", t: "Maintain an information security capability", app: true, map: "ISO27001 A.5.1 · NIST GV.OC", cat: "cpsCapability" },
    { fw: "cps234", code: "CPS234.16", t: "Assess related-party and third-party information security capability", app: true, map: "ISO27001 A.5.19 · NIST GV.SC", cat: "cpsCapability" },
    { fw: "cps234", code: "CPS234.18", t: "Maintain an information security policy framework", app: true, map: "ISO27001 A.5.1 · NIST GV.PO", cat: "cpsPolicy" },
    { fw: "cps234", code: "CPS234.20", t: "Classify information assets by criticality and sensitivity", app: true, map: "ISO27001 A.5.12 · NIST ID.AM", cat: "cpsAssets" },
    { fw: "cps234", code: "CPS234.21", t: "Controls commensurate with threat, sensitivity, life-cycle and consequence", app: true, map: "ISO27001 A.5.9 · NIST PR.DS", cat: "cpsControls" },
    { fw: "cps234", code: "CPS234.23", t: "Robust mechanisms to detect and respond to incidents", app: true, map: "ISO27001 A.5.24 · NIST DE.CM", cat: "cpsIncident" },
    { fw: "cps234", code: "CPS234.27", t: "Systematic control testing program", app: true, map: "ISO27001 A.5.35 · NIST ID.IM", cat: "cpsTesting" },
    { fw: "cps234", code: "CPS234.32", t: "Internal audit reviews control design and operating effectiveness", app: true, map: "ISO27001 A.5.35 · NIST GV.OV", cat: "cpsAudit" },
    { fw: "cps234", code: "CPS234.35", t: "Notify APRA within 72 hours of a material incident", app: true, map: "ISO27001 A.5.5 · NIST RS.CO", cat: "cpsNotify" }
  ],
  /* Privacy Act — one requirement per APP grouping, plus APP 11.1 and
     the 30-day NDB assessment, the two an Australian client is asked
     about first. Codes and titles match checkpoint-content/privacyact.json. */
  privacyact: [
    { fw: "privacyact", code: "APP1.2", t: "Practices, procedures and systems to comply with the APPs and handle privacy complaints", app: true, map: "ISO27001 A.5.34 · A.5.1", cat: "appGovernance" },
    { fw: "privacyact", code: "APP1.3", t: "Clearly expressed, up-to-date APP privacy policy", app: true, map: "ISO27001 A.5.34", cat: "appGovernance" },
    { fw: "privacyact", code: "APP5.1", t: "Individuals notified of collection matters", app: true, map: "ISO27001 A.5.34", cat: "appCollection" },
    { fw: "privacyact", code: "APP8.1", t: "Reasonable steps before disclosing personal information overseas", app: true, map: "ISO27001 A.5.34 · A.5.19 · A.5.14", cat: "appUse" },
    { fw: "privacyact", code: "APP11.1", t: "Personal information protected from misuse, interference, loss and unauthorised access, modification or disclosure", app: true, map: "ISO27001 A.5.34 · A.5.15 · A.8.5 · A.8.24 · A.8.12", cat: "appSecurity" },
    { fw: "privacyact", code: "APP11.2", t: "Personal information destroyed or de-identified when no longer needed", app: true, map: "ISO27001 A.8.10 · A.5.33", cat: "appSecurity" },
    { fw: "privacyact", code: "APP12.1", t: "Individuals given access to their personal information on request", app: true, map: "ISO27001 A.5.34", cat: "appRights" },
    { fw: "privacyact", code: "NDB.26WH", t: "Suspected eligible data breaches assessed within 30 days", app: true, map: "ISO27001 A.5.25 · A.5.26", cat: "appNdb" }
  ]
};

/* Same "small, deliberately-partial illustrative slice, never the full
   paid registry" treatment as DEMO_FRAMEWORK_SEEDS above, but for NIST
   CSF's 106 subcategories specifically — 3 real subcategories each
   under 3 of the categories already in DEMO_FRAMEWORK_SEEDS.nistcsf, so
   switching a demo tenant's nistDepth to 'subcategory' has something
   genuine to show instead of an empty table. Public-domain NIST text
   (same basis as the full NIST_SUBCATEGORIES comment below), not paid
   content, so copying it here verbatim is fine. */
window.DEMO_NIST_SUBCATEGORIES = [
  { code: "PR.AA-01", t: "Identities and credentials for authorised users, services and hardware managed", parent: "PR.AA" },
  { code: "PR.AA-02", t: "Identities proofed and bound to credentials based on the context of interactions", parent: "PR.AA" },
  { code: "PR.AA-03", t: "Users, services and hardware authenticated", parent: "PR.AA" },
  { code: "PR.DS-01", t: "Confidentiality, integrity and availability of data-at-rest protected", parent: "PR.DS" },
  { code: "PR.DS-02", t: "Confidentiality, integrity and availability of data-in-transit protected", parent: "PR.DS" },
  { code: "PR.DS-10", t: "Confidentiality, integrity and availability of data-in-use protected", parent: "PR.DS" },
  { code: "DE.CM-01", t: "Networks and network services monitored to find potentially adverse events", parent: "DE.CM" },
  { code: "DE.CM-02", t: "The physical environment monitored to find potentially adverse events", parent: "DE.CM" },
  { code: "DE.CM-03", t: "Personnel activity and technology usage monitored to find potentially adverse events", parent: "DE.CM" }
];

/* Same illustrative-slice treatment again, this time for the posture-
   scan -> SoA-status-suggestion automation (CHECK_E8/CHECK_IS18/etc. in
   the real, licensed pack): a handful of genuinely accurate checkId ->
   code mappings per premium framework, reusing the exact technical
   pairing the real content packs use (verified against
   checkpoint-content/*.json — not fabricated), restricted to checkIds
   whose result in the demo's own lastResults seed is 'pass' or
   'review' (never 'fail' or 'manual') and codes that are actually
   present in DEMO_FRAMEWORK_SEEDS above. 'fail' is deliberately
   excluded here even where the real pack's mapping includes it: every
   demo-seeded premium control starts at 'Not started', which is also
   what a 'fail' result suggests, so pairing one in would silently
   suppress the demo suggestion entirely (App.runScan() only ever
   proposes a status that differs from the control's current one) —
   not wrong, just pointless to include for this illustrative purpose.
   Without this, a prospect who runs a scan in demo mode sees the
   suggestion automation fire for ISO 27001 only (its CHECK_CONTROLS
   table is always populated, not pack-gated) and never for any premium
   module they might be evaluating buying — this is what fixes that.
   DISP/IRAP has no entry: the real product has no scan automation for
   it either (self-reported by design, see the DISP disclaimer above
   window.FRAMEWORKS.dispirap). */
/* ASD Essentials demo slice. The domains, principles and action wording
   are ASD's (© Commonwealth of Australia 2026, ASD Essentials for
   enterprise IT, CC BY 4.0); the indicators of good practice are
   included for the actions the demo has rated, and come for every
   action with the asdessentials content pack. */
/* The demo's ASD Essentials assessment: phase 1 and the capability
   domains part-way through, with the assessor's reasoning on each. */
function demoEssentialsRatings() {
  var on = storeToday(new Date(Date.now() - 9 * 86400000));
  var r = function (rating, why, ev) { return { r: rating, why: why, ev: ev || '', by: 'Sam Okafor', on: on }; };
  return {
    'IT.GOV-01.1|gov': r('PE', 'The CEO is named as accountable for cyber security in the ISMS roles, and reports to the board quarterly, but the risk appetite has not been revisited since 2024.', 'ISMS roles and responsibilities v2.1; board minutes March and June'),
    'IT.GOV-03.1|gov': r('FE', 'Risk methodology approved by the CEO and in use: every open risk is scored and treated against it in the risk register.', 'Risk Management Methodology v1.3; risk register'),
    'IT.PRO-14.2|gov': r('PE', 'Annual awareness course runs, but its content has not been updated for this year\u2019s phishing themes.', 'Training register'),
    'IT.DET-01.3|vis': r('FE', 'Unified audit log on, with logs retained in Microsoft Purview and readable only by the security role.', 'Posture scan: logging'),
    'IT.DET-03.1|vis': r('PE', 'Defender alerts are triaged, but not within a defined time on weekends.', 'Incident register'),
    'IT.PRO-13.4|idn': r('PE', 'MFA is enforced for every user, but staff use the Authenticator app with push, which is not phishing-resistant.', 'Posture scan: mfa-all, mfa-registration'),
    'IT.PRO-13.4|prv': r('PE', 'FIDO2 security keys are issued to three of the five global admins; the other two still use the Authenticator app.', 'Posture scan: mfa-priv'),
    'IT.PRO-13.5|idn': r('NE', 'Legacy authentication is not blocked, and the sign-in logs show IMAP and SMTP sign-ins from the scanner service account. No decommissioning plan yet.', 'Posture scan: legacy, legacy-auth-observed'),
    'IT.PRO-13.1|idn': r('NE', 'Six enabled accounts have not signed in for over 90 days and two belong to staff who have left.', 'Posture scan: dormant-accounts, leaver'),
    'IT.PRO-12.1|idn': r('NE', 'No periodic access review is configured; admin roles were last checked informally in March.', 'Posture scan: access-review'),
    'IT.PRO-12.2|idn': r('FE', 'Only the two identity administrators can create accounts or change roles, through PIM-eligible assignments.', 'Entra role assignments export'),
    'IT.PRO-12.3|idn': r('PE', 'New staff get role-based groups, but four app registrations hold broader Graph permissions than they use.', 'App registrations review'),
    'IT.PRO-13.2|idn': r('PE', 'Secrets for the line-of-business apps are in Key Vault, but two service connections still keep credentials in a shared OneNote.', ''),
    'IT.PRO-13.6|idn': r('FE', 'Every service account has its own credential and the local administrator passwords are unique per device through Windows LAPS.', 'Intune LAPS policy')
  };
}
window.DEMO_ESSENTIALS = {"chapter":"enterprise-it","demo":true,"domains":[{"id":"gov","name":"Governance and culture","phase":"all","description":"Policies, risk management processes, roles and security culture that underpin cyber security program.","risk":"Unclear ownership and accountability can lead to inconsistent security decisions and outcomes degrading over time.","principles":[{"id":"GOV-01","actions":["IT.GOV-01.1"]},{"id":"GOV-08","actions":["IT.GOV-08.1"]},{"id":"GOV-04","actions":["IT.GOV-04.1","IT.GOV-04.2"]},{"id":"GOV-03","actions":["IT.GOV-03.1"]},{"id":"GOV-11","actions":["IT.GOV-11.1","IT.GOV-11.2"]},{"id":"GOV-14","actions":["IT.GOV-14.1"]},{"id":"PRO-14","actions":["IT.PRO-14.2"]}]},{"id":"vis","name":"Visibility and response","phase":"all","description":"Procedures and capabilities for detecting, analysing and responding to cyber security events and incidents.","risk":"Limited visibility and response can delay the detection, analysis and containment of intrusions.","principles":[{"id":"IDE-01","actions":["IT.IDE-01.1"]},{"id":"IDE-04","actions":["IT.IDE-04.1"]},{"id":"PRO-13","actions":["IT.PRO-13.3"]},{"id":"DET-01","actions":["IT.DET-01.3"]},{"id":"DET-02","actions":["IT.DET-02.2"]},{"id":"DET-03","actions":["IT.DET-03.1","IT.DET-03.2"]},{"id":"DET-05","actions":["IT.DET-05.1"]},{"id":"RES-05","actions":["IT.RES-05.1"]},{"id":"RES-03","actions":["IT.RES-03.1"]},{"id":"RES-04","actions":["IT.RES-04.1","IT.RES-04.2"]}]},{"id":"bnd","name":"Boundary services","phase":1,"description":"Assets at network boundaries that broker connectivity between environments of different trust levels, including internet-facing services and edge devices.","risk":"Internet-facing and boundary systems are routinely exposed to adversary scanning and exploitation making them common targets for initial access.","principles":[{"id":"IDE-01","actions":["IT.IDE-01.2"]},{"id":"PRO-01","actions":["IT.PRO-01.1","IT.PRO-01.2"]},{"id":"PRO-16","actions":["IT.PRO-16.1","IT.PRO-16.2"]},{"id":"PRO-13","actions":["IT.PRO-13.1","IT.PRO-13.2","IT.PRO-13.4","IT.PRO-13.5","IT.PRO-13.6"]},{"id":"PRO-12","actions":["IT.PRO-12.1","IT.PRO-12.2","IT.PRO-12.3"]},{"id":"PRO-05","actions":["IT.PRO-05.1","IT.PRO-05.2","IT.PRO-05.3"]},{"id":"PRO-04","actions":["IT.PRO-04.1","IT.PRO-04.2","IT.PRO-04.3"]},{"id":"PRO-06","actions":["IT.PRO-06.1","IT.PRO-06.2","IT.PRO-06.3"]},{"id":"PRO-07","actions":["IT.PRO-07.1","IT.PRO-07.2"]},{"id":"PRO-10","actions":["IT.PRO-10.1","IT.PRO-10.2","IT.PRO-10.3"]},{"id":"PRO-18","actions":["IT.PRO-18.1","IT.PRO-18.2"]},{"id":"PRO-09","actions":["IT.PRO-09.1","IT.PRO-09.2","IT.PRO-09.3"]},{"id":"PRO-14","actions":["IT.PRO-14.1"]},{"id":"DET-01","actions":["IT.DET-01.1","IT.DET-01.2"]},{"id":"DET-04","actions":["IT.DET-04.1"]},{"id":"DET-02","actions":["IT.DET-02.1"]}]},{"id":"idn","name":"Identity services","phase":1,"description":"Enterprise-wide identity, credential and access management services such as directories, authentication and authorisation services or credential stores.","risk":"Compromise of enterprise-wide identity services can enable an adversary to gain persistent or privileged access across the enterprise.","principles":[{"id":"IDE-01","actions":["IT.IDE-01.2"]},{"id":"PRO-01","actions":["IT.PRO-01.1","IT.PRO-01.2"]},{"id":"PRO-16","actions":["IT.PRO-16.1","IT.PRO-16.2"]},{"id":"PRO-13","actions":["IT.PRO-13.1","IT.PRO-13.2","IT.PRO-13.4","IT.PRO-13.5","IT.PRO-13.6"]},{"id":"PRO-12","actions":["IT.PRO-12.1","IT.PRO-12.2","IT.PRO-12.3"]},{"id":"PRO-05","actions":["IT.PRO-05.1","IT.PRO-05.2","IT.PRO-05.3"]},{"id":"PRO-04","actions":["IT.PRO-04.1","IT.PRO-04.2","IT.PRO-04.3"]},{"id":"PRO-06","actions":["IT.PRO-06.1","IT.PRO-06.2","IT.PRO-06.3"]},{"id":"PRO-07","actions":["IT.PRO-07.1","IT.PRO-07.2"]},{"id":"PRO-10","actions":["IT.PRO-10.1","IT.PRO-10.2","IT.PRO-10.3"]},{"id":"PRO-18","actions":["IT.PRO-18.1","IT.PRO-18.2"]},{"id":"PRO-09","actions":["IT.PRO-09.1"]},{"id":"PRO-14","actions":["IT.PRO-14.1"]},{"id":"DET-01","actions":["IT.DET-01.1","IT.DET-01.2"]},{"id":"DET-04","actions":["IT.DET-04.1"]},{"id":"DET-02","actions":["IT.DET-02.1"]}]},{"id":"crt","name":"Critical processes and services","phase":2,"description":"Core processes and services that are critical to delivering primary organisational outcomes.","risk":"Compromise or loss of these systems can disrupt the organisation’s ability to deliver critical outcomes or services.","principles":[{"id":"IDE-01","actions":["IT.IDE-01.2"]},{"id":"PRO-01","actions":["IT.PRO-01.1","IT.PRO-01.2"]},{"id":"PRO-16","actions":["IT.PRO-16.1","IT.PRO-16.2"]},{"id":"PRO-13","actions":["IT.PRO-13.1","IT.PRO-13.2","IT.PRO-13.4","IT.PRO-13.5","IT.PRO-13.6"]},{"id":"PRO-12","actions":["IT.PRO-12.1","IT.PRO-12.2","IT.PRO-12.3"]},{"id":"PRO-05","actions":["IT.PRO-05.1","IT.PRO-05.2","IT.PRO-05.3"]},{"id":"PRO-04","actions":["IT.PRO-04.1","IT.PRO-04.2","IT.PRO-04.3"]},{"id":"PRO-06","actions":["IT.PRO-06.1","IT.PRO-06.2","IT.PRO-06.3"]},{"id":"PRO-07","actions":["IT.PRO-07.1","IT.PRO-07.2"]},{"id":"PRO-10","actions":["IT.PRO-10.1","IT.PRO-10.2","IT.PRO-10.3"]},{"id":"PRO-18","actions":["IT.PRO-18.1","IT.PRO-18.2"]},{"id":"PRO-09","actions":["IT.PRO-09.1","IT.PRO-09.2","IT.PRO-09.3"]},{"id":"PRO-14","actions":["IT.PRO-14.1"]},{"id":"DET-01","actions":["IT.DET-01.1","IT.DET-01.2"]},{"id":"DET-04","actions":["IT.DET-04.1"]},{"id":"DET-02","actions":["IT.DET-02.1"]}]},{"id":"prv","name":"Privileged environments","phase":2,"description":"Systems and services that support privileged activities, management services and high-impact administrative functions.","risk":"Compromise of privileged systems can give an adversary extensive control over systems, services and security controls.","principles":[{"id":"IDE-01","actions":["IT.IDE-01.2"]},{"id":"PRO-01","actions":["IT.PRO-01.1","IT.PRO-01.2"]},{"id":"PRO-16","actions":["IT.PRO-16.1","IT.PRO-16.2"]},{"id":"PRO-13","actions":["IT.PRO-13.1","IT.PRO-13.2","IT.PRO-13.4","IT.PRO-13.5","IT.PRO-13.6"]},{"id":"PRO-12","actions":["IT.PRO-12.1","IT.PRO-12.2","IT.PRO-12.3"]},{"id":"PRO-05","actions":["IT.PRO-05.1","IT.PRO-05.2","IT.PRO-05.3"]},{"id":"PRO-04","actions":["IT.PRO-04.1","IT.PRO-04.2","IT.PRO-04.3"]},{"id":"PRO-06","actions":["IT.PRO-06.1","IT.PRO-06.2","IT.PRO-06.3"]},{"id":"PRO-07","actions":["IT.PRO-07.1","IT.PRO-07.2"]},{"id":"PRO-10","actions":["IT.PRO-10.1","IT.PRO-10.2","IT.PRO-10.3"]},{"id":"PRO-18","actions":["IT.PRO-18.1","IT.PRO-18.2"]},{"id":"PRO-09","actions":["IT.PRO-09.1"]},{"id":"PRO-14","actions":["IT.PRO-14.1"]},{"id":"DET-01","actions":["IT.DET-01.1","IT.DET-01.2"]},{"id":"DET-04","actions":["IT.DET-04.1"]},{"id":"DET-02","actions":["IT.DET-02.1"]}]},{"id":"bus","name":"Business systems","phase":3,"description":"Supporting enterprise functions that collectively enable organisational operations.","risk":"Compromise can disrupt day-to-day operations and provide pathways to more sensitive or critical systems.","principles":[{"id":"IDE-01","actions":["IT.IDE-01.2"]},{"id":"PRO-01","actions":["IT.PRO-01.1","IT.PRO-01.2"]},{"id":"PRO-16","actions":["IT.PRO-16.1"]},{"id":"PRO-13","actions":["IT.PRO-13.1","IT.PRO-13.2","IT.PRO-13.4","IT.PRO-13.5","IT.PRO-13.6"]},{"id":"PRO-12","actions":["IT.PRO-12.1"]},{"id":"PRO-04","actions":["IT.PRO-04.1","IT.PRO-04.2","IT.PRO-04.3"]},{"id":"PRO-06","actions":["IT.PRO-06.1","IT.PRO-06.2","IT.PRO-06.3"]},{"id":"PRO-07","actions":["IT.PRO-07.1","IT.PRO-07.2"]},{"id":"PRO-10","actions":["IT.PRO-10.1","IT.PRO-10.2","IT.PRO-10.3"]},{"id":"PRO-18","actions":["IT.PRO-18.1","IT.PRO-18.2"]},{"id":"PRO-09","actions":["IT.PRO-09.1"]},{"id":"DET-01","actions":["IT.DET-01.1","IT.DET-01.2"]},{"id":"DET-02","actions":["IT.DET-02.1"]}]},{"id":"usr","name":"User devices","phase":3,"description":"Endpoints issued to the workforce, including desktops and laptops.","risk":"Widespread use and exposure make user devices common entry points for adversaries seeking access to the environment.","principles":[{"id":"IDE-01","actions":["IT.IDE-01.2"]},{"id":"PRO-01","actions":["IT.PRO-01.1","IT.PRO-01.2"]},{"id":"PRO-16","actions":["IT.PRO-16.1"]},{"id":"PRO-13","actions":["IT.PRO-13.1","IT.PRO-13.4","IT.PRO-13.5","IT.PRO-13.6"]},{"id":"PRO-12","actions":["IT.PRO-12.1"]},{"id":"PRO-04","actions":["IT.PRO-04.1","IT.PRO-04.2","IT.PRO-04.3"]},{"id":"PRO-06","actions":["IT.PRO-06.1","IT.PRO-06.2","IT.PRO-06.3"]},{"id":"PRO-07","actions":["IT.PRO-07.1","IT.PRO-07.2"]},{"id":"DET-01","actions":["IT.DET-01.1","IT.DET-01.2"]},{"id":"DET-02","actions":["IT.DET-02.1"]}]}],"principles":{"GOV-01":{"id":"GOV-01","name":"Executive cyber security accountability","statement":"The board of directors or executive committee is accountable for cyber security."},"GOV-08":{"id":"GOV-08","name":"Executive artificial intelligence accountability","statement":"The board of directors or executive committee is accountable for ensuring that artificial intelligence is secure, controllable, human-supervised and used in an ethical and accountable manner."},"GOV-04":{"id":"GOV-04","name":"Cyber security resourcing","statement":"Suitable and sufficient personnel and resources are identified, acquired and maintained in support of cyber security activities."},"GOV-03":{"id":"GOV-03","name":"Security risk management assurance","statement":"Security risk management activities for an organisation and their systems (infrastructure, operating systems, applications and data) are embedded into organisational risk management frameworks and subject to ongoing monitoring and assurance activities by the board of directors or executive committee."},"GOV-11":{"id":"GOV-11","name":"Supplier cyber security assurance","statement":"Systems (infrastructure, operating systems, applications and data) are delivered and supported by trustworthy suppliers whose cyber security practices are regularly verified or otherwise risk-assessed."},"GOV-14":{"id":"GOV-14","name":"Legacy system management","statement":"Systems (infrastructure, operating systems, applications and data) that are not capable of meeting cyber security requirements are managed using compensating security controls, along with enhanced monitoring and assurance activities, to maintain an acceptable level of residual risk until they can be decommissioned or replaced."},"PRO-14":{"id":"PRO-14","name":"Cyber security awareness training","statement":"Personnel are provided with ongoing cyber security awareness training, including operational security considerations, tailored to their duties, access levels and current cyber threats."},"IDE-01":{"id":"IDE-01","name":"Asset identification","statement":"Systems (infrastructure, operating systems, applications, identities, credentials and data) are continually and centrally identified and documented."},"IDE-04":{"id":"IDE-04","name":"Security risk identification","statement":"Security risks for an organisation and their systems (infrastructure, operating systems, applications and data) are identified, including by using current strategic and sector-specific cyber threat intelligence and threat modelling, and are documented along with any associated risk management decisions."},"PRO-13":{"id":"PRO-13","name":"Identity, credential and access management","statement":"Robust and secure identity, credential and access management is used to establish, maintain and control access to systems (infrastructure, operating systems, applications and data) and to support effective detection of identity and credential misuse."},"DET-01":{"id":"DET-01","name":"Centralised event logging","statement":"Security-relevant event logs and configuration changes for systems (infrastructure, operating systems, applications and data) are centrally collected, protected against unauthorised modification or deletion, and retained to support effective cyber security event detection and investigation."},"DET-02":{"id":"DET-02","name":"Cyber security event detection","statement":"Anomalous or unexpected events and behaviours for systems (infrastructure, operating systems, applications and data) are analysed in a timely manner to detect cyber security events."},"DET-03":{"id":"DET-03","name":"Cyber security incident identification","statement":"Cyber security events are analysed in a timely manner to identify cyber security incidents."},"DET-05":{"id":"DET-05","name":"Detection capability efficacy","statement":"Cyber security event detection capabilities are regularly evaluated for effectiveness and continuously refined, including by using current strategic and sector-specific cyber threat intelligence, to improve the detection of cyber security events."},"RES-05":{"id":"RES-05","name":"Cyber security incident coordination","statement":"Cyber security incident roles and responsibilities are defined, documented and exercised to support the internal and external coordination and management of cyber security incidents, including responsibilities for declaring cyber security incidents and undertaking pre-approved response and recovery activities."},"RES-03":{"id":"RES-03","name":"Cyber security incident response","statement":"Cyber security incidents are contained, eradicated and recovered from in a timely manner."},"RES-04":{"id":"RES-04","name":"Cyber security incident insights","statement":"Lessons learnt from cyber security incidents are captured, and areas for improvement are identified, prioritised and actioned in a timely manner."},"PRO-01":{"id":"PRO-01","name":"Secure system lifecycle","statement":"Systems (infrastructure, operating systems and applications) are planned, designed, developed, tested, deployed, maintained and decommissioned according to their business criticality ratings and security and resilience requirements using Secure by Design and Secure by Default principles and practices."},"PRO-16":{"id":"PRO-16","name":"Cyber supply chain security","statement":"Cyber supply chains supporting systems (infrastructure, operating systems, applications and data) are secure, resilient and support effective and coordinated cyber security incident response."},"PRO-12":{"id":"PRO-12","name":"Least privilege access","statement":"Users are granted the minimum access to systems (infrastructure, operating systems, applications and data) required to undertake their duties or functions."},"PRO-05":{"id":"PRO-05","name":"Secure administration","statement":"Systems (infrastructure, operating systems, applications and data) are administered in a secure, accountable and auditable manner."},"PRO-04":{"id":"PRO-04","name":"Secure configuration management","statement":"Systems (infrastructure, operating systems and applications) are securely configured to approved and maintained baselines, including by reducing attack surfaces and attack paths, with configurations continually monitored and consistently enforced."},"PRO-06":{"id":"PRO-06","name":"Vulnerability management","statement":"Vulnerabilities in systems (infrastructure, operating systems, applications and data) are identified, documented, validated and prioritised for remediation or mitigation in a timely manner, with all remediation and mitigation actions verified for effectiveness."},"PRO-07":{"id":"PRO-07","name":"Trustworthy software","statement":"Systems (operating systems and applications) only permit the execution of software that is supported, verified and authorised."},"PRO-10":{"id":"PRO-10","name":"Regular and proven backups","statement":"Systems (infrastructure, operating systems, applications and data) are regularly backed up in a secure and proven manner, including through the validation of restoration capabilities."},"PRO-18":{"id":"PRO-18","name":"Network segmentation and segregation","statement":"Systems (infrastructure, operating systems and applications) are segmented into network zones based on business criticality and trust levels, with only authorised, controlled and monitored inbound and outbound communication paths between network zones permitted."},"PRO-09":{"id":"PRO-09","name":"Content filtering","statement":"Data communicated between different security domains for systems (infrastructure and applications) is controlled and subject to inspection and verification."},"DET-04":{"id":"DET-04","name":"Baseline high-risk access activities","statement":"Baseline patterns of identity and credential access activities, privileged access activities, and remote access activities are established and maintained for systems (infrastructure, operating systems, applications and data) to enable the detection of anomalous or unexpected behaviour."}},"actions":{"IT.GOV-01.1":{"id":"IT.GOV-01.1","principle":"GOV-01","text":"Formally define and establish executive and board-level accountabilities for cyber security, including setting, monitoring and adjusting organisational risk appetite, and review these accountabilities at a defined cadence.","igp":{"NE":["No named executive or board member is accountable for cyber security.","Cyber security accountability exists only informally, or is assumed rather than documented.","No evidence of cyber security reporting to the executive board.","Organisational risk appetite is not set."],"PE":["A named executive or board member is accountable for cyber security, but reporting obligations are not formally defined.","Board-level reporting on cyber security occurs but is ad hoc rather than on a defined schedule.","Accountability is documented but has not been reviewed within the organisationally defined cadence or following relevant organisational restructuring or leadership changes.","Organisational risk appetite is set but is not monitored or adjusted over time."],"FE":["A named executive or board member has documented accountability for cyber security with defined reporting obligations.","Regular reporting to the board or executives occurs on a defined cadence with evidence of reporting artefacts.","Accountability arrangements are reviewed when organisational structures or leadership changes occur.","Organisational risk appetite is set and is monitored and adjusted over time as required."]}},"IT.GOV-08.1":{"id":"IT.GOV-08.1","principle":"GOV-08","text":"Establish and maintain executive accountability for the use, governance and risk management of artificial intelligence within the organisation."},"IT.GOV-04.1":{"id":"IT.GOV-04.1","principle":"GOV-04","text":"Assign sufficient cyber security personnel and resources with the required skills to operate, monitor, maintain and manage the lifecycle of security controls and define cyber security responsibilities within role descriptions."},"IT.GOV-04.2":{"id":"IT.GOV-04.2","principle":"GOV-04","text":"Periodically review cyber security resourcing against cyber threat trends, cyber security incident outcomes and organisational changes."},"IT.GOV-03.1":{"id":"IT.GOV-03.1","principle":"GOV-03","text":"Establish and maintain a risk management methodology and plan that is used to assess and treat cyber security risks.","workbookText":"Establish and maintain an approved risk management methodology and plan that is used to assess and treat cyber security risks.","igp":{"NE":["No risk management methodology approved by the organisation is in place.","No current organisational risk register exists, or the register has not been reviewed within the cycle defined by the organisation.","Risk treatment decisions are not documented."],"PE":["An approved risk management methodology exists but risk assessments have not been conducted within the defined cycle.","A risk register exists but treatment plans are incomplete or have not been actioned.","Risk assessments have been conducted but do not cover all in-scope assets."],"FE":["An approved risk management methodology and plan are in place and used to assess and treat security risks.","A current risk register exists with documented and implemented treatment plans for all identified risks.","Risk assessments have been conducted or reviewed within the assessment cycle defined by the organisation."]}},"IT.GOV-11.1":{"id":"IT.GOV-11.1","principle":"GOV-11","text":"Select and engage suppliers of software, hardware and services on the basis of a cyber supply chain risk assessment proportionate to the risk the supplier introduces, and retain appropriate assurance evidence to support the decision."},"IT.GOV-11.2":{"id":"IT.GOV-11.2","principle":"GOV-11","text":"Maintain current assurance that suppliers continue to meet their cyber security commitments, and act when that assurance lapses or the supplier’s risk changes."},"IT.GOV-14.1":{"id":"IT.GOV-14.1","principle":"GOV-14","text":"Establish and maintain a process for identifying, assessing and treating cyber security risks associated with legacy systems and unsupported technologies through compensating controls, enhanced monitoring and assurance until the systems can be removed or replaced."},"IT.PRO-14.2":{"id":"IT.PRO-14.2","principle":"PRO-14","text":"Update and provide cyber security awareness training on a regular basis to reflect current threats and operational considerations.","igp":{"NE":["No cyber security awareness training program exists.","Cyber security awareness training is not reviewed or updated after initial deployment.","Lessons learnt from cyber security incidents are not incorporated into training content.","The cadence of review is not defined."],"PE":["Training is reviewed but updates do not reflect current threat intelligence, sector relevant adversary techniques or organisational changes.","Some lessons are incorporated but the process is informal, or coverage is limited to a small number of incidents.","Some changes are reflected, but training is not updated to address recently introduced systems or significant changes to working arrangements.","A review cadence exists, but is not consistently met, or is not proportionate to the rate of change."],"FE":["Training content is reviewed and updated on a defined cycle, with updates reflecting current threat intelligence, adversary techniques relevant to the workforce and organisation’s operating context.","Lessons learnt from cyber security incidents within the organisation or its sector are systematically incorporated into training content.","Training reflects the systems, platforms and working arrangements that personnel currently interact with, including newly introduced platforms and changes to ways of working.","The cadence of review is defined, proportionate to the rate of change in the threat environment, and consistently met."]}},"IT.IDE-01.1":{"id":"IT.IDE-01.1","principle":"IDE-01","text":"Use an approved asset inventory mechanism that supports automated discovery to detect new and changed physical and non-physical assets."},"IT.IDE-04.1":{"id":"IT.IDE-04.1","principle":"IDE-04","text":"Identify relevant weaknesses, malicious actor techniques and cyber threat behaviours when undertaking risk assessments and review these inputs on a continuous basis."},"IT.PRO-13.3":{"id":"IT.PRO-13.3","principle":"PRO-13","text":"Identify unsecured keys, secrets and credentials by regularly scanning codebases, configuration files, file shares and user collaboration platforms.","workbookText":"Identify and remediate unsecured keys, secrets and credentials by regularly scanning codebases, configuration files, file shares and user collaboration platforms."},"IT.DET-01.3":{"id":"IT.DET-01.3","principle":"DET-01","text":"Establish a centralised event log storage capability that protects logs from unauthorised access or modification.","igp":{"NE":["No centralised capability exists for storing event logs collected from systems across the environment.","Stored logs have no protection against modification or deletion by administrators of the systems generating them.","Access to the centralised capability is not restricted, or access is granted to roles without a documented need.","Log retention requirements are not defined."],"PE":["A centralised capability exists but does not receive logs from in-scope systems, or coverage is inconsistent.","Stored logs are protected from modification, but the controls do not consistently prevent deletion, or controls are not applied to all log types.","Access is restricted to a defined set of roles but access is not logged or monitored.","A retention period is defined but is inconsistently applied, or some log types are retained for shorter periods than required."],"FE":["A centralised event log storage capability is in place for logs collected from in-scope systems.","Stored logs are protected against unauthorised access, modification and deletion through technical controls including access restrictions, encryption at rest and integrity protection.","Access to the centralised capability is restricted to security operations personnel and other roles with a documented need, with access logged and monitored.","Log retention requirements are defined and aligned to investigative, regulatory and contractual obligations, with retention applied consistently across log types."]}},"IT.DET-02.2":{"id":"IT.DET-02.2","principle":"DET-02","text":"Ensure detection logic identifies unauthorised changes, anomalous authentication activity and suspicious software execution."},"IT.DET-03.1":{"id":"IT.DET-03.1","principle":"DET-03","text":"Triage alerts and events in a timely manner to determine whether cyber security incident thresholds have been met.","igp":{"NE":["No documented triage process exists.","Alerts are routinely ignored or left unreviewed.","No incident severity thresholds are defined."],"PE":["A triage process exists but response times are not defined or consistently met.","Severity thresholds are defined but escalation procedures are informal."],"FE":["A documented triage process with defined severity thresholds and response timeframes is in place.","Alerts are triaged within the timeframes defined by the organisation and escalated where cyber security incident thresholds are met.","Triage performance is tracked and reported."]}},"IT.DET-03.2":{"id":"IT.DET-03.2","principle":"DET-03","text":"Use indicators from across identities, applications, data and infrastructure activity rather than isolated signals when identifying cyber security incidents."},"IT.DET-05.1":{"id":"IT.DET-05.1","principle":"DET-05","text":"Review detection coverage periodically to identify gaps arising from new assets, services or architectural changes."},"IT.RES-05.1":{"id":"IT.RES-05.1","principle":"RES-05","text":"Integrate external coordination obligations into cyber security incident response activities where required."},"IT.RES-03.1":{"id":"IT.RES-03.1","principle":"RES-03","text":"Use documented, tested and approved cyber security incident response procedures when responding to cyber security incidents."},"IT.RES-04.1":{"id":"IT.RES-04.1","principle":"RES-04","text":"Perform post-cyber security incident reviews to identify the security gaps that enabled each stage of the cyber security incident."},"IT.RES-04.2":{"id":"IT.RES-04.2","principle":"RES-04","text":"Evaluate the monitoring coverage and cyber security incident response procedures following cyber security incidents."},"IT.IDE-01.2":{"id":"IT.IDE-01.2","principle":"IDE-01","text":"Maintain current records of assets including infrastructure, operating systems, applications, identities, credentials and data.","workbookText":"Maintain current records of infrastructure, operating systems, applications, identities, credentials and data assets."},"IT.PRO-01.1":{"id":"IT.PRO-01.1","principle":"PRO-01","text":"Design systems securely to provide visibility, enforce authorised access, protect data, minimise required and default privileges, limit exposed services and remove unnecessary functionality."},"IT.PRO-01.2":{"id":"IT.PRO-01.2","principle":"PRO-01","text":"Secure build and deployment processes to enforce controls consistently across systems."},"IT.PRO-16.1":{"id":"IT.PRO-16.1","principle":"PRO-16","text":"Assess the integrity and authenticity of software, components and updates before use, and verify provenance where suitable supplier evidence is available."},"IT.PRO-16.2":{"id":"IT.PRO-16.2","principle":"PRO-16","text":"Use vendor advisories and threat intelligence to maintain awareness of supplier, product and component exposure to compromise, and act within timeframes proportionate to the risk."},"IT.PRO-13.1":{"id":"IT.PRO-13.1","principle":"PRO-13","text":"Identify and disable or remove default and unused accounts regularly, permitting exceptions only where the account is documented, justified, hardened and monitored.","igp":{"NE":["No review of default or unused accounts has been conducted within the review period defined by the organisation.","Default vendor accounts remain enabled on production systems without appropriate documentation, justification, hardening and monitoring in place for their use.","No process exists to identify accounts that have not authenticated within a defined period."],"PE":["A review has been conducted but does not cover all assets.","Default accounts have been identified but some remain enabled without documented justification.","Unused accounts are identified but remediation is incomplete or delayed beyond defined timeframes."],"FE":["A review of accounts has been completed within the defined review period covering all assets.","Default accounts are disabled or have approved justification for remaining active, with appropriate monitoring and compensating controls for their use in place.","Accounts that show no evidence of use, other than approved emergency access accounts, are identified and either disabled or removed in accordance with defined timeframes."]}},"IT.PRO-13.2":{"id":"IT.PRO-13.2","principle":"PRO-13","text":"Store authentication keys, secrets and tokens in approved secure repositories with access controls, including MFA.","igp":{"NE":["Credentials are stored in plaintext, spreadsheets, shared drives or other unapproved locations as standard practice.","No approved secure repository is in use to store authentication keys, secrets and tokens.","Access to credential stores is neither controlled nor audited.","Access controls such as MFA are not enabled for authentication to secure repositories."],"PE":["An approved secure repository is in use but does not cover all authentication keys, secrets and tokens within scope.","Access controls for secure repositories are in place but access logging is not enabled or not reviewed.","MFA is enforced for some, but not all, applicable users, repositories or authentication pathways, and the remaining exceptions are documented and subject to remediation."],"FE":["Authentication keys, secrets and tokens within scope are stored in approved secure repositories, with any authorised exceptions documented, risk-assessed and managed in accordance with organisationally defined requirements.","Access to secure repositories is restricted using attribute or role-based access controls, MFA is enforced for all applicable authentication pathways, and access is logged and reviewed and investigated where necessary."]}},"IT.PRO-13.4":{"id":"IT.PRO-13.4","principle":"PRO-13","text":"Use phishing-resistant MFA for users authenticating to systems, including from untrusted, external or high-risk locations.","igp":{"NE":["Phishing-resistant MFA is not enforced for interactive user authentication to systems.","MFA is deployed but uses non-phishing-resistant methods, such as SMS, voice, or push-only authentication instead of phishing-resistant MFA.","No access policies differentiate between trusted and untrusted, external or high-risk locations.","Access from untrusted, external or high-risk locations is permitted without MFA, or with non-phishing-resistant MFA."],"PE":["Phishing-resistant MFA is deployed for some but not all systems within scope.","Access policies exist but do not cover all organisationally defined high-risk location categories.","Exceptions or alternative authentication pathways allow routine or recurring authentication without phishing-resistant MFA, or emergency access arrangements are not adequately restricted, monitored, tested or reviewed."],"FE":["Phishing-resistant MFA is enforced for all routine interactive user authentication to systems within scope.","Phishing-resistant MFA is enforced for routine authentication attempts from untrusted, external or high-risk locations.","Customer-facing services provide a phishing-resistant MFA option for authentication.","Emergency access arrangements are periodically tested and reviewed to confirm that they remain operational, appropriately protected and limited to their intended purpose. Credentials or authentication factors used for emergency access are securely managed and are not used for routine administration."]}},"IT.PRO-13.5":{"id":"IT.PRO-13.5","principle":"PRO-13","text":"Disable legacy authentication protocols or, where this is not feasible, restrict and monitor their use, apply compensating controls and establish a time-bound decommissioning plan.","igp":{"NE":["Legacy authentication protocols that cannot enforce modern authentication controls remain enabled and in active use without restriction.","No assessment has been conducted to identify which legacy authentication protocols are in use within the environment.","Authentication mechanisms transmitting credentials in cleartext or using weak cryptographic primitives remain enabled and no action has been taken to disable them.","Where legacy protocols are retained, no compensating controls, no monitoring and no decommissioning timelines are in place."],"PE":["Legacy authentication protocols have been identified and are partially restricted but some remain enabled across systems within scope without justification.","An assessment has been conducted but does not cover all in-scope systems, or the inventory of legacy protocols in use is not maintained.","Some weak authentication mechanisms have been disabled but others remain enabled without documented justification or remediation plan.","Compensating controls exist for some retained legacy protocols but monitoring is inconsistent or decommissioning timelines are not defined."],"FE":["Legacy authentication protocols that cannot enforce modern authentication controls have been identified and disabled across systems within scope, excluding documented and risk accepted exceptions.","An assessment of legacy authentication protocol use has been conducted across in-scope systems and the inventory is maintained.","Where retention is necessary, compensating controls are applied and decommissioning timelines are recorded and tracked.","Ongoing use of legacy authentication protocols is regularly risk reviewed, accepted and recorded in the organisation’s risk register."]}},"IT.PRO-13.6":{"id":"IT.PRO-13.6","principle":"PRO-13","text":"Ensure that user, machine, system and service account credentials are unique per system or account, particularly in high-privilege contexts.","igp":{"NE":["Local administrator credentials are shared across the device fleet, or service or privileged account credentials are routinely reused across systems.","Credential uniqueness is not enforced for applicable user, machine, system or service identities.","Credential uniqueness has not been addressed in high-privilege contexts, including domain administration, cloud administration or automation platforms.","Where credential uniqueness cannot be enforced, neither compensating controls nor remediation paths are in place."],"PE":["Local administrator credential uniqueness has been implemented for some device populations but coverage is incomplete across the device fleet.","A technical mechanism is in place but applies to only a subset of credential types or systems within scope.","Credential uniqueness has been addressed in some high-privilege contexts but gaps remain in others.","Compensating controls exist for some shared credentials but monitoring is inconsistent or remediation plans do not exist."],"FE":["Credentials for applicable local administrative accounts are unique to each system or account.","Credential uniqueness is consistently enforced for applicable user, machine, system and service identities.","Credential uniqueness is enforced consistently in high-privilege contexts, with managed identities or equivalent capabilities used in preference to shared static credentials wherever feasible.","Where uniqueness cannot be enforced, compensating controls are applied, the use of the shared credentials is monitored, and a remediation plan exists."]}},"IT.PRO-12.1":{"id":"IT.PRO-12.1","principle":"PRO-12","text":"Periodically review and update access privileges in alignment with current roles, duties and business requirements.","igp":{"NE":["Access privileges are not reviewed against current roles, duties and business requirements.","Access reviews do not identify privileges that are no longer required.","Access privileges are not updated when personnel roles, duties or business requirements change.","Access privileges are not mapped to roles, duties and business requirements."],"PE":["Access reviews are conducted for some accounts or systems, but coverage is incomplete.","Reviews identify excessive or obsolete privileges, but updates are incomplete or not completed within timeframes defined by the organisation.","A process to review access privileges exists but only occurs on an ad hoc basis.","Some access privileges are mapped to roles, duties and business requirements, but not all."],"FE":["Access privileges for all applicable accounts and systems are reviewed within a cycle defined by the organisation and aligned with current roles, duties and business requirements.","Privileges identified as excessive or obsolete are removed or updated within timeframes defined by the organisation.","Review outcomes and resulting access changes are documented and available as evidence.","Access privileges are mapped to current roles, duties and business requirements."]}},"IT.PRO-12.2":{"id":"IT.PRO-12.2","principle":"PRO-12","text":"Grant only authorised administrative roles permissions to create, modify or delete accounts and roles, and access privileged functions or applications.","igp":{"NE":["Non-administrative users can create, modify or delete accounts or roles.","Delegated permissions are broad and have not been audited."],"PE":["Permissions are restricted to administrative roles but some delegated permissions are broader than required.","Approval workflows exist for some high-impact changes but not all."],"FE":["Only designated administrative roles can create, modify or delete accounts and roles.","Delegated permissions are audited and scoped to the minimum required.","Approval workflows are enforced for high-impact identity and access changes."]}},"IT.PRO-12.3":{"id":"IT.PRO-12.3","principle":"PRO-12","text":"Provision user, administrative and non-person accounts with only the minimum access and privileges required to perform defined operational functions.","igp":{"NE":["Accounts are provisioned with broad default permissions that exceed operational requirements.","Administrative and day-to-day user functions share the same account, with no separate privileged accounts."],"PE":["Minimum privilege provisioning is defined but not consistently applied to all account types.","Administrative accounts are separated from user accounts but some exceptions exist without documented justification."],"FE":["All accounts are provisioned with documented minimum permissions aligned to defined operational functions.","Separate accounts are allocated for privileged and day-to-day functions, and controls prevent privileged use from day-to-day context.","Non-person and service accounts are scoped to their specific integration requirements."]}},"IT.PRO-05.1":{"id":"IT.PRO-05.1","principle":"PRO-05","text":"Ensure administrative activities can only be performed from dedicated and hardened environments that are isolated from unprivileged user workloads."},"IT.PRO-05.2":{"id":"IT.PRO-05.2","principle":"PRO-05","text":"Enforce explicit session establishment controls before privileged actions are permitted, including the use of time-bound privilege grants."},"IT.PRO-05.3":{"id":"IT.PRO-05.3","principle":"PRO-05","text":"Record all administrative or management actions that modify systems, configurations or controls including the details of the user, timestamp and target.","workbookText":"Record all administrative or management actions that modify systems, configurations or controls, including the details of the associated user, timestamp and target."},"IT.PRO-04.1":{"id":"IT.PRO-04.1","principle":"PRO-04","text":"Define approved configuration baselines, informed by vendor and industry hardening guidance, that disable or remove unnecessary services, insecure settings, and unsupported or weak communication protocols."},"IT.PRO-04.2":{"id":"IT.PRO-04.2","principle":"PRO-04","text":"Deploy approved configuration baselines on systems, including infrastructure, operating systems and applications."},"IT.PRO-04.3":{"id":"IT.PRO-04.3","principle":"PRO-04","text":"Detect and respond to configuration drift using scheduled technical assessments and, where supported, automated monitoring, based on system criticality and change rate."},"IT.PRO-06.1":{"id":"IT.PRO-06.1","principle":"PRO-06","text":"Identify known software and configuration weaknesses of assets through continuous and repeatable assessment activities, including vulnerability scanning activities."},"IT.PRO-06.2":{"id":"IT.PRO-06.2","principle":"PRO-06","text":"Apply security patches or updates within defined risk-based timeframes or automatically where operational impact is low."},"IT.PRO-06.3":{"id":"IT.PRO-06.3","principle":"PRO-06","text":"Remediate or mitigate vulnerabilities exceeding defined risk thresholds within defined timeframes based on exploitation, exposure, criticality, impact and compensating controls, and verify treatment effectiveness."},"IT.PRO-07.1":{"id":"IT.PRO-07.1","principle":"PRO-07","text":"Permit only supported, verified and organisation-authorised software to execute on systems, with exceptions minimised, formally risk accepted, time-bound, monitored and regularly reviewed."},"IT.PRO-07.2":{"id":"IT.PRO-07.2","principle":"PRO-07","text":"Restrict administrative and management tooling to approved software sets and executed from only authorised, known locations."},"IT.PRO-10.1":{"id":"IT.PRO-10.1","principle":"PRO-10","text":"Back up important data, applications and settings on a defined schedule to secure, resilient storage protected by encryption and immutable, offline, logically isolated or equivalent controls."},"IT.PRO-10.2":{"id":"IT.PRO-10.2","principle":"PRO-10","text":"Isolate backup repositories from general user environments and production workloads, ensuring they are separated from primary systems to prevent unauthorised access, modification or deletion."},"IT.PRO-10.3":{"id":"IT.PRO-10.3","principle":"PRO-10","text":"Conduct regular testing of backup and restoration procedures to ensure that backups are reliable and capable of meeting defined recovery time objectives and recovery point objectives."},"IT.PRO-18.1":{"id":"IT.PRO-18.1","principle":"PRO-18","text":"Isolate systems within network zones based on business criticality and trust level, and restrict and monitor inbound and outbound access to explicitly approved pathways and services."},"IT.PRO-18.2":{"id":"IT.PRO-18.2","principle":"PRO-18","text":"Limit lateral movement between, and within, network segments to explicitly approved pathways and services, based on business requirements and trust levels."},"IT.PRO-09.1":{"id":"IT.PRO-09.1","principle":"PRO-09","text":"Inspect outbound content flows to detect unauthorised transfer of sensitive or high-value data."},"IT.PRO-09.2":{"id":"IT.PRO-09.2","principle":"PRO-09","text":"Block outbound network connections to known malicious or untrusted destinations."},"IT.PRO-09.3":{"id":"IT.PRO-09.3","principle":"PRO-09","text":"Inspect inbound content from external or untrusted sources to prevent delivery of malicious or unsafe content."},"IT.PRO-14.1":{"id":"IT.PRO-14.1","principle":"PRO-14","text":"Ensure all personnel receive cyber security awareness training, that is tailored to how they will interact with systems, applications and data in their assigned roles, before being granted access to organisational systems and data."},"IT.DET-01.1":{"id":"IT.DET-01.1","principle":"DET-01","text":"Protect event logs from unauthorised access, modification or deletion, including by encrypting them during transit and at rest and securing the systems and accounts used to store, manage and analyse them."},"IT.DET-01.2":{"id":"IT.DET-01.2","principle":"DET-01","text":"Forward high-value, security-relevant event logs and configuration changes from infrastructure, operating systems and applications to a central log storage capability."},"IT.DET-04.1":{"id":"IT.DET-04.1","principle":"DET-04","text":"Continuously monitor and analyse software execution behaviour on systems to detect where legitimate tools and utilities are being used for malicious purposes."},"IT.DET-02.1":{"id":"IT.DET-02.1","principle":"DET-02","text":"Ensure event logs are normalised, time-synchronised and enriched to support correlation across systems and environments."}}};
window.DEMO_CHECK_ESSENTIALS = {"mfa-all":["IT.PRO-13.4|idn","IT.PRO-13.4|bus"],"mfa-priv":["IT.PRO-13.4|prv"],"mfa-registration":["IT.PRO-13.4|idn"],"legacy":["IT.PRO-13.5|idn","IT.PRO-13.5|bus"],"legacy-auth-observed":["IT.PRO-13.5|idn"],"dormant-accounts":["IT.PRO-13.1|idn"],"leaver":["IT.PRO-13.1|idn"],"access-review":["IT.PRO-12.1|idn"],"sod":["IT.PRO-12.2|idn"],"admins":["IT.PRO-12.3|prv"],"pim":["IT.PRO-05.2|prv","IT.PRO-12.3|prv"],"priv-role-changes":["IT.PRO-05.3|prv"],"riskyapps":["IT.PRO-12.3|idn"],"oauth-consent":["IT.PRO-12.3|idn"],"device-checkin":["IT.IDE-01.2|usr"],"device":["IT.PRO-04.2|usr"],"compliance-policy":["IT.PRO-04.1|usr"],"device-config":["IT.PRO-04.2|usr"],"macro":["IT.PRO-04.2|usr"],"asr":["IT.PRO-04.2|usr"],"wdac":["IT.PRO-07.1|usr"],"patch":["IT.PRO-06.2|usr"],"patch-os":["IT.PRO-06.2|usr"],"patch-apps":["IT.PRO-06.2|usr","IT.PRO-07.1|usr"],"edr-coverage":["IT.DET-02.2|vis"],"riskyusers":["IT.DET-02.2|vis"],"logging":["IT.DET-01.3|vis"],"alerts":["IT.DET-03.1|vis"],"xdr-incidents":["IT.DET-03.1|vis"],"incident-lessons":["IT.RES-04.1|vis"],"dlp":["IT.PRO-09.1|bus"],"backup":["IT.PRO-10.1|bus","IT.PRO-10.3|bus"],"supplier":["IT.GOV-11.2|gov"],"training":["IT.PRO-14.2|gov"],"gh-secret-scanning":["IT.PRO-13.3|vis"],"gh-secret-alerts":["IT.PRO-13.3|vis"]};

window.DEMO_CHECK_SEEDS = {
  essential8: { macro: ['E8.3'], 'mfa-all': ['E8.7-ML1'], 'patch-apps': ['E8.2-ML1'] },
  is18: { 'mfa-all': ['IS18.4.7'], dlp: ['IS18.3.3'] },
  iso42001: { riskyapps: ['AI.4.4'] },
  iso27701: { dlp: ['A.1.4.10'] },
  soc2: { riskyusers: ['CC7.3'], alerts: ['CC7.3'] },
  nistcsf: { 'mfa-all': ['PR.AA'], device: ['PR.DS'], alerts: ['DE.CM'] },
  rffr: { 'mfa-all': ['ISM-1504'] }
};
/* DISP/IRAP's ISM sample rows are only on the register once the practitioner switches them on, so
   their demo scan link is kept apart from the seeds above, which assume the rows are already there. */
window.DEMO_DISP_ISM_LINKS = { 'mfa-all': ['DISP-ISM-1504'] };

/* NIST CSF 2.0 subcategories (106) — public domain, so full text is
   permitted, but kept concise here rather than copied verbatim.
   Deliberately NOT part of window.FRAMEWORKS.nistcsf.controls (which
   stays the 22-category set that feeds allControlSeeds() and therefore
   automatic provisioning for every nistcsf-entitled tenant) — these are
   lazily seeded into a tenant's Controls list only when its nistDepth
   setting is switched to 'subcategory' (see ensureNistSubcategories()
   in both stores below and App.setNistDepth in app.js), so a
   light-touch client working at category depth is never flooded with
   106 rows it never asked for.
   `parent` is definitional metadata (which category a subcategory rolls
   up to) — the same "not persisted to SharePoint, looked up from this
   registry at render/report time" treatment as SOC 2's `cat` and
   Essential Eight's `lvl`.
   NUMBERING NOTE — human review needed before this is relied on for a
   real assessment. Subcategory identifiers are reconstructed from
   general knowledge of the published NIST CSF 2.0 (February 2024), not
   the document itself. Several categories intentionally have
   non-contiguous numbering (PR.DS, DE.CM, DE.AE, RS.AN, RS.CO — CSF 1.1
   subcategory IDs that were retained keep their original number; the
   ones merged or retired in between were not renumbered) — that's
   expected, not a gap in this list, but confirm the exact set against
   nist.gov/cyberframework before relying on it for a real assessment. */
window.NIST_SUBCATEGORIES = [
  /* Full 106-subcategory set ships as part of the encrypted nistcsf
     content pack (checkpoint-content/nistcsf.json, extra.subcategories)
     — merged in here at runtime by mergeLicensedPacks() in app.js once
     a verified activation licenses nistcsf. Empty until then, same
     fail-safe-empty-array treatment as the premium FRAMEWORKS stubs
     above. */
];

/* Flattened seed rows for NIST_SUBCATEGORIES, same shape as
   allControlSeeds()'s output — used only by ensureNistSubcategories()
   below, never by the automatic-provisioning path. */
function nistSubcategorySeeds() {
  return window.NIST_SUBCATEGORIES.map(function (c) { return { fw: 'nistcsf', code: c.code, t: c.t, app: true, map: '', parent: c.parent }; });
}
window.nistSubcategorySeeds = nistSubcategorySeeds;

/* SharePoint's Title column holds 255 characters, and some ISM controls
   are longer (up to ~1,400). The stored title is cut to fit with an
   ellipsis; the app shows the full text from the framework registry
   (restoreFullControlTitles() in app.js), which is the source anyway. */
window.spTitle = function (t) {
  t = String(t || '');
  return t.length > 255 ? t.slice(0, 254) + '\u2026' : t;
};

/* The ISM's PROTECTED baseline for DISP/IRAP clients preparing for an
   IRAP assessment. Ships only in the dispirap content pack
   (extra.ismControls, built from the ACSC's OSCAL release by
   scripts/build_disp_ism.py) and is merged here by mergeLicensedPacks().
   Like the NIST CSF subcategories, these rows are added to a tenant's
   Controls list only when its dispIrapIsm setting is switched on (see
   ensureDispIsm() and App.setDispIrapIsm), never by reconcileControls(),
   so a DISP member not going through IRAP never gets ~1,000 rows. */
window.DISP_ISM_CONTROLS = [];
function dispIsmSeeds() {
  return window.DISP_ISM_CONTROLS.map(function (c) { return { fw: 'dispirap', code: c.code, t: c.t, app: true, map: '' }; });
}
window.dispIsmSeeds = dispIsmSeeds;
/* Demo-only sample: twelve real controls from the ISM (September 2026,
   \u00a9 Commonwealth of Australia, CC BY 4.0), so the demo can show the
   switch working without the paid pack. */
window.DEMO_DISP_ISM = [{"code": "DISP-ISM-0009", "ism": "ISM-0009", "t": "System owners, in consultation with each system’s authorising officer, identify any supplementary security controls required based upon the unique nature of each system, its operating environment and the organisation’s risk tolerances.", "cat": "roles", "sec": "System owners", "topic": "Protecting systems and their resources", "rev": "5", "updated": "Sep-26", "e8": []}, {"code": "DISP-ISM-0039", "ism": "ISM-0039", "t": "A cyber security strategy is developed, implemented and maintained.", "cat": "documentation", "sec": "Development and maintenance of cyber security documentation", "topic": "Cyber security strategy", "rev": "6", "updated": "Dec-22", "e8": []}, {"code": "DISP-ISM-1526", "ism": "ISM-1526", "t": "System owners continuously monitor the security of each system, and manage associated cyber threats, security risks and security controls.", "cat": "roles", "sec": "System owners", "topic": "Protecting systems and their resources", "rev": "4", "updated": "Sep-26", "e8": []}, {"code": "DISP-ISM-0123", "ism": "ISM-0123", "t": "Cyber security incidents are reported to the chief information security officer, or one of their delegates, as soon as possible after they occur or are discovered.", "cat": "incidents", "sec": "Managing cyber security incidents", "topic": "Reporting cyber security incidents", "rev": "4", "updated": "Jun-23", "e8": ["ML2", "ML3"]}, {"code": "DISP-ISM-1504", "ism": "ISM-1504", "t": "Multi-factor authentication is used to authenticate human users to their organisation’s online services that process, store or communicate their organisation’s sensitive data.", "cat": "sys-access", "sec": "Identity and access management", "topic": "Multi-factor authentication", "rev": "4", "updated": "Sep-26", "e8": ["ML1", "ML2", "ML3"]}, {"code": "DISP-ISM-1173", "ism": "ISM-1173", "t": "Multi-factor authentication is used to authenticate privileged human users of systems.", "cat": "sys-access", "sec": "Identity and access management", "topic": "Multi-factor authentication", "rev": "5", "updated": "Sep-26", "e8": ["ML2", "ML3"]}, {"code": "DISP-ISM-1490", "ism": "ISM-1490", "t": "Application control is implemented on internet-facing servers.", "cat": "hardening", "sec": "Operating system hardening", "topic": "Application control", "rev": "3", "updated": "Sep-21", "e8": ["ML2", "ML3"]}, {"code": "DISP-ISM-0974", "ism": "ISM-0974", "t": "Multi-factor authentication is used to authenticate unprivileged human users of systems.", "cat": "sys-access", "sec": "Identity and access management", "topic": "Multi-factor authentication", "rev": "7", "updated": "Sep-26", "e8": ["ML2", "ML3"]}, {"code": "DISP-ISM-1511", "ism": "ISM-1511", "t": "Backups of data, applications and settings are performed and retained in accordance with business criticality and business continuity requirements.", "cat": "sys-mgmt", "sec": "Data backup and restoration", "topic": "Performing and retaining backups", "rev": "4", "updated": "Dec-23", "e8": ["ML1", "ML2", "ML3"]}, {"code": "DISP-ISM-0471", "ism": "ISM-0471", "t": "Only AACAs or high assurance cryptographic algorithms are used by cryptographic equipment, applications and libraries.", "cat": "cryptography", "sec": "Cryptographic algorithms", "topic": "Using cryptographic algorithms", "rev": "9", "updated": "Sep-25", "e8": []}, {"code": "DISP-ISM-1586", "ism": "ISM-1586", "t": "Data transfer logs are used to record all data imports and exports from systems.", "cat": "data-transfers", "sec": "Data transfers", "topic": "Monitoring data import and export", "rev": "0", "updated": "Aug-20", "e8": []}, {"code": "DISP-ISM-0109", "ism": "ISM-0109", "t": "Event logs from workstations are analysed in a timely manner to detect cyber security events.", "cat": "assurance", "sec": "Security monitoring", "topic": "Event log monitoring", "rev": "9", "updated": "Dec-23", "e8": ["ML3"]}];

/* Posture checks Checkpoint runs, grouped by area so the scan visibly
   covers every part of the frameworks — not just identity/device basics.
   tpl links a failed/review check to a proposed risk + remediation
   actions in TPL (app.js). scored:false checks have no Graph signal at
   all (e.g. policy sign-off, training completion) — they always show
   "Manual — verify" and are excluded from the numeric posture score so
   honest manual flags never drag the score down artificially.
   requiresCapability names one of graph.js's CAPABILITY_PROBES keys —
   declarative metadata for the UI (the Coverage card and the Dashboard's
   "X of 25 checks automatable" line in app.js) to know which checks a
   missing licence/permission affects, without re-deriving graph.js's own
   control flow. graph.js's runPostureChecks() independently consults
   Graph.detectCapabilities() to decide whether to skip each of these
   checks' real network call — this field doesn't drive that decision,
   it mirrors it for display; keep both in sync by hand if either
   changes (eight capability areas, seventeen checks between them — small
   enough that a single source of truth isn't worth the indirection). */
window.CHECK_DEFS = [
  /* Identity (13) */
  { id: 'mfa-all',    area: 'Identity', label: 'MFA enforced — all users',                    tpl: null,        scored: true, requiresCapability: 'conditionalAccess' },
  { id: 'mfa-priv',   area: 'Identity', label: 'Phishing-resistant MFA — privileged roles',    tpl: 'mfa-priv',  scored: true, requiresCapability: 'conditionalAccess' },
  { id: 'legacy',     area: 'Identity', label: 'Legacy authentication blocked',                tpl: 'legacy',    scored: true, requiresCapability: 'conditionalAccess' },
  /* The two log-derived Identity checks. Every other check in this
     registry reads CONFIGURATION — what the tenant is set up to do.
     These read the Entra audit logs — what it actually did, which is
     the thing an auditor asks for and the thing configuration alone
     cannot prove. 'legacy-auth-observed' is deliberately the pair of
     'legacy' directly above it: that one says legacy authentication is
     blocked by policy, this one says whether any legacy sign-in got
     through anyway, and the two disagreeing is the most useful output
     either can produce. */
  { id: 'legacy-auth-observed', area: 'Identity', label: 'No legacy authentication observed in sign-in logs', tpl: 'legacy-auth-observed', scored: true, requiresCapability: 'signInLogs' },
  { id: 'priv-role-changes',    area: 'Identity', label: 'Privileged role changes reviewed',                  tpl: null,                    scored: true, requiresCapability: 'directoryAudits' },
  /* dormant-accounts is the other half of 'leaver' below: that one
     looks at accounts somebody already disabled and asks whether the
     rest of the offboarding finished, this one finds the accounts
     nobody disabled at all. mfa-registration is to 'mfa-all' what
     legacy-auth-observed is to 'legacy' — policy says what is
     REQUIRED, the registration report says who could actually do it. */
  { id: 'dormant-accounts',     area: 'Identity', label: 'No dormant enabled accounts',                       tpl: 'dormant-accounts',      scored: true, requiresCapability: 'signInActivity' },
  /* Essential Eight only (requiresModule): both read privileged accounts. 'manual' and outside the score for anyone else. */
  { id: 'admin-mailbox',  area: 'Identity', label: 'Administrator accounts have no mailbox licence', tpl: null, scored: true, requiresModule: 'essential8' },
  { id: 'admin-inactive', area: 'Identity', label: 'No administrator account unused for 45 days', tpl: null, scored: true, requiresModule: 'essential8', requiresCapability: 'signInActivity' },
  { id: 'mfa-registration',     area: 'Identity', label: 'MFA registration coverage',                         tpl: 'mfa-registration',      scored: true, requiresCapability: 'mfaRegistrationReport' },
  /* ca-device / ca-risk read fields of the SAME Conditional Access
     policy response mfa-all/legacy/mfa-priv already fetch — no new
     Graph call, no new scope. Mined, not added. */
  { id: 'ca-device',  area: 'Identity', label: 'Cloud app access requires a managed device',   tpl: 'ca-device', scored: true, requiresCapability: 'conditionalAccess' },
  { id: 'ca-risk',    area: 'Identity', label: 'Risk-based Conditional Access enforced',       tpl: 'ca-risk',   scored: true, requiresCapability: 'identityProtection' },
  { id: 'ca-sif',     area: 'Identity', label: 'Sign-in frequency enforced for privileged roles', tpl: 'ca-sif', scored: true, requiresCapability: 'conditionalAccess' },
  { id: 'ca-tou',     area: 'Identity', label: 'Terms of Use required at sign-in',             tpl: 'ca-tou',    scored: true, requiresCapability: 'conditionalAccess' },
  { id: 'ca-cas',     area: 'Identity', label: 'Cloud app usage governed by Defender for Cloud Apps session control', tpl: 'ca-cas', scored: true, requiresCapability: 'conditionalAccess' },
  { id: 'ca-insider', area: 'Identity', label: 'Insider risk acted on by Conditional Access (Adaptive Protection)', tpl: null, scored: true, requiresCapability: 'conditionalAccess' },
  { id: 'ca-location', area: 'Identity', label: 'Conditional Access uses named or trusted locations', tpl: null, scored: true, requiresCapability: 'conditionalAccess' },
  { id: 'auth-methods', area: 'Identity', label: 'Strong sign-in methods on, text and voice codes off', tpl: 'auth-methods', scored: true },
  { id: 'user-consent', area: 'Identity', label: 'Users cannot approve risky apps themselves', tpl: 'user-consent', scored: true },
  { id: 'app-creation', area: 'Identity', label: 'Ordinary users cannot register apps or create tenants', tpl: null, scored: true },
  { id: 'admin-consent-flow', area: 'Identity', label: 'Admin consent request workflow on, with reviewers', tpl: null, scored: true },
  { id: 'security-contacts', area: 'Governance', label: 'Technical and security contacts set', tpl: null, scored: true },
  { id: 'xtenant-policy', area: 'Identity', label: 'Cross-tenant access settings reviewed', tpl: null, scored: true },
  { id: 'external-collab', area: 'Identity', label: 'Guest access limited and invitations restricted', tpl: 'external-collab', scored: true },
  { id: 'admins',     area: 'Identity', label: 'Global admin count within threshold',          tpl: 'admins',    scored: true },
  { id: 'pim',        area: 'Identity', label: 'Privileged roles use eligible (PIM) assignment', tpl: 'pim',     scored: true, requiresCapability: 'pim' },
  { id: 'guests',     area: 'Identity', label: 'External guest user count within threshold',   tpl: null,        scored: true },
  { id: 'riskyusers', area: 'Identity', label: 'Risky sign-ins & risky users addressed',       tpl: 'riskyusers', scored: true, requiresCapability: 'identityProtection' },
  { id: 'access-review', area: 'Identity', label: 'Periodic access-rights review configured',  tpl: 'access-review', scored: true, requiresCapability: 'accessReviews' },
  /* Leaver hygiene. No capability gate: it reads plain directory data
     under scopes every tenant already granted, so unlike most of the
     newer checks this one works at every licence level. */
  { id: 'leaver',     area: 'Identity', label: 'Departed accounts fully offboarded',           tpl: 'leaver',    scored: true },
  /* A.5.3 — same directory-role read the leaver check above already
     does (no new scope, no new licence), extended to keep per-role
     names rather than a flat privileged/not set. See
     segregationOfDutiesResult()'s own comment in lib.js for why this
     is scoped to Privileged Role Administrator specifically rather
     than a broader, invented conflict-pair list. */
  { id: 'sod',        area: 'Identity', label: 'No Privileged Role Administrator holds another directory role', tpl: 'sod', scored: true },
  /* The technically-enforced counterpart to leaver above: not "were
     departed accounts cleaned up" but "is that offboarding (and
     onboarding) automated at all, rather than left to whoever
     remembers". Entra ID Governance add-on — most tenants will see
     Manual, same as access-review and pim above. */
  { id: 'lifecycle-workflows', area: 'Identity', label: 'Joiner/leaver processing automated (Lifecycle Workflows)', tpl: 'lifecycle-workflows', scored: true, requiresCapability: 'lifecycleWorkflows' },
  /* Devices (3) */
  { id: 'device',     area: 'Devices',  label: 'Device compliance policies enforced',          tpl: null,        scored: true, requiresCapability: 'intune' },
  { id: 'compliance-policy', area: 'Devices', label: 'Compliance policies configured for the device fleet', tpl: null, scored: true, requiresCapability: 'intune' },
  { id: 'device-checkin', area: 'Devices', label: 'Managed devices checking in with Intune', tpl: 'device-checkin', scored: true, requiresCapability: 'intune' },
  /* The two checks that read the SECURITY STATE of the endpoint rather
     than the existence of a policy about it. Both are mined from the
     same /deviceManagement/managedDevices response the 'device' check
     above already fetches — two more fields on its $select, no new call
     and no new permission. Intune's own compliance state cannot stand
     in for either: a tenant whose compliance policy never required
     encryption reports 100% compliant with an unencrypted fleet. */
  { id: 'device-encryption', area: 'Devices', label: 'Disk encryption enforced across the fleet', tpl: 'device-encryption', scored: true, requiresCapability: 'intune' },
  { id: 'device-jailbroken', area: 'Devices', label: 'No jailbroken or rooted mobile devices enrolled', tpl: 'device-jailbroken', scored: true, requiresCapability: 'intune' },
  { id: 'device-config', area: 'Devices', label: 'Device configuration profiles deployed', tpl: null, scored: true, requiresCapability: 'intune' },
  { id: 'patch',      area: 'Devices',  label: 'OS & application patch currency',              tpl: 'patch',     scored: true, requiresCapability: 'secureScore' },
  /* The same Defender Vulnerability Management read as 'patch', split
     into applications and operating systems (Essential Eight treats them
     as two strategies, E8.2 and E8.6), plus end-of-support software from
     the Defender software inventory, which both strategies' ML1 requires
     removed or replaced. Without advanced hunting both fall back to the
     same Secure Score proxy 'patch' uses, and say so. */
  { id: 'patch-apps', area: 'Devices',  label: 'Applications patched and vendor-supported',     tpl: null,        scored: true, requiresCapability: 'secureScore' },
  { id: 'patch-os',   area: 'Devices',  label: 'Operating systems patched and vendor-supported', tpl: null,      scored: true, requiresCapability: 'secureScore' },
  /* Read from Defender advanced hunting (graph.js's 'threatHunting'
     probe) — whether every device Defender knows about runs a healthy
     endpoint sensor, including machines its device discovery found
     that Intune never enrolled. */
  { id: 'edr-coverage', area: 'Devices', label: 'Endpoint detection & response sensor on every device', tpl: 'edr-coverage', scored: true, requiresCapability: 'threatHunting' },
  /* Apps & Data (8) */
  { id: 'wdac',       area: 'Apps & Data', label: 'Application control (WDAC) deployed',       tpl: 'wdac',      scored: true, requiresCapability: 'secureScore' },
  { id: 'macro',      area: 'Apps & Data', label: 'Office macro settings hardened',            tpl: null,        scored: true, requiresCapability: 'secureScore' },
  /* Read from Defender Vulnerability Management's per-device secure
     configuration assessment (advanced hunting): the attack surface
     reduction rules that stop Office and PDF readers creating child
     processes, creating executable content or injecting code. GA v1.0
     (/security/runHuntingQuery), not the beta Settings Catalog. */
  { id: 'asr',        area: 'Apps & Data', label: 'Office and PDF reader attack surface reduction rules', tpl: null, scored: true, requiresCapability: 'threatHunting' },
  { id: 'riskyapps',  area: 'Apps & Data', label: 'No high-privilege, unreviewed OAuth app grants', tpl: 'riskyapps', scored: true },
  /* oauth-consent reads consentType off the SAME oauth2PermissionGrants
     response riskyapps already fetches — already selected, never
     scored until now. No new call, no new scope. */
  { id: 'oauth-consent', area: 'Apps & Data', label: 'No high-privilege app grant consented by an end user', tpl: 'oauth-consent', scored: true },
  { id: 'labels',     area: 'Apps & Data', label: 'Sensitivity labels published & enabled',     tpl: 'labels',    scored: true, requiresCapability: 'sensitivityLabels' },
  { id: 'dlp',        area: 'Apps & Data', label: 'Data loss prevention policy coverage',       tpl: null,        scored: true, requiresCapability: 'secureScore' },
  { id: 'dlp-policies', area: 'Apps & Data', label: 'Purview DLP policies exist for sensitive information', tpl: null, scored: true, requiresCapability: 'dlpPolicies' },
  { id: 'ediscovery', area: 'Governance', label: 'eDiscovery cases kept current', tpl: null, scored: true, requiresCapability: 'ediscovery' },
  { id: 'encryption', area: 'Apps & Data', label: 'Sensitive content encryption in use',        tpl: null,        scored: true, requiresCapability: 'secureScore' },
  { id: 'sharing',    area: 'Apps & Data', label: 'External sharing restricted (SharePoint/OneDrive)', tpl: 'sharing', scored: true, requiresCapability: 'sharePointSettings' },
  /* Email (3) and app credentials (1.205.0). The email checks read the
     public DNS of the tenant's verified domains; app-credentials reads
     app registrations under Directory.Read.All. No new scope, no licence. */
  { id: 'email-spf',   area: 'Email', label: 'SPF published for every email domain',              tpl: 'email-spf',   scored: true },
  { id: 'email-dmarc', area: 'Email', label: 'DMARC set to quarantine or reject',                 tpl: 'email-dmarc', scored: true },
  { id: 'email-dkim',  area: 'Email', label: 'DKIM signing records published',                    tpl: 'email-dkim',  scored: true },
  { id: 'mail-forwarding', area: 'Email', label: 'Automatic forwarding to external addresses blocked', tpl: 'mail-forwarding', scored: true, requiresCapability: 'secureScore' },
  { id: 'password-expiry', area: 'Identity', label: 'Passwords do not force periodic changes (MFA is the control)', tpl: null, scored: true },
  { id: 'sspr',        area: 'Identity', label: 'Self-service password reset ready for users', tpl: 'sspr', scored: true, requiresCapability: 'mfaRegistrationReport' },
  { id: 'break-glass', area: 'Identity', label: 'Emergency access (break-glass) accounts in place', tpl: 'break-glass', scored: true, requiresCapability: 'conditionalAccess' },
  { id: 'app-credentials', area: 'Apps & Data', label: 'No app secret or certificate about to expire', tpl: 'app-credentials', scored: true },
  /* Azure (1.205.0): only for a client who connects Azure in
     Integrations, like the AWS and GitHub collectors. */
  { id: 'az-basics', area: 'Cloud (Azure)', label: 'Azure basics: Defender plans, public storage, open admin ports', tpl: null, scored: true, requiresCapability: 'azure' },
  { id: 'az-defender', area: 'Cloud (Azure)', label: 'Microsoft Defender for Cloud secure score', tpl: 'az-defender', scored: true, requiresCapability: 'azure' },
  /* Monitoring (2) */
  { id: 'logging',    area: 'Monitoring', label: 'Unified audit logging enabled',              tpl: null,        scored: true, requiresCapability: 'secureScore' },
  { id: 'alerts',     area: 'Monitoring', label: 'Security alerts triaged & threat protection enabled', tpl: null, scored: true, requiresCapability: 'secureScore' },
  /* Reads the Defender XDR incident queue directly, unlike 'alerts'
     above which is still inferred from Secure Score control names. That
     makes this the first check able to support 'demonstrated' assurance
     on the incident-response controls — a real record with real
     timestamps, rather than a score about a product. */
  { id: 'xdr-incidents', area: 'Monitoring', label: 'Security incidents triaged within cadence', tpl: 'xdr-incidents', scored: true, requiresCapability: 'defenderXdr' },
  { id: 'mdi-health', area: 'Monitoring', label: 'Defender for Identity sensors healthy', tpl: null, scored: true, requiresCapability: 'defenderIdentity' },
  { id: 'pim-policy', area: 'Identity', label: 'Privileged roles need MFA and a time limit to activate', tpl: null, scored: true, requiresCapability: 'pim' },
  { id: 'update-rings', area: 'Devices', label: 'Windows update rings managed in Intune', tpl: null, scored: true, requiresCapability: 'intune' },
  { id: 'enrol-restrict', area: 'Devices', label: 'Device enrolment restricted or automated', tpl: null, scored: true, requiresCapability: 'intune' },
  { id: 'app-protection', area: 'Devices', label: 'Mobile app protection policies cover iOS and Android', tpl: 'app-protection', scored: true, requiresCapability: 'intune' },
  { id: 'risky-sp', area: 'Identity', label: 'No risky apps or service principals flagged', tpl: 'risky-sp', scored: true, requiresCapability: 'identityProtection' },
  /* Privacy (2). The first automated signal Checkpoint has ever had for
     ISO 27701 / Privacy Act obligations — everything privacy-related was
     previously self-reported. Both are separately licensed, so most
     tenants will see Manual rather than a failure, which is the correct
     answer for a capability they do not hold. */
  { id: 'privacy-srr', area: 'Privacy', label: 'Subject rights requests answered within statutory deadline', tpl: 'privacy-srr', scored: true, requiresCapability: 'priva' },
  { id: 'retention',   area: 'Privacy', label: 'Retention & disposal labels published', tpl: 'retention', scored: true, requiresCapability: 'recordsManagement' },
  /* Continuity & Supplier (3) */
  { id: 'backup',     area: 'Continuity', label: 'Backup coverage & restore testing',          tpl: 'backup',    scored: true },
  { id: 'bcp',        area: 'Continuity', label: 'Business continuity / disaster recovery plan documented & tested', tpl: 'bcp', scored: true },
  { id: 'supplier',   area: 'Supplier',   label: 'Supplier security assessments current',      tpl: 'supplier',  scored: true },
  /* Governance (2) */
  { id: 'policy',     area: 'Governance', label: 'Information security policy published & reviewed', tpl: 'policy', scored: true },
  /* ISO 42001 only (requiresModule): hidden, and 'manual' so outside
     the score, for a tenant without the AI governance module.
     ai-inventory compares the scan's AI app discovery with the AI
     systems register; ai-impact reads the register itself. */
  { id: 'ai-inventory', area: 'Governance', label: 'AI apps in use are recorded in the AI systems register', tpl: null, scored: true, requiresModule: 'iso42001' },
  { id: 'ai-impact',    area: 'Governance', label: 'AI systems have current impact assessments', tpl: null, scored: true, requiresModule: 'iso42001' },
  { id: 'ai-supplier',  area: 'Supplier',   label: 'AI suppliers have a current assessment', tpl: null, scored: true, requiresModule: 'iso42001' },
  { id: 'ai-incidents', area: 'Governance', label: 'AI incidents are closed with a recorded cause', tpl: null, scored: true, requiresModule: 'iso42001' },
  /* scored:true since the Training register exists — app.js's
     applyTrainingCheckResult() computes this from real completion data
     at scan time rather than from a Graph signal (there isn't one).
     With no training records at all it still resolves to 'manual', so
     a client tracking awareness training in a separate LMS is never
     scored down for leaving no trace here. */
  { id: 'training',   area: 'Governance', label: 'Security awareness training completion',     tpl: null,        scored: true },
  /* Defender for Office 365 P2 attack simulation — evidence that
     awareness is tested, not only delivered. Never scores 'fail' (see
     lib.js's attackSimulationResult for why). */
  { id: 'phish-sim',  area: 'Governance', label: 'Phishing simulation run within cadence',      tpl: 'phish-sim', scored: true, requiresCapability: 'attackSimulation' },
  /* Two more register-derived checks, same reasoning and same safety
     property as backup/bcp/supplier/policy above: computed client-side
     from a Checkpoint register (Audits, Incidents) rather than Graph,
     and 'manual' on an empty register so an untouched tenant is never
     scored down for it. */
  { id: 'audit-review',     area: 'Governance', label: 'Independent internal review completed within cadence', tpl: 'audit-review', scored: true },
  { id: 'incident-lessons', area: 'Governance', label: 'Closed incidents have a recorded root cause and lessons learned', tpl: 'incident-lessons', scored: true },
  /* Cloud (AWS) (10) — populated only by the optional AWS collector
     (public/checkpoint/aws/), a Lambda a client deploys into their OWN
     AWS account. Every other check here reads Microsoft Graph, which
     meant a client whose product runs on AWS had a console that could
     see the corporate tenant and not the production environment.

     A tenant with no AWS collector deployed simply never has results
     for these ids, and CheckpointLib.checkResult() resolves an absent
     result to 'manual' -- excluded from the score denominator, exactly
     like a licence-gated Microsoft check. They are gated in the UI on
     `requiresCapability: 'aws'`, which app.js derives from whether any
     aws-* result has ever been seen, so a Microsoft-only tenant sees
     the console it saw before this existed. */
  { id: 'aws-root-mfa',       area: 'Cloud (AWS)', label: 'AWS root account protected by MFA',                 tpl: null, scored: true, requiresCapability: 'aws' },
  { id: 'aws-user-mfa',       area: 'Cloud (AWS)', label: 'MFA enforced for AWS console users',                tpl: null, scored: true, requiresCapability: 'aws' },
  { id: 'aws-key-age',        area: 'Cloud (AWS)', label: 'IAM access keys rotated within policy',             tpl: null, scored: true, requiresCapability: 'aws' },
  { id: 'aws-cloudtrail',     area: 'Cloud (AWS)', label: 'CloudTrail enabled and multi-region',               tpl: null, scored: true, requiresCapability: 'aws' },
  { id: 'aws-config',         area: 'Cloud (AWS)', label: 'AWS Config recording resource state',               tpl: null, scored: true, requiresCapability: 'aws' },
  { id: 'aws-guardduty',      area: 'Cloud (AWS)', label: 'GuardDuty threat detection enabled',                tpl: null, scored: true, requiresCapability: 'aws' },
  { id: 'aws-s3-public',      area: 'Cloud (AWS)', label: 'S3 public access blocked account-wide',             tpl: null, scored: true, requiresCapability: 'aws' },
  { id: 'aws-ebs-encryption', area: 'Cloud (AWS)', label: 'EBS volumes encrypted by default',                  tpl: null, scored: true, requiresCapability: 'aws' },
  { id: 'aws-rds-encryption', area: 'Cloud (AWS)', label: 'RDS instances encrypted at rest',                   tpl: null, scored: true, requiresCapability: 'aws' },
  { id: 'aws-sg-open',        area: 'Cloud (AWS)', label: 'No security group exposes admin ports to the internet', tpl: null, scored: true, requiresCapability: 'aws' },
  /* Secure development (GitHub) (7) — populated only by the optional
     GitHub collector (public/checkpoint/github/), a scheduled Actions
     workflow a client runs in their OWN GitHub organisation. Same
     derived-capability contract as the AWS pack above: no gh-* result
     ever seen means the rows stay hidden and out of the score, so a
     tenant that builds no software is not seven checks short of
     anything. Labels must match GITHUB_CHECK_LABELS in
     github/collector/checks.mjs (test/github-collector.test.mjs). */
  { id: 'gh-branch-review',   area: 'Secure development (GitHub)', label: 'Default branches require a reviewed pull request',       tpl: 'gh-branch-review', scored: true, requiresCapability: 'github' },
  { id: 'gh-status-checks',   area: 'Secure development (GitHub)', label: 'Default branches require passing status checks',          tpl: null, scored: true, requiresCapability: 'github' },
  { id: 'gh-secret-scanning', area: 'Secure development (GitHub)', label: 'Secret scanning and push protection enabled',             tpl: null, scored: true, requiresCapability: 'github' },
  { id: 'gh-secret-alerts',   area: 'Secure development (GitHub)', label: 'No unresolved leaked-secret alerts',                       tpl: 'gh-secret-alerts', scored: true, requiresCapability: 'github' },
  { id: 'gh-dependabot',      area: 'Secure development (GitHub)', label: 'Vulnerable dependencies fixed within the window',          tpl: 'gh-dependabot', scored: true, requiresCapability: 'github' },
  { id: 'gh-code-scanning',   area: 'Secure development (GitHub)', label: 'Code scanning (SAST) runs on every repository',            tpl: null, scored: true, requiresCapability: 'github' },
  { id: 'gh-org-2fa',         area: 'Secure development (GitHub)', label: 'Two-factor authentication required for the organisation', tpl: null, scored: true, requiresCapability: 'github' },
  { id: 'gh-change-sample',   area: 'Secure development (GitHub)', label: 'Sampled changes were independently approved and passed their checks', tpl: 'gh-change-sample', scored: true, requiresCapability: 'github' }
];

/* Optional dashboard/workflow features — practitioners can switch these
   off per client from the Features view without losing any data.
   Shared by both stores so there is one source of truth for defaults. */
window.FEATURE_DEFS = [
  { key: 'featRoadmap',  label: 'Certification roadmap',       desc: 'Show the Assess → Implement → Evidence → Certify progress bar on the Dashboard.' },
  { key: 'featTrend',    label: 'Control readiness trend',     desc: 'Overlay control-readiness history on the posture score sparkline.' },
  { key: 'featAppetite', label: 'Risk appetite banner',        desc: 'Show a Dashboard banner when residual risks exceed your set appetite.' }
];
/* Posture-scan thresholds — configurable per client so a check written
   against Microsoft's general guidance can still be tuned to a client's
   actual environment. Every value is read with a hard-coded fallback in
   graph.js's runPostureChecks, so a tenant whose Settings list predates
   one of these keys keeps behaving exactly as it did before. */
window.THRESHOLD_DEFS = [
  { key: 'maxGlobalAdmins', label: 'Max Global Administrators (pass)', desc: "Microsoft recommends 2–4 emergency-access/Global Admin accounts. At or under this many is a pass; the review threshold is double this value.", def: '4' },
  { key: 'maxGuests', label: 'Max guest users (pass)', desc: 'At or under this many external guest accounts is a pass; the review threshold is triple this value.', def: '25' },
  { key: 'maxPermanentPrivileged', label: 'Max permanent privileged assignments (pass)', desc: 'Microsoft recommends privileged directory roles be eligible via PIM rather than standing assignments — 0 standing assignments is the target. The review threshold allows 3 more than this value (e.g. break-glass accounts).', def: '0' },
  { key: 'deviceCompliancePassPct', label: 'Device compliance pass %', desc: 'Percentage of Intune-managed devices reporting compliant, at or above which the check passes.', def: '95' },
  { key: 'deviceComplianceReviewPct', label: 'Device compliance review %', desc: 'Below the pass % but at or above this value is a review; below this is a fail.', def: '80' },
  { key: 'riskyUsersReviewMax', label: 'Max risky users (review)', desc: 'Zero flagged risky users is a pass; at or under this many is a review; more is a fail.', def: '3' },
  { key: 'deviceStaleDays', label: 'Device check-in staleness (days)', desc: 'A managed device that has not contacted Intune within this many days is treated as unmanaged — it is not receiving policy or updates, and its last reported compliance state is stale evidence.', def: '30' },
  { key: 'incidentTriageDays', label: 'Incident triage window (days)', desc: 'A high-severity Defender XDR incident still active beyond this many days fails the incident-triage check. Set this to whatever your own incident response plan commits to — the default of 5 days is a starting point, not a standard.', def: '5' },
  { key: 'deviceEncryptionPassPct', label: 'Disk encryption target (%)', desc: 'The proportion of devices REPORTING an encryption state that must be encrypted for the encryption check to pass. Defaults to 100 — there is rarely a good reason for a corporate device to be unencrypted, so anything less is a deliberate decision you should be able to justify. Devices that do not report the field at all are excluded from the denominator, never counted against you.', def: '100' },
  { key: 'deviceEncryptionReviewPct', label: 'Disk encryption review floor (%)', desc: 'At or above this, a fleet short of the target above shows as Review rather than Fail — a couple of stragglers mid-rollout, not a systemic gap.', def: '95' },
  { key: 'dormantAccountDays', label: 'Dormant account threshold (days)', desc: 'An ENABLED account with no sign-in in this many days is reported as dormant. Accounts that have never signed in are included, which is where break-glass accounts legitimately sit — check yours before acting on the list.', def: '90' },
  { key: 'dormantAccountReviewMax', label: 'Max dormant accounts (review)', desc: 'At or under this many dormant accounts is a Review — a handful is housekeeping and some are deliberate. More than this is a Fail: a directory with dozens of untouched enabled accounts is not one with dozens of break-glass accounts.', def: '5' },
  { key: 'mfaCoverageReviewPct', label: 'MFA registration review floor (%)', desc: 'Full coverage passes; at or above this floor shows as Review; below it fails. An administrator who cannot complete MFA fails the check outright regardless of this number — averaging a Global Administrator into a fleet-wide percentage is how the most valuable account in the tenant gets rounded away.', def: '95' },
  { key: 'patchExploitWindowDays', label: 'Exploitable vulnerability patch window (days)', desc: 'With Defender advanced hunting available, the patch check reads Defender Vulnerability Management directly: a critical CVE with a known public exploit, published longer ago than this and still present on any device, fails; a high one is a Review. Essential Eight asks for two weeks (48 hours where an exploit exists, at Maturity Level 3) — the Vulnerability & Patch Management Policy states this window, so set it to what you actually do.', def: '14' },
  { key: 'edrCoverageReviewPct', label: 'EDR sensor coverage review floor (%)', desc: 'Every known device running a healthy Defender for Endpoint sensor is a pass. Below that but at or above this floor is a Review; below it is a Fail. Devices discovered on the network without a sensor count against coverage, as do onboarded sensors that have stopped reporting.', def: '90' },
  { key: 'phishSimCadenceDays', label: 'Phishing simulation cadence (days)', desc: 'A completed Defender attack simulation within this many days, with a compromise rate at or under the threshold below, passes the phishing-simulation check. Older than this is a Review — never a Fail, since no standard mandates simulation specifically.', def: '180' },
  { key: 'phishSimMaxCompromisePct', label: 'Phishing simulation compromise threshold (%)', desc: 'The share of targeted users compromised in the latest simulation above which the check shows Review — a signal to follow up with targeted training, not a failed control.', def: '20' },
  { key: 'auditLogWindowDays', label: 'Audit log review window (days)', desc: 'How far back the two Entra audit-log checks look — observed legacy authentication, and privileged role changes. Set this to match the review cadence your own ISMS commits to rather than leaving the 30-day default; a quarterly access review wants 90. Entra itself retains sign-in and directory audit logs for 30 days on P1/P2 (7 days on the free tier), so a longer window here silently returns only what Entra still holds.', def: '30' },
  { key: 'controlReviewCadenceDays', label: 'Control re-verification cadence (days)', desc: 'An Implemented control not re-verified within this many days shows as overdue for review on the Statement of Applicability, the Dashboard and the Audit Readiness Report. A posture-scan-backed control re-verifies itself automatically on every scan (see captureAutoEvidence() in app.js) — this cadence mainly governs the manually-attested ones.', def: '90' },
  { key: 'riskReviewCadenceDays', label: 'Risk review cadence (days)', desc: 'An open risk not reviewed within this many days shows as overdue for review on the Risk register, the Dashboard and the Audit Readiness Report. ISO 27001 clause 8.2 requires risk assessments at planned intervals or on significant change. Generated documents state this interval, so set it to what you actually do.', def: '90' },
  /* Document-wide frequencies. A generated document states these
     rather than a fixed number (lib CADENCES), so changing one here and
     regenerating keeps the documents saying what the organisation does. */
  { key: 'documentReviewMonths', label: 'Document review interval (months)', desc: 'How often each policy and procedure is reviewed. Generated documents state this interval, and it sets the default next review date when one is generated. ISO 27001 asks for planned intervals, not a particular number.', def: '12' },
  { key: 'managementReviewMonths', label: 'Management review interval (months)', desc: 'How often top management reviews the ISMS (Clause 9.3). The Management Review Procedure states this interval.', def: '12' },
  { key: 'internalAuditMonths', label: 'Internal audit interval (months)', desc: 'How often the management system clauses are internally audited (Clause 9.2). The Internal Audit Procedure states this interval, and the audit check uses it.', def: '12' },
  /* Remediation windows, one per action priority. ISO prescribes no
     numbers here — 27001 clause 6.1.3 wants a risk treatment plan, 10.2
     wants a nonconformity reacted to and its cause evaluated, neither
     names a deadline, and 42001 is the same. What an auditor tests is
     whether the windows YOU documented are applied and met, which is
     exactly why these are settings rather than constants: a client whose
     ISMS commits to different figures should be able to say so once,
     here, instead of overriding every action by hand. The defaults are
     Checkpoint's, not a standard's — High = 14 days is anchored to ASD
     Essential Eight's two-week patching window (see E8.2/E8.6 below),
     and the rest step out from there. */
  { key: 'remediationDaysCritical', label: 'Remediation window — Critical (days)', desc: 'Default due date for a newly-raised Critical action, counted from the day it is raised. Every date stays editable; this is the starting point. The Risk Management Framework and the Vulnerability & Patch Management Policy state this window, so regenerate them after changing it.', def: '7' },
  /* Supplier review intervals (1.308.3), in months, by criticality.
     ISO 27001 A.5.22 wants suppliers monitored and reviewed but names no
     interval, so the organisation sets its own. These were fixed in code
     at 12, 12, 24 and 36. */
  { key: 'supplierReviewMonthsCritical', label: 'Supplier review interval — Critical (months)', desc: 'How often a Critical supplier is reviewed. The next review date for a supplier is worked out from its last review using this interval. A certificate expiring sooner brings the date forward.', def: '12' },
  { key: 'supplierReviewMonthsHigh', label: 'Supplier review interval — High (months)', desc: 'How often a High criticality supplier is reviewed.', def: '12' },
  { key: 'supplierReviewMonthsMedium', label: 'Supplier review interval — Medium (months)', desc: 'How often a Medium criticality supplier is reviewed.', def: '24' },
  { key: 'supplierReviewMonthsLow', label: 'Supplier review interval — Low (months)', desc: 'How often a Low criticality supplier is reviewed.', def: '36' },
  { key: 'remediationDaysHigh', label: 'Remediation window — High (days)', desc: 'Default due date for a newly-raised High action. The 14-day default matches ASD Essential Eight\'s two-week patching window.', def: '14' },
  { key: 'remediationDaysMedium', label: 'Remediation window — Medium (days)', desc: 'Default due date for a newly-raised Medium action. Also the fallback for an action whose priority is missing or unrecognised — an unclassified action should not silently become the most urgent thing in the register.', def: '30' },
  { key: 'remediationDaysLow', label: 'Remediation window — Low (days)', desc: 'Default due date for a newly-raised Low action.', def: '60' },
  /* Audit findings run on a DIFFERENT clock from the severity bands
     above, which is why this is its own key rather than another band.
     The windows above answer "how urgent is this, given the risk"; a
     nonconformity raised in an audit answers to whoever raised it —
     typically a certification body expecting a corrective action plan
     within 30 days for a major, and closure by the next surveillance
     visit for a minor. Those are the CB's terms, not the standard's
     (ISO names no deadline), and not a function of the finding's
     priority, so a High audit finding and a High posture-scan action
     legitimately carry different dates. Set this to whatever your own
     certification body's terms actually say. */
  { key: 'auditFindingDueDays', label: 'Audit finding window (days)', desc: 'Default due date for a finding raised from an internal audit, counted from the day it is raised. Separate from the remediation windows above because an audit finding answers to the body that raised it — commonly a 30-day corrective action plan — rather than to the finding\'s own severity. Editable per finding either way.', def: '30' }
];
window.DEFAULT_SETTINGS = {
  riskAppetite: 'Medium',
  /* Segregation of duties (ISO 27001 A.5.3) — 'true'|'false'. When on,
     Checkpoint refuses to let the same person both originate and
     authorise a policy approval or a residual-risk acceptance.
     Defaults OFF deliberately: Checkpoint's typical operator is a
     one- or two-person consultancy where the practitioner legitimately
     is the only person in the tenant, and defaulting this on would
     lock them out of approving anything on day one. A self-approval is
     RECORDED either way (see segregationNote() in app.js) — the
     setting only decides whether it is also refused. */
  sodEnforced: 'false',
  /* The approval matrix (Settings → Approvals). docReviewLevel: which
     generated documents need a second person's review before approval:
     '' none, 'isp' the information security policy, 'policies', 'all'.
     riskAcceptSecond: a residual-risk acceptance is sent to the person
     accepting it, who records it signed in as themselves. Off by
     default: a small client with one practitioner would be stuck. */
  docReviewLevel: '',
  riskAcceptSecond: 'false',
  scanCadenceDays: '30',
  /* Run the posture scan by itself when a practitioner opens Checkpoint
     and the last scan is older than scanCadenceDays (1.205.0). Once per
     session; never for a read-only viewer or in the demo. */
  autoScanOverdue: 'true',
  /* 'true' once someone connects Azure in Integrations (1.205.0). */
  azureConnected: 'false',
  /* Light "paper" theme — 'true'|'false'. Read once at boot (bootUi()
     in app.js, before the first render) to set the data-theme
     attribute without a flash of the wrong theme; toggled via the
     Settings row or the command palette (App.toggleLightTheme). */
  lightTheme: 'false',
  /* Essential Eight target maturity level ('ML1'|'ML2'|'ML3'). The SoA
     shows only strategy levels up to this target, and readiness % for
     essential8 is computed against it rather than the whole model. */
  e8TargetLevel: 'ML2',
  /* NIST CSF depth ('category'|'subcategory'). At 'category' the SoA
     shows the 22 categories as always. At 'subcategory' it shows the
     106 subcategories grouped under their category, lazily seeded into
     the tenant's Controls list the first time this switches on — see
     ensureNistSubcategories() and App.setNistDepth. */
  nistDepth: 'category',
  /* DISP target membership level ('Entry'|'L1'|'L2'|'L3'). The SoA shows
     only controls at or below this level, and DISP/IRAP readiness % is
     computed against it — same mechanism as e8TargetLevel. Defaults to
     L1 rather than Entry since most engagements at this stage are
     already handling PROTECTED information, not just pursuing bare
     eligibility. */
  dispTargetLevel: 'L1',
  /* 'off' | 'protected'. When 'protected', the ISM's PROTECTED baseline
     (window.DISP_ISM_CONTROLS) is added to the DISP/IRAP register and shown
     on the SoA alongside the DISP membership controls. */
  dispIrapIsm: 'off',
  ismDeterminedBy: '',
  ismDeterminedDate: '',
  ismDeterminationBasis: '',
  /* SOC 2 optional Trust Services categories in this client's report
     scope, comma-separated from A (Availability), C (Confidentiality),
     PI (Processing Integrity) and P (Privacy). Security (the Common
     Criteria) is always in scope. Defaults to all four, which is how
     the SoA has always shown SOC 2. */
  soc2Categories: 'A,C,PI,P',
  /* SOC 2 report type ('Type I'|'Type II') — the AICPA distinction
     between design effectiveness (a control is suitably designed AS OF
     a point in time — what every other framework's SoA already shows)
     and operating effectiveness (the control actually operated that
     way CONSISTENTLY across a defined observation period, typically
     3-12 months). Type I is every tenant's default, matching how the
     rest of this app already works — nothing changes for a Type I
     tenant. Type II changes the SOC 2 SoA view (see
     renderSoc2TypeIIRows() in app.js) to show, per automated control,
     how many posture scans fall inside the observation window and
     whether every one of them passed — computed from data every scan
     already records (each Scans list item's Detail JSON keeps its own
     dated results, not just the latest one — see CheckpointLib.
     operatingEffectiveness() in lib.js), not a new signal this app
     didn't already have. */
  soc2ReportType: 'Type I',
  /* ISO date string marking when Type II observation began, or '' if
     unset — every posture scan on or after this date counts as an
     observation for soc2ReportType's operating-effectiveness view.
     Meaningless while soc2ReportType is 'Type I'. Left blank, the
     effectiveness view falls back to the tenant's entire scan history,
     which almost always overstates the real observation window — set
     this explicitly once observation actually starts. */
  soc2ObservationStart: '',
  /* SOC 2 report pack (1.165.0): service commitments and significant
     changes for the system description, complementary user entity
     controls (JSON array of strings), and what the bridge letter needs.
     Ordinary Settings rows, so no list schema change. */
  soc2Commitments: '',
  soc2Changes: '',
  soc2Cuecs: '',
  soc2LastReportEnd: '',
  soc2Auditor: '',
  soc2BridgeSigner: '',
  /* Set once, at the end of the first-run onboarding wizard (see
     Wizard in app.js) — an ISO date string, or '' for a tenant that
     hasn't completed it yet. SpStore.probeOnboardingState() reads this
     (via a lightweight, read-only lookup, before any provisioning) to
     decide whether a signed-in session goes straight to the dashboard
     or into the wizard. "Re-run setup" (Frameworks view) clears it. */
  onboardedDate: '',
  featRoadmap: 'true',
  featTrend: 'true',
  featAppetite: 'true',
  maxGlobalAdmins: '4',
  maxGuests: '25',
  maxPermanentPrivileged: '0',
  deviceCompliancePassPct: '95',
  deviceComplianceReviewPct: '80',
  riskyUsersReviewMax: '3',
  incidentTriageDays: '5',
  deviceStaleDays: '30',
  deviceEncryptionPassPct: '100',
  deviceEncryptionReviewPct: '95',
  dormantAccountDays: '90',
  dormantAccountReviewMax: '5',
  mfaCoverageReviewPct: '95',
  auditLogWindowDays: '30',
  controlReviewCadenceDays: '90',
  /* Trust Center — what a generated public page is allowed to show.
     Off by default wherever disclosure is the more sensitive choice
     (sub-processors); on by default for what trust pages conventionally
     always show. The practitioner controls all of this from the Trust
     Center view before ever generating a page. */
  trustCenterShowCerts: 'true',
  trustCenterShowSoaPct: 'true',
  trustCenterShowSubProcessors: 'false',
  trustCenterShowPosture: 'false',
  trustCenterCompanyName: '',
  trustCenterContactEmail: '',
  trustCenterShowProgramme: 'true',
  trustCenterShowActivity: 'true',
  trustCenterShowDocuments: 'true',
  trustCenterShowFaq: 'false',
  trustCenterTagline: '',
  trustCenterDataLocation: '',
  trustCenterDocuments: '[]',
  trustCenterPublicUrl: '',
  /* Email digest — opt-in, off by default. digestRecipients is a
     comma-separated list, same format App.emailStatusUpdate already
     collects ad hoc; digestFrequency is 'Weekly' or 'Monthly', used to
     compute whether a digest is due (see the digest-due banner in
     renderDash()) against digestLastSent, an ISO date string set the
     moment App.sendDigestNow() last completed a send — same "'' means
     never" convention as onboardedDate above. There's no backend here
     to send this unattended; it's a nudge on load, exactly like the
     scan-cadence reminder, until the scheduled Function/Logic App
     (SETUP.md § Continuous monitoring) is deployed to send it too. */
  digestEnabled: 'false',
  digestRecipients: '',
  digestFrequency: 'Weekly',
  digestLastSent: '',
  /* Owner reminders: each named owner is emailed their own list (actions,
     scheduled activities, documents to review, objectives at risk,
     evidence requested) once a week. Opt-in. Sent by the scheduled
     monitor when deployed, otherwise from the browser on load. */
  ownerDigestEnabled: 'false',
  ownerDigestLastSent: '',
  /* Evidence requested from control owners: JSON { 'fw|code': { owner, email, date } }. */
  evidenceRequests: '',
  /* Certification auditors given read-only access: JSON [{ name, email, body, from, to, added, removed }].
     Access itself is the guest's membership of Checkpoint Viewers; this
     records the window so Checkpoint can guide them and remind you to remove it. */
  auditorAccess: '',
  /* Microsoft Teams notifications, sent by the scheduled monitor (azure/
     PostureMonitor) through a Teams Workflows webhook. teamsWebhookUrl is
     the webhook itself; teamsAlerts/teamsDigest choose what is posted.
     teamsConnectedAt / teamsConnectedUrl / teamsLastError are written BY
     the monitor, so Settings can show whether delivery is working. */
  /* Certification records, JSON keyed by framework id — see
     certRecords() in app.js and certificationCycle() in lib.js. */
  certRecords: '',
  teamsWebhookUrl: '',
  teamsAlerts: 'true',
  teamsDigest: 'true',
  teamsConnectedAt: '',
  teamsConnectedUrl: '',
  teamsLastError: '',
  /* Slack, the same way: posted by the scheduled monitor through a Slack
     incoming webhook (hooks.slack.com/services/ only). slackConnectedAt /
     slackConnectedUrl / slackLastError are written by the monitor. */
  /* Who is asking, shown to suppliers in the questionnaire email and
     form: JSON { name, contact }, written by the app whenever a
     self-service link is requested. */
  supplierFormFrom: '',
  /* Financial risk analysis scale, JSON: { revenue } (annual revenue,
     AUD) or { thresholds: [minor, moderate, major, severe] } (AUD).
     Blank until the client sets it; the view asks for it rather than
     showing figures sized to nobody. lib.js financialScaleFrom(). */
  finScale: '',
  slackWebhookUrl: '',
  slackAlerts: 'true',
  slackDigest: 'true',
  slackConnectedAt: '',
  slackConnectedUrl: '',
  slackLastError: '',
  /* Organisation profile — the Clause 4.2/4.3 facts generated policy
     documents fill themselves in from (see ORG_PROFILE_FIELDS in
     templates.js and resolveOrgTokens() in app.js). Empty by default:
     an optional token falls back to generic wording, and a required
     one (a Clause 4 determination) shows as "[To be completed: …]"
     until it is answered. Ordinary Settings rows, so no list schema changes and
     nothing for COLUMN_RECONCILE to heal. */
  orgIndustry: '',
  orgBusinessUnits: '',
  orgLocations: '',
  orgServices: '',
  orgInterestedParties: '',
  orgRegulatory: '',
  orgExclusions: '',
  /* Clause 4 context drafted by the scope & context questionnaire, and
     the questionnaire's own answers (ORG_CONTEXT_QUESTIONS) so it
     re-opens where it was left. Same '' = unanswered convention. */
  orgExternalIssues: '',
  orgInternalIssues: '',
  orgPartyRequirements: '',
  orgClimate: '',
  orgInterfaces: '',
  orgScopeStatement: '',
  orgAiSystems: '',
  orgAiRole: '',
  orgAiIssues: '',
  orgAiConcernsChannel: '',
  aiAdditionalControls: '',
  orgAimsScopeStatement: '',
  orgSize: '',
  orgWorkModel: '',
  orgItModel: '',
  orgCloud: '',
  orgDevelops: '',
  orgPersonalData: '',
  orgCustomerDemand: '',
  orgAiUse: '',
  orgChange: '',
  orgClimateRelevant: '',
  orgClimatePartyReqs: '',
  orgPiiRole: '',
  orgPrivacyActApplies: '',
  /* Comma-separated ids into window.TECH_STACK_OPTIONS (templates.js) —
     which of a short, self-declared list of technology categories this
     tenant actually runs. Drives the "relevant to you" sort in the
     Threat intel view (renderThreatIntel() in app.js, rankThreatIntelItems()
     in lib.js) alongside orgIndustry above. Ordinary Settings row, same
     as the org-profile fields: no list schema changes, nothing for
     COLUMN_RECONCILE to heal. */
  orgTechStack: '',
  /* Cache of the last-verified signed entitlement file — the raw
     {payload, signature} JSON exactly as uploaded, re-verified and
     re-evaluated (expiry checked against "today") on every load rather
     than trusted at face value forever, so an expiry date is honoured
     even if nobody re-opens the Frameworks view. '' means no
     entitlement file has ever been applied to this tenant — in which
     case the Entitlements list's own provisioning default (iso27001
     only) stands untouched; see reconcileEntitlementsOnLoad() in
     app.js. The Entitlements list itself remains a derived CACHE of
     whatever this resolves to on each load, never the source of truth
     — see the comment there for the full design. */
  entitlementFile: '',
  /* Last app version this tenant's browser has seen the "what's new"
     toast for (see checkForNewVersion() in app.js) — compared against
     window.CHECKPOINT_VERSION (version.js) on every load. '' means
     never tracked (a brand-new tenant, or one onboarded before this
     feature existed) — deliberately does NOT toast in that case, only
     silently starts tracking from here, so a first-time user never
     sees an "updated!" toast for a version that's simply the first one
     they've ever used. */
  lastSeenVersion: '',
  /* Cover-page classification marking every generated report carries —
     see App.setReportClassification() and report.js's buildReport().
     clientLogoUrl deliberately has NO default entry here: '' and
     "never set" are the same state (no logo shown), so there's nothing
     to seed — see App.uploadClientLogo()'s data: URI note in SETUP.md
     §8b for why it's stored that way rather than as a plain link.
     reportVersion_<type> keys are likewise never pre-seeded — they
     spring into existence the first time each report type is
     generated (see nextReportVersion() in app.js). */
  reportClassification: 'Commercial in Confidence',
  /* Client branding beyond the logo/classification pair above.
     clientDisplayName overrides the raw tenant display name wherever
     the client identity is shown to a human — the app's top bar, the
     Boardroom title slide, report covers and running headers — for the
     common consultancy case where the Entra tenant is named something
     like "acmegrp.onmicrosoft.com" but every artifact should read
     "Acme Group Pty Ltd". '' means "use the tenant name unchanged".
     clientBrandColor is a #rrggbb hex accent applied to generated
     reports (section rules, KPI figures, cover framework tag) in place
     of Checkpoint's gold — charts keep the print-validated palette
     regardless, so a low-contrast brand colour can never make a chart
     unreadable. '' means Checkpoint gold. Validated on save
     (App.setClientBrandColor) AND re-validated at spec-build time, so
     a hand-edited Settings row can't inject CSS.
     reportFooterText is a free-text line for the printed footer of
     every report page — "Prepared by Compliance365 for Acme Group",
     say. '' falls back to the classification marking (which always
     also appears in the running header, so it's never lost). */
  clientDisplayName: '',
  clientBrandColor: '',
  reportFooterText: '',
  /* AI assistant (ai.js) — all three empty/off by default, so the
     capability card always renders "AI not configured" until a
     practitioner deliberately sets these (Settings, or the wizard's
     optional "Enable AI" step). aiEndpoint/aiDeployment name the
     CLIENT'S OWN Azure OpenAI resource in THEIR tenant — never a
     Compliance365-hosted endpoint, never an API key. Meaningless
     without the 'ai' entitlement module regardless of these values —
     see applyEntitlementFrameworks()/window.ADDON_MODULES in app.js. */
  aiEnabled: 'false',
  aiEndpoint: '',
  aiDeployment: ''
};

/* Document library folders — a fixed set so evidence stays organised
   without practitioners inventing ad hoc structures per client. */
window.DOC_CATEGORIES = ['Policies & Procedures', 'Evidence', 'Audit reports', 'Risk & Treatment', 'Training records', 'Auto-evidence', 'Trust Center', 'Auditor Pack', 'Branding', 'Other'];

/* ============================================================
   Document control register — ISO 27001 Clause 7.5.2/7.5.3
   ------------------------------------------------------------
   Documented information has to be identifiable, versioned,
   reviewed, approved before issue, and re-approved on a defined
   cadence. Checkpoint used to store files in a bare SharePoint
   document library and derive a document's draft/approved state
   from the audit log — enough to watermark a generated policy,
   but not a register: no owner, no version, no review date, and
   nothing an auditor could be shown as "here is our controlled
   document list".

   These columns are added to the Checkpoint Documents LIBRARY
   itself rather than to a parallel list keyed by filename. Two
   reasons: the metadata travels with the file (rename or move it
   in SharePoint and nothing de-syncs), and the register is then
   natively visible in SharePoint's own UI — a client can sort and
   filter it there, or hand an auditor a link, without Checkpoint
   in the loop at all.

   Every name is Doc*-prefixed to stay clear of the columns
   SharePoint already defines on a document library (Title, Author,
   Modified, Version-history and friends) — a collision there
   fails the column POST with a generic error rather than anything
   diagnosable.
   ============================================================ */
window.DOC_META_COLUMNS = [
  { name: 'DocOwner', text: {} },
  { name: 'DocVersion', text: {} },
  { name: 'DocStatus', text: {} },
  { name: 'DocApprovedBy', text: {} },
  { name: 'DocApprovalDate', text: {} },
  { name: 'DocNextReview', text: {} },
  { name: 'DocClassification', text: {} },
  { name: 'DocFrameworks', text: {} },
  /* Set only on a document Checkpoint generated from POLICY_TEMPLATES —
     lets the approval path and the attestation campaign builder recover
     which template (and therefore which controls) a file came from
     without parsing the audit log. Blank for an ordinary upload. */
  { name: 'DocTplId', text: {} },
  /* 'own' on a document the organisation wrote itself and uploaded as
     its version of a Checkpoint document (DocTplId names which one).
     The template id drives the same clause and control automation a
     generated copy would; this flag keeps Checkpoint from treating the
     file as one it can re-render, edit or export from template text.
     Blank on generated documents and ordinary uploads. */
  { name: 'DocOrigin', text: {} },
  /* The frequencies a generated document stated when it was last
     rendered ({ cadenceKey: value }, JSON — lib CADENCES), so the
     policy-vs-practice check can tell when the organisation has since
     changed one and the document no longer says what it does. */
  { name: 'DocCadences', text: {} },
  /* What a generated document was built from (1.228.0): a fingerprint
     of each scope & context answer and register value it uses, and of
     which statements applied ({ token: hash }, JSON). Lets Checkpoint
     show the document is out of date once an answer changes. Several
     hundred characters for the ISMS Scope, so multi-line (a single-line
     text column stops at 255). Added to existing libraries by
     ensureDocColumns(), the Documents library's own column reconcile. */
  { name: 'DocInputs', text: { allowMultipleLines: true } },
  /* Set only on an auto-evidence document (captureAutoEvidence() in
     app.js) — the same JSON the uploaded file itself contains, mirrored
     onto this column so the in-app evidence viewer (App.viewEvidence())
     can read it back via Graph.fetchSharedItemField(). Deliberately not
     the file's own content: Graph's /content endpoint redirects to a
     storage URL with no CORS grant for this app's origin, so a browser
     fetch() of it always fails — this column is a normal Graph field
     read, which works the same as every other read in this app.
     Created wide from the start (never narrow, unlike the older Doc*
     columns above) since it only ever holds this JSON, never a short
     value a practitioner might type by hand. */
  { name: 'DocEvidenceJson', text: { allowMultipleLines: true } }
];

/* Lifecycle states. "Superseded" exists so a replaced policy can be kept
   for the retention period (auditors ask for the previous version) while
   dropping out of the live register's review and attestation counts. */
window.DOC_STATUSES = ['Draft', 'In review', 'Approved', 'Superseded'];
window.DOC_CLASSIFICATIONS = ['Public', 'Internal', 'Confidential', 'Commercial in Confidence'];

/* How long before a document's next-review date it starts showing as
   "due" rather than simply current. Overdue is anything past the date. */
window.DOC_REVIEW_WARN_DAYS = 30;

/* Canonical check id → ISO 27001 control code(s) it satisfies evidence
   for. ISO 27001 is the mapping anchor because every other framework's
   control rows already carry an "also satisfies ISO27001 <code>" (or
   the reverse) cross-reference in their own `map` field — app.js's
   auto-evidence step resolves those at scan time to also fill matching
   controls in every other entitled framework, rather than duplicating
   a full per-framework table here. Where a check also has a TPL entry
   in app.js (the risk-proposal template), the codes intentionally match
   — same real-world control, same evidence.

   Does double duty as ISO 27001's OWN status-suggestion source too
   (runScan()'s S.iso27001Proposed block / App.confirmIso27001Suggestion())
   — the same flat, suggest-only contract every other framework's
   CHECK_<FRAMEWORK> table uses, just unencrypted since ISO 27001 is the
   base framework every tenant is provisioned with by default rather
   than a licensed add-on. Every key here is scored:true (see the
   scored:false warning above CHECK_ISO42001) — 20 checks across 19
   distinct A.5/A.8 codes, out of 93 total. The rest of ISO 27001's
   controls (physical security, organisational/HR process, most of the
   A.5 governance series) have no live Graph signal and stay
   self-reported. */
window.CHECK_CONTROLS = {
  'mfa-all': ['A.5.15', 'A.8.5'],
  'mfa-priv': ['A.8.2', 'A.8.5'],
  'legacy': ['A.8.5', 'A.5.15'],
  'legacy-auth-observed': ['A.8.5', 'A.8.15'],
  'priv-role-changes': ['A.5.15', 'A.5.18', 'A.8.15'],
  'dormant-accounts': ['A.5.16', 'A.5.18'],
  'admin-mailbox': ['A.8.2'],
  'admin-inactive': ['A.5.18'],
  'mfa-registration': ['A.5.17', 'A.8.5'],
  'device-encryption': ['A.8.24', 'A.8.1'],
  'device-jailbroken': ['A.8.1', 'A.8.19'],
  'ca-device': ['A.8.1', 'A.5.15'],
  'ca-risk': ['A.8.5', 'A.5.15'],
  'ca-sif': ['A.8.2', 'A.8.5'],
  'ca-tou': ['A.5.10'],
  'ca-cas': ['A.5.23'],
  'ca-insider': ['A.8.16', 'A.8.12'],
  'mdi-health': ['A.8.16'],
  'app-protection': ['A.8.1', 'A.6.7'],
  'pim-policy': ['A.8.2', 'A.8.5'],
  'update-rings': ['A.8.8'],
  'enrol-restrict': ['A.8.1'],
  'risky-sp': ['A.8.16', 'A.5.15'],
  'ca-location': ['A.8.20'],
  'auth-methods': ['A.5.17', 'A.8.5'],
  'user-consent': ['A.5.15', 'A.8.2'],
  'external-collab': ['A.5.19', 'A.5.15'],
  'xtenant-policy': ['A.5.19'],
  'app-creation': ['A.5.15'],
  'admin-consent-flow': ['A.5.19', 'A.5.15'],
  'security-contacts': ['A.5.24'],
  'az-basics': ['A.8.9', 'A.8.20'],
  /* Email authentication is information transfer (A.5.14), not network
     security: A.8.20 was mapped here until 1.246.0, so two passing email
     checks suggested A.8.20 Implemented (MineGuard, 6 Dec 2026). */
  'email-spf': ['A.5.14'],
  'email-dmarc': ['A.5.14'],
  'email-dkim': ['A.5.14', 'A.8.24'],
  'app-credentials': ['A.5.17', 'A.8.24'],
  'mail-forwarding': ['A.5.14', 'A.8.12'],
  'password-expiry': ['A.5.17'],
  'sspr': ['A.5.17'],
  'break-glass': ['A.8.2'],
  'az-defender': ['A.8.9', 'A.8.8'],
  'admins': ['A.8.2'],
  'pim': ['A.8.2', 'A.5.18'],
  'guests': ['A.5.16'],
  'riskyusers': ['A.5.25', 'A.5.26'],
  'device': ['A.8.1'],
  'leaver': ['A.5.18', 'A.6.5'],
  'lifecycle-workflows': ['A.5.16', 'A.6.5'],
  'device-checkin': ['A.8.1'],
  'device-config': ['A.8.9'],
  'compliance-policy': ['A.8.1'],
  'patch': ['A.8.8'],
  'patch-apps': ['A.8.8'],
  'patch-os': ['A.8.8'],
  'asr': ['A.8.7'],
  'wdac': ['A.8.7', 'A.8.19'],
  'macro': ['A.8.7'],
  'riskyapps': ['A.5.21', 'A.8.3'],
  'oauth-consent': ['A.8.3', 'A.5.15'],
  'logging': ['A.8.15'],
  'alerts': ['A.8.16'],
  'labels': ['A.5.12', 'A.5.13'],
  'dlp': ['A.8.12'],
  'dlp-policies': ['A.8.12'],
  'ediscovery': ['A.5.28', 'A.5.33'],
  'encryption': ['A.8.24'],
  'access-review': ['A.5.18', 'A.8.2'],
  'sharing': ['A.5.14', 'A.8.3'],
  /* Same two controls 'riskyusers' maps to, deliberately: both are
     evidence about assessment and response, and checkIdsByControl()
     already unions several checks onto one control. Not mapped to
     A.5.27 (learning from incidents) — post-incident review is a
     document, not something an open-incident age can demonstrate, and
     claiming it here would be exactly the kind of unearned coverage the
     assurance ranking exists to prevent. */
  'xdr-incidents': ['A.5.25', 'A.5.26'],
  /* Register-derived checks (see lib.js's backupCheckResult and
     friends). These map to controls that previously had NO automated
     signal at all — the checks existed but were scored:false, so the
     controls could only ever be asserted. They can now reach
     'demonstrated' from Checkpoint's own registers, with no Graph scope
     and no licence gate, which is why these four matter more than their
     size suggests: they work on every tenant, not just E5 ones. */
  'backup': ['A.8.13'],
  'bcp': ['A.5.29', 'A.5.30'],
  'supplier': ['A.5.19', 'A.5.20', 'A.5.22'],
  'policy': ['A.5.1'],
  /* Two more register-derived checks. A.5.35 (independent review) had no
     automated signal despite its own guidance text naming the Audits
     register as the intended evidence source. A.5.27/A.5.28 (learning
     from incidents / evidence collection) share one signal: a closed
     incident's root cause and lessons-learned fields ARE the
     post-incident review record both controls ask for. */
  'audit-review': ['A.5.35'],
  'incident-lessons': ['A.5.27', 'A.5.28'],
  /* Privacy. A.5.34 covers privacy and PII protection; A.5.33/A.8.10 are
     the records-protection and information-deletion pair that retention
     labels actually implement. These were entirely self-reported before
     — Checkpoint had no automated privacy signal of any kind. */
  'privacy-srr': ['A.5.34'],
  'retention': ['A.5.33', 'A.8.10'],
  /* 'training' (CHECK_DEFS above) is scored:true with a real result from
     applyTrainingCheckResult() — already used by CHECK_SOC2's CC1.4 — but
     was never mapped here, so it has been computing a genuine signal on
     every scan that no ISO 27001 control ever saw. A.6.3 (security
     awareness training) is exactly what it measures. */
  'training': ['A.6.3'],
  /* Defender depth. EDR sensor coverage is the direct evidence for
     malware protection (A.8.7) and monitoring (A.8.16) that a device
     compliance percentage cannot give; a completed phishing simulation
     is A.6.3 evidence that awareness is tested. */
  'edr-coverage': ['A.8.7', 'A.8.16'],
  'phish-sim': ['A.6.3'],
  /* The AWS check pack (aws/collector/checks.mjs) — ten scored:true
     checks with zero framework mapping until now, each earning its
     control the same way as every check above, mirroring whichever
     Microsoft-side check already covers the equivalent control: root/
     console MFA maps like mfa-priv/mfa-all, GuardDuty like alerts,
     S3 public-access blocking like sharing, EBS/RDS encryption like
     encryption. Two are called out by name in the check functions'
     own comments (cloudTrailCheck: "fails ISO 27001 A.8.15";
     openAdminPortsCheck: "ISO 27001 A.8.20/A.8.21"), so those aren't
     even a judgement call. IAM access-key rotation (aws-key-age) and
     AWS Config's resource-state recording (aws-config) had no existing
     Microsoft-side equivalent to mirror — A.5.17 (authentication
     information) and A.8.9 (configuration management) are their own
     direct title match instead. */
  'aws-root-mfa': ['A.8.2', 'A.8.5'],
  'aws-user-mfa': ['A.5.15', 'A.8.5'],
  'aws-key-age': ['A.5.17'],
  'aws-cloudtrail': ['A.8.15'],
  'aws-config': ['A.8.9'],
  'aws-guardduty': ['A.8.16'],
  'aws-s3-public': ['A.5.14', 'A.8.3'],
  'aws-ebs-encryption': ['A.8.24'],
  'aws-rds-encryption': ['A.8.24'],
  'aws-sg-open': ['A.8.20', 'A.8.21'],
  /* The GitHub pack (github/collector/checks.mjs). The first automated
     evidence for the secure-development block of Annex A. Review-before-
     merge is both an SDLC control (A.8.25) and the change-management
     approval step A.8.32 tests for; required status checks are where
     security testing (A.8.29) becomes a gate rather than a report.
     A.8.26/A.8.27 are deliberately absent — they are about decisions a
     repository setting cannot show (see the collector's header). */
  'gh-branch-review': ['A.8.25', 'A.8.32'],
  'gh-status-checks': ['A.8.25', 'A.8.29'],
  'gh-secret-scanning': ['A.8.28', 'A.5.17'],
  'gh-secret-alerts': ['A.5.17', 'A.8.28'],
  'gh-dependabot': ['A.8.8', 'A.8.28'],
  'gh-code-scanning': ['A.8.28', 'A.8.29'],
  'gh-org-2fa': ['A.8.4', 'A.8.5'],
  'gh-change-sample': ['A.8.32'],
  'sod': ['A.5.3']
};
/* 1.280.0: checks that see only one setting of their control. A pass suggests "In progress" on the
   SoA, never "Implemented", even when no other check speaks to that control. */
window.CHECK_CONTROLS_PARTIAL = { 'app-creation': true, 'admin-consent-flow': true, 'security-contacts': true, 'az-basics': true, 'asr': true };

/* Posture check id -> Essential Eight strategy code(s) it speaks to.
   Used only to build scan-time SUGGESTIONS (see runScan() in app.js) for
   the essential8 child control at the client's current e8TargetLevel —
   never to write an SoA status directly. A practitioner must confirm
   (or dismiss) every suggestion before anything is saved. */
window.CHECK_E8 = {
  /* Ships as part of the encrypted essential8 content pack
     (checkpoint-content/essential8.json, extra.checkE8) — merged in
     here at runtime once a verified activation licenses essential8.
     Empty until then: scan-time E8 suggestions simply find nothing to
     suggest, rather than crashing on a missing lookup. E8.8 (Regular
     backups) was dropped from the source table: it was sourced from
     'backup', a scored:false CHECK_DEFS entry checkResult() always
     returns 'manual' for (see the warning above CHECK_ISO42001) — that
     entry could never have fired. No live Graph signal for backup
     verification exists in Checkpoint's current scope, so E8.8 stays
     self-reported until that changes.

     E8.4 (User application hardening) was absent until 1.163.0, and the
     history below is why the 'asr' check that now feeds it reads
     Defender's per-device secure configuration assessment through
     advanced hunting (GA v1.0) rather than either route rejected here: The
     obvious read is windows10EndpointProtectionConfiguration's
     defenderAttackSurfaceReductionExcludedPaths -- but that is an
     EXCLUSION list, not rule state; an empty list is indistinguishable
     between "every ASR rule is set to Block" and "no ASR rules exist at
     all", so treating it as a pass would be a false positive, not a
     weak signal. The place ASR rule state actually lives,
     deviceManagement/configurationPolicies (Settings Catalog), is
     beta-only on Graph -- disqualified outright by this app's
     GA-v1.0-only rule. Secure Score control profiles would technically
     surface an ASR-related recommendation, but that pattern was
     deliberately abandoned for the alerts and logging checks in favour
     of direct signal; reintroducing it here for one strategy would
     contradict that decision for no good reason. A tenant without
     advanced hunting still has no E8.4 signal.

     Codes may be a strategy ('E8.7': suggests at the target level) or a
     level ('E8.7-ML1': suggests at that level, when it is within the
     target). window.CHECK_E8_PARTIAL (extra.checkE8Partial) lists levels
     a check speaks to only in part: a pass there suggests In progress,
     never Implemented. See CheckpointLib.e8LevelSuggestions(). */
};
window.CHECK_E8_PARTIAL = {
};

/* Posture check id -> IS18 (QGEA) control code(s) it speaks to — the
   same suggest-only contract as CHECK_E8 above, but flat: IS18 controls
   have no per-maturity-level children, so a check maps straight to the
   control code(s) whose SoA status it can suggest. Ships as part of the
   encrypted is18 content pack (checkpoint-content/is18.json,
   extra.checkIs18); empty until a verified activation licenses is18.
   IS18.4.8 (backup-related) was dropped for the same 'backup'/
   scored:false reason as CHECK_E8's E8.8 above. IS18.6.1/IS18.6.2
   (supplier controls) were re-sourced from 'guests' instead of
   'supplier' (also scored:false, also dead) — external guest accounts
   are a reasonable evidentiary proxy for third-party access, the same
   substitution used elsewhere for supplier-adjacent controls. */
window.CHECK_IS18 = {};

/* Posture check id -> RFFR/ISM control identifier(s) it speaks to — the
   same flat, suggest-only contract as CHECK_IS18 above. Ships as part of
   the encrypted rffr content pack (checkpoint-content/rffr.json,
   extra.checkRffr); empty until a verified activation licenses rffr. A
   curated, high-precision subset of the 989 ISM controls (identity,
   hardening, logging, cryptography) where a live Microsoft Graph signal
   genuinely maps to the ISM control text — the rest of the SoA stays
   self-reported, never silently marked from a scan. Backup-related ISM
   controls were dropped from this table: they were sourced from
   'backup', a scored:false CHECK_DEFS entry that checkResult() always
   returns 'manual' for (see the warning above CHECK_ISO42001) — those
   four entries could never have fired. There's no live Graph signal for
   backup verification in Checkpoint's current scope, so those controls
   stay self-reported until that changes. */
window.CHECK_RFFR = {};

/* IMPORTANT constraint on every CHECK_ISO42001/CHECK_ISO27701/CHECK_SOC2/
   CHECK_NISTCSF table below: lib.js's checkResult() returns 'manual'
   UNCONDITIONALLY for any CHECK_DEFS entry with scored:false — before it
   ever looks at a real Graph result. That means 'backup', 'bcp',
   'supplier' and 'policy' (all scored:false) can NEVER produce a
   suggestion, no matter what a tenant's actual environment looks like —
   using one of those four as a table key is silent dead code, not a
   working-but-untested mapping. ('training' is the one exception:
   scored:true, with applyTrainingCheckResult() computing a real result
   from completion data — see its own CHECK_DEFS comment above.) Every
   table below was built keying only on scored:true checks for exactly
   this reason; if you add a new mapping, keying on backup/bcp/supplier/
   policy will pass code review and tests but never fire in production. */

/* Posture check id -> ISO 42001 (Annex A, 2023) control code(s) it
   speaks to — the same flat, suggest-only contract as CHECK_IS18/
   CHECK_RFFR above. Ships as part of the encrypted iso42001 content pack
   (checkpoint-content/iso42001.json, extra.checkIso42001); empty until a
   verified activation licenses iso42001. Deliberately covers only the
   Annex A controls with a genuine technical signal — access to and
   monitoring of the systems/tooling/data an AI system depends on
   (A.4.2–A.4.6), operation monitoring and event logging (A.6.2.6,
   A.6.2.8), incident communication (A.8.4) and third-party oversight
   (A.10.3, fed by 'guests' only — 'supplier' would be the more direct
   fit but is scored:false, see note above). The governance-heavy
   controls (AI policy content, impact assessment write-ups, design
   documentation) have no live Graph signal and stay self-reported by
   design — same honesty bar as CHECK_RFFR's ~48-of-989 curated subset.
   20 checks across the same 10 distinct codes. */
window.CHECK_ISO42001 = {};
/* Codes a check speaks to only in part (extra.checkIso42001Partial): a
   pass suggests In progress, never Implemented. Since 1.164.0 every
   ISO 42001 mapping is partial — Annex A asks for AI resources to be
   documented and AI systems governed, which no Microsoft 365 security
   setting evidences on its own. See CheckpointLib.flatSuggestions(). */
window.CHECK_ISO42001_PARTIAL = {};

/* Posture check id -> ISO 27701:2025 control code(s) it speaks to —
   same flat, suggest-only contract as CHECK_ISO42001 above. Ships as part
   of the encrypted iso27701 content pack (checkpoint-content/
   iso27701.json, extra.checkIso27701); empty until a verified activation
   licenses iso27701. Tables A.1 (controllers) and A.2 (processors) are
   mostly legal and process controls with no live Graph signal; the
   automatable part there is PII transmission (A.1.4.10, A.2.4.4),
   disclosure logging (A.1.5.4, A.1.5.5, A.2.5.4), processor contracts via
   external access (A.1.2.7) and records of processing via labels
   (A.1.2.9). Table A.3's shared security controls take the same checks
   as their ISO 27001 counterparts (A.3.23 Secure authentication from the
   MFA checks, A.3.25 Logging, and so on). Consent records, requests from
   individuals, retention schedules and transfer bases stay self-reported. */
window.CHECK_ISO27701 = {};
window.CHECK_ISO27701_PARTIAL = {}; /* codes a check speaks to only in part; see CheckpointLib.flatSuggestions() */

/* Posture check id -> DISP/IRAP ISM control code(s) (DISP-ISM-nnnn) it
   speaks to. Same flat, suggest-only contract as CHECK_ISO27701 above.
   Ships in the encrypted dispirap content pack (extra.checkDispirap and
   extra.checkDispirapPartial); empty until a verified activation licenses
   dispirap. Only the ISM controls a live Microsoft 365 or GitHub setting
   genuinely speaks to appear here, and almost every link is PARTIAL: a
   pass suggests In progress, never Implemented, because the ISM wording
   asks for more than one setting shows (all users, all devices, how it is
   operated). A scan never rates evidence above Fair (ASD: deployment is not
   effectiveness). ISO 27001 and other frameworks are not a route to these
   controls. Keyed only on scored:true checks, see the note above. */
window.CHECK_DISPIRAP = {};
window.CHECK_DISPIRAP_PARTIAL = {};

/* Posture check id -> SOC 2 Trust Services Criteria control code(s) it
   speaks to — same flat, suggest-only contract as CHECK_ISO42001/
   CHECK_ISO27701 above. Ships as part of the encrypted soc2 content
   pack (checkpoint-content/soc2.json, extra.checkSoc2); empty until a
   verified activation licenses soc2. The Common Criteria's CC6.x
   (logical access) and CC7.x (monitoring, vulnerability & incident
   response) series is exactly the same territory the other frameworks'
   checks already evidence, so this is the largest automatable subset
   of any framework so far — 19 checks across 13 distinct codes,
   cross-checked for consistency against the existing ISO27001-anchored
   "SOC2 CCn.n" cross-references those same ISO27001 controls already
   carry in their own `map` field above. CC9.2 (vendor/business-partner
   risk) is fed by 'guests' rather than the more obvious 'supplier',
   which is scored:false. The COSO-derived governance criteria (CC1.1-
   CC5.x board oversight, risk philosophy, fraud consideration — CC1.4
   is the one exception, fed by 'training'), availability criteria that
   would need 'backup'/'bcp' (both scored:false), and Processing
   Integrity / most Privacy criteria (consent and disclosure records)
   have no live Graph signal and stay self-reported. */
window.CHECK_SOC2 = {};
window.CHECK_SOC2_PARTIAL = {}; /* codes a check speaks to only in part; see CheckpointLib.flatSuggestions() */

/* Posture check id -> NIST CSF 2.0 category code(s) it speaks to —
   same flat, suggest-only contract as the others above. Ships as part
   of the encrypted nistcsf content pack (checkpoint-content/
   nistcsf.json, extra.checkNistCsf); empty until a verified activation
   licenses nistcsf. Targets the 22 category-level control rows, which
   exist in a tenant's Controls list regardless of the nistDepth
   setting (subcategory rows are ADDED alongside them, never replace
   them — see ensureNistSubcategories()/App.setNistDepth in app.js), so
   a suggestion here works the same whether a tenant is at Category or
   Subcategory depth. NIST CSF's categories are broad enough that a
   larger fraction catch a live signal than SOC 2 or ISO 42001's more
   granular controls even after dropping GV.PO/RC.RP (would need
   'policy'/'backup', both scored:false) — 18 checks across 8 of the 22
   categories, including GV.SC (supply-chain risk) fed by 'guests'
   rather than the more obvious 'supplier'. */
window.CHECK_NISTCSF = {};

/* Posture check -> CPS 234 requirement. Ships EMPTY, same as every
   other premium framework's lookup: the real mapping lives only in the
   cps234 content pack and is merged in by mergeLicensedPacks() once a
   verified activation licenses the module. */
window.CHECK_CPS234 = {};
/* Posture check id -> Privacy Act (APP / NDB) code(s). Ships in the
   privacyact content pack (extra.checkPrivacyAct); empty until licensed. */
window.CHECK_PRIVACYACT = {};

/* Recurring ISMS activities the calendar tracks — distinct from the
   Internal Audits and Management Review registers, which already have
   their own dedicated flows. */
window.CALENDAR_CATEGORIES = ['Access control review', 'BCP/DR test', 'Backup restore test', 'Supplier security review', 'Policy review', 'Security awareness training', 'Log and alert review', 'Vulnerability review', 'Threat intelligence review', 'Asset register review', 'Incident response exercise', 'Legal register review', 'ROPA review', 'Privacy impact assessment review', 'Privacy requests review', 'PII retention review', 'Privacy transfers and processors review', 'AI systems register review', 'AI impact assessment review', 'AI policy review', 'AI system monitoring review', 'External surveillance audit', 'Certificate expiry', 'Management review', 'Other'];
window.CALENDAR_FREQUENCIES = ['Annual', 'Biannual', 'Quarterly', 'Monthly', 'One-off'];

/* Vendor data-access classification — a fixed taxonomy so "what data
   does this vendor touch?" is answered by ticking categories, not by
   whatever free text someone remembered to write. Order matters: it's
   the display order in the form, roughly most- to least-sensitive.
   suggestVendorCriticality() in lib.js maps these to a suggested
   criticality; the free-text detail field stays for specifics. */
window.VENDOR_DATA_CATEGORIES = [
  'Health information',
  'Customer PII',
  'Financial / payment data',
  'Credentials & secrets',
  'Production system access',
  'Employee data',
  'Company confidential',
  'Public / non-sensitive only'
];

/* ================= Demo store ================= */
window.DemoStore = (function () {
  var KEY = 'checkpoint-demo-v8'; /* bumped: v7's CPS 234 slice had no third-party control, so a returning visitor would keep a register the Supplier Security Policy cannot link evidence to — the picker lists it under CPS 234, but CPS234.16 would not exist to link. (v7 fixed seeded scans carrying no `detail`; v5 had every premium framework switched off.) */
  var S = null;

  /* A security review pack in the shape lib.js buildSecurityReviewPack() returns. */
  function demoSecurityPack(today, since, score, prev, overdue, above, incidents) {
    return { today: today, since: since, posture: { score: score, prev: prev, failing: null },
      actions: { open: overdue + 5, overdue: overdue, closedSince: 2, overdueList: [], prior: [] },
      incidents: { since: [], count: incidents, open: 0 }, risks: { open: 5, aboveAppetite: above, aboveList: [], added: 1, changed: 2 },
      certification: { readiness: 30, docsAwaiting: 4, nextAudit: '' }, people: { handovers: 0, retired: 0, vendorsAdded: 0, certsExpiring: [] },
      quarterly: { accessReview: '', suppliersDue: 0, objectives: { open: 3, atRisk: 1 }, attestPct: null } };
  }
  function daysFrom(n) { var d = new Date(); d.setDate(d.getDate() + n); return storeToday(d); }

  /* Every seeded scan carries the same `detail` JSON a real scan
     records, because two features read per-check results back out of
     it rather than out of lastResults: the drift card ("Changed since
     the previous scan", renderScanDrift) and the Type II operating-
     effectiveness evidence (scanResultHistory -> operatingEffectiveness).
     Seeded scans used to carry a score and nothing else, so in demo
     mode both of those read an empty history and rendered nothing —
     the demo silently had no drift and no assurance evidence at all.

     The three sets are graded so the demo tells a coherent story
     rather than showing random churn:
       -42 -> -21  broad improvement, matching 41 -> 48
       -21 -> -1   a net slip to 45, and specifically wdac pass -> fail,
                   which is the exact regression the seeded ALT-001
                   alert claims was detected on that date. The two
                   were describing the same event already; now they
                   agree.
     The -1 set also seeds one check going to 'manual' (encryption),
     so the demo exercises the "stopped answering" case — a licence or
     role the scan account lost — and shows it reported apart from the
     real regressions rather than mixed in with them. */
  function demoResults() {
    var now = {
        'mfa-all': 'pass', 'mfa-priv': 'review', 'legacy': 'fail', 'legacy-auth-observed': 'fail', 'priv-role-changes': 'review', 'dormant-accounts': 'fail', 'mfa-registration': 'review', 'ca-device': 'review', 'ca-risk': 'fail', 'ca-sif': 'fail', 'ca-tou': 'review', 'ca-cas': 'review', 'ca-insider': 'pass', 'ca-location': 'review', 'auth-methods': 'review', 'user-consent': 'pass', 'external-collab': 'pass', 'admins': 'review', 'pim': 'fail', 'guests': 'pass', 'riskyusers': 'review', 'access-review': 'fail', 'leaver': 'fail', 'lifecycle-workflows': 'review',
        'device': 'pass', 'compliance-policy': 'pass', 'device-checkin': 'review', 'device-config': 'pass', 'patch': 'review', 'patch-apps': 'review', 'patch-os': 'review', 'asr': 'review', 'device-encryption': 'review', 'device-jailbroken': 'fail',
        'wdac': 'fail', 'macro': 'pass', 'riskyapps': 'review', 'oauth-consent': 'review', 'labels': 'review', 'dlp': 'review', 'encryption': 'manual', 'sharing': 'fail',
        'logging': 'pass', 'alerts': 'review', 'xdr-incidents': 'fail', 'mdi-health': 'pass', 'app-protection': 'review', 'risky-sp': 'pass', 'dlp-policies': 'pass', 'ediscovery': 'manual', 'edr-coverage': 'review', 'phish-sim': 'pass',
        'privacy-srr': 'fail', 'retention': 'review',
        'ai-inventory': 'review',
        'email-spf': 'pass', 'email-dmarc': 'review', 'email-dkim': 'pass', 'app-credentials': 'fail',
        'mail-forwarding': 'pass', 'password-expiry': 'review', 'sspr': 'review', 'break-glass': 'pass'
      };
    /* Each older set is expressed as a DIFF from the one after it.
       Spelling out three near-identical 33-key literals would make a
       later check addition silently inconsistent across them; this way
       a new check lands in all three and only its movement is stated. */
    var at21 = Object.assign({}, now, {
      wdac: 'pass',                    /* the ALT-001 regression */
      'legacy-auth-observed': 'review', /* attempts, all blocked — then one got through */
      'device-encryption': 'pass',      /* encryption slipped as new devices enrolled */
      'device-jailbroken': 'pass',      /* the rooted handset enrolled since */
      'lifecycle-workflows': 'pass',
      encryption: 'review',            /* still readable back then */
      'ca-tou': 'fail',
      retention: 'fail'
    });
    var at42 = Object.assign({}, at21, {
      'mfa-all': 'review', 'guests': 'review', 'device': 'review',
      'compliance-policy': 'fail', 'device-config': 'review',
      'macro': 'review', 'logging': 'review', 'labels': 'fail'
    });
    return { now: now, at21: at21, at42: at42 };
  }

  function seed() {
    var demoRes = demoResults();
    var resultsNow = demoRes.now, resultsAt21 = demoRes.at21, resultsAt42 = demoRes.at42;
    return {
      mode: 'demo',
      client: 'Meridian Health SaaS — demo tenant',
      /* The oldest scan carries a riskSnapshot (residual L/I as of that
         date, slightly worse than today's residuals) so the demo shows
         the Risk Landscape's movement trails and the Risk Register
         Snapshot report's "movement since" section — the same shape
         runScan() records on every real scan. */
      scans: [{ date: daysFrom(-42), score: 41, readiness: 12, source: 'manual', detail: JSON.stringify({ results: resultsAt42, readiness: 12, source: 'manual', ale: { mean: 820000, p90: 1600000, p99: 2700000, es99: 3000000, risks: 5, trials: 10000, basis: 'v2|thr:5000,25000,100000,500000' } }), riskSnapshot: [
        { id: 'R-001', L: 5, I: 4 }, { id: 'R-002', L: 4, I: 5 }, { id: 'R-003', L: 4, I: 3 }, { id: 'R-004', L: 3, I: 4 }, { id: 'R-005', L: 3, I: 4 }
      ] }, { date: daysFrom(-21), score: 48, readiness: 15, source: 'manual', detail: JSON.stringify({ results: resultsAt21, readiness: 15, source: 'manual', ale: { mean: 690000, p90: 1350000, p99: 2300000, es99: 2600000, risks: 5, trials: 10000, basis: 'v2|thr:5000,25000,100000,500000' } }) }, { date: daysFrom(-1), score: 45, readiness: 15, source: 'automated', detail: JSON.stringify({ results: resultsNow, readiness: 15, source: 'automated', ale: { mean: 535000, p90: 1100000, p99: 1900000, es99: 2150000, risks: 5, trials: 10000, basis: 'v2|thr:5000,25000,100000,500000' } }) }],
      alerts: [
        { id: 'ALT-001', checkId: 'wdac', label: 'Application control (WDAC) deployed', prev: 'pass', next: 'fail', note: '0% on 1 related Secure Score control (exact controlName match — verify in portal)', detected: daysFrom(-1), ack: false }
      ],
      lastResults: resultsNow,
      lastNotes: {
        'admins': '6 Global Administrators', 'device': '97% of 214 devices compliant',
        'ai-inventory': '1 of 3 AI app(s) connected to Microsoft 365 not in the AI systems register: ChatGPT.',
        'device-encryption': '97% of 203 device(s) reporting encryption state are encrypted (target ≥100%, review ≥95%) — 6 UNENCRYPTED. 11 further device(s) do not report the field and are excluded rather than counted against you.',
        'device-jailbroken': '1 of 38 mobile device(s) report as JAILBROKEN/ROOTED: MERIDIAN-IPHONE-114 — the compliance state these devices report cannot be trusted, because the controls asserting it can be defeated locally.',
        'dormant-accounts': '17 of 186 enabled account(s) have not signed in for over 90 days (2 never have — break-glass accounts legitimately sit here, so check yours before acting); 4 of them are guests. Oldest: contractor.dpatel@meridianhealth.example (never), breakglass01@meridianhealth.example (never), r.whitfield@meridianhealth.example (2025-11-02), locum.temp3@meridianhealth.example (2025-12-18), audit.guest@partner.example (2026-01-09). Confirm each is deliberate rather than an unfinished offboarding.',
        'mfa-registration': '96% of 186 user(s) are MFA-capable (review floor 95%). 7 user(s) have no usable method registered — they are covered by policy but cannot satisfy it.',
        'legacy-auth-observed': '2 legacy sign-in(s) SUCCEEDED in the last 30 days via IMAP4, Authenticated SMTP — 2 account(s) affected: svc-scanner@meridianhealth.example, j.reyes@meridianhealth.example. These sign-ins bypassed MFA regardless of what policy says.',
        'priv-role-changes': '3 privileged role change(s) in the last 30 days, by k.patel@meridianhealth.example, s.okafor@meridianhealth.example — confirm each was authorised. Most recent: Security Administrator → m.chen@meridianhealth.example (2026-09-04); Global Administrator → k.patel@meridianhealth.example (2026-08-28); Privileged Role Administrator → s.okafor@meridianhealth.example (2026-08-22). Self-service PIM activations are excluded.',
        'ca-device': 'Device compliance is required by at least one Conditional Access policy, but not for all cloud apps',
        'ca-risk': 'No Conditional Access policy enforces sign-in-risk or user-risk based access controls',
        'ca-sif': 'No Conditional Access policy enforces sign-in frequency for privileged directory roles — a stolen or persisted admin session can remain valid indefinitely',
        'ca-tou': 'No Conditional Access policy requires Terms of Use acceptance — confirm acceptable-use acknowledgment is captured another way (e.g. HR onboarding, a signed policy register)',
        'email-spf': 'SPF published and ending in -all or ~all on all 2 domain(s)',
        'email-dmarc': 'DMARC on meridianhealth.example only monitors (p=none), so spoofed mail is still delivered',
        'email-dkim': 'Microsoft 365 DKIM records published on all 2 domain(s). Confirm signing is turned on in the Defender portal',
        'app-credentials': '1 app(s) have no credential valid beyond 30 days: Payroll Export Connector (2026-12-14)',
        'mail-forwarding': '100% on 1 related Secure Score control (best-effort substring match on Secure Score control names — verify in portal)',
        'password-expiry': 'Passwords expire every 90 days on meridianhealth.example. Microsoft and NIST advise against forced periodic changes when MFA is on, as they lead to weaker, predictable passwords. Keep expiry only if a contract or framework you follow requires it.',
        'sspr': '71% of 186 user(s) with self-service password reset turned on have registered reset methods. The rest can only reset through the help desk',
        'break-glass': '2 emergency access account(s) excluded from the MFA policies: bg-admin1@meridianhealth.example, bg-admin2@meridianhealth.example. Confirm each uses a passkey (FIDO2) or certificate, is monitored for sign-ins, and is tested at least every 90 days',
        'ca-cas': 'No Conditional Access policy applies Defender for Cloud Apps session control — confirm cloud service adoption is governed another way (e.g. a supplier-review gate, or Defender for Cloud Apps discovery run separately)',
        'guests': '14 guest users in the directory', 'riskyusers': '2 risky user(s) currently flagged and unresolved',
        'compliance-policy': '3 compliance policies configured', 'device-checkin': '14 of 214 device(s) have not checked in for over 30 days (2 never have) — their compliance state is stale evidence', 'device-config': '11 device configuration profiles deployed (showing first page)', 'riskyapps': '2 app grant(s) with a high-privilege scope (of 31 total grants): Timesheet Sync Pro (unverified publisher), Contoso CRM Connector (verified: Contoso Software Ltd)',
        'oauth-consent': '1 high-privilege OAuth grant(s) consented to directly by an end user, with no admin review (1 other high-privilege grant(s) were admin-consented): Timesheet Sync Pro (unverified publisher)',
        'labels': '3 sensitivity label(s) exist but none are enabled/published',
        'access-review': 'No Entra Access Reviews configured — access rights are not being reviewed at a planned interval',
        'leaver': '9 disabled account(s); 1 STILL HOLD a privileged directory role; 4 still hold a paid licence — confirm each is a deliberate retention rather than an unfinished offboarding',
        'lifecycle-workflows': '1 of 2 workflow(s) enabled — joiner not automated, leaver automated, mover not automated',
        'sharing': 'External sharing is set to "externalUserAndGuestSharing" — anyone with a link can access shared content without signing in',
        'xdr-incidents': '7 active incident(s), 3 high severity; 2 open beyond the 5-day triage window; 1 high-severity unassigned',
        'edr-coverage': '94.2% of known devices have a healthy Defender sensor (81 onboarded, 2 inactive, 3 discovered without a sensor). Unprotected devices only appear when Defender device discovery is enabled.',
        'phish-sim': 'Last completed simulation "Q3 credential harvest" 41 day(s) ago; 6.5% of targeted users compromised',
        'privacy-srr': '3 open request(s); 1 PAST their statutory due date; 1 due within 7 days',
        'retention': '4 of 4 retention label(s) published, none with an end-of-retention action — retained content is never disposed of'
      },
      risks: [
        { id: 'R-001', title: 'Supplier access to production data lacks contractual security clauses', cat: 'Supplier', src: 'Gap analysis', L: 4, I: 4, controls: ['A.5.19'], owner: 'K. Patel', status: 'In treatment', treat: 'Treat', actions: ['ACT-001', 'ACT-002'],
          /* The one demo risk carrying an ASSESSED residual rather than
             the derived estimate: both treatment actions are done, so
             the arithmetic would say L2/I3, but the contractual clauses
             only cover new suppliers — the practitioner's re-assessment
             is deliberately WORSE than the formula, which is the case
             the formula structurally cannot produce. */
          cia: ['C'], lastReviewed: daysFrom(-20), lastReviewedBy: 'K. Patel',
          resL: 3, resI: 4, resBy: 'K. Patel', resDate: daysFrom(-20) },
        { id: 'R-002', title: 'No tested restore path for SharePoint business-critical libraries', cat: 'Data', src: 'Workshop', L: 3, I: 5, controls: ['A.8.13'], owner: 'S. Okafor', status: 'In treatment', treat: 'Treat', actions: ['ACT-003'],
          tgtL: 2, tgtI: 4,
          cia: ['I', 'A'], lastReviewed: daysFrom(-60), lastReviewedBy: 'S. Okafor',
          /* One risk on real tenant figures rather than the generic
             band, so the demo shows both states of the Assumptions
             column and the editor has something to open. Shaped like a
             genuine estimate: a restore failure on clinical records is
             costlier and rarer than the band for L3/I5 assumes. */
          finOverride: { lossMin: 150000, lossLikely: 400000, lossMax: 1500000, freqMin: 0.02, freqLikely: 0.1, freqMax: 0.2 } },
        { id: 'R-003', title: 'Staff unable to recognise credential-phishing attempts', cat: 'People', src: 'Gap analysis', L: 4, I: 3, controls: ['A.6.3'], owner: 'M. Chen', status: 'Monitored', treat: 'Treat', actions: ['ACT-004'],
          tgtL: 2, tgtI: 3,
          /* Past the 90-day default cadence, so the register and
             dashboard have a genuine overdue-for-review row to show. */
          cia: ['C'], lastReviewed: daysFrom(-140), lastReviewedBy: 'M. Chen' },
        { id: 'R-004', title: 'Shadow cloud services holding client data outside the tenant', cat: 'Data', src: 'Workshop', L: 3, I: 4, controls: ['A.5.23', 'A.5.9'], owner: 'K. Patel', status: 'Open', treat: 'Treat', actions: ['ACT-005'],
          tgtL: 2, tgtI: 2,
          /* Deliberately no lastReviewed — the "never reviewed" state
             an auditor asks about first. */
          cia: ['C', 'I'] },
        { id: 'R-005', title: 'Cryptographic key handling undocumented for client-facing APIs', cat: 'Ops', src: 'Gap analysis', L: 2, I: 4, controls: ['A.8.24'], owner: 'S. Okafor', status: 'Open', treat: 'Treat', actions: ['ACT-006'],
          cia: ['C', 'I'], lastReviewed: daysFrom(-5), lastReviewedBy: 'S. Okafor' }
      ],
      /* Opportunities (ISO 31000 positive effects, ISO 27001 6.1.1) —
         L is likelihood, I the benefit if realised. */
      opportunities: [
        { id: 'O-001', type: 'Opportunity', title: 'ISO 27001 certification opens hospital tenders that currently exclude us', cat: 'Market', src: 'Management review', L: 4, I: 5, controls: [], owner: 'M. Chen', status: 'Pursuing', treat: 'Pursue', actions: [],
          consequence: 'Eligibility for two state health procurement panels (est. $1.2m pipeline).', lastReviewed: daysFrom(-20), lastReviewedBy: 'M. Chen' },
        { id: 'O-002', type: 'Opportunity', title: 'Consolidating on Microsoft 365 Business Premium retires three point security tools', cat: 'Technology', src: 'Gap analysis', L: 3, I: 3, controls: ['A.8.7', 'A.8.16'], owner: 'K. Patel', status: 'Open', treat: 'Pursue', actions: [],
          consequence: 'Lower licensing cost and one console for endpoint, email and identity protection.', lastReviewed: daysFrom(-45), lastReviewedBy: 'K. Patel' }
      ],
      actions: [
        { id: 'ACT-001', title: 'Issue updated security schedule to top-10 suppliers', risk: 'R-001', control: 'A.5.19', pr: 'High', owner: 'K. Patel', due: daysFrom(-6), status: 'In progress', src: 'Gap analysis', evidenceUrl: '', type: 'Action' },
        { id: 'ACT-002', title: 'Add supplier security clauses to procurement template', risk: 'R-001', control: 'A.5.19', pr: 'Medium', owner: 'Legal', due: daysFrom(14), status: 'Open', src: 'Gap analysis', evidenceUrl: '', type: 'Action' },
        { id: 'ACT-003', title: 'Quarterly restore test — SharePoint critical libraries', risk: 'R-002', control: 'A.8.13', pr: 'High', owner: 'S. Okafor', due: daysFrom(7), status: 'Open', src: 'Workshop', evidenceUrl: '', type: 'Action' },
        { id: 'ACT-004', title: 'Roll out phishing simulation & awareness programme', risk: 'R-003', control: 'A.6.3', pr: 'Medium', owner: 'M. Chen', due: daysFrom(-40), status: 'In progress', src: 'Gap analysis', evidenceUrl: '', type: 'Action' },
        { id: 'ACT-005', title: 'Discover & sanction cloud apps via Defender for Cloud Apps', risk: 'R-004', control: 'A.5.23', pr: 'High', owner: 'K. Patel', due: daysFrom(21), status: 'Open', src: 'Workshop', evidenceUrl: '', type: 'Action' },
        { id: 'ACT-006', title: 'Document key management procedure for API certificates', risk: 'R-005', control: 'A.8.24', pr: 'Low', owner: 'S. Okafor', due: daysFrom(30), status: 'Open', src: 'Gap analysis', evidenceUrl: '', type: 'Action' },
        { id: 'ACT-007', title: 'Surveillance audit finding: asset inventory missing 12 cloud-only devices', risk: '', control: 'A.5.9', pr: 'High', owner: 'K. Patel', due: daysFrom(10), status: 'Open', src: 'External audit', evidenceUrl: '', type: 'Non-conformity (Minor)' },
        { id: 'ACT-011', title: 'Add a send-delay + recipient-domain warning for external mail (INC-0003 corrective action)', risk: '', control: 'A.5.14', pr: 'High', owner: 'S. Okafor', due: daysFrom(14), status: 'Open', src: 'Incident', evidenceUrl: '', type: 'Action' }
      ],
      /* Illustrative progress history for the two demo actions already
         sitting at 'In progress', so a prospect exploring the demo sees
         the feature actually working, not an empty state. */
      /* Linked tickets, so the demo shows an action whose ticket is
         finished (ACT-003, Jira) and one still being worked (ACT-004,
         Planner). */
      /* Requests from the certification auditor, logged and answered by
         the practitioner; the auditor reads them in the Auditor guide. */
      auditRequests: [
        { id: 'AR-001', title: 'Access review records for the last two quarters', request: 'Please provide the access review records for privileged accounts for the last two quarters.', requestedBy: 'J. Moreau (auditor)', requested: daysFrom(-6), due: daysFrom(-1), owner: 'K. Patel', status: 'Answered', response: 'Q2 and Q3 privileged access reviews, signed off by the ISMS owner.', evidenceUrl: '', answered: daysFrom(-2) },
        { id: 'AR-002', title: 'Supplier review for the hosting provider', request: 'Show the most recent supplier security review for Northwind Cloud Hosting.', requestedBy: 'J. Moreau (auditor)', requested: daysFrom(-3), due: daysFrom(2), owner: 'S. Okafor', status: 'Open', response: '', evidenceUrl: '', answered: '' },
        { id: 'AR-003', title: 'Backup restore test evidence', request: 'Evidence of the last backup restore test and its result.', requestedBy: 'J. Moreau (auditor)', requested: daysFrom(-8), due: daysFrom(-3), owner: 'K. Patel', status: 'Open', response: '', evidenceUrl: '', answered: '' }
      ],
      ticketLinks: [
        { id: 'TL-1', action: 'ACT-003', system: 'Jira', key: 'SEC-41', url: 'https://meridianhealth.atlassian.net/browse/SEC-41', status: 'Done', updated: daysFrom(-1) },
        { id: 'TL-2', action: 'ACT-004', system: 'Planner', key: 'Phishing programme', url: 'https://tasks.office.com/meridianhealth.example/Home/Task/demo', status: '50%', updated: daysFrom(-3) }
      ],
      actionUpdates: [
        { id: 'UPD-0001', action: 'ACT-001', date: daysFrom(-18), note: 'Drafted the updated security schedule and sent to Legal for review before it goes to suppliers.', evidenceUrl: '', status: 'In progress', author: 'K. Patel' },
        { id: 'UPD-0002', action: 'ACT-001', date: daysFrom(-4), note: 'Legal review complete, minor wording changes only. Sent to the first 4 of 10 suppliers this week; remainder scheduled next week.', evidenceUrl: '', status: 'In progress', author: 'K. Patel' },
        { id: 'UPD-0003', action: 'ACT-004', date: daysFrom(-25), note: 'Selected Attack Simulation Training in Defender for the phishing programme. First campaign scheduled.', evidenceUrl: '', status: 'In progress', author: 'M. Chen' },
        { id: 'UPD-0004', action: 'ACT-004', date: daysFrom(-8), note: 'First simulation sent to all staff — 22% click rate. Awareness module assigned to everyone who clicked; second simulation planned in 6 weeks to measure improvement.', evidenceUrl: '', status: 'In progress', author: 'M. Chen' }
      ],
      controls: (function () {
        var owners = ['M. Chen', 'K. Patel', 'S. Okafor'];
        var i27001 = 0; /* index within iso27001 only, so the demo status pattern is stable regardless of other frameworks' control counts */
        var otherIdx = {}; /* the same, per other framework */
        var DEMO_IN_PROGRESS = ['soc2', 'essential8', 'iso42001', 'iso27701', 'nistcsf', 'dispirap'];
        var scanTargets = {};
        Object.keys(window.DEMO_CHECK_SEEDS || {}).forEach(function (fw) {
          scanTargets[fw] = Object.keys(window.DEMO_CHECK_SEEDS[fw]).reduce(function (acc, k) { return acc.concat(window.DEMO_CHECK_SEEDS[fw][k]); }, []);
        });
        /* iso27001's real seed rows (allControlSeeds() only ever returns
           these now — the 6 premium frameworks' window.FRAMEWORKS
           entries are empty stubs, per the content-pack split) PLUS the
           small illustrative slice from window.DEMO_FRAMEWORK_SEEDS for
           every premium framework, flattened to the exact same row
           shape — demo mode is the one place both are meant to coexist,
           so a prospect can explore every framework's structure without
           this file shipping the full paid registries. */
        var demoSeeds = allControlSeeds().concat(
          Object.keys(window.DEMO_FRAMEWORK_SEEDS || {}).reduce(function (acc, fw) {
            return acc.concat(window.DEMO_FRAMEWORK_SEEDS[fw]);
          }, [])
        );
        return demoSeeds.map(function (c) {
          if (c.fw === 'iso27001') {
            var i = i27001++;
            if (c.code === 'A.8.28') {
              /* SaaS company demo narrative: no in-house development */
              return { id: c.code, fw: c.fw, t: c.t, app: false, st: 'Not applicable', own: '—', map: c.map,
                just: 'No in-house development; SaaS product engineering handled under supplier controls A.5.19–A.5.23.', verified: '', evidenceUrl: '', verifiedBy: '' };
            }
            var st = i % 5 === 0 ? 'Implemented' : i % 5 === 3 ? 'Not started' : 'In progress';
            /* a mix of recently-verified and stale (>90 day) controls, to demonstrate re-attestation aging */
            var verified = st === 'Implemented' ? daysFrom(i % 3 === 0 ? [-120, -100, -150][i % 9 / 3 | 0] : [-30, -8, -50, -75, -21][i % 5 === 0 ? (i / 5 | 0) % 5 : 0]) : '';
            var evidenceUrl = st === 'Implemented' && i % 4 === 0 ? 'https://meridianhealthsaas.sharepoint.com/sites/compliance/Evidence/' + c.code + '.pdf' : '';
            var verifiedBy = st === 'Implemented' ? owners[i % owners.length] : '';
            return { id: c.code, fw: c.fw, t: c.t, app: true, st: st, own: owners[i % owners.length], map: c.map, just: '', verified: verified, evidenceUrl: evidenceUrl, verifiedBy: verifiedBy };
          }
          /* The frameworks the website shows screenshots of are part-way
             through too, so their SoA tabs show the same kind of picture
             as ISO 27001's rather than a page of "Not started". The rest
             stay untouched, so the dashboard still has frameworks "not
             started" behind its toggle. Controls a demo scan check
             targets stay at Not started: the scan only proposes a
             status that differs from the current one, so they are what
             keeps the scan's suggestions visible for that framework. */
          if (DEMO_IN_PROGRESS.indexOf(c.fw) === -1) {
            return { id: c.code, fw: c.fw, t: c.t, app: c.app, st: 'Not started', own: '', map: c.map, just: '', verified: '', evidenceUrl: '', verifiedBy: '' };
          }
          var j = (otherIdx[c.fw] = (otherIdx[c.fw] || 0) + 1) - 1;
          var targeted = scanTargets[c.fw] && scanTargets[c.fw].indexOf(c.code) > -1;
          var ost = targeted ? 'Not started' : j % 3 === 0 ? 'Implemented' : j % 3 === 1 ? 'In progress' : 'Not started';
          return { id: c.code, fw: c.fw, t: c.t, app: c.app, st: ost, own: ost === 'Not started' ? '' : owners[j % owners.length], map: c.map, just: '',
            verified: ost === 'Implemented' ? daysFrom(-20 - (j % 4) * 10) : '',
            evidenceUrl: ost === 'Implemented' && j % 2 === 0 ? 'https://meridianhealthsaas.sharepoint.com/sites/compliance/Evidence/' + c.code + '.pdf' : '',
            verifiedBy: ost === 'Implemented' ? owners[j % owners.length] : '' };
        });
      })(),
      /* Same demo-status pattern as controls above — a mix so the
         summary tiles show something real rather than all-green or
         all-empty — but its own index, not shared with i27001 above:
         Clause 5.1 landing on the same modulus phase as an unrelated
         Annex A control is a coincidence worth not depending on. */
      clauses: (window.CLAUSE_DEFS || []).map(function (c, i) {
        var owners = ['M. Chen', 'K. Patel', 'S. Okafor'];
        var st = i % 5 === 0 ? 'Not started' : i % 4 === 0 ? 'In progress' : 'Implemented';
        var verified = st === 'Implemented' ? daysFrom(i % 3 === 0 ? -100 : -20) : '';
        var evidenceUrl = st === 'Implemented' && i % 3 === 0 ? 'https://meridianhealthsaas.sharepoint.com/sites/compliance/Evidence/Clause-' + c.code + '.pdf' : '';
        var verifiedBy = st === 'Implemented' ? owners[i % owners.length] : '';
        /* An Implemented demo clause has its requirement checklist
           confirmed too, so the example tenant shows what a finished
           clause looks like rather than a flag on every row. */
        var reqs = {};
        if (st === 'Implemented' && window.CheckpointLib && window.CheckpointLib.clauseRequirementsFor) {
          window.CheckpointLib.clauseRequirementsFor(c.fw, c.code).forEach(function (r) {
            reqs[r.id] = { by: verifiedBy, date: verified, note: 'Example evidence in Evidence \u203a ' + (c.fw === 'iso42001' ? 'ISO 42001' : 'ISO 27001') + ' \u203a Clause ' + c.code };
          });
        }
        return { id: c.code, fw: c.fw, t: c.t, st: st, own: st === 'Not started' ? '' : owners[i % owners.length], verified: verified, evidenceUrl: evidenceUrl, verifiedBy: verifiedBy, reqs: reqs };
      }),
      /* Every framework is switched ON in demo mode. The demo exists to
         show how each module works, and the control sets behind them are
         already the deliberately-partial DEMO_FRAMEWORK_SEEDS slices
         above — never the paid registry, which reaches a browser only as
         an encrypted pack decrypted with a key that arrives inside a
         signed activation. So there is nothing to withhold here: leaving
         these off hid the app's whole breadth from every prospect while
         protecting content this file does not contain.
         'ai' stays off — it is a purchasable assistant add-on rather
         than a framework, so switching it on would light up assistant
         features instead of demonstrating a control register. */
      entitlements: { iso27001: true, soc2: true, essential8: true, is18: true, iso42001: true, iso27701: true, dispirap: true, nistcsf: true, rffr: true, cps234: true, privacyact: true, asdessentials: true, outsideview: true, ai: false },
      /* A monthly security review already running: two meetings held,
         so the card shows its trend and the next agenda. */
      settings: Object.assign({}, window.DEFAULT_SETTINGS, {
        essentialsRatings: JSON.stringify(demoEssentialsRatings()),
        soc2Commitments: 'Patient portal available 99.9% of each month outside published maintenance windows; customer data encrypted in transit and at rest; security incidents affecting customer data notified within 72 hours of confirmation.',
        soc2Cuecs: JSON.stringify(window.CheckpointLib ? window.CheckpointLib.SOC2_CUEC_STARTERS.slice(0, 4) : []),
        threatIntelTriage: JSON.stringify({ 'CVE-2023-27997': { status: 'na', note: 'No Fortinet devices in the estate; edge firewall is Palo Alto. Confirmed with K. Patel.', by: 'Sam Okafor', date: storeToday(new Date(Date.now() - 6 * 86400000)) } }),
        /* Scope & context questionnaire, answered (1.215.0). Without
           these the demo said "week 7, 42% built" on the Dashboard while
           every screen's Next step bar still asked for the very first
           step. A demo mid-way through the build has answered it. */
        orgLegalName: 'Meridian Health SaaS Pty Ltd',
        orgBusinessUnits: 'Product and engineering, customer support, and the leadership team.',
        orgLocations: 'Head office in Brisbane, Queensland. Staff also work from home.',
        orgServices: 'The Meridian patient portal and clinic booking platform, provided as software as a service to Australian clinics.',
        orgPeople: '48 people: employees and two contractors who work on the patient portal.',
        orgTechnology: 'Microsoft 365, Microsoft Azure (Australia East), GitHub, and company laptops managed with Intune.',
        orgInterestedParties: 'Clinics that use the platform, their patients, the Australian Digital Health Agency, our employees, investors, and our hosting and payment suppliers.',
        orgRegulatory: 'Privacy Act 1988 (Cth), including the Notifiable Data Breaches scheme; My Health Records Act 2012; clinic contracts that require ISO 27001.',
        orgExclusions: 'Corporate finance systems run by an outsourced bookkeeper, which hold no patient or clinic data.',
        orgExternalIssues: 'Health data is a frequent target for ransomware; clinics increasingly ask suppliers for ISO 27001 before they sign.',
        orgInternalIssues: 'Fast growth in the engineering team; security tasks have relied on a few people.',
        orgPartyRequirements: 'Clinics require certification, breach notice within 72 hours and data kept in Australia. Patients expect their health information to stay private.',
        orgClimate: 'Climate change is not a relevant issue for this ISMS. The platform runs in Azure with zone redundancy, and staff can work from home if the office is unavailable.',
        orgInterfaces: 'Microsoft Azure and Microsoft 365 (hosting and productivity), Stripe (payments) and the outsourced bookkeeper sit outside the scope; the contracts with each are in the Supplier register.',
        orgRiskFinancial: 'Negligible under $5,000; Minor $5,000 to $25,000; Moderate $25,000 to $100,000; Major $100,000 to $500,000; Severe over $500,000.',
        /* The same thresholds as the risk method above, so the demo's
           Financial risk analysis matches its documented criteria. */
        finScale: JSON.stringify({ thresholds: [5000, 25000, 100000, 500000] }),
        orgScopeStatement: 'The information security management system covering the development, operation and support of the Meridian patient portal and clinic booking platform, from the head office in Brisbane.',
        trustCenterContactEmail: 'security@meridianhealth.example',
        trustCenterTagline: 'We protect patient and clinic data with an ISO 27001 information security programme, run and checked every day.',
        trustCenterDataLocation: 'Australia (Microsoft Azure Australia East)',
        trustCenterPublicUrl: 'https://meridianhealth.example/trust/',
        trustCenterShowSubProcessors: 'true',
        trustCenterDocuments: JSON.stringify([{ name: 'Information Security Policy (summary)', access: 'request', url: '' }, { name: 'Penetration test summary 2026', access: 'request', url: '' }, { name: 'Data processing agreement template', access: 'request', url: '' }]),
        trainingProfile: JSON.stringify({ reportTo: 'security@meridianhealth.example or the IT service desk on ext. 4400', privacyTo: 'privacy@meridianhealth.example', aiTools: 'Microsoft 365 Copilot (work account)' }),
        securityReviewSetup: JSON.stringify({ chair: 'Mei Chen', owner: 'Sam Okafor', ownerEmail: 's.okafor@meridianhealth.example', facilitator: 'Compliance365', emails: 'm.chen@meridianhealth.example, s.okafor@meridianhealth.example, k.patel@meridianhealth.example', week: 2, weekday: 2, time: '10:00', teamsLink: '', autoSend: 'false', startDate: daysFrom(-70) }),
        securityReviews: JSON.stringify([
          { id: 'SR-001', n: 1, kind: 'kickoff', date: daysFrom(-63), time: '10:00', status: 'Held', preparedAt: daysFrom(-66), present: 'Mei Chen, Sam Okafor, Kim Patel', notes: 'Agreed terms of reference and roles. Baseline recorded.', actions: ['ACT-003'], pack: demoSecurityPack(daysFrom(-63), daysFrom(-94), 41, null, 6, 4, 2) },
          { id: 'SR-002', n: 2, kind: 'monthly', date: daysFrom(-35), time: '10:00', status: 'Held', preparedAt: daysFrom(-38), present: 'Mei Chen, Sam Okafor', notes: 'Phishing incident reviewed; MFA gaps prioritised.', outcome: 'Phishing incident closed; MFA gaps prioritised', actions: ['ACT-001', 'ACT-003'], pack: demoSecurityPack(daysFrom(-35), daysFrom(-63), 48, 41, 4, 3, 1) }
        ])
      }),
      proposed: [],
      /* One list per framework whose SoA statuses runScan() can suggest.
         All of them are seeded, not just the first three that shipped:
         renderSoa() reads S.<fw>Proposed for the active framework tab
         and App.confirm<Fw>Suggestion()/dismiss<Fw>Suggestion() call
         .find()/.filter() straight on it, so a framework missing from
         here is one undefined dereference away from a thrown handler
         the moment the shapes of those two call sites change. */
      e8Proposed: [],
      is18Proposed: [],
      rffrProposed: [],
      iso42001Proposed: [],
      iso27701Proposed: [],
      dispirapProposed: [],
      soc2Proposed: [],
      nistcsfProposed: [],
      iso27001Proposed: [],
      handledTpl: [],
      aiCandidates: [],
      audits: [
        { id: 'AUD-001', fw: 'iso27001', scope: 'Access control & supplier management (Annex A.5, A.8)', auditor: 'S. Okafor (internal)', planned: daysFrom(-35), completed: daysFrom(-33), status: 'Completed', summary: 'One minor non-conformity raised (asset inventory gaps in cloud-only devices). Programme otherwise operating effectively.', findingRefs: ['ACT-007'] },
        { id: 'AUD-002', fw: 'iso42001', scope: 'AI system risk management process', auditor: 'External — Vantage Assurance', planned: daysFrom(25), completed: '', status: 'Planned', summary: '', findingRefs: [] }
      ],
      /* Four incidents chosen to show what the register is actually for:
         one Defender-detected technical incident (logged here too, not
         a duplicate console), one purely physical/human incident
         Defender could never see, one privacy breach mid-assessment
         within its 30-day window, and one whose assessment window has
         already passed — so the overdue flag has something real to
         show rather than only ever rendering "0 overdue" in a demo. */
      incidents: [
        { id: 'INC-0001', riskRefs: ['R-003'], title: 'Phishing email led to one compromised mailbox', category: 'Security', severity: 'High', detected: daysFrom(-58), occurred: daysFrom(-58), reportedBy: 'Automated — Microsoft Defender', discoveredVia: 'Defender alert', description: 'Defender flagged anomalous mailbox rule creation and impossible-travel sign-in on a finance team account within minutes of a phishing click.', affectedSystems: 'One user mailbox (Microsoft 365); no evidence of lateral movement', status: 'Closed', containmentActions: 'Password reset, all sessions revoked, malicious inbox rule removed, conditional access re-verified within 40 minutes of the alert.', rootCause: 'User clicked a credential-harvesting link in a well-crafted invoice-themed email; MFA was satisfied via a real-time relay (adversary-in-the-middle).', lessonsLearned: 'Phishing-resistant MFA (passkeys) rolled out to the finance team; this scenario is now covered explicitly in the Security Awareness course.', actionRefs: [], evidenceUrl: '', isPrivacyBreach: false, assessmentDueDate: '', assessmentNote: '', assessmentComplete: false, notifiedRegulator: false, notifiedRegulatorDate: '', notifiedIndividuals: false, notifiedIndividualsDate: '', closedDate: daysFrom(-55) },
        { id: 'INC-0002', title: 'Laptop left on a train', category: 'Physical', severity: 'Medium', detected: daysFrom(-21), occurred: daysFrom(-21), reportedBy: 'K. Patel', discoveredVia: 'Staff report', description: 'An employee reported their work laptop left on a train during the evening commute. Reported within the hour.', affectedSystems: 'One managed laptop, BitLocker-encrypted', status: 'Closed', containmentActions: 'Device remotely wiped via Intune within 25 minutes of the report; encryption confirmed active at time of loss.', rootCause: 'Momentary lapse — device left on a seat while exiting.', lessonsLearned: 'Confirmed as a non-notifiable event given full-disk encryption; added as a worked example in Security Awareness (\"lost or stolen device\" section).', actionRefs: [], evidenceUrl: '', isPrivacyBreach: true, assessmentDueDate: daysFrom(-11), assessmentNote: 'Assessed: encryption was active and unbroken, so no unauthorised access occurred. Not an eligible data breach under the Privacy Act — no notification required. Assessment completed within the 30-day window.', assessmentComplete: true, notifiedRegulator: false, notifiedRegulatorDate: '', notifiedIndividuals: false, notifiedIndividualsDate: '', closedDate: daysFrom(-18) },
        { id: 'INC-0003', title: 'Customer list emailed to the wrong external recipient', category: 'Privacy', severity: 'High', detected: daysFrom(-9), occurred: daysFrom(-9), reportedBy: 'S. Okafor', discoveredVia: 'Staff report', description: 'A spreadsheet of customer names, emails and account tiers was sent to an incorrect external address due to Outlook autocomplete.', affectedSystems: 'Customer contact data — approximately 340 records', status: 'Investigating', containmentActions: 'Requested recall and deletion confirmation from the recipient; recipient has confirmed deletion in writing.', rootCause: 'Autocomplete selected a similarly-named external contact; no verification step before sending.', lessonsLearned: '', actionRefs: ['ACT-011'], evidenceUrl: '', isPrivacyBreach: true, assessmentDueDate: daysFrom(21), assessmentNote: 'Assessment in progress — evaluating likelihood of serious harm given the recipient\'s written deletion confirmation.', assessmentComplete: false, notifiedRegulator: false, notifiedRegulatorDate: '', notifiedIndividuals: false, notifiedIndividualsDate: '', closedDate: '' },
        { id: 'INC-0004', riskRefs: ['R-001'], title: 'Supplier notified us of their own data breach', category: 'Third party', severity: 'Medium', detected: daysFrom(-42), occurred: daysFrom(-50), reportedBy: 'M. Chen', discoveredVia: 'Supplier notification', description: 'Northwind Cloud Hosting notified us of unauthorised access to a staging environment that held a de-identified export of production data.', affectedSystems: 'De-identified data export held by a supplier (Northwind Cloud Hosting — see Supplier risk)', status: 'Open', containmentActions: 'Requested the supplier\'s incident report and evidence of de-identification; pending their response.', rootCause: '', lessonsLearned: '', actionRefs: [], evidenceUrl: '', isPrivacyBreach: true, assessmentDueDate: daysFrom(-12), assessmentNote: '', assessmentComplete: false, notifiedRegulator: false, notifiedRegulatorDate: '', notifiedIndividuals: false, notifiedIndividualsDate: '', closedDate: '' }
      ],
      reviews: [
        { id: 'MR-001', date: daysFrom(-30), attendees: 'M. Chen (CEO), K. Patel (Head of Eng), S. Okafor (ISMS Manager)', inputs: 'Posture score 48/100 (up from 41). 5 open risks, 2 High/Critical residual. 7 open actions, some overdue. 1 open non-conformity from AUD-001. ISO 27001 readiness 34%.', decisions: 'Approved additional contractor time for supplier security remediation (R-001). Agreed to bring forward the ISO 42001 internal audit to Q3. No change to risk appetite.', nextDue: daysFrom(60) }
      ],
      /* Asset register: a mix of synced and manual rows, including the
         information assets no system can discover, one unowned asset and
         one device that has dropped out of Intune — so the demo shows
         every state the register can be in. */
      assets: [
        { id: 'AST-001', name: 'Customer health records (production database)', type: 'Information', owner: 'K. Patel', classification: 'Restricted', criticality: 'High', location: 'Northwind Cloud Hosting (VEN-001)', source: 'Manual', sourceId: '', status: 'Active', lastSynced: '', lastReviewed: daysFrom(-60), notes: 'Contains health information — APP 11 and state health records law apply.' },
        { id: 'AST-002', name: 'Product source code', type: 'Information', owner: 'K. Patel', classification: 'Confidential', criticality: 'High', location: 'GitHub organisation', source: 'Manual', sourceId: '', status: 'Active', lastSynced: '', lastReviewed: daysFrom(-60), notes: '' },
        { id: 'AST-003', name: 'Employee and payroll records', type: 'Information', owner: '', classification: 'Confidential', criticality: 'Medium', location: 'HR system', source: 'Manual', sourceId: '', status: 'Active', lastSynced: '', lastReviewed: '', notes: '' },
        { id: 'AST-004', name: 'Finance', type: 'Information location', owner: 'M. Chen', classification: 'Confidential', criticality: 'Medium', location: 'SharePoint site', source: 'SharePoint', sourceId: 'site-finance', status: 'Active', lastSynced: daysFrom(-2), lastReviewed: daysFrom(-100), notes: '' },
        { id: 'AST-005', name: 'Salesforce', type: 'Application', owner: 'M. Chen', classification: '', criticality: 'High', location: 'Entra enterprise application', source: 'Entra', sourceId: 'sp-salesforce', status: 'Active', lastSynced: daysFrom(-2), lastReviewed: '', notes: '' },
        { id: 'AST-006', name: 'MER-LT-0142', type: 'Device', owner: 'k.patel@meridianhealth.example', classification: '', criticality: '', location: 'Windows 11 · compliant', source: 'Intune', sourceId: 'dev-0142', status: 'Active', lastSynced: daysFrom(-2), lastReviewed: '', notes: '' },
        { id: 'AST-007', name: 'MER-LT-0098', type: 'Device', owner: 's.okafor@meridianhealth.example', classification: '', criticality: '', location: 'macOS 14 · compliant', source: 'Intune', sourceId: 'dev-0098', status: 'Not found in last sync', lastSynced: daysFrom(-30), lastReviewed: '', notes: '' },
        { id: 'AST-008', name: 'Northwind Cloud Hosting', type: 'Cloud service', owner: 'K. Patel', classification: '', criticality: 'Critical', location: 'Supplier register (VEN-001)', source: 'Vendor', sourceId: 'VEN-001', status: 'Active', lastSynced: daysFrom(-2), lastReviewed: '', notes: '' },
        { id: 'AST-009', name: 'Marketing asset library', type: 'Information location', owner: 'Riley Morgan', classification: 'Internal', criticality: 'Low', location: 'SharePoint site', source: 'Manual', sourceId: '', status: 'Active', lastSynced: '', lastReviewed: daysFrom(-400), notes: '' },
        { id: 'AST-010', name: 'MER-LT-0031', type: 'Device', owner: 'm.chen@meridianhealth.example', classification: '', criticality: '', location: 'Windows 10 · end of life', source: 'Intune', sourceId: 'dev-0031', status: 'Retired', lastSynced: daysFrom(-90), lastReviewed: daysFrom(-85), notes: '', retirement: { date: daysFrom(-85), reason: 'Replaced', method: 'Wiped (certificate or report)', evidenceUrl: 'https://meridianhealth.sharepoint.com/sites/isms/Evidence/MER-LT-0031-wipe.pdf', by: 'S. Okafor', note: 'Collected by the recycler; wipe certificate on file.' } }
      ],
      ropa: [
        { id: 'PA-001', title: 'Patient support tickets', role: 'Controller', purpose: 'Answer patient questions about appointments, billing and the portal, and triage urgent clinical concerns to a nurse.', lawfulBasis: 'Required or authorised by law',
          individuals: 'Patients and their carers', dataCategories: 'Name, contact details, Medicare number, symptoms and other health information written into the ticket', sensitive: true, sources: 'Directly from patients via the portal and email',
          recipients: ['VEN-001'], recipientNotes: 'Treating clinicians on request', transfers: 'United States (support platform hosting)', transferBasis: 'Supplier contract binds the provider to handle the information consistently with the APPs; data processing agreement in place.',
          retention: '7 years after last contact (health records), then deleted by the platform\'s retention policy', systems: ['AST-001'], owner: 'S. Okafor', lastReviewed: daysFrom(-30), consent: null,
          pia: { assessedBy: 'S. Okafor', assessedOn: daysFrom(-30), nextDue: daysFrom(335), entries: [
            { area: 'security', risk: 'Health information in tickets seen by support staff who do not need it', L: 3, I: 4, mitigation: 'Role-based queues; clinical tickets visible to nurses only', rL: 2, rI: 3 },
            { area: 'transfer', risk: 'Information held in the United States is accessed under foreign law', L: 2, I: 4, mitigation: 'Contractual APP obligations; encryption at rest', rL: 2, rI: 3 }
          ], decision: 'Proceed with conditions', decisionBy: 'S. Okafor, Privacy Officer', notes: 'Condition: review access to clinical queues each quarter.' }, notes: '' },
        { id: 'PA-002', title: 'Staff payroll and HR records', role: 'Controller', purpose: 'Pay staff, meet tax and superannuation obligations, and manage employment.', lawfulBasis: 'Legal obligation',
          individuals: 'Employees and contractors', dataCategories: 'Name, address, bank details, tax file number, salary, leave, performance notes', sensitive: false, sources: 'From staff at onboarding and from managers',
          recipients: [], recipientNotes: 'ATO, superannuation funds', transfers: '', transferBasis: '', retention: '7 years after employment ends (Fair Work and tax record keeping)', systems: ['AST-003'], owner: 'K. Patel', lastReviewed: daysFrom(-200), consent: null, pia: null, notes: '' },
        { id: 'PA-003', title: 'Newsletter and marketing emails', role: 'Controller', purpose: 'Send product news and health tips to people who signed up.', lawfulBasis: 'Consent',
          individuals: 'Subscribers', dataCategories: 'Name, email address, email engagement', sensitive: false, sources: 'Website sign-up form', recipients: [], recipientNotes: '', transfers: 'United States (email platform)', transferBasis: '',
          retention: 'Until unsubscribe, then suppressed for 2 years', systems: [], owner: 'M. Chen', lastReviewed: daysFrom(-60), consent: { how: 'Unticked box on the sign-up form', where: 'Email platform subscriber record with timestamp and form version', withdraw: '' }, pia: null, notes: '' }
      ],
      privacyRequests: [
        { id: 'PRQ-001', ref: 'SUP-48213', type: 'Access', received: daysFrom(-40), due: daysFrom(-10), status: 'Completed', identityVerified: true, activities: ['PA-001'], owner: 'S. Okafor', closed: daysFrom(-18), outcome: 'Copy of ticket history provided through the portal.', notes: '' },
        { id: 'PRQ-002', ref: 'SUP-49102', type: 'Correction', received: daysFrom(-35), due: daysFrom(-5), status: 'In progress', identityVerified: true, activities: ['PA-001'], owner: 'S. Okafor', closed: '', outcome: '', notes: 'Waiting on clinician to confirm the correction.' },
        { id: 'PRQ-003', ref: 'MKT-0071', type: 'Withdraw consent', received: daysFrom(-3), due: daysFrom(27), status: 'Open', identityVerified: false, activities: ['PA-003'], owner: 'M. Chen', closed: '', outcome: '', notes: '' }
      ],
      legal: [
        { id: 'LEG-001', title: 'Privacy Act 1988 (Cth) — Australian Privacy Principles', type: 'Legislation', jurisdiction: 'Australia (Cth)', requirement: 'Handle personal information in line with the 13 APPs. Health service provider, so the small-business exemption does not apply.', applies: 'Yes', owner: 'S. Okafor', controls: ['A.5.34', 'A.5.31'], lastReviewed: daysFrom(-90), notes: '' },
        { id: 'LEG-002', title: 'Notifiable Data Breaches scheme (Privacy Act Part IIIC)', type: 'Legislation', jurisdiction: 'Australia (Cth)', requirement: 'Assess a suspected eligible data breach within 30 days; notify individuals and the OAIC.', applies: 'Yes', owner: 'S. Okafor', controls: ['A.5.24', 'A.5.26', 'A.5.34'], lastReviewed: daysFrom(-90), notes: '' },
        { id: 'LEG-003', title: 'Health Records Act 2001 (Vic)', type: 'Legislation', jurisdiction: 'Victoria', requirement: 'Health Privacy Principles for health information held in Victoria.', applies: 'Yes', owner: 'Sam Okafor', controls: ['A.5.34'], lastReviewed: daysFrom(-30), notes: 'Clinics in Victoria use the portal, so their patients\u2019 health information is held here. Confirmed with the clinic list.' },
        { id: 'LEG-004', title: 'Customer contracts — security, confidentiality and breach notification clauses', type: 'Contract', jurisdiction: 'Contractual', requirement: 'Hospital customers require ISO 27001 certification within 12 months and breach notification within 24 hours.', applies: 'Yes', owner: 'M. Chen', controls: ['A.5.20', 'A.5.24', 'A.5.31'], lastReviewed: daysFrom(-30), notes: '' }
      ],
      /* Approved questionnaire answers — one of them (ANS-002) was
         approved while backups were passing, so the demo shows the
         "evidence has changed since approval" flag doing its job. */
      answers: [
        { id: 'ANS-001', question: 'Do you enforce multi-factor authentication for all user accounts?', answer: 'Yes. Multi-factor authentication is required for every user through Conditional Access, and administrators must use phishing-resistant methods. Legacy authentication is blocked.', verdict: 'Yes', topics: 'Multi-factor authentication', approvedBy: 'S. Okafor', approvedDate: daysFrom(-40), timesUsed: 3 },
        { id: 'ANS-002', question: 'Are backups performed regularly and are restores tested?', answer: 'Yes. Microsoft 365 data is backed up daily to an independent service, and restores are tested quarterly.', verdict: 'Yes', topics: 'Backup & restore', approvedBy: 'S. Okafor', approvedDate: daysFrom(-200), timesUsed: 5 },
        { id: 'ANS-003', question: 'Do you have a documented incident response plan?', answer: 'Yes. Our incident response plan defines roles, severity levels and notification timeframes, and is tested annually.', verdict: 'Partial', topics: 'Incident response', approvedBy: 'K. Patel', approvedDate: daysFrom(-12), timesUsed: 1 }
      ],
      /* ISO 27001 Clause 6.2 — measurable, owned, dated targets, not just
         restated policy intent. A spread of statuses so the register's
         KPI tiles show something real in the demo, not all-green or
         all-empty. */
      objectives: [
        { id: 'OBJ-001', cia: ['C', 'I'], title: 'Reduce phishing simulation click-through rate', metric: 'Click rate on quarterly phishing simulations', target: 'Under 5% by Q4', owner: 'M. Chen', due: daysFrom(70), status: 'On track', notes: 'Last simulation: 7.2%, down from 14% two quarters ago.' },
        { id: 'OBJ-002', cia: ['C', 'I', 'A'], title: 'Achieve ISO 27001 certification', metric: 'Certification audit outcome', target: 'Stage 2 audit passed with no major non-conformities', owner: 'S. Okafor', due: daysFrom(150), status: 'At risk', notes: 'Readiness at 34% per last management review — behind the pace needed for the planned audit date.' },
        { id: 'OBJ-003', cia: ['C', 'I', 'A'], title: 'Close all Critical and High residual risks', metric: 'Count of open Critical/High residual risks', target: 'Zero by year end', owner: 'K. Patel', due: daysFrom(120), status: 'On track', notes: '' },
        { id: 'OBJ-004', cia: ['C', 'I'], title: 'Complete security awareness training for all staff', metric: '% of staff with current Security Awareness completion', target: '100% by Q2', owner: 'M. Chen', due: daysFrom(-15), status: 'Missed', notes: 'Landed at 91% — five staff never completed the refresh. Rolled into OBJ-001\'s owner for chasing.' },
        { id: 'OBJ-005', cia: ['I'], title: 'Stand up a documented internal audit programme', metric: 'Internal audits completed against the annual plan', target: '2 of 2 planned audits completed', owner: 'S. Okafor', due: daysFrom(-33), status: 'Achieved', notes: 'AUD-001 completed; AUD-002 (ISO 42001) scheduled and on track.' },
        { id: 'OBJ-006', cia: ['C', 'A'], title: 'Roll out supplier security questionnaires to top-10 suppliers', metric: 'Suppliers with a received, current questionnaire response', target: '10 of 10 by Q3', owner: 'K. Patel', due: daysFrom(45), status: 'Not started', notes: '' }
      ],
      calendar: [
        { id: 'CAL-001', title: 'Access control review — all systems', category: 'Access control review', freq: 'Annual', nextDue: daysFrom(45), lastCompleted: daysFrom(-320), owner: 'K. Patel', notes: '', status: 'Active' },
        { id: 'CAL-002', title: 'BCP/DR failover test', category: 'BCP/DR test', freq: 'Annual', nextDue: daysFrom(-5), lastCompleted: daysFrom(-370), owner: 'S. Okafor', notes: '', status: 'Active' },
        { id: 'CAL-003', title: 'Quarterly backup restore test', category: 'Backup restore test', freq: 'Quarterly', nextDue: daysFrom(12), lastCompleted: daysFrom(-79), owner: 'S. Okafor', notes: '', status: 'Active' },
        { id: 'CAL-004', title: 'Top-10 supplier security review', category: 'Supplier security review', freq: 'Annual', nextDue: daysFrom(90), lastCompleted: daysFrom(-275), owner: 'K. Patel', notes: '', status: 'Active' },
        { id: 'CAL-005', title: 'Security awareness training refresh', category: 'Security awareness training', freq: 'Annual', nextDue: daysFrom(30), lastCompleted: daysFrom(-335), owner: 'M. Chen', notes: '', status: 'Active' },
        { id: 'CAL-006', title: 'ISO 27001 surveillance audit', category: 'External surveillance audit', freq: 'Annual', nextDue: daysFrom(120), lastCompleted: '', owner: 'S. Okafor', notes: 'Certification body: Vantage Assurance', status: 'Active' },
        { id: 'CAL-007', title: 'ISO 27001 certificate expiry', category: 'Certificate expiry', freq: 'One-off', nextDue: daysFrom(400), lastCompleted: '', owner: 'S. Okafor', notes: '3-year cycle from initial certification', status: 'Active' },
        { id: 'CAL-008', title: 'Supplier review — Northwind Cloud Hosting', category: 'Supplier security review', freq: 'Annual', nextDue: daysFrom(-18), lastCompleted: daysFrom(-383), owner: 'K. Patel', notes: 'Auto-linked to supplier VEN-001', status: 'Active' },
        { id: 'CAL-009', title: 'Supplier review — Aria Payments Gateway', category: 'Supplier security review', freq: 'Annual', nextDue: daysFrom(60), lastCompleted: daysFrom(-305), owner: 'S. Okafor', notes: 'Auto-linked to supplier VEN-002', status: 'Active' }
      ],
      vendors: [
        { subservice: 'Carved out', csocs: 'Physical and environmental security of the data centres\nBackup and restoration of the hosting platform\nPatching of the hypervisor and host operating systems', id: 'VEN-001', name: 'Northwind Cloud Hosting', service: 'Primary IaaS hosting for production workloads', dataAccessed: 'Full production database access; encrypted at rest', criticality: 'Critical', reviewStatus: 'Overdue', lastReviewed: daysFrom(-383), nextReviewDue: daysFrom(-18), certifications: 'SOC2, ISO27001', certExpiryDate: daysFrom(-12), owner: 'K. Patel', notes: 'Renewal negotiation in progress\n[questionnaire-reminder ' + daysFrom(-33) + ']\n[questionnaire-reminder ' + daysFrom(-26) + ']', contactEmail: 'security@northwindhosting.example', controls: ['A.5.19', 'A.5.20'], riskRefs: ['R-001'], questionnaireStatus: 'Sent', questionnaireSentDate: daysFrom(-40), calRef: 'CAL-008', publicListed: true, contract: true, dataCategories: ['Health information', 'Customer PII', 'Production system access'] },
        { id: 'VEN-002', name: 'Aria Payments Gateway', service: 'Card payment processing', dataAccessed: 'Tokenised payment references only — no raw PAN stored', criticality: 'High', reviewStatus: 'Reviewed', lastReviewed: daysFrom(-305), nextReviewDue: daysFrom(60), certifications: 'SOC2, PCI DSS', certExpiryDate: daysFrom(200), owner: 'S. Okafor', notes: '', contactEmail: 'compliance@ariapayments.example', controls: ['A.5.21', 'CC9.2'], riskRefs: [], questionnaireStatus: 'Received', questionnaireSentDate: daysFrom(-320), questionnaireReceivedDate: daysFrom(-312), questionnaireAnswers: { certification: 'Yes', certificationDetail: 'SOC 2 Type II, renews annually; PCI DSS Level 1', encryption: 'Yes', mfa: 'Yes', incidentResponse: 'Yes', dataLocation: 'US (AWS us-east-1), with encrypted backups in us-west-2', subProcessors: 'Yes', subProcessorsDetail: 'AWS (hosting), Twilio (SMS verification)', dataAtContractEnd: 'Deleted within 30 days of contract termination, confirmed in writing', usesAi: 'No', _notes: { mfa: 'Hardware security keys for all production access since 2024.' } }, calRef: 'CAL-009', publicListed: true, contract: true, dataCategories: ['Financial / payment data'] },
        { id: 'VEN-003', name: 'Lumen Legal Advisory', service: 'Outside counsel — contract review', dataAccessed: 'Contract drafts, no client PII', criticality: 'Low', reviewStatus: 'Not started', lastReviewed: '', nextReviewDue: daysFrom(150), certifications: '', owner: 'Legal', notes: '', contactEmail: '', controls: ['A.5.22'], riskRefs: [], questionnaireStatus: 'Not sent', questionnaireSentDate: '', calRef: '', publicListed: false, dataCategories: ['Company confidential'] },
        { id: 'VEN-004', name: 'Harbour HR Cloud', service: 'Payroll and HR system', dataAccessed: 'Employee records, tax file numbers, bank details', criticality: 'High', reviewStatus: 'Reviewed', lastReviewed: daysFrom(-90), nextReviewDue: daysFrom(275), certifications: 'ISO27001', certExpiryDate: daysFrom(41), owner: 'S. Okafor', notes: '', contactEmail: 'trust@harbourhr.example', controls: ['A.5.19', 'A.5.34'], riskRefs: [], questionnaireStatus: 'Received', questionnaireSentDate: daysFrom(-120), questionnaireReceivedDate: daysFrom(-110), questionnaireAnswers: { certification: 'Yes', encryption: 'Yes', mfa: 'Yes', incidentResponse: 'Yes', subProcessors: 'Yes', usesAi: 'No' }, contract: true, dpa: true, calRef: '', publicListed: false, dataCategories: ['Employee personal information'] },
        { id: 'VEN-005', name: 'Brightline Managed IT', service: 'Managed service provider: endpoint support and patching', dataAccessed: 'Admin access to laptops and Microsoft 365', criticality: 'Critical', reviewStatus: 'In progress', lastReviewed: daysFrom(-340), nextReviewDue: daysFrom(25), certifications: '', owner: 'K. Patel', notes: '', contactEmail: 'service@brightline.example', controls: ['A.5.19', 'A.5.21'], riskRefs: ['R-001'], questionnaireStatus: 'Sent', questionnaireSentDate: daysFrom(-9), contract: true, calRef: '', publicListed: false, dataCategories: ['Production system access', 'Customer PII'] },
        { id: 'VEN-006', name: 'Signal Mail Marketing', service: 'Newsletter and customer email platform', dataAccessed: 'Customer names and email addresses', criticality: 'Medium', reviewStatus: 'Not started', lastReviewed: '', nextReviewDue: daysFrom(-4), certifications: '', owner: 'Marketing', notes: '', contactEmail: '', controls: ['A.5.19'], riskRefs: [], questionnaireStatus: 'Not sent', questionnaireSentDate: '', calRef: '', publicListed: false, dataCategories: ['Customer PII'] },
        { id: 'VEN-007', name: 'Copperleaf Backup', service: 'Offsite backup of Microsoft 365', dataAccessed: 'Encrypted copies of mail, files and Teams', criticality: 'High', reviewStatus: 'Reviewed', lastReviewed: daysFrom(-30), nextReviewDue: daysFrom(335), certifications: 'SOC2, ISO27001', certExpiryDate: daysFrom(240), owner: 'K. Patel', notes: '', contactEmail: 'security@copperleaf.example', controls: ['A.8.13'], riskRefs: [], questionnaireStatus: 'Received', questionnaireSentDate: daysFrom(-60), questionnaireReceivedDate: daysFrom(-50), questionnaireAnswers: { certification: 'Yes', encryption: 'Yes', mfa: 'Yes', incidentResponse: 'Yes', subProcessors: 'Yes', usesAi: 'No' }, contract: true, dpa: true, calRef: '', publicListed: false, dataCategories: ['Company confidential', 'Customer PII'] },
        { id: 'VEN-008', name: 'Pinecrest Office Supplies', service: 'Stationery and office consumables', dataAccessed: 'None', criticality: 'Low', reviewStatus: 'Reviewed', lastReviewed: daysFrom(-200), nextReviewDue: daysFrom(530), certifications: '', owner: 'Office manager', notes: '', contactEmail: '', controls: [], riskRefs: [], questionnaireStatus: 'Not sent', questionnaireSentDate: '', calRef: '', publicListed: false, dataCategories: ['No company data'] }
      ],
      aiSystems: [
        { id: 'AI-001', name: 'Microsoft 365 Copilot', purpose: 'Drafting and summarisation assistance across Word, Outlook and Teams for all staff', owner: 'K. Patel', dataSources: 'Microsoft Graph-connected tenant content (email, documents, chats) staff already have access to', modelType: 'Foundation model (hosted, Microsoft-operated)', vendor: 'Microsoft', riskTier: 'Limited', aiActAnswers: { directInteraction: true }, impactAssessmentStatus: 'Completed', humanOversight: 'All outputs are drafts reviewed and edited by the staff member before use; no autonomous action is taken.', lastReviewed: daysFrom(-40), spId: '',
          intendedUse: 'Drafting, summarising and searching content staff already have access to. Not for clinical decisions, patient communication without review, or anything sent externally unedited.',
          dataProvenance: 'No organisation data is used to train the model (Microsoft product terms). Inputs are tenant content retrieved at the time of the prompt, governed by existing permissions and sensitivity labels.',
          orgRole: 'Deployer (we use it)', responsibilities: 'Microsoft: model, platform security, content filtering, service incidents. Us: who is licensed, permissions and labels on our content, staff training, reviewing outputs, reporting misuse.',
          impactAssessment: { assessedBy: 'K. Patel', assessedOn: daysFrom(-40), nextDue: daysFrom(325), triggers: ['model', 'data', 'use', 'incident', 'annual'],
            entries: [
              { party: 'Staff using Copilot', scope: 'individual', area: 'privacy', benefit: 'Faster drafting and search', harm: 'Copilot surfaces a document the user can open but should not have, because permissions are too broad', L: 3, I: 3, mitigation: 'Quarterly access review of sites holding patient and HR data; sensitivity labels on those libraries', rL: 2, rI: 2 },
              { party: 'Patients named in internal documents', scope: 'group', area: 'privacy', benefit: 'None directly', harm: 'Health information summarised into an email and sent to the wrong person', L: 2, I: 4, mitigation: 'DLP policy blocks health identifiers in external email; training on reviewing outputs', rL: 1, rI: 4 },
              { party: 'The wider community', scope: 'environment', area: 'environment', benefit: 'Less time on routine drafting', harm: 'Energy use of the hosted model, small at our scale', L: 2, I: 1, mitigation: 'Licences only for roles that use it; reviewed each quarter', rL: 2, rI: 1 }
            ], decision: 'Proceed with conditions', decisionBy: 'K. Patel, ISMS owner', decisionOn: daysFrom(-40), notes: 'Conditions: access review of sensitive sites before rollout to all staff; training complete before a licence is assigned.' } },
        { id: 'AI-002', name: 'Clinical Triage Assistant', purpose: 'Suggests a triage priority for inbound patient support tickets based on submitted symptoms text', owner: 'S. Okafor', dataSources: 'Patient-submitted support ticket text (may include health information)', modelType: 'Fine-tuned classifier, hosted on Azure OpenAI', vendor: 'OpenAI (via Azure)', riskTier: 'High', impactAssessmentStatus: 'In progress', humanOversight: 'A human triage nurse confirms every priority suggestion before a ticket is actioned — the model never re-prioritises a ticket unattended.', lastReviewed: daysFrom(-10), spId: '',
          intendedUse: 'Suggest a priority for inbound patient support tickets for a triage nurse to confirm. Not a diagnosis, and never used to close or deprioritise a ticket without a nurse.',
          dataProvenance: '', orgRole: 'Provider and deployer', responsibilities: '',
          impactAssessment: { assessedBy: 'S. Okafor', assessedOn: daysFrom(-10), nextDue: daysFrom(355), triggers: ['model', 'data', 'incident', 'annual'],
            entries: [
              { party: 'Patients submitting tickets', scope: 'individual', area: 'safety', benefit: 'Urgent issues reach a nurse sooner', harm: 'An urgent case is suggested as low priority and waits longer', L: 3, I: 5, mitigation: 'Nurse confirms every suggestion; red-flag keywords always route to urgent', rL: 2, rI: 4 },
              { party: 'Patients writing in a second language', scope: 'group', area: 'fairness', benefit: '', harm: 'Lower accuracy for non-native English, so their tickets are under-prioritised', L: 3, I: 4, mitigation: '', rL: '', rI: '' }
            ], decision: '', decisionBy: '', decisionOn: '', notes: '' } },
        { id: 'AI-003', name: 'Marketing Copy Generator', purpose: 'Drafts first-pass marketing copy for the website and email campaigns', owner: 'M. Chen', dataSources: 'Public product descriptions and brand style guide only — no customer or patient data', modelType: 'Third-party SaaS (Anthropic Claude via supplier API)', vendor: 'Jasper AI', riskTier: 'Minimal', impactAssessmentStatus: 'Not started', humanOversight: '', lastReviewed: '', spId: '' }
      ],
      /* One disposition, deliberately: the demo tenant runs CrowdStrike
         rather than Microsoft Defender, so the 'alerts' check (seeded
         'review' in lastResults above) reads as a pass sourced from an
         alternative tool instead of a permanent amber mark. It carries a
         live ReviewDue so the expiry behaviour is visible in the demo
         too — see lib.js's checkResult(). */
      checkDispositions: [
        { checkId: 'alerts', disposition: 'alternative', tool: 'CrowdStrike Falcon', justification: 'Endpoint detection, alert triage and 24/7 SOC monitoring are delivered by CrowdStrike Falcon Complete rather than Microsoft Defender. Monthly SOC reports and the triage runbook are held in Documents.', evidenceUrl: '', owner: 'S. Okafor', lastVerified: daysFrom(-40), reviewDue: daysFrom(140) }
      ],
      /* Demo-only document-control register. Real tenants read this
         from the SharePoint library's own columns (DOC_META_COLUMNS);
         demo mode has no tenant to store files in, so these rows exist
         purely so the register — and the review-due/overdue states an
         auditor cares about — can actually be shown. url is empty
         because there is no real file behind any of them; the
         Documents view renders no "Open" link in that case. */
      documents: [
        { id: 'demo-doc-1', name: 'Information Security Policy.html', url: '', size: 48210, modified: daysFrom(-210), category: 'Policies & Procedures',
          owner: 'S. Okafor', version: '2.1', status: 'Approved', approvedBy: 'M. Chen (CEO)', approvalDate: daysFrom(-210), nextReview: daysFrom(-24), classification: 'Internal', frameworks: 'iso27001,iso27701,soc2', tplId: 'infosec-policy' },
        { id: 'demo-doc-2', name: 'Access Control Policy.html', url: '', size: 39804, modified: daysFrom(-120), category: 'Policies & Procedures',
          owner: 'K. Patel', version: '1.3', status: 'Approved', approvedBy: 'M. Chen (CEO)', approvalDate: daysFrom(-120), nextReview: daysFrom(18), classification: 'Internal', frameworks: 'iso27001,soc2,essential8', tplId: 'access-control-policy' },
        { id: 'demo-doc-3', name: 'Incident Response Plan.html', url: '', size: 52117, modified: daysFrom(-64), category: 'Policies & Procedures',
          owner: 'S. Okafor', version: '3.0', status: 'Approved', approvedBy: 'M. Chen (CEO)', approvalDate: daysFrom(-64), nextReview: daysFrom(300), classification: 'Confidential', frameworks: 'iso27001,nistcsf', tplId: 'incident-response-plan' },
        { id: 'demo-doc-4', name: 'AI Policy.html', url: '', size: 44092, modified: daysFrom(-9), category: 'Policies & Procedures',
          owner: 'K. Patel', version: '0.2', status: 'Draft', approvedBy: '', approvalDate: '', nextReview: daysFrom(356), classification: 'Internal', frameworks: 'iso42001', tplId: 'ai-policy' },
        { id: 'demo-doc-5', name: 'ISMS Scope Document.html', url: '', size: 21440, modified: daysFrom(-45), category: 'Policies & Procedures',
          owner: 'S. Okafor', version: '1.0', status: 'In review', approvedBy: '', approvalDate: '', nextReview: daysFrom(320), classification: 'Internal', frameworks: 'iso27001', tplId: 'isms-scope' },
        { id: 'demo-doc-6', name: 'Conditional Access policy export.json', url: '', size: 8830, modified: daysFrom(-21), category: 'Auto-evidence',
          owner: '', version: '', status: '', approvedBy: '', approvalDate: '', nextReview: '', classification: '', frameworks: '', tplId: '' }
      ],
      /* Training completions: the annual security course fully closed
         out, and a live AI course part-way through — including the
         demo user's own outstanding row, so the "My training" panel an
         employee actually sees has something in it. Scores vary because
         a register where everyone scored 5/5 first time looks seeded,
         and because attempt counts are part of what the record is for. */
      policyDrafts: [], /* backfilled below for returning demo sessions from before this collection existed */
      training: [
        { id: 'TRN-0001', campaign: 'TCAMP-0001', courseId: 'security-awareness', courseTitle: 'Security Awareness', courseVersion: '1.0', upn: 'sokafor@meridianhealth.example', userName: 'S. Okafor', assigned: daysFrom(-150), due: daysFrom(-120), completed: daysFrom(-148), status: 'Completed', score: '5/5', attempts: 1, source: 'campaign', note: '', method: 'Online', quizLog: '2026-05-18:sa-01+,sa-02+,sa-06+,sa-08+,sa-11+' },
        { id: 'TRN-0002', campaign: 'TCAMP-0001', courseId: 'security-awareness', courseTitle: 'Security Awareness', courseVersion: '1.0', upn: 'kpatel@meridianhealth.example', userName: 'K. Patel', assigned: daysFrom(-150), due: daysFrom(-120), completed: daysFrom(-141), status: 'Completed', score: '4/5', attempts: 2, source: 'campaign', note: '', method: 'Online', quizLog: '2026-05-25:sa-02-,sa-06-,sa-03+,sa-09+,sa-11+\n2026-05-25:sa-02+,sa-07+,sa-06-,sa-10+,sa-04+' },
        { id: 'TRN-0003', campaign: 'TCAMP-0001', courseId: 'security-awareness', courseTitle: 'Security Awareness', courseVersion: '1.0', upn: 'mchen@meridianhealth.example', userName: 'M. Chen', assigned: daysFrom(-150), due: daysFrom(-120), completed: daysFrom(-133), status: 'Completed', score: '5/5', attempts: 1, source: 'campaign', note: '', method: 'Online', quizLog: '2026-06-02:sa-06-,sa-02+,sa-05+,sa-12+,sa-01+' },
        { id: 'TRN-0004', campaign: 'TCAMP-0001', courseId: 'security-awareness', courseTitle: 'Security Awareness', courseVersion: '1.0', upn: 'demo@meridianhealth.example', userName: 'Demo user', assigned: daysFrom(-150), due: daysFrom(-120), completed: daysFrom(-150), status: 'Completed', score: '5/5', attempts: 1, source: 'campaign', note: '', method: 'Online', quizLog: '2026-05-17:sa-06+,sa-02-,sa-03+,sa-08+,sa-09+' },
        { id: 'TRN-0005', campaign: 'TCAMP-0002', courseId: 'ai-use-oversight', courseTitle: 'Using AI Safely and Responsibly', courseVersion: '1.0', upn: 'kpatel@meridianhealth.example', userName: 'K. Patel', assigned: daysFrom(-10), due: daysFrom(20), completed: daysFrom(-6), status: 'Completed', score: '4/5', attempts: 1, source: 'campaign', note: '' },
        { id: 'TRN-0006', campaign: 'TCAMP-0002', courseId: 'ai-use-oversight', courseTitle: 'Using AI Safely and Responsibly', courseVersion: '1.0', upn: 'sokafor@meridianhealth.example', userName: 'S. Okafor', assigned: daysFrom(-10), due: daysFrom(20), completed: '', status: 'Assigned', score: '', attempts: 0, source: 'campaign', note: '' },
        { id: 'TRN-0007', campaign: 'TCAMP-0002', courseId: 'ai-use-oversight', courseTitle: 'Using AI Safely and Responsibly', courseVersion: '1.0', upn: 'mchen@meridianhealth.example', userName: 'M. Chen', assigned: daysFrom(-10), due: daysFrom(20), completed: '', status: 'Assigned', score: '', attempts: 0, source: 'campaign', note: '' },
        { id: 'TRN-0008', campaign: 'TCAMP-0002', courseId: 'ai-use-oversight', courseTitle: 'Using AI Safely and Responsibly', courseVersion: '1.0', upn: 'demo@meridianhealth.example', userName: 'Demo user', assigned: daysFrom(-10), due: daysFrom(20), completed: '', status: 'Assigned', score: '', attempts: 0, source: 'campaign', note: '' }
      ],
      /* Two attestation campaigns: one closed out at 100% (what "good"
         looks like to an auditor) and one live and part-complete, so
         the chase list has something in it. The signed-in demo user's
         own outstanding row is deliberately included — otherwise the
         "My attestations" panel, the half an employee actually sees,
         would render empty in every demo. */
      attestations: [
        { id: 'ATT-0001', campaign: 'CAMP-0001', docName: 'Information Security Policy.html', docVersion: '2.1', docUrl: '', upn: 'sokafor@meridianhealth.example', userName: 'S. Okafor', assigned: daysFrom(-200), acknowledged: daysFrom(-199), status: 'Acknowledged', note: '' },
        { id: 'ATT-0002', campaign: 'CAMP-0001', docName: 'Information Security Policy.html', docVersion: '2.1', docUrl: '', upn: 'kpatel@meridianhealth.example', userName: 'K. Patel', assigned: daysFrom(-200), acknowledged: daysFrom(-197), status: 'Acknowledged', note: '' },
        { id: 'ATT-0003', campaign: 'CAMP-0001', docName: 'Information Security Policy.html', docVersion: '2.1', docUrl: '', upn: 'mchen@meridianhealth.example', userName: 'M. Chen', assigned: daysFrom(-200), acknowledged: daysFrom(-200), status: 'Acknowledged', note: '' },
        { id: 'ATT-0004', campaign: 'CAMP-0002', docName: 'Access Control Policy.html', docVersion: '1.3', docUrl: '', upn: 'sokafor@meridianhealth.example', userName: 'S. Okafor', assigned: daysFrom(-14), acknowledged: daysFrom(-13), status: 'Acknowledged', note: '' },
        { id: 'ATT-0005', campaign: 'CAMP-0002', docName: 'Access Control Policy.html', docVersion: '1.3', docUrl: '', upn: 'kpatel@meridianhealth.example', userName: 'K. Patel', assigned: daysFrom(-14), acknowledged: '', status: 'Assigned', note: '' },
        { id: 'ATT-0006', campaign: 'CAMP-0002', docName: 'Access Control Policy.html', docVersion: '1.3', docUrl: '', upn: 'mchen@meridianhealth.example', userName: 'M. Chen', assigned: daysFrom(-14), acknowledged: '', status: 'Assigned', note: '' },
        { id: 'ATT-0007', campaign: 'CAMP-0002', docName: 'Access Control Policy.html', docVersion: '1.3', docUrl: '', upn: 'demo@meridianhealth.example', userName: 'Demo user', assigned: daysFrom(-14), acknowledged: '', status: 'Assigned', note: '' }
      ],
      auditLog: [
        { actor: 'S. Okafor', actorId: 'demo-user', action: 'Control status changed', targetType: 'Control', targetId: 'A.5.15', before: 'In progress', after: 'Implemented', entryDateTime: new Date(Date.now() - 24 * 86400000).toISOString() },
        { actor: 'K. Patel', actorId: 'demo-user', action: 'Risk approved into register', targetType: 'Risk', targetId: 'R-002', before: '', after: 'In treatment', entryDateTime: new Date(Date.now() - 30 * 86400000).toISOString() }
      ],
      activity: [
        { t: daysFrom(-21), msg: 'Posture scan completed — score <b>48</b>. 2 findings mapped to existing risks.' },
        { t: daysFrom(-24), msg: '<b>A.5.15 Access control</b> marked Implemented. Evidence captured: CA policy export.' },
        { t: daysFrom(-30), msg: 'Risk <b>R-002</b> accepted into register from continuity workshop.' }
      ]
    };
  }

  function persist() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }

  /* Demo mode never runs mergeLicensedPacks() (there's no activation to
     verify), so window.FRAMEWORKS[fw].controls, window.GUIDANCE,
     window.NIST_SUBCATEGORIES and every window.CHECK_<FW> automation
     table stay the empty stubs they start as — even after a demo
     tenant's own S.controls gets its illustrative DEMO_FRAMEWORK_SEEDS
     rows. Several render/filter functions in app.js (e8LvlOfCode(),
     dispLvlOfCode(), renderEssential8Rows(), renderNistSubcategoryRows(),
     the SOC 2 category-pill filter, every runScan() suggestion block)
     correctly assume those shared tables are populated — true for a
     real tenant, false for demo — which is what made Essential Eight's
     and DISP/IRAP's SoA render as completely empty, NIST CSF's
     subcategory depth toggle add nothing, every premium framework's
     guidance drawer show blank, and scan-suggested SoA statuses appear
     for ISO 27001 only, never any premium module, in demo mode. Fixes
     all of it at the source: populates those same shared tables with
     the same small illustrative slices already used for S.controls,
     the moment a demo tenant loads. Guarded so it only ever fills an
     empty stub — never overwrites real merged pack content. */
  function populateDemoDefinitionalRegistries() {
    if (!window.ASD_ESSENTIALS && window.DEMO_ESSENTIALS) {
      window.ASD_ESSENTIALS = window.DEMO_ESSENTIALS;
      window.CHECK_ESSENTIALS = window.DEMO_CHECK_ESSENTIALS || {};
    }
    Object.keys(window.DEMO_FRAMEWORK_SEEDS || {}).forEach(function (fw) {
      if (window.FRAMEWORKS[fw] && !window.FRAMEWORKS[fw].controls.length) {
        window.FRAMEWORKS[fw].controls = window.DEMO_FRAMEWORK_SEEDS[fw];
      }
    });
    if (!window.NIST_SUBCATEGORIES.length) {
      window.NIST_SUBCATEGORIES.push.apply(window.NIST_SUBCATEGORIES, window.DEMO_NIST_SUBCATEGORIES || []);
    }
    if (!window.DISP_ISM_CONTROLS.length) {
      window.DISP_ISM_CONTROLS.push.apply(window.DISP_ISM_CONTROLS, window.DEMO_DISP_ISM || []);
      window.DISP_ISM_VERSION = 'September 2026 (2026.09.4), sample';
    }
    var CHECK_TABLE_BY_FW = { essential8: window.CHECK_E8, is18: window.CHECK_IS18, rffr: window.CHECK_RFFR, iso42001: window.CHECK_ISO42001, iso27701: window.CHECK_ISO27701, soc2: window.CHECK_SOC2, nistcsf: window.CHECK_NISTCSF };
    Object.keys(window.DEMO_CHECK_SEEDS || {}).forEach(function (fw) {
      var table = CHECK_TABLE_BY_FW[fw];
      if (table && !Object.keys(table).length) Object.assign(table, window.DEMO_CHECK_SEEDS[fw]);
    });
    /* DISP/IRAP's ISM links are partial in the real pack, so the demo shows a
       partial one too: a pass suggests In progress, never Implemented. */
    if (!Object.keys(window.CHECK_DISPIRAP_PARTIAL).length) Object.assign(window.CHECK_DISPIRAP_PARTIAL, window.DEMO_DISP_ISM_LINKS || {});
    /* Placeholder guidance — deliberately NOT the real paid "how to
       implement" text (that stays licensed-pack-only, same as
       everywhere else in this app), but honest about what's missing and
       still shows the real "Latest scan signal" derived from
       DEMO_CHECK_SEEDS above, so the live automation is visible even
       where the full write-up isn't. */
    var allSeedRows = [].concat.apply([], Object.keys(window.DEMO_FRAMEWORK_SEEDS || {}).map(function (fw) { return window.DEMO_FRAMEWORK_SEEDS[fw].map(function (c) { return { fw: fw, code: c.code }; }); }));
    (window.DEMO_NIST_SUBCATEGORIES || []).forEach(function (s) { allSeedRows.push({ fw: 'nistcsf', code: s.code }); });
    allSeedRows.forEach(function (row) {
      if (window.GUIDANCE[row.code]) return;
      var checksForCode = [];
      var checkTable = window.DEMO_CHECK_SEEDS[row.fw];
      if (checkTable) {
        Object.keys(checkTable).forEach(function (checkId) {
          if (checkTable[checkId].indexOf(row.code) !== -1) checksForCode.push(checkId);
        });
      }
      window.GUIDANCE[row.code] = {
        how: 'Full step-by-step implementation guidance for every control ships with a licensed activation for this framework. This demo shows the Statement of Applicability structure, cross-framework mapping, and (where a live signal exists, below) posture-scan automation only.',
        evidence: 'Evidence guidance is part of the same licensed content — available the moment this framework is activated on a real tenant.',
        checks: checksForCode
      };
    });
  }

  return {
    kind: 'demo',
    load: async function () {
      try { var d = localStorage.getItem(KEY); S = d ? JSON.parse(d) : seed(); } catch (e) { S = seed(); }
      /* Backfill any collection the seed has gained since this browser
         last stored its demo state — a returning demo user shouldn't
         see an empty new view (and shouldn't have the rest of their
         poking-about wiped by a KEY bump just to get one added key).
         Only ever ADDS missing top-level keys; anything already stored
         is left exactly as the user left it. */
      var fresh = seed();
      Object.keys(fresh).forEach(function (k) { if (S[k] === undefined) S[k] = fresh[k]; });
      /* Modules and settings added since this browser stored its demo
         (ASD Essentials, 1.182.0) are switched on and seeded too. */
      Object.keys(fresh.entitlements || {}).forEach(function (k) { if (S.entitlements && !(k in S.entitlements)) S.entitlements[k] = fresh.entitlements[k]; });
      if (S.settings && S.settings.essentialsRatings === undefined) S.settings.essentialsRatings = fresh.settings.essentialsRatings;
      (S.actions || []).forEach(function (a) { if (a.status === 'Closed') a.status = 'Cancelled'; });
      populateDemoDefinitionalRegistries();
      return S;
    },
    addRisk: async function (r) { (r.type === 'Opportunity' ? (S.opportunities = S.opportunities || []) : S.risks).push(r); persist(); },
    updateRisk: async function () { persist(); },
    deleteRisk: async function (r) {
      var keep = function (x) { return x !== r && x.id !== r.id; };
      S.risks = S.risks.filter(keep);
      S.opportunities = (S.opportunities || []).filter(keep);
      persist();
    },
    addAction: async function (a) { if (!a.type) a.type = 'Action'; S.actions.push(a); persist(); },
    updateAction: async function () { persist(); },
    deleteAction: async function (a) { S.actions = S.actions.filter(function (x) { return x !== a && x._sp !== a._sp && x.id !== a.id; }); persist(); },
    /* Append-only — no update/delete counterpart, same immutability the
       audit log already relies on. */
    addActionUpdate: async function (u) { S.actionUpdates.push(u); persist(); },
    addTicketLink: async function (l) { (S.ticketLinks = S.ticketLinks || []).push(l); persist(); },
    addAuditRequest: async function (r) { (S.auditRequests = S.auditRequests || []).push(r); persist(); },
    updateAuditRequest: async function () { persist(); },
    updateControl: async function () { persist(); },
    updateClause: async function () { persist(); },
    addScan: async function (sc) { S.scans.push(sc); persist(); },
    saveScanState: async function () { persist(); },
    acknowledgeAlert: async function (a) { a.ack = true; persist(); },
    addVendor: async function (v) { S.vendors.push(v); persist(); },
    updateVendor: async function () { persist(); },
    addAiSystem: async function (a) { S.aiSystems.push(a); persist(); },
    updateAiSystem: async function () { persist(); },
    /* Upsert by checkId — a check has at most one disposition, and
       re-dispositioning it is an edit of that row, never a second row.
       Two rows for one check would make checkResult()'s lookup
       order-dependent, which is exactly the kind of silent
       inconsistency a posture score must not have. */
    setCheckDisposition: async function (d) {
      S.checkDispositions = S.checkDispositions || [];
      var existing = S.checkDispositions.find(function (x) { return x.checkId === d.checkId; });
      if (existing) Object.assign(existing, d);
      else S.checkDispositions.push(d);
      persist();
    },
    clearCheckDisposition: async function (checkId) {
      S.checkDispositions = (S.checkDispositions || []).filter(function (x) { return x.checkId !== checkId; });
      persist();
    },
    /* app.js already unshifts to S.activity — the store only persists */
    logActivity: async function () { persist(); },
    setEntitlement: async function (fw, enabled) { S.entitlements[fw] = enabled; persist(); },
    setSetting: async function (key, value) { S.settings[key] = value; persist(); },
    /* One browser's demo: there is no other window's SharePoint to read. */
    syncIds: async function () { return {}; },
    syncIdsSoon: function () { },
    /* Deleted records' numbers still count in the demo (1.307.2). */
    idFloor: function (prefix) {
      var f = window.CheckpointLib.retiredIdFloors(S && S.auditLog, S && S.actionUpdates, S && S.settings, {});
      return f[prefix] || 0;
    },
    idFloors: function () { return {}; },
    renumberRecord: async function (key, rec, newId) { rec.id = newId; persist(); },
    relinkActionUpdate: async function (u, actionId) { u.action = actionId; persist(); },
    relinkTicketLink: async function (l, actionId) { l.action = actionId; persist(); },
    listDocuments: async function () { return (S.documents || []).slice(); },
    uploadDocument: async function () { throw new Error("Demo mode has no real tenant to store files in — sign in to a real tenant to use Documents."); },
    uploadBackup: async function () { throw new Error("Demo mode has no SharePoint to back up to — the backup was downloaded instead."); },
    uploadQuestionnaireCopy: async function () { throw new Error("Demo mode has no SharePoint to keep a copy in."); },
    syncEvidenceFolders: async function () { return null; },
    addEvidenceFiles: async function () { throw new Error("Demo mode has no real tenant to store files in — sign in to a real tenant to add evidence."); },
    /* Editing the register itself DOES work in demo mode — unlike
       uploading, it needs no file storage, and the register is one of
       the things a demo most needs to show working. */
    updateDocumentMeta: async function (itemId, meta) {
      var d = (S.documents || []).find(function (x) { return x.id === itemId; });
      if (!d) throw new Error('Document not found.');
      Object.keys(meta).forEach(function (k) { if (meta[k] !== undefined) d[k] = meta[k]; });
      persist();
    },
    savePolicyDraft: async function (draft) {
      S.policyDrafts = S.policyDrafts || [];
      var existing = S.policyDrafts.find(function (d) { return d.docName === draft.docName; });
      if (existing) Object.assign(existing, draft); else S.policyDrafts.push(draft);
      persist();
    },
    addTrainingAssignments: async function (rows, onProgress) {
      rows.forEach(function (t, i) { S.training.push(t); if (onProgress) onProgress(i + 1, rows.length); });
      persist();
    },
    updateTrainingRecord: async function () { persist(); },
    addAttestations: async function (rows, onProgress) {
      rows.forEach(function (a, i) { S.attestations.push(a); if (onProgress) onProgress(i + 1, rows.length); });
      persist();
    },
    updateAttestation: async function () { persist(); },
    addAudit: async function (a) { S.audits.push(a); persist(); },
    addIncident: async function (n) { S.incidents.push(n); persist(); },
    updateIncident: async function () { persist(); },
    updateAudit: async function () { persist(); },
    addReview: async function (r) { S.reviews.push(r); persist(); },
    updateReview: async function () { persist(); },
    addObjective: async function (o) { S.objectives.push(o); persist(); },
    addAnswer: async function (a) { S.answers = S.answers || []; S.answers.push(a); persist(); },
    addAsset: async function (a) { S.assets = S.assets || []; S.assets.push(a); persist(); },
    updateAsset: async function () { persist(); },
    deleteAsset: async function (a) { S.assets = (S.assets || []).filter(function (x) { return x !== a; }); persist(); },
    addLegal: async function (r) { S.legal = S.legal || []; S.legal.push(r); persist(); },
    addRopa: async function (r) { S.ropa = S.ropa || []; S.ropa.push(r); persist(); },
    updateRopa: async function () { persist(); },
    deleteRopa: async function (r) { S.ropa = (S.ropa || []).filter(function (x) { return x !== r; }); persist(); },
    addPrivacyRequest: async function (r) { S.privacyRequests = S.privacyRequests || []; S.privacyRequests.push(r); persist(); },
    updatePrivacyRequest: async function () { persist(); },
    updateLegal: async function () { persist(); },
    deleteLegal: async function (r) { S.legal = (S.legal || []).filter(function (x) { return x !== r; }); persist(); },
    updateAnswer: async function () { persist(); },
    deleteAnswer: async function (a) { S.answers = (S.answers || []).filter(function (x) { return x !== a; }); persist(); },
    updateObjective: async function () { persist(); },
    deleteObjective: async function (o) { S.objectives = (S.objectives || []).filter(function (x) { return x !== o; }); persist(); },
    rowVersions: async function () { return { records: [], unreadable: [], total: 0, demo: true }; },
    addCalendarItem: async function (c) { S.calendar.push(c); persist(); },
    updateCalendarItem: async function () { persist(); },
    appendAudit: async function (entry) {
      try {
        var prev = (S.auditLog && S.auditLog[0] && S.auditLog[0].entryHash) || '';
        entry.prevHash = prev;
        entry.entryHash = await window.CheckpointLib.auditEntryHash(crypto.subtle, entry, prev);
      } catch (e) { entry.prevHash = ''; entry.entryHash = ''; }
      S.auditLog.unshift(entry); persist();
    },
    /* Lazy-seeds the 106 NIST CSF subcategory rows into S.controls the
       first time a client switches nistDepth to 'subcategory' — never
       seeded up front, so a category-depth client's Controls list stays
       at 22 nistcsf rows. Idempotent: only adds rows genuinely missing. */
    ensureDispIsm: async function () {
      var have = {};
      S.controls.forEach(function (c) { if (c.fw === 'dispirap') have[c.id] = true; });
      var missing = window.dispIsmSeeds().filter(function (c) { return !have[c.code]; });
      missing.forEach(function (c) {
        S.controls.push({ id: c.code, fw: 'dispirap', t: c.t, app: true, st: 'Not started', own: '', map: c.map, just: '', verified: '', evidenceUrl: '', verifiedBy: '' });
      });
      if (missing.length) persist();
      return missing.length;
    },
    ensureNistSubcategories: async function () {
      var have = {};
      S.controls.forEach(function (c) { if (c.fw === 'nistcsf') have[c.id] = true; });
      var missing = window.nistSubcategorySeeds().filter(function (c) { return !have[c.code]; });
      if (!missing.length) return 0;
      missing.forEach(function (c) {
        S.controls.push({ id: c.code, fw: 'nistcsf', t: c.t, app: true, st: 'Not started', own: '', map: c.map, just: '', verified: '', evidenceUrl: '', verifiedBy: '' });
      });
      persist();
      return missing.length;
    },
    reset: async function () { localStorage.removeItem(KEY); S = seed(); return S; }
  };
})();

/* A risk's financial-simulation overrides, decoded from the single
   JSON column that carries them. Only the six keys the simulation
   actually reads are kept, and only when they parse as finite numbers
   — a malformed or hand-edited cell degrades to "no overrides" (the
   documented default bands) rather than feeding NaN into the Monte
   Carlo, where it would silently poison every percentile with no
   visible error. */
var FIN_OVERRIDE_KEYS = ['freqMin', 'freqLikely', 'freqMax', 'lossMin', 'lossLikely', 'lossMax'];
function parseFinOverride(raw) {
  if (!raw) return null;
  var obj;
  try { obj = JSON.parse(raw); } catch (e) { return null; }
  if (!obj || typeof obj !== 'object') return null;
  var out = {};
  FIN_OVERRIDE_KEYS.forEach(function (k) {
    var n = Number(obj[k]);
    if (obj[k] != null && obj[k] !== '' && isFinite(n) && n >= 0) out[k] = n;
  });
  return Object.keys(out).length ? out : null;
}

/* ================= SharePoint store ================= */
window.SpStore = (function () {
  var CONFIG = window.CHECKPOINT_CONFIG;
  var siteId = null, resolvedHost = null, lists = {};   /* name → listId */
  var S = null;

  var DEFS = {
    Risks: [
      { name: 'RefId', text: {} }, { name: 'Category', text: {} }, { name: 'Source', text: {} },
      { name: 'Likelihood', number: {} }, { name: 'Impact', number: {} },
      { name: 'Controls', text: {} }, { name: 'Owner', text: {} }, { name: 'Status', text: {} },
      { name: 'Treatment', text: {} }, { name: 'ActionRefs', text: {} }, { name: 'TplId', text: {} },
      /* Residual-risk acceptance sign-off (ISO 27001 6.1.3 / 8.3) — who
         formally accepted the residual risk, when, and any note. Set from
         the risk drawer's "Accept residual" action; blank until then.
         New columns → added to already-provisioned tenants' Risks list by
         reconcileColumns() below, same self-heal idea as the SettingValue
         widening, so no re-provisioning is needed. */
      { name: 'AcceptedBy', text: {} }, { name: 'AcceptedDate', text: {} }, { name: 'AcceptanceNote', text: { allowMultipleLines: true } },
      /* The residual score (L*I) at the MOMENT acceptance was recorded —
         compared against the CURRENT residual score by
         CheckpointLib.residualAcceptanceStale() every time the
         acceptance is displayed, so an acceptance that no longer
         matches today's residual (the risk was re-scored, or a
         previously-Done treatment action was reopened) is shown as
         stale rather than presented as if it still covers the current
         number. Nullable: risks accepted before this field existed have
         no snapshot and read as not-stale, never as always-stale. */
      { name: 'AcceptedScore', number: {} },
      /* Set only when this risk's statement/L-I/treatment came from an
         AI draft the practitioner reviewed and approved through the
         normal Add/Approve path — never set automatically, never
         implies the AI wrote it unreviewed. AiReviewer is who approved
         it (same "who" the audit log already records for the add/
         approve action itself). */
      { name: 'AiAssisted', boolean: {} }, { name: 'AiReviewer', text: {} },
      /* Which of confidentiality, integrity and availability this risk
         threatens, as a CSV of C/I/A. ISO 27001 6.1.2 c)1) asks for
         risks to be identified in terms of the loss of CIA, and the Risk
         Management Framework policy template's opening statement says
         the register records exactly that — it had nowhere to put it,
         Category (Access/Data/Supplier) being a different axis. Blank on
         risks created before this existed and on anything imported
         without it; the register reads that as "not classified" rather
         than inventing a value. */
      { name: 'Cia', text: {} },
      /* When this risk was last reviewed, and by whom. Clause 8.2 wants
         assessments at planned intervals; the framework template commits
         to quarterly. Compared against the tenant's
         riskReviewCadenceDays by CheckpointLib.riskReviewStatus(). Blank
         means never reviewed, which reads as due rather than as current
         — a risk nobody has looked at is the one to chase, not the one
         to leave alone. */
      { name: 'LastReviewed', text: {} }, { name: 'LastReviewedBy', text: {} },
      /* An ASSESSED residual — the practitioner's re-evaluation of
         likelihood and impact with treatment in place (ISO/IEC 27005),
         which CheckpointLib.residual() returns in preference to its own
         arithmetic estimate. Both numbers must be present to count;
         either alone is an incomplete assessment and is ignored.
         ResidualBy/ResidualDate record who made the call and when, the
         same way the acceptance fields do — a residual rating is only
         true on the day it was set, so the date is part of the claim. */
      { name: 'ResidualL', number: {} }, { name: 'ResidualI', number: {} },
      { name: 'ResidualBy', text: {} }, { name: 'ResidualDate', text: {} },
      /* Target residual (1.214.0): where the owner plans treatment to
         take the risk. When every treatment action is done, Checkpoint
         proposes it as the residual for the owner to confirm. */
      { name: 'TargetL', number: {} }, { name: 'TargetI', number: {} },
      /* Set when a practitioner dismisses a "ready to close" resolution
         proposal (its underlying check now passes) rather than approving
         it — a one-way "not yet" so the same risk isn't re-proposed for
         closing on every subsequent scan. Cleared automatically if the
         check ever regresses to fail/review again (resolvableFindings()
         in lib.js only proposes a risk whose check currently passes, so
         a regressed check simply stops matching — the flag itself is
         left alone rather than reset, since nothing reads it once the
         check no longer passes). */
      { name: 'ResolutionDismissed', boolean: {} },
      /* Per-risk financial-simulation overrides, as a JSON object:
         any subset of {freqMin,freqLikely,freqMax,lossMin,lossLikely,
         lossMax}. Blank on every risk until somebody sets one, and the
         simulation falls back to RISK_FINANCIAL_BANDS for whatever is
         absent — so this is purely additive and a tenant that never
         touches it behaves exactly as before.

         ONE JSON column rather than six nullable number columns
         deliberately: it is an optional, sparse bag whose shape belongs
         to lib.js's riskFinancialInputs(), and six more columns would
         have to be threaded through DEFS, the reconcile list, the row
         parser and the row writer for a field most rows never set.
         Same "extra fields live in a JSON column" pattern the scan
         Detail already uses. */
      { name: 'FinancialOverride', text: { allowMultipleLines: true } },
      /* The risk scenario, as ISO/IEC 27005:2022 describes one: the
         assets affected (asset register ids, for asset-based
         identification), the threat or risk source and the vulnerability
         it exploits, and the consequence if it happens (event-based
         identification). All optional: a risk raised from a scan finding
         is already specific, and a blank field reads as "not yet
         described" rather than inventing one. */
      { name: 'AssetRefs', text: {} }, { name: 'Threat', text: { allowMultipleLines: true } },
      { name: 'Vulnerability', text: { allowMultipleLines: true } }, { name: 'Consequence', text: { allowMultipleLines: true } },
      /* 'Opportunity' for an opportunity (ISO 31000's positive effects,
         ISO 27001 6.1.1 "risks and opportunities"); blank or 'Threat' for
         a risk. Opportunities load into S.opportunities, never S.risks, so
         no threat count, heatmap or appetite check ever includes them. */
      { name: 'RiskType', text: {} },
      /* A business risk's findings: the scan and scope & context
         templates it covers (CheckpointLib.BUSINESS_RISKS), comma
         separated. TplId holds the business risk's own key. */
      { name: 'Findings', text: { allowMultipleLines: true } }
    ],
    Actions: [
      { name: 'RefId', text: {} }, { name: 'RiskRef', text: {} }, { name: 'Control', text: {} },
      { name: 'Priority', text: {} }, { name: 'Owner', text: {} }, { name: 'DueDate', text: {} },
      { name: 'Status', text: {} }, { name: 'Evidence', text: { allowMultipleLines: true } }, { name: 'Source', text: {} },
      { name: 'EvidenceUrl', text: {} }, { name: 'FindingType', text: {} },
      /* Corrective-action (CAPA) fields, ISO 27001 Clause 10.2 — only
         populated for Non-conformity finding types (see capaStatus() in
         lib.js). Added to existing tenants' Actions list by
         reconcileColumns() below, so no re-provisioning is needed. */
      { name: 'Correction', text: { allowMultipleLines: true } }, { name: 'RootCause', text: { allowMultipleLines: true } },
      { name: 'EffectivenessReview', text: { allowMultipleLines: true } }, { name: 'EffectivenessDate', text: {} }, { name: 'EffectivenessBy', text: {} },
      { name: 'AiAssisted', boolean: {} }, { name: 'AiReviewer', text: {} },
      /* Optional address for the person named in Owner, so the scheduled
         monitor can chase them directly instead of only telling the ISMS
         manager. Deliberately separate from Owner rather than replacing
         it: an owner is often a team or an external party with no mailbox
         in this tenant, and a free-text owner has to keep working. */
      { name: 'OwnerEmail', text: {} }
    ],
    /* Chronological, append-only progress log — one row per dated update
       against an action, each with its own note, its own optional
       evidence link, and the action's status as of that entry. This is
       the "show an auditor progress" register: the Actions list itself
       only ever holds the CURRENT status and the LATEST evidence link —
       a single-slot field that a second update silently overwrites, no
       different from any other "last write wins" column. An auditor
       asking "walk me through how this got remediated" needs the story,
       not just the ending.

       Deliberately its own list rather than a JSON blob on the action
       (the pattern used for a scan's Detail or a review's Inputs) —
       every other genuinely GROWING, append-over-time history in this
       app (AuditLog, Training, Attestations) already gets its own list;
       the JSON-blob pattern here is only ever used for a single owner's
       structured content replaced wholesale on edit, never an
       indefinitely-growing log several different people add to over an
       action's lifetime. Rows are never edited or deleted once written
       — same immutability the audit log already relies on for its own
       credibility; a correction is a new row, not a rewritten one. */
    ActionUpdates: [
      { name: 'RefId', text: {} }, { name: 'ActionRef', text: {} }, { name: 'UpdateDate', text: {} },
      { name: 'Note', text: { allowMultipleLines: true } }, { name: 'EvidenceUrl', text: {} },
      /* UpdatedBy, not Author: Author is SharePoint's own built-in
         "Created By" field and is read-only, so every update written with
         Author failed ("Field 'Author' is read-only"). Existing tenants
         get UpdatedBy added by reconcileColumns() on their next load. */
      { name: 'Status', text: {} }, { name: 'UpdatedBy', text: {} }
    ],
    Controls: [
      { name: 'Code', text: {} }, { name: 'Framework', text: {} }, { name: 'Applicable', boolean: {} }, { name: 'Status', text: {} },
      { name: 'Owner', text: {} }, { name: 'MapsTo', text: {} }, { name: 'Justification', text: { allowMultipleLines: true } },
      { name: 'LastVerified', text: {} }, { name: 'EvidenceUrl', text: {} }, { name: 'VerifiedBy', text: {} },
      /* A written justification for INCLUSION (an imported SoA's), kept
         apart from Justification, which is the exclusion reason. */
      { name: 'InclusionNote', text: { allowMultipleLines: true } }
    ],
    /* Deliberately its own list, not more rows in Controls — see
       window.CLAUSE_DEFS's comment for why a clause and an Annex A
       control cannot share a schema: no Applicable, no MapsTo,
       no Justification, because none of those have meaning for a
       requirement that can never be excluded. */
    Clauses: [
      { name: 'Code', text: {} }, { name: 'Framework', text: {} }, { name: 'Status', text: {} },
      { name: 'Owner', text: {} }, { name: 'LastVerified', text: {} }, { name: 'EvidenceUrl', text: {} },
      { name: 'VerifiedBy', text: {} },
      /* Who confirmed each clause requirement Checkpoint cannot see
         for itself, and where the evidence is — JSON, keyed by
         requirement id (CheckpointLib.CLAUSE_REQUIREMENTS). */
      { name: 'Requirements', text: { allowMultipleLines: true } }
    ],
    Scans: [
      { name: 'ScanDate', text: {} }, { name: 'Score', number: {} }, { name: 'Detail', text: { allowMultipleLines: true } }
    ],
    /* Per-check disposition — how THIS tenant satisfies a posture check
       that Checkpoint cannot verify for itself.

       Checkpoint scores the Microsoft stack. A tenant meeting the same
       control with something else (CrowdStrike rather than Defender,
       OneTrust rather than Priva) would otherwise fail that check
       forever, with no way to say so — the score would punish them for
       a control they actually hold, and the risk proposal would come
       back on every single scan. This list is how they say so.

       A check with no row here is 'microsoft': scanned normally, scored
       normally. That's the default and the overwhelming majority.

       Deliberately NOT merged into the Settings key/value list: these
       rows carry an owner, a justification and a review date, they are
       read per-check on every score computation, and an auditor will
       want to enumerate them as a set. That's a register, not a
       setting. Same reasoning that gave Vendors and AISystems their own
       lists rather than a JSON blob.

       ReviewDue is what stops this becoming a blindfold. An override
       with no expiry is a permanent hole in the posture score that
       nobody revisits — see lib.js's checkResult(), which lapses the
       override once ReviewDue passes and lets the real scan result
       through again. */
    CheckDispositions: [
      { name: 'CheckId', text: {} }, { name: 'Disposition', text: {} }, { name: 'AlternativeTool', text: {} },
      { name: 'Justification', text: { allowMultipleLines: true } }, { name: 'EvidenceUrl', text: {} },
      { name: 'Owner', text: {} }, { name: 'LastVerified', text: {} }, { name: 'ReviewDue', text: {} }
    ],
    Activity: [
      { name: 'Message', text: { allowMultipleLines: true } }, { name: 'EntryDate', text: {} }
    ],
    Entitlements: [
      { name: 'FrameworkId', text: {} }, { name: 'Enabled', boolean: {} }
    ],
    Settings: [
      /* allowMultipleLines: SharePoint's default single-line text column
         caps at 255 characters — too small for entitlementFile's signed
         JSON (now including per-module content-pack keys) or
         clientLogoUrl's data: URI (a small logo, base64-encoded — see
         App.uploadClientLogo() in app.js for why it has to be a data:
         URI rather than a plain link). Multiple-lines-of-text columns
         support tens of thousands of characters instead. */
      { name: 'SettingKey', text: {} }, { name: 'SettingValue', text: { allowMultipleLines: true } }
    ],
    /* Incident register — ISO 27001 A.5.24-A.5.28 (planning & preparation,
       assessment, response, learning, evidence). Deliberately not
       limited to security incidents Microsoft Defender already detects
       — the register exists precisely for what Defender cannot see: a
       misdirected email, a lost laptop, a supplier's own breach
       notification, a physical break-in. A Defender-detected incident
       can be logged here too (DiscoveredVia records that), so this is
       the one place an auditor is shown everything, not a duplicate of
       Defender's own console.

       The notifiable-breach fields exist because a security incident
       and a reportable privacy breach are frequently the same event
       assessed two different ways — IsPrivacyBreach/AssessmentDueDate/
       NotifiedRegulator/NotifiedIndividuals let one incident carry both
       assessments rather than forcing a second record. AssessmentDueDate
       is computed client-side as DetectedDate + 30 days, mirroring the
       Privacy Act 1988's assessment clock covered in the privacy
       training course — not a legal deadline for every jurisdiction,
       but a sane default that is always visible and never silently
       missed. */
    Incidents: [
      { name: 'RefId', text: {} }, { name: 'Title', text: {} },
      { name: 'Category', text: {} }, { name: 'Severity', text: {} },
      { name: 'DetectedDate', text: {} }, { name: 'OccurredDate', text: {} },
      { name: 'ReportedBy', text: {} }, { name: 'DiscoveredVia', text: {} },
      { name: 'Description', text: { allowMultipleLines: true } },
      { name: 'AffectedSystems', text: { allowMultipleLines: true } },
      { name: 'Status', text: {} },
      { name: 'ContainmentActions', text: { allowMultipleLines: true } },
      { name: 'RootCause', text: { allowMultipleLines: true } },
      { name: 'LessonsLearned', text: { allowMultipleLines: true } },
      { name: 'ActionRefs', text: {} }, { name: 'EvidenceUrl', text: {} }, { name: 'RiskRefs', text: {} },
      { name: 'IsPrivacyBreach', boolean: {} },
      { name: 'AssessmentDueDate', text: {} }, { name: 'AssessmentNote', text: { allowMultipleLines: true } },
      { name: 'AssessmentComplete', boolean: {} },
      { name: 'NotifiedRegulator', boolean: {} }, { name: 'NotifiedRegulatorDate', text: {} },
      { name: 'NotifiedIndividuals', boolean: {} }, { name: 'NotifiedIndividualsDate', text: {} },
      { name: 'ClosedDate', text: {} }, { name: 'ContainedDate', text: {} },
      // 1.308.3: the supplier (VEN-nnn) involved in the incident, if any.
      { name: 'SupplierRef', text: {} }
    ],
    Audits: [
      { name: 'RefId', text: {} }, { name: 'Framework', text: {} }, { name: 'Scope', text: {} },
      { name: 'Auditor', text: {} }, { name: 'PlannedDate', text: {} }, { name: 'CompletedDate', text: {} },
      { name: 'Status', text: {} }, { name: 'Summary', text: { allowMultipleLines: true } }, { name: 'FindingRefs', text: {} },
      { name: 'Results', text: { allowMultipleLines: true } }
    ],
    Reviews: [
      { name: 'RefId', text: {} }, { name: 'ReviewDate', text: {} }, { name: 'Attendees', text: {} },
      { name: 'Inputs', text: { allowMultipleLines: true } }, { name: 'Decisions', text: { allowMultipleLines: true } },
      { name: 'NextDue', text: {} },
      /* The structured record (JSON, see CheckpointLib.parseReviewRecord):
         chair, each input's discussion, the suitability / adequacy /
         effectiveness conclusion, outputs, actions raised and sign-off. */
      { name: 'Record', text: { allowMultipleLines: true } }
    ],
    /* Information security objectives, ISO 27001 Clause 6.2 — measurable,
       owned, dated targets ("reduce phishing click rate to under 3% by
       Q4", not just "improve security awareness"). Title carries the
       objective itself; Metric/Target are what "measurable" means in
       practice — what's tracked and what counts as met. */
    Objectives: [
      { name: 'RefId', text: {} }, { name: 'Metric', text: {} }, { name: 'Target', text: {} },
      { name: 'Owner', text: {} }, { name: 'DueDate', text: {} }, { name: 'Status', text: {} },
      { name: 'ProgressNotes', text: { allowMultipleLines: true } },
      { name: 'Resources', text: { allowMultipleLines: true } },
      /* What it protects: any of C, I, A, comma-separated. */
      { name: 'Cia', text: {} }
    ],
    /* Information asset register, ISO 27001 A.5.9. Title carries the
       asset name. Source/SourceId key rows synced from Microsoft 365
       (Intune, Entra, SharePoint) or the Vendor register so a re-sync
       updates them in place; manual rows have Source 'Manual'. See
       lib.js's mergeDiscoveredAssets() for what a sync may overwrite. */
    Assets: [
      { name: 'RefId', text: {} }, { name: 'AssetType', text: {} }, { name: 'Owner', text: {} },
      { name: 'Classification', text: {} }, { name: 'Criticality', text: {} }, { name: 'Location', text: {} },
      { name: 'Source', text: {} }, { name: 'SourceId', text: {} }, { name: 'Status', text: {} },
      { name: 'LastSynced', text: {} }, { name: 'LastReviewed', text: {} }, { name: 'Notes', text: { allowMultipleLines: true } },
      /* JSON { date, reason, method, evidenceUrl, by, note } once retired (A.7.14). */
      { name: 'Retirement', text: { allowMultipleLines: true } },
      /* JSON { reason, by, date } when marked not in scope: an asset the
         ISMS does not cover, with the reason an auditor reads. */
      { name: 'Scope', text: { allowMultipleLines: true } }
    ],
    /* Legal, statutory, regulatory and contractual requirements, ISO
       27001 A.5.31 / Clause 4.2. Title carries the requirement's name;
       Controls lists the control codes it drives, which is what lets the
       SoA cite it as a justification for including those controls. */
    LegalRegister: [
      { name: 'RefId', text: {} }, { name: 'ReqType', text: {} }, { name: 'Jurisdiction', text: {} },
      { name: 'Requirement', text: { allowMultipleLines: true } }, { name: 'Applies', text: {} },
      { name: 'Owner', text: {} }, { name: 'Controls', text: {} }, { name: 'LastReviewed', text: {} },
      { name: 'Notes', text: { allowMultipleLines: true } }
    ],
    /* Records of processing (ISO/IEC 27701:2025 A.1.2.x/A.1.5.x and
       A.2.2.7, the Privacy Act's APPs): one row per processing
       activity. Title carries the activity. Consent and Pia are JSON
       objects (how consent is obtained, recorded and withdrawn; the
       privacy impact assessment) for the same reason AISystems keeps
       its assessment in one column: the shape can grow without a
       schema migration. Recipients/Systems carry supplier and asset
       IDs so the record links to those registers. */
    ProcessingActivities: [
      { name: 'RefId', text: {} }, { name: 'Role', text: {} },
      { name: 'Purpose', text: { allowMultipleLines: true } }, { name: 'LawfulBasis', text: {} },
      { name: 'Individuals', text: { allowMultipleLines: true } }, { name: 'DataCategories', text: { allowMultipleLines: true } },
      { name: 'Sensitive', text: {} }, { name: 'Sources', text: { allowMultipleLines: true } },
      { name: 'Recipients', text: {} }, { name: 'RecipientNotes', text: { allowMultipleLines: true } },
      { name: 'Transfers', text: {} }, { name: 'TransferBasis', text: { allowMultipleLines: true } },
      { name: 'Retention', text: { allowMultipleLines: true } }, { name: 'Systems', text: {} },
      { name: 'Owner', text: {} }, { name: 'LastReviewed', text: {} },
      { name: 'Consent', text: { allowMultipleLines: true } }, { name: 'Pia', text: { allowMultipleLines: true } },
      { name: 'Notes', text: { allowMultipleLines: true } }
    ],
    /* Privacy requests from individuals (access, correction, deletion,
       objection, consent withdrawal, complaints) — ISO 27701 A.1.3.x,
       APPs 12 and 13. Title carries a reference, never the person's
       details: the request itself lives in the client's own system. */
    PrivacyRequests: [
      { name: 'RefId', text: {} }, { name: 'ReqType', text: {} }, { name: 'Received', text: {} },
      { name: 'DueDate', text: {} }, { name: 'Status', text: {} }, { name: 'IdentityVerified', text: {} },
      { name: 'Activities', text: {} }, { name: 'Owner', text: {} }, { name: 'ClosedDate', text: {} },
      { name: 'Outcome', text: { allowMultipleLines: true } }, { name: 'Notes', text: { allowMultipleLines: true } }
    ],
    /* Security questionnaire answer library — answers a practitioner has
       reviewed and approved, reused the next time a customer asks the
       same thing (see lib.js's assessQuestion()). Title carries the
       question. Verdict records what the EVIDENCE said at approval, so a
       later reuse can flag that the evidence has since changed. */
    Answers: [
      { name: 'RefId', text: {} }, { name: 'Answer', text: { allowMultipleLines: true } },
      { name: 'Verdict', text: {} }, { name: 'Topics', text: {} },
      { name: 'ApprovedBy', text: {} }, { name: 'ApprovedDate', text: {} }, { name: 'TimesUsed', text: {} }
    ],
    Calendar: [
      { name: 'RefId', text: {} }, { name: 'Category', text: {} }, { name: 'Frequency', text: {} },
      { name: 'NextDue', text: {} }, { name: 'LastCompleted', text: {} }, { name: 'Owner', text: {} },
      { name: 'Notes', text: { allowMultipleLines: true } }, { name: 'Status', text: {} }
    ],
    AuditLog: [
      { name: 'Actor', text: {} }, { name: 'ActorId', text: {} }, { name: 'Action', text: {} },
      { name: 'TargetType', text: {} }, { name: 'TargetId', text: {} },
      { name: 'Before', text: { allowMultipleLines: true } }, { name: 'After', text: { allowMultipleLines: true } },
      { name: 'EntryDateTime', text: {} },
      /* Integrity chain (CheckpointLib.auditEntryHash) -- each entry
         carries the hash of the one before it, so an entry edited or
         removed after the fact breaks every hash that follows. Entries
         written before this existed simply have neither field and are
         reported as "unchained", never as altered. */
      { name: 'EntryHash', text: {} }, { name: 'PrevHash', text: {} }
    ],
    /* Written by the browser (Acknowledged only) and by the scheduled
       Azure Function/Logic App monitor (everything else) — see
       azure/README.md. A row here means a check that scored 'pass' on
       the previous scan scored 'fail' on this one; anything less sharp
       (e.g. pass -> review) stays visible on the normal scan checklist
       without paging anyone. */
    /* Tickets in Planner, Jira or ServiceNow that work an action
       (POWER-AUTOMATE.md, flows 5 to 7). Written by the client's own
       Power Automate flow, never by Checkpoint's registers: Checkpoint
       reads these and offers to close an action whose ticket is done,
       through its own audited path. Title holds the ticket key. */
    /* Requests from the certification auditor during an audit (the
       "provided by client" list): logged and answered by a
       practitioner, read by the auditor in the Auditor guide. */
    AuditRequests: [
      { name: 'RefId', text: {} }, { name: 'Request', text: { allowMultipleLines: true } },
      { name: 'RequestedBy', text: {} }, { name: 'Requested', text: {} }, { name: 'DueDate', text: {} },
      { name: 'Owner', text: {} }, { name: 'Status', text: {} },
      { name: 'Response', text: { allowMultipleLines: true } }, { name: 'EvidenceUrl', text: {} },
      { name: 'AnsweredDate', text: {} }
    ],
    TicketLinks: [
      { name: 'ActionRef', text: {} }, { name: 'System', text: {} },
      { name: 'TicketUrl', text: {} }, { name: 'TicketStatus', text: {} },
      { name: 'UpdatedAt', text: {} }
    ],
    Alerts: [
      { name: 'CheckId', text: {} }, { name: 'CheckLabel', text: {} },
      { name: 'PreviousStatus', text: {} }, { name: 'NewStatus', text: {} },
      { name: 'Note', text: { allowMultipleLines: true } }, { name: 'DetectedDate', text: {} },
      { name: 'Acknowledged', boolean: {} }
    ],
    Vendors: [
      { name: 'RefId', text: {} }, { name: 'Service', text: {} },
      { name: 'DataAccessed', text: { allowMultipleLines: true } },
      { name: 'Criticality', text: {} }, { name: 'ReviewStatus', text: {} },
      { name: 'LastReviewed', text: {} }, { name: 'NextReviewDue', text: {} },
      { name: 'Certifications', text: {} }, { name: 'Owner', text: {} },
      { name: 'Notes', text: { allowMultipleLines: true } }, { name: 'ContactEmail', text: {} },
      { name: 'Controls', text: {} }, { name: 'RiskRefs', text: {} },
      { name: 'QuestionnaireStatus', text: {} }, { name: 'QuestionnaireSentDate', text: {} },
      { name: 'QuestionnaireAnswers', text: { allowMultipleLines: true } }, { name: 'QuestionnaireReceivedDate', text: {} },
      { name: 'CalRef', text: {} }, { name: 'PublicListed', boolean: {} },
      { name: 'DataCategories', text: {} }, { name: 'CertExpiryDate', text: {} },
      /* Tiering answers (JSON: prod, personal, confidential, hard) that
         set the criticality; whether a contract with security terms and
         a data processing agreement are in place; and the Microsoft 365
         applications this vendor supplies (from discovery). */
      { name: 'Tier', text: {} }, { name: 'ContractInPlace', boolean: {} }, { name: 'DpaInPlace', boolean: {} },
      // SOC 2 (1.165.0): whether this supplier is a subservice organisation
      // in the SOC 2 report ('Carved out' or 'Inclusive'), and the
      // complementary subservice organisation controls (CSOCs) relied on.
      { name: 'Subservice', text: {} }, { name: 'Csocs', text: { allowMultipleLines: true } },
      { name: 'Apps', text: { allowMultipleLines: true } },
      // 1.308.3: JSON holding the exit plan and, once a supplier is ended, the end date, access, data and reason. Blank on every existing row.
      { name: 'Exit', text: { allowMultipleLines: true } }
    ],
    /* AI Governance (ISO 42001) — only shown/populated while iso42001 is
       entitled (app.js gates the nav item, the register view, and the
       scan-time discovery step on that same flag). SpId links a row
       back to the Entra service principal automated discovery found it
       from; empty for a manually-added system. */
    /* Per-employee policy attestation (A.5.1 "policies … communicated to
       and acknowledged by relevant personnel", A.6.3, and SOC 2 CC1.4 /
       CC2.2). One row per person per campaign — an auditor samples
       individuals, not aggregates, so the evidence has to be
       row-per-person with a real date against a real UPN.

       DocVersion is denormalised onto the row deliberately: an
       acknowledgement is of a SPECIFIC version of a document. Reissue
       the policy at v2.0 and the v1.3 acknowledgements stay true
       statements about v1.3 rather than silently re-pointing at text
       nobody agreed to.

       Written by ordinary employees, not just practitioners (see
       App.acknowledgeAttestation) — the one list in this schema that
       needs Contribute for the wider staff population. SETUP.md's
       attestation section covers the permission grant. */
    Attestations: [
      { name: 'RefId', text: {} }, { name: 'Campaign', text: {} },
      { name: 'DocName', text: {} }, { name: 'DocVersion', text: {} }, { name: 'DocUrl', text: {} },
      { name: 'UserUpn', text: {} }, { name: 'UserName', text: {} },
      /* The person's Microsoft account ID when assigned, so a later change of sign-in name or alias cannot lose their record. */
      { name: 'UserId', text: {} },
      { name: 'AssignedDate', text: {} }, { name: 'AcknowledgedDate', text: {} },
      { name: 'Status', text: {} }, { name: 'Note', text: { allowMultipleLines: true } }
    ],
    /* Awareness & competence training completion (A.6.3, ISO 27001
       Clause 7.2/7.3, SOC 2 CC1.4, NIST PR.AT — and ISO 42001's own
       7.2/7.3 for the AI course).

       Kept separate from Attestations rather than folded into it with a
       "kind" column, because the evidence genuinely differs: an
       attestation says a named person agreed to a named version of a
       document, and a training record says a named person demonstrated
       comprehension, with a score and an attempt count. Overloading one
       list's DocName/DocVersion to mean "course" would make both harder
       to read in SharePoint and at audit. The two share their CODE —
       audience resolution, campaign roll-up, reminders — not their
       schema.

       Score/Attempts are stored because a course everybody passes
       first time and a course everybody needs four attempts at are
       telling you different things about the course, and that is worth
       knowing before an auditor asks why comprehension is low.

       Written by ordinary employees, same as Attestations — see
       SETUP.md §5b for the permission grant. */
    Training: [
      { name: 'RefId', text: {} }, { name: 'Campaign', text: {} },
      { name: 'CourseId', text: {} }, { name: 'CourseTitle', text: {} }, { name: 'CourseVersion', text: {} },
      { name: 'UserUpn', text: {} }, { name: 'UserName', text: {} },
      /* The person's Microsoft account ID when assigned (see Attestations). */
      { name: 'UserId', text: {} },
      { name: 'AssignedDate', text: {} }, { name: 'DueDate', text: {} }, { name: 'CompletedDate', text: {} },
      { name: 'Status', text: {} }, { name: 'Score', text: {} }, { name: 'Attempts', number: {} },
      { name: 'Source', text: {} }, { name: 'Note', text: { allowMultipleLines: true } },
      /* How it was completed (Online, 5-minute, Toolbox talk) and one line
         per quiz attempt, "YYYY-MM-DD:id+,id-", for per-question miss rates. */
      { name: 'Method', text: {} }, { name: 'QuizLog', text: { allowMultipleLines: true } }
    ],
    /* Edited policy content — the source of truth for a generated
       document's words, once anyone has changed them.

       A generated policy is a RENDERING of structured content, so the
       editable thing is the content, not the HTML file. Keeping the
       edits here means the document can be regenerated at any time —
       on approval, after a version bump, after a branding change, or
       after the shipped template itself improves — without losing what
       the practitioner wrote. Editing the HTML in SharePoint instead
       would be destroyed by the very next regeneration, which is
       exactly the defect this list closes.

       Content is one JSON blob rather than a column per field because
       the shape is nested (statements carry a rule and a reason, roles
       carry a role and a responsibility) and because the template
       schema will keep growing — a column per field would need a
       schema migration every time it did.

       Keyed by DocName, the filename, which is already the identity
       every other part of this app uses for a generated document. */
    PolicyDrafts: [
      { name: 'DocName', text: {} }, { name: 'TplId', text: {} },
      { name: 'Content', text: { allowMultipleLines: true } },
      { name: 'UpdatedBy', text: {} }, { name: 'UpdatedDate', text: {} }
    ],
    AISystems: [
      { name: 'RefId', text: {} }, { name: 'Purpose', text: { allowMultipleLines: true } },
      { name: 'Owner', text: {} }, { name: 'DataSources', text: { allowMultipleLines: true } },
      { name: 'ModelType', text: {} }, { name: 'Vendor', text: {} }, { name: 'RiskTier', text: {} },
      { name: 'ImpactAssessmentStatus', text: {} }, { name: 'HumanOversight', text: { allowMultipleLines: true } },
      { name: 'LastReviewed', text: {} }, { name: 'SpId', text: {} },
      // Annex A detail (1.164.0): intended use (A.9.4), data provenance
      // (A.7.5), the organisation's role and the provider/customer split
      // of responsibilities (A.10.2), and the structured impact
      // assessment (A.5.2-A.5.5, guided by ISO/IEC 42005:2025) as one
      // JSON column for the same reason as AiActAnswers below.
      { name: 'IntendedUse', text: { allowMultipleLines: true } }, { name: 'DataProvenance', text: { allowMultipleLines: true } },
      { name: 'OrgRole', text: {} }, { name: 'Responsibilities', text: { allowMultipleLines: true } },
      { name: 'ImpactAssessment', text: { allowMultipleLines: true } },
      // JSON-serialised { [questionId]: bool } from the EU AI Act
      // questionnaire — same "one text column, JSON blob" shape as
      // PolicyDrafts' Content column, for the same reason: the question
      // set can grow (the Act itself is still being amended) without a
      // schema migration every time it does.
      { name: 'AiActAnswers', text: { allowMultipleLines: true } }
    ]
  };

  /* A second, internal-only console's own data used to be provisioned
     and read from here too — moved entirely to a separate directory's
     own bundle (a distinct entry point, loaded by nothing under this
     directory) so this client-facing bundle ships none of that code.
     That bundle talks to Graph directly (window.Graph.g()/gAll(), the
     same primitives this file itself is built on) rather than sharing
     this closure's private state. */

  function listName(k) { return CONFIG.listPrefix + ' ' + k; }

  var provisionOpts = { scopes: window.CHECKPOINT_CONFIG.scopesProvision };

  /* The site and its list of lists are looked up once per sign-in, not
     once by each step that needs them (the onboarding probe, the
     activation read and the load each used to). Keyed on the configured
     site, so switching sites looks again; a list Checkpoint creates
     clears the cache. */
  var _siteFor = null, _listsCache = null, _settingsCache = null;
  async function resolveSite() {
    if (siteId && _siteFor === CONFIG.site) return;
    await resolveSiteFresh();
    _siteFor = CONFIG.site;
  }
  async function siteLists() {
    if (_listsCache && _listsCache.site === siteId && Date.now() - _listsCache.at < 30000) return _listsCache.rows;
    var rows = await Graph.gAll('/sites/' + siteId + '/lists?$select=id,displayName&$top=200', provisionOpts);
    _listsCache = { site: siteId, at: Date.now(), rows: rows };
    return rows;
  }
  /* The Settings rows read by the onboarding probe, reused by the
     activation read straight after it. */
  async function settingsRowsShortLived() {
    if (_settingsCache && _settingsCache.list === lists.Settings && Date.now() - _settingsCache.at < 60000) return _settingsCache.rows;
    var rows = await items('Settings');
    _settingsCache = { list: lists.Settings, at: Date.now(), rows: rows };
    return rows;
  }
  async function resolveSiteFresh() {
    if (CONFIG.site === 'root') {
      var rootSite = await Graph.g('/sites/root?$select=id,webUrl', provisionOpts);
      siteId = rootSite.id;
      resolvedHost = rootSite.webUrl.replace(/^https:\/\//, '').split('/')[0];
    } else {
      var host = (await Graph.g('/sites/root?$select=siteCollection,webUrl', provisionOpts)).webUrl.replace(/^https:\/\//, '').split('/')[0];
      siteId = (await Graph.g('/sites/' + host + ':' + CONFIG.site + '?$select=id', provisionOpts)).id;
      resolvedHost = host;
    }
  }

  /* Read-only — resolves the configured site and looks for an existing
     "Checkpoint Settings" list without creating anything (unlike
     ensureLists/seedControls). Used by the onboarding wizard to decide,
     right after sign-in, whether this tenant has already completed
     setup — before ever provisioning a single list. Any failure (site
     doesn't resolve, list doesn't exist yet, no onboardedDate row) is
     treated as "not onboarded", the safe default: worst case, an
     already-onboarded tenant sees the wizard again, re-probes at step 3
     and lands straight back on the dashboard once site+frameworks are
     confirmed — no data is ever duplicated or lost, since every write
     downstream of this is the same idempotent self-heal path
     (reconcileControls, seedEntitlements, etc.) the app already relies
     on elsewhere. */
  async function probeOnboardingState() {
    try {
      await resolveSite();
      var existing = await siteLists();
      var settingsList = existing.find(function (l) { return l.displayName === listName('Settings'); });
      if (!settingsList) return { onboarded: false };
      lists.Settings = settingsList.id;
      var rows = await settingsRowsShortLived();
      var row = rows.find(function (i) { return i.fields.SettingKey === 'onboardedDate'; });
      return { onboarded: !!(row && row.fields.SettingValue) };
    } catch (e) {
      return { onboarded: false };
    }
  }

  /* Read-only: finds every site in this tenant that already holds an
     onboarded Checkpoint, for a browser with no remembered site (see
     sitePathsFromSearchHits() in lib.js for why that matters). Searches
     for the Settings list by name, then confirms each candidate with
     probeOnboardingState() so a stray list of the same name, or one
     from an abandoned setup, is never picked. CONFIG.site is restored
     before returning; the caller decides what to use. Search needs
     SharePoint read access and can lag a new site by a few minutes, so
     any failure returns [] and the caller falls back to the wizard,
     exactly as before. */
  async function discoverOnboardedSites() {
    var original = CONFIG.site;
    try {
      var host = (await Graph.g('/sites/root?$select=webUrl', provisionOpts)).webUrl.replace(/^https:\/\//, '').split('/')[0];
      var res = await Graph.g('/search/query', Object.assign({ method: 'POST', body: {
        requests: [{ entityTypes: ['list'], query: { queryString: '"' + listName('Settings') + '"' }, from: 0, size: 25 }]
      } }, provisionOpts));
      var hits = [];
      ((res && res.value) || []).forEach(function (v) {
        (v.hitsContainers || []).forEach(function (c) { hits = hits.concat(c.hits || []); });
      });
      var paths = window.CheckpointLib.sitePathsFromSearchHits(hits, listName('Settings'), host);
      var found = [];
      for (var i = 0; i < paths.length; i++) {
        CONFIG.site = paths[i];
        var probe = await probeOnboardingState();
        if (probe.onboarded) found.push(paths[i]);
      }
      return found;
    } catch (e) {
      return [];
    } finally {
      CONFIG.site = original;
    }
  }

  /* Read-only sibling of probeOnboardingState() — resolves the site and
     reads the Settings list's cached activation blob (if any) WITHOUT
     provisioning anything. Used by app.js at the very top of every live
     load, before Store.load() runs, so it can Ed25519-verify the cached
     activation and set window.CHECKPOINT_ACTIVATION *before*
     ensureLists() might need that flag to self-heal a missing list —
     for the overwhelmingly common case (a fully up to date tenant, no
     list actually missing) this is the only activation-related read
     that happens at all; ensureLists() never even looks at the flag.
     app.js's resolveBestActivation() treats this raw text as only ONE
     of two independent candidates (the other being this browser's own
     localStorage) — if this returns { raw: null } (Settings list
     missing, unreadable, or never written), a verified local copy is
     still enough on its own to authorise provisioning below; neither
     store depends on the other existing first. */
  async function readCachedActivation() {
    try {
      await resolveSite();
      var existing = await siteLists();
      var settingsList = existing.find(function (l) { return l.displayName === listName('Settings'); });
      if (!settingsList) return { raw: null };
      lists.Settings = settingsList.id;
      var rows = await settingsRowsShortLived();
      var row = rows.find(function (i) { return i.fields.SettingKey === 'entitlementFile'; });
      return { raw: (row && row.fields.SettingValue) || null };
    } catch (e) {
      return { raw: null };
    }
  }

  /* Validates a candidate '/sites/...' path resolves to a real site,
     WITHOUT committing to it — the wizard's site-selection step calls
     this before setting CONFIG.site, so a typo'd path never reaches
     resolveSite()/ensureLists() and never creates anything at the
     wrong location. Same call shape resolveSite() itself uses for a
     non-root path; throws (site not found / no access) exactly like
     any other failed Graph.g() call, left for the caller to catch. */
  async function validateSitePath(path) {
    var host = (await Graph.g('/sites/root?$select=siteCollection,webUrl', provisionOpts)).webUrl.replace(/^https:\/\//, '').split('/')[0];
    var site = await Graph.g('/sites/' + host + ':' + path + '?$select=id,displayName,webUrl', provisionOpts);
    return { id: site.id, name: site.displayName, url: site.webUrl };
  }

  var docLibraryId = null, docDriveId = null;
  /* Staff session (see Graph.detectRole): reads only what My tasks, policy
     acknowledgement and training need. Everyone else loads every register
     exactly as before. */
  var staffMode = false;
  var STAFF_KEYS = ['Entitlements', 'Attestations', 'Training'];
  /* The small list staff read instead of Settings (1.310.5). Settings stays the only source of truth: the app never
     reads a setting back from here. Only these named values are ever copied, so a setting added later (a webhook
     address, an approver, an auditor window, a pending request) can never reach this list by accident. */
  var STAFF_INFO_KEY = 'StaffInfo', STAFF_INFO_MARK = 'copiedAt';
  var STAFF_INFO_ALLOW = ['entitlementFile', 'lightTheme', 'clientLogoUrl', 'partnerLogoUrl', 'partnerName', 'clientDisplayName', 'clientBrandColor', 'trainingProfile'];
  var STAFF_INFO_COLUMNS = [{ name: 'SettingKey', text: {} }, { name: 'SettingValue', text: { allowMultipleLines: true } }];

  /* Refuses to create a single new SharePoint list unless a verified
     activation for THIS tenant is in memory (window.CHECKPOINT_ACTIVATION,
     set by app.js after Ed25519-verifying an activation file's signature
     and tenant binding — see app.js's "signed activation" section for
     the full design). Deliberately does NOT gate reading/self-healing
     lists that already exist — a fully-provisioned, already-active
     tenant reloading the app must keep working even before this
     session has re-verified anything, since re-verification itself
     needs to read the cached activation out of the Settings list this
     same function is responsible for not blocking. Only actual list
     CREATION — true first-run provisioning, or a self-heal adding a
     list a newer Checkpoint version introduced — requires the
     in-memory flag, which is why the check sits here (immediately
     before the one line that issues a creating POST) rather than at
     the top of this function or of Store.load(). */
  function assertActivationAuthorizesProvisioning(name) {
    if (!window.CHECKPOINT_ACTIVATION || !window.CHECKPOINT_ACTIVATION.verified) {
      throw new Error('Provisioning is blocked: "' + name + '" doesn\'t exist yet in this tenant, and creating it requires a verified Compliance365 activation — see the Frameworks/Settings view.');
    }
  }

  /* StaffInfo is optional: it is created the first time a person who is allowed to create lists opens Checkpoint, and
     everything works without it. A person who cannot create it (not an owner) simply leaves it for the next owner. */
  async function ensureStaffInfoList() {
    try {
      var existing = await siteLists();
      var found = existing.find(function (l) { return l.displayName === listName(STAFF_INFO_KEY); });
      if (found) { lists[STAFF_INFO_KEY] = found.id; return; }
      assertActivationAuthorizesProvisioning(listName(STAFF_INFO_KEY));
      var created = await Graph.g('/sites/' + siteId + '/lists', {
        method: 'POST', body: { displayName: listName(STAFF_INFO_KEY), columns: STAFF_INFO_COLUMNS, list: { template: 'genericList' } },
        scopes: CONFIG.scopesProvision
      });
      lists[STAFF_INFO_KEY] = created.id;
      _listsCache = null;
    } catch (e) { /* optional: not allowed here, or not ready; staff then read the Settings list as before */ }
  }
  /* Copies the named values from Settings into StaffInfo (one way only). Best effort: a failure changes nothing else. */
  var _staffInfoBusy = false, _staffInfoAgain = false;
  async function syncStaffInfo() {
    if (staffMode || !lists[STAFF_INFO_KEY] || !S || !S.settings) return;
    if (_staffInfoBusy) { _staffInfoAgain = true; return; }
    _staffInfoBusy = true;
    try {
      var rows = await items(STAFF_INFO_KEY);
      var have = {};
      rows.forEach(function (r) { if (r.fields && r.fields.SettingKey) have[r.fields.SettingKey] = r; });
      var changed = false;
      for (var i = 0; i < STAFF_INFO_ALLOW.length; i++) {
        var key = STAFF_INFO_ALLOW[i];
        var want = S.settings[key] === undefined || S.settings[key] === null ? '' : String(S.settings[key]);
        if (have[key]) { if (String(have[key].fields.SettingValue || '') !== want) { await patchItem(STAFF_INFO_KEY, have[key].id, { SettingValue: want }); changed = true; } }
        else if (want !== '') { await addItem(STAFF_INFO_KEY, { Title: key, SettingKey: key, SettingValue: want }); changed = true; }
      }
      /* A marker row says the copy has been made (a blank licence file is a valid copy of a blank one). */
      var stamp = new Date().toISOString();
      if (!have[STAFF_INFO_MARK]) await addItem(STAFF_INFO_KEY, { Title: STAFF_INFO_MARK, SettingKey: STAFF_INFO_MARK, SettingValue: stamp });
      else if (changed) await patchItem(STAFF_INFO_KEY, have[STAFF_INFO_MARK].id, { SettingValue: stamp });
    } catch (e) { /* the staff view falls back to Settings */ }
    finally { _staffInfoBusy = false; if (_staffInfoAgain) { _staffInfoAgain = false; syncStaffInfo(); } }
  }
  /* What a staff session knows of the settings: StaffInfo if it holds the licence file, else the allow-listed values of
     Settings. A person who can read neither gets a plain message, not an endless "Loading". */
  async function readStaffSettingsRows() {
    function allowed(rows) { return (rows || []).filter(function (r) { return r.fields && STAFF_INFO_ALLOW.indexOf(r.fields.SettingKey) >= 0; }); }
    if (lists[STAFF_INFO_KEY]) {
      try {
        var raw = await items(STAFF_INFO_KEY);
        if (raw.some(function (r) { return r.fields && r.fields.SettingKey === STAFF_INFO_MARK; })) return allowed(raw);
      } catch (e) { if (!(e && e.status === 403)) throw e; }
    }
    try { return allowed(await items('Settings')); }
    catch (e) {
      if (e && e.status === 403) { var b = new Error('This account cannot read the information Checkpoint needs.'); b.staffBlocked = true; b.status = 403; throw b; }
      throw e;
    }
  }

  /* Staff sessions never create or repair anything: they only look up the
     lists they are allowed to read. SharePoint hides lists a person cannot
     open, so a missing list is simply absent here. */
  async function findListsReadOnly() {
    var existing = await siteLists();
    for (var k in DEFS) {
      var found = existing.find(function (l) { return l.displayName === listName(k); });
      if (found) lists[k] = found.id;
    }
    var info = existing.find(function (l) { return l.displayName === listName(STAFF_INFO_KEY); });
    if (info) lists[STAFF_INFO_KEY] = info.id;
    var doc = existing.find(function (l) { return l.displayName === listName('Documents'); });
    if (doc) {
      docLibraryId = doc.id;
      try {
        var dl = await Graph.g('/sites/' + siteId + '/lists/' + docLibraryId + '?$expand=drive', provisionOpts);
        docDriveId = dl.drive && dl.drive.id;
      } catch (e) { /* the library may not be readable: policies then open from their saved link */ }
    }
  }

  async function ensureLists(onStatus) {
    var existing = await siteLists();
    for (var k in DEFS) {
      var name = listName(k);
      var found = existing.find(function (l) { return l.displayName === name; });
      if (found) { lists[k] = found.id; continue; }
      assertActivationAuthorizesProvisioning(name);
      if (onStatus) onStatus('Creating list “' + name + '”…');
      var created = await Graph.g('/sites/' + siteId + '/lists', {
        method: 'POST',
        body: { displayName: name, columns: DEFS[k], list: { template: 'genericList' } },
        scopes: CONFIG.scopesProvision
      });
      lists[k] = created.id;
      _listsCache = null;
      if (k === 'Controls') await seedControls(onStatus);
      if (k === 'Clauses') await seedClauses(onStatus);
      if (k === 'Entitlements') await seedEntitlements(onStatus);
      if (k === 'Settings') await seedSettings(onStatus);
    }
    /* self-heal: a tenant provisioned before a new framework was added to
       the registry has a Controls list missing that framework's rows —
       add whatever's missing rather than requiring re-provisioning. */
    var heals = [reconcileControls(onStatus)];
    /* Same self-heal, for a tenant provisioned before window.CLAUSE_DEFS
       gained a clause (or before the Clauses list existed at all). */
    heals.push(reconcileClauses(onStatus));

    /* self-heal: a tenant provisioned before a COLUMN was added to a
       list's schema (e.g. the Risks acceptance sign-off fields) has that
       column missing — patching it would fail with a generic "Invalid
       request", same class of problem as the SettingValue widening.
       Add whatever's missing rather than requiring re-provisioning. */
    heals.push(reconcileColumns(onStatus));

    /* document library — real evidence storage (ISMS manual, policies,
       risk treatment plan, training records), not just pasted URLs */
    /* The self-heals above and the library below touch different lists,
       so they run together rather than one after another. */
    heals.push((async function () {
      var docName = listName('Documents');
      var foundDoc = existing.find(function (l) { return l.displayName === docName; });
      if (foundDoc) {
        docLibraryId = foundDoc.id;
      } else {
        assertActivationAuthorizesProvisioning(docName);
        if (onStatus) onStatus('Creating document library “' + docName + '”…');
        var createdDoc = await Graph.g('/sites/' + siteId + '/lists', {
          method: 'POST',
          body: { displayName: docName, list: { template: 'documentLibrary' } },
          scopes: CONFIG.scopesProvision
        });
        docLibraryId = createdDoc.id;
        _listsCache = null;
      }
      try {
        var docList = await Graph.g('/sites/' + siteId + '/lists/' + docLibraryId + '?$expand=drive', provisionOpts);
        docDriveId = docList.drive && docList.drive.id;
      } catch (e) { /* drive not exposed yet on very first provisioning run — retried on next load */ }

      /* Document-control columns (Clause 7.5.2/7.5.3). Deliberately not
         allowed to fail the load: a tenant whose library predates these
         columns, or whose admin has locked the library's schema, still
         gets a fully working Documents view — just without the register
         fields, which listDocuments() below degrades to blank rather
         than erroring on. */
      try { await ensureDocColumns(onStatus); } catch (e) { /* best-effort — see note above */ }
    })());
    heals.push(ensureStaffInfoList());
    await Promise.all(heals);
  }

  /* Setup health (read-only): which Checkpoint lists are missing, and
     which of their DEFS columns — every column, not just the ones
     COLUMN_RECONCILE heals on load — are missing from the lists that
     exist. Column reads are batched. See lib.js setupHealthChecks(). */
  async function checkSetup() {
    await resolveSite();
    var existing = await Graph.gAll('/sites/' + siteId + '/lists?$select=id,displayName&$top=200', provisionOpts);
    var byName = {};
    existing.forEach(function (l) { byName[l.displayName] = l.id; });
    var keys = Object.keys(DEFS);
    var missing = [], present = [];
    keys.forEach(function (k) { if (byName[listName(k)]) present.push(k); else missing.push(listName(k)); });
    var docId = byName[listName('Documents')];
    var reqs = present.map(function (k) { return { url: '/sites/' + siteId + '/lists/' + byName[listName(k)] + '/columns?$select=name&$top=500' }; });
    if (docId) reqs.push({ url: '/sites/' + siteId + '/lists/' + docId + '/columns?$select=name&$top=500' });
    var res = reqs.length ? await Graph.batch(reqs, provisionOpts) : [];
    var columnsMissing = [];
    present.forEach(function (k, i) {
      var r = res[i];
      if (!r || r.status !== 200 || !r.body) return; /* unreadable schema: not evidence of a missing column */
      var have = {};
      (r.body.value || []).forEach(function (c) { have[c.name] = true; });
      var gone = DEFS[k].map(function (d) { return d.name; }).filter(function (n) { return !have[n]; });
      if (gone.length) columnsMissing.push({ list: listName(k), key: k, columns: gone });
    });
    var library = { present: !!docId, driveReady: !!docDriveId, columnsMissing: [] };
    var dr = docId ? res[res.length - 1] : null;
    if (dr && dr.status === 200 && dr.body) {
      var haveDoc = {};
      (dr.body.value || []).forEach(function (c) { haveDoc[c.name] = true; });
      library.columnsMissing = window.DOC_META_COLUMNS.map(function (d) { return d.name; }).filter(function (n) { return !haveDoc[n]; });
    }
    return { total: keys.length, missing: missing, columnsMissing: columnsMissing, library: library };
  }

  /* The fix for whatever checkSetup() found: creates missing lists and
     the library (ensureLists — needs a verified activation, as any
     list creation does), then adds every missing DEFS column to every
     list. Column adds are best-effort per column; the next checkSetup()
     says what, if anything, still failed. */
  async function repairSetup(onStatus) {
    await ensureLists(onStatus);
    var report = await checkSetup();
    for (var i = 0; i < report.columnsMissing.length; i++) {
      var m = report.columnsMissing[i];
      if (!lists[m.key]) continue;
      for (var j = 0; j < m.columns.length; j++) {
        var def = DEFS[m.key].find(function (d) { return d.name === m.columns[j]; });
        if (!def) continue;
        if (onStatus) onStatus('Adding “' + def.name + '” to ' + m.list + '…');
        try { await Graph.g('/sites/' + siteId + '/lists/' + lists[m.key] + '/columns', { method: 'POST', body: def, scopes: CONFIG.scopesProvision }); }
        catch (e) { /* reported by the re-check below */ }
      }
    }
    if (!docDriveId && docLibraryId) {
      try {
        var docList = await Graph.g('/sites/' + siteId + '/lists/' + docLibraryId + '?$expand=drive', provisionOpts);
        docDriveId = docList.drive && docList.drive.id;
      } catch (e) { /* reported by the re-check */ }
    }
    return checkSetup();
  }

  /* Same self-heal idea as reconcileColumns(), but for the document
     library, which isn't in DEFS (it's created as a documentLibrary
     template, not a genericList) and so isn't covered by that loop. */
  async function ensureDocColumns(onStatus) {
    if (!docLibraryId) return;
    var cols;
    try { cols = await Graph.gAll('/sites/' + siteId + '/lists/' + docLibraryId + '/columns?$select=name', provisionOpts); }
    catch (e) { return; /* can't read the schema — leave it; reads degrade to blank metadata */ }
    var have = {};
    cols.forEach(function (c) { have[c.name] = true; });
    var missing = window.DOC_META_COLUMNS.filter(function (d) { return !have[d.name]; });
    if (!missing.length) return;
    assertActivationAuthorizesProvisioning(listName('Documents'));
    for (var i = 0; i < missing.length; i++) {
      if (onStatus) onStatus('Adding “' + missing[i].name + '” to ' + listName('Documents') + '…');
      try {
        await Graph.g('/sites/' + siteId + '/lists/' + docLibraryId + '/columns', { method: 'POST', body: missing[i], scopes: CONFIG.scopesProvision });
      } catch (e) { /* best-effort — a genuine failure surfaces when a write to that field later fails */ }
    }
  }

  /* camelCase register fields (what app.js and the rest of this file
     speak) → the Doc*-prefixed SharePoint column names. Only keys
     actually present on `meta` are sent, so a partial update — say,
     approving a document — patches exactly those fields and leaves the
     rest of the row alone rather than blanking them. */
  /* DocEvidenceJson is deliberately NOT in this map — it's written via
     uploadDocument()'s extraFields param (see below), never through
     meta/docFieldsFrom. Every key here also flows back out through
     docMetaFrom() into every row listDocuments() returns (the
     Documents register), and that full evidence payload has no
     business riding along on every document list load — it's read
     back individually, on demand, only when App.viewEvidence() asks
     for it. */
  var DOC_FIELD_MAP = {
    owner: 'DocOwner', version: 'DocVersion', status: 'DocStatus',
    approvedBy: 'DocApprovedBy', approvalDate: 'DocApprovalDate',
    nextReview: 'DocNextReview', classification: 'DocClassification',
    frameworks: 'DocFrameworks', tplId: 'DocTplId', origin: 'DocOrigin', cadences: 'DocCadences', inputs: 'DocInputs'
  };
  function docFieldsFrom(meta) {
    var out = {};
    for (var k in DOC_FIELD_MAP) {
      if (meta[k] !== undefined) out[DOC_FIELD_MAP[k]] = meta[k] == null ? '' : String(meta[k]);
    }
    return out;
  }
  function docMetaFrom(fields) {
    var out = {};
    for (var k in DOC_FIELD_MAP) out[k] = (fields && fields[DOC_FIELD_MAP[k]]) || '';
    return out;
  }

  /* Lists whose schema has grown columns since early tenants were
     provisioned. Each column named here is added to an existing list if
     it's missing — see reconcileColumns() below. Add a list/column here
     whenever a new column is introduced to DEFS, so already-provisioned
     tenants pick it up without re-provisioning. */
  var COLUMN_RECONCILE = {
    /* Risks and Actions had accumulated more than one of these gaps —
       AiAssisted/AiReviewer (this reconcile entry previously omitted
       them, confirmed live: approving a proposed risk threw "Field
       'AiAssisted' is not recognized") turned out not to be the only
       one. The very next live check on the SAME tenant hit "Field
       'FindingType' is not recognized" too — a column added back when
       CAPA support shipped, also never reconciled. Rather than keep
       finding these one live incident at a time, both entries below
       are the FULL column list from these two lists' own DEFS above,
       not a hand-picked "columns added later" subset — reconcileColumns()
       already no-ops on any column a tenant already has, so listing
       every column costs nothing for an up-to-date tenant and closes
       this bug class completely for whichever tenant is still missing
       one from years of incremental additions. */
    Risks: ['RefId', 'Category', 'Source', 'Likelihood', 'Impact', 'Controls', 'Owner', 'Status', 'Treatment', 'ActionRefs', 'TplId', 'AcceptedBy', 'AcceptedDate', 'AcceptanceNote', 'AcceptedScore', 'AiAssisted', 'AiReviewer', 'ResolutionDismissed', 'FinancialOverride', 'Cia', 'LastReviewed', 'LastReviewedBy', 'ResidualL', 'ResidualI', 'ResidualBy', 'ResidualDate', 'TargetL', 'TargetI', 'AssetRefs', 'Threat', 'Vulnerability', 'Consequence', 'RiskType', 'Findings'],
    Actions: ['RefId', 'RiskRef', 'Control', 'Priority', 'Owner', 'DueDate', 'Status', 'Evidence', 'Source', 'EvidenceUrl', 'FindingType', 'Correction', 'RootCause', 'EffectivenessReview', 'EffectivenessDate', 'EffectivenessBy', 'AiAssisted', 'AiReviewer', 'OwnerEmail'],
    /* Same incomplete-subset mistake as Risks/Actions above, caught the
       same way: this used to list only LastVerified/EvidenceUrl/
       VerifiedBy (added reactively after a live "Field 'LastVerified'
       is not recognized" incident), leaving Applicable/Status/Owner/
       MapsTo/Justification/Code/Framework unreconciled on any tenant
       provisioned before they existed — silently breaking toggleApp()
       (its Store.updateControl() failure is caught and only
       console.warn'd, never surfaced) on a tenant missing 'Applicable'
       specifically. Now the full column list from Controls' own DEFS
       above, not a hand-picked subset. */
    Controls: ['Code', 'Framework', 'Applicable', 'Status', 'Owner', 'MapsTo', 'Justification', 'LastVerified', 'EvidenceUrl', 'VerifiedBy', 'InclusionNote'],
    /* Same bug, caught before it shipped rather than live: AiActAnswers
       was added to AISystems' DEFS for the EU AI Act classifier without
       remembering this table too. Any tenant with an AI Systems
       register already provisioned before that feature landed would
       hit the identical "Field 'AiActAnswers' is not recognized" error
       the next time they saved an AI system. */
    AISystems: ['AiActAnswers', 'IntendedUse', 'DataProvenance', 'OrgRole', 'Responsibilities', 'ImpactAssessment'],
    AuditLog: ['EntryHash', 'PrevHash'],
    /* CertExpiryDate added for the Azure Function's vendor cert/report
       expiry sweep; QuestionnaireAnswers/QuestionnaireReceivedDate for
       the structured Security/Privacy/AI questionnaire — a tenant
       provisioned before either existed has a Vendors list missing
       them, same "Field not recognized" failure class as the others in
       this map. */
    Vendors: ['CertExpiryDate', 'QuestionnaireAnswers', 'QuestionnaireReceivedDate', 'Tier', 'ContractInPlace', 'DpaInPlace', 'Apps', 'PublicListed', 'DataCategories', 'CalRef', 'Subservice', 'Csocs', 'Exit'],
    /* Requirements added with the clause requirement checklists. */
    Clauses: ['Requirements'],
    /* Results added with in-app internal audits: each workpack line's
       result, note and finding, as JSON. */
    Audits: ['Results'],
    /* Resources: what each objective needs (Clause 6.2 b). */
    Objectives: ['Resources', 'Cia'],
    /* Retirement: the disposal record (A.7.14). */
    Assets: ['Retirement', 'Scope'],
    /* Method and QuizLog: training formats and per-question effectiveness. */
    Training: ['Method', 'QuizLog', 'UserId'],
    /* UserId: the person's Microsoft account ID, written when assigned. */
    Attestations: ['UserId'],
    /* ContainedDate: when the incident was first contained (A.5.26). */
    Incidents: ['ContainedDate', 'SupplierRef']
  };
  /* Every column in every list's DEFS, not just COLUMN_RECONCILE's
     subset. The subset kept missing columns (PublicListed on Vendors was
     the latest live "Field 'PublicListed' is not recognized", which also
     stopped the Vendors register loading), so the self-heal now checks
     the full schema of every list this session found, with one batched
     read, and adds whatever is missing. COLUMN_RECONCILE stays as the
     record of columns known to have been added later. */
  function columnsToReconcile() {
    var out = {};
    Object.keys(DEFS).forEach(function (k) {
      var names = DEFS[k].map(function (d) { return d.name; });
      (COLUMN_RECONCILE[k] || []).forEach(function (n) { if (names.indexOf(n) < 0) names.push(n); });
      out[k] = names;
    });
    return out;
  }
  async function reconcileColumns(onStatus) {
    var want = columnsToReconcile();
    var keys = Object.keys(want).filter(function (k) { return lists[k]; });
    if (!keys.length) return;
    var res;
    try {
      res = await Graph.batch(keys.map(function (k) { return { url: '/sites/' + siteId + '/lists/' + lists[k] + '/columns?$select=name&$top=500' }; }), provisionOpts);
    } catch (e) { return; /* can't read columns — leave it; a later write to a missing field surfaces the real error */ }
    for (var x = 0; x < keys.length; x++) {
      var k = keys[x], r = res && res[x];
      if (!r || r.status !== 200 || !r.body) continue; /* unreadable schema: not evidence of a missing column */
      var have = {};
      (r.body.value || []).forEach(function (c) { have[c.name] = true; });
      var missing = want[k].filter(function (n) { return !have[n]; });
      /* Deliberately NOT gated on assertActivationAuthorizesProvisioning():
         that check is for creating lists. lists[k] is only set by
         ensureLists() finding this exact list already in the tenant, and
         adding a column to an existing list carries no such risk. Gating
         here once stopped the self-heal for every list. */
      for (var i = 0; i < missing.length; i++) {
        var def = DEFS[k].find(function (d) { return d.name === missing[i]; });
        if (!def) continue;
        if (onStatus) onStatus('Adding “' + missing[i] + '” to ' + listName(k) + '…');
        try {
          await Graph.g('/sites/' + siteId + '/lists/' + lists[k] + '/columns', { method: 'POST', body: def, scopes: CONFIG.scopesProvision });
        } catch (e) { /* best-effort — Setup health reports anything still missing */ }
      }
    }
  }

  /* Called both from ensureLists() (S doesn't exist yet — the added
     rows are picked up moments later when load() fetches items('Controls')
     fresh) and, post-load, right after a newly-applied activation just
     merged a premium content pack into window.FRAMEWORKS (S already
     exists — see app.js's mergeLicensedPacks()/reconcileEntitlementsOnLoad).
     In that second case there'd be no later items('Controls') re-fetch
     to pick the new rows up implicitly, so this also appends them to
     S.controls directly, same as ensureNistSubcategories() does. */
  /* Adds many control rows to the Controls list through Graph JSON
     batching (20 to a round trip) instead of one request each, so a
     large framework (the ~1,000 ISM controls) is added several times
     faster. Any row the batch could not add is retried singly, so a
     real error still surfaces exactly as it did before. */
  async function addControlRows(rows, onStatus, label) {
    var added = 0, CHUNK = 100;
    for (var i = 0; i < rows.length; i += CHUNK) {
      var part = rows.slice(i, i + CHUNK);
      if (onStatus) onStatus('Adding ' + (label || 'controls') + ' ' + (i + 1) + '\u2013' + (i + part.length) + ' of ' + rows.length + '\u2026');
      var fieldsList = part.map(function (c) {
        var f = { Title: window.spTitle(c.t), Code: c.code, Framework: c.fw, Applicable: c.app, Status: 'Not started', Owner: '', MapsTo: c.map, Justification: '' };
        checkTextLimits('Controls', f);
        return f;
      });
      var res = await Graph.batch(fieldsList.map(function (f) {
        return { method: 'POST', url: '/sites/' + siteId + '/lists/' + lists.Controls + '/items', body: { fields: f } };
      }), { scopes: CONFIG.scopesProvision });
      for (var k = 0; k < part.length; k++) {
        var c = part[k], r = res[k], id = r && r.status >= 200 && r.status < 300 && r.body ? r.body.id : null;
        if (!id) id = await addItem('Controls', fieldsList[k]);
        if (S && S.controls) S.controls.push({ _sp: id, id: c.code, fw: c.fw, t: c.t, app: c.app, st: 'Not started', own: '', map: c.map, just: '', verified: '', evidenceUrl: '', verifiedBy: '' });
        added++;
      }
    }
    return added;
  }

  async function reconcileControls(onStatus) {
    var have = {};
    var rows = await items('Controls');
    rows.forEach(function (i) {
      var f = i.fields;
      have[(f.Framework || 'iso27001') + '|' + f.Code] = true;
    });
    var missing = allControlSeeds().filter(function (c) { return !have[c.fw + '|' + c.code]; });
    if (!missing.length) { prefetched.Controls = rows; return 0; }
    return addControlRows(missing, onStatus, 'new framework controls');
  }

  /* Lazy-seeds the 106 NIST CSF subcategory rows into this tenant's
     Controls list — and into in-memory S.controls — the first time its
     nistDepth setting is switched to 'subcategory'. Never runs as part
     of ensureLists()/reconcileControls(), so a tenant working at
     category depth never sees these 106 rows appear on its own; only an
     explicit App.setNistDepth('subcategory') call triggers it.
     Idempotent: diffs against what's already there and only adds what's
     genuinely missing, same pattern as reconcileControls(). */
  /* Adds the ISM's PROTECTED baseline rows to the DISP/IRAP register
     the first time dispIrapIsm is switched on. Idempotent, like
     ensureNistSubcategories() below. */
  async function ensureDispIsm(onStatus) {
    var have = {};
    (S.controls || []).forEach(function (c) { if (c.fw === 'dispirap') have[c.id] = true; });
    var missing = window.dispIsmSeeds().filter(function (c) { return !have[c.code]; });
    if (!missing.length) return 0;
    return addControlRows(missing, onStatus, 'ISM controls');
  }

  async function ensureNistSubcategories(onStatus) {
    var have = {};
    (S.controls || []).forEach(function (c) { if (c.fw === 'nistcsf') have[c.id] = true; });
    var missing = window.nistSubcategorySeeds().filter(function (c) { return !have[c.code]; });
    if (!missing.length) return 0;
    if (onStatus) onStatus('Adding ' + missing.length + ' NIST CSF subcategory control(s)…');
    for (var i = 0; i < missing.length; i++) {
      var c = missing[i];
      var id = await addItem('Controls', { Title: window.spTitle(c.t), Code: c.code, Framework: c.fw, Applicable: c.app, Status: 'Not started', Owner: '', MapsTo: c.map, Justification: '' });
      S.controls.push({ _sp: id, id: c.code, fw: c.fw, t: c.t, app: c.app, st: 'Not started', own: '', map: c.map, just: '', verified: '', evidenceUrl: '', verifiedBy: '' });
    }
    return missing.length;
  }

  async function seedControls(onStatus) {
    if (onStatus) onStatus('Seeding framework control sets…');
    var seeds = allControlSeeds();
    for (var i = 0; i < seeds.length; i++) {
      var c = seeds[i];
      await addItem('Controls', {
        Title: window.spTitle(c.t), Code: c.code, Framework: c.fw, Applicable: c.app, Status: 'Not started', Owner: '', MapsTo: c.map, Justification: ''
      });
    }
  }

  async function seedClauses(onStatus) {
    if (onStatus) onStatus('Seeding management system clauses…');
    var defs = window.CLAUSE_DEFS || [];
    for (var i = 0; i < defs.length; i++) {
      var c = defs[i];
      await addItem('Clauses', { Title: c.t, Code: c.code, Framework: c.fw, Status: 'Not started', Owner: '', LastVerified: '', EvidenceUrl: '', VerifiedBy: '' });
    }
  }

  /* Same self-heal shape as reconcileControls() above, for a tenant
     provisioned before window.CLAUSE_DEFS existed or before it gained a
     clause. Diffs against Code+Framework, same key shape Controls
     already uses — required, since ISO 27001 and ISO 42001 share
     clause numbers. */
  async function reconcileClauses(onStatus) {
    var have = {};
    var rows = await items('Clauses');
    rows.forEach(function (i) {
      var f = i.fields;
      have[(f.Framework || 'iso27001') + '|' + f.Code] = true;
    });
    var missing = (window.CLAUSE_DEFS || []).filter(function (c) { return !have[c.fw + '|' + c.code]; });
    if (!missing.length) { prefetched.Clauses = rows; return 0; }
    if (onStatus) onStatus('Adding ' + missing.length + ' new management system clause(s)…');
    for (var i = 0; i < missing.length; i++) {
      var c = missing[i];
      var id = await addItem('Clauses', { Title: c.t, Code: c.code, Framework: c.fw, Status: 'Not started', Owner: '', LastVerified: '', EvidenceUrl: '', VerifiedBy: '' });
      if (S && S.clauses) S.clauses.push({ _sp: id, id: c.code, fw: c.fw, t: c.t, st: 'Not started', own: '', verified: '', evidenceUrl: '', verifiedBy: '' });
    }
    return missing.length;
  }

  var entRowId = {}; /* fw -> SharePoint item id, for setEntitlement patches */
  async function seedEntitlements(onStatus) {
    if (onStatus) onStatus('Setting up framework entitlements…');
    for (var i = 0; i < window.FRAMEWORK_ORDER.length; i++) {
      var fw = window.FRAMEWORK_ORDER[i];
      var enabled = fw === 'iso27001'; /* ISO 27001 ships enabled by default; others activate on purchase */
      var id = await addItem('Entitlements', { Title: window.FRAMEWORKS[fw].name, FrameworkId: fw, Enabled: enabled });
      entRowId[fw] = id;
    }
  }

  var settingsRowId = {}; /* key -> SharePoint item id */
  async function seedSettings(onStatus) {
    if (onStatus) onStatus('Setting up default risk appetite & features…');
    var DEFAULT_SETTINGS = window.DEFAULT_SETTINGS;
    for (var key in DEFAULT_SETTINGS) {
      /* A brand-new client starts with SOC 2 scoped to Security only and adds
         Availability, Confidentiality, Processing Integrity or Privacy as they
         take them on. 'none' rather than an empty value, because SharePoint
         hands an empty text value back as missing and a missing value means
         "all four" (what clients set up before this change keep). */
      var seedValue = key === 'soc2Categories' ? 'none' : DEFAULT_SETTINGS[key];
      var id = await addItem('Settings', { Title: key, SettingKey: key, SettingValue: seedValue });
      settingsRowId[key] = id;
    }
  }

  /* SharePoint caps a one-line text column at 255 characters and rejects
     the whole save past that with an error nobody can act on. Long
     evidence links are the usual cause: a link copied from a document's
     address bar can run past 300 characters, while the Share menu's
     Copy link gives a short one. So a value that won't fit is caught
     here, before the request, with a message that says what to do. */
  var TEXT_LIMIT = 255;
  function oneLineColumns(k) {
    var out = { Title: true };
    (DEFS[k] || []).forEach(function (d) { if (d.text && !d.text.allowMultipleLines) out[d.name] = true; });
    return out;
  }
  function tooLongMessage(name, value) {
    var n = value.length;
    if (/^https?:\/\//i.test(value)) {
      return 'This link is ' + n + ' characters long, but SharePoint only accepts up to ' + TEXT_LIMIT +
        ' characters here. Use a shorter link: in SharePoint, OneDrive or Teams, open the file\'s Share menu, choose Copy link, and paste that instead.';
    }
    return 'The ' + name + ' entry is ' + n + ' characters long, but SharePoint only accepts up to ' + TEXT_LIMIT +
      ' characters here. Shorten it and try again.';
  }
  /* A message the person can act on: shown as "Not saved" and not sent
     to Compliance365 as an error alert (see warn() in app.js). */
  function userError(message) { var e = new Error(message); e.userFacing = true; return e; }
  /* An action title past SharePoint's 255 characters (one Checkpoint
     built, or a pasted audit finding) is cut at a word and the full
     wording kept in the notes, so the action is still saved (lib
     fitActionTitle, 1.244.0). */
  function fitTitleOf(a) {
    var L = window.CheckpointLib;
    if (!L || !L.fitActionTitle) return;
    var f = L.fitActionTitle(a.title, a.evidence);
    if (f.cut) { a.title = f.title; a.evidence = f.notes; }
  }
  function checkTextLimits(k, fields) {
    var cols = oneLineColumns(k);
    for (var name in fields) {
      var v = fields[name];
      if (!cols[name] || typeof v !== 'string' || v.length <= TEXT_LIMIT) continue;
      /* A long Microsoft 365 link usually fits once its viewer and
         tracking settings are dropped (lib.js shortenDocLink). The
         shorter link is what gets saved. */
      if (/^https?:\/\//i.test(v) && window.CheckpointLib && window.CheckpointLib.shortenDocLink) {
        var short = window.CheckpointLib.shortenDocLink(v);
        if (short.length <= TEXT_LIMIT) { fields[name] = short; continue; }
      }
      throw userError(tooLongMessage(name, v));
    }
  }
  /* ── Two windows at once (1.245.0) ──────────────────────────────
     Each window holds the registers it loaded when it opened. A second
     window (another tab, browser, or an AI agent's browser) can save in
     between, so nothing here trusts that copy alone:
     - a new record's ID is checked against SharePoint just before it is
       saved, and is never saved twice (ID_LISTS, checkIdFree);
     - the next number counts the highest SharePoint holds (idFloors),
       read before saving and in the background;
     - a row update sends only the fields this window changed since it
       last read or wrote that row (rawBase), never its whole old copy;
     - a setting is merged with what is there now (setSetting). */
  /* register -> list, and whether the list's Title holds the ID */
  var ID_LISTS = {
    risks: { list: 'Risks' }, opportunities: { list: 'Risks' }, actions: { list: 'Actions' },
    actionUpdates: { list: 'ActionUpdates', titleIsId: true }, auditRequests: { list: 'AuditRequests' },
    vendors: { list: 'Vendors' }, aiSystems: { list: 'AISystems' }, audits: { list: 'Audits', titleIsId: true },
    incidents: { list: 'Incidents' }, reviews: { list: 'Reviews', titleIsId: true }, objectives: { list: 'Objectives' },
    answers: { list: 'Answers' }, assets: { list: 'Assets' }, legal: { list: 'LegalRegister' },
    ropa: { list: 'ProcessingActivities' }, privacyRequests: { list: 'PrivacyRequests' }, calendar: { list: 'Calendar' },
    training: { list: 'Training', titleIsId: true, bulk: true }, attestations: { list: 'Attestations', titleIsId: true, bulk: true }
  };
  var GUARDED_LISTS = {};
  Object.keys(ID_LISTS).forEach(function (k) { if (!ID_LISTS[k].bulk) GUARDED_LISTS[ID_LISTS[k].list] = true; });
  var idFloors = {};
  async function readRefIds(k) {
    var rows = await Graph.gAll('/sites/' + siteId + '/lists/' + lists[k] + '/items?$select=id&$expand=fields($select=RefId)&$top=999', provisionOpts);
    var ids = rows.map(function (i) { return i.fields && i.fields.RefId; }).filter(Boolean);
    window.CheckpointLib.idFloorsFrom(ids, idFloors);
    return ids;
  }
  /* e.idTaken lets a caller adding many rows (a CSV import) take the
     next free number and carry on (1.249.0). readRefIds() has already
     raised this window's floor above every number SharePoint holds. */
  function idTakenError(id) {
    var e = userError(id + ' is already in use: another Checkpoint window or person saved a record with that number since this window opened. Nothing was saved. Try again and Checkpoint will use the next free number.');
    e.idTaken = id;
    return e;
  }
  async function checkIdFree(k, ids) {
    var held = await readRefIds(k);
    var taken = (ids || []).filter(function (id) { return held.indexOf(id) !== -1; });
    if (taken.length) throw idTakenError(taken[0]);
  }
  /* Two windows can both find a number free and both save it in the same
     moment (two CSV imports at once did, 1.249.0). After saving, the row
     SharePoint created first keeps the number; the later one is taken
     back out before anything else refers to it, and the caller is told
     the number was taken. A read that fails leaves the row in place. */
  async function settleIdRace(k, refId, itemId) {
    var rows;
    try { rows = await Graph.gAll('/sites/' + siteId + '/lists/' + lists[k] + '/items?$select=id&$expand=fields($select=RefId)&$top=999', provisionOpts); }
    catch (e) { return; }
    window.CheckpointLib.idFloorsFrom(rows.map(function (i) { return i.fields && i.fields.RefId; }).filter(Boolean), idFloors);
    if (!window.CheckpointLib.refIdRaceLost(rows, refId, itemId)) return;
    try { await Graph.g('/sites/' + siteId + '/lists/' + lists[k] + '/items/' + itemId, { method: 'DELETE', scopes: CONFIG.scopesProvision }); }
    catch (e) { return; }
    delete rawBase[k + '|' + itemId];
    throw idTakenError(refId);
  }
  var _syncSoonAt = 0;
  /* last fields read from, or written to, each row: 'List|itemId' */
  var rawBase = {};
  /* A new row whose reply never came back (a dropped connection, a
     timeout, a 5xx): SharePoint may or may not have kept it. The retry
     must not take that for "number already in use" and say nothing was
     saved when the row is there (1.302.0). The fields are remembered,
     and the retry first looks for this very row. */
  var uncertainAdds = {};
  async function adoptUncertainAdd(k, fields) {
    var uk = k + '|' + fields.RefId;
    var was = uncertainAdds[uk];
    if (!was) return null;
    delete uncertainAdds[uk];
    var rows;
    try { rows = await Graph.gAll('/sites/' + siteId + '/lists/' + lists[k] + '/items?$select=id&$expand=fields($select=RefId,Title)&$top=999', provisionOpts); }
    catch (e) { uncertainAdds[uk] = was; throw e; }
    var mine = rows.filter(function (i) { return i.fields && i.fields.RefId === fields.RefId && String(i.fields.Title || '') === String(was.Title || ''); });
    if (!mine.length) return null;
    var id = mine.reduce(function (lo, i) { return Number(i.id) < Number(lo) ? i.id : lo; }, mine[0].id);
    rawBase[k + '|' + id] = Object.assign({}, fields);
    window.CheckpointLib.idFloorsFrom([fields.RefId], idFloors);
    return id;
  }
  /* Columns added by later releases (Incidents ContainedDate and SupplierRef, Vendors Exit, Training and
     Attestations UserId). A blank one is left out of a NEW row, so a person who cannot add columns (not a
     site owner) is not stopped from saving before an owner has opened this version once. A value that is set
     is always written, and clearing a value that was saved is still written, because an update sends any
     field that differs from what was last read (changedFields). */
  function leaveOutBlank(fields, names) {
    names.forEach(function (n) { if (fields[n] === '' || fields[n] == null) delete fields[n]; });
    return fields;
  }
  async function addItem(k, fields) {
    checkTextLimits(k, fields);
    var guarded = !!(fields.RefId && GUARDED_LISTS[k]);
    if (guarded) { var adopted = await adoptUncertainAdd(k, fields); if (adopted != null) return adopted; }
    if (guarded) await checkIdFree(k, [fields.RefId]);
    var j;
    try {
      j = await Graph.g('/sites/' + siteId + '/lists/' + lists[k] + '/items', {
        method: 'POST', body: { fields: fields }, scopes: CONFIG.scopesProvision
      });
    } catch (e) {
      var st = e && e.status;
      if (guarded && !(e && e.userFacing) && (!st || st === 408 || st === 429 || st >= 500)) uncertainAdds[k + '|' + fields.RefId] = Object.assign({}, fields);
      throw e;
    }
    if (j && j.id != null) rawBase[k + '|' + j.id] = Object.assign({}, fields);
    if (fields.RefId) window.CheckpointLib.idFloorsFrom([fields.RefId], idFloors);
    if (fields.RefId && GUARDED_LISTS[k] && j && j.id != null) await settleIdRace(k, fields.RefId, j.id);
    return j.id;
  }
  /* Reads the row as SharePoint holds it now and refuses the save when
     a field this window is about to change was changed elsewhere since
     this window read it (lib fieldConflicts, 1.246.0). A read that
     fails for any reason but a missing row lets the save go ahead as
     before, so a slow read never blocks work. */
  /* A delete from a window that read the row before someone else
     changed it is refused the same way (1.247.0): the other window's
     change (a treatment added, a status moved on) would otherwise go
     with the row, unseen. Compares the list's own columns only, not
     SharePoint's bookkeeping fields. */
  async function refuseStaleDelete(k, itemId, what) {
    var base = rawBase[k + '|' + itemId];
    if (!base) return;
    var cols = ['Title'].concat((DEFS[k] || []).map(function (c) { return c.name; }));
    var send = {};
    cols.forEach(function (f) { if (Object.prototype.hasOwnProperty.call(base, f)) send[f] = base[f]; });
    await refuseStaleWrite(k, itemId, base, send, what, 'deleted');
  }
  /* A deleted record's number is never given out again (1.307.2). Before
     the row goes, its number is written as a setting of its own
     (idRetired:ACT-011), so even a window that opens later, with the audit
     log entry not yet written, counts it. One setting per number: two
     windows deleting at once each add their own and cannot overwrite each
     other. A note that cannot be saved does not stop the delete: the audit
     log and the progress rows still hold the number. */
  async function retireNumber(k, itemId) {
    var base = rawBase[k + '|' + itemId];
    var refId = base && base.RefId;
    var key = refId && window.CheckpointLib.retiredKey(refId);
    if (!key || !window.SpStore || !window.SpStore.setSetting) return;
    window.CheckpointLib.idFloorsFrom([refId], idFloors);
    if (S.settings && S.settings[key]) return;
    try { await window.SpStore.setSetting(key, '1'); } catch (e) { /* the audit log is the second record of it */ }
  }
  async function deleteRow(k, itemId, what) {
    await refuseStaleDelete(k, itemId, what);
    if (GUARDED_LISTS[k]) await retireNumber(k, itemId);
    await Graph.g('/sites/' + siteId + '/lists/' + lists[k] + '/items/' + itemId, { method: 'DELETE', scopes: CONFIG.scopesProvision });
    delete rawBase[k + '|' + itemId];
  }
  async function refuseStaleWrite(k, itemId, base, send, what, verb) {
    if (!base || itemId == null) return;
    var current;
    try {
      current = await Graph.g('/sites/' + siteId + '/lists/' + lists[k] + '/items/' + itemId + '/fields', { scopes: CONFIG.scopesProvision, retries: 1 });
    } catch (e) {
      if (e && e.status === 404) throw e;
      return;
    }
    if (!current || typeof current !== 'object') return;
    var clash = window.CheckpointLib.fieldConflicts(base, current, send);
    if (!clash.length) return;
    var err = userError((what || 'This record') + ' was changed in another window or by another person after this window opened (' + clash.join(', ') + '). Nothing was ' + (verb || 'saved') + '. Reload Checkpoint to see the latest, then make the change again.');
    err.staleWindow = true; err.fields = clash;
    throw err;
  }
  /* One write to a row at a time (1.281.0). SharePoint refuses a second
     save to a row while the first is still landing ("The resource has
     changed since the caller last read it", a 412). Two saves to one row
     from this window did that (a document approval and the clause
     automation, or a status click and a scan), so each row's saves now
     wait their turn, and each works out what it has to send only once
     the one before it has finished. */
  var rowQueues = {};
  function inRowQueue(key, fn) {
    var prev = rowQueues[key] || Promise.resolve();
    var run = prev.then(fn, fn);
    var tail = run.then(function () {}, function () {});
    rowQueues[key] = tail;
    tail.then(function () { if (rowQueues[key] === tail) delete rowQueues[key]; });
    return run;
  }
  async function patchItem(k, itemId, fields, what) {
    return inRowQueue(k + '|' + itemId, async function () {
      checkTextLimits(k, fields);
      var base = rawBase[k + '|' + itemId];
      var send = window.CheckpointLib.changedFields(base, fields);
      if (!Object.keys(send).length) return;
      await refuseStaleWrite(k, itemId, base, send, what || (fields && (fields.RefId || fields.Title)) || null);
      await writeFields(k, itemId, send);
    });
  }
  /* A 412 that still comes (another window or person saved in the same
     second) is read again, checked against what this window changed, and
     tried once more. If they changed the same field, the usual "changed
     in another window" refusal is raised instead. */
  async function writeFields(k, itemId, send, base, what) {
    var url = '/sites/' + siteId + '/lists/' + lists[k] + '/items/' + itemId + '/fields';
    try {
      await Graph.g(url, { method: 'PATCH', body: send, scopes: CONFIG.scopesProvision });
    } catch (e) {
      if (!e || e.status !== 412) throw e;
      await refuseStaleWrite(k, itemId, base || rawBase[k + '|' + itemId], send, what, 'saved');
      await Graph.g(url, { method: 'PATCH', body: send, scopes: CONFIG.scopesProvision });
    }
    rawBase[k + '|' + itemId] = Object.assign({}, rawBase[k + '|' + itemId] || {}, send);
  }
  /* What was last read from, or written to, SharePoint for a control or
     clause row, keyed by the in-memory object. See updateControl(). */
  var rowBase = new WeakMap();
  function controlRowFields(c) {
    return { Applicable: !!c.app, Status: c.st, Owner: c.own || '', Justification: c.just || '', InclusionNote: c.incl || '', LastVerified: c.verified || '', EvidenceUrl: c.evidenceUrl || '', VerifiedBy: c.verifiedBy || '' };
  }
  function clauseRowFields(c) {
    return { Status: c.st, Owner: c.own || '', LastVerified: c.verified || '', EvidenceUrl: c.evidenceUrl || '', VerifiedBy: c.verifiedBy || '', Requirements: JSON.stringify(c.reqs || {}) };
  }
  async function patchChanged(k, rec, fields) {
    return inRowQueue(k + '|' + rec._sp, async function () {
      var send = window.CheckpointLib.changedFields(rowBase.get(rec), fields);
      if (!Object.keys(send).length) return;
      /* Checked against what this window last read for the row (rowBase),
         in Checkpoint's own shape, not rawBase. */
      var what = (rec.fw && rec.fw !== 'iso27001' ? rec.fw + ' ' : '') + (k === 'Clauses' ? 'Clause ' : '') + rec.id;
      await refuseStaleWrite(k, rec._sp, rowBase.get(rec), send, what);
      checkTextLimits(k, send);
      await writeFields(k, rec._sp, send, rowBase.get(rec), what);
      rowBase.set(rec, Object.assign({}, rowBase.get(rec) || {}, send));
    });
  }
  /* Rows the load can reuse: set by a self-heal that read a whole list
     and changed nothing in it. Taken once, so a later load reads fresh. */
  var prefetched = {};
  var LOAD_CONCURRENCY = 6;
  async function loadItems(keys) {
    var out = {}, next = 0;
    async function worker() {
      while (next < keys.length) {
        var k = keys[next++];
        if (prefetched[k]) { out[k] = prefetched[k]; delete prefetched[k]; continue; }
        try { out[k] = await items(k); }
        catch (e) { if (e && e.status === 403 && !e.refusedList) e.refusedList = listName(k); throw e; }
      }
    }
    var pool = [];
    for (var i = 0; i < Math.min(LOAD_CONCURRENCY, keys.length); i++) pool.push(worker());
    await Promise.all(pool);
    return out;
  }
  /* Up to 999 rows a page (Graph's default is 200), so a long list such
     as the audit log takes a fifth of the round trips. If a tenant ever
     refuses the larger page, fall back to 200 for the rest of the session. */
  var _pageSize = 999;
  async function items(k) {
    var url = function (n) { return '/sites/' + siteId + '/lists/' + lists[k] + '/items?$expand=fields&$top=' + n; };
    if (_pageSize === 200) return Graph.gAll(url(200), provisionOpts);
    try { return await Graph.gAll(url(_pageSize), provisionOpts); }
    catch (e) {
      if (!e || e.status !== 400) throw e;
      _pageSize = 200;
      return Graph.gAll(url(200), provisionOpts);
    }
  }

  function csv(a) { return (a || []).join(','); }
  function parseTier(t) { try { var o = JSON.parse(t || ''); return o && typeof o === 'object' ? o : null; } catch (e) { return null; } }
  function uncsv(s) { return s ? String(s).split(',').map(function (x) { return x.trim(); }).filter(Boolean) : []; }
  /* Risk treatment terminology moved from Mitigate/Accept/Transfer/Avoid
     to the ISO 27005 "4 Ts" (Treat/Tolerate/Transfer/Terminate) — this
     maps whatever a tenant's SharePoint Risks list already has stored
     under the old names to the new ones on read, so an existing risk
     shows the right treatment immediately rather than needing every row
     re-saved by hand first. Writes always go out under the new names
     (app.js's RISK_TREATMENTS), so this is purely a read-side migration;
     an already-migrated or freshly created row passes through unchanged. */
  var LEGACY_TREATMENT_MAP = { mitigate: 'Treat', accept: 'Tolerate', avoid: 'Terminate' };
  function normalizeTreatment(t) {
    var key = String(t || '').toLowerCase();
    return LEGACY_TREATMENT_MAP[key] || (t || 'Treat');
  }

  /* Shared by addIncident/updateIncident — the incident record has
     twenty-odd fields spanning the base report, containment/CAPA and
     the privacy-breach assessment, and duplicating that mapping across
     an add and an update function (the pattern every other list in
     this file uses) is exactly where the two would eventually drift.
     One function, both callers. */
  function assetFields(a, withRef) {
    var f = { Title: String(a.name || '').slice(0, 255), AssetType: a.type || 'Other', Owner: a.owner || '', Classification: a.classification || '',
      Criticality: a.criticality || '', Location: a.location || '', Source: a.source || 'Manual', SourceId: a.sourceId || '',
      Status: a.status || 'Active', LastSynced: a.lastSynced || '', LastReviewed: a.lastReviewed || '', Notes: a.notes || '',
      Retirement: a.retirement ? JSON.stringify(a.retirement) : '', Scope: a.scope ? JSON.stringify(a.scope) : '' };
    if (withRef) f.RefId = a.id;
    return f;
  }
  function ropaFields(r, withRef) {
    var f = { Title: String(r.title || '').slice(0, 255), Role: r.role || 'Controller', Purpose: r.purpose || '', LawfulBasis: r.lawfulBasis || '',
      Individuals: r.individuals || '', DataCategories: r.dataCategories || '', Sensitive: r.sensitive ? 'Yes' : 'No', Sources: r.sources || '',
      Recipients: csv(r.recipients || []), RecipientNotes: r.recipientNotes || '', Transfers: r.transfers || '', TransferBasis: r.transferBasis || '',
      Retention: r.retention || '', Systems: csv(r.systems || []), Owner: r.owner || '', LastReviewed: r.lastReviewed || '',
      Consent: r.consent ? JSON.stringify(r.consent) : '', Pia: r.pia ? JSON.stringify(r.pia) : '', Notes: r.notes || '' };
    if (withRef) f.RefId = r.id;
    return f;
  }
  function privacyRequestFields(r, withRef) {
    var f = { Title: String(r.ref || '').slice(0, 255), ReqType: r.type || 'Access', Received: r.received || '', DueDate: r.due || '', Status: r.status || 'Open',
      IdentityVerified: r.identityVerified ? 'Yes' : 'No', Activities: csv(r.activities || []), Owner: r.owner || '', ClosedDate: r.closed || '', Outcome: r.outcome || '', Notes: r.notes || '' };
    if (withRef) f.RefId = r.id;
    return f;
  }
  function legalFields(r, withRef) {
    var f = { Title: String(r.title || '').slice(0, 255), ReqType: r.type || 'Legislation', Jurisdiction: r.jurisdiction || '', Requirement: r.requirement || '',
      Applies: r.applies || 'To confirm', Owner: r.owner || '', Controls: csv(r.controls), LastReviewed: r.lastReviewed || '', Notes: r.notes || '' };
    if (withRef) f.RefId = r.id;
    return f;
  }
  function answerFields(a, withRef) {
    var f = { Title: String(a.question || '').slice(0, 255), Answer: a.answer || '', Verdict: a.verdict || '', Topics: a.topics || '',
      ApprovedBy: a.approvedBy || '', ApprovedDate: a.approvedDate || '', TimesUsed: String(a.timesUsed || 0) };
    if (withRef) f.RefId = a.id;
    return f;
  }
  function auditRequestFields(r) {
    return { Title: r.title || '', RefId: r.id, Request: r.request || '', RequestedBy: r.requestedBy || '', Requested: r.requested || '', DueDate: r.due || '', Owner: r.owner || '', Status: r.status || 'Open', Response: r.response || '', EvidenceUrl: r.evidenceUrl || '', AnsweredDate: r.answered || '' };
  }
  function incidentFields(n) {
    return {
      /* The title the person typed (1.307.7). It was never saved: this line wrote the ID, so a reload listed every incident by its ID. */
      Title: String(n.title || n.id).slice(0, window.CheckpointLib.INCIDENT_TITLE_MAX), RefId: n.id, Category: n.category || 'Other', Severity: n.severity || 'Medium',
      DetectedDate: n.detected || '', OccurredDate: n.occurred || '', ReportedBy: n.reportedBy || '', DiscoveredVia: n.discoveredVia || '',
      Description: n.description || '', AffectedSystems: n.affectedSystems || '', Status: n.status || 'Open',
      ContainmentActions: n.containmentActions || '', RootCause: n.rootCause || '', LessonsLearned: n.lessonsLearned || '',
      ActionRefs: csv(n.actionRefs), EvidenceUrl: n.evidenceUrl || '', RiskRefs: csv(n.riskRefs),
      IsPrivacyBreach: !!n.isPrivacyBreach, AssessmentDueDate: n.assessmentDueDate || '', AssessmentNote: n.assessmentNote || '',
      AssessmentComplete: !!n.assessmentComplete,
      NotifiedRegulator: !!n.notifiedRegulator, NotifiedRegulatorDate: n.notifiedRegulatorDate || '',
      NotifiedIndividuals: !!n.notifiedIndividuals, NotifiedIndividualsDate: n.notifiedIndividualsDate || '',
      ClosedDate: n.closedDate || '', ContainedDate: n.containedDate || '', SupplierRef: n.supplierRef || ''
    };
  }

  /* Self-heals a text column a tenant provisioned before this list's
     schema moved to allowMultipleLines (see the Settings list's own
     comment above) — SharePoint's default single-line text caps at 255
     characters, too small for entitlementFile's signed JSON (now with
     every entitled module's key embedded) or a clientLogoUrl data: URI.
     Returns false (nothing to heal) if the column is already wide or
     wasn't found — the caller then re-throws the original error rather
     than retrying pointlessly.

     Confirmed against a real tenant: Graph's columns PATCH endpoint
     does not reliably support changing an existing text column's
     allowMultipleLines in place — it 400s. The only Graph-supported way
     to widen it is delete + recreate, which drops every row's existing
     value for this column, not just the row currently being written
     (this is a shared list-wide column, and other Settings rows may
     already have real values in it). So: read every row's current
     value first, delete + recreate the column, then write each value
     back. Bounded and cheap — a Settings list is a small key/value
     store, never a large register. */
  async function widenTextColumnIfNarrow(listKey, columnName) {
    var listId = lists[listKey];
    var cols = await Graph.gAll('/sites/' + siteId + '/lists/' + listId + '/columns?$select=id,name,text', { scopes: CONFIG.scopesProvision });
    var col = cols.find(function (c) { return c.name === columnName; });
    if (!col || (col.text && col.text.allowMultipleLines)) return false;
    var rows = await Graph.gAll('/sites/' + siteId + '/lists/' + listId + '/items?$expand=fields&$top=200', { scopes: CONFIG.scopesProvision });
    var preserved = rows
      .map(function (r) { return { id: r.id, value: r.fields[columnName] }; })
      .filter(function (p) { return p.value !== undefined && p.value !== null && p.value !== ''; });
    await Graph.g('/sites/' + siteId + '/lists/' + listId + '/columns/' + col.id, { method: 'DELETE', scopes: CONFIG.scopesProvision });
    await Graph.g('/sites/' + siteId + '/lists/' + listId + '/columns', {
      method: 'POST', body: { name: columnName, text: { allowMultipleLines: true } }, scopes: CONFIG.scopesProvision
    });
    for (var i = 0; i < preserved.length; i++) {
      var restoreBody = {}; restoreBody[columnName] = preserved[i].value;
      try {
        await Graph.g('/sites/' + siteId + '/lists/' + listId + '/items/' + preserved[i].id + '/fields', { method: 'PATCH', body: restoreBody, scopes: CONFIG.scopesProvision });
      } catch (e) { /* best-effort restore — one stale row isn't worth failing the whole heal for */ }
    }
    return true;
  }

  return {
    kind: 'sharepoint',
    /* Test-only: the list keys load() reads (test/sharepoint-load-speed). */
    _defs: DEFS,
    /* Tests only: forget what each row last held, so the next update sends every field (as a row loaded with no base would). */
    _forgetRowBases: function () { rawBase = {}; },
    /* Resolved Graph site id ("hostname,guid,guid") and SharePoint
       hostname for the site this tenant's lists live on — populated the
       moment resolveSite() first runs (load(), or either read-only probe
       above), which happens before app.js ever renders. Read by the
       Dashboard's continuous-monitoring setup panel so a practitioner
       doesn't have to hunt these up separately (Graph Explorer, or
       SharePoint site settings) to fill in the Sites.Selected grant
       request — see README.md §3. null until a site has been resolved
       at least once this session. */
    getSiteId: function () { return siteId; },
    getSiteHostname: function () { return resolvedHost; },
    setStaffMode: function (on) { staffMode = !!on; },
    isStaffMode: function () { return staffMode; },
    STAFF_INFO_ALLOW: STAFF_INFO_ALLOW,
    /* True when at least one of the main registers can be read. A person refused on every one of them can only be staff;
       a person refused on one list is not, and is told which list. */
    canReadRegisters: async function () {
      var keys = ['Risks', 'Actions', 'Controls', 'Clauses', 'Scans', 'Vendors', 'Audits'];
      for (var i = 0; i < keys.length; i++) {
        if (!lists[keys[i]]) continue;
        try { await Graph.g('/sites/' + siteId + '/lists/' + lists[keys[i]] + '/items?$top=1', provisionOpts); return true; }
        catch (e) { if (!(e && e.status === 403)) return true; /* an error that is not a refusal: do not treat the person as staff */ }
      }
      return false;
    },
    load: async function (onStatus) {
      await resolveSite();
      if (staffMode) {
        await findListsReadOnly();
        /* A tenant that is not set up yet has nothing for staff to read: load the normal way (which creates lists only when allowed). */
        if (STAFF_KEYS.concat(['Settings']).some(function (k) { return !lists[k]; })) { staffMode = false; await ensureLists(onStatus); }
      } else await ensureLists(onStatus);

      /* Every register at once (a few requests at a time), not one
         after another: the lists in sequence were most of the wait after
         sign-in. Controls and Clauses were just read by the self-heal
         above and are reused rather than fetched twice. */
      var ALL_KEYS = ['Risks', 'Actions', 'ActionUpdates', 'Controls', 'Clauses', 'Scans', 'Activity', 'Entitlements', 'Settings', 'Audits', 'Reviews', 'Objectives', 'Answers', 'Assets', 'LegalRegister', 'ProcessingActivities', 'PrivacyRequests', 'Calendar', 'AuditLog', 'Alerts', 'Vendors', 'AISystems', 'Attestations', 'Training', 'PolicyDrafts', 'Incidents', 'CheckDispositions', 'TicketLinks', 'AuditRequests'];
      var got = await loadItems(staffMode ? STAFF_KEYS : ALL_KEYS);
      if (staffMode) got.Settings = await readStaffSettingsRows();
      if (staffMode) ALL_KEYS.forEach(function (k) { if (!got[k]) got[k] = []; });
      rawBase = {};
      Object.keys(got).forEach(function (k) {
        (got[k] || []).forEach(function (i) {
          if (!i || i.id == null || !i.fields) return;
          rawBase[k + '|' + i.id] = Object.assign({}, i.fields);
          if (i.fields.RefId) window.CheckpointLib.idFloorsFrom([i.fields.RefId], idFloors);
        });
      });
      var riskItems = got.Risks;
      var actItems = got.Actions;
      var actUpdItems = got.ActionUpdates;
      var ctlItems = got.Controls;
      var clauseItems = got.Clauses;
      var scanItems = got.Scans;
      var actvItems = got.Activity;
      var entItems = got.Entitlements;
      var setItems = got.Settings;
      var audItems = got.Audits;
      var revItems = got.Reviews;
      var objItems = got.Objectives;
      var ansItems = got.Answers;
      var assetItems = got.Assets;
      var legalItems = got.LegalRegister;
      var ropaItems = got.ProcessingActivities || [];
      var prqItems = got.PrivacyRequests || [];
      var calItems = got.Calendar;
      var logItems = got.AuditLog;
      var alertItems = got.Alerts;
      var vendorItems = got.Vendors;
      var aiItems = got.AISystems;
      var attItems = got.Attestations;
      var trnItems = got.Training;
      var draftItems = got.PolicyDrafts;
      var incItems = got.Incidents;
      var dispItems = got.CheckDispositions;
      var ticketItems = got.TicketLinks;
      var arItems = got.AuditRequests;

      S = {
        mode: 'live',
        client: '',
        risks: riskItems.map(function (i) {
          var f = i.fields;
          return { _sp: i.id, id: f.RefId, title: f.Title, cat: f.Category || '', src: f.Source || '', L: f.Likelihood || 1, I: f.Impact || 1, controls: uncsv(f.Controls), owner: f.Owner || '', status: f.Status || 'Open', treat: normalizeTreatment(f.Treatment), actions: uncsv(f.ActionRefs), tpl: f.TplId || undefined, aiAssisted: !!f.AiAssisted, aiReviewer: f.AiReviewer || '', acceptedBy: f.AcceptedBy || '', acceptedDate: f.AcceptedDate || '', acceptanceNote: f.AcceptanceNote || '', acceptedScore: (typeof f.AcceptedScore === 'number' ? f.AcceptedScore : null), resolutionDismissed: !!f.ResolutionDismissed, finOverride: parseFinOverride(f.FinancialOverride), cia: uncsv(f.Cia), lastReviewed: f.LastReviewed || '', lastReviewedBy: f.LastReviewedBy || '', resL: (typeof f.ResidualL === 'number' ? f.ResidualL : null), resI: (typeof f.ResidualI === 'number' ? f.ResidualI : null), resBy: f.ResidualBy || '', resDate: f.ResidualDate || '', tgtL: (typeof f.TargetL === 'number' ? f.TargetL : null), tgtI: (typeof f.TargetI === 'number' ? f.TargetI : null), assetRefs: uncsv(f.AssetRefs), threat: f.Threat || '', vulnerability: f.Vulnerability || '', consequence: f.Consequence || '', type: f.RiskType === 'Opportunity' ? 'Opportunity' : 'Threat', findings: uncsv(f.Findings) };
        }),
        actions: actItems.map(function (i) {
          var f = i.fields;
          return { _sp: i.id, id: f.RefId, title: f.Title, risk: f.RiskRef || '', control: f.Control || '', pr: f.Priority || 'Medium', owner: f.Owner || '', due: f.DueDate || '', status: f.Status === 'Closed' ? 'Cancelled' : (f.Status || 'Open'), evidence: f.Evidence || '', src: f.Source || '', evidenceUrl: f.EvidenceUrl || '', type: f.FindingType || 'Action', correction: f.Correction || '', rootCause: f.RootCause || '', effectivenessReview: f.EffectivenessReview || '', effectivenessDate: f.EffectivenessDate || '', effectivenessBy: f.EffectivenessBy || '', aiAssisted: !!f.AiAssisted, aiReviewer: f.AiReviewer || '', ownerEmail: f.OwnerEmail || '' };
        }),
        /* Sorted oldest-first here, same as every other dated register
           this store loads (Calendar, Reviews) — callers building a
           newest-first timeline (the action drawer) reverse it there,
           so the canonical order in S stays consistent no matter which
           view reads it. */
        auditRequests: arItems.map(function (i) {
          var f = i.fields;
          return { _sp: i.id, id: f.RefId || ('AR-' + i.id), title: f.Title || '', request: f.Request || '', requestedBy: f.RequestedBy || '', requested: f.Requested || '', due: f.DueDate || '', owner: f.Owner || '', status: f.Status || 'Open', response: f.Response || '', evidenceUrl: f.EvidenceUrl || '', answered: f.AnsweredDate || '' };
        }).sort(function (a, b) { return String(a.id).localeCompare(String(b.id), undefined, { numeric: true }); }),
        ticketLinks: ticketItems.map(function (i) {
          var f = i.fields;
          return { _sp: i.id, id: 'TL-' + i.id, action: f.ActionRef || '', system: f.System || '', key: f.Title || '', url: f.TicketUrl || '', status: f.TicketStatus || '', updated: f.UpdatedAt || (i.lastModifiedDateTime || '') };
        }),
        actionUpdates: actUpdItems.map(function (i) {
          var f = i.fields;
          return { _sp: i.id, id: f.RefId, action: f.ActionRef || '', date: f.UpdateDate || '', note: f.Note || '', evidenceUrl: f.EvidenceUrl || '', status: f.Status || '', author: f.UpdatedBy || '' };
        }).sort(function (a, b) { return (a.date || '').localeCompare(b.date || ''); }),
        controls: ctlItems.map(function (i) {
          var f = i.fields;
          var c = { _sp: i.id, id: f.Code, fw: f.Framework || 'iso27001', t: f.Title, app: !!f.Applicable, st: f.Status || 'Not started', own: f.Owner || '', map: f.MapsTo || '', just: f.Justification || '', incl: f.InclusionNote || '', verified: f.LastVerified || '', evidenceUrl: f.EvidenceUrl || '', verifiedBy: f.VerifiedBy || '' };
          rowBase.set(c, controlRowFields(c));
          return c;
        }).sort(function (a, b) { return a.id.localeCompare(b.id, undefined, { numeric: true }); }),
        clauses: clauseItems.map(function (i) {
          var f = i.fields;
          var cl = { _sp: i.id, id: f.Code, fw: f.Framework || 'iso27001', t: f.Title, st: f.Status || 'Not started', own: f.Owner || '', verified: f.LastVerified || '', evidenceUrl: f.EvidenceUrl || '', verifiedBy: f.VerifiedBy || '', reqs: window.CheckpointLib.parseClauseConfirmations(f.Requirements) };
          rowBase.set(cl, clauseRowFields(cl));
          return cl;
        }).sort(function (a, b) {
          /* Grouped by framework (FRAMEWORK_ORDER), then numerically by
             code — two frameworks' "4.1" must not interleave. */
          var fa = window.FRAMEWORK_ORDER.indexOf(a.fw), fb = window.FRAMEWORK_ORDER.indexOf(b.fw);
          return fa !== fb ? fa - fb : a.id.localeCompare(b.id, undefined, { numeric: true });
        }),
        scans: scanItems.map(function (i) {
          var f = i.fields;
          var readiness, readinessByFw, critRisks, overdueActions, source, projection, riskSnapshot;
          try {
            var dd = JSON.parse(f.Detail || '{}');
            if (typeof dd.readiness === 'number') readiness = dd.readiness;
            if (dd.readinessByFw) readinessByFw = dd.readinessByFw;
            if (typeof dd.critRisks === 'number') critRisks = dd.critRisks;
            if (typeof dd.overdueActions === 'number') overdueActions = dd.overdueActions;
            source = dd.source;
            /* the Certification Journey's audit-ready projection, recomputed
               and snapshotted into every scan (see app.js's runScan()) —
               same "extra field lives inside Detail's JSON, not a new
               SharePoint column" pattern as readiness/critRisks/
               overdueActions above, so the management review pack's
               projection-drift chart has a real series to read back
               without a schema change. */
            if (dd.projection && typeof dd.projection === 'object') projection = dd.projection;
            /* the Risk Landscape's "previous quarter" trail source —
               each open risk's residual L/I as of this scan. */
            if (Array.isArray(dd.riskSnapshot)) riskSnapshot = dd.riskSnapshot;
          } catch (e) { }
          /* a scan from before this field existed, or one the browser
             wrote before this change, is a manual run */
          return { _sp: i.id, date: f.ScanDate, score: f.Score || 0, detail: f.Detail || '', readiness: readiness, readinessByFw: readinessByFw, critRisks: critRisks, overdueActions: overdueActions, source: source || 'manual', projection: projection, riskSnapshot: riskSnapshot };
        }).sort(function (a, b) { return (a.date || '').localeCompare(b.date || ''); }),
        activity: actvItems.map(function (i) {
          var f = i.fields;
          return { _sp: i.id, t: f.EntryDate || (i.createdDateTime || '').slice(0, 10), msg: f.Message || '' };
        }).sort(function (a, b) { return (b.t || '').localeCompare(a.t || ''); }),
        audits: audItems.map(function (i) {
          var f = i.fields;
          return { _sp: i.id, id: f.RefId, fw: f.Framework || '', scope: f.Scope || '', auditor: f.Auditor || '', planned: f.PlannedDate || '', completed: f.CompletedDate || '', status: f.Status || 'Planned', summary: f.Summary || '', findingRefs: uncsv(f.FindingRefs), results: window.CheckpointLib.parseAuditResults(f.Results) };
        }).sort(function (a, b) { return (a.planned || '').localeCompare(b.planned || ''); }),
        incidents: incItems.map(function (i) {
          var f = i.fields;
          return {
            _sp: i.id, id: f.RefId, title: f.Title || f.RefId, category: f.Category || 'Other', severity: f.Severity || 'Medium',
            detected: f.DetectedDate || '', occurred: f.OccurredDate || '', reportedBy: f.ReportedBy || '', discoveredVia: f.DiscoveredVia || '',
            description: f.Description || '', affectedSystems: f.AffectedSystems || '', status: f.Status || 'Open',
            containmentActions: f.ContainmentActions || '', rootCause: f.RootCause || '', lessonsLearned: f.LessonsLearned || '',
            actionRefs: uncsv(f.ActionRefs), evidenceUrl: f.EvidenceUrl || '', riskRefs: uncsv(f.RiskRefs),
            isPrivacyBreach: !!f.IsPrivacyBreach, assessmentDueDate: f.AssessmentDueDate || '', assessmentNote: f.AssessmentNote || '',
            assessmentComplete: !!f.AssessmentComplete,
            notifiedRegulator: !!f.NotifiedRegulator, notifiedRegulatorDate: f.NotifiedRegulatorDate || '',
            notifiedIndividuals: !!f.NotifiedIndividuals, notifiedIndividualsDate: f.NotifiedIndividualsDate || '',
            closedDate: f.ClosedDate || '', containedDate: f.ContainedDate || '', supplierRef: f.SupplierRef || ''
          };
        }).sort(function (a, b) { return (b.detected || '').localeCompare(a.detected || ''); }),
        reviews: revItems.map(function (i) {
          var f = i.fields;
          return { _sp: i.id, id: f.RefId, date: f.ReviewDate || '', attendees: f.Attendees || '', inputs: f.Inputs || '', decisions: f.Decisions || '', nextDue: f.NextDue || '', record: f.Record || '' };
        }).sort(function (a, b) { return (a.date || '').localeCompare(b.date || ''); }),
        assets: assetItems.map(function (i) {
          var f = i.fields;
          return { _sp: i.id, id: f.RefId, name: f.Title || '', type: f.AssetType || 'Other', owner: f.Owner || '', classification: f.Classification || '', criticality: f.Criticality || '', location: f.Location || '', source: f.Source || 'Manual', sourceId: f.SourceId || '', status: f.Status || 'Active', lastSynced: f.LastSynced || '', lastReviewed: f.LastReviewed || '', notes: f.Notes || '', retirement: window.CheckpointLib.parseRetirement(f.Retirement), scope: window.CheckpointLib.parseRetirement(f.Scope) };
        }).sort(function (a, b) { return String(a.id).localeCompare(String(b.id), undefined, { numeric: true }); }),
        ropa: ropaItems.map(function (i) {
          var f = i.fields;
          var j = function (x) { try { return x ? JSON.parse(x) : null; } catch (e) { return null; } };
          return { _sp: i.id, id: f.RefId, title: f.Title || '', role: f.Role || 'Controller', purpose: f.Purpose || '', lawfulBasis: f.LawfulBasis || '',
            individuals: f.Individuals || '', dataCategories: f.DataCategories || '', sensitive: f.Sensitive === 'Yes', sources: f.Sources || '',
            recipients: uncsv(f.Recipients), recipientNotes: f.RecipientNotes || '', transfers: f.Transfers || '', transferBasis: f.TransferBasis || '',
            retention: f.Retention || '', systems: uncsv(f.Systems), owner: f.Owner || '', lastReviewed: f.LastReviewed || '',
            consent: j(f.Consent), pia: j(f.Pia), notes: f.Notes || '' };
        }).sort(function (a, b) { return String(a.id).localeCompare(String(b.id), undefined, { numeric: true }); }),
        privacyRequests: prqItems.map(function (i) {
          var f = i.fields;
          return { _sp: i.id, id: f.RefId, ref: f.Title || '', type: f.ReqType || 'Access', received: f.Received || '', due: f.DueDate || '', status: f.Status || 'Open',
            identityVerified: f.IdentityVerified === 'Yes', activities: uncsv(f.Activities), owner: f.Owner || '', closed: f.ClosedDate || '', outcome: f.Outcome || '', notes: f.Notes || '' };
        }).sort(function (a, b) { return String(a.id).localeCompare(String(b.id), undefined, { numeric: true }); }),
        legal: legalItems.map(function (i) {
          var f = i.fields;
          return { _sp: i.id, id: f.RefId, title: f.Title || '', type: f.ReqType || 'Legislation', jurisdiction: f.Jurisdiction || '', requirement: f.Requirement || '', applies: f.Applies || 'To confirm', owner: f.Owner || '', controls: uncsv(f.Controls), lastReviewed: f.LastReviewed || '', notes: f.Notes || '' };
        }).sort(function (a, b) { return String(a.id).localeCompare(String(b.id), undefined, { numeric: true }); }),
        answers: ansItems.map(function (i) {
          var f = i.fields;
          return { _sp: i.id, id: f.RefId, question: f.Title || '', answer: f.Answer || '', verdict: f.Verdict || '', topics: f.Topics || '', approvedBy: f.ApprovedBy || '', approvedDate: f.ApprovedDate || '', timesUsed: Number(f.TimesUsed) || 0 };
        }).sort(function (a, b) { return String(a.id).localeCompare(String(b.id), undefined, { numeric: true }); }),
        objectives: objItems.map(function (i) {
          var f = i.fields;
          return { _sp: i.id, id: f.RefId, title: f.Title, metric: f.Metric || '', target: f.Target || '', owner: f.Owner || '', due: f.DueDate || '', status: f.Status || 'Not started', notes: f.ProgressNotes || '', resources: f.Resources || '', cia: String(f.Cia || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean) };
        }).sort(function (a, b) { return (a.due || '').localeCompare(b.due || ''); }),
        calendar: calItems.map(function (i) {
          var f = i.fields;
          return { _sp: i.id, id: f.RefId, title: f.Title, category: f.Category || 'Other', freq: f.Frequency || 'Annual', nextDue: f.NextDue || '', lastCompleted: f.LastCompleted || '', owner: f.Owner || '', notes: f.Notes || '', status: f.Status || 'Active' };
        }).sort(function (a, b) { return (a.nextDue || '').localeCompare(b.nextDue || ''); }),
        auditLog: logItems.map(function (i) {
          var f = i.fields;
          return { _sp: i.id, actor: f.Actor || '', actorId: f.ActorId || '', action: f.Action || '', targetType: f.TargetType || '', targetId: f.TargetId || '', before: f.Before || '', after: f.After || '', entryDateTime: f.EntryDateTime || (i.createdDateTime || ''), entryHash: f.EntryHash || '', prevHash: f.PrevHash || '' };
        }).sort(function (a, b) { return (b.entryDateTime || '').localeCompare(a.entryDateTime || ''); }),
        alerts: alertItems.map(function (i) {
          var f = i.fields;
          return { _sp: i.id, id: 'ALT-' + i.id, checkId: f.CheckId || '', label: f.CheckLabel || f.CheckId || '', prev: f.PreviousStatus || '', next: f.NewStatus || '', note: f.Note || '', detected: f.DetectedDate || (i.createdDateTime || '').slice(0, 10), ack: !!f.Acknowledged };
        }).sort(function (a, b) { return (b.detected || '').localeCompare(a.detected || ''); }),
        vendors: vendorItems.map(function (i) {
          var f = i.fields;
          var questionnaireAnswers;
          try { questionnaireAnswers = JSON.parse(f.QuestionnaireAnswers || '{}'); } catch (e) { questionnaireAnswers = {}; }
          return {
            _sp: i.id, id: f.RefId, name: f.Title, service: f.Service || '', dataAccessed: f.DataAccessed || '',
            criticality: f.Criticality || 'Medium', reviewStatus: f.ReviewStatus || 'Not started',
            lastReviewed: f.LastReviewed || '', nextReviewDue: f.NextReviewDue || '',
            certifications: f.Certifications || '', owner: f.Owner || '', notes: f.Notes || '',
            contactEmail: f.ContactEmail || '', controls: uncsv(f.Controls), riskRefs: uncsv(f.RiskRefs),
            questionnaireStatus: f.QuestionnaireStatus || 'Not sent', questionnaireSentDate: f.QuestionnaireSentDate || '',
            questionnaireAnswers: questionnaireAnswers, questionnaireReceivedDate: f.QuestionnaireReceivedDate || '',
            calRef: f.CalRef || '', publicListed: !!f.PublicListed, dataCategories: uncsv(f.DataCategories),
            certExpiryDate: f.CertExpiryDate || '', tier: parseTier(f.Tier),
            contract: !!f.ContractInPlace, dpa: !!f.DpaInPlace, apps: uncsv(f.Apps), subservice: f.Subservice || '', csocs: f.Csocs || '',
            exit: window.CheckpointLib.supplierExit(f.Exit)
          };
        }).sort(function (a, b) { return (a.id || '').localeCompare(b.id || ''); }),
        aiSystems: aiItems.map(function (i) {
          var f = i.fields;
          var aiActAnswers;
          try { aiActAnswers = JSON.parse(f.AiActAnswers || '{}'); } catch (e) { aiActAnswers = {}; }
          var impactAssessment = null;
          try { impactAssessment = f.ImpactAssessment ? JSON.parse(f.ImpactAssessment) : null; } catch (e) { impactAssessment = null; }
          return {
            _sp: i.id, id: f.RefId, name: f.Title, purpose: f.Purpose || '', owner: f.Owner || '',
            dataSources: f.DataSources || '', modelType: f.ModelType || '', vendor: f.Vendor || '',
            riskTier: f.RiskTier || 'Minimal', impactAssessmentStatus: f.ImpactAssessmentStatus || 'Not started',
            humanOversight: f.HumanOversight || '', lastReviewed: f.LastReviewed || '', spId: f.SpId || '',
            aiActAnswers: aiActAnswers, intendedUse: f.IntendedUse || '', dataProvenance: f.DataProvenance || '',
            orgRole: f.OrgRole || '', responsibilities: f.Responsibilities || '', impactAssessment: impactAssessment
          };
        }).sort(function (a, b) { return (a.id || '').localeCompare(b.id || ''); }),
        checkDispositions: dispItems.map(function (i) {
          var f = i.fields;
          return {
            _sp: i.id, checkId: f.CheckId || '', disposition: f.Disposition || '', tool: f.AlternativeTool || '',
            justification: f.Justification || '', evidenceUrl: f.EvidenceUrl || '', owner: f.Owner || '',
            lastVerified: f.LastVerified || '', reviewDue: f.ReviewDue || ''
          };
        }),
        policyDrafts: draftItems.map(function (i) {
          var f = i.fields;
          var content = null;
          try { content = JSON.parse(f.Content || 'null'); } catch (e) { content = null; }
          return { _sp: i.id, docName: f.DocName || '', tplId: f.TplId || '', content: content, updatedBy: f.UpdatedBy || '', updatedDate: f.UpdatedDate || '' };
        }).filter(function (d) { return d.docName && d.content; }),
        /* Drafts that were reset (content cleared) still have a list
           item; savePolicyDraft reuses it rather than adding a second
           item for the same document. */
        _clearedPolicyDrafts: draftItems.map(function (i) {
          var f = i.fields, content = null;
          try { content = JSON.parse(f.Content || 'null'); } catch (e) { content = null; }
          return content ? null : { _sp: i.id, docName: f.DocName || '' };
        }).filter(function (d) { return d && d.docName; }),
        training: trnItems.map(function (i) {
          var f = i.fields;
          return {
            _sp: i.id, id: f.RefId, campaign: f.Campaign || '', courseId: f.CourseId || '',
            courseTitle: f.CourseTitle || '', courseVersion: f.CourseVersion || '',
            upn: f.UserUpn || '', userName: f.UserName || '', userId: f.UserId || '',
            assigned: f.AssignedDate || '', due: f.DueDate || '', completed: f.CompletedDate || '',
            status: f.Status || 'Assigned', score: f.Score || '', attempts: f.Attempts || 0,
            source: f.Source || 'campaign', note: f.Note || '', method: f.Method || '', quizLog: f.QuizLog || ''
          };
        }),
        attestations: attItems.map(function (i) {
          var f = i.fields;
          return {
            _sp: i.id, id: f.RefId, campaign: f.Campaign || '', docName: f.DocName || '',
            docVersion: f.DocVersion || '', docUrl: f.DocUrl || '',
            upn: f.UserUpn || '', userName: f.UserName || '', userId: f.UserId || '',
            assigned: f.AssignedDate || '', acknowledged: f.AcknowledgedDate || '',
            status: f.Status || 'Assigned', note: f.Note || ''
          };
        }),
        lastResults: null, lastNotes: {},
        /* every suggestion list runScan() can populate — see the demo
           seed's own comment above for why all of them are seeded */
        proposed: [], e8Proposed: [], is18Proposed: [], rffrProposed: [],
        iso42001Proposed: [], iso27701Proposed: [], dispirapProposed: [], soc2Proposed: [],
        nistcsfProposed: [], iso27001Proposed: [],
        handledTpl: [], aiCandidates: []
      };
      S.opportunities = S.risks.filter(function (r) { return r.type === 'Opportunity'; });
      S.risks = S.risks.filter(function (r) { return r.type !== 'Opportunity'; });
      /* restore last scan detail (results + handled templates) */
      var last = S.scans[S.scans.length - 1];
      if (last && last.detail) {
        try {
          var d = JSON.parse(last.detail);
          S.lastResults = d.results || null;
          S.lastNotes = d.notes || {};
        } catch (e) { }
      }
      /* A business risk handles every finding it covers, so none of them
         is proposed again. */
      S.handledTpl = [];
      S.risks.forEach(function (r) { if (r.tpl) S.handledTpl.push(r.tpl); (r.findings || []).forEach(function (f) { S.handledTpl.push(f); }); });

      S.entitlements = {};
      entRowId = {};
      entItems.forEach(function (i) {
        var f = i.fields;
        if (!f.FrameworkId) return;
        S.entitlements[f.FrameworkId] = !!f.Enabled;
        entRowId[f.FrameworkId] = i.id;
      });
      /* frameworks added to the registry after this tenant was provisioned
         won't have a row yet — default them to disabled, not missing */
      window.FRAMEWORK_ORDER.forEach(function (fw) {
        if (!(fw in S.entitlements)) S.entitlements[fw] = false;
      });

      S.settings = Object.assign({}, window.DEFAULT_SETTINGS);
      settingsRowId = {};
      setItems.forEach(function (i) {
        var f = i.fields;
        if (!f.SettingKey) return;
        S.settings[f.SettingKey] = f.SettingValue;
        settingsRowId[f.SettingKey] = i.id;
      });
      /* Incidents saved before 1.307.7 hold only their ID as the title. Show the title from the "Incident logged" audit line, in memory
         only: nothing is written on open. titleFromHistory marks the row so the next save of it writes the title and logs that (app.js
         saveIncidentRow). An ID with no such line, or two different ones, stays as the ID. */
      var restoredTitles = window.CheckpointLib.incidentTitlesFromAudit(S.incidents, S.auditLog);
      S.incidents.forEach(function (n) { if (restoredTitles[n.id]) { n.title = restoredTitles[n.id]; n.titleFromHistory = true; } });
      /* Numbers of records that were deleted still count (1.307.2). */
      window.CheckpointLib.retiredIdFloors(logItems.map(function (i) { return { targetId: i.fields && i.fields.TargetId }; }), S.actionUpdates, S.settings, idFloors);
      /* When each record was created, for the duplicate-ID repair. */
      Object.keys(ID_LISTS).concat(['ticketLinks']).forEach(function (key) {
        var listKey = key === 'ticketLinks' ? 'TicketLinks' : ID_LISTS[key].list;
        var when = {};
        (got[listKey] || []).forEach(function (i) { if (i && i.createdDateTime) when[i.id] = i.createdDateTime; });
        (S[key] || []).forEach(function (r) { if (r && r._sp != null && when[r._sp]) r._created = when[r._sp]; });
      });
      if (!staffMode) syncStaffInfo();
      return S;
    },
    /* Reads which IDs SharePoint holds for these lists now, so the next
       number counts records another window saved. */
    syncIds: async function (keys) {
      var ks = (keys || Object.keys(GUARDED_LISTS)).filter(function (k, i, a) { return lists[k] && a.indexOf(k) === i; });
      await Promise.all(ks.map(function (k) { return readRefIds(k); }));
      return Object.assign({}, idFloors);
    },
    /* The same, in the background, at most every 15 seconds: when a
       person starts a change or comes back to the window. */
    syncIdsSoon: function () {
      if (!siteId || Date.now() - _syncSoonAt < 15000) return;
      _syncSoonAt = Date.now();
      Promise.all(['Risks', 'Actions', 'ActionUpdates'].filter(function (k) { return lists[k]; }).map(function (k) { return readRefIds(k).catch(function () { }); }));
    },
    idFloor: function (prefix) { return idFloors[prefix] || 0; },
    idFloors: function () { return Object.assign({}, idFloors); },
    ID_LISTS: ID_LISTS,
    /* The duplicate-ID repair: gives a record a new ID. Checked free
       first, so the repair can't make a new duplicate. */
    renumberRecord: async function (key, rec, newId) {
      var d = ID_LISTS[key];
      if (!d || !rec || rec._sp == null) throw userError('This record can\'t be renumbered here.');
      await checkIdFree(d.list, [newId]);
      var f = { RefId: newId };
      if (d.titleIsId) f.Title = newId;
      await patchItem(d.list, rec._sp, f);
      rec.id = newId;
    },
    /* Moves an update, or a ticket link, to the action it belongs to.
       Updates are otherwise never changed; the audit log records this. */
    relinkActionUpdate: async function (u, actionId) {
      await patchItem('ActionUpdates', u._sp, { ActionRef: actionId });
      u.action = actionId;
    },
    relinkTicketLink: async function (l, actionId) {
      await patchItem('TicketLinks', l._sp, { ActionRef: actionId });
      l.action = actionId;
    },
    addRisk: async function (r) {
      r._sp = await addItem('Risks', {
        Title: r.title, RefId: r.id, Category: r.cat, Source: r.src, Likelihood: r.L, Impact: r.I,
        Controls: csv(r.controls), Owner: r.owner, Status: r.status, Treatment: r.treat,
        ActionRefs: csv(r.actions), TplId: r.tpl || '', AiAssisted: !!r.aiAssisted, AiReviewer: r.aiReviewer || '',
        Cia: csv(r.cia || []), LastReviewed: r.lastReviewed || '', LastReviewedBy: r.lastReviewedBy || '',
        AssetRefs: csv(r.assetRefs || []), Threat: r.threat || '', Vulnerability: r.vulnerability || '', Consequence: r.consequence || '',
        RiskType: r.type === 'Opportunity' ? 'Opportunity' : 'Threat', Findings: csv(r.findings || []),
        /* The target rating typed on the Add risk form was dropped here (the form logged "Risk target set" but only an
           edit saved it), and so was any residual rating or financial override a risk is created with (1.307.7). */
        TargetL: (typeof r.tgtL === 'number' ? r.tgtL : null), TargetI: (typeof r.tgtI === 'number' ? r.tgtI : null),
        ResidualL: (typeof r.resL === 'number' ? r.resL : null), ResidualI: (typeof r.resI === 'number' ? r.resI : null),
        ResidualBy: r.resBy || '', ResidualDate: r.resDate || '',
        FinancialOverride: (r.finOverride && Object.keys(r.finOverride).length) ? JSON.stringify(r.finOverride) : ''
      });
      (r.type === 'Opportunity' ? (S.opportunities = S.opportunities || []) : S.risks).push(r);
    },
    /* Patches every field the risk drawer's edit/accept/close actions can
       change — Title/Category/Source/Controls added here (previously only
       Status/L/I/ActionRefs/Owner/Treatment were persisted), plus the
       acceptance sign-off fields. */
    updateRisk: async function (r) {
      await patchItem('Risks', r._sp, {
        Title: r.title, Category: r.cat, Source: r.src, Status: r.status, Likelihood: r.L, Impact: r.I,
        Controls: csv(r.controls), ActionRefs: csv(r.actions), Owner: r.owner, Treatment: r.treat,
        AcceptedBy: r.acceptedBy || '', AcceptedDate: r.acceptedDate || '', AcceptanceNote: r.acceptanceNote || '',
        AcceptedScore: (typeof r.acceptedScore === 'number' ? r.acceptedScore : null),
        FinancialOverride: (r.finOverride && Object.keys(r.finOverride).length) ? JSON.stringify(r.finOverride) : '',
        AiAssisted: !!r.aiAssisted, AiReviewer: r.aiReviewer || '',
        ResolutionDismissed: !!r.resolutionDismissed,
        Cia: csv(r.cia || []), LastReviewed: r.lastReviewed || '', LastReviewedBy: r.lastReviewedBy || '',
        ResidualL: (typeof r.resL === 'number' ? r.resL : null), ResidualI: (typeof r.resI === 'number' ? r.resI : null),
        ResidualBy: r.resBy || '', ResidualDate: r.resDate || '',
        TargetL: (typeof r.tgtL === 'number' ? r.tgtL : null), TargetI: (typeof r.tgtI === 'number' ? r.tgtI : null),
        AssetRefs: csv(r.assetRefs || []), Threat: r.threat || '', Vulnerability: r.vulnerability || '', Consequence: r.consequence || '',
        TplId: r.tpl || '', Findings: csv(r.findings || [])
      });
    },
    deleteRisk: async function (r) {
      await deleteRow('Risks', r._sp, r.id || r.name || null);
    },
    addAction: async function (a) {
      fitTitleOf(a);
      /* Actions made from the Add risk form and a few other places carry no
         type. SharePoint always stored 'Action' for them, but until the next
         load this copy said undefined, and that word went into the audit
         line when the action was deleted or edited (1.307.4). */
      if (!a.type) a.type = 'Action';
      a._sp = await addItem('Actions', {
        Title: a.title, RefId: a.id, RiskRef: a.risk, Control: a.control, Priority: a.pr,
        Owner: a.owner, DueDate: a.due, Status: a.status, Evidence: a.evidence || '', Source: a.src,
        FindingType: a.type || 'Action',
        Correction: a.correction || '', RootCause: a.rootCause || '', EffectivenessReview: a.effectivenessReview || '', EffectivenessDate: a.effectivenessDate || '', EffectivenessBy: a.effectivenessBy || '',
        AiAssisted: !!a.aiAssisted, AiReviewer: a.aiReviewer || '', OwnerEmail: a.ownerEmail || ''
      });
      S.actions.push(a);
    },
    /* Title/RiskRef/Control/Priority/Source added here — previously an
       action's risk link, control, priority and title could not be
       changed after creation (only status/evidence/owner/due/type).
       CAPA fields (Correction/RootCause/Effectiveness*) persisted for
       nonconformities — see capaStatus() in lib.js. */
    updateAction: async function (a) {
      fitTitleOf(a);
      await patchItem('Actions', a._sp, {
        Title: a.title, RiskRef: a.risk || '', Control: a.control || '', Priority: a.pr,
        Status: a.status, Evidence: a.evidence || '', Owner: a.owner, DueDate: a.due, Source: a.src || '',
        EvidenceUrl: a.evidenceUrl || '', FindingType: a.type || 'Action',
        Correction: a.correction || '', RootCause: a.rootCause || '', EffectivenessReview: a.effectivenessReview || '', EffectivenessDate: a.effectivenessDate || '', EffectivenessBy: a.effectivenessBy || '',
        AiAssisted: !!a.aiAssisted, AiReviewer: a.aiReviewer || '', OwnerEmail: a.ownerEmail || ''
      });
    },
    deleteAction: async function (a) {
      await deleteRow('Actions', a._sp, a.id || a.name || null);
    },
    /* Append-only — no update/delete counterpart, same immutability the
       audit log already relies on for its own credibility. */
    addAuditRequest: async function (r) {
      r._sp = await addItem('AuditRequests', auditRequestFields(r));
      (S.auditRequests = S.auditRequests || []).push(r);
    },
    updateAuditRequest: async function (r) {
      await patchItem('AuditRequests', r._sp, auditRequestFields(r));
    },
    addTicketLink: async function (l) {
      l._sp = await addItem('TicketLinks', { Title: l.key || '', ActionRef: l.action, System: l.system || '', TicketUrl: l.url || '', TicketStatus: l.status || '', UpdatedAt: l.updated || '' });
      (S.ticketLinks = S.ticketLinks || []).push(l);
    },
    addActionUpdate: async function (u) {
      var fields = {
        Title: u.id, RefId: u.id, ActionRef: u.action, UpdateDate: u.date,
        Note: u.note || '', EvidenceUrl: u.evidenceUrl || '', Status: u.status || '', UpdatedBy: u.author || ''
      };
      try {
        u._sp = await addItem('ActionUpdates', fields);
      } catch (e) {
        /* A tenant whose list has not gained the UpdatedBy column yet
           (the person signed in cannot add columns) still saves the
           update itself; only the name is left off. */
        if (!/UpdatedBy/.test(String(e && e.message))) throw e;
        delete fields.UpdatedBy;
        u._sp = await addItem('ActionUpdates', fields);
      }
      S.actionUpdates.push(u);
    },
    /* Sends only the fields that changed since this row was last read
       or written (rowBase), never the whole in-memory copy. A tab
       opened before someone else edited a control used to write its
       old owner and SoA note back over theirs on the next save, and the
       posture scan saves every control it captures evidence for
       (MineGuard, 6 Dec 2026, fixed in 1.235.0). */
    updateControl: async function (c) {
      await patchChanged('Controls', c, controlRowFields(c));
    },
    updateClause: async function (c) {
      await patchChanged('Clauses', c, clauseRowFields(c));
    },
    /* 1.309.14: writes ONLY the "Related controls" text (MapsTo) of one
       control row, and only if SharePoint still holds exactly `from`. It
       reads the row fresh first, so a window that has been open for hours,
       or a person who has changed the text since, is never overwritten.
       Returns 'changed', or 'moved' when the row no longer holds `from`.
       No status, owner, note or evidence field is sent. */
    correctControlMap: async function (c, from, to) {
      return inRowQueue('Controls|' + c._sp, async function () {
        var url = '/sites/' + siteId + '/lists/' + lists.Controls + '/items/' + c._sp;
        var row = await Graph.g(url + '?$expand=fields', provisionOpts);
        var cur = row && row.fields ? (row.fields.MapsTo || '') : null;
        if (cur !== from) return 'moved';
        await Graph.g(url + '/fields', { method: 'PATCH', body: { MapsTo: to }, scopes: CONFIG.scopesProvision });
        return 'changed';
      });
    },
    addScan: async function (sc) {
      sc._sp = await addItem('Scans', { Title: 'Scan ' + sc.date, ScanDate: sc.date, Score: sc.score, Detail: sc.detail || '' });
      S.scans.push(sc);
    },
    saveScanState: async function () { /* live state derives from lists; nothing extra */ },
    /* the Alerts list itself is written by the scheduled monitor
       (application permissions, outside this browser session) — the
       browser only ever flips its own Acknowledged flag */
    acknowledgeAlert: async function (a) {
      await patchItem('Alerts', a._sp, { Acknowledged: true });
      a.ack = true;
    },
    addVendor: async function (v) {
      v._sp = await addItem('Vendors', leaveOutBlank({
        Title: v.name, RefId: v.id, Service: v.service, DataAccessed: v.dataAccessed || '',
        Criticality: v.criticality, ReviewStatus: v.reviewStatus, LastReviewed: v.lastReviewed || '',
        NextReviewDue: v.nextReviewDue || '', Certifications: v.certifications || '', Owner: v.owner,
        Notes: v.notes || '', ContactEmail: v.contactEmail || '', Controls: csv(v.controls), RiskRefs: csv(v.riskRefs),
        QuestionnaireStatus: v.questionnaireStatus || 'Not sent', QuestionnaireSentDate: v.questionnaireSentDate || '',
        QuestionnaireAnswers: JSON.stringify(v.questionnaireAnswers || {}), QuestionnaireReceivedDate: v.questionnaireReceivedDate || '',
        CalRef: v.calRef || '', PublicListed: !!v.publicListed, DataCategories: csv(v.dataCategories),
        CertExpiryDate: v.certExpiryDate || '', Tier: v.tier ? JSON.stringify(v.tier) : '',
        ContractInPlace: !!v.contract, DpaInPlace: !!v.dpa, Apps: csv(v.apps || []), Subservice: v.subservice || '', Csocs: v.csocs || '',
        Exit: window.CheckpointLib.supplierExitJson(v.exit)
      }, ['Exit']));
      S.vendors.push(v);
    },
    updateVendor: async function (v) {
      await patchItem('Vendors', v._sp, {
        Title: v.name, Service: v.service, DataAccessed: v.dataAccessed || '', Criticality: v.criticality,
        ReviewStatus: v.reviewStatus, LastReviewed: v.lastReviewed || '', NextReviewDue: v.nextReviewDue || '',
        Certifications: v.certifications || '', Owner: v.owner, Notes: v.notes || '', ContactEmail: v.contactEmail || '',
        Controls: csv(v.controls), RiskRefs: csv(v.riskRefs), QuestionnaireStatus: v.questionnaireStatus || 'Not sent',
        QuestionnaireSentDate: v.questionnaireSentDate || '',
        QuestionnaireAnswers: JSON.stringify(v.questionnaireAnswers || {}), QuestionnaireReceivedDate: v.questionnaireReceivedDate || '',
        CalRef: v.calRef || '', PublicListed: !!v.publicListed, DataCategories: csv(v.dataCategories),
        CertExpiryDate: v.certExpiryDate || '', Tier: v.tier ? JSON.stringify(v.tier) : '',
        ContractInPlace: !!v.contract, DpaInPlace: !!v.dpa, Apps: csv(v.apps || []), Subservice: v.subservice || '', Csocs: v.csocs || '',
        Exit: window.CheckpointLib.supplierExitJson(v.exit)
      });
    },
    addAiSystem: async function (a) {
      a._sp = await addItem('AISystems', {
        Title: a.name, RefId: a.id, Purpose: a.purpose || '', Owner: a.owner, DataSources: a.dataSources || '',
        ModelType: a.modelType || '', Vendor: a.vendor || '', RiskTier: a.riskTier,
        ImpactAssessmentStatus: a.impactAssessmentStatus, HumanOversight: a.humanOversight || '',
        LastReviewed: a.lastReviewed || '', SpId: a.spId || '', AiActAnswers: JSON.stringify(a.aiActAnswers || {}),
        IntendedUse: a.intendedUse || '', DataProvenance: a.dataProvenance || '', OrgRole: a.orgRole || '', Responsibilities: a.responsibilities || '',
        ImpactAssessment: a.impactAssessment ? JSON.stringify(a.impactAssessment) : ''
      });
      S.aiSystems.push(a);
    },
    updateAiSystem: async function (a) {
      await patchItem('AISystems', a._sp, {
        Title: a.name, Purpose: a.purpose || '', Owner: a.owner, DataSources: a.dataSources || '',
        ModelType: a.modelType || '', Vendor: a.vendor || '', RiskTier: a.riskTier,
        ImpactAssessmentStatus: a.impactAssessmentStatus, HumanOversight: a.humanOversight || '',
        LastReviewed: a.lastReviewed || '', SpId: a.spId || '', AiActAnswers: JSON.stringify(a.aiActAnswers || {}),
        IntendedUse: a.intendedUse || '', DataProvenance: a.dataProvenance || '', OrgRole: a.orgRole || '', Responsibilities: a.responsibilities || '',
        ImpactAssessment: a.impactAssessment ? JSON.stringify(a.impactAssessment) : ''
      });
    },
    /* Upsert by checkId — see the demo store's copy of this method for
       why a check may only ever hold one disposition row. */
    setCheckDisposition: async function (d) {
      S.checkDispositions = S.checkDispositions || [];
      var fields = {
        Title: d.checkId, CheckId: d.checkId, Disposition: d.disposition, AlternativeTool: d.tool || '',
        Justification: d.justification || '', EvidenceUrl: d.evidenceUrl || '', Owner: d.owner || '',
        LastVerified: d.lastVerified || '', ReviewDue: d.reviewDue || ''
      };
      var existing = S.checkDispositions.find(function (x) { return x.checkId === d.checkId; });
      if (existing) {
        await patchItem('CheckDispositions', existing._sp, fields);
        Object.assign(existing, d);
      } else {
        d._sp = await addItem('CheckDispositions', fields);
        S.checkDispositions.push(d);
      }
    },
    /* Deleted outright rather than flagged inactive: absence of a row IS
       the 'microsoft' default, so a cleared disposition and a check that
       never had one must be indistinguishable to checkResult(). The
       AuditLog carries the history of who set and cleared it. */
    clearCheckDisposition: async function (checkId) {
      var existing = (S.checkDispositions || []).find(function (x) { return x.checkId === checkId; });
      if (!existing) return;
      await Graph.g('/sites/' + siteId + '/lists/' + lists.CheckDispositions + '/items/' + existing._sp, { method: 'DELETE', scopes: CONFIG.scopesProvision });
      S.checkDispositions = S.checkDispositions.filter(function (x) { return x.checkId !== checkId; });
    },
    /* app.js already unshifts to S.activity — the store only writes the item */
    logActivity: async function (msg) {
      var t = storeToday();
      await addItem('Activity', { Title: 'Entry', Message: msg, EntryDate: t });
    },
    setEntitlement: async function (fw, enabled) {
      S.entitlements[fw] = enabled;
      if (entRowId[fw]) {
        await patchItem('Entitlements', entRowId[fw], { Enabled: enabled });
      } else {
        entRowId[fw] = await addItem('Entitlements', { Title: (window.FRAMEWORKS[fw] || {}).name || fw, FrameworkId: fw, Enabled: enabled });
      }
    },
    setSetting: async function (key, value) {
      var before = S.settings[key];
      S.settings[key] = value;
      _settingsCache = null;
      async function write() {
        /* Read the row as it is now. Another window may have created it
           (one row per setting, never a second) or changed it: keep
           that change and apply only this window's (lib mergeSettingValue). */
        var rowId = settingsRowId[key];
        var fresh = null;
        try {
          if (rowId) fresh = await Graph.g('/sites/' + siteId + '/lists/' + lists.Settings + '/items/' + rowId + '?$expand=fields', provisionOpts);
          else {
            var rows = await Graph.gAll('/sites/' + siteId + '/lists/' + lists.Settings + '/items?$expand=fields&$top=999', provisionOpts);
            fresh = rows.filter(function (i) { return i.fields && i.fields.SettingKey === key; }).pop() || null;
            if (fresh) rowId = settingsRowId[key] = fresh.id;
          }
        } catch (e) { fresh = null; }
        if (rowId) {
          var base = rawBase['Settings|' + rowId];
          var server = fresh && fresh.fields ? fresh.fields.SettingValue : undefined;
          var send = value;
          if (server !== undefined) {
            /* What this window last knew: the row as read or written, or
               (a row another window made) the value it held before. */
            /* A row this window never read (another window made it after this one loaded) has no earlier copy to compare with, so this
               window's value is its own additions to nothing. It must not be taken from the value held in memory: the app puts the new
               value there before it calls this, which made this window's change look like no change and lost it (found 24 Dec 2026). */
            var known = base ? base.SettingValue : undefined;
            var clash = window.CheckpointLib.settingMergeConflicts(known, server, value);
            if (!clash.length && window.CheckpointLib.settingDecisionClash(key, known, server, value)) clash = ['now ' + String(server).slice(0, 40)];
            if (clash.length) {
              S.settings[key] = server;
              var cerr = userError('The setting "' + key + '" was changed in another window or by another person at the same time (' + clash.slice(0, 5).join(', ') + '). Nothing was saved. Reload Checkpoint to see the latest, then make the change again.');
              cerr.staleWindow = true; cerr.fields = clash;
              throw cerr;
            }
            send = window.CheckpointLib.mergeSettingValue(known, server, value);
            rawBase['Settings|' + rowId] = Object.assign({}, base || fresh.fields, { SettingValue: server });
          }
          if (send !== value) S.settings[key] = send;
          try { await patchItem('Settings', rowId, { SettingValue: send }); }
          catch (pe) {
            /* A save that did not land must not leave this window believing it has read the row: the retry would then
               take the other window's entries as ones this window had removed. */
            if (base) rawBase['Settings|' + rowId] = base; else delete rawBase['Settings|' + rowId];
            throw pe;
          }
          return;
        }
        settingsRowId[key] = await addItem('Settings', { Title: key, SettingKey: key, SettingValue: value });
      }
      try {
        await write();
      } catch (e) {
        /* One self-heal attempt (see widenTextColumnIfNarrow() above),
           then one retry. If the column was already wide, widening
           failed, or the retry still fails, the ORIGINAL error
           propagates unchanged — a genuine permissions/network failure
           is never masked as if it had silently self-corrected. */
        if (e && e.staleWindow) throw e;
        var healed = false;
        try { healed = await widenTextColumnIfNarrow('Settings', 'SettingValue'); } catch (e2) { /* best-effort only */ }
        if (!healed) throw e;
        await write();
      }
      if (STAFF_INFO_ALLOW.indexOf(key) >= 0) syncStaffInfo();
    },
    listDocuments: async function () {
      if (!docDriveId) return [];
      var files = await Graph.listDriveFiles(docDriveId);
      return files.map(function (f) {
        var d = docMetaFrom(f.fields);
        d.id = f.id; d.name = f.name; d.url = f.url; d.size = f.size;
        d.modified = f.modified; d.category = f.category;
        return d;
      });
    },
    /* meta (optional) is a partial document-control record — see
       DOC_FIELD_MAP. extraFields (optional) is raw SharePoint column
       names, bypassing that map entirely — currently only used to
       write DocEvidenceJson (captureAutoEvidence() in app.js), which
       has no business being part of the document-control record every
       other Documents-view read pulls back via docMetaFrom(). The file
       is uploaded first and the fields patched second (one combined
       PATCH covering both meta and extraFields), so a metadata failure
       never loses the upload: the returned object carries `metaError`
       instead, and the caller decides how loudly to say "saved, but
       its details didn't stick". */
    /* The Microsoft 365 Copilot briefing, into Documents/Copilot briefing/,
       replacing the last one. */
    uploadCopilotBriefing: async function (filename, blob) {
      if (!docDriveId) throw new Error('Document library is still provisioning — try again in a moment.');
      var item = await Graph.uploadFileToPath(docDriveId, [window.CheckpointLib.COPILOT_ROOT], filename, blob);
      return { name: item.name || filename, url: item.webUrl || '' };
    },
    /* The Checkpoint site's address, for the Copilot agent's knowledge. */
    siteWebUrl: async function () {
      if (!siteId) await resolveSiteFresh();
      return (await Graph.g('/sites/' + siteId + '?$select=webUrl', provisionOpts)).webUrl || '';
    },
    /* A backup zip into Documents/Checkpoint backups/. */
    uploadBackup: async function (filename, blob) {
      if (!docDriveId) throw new Error('Document library is still provisioning — try again in a moment.');
      var item = await Graph.uploadFileToPath(docDriveId, [window.CheckpointLib.BACKUP_ROOT], filename, blob);
      return { name: item.name || filename, url: item.webUrl || '' };
    },
    /* What was sent to a customer with a completed questionnaire: the file and the message, into Documents/Questionnaires sent/. */
    uploadQuestionnaireCopy: async function (filename, blob) {
      if (!docDriveId) throw new Error('Document library is still provisioning — try again in a moment.');
      var item = await Graph.uploadFileToPath(docDriveId, [window.CheckpointLib.QUESTIONNAIRE_ROOT], filename, blob);
      return { name: item.name || filename, url: item.webUrl || '' };
    },
    uploadDocument: async function (file, category, meta, extraFields) {
      if (!docDriveId) throw new Error('Document library is still provisioning — try again in a moment.');
      var item = await Graph.uploadSmallFile(docDriveId, category || 'Other', file.name, file);
      var doc = { id: item.id, name: item.name, url: item.webUrl };
      var fields = Object.assign({}, meta ? docFieldsFrom(meta) : {}, extraFields || {});
      if (Object.keys(fields).length) {
        try { await Graph.setDriveItemFields(docDriveId, item.id, fields); }
        catch (e) { doc.metaError = e.message || String(e); }
      }
      return doc;
    },
    /* Evidence folders — see lib.js planEvidenceFolders(). Ensures
       Documents/Evidence/<framework>/<control> exists for every planned
       item (when opts.create), then reads how many files each holds and
       the newest file's date. One framework failing (permissions, a
       locked library) never stops the others. Returns
       { folders: { evidenceKey: { id, url, count, latest, names } },
         created, errors }. */
    syncEvidenceFolders: async function (plan, opts) {
      opts = opts || {};
      var Lib = window.CheckpointLib;
      var out = { folders: {}, created: 0, errors: [] };
      if (!docDriveId) return out;
      for (var i = 0; i < plan.length; i++) {
        var p = plan[i];
        try {
          var fwFolder = await Graph.ensureFolderPath(docDriveId, [Lib.EVIDENCE_ROOT, p.folder]);
          var existing = await Graph.listChildFolders(docDriveId, fwFolder.id);
          var diff = Lib.diffEvidenceFolders(p.items, existing);
          var linked = diff.found.map(function (f) { return { item: f.item, id: f.folder.id, url: f.folder.webUrl, childCount: f.folder.childCount }; });
          if (opts.create && diff.missing.length) {
            var made = await Graph.createChildFolders(docDriveId, fwFolder.id, diff.missing.map(function (m) { return m.name; }));
            diff.missing.forEach(function (m) {
              var f = made[m.name];
              if (!f) return;
              out.created++;
              linked.push({ item: m, id: f.id, url: f.webUrl, childCount: 0 });
            });
          }
          var toRead = linked.filter(function (l) { return l.childCount > 0; });
          var files = await Graph.listChildrenMany(docDriveId, toRead.map(function (l) { return l.id; }));
          linked.forEach(function (l) {
            var sum = Lib.evidenceFolderSummary(files[l.id] || []);
            out.folders[l.item.key] = { id: l.id, url: l.url, count: sum.count, latest: sum.latest, names: sum.names };
          });
        } catch (e) {
          out.errors.push(p.folder + ': ' + (e.message || e));
        }
      }
      return out;
    },
    /* Uploads files into one item's evidence folder. target is the
       folder the sync already found ({ id, url }) — used as-is so a
       folder someone renamed keeps receiving its files — or, before
       any sync, { fwFolder, itemFolder } names to create. Returns
       { folder: { id, url }, uploaded: [names], failed: [{ name, error }] }. */
    addEvidenceFiles: async function (target, files) {
      if (!docDriveId) throw new Error('Document library is still provisioning — try again in a moment.');
      var folder = target.id ? { id: target.id, webUrl: target.url }
        : await Graph.ensureFolderPath(docDriveId, [window.CheckpointLib.EVIDENCE_ROOT, target.fwFolder, target.itemFolder]);
      var res = { folder: { id: folder.id, url: folder.webUrl }, uploaded: [], failed: [] };
      for (var i = 0; i < files.length; i++) {
        try { await Graph.uploadSmallFileTo(docDriveId, folder.id, files[i].name, files[i]); res.uploaded.push(files[i].name); }
        catch (e) { res.failed.push({ name: files[i].name, error: e.message || String(e) }); }
      }
      return res;
    },
    updateDocumentMeta: async function (itemId, meta) {
      if (!docDriveId) throw new Error('Document library is still provisioning — try again in a moment.');
      await Graph.setDriveItemFields(docDriveId, itemId, docFieldsFrom(meta));
    },
    /* Bulk-created one row per recipient when a campaign is launched.
       Rows are added sequentially rather than in a $batch: a campaign
       across a few hundred staff is a one-off action with a progress
       indicator, and a partial failure that leaves the rows already
       written in place is far better than a batch that half-applies
       with no record of which half. onProgress lets the caller show
       how far it got. */
    addAttestations: async function (rows, onProgress) {
      await checkIdFree('Attestations', rows.map(function (a) { return a.id; }));
      for (var i = 0; i < rows.length; i++) {
        var a = rows[i];
        a._sp = await addItem('Attestations', leaveOutBlank({
          Title: a.id, RefId: a.id, Campaign: a.campaign, DocName: a.docName,
          DocVersion: a.docVersion || '', DocUrl: a.docUrl || '',
          UserUpn: a.upn, UserName: a.userName || '', UserId: a.userId || '',
          AssignedDate: a.assigned, AcknowledgedDate: a.acknowledged || '',
          Status: a.status || 'Assigned', Note: a.note || ''
        }, ['UserId']));
        S.attestations.push(a);
        if (onProgress) onProgress(i + 1, rows.length);
      }
    },
    updateAttestation: async function (a) {
      await patchItem('Attestations', a._sp, {
        AcknowledgedDate: a.acknowledged || '', Status: a.status || 'Assigned', Note: a.note || ''
      });
    },
    addTrainingAssignments: async function (rows, onProgress) {
      await checkIdFree('Training', rows.map(function (t) { return t.id; }));
      for (var i = 0; i < rows.length; i++) {
        var t = rows[i];
        t._sp = await addItem('Training', leaveOutBlank({
          Title: t.id, RefId: t.id, Campaign: t.campaign,
          CourseId: t.courseId, CourseTitle: t.courseTitle, CourseVersion: t.courseVersion,
          UserUpn: t.upn, UserName: t.userName || '', UserId: t.userId || '',
          AssignedDate: t.assigned, DueDate: t.due || '', CompletedDate: t.completed || '',
          Status: t.status || 'Assigned', Score: t.score || '', Attempts: t.attempts || 0,
          Source: t.source || 'campaign', Note: t.note || ''
        }, ['UserId']));
        S.training.push(t);
        if (onProgress) onProgress(i + 1, rows.length);
      }
    },
    updateTrainingRecord: async function (t) {
      await patchItem('Training', t._sp, {
        CompletedDate: t.completed || '', Status: t.status || 'Assigned',
        Score: t.score || '', Attempts: t.attempts || 0, Note: t.note || '',
        Method: t.method || '', QuizLog: t.quizLog || ''
      });
    },
    addAudit: async function (a) {
      a._sp = await addItem('Audits', {
        Title: a.id, RefId: a.id, Framework: a.fw, Scope: a.scope, Auditor: a.auditor,
        PlannedDate: a.planned, CompletedDate: a.completed || '', Status: a.status,
        Summary: a.summary || '', FindingRefs: csv(a.findingRefs), Results: JSON.stringify(a.results || {})
      });
      S.audits.push(a);
    },
    updateAudit: async function (a) {
      await patchItem('Audits', a._sp, { CompletedDate: a.completed || '', Status: a.status, Summary: a.summary || '', FindingRefs: csv(a.findingRefs), Results: JSON.stringify(a.results || {}) });
    },
    addIncident: async function (n) {
      n._sp = await addItem('Incidents', leaveOutBlank(incidentFields(n), ['ContainedDate', 'SupplierRef']));
      S.incidents.push(n);
    },
    updateIncident: async function (n) {
      await patchItem('Incidents', n._sp, incidentFields(n));
      /* An incident saved before 1.307.7 held only its ID as the title; the title shown came from the audit log. This save wrote it. */
      if (n.titleFromHistory) {
        delete n.titleFromHistory;
        var acc = (typeof Graph !== 'undefined' && Graph.getAccount && Graph.getAccount()) || null;
        try {
          await this.appendAudit({ actor: (acc && (acc.name || acc.username)) || 'Practitioner', actorId: (acc && (acc.homeAccountId || acc.localAccountId)) || '',
            action: 'Incident title saved', targetType: 'Incident', targetId: String(n.id), before: n.id, after: String(n.title || '').slice(0, 255),
            entryDateTime: new Date().toISOString() });
        } catch (e) { console.warn('Incident title audit entry not written', e); }
      }
    },
    addReview: async function (r) {
      r._sp = await addItem('Reviews', {
        Title: r.id, RefId: r.id, ReviewDate: r.date, Attendees: r.attendees,
        Inputs: r.inputs, Decisions: r.decisions, NextDue: r.nextDue || '', Record: r.record || ''
      });
      S.reviews.push(r);
    },
    updateReview: async function (r) {
      await patchItem('Reviews', r._sp, { Record: r.record || '', Decisions: r.decisions || '' });
    },
    addAsset: async function (a) {
      a._sp = await addItem('Assets', assetFields(a, true));
      S.assets = S.assets || [];
      S.assets.push(a);
    },
    updateAsset: async function (a) { await patchItem('Assets', a._sp, assetFields(a, false)); },
    deleteAsset: async function (a) {
      await deleteRow('Assets', a._sp, a.id || a.name || null);
      S.assets = (S.assets || []).filter(function (x) { return x !== a; });
    },
    addRopa: async function (r) { r._sp = await addItem('ProcessingActivities', ropaFields(r, true)); S.ropa = S.ropa || []; S.ropa.push(r); },
    updateRopa: async function (r) { await patchItem('ProcessingActivities', r._sp, ropaFields(r, false)); },
    deleteRopa: async function (r) {
      await deleteRow('ProcessingActivities', r._sp, r.id || r.name || null);
      S.ropa = (S.ropa || []).filter(function (x) { return x !== r; });
    },
    addPrivacyRequest: async function (r) { r._sp = await addItem('PrivacyRequests', privacyRequestFields(r, true)); S.privacyRequests = S.privacyRequests || []; S.privacyRequests.push(r); },
    updatePrivacyRequest: async function (r) { await patchItem('PrivacyRequests', r._sp, privacyRequestFields(r, false)); },
    addLegal: async function (r) {
      r._sp = await addItem('LegalRegister', legalFields(r, true));
      S.legal = S.legal || [];
      S.legal.push(r);
    },
    updateLegal: async function (r) { await patchItem('LegalRegister', r._sp, legalFields(r, false)); },
    deleteLegal: async function (r) {
      await deleteRow('LegalRegister', r._sp, r.id || r.name || null);
      S.legal = (S.legal || []).filter(function (x) { return x !== r; });
    },
    addAnswer: async function (a) {
      a._sp = await addItem('Answers', answerFields(a, true));
      S.answers = S.answers || [];
      S.answers.push(a);
    },
    updateAnswer: async function (a) {
      await patchItem('Answers', a._sp, answerFields(a, false));
    },
    deleteAnswer: async function (a) {
      await deleteRow('Answers', a._sp, a.id || a.name || null);
      S.answers = (S.answers || []).filter(function (x) { return x !== a; });
    },
    addObjective: async function (o) {
      o._sp = await addItem('Objectives', {
        Title: o.title, RefId: o.id, Metric: o.metric || '', Target: o.target || '',
        Owner: o.owner, DueDate: o.due || '', Status: o.status || 'Not started', ProgressNotes: o.notes || '', Resources: o.resources || '', Cia: (o.cia || []).join(',')
      });
      S.objectives.push(o);
    },
    deleteObjective: async function (o) {
      await deleteRow('Objectives', o._sp, o.id || o.name || null);
      if (S) S.objectives = (S.objectives || []).filter(function (x) { return x !== o; });
    },
    /* SharePoint's saved versions of every control and clause row, for
       "Changes with no audit entry" (lib unloggedFieldChanges, 1.246.0).
       Read-only. Returns [{ key, kind, title, versions: [{ at, by,
       fields }] }]; a row whose history can't be read is listed in
       `unreadable`. onProgress(done, total) is optional. */
    rowVersions: async function (state, onProgress) {
      /* The records come from the caller (the window's own registers),
         not this store's copy: MineGuard's 1.247.0 session had no copy
         here and the check failed with "reading 'controls'" (1.248.0). */
      if (typeof state === 'function') { onProgress = state; state = null; }
      var src = state || S || {};
      var jobs = [];
      (src.controls || []).forEach(function (c) { if (c._sp) jobs.push({ list: 'Controls', id: c._sp, key: (c.fw || 'iso27001') + '|' + c.id, kind: 'Control', title: c.t || '' }); });
      /* The audit log names a clause the way the screen does, with the
         framework's own name ("ISO 42001 Clause 9.2"), while the record key
         here uses the framework id ("iso42001 Clause 9.2"). auditKey is the
         audit log's spelling, so the check finds the entry (1.308.5). */
      var fwLabel = function (fw) { return ((window.FRAMEWORKS || {})[fw] || {}).name || (window.ADDON_MODULE_NAMES || {})[fw] || fw; };
      (src.clauses || []).forEach(function (c) { if (c._sp) jobs.push({ list: 'Clauses', id: c._sp, key: (c.fw && c.fw !== 'iso27001' ? c.fw + ' ' : '') + 'Clause ' + c.id, auditKey: (c.fw && c.fw !== 'iso27001' ? fwLabel(c.fw) + ' ' : '') + 'Clause ' + c.id, kind: 'Clause', title: c.t || '' }); });
      var out = [], unreadable = [], next = 0, done = 0;
      async function one(j) {
        var base = '/sites/' + siteId + '/lists/' + lists[j.list] + '/items/' + j.id + '/versions';
        var vs;
        try { vs = await Graph.gAll(base + '?$expand=fields&$top=200', provisionOpts); }
        catch (e) { if (e && e.status === 400) vs = await Graph.gAll(base + '?$top=200', provisionOpts); else throw e; }
        for (var i = 0; i < vs.length; i++) {
          if (!vs[i].fields && vs[i].id) {
            try { vs[i].fields = await Graph.g(base + '/' + encodeURIComponent(vs[i].id) + '/fields', provisionOpts); } catch (e) { vs[i].fields = null; }
          }
        }
        return vs.map(function (v) {
          var by = v.lastModifiedBy && (v.lastModifiedBy.user || v.lastModifiedBy.application);
          return { at: v.lastModifiedDateTime, by: by ? (by.displayName || by.email || '') : '', fields: v.fields || null };
        });
      }
      async function worker() {
        while (next < jobs.length) {
          var j = jobs[next++];
          try { out.push({ key: j.key, auditKey: j.auditKey || j.key, kind: j.kind, title: j.title, versions: await one(j) }); }
          catch (e) { unreadable.push(j.key); }
          done++;
          if (onProgress) onProgress(done, jobs.length);
        }
      }
      var pool = [];
      for (var w = 0; w < Math.min(LOAD_CONCURRENCY, jobs.length); w++) pool.push(worker());
      await Promise.all(pool);
      return { records: out, unreadable: unreadable, total: jobs.length };
    },
    updateObjective: async function (o) {
      await patchItem('Objectives', o._sp, {
        Title: o.title, Metric: o.metric || '', Target: o.target || '',
        Owner: o.owner, DueDate: o.due || '', Status: o.status, ProgressNotes: o.notes || '', Resources: o.resources || '', Cia: (o.cia || []).join(',')
      });
    },
    addCalendarItem: async function (c) {
      c._sp = await addItem('Calendar', {
        Title: c.title, RefId: c.id, Category: c.category, Frequency: c.freq,
        NextDue: c.nextDue || '', LastCompleted: c.lastCompleted || '', Owner: c.owner,
        Notes: c.notes || '', Status: c.status || 'Active'
      });
      S.calendar.push(c);
    },
    /* Every editable field, not just the dates: completing an
       operating-rhythm activity records its evidence in Notes, and an
       organisation can change an activity's frequency, owner or title. */
    updateCalendarItem: async function (c) {
      await patchItem('Calendar', c._sp, {
        Title: c.title, Category: c.category, Frequency: c.freq, Owner: c.owner || '',
        NextDue: c.nextDue || '', LastCompleted: c.lastCompleted || '', Notes: c.notes || '', Status: c.status || 'Active'
      });
    },
    appendAudit: async function (entry) {
      /* Chain to the newest entry we currently hold. S.auditLog is
         newest-first, so [0] is the predecessor. A hashing failure must
         never block the audit write itself -- an unchained entry is a
         gap in the proof, a missing entry is a gap in the record, and
         the second is far worse. */
      try {
        var prev = (S.auditLog && S.auditLog[0] && S.auditLog[0].entryHash) || '';
        entry.prevHash = prev;
        entry.entryHash = await window.CheckpointLib.auditEntryHash(crypto.subtle, entry, prev);
      } catch (e) { entry.prevHash = ''; entry.entryHash = ''; }
      entry._sp = await addItem('AuditLog', {
        Title: entry.action, Actor: entry.actor, ActorId: entry.actorId, Action: entry.action,
        TargetType: entry.targetType, TargetId: entry.targetId, Before: entry.before || '',
        After: entry.after || '', EntryDateTime: entry.entryDateTime,
        EntryHash: entry.entryHash || '', PrevHash: entry.prevHash || ''
      });
      S.auditLog.unshift(entry);
    },
    /* Upsert by DocName — a policy has exactly one current edited
       version, and re-saving must replace it rather than accumulate
       revisions the renderer would then have to choose between. The
       audit log is where the history of who changed what lives.
       (This lived inside DemoStore by mistake, where the demo's own
       version overrode it, so a live tenant had no savePolicyDraft and
       every edited policy failed to save.) */
    savePolicyDraft: async function (draft) {
      S.policyDrafts = S.policyDrafts || [];
      var existing = S.policyDrafts.find(function (d) { return d.docName === draft.docName; });
      if (!existing) {
        var cleared = (S._clearedPolicyDrafts || []).find(function (d) { return d.docName === draft.docName; });
        if (cleared) {
          S._clearedPolicyDrafts = S._clearedPolicyDrafts.filter(function (d) { return d !== cleared; });
          existing = { _sp: cleared._sp, docName: cleared.docName };
          S.policyDrafts.push(existing);
        }
      }
      if (!existing) {
        /* Another window may have saved this policy since this one
           opened: update that row rather than add a second (1.245.0). */
        var rows = await Graph.gAll('/sites/' + siteId + '/lists/' + lists.PolicyDrafts + '/items?$expand=fields&$top=999', provisionOpts);
        var row = rows.filter(function (i) { return i.fields && i.fields.DocName === draft.docName; }).pop();
        if (row) {
          rawBase['PolicyDrafts|' + row.id] = Object.assign({}, row.fields);
          existing = { _sp: row.id, docName: draft.docName };
          S.policyDrafts.push(existing);
        }
      }
      var fields = {
        Title: draft.docName, DocName: draft.docName, TplId: draft.tplId || '',
        Content: JSON.stringify(draft.content), UpdatedBy: draft.updatedBy || '', UpdatedDate: draft.updatedDate || ''
      };
      if (existing) {
        await patchItem('PolicyDrafts', existing._sp, fields);
        Object.assign(existing, draft);
      } else {
        draft._sp = await addItem('PolicyDrafts', fields);
        S.policyDrafts.push(draft);
      }
    },
    ensureNistSubcategories: ensureNistSubcategories,
    ensureDispIsm: ensureDispIsm,
    reconcileControls: reconcileControls,
    probeOnboardingState: probeOnboardingState,
    discoverOnboardedSites: discoverOnboardedSites,
    checkSetup: checkSetup, repairSetup: repairSetup, listCount: Object.keys(DEFS).length,
    readCachedActivation: readCachedActivation,
    validateSitePath: validateSitePath,
    reset: null /* never bulk-delete client data from the console */
  };
})();
