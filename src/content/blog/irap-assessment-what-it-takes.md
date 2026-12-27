---
title: "What an IRAP Assessment Really Takes"
seoTitle: "What an IRAP Assessment Takes in Australia"
description: "What drives the effort and timeline of an IRAP assessment, why readiness is most of the work, and how to keep both down without cutting corners."
date: 2026-12-02
author: "Compliance365"
tags: ["IRAP", "ISM", "Government", "Cloud", "Australia"]
lastModified: 2026-12-27
image: "/assets/blog-irap-what-it-takes.svg"
---

<div style="background:#FAF7F1;border-radius:12px;padding:22px 26px;margin:24px 0;box-shadow:0 2px 8px rgba(0,0,0,0.04)">
  <p>It usually starts with an email from a government customer's security team: "Can you send us your IRAP assessment report?" If you don't have one, the next questions are how much work it will be and how long it will take.</p>
  <p>The honest answer is that it depends mostly on decisions you make before the assessor arrives. This post sets out what the work actually involves, what drives the effort and the timeline, and how to keep both down without weakening the result.</p>
</div>

<hr style="margin:36px 0;border:0;border-top:1px solid #DDD8CF" />

## First, there is no IRAP certificate

The Infosec Registered Assessors Program (IRAP) is run by the Australian Signals Directorate (ASD). ASD endorses individual assessors, who assess a system against the Information Security Manual (ISM) at a stated classification, such as OFFICIAL: Sensitive or PROTECTED.

What you get at the end is an assessment report, not a certificate. ASD's own guidance is clear that an IRAP assessor does not accredit, certify or endorse a system, and that a completed assessment does not mean a system is "compliant" or "secure". The assessor doesn't even recommend whether to authorise it.

The decision belongs to your customer. Their authorising officer, usually the accountable authority or chief information security officer or a delegate, reads the report and decides whether to accept the risks it describes for their use.

This matters, because the goal is not to pass. It is a clear, credible report that each government customer can rely on. A report full of findings is still a report. It just makes the customer's decision harder.

## Two jobs, not one

(If you want help with the first one, see our [IRAP assessment readiness service](/services/irap/).)

Most of the confusion about IRAP comes from treating it as one job. It is two, and ASD's rules keep them apart.

- **Readiness.** Defining the system, determining which ISM controls apply to it, implementing them, documenting them and gathering the evidence.
- **The assessment.** An independent IRAP assessor plans the work, confirms the boundary, assesses each control and writes the IRAP assessment report and the controls matrix.

They have to be done by different people. ASD's guidance says an IRAP assessor cannot have contributed to the design or implementation of the system they assess. That includes drafting the system's documents, running the initial gap assessment or giving design advice. Conflicts through a related firm count too, and assessors must declare any conflict to ASD before they start.

So whoever helps you get ready cannot be the one who assesses you. Plan for both from the start.

There is also a third part that is easy to forget: your own people's time. Engineers implement and evidence controls. Someone has to own the system security plan and answer the assessor's questions. For many organisations it is the largest share of the effort.

## What drives the effort

### 1. The system boundary

This is the biggest lever by far. Every component inside the boundary has to meet the applicable ISM controls and be assessed. A boundary drawn around "the whole company" takes far more work than one drawn tightly around the service your government customers actually use.

A good boundary includes everything that stores, processes or protects the customer's information, and nothing else. Agree it with your customer early.

### 2. The classification

The controls that apply at PROTECTED are more numerous and more demanding than at OFFICIAL: Sensitive. Assess at the level your customers genuinely need, not the highest level you might one day want.

### 3. What you can inherit

If your service runs on a cloud platform that already has its own IRAP assessment, many physical, infrastructure and platform controls are the provider's responsibility. You still assess your own responsibilities, but you don't redo theirs. A clear record of which controls are inherited, shared or yours saves real time for you and the assessor.

### 4. How mature your technical controls already are

You don't pick ISM controls from a menu. Which ones apply is determined by your classification and by what your system actually does. If your system doesn't send email, for example, the email guidelines are out of scope. The Essential Eight sits inside the ISM, so a mature Essential Eight programme gives you a head start on some technical controls. It does not meet them, and neither does any other framework: each applicable ISM control is assessed on its own.

Don't expect much from ISO 27001. An ISO 27001 Statement of Applicability is not a system security plan or its annex, and the ISM goes far deeper than Annex A. Some personnel security carries across, but little else. An assessor will notice quickly if your documents are ISO 27001 material relabelled for IRAP.

### 5. The state of your documents

ASD's guidance expects the system owner to have its key documents written, accurate and approved before the assessment. These usually include:

- the system security plan and its annex
- a security risk management plan
- a cyber security incident response plan
- a continuous monitoring plan
- system design documents, and the policies and procedures behind them

Documents written in a rush just before the assessment tend to describe what people intend to do, not what they actually do. That gap becomes findings, and findings become time.

## How long it takes

Every timeline depends on scope. As a broad guide only:

| Stage | What to plan for |
|---|---|
| Readiness, with strong technical controls (such as a mature Essential Eight) and a tight boundary | About 3 to 6 months |
| Readiness, starting from scratch | About 6 to 12 months |
| The assessment, one well-bounded system | Several weeks to a few months, depending on scope and how quickly findings are addressed |

Treat these as a starting point for a conversation, not a plan. A good readiness partner will scope the work against your actual boundary and show the effort your own staff will need.

## Five ways to keep effort and time down

1. **Draw the boundary tightly, and agree it early.** Confirm with your customer what system and classification they need before anything else.
2. **Inherit what you can.** Build on cloud services that already have their own IRAP assessment, and record exactly which controls you inherit.
3. **Write documents from reality.** Describe what you actually do. If something isn't done yet, either do it or say so, rather than writing it as fact.
4. **Separate "not in place" from "not evidenced".** Many controls are working but nobody can show it. Those are usually the quickest wins.
5. **Run a pre-assessment.** Check your readiness against the ISM before the assessor arrives, so the assessment confirms what you already know.

## The report starts ageing the day it's issued

An IRAP report describes your system at a point in time, against the ISM version current when the assessment began. ASD updates the ISM regularly, and your system keeps changing.

For cloud services, the Protective Security Policy Framework expects Commonwealth entities to use providers that have had an IRAP assessment within the previous 24 months. A significant change to the system is also a reason to reassess. So IRAP is not a one-off. Plan for it as a cycle.

The cheapest way to handle the next assessment is to keep your control register and evidence current in between, rather than rebuilding it every two years.

## Buying a service? How to check a vendor's IRAP status

There is no IRAP certification to look up, so a badge or the words "IRAP certified" tell you little. ASD's consumer guide says providers should not claim their service is certified or approved by ASD or IRAP. Before you buy:

1. **Ask for the full report and the controls matrix.** A cover letter is not enough. The matrix lists each ISM control that applies, its status and the reason.
2. **Check the scope.** The services you plan to use need to be named in the report. A provider may have had only some of its products assessed.
3. **Check the classification.** An assessment at OFFICIAL: Sensitive does not cover PROTECTED information.
4. **Check the date.** For cloud services, the Protective Security Policy Framework expects an assessment within the previous 24 months.
5. **Check the assessor.** They should be on ASD's list of IRAP assessors, and independent of whoever designed the system or prepared it for assessment.
6. **Read the findings.** There is no pass or fail. Look at what was not in place, what the provider plans to do, and which controls are left for you.

Your authorising officer then decides whether to accept the risks. Source: [ASD, IRAP consumer guide](https://www.cyber.gov.au/irap/irap-consumer-guide).

<hr style="margin:36px 0;border:0;border-top:1px solid #DDD8CF" />

## The short version

| Question | Answer |
|---|---|
| Is there an IRAP certificate? | No. The assessor writes a report and controls matrix, and your customer decides whether to accept the risks |
| What does it involve? | Readiness, the independent assessment, and your own staff time |
| Does ISO 27001 count? | Only a little. Its SoA is not a system security plan |
| How do you check a vendor? | Ask for the full report and controls matrix, then check scope, classification, date and assessor |
| Can one firm do both? | Not for the same system. The assessor must be independent |
| Biggest driver of effort? | The system boundary, then the classification |
| How long? | Months for readiness, then weeks to months for the assessment |
| Is it a one-off? | No. Plan for reassessment, commonly every two years for cloud services |

Compliance365 helps cloud, SaaS and managed service providers, and government agencies, get ready for IRAP, and we work with ASD-endorsed IRAP assessors. See our [IRAP readiness service](/services/irap/), or take the free [ISM and IRAP readiness check](/checklist/disp-ism-irap/).
