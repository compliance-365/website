/**
 * questionnaire-help.js
 * =====================
 * Logic for the free "Customer security questionnaire helper"
 * (/security-questionnaire-help/).
 *
 * A visitor ticks the kinds of question a customer has sent, says for each
 * whether they do it today (yes, partly, not yet), and gets back: what the
 * question is really asking, the evidence a good answer needs, and what to
 * fix first.
 *
 * Rules the tool keeps, and the tests pin:
 *  - It never writes an answer that claims something. The only wording it
 *    offers is the SHAPE of an honest answer for each state, with blanks the
 *    visitor fills in from what is true.
 *  - Nothing is typed in. There is no free-text box, so there is nowhere to
 *    paste a customer's confidential questionnaire.
 *  - The question topics are our own plain-English summary of what buyers
 *    commonly ask. They are not copied from any one customer's form or from
 *    a published questionnaire.
 *  - No score, no pass rate, no promise of a certificate. Counts only.
 *  - No frequencies are hard-coded ("at the interval you have set").
 */

export const GROUPS = [
  { id: 'gov', label: 'Policies and ownership' },
  { id: 'people', label: 'People' },
  { id: 'access', label: 'Access and devices' },
  { id: 'data', label: 'Customer data' },
  { id: 'ops', label: 'Systems and software' },
  { id: 'resilience', label: 'Incidents and recovery' },
  { id: 'assurance', label: 'Suppliers, privacy and independent proof' },
  { id: 'ai', label: 'Artificial intelligence' },
];

// weight: 3 = commonly holds up a deal or is a large gap to close,
// 2 = asked often, 1 = asked, but a short honest answer usually does.
export const QUESTIONS = [
  // ── Policies and ownership ─────────────────────────────
  { id: 'policy', group: 'gov', weight: 3, short: 'Security policy',
    asked: 'Do you have an information security policy approved by management?',
    means: 'They want to know security is a decision the business has made, not one person\'s habit.',
    evidence: ['The policy itself, with an approval date and who approved it', 'Proof staff can find it and have been told about it', 'A review date, at the interval you have set'],
    fix: 'Write a short policy in plain words that says what you actually do, get the owner or director to approve it, and date it.',
    dont: 'Do not attach a long policy full of promises you do not keep. Every line is something they can ask you to prove.',
    refs: 'ISO 27001 A.5.1' },
  { id: 'owner', group: 'gov', weight: 2, short: 'Named security owner',
    asked: 'Who is responsible for information security?',
    means: 'They want one named person who answers when something goes wrong.',
    evidence: ['A named role, in writing, with the time the person has for it', 'Who they report to'],
    fix: 'Name one person, write the responsibility into their role, and tell the team.',
    dont: 'Do not invent a "security team" that is really one busy person. Say who it is and who backs them up.',
    refs: 'ISO 27001 5.3, A.5.2' },
  { id: 'risk', group: 'gov', weight: 3, short: 'Risk assessment',
    asked: 'Do you assess security risks, and how often?',
    means: 'They want to see you look for what could go wrong before it does, and that you act on it.',
    evidence: ['A risk register with owners, a treatment for each risk and a date it was last reviewed', 'The method you use to rate risks'],
    fix: 'List your 10 to 20 biggest business risks (lost laptop, stolen password, supplier outage), give each an owner and a treatment, and date it.',
    dont: 'Do not say "regularly" unless you can show the last two dates. Use the interval you have actually set.',
    refs: 'ISO 27001 6.1.2, 8.2' },

  // ── People ─────────────────────────────────────────────
  { id: 'training', group: 'people', weight: 2, short: 'Staff training',
    asked: 'Do staff receive security awareness training?',
    means: 'They want to know your people will spot a scam email and handle customer data properly.',
    evidence: ['Who completed training and when (a list with dates)', 'What was covered', 'Training for new starters'],
    fix: 'Pick a short course, assign it to everyone, and keep the completion list. Repeat at the interval you set.',
    dont: 'Do not claim "all staff trained" if contractors or new starters are missing from the list.',
    refs: 'ISO 27001 A.6.3' },
  { id: 'screening', group: 'people', weight: 1, short: 'Background checks',
    asked: 'Do you check the background of people before they start?',
    means: 'They want to know people who can reach their data have been checked, in proportion to the role.',
    evidence: ['What checks you do for which roles (for example identity, references, police check where the role needs it)', 'Evidence the check happened'],
    fix: 'Decide which roles need which checks, write it down, and apply it to new starters. Get the person\'s consent where the law requires it.',
    dont: 'Do not say "all staff are police checked" unless every person is.',
    refs: 'ISO 27001 A.6.1' },
  { id: 'leavers', group: 'people', weight: 3, short: 'Leavers and access',
    asked: 'What happens to a person\'s access when they leave or change role?',
    means: 'They want to know former staff cannot still open their data.',
    evidence: ['A leaver checklist', 'Examples showing accounts were disabled on or before the last day', 'A check for accounts that should not exist'],
    fix: 'Write a one-page leaver checklist, run it for the next leaver, and check your user list for anyone who has already left.',
    dont: 'Do not say "same day" unless you can show it for your last few leavers.',
    refs: 'ISO 27001 A.6.5, A.5.18' },

  // ── Access and devices ─────────────────────────────────
  { id: 'mfa', group: 'access', weight: 3, short: 'Multi-factor sign-in',
    asked: 'Do you use multi-factor authentication?',
    means: 'A stolen password alone should not be enough to get in. This is one of the most-asked and most-checked questions.',
    evidence: ['Screenshot or report showing MFA is required for everyone, not only admins', 'The list of any exceptions and why', 'Which systems it covers (email, cloud, remote access, admin accounts)'],
    fix: 'Turn on MFA for every account, starting with administrators and email, then the systems that hold customer data. Remove or justify every exception.',
    dont: 'Do not answer "yes" if it is on for some people or some systems. Say where it is on and where it is coming.',
    refs: 'ISO 27001 A.8.5' },
  { id: 'access', group: 'access', weight: 3, short: 'Who can see customer data',
    asked: 'How do you control who can access customer data?',
    means: 'They want people to see only what their job needs, and someone to check that now and then.',
    evidence: ['Roles or groups that decide access', 'A list of who has access to the systems holding customer data', 'Evidence someone reviewed that list, and the date'],
    fix: 'List who can reach customer data today, remove what is not needed, and record the review.',
    dont: 'Do not say "least privilege" if everyone is an admin or shares an account.',
    refs: 'ISO 27001 A.5.15, A.5.18' },
  { id: 'admin', group: 'access', weight: 2, short: 'Admin accounts',
    asked: 'How do you protect administrator accounts?',
    means: 'Admin accounts can undo every other control, so buyers ask about them separately.',
    evidence: ['A list of admin accounts and who holds them', 'Separate admin accounts, not everyday ones', 'MFA on every admin account'],
    fix: 'Count your admins, cut the list to the people who need it, and give each a separate admin account.',
    dont: 'Do not say "limited" without a number you can show.',
    refs: 'ISO 27001 A.8.2' },
  { id: 'devices', group: 'access', weight: 2, short: 'Laptops and phones',
    asked: 'Are staff laptops and phones managed and encrypted?',
    means: 'A lost laptop should not become a data breach.',
    evidence: ['A device list', 'A report from your device management tool showing disk encryption, screen lock and updates', 'Rules for personal phones (BYOD), if allowed'],
    fix: 'Enrol devices in a management tool, turn on disk encryption and a screen lock, and reconcile the list to real people.',
    dont: 'Do not say "all devices are encrypted" from a policy alone. Show the report.',
    refs: 'ISO 27001 A.8.1, A.7.9' },

  // ── Customer data ──────────────────────────────────────
  { id: 'encryption', group: 'data', weight: 3, short: 'Encryption',
    asked: 'Is customer data encrypted when it is stored and when it moves?',
    means: 'If someone intercepts or steals the data, it should be unreadable.',
    evidence: ['Which systems store the data and how each is encrypted', 'TLS (HTTPS) on everything that moves data', 'Who holds the keys'],
    fix: 'Write down where customer data lives, check each place, and fix any that is not encrypted.',
    dont: 'Do not say "everything is encrypted" until you have listed where everything is.',
    refs: 'ISO 27001 A.8.24' },
  { id: 'location', group: 'data', weight: 3, short: 'Where data lives',
    asked: 'Where is customer data stored, and who else handles it?',
    means: 'They want the country and the list of companies that touch their data, including cloud and software providers.',
    evidence: ['A list of systems and providers that hold or process customer data', 'The country or region for each', 'Contracts or terms that cover data protection'],
    fix: 'Build a one-page list of every provider that touches customer data, with the region and what it does.',
    dont: 'Do not forget the quiet ones: email, backup, support desk, analytics and AI tools.',
    refs: 'ISO 27001 A.5.19 to A.5.23' },
  { id: 'retention', group: 'data', weight: 2, short: 'Keeping and deleting data',
    asked: 'How long do you keep customer data, and what happens when the contract ends?',
    means: 'They want their data returned or deleted, and proof you did it.',
    evidence: ['A retention rule by type of data', 'Your process to return or delete data at the end', 'A record of a past deletion'],
    fix: 'Write the rule (keep for as long as you need it and the law requires), set who does the deletion, and keep a record each time.',
    dont: 'Do not promise deletion of backups on a timeline your backup system cannot meet.',
    refs: 'ISO 27001 A.8.10, A.5.33' },
  { id: 'backup', group: 'data', weight: 3, short: 'Backups',
    asked: 'Do you back up customer data and test that you can restore it?',
    means: 'They want to know one failure will not lose their data, and that you have tried getting it back.',
    evidence: ['What is backed up, where, and how often (the schedule you have set)', 'A record of a restore test and its date', 'Backups kept away from the systems they protect'],
    fix: 'Confirm what is backed up, restore one item as a test, and record it. Many people find a gap here.',
    dont: 'Do not say "tested" if you have only checked the backup job ran. A restore test opens the backup and checks the data.',
    refs: 'ISO 27001 A.8.13' },

  // ── Systems and software ───────────────────────────────
  { id: 'patching', group: 'ops', weight: 2, short: 'Updates and patching',
    asked: 'How quickly do you fix known security weaknesses?',
    means: 'Attackers use old, known holes. They want to know yours get closed.',
    evidence: ['Your target time to fix serious weaknesses, as you have set it', 'A report showing current patch status', 'An example of a serious one fixed in time'],
    fix: 'Set a target for serious weaknesses, turn on automatic updates where you can, and check the report.',
    dont: 'Do not quote a fix time you have not met. If you miss it, say so and say what you do about it.',
    refs: 'ISO 27001 A.8.8' },
  { id: 'pentest', group: 'ops', weight: 2, short: 'Independent security testing',
    asked: 'Has an independent party tested your security (for example a penetration test)?',
    means: 'Mostly asked of software and online service providers. They want someone other than you to have tried to break in.',
    evidence: ['A summary letter or report, with the date and what was tested', 'Proof the serious findings were fixed and retested'],
    fix: 'If you run a product or site customers log in to, book a scoped test and fix the findings. If you do not, say no test has been done and why that is reasonable.',
    dont: 'Do not call a vulnerability scan a penetration test, and do not hand over the full report if it names weaknesses you have not fixed.',
    refs: 'ISO 27001 A.8.29' },
  { id: 'logging', group: 'ops', weight: 2, short: 'Logging and monitoring',
    asked: 'Do you log activity and watch for problems?',
    means: 'They want you to notice if something goes wrong, and to be able to work out what happened.',
    evidence: ['Which systems log sign-ins and admin actions', 'How long the logs are kept', 'Who looks at alerts and what they do'],
    fix: 'Turn on sign-in and admin logging in the systems you already pay for, choose who reads the alerts, and write it down.',
    dont: 'Do not say "24/7 monitoring" unless someone is actually watching 24/7.',
    refs: 'ISO 27001 A.8.15, A.8.16' },
  { id: 'malware', group: 'ops', weight: 1, short: 'Malware protection',
    asked: 'Do you protect devices against malware?',
    means: 'A basic check that every device has working protection.',
    evidence: ['A report showing protection is on and up to date across devices'],
    fix: 'Use the protection built into your operating system or your Microsoft 365 plan and confirm it is on everywhere.',
    dont: 'Do not claim coverage for devices you cannot see.',
    refs: 'ISO 27001 A.8.7' },
  { id: 'sdlc', group: 'ops', weight: 2, short: 'Safe software changes',
    asked: 'How do you make changes to systems or software safely?',
    means: 'For software providers: that changes are reviewed, tested, and can be undone, and customer data is not used in testing.',
    evidence: ['A change or release process, as you actually run it', 'Code review and approval records', 'Separate test and live environments'],
    fix: 'Write down how a change gets from idea to live, and make sure someone other than the author approves it.',
    dont: 'Do not describe a process you follow "when we have time". Describe the one you follow.',
    refs: 'ISO 27001 A.8.25, A.8.32' },

  // ── Incidents and recovery ─────────────────────────────
  { id: 'incident', group: 'resilience', weight: 3, short: 'Incident response',
    asked: 'Do you have an incident response plan, and how fast will you tell us?',
    means: 'They want to know what you do in the first hours of a breach and that they will hear it from you.',
    evidence: ['A written plan with who does what', 'How staff report a problem', 'Your customer notification commitment, and the contract it sits in', 'A record of an exercise or a real incident handled'],
    fix: 'Write a two-page plan, including when you would notify a customer and the regulator, and run a short practice.',
    dont: 'Do not promise a notification time in the questionnaire that is shorter than the one you can meet. Check the notifiable data breach rules apply to you.',
    refs: 'ISO 27001 A.5.24 to A.5.26' },
  { id: 'continuity', group: 'resilience', weight: 2, short: 'Business continuity',
    asked: 'Do you have a business continuity and disaster recovery plan?',
    means: 'They want to know how long you would be down, and that you have thought it through.',
    evidence: ['A plan naming your critical systems and how fast each must come back', 'Evidence it was tested or walked through'],
    fix: 'List your critical systems, say how long you could cope without each, and check the backups can meet that.',
    dont: 'Do not quote a recovery time you have not tested.',
    refs: 'ISO 27001 A.5.29, A.5.30' },

  // ── Suppliers, privacy and independent proof ───────────
  { id: 'suppliers', group: 'assurance', weight: 2, short: 'Your own suppliers',
    asked: 'How do you check the suppliers you rely on?',
    means: 'Their data sits with your providers too, so they want to know you choose and review them with care.',
    evidence: ['A supplier list with what each one holds', 'A record of the check you did (their certificate, a questionnaire, their terms)', 'A review date'],
    fix: 'Start with the five suppliers that hold the most customer data, and record what you checked for each.',
    dont: 'Do not say "all suppliers are assessed" if only the new ones are.',
    refs: 'ISO 27001 A.5.19 to A.5.22' },
  { id: 'privacy', group: 'assurance', weight: 2, short: 'Privacy',
    asked: 'How do you meet your privacy obligations (Privacy Act and customer contracts)?',
    means: 'They want to know personal information is handled lawfully, and who to contact.',
    evidence: ['A current privacy policy that matches what you do', 'A named privacy contact', 'How you handle a request for access or correction, and a data breach'],
    fix: 'Check your privacy policy describes what you actually do (and whether the Privacy Act applies to you), and name a contact.',
    dont: 'Do not claim to comply with a law or standard you have not checked applies to you.',
    refs: 'ISO 27001 A.5.34' },
  { id: 'certified', group: 'assurance', weight: 1, short: 'Certificate or report',
    asked: 'Do you hold ISO 27001, SOC 2 or a similar independent certificate or report?',
    means: 'Some buyers ask this to skip the detail. Many accept a completed questionnaire with evidence instead, and you can ask.',
    evidence: ['The certificate (with its scope and expiry) or report, if you hold one'],
    fix: 'If you do not hold one, say so plainly, attach your evidence, and ask the customer whether a certificate is a condition or a preference.',
    dont: 'Do not say you are "aligned with" or "based on" a standard as though it were certification. Say exactly where you are.',
    refs: 'ISO 27001 certification' },

  // ── Artificial intelligence ────────────────────────────
  { id: 'ai-use', group: 'ai', weight: 3, short: 'What AI you use',
    asked: 'What AI do you use in your product or business, including tools from other companies?',
    means: 'They want a plain list. Many vendors have AI in more places than they realise, such as meeting note-takers, code assistants and support chat.',
    evidence: ['A register of AI tools and features: what each does, whose model it is, what data goes in', 'An owner for each'],
    fix: 'Make the list. Ask every team what AI they use, then record the tool, the purpose, the data, and the owner.',
    dont: 'Do not say "we do not use AI" until you have asked the team and checked the apps you pay for.',
    refs: 'ISO 42001 Annex A.6 and A.9' },
  { id: 'ai-data', group: 'ai', weight: 3, short: 'Customer data and AI training',
    asked: 'Is our data used to train AI models, yours or anyone else\'s?',
    means: 'The most-asked AI question. They want a clear answer about where their data goes.',
    evidence: ['The terms or settings of each AI provider showing whether your inputs are used for training', 'A rule on what staff may put into AI tools', 'Which tools are approved'],
    fix: 'Check each provider\'s terms and settings, turn off training where you can, and write the staff rule.',
    dont: 'Do not answer from memory of a vendor\'s marketing. Read the current terms and keep a copy.',
    refs: 'ISO 42001 Annex A.7 and A.10' },
  { id: 'ai-human', group: 'ai', weight: 2, short: 'Human review of AI output',
    asked: 'Does a person check AI output before it affects a customer?',
    means: 'They want to know a wrong AI answer will be caught before it does harm.',
    evidence: ['Where a person reviews output and who', 'A record or log showing review', 'What happens when the AI is wrong'],
    fix: 'For each AI use on your list, decide whether a person must check it, and record it.',
    dont: 'Do not say "always reviewed" if review is only encouraged.',
    refs: 'ISO 42001 Annex A.9' },
  { id: 'ai-risk', group: 'ai', weight: 3, short: 'AI risk and impact',
    asked: 'How do you assess and reduce the risks of your AI, including harm to people?',
    means: 'They want to see you have thought about who could be hurt (bias, wrong answers, leaks) and what you did about it.',
    evidence: ['An AI risk assessment or impact assessment for each significant AI use', 'The actions you took and who owns them'],
    fix: 'Start with your most significant AI use and write one short impact assessment: who is affected, what could go wrong, what you do about it.',
    dont: 'Do not quote a framework you have not applied.',
    refs: 'ISO 42001 clause 6.1.4, Annex A.5' },
  { id: 'ai-policy', group: 'ai', weight: 2, short: 'AI policy',
    asked: 'Do you have an AI policy, and who is responsible for it?',
    means: 'They want to see the business has set rules for AI and someone answers for them.',
    evidence: ['An approved AI policy or acceptable-use rule', 'A named owner', 'Evidence staff were told'],
    fix: 'Write a short acceptable-use rule for AI, get it approved, and tell the team.',
    dont: 'Do not claim an AI governance program you have not started.',
    refs: 'ISO 42001 Annex A.2 and A.3' },
  { id: 'ai-provider', group: 'ai', weight: 2, short: 'AI provider checks',
    asked: 'How do you check the AI providers you rely on?',
    means: 'The model behind your product is someone else\'s. They want to know you looked at it.',
    evidence: ['The provider\'s terms, security and data-use information you reviewed', 'The date you reviewed it', 'What you do if they change their terms'],
    fix: 'For each outside AI provider on your list, record what you checked and when.',
    dont: 'Do not pass a provider\'s certificate off as your own.',
    refs: 'ISO 42001 Annex A.10' },
  { id: 'ai-cert', group: 'ai', weight: 1, short: 'AI certification',
    asked: 'Do you hold ISO 42001 or plan to?',
    means: 'Most vendors do not yet. Buyers ask to see if you are ahead of the curve, and many accept a clear answer about what you do.',
    evidence: ['The certificate, if held', 'Or the plan, with dates you will keep'],
    fix: 'If you do not hold it, say so, and describe what you do today (the AI register, policy and impact assessments above).',
    dont: 'Do not say you are "ISO 42001 compliant" unless you have been certified.',
    refs: 'ISO 42001' },
];

export const STATES = [
  { value: 'yes', label: 'We do this and can show it' },
  { value: 'partly', label: 'Partly' },
  { value: 'no', label: 'Not yet' },
];

export const ASKED_OPTIONS = [
  { value: 'questionnaire', label: 'Just a questionnaire' },
  { value: 'iso27001', label: 'ISO 27001 certificate' },
  { value: 'soc2', label: 'A SOC 2 report' },
  { value: 'iso42001', label: 'ISO 42001 (AI)' },
  { value: 'unsure', label: 'Not sure yet' },
];

export const byId = (id) => QUESTIONS.find((q) => q.id === id);

/** Honest shape for the answer, by state. Blanks are for the visitor to fill in. */
export function answerShape(state) {
  if (state === 'yes') return 'State what you do, in one or two sentences, and name the evidence you can attach. Say which systems it covers and which it does not.';
  if (state === 'partly') return 'Say what is in place, exactly what is not yet, and when you will finish it. Only give a date you can keep. Example: "We do [what is true] for [where]. We do not yet [gap]. We expect to [action] by [date you control]."';
  if (state === 'no') return 'Say it plainly. Example: "We do not do this today. We are [what you are doing about it] and expect to have it in place by [date you control]." A clear "not yet" with a plan is better received than a claim they later test.';
  return '';
}

const SORT = { no: 0, partly: 1 };

/**
 * @param {Record<string,string>} picked  question id -> state ('yes'|'partly'|'no'|'' for not answered yet)
 * Only ids present in `picked` are treated as asked by the customer.
 */
export function assess(picked) {
  const rows = Object.keys(picked || {}).map((id) => ({ q: byId(id), state: picked[id] || '' })).filter((r) => r.q);
  const fixFirst = rows.filter((r) => r.state === 'no' || r.state === 'partly')
    .sort((a, b) => b.q.weight - a.q.weight || SORT[a.state] - SORT[b.state] || QUESTIONS.indexOf(a.q) - QUESTIONS.indexOf(b.q));
  const ready = rows.filter((r) => r.state === 'yes');
  const open = rows.filter((r) => !r.state);
  const ai = rows.filter((r) => r.q.group === 'ai').length;
  return {
    total: rows.length,
    counts: { yes: ready.length, partly: rows.filter((r) => r.state === 'partly').length, no: rows.filter((r) => r.state === 'no').length, open: open.length },
    fixFirst, ready, open, ai,
  };
}

/** Plain advice on what to do about the certificate question. Never promises a result. */
export function pathway(asked, result) {
  const lines = [];
  const a = asked || 'unsure';
  if (a === 'questionnaire') lines.push('You do not need a certificate to answer a questionnaire. Most are answered with honest answers and a few documents. A certificate becomes worth the cost when the same request keeps coming back, or a customer makes it a condition of the contract.');
  else if (a === 'iso27001') lines.push('ISO 27001 is a management system that an accredited certification body audits. We help you get ready. We do not certify you, and nobody can promise the result of an audit. Most of what you ticked above becomes part of your system.');
  else if (a === 'soc2') lines.push('A SOC 2 report comes from an independent auditor. Some customers will accept ISO 27001 or a completed questionnaire with evidence in its place. Ask them which they will accept before you spend money on either.');
  else if (a === 'iso42001') lines.push('ISO 42001 is the standard for managing AI. It is audited by an accredited certification body, and few Australian vendors hold it yet. Ask what the customer needs: the certificate, or clear answers about how you manage AI.');
  else lines.push('First find out what the customer will accept: a completed questionnaire, a certificate, or a report. The answer changes how much work you need to do, so ask before you start.');
  if (result && result.ai >= 3 && a !== 'iso42001') lines.push('Your customer is asking several AI questions. That is a sign to build an AI register, policy and impact assessments now. ISO 42001 is a way to organise that work later if you need the certificate.');
  return lines;
}

/** Copyable plain-text checklist. Contains only the visitor's ticks, never free text. */
export function summaryText(picked, asked) {
  const r = assess(picked);
  const out = ['Security questionnaire: my to-do list', ''];
  const ask = ASKED_OPTIONS.find((o) => o.value === asked);
  if (ask) out.push(`Customer is asking for: ${ask.label}`, '');
  const sect = (title, rows, fn) => { if (!rows.length) return; out.push(title); rows.forEach((x) => out.push(fn(x))); out.push(''); };
  sect('FIX FIRST', r.fixFirst, (x) => `[ ] ${x.q.short} (${x.state === 'no' ? 'not yet' : 'partly'}): ${x.q.fix}`);
  sect('GATHER THIS EVIDENCE BEFORE YOU ANSWER', r.ready, (x) => `[ ] ${x.q.short}: ${x.q.evidence.join('; ')}`);
  sect('STILL TO ANSWER', r.open, (x) => `[ ] ${x.q.short}`);
  out.push('General guidance only. Answer each question with what is true for your organisation, and check it before you send.');
  return out.join('\n');
}

/** The lead message: counts and topic names only. */
export function leadMessage(picked, asked) {
  const r = assess(picked);
  const ask = ASKED_OPTIONS.find((o) => o.value === asked);
  const names = (rows) => rows.map((x) => x.q.short).join(', ') || 'none';
  return [
    'Security questionnaire helper',
    `Customer is asking for: ${ask ? ask.label : 'not said'}`,
    `Topics ticked: ${r.total}`,
    `Fix first (${r.fixFirst.length}): ${names(r.fixFirst)}`,
    `Can show it (${r.ready.length}): ${names(r.ready)}`,
    `Not answered (${r.open.length}): ${names(r.open)}`,
  ].join('\n');
}
