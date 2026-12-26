---
title: "ISM December 2026: Fixed Patching Deadlines, Daily Asset Discovery and Build Pipelines"
seoTitle: "ISM December 2026 Changes: What to Do Now"
description: "The December 2026 ISM sets fixed deadlines for fixing vulnerabilities, daily asset discovery and new controls for build pipelines, DNSSEC and AI. What to do."
date: 2026-12-20
author: "Compliance365"
tags: ["ISM", "DISP", "IRAP", "Vulnerability Management", "AI Governance", "Australia"]
image: "/assets/blog-ism-december-2026.svg"
---

<div style="background:#FAF7F1;border-radius:12px;padding:22px 26px;margin:24px 0;box-shadow:0 2px 8px rgba(0,0,0,0.04)">
  <p>ASD published the December 2026 release of the Information Security Manual (ISM) on 3 December 2026. The biggest change is vulnerability management. The old patching and scanning controls are replaced by a new set with <strong>fixed deadlines</strong>, and asset discovery moves from fortnightly to <strong>daily</strong>.</p>
  <p>There are also new controls for build pipelines, DNSSEC and AI. This post covers what changed and what to do about it. It is a summary: check the exact wording of each control in the ISM before you update your Statement of Applicability.</p>
</div>

<hr style="margin:36px 0;border:0;border-top:1px solid #DDD8CF" />

## Who this affects

The ISM is written for Australian Government entities, but its reach is wider. It is the control set behind IRAP assessments, DISP membership and many government and defence supply-chain contracts. If a contract, panel or assessor refers to "the ISM", it means the current release, so these changes will start appearing in questionnaires and assessments.

## 1. Vulnerabilities now have deadlines

This is the largest area of change, with around 40 new controls. ASD rescinded a number of older patching and vendor-mitigation controls and scanning controls, and added new ones that tell you how fast to act. How fast depends on whether a vulnerability is being exploited, whether the asset is internet-facing or high-risk, and how severe it is.

According to ASD's changes document, the main deadlines are:

| Situation | Temporary mitigation | Permanent fix |
|---|---|---|
| Being exploited (ISM-2183) | Within 1 hour | Within 24 hours |
| Working exploit, internet-facing or high-risk (ISM-2185) | Within 4 hours | Within 24 hours |
| Working exploit, other assets (ISM-2186) | Within 24 hours | Within 48 hours |
| Critical, no known exploit, internet-facing or high-risk (ISM-2187) | Within 4 hours | Within 48 hours |
| Critical, no known exploit, other assets (ISM-2188) | n/a | Within 7 days |
| Not critical, no known exploit, internet-facing or high-risk (ISM-2189) | n/a | Within 7 days |
| Not critical, no known exploit, other assets (ISM-2190) | n/a | Within 2 weeks |

Credible attack paths have their own deadlines: mitigated within four hours if the path comes from the internet or involves high-risk applications, otherwise within 24 hours (ISM-2191 and ISM-2192).

**What this means in practice:**

- Decide which of your assets count as internet-facing or high-risk, and write that down. Everything else depends on it.
- Work out whether you can actually meet a 24-hour fix on those assets. If not, the first job is the process (who is on call, who approves emergency changes), not the tooling.
- In Microsoft 365, Defender for Vulnerability Management and Intune can show what is exposed and what is outstanding, and give you dated evidence of when you acted.
- Record each decision and date. An assessor will ask for the record, not the intention.

## 2. Daily asset discovery and attack-path analysis

ISM-1807 was amended so asset discovery is done at least **daily**, where it used to be at least fortnightly. New controls ask for discovery from both inside and outside your network where that applies (ISM-2170), with results recorded in one place and reconciled against your asset register (ISM-2171).

New controls also ask for daily scanning of internet-facing assets and daily automated attack-path analysis (ISM-2201 to ISM-2208).

For a smaller organisation, the practical step is an asset register that is fed automatically (from Intune, Entra and your cloud accounts) rather than updated by hand, plus a scheduled external scan.

## 3. Build pipelines

A group of new controls (ISM-2210 to ISM-2229) covers CI/CD pipelines, which matters if you build software or automation. Themes include keeping pipeline definitions under version control, using short-lived build environments, managing secrets properly and separating duties so that the person who writes a change is not the only one who can deploy it. Another control (ISM-2230) restricts how software artefacts are imported.

## 4. DNSSEC

Three new controls (ISM-2231 to ISM-2233) ask you to sign your authoritative DNS zones with DNSSEC and to validate DNSSEC on your recursive resolvers. Check with your DNS provider whether they support it before you commit to a date.

## 5. AI

Two new controls build on the June and September 2026 releases:

- **ISM-2168:** contracts with AI providers should name the AI models and versions in use, with a minimum notice period before they change.
- **ISM-2169:** AI applications should not consent to your organisation's data being used for training.

If you use AI features in Microsoft 365 or other SaaS, check what your agreements say about models and training. This is also part of an AI system inventory if you are working towards ISO 42001.

## What to do this quarter

1. **Mark your internet-facing and high-risk assets** and put the list in your asset register.
2. **Set the remediation clocks** from the table above in your vulnerability procedure, and test whether you can meet them.
3. **Automate asset discovery** so it runs daily and the results reach your asset register.
4. **Review pipelines and DNS** if they are in scope for you.
5. **Check your AI contracts** for the model and training terms.
6. **Update your Statement of Applicability** once you have read the exact control wording.

If you are preparing for an IRAP assessment or DISP membership and want a second pair of eyes on these changes, see our [IRAP assessment readiness](/services/irap/) and [DISP membership readiness](/services/disp-ism-irap/) services. [Checkpoint](/checkpoint-console/) keeps the registers, reviews and evidence these controls ask for in your own Microsoft 365. For the earlier changes, see our post on the [September 2026 ISM](/blog/ism-september-2026-changes/).

<hr style="margin:36px 0;border:0;border-top:1px solid #DDD8CF" />

**Sources**

- ASD, [Information Security Manual: December 2026 changes](https://www.cyber.gov.au/sites/default/files/2026-11/ISM%20December%202026%20changes%20%28December%202026%29.pdf) (control numbers, deadlines, asset discovery, pipelines, DNSSEC and AI controls)
- ASD, [Information Security Manual (December 2026)](https://www.cyber.gov.au/ism/2026-12)

*Last reviewed 20 December 2026.*
