---
title: "What an IRAP Assessment Really Costs and Takes"
seoTitle: "IRAP Assessment Cost and Timeline in Australia"
description: "What drives the cost and timeline of an IRAP assessment, why readiness is most of the work, and how to keep both down without cutting corners."
date: 2026-12-02
author: "Compliance365"
tags: ["IRAP", "ISM", "Government", "Cloud", "Australia"]
image: "/assets/blog-irap-cost-and-timeline.svg"
---

<div style="background:#FAF7F1;border-radius:12px;padding:22px 26px;margin:24px 0;box-shadow:0 2px 8px rgba(0,0,0,0.04)">
  <p>It usually starts with an email from a government customer's security team: "Can you send us your IRAP assessment report?" If you don't have one, the next questions are how much it will cost and how long it will take.</p>
  <p>The honest answer is that it depends mostly on decisions you make before the assessor arrives. This post sets out what you are actually paying for, what drives the cost and the timeline, and how to keep both down without weakening the result.</p>
</div>

<hr style="margin:36px 0;border:0;border-top:1px solid #DDD8CF" />

## First, there is no IRAP certificate

The Infosec Registered Assessors Program (IRAP) is run by the Australian Signals Directorate (ASD). ASD endorses individual assessors, who assess a system against the Information Security Manual (ISM) at a stated classification, such as OFFICIAL: Sensitive or PROTECTED.

What you get at the end is an assessment report, not a certificate. ASD's own guidance is clear that an IRAP assessor does not accredit, certify or endorse a system, and that a completed assessment does not mean a system is "compliant" or "secure". The assessor doesn't even recommend whether to authorise it.

The decision belongs to your customer. Their authorising officer, usually the accountable authority or chief information security officer or a delegate, reads the report and decides whether the remaining risk is acceptable for their use.

This matters for cost, because you are not paying to pass. You are paying for a clear, credible report that each government customer can rely on. A report full of findings is still a report. It just makes the customer's decision harder.

## You are paying two bills, not one

Most of the confusion about IRAP cost comes from treating it as one job. It is two, and ASD's rules keep them apart.

- **Readiness.** Defining the system, selecting the ISM controls that apply, implementing them, documenting them and gathering the evidence.
- **The assessment.** An independent IRAP assessor plans the work, confirms the boundary, assesses each control and writes the report.

They have to be done by different people. ASD's guidance says an IRAP assessor cannot have contributed to the design or implementation of the system they assess. That includes drafting the system's documents, running the initial gap assessment or giving design advice. Conflicts through a related firm count too, and assessors must declare any conflict to ASD before they start.

So whoever helps you get ready cannot be the one who assesses you. Plan for both from the start.

There is also a third cost that rarely appears in a quote: your own people's time. Engineers implement and evidence controls. Someone has to own the system security plan and answer the assessor's questions. For many organisations it is the largest cost.

## What drives the cost

### 1. The system boundary

This is the biggest lever by far. Every component inside the boundary has to meet the applicable ISM controls and be assessed. A boundary drawn around "the whole company" can cost far more than one drawn tightly around the service your government customers actually use.

A good boundary includes everything that stores, processes or protects the customer's information, and nothing else. Agree it with your customer early.

### 2. The classification

The controls that apply at PROTECTED are more numerous and more demanding than at OFFICIAL: Sensitive. Assess at the level your customers genuinely need, not the highest level you might one day want.

### 3. What you can inherit

If your service runs on a cloud platform that already has its own IRAP assessment, many physical, infrastructure and platform controls are the provider's responsibility. You still assess your own responsibilities, but you don't redo theirs. A clear record of which controls are inherited, shared or yours saves real time for you and the assessor.

### 4. How mature your security already is

An organisation already running ISO 27001 or the Essential Eight starts with a management system, a risk process and many of the controls in place. ISM controls are more detailed and more technical, so there is still work to do, but far less than starting from nothing.

### 5. The state of your documents

ASD's guidance expects the system owner to have its key documents written, accurate and approved before the assessment. These usually include:

- the system security plan and its annex
- a security risk management plan
- a cyber security incident response plan
- a continuous monitoring plan
- system design documents, and the policies and procedures behind them

Documents written in a rush just before the assessment tend to describe what people intend to do, not what they actually do. That gap becomes findings, and findings become time.

## Rough ranges, honestly stated

ASD does not publish fees, and every quote depends on scope. As a broad guide only:

| Item | What to plan for |
|---|---|
| Readiness, with ISO 27001 or Essential Eight in place and a tight boundary | About 3 to 6 months |
| Readiness, starting from scratch | About 6 to 12 months |
| The assessment, one well-bounded system at PROTECTED | Commonly about $50,000 to well over $100,000, over several weeks to a few months |
| Your own staff time | Often the largest cost. Estimate it separately |

Treat these as a starting point for a conversation, not a budget. A good readiness partner will cost the work against your actual boundary and show your own staff time separately from new spend.

## Five ways to keep cost and time down

1. **Draw the boundary tightly, and agree it early.** Confirm with your customer what system and classification they need before anything else.
2. **Inherit what you can.** Build on cloud services that already have their own IRAP assessment, and record exactly which controls you inherit.
3. **Write documents from reality.** Describe what you actually do. If something isn't done yet, either do it or say so, rather than writing it as fact.
4. **Separate "not in place" from "not evidenced".** Many controls are working but nobody can show it. Those are usually the quickest wins.
5. **Run a pre-assessment.** Check your readiness against the ISM before the assessor arrives, so the assessment confirms what you already know.

## The report starts ageing the day it's issued

An IRAP report describes your system at a point in time, against the ISM version current when the assessment began. ASD updates the ISM regularly, and your system keeps changing.

For cloud services, the Protective Security Policy Framework expects Commonwealth entities to use providers that have had an IRAP assessment within the previous 24 months. A significant change to the system is also a reason to reassess. So IRAP is not a one-off cost. Budget for it as a cycle.

The cheapest way to handle the next assessment is to keep your control register and evidence current in between, rather than rebuilding it every two years.

<hr style="margin:36px 0;border:0;border-top:1px solid #DDD8CF" />

## The short version

| Question | Answer |
|---|---|
| Is there an IRAP certificate? | No. You get an assessment report, and your customer decides |
| What am I paying for? | Readiness, the independent assessment, and your own staff time |
| Can one firm do both? | Not for the same system. The assessor must be independent |
| Biggest cost driver? | The system boundary, then the classification |
| How long? | Months for readiness, then weeks to months for the assessment |
| Is it a one-off? | No. Plan for reassessment, commonly every two years for cloud services |

Compliance365 helps cloud, SaaS and managed service providers, and government agencies, get ready for IRAP, and we work with ASD-endorsed IRAP assessors. See our [IRAP readiness service](/services/irap/), or take the free [ISM and IRAP readiness check](/checklist/disp-ism-irap/).
