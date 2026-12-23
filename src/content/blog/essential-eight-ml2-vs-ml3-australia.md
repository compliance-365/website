---
title: "Essential Eight Maturity Level 2 vs ML3: What's Actually Different?"
seoTitle: "Essential Eight ML2 vs ML3: What Changes"
description: "Most Australian organisations target Essential Eight ML2. What genuinely changes at ML3, who should pursue it, and what it takes to get there."
date: 2026-05-08
lastModified: 2026-12-18
author: "Compliance365"
tags: ["Essential Eight", "ACSC", "Australia", "Maturity Level"]
image: "/assets/blog-e8-ml2-vs-ml3.svg"
---

<div style="background:#f0fdf4;border:1px solid #16a34a;border-radius:12px;padding:16px 22px;margin:24px 0">
  <p style="margin:0"><strong>Update, December 2026:</strong> ASD published the Essentials, the successor to the Essential Eight, on 15 October 2026. Existing Essential Eight work counts towards it. See <a href="/resources/asd-essentials-framework/">ASD has published the Essentials: what it means for your Essential Eight work</a>. This post describes the Essential Eight as it stood when it was written.</p>
</div>

<div style="background:#FAF7F1;border-radius:12px;padding:22px 26px;margin:24px 0;box-shadow:0 2px 8px rgba(0,0,0,0.04)">
  <p>The Australian Cyber Security Centre's Essential Eight Maturity Model defines three maturity levels. In practice, most organisations target ML2 — either because it's what government procurement requires, or because ML3 feels abstract and expensive.</p>
  <p>This post explains what materially changes between ML2 and ML3, which organisations genuinely need ML3, and what the real uplift looks like in a Microsoft 365 environment.</p>
</div>

<hr style="margin:36px 0;border:0;border-top:1px solid #DDD8CF" />

## What ML2 actually requires

At Maturity Level 2, controls are applied consistently and are harder to bypass. The model asks for more than ML1 in three ways: it reaches more systems, it asks for phishing-resistant MFA, and it expects events to be logged centrally and protected from change.

- Controls reach **workstations and internet-facing servers**, not only workstations. Application control, for example, extends to internet-facing servers and every location other than user profiles and temporary folders
- **Phishing-resistant MFA** is required for users of online services and systems, and MFA events are logged centrally
- Controls are **enforced and evidenced**. A policy that says "we do MFA" does not meet ML2 if MFA is not enforced everywhere the model requires it

For a Microsoft 365 environment, reaching ML2 typically means Conditional Access policies that enforce MFA with phishing-resistant methods, application control through WDAC or App Control for Business with rules validated at least annually, privileged access revalidated at least every 12 months and disabled after 45 days of inactivity, and patching within the model's timeframes: 48 hours for critical or exploited vulnerabilities in online services, two weeks for the rest of the internet-facing estate and for office suites, browsers, email clients and PDF software, and one month for other applications and for workstation operating systems.

<hr style="margin:36px 0;border:0;border-top:1px solid #DDD8CF" />

## What genuinely changes at ML3

ML3 is oriented toward resistance to **sophisticated, persistent adversaries**. The model's shifts from ML2 are:

### 1. More of the environment is covered

At ML2, application control covers workstations and internet-facing servers. At ML3 it also covers non-internet-facing servers and drivers, and logs from workstations and internal servers must be analysed in a timely manner, not only collected. This is the largest driver of ML3 uplift effort.

### 2. Phishing-resistant MFA reaches data repositories and customers

ML2 already requires phishing-resistant MFA for users of online services and systems. ML3 adds MFA, and phishing-resistant MFA, for users of data repositories, and phishing-resistant MFA for customers of online customer services. In Microsoft 365 that usually means passkeys, FIDO2 security keys or Windows Hello for Business, enforced by an authentication strength policy.

### 3. Tighter patching and more to patch

At ML3, critical or exploited vulnerabilities in office suites, browsers, email clients, PDF software and security products must be fixed within 48 hours, the same window ML2 already applies to online services. Workstation and internal system operating systems move to 48 hours for critical or exploited flaws and one month for the rest. Drivers and firmware are added to scanning and patching, and the latest or previous release of the operating system must be in use.

### 4. Just-in-time privileged access and protected admin environments

ML2 already requires privileged access to be revalidated every 12 months, disabled after 45 days of inactivity, and administration through jump servers. ML3 adds **just-in-time administration**, least-privilege access, Secure Admin Workstations, and Credential Guard, Remote Credential Guard, memory integrity and Local Security Authority protection. In Microsoft 365, just-in-time access is implemented with Privileged Identity Management: admins request access for a defined window and it expires.

### 5. Application control goes further

ML2 already requires application control rule sets to be validated at least annually and Microsoft's recommended blocklist to be applied. ML3 adds non-internet-facing servers, restricting drivers to an approved set, and Microsoft's vulnerable driver blocklist.

<hr style="margin:36px 0;border:0;border-top:1px solid #DDD8CF" />

## Who actually needs ML3

ML3 is required or strongly expected in a small set of situations:

**Australian Government (Cabinet and SECRET systems).** The PSPF (Protective Security Policy Framework) aligns ML3 with systems handling Cabinet-in-confidence or sensitive national security information. If your organisation processes or handles this category of information, ML3 is the baseline expectation.

**Critical Infrastructure under the SOCI Act.** Critical Infrastructure entities (energy, water, financial system, communications, etc.) in sectors with heightened obligations often need to demonstrate ML3 to satisfy their CIRMP (Critical Infrastructure Risk Management Program). ACSC guidance explicitly references ML3 in this context.

**Defence contractors handling classified or sensitive compartmented information.** DISP (Defence Industry Security Program) membership requirements for the higher classifications align with ML3. If your contracts involve handling PROTECTED or above material, ML3 controls are expected.

**High-value commercial targets.** Some ASX 50 and ASX 100 companies in financial services, resources, and infrastructure pursue ML3 proactively because their risk profile (large sensitive datasets, significant regulatory exposure, sophisticated threat actors motivated to target them) justifies it. These are voluntary decisions, not regulatory mandates.

For most mid-market Australian organisations without specific classified information handling obligations, [ML2 is the appropriate and sufficient target](/services/essential-eight/). Pursuing ML3 when ML2 satisfies procurement requirements is an expensive use of security budget that diverts from higher-impact improvements elsewhere.

<hr style="margin:36px 0;border:0;border-top:1px solid #DDD8CF" />

## The practical ML3 uplift from ML2

For an organisation already at ML2 in a modern Microsoft 365 E5 environment, the ML3 uplift typically involves:

| Area | ML2 state | ML3 uplift required |
|---|---|---|
| MFA | Phishing-resistant MFA for online services and systems, events logged | Adds data repositories, and phishing-resistant MFA for customers |
| Application control | Workstations and internet-facing servers, rules validated annually | Adds non-internet-facing servers, drivers and the vulnerable driver blocklist |
| Patching | 48 hours (critical or exploited) for online services, two weeks for office suites, browsers, email, PDF and security products | Same 48-hour window for those products, workstation and server operating systems, drivers and firmware |
| Privileged access | 12-month revalidation, 45-day inactivity removal, jump servers | Just-in-time access, Secure Admin Workstations, credential protections |
| Coverage scope | Workstations and internet-facing servers | All servers, with log analysis for workstations and internal servers |

The most significant effort is usually extending phishing-resistant MFA to data repositories and customers, and bringing internal servers and drivers under application control. In a well-managed M365 E5 environment, ML3 uplift typically takes 8–14 additional weeks beyond ML2.

<hr style="margin:36px 0;border:0;border-top:1px solid #DDD8CF" />

## The most common ML3 gap we see

Organisations that believe they're at ML3 but aren't — and there are more of these than you'd expect — almost always have the same gap: **scope exceptions that aren't documented as accepted risk**.

ML3 requires full environment coverage with no unexplained gaps. A legacy system that's "too complex to patch quickly" or a shared account that exists for "operational reasons" isn't a gap — it's a failure to meet the maturity level. At ML2, the assessor will note it. At ML3, it will result in a downgrade.

If you're targeting ML3 for a government tender or SOCI compliance, get your assessor's specific gap list before the formal assessment, not during it.

<div style="background:#FBF0DD;border-radius:12px;padding:22px 26px;margin:36px 0;border-left:4px solid #BE4A1E;">
  <p><strong>Targeting Essential Eight ML2 or ML3?</strong> We deliver assessments and maturity uplift inside your existing Microsoft 365 environment — fixed-price, evidence-backed, and scoped to what you actually need rather than what looks impressive on paper.</p>
  <p style="margin-bottom:0">A 30-minute call will tell you where you sit today and what genuine ML2 or ML3 readiness looks like for your environment.</p>
</div>

<h2 style="margin-top:2rem">Next steps</h2>

<ul>
  <li>Explore our <a href="/services/essential-eight/">Essential Eight ML2 uplift service</a></li>
  <li>Try the free <a href="/checklist/essential-eight/">Essential Eight readiness checklist</a> — score your maturity in 15 minutes</li>
  <li>Book a <a href="/book/">30-minute call</a> to find out where you sit today</li>
</ul>
