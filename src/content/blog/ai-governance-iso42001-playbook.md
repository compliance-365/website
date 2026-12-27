---
title: "ISO 42001 (AI Governance): A Simple, Business-Ready Playbook"
seoTitle: "ISO 42001 AI Governance: A Business Playbook"
description: "A practical guide to implementing ISO 42001 AI governance using tools you already have — Microsoft 365, SharePoint and simple workflows."
date: 2025-10-17
author: "Compliance365"
tags: ["ISO 42001", "AI Governance", "Risk", "Microsoft 365", "AIMS", "Artificial Intelligence"]
image: "/assets/blog-iso42001-v2.svg"
lastModified: 2026-12-27
---

<div style="background:#FAF7F1;border-radius:12px;padding:24px 28px;margin:24px 0;box-shadow:0 2px 8px rgba(0,0,0,0.04)">
  <p><strong>ISO 42001 (ISO/IEC 42001:2023) is the international standard for an AI management system.</strong> It sets out how an organisation should decide which AI it uses, who is responsible, what could go wrong, and how it keeps control. It works like ISO 27001, but for AI, and you can be certified against it.</p>

  <p>To meet it, you need seven clauses of management system work (Clauses 4 to 10) and a decision on each of the 38 controls in Annex A. In practice that means an AI policy, a list of your AI systems, risk and impact assessments, human oversight, monitoring, an internal audit and a management review.</p>

  <p>This guide shows how to build each part with Microsoft 365, SharePoint and simple workflows. If you would rather have it done with you, see our <a href="/services/iso42001/">ISO 42001 certification consulting</a>.</p>
</div>

<hr style="margin:36px 0;border:0;border-top:1px solid #DDD8CF" />

<h2 style="color:#0B0B0C;font-size:1.6rem;font-weight:800;margin-top:2rem">What ISO 42001 requires</h2>

<p>An auditor will look for these. Most are familiar if you already hold ISO 27001. The two that are new are the AI system impact assessment and the AI controls in Annex A.</p>

<div style="background:#FAF7F1;border-radius:12px;padding:16px 20px;margin-top:12px;overflow-x:auto">
  <table style="width:100%;border-collapse:collapse;font-size:0.96rem">
    <thead style="background:#F5F0E8">
      <tr>
        <th style="text-align:left;padding:10px;border-bottom:2px solid #DDD8CF">Clause</th>
        <th style="text-align:left;padding:10px;border-bottom:2px solid #DDD8CF">What you need to show</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF"><strong>4. Context</strong></td>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF">A scope, and whether you develop, provide or use AI (many organisations do more than one)</td>
      </tr>
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF"><strong>5. Leadership</strong></td>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF">An AI policy approved by top management, with roles assigned</td>
      </tr>
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF"><strong>6. Planning</strong></td>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF">An AI risk assessment, a risk treatment plan, a Statement of Applicability, an AI system impact assessment process, and AI objectives</td>
      </tr>
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF"><strong>7. Support</strong></td>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF">Competent people, awareness training, and controlled documents</td>
      </tr>
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF"><strong>8. Operation</strong></td>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF">The risk and impact assessments actually carried out, and kept up to date</td>
      </tr>
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF"><strong>9. Performance evaluation</strong></td>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF">Monitoring results, an internal audit and a management review</td>
      </tr>
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF"><strong>10. Improvement</strong></td>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF">Problems recorded, corrected and checked</td>
      </tr>
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF"><strong>Annex A</strong></td>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF">A decision on <a href="/resources/iso42001-annex-a-controls/">each of 38 controls</a>, such as AI policy, data quality, the AI system life cycle, information for users, and suppliers</td>
      </tr>
    </tbody>
  </table>
</div>

<hr style="margin:36px 0;border:0;border-top:1px solid #DDD8CF" />

<h2 style="color:#0B0B0C;font-size:1.6rem;font-weight:800;margin-top:2rem"><span style="display:inline-flex;align-items:center;justify-content:center;min-width:1.6em;height:1.6em;padding:0 .2em;border-radius:6px;background:#BE4A1E;color:var(--on-accent);font-size:0.62em;font-weight:800;vertical-align:middle;margin-right:10px;font-family:Manrope,system-ui,sans-serif;">1</span> Build a simple, living register of all AI tools</h2>

<p>Most organisations don’t actually know:</p>

<ul>
  <li>What AI is being used</li>
  <li>Who approved it</li>
  <li>What data it touches</li>
  <li>How risky it is</li>
</ul>

<p>Start by fixing that with an <strong>AI register</strong>: one list of every AI system you use. The standard does not use the word “register”, but you can’t set a scope or assess risks without one.</p>

<div style="background:#FAF7F1;border-radius:12px;padding:16px 20px;margin-top:12px">
  <table style="width:100%;border-collapse:collapse;font-size:0.96rem">
    <thead style="background:#F5F0E8">
      <tr>
        <th style="text-align:left;padding:10px;border-bottom:2px solid #DDD8CF">Field</th>
        <th style="text-align:left;padding:10px;border-bottom:2px solid #DDD8CF">What this means</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF"><strong>AI tool / model name</strong></td>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF">The name of the AI tool, model, or feature in use.</td>
      </tr>
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF"><strong>Business purpose</strong></td>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF">What it’s used for in the business (e.g. support, summarising, triage).</td>
      </tr>
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF"><strong>Type of data involved</strong></td>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF">Whether it touches customer data, internal docs, personal data, etc.</td>
      </tr>
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF"><strong>Business owner / accountable person</strong></td>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF">Who is responsible for how this AI is used and kept under control.</td>
      </tr>
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF"><strong>Key risks</strong></td>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF">Main things that could go wrong (e.g. data leakage, bias, wrong advice).</td>
      </tr>
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF"><strong>Controls / guardrails</strong></td>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF">How those risks are managed (approvals, access limits, training, policies).</td>
      </tr>
      <tr>
        <td style="padding:8px 10px"><strong>Date of last review</strong></td>
        <td style="padding:8px 10px">When this AI use case was last checked and signed off.</td>
      </tr>
    </tbody>
  </table>
</div>

<p><strong>In practice:</strong> A basic SharePoint list or Power Apps form that keeps version history, is easy for teams to update, and can be exported for the auditor.</p>

<blockquote style="background:#F6EEE8;border-left:4px solid #BE4A1E;padding:12px 18px;border-radius:8px">
  <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" style="vertical-align:-2px;margin-right:5px;color:#BE4A1E"><use href="#ic-insight"/></svg> <strong>Tip:</strong> Keep the register simple. It’s a governance tool, not a technical inventory.
</blockquote>

<hr style="margin:36px 0;border:0;border-top:1px solid #DDD8CF" />

<h2 style="color:#0B0B0C;font-size:1.6rem;font-weight:800;margin-top:2rem"><span style="display:inline-flex;align-items:center;justify-content:center;min-width:1.6em;height:1.6em;padding:0 .2em;border-radius:6px;background:#BE4A1E;color:var(--on-accent);font-size:0.62em;font-weight:800;vertical-align:middle;margin-right:10px;font-family:Manrope,system-ui,sans-serif;">2</span> Use a clear, business-friendly AI risk process</h2>

<p>ISO 42001 does not require complex risk mathematics or data science. It expects you to:</p>

<ul>
  <li>Understand where AI could cause harm or confusion</li>
  <li>Decide what safeguards you will put in place</li>
  <li>Review those decisions regularly</li>
</ul>

<p>Four risk areas are enough to get most organisations started:</p>

<div style="background:#FAF7F1;border-radius:12px;padding:16px 20px;margin-top:12px">
  <table style="width:100%;border-collapse:collapse;font-size:0.96rem">
    <thead style="background:#F5F0E8">
      <tr>
        <th style="text-align:left;padding:10px;border-bottom:2px solid #DDD8CF">Risk Area</th>
        <th style="text-align:left;padding:10px;border-bottom:2px solid #DDD8CF">What This Means</th>
        <th style="text-align:left;padding:10px;border-bottom:2px solid #DDD8CF">Example Controls</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF"><strong>Data Exposure</strong></td>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF">Could information be leaked, misused, or sent somewhere unintended?</td>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF">Approved data sources, access controls, data-loss prevention rules</td>
      </tr>
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF"><strong>Fairness &amp; Bias</strong></td>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF">Could the AI treat people unfairly or reinforce bias?</td>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF">Human review, diverse test scenarios, clear escalation rules</td>
      </tr>
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF"><strong>Accuracy &amp; Reliability</strong></td>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF">Could the AI produce misleading, incomplete, or confusing results?</td>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF">Validation checks, human approval, fallback to manual processes</td>
      </tr>
      <tr>
        <td style="padding:8px 10px"><strong>Legal &amp; Ethical</strong></td>
        <td style="padding:8px 10px">Is this use of AI consistent with law, policy, and company values?</td>
        <td style="padding:8px 10px">Privacy review, acceptable use policy, clear limits on use</td>
      </tr>
    </tbody>
  </table>
</div>

<blockquote style="background:#ecfdf5;border-left:4px solid #10b981;padding:12px 18px;margin-top:14px;border-radius:8px">
  <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" style="vertical-align:-2px;margin-right:5px;color:#10b981"><use href="#ic-check-seal"/></svg> <strong>Outcome:</strong> A practical risk record for every AI tool — understandable by any manager and easy to review.
</blockquote>

<h3 style="color:#0B0B0C;font-size:1.2rem;font-weight:800;margin-top:1.8rem">Don’t skip the AI system impact assessment</h3>

<p>This is the part people miss, because ISO 27001 has nothing like it. A risk assessment asks what could go wrong <strong>for your organisation</strong>. An impact assessment asks what the AI could do <strong>to people and to society</strong>: someone wrongly refused a service, treated unfairly, or misled.</p>

<p>For each AI system that affects people, write down:</p>
<ul>
  <li>What the system is for, and how it could reasonably be misused</li>
  <li>Who is affected, including people who are not your customers</li>
  <li>What harm or benefit is likely, and how serious it is</li>
  <li>What you will do about it, and who agreed</li>
</ul>

<p>If the system handles personal information, do this alongside your privacy impact assessment so you only ask the questions once. Our <a href="/resources/ai-impact-assessment/">AI impact assessment template</a> has a filled-in example.</p>

<hr style="margin:36px 0;border:0;border-top:1px solid #DDD8CF" />

<h2 style="color:#0B0B0C;font-size:1.6rem;font-weight:800;margin-top:2rem"><span style="display:inline-flex;align-items:center;justify-content:center;min-width:1.6em;height:1.6em;padding:0 .2em;border-radius:6px;background:#BE4A1E;color:var(--on-accent);font-size:0.62em;font-weight:800;vertical-align:middle;margin-right:10px;font-family:Manrope,system-ui,sans-serif;">3</span> Make sure humans stay in control</h2>

<p>ISO 42001 expects you to decide how AI is used responsibly, including where a person must check the result. A sensible rule to adopt: <strong>no unsupervised AI for high-impact decisions</strong>.</p>

<p>For each AI use case, decide:</p>
<ul>
  <li>Can this run fully automated?</li>
  <li>Does a human need to review and approve the output?</li>
  <li>How is that approval recorded?</li>
</ul>

<div style="background:#FAF7F1;border-radius:12px;padding:16px 20px;margin-top:12px">
  <table style="width:100%;border-collapse:collapse;font-size:0.96rem">
    <thead style="background:#F5F0E8">
      <tr>
        <th style="text-align:left;padding:10px;border-bottom:2px solid #DDD8CF">Scenario</th>
        <th style="text-align:left;padding:10px;border-bottom:2px solid #DDD8CF">Human Oversight?</th>
        <th style="text-align:left;padding:10px;border-bottom:2px solid #DDD8CF">Reason</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF">AI drafts internal marketing copy</td>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF">Optional</td>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF">Low impact and easily corrected</td>
      </tr>
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF">AI responds directly to customers</td>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF">Yes</td>
        <td style="padding:8px 10px;border-bottom:1px solid #DDD8CF">Reputation, accuracy, and tone risk</td>
      </tr>
      <tr>
        <td style="padding:8px 10px">AI recommends financial or safety-related decisions</td>
        <td style="padding:8px 10px">Yes</td>
        <td style="padding:8px 10px">High business, legal, and human impact</td>
      </tr>
    </tbody>
  </table>
</div>

<p><strong>How to track approvals:</strong> Use Microsoft Teams Approvals or Power Automate approval flows and store results in SharePoint. That gives you a dated record of each decision.</p>

<blockquote style="background:#fef3c7;border-left:4px solid #f59e0b;padding:12px 18px;border-radius:8px">
  <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" style="vertical-align:-2px;margin-right:5px;color:#f59e0b"><use href="#ic-compass"/></svg> <strong>Goal:</strong> Clear records showing who approved what — and why.
</blockquote>

<hr style="margin:36px 0;border:0;border-top:1px solid #DDD8CF" />

<h2 style="color:#0B0B0C;font-size:1.6rem;font-weight:800;margin-top:2rem"><span style="display:inline-flex;align-items:center;justify-content:center;min-width:1.6em;height:1.6em;padding:0 .2em;border-radius:6px;background:#BE4A1E;color:var(--on-accent);font-size:0.62em;font-weight:800;vertical-align:middle;margin-right:10px;font-family:Manrope,system-ui,sans-serif;">4</span> Monitor AI behaviour and issues</h2>

<p>AI governance is ongoing, not a one-off exercise. ISO 42001 expects you to monitor how AI is used and how it behaves over time.</p>

<p><strong>A simple monitoring plan might include:</strong></p>
<ul>
  <li>Reviewing usage logs for unusual patterns</li>
  <li>Collecting user feedback on AI behaviour</li>
  <li>Investigating unexpected or harmful outputs</li>
  <li>Routing serious issues through your existing incident process</li>
  <li>Maintaining a “kill switch” so risky tools can be switched off quickly</li>
</ul>

<div style="background:#FAF7F1;border-radius:12px;padding:16px 20px;margin-top:12px">
  <strong>Useful KPIs to track:</strong>
  <ul style="margin:8px 0 0 20px">
    <li>Number of approved AI tools in use</li>
    <li>Percentage of tools with up-to-date risk assessments</li>
    <li>Number of AI-related incidents logged</li>
    <li>Average time to resolve AI-related issues</li>
  </ul>
</div>

<hr style="margin:36px 0;border:0;border-top:1px solid #DDD8CF" />

<h2 style="color:#0B0B0C;font-size:1.6rem;font-weight:800;margin-top:2rem"><span style="display:inline-flex;align-items:center;justify-content:center;min-width:1.6em;height:1.6em;padding:0 .2em;border-radius:6px;background:#BE4A1E;color:var(--on-accent);font-size:0.62em;font-weight:800;vertical-align:middle;margin-right:10px;font-family:Manrope,system-ui,sans-serif;">5</span> Automate evidence using Microsoft 365</h2>

<p>ISO 42001 does not require you to create endless manual documents. Much of the evidence can come from tools you already use.</p>

<ul>
  <li><strong>SharePoint:</strong> Version history shows when registers, policies, and assessments were updated.</li>
  <li><strong>Teams Approvals:</strong> Proves human oversight for key decisions.</li>
  <li><strong>Power Automate:</strong> Schedules monthly exports of AI registers, approvals, and logs into evidence libraries.</li>
  <li><strong>Entra ID:</strong> Provides access logs and role reviews to support “least privilege”.</li>
  <li><strong>Defender for Cloud Apps:</strong> Can alert on unapproved AI tools or risky SaaS usage.</li>
</ul>

<blockquote style="background:#ecfdf5;border-left:4px solid #10b981;padding:12px 18px;border-radius:8px;margin-top:14px">
  <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" style="vertical-align:-2px;margin-right:5px;color:#10b981"><use href="#ic-insight"/></svg> <strong>What can’t be automated:</strong> The AI policy, the impact assessments and the management review are judgements. They need people, and an auditor will ask those people about them.
</blockquote>

<hr style="margin:36px 0;border:0;border-top:1px solid #DDD8CF" />

<h2 style="color:#0B0B0C;font-size:1.6rem;font-weight:800;margin-top:2rem"><span style="display:inline-flex;align-items:center;justify-content:center;min-width:1.6em;height:1.6em;padding:0 .2em;border-radius:6px;background:#BE4A1E;color:var(--on-accent);font-size:0.62em;font-weight:800;vertical-align:middle;margin-right:10px;font-family:Manrope,system-ui,sans-serif;">6</span> Be transparent — internally and externally</h2>

<p>Transparency builds trust and reduces confusion for staff, customers, and regulators.</p>

<p><strong>Examples of good transparency:</strong></p>
<ul>
  <li>Plain-language “AI Use Statements” describing what each tool does and where it is used</li>
  <li>Intranet pages that explain how AI fits into business processes</li>
  <li>Short training modules on safe and responsible AI use</li>
  <li>Public contact details or feedback channels for high-impact AI systems</li>
</ul>

<blockquote style="background:#F6EEE8;border-left:4px solid #BE4A1E;padding:12px 18px;border-radius:8px">
  <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" style="vertical-align:-2px;margin-right:5px;color:#BE4A1E"><use href="#ic-chat"/></svg> <strong>Reminder:</strong> Transparency doesn’t require exposing the code — it’s about clarity of purpose, control, and accountability.
</blockquote>

<hr style="margin:36px 0;border:0;border-top:1px solid #DDD8CF" />

<h2 style="color:#0B0B0C;font-size:1.6rem;font-weight:800;margin-top:2rem"><span style="display:inline-flex;align-items:center;justify-content:center;min-width:1.6em;height:1.6em;padding:0 .2em;border-radius:6px;background:#BE4A1E;color:var(--on-accent);font-size:0.62em;font-weight:800;vertical-align:middle;margin-right:10px;font-family:Manrope,system-ui,sans-serif;">7</span> A realistic 12-week roadmap to ISO 42001 readiness</h2>

<p>You don’t need a 12-month program to get started. This example suits an organisation with a small number of AI systems. More systems, or no existing management system, will take longer.</p>

<div style="background:#FAF7F1;border-radius:12px;padding:16px 20px;margin-top:12px">
  <strong>Example roadmap:</strong>
  <ul style="margin:8px 0 0 20px">
    <li><strong>Weeks 1–2:</strong> Define AI policy, roles, and an AI governance group.</li>
    <li><strong>Weeks 3–6:</strong> Build the AI register, then do the risk assessments and impact assessments.</li>
    <li><strong>Weeks 7–10:</strong> Implement human oversight, monitoring, and automated evidence capture.</li>
    <li><strong>Weeks 11–12:</strong> Complete the Statement of Applicability, an internal audit and a management review, then close the gaps they find.</li>
  </ul>
</div>

<p style="margin-top:12px;color:#57534B">
Most of the work involves organising information, clarifying responsibilities, and using existing tools more effectively — not buying new platforms.
</p>

<hr style="margin:36px 0;border:0;border-top:1px solid #DDD8CF" />

<h2 style="color:#0B0B0C;font-size:1.6rem;font-weight:800;margin-top:2rem">Why this matters</h2>

<p>Australia has no stand-alone AI Act. The Government’s National AI Plan (December 2025) keeps AI under existing law, the sector regulators and voluntary guidance. So the push here usually comes from customers: supplier questionnaires that ask which AI you use, what data it sees and who checks the output. If you supply customers in Europe, the EU AI Act may also apply to you.</p>

<ul>
  <li><strong>Board confidence:</strong> Demonstrates that AI is being managed, not left to chance.</li>
  <li><strong>Customer trust:</strong> Helps you answer AI-related questions in RFPs and due diligence with evidence, not assurances.</li>
  <li><strong>Procurement readiness:</strong> Gives you ready answers when a buyer’s questionnaire asks about AI.</li>
  <li><strong>Operational clarity:</strong> Reduces confusion, duplication, and AI "shadow IT".</li>
</ul>

<div style="background:#f0fdfa;border-left:4px solid #10b981;padding:16px;border-radius:10px;margin:24px 0">
  <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" style="vertical-align:-2px;margin-right:5px;color:#10b981"><use href="#ic-target"/></svg> <strong>Bottom line:</strong> ISO 42001 checks how you manage AI, not how clever the technology is. If your organisation uses AI today, it is a recognised way to stay in control and to show customers how you do it.
</div>

<h2 style="color:#0B0B0C;font-size:1.6rem;font-weight:800;margin-top:2rem">ISO 42001: common questions</h2>

<h3 style="color:#0B0B0C;font-size:1.1rem;font-weight:800;margin-top:1.4rem">Is ISO 42001 mandatory in Australia?</h3>

<p>No. It is a voluntary standard, and Australia has no stand-alone AI Act. A customer or a contract can still require it.</p>

<h3 style="color:#0B0B0C;font-size:1.1rem;font-weight:800;margin-top:1.4rem">Can you be certified to ISO 42001 in Australia?</h3>

<p>Yes. JAS-ANZ, the accreditation body for Australia and New Zealand, has <a href="https://www.jasanz.org/stories/intertek-sai-global-first-accredited-under-jasanz-ai-scheme" rel="noopener" target="_blank">accredited certification bodies for ISO 42001</a>, starting with Intertek SAI Global. Check the JAS-ANZ register before you sign with anyone. A consultant can get you ready but can’t certify you.</p>

<h3 style="color:#0B0B0C;font-size:1.1rem;font-weight:800;margin-top:1.4rem">Do we need ISO 27001 first?</h3>

<p>No, ISO 42001 stands on its own. If you already hold ISO 27001 you have a head start, because the scope, document control, internal audit and management review work the same way.</p>

<h3 style="color:#0B0B0C;font-size:1.1rem;font-weight:800;margin-top:1.4rem">Does it apply if we only use tools like Microsoft Copilot or ChatGPT?</h3>

<p>It can. The standard covers organisations that use AI as well as those that build it. Your scope would then focus on choosing tools, what data goes into them, who checks the output, and your suppliers.</p>

<h3 style="color:#0B0B0C;font-size:1.1rem;font-weight:800;margin-top:1.4rem">Does ISO 42001 mean we comply with the EU AI Act?</h3>

<p>No. They cover some of the same ground, so the records help, but certification does not prove you comply with the Act.</p>

<h3 style="color:#0B0B0C;font-size:1.1rem;font-weight:800;margin-top:1.4rem">How much does it cost?</h3>

<p>It depends on how many AI systems are in scope and whether you already run a management system. Use the <a href="/services/iso42001/#ce-iso42001">cost estimator on our ISO 42001 page</a> for a range.</p>

<h2 style="color:#0B0B0C;font-size:1.3rem;font-weight:800;margin-top:2rem">Next steps</h2>

<p>If you want help standing up an AI governance framework or becoming ISO 42001-ready:</p>

<ul>
  <li>See our <a href="/services/iso42001/">ISO 42001 certification consulting</a></li>
  <li>Not sure you need it? <a href="/resources/who-needs-iso42001/">Who needs ISO 42001</a></li>
  <li>Choosing between them? <a href="/resources/iso42001-vs-iso27001/">ISO 42001 vs ISO 27001</a></li>
  <li>Use Copilot? <a href="/resources/iso42001-microsoft-365/">ISO 42001 on Microsoft 365</a>, step by step</li>
  <li>Budget for it: <a href="/resources/iso42001-cost-australia/">what ISO 42001 costs in Australia</a></li>
  <li>Prepare for the auditor: <a href="/resources/iso42001-audit-australia/">how an ISO 42001 audit works</a></li>
  <li>Read <a href="/resources/inside-statement-of-applicability/">how to write a Statement of Applicability</a></li>
  <li>Try the <a href="/checklist/iso42001/">ISO 42001 readiness checklist</a></li>
  <li>Book a <a href="/book/">15-minute intro call</a> to map your path to certification</li>
</ul>

<!--
SEO Highlights
Primary: ISO 42001 AI governance, ISO 42001 readiness, AI management system AIMS, responsible AI framework
Supporting: AI register, AI risk assessment, Microsoft 365 evidence for ISO 42001, AI governance Australia
Intent: “How to prepare for ISO 42001”, “AI governance framework for business”, “Audit-ready AI in Microsoft 365”
-->
