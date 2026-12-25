/* ============================================================
   Checkpoint — Training Course Catalogue
   window.TRAINING_COURSES: awareness and competence training,
   written in our own words. No standard text, no vendor
   boilerplate, no licensed content copied in.

   WHY THIS IS WRITTEN, NOT FILMED
   -------------------------------
   The awareness market competes on production values — video,
   phishing simulation, an LMS. Checkpoint deliberately does not.
   What it competes on is EVIDENCE: a completion here is a dated,
   per-person record in the client's own tenant, mapped to the
   control it satisfies, sitting next to the policy that person
   also attested to and exportable as one artefact at audit.
   Prose can be maintained by the same people who maintain the
   policy library; a video estate cannot, and a course that has
   quietly gone stale is worse evidence than no course at all.

   Phishing SIMULATION is deliberately out of scope — Microsoft
   Defender for Office 365 P2 ships Attack Simulation Training and
   many clients already pay for it. guidance.js's A.6.3 entry
   points there on purpose. This catalogue covers the knowledge
   half of A.6.3, which simulation does not.

   COMPLETION CRITERION
   --------------------
   Every course ends in a short comprehension check. This is not
   assessment theatre: A.6.3 and Clause 7.2 ask an organisation to
   demonstrate awareness and competence, and "opened the page" does
   not demonstrate either. It is deliberately short, the pass mark
   is achievable, wrong answers explain themselves, and retries are
   unlimited — the goal is that the point lands, not that anyone
   fails. Attempt counts are recorded because a course where
   everybody needs four attempts is telling you something about the
   course.

   JURISDICTION
   ------------
   Framework content (ISO 27001/27701/42001) is international. Where
   a course covers Australian law — the Privacy Act 1988, the
   Australian Privacy Principles, the Notifiable Data Breaches
   scheme — it is confined to a clearly-labelled module and flagged
   with `jurisdiction: 'AU'` so a practitioner delivering to a
   client outside Australia knows exactly which module to replace
   rather than having to read the whole course to find out.

   Each entry:
     {
       id,           // stable key — the completion record's CourseId
       title,
       version,      // bump when content changes materially; completion
                     // records are version-specific, same reasoning as
                     // policy attestation (see store.js's Training list)
       audience,     // plain-language "who this is for"
       duration,     // honest read-time estimate in minutes
       frameworks,   // which entitled frameworks this course serves
       controls,     // control codes it helps satisfy (verified against
                     // store.js — never invented)
       clauses,      // management-system clauses, which aren't modelled
                     // as linkable controls (same convention as
                     // templates.js's clause documents)
       purpose,      // 2-3 sentences: why anyone should read this
       modules: [ {
         heading,
         intro,      // a paragraph setting up the section
         points,     // the substance, as discrete statements
         callout     // optional { kind: 'do'|'avoid'|'note', text }
       } ],
       quiz: [ {
         q, options, answer (index into options), why
       } ],
       passMark      // number of correct answers required
     }
   ============================================================ */
window.TRAINING_COURSES = [

  /* ==========================================================
     1. SECURITY AWARENESS — ISO 27001 A.6.3, Clause 7.2/7.3,
        SOC 2 CC1.4, NIST PR.AT. The one course every framework
        expects and every auditor samples.
     ========================================================== */
  {
    id: 'security-awareness',
    title: 'Security Awareness',
    version: '1.0',
    audience: 'Everyone, at induction and annually',
    duration: 15,
    frameworks: ['iso27001', 'iso27701', 'soc2', 'essential8', 'nistcsf', 'is18', 'dispirap'],
    controls: ['A.6.3', 'A.5.10', 'A.6.8', 'A.8.5'],
    clauses: 'ISO 27001 Clause 7.2 (competence) and 7.3 (awareness)',
    purpose: 'Almost every breach that reaches an organisation of our size arrives through a person, not a firewall. This course covers what those attempts actually look like now, the handful of habits that stop most of them, and — the single most valuable thing in it — how and when to report something that feels wrong.',
    modules: [
      {
        heading: 'How attacks actually reach you',
        intro: 'Attackers are not, for the most part, breaking encryption or exploiting zero-days. They are logging in with credentials someone gave them, or persuading someone to move money or data. Understanding the shape of that helps more than memorising a list of threats.',
        points: [
          'The overwhelming majority of successful intrusions begin with a person: a password entered on a convincing fake page, a multi-factor prompt approved without thinking, or an instruction followed because it appeared to come from someone senior.',
          'Attackers research before they contact you. Your name, role, manager and current projects are often public — on the company website, LinkedIn, a conference programme, or a media release. A message that knows those things is not evidence that it is genuine.',
          'The goal is usually one of three things: credentials to sign in as you, money moved to an account the attacker controls, or data they can sell or extort you with.',
          'You are a target because of your access, not because of your seniority. A finance officer, an executive assistant and a support engineer are all high-value to an attacker for different reasons.'
        ],
        callout: { kind: 'note', text: 'Nothing in this course requires you to become technical. It requires you to slow down at three specific moments: a sign-in prompt you did not initiate, a request to move money or data, and a link asking you to authenticate.' }
      },
      {
        heading: 'Phishing, and the versions of it that get past people',
        intro: 'Everyone has been taught to spot the badly-spelled email with a suspicious link. Attackers know that too. These are the variants that currently work.',
        points: [
          'Multi-factor fatigue: you receive a stream of MFA approval prompts you did not trigger, in the hope you approve one to make them stop. An unexpected prompt means somebody already has your password. Deny it and report it — that report is the only warning anyone will get.',
          'Business email compromise: no link and no attachment, just a plausible request. A supplier emails new bank details. An executive asks you to buy gift cards, urgently, and asks you to keep it quiet. Urgency plus secrecy plus a payment change is the pattern, and the absence of a link is what makes it slip through filters.',
          'Consent phishing: a link that asks you to grant an app permission to your Microsoft 365 account rather than asking for your password. Approving it hands over access without any password ever changing hands, and MFA does not stop it.',
          'QR codes: a code in an email, a PDF, or stuck on a physical poster moves you onto your phone, which is usually outside the organisation\'s filtering and has a smaller screen showing less of the address.',
          'Callback phishing: an invoice or subscription-renewal notice with no link at all, just a phone number. Ringing it connects you to the attacker, who talks you into installing remote-access software.',
          'Legitimate services get abused constantly. A file-share notification really is from a genuine cloud provider; the document inside it is the attack. The sender being real does not make the content safe.'
        ],
        callout: { kind: 'avoid', text: 'Never approve a multi-factor prompt you did not personally trigger seconds earlier — not to stop the noise, not because you assume it is a system glitch. That prompt means your password is already known to someone else.' }
      },
      {
        heading: 'Signing in: passwords, MFA and passkeys',
        intro: 'Credential handling is where the largest amount of risk is concentrated in the smallest number of habits.',
        points: [
          'Use a unique password for every service. Reuse is what turns somebody else\'s breach into ours: attackers take credentials leaked from an unrelated site and try them against Microsoft 365 at scale.',
          'Use the password manager the organisation provides. A long random password you cannot remember is safer than a memorable one, precisely because you are not the one remembering it.',
          'Length beats complexity. A long passphrase of ordinary words is stronger and more usable than a short string of substituted characters, which attackers have modelled for years.',
          'Prefer passkeys or an authenticator app with number matching over SMS codes. SMS can be intercepted or redirected by transferring your number to another SIM, and a code you type into a fake page works just as well for the attacker as for you.',
          'A passkey cannot be phished in the same way, because it will only authenticate against the genuine site — it has no code for you to read out or type somewhere else.',
          'Never share a one-time code with anyone, including someone claiming to be IT or the service provider. No legitimate support process needs it.'
        ],
        callout: { kind: 'do', text: 'If you have ever used your work password anywhere else, change it today and stop reusing it. That single change removes one of the most common routes into an organisation.' }
      },
      {
        heading: 'Data and devices in ordinary work',
        intro: 'Most data loss is not dramatic. It is an attachment sent to the wrong recipient, a file copied somewhere convenient, or a device left somewhere.',
        points: [
          'Keep work data in approved systems. A copy in personal cloud storage, a personal email account, or an unmanaged USB drive is outside every protection the organisation has and outside its ability to retrieve or delete it.',
          'Check the recipient before sending, especially where autocomplete has filled in the address. Misdirected email is one of the most commonly reported causes of data breaches.',
          'Apply the sensitivity label where the organisation uses them. It is what drives encryption and sharing restrictions automatically, so it does work long after you have forgotten the file exists.',
          'When sharing from SharePoint or OneDrive, share with specific people rather than "anyone with the link" unless there is a genuine reason, and set an expiry.',
          'Lock your screen whenever you step away, including at home and in shared workspaces.',
          'Report a lost or stolen device immediately, even if you are fairly sure it will turn up. Remote wipe is only useful before somebody else has had time with it.',
          'Public Wi-Fi is acceptable for ordinary work over modern encrypted connections, but treat any certificate warning or unexpected sign-in page on a public network as a reason to stop.'
        ]
      },
      {
        heading: 'Reporting — the part that actually matters',
        intro: 'If you take one thing from this course, take this. The difference between an incident and a near-miss is almost always how quickly somebody said something.',
        points: [
          'Report anything that feels wrong, as soon as it does: a suspicious message, a prompt you did not trigger, a file that appeared somewhere it should not be, a payment that now looks doubtful, or a sinking feeling about a link you clicked ten minutes ago.',
          'Report it even if you think you may have already caused a problem. Especially then. Early reporting is what makes a mistake recoverable — resetting a password and revoking sessions within the hour usually contains it entirely.',
          'You will not be disciplined for reporting a genuine mistake or a false alarm. Reporting is the behaviour the organisation wants; a culture where people hide errors is one where small problems become large ones in silence.',
          'Report near-misses too. Something you spotted and avoided tells us about a gap that will catch somebody less lucky.',
          'If you cannot reach the usual channel, escalate to your manager rather than waiting. Do not let an evening or a weekend pass on a suspected compromise.'
        ],
        callout: { kind: 'do', text: 'Make sure you know, right now, how to report a security concern here — the address, channel or number. If you do not, find out before you close this course.' }
      }
    ],
    quiz: [
      {
        q: 'You are working normally and your phone starts showing repeated Microsoft sign-in approval prompts that you did not trigger. What is the right response?',
        options: [
          'Approve one so the prompts stop, then carry on',
          'Deny the prompts, and report it — an unexpected prompt means someone already has your password',
          'Ignore it; unexpected prompts are usually a system glitch',
          'Turn off multi-factor authentication until it settles down'
        ],
        answer: 1,
        why: 'Those prompts only exist because someone is entering your password. Approving one hands them your account, and ignoring it leaves them free to keep trying. Denying and reporting is the only response that helps — your report may be the only warning anyone gets.'
      },
      {
        q: 'A long-standing supplier emails to say their bank details have changed, and asks for this month\'s invoice to be paid to the new account. The email address and signature look right. What should happen?',
        options: [
          'Pay it — the email is from the supplier\'s real address',
          'Pay it, but note the change for the next audit',
          'Verify the change by contacting the supplier on a number you already hold, not one from the email',
          'Reply to the email asking them to confirm the change'
        ],
        answer: 2,
        why: 'This is the classic invoice-redirection pattern, and it works precisely because the address and signature look right — often because the supplier\'s own mailbox has been compromised. Replying to the email just reaches the attacker. Verification only means anything through a channel you already had.'
      },
      {
        q: 'Which of these gives the best protection against a phishing page that captures your credentials?',
        options: [
          'A very complex password changed every 30 days',
          'An SMS code sent to your mobile',
          'A passkey, or an authenticator app with number matching',
          'Using a different browser for work'
        ],
        answer: 2,
        why: 'A passkey will only authenticate against the genuine site, so there is nothing for a fake page to capture or replay. An SMS code can be typed into a fake page — or redirected by transferring your number to another SIM — which is why it is the weakest of the multi-factor options.'
      },
      {
        q: 'You realise you clicked a link in a suspicious email about twenty minutes ago and entered your password. What is the best thing to do?',
        options: [
          'Wait and see whether anything unusual happens to the account',
          'Report it immediately, even though you are the one who made the mistake',
          'Change the password quietly and say nothing, since no harm has appeared yet',
          'Delete the email so nobody else falls for it'
        ],
        answer: 1,
        why: 'Twenty minutes is usually well inside the window where this can be contained completely — resetting the password and revoking active sessions ends it. Waiting or staying quiet spends that window. You will not be disciplined for reporting a genuine mistake; that is exactly the behaviour the organisation wants.'
      },
      {
        q: 'Which of these is an acceptable place to keep a copy of a work document containing customer information?',
        options: [
          'Your personal cloud storage, so you can work on it at the weekend',
          'Your personal email account, sent to yourself',
          'An approved organisational system such as SharePoint, OneDrive or Teams',
          'A personal USB drive, provided you delete it afterwards'
        ],
        answer: 2,
        why: 'Only approved systems are covered by the organisation\'s access controls, logging, retention and — if it ever matters — its ability to retrieve or delete the data. A copy anywhere else is invisible to all of that, including during a breach investigation where we have to say exactly where the data went.'
      }
    ],
    passMark: 4
  },

  /* ==========================================================
     2. PRIVACY & PERSONAL INFORMATION — ISO 27701 and ISO 27001
        A.5.34. Module 5 is Australian-law-specific and flagged
        as such so it can be swapped for another jurisdiction
        without touching the rest of the course.
     ========================================================== */
  {
    id: 'privacy-awareness',
    title: 'Privacy & Personal Information',
    version: '1.0',
    audience: 'Everyone who handles personal information — in practice, almost everyone',
    duration: 15,
    frameworks: ['iso27701', 'iso27001', 'soc2'],
    controls: ['A.5.34', 'A.6.3', 'A.5.12', 'A.1.2.2', 'A.1.3.2', 'A.1.4.2', 'A.3.17'],
    clauses: 'ISO 27701 Clause 7 (PII controller obligations); ISO 27001 Clause 7.3',
    purpose: 'Privacy obligations are mostly discharged in ordinary work — what you collect, who you send it to, how long you keep it — not in a legal department. This course covers the handful of judgements that come up routinely, and what to do in the first hour after something goes wrong.',
    modules: [
      {
        heading: 'What counts as personal information',
        intro: 'People consistently underestimate this, which is where most accidental mishandling starts.',
        points: [
          'Personal information is information about an identified individual, or one who is reasonably identifiable — not just formal identifiers. A name is obvious; so is an email address, a photo, an IP address tied to a person, a device identifier, or a free-text note about someone.',
          'It does not have to be true, and it does not have to be written down formally. A wrong assumption recorded in a support ticket is still personal information about that person.',
          'Information can become personal when combined. A postcode, a birth date and a job title are individually unremarkable and together often identify exactly one person.',
          'Some categories carry much higher risk and stricter handling: health information, biometrics, racial or ethnic origin, religious or political views, sexual orientation, criminal record, and financial details. Treat these as sensitive by default.',
          'Being an employer does not exempt us. Staff records are personal information about our own people, and they are among the most commonly mishandled data an organisation holds.'
        ],
        callout: { kind: 'note', text: 'A practical test: if you would not want the individual reading it over your shoulder, you are almost certainly handling personal information that deserves care.' }
      },
      {
        heading: 'Collect less, use it for what you said',
        intro: 'Two principles do most of the work in privacy, and both are decisions made at the moment of collection.',
        points: [
          'Only collect what you actually need for the task. Every extra field is something to secure, retain, disclose in a breach and answer for later. "It might be useful one day" is not a purpose.',
          'Use it for the purpose it was collected for. Information a customer gave us to deliver a service is not automatically available for a marketing campaign, a product experiment, or a demo.',
          'Be straight with people about what you are collecting and why, in language they would actually understand. Privacy notices exist for this, but so does the sentence you say on a phone call.',
          'Do not create new copies casually. Exporting a customer list to a spreadsheet to do one piece of analysis creates a second holding of that data that nobody is tracking and nobody will delete.',
          'Anonymise or aggregate when the individual identity is not the point. If you need to know how many customers are in a region, you do not need their names.'
        ],
        callout: { kind: 'avoid', text: 'Avoid using real customer or staff data in test systems, training material, screenshots or demos. Synthetic data costs a few minutes and removes the whole category of risk.' }
      },
      {
        heading: 'Access, retention and disposal',
        intro: 'Holding personal information longer or more widely than necessary is the quiet risk — it does no harm at all until the day it does.',
        points: [
          'Access personal information only when you have a work reason. Curiosity about a customer, a colleague or a public figure in our records is misuse, and access is logged.',
          'Share internally on the same basis. Broad internal visibility of an HR file or a customer complaint is a privacy problem even though nothing left the organisation.',
          'Keep information only as long as there is a business or legal reason. Once there is not, it should be deleted or de-identified according to the retention schedule — and that includes the spreadsheet copy in your own OneDrive.',
          'Dispose of it properly. For paper, that means secure destruction, not a general waste bin. For devices, it means the organisation\'s disposal process, not a personal sale or a household bin.',
          'Individuals have rights over their information — to access it, to have inaccurate information corrected, and in some circumstances to have it deleted or to object to a use. You do not have to know the detail; you have to recognise a request and pass it on quickly, because these have deadlines.'
        ],
        callout: { kind: 'do', text: 'If someone asks what personal information we hold about them, or asks us to correct or delete it, treat it as a formal request and pass it to the privacy contact the same day — even if it arrives casually in a support chat or a phone call.' }
      },
      {
        heading: 'Third parties and sending information overseas',
        intro: 'Most organisations disclose personal information to suppliers constantly, through ordinary tool choices rather than deliberate decisions.',
        points: [
          'Every supplier that can see personal information is a disclosure — the cloud platform, the support desk tool, the analytics service, the AI assistant, the contractor with a login.',
          'Suppliers must be assessed and put under contract before they receive personal information, not after. Signing up to a new tool with a corporate card and loading customer data into it bypasses that entirely.',
          'Sending personal information overseas — including storing it in an offshore data centre — carries extra obligations, and in most cases we remain accountable for what the overseas recipient does with it.',
          'Do not paste personal information into a service the organisation has not approved. That specifically includes public AI chatbots, free file-conversion sites, and online translation tools.',
          'If a supplier tells us they have had a breach affecting our data, that is our breach to assess as well as theirs. Escalate it immediately rather than waiting for their investigation.'
        ]
      },
      {
        heading: 'Data breaches — the first hour, and the law',
        jurisdiction: 'AU',
        intro: 'This module reflects Australian law. Organisations operating under another privacy regime should read the principles here and follow their own notification rules, which differ on timing and thresholds.',
        points: [
          'A data breach is unauthorised access to, unauthorised disclosure of, or loss of personal information. It very often has no attacker in it at all — the most common causes are an email to the wrong recipient, a file shared too broadly, and a lost device.',
          'Under the Privacy Act 1988, an eligible data breach is one likely to result in serious harm to an affected individual where the risk cannot be remediated. These must be notified to the Office of the Australian Information Commissioner and to the affected individuals.',
          'Once we become aware there are reasonable grounds to suspect an eligible breach, we have a maximum of 30 days to complete an assessment — and if it is confirmed, notification must be as soon as practicable. That clock starts at suspicion, not at certainty.',
          'This is why immediate reporting matters more than diagnosis. Your job is to raise it the moment you suspect it; assessing whether it meets the threshold is someone else\'s.',
          'Fast action often prevents a breach becoming notifiable at all. Recalling a misdirected message, revoking a sharing link, or remotely wiping a device within minutes can remove the risk of serious harm entirely — which is exactly the remediation the law asks about.',
          'Do not investigate alone, and do not contact the affected individual yourself before the organisation has decided how to respond. Well-meant early contact can make the situation materially worse.'
        ],
        callout: { kind: 'do', text: 'Suspected breach: report it immediately, preserve the evidence (do not delete the email or the log), and do not notify anyone outside the organisation until the response is coordinated.' }
      }
    ],
    quiz: [
      {
        q: 'Which of these is NOT personal information?',
        options: [
          'A free-text note in a support ticket recording an assumption about a customer\'s health',
          'A postcode, birth date and job title that together identify one individual',
          'A count of how many customers are in each state, with no identifiers',
          'A work email address of the form firstname.lastname@company.example'
        ],
        answer: 2,
        why: 'An aggregate count with no identifiers is not about an identified or reasonably identifiable individual. The other three all are — including the free-text note, which is personal information even though it is an assumption and may well be wrong, and the combination, which identifies one person even though each field alone would not.'
      },
      {
        q: 'You need to analyse how customers use a feature. What is the best approach?',
        options: [
          'Export the full customer list to a spreadsheet so the data is there if the analysis expands',
          'Use aggregated or de-identified data, since individual identity is not what you are measuring',
          'Use the live customer database directly and delete nothing',
          'Copy the data into a personal cloud drive so you can work on it at home'
        ],
        answer: 1,
        why: 'If you are measuring usage patterns you do not need to know who anyone is. Exporting the full list creates a second, untracked holding of personal data that nobody will remember to delete — the "it might be useful" instinct is exactly what collection and retention limits exist to resist.'
      },
      {
        q: 'A customer mentions in a support chat, in passing, that they would like to know everything the company holds about them. What should you do?',
        options: [
          'Answer informally from what you can see on your screen',
          'Tell them to submit it in writing to a legal address, or it does not count',
          'Treat it as a formal access request and pass it to the privacy contact the same day',
          'Nothing — a request made in a chat is not a real request'
        ],
        answer: 2,
        why: 'Rights requests do not have to be formal, or use the right words, or arrive through the right channel to be valid — and they have deadlines that start running immediately. Recognising one and passing it on quickly is the whole of your job here; answering it yourself risks giving out an incomplete or wrong picture.'
      },
      {
        q: 'A colleague suggests pasting a spreadsheet of customer contact details into a free public AI chatbot to tidy up the formatting. Is that acceptable?',
        options: [
          'Yes, as long as the file is deleted from the chatbot afterwards',
          'Yes, since formatting is not really "using" the data',
          'No — it discloses personal information to a supplier we have not assessed or contracted',
          'Only if the customers are in Australia'
        ],
        answer: 2,
        why: 'Pasting data into any external service is a disclosure to that service, whether or not you think of it that way. An unapproved tool has had no supplier assessment, no contract, and no check on where it stores data or whether it trains on it — and deleting the conversation afterwards does not undo the disclosure.'
      },
      {
        q: 'You have just realised you emailed a spreadsheet of staff details to the wrong external recipient. What is the right first move?',
        options: [
          'Email the recipient directly and ask them to delete it, then see what happens',
          'Work out first whether it is serious enough to count as a notifiable breach',
          'Report it immediately and preserve the evidence, without contacting anyone outside the organisation',
          'Delete the sent email so it does not appear in the mailbox'
        ],
        answer: 2,
        why: 'The assessment clock starts at suspicion, not at certainty, and deciding whether the threshold is met is not your call to make alone. Fast internal reporting is also what makes remediation possible — a recall or a revoked link within minutes can stop it being notifiable at all. Deleting the sent email destroys the evidence needed to assess it.'
      }
    ],
    passMark: 4
  },

  /* ==========================================================
     3. AI USE & OVERSIGHT — ISO 42001. The thinnest part of the
        awareness market and the one Checkpoint is best placed to
        serve, because the client's own AI systems register can
        make it specific rather than generic.
     ========================================================== */
  {
    id: 'ai-use-oversight',
    title: 'Using AI Safely and Responsibly',
    version: '1.0',
    audience: 'Everyone who uses an AI tool at work, and anyone deciding to adopt one',
    duration: 15,
    frameworks: ['iso42001', 'iso27001', 'iso27701'],
    controls: ['AI.4.4', 'AI.8.2', 'AI.6.2.6', 'A.6.3'],
    clauses: 'ISO 42001 Clause 7.2 (competence) and 7.3 (awareness)',
    purpose: 'AI tools are now embedded in ordinary work, often without anyone deciding to adopt them. This course covers what you can safely put into one, why a confident answer is not necessarily a correct one, what meaningful human oversight actually involves, and how to get a tool approved rather than using it quietly.',
    modules: [
      {
        heading: 'What AI governance is actually about',
        intro: 'Security asks whether the organisation could be harmed. AI governance adds a question most people find unfamiliar: could a person be harmed by what this system does?',
        points: [
          'The core discipline is not "is the AI accurate" but "what happens to someone if it is wrong, and would they know, and could they contest it?"',
          'That shifts the risk assessment. A model that is wrong 2% of the time is unremarkable in a formatting tool and unacceptable in something influencing whether a person gets a service, a job or a payment.',
          'Risk is proportionate to consequence, not to sophistication. A simple spreadsheet rule that decides who gets contacted first can matter more to individuals than an advanced model summarising meeting notes.',
          'The organisation stays accountable for outcomes. "The model produced it" is not a defence to a customer, a regulator or a court — accountability cannot be delegated to a supplier or a system.',
          'This is why the organisation maintains a register of the AI systems it uses, records what each is for, and assesses the ones that could affect people. That register only works if people tell us what they are using.'
        ],
        callout: { kind: 'note', text: 'The question to carry through this course: if this system gets it wrong about a real person, what happens to them, and who notices?' }
      },
      {
        heading: 'What you can and cannot put into an AI tool',
        intro: 'Most AI risk in practice is not exotic. It is ordinary data going into a service nobody assessed.',
        points: [
          'Use approved AI tools. Enterprise services the organisation has assessed and contracted have commitments about where data goes, who can see it, and whether it is used to train the provider\'s models. Consumer and free tiers frequently do not.',
          'Do not paste customer or staff personal information, health information, credentials, financial details, unreleased commercial information, or anything under a confidentiality obligation into an unapproved tool. Once submitted, you cannot retrieve it.',
          'Assume anything you type into a consumer AI service may be retained, reviewed by a human for quality purposes, or used to improve the model, unless the organisation has confirmed in writing that it will not be.',
          'Be careful with indirect disclosure. Uploading a whole document to "just summarise it" submits everything in it, including the parts you were not thinking about — attachments, tracked changes, and comments.',
          'Even in an approved tool, an AI assistant sees what your account can see. If your permissions are broader than they should be, an assistant will surface information you were never really meant to have — which is an access-control problem AI makes visible rather than one it creates.',
          'Confidential does not become non-confidential because a model paraphrased it.'
        ],
        callout: { kind: 'avoid', text: 'Never paste anything into an AI tool that you could not paste into an email to someone outside the organisation. That is the right mental threshold for an unapproved service.' }
      },
      {
        heading: 'Confidently wrong: verification and human oversight',
        intro: 'Language models are optimised to produce plausible text. Plausibility and accuracy are different properties, and the gap between them is where the damage happens.',
        points: [
          'Models fabricate. They invent citations, legal cases, statistics, product features, policy clauses and quotations — in fluent, confident, correctly-formatted prose. The fluency is not evidence of anything.',
          'Confidence is not calibrated. A model states an invented fact in exactly the same tone as a well-established one, so you cannot use its manner to judge its reliability.',
          'Verify anything consequential against a real source before it leaves you: figures, names, dates, legal or regulatory statements, commitments to a customer, and anything going into a document with our name on it.',
          'Meaningful oversight means you could have reached, and can defend, the decision yourself. Skimming an output and clicking approve is not oversight; it is a signature on someone else\'s reasoning.',
          'Oversight has to be real, not nominal. If a person is expected to review 200 AI recommendations an hour, the control does not exist however the process is documented.',
          'Watch for automation bias in yourself. People systematically over-trust machine outputs, and become less likely to catch errors the more often the system has been right before.',
          'You remain the author. Work you produce with AI assistance is your work, and you are answerable for it.'
        ],
        callout: { kind: 'do', text: 'Treat AI output as a confident first draft from a well-read colleague who sometimes makes things up and never says when. Useful, and never the final word on anything that matters.' }
      },
      {
        heading: 'Bias, fairness and who is affected',
        intro: 'Systems trained on historical data reproduce historical patterns, including the ones the organisation would not defend if stated as a policy.',
        points: [
          'Bias usually enters through the data, not through intent. A model learns from what happened before, and if past decisions disadvantaged a group, the model will treat that pattern as the target to reproduce.',
          'Harm is often unevenly distributed. A system that works well on average can work poorly for a specific group — and averages are exactly what hides that.',
          'Accuracy varies by population in ways that are easy to miss. Speech, image and language systems commonly perform worse for accents, names, appearances and dialects less represented in training data.',
          'Consider who is affected but not present. The people a system makes decisions about are rarely the people who chose it, specified it or tested it.',
          'If an AI system contributes to a decision about a person, they should generally be able to find out that it did, and have a route to a human review. Being told "the system decided" with no recourse is the outcome AI governance exists to prevent.',
          'Report patterns, not just individual errors. "It keeps mishandling names like this one" is far more valuable than a single corrected output, because it identifies something systematic.'
        ]
      },
      {
        heading: 'Shadow AI, and getting a tool approved',
        intro: 'The most common AI governance failure is not a bad model. It is that nobody knows which tools are in use.',
        points: [
          'Shadow AI is any AI tool used for work that the organisation does not know about — a browser extension, a free web tool, an AI feature quietly switched on inside software we already had, or a personal subscription used for work tasks.',
          'It is a governance problem rather than a discipline problem: we cannot assess, secure or answer for a system we do not know exists, and an auditor asking "what AI do you use?" needs a truthful answer.',
          'AI features increasingly arrive inside tools already approved for other purposes. A note-taker that joins meetings, a summariser added to a helpdesk, a code assistant enabled by default — these need raising even though the underlying product was approved.',
          'Getting a tool approved is not an obstacle course. Say what you want to use, what it would do, and what data it would touch; a low-risk tool handling no personal data is usually straightforward.',
          'Raise it before loading real data, not after. Approval is much harder to give retrospectively once the data has already gone.',
          'If you already use something that has not been raised, say so now. Nobody is in trouble for surfacing a tool; the register just needs to be honest.'
        ],
        callout: { kind: 'do', text: 'Think of two AI tools or AI features you personally use for work. Check whether each is on the approved list — and if you are not sure, that is exactly what to raise.' }
      }
    ],
    quiz: [
      {
        q: 'What is the central question AI governance adds to ordinary security risk assessment?',
        options: [
          'Whether the model is technically sophisticated enough for the task',
          'Whether a person could be harmed if the system is wrong, and whether they would know or could contest it',
          'Whether the AI supplier is larger than our current suppliers',
          'Whether the system runs in our own tenant rather than the supplier\'s'
        ],
        answer: 1,
        why: 'Security asks whether the organisation could be harmed. AI governance adds harm to individuals and to society, which is why risk is proportionate to consequence rather than to sophistication — a simple rule that decides who gets a service can matter more to a person than an advanced summarisation model.'
      },
      {
        q: 'An AI assistant produces a well-written summary citing three industry statistics with sources. What should you do before putting it in a client document?',
        options: [
          'Use it — the citations show it has drawn on real sources',
          'Use it, but soften the wording in case a figure is slightly off',
          'Verify each statistic and source independently before it leaves you',
          'Ask the model whether it is confident the statistics are correct'
        ],
        answer: 2,
        why: 'Models fabricate citations and statistics in exactly the same fluent, confident, correctly-formatted style they use for real ones — the presence of a source is not evidence the source exists. Asking the model to self-assess does not help either, since its confidence is not calibrated to its accuracy.'
      },
      {
        q: 'A team reviews AI-generated recommendations before they take effect, but each reviewer is expected to clear around 200 an hour. Is this meaningful human oversight?',
        options: [
          'Yes — a human approves every recommendation, so oversight exists',
          'Yes, provided the review step is documented in the process',
          'No — at that rate the reviewer cannot genuinely reach or defend each decision, so the control is nominal',
          'It depends entirely on how accurate the model is'
        ],
        answer: 2,
        why: 'Oversight means the reviewer could have reached, and can defend, the decision themselves. At 200 an hour that is not happening, so the control exists on paper and not in reality — and documenting it more thoroughly does not change that. Model accuracy is a separate question; a nominal control is nominal either way.'
      },
      {
        q: 'A recruitment screening tool is trained on the organisation\'s past hiring decisions. What is the main risk?',
        options: [
          'The model will be too slow to process applications at volume',
          'It will reproduce whatever patterns are in past decisions, including ones the organisation would not defend as a policy',
          'It will be more accurate than human reviewers and make them redundant',
          'Applicants will object to any use of technology in hiring'
        ],
        answer: 1,
        why: 'A model trained on historical decisions treats those decisions as the thing to reproduce. If past hiring disadvantaged a group, that pattern becomes the target — bias enters through the data rather than through intent, and good average accuracy is exactly what hides uneven performance across groups.'
      },
      {
        q: 'You discover a note-taking AI has been automatically enabled in a meeting tool the organisation already approved, and it is transcribing client calls. What should you do?',
        options: [
          'Nothing — the underlying tool was already approved',
          'Nothing, provided you delete the transcripts afterwards',
          'Raise it, because a new AI feature processing client conversations has not been assessed even though the product was',
          'Switch it off for your own meetings and leave it at that'
        ],
        answer: 2,
        why: 'AI features increasingly arrive switched on inside products approved for something else entirely. The approval covered the original product and its original data flows, not a system now transcribing client conversations — and quietly disabling it for yourself leaves it running for everyone else and still absent from the register.'
      }
    ],
    passMark: 4
  }
];

/* ============================================================
   Lessons, formats and question banks (1.161.0)

   Each course is read one lesson per screen: an illustration, three
   things to remember, a scenario to answer, and the full detail
   behind "More detail". The quiz is a bank: each attempt draws
   quizDraw questions and shuffles their answers (CheckpointLib
   .drawQuiz), so a retake tests understanding rather than memory.

   Three formats per course:
     full        the lessons above, about 15 minutes
     essentials  the take-aways and scenarios only, about 5 minutes,
                 for refreshers
     talk        a facilitator's toolbox talk (15 minutes, printable
                 with a sign-on sheet) for teams away from a screen

   `local` lines carry the client's own details ({{reportTo}} and the
   like, from the training profile). A line whose detail is not set is
   left out, never shown with a placeholder.
   ============================================================ */
window.TRAINING_ART = {
  target: '<circle cx="32" cy="32" r="20"/><circle cx="32" cy="32" r="12"/><circle cx="32" cy="32" r="4" fill="currentColor"/><path d="M50 14 36 28M50 14v8M50 14h-8"/>',
  hook: '<path d="M34 10v26a10 10 0 1 1-20 0"/><path d="M14 36l-4-6M14 36l6-3"/><rect x="38" y="16" width="18" height="13" rx="2"/><path d="m38 18 9 6 9-6"/>',
  key: '<circle cx="22" cy="32" r="10"/><circle cx="22" cy="32" r="3"/><path d="M32 32h22M48 32v7M42 32v5"/>',
  laptop: '<rect x="14" y="16" width="36" height="24" rx="2"/><path d="M8 46h48l-4 4H12z"/><path d="M27 28h10M32 23v10"/>',
  report: '<path d="M14 26v12h8l16 10V16L22 26z"/><path d="M44 24c3 3 3 13 0 16M49 20c6 6 6 18 0 24"/>',
  person: '<rect x="12" y="14" width="40" height="36" rx="3"/><circle cx="25" cy="29" r="5"/><path d="M17 42c2-5 14-5 16 0M38 26h8M38 32h8M38 38h5"/>',
  filter: '<path d="M12 14h40L37 32v14l-10 6V32z"/>',
  archive: '<rect x="12" y="14" width="40" height="10" rx="2"/><path d="M15 24v24h34V24M27 32h10"/>',
  globe: '<circle cx="32" cy="32" r="20"/><path d="M12 32h40M32 12c-8 8-8 32 0 40M32 12c8 8 8 32 0 40"/>',
  siren: '<path d="M20 44V32a12 12 0 0 1 24 0v12"/><path d="M14 44h36v6H14zM32 12v5M16 18l3 3M48 18l-3 3"/>',
  ai: '<rect x="16" y="16" width="32" height="32" rx="6"/><path d="M26 10v6M38 10v6M26 48v6M38 48v6M10 26h6M10 38h6M48 26h6M48 38h6"/><path d="M26 38l6-14 6 14M28 33h8"/>',
  upload: '<path d="M32 40V16M22 26l10-10 10 10"/><path d="M14 44v6h36v-6"/><path d="M12 12l40 40" stroke-width="3"/>',
  check: '<circle cx="32" cy="32" r="20"/><path d="m22 32 7 7 13-14"/>',
  scales: '<path d="M32 12v40M20 52h24M16 20h32"/><path d="M16 20 9 34h14zM48 20l-7 14h14z"/>',
  eye: '<path d="M8 32s9-14 24-14 24 14 24 14-9 14-24 14S8 32 8 32z"/><circle cx="32" cy="32" r="6"/>',
  qr: '<rect x="12" y="12" width="14" height="14"/><rect x="38" y="12" width="14" height="14"/><rect x="12" y="38" width="14" height="14"/><path d="M38 38h6v6h-6zM46 46h6v6h-6zM38 50h4M50 38v4"/>',
  phone: '<rect x="20" y="8" width="24" height="48" rx="4"/><path d="M29 50h6"/><path d="M26 22h12v12H26z"/>',
  money: '<rect x="10" y="20" width="44" height="26" rx="3"/><circle cx="32" cy="33" r="6"/><path d="M16 26v14M48 26v14"/>',
  share: '<circle cx="18" cy="32" r="6"/><circle cx="46" cy="18" r="6"/><circle cx="46" cy="46" r="6"/><path d="m23 29 18-8M23 35l18 8"/>',
  door: '<rect x="18" y="10" width="28" height="44" rx="2"/><circle cx="39" cy="33" r="2" fill="currentColor"/><path d="M12 54h40"/>',
  plane: '<path d="M8 36l48-18-14 32-8-12z"/><path d="M34 38 56 18"/>'
};

(function () {
  var X = {
    'security-awareness': {
      quizDraw: 5,
      art: ['target', 'hook', 'key', 'laptop', 'report'],
      key: [
        ['Most attacks start with a person, not a firewall.', 'A message that knows your name and role can still be fake.', 'Slow down at three moments: a prompt you did not start, a request to move money or data, a link asking you to sign in.'],
        ['A sign-in prompt you did not start means someone has your password: deny it and report it.', 'Urgency, secrecy and a payment change together is the classic scam.', 'A real service (a genuine file-share link) can still deliver a fake.'],
        ['One password per service, kept in the password manager.', 'Passkeys or number matching beat SMS codes.', 'Never read a code out to anyone, including "IT".'],
        ['Keep work data in approved systems only.', 'Check the recipient before you press send.', 'Lost device? Report it now, not when you are sure it is gone.'],
        ['Report anything that feels wrong, as soon as it does.', 'Report your own mistakes too: fast reports turn incidents into near-misses.', 'Nobody is disciplined for reporting.']
      ],
      local: [[], [], [], [], ['Here, report security concerns to {{reportTo}}.']],
      scenarios: [
        { setup: 'An email arrives from your CEO, by name, mentioning the project you are on. It asks you to buy gift cards for a client today and keep it quiet until it is done.', choices: [
          { t: 'Buy them: it knows my project, so it is real', ok: false, why: 'Your project is often public, on LinkedIn or the company website. Knowing it proves nothing.' },
          { t: 'Check with the CEO on a number or channel you already have, and report the email', ok: true, why: 'Urgency plus secrecy plus money is the pattern. Verify out of band and report it.' },
          { t: 'Reply to the email asking if it is genuine', ok: false, why: 'A reply goes straight back to the attacker, who will say yes.' }] },
        { setup: 'Your phone shows a Microsoft sign-in approval you did not start. Then another. Then another.', choices: [
          { t: 'Approve one so they stop', ok: false, why: 'That hands your account to whoever is typing your password.' },
          { t: 'Deny them all and report it straight away', ok: true, why: 'The prompts mean your password is known. Your report is the warning.' },
          { t: 'Ignore them, it is probably a glitch', ok: false, why: 'Prompts are not random. Someone is trying to sign in as you.' }] },
        { setup: 'A caller says they are from IT, need to "verify your account", and ask you to read out the code just sent to your phone.', choices: [
          { t: 'Read it out: they are from IT', ok: false, why: 'No genuine support process needs your code. The code is the key to your account.' },
          { t: 'Refuse, hang up, and report the call', ok: true, why: 'Codes are never shared. Report it so others are warned.' },
          { t: 'Ask them to email you first, then read it out', ok: false, why: 'An email is just as easy to fake. The answer is still no.' }] },
        { setup: 'You need to finish a customer report at the weekend on your home computer.', choices: [
          { t: 'Email it to your personal address', ok: false, why: 'A personal mailbox is outside every protection and can never be retrieved.' },
          { t: 'Open it from OneDrive or SharePoint with your work account', ok: true, why: 'The data stays in approved systems, protected and recoverable.' },
          { t: 'Copy it to a USB stick and delete it after', ok: false, why: 'USB copies get lost, and "delete after" rarely happens.' }] },
        { setup: 'Ten minutes ago you entered your password on a page that now looks wrong.', choices: [
          { t: 'Wait and see if anything happens', ok: false, why: 'Waiting spends the window where this is easy to contain.' },
          { t: 'Report it now, even though it was your click', ok: true, why: 'A password reset and session revoke within the hour usually ends it completely.' },
          { t: 'Change your password quietly and say nothing', ok: false, why: 'Sessions already opened stay open. Others may have got the same email.' }] }
      ],
      bank: [
        { q: 'Which of these is the strongest sign that an email asking for a payment is a scam?', options: ['It has a spelling mistake', 'It combines urgency, secrecy and a change of bank details', 'It comes from an external address', 'It has an attachment'], answer: 1, why: 'Modern scams are often well written and come from real, compromised mailboxes. Urgency, secrecy and a payment change together is the pattern to stop on.' },
        { q: 'A QR code on a poster in the car park promises faster building access if you sign in. What is the risk?', options: ['None: QR codes cannot carry links', 'It moves you to your phone, outside work filtering, onto a page that may be fake', 'It will drain your phone battery', 'It only matters if the poster looks unofficial'], answer: 1, why: 'A QR code is just a link. It takes you to your phone, where the address is harder to check and work protections often do not apply.' },
        { q: 'An app asks you to "allow access to your Microsoft 365 account" after clicking a shared-document link. What should you do?', options: ['Allow it: it did not ask for your password', 'Stop, decline, and report it', 'Allow it, then remove it later', 'Allow it only on your phone'], answer: 1, why: 'Consent phishing grants an app access without any password, and MFA does not stop it. Decline and report.' },
        { q: 'Why is reusing your work password on another website dangerous?', options: ['It is not, if the website is reputable', 'When that site is breached, attackers try the same password on Microsoft 365', 'It makes your password expire sooner', 'It slows down sign-in'], answer: 1, why: 'Leaked passwords are tried against work accounts automatically and at scale. One reuse turns somebody else\'s breach into ours.' },
        { q: 'You find a USB stick in the office car park labelled "Salaries 2026". What do you do?', options: ['Plug it in to find the owner', 'Hand it to IT or security without plugging it in', 'Take it home to check on a personal laptop', 'Throw it away'], answer: 1, why: 'Dropped drives with tempting labels are a known attack. Hand it in unplugged so it can be checked safely.' },
        { q: 'When is it acceptable to share a SharePoint file with "anyone with the link"?', options: ['Whenever it is quicker', 'Only when there is a genuine reason, ideally with an expiry', 'Never, under any circumstances', 'Only for files without a sensitivity label'], answer: 1, why: 'Anyone-links can be forwarded endlessly. Share with specific people by default, and use anyone-links only with a reason and an expiry.' },
        { q: 'A colleague asks to borrow your login because theirs is locked. What is the right answer?', options: ['Lend it, just for an hour', 'Lend it, then change your password', 'Decline and help them contact IT to get unlocked', 'Lend it if your manager agrees'], answer: 2, why: 'Everything done under your login is recorded as you. Accounts are personal; IT can unlock theirs.' }
      ],
      essentials: { duration: 5, quizDraw: 3, passMark: 2, intro: 'The five habits that stop most attacks, in five minutes. Read the take-aways, answer the scenarios, then a three-question check.' },
      talk: {
        minutes: 15,
        opener: 'Ask the group: has anyone had a strange text, call or email at work this month? Take one or two stories. Most attacks look exactly like that: ordinary, and aimed at people rather than computers.',
        segments: [
          { minutes: 3, heading: 'Prompts you did not start', say: ['A sign-in approval you did not trigger means someone has your password.', 'Deny it, then report it. Never approve to make it stop.'], ask: 'What would you do if your phone buzzed with three approvals at 9pm?' },
          { minutes: 4, heading: 'Money and data requests', say: ['Urgency, secrecy and a change of bank details together is the scam.', 'Check using a number you already have, never one from the message.'], ask: 'Who here approves or makes payments? How would you check a "new bank details" email?' },
          { minutes: 3, heading: 'Passwords and codes', say: ['One password per service, in the password manager.', 'Nobody, including IT, ever needs your code.'], ask: 'Has anyone been asked for a code on the phone?' },
          { minutes: 3, heading: 'Reporting', say: ['Report anything that feels wrong, including your own mistakes.', 'Fast reports are what make problems small. Nobody is in trouble for reporting.'], ask: 'Does everyone know where to report? Say it out loud together.' }
        ],
        close: 'Finish by confirming the reporting contact with the group and asking each person to sign the attendance sheet.'
      }
    },
    'privacy-awareness': {
      quizDraw: 5,
      art: ['person', 'filter', 'archive', 'globe', 'siren'],
      key: [
        ['Personal information is anything about an identifiable person, true or not.', 'Combined details can identify someone even when each alone does not.', 'Health, financial and similar details need extra care.'],
        ['Collect only what the task needs.', 'Use it only for the reason it was collected.', 'Do not make untracked copies, and never use real data in tests or demos.'],
        ['Look at personal information only for a work reason.', 'Keep it only as long as needed, then delete it, including your own copies.', 'A request about someone\'s data goes to the privacy contact the same day.'],
        ['Every supplier that sees personal information is a disclosure.', 'New tools are assessed before they get real data, not after.', 'Never paste personal information into an unapproved service.'],
        ['A breach is often just an email to the wrong person.', 'Report on suspicion; the clock starts then, not at certainty.', 'Keep the evidence, and do not contact the person yourself.']
      ],
      local: [[], [], ['Here, privacy requests and concerns go to {{privacyTo}}.'], [], ['Here, report a suspected breach to {{privacyTo}}.']],
      scenarios: [
        { setup: 'A support ticket contains a note: "Customer sounded unwell, probably the medication." Is that personal information?', choices: [
          { t: 'No, it is only a guess', ok: false, why: 'It does not have to be true. A guess about someone\'s health is personal, and sensitive.' },
          { t: 'Yes, and sensitive: it should not be recorded unless needed', ok: true, why: 'Health information carries the highest risk. Record only what the task needs.' },
          { t: 'Only if it includes their name', ok: false, why: 'It is attached to their ticket, so it identifies them anyway.' }] },
        { setup: 'Marketing asks for the full customer list "to see who might like the new product".', choices: [
          { t: 'Export it to a spreadsheet and send it over', ok: false, why: 'That is a new use and an untracked copy of everyone\'s data.' },
          { t: 'Ask what they actually need, and check it fits why the data was collected', ok: true, why: 'Use for the stated purpose, and share the minimum, often an aggregate.' },
          { t: 'Send it, but ask them to delete it after', ok: false, why: 'Untracked copies are almost never deleted.' }] },
        { setup: 'A customer on the phone says: "Can you tell me everything you have on me?"', choices: [
          { t: 'Read out what is on your screen', ok: false, why: 'Your screen is not the full picture, and a partial answer can be wrong.' },
          { t: 'Log it as an access request and pass it to the privacy contact today', ok: true, why: 'Requests count however they arrive, and the deadline starts now.' },
          { t: 'Tell them to write a formal letter', ok: false, why: 'A request does not need a formal channel to be valid.' }] },
        { setup: 'You find a free online tool that cleans up messy spreadsheets. Your spreadsheet holds staff names and salaries.', choices: [
          { t: 'Upload it: it will save an hour', ok: false, why: 'That discloses staff data to an unassessed supplier, permanently.' },
          { t: 'Ask for the tool to be assessed, or clean the data another way', ok: true, why: 'Suppliers are assessed before they see personal information.' },
          { t: 'Upload it, then delete it from the site', ok: false, why: 'Deleting afterwards does not undo the disclosure.' }] },
        { setup: 'You just emailed a staff spreadsheet to the wrong external address.', choices: [
          { t: 'Email them asking to delete it, and leave it there', ok: false, why: 'Contacting them yourself can make it worse, and the organisation needs to know.' },
          { t: 'Report it now and keep the sent email as evidence', ok: true, why: 'Fast reporting is what lets it be contained, possibly before it becomes notifiable.' },
          { t: 'Delete the sent email so there is no trace', ok: false, why: 'That destroys the evidence needed to assess it.' }] }
      ],
      bank: [
        { q: 'Which of these should be treated as sensitive personal information by default?', options: ['A work phone number', 'A note about someone\'s health', 'A company name', 'A product order number'], answer: 1, why: 'Health, biometric, financial, criminal record and similar details carry much higher risk and stricter handling.' },
        { q: 'You are building a demo for a prospect. What data should it use?', options: ['A copy of real customer records, for realism', 'Synthetic, made-up data', 'Real data with the names changed', 'Last year\'s customer data'], answer: 1, why: 'Synthetic data takes minutes and removes the risk entirely. Changing names often still leaves people identifiable.' },
        { q: 'You are curious about a well-known person who appears in our customer records. May you look?', options: ['Yes, if you do not tell anyone', 'No: access needs a work reason, and access is logged', 'Yes, if they are a public figure', 'Only outside work hours'], answer: 1, why: 'Looking without a work reason is misuse, whoever the person is.' },
        { q: 'A supplier tells us they had a breach that may include our customers\' data. What happens?', options: ['Nothing: it is their breach', 'Escalate it immediately: it is ours to assess as well', 'Wait for their final report', 'Ask the supplier to notify the customers'], answer: 1, why: 'Our data in a supplier\'s breach is our breach to assess, and the assessment clock may already be running.' },
        { q: 'When should personal information be deleted?', options: ['Never: it might be useful', 'When there is no longer a business or legal reason to keep it', 'After exactly one year', 'Only when the person asks'], answer: 1, why: 'Holding data longer than needed is the quiet risk: it does no harm until the day it is breached.' },
        { q: 'Which of these is most often the cause of a data breach?', options: ['Hackers breaking encryption', 'Human error, such as an email to the wrong recipient', 'Power cuts', 'Old printers'], answer: 1, why: 'Most breaches have no attacker at all: a misdirected email, a link shared too widely, a lost device.' },
        { q: 'A postcode, a birth date and a job title are each harmless. Together they:', options: ['Are still harmless', 'May identify exactly one person, so they are personal information', 'Are only personal if a name is added', 'Are anonymous by definition'], answer: 1, why: 'Combined details often identify one individual, which makes them personal information.' }
      ],
      essentials: { duration: 5, quizDraw: 3, passMark: 2, intro: 'What counts as personal information, and the judgements that come up every week, in five minutes.' },
      talk: {
        minutes: 15,
        opener: 'Ask the group: what personal information do we handle in this team? List it on a whiteboard. Most teams find the list is longer than they thought.',
        segments: [
          { minutes: 3, heading: 'What counts', say: ['Anything about an identifiable person, true or not.', 'Health and financial details need extra care.'], ask: 'Which items on our list are sensitive?' },
          { minutes: 4, heading: 'Collect less, share less', say: ['Only collect what the job needs, and use it for that reason.', 'Every copy and every new tool is another place it can leak.'], ask: 'Is there anything on our list we collect but do not need?' },
          { minutes: 4, heading: 'Requests and suppliers', say: ['A request about someone\'s data goes to the privacy contact the same day, however it arrives.', 'No personal information goes into a tool that has not been approved.'], ask: 'How would a customer request reach us, and what would you do with it?' },
          { minutes: 2, heading: 'When it goes wrong', say: ['Wrong recipient, wrong link, lost device: report it straight away.', 'Keep the evidence and do not contact the person yourself.'], ask: 'Who do we report a mistake to?' }
        ],
        close: 'Confirm the privacy contact with the group and ask each person to sign the attendance sheet.'
      }
    },
    'ai-use-oversight': {
      quizDraw: 5,
      art: ['ai', 'upload', 'check', 'scales', 'eye'],
      key: [
        ['AI governance asks: if this is wrong about a person, what happens to them?', 'Risk follows the consequence, not how clever the tool is.', 'We stay accountable for what AI produces.'],
        ['Use approved AI tools only.', 'Never paste personal, confidential or credential data into an unapproved tool.', 'If you would not email it outside the organisation, do not paste it.'],
        ['AI makes things up, confidently.', 'Check facts, figures and sources before anything leaves you.', 'Reviewing means you could defend the decision yourself.'],
        ['AI repeats patterns in its training data, good and bad.', 'Watch for groups it works worse for.', 'Report patterns, not just single errors.'],
        ['Shadow AI is any AI tool used for work that is not on the register.', 'New AI features inside approved tools still need raising.', 'Asking first is easy; nobody is in trouble for raising a tool.']
      ],
      local: [[], ['Here, the approved AI tools are: {{aiTools}}.'], [], [], ['Here, raise a new AI tool with {{reportTo}}.']],
      scenarios: [
        { setup: 'A team wants an AI tool to rank job applicants before a person sees them.', choices: [
          { t: 'Fine: it is only ranking, a person decides later', ok: false, why: 'The ranking shapes who gets seen at all. That affects people and needs assessing.' },
          { t: 'Raise it for assessment: it affects individuals', ok: true, why: 'Anything that influences decisions about people is assessed before use.' },
          { t: 'Fine if the tool is from a large vendor', ok: false, why: 'Vendor size says nothing about fairness or accuracy for our applicants.' }] },
        { setup: 'You want a free chatbot to summarise a client contract.', choices: [
          { t: 'Paste it in: summaries are harmless', ok: false, why: 'The whole contract, confidential terms included, goes to an unassessed supplier.' },
          { t: 'Use the approved AI tool, or summarise it yourself', ok: true, why: 'Approved tools have contracts covering where the data goes.' },
          { t: 'Paste it in with the client name removed', ok: false, why: 'The rest of the contract is still confidential.' }] },
        { setup: 'An AI draft for a client quotes a regulation by section number.', choices: [
          { t: 'Send it: the section number shows it is real', ok: false, why: 'Models invent section numbers in exactly the same confident style.' },
          { t: 'Check the section against the real source first', ok: true, why: 'Anything going out under our name is verified first.' },
          { t: 'Ask the AI if it is sure', ok: false, why: 'Its confidence is not linked to whether it is right.' }] },
        { setup: 'A transcription tool keeps misspelling names from one community.', choices: [
          { t: 'Fix each one and move on', ok: false, why: 'Fixing one-offs hides a pattern that affects a whole group.' },
          { t: 'Fix them and report the pattern', ok: true, why: 'A pattern is systematic, and reporting it is how it gets fixed.' },
          { t: 'Stop using names in transcripts', ok: false, why: 'That avoids the symptom and leaves the bias in place.' }] },
        { setup: 'A meeting tool you already use has quietly started an AI note-taker in client calls.', choices: [
          { t: 'Nothing to do: the tool was approved', ok: false, why: 'The approval covered the old tool, not a new feature recording clients.' },
          { t: 'Raise it so it can be assessed', ok: true, why: 'New AI features need assessing even inside approved products.' },
          { t: 'Turn it off for your own meetings only', ok: false, why: 'It keeps running for everyone else, and stays off the register.' }] }
      ],
      bank: [
        { q: 'Which is the safest threshold for pasting text into an unapproved AI tool?', options: ['Anything not marked confidential', 'Nothing you could not email to someone outside the organisation', 'Anything without names in it', 'Anything under one page'], answer: 1, why: 'Treat an unapproved tool like an external recipient. If you would not email it out, do not paste it.' },
        { q: 'An AI assistant in an approved tool shows you a document you did not know you could see. What does that tell you?', options: ['The AI is faulty', 'Your access is broader than it should be: report it', 'You are now allowed to use the document', 'Nothing important'], answer: 1, why: 'AI sees what your account can see. It surfaces permission problems that already existed.' },
        { q: 'Who is accountable for work you produce with AI help?', options: ['The AI supplier', 'You', 'Nobody, if it was automated', 'The IT team'], answer: 1, why: 'AI-assisted work is your work. You remain the author and answer for it.' },
        { q: 'Why can a system that is accurate on average still cause harm?', options: ['It cannot', 'It can work much worse for one group, hidden inside the average', 'Averages are always wrong', 'Only if it is slow'], answer: 1, why: 'Good average accuracy is exactly what hides poor performance for a smaller group.' },
        { q: 'You have been using an AI browser extension for months without raising it. What now?', options: ['Keep quiet to avoid trouble', 'Raise it now: the register needs to be honest', 'Uninstall it and say nothing', 'Only raise it if asked'], answer: 1, why: 'Nobody is in trouble for surfacing a tool. We cannot assess what we do not know about.' },
        { q: 'What makes human review of AI decisions meaningful?', options: ['A person clicks approve on each one', 'The reviewer could reach and defend the decision themselves', 'The process is documented', 'The AI is from a trusted vendor'], answer: 1, why: 'Clicking approve without being able to defend the decision is a signature, not oversight.' },
        { q: 'Before loading real data into a new AI tool, you should:', options: ['Try it with real data first to see if it is useful', 'Get it approved first', 'Use it for a week, then raise it', 'Check online reviews'], answer: 1, why: 'Approval is much harder once data has already gone in. Raise it before real data touches it.' }
      ],
      essentials: { duration: 5, quizDraw: 3, passMark: 2, intro: 'Using AI at work safely, in five minutes: what you can put in, what to check, and when to ask.' },
      talk: {
        minutes: 15,
        opener: 'Ask the group: who has used an AI tool for work this week? Which one? Write the list down: it is your first look at the team\'s real AI use.',
        segments: [
          { minutes: 4, heading: 'What goes in', say: ['Approved tools only.', 'Nothing personal, confidential or a password goes into an unapproved tool.'], ask: 'Is every tool on our list approved? Which ones are we not sure about?' },
          { minutes: 4, heading: 'What comes out', say: ['AI makes things up, confidently.', 'Check facts, figures and sources before anything leaves you.'], ask: 'Has anyone caught an AI tool inventing something?' },
          { minutes: 3, heading: 'Who it affects', say: ['If it influences a decision about a person, it needs assessing.', 'Report patterns of errors, not just single ones.'], ask: 'Does anything we use affect customers or staff directly?' },
          { minutes: 2, heading: 'Raising a tool', say: ['New AI features in old tools still need raising.', 'Asking is easy and nobody is in trouble for it.'], ask: 'Which tool from our list should be raised this week?' }
        ],
        close: 'Hand the list of tools to the ISMS owner, and ask each person to sign the attendance sheet.'
      }
    }
  };
  var prefix = { 'security-awareness': 'sa', 'privacy-awareness': 'pa', 'ai-use-oversight': 'ai' };
  (window.TRAINING_COURSES || []).forEach(function (c) {
    var x = X[c.id];
    if (!x) return;
    var bank = c.quiz.concat(x.bank || []);
    bank.forEach(function (q, i) { if (!q.id) q.id = prefix[c.id] + '-' + (i < 9 ? '0' : '') + (i + 1); });
    c.quiz = bank;
    c.quizDraw = x.quizDraw;
    c.essentials = x.essentials;
    c.talk = x.talk;
    c.modules.forEach(function (m, i) {
      m.art = x.art[i];
      m.key = x.key[i];
      m.local = (x.local[i] || []);
      m.scenario = x.scenarios[i];
    });
  });
})();

/* ============================================================
   MORE COURSES (1.308.0)
   Seven additions. Existing courses are untouched: completion
   records are version-specific, so editing a course that people
   have already completed would make their records look out of
   date. New content is a new course with its own id.

   These carry everything the reader needs inline (illustrations,
   take-aways, scenarios, quick version, toolbox talk), so the
   block above that decorates the first three courses skips them.

   Wording is our own. Nothing says what a client's policy
   commits to beyond what every client's policy must say.
   Frequencies and time limits are not stated as numbers except
   where a law sets one (marked with a jurisdiction).
   ============================================================ */
(function () {
  function sc(setup, a, b, c) {
    return { setup: setup, choices: [a, b, c].map(function (x) { return { t: x[0], ok: x[1], why: x[2] }; }) };
  }
  function Q(id, q, options, answer, why) { return { id: id, q: q, options: options, answer: answer, why: why }; }
  function M(heading, intro, points, callout, art, key, local, scenario, jurisdiction) {
    var m = { heading: heading, intro: intro, points: points, art: art, key: key, local: local || [], scenario: scenario };
    if (callout) m.callout = callout;
    if (jurisdiction) m.jurisdiction = jurisdiction;
    return m;
  }
  var ALL_SEC = ['iso27001', 'iso27701', 'soc2', 'essential8', 'nistcsf', 'is18', 'dispirap'];

  window.TRAINING_COURSES.push(

  /* ==========================================================
     4. YOUR PART IN THE SECURITY PROGRAMME — Clause 7.3
        (awareness): the policy, your contribution, and what
        happens if it is not followed. A.5.1, A.6.3, A.6.4.
     ========================================================== */
  {
    id: 'your-part-security',
    title: 'Your Part in the Security Programme',
    version: '1.0',
    audience: 'Everyone, at induction and when the policy changes',
    duration: 10,
    frameworks: ALL_SEC,
    controls: ['A.5.1', 'A.6.3', 'A.6.4'],
    clauses: 'ISO 27001 Clause 7.3 (awareness: the policy, your contribution and the effect of not following it)',
    purpose: 'Security works when every person knows what the organisation has promised, what that asks of them, and what is at stake if it is not done. This short course covers exactly those three things: the information security policy, your own contribution, and what happens when the rules are not followed.',
    modules: [
      M('The policy, and why it exists',
        'The information security policy is a short statement of what this organisation has committed to do to protect information. Everything else, from passwords to supplier checks, hangs off it.',
        [
          'The policy is approved by the organisation\'s leaders, not written by IT alone. It is their promise to customers, regulators and staff.',
          'Behind the policy sit shorter rules for specific things, such as using devices, handling information and reporting problems. You are asked to read the ones that apply to your role.',
          'Policies are meant to describe what the organisation really does. If what you see in everyday work does not match what a policy says, that is useful to know: tell your manager or the security contact so one of them can be fixed.',
          'Reading a policy and acknowledging it is a record that you were told. It is how the organisation shows, to an auditor or a customer, that people knew the rules.'
        ],
        { kind: 'do', text: 'Find out where the policies are kept and open the information security policy once. It is shorter than most people expect.' },
        'report',
        ['The policy is the organisation\'s promise on protecting information.', 'Shorter rules sit behind it. Read the ones for your role.', 'If practice and policy differ, say so: one of them needs fixing.'],
        ['Here, ask {{reportTo}} where the policies are kept.'],
        sc('You are asked to acknowledge a new policy. You are busy and it is long.',
          ['Click acknowledge without reading, everyone does', false, 'An acknowledgement says you were told the rules. Clicking blind makes the record meaningless and leaves you not knowing what you agreed to.'],
          ['Read it, acknowledge it, and raise anything that does not match how you work', true, 'That is exactly what the record is for, and mismatches are how policies get better.'],
          ['Ignore it until someone chases', false, 'Unacknowledged policies are a gap an auditor will find, and the rules still apply to you.'])),
      M('Your contribution, day to day',
        'There is no part of the programme that runs without people. Most of your contribution is small habits, done consistently.',
        [
          'Follow the rules that apply to your role, including the ones that feel slow. Controls that are worked around stop protecting anyone.',
          'Protect your own sign-in: your own password, your own approvals, nothing shared.',
          'Handle information according to how sensitive it is. If you are unsure how to treat something, ask before you share it.',
          'Report problems, mistakes and near-misses early. A report is the most valuable thing any individual contributes.',
          'Complete the training you are given, and tell your manager when your work changes: a new tool, a new supplier, a new kind of data, a new role. Each one changes the risk.'
        ],
        { kind: 'note', text: 'Nobody expects you to be a security expert. They expect you to know your own part and to ask when you are not sure.' },
        'person',
        ['Follow the rules for your role, even the slow ones.', 'Protect your sign-in and handle information by its sensitivity.', 'Report early, and say when your work changes.'],
        [],
        sc('You start using a free online tool to speed up your work. It would be handy if the whole team used it too.',
          ['Share it with the team: it is free so it must be fine', false, 'Free tools often have terms nobody has read. A new tool changes the risk and needs to be raised first.'],
          ['Tell your manager and the security contact before any work information goes in', true, 'Telling them is your contribution. They can check it, approve it, or suggest an alternative.'],
          ['Use it quietly for now and mention it if asked', false, 'Information that goes in cannot be taken back, and the organisation cannot protect what it does not know about.'])),
      M('How your work connects to the objectives',
        'The organisation sets security objectives, which are specific, owned and measured. They are about three things, and you affect all of them.',
        [
          'Confidentiality means only the right people see information. You protect it by sharing carefully and locking your screen.',
          'Integrity means information is accurate and not changed by accident or by someone who should not. You protect it by checking before you act on a payment or change request.',
          'Availability means systems and information are there when needed. You protect it by reporting outages and strange behaviour, and by saving work where it is backed up.',
          'Objectives only work if somebody owns them and somebody checks the result. Ask your manager which ones relate to your team.'
        ],
        null,
        'target',
        ['Confidentiality: the right people only.', 'Integrity: accurate and not tampered with.', 'Availability: there when it is needed.'],
        [],
        sc('A colleague asks you to save an important spreadsheet on your desktop "so it is quicker to open".',
          ['Save it on the desktop: it is quicker', false, 'A desktop copy is not backed up and may not be protected if the device is lost. That risks availability and confidentiality.'],
          ['Keep it in the approved shared location that is backed up', true, 'It stays available, protected and recoverable, and everyone works on the same version.'],
          ['Email it to your personal address as a backup', false, 'That moves work information outside the organisation\'s protection altogether.'])),
      M('What happens if the rules are not followed',
        'This is the part people avoid saying. It matters, because the rules only work if everyone understands what is at stake.',
        [
          'For the organisation, a breach can mean harm to customers or staff, loss of contracts, regulatory action, and loss of certification or trust that took years to build.',
          'For you, deliberately ignoring the rules, or helping someone else do so, can lead to the organisation\'s disciplinary process. Your organisation\'s policy sets out how it works; ask your manager if you would like to read it.',
          'An honest mistake, reported quickly, is a different thing from knowingly breaking a rule. The organisation wants to hear about mistakes, because early reports are what make them recoverable.',
          'Your duties can continue after you change roles or leave. Confidentiality of what you learned here does not end when your access does.',
          'If you see someone else ignoring the rules in a way that puts people or information at risk, say so. Raising it protects the organisation and, often, the other person.'
        ],
        { kind: 'avoid', text: 'Never hide a mistake because you are worried about the consequences. Hidden mistakes become larger ones, and the concealment is usually what makes it serious.' },
        'scales',
        ['Breaches harm people and cost trust, contracts and sometimes certification.', 'Knowingly ignoring the rules can lead to the disciplinary process. Honest mistakes should be reported, not hidden.', 'Your confidentiality duties continue after you leave.'],
        ['Here, report a mistake or concern to {{reportTo}}.'],
        sc('You notice you have been sending customer details to your own home email to work on them in the evenings. Nobody has said anything.',
          ['Carry on: nobody has complained', false, 'The rule applies whether or not anyone has noticed, and the data is outside every protection.'],
          ['Stop, tell your manager honestly, and ask how to do it properly', true, 'Raising it yourself is the right route. It lets the copies be dealt with, and shows good faith.'],
          ['Delete the emails and say nothing', false, 'The data may still exist elsewhere, and hiding it will look worse than the mistake did.']))
    ],
    quiz: [
      Q('yp-01', 'What is the information security policy?', ['A technical guide for the IT team', 'The organisation\'s approved statement of how it will protect information', 'A list of banned websites', 'A contract with each supplier'], 1, 'It is the leaders\' commitment, and everything else in the programme supports it.'),
      Q('yp-02', 'You notice a policy says one thing but the team does another. What helps most?', ['Say nothing; policies are only for auditors', 'Tell your manager or the security contact so one of them can be fixed', 'Quietly follow the policy and ignore the team', 'Rewrite the policy yourself'], 1, 'A mismatch means either the practice or the policy is wrong. Both are worth fixing, and only people notice.'),
      Q('yp-03', 'Which of these is part of your contribution to the programme?', ['Leaving it all to the IT team', 'Following the rules for your role and reporting problems early', 'Only worrying about security at audit time', 'Avoiding training so you are not distracted'], 1, 'Habits and early reports from everyone are what make the programme work.'),
      Q('yp-04', 'Why should you tell your manager when you start using a new tool?', ['It is only a courtesy', 'A new tool changes the risk, and it should be checked before information goes in', 'So they can approve your expenses', 'It is never necessary'], 1, 'Information cannot be taken back once it has gone in, so the check comes first.'),
      Q('yp-05', 'Checking a payment request before you act on it mainly protects which of the three objectives?', ['Availability', 'Integrity', 'Confidentiality only', 'None of them'], 1, 'Integrity is about information and instructions being accurate and not tampered with.'),
      Q('yp-06', 'Keeping a spreadsheet in the approved shared location, not on your desktop, protects:', ['Only the IT team\'s time', 'Availability and confidentiality, because it is backed up and protected', 'Nothing, it is just tidier', 'Only the file name'], 1, 'Approved locations are protected and recoverable. A desktop copy is neither.'),
      Q('yp-07', 'What is the difference between a mistake and breaking a rule on purpose?', ['None, both are treated the same', 'An honest mistake reported quickly is what the organisation wants to hear about; knowingly ignoring rules can lead to the disciplinary process', 'Mistakes are always punished', 'Breaking rules is fine if nobody notices'], 1, 'The organisation wants to learn from honest mistakes. Deliberately ignoring the rules is what the disciplinary process is for.'),
      Q('yp-08', 'Which of these can be an effect of a serious breach on the organisation?', ['Nothing, breaches are normal', 'Harm to people, loss of contracts, regulatory action and loss of trust', 'Only a small IT cost', 'A free security upgrade'], 1, 'The consequences reach customers, staff and the organisation\'s standing, not just IT.'),
      Q('yp-09', 'You leave the organisation. Which statement is right?', ['Confidentiality ends the moment your access does', 'Your duty to keep information confidential continues', 'You may keep a copy of anything you worked on', 'Only managers have continuing duties'], 1, 'What you learned here stays confidential after you go.'),
      Q('yp-10', 'You see a colleague regularly bypassing a control in a way that puts customer data at risk. What should you do?', ['Ignore it; it is not your job', 'Raise it with your manager or the security contact', 'Copy what they are doing', 'Post it in a public group chat'], 1, 'Raising it protects the information and gives the person a chance to put it right.')
    ],
    quizDraw: 5,
    passMark: 4,
    essentials: { duration: 5, quizDraw: 3, passMark: 2, intro: 'Your part in the security programme in five minutes: the policy, what is asked of you, and what happens if the rules are not followed.' },
    talk: {
      minutes: 15,
      opener: 'Ask the group: if a customer asked "how do you protect my information?", what would you say? Write down the answers. They show how well the policy is understood.',
      segments: [
        { minutes: 3, heading: 'The policy', say: ['It is the organisation\'s promise, approved by its leaders.', 'Shorter rules sit behind it. Read the ones for your role.'], ask: 'Does anyone know where the policies are kept?' },
        { minutes: 4, heading: 'Your part', say: ['Follow the rules, protect your sign-in, handle information by sensitivity.', 'Report early, and say when your work changes.'], ask: 'What is one habit in this team that helps, and one that does not?' },
        { minutes: 3, heading: 'The three objectives', say: ['Confidentiality, integrity and availability.', 'Every habit protects at least one of them.'], ask: 'Which of the three matters most to our work?' },
        { minutes: 3, heading: 'If it goes wrong', say: ['Honest mistakes should be reported, not hidden.', 'Knowingly ignoring the rules can lead to the disciplinary process.'], ask: 'What would make it easier for you to report something?' }
      ],
      close: 'Confirm who the security contact is, and ask each person to sign the attendance sheet.'
    }
  }
  ,
  /* ==========================================================
     5. MANAGERS AND LEADERS — Clause 5.1, A.5.4, A.6.1, A.6.5,
        A.5.18.
     ========================================================== */
  {
    id: 'managers-leaders',
    title: 'Security for Managers and Leaders',
    version: '1.0',
    audience: 'Managers, team leaders, directors and anyone who approves access, spending or exceptions',
    duration: 15,
    frameworks: ['iso27001', 'soc2', 'nistcsf', 'is18', 'dispirap'],
    controls: ['A.5.4', 'A.6.1', 'A.6.5', 'A.5.18'],
    clauses: 'ISO 27001 Clause 5.1 (leadership and commitment)',
    purpose: 'People copy what their leaders do. This course covers what security asks of you as a manager: setting the tone, handling people joining, moving and leaving, deciding on exceptions and risk, and responding well when someone in your team reports a problem.',
    modules: [
      M('Setting the tone',
        'Staff watch what leaders do, not what policies say. A manager who skips a control teaches the whole team that the control is optional.',
        [
          'Follow the rules yourself, visibly. If you ask for an exception because you are busy, your team learns that busy is a good reason.',
          'Give people the time to do what is asked of them, including training and reading policies. A rule nobody has time for will not be followed.',
          'Never ask someone to bypass a control to get something done. If a control is genuinely in the way, change the control properly.',
          'Know who the security contact is and how your team reports a problem, and say so in team meetings.',
          'Leaders carry the accountability. You can delegate tasks, but not responsibility for what happens in your area.'
        ],
        { kind: 'do', text: 'Mention security in your next team meeting, in one sentence and one example from your own work. Leaders who talk about it make it normal.' },
        'person',
        ['Staff copy what leaders do.', 'Give people time to follow the rules, and never ask them to bypass a control.', 'You can delegate tasks but not accountability.'],
        ['Here, your team reports concerns to {{reportTo}}.'],
        sc('A deadline is tight. A team member asks if they can skip the usual approval step this once.',
          ['Say yes: the deadline matters most', false, 'Once is how it becomes normal, and an unrecorded exception is a gap an auditor will find.'],
          ['Ask what is slowing them down, and use the proper exception route if one is genuinely needed', true, 'The control may need fixing, or the exception recorded and approved. Either way it is visible.'],
          ['Say yes but ask them not to mention it', false, 'Secrecy turns a shortcut into concealment, and leaves you answerable for it.'])),
      M('People joining, moving and leaving',
        'Many of the most serious access problems come from people changing roles, not from outsiders. You are usually the one who knows first.',
        [
          'Before someone starts, the right checks should be done for their role and they should know the rules. Access follows the role, not a colleague\'s old account.',
          'When someone moves teams, their old access should be removed, not added to. People who have moved around for years often hold access nobody remembers granting.',
          'When someone leaves, tell the right people before their last day so access, devices and accounts are dealt with promptly. A departed person\'s account is a quiet way in.',
          'Make sure company devices, keys and information are returned, and that the person knows their confidentiality duties continue after they go.',
          'Approving access is a decision. Approve what the role needs, and no more.'
        ],
        null,
        'door',
        ['Access follows the role, not a colleague\'s old account.', 'When someone moves, remove the old access.', 'Tell the right people early when someone is leaving.'],
        [],
        sc('A long-serving colleague moves from finance to sales. Their finance system access is still on.',
          ['Leave it: they may be asked to help', false, 'Old access builds up over the years. If they are asked to help, access can be granted again for that.'],
          ['Ask for the finance access to be removed and the sales access added', true, 'Access follows the new role. Anything else is a risk nobody decided to take.'],
          ['Wait until the next access review', false, 'Waiting leaves access in place that nobody needs, and reviews should not be the first time it is noticed.'])),
      M('Handling mistakes and concerns well',
        'The way you respond the first time someone tells you about a problem decides whether you hear about the next one.',
        [
          'Thank the person first. They did the hard part. A person who is made to feel stupid will not report again.',
          'Pass it on straight away to the security contact. Do not try to fix it quietly yourself and do not wait to see if it is serious.',
          'Do not guess or speculate who is to blame. Facts first, and let the process handle the rest.',
          'If it points to a pattern, such as the same control that people keep working around, that is useful information about the control.',
          'Where a rule was knowingly ignored, work with HR and the organisation\'s disciplinary process. Do not decide the consequence on your own.'
        ],
        { kind: 'avoid', text: 'Never respond to a reported mistake with anger. It is the quickest way to make sure the next one is not reported.' },
        'report',
        ['Thank the person who reports.', 'Pass it straight to the security contact; do not fix it quietly.', 'Look for the pattern behind it.'],
        ['Here, pass reports to {{reportTo}} the same day.'],
        sc('A team member tells you they clicked a link and entered their password, then adds "I am so sorry, I know I should not have".',
          ['Tell them off so it does not happen again', false, 'It will happen again, and next time it will not be reported.'],
          ['Thank them, and get it to the security contact now so the password and sessions can be dealt with', true, 'Speed is what limits the harm. The thanks keeps the reports coming.'],
          ['Tell them to change their password and keep it between you', false, 'Without the security contact, nobody checks what else the attacker did.'])),
      M('Decisions, risk and exceptions',
        'Leaders decide what risk the organisation will live with. That is a real responsibility, and a recorded one.',
        [
          'You own the risks in your area. If a risk will not be fixed, accepting it is a decision and should be recorded with your name against it.',
          'An exception is a recorded decision that something will be done differently, for a reason, for a period. Without the record it is simply a rule being broken.',
          'Bring security in early when you start a project or buy something. It costs very little at the start and a great deal to bolt on later.',
          'Ask for the objectives and the results that relate to your area, and take them seriously. Management reviews are where leaders look at the whole programme.',
          'Do not sign off on things you have not read. Acceptance and approval are the leaders\' controls on the programme.'
        ],
        { kind: 'note', text: 'A recorded, reasoned decision to accept a risk is a sign of a mature organisation. An unrecorded one is a finding.' },
        'scales',
        ['You own the risks in your area.', 'Exceptions and risk acceptances are recorded decisions with a reason and a time limit.', 'Involve security at the start of a project, not the end.'],
        [],
        sc('A project you sponsor wants to launch before a supplier check has finished.',
          ['Approve it: the supplier looks fine', false, 'You have been asked to decide without the information the check would give you.'],
          ['Ask what the check might find, and either wait or record a time-limited decision with the risk understood', true, 'That is leadership: a decision made knowingly and written down.'],
          ['Leave it to the project team to decide', false, 'Accountability cannot be delegated. If it goes wrong, it is yours.']))
    ],
    quiz: [
      Q('ml-01', 'A manager regularly skips a control because they are busy. What does the team learn?', ['Nothing', 'That the control is optional when you are busy', 'That the manager is efficient', 'That controls are reviewed by managers'], 1, 'Staff follow what leaders do. Visible shortcuts become the norm.'),
      Q('ml-02', 'Someone changes teams. What should happen to their old access?', ['It stays; they might need it', 'It is removed and replaced with access for the new role', 'It is copied to the new team', 'Nothing until they leave'], 1, 'Access follows the role. Keeping the old access builds up risk nobody chose.'),
      Q('ml-03', 'A team member reports a mistake. Your first response should be to:', ['Find out who is to blame', 'Thank them and pass it to the security contact', 'Fix it yourself quietly', 'Wait and see if it matters'], 1, 'Thanks keeps the reports coming; passing it on straight away is what limits the harm.'),
      Q('ml-04', 'What is an exception to a security rule?', ['A rule that no longer applies', 'A recorded decision, with a reason and a time limit, to do something differently', 'An informal agreement between colleagues', 'A rule for senior staff only'], 1, 'Without the record and the limit it is just a rule being broken.'),
      Q('ml-05', 'When should you involve security in a new project?', ['At the end, before launch', 'At the start', 'Only if it handles customer data', 'Only after an incident'], 1, 'Early involvement is cheap. Fixing a design after launch is not.'),
      Q('ml-06', 'Who is accountable for the security risks in your area?', ['The IT team', 'You, as the leader of that area', 'The auditor', 'Nobody in particular'], 1, 'Tasks can be delegated. Accountability cannot.'),
      Q('ml-07', 'Why tell the right people before a team member\'s last day?', ['It is polite', 'So access, devices and accounts can be dealt with promptly', 'To plan their farewell', 'It is not necessary'], 1, 'A departed person\'s account left open is a quiet way in.'),
      Q('ml-08', 'A rule is clearly being knowingly ignored by one person. What should you do?', ['Decide the consequence yourself', 'Work with HR and the organisation\'s disciplinary process', 'Ignore it', 'Tell the whole team'], 1, 'The process exists so the response is fair, consistent and recorded.'),
      Q('ml-09', 'A control keeps getting worked around by different people. What does that suggest?', ['They are all careless', 'The control may be unworkable and need fixing', 'The control is working', 'Nothing'], 1, 'A pattern points to a design problem. Raise it so the control can be improved.'),
      Q('ml-10', 'You are asked to sign off a risk acceptance. What should you do?', ['Sign it, you trust the team', 'Read it, ask what the risk is, and sign knowingly if you accept it', 'Send it back without reading', 'Delegate the signing'], 1, 'The sign-off is the leaders\' control. Signing blind defeats it.')
    ],
    quizDraw: 5,
    passMark: 4,
    essentials: { duration: 5, quizDraw: 3, passMark: 2, intro: 'What security asks of a manager, in five minutes: set the tone, manage people moving, handle reports well and record decisions.' },
    talk: {
      minutes: 15,
      opener: 'Ask the leaders in the room: when did you last see a rule bent for a good reason, and what did the team take from it?',
      segments: [
        { minutes: 3, heading: 'The tone', say: ['People copy what leaders do.', 'Give people time to follow the rules, and never ask them to bypass a control.'], ask: 'Where in our work do we bend the rules most?' },
        { minutes: 4, heading: 'Joiners, movers, leavers', say: ['Access follows the role.', 'Tell the right people early when someone moves or leaves.'], ask: 'Who in our team has access they no longer need?' },
        { minutes: 4, heading: 'When someone reports', say: ['Thank them first, then pass it on straight away.', 'Look for the pattern.'], ask: 'How did we last respond to a mistake, and what did people learn from it?' },
        { minutes: 2, heading: 'Decisions on record', say: ['Accepting a risk is a decision with your name on it.', 'Exceptions need a reason and a time limit.'], ask: 'Which open exception should be closed or renewed?' }
      ],
      close: 'Agree who in the group will check one team member\'s access this week, and ask each person to sign the attendance sheet.'
    }
  }
  ,
  /* ==========================================================
     6. BUYING AND MANAGING SUPPLIERS — A.5.19 to A.5.23.
     ========================================================== */
  {
    id: 'suppliers-buying',
    title: 'Buying and Managing Suppliers',
    version: '1.0',
    audience: 'Anyone who chooses, buys, renews or manages a supplier, cloud service or software tool',
    duration: 15,
    frameworks: ['iso27001', 'soc2', 'nistcsf', 'is18', 'dispirap'],
    controls: ['A.5.19', 'A.5.20', 'A.5.22', 'A.5.23'],
    clauses: '',
    purpose: 'Every supplier that touches our information or systems becomes part of our own security. This course covers what to ask before you buy, what to put in the agreement, how to keep an eye on a supplier once they are in, and how to end the relationship cleanly.',
    modules: [
      M('Why suppliers are your risk too',
        'When a supplier is breached, the people affected are our customers, and they will ask us what happened. We remain accountable for information we hand over.',
        [
          'A supplier is anyone outside the organisation who handles our information or supports our systems: software and cloud services, contractors, advisers, even a cleaner with a key.',
          'Handing information to a supplier does not hand over the responsibility. Customers and regulators hold us to account.',
          'Small, quiet purchases count. A free trial of an online tool, signed up for with a work email, is a supplier.',
          'How much care a supplier needs depends on what they can reach and how much we depend on them, not on the size of the invoice.'
        ],
        { kind: 'note', text: 'The question to ask first: if this supplier were breached or went offline tomorrow, what would happen to us and to our customers?' },
        'share',
        ['A supplier is anyone outside who touches our information or systems.', 'Handing over information does not hand over responsibility.', 'Care depends on what they can reach, not what they cost.'],
        [],
        sc('A colleague has started a free trial of an online design tool and uploaded a customer logo pack and a client contact list.',
          ['It is a free trial, it does not count', false, 'A free trial holds our information and is a supplier like any other.'],
          ['Raise it so it can be checked, and stop uploading until then', true, 'A quick check of what the tool does with the data, before more goes in, is the right step.'],
          ['Delete the account and say nothing', false, 'Deleting the account may not delete the data, and nobody can assess what was shared.'])),
      M('Before you buy',
        'The time to ask the hard questions is before the contract is signed and before any information goes in. After that your leverage is gone.',
        [
          'Work out what the supplier will see or do: what information, how sensitive, and how much we would be stuck without them.',
          'Ask for evidence of their own security, such as a recognised certification or an independent report. Check what the certificate actually covers and that it is still current. A certificate for another part of the business proves little.',
          'Ask what they do with our information, where it is kept, who else can see it, and whether any other companies they use will handle it.',
          'If personal information is involved, the privacy contact needs to see it before you sign. A data processing agreement may be needed.',
          'Make sure the supplier is on the register before any real information goes in, so someone owns the relationship and its reviews.'
        ],
        { kind: 'do', text: 'Ask the supplier how they would tell you about a breach on their side, and how quickly. The answer shows how seriously they take it.' },
        'filter',
        ['Work out what they will see and how much we would depend on them.', 'Ask for evidence, and check what it covers and that it is current.', 'Get them on the register before real information goes in.'],
        [],
        sc('A supplier says "we are certified" but cannot say what the certificate covers.',
          ['Accept it; the logo is on their website', false, 'A certificate for another part of the business, or an out-of-date one, proves very little.'],
          ['Ask for the certificate, check its scope and expiry, and make a note of the date', true, 'The scope and date are what show whether it covers the service you are buying.'],
          ['Ask them to promise in an email that they are secure', false, 'A promise is not evidence. Evidence is something a third party has checked.'])),
      M('What the agreement should say',
        'The agreement is your only real protection if something goes wrong. A handshake and a friendly salesperson are not.',
        [
          'It should say what the supplier may do with our information, and that they may not use it for anything else.',
          'It should require them to tell us promptly if they have a breach that might affect us, so we can meet our own duties.',
          'It should cover who else they can pass our information to, and that we will be told about changes.',
          'It should say what happens at the end: our information returned or deleted, and confirmed in writing.',
          'Do not sign anything that you do not understand. The legal and security contacts can help before you commit, not after.'
        ],
        null,
        'archive',
        ['Say what they may do with our information, and nothing else.', 'Require prompt notice of a breach.', 'Say what happens at the end: return or deletion, confirmed.'],
        [],
        sc('The supplier\'s standard terms say nothing about telling you if they are breached.',
          ['Sign it: standard terms are standard', false, 'Without a duty to tell you, you may learn about it from the news.'],
          ['Ask for a breach notice clause, or involve the legal and security contacts before signing', true, 'It is the cheapest time to ask. After signing, the supplier has no reason to change.'],
          ['Sign it and hope', false, 'Hope is not a control.'])),
      M('Keeping watch, and ending cleanly',
        'A supplier that was fine at signing may not be fine a year later. And a supplier you stopped using is still holding your information.',
        [
          'Review suppliers at the interval the organisation has set. The more they can reach, the closer the review should be.',
          'Watch for changes: a new owner, a new location, a breach notice, a certificate that has expired, or a service that has changed what it does.',
          'For cloud services, know how you would get your information out and keep working if the supplier failed or you decided to leave. Write it down before you need it.',
          'Keep access to the minimum. Remove the accounts and connections of anyone who no longer needs them.',
          'When a supplier is finished, end their access, get your information returned or deleted and confirmed in writing, and keep that evidence.'
        ],
        { kind: 'avoid', text: 'Do not just stop paying and walk away. A supplier you stopped using still holds your information, and its access may still be switched on.' },
        'eye',
        ['Review at the set interval and watch for changes.', 'Know how you would get out of a cloud service before you need to.', 'When it ends: end access, get information returned or deleted, keep the evidence.'],
        [],
        sc('You stop using an online tool. The subscription lapses.',
          ['That is enough, it has ended', false, 'The data may still be held, and any connected accounts may still work.'],
          ['End access, ask for the data to be returned or deleted, get it confirmed, and keep the confirmation', true, 'That closes the relationship and gives you evidence.'],
          ['Delete the app from your laptop', false, 'That removes the app from your laptop, not the information from the supplier.']))
    ],
    quiz: [
      Q('su-01', 'A team starts a free trial of an online tool and uploads client contact details. Is the tool a supplier?', ['No, it is free', 'Yes, it holds our information', 'Only if it costs money later', 'Only after the trial ends'], 1, 'Cost is not the test. Holding our information is.'),
      Q('su-02', 'What decides how much care a supplier needs?', ['The size of the invoice', 'What they can reach and how much we depend on them', 'How well known they are', 'How friendly the salesperson is'], 1, 'A cheap tool with access to sensitive data can matter more than an expensive one that cannot.'),
      Q('su-03', 'A supplier says they are certified. What should you do?', ['Accept it', 'Check what the certificate covers and that it is current', 'Ask for their staff list', 'Ask them for a discount'], 1, 'Scope and expiry show whether the certificate covers what you are buying.'),
      Q('su-04', 'When should the supplier be recorded on the register?', ['At the first review', 'Before real information goes in', 'After the first invoice', 'Only if asked by an auditor'], 1, 'Someone must own the relationship from the start.'),
      Q('su-05', 'Why should the agreement require prompt notice of a supplier breach?', ['It is a formality', 'So we can meet our own duties to customers and regulators', 'So we can claim a refund', 'So the supplier can stop working with us'], 1, 'We may have to assess and report the breach ourselves, and every day of delay counts.'),
      Q('su-06', 'What should the agreement say about the end of the relationship?', ['Nothing', 'Our information is returned or deleted, and confirmed in writing', 'The supplier keeps a copy', 'The supplier decides'], 1, 'Otherwise information can stay with a supplier indefinitely.'),
      Q('su-07', 'Which of these is a good reason to review a supplier early?', ['A new owner, a breach notice or an expired certificate', 'A birthday', 'A new logo', 'The end of the financial year'], 0, 'Those are signs the risk may have changed since you last looked.'),
      Q('su-08', 'Why plan how to leave a cloud service before you need to?', ['It is required for every supplier', 'So you can get your information out and keep working if the supplier fails or you leave', 'To save money', 'It is not worth doing'], 1, 'Working out how to leave when you are already in difficulty is too late.'),
      Q('su-09', 'A subscription to a tool has lapsed. What is still needed?', ['Nothing', 'Ending access and getting the information returned or deleted and confirmed', 'Telling the finance team', 'Uninstalling the app'], 1, 'The supplier still holds the information and access may still work.'),
      Q('su-10', 'A supplier will handle personal information. Who should see it before you sign?', ['Nobody', 'The privacy contact', 'The marketing team', 'The supplier\'s competitor'], 1, 'Personal information brings extra duties, and an agreement may be needed before you go ahead.')
    ],
    quizDraw: 5,
    passMark: 4,
    essentials: { duration: 5, quizDraw: 3, passMark: 2, intro: 'Buying and managing suppliers in five minutes: what to ask first, what the agreement says, and how to end it.' },
    talk: {
      minutes: 15,
      opener: 'Ask the group: which online tools or services does this team use that were not bought through the usual process? List them. This is your first look at the real list of suppliers.',
      segments: [
        { minutes: 3, heading: 'What counts as a supplier', say: ['Anyone outside who touches our information or systems.', 'Free trials count.'], ask: 'Which of the tools on our list are not on the register?' },
        { minutes: 4, heading: 'Before you buy', say: ['Work out what they will see.', 'Ask for evidence and check what it covers.'], ask: 'What would we do if this supplier were breached tomorrow?' },
        { minutes: 4, heading: 'The agreement', say: ['What they may do with our information.', 'Prompt breach notice, and return or deletion at the end.'], ask: 'Has anyone signed terms they did not read?' },
        { minutes: 2, heading: 'Keeping watch and ending', say: ['Review at the set interval.', 'When it ends, end access and get deletion confirmed.'], ask: 'Which supplier should we stop using and close properly?' }
      ],
      close: 'Hand the list of tools to the person who keeps the supplier register, and ask each person to sign the attendance sheet.'
    }
  }
  ,
  /* ==========================================================
     7. REPORTING AND FIRST RESPONSE — A.5.24, A.5.26, A.5.28,
        A.6.8.
     ========================================================== */
  {
    id: 'incident-reporting',
    title: 'Reporting an Incident and What to Do First',
    version: '1.0',
    audience: 'Everyone',
    duration: 10,
    frameworks: ALL_SEC,
    controls: ['A.5.24', 'A.5.26', 'A.5.28', 'A.6.8'],
    clauses: '',
    purpose: 'Security Awareness tells you to report. This course covers the next step: what counts as something worth reporting, what to do and not do in the first few minutes, how to keep evidence, and what happens after you have spoken up.',
    modules: [
      M('What to report',
        'If you are asking yourself whether something is worth reporting, it is. The person who receives the report would much rather hear about ten false alarms than miss one real one.',
        [
          'An event is anything odd: a strange email, an unexpected prompt, a file in the wrong place. An incident is an event that harms, or could harm, information or systems. Someone else decides which it is. You only need to report it.',
          'Report the obvious: a lost or stolen device, an email sent to the wrong person, a link clicked and a password entered, malware warnings, an account behaving oddly.',
          'Report the quiet things too: a door left open that should be locked, a visitor without a badge, a document left in a printer, a supplier telling you about a problem on their side.',
          'Report near-misses. Something you spotted and avoided tells the organisation about a gap that will catch somebody less lucky.',
          'Report it even if you are the one who caused it. Early reports turn incidents into small ones.'
        ],
        { kind: 'do', text: 'Save the reporting contact in your phone today, so that you are never searching for it when it matters.' },
        'siren',
        ['If you wonder whether to report it, report it.', 'Include near-misses, physical problems and supplier news.', 'Report your own mistakes, quickly.'],
        ['Here, report to {{reportTo}}.'],
        sc('You get a message from a supplier saying "we have had a security issue, details to follow". It looks genuine but you are not sure it concerns us.',
          ['Wait for the details to arrive', false, 'Our data may be affected, and the time to start assessing is now, not when the details arrive.'],
          ['Pass it to the reporting contact straight away', true, 'Supplier news is a report like any other, and the organisation may have duties of its own.'],
          ['Delete it: it is probably spam', false, 'If it is genuine, you have destroyed the first notice of a problem.'])),
      M('The first few minutes',
        'You will not be expected to fix anything. What you do, and do not do, in the first minutes is mostly about not making it worse.',
        [
          'Tell the reporting contact first, and tell them what you know: what you saw, when, and what you clicked or did. Use the phone if it is urgent.',
          'If you think a device is infected, disconnect it from the network by turning off Wi-Fi or unplugging the cable, but do not switch it off unless you are told to. Switching off can lose information that helps the investigation.',
          'Do not try to clean it up, delete things, or log in to other systems from a device you suspect.',
          'Do not confront anyone or contact the other party yourself, whether that is a suspected attacker, a person who received the wrong email or the person the incident is about.',
          'Do what the person responding asks. They may ask you to change passwords, give up the device, or leave things exactly as they are.'
        ],
        { kind: 'avoid', text: 'Never "tidy up" before reporting. Deleting the email, closing the window or wiping the folder removes exactly what the responder needs.' },
        'hook',
        ['Tell the reporting contact first, with what you know.', 'Disconnect from the network but do not switch off unless told.', 'Do not clean up, delete or contact the other party yourself.'],
        [],
        sc('You clicked a link in a suspicious email and a strange page appeared. Your laptop now seems slow.',
          ['Restart the laptop and see if it clears', false, 'Restarting can erase the clues, and it may not stop anything running.'],
          ['Turn off Wi-Fi, leave the laptop on, and report it straight away', true, 'That stops it talking to the outside while keeping what the responder needs.'],
          ['Run a clean-up tool you downloaded', false, 'An unapproved tool may do more harm and will change what the responder can see.'])),
      M('Keeping the evidence',
        'Evidence is what lets the organisation find out what happened, put it right and, if needed, show it handled things properly.',
        [
          'Keep the original. Do not delete the suspicious email, and do not forward it unless you are asked to. The responder may need the original with its hidden details.',
          'Take a screenshot or a photo of anything on screen, including the time, if it is easy to do. An error message that disappears is gone for good.',
          'Write down what happened in your own words while it is fresh: times, what you saw, what you did, who else was there.',
          'Do not change files, logs or settings you suspect are involved. If you must touch something to stop harm, note exactly what you did.',
          'Hand over devices, papers and notes to the responder, not to anyone else, and ask for a note of who has them.'
        ],
        null,
        'archive',
        ['Keep the original email or file.', 'Screenshot and write it down while it is fresh.', 'Do not change things you suspect are involved.'],
        [],
        sc('You get an odd email from an executive asking for a payment. You report it, then want to clear your inbox.',
          ['Delete it now: it is a risk', false, 'The responder needs the original, and the same email may have gone to others.'],
          ['Leave it where it is and tell the responder you have not touched it', true, 'The original, as received, is the best evidence.'],
          ['Forward it to everyone so they can watch for it', false, 'That spreads the risk and may alter the details the responder needs.'])),
      M('After you have reported',
        'What happens next is usually calmer than people fear. It is a process, not a trial.',
        [
          'The responder will look at what you reported, decide how serious it is, and start putting it right. You may be asked questions, so keep your notes handy.',
          'If personal information may be involved, say so when you report. It starts separate checks with their own time limits and the privacy contact needs to know straight away.',
          'Do not discuss it on social media, with the press, or with customers unless you have been asked to. Communication is handled deliberately, by the people who know the whole picture.',
          'Afterwards the organisation looks at what to learn. That might be a control that needs strengthening, not someone to blame.',
          'Tell the contact if anything else comes up, or if you remember something later. Updates are welcome.'
        ],
        { kind: 'note', text: 'The lessons from an incident are only useful if people keep reporting. How you are treated this time decides whether the next person speaks up.' },
        'check',
        ['The responder triages, puts it right and may ask you questions.', 'Say if personal information is involved: it starts separate checks.', 'Do not talk about it publicly. Updates to the contact are always welcome.'],
        ['Here, if personal information may be involved, tell {{privacyTo}} as well.'],
        sc('A journalist rings and asks whether you have had a data breach, because they have heard a rumour.',
          ['Confirm it, so they print the correct version', false, 'You may not know the full picture, and communication is handled deliberately.'],
          ['Say you cannot comment, take their details and tell the right person at once', true, 'The organisation decides what is said and who says it.'],
          ['Say there is no breach, to be safe', false, 'If that turns out to be untrue, it is far worse than saying nothing.']))
    ],
    quiz: [
      Q('ir-01', 'You are not sure whether something is worth reporting. What should you do?', ['Wait and see', 'Report it', 'Ask a colleague whether they think it is a problem', 'Ignore it'], 1, 'The responder would rather have ten false alarms than miss one real one.'),
      Q('ir-02', 'You suspect your laptop is infected. What is the best first step?', ['Switch it off and put it in a drawer', 'Turn off Wi-Fi, leave it on, and report it', 'Keep working', 'Run a download from the internet to clean it'], 1, 'Disconnecting stops outside contact while keeping what the responder needs.'),
      Q('ir-03', 'You have emailed a file to the wrong person. What now?', ['Ask them to delete it and say nothing', 'Report it straight away', 'Delete your sent copy', 'Wait until Monday'], 1, 'Early reports are what make misdirected information containable.'),
      Q('ir-04', 'Why keep the original suspicious email rather than deleting it?', ['It might be funny later', 'The responder may need the original with its hidden details', 'It is a legal requirement for every email', 'To show your manager'], 1, 'The original carries details that are lost when forwarded or deleted.'),
      Q('ir-05', 'A near-miss is something you spotted and avoided. Should you report it?', ['No, nothing happened', 'Yes, it shows a gap that might catch someone else', 'Only if you were nearly harmed', 'Only if you are asked'], 1, 'Near-misses are the cheapest warnings the organisation ever gets.'),
      Q('ir-06', 'Which of these should you NOT do in the first few minutes?', ['Write down what happened', 'Contact the suspected attacker yourself', 'Take a screenshot', 'Tell the reporting contact'], 1, 'Contacting the other party can make things worse and is for the responders to decide.'),
      Q('ir-07', 'Why say if personal information may be involved?', ['It makes the report look more serious', 'It starts separate checks that have their own time limits', 'It is only a formality', 'It is only for managers'], 1, 'The privacy contact needs to start assessing at once.'),
      Q('ir-08', 'A customer asks you on social media whether there has been a breach. You should:', ['Confirm or deny it, whichever you think is true', 'Not comment, and tell the right person straight away', 'Ignore it completely', 'Post a general reassurance'], 1, 'What is said, and by whom, is decided deliberately by people who have the whole picture.'),
      Q('ir-09', 'After an incident, the organisation looks at what to learn. What does this usually mean?', ['Finding someone to blame', 'Seeing which control or habit needs strengthening', 'Closing the matter quickly', 'Nothing is done'], 1, 'The aim is to prevent a repeat, and that depends on people continuing to report.'),
      Q('ir-10', 'You remember a detail a day after you reported. What should you do?', ['Keep it to yourself', 'Tell the contact', 'Wait to be asked', 'Add it to a group chat'], 1, 'Updates are welcome and can change how the response goes.')
    ],
    quizDraw: 5,
    passMark: 4,
    essentials: { duration: 5, quizDraw: 3, passMark: 2, intro: 'What to report, what to do first and how to keep the evidence, in five minutes.' },
    talk: {
      minutes: 15,
      opener: 'Ask the group: if you saw something strange on your screen right now, who would you tell, and how? Check everyone gives the same answer.',
      segments: [
        { minutes: 3, heading: 'What to report', say: ['If you wonder, report it.', 'Include near-misses and physical problems.'], ask: 'Has anyone seen something and not reported it? What stopped them?' },
        { minutes: 4, heading: 'The first minutes', say: ['Tell the contact first.', 'Disconnect, do not switch off, do not clean up.'], ask: 'Where is the reporting contact saved on your phone?' },
        { minutes: 3, heading: 'Evidence', say: ['Keep the original.', 'Write it down while it is fresh.'], ask: 'What would you want to have kept if it were your incident?' },
        { minutes: 3, heading: 'After', say: ['Say if personal information is involved.', 'Do not discuss it publicly.'], ask: 'What would make it easier to report?' }
      ],
      close: 'Confirm the reporting contact and number with the group, and ask each person to sign the attendance sheet.'
    }
  }
  ,
  /* ==========================================================
     8. IT ADMINISTRATORS — A.8.2, A.5.18, A.8.15, Clause 7.2.
     ========================================================== */
  {
    id: 'it-administrators',
    title: 'IT Administrators and Privileged Access',
    version: '1.0',
    audience: 'Anyone with administrator rights, including managed service provider staff working in our systems',
    duration: 15,
    frameworks: ['iso27001', 'soc2', 'essential8', 'nistcsf', 'is18', 'dispirap'],
    controls: ['A.8.2', 'A.5.18', 'A.8.15', 'A.8.32'],
    clauses: 'ISO 27001 Clause 7.2 (competence)',
    purpose: 'An administrator account can do almost anything, so it is what an attacker most wants. This course covers how to hold privileged access safely, how access is granted and removed, why logs matter, and how to keep your own skills and habits at the level the role needs.',
    modules: [
      M('Holding privileged access safely',
        'Administrator accounts are the keys to everything. Protecting them is the single most useful thing an administrator does.',
        [
          'Use a separate account for administration. Your everyday account for email and browsing should never hold administrator rights.',
          'Use the strongest sign-in available on administrator accounts: phishing-resistant methods such as passkeys or security keys where possible.',
          'Take only the rights you need, for as long as you need them. Where the tools allow it, elevate for the task and let the rights expire.',
          'Keep a small number of emergency "break-glass" accounts, protect them carefully, and make sure any use of them raises an alert and is explained afterwards.',
          'Never share an administrator account or credential, and never save one in a document, a chat or a ticket.'
        ],
        { kind: 'avoid', text: 'Never read email or browse the web from an account with administrator rights. That is how a single click becomes a full compromise.' },
        'key',
        ['Use a separate administrator account.', 'Strongest sign-in, rights only when needed.', 'Break-glass accounts are protected and any use is explained.'],
        [],
        sc('You are logged in as an administrator and a message arrives with a link to "review a policy change".',
          ['Click it: it looks like part of your job', false, 'An administrator session is the most valuable thing an attacker can reach.'],
          ['Open it from a normal account, or check it another way, and report it if it looks wrong', true, 'Keep the risky activities away from the privileged account.'],
          ['Click it then sign out', false, 'The harm can happen with one click, before you sign out.'])),
      M('Granting, reviewing and removing access',
        'Access builds up quietly. Every extra account, role and permission is another way in, and most are forgotten.',
        [
          'Grant access only on approval, in line with the role. Record who approved it and why.',
          'Review access at the interval the organisation has set, and take it seriously. Removing something that is not needed is a good outcome.',
          'Remove access promptly when someone leaves or moves. Check licences, roles, group membership and any connected apps.',
          'Look after the accounts that are not people: service accounts, app registrations and automation. Each needs an owner and a reason, and its secrets need to expire and be replaced.',
          'Be careful with consent. Granting an application wide permissions on behalf of everyone can hand it more reach than any one administrator should have.'
        ],
        null,
        'door',
        ['Grant on approval, record why.', 'Review at the set interval, and remove what is not needed.', 'Service accounts and app permissions need an owner too.'],
        [],
        sc('During a review, you find an old service account with administrator rights and nobody knows what uses it.',
          ['Leave it: it might break something', false, 'An unowned, privileged account is the exact thing an attacker hopes for.'],
          ['Find out what uses it, and reduce or disable it in a controlled way, recording what you did', true, 'It reduces the risk and keeps the change safe and evidenced.'],
          ['Delete it immediately', false, 'It may be needed by something, and an unplanned deletion could cause an outage.'])),
      M('Logging and evidence',
        'Logs are how anyone, including an auditor and you, can show what happened. They are only useful if they exist, are kept, and cannot be altered by the people they record.',
        [
          'Make sure logging is turned on for sign-ins, administrator actions and changes to important systems. Check it is still on after changes.',
          'Keep logs for the period the organisation has set, and protect them. People with administrator rights should not be able to quietly delete their own trail.',
          'Know where the alerts go, and who is looking at them. An alert nobody reads does not help.',
          'Remember that everything you do as an administrator is logged. That protects you as well: it shows what you did and did not do.',
          'If you spot something odd in the logs, report it. Do not investigate alone or clear anything.'
        ],
        { kind: 'note', text: 'If it is not logged, you cannot show it happened. If the log can be edited, you cannot show it was not edited.' },
        'eye',
        ['Logging on, kept for the set period and protected.', 'Know who reads the alerts.', 'Your actions are logged, which protects you too.'],
        [],
        sc('You turn off a noisy log source to cut the amount of alerts.',
          ['Fine: it was noise', false, 'You may have switched off the evidence an auditor or responder would need.'],
          ['Tune the alert instead, keep the log, and record the change', true, 'You get fewer alerts and keep the evidence.'],
          ['Turn it off and tell nobody', false, 'An unlogged change to logging is itself a finding.'])),
      M('Changes, mistakes and keeping your skills current',
        'Administrators make the most consequential mistakes, and are the people best placed to catch them early.',
        [
          'Follow the change process. Test where you can, have a way back, and record what you changed and why. Changes made in a hurry are the ones that cause outages and gaps.',
          'Take a backup, or confirm one exists, before a risky change.',
          'If you make a mistake, say so quickly. An administrator mistake reported in minutes is usually easy to contain.',
          'Be careful with outside help. Give a supplier or contractor the least access that does the job, for a limited time, and watch what they do.',
          'Keep your skills current and keep a record of your learning. The organisation must be able to show that the people running its systems are competent for the role.'
        ],
        { kind: 'do', text: 'Add the training you do this year to your own record. It is evidence of competence for you and for the organisation.' },
        'laptop',
        ['Follow the change process and have a way back.', 'Report your own mistakes in minutes.', 'Give outside help the least access for the shortest time.'],
        ['Here, report a mistake or concern to {{reportTo}}.'],
        sc('A supplier asks for permanent administrator access "to make support quicker".',
          ['Agree: it is easier', false, 'Permanent broad access to a supplier\'s staff is a standing risk.'],
          ['Offer access limited to the task and a time limit, and review what they did', true, 'It does the job with the least exposure.'],
          ['Share your own administrator login with them', false, 'Shared credentials mean nobody can show who did what.']))
    ],
    quiz: [
      Q('ia-01', 'Why use a separate account for administration?', ['It looks tidier', 'Your everyday account is exposed to email and browsing, so it should hold no special rights', 'It is cheaper', 'It is faster'], 1, 'Email and web use are how accounts get compromised.'),
      Q('ia-02', 'Which sign-in method is best for administrator accounts?', ['A long password', 'A phishing-resistant method such as a passkey or security key', 'A text message code', 'A shared password'], 1, 'It cannot be typed into a fake page.'),
      Q('ia-03', 'What should happen when a break-glass account is used?', ['Nothing', 'It raises an alert and the use is explained afterwards', 'It is deleted', 'It is shared with the team'], 1, 'These accounts are powerful and rarely used, so any use should stand out.'),
      Q('ia-04', 'During an access review you find rights nobody needs. What is the right result?', ['Leave them, in case', 'Remove them and record it', 'Add more', 'Ignore it'], 1, 'Removing unneeded access is the point of the review.'),
      Q('ia-05', 'Who should own a service account?', ['Nobody, it is automatic', 'A named person or team who knows why it exists', 'The supplier', 'The most recent administrator'], 1, 'Unowned accounts are not reviewed and often not noticed.'),
      Q('ia-06', 'Why should administrators not be able to quietly delete logs?', ['They are not trusted', 'So the record of what happened cannot be altered by the people it records', 'It saves disk space', 'Logs are not important'], 1, 'The value of a log depends on its not being editable.'),
      Q('ia-07', 'An alert source is very noisy. What is the best action?', ['Turn it off', 'Tune the alert and keep the log', 'Ignore the alerts', 'Delete old logs'], 1, 'Keep the evidence and reduce the noise.'),
      Q('ia-08', 'You make a mistake in a live change. What helps most?', ['Fix it quietly', 'Say so quickly, and say what you changed', 'Wait for someone to notice', 'Blame the tool'], 1, 'A mistake reported in minutes is usually easy to contain.'),
      Q('ia-09', 'A supplier needs access to fix a fault. What should you give?', ['Permanent administrator access', 'The least access that does the job, for a limited time', 'Your own login', 'Nothing, and let them guess'], 1, 'Limit the access and the time, and watch what they do.'),
      Q('ia-10', 'Why keep a record of your own training as an administrator?', ['It is not needed', 'The organisation must be able to show the people running its systems are competent', 'It is only for HR', 'It is a prize'], 1, 'Competence needs evidence, and training is part of it.')
    ],
    quizDraw: 5,
    passMark: 4,
    essentials: { duration: 5, quizDraw: 3, passMark: 2, intro: 'Privileged access in five minutes: a separate account, access that is reviewed and removed, logs that stay on, and changes that can be undone.' },
    talk: {
      minutes: 15,
      opener: 'Ask the group: who here has administrator rights, and which of those rights did you use last month? The gap is where rights can be removed.',
      segments: [
        { minutes: 4, heading: 'Holding access safely', say: ['A separate administrator account.', 'Rights only for as long as you need them.'], ask: 'Does anyone read email from an administrator account?' },
        { minutes: 4, heading: 'Reviewing access', say: ['Grant on approval, review at the set interval.', 'Service accounts need an owner.'], ask: 'Which account do we not know the owner of?' },
        { minutes: 3, heading: 'Logs', say: ['On, kept and protected.', 'Your actions are logged, which protects you.'], ask: 'Who reads the alerts?' },
        { minutes: 2, heading: 'Changes and outside help', say: ['Test, have a way back, record it.', 'Least access, shortest time.'], ask: 'Which supplier has more access than they need?' }
      ],
      close: 'Agree who will remove one unneeded right this week, and ask each person to sign the attendance sheet.'
    }
  }
  ,
  /* ==========================================================
     9. ADOPTING AND OVERSEEING AI SYSTEMS — ISO 42001 only.
        A separate course so Using AI Safely (version 1.0) and
        its completion records stay exactly as they are.
     ========================================================== */
  {
    id: 'ai-governance-owners',
    title: 'Adopting and Overseeing AI Systems',
    version: '1.0',
    audience: 'Anyone who chooses, approves, builds or owns an AI system, and the people who oversee its results',
    duration: 15,
    frameworks: ['iso42001'],
    controls: ['AI.5.2', 'AI.4.2', 'AI.6.2.6', 'AI.9.2', 'AI.3.3', 'AI.8.4'],
    clauses: 'ISO 42001 Clause 7.2 (competence) and 7.3 (awareness)',
    purpose: 'Using AI Safely is for everyone. This course is for the people who decide which AI systems the organisation uses and who answer for them. It covers recording a system, assessing its effect on people, choosing suppliers and data, running it with real oversight, and handling concerns and incidents.',
    modules: [
      M('Record it and assess who it affects',
        'You cannot govern a system nobody knows about. And you cannot judge its risk without asking who is affected when it is wrong.',
        [
          'Every AI system the organisation uses or builds goes on the register: what it is, what it is for, who owns it, what data it uses and who it affects. This includes AI features inside tools you already use.',
          'Before it goes live, assess its effect on people, inside and outside the organisation. Ask what happens to a real person when it is wrong, whether they would know, and whether they could challenge it.',
          'The level of care follows the consequence. A tool that tidies meeting notes needs little. A system that influences who gets a service, a job or a payment needs a lot.',
          'Write down what you decided and why, and who approved it. If someone asks later, the record is the answer.',
          'Name one owner for each system. Shared ownership means nobody is accountable.'
        ],
        { kind: 'note', text: 'The record is not paperwork for its own sake. It is how the organisation knows what it is answerable for.' },
        'ai',
        ['Everything goes on the register, including AI built into other tools.', 'Assess who is affected, and whether they could challenge the result.', 'One named owner per system.'],
        ['Here, the approved AI tools are: {{aiTools}}.'],
        sc('A supplier has added an AI summary feature to a system we already use. It switches on by default next week.',
          ['Nothing to do: it is the same system', false, 'It is a new AI use, handling our data in a new way, and it needs recording and a decision.'],
          ['Add it to the register, check what it does with our data, and decide before it goes live', true, 'New AI features in old tools still need governing.'],
          ['Let it run for a month and see', false, 'Data is already going through it by then.'])),
      M('Suppliers, data and what goes in',
        'An AI system is only as good, and as safe, as the model behind it and the data in front of it.',
        [
          'Ask the supplier what happens to our data: whether it is used to train their models, where it is processed, who can see it and how long it is kept. Get the answer in writing.',
          'Find out what the system was trained on and tested on, and what it is known to do badly. A supplier who cannot say is a risk in itself.',
          'Check the data you feed in. Poor, out-of-date or unrepresentative data produces poor results, and the people affected pay for it.',
          'Know where the data came from and that you may use it for this purpose. Personal information needs the privacy contact involved from the start.',
          'Be clear on who is responsible for what: the supplier for the model, and you for how you use it and what you decide as a result.'
        ],
        null,
        'upload',
        ['Get in writing what happens to our data, including training.', 'Ask what it was tested on and where it fails.', 'The supplier is responsible for the model, we are for how we use it.'],
        [],
        sc('A vendor says their model is "highly accurate" but cannot say how it performs on the kinds of people we serve.',
          ['Accept it: highly accurate is good enough', false, 'Accuracy averaged across everyone hides poor results for particular groups.'],
          ['Ask for results for groups like ours, and test it ourselves before relying on it', true, 'That shows whether it works for the people who will actually be affected.'],
          ['Buy it and fix problems as they appear', false, 'Problems appear as harm to real people before you notice them.'])),
      M('Running it: purpose, oversight and monitoring',
        'Putting a system in place is the start. Most of the risk comes from how it is used and how it changes.',
        [
          'Define its intended use and its limits, and tell the people who use it. Using a system for something it was not built for is where many failures begin.',
          'Make oversight real. A person who reviews an AI decision must be able to understand it, challenge it and overrule it, and must have the time to do so.',
          'Monitor results. Watch accuracy, complaints and strange outcomes, and look for drift as data and circumstances change.',
          'Keep records of what the system did, so a decision can be explained and a fault traced. Keep them for the period the organisation has set.',
          'Review the system when anything important changes: a new version, new data, a new use, or a new group of people affected.'
        ],
        { kind: 'avoid', text: 'Do not count a person clicking "approve" on every output as oversight. If they could not defend the decision themselves, it is not oversight.' },
        'eye',
        ['Define the intended use and limits, and tell users.', 'Oversight means a person who can understand, challenge and overrule.', 'Monitor, keep records, and review when things change.'],
        [],
        sc('A reviewer is expected to check 300 AI recommendations an hour. They approve nearly all of them.',
          ['Fine: the AI is mostly right', false, 'At that pace the review is nominal. The control is on paper only.'],
          ['Reduce the volume or change the process so a real review is possible', true, 'Oversight only counts if the person has the time and information to do it properly.'],
          ['Add a second approver who also clicks approve', false, 'Two nominal reviews do not make one real one.'])),
      M('Concerns, incidents and telling people',
        'Things will go wrong with AI systems. How quickly they come to light, and how openly they are handled, decides how much harm they do.',
        [
          'Make it easy for anyone to raise a concern about an AI system: staff, customers and the people affected. Tell them how.',
          'Treat an AI failure like any other incident: report it straight away, contain it, work out what happened, and keep the evidence.',
          'Decide who needs to be told when it goes wrong: affected people, customers, regulators and the board. Do not leave that to be worked out in the middle of the problem.',
          'Be open with people when they are dealing with an AI system or when it contributes to a decision about them. They should be able to find out and ask for a person to look again.',
          'Look at patterns. A series of small complaints about the same behaviour is a defect, not a coincidence.'
        ],
        { kind: 'do', text: 'Make sure the people who use your AI system know exactly who to tell if it seems wrong, and that they will be thanked for it.' },
        'siren',
        ['Make raising concerns easy and tell people how.', 'Handle AI failures as incidents, and decide in advance who must be told.', 'Be open when AI contributes to a decision about someone.'],
        [],
        sc('Three customers complain that an AI assistant gives wrong answers about their entitlements.',
          ['Treat each one as a one-off and correct the answers', false, 'Three complaints about the same thing is a pattern. Fixing answers one by one leaves the fault.'],
          ['Raise it as an incident, look at the pattern, and decide who needs to be told', true, 'It is a possible system fault with real people affected.'],
          ['Wait for more complaints before deciding', false, 'More people are affected in the meantime.']))
    ],
    quiz: [
      Q('ag-01', 'A supplier adds an AI feature to a tool we already use. What should happen?', ['Nothing', 'It is added to the register and assessed before use', 'Staff are told to avoid it', 'It is ignored until a problem arises'], 1, 'New AI uses need governing even inside familiar tools.'),
      Q('ag-02', 'What is the key question when assessing an AI system\'s effect?', ['How clever is it?', 'What happens to a real person if it is wrong?', 'How much did it cost?', 'Who built it?'], 1, 'Risk follows the consequence for people, not the sophistication of the system.'),
      Q('ag-03', 'Why name one owner for each AI system?', ['It is a formality', 'Shared ownership means nobody is accountable', 'To simplify the register', 'It is required for every IT system'], 1, 'Someone has to answer for how it is used and what it does.'),
      Q('ag-04', 'What should you ask a supplier about our data?', ['Nothing, it is their system', 'Whether it is used to train their models, where it is processed and how long it is kept', 'Only about the price', 'Whether it is encrypted in transit only'], 1, 'These answers decide what happens to information once it is submitted.'),
      Q('ag-05', 'A vendor says their model is "highly accurate". What follow-up matters most?', ['How the results look for people like those we serve', 'The colour of their logo', 'How many staff they have', 'Nothing more'], 0, 'A high average can hide poor results for particular groups.'),
      Q('ag-06', 'Which of these is real oversight of an AI decision?', ['A person clicking approve on every item', 'A reviewer who understands the result, can challenge it and has time to', 'A second automated check', 'A log that nobody reads'], 1, 'Oversight depends on understanding, ability to challenge and time.'),
      Q('ag-07', 'Why monitor an AI system after launch?', ['It is not necessary once it is tested', 'Results can drift as data and circumstances change', 'To satisfy the supplier', 'To reduce its cost'], 1, 'A system that was good at launch can be poor later.'),
      Q('ag-08', 'Several users complain about the same strange AI behaviour. What is this?', ['A coincidence', 'A pattern that may be a defect, to be raised as an incident', 'A training problem', 'Nothing to do with the system'], 1, 'Patterns are how defects show themselves.'),
      Q('ag-09', 'Who should know when AI contributes to a decision about them?', ['Nobody', 'The affected person, who should be able to ask for a person to look again', 'Only regulators', 'Only the supplier'], 1, 'Openness and a route to human review are what governance is meant to protect.'),
      Q('ag-10', 'Who is responsible for how an AI system is used and what is decided as a result?', ['The supplier', 'The organisation using it', 'The AI itself', 'Nobody'], 1, 'Accountability cannot be passed to a supplier or a system.')
    ],
    quizDraw: 5,
    passMark: 4,
    essentials: { duration: 5, quizDraw: 3, passMark: 2, intro: 'Adopting and overseeing AI in five minutes: record it, assess who is affected, keep real oversight and handle concerns openly.' },
    talk: {
      minutes: 15,
      opener: 'Ask the group: which AI systems do we use or build? Include features inside other tools. Compare the list with the register.',
      segments: [
        { minutes: 4, heading: 'Record and assess', say: ['Everything goes on the register.', 'Ask what happens to a person if it is wrong.'], ask: 'Which system on our list is not on the register?' },
        { minutes: 4, heading: 'Suppliers and data', say: ['Get in writing what happens to our data.', 'Ask where it fails.'], ask: 'Do we know whether any supplier trains on our data?' },
        { minutes: 3, heading: 'Real oversight', say: ['A reviewer must understand, challenge and have time.', 'Monitor and keep records.'], ask: 'Where do we review AI results, and could the reviewer overrule them?' },
        { minutes: 2, heading: 'Concerns', say: ['Make raising concerns easy.', 'Patterns are defects.'], ask: 'Who would a user tell if the system seemed wrong?' }
      ],
      close: 'Give the list of systems to the ISMS owner so the AI register can be checked, and ask each person to sign the attendance sheet.'
    }
  }
  ,
  /* ==========================================================
     10. PRIVACY: NEW PROJECTS, REQUESTS AND BREACHES — ISO 27701
         and the Privacy Act. Extends Privacy & Personal
         Information (left unchanged, so completions stand).
         Module 4 is Australian law and flagged so it can be
         swapped for another jurisdiction.
     ========================================================== */
  {
    id: 'privacy-requests-projects',
    title: 'Privacy: New Projects, Requests and Breaches',
    version: '1.0',
    audience: 'Privacy contacts, team leaders, project owners and anyone who answers questions about personal information',
    duration: 15,
    frameworks: ['iso27701', 'privacyact'],
    controls: ['A.1.2.6', 'A.1.3.7', 'A.1.3.10', 'A.1.3.11', 'A.1.4.2', 'APP12.4', 'NDB.26WH'],
    clauses: 'ISO 27701 Clause 7.3 (awareness)',
    purpose: 'Privacy & Personal Information is for everyone. This course is for the people who start things, answer people and handle it when something goes wrong. It covers building privacy in from the start, requests from individuals, decisions made by software, and breaches, including the Australian rules.',
    modules: [
      M('Start with privacy, not end with it',
        'Fixing privacy after launch is slow and expensive. Asking three questions at the start costs almost nothing.',
        [
          'Before you start something that uses personal information, ask what you are collecting, why, and whether you could do it with less.',
          'For anything new, large or sensitive, do a short privacy impact assessment. It asks who is affected, what could go wrong for them, and what you will do about it.',
          'Collect only what you need and keep it only as long as you need it. Information you never collected cannot be breached.',
          'Tell people at the time of collection what you are doing with their information. A surprise is a sign you got it wrong.',
          'Involve the privacy contact before launch, not after.'
        ],
        { kind: 'do', text: 'Before your next project begins, write down in one sentence why each piece of personal information is needed. If you cannot, do not collect it.' },
        'filter',
        ['Ask what, why, and whether you could do it with less.', 'A short impact assessment for anything new, large or sensitive.', 'Involve the privacy contact before launch.'],
        ['Here, bring new projects to {{privacyTo}} before they start.'],
        sc('A project plans to collect date of birth and home address "in case it is useful later".',
          ['Collect it: more data is better', false, 'Extra data is extra risk, and you cannot use it for a purpose people were not told about.'],
          ['Collect only what the project needs now, and record the reason for each item', true, 'Less data, lower risk, and a clear answer if anyone asks.'],
          ['Collect it and decide later', false, 'You have now taken on the risk with no purpose.'])),
      M('Requests from individuals',
        'People can ask to see what you hold about them, to have it corrected, and in some cases deleted or limited. A request does not have to be formal to count.',
        [
          'A request may arrive by phone, chat, email or in person, and it does not need to use any particular words. "What do you have on me?" is a request.',
          'Pass it to the privacy contact the same day. Deadlines start when it arrives, not when it reaches the right person.',
          'Check who is asking. Giving information to the wrong person is itself a breach, so confirm identity before sharing anything.',
          'Do not promise an outcome. Some requests can be refused for good reasons, but that decision, and the explanation, belong to the privacy contact.',
          'Keep a record of the request, what was decided and when you answered. It is your evidence that you handled it properly.'
        ],
        { kind: 'avoid', text: 'Never answer an access request from what is on your screen. You may miss information held elsewhere, or show something you should not.' },
        'person',
        ['A request counts however it arrives.', 'Pass it to the privacy contact the same day.', 'Confirm identity first, and keep a record.'],
        [],
        sc('Someone emails asking you to delete everything you hold about them and says they are the customer. Their email address does not match your records.',
          ['Delete it straight away', false, 'You have not confirmed who they are, and deletion cannot be undone.'],
          ['Pass it to the privacy contact today so identity can be checked and the request handled', true, 'Valid requests are answered, but the right person decides and confirms identity first.'],
          ['Ignore it: you cannot be sure', false, 'It is a possible request. Ignoring it starts the clock against you.'])),
      M('Decisions made by software',
        'Software and AI increasingly make or shape decisions about people: who gets contacted, approved, flagged or refused.',
        [
          'If a program makes, or does most of the work of making, a decision that significantly affects someone, people have a right to be told in plain words that this happens.',
          'Check that a person can review the outcome and change it. A decision that nobody can explain or reverse is a risk to the individual and to us.',
          'Test for unfair patterns before you rely on a system, and keep looking after you have started.',
          'When you buy a tool that scores, ranks or filters people, ask the supplier how it works. "The system decided" is not an explanation.',
          'Bring it to the privacy contact. The privacy notice may need to say so.'
        ],
        null,
        'scales',
        ['Tell people in plain words when software makes or shapes a decision about them.', 'A person must be able to review and change it.', 'Test, and keep looking for unfair patterns.'],
        [],
        sc('A new tool will automatically reject job applications that do not meet a score.',
          ['Switch it on: it saves time', false, 'It makes a significant decision about people with no explanation or review.'],
          ['Check how it scores, make sure a person can review rejections, and raise it with the privacy contact', true, 'People are affected, so explanation, review and transparency need to be in place first.'],
          ['Use it but do not tell applicants', false, 'People have the right to know when software makes a decision about them.'])),
      M('Australian law: reasonable time, breaches and automated decisions',
        'This module covers rules that apply under the Privacy Act 1988. If your organisation operates somewhere else, this is the module to replace.',
        [
          'Under the Australian Privacy Principles, requests to see or correct personal information must be answered within a reasonable period. A response within 30 days is commonly treated as reasonable, so pass requests on at once. If a request is refused, the person is entitled to written reasons.',
          'A data breach is notifiable if it is likely to cause serious harm to a person and the harm cannot be prevented. When there are reasonable grounds to suspect one, the organisation must assess it quickly, and in any case within 30 days.',
          'If it is an eligible data breach, the Office of the Australian Information Commissioner and the affected people must be told as soon as practicable. That decision belongs to the people leading the response, not to the person who found it.',
          'The 30 days is the outer limit for assessing, not a target. Report on suspicion, because the time starts when someone has reasonable grounds to suspect.',
          'From 10 December 2026, an organisation\'s privacy policy must also explain when substantially automated decisions are made that significantly affect people\'s rights or interests. If you use or plan such a system, tell the privacy contact.'
        ],
        { kind: 'note', text: 'This is a general summary, not legal advice. Where a matter may be notifiable, the privacy contact will take advice.' },
        'globe',
        ['Requests are answered within a reasonable period, commonly treated as 30 days.', 'A suspected eligible breach is assessed quickly, within 30 days at most.', 'From 10 December 2026, the privacy policy must explain significant automated decisions.'],
        ['Here, report a suspected breach to {{privacyTo}}.'],
        sc('You notice that a spreadsheet of customer details was shared with the wrong external group three weeks ago and nobody has said anything.',
          ['It has been three weeks, so it is too late to matter', false, 'Time spent unaware does not remove the duty to assess, and further delay makes it worse.'],
          ['Report it now so it can be assessed, and keep the evidence', true, 'Reporting on suspicion is exactly what the time limit relies on.'],
          ['Ask the group to delete it and treat it as closed', false, 'Deletion on request does not replace an assessment of the harm.']),
        'AU')
    ],
    quiz: [
      Q('pr-01', 'When should a privacy impact assessment be considered?', ['After launch', 'For anything new, large or sensitive, before it starts', 'Never', 'Only after a complaint'], 1, 'It is cheap at the start and expensive at the end.'),
      Q('pr-02', 'Why record the reason for each piece of personal information you collect?', ['It is only for auditors', 'It stops you collecting what you do not need and answers any later question', 'It makes forms longer', 'It is not necessary'], 1, 'If there is no reason, it should not be collected.'),
      Q('pr-03', 'A customer in chat says "What do you hold on me?". What is that?', ['A casual question', 'A valid request that goes to the privacy contact the same day', 'A complaint', 'A sales lead'], 1, 'It does not need formal words to count.'),
      Q('pr-04', 'Why confirm identity before answering a request?', ['It is polite', 'Giving information to the wrong person is itself a breach', 'It slows things down', 'It is only for managers'], 1, 'The risk of disclosing to an impostor is real.'),
      Q('pr-05', 'Who decides whether to refuse a request?', ['The first person to see it', 'The privacy contact', 'The customer', 'The supplier'], 1, 'Refusals need a proper basis and written reasons.'),
      Q('pr-06', 'A tool automatically ranks job applicants. What is needed before use?', ['Nothing', 'Explanation, human review of outcomes, and a check of how it scores', 'A bigger server', 'A new logo'], 1, 'Significant decisions about people need to be understandable and reviewable.'),
      Q('pr-07', 'Under Australian law, when should you report a suspected data breach?', ['Once you are certain', 'On suspicion', 'After 30 days', 'Only when someone complains'], 1, 'The time to assess starts when there are reasonable grounds to suspect.'),
      Q('pr-08', 'What is the 30-day period for a suspected eligible data breach?', ['A target for finishing', 'The outer limit for completing the assessment', 'The time to notify the individual', 'The time to delete the information'], 1, 'The assessment should be as quick as possible and no later than that.'),
      Q('pr-09', 'Who decides whether the OAIC and affected people must be notified?', ['Whoever found the breach', 'The people leading the response, with advice where needed', 'The supplier', 'Nobody'], 1, 'It needs the whole picture and often legal advice.'),
      Q('pr-10', 'A supplier tells us a system used to filter customers makes automated decisions. What should you do?', ['Nothing', 'Tell the privacy contact, because the privacy policy may need to say so', 'Ask the supplier to stop', 'Wait for an audit'], 1, 'From 10 December 2026 the privacy policy must explain significant automated decisions.')
    ],
    quizDraw: 5,
    passMark: 4,
    essentials: { duration: 5, quizDraw: 3, passMark: 2, intro: 'Privacy for new projects, requests and breaches in five minutes, with the Australian rules.' },
    talk: {
      minutes: 15,
      opener: 'Ask the group: what is the next thing we plan to build or buy that uses personal information? Does the privacy contact know?',
      segments: [
        { minutes: 3, heading: 'Start with privacy', say: ['What, why, and could we do it with less?', 'Involve the privacy contact early.'], ask: 'Which upcoming project needs an impact assessment?' },
        { minutes: 4, heading: 'Requests', say: ['Any request counts.', 'Pass it on the same day and confirm identity.'], ask: 'How would a request reach this team?' },
        { minutes: 3, heading: 'Decisions by software', say: ['Tell people when software shapes a decision about them.', 'A person must be able to review it.'], ask: 'Does any tool we use score or filter people?' },
        { minutes: 3, heading: 'Breaches (Australia)', say: ['Report on suspicion.', 'Assessment is quick, 30 days at most.'], ask: 'Who do we report to, and how quickly?' }
      ],
      close: 'Confirm the privacy contact with the group, and ask each person to sign the attendance sheet.'
    }
  }
  );
})();

/* Monthly refreshers: three minutes, one habit, one question. A fixed
   rotation (CheckpointLib.refresherForMonth) covers every topic once a
   year; each month also carries the client's own recent signal
   (CheckpointLib.refresherSignal). Completing one is recorded like a
   course, so a year of refreshers is year-round awareness evidence for
   ISO 27001 A.6.3. */
window.TRAINING_REFRESHERS = [
  { id: 'ref-mfa-fatigue', title: 'The prompt you did not start', art: 'phone', points: ['A sign-in approval you did not trigger means someone has your password.', 'Deny it every time, then report it.', 'Number matching and passkeys make this attack much harder.'], action: 'Check your authenticator app uses number matching. If you are not sure, ask.', check: { q: 'Three sign-in prompts arrive that you did not start. You:', options: ['Approve one so they stop', 'Deny them and report it', 'Ignore them'], answer: 1, why: 'The prompts mean your password is known. Denying and reporting is the only response that helps.' } },
  { id: 'ref-invoice-fraud', title: 'New bank details? Stop and check', art: 'money', points: ['Scammers change bank details on real invoices, often from a real supplier mailbox.', 'Verify any change on a number you already hold.', 'Urgency and secrecy are part of the scam.'], action: 'If you handle payments, find where your verified supplier phone numbers are kept.', check: { q: 'A supplier emails new bank details. You confirm by:', options: ['Replying to the email', 'Calling a number you already hold for them', 'Checking the email signature'], answer: 1, why: 'Only a channel you already had proves anything. A reply reaches the attacker.' } },
  { id: 'ref-qr', title: 'QR codes are links too', art: 'qr', points: ['A QR code can send you to any website.', 'On a phone the address is harder to check and work protection may not apply.', 'Be wary of codes in emails, PDFs and stickers in public places.'], action: 'Before signing in after scanning a code, look at the full web address.', check: { q: 'A QR code in an email asks you to sign in to keep your mailbox. You:', options: ['Scan it on your phone', 'Report the email', 'Forward it to a colleague to check'], answer: 1, why: 'A sign-in request delivered by QR code is a known phishing trick. Report it.' } },
  { id: 'ref-ai-data', title: 'What goes into an AI tool', art: 'ai', points: ['Use the approved AI tools only.', 'No personal, confidential or password data in anything unapproved.', 'Uploading a document sends everything in it, comments included.'], action: 'Check the AI tools you used this month are on the approved list.', check: { q: 'You want a free AI site to tidy a customer list. You:', options: ['Paste it in, then delete it', 'Use an approved tool or another way', 'Remove the names first and paste it'], answer: 1, why: 'Pasting into an unapproved tool is a disclosure, and it cannot be undone.' } },
  { id: 'ref-sharing', title: 'Share with people, not with links', art: 'share', points: ['"Anyone with the link" can be forwarded endlessly.', 'Share with named people by default.', 'Set an expiry when you do need a wider link.'], action: 'Open one folder you shared recently and check who can see it.', check: { q: 'The safest default when sharing a SharePoint file is:', options: ['Anyone with the link', 'Specific people', 'Everyone in the organisation'], answer: 1, why: 'Named sharing keeps control of who can open it.' } },
  { id: 'ref-lost-device', title: 'Lost a device? Say so now', art: 'laptop', points: ['Report a lost laptop or phone straight away, even if it may turn up.', 'Remote wipe works best before anyone has had time with it.', 'Encryption plus a quick report usually means no breach at all.'], action: 'Save the reporting contact in your phone today.', check: { q: 'You cannot find your work phone after a taxi ride. You:', options: ['Wait a day in case it turns up', 'Report it now', 'Only report it if it had customer data'], answer: 1, why: 'A fast report lets it be wiped before anyone can use it.' } },
  { id: 'ref-passwords', title: 'One password, one service', art: 'key', points: ['Reused passwords turn other sites\' breaches into ours.', 'Use the password manager for long, unique passwords.', 'Passkeys cannot be phished the same way.'], action: 'If your work password is used anywhere else, change it today.', check: { q: 'Why is reusing a password risky?', options: ['It expires sooner', 'A breach elsewhere exposes your work account', 'It is not risky'], answer: 1, why: 'Leaked passwords are tried against work accounts automatically.' } },
  { id: 'ref-callback', title: 'The invoice with only a phone number', art: 'phone', points: ['Some scams have no link, just a number to call about a "renewal".', 'The person who answers talks you into installing remote-access software.', 'Look up the company yourself instead of using the number given.'], action: 'Never install remote-access software because a caller asked.', check: { q: 'An unexpected renewal invoice gives a number to call to cancel. You:', options: ['Call it to cancel', 'Report it and check with the real company', 'Pay it to be safe'], answer: 1, why: 'The number goes to the scammer. Look the company up yourself.' } },
  { id: 'ref-privacy-requests', title: 'Spotting a privacy request', art: 'person', points: ['"What do you hold about me?" is a formal request, however casually it is asked.', 'Requests to correct or delete data count too.', 'Pass them on the same day: they have deadlines.'], action: 'Note who the privacy contact is.', check: { q: 'A customer asks in chat to see all their data. You:', options: ['Answer from your screen', 'Pass it to the privacy contact today', 'Ask them to write in'], answer: 1, why: 'It is a valid request, and the deadline has started.' } },
  { id: 'ref-tailgating', title: 'Hold the door, check the badge', art: 'door', points: ['Following someone through a secure door is the oldest trick there is.', 'It is fine to ask a stranger who they are visiting.', 'Visitors sign in and are accompanied.'], action: 'Next time someone follows you in, ask politely who they are here to see.', check: { q: 'Someone you do not know follows you through a secure door. You:', options: ['Assume they work here', 'Ask who they are visiting', 'Ignore it'], answer: 1, why: 'A polite question is all it takes, and it is expected.' } },
  { id: 'ref-travel', title: 'Working away from the office', art: 'plane', points: ['Lock your screen whenever you step away.', 'Treat certificate warnings on public Wi-Fi as a reason to stop.', 'Keep devices with you, never in checked luggage.'], action: 'Set your screen to lock after a few minutes of inactivity.', check: { q: 'Public Wi-Fi shows a certificate warning. You:', options: ['Click through', 'Stop and use your phone hotspot instead', 'Try again later on the same network'], answer: 1, why: 'A certificate warning can mean someone is intercepting the connection.' } },
  { id: 'ref-near-miss', title: 'Report the near-miss too', art: 'report', points: ['Something you spotted and avoided still shows a gap.', 'Near-miss reports protect the next person who is less lucky.', 'Nobody is in trouble for reporting.'], action: 'Think of one suspicious thing you ignored this month, and report it.', check: { q: 'You spot a phishing email and delete it. Should you still report it?', options: ['No, it was deleted', 'Yes, so others can be warned', 'Only if you clicked'], answer: 1, why: 'Others may have received the same email. Your report protects them.' } }
];

/* Training videos (1.308.x): one neutral, narrated, captioned video per course,
   with no organisation's name or colours in the picture. Checkpoint puts the
   client's own logo, name and colour around it as it plays. Kept apart from the
   course objects so a course's content, and every completion record that
   depends on it, never changes when a video is added. Paths are relative to
   the Checkpoint page, so they work from /checkpoint/ and /checkpoint-next/. */
window.TRAINING_VIDEOS = {
  'security-awareness': { src: 'media/training/security-awareness.mp4', captions: 'media/training/security-awareness.en-AU.vtt', minutes: 1 },
  'privacy-awareness': { src: 'media/training/privacy-awareness.mp4', captions: 'media/training/privacy-awareness.en-AU.vtt', minutes: 2 },
  'ai-use-oversight': { src: 'media/training/ai-use-oversight.mp4', captions: 'media/training/ai-use-oversight.en-AU.vtt', minutes: 2 },
  'managers-leaders': { src: 'media/training/managers-leaders.mp4', captions: 'media/training/managers-leaders.en-AU.vtt', minutes: 1 },
  'your-part-security': { src: 'media/training/your-part-security.mp4', captions: 'media/training/your-part-security.en-AU.vtt', minutes: 1 },
  'suppliers-buying': { src: 'media/training/suppliers-buying.mp4', captions: 'media/training/suppliers-buying.en-AU.vtt', minutes: 1 },
  'incident-reporting': { src: 'media/training/incident-reporting.mp4', captions: 'media/training/incident-reporting.en-AU.vtt', minutes: 2 },
  'it-administrators': { src: 'media/training/it-administrators.mp4', captions: 'media/training/it-administrators.en-AU.vtt', minutes: 2 },
  'ai-governance-owners': { src: 'media/training/ai-governance-owners.mp4', captions: 'media/training/ai-governance-owners.en-AU.vtt', minutes: 2 },
  'privacy-requests-projects': { src: 'media/training/privacy-requests-projects.mp4', captions: 'media/training/privacy-requests-projects.en-AU.vtt', minutes: 2 }
};
