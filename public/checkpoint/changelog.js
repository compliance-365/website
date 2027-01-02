/* Checkpoint's "What's new" changelog — window.CHECKPOINT_CHANGELOG,
   newest first. Each entry: { version, date (YYYY-MM-DD), entries: [...] }.
   Grouped into meaningful releases rather than one line per commit —
   dozens of individual commits land between these entries; this file
   is curated by hand to say what changed for a practitioner using the
   app, not a raw commit log. Read by app.js: the sidebar footer shows
   window.CHECKPOINT_VERSION (version.js, build-injected from
   public/checkpoint/VERSION) as the current version, and a one-time
   toast fires whenever that differs from Settings' lastSeenVersion —
   see checkForNewVersion() in app.js. This file's own version field is
   for display only; keep it and VERSION in step by hand on every
   release, since nothing enforces that automatically. */
window.CHECKPOINT_CHANGELOG = [
  {
    version: '1.313.6',
    date: '2026-12-31',
    entries: [
      'Readiness now says the same thing on every screen. On Audit ready the big number is how many checks pass (for example 7 of 15), with the things an assessor would stop on named under it. The share of controls marked Implemented is still shown, labelled for what it counts. The Dashboard shows the same checks line beside its controls figure, so 100% of controls Implemented can no longer sit next to a "ready" look while checks are failing. A control marked Implemented that fails its own scan check is listed as something to check, apart from the things an assessor would stop on, so the headline is accurate rather than harsher.'
    ]
  },
  {
    version: '1.313.5',
    date: '2026-12-31',
    entries: [
      'Prompts now clear when the step is done, or say what is left. On the Statement of Applicability, "Schedule the recurring activities" moves on to "Complete the scheduled activities" as soon as you schedule them. A document that cannot be approved yet because it still has questions to answer now points to the scope questions instead of offering an Approve that approves nothing.',
      'Risks you have accepted no longer appear on the Dashboard as "above your risk appetite: treat or accept them".',
      'The Dashboard road to certification and Audit ready now give the same answer about the internal audit. Only an audit of Clauses 4 to 10 counts, and the management review has to come after it. An audit of Annex A alone is not shown as the internal audit.',
      'A control you marked Implemented today, or a risk you added today, is no longer "overdue for review". The clock starts from the date it was marked Implemented or added, using the review interval you set. Items with no date on record are still listed, now as "Not yet reviewed". Nothing is written to your records.',
      'Suppliers recorded as low risk (holds no data, no access) are no longer counted as "Data access not classified".',
      '"Send owner reminders now" says so when no owner can be matched to a person, and no longer records a "Last sent" date when nothing went out.',
      'AI systems: "Record an assessment kept elsewhere" asks where the assessment is kept and logs it, instead of moving the status on with one click.',
      'The notices after the scope questions say the suggested risks are on the Posture scan page, under Risks to approve, which is where they are.'
    ]
  },
  {
    version: '1.313.4',
    date: '2026-12-31',
    entries: [
      'The "Getting the clauses to 100%" list now shows the step that is really left. Training, policy and legal rows that Checkpoint has already done, and that now wait on people, move to a new "Waiting on people" group. They say how many people still have training to finish, who has not acknowledged the policy, and how many legal requirements are still to confirm, instead of offering the same button again.',
      'The row that said "Schedule the operating rhythm and run the posture scan" is now the step that is missing: run the posture scan, review the risks that are due, or close the overdue actions. For ISO 42001 it asks for the AI system review, and for ISO 27701 the record of processing. The ISO 42001 objectives row points at the AI system register when that is what is missing.',
      'The internal audit programme now schedules ISO 27701 audits as well, so ISO 27701 Clause 9.2 can be met. Each audit is for one management system.',
      'Sending a policy again no longer asks anyone who already acknowledged that version, or who already has a request open for it. A new version of the policy asks everyone again, and so does a year passing: an acknowledgement over a year old no longer counts, the clause row returns as due, and staff are asked again. A tick on the send screen, "Ask people again who already acknowledged this version", asks them sooner if you want. Nobody gets a second email for a request that is still open.',
      'The clauses screen redraws as soon as you finish a step, so a finished row goes without leaving the screen.',
      'Nothing already saved changes. Existing audits, training, acknowledgements and legal rows are untouched, and earlier versions of Checkpoint still read everything.'
    ]
  },
  {
    version: '1.313.3',
    date: '2026-12-30',
    entries: [
      'Controls you have retired are now left out of view. A retired control is listed in a setting with the reason, for example a duplicate set of ISO 42001 controls. It no longer shows in the Statement of Applicability, readiness, reports, search or the evidence check. Nothing is deleted: the row, its notes and its history stay in SharePoint, and exports and backups still list it.',
      'A client with nothing retired sees no change.'
    ]
  },
  {
    version: '1.313.2',
    date: '2026-12-30',
    entries: [
      'Policy and training requests now show who will get them before anything is sent: how many, their names, and who was left out. "Send to everyone" after you approve a policy lists them too.',
      'Accounts with no mailbox or no licence, such as shared or unused accounts, are left out by default. A tick beside the list ("Include them too") puts them back, so a real person without a licence is never lost.',
      'You can now send to one named person without making an Entra group.',
      'When everyone you picked already has the course (or policy request) open, the reason now stays on the Assign training and Launch campaign panels and names who already has it. Before, it was a three-second message at the bottom and the button looked like it did nothing.',
      'New Exempt button beside any outstanding policy acknowledgement or training record. It asks for a reason, keeps the record, stops the chasing and writes the reason to the activity log.',
      'Nothing already saved changes. Existing acknowledgement and training records are untouched.'
    ]
  },
  {
    version: '1.313.1',
    date: '2026-12-30',
    entries: [
      'Approving a policy no longer offers to mark every linked control Implemented in one click. It now lists each control by name, all unticked, and says an approved policy shows the rule is written, not that it is working. Only the controls you tick are changed, and the activity log records who ticked them.',
      'The offer no longer reaches SOC 2, NIST CSF or IS18 controls that only cross-map to the policy.',
      'The few controls an approved policy marks Implemented by itself (such as A.5.1) are now matched to the right framework, so an ISO 42001 control with the same code is never touched.',
      'If someone sets one of those controls back from Implemented, Checkpoint remembers it, and approving or opening the policy never marks it Implemented again.',
      'Nothing already saved changes.'
    ]
  },
  {
    version: '1.313.0',
    date: '2026-12-29',
    entries: [
      'A fix can no longer be marked done while the scan still finds the problem. Press Complete on an action whose scan check is still failing and Checkpoint says so. You can still record that the work is done, with a note, but the action shows "Done, waiting for scan" and the risk rating does not drop and the risk does not move to Monitored until a scan passes.',
      'The next full scan, at least a day after you recorded the fix, settles it. If the check passes, the action is confirmed with the scan date. If it still fails, the same action is reopened and the risk goes back to "In treatment", with the reason in the progress log and the audit log. A partial or failed scan, a lost permission or a licence change never reopens anything.',
      'Completing an action that Checkpoint cannot test now needs a note, a link or a file. A blank completion is no longer possible, and the old pre-filled "Configuration export captured" wording is gone.',
      'A risk whose scan check still fails is not moved to Monitored, however its actions were closed or cancelled. Closing such a risk by hand asks you to confirm first. Accepting the risk, or recording an alternative control on the check, works as before.',
      'The Actions register lists older actions marked Done whose scan check fails now, so you can look at each one. Nothing about them is changed by this update.'
    ]
  },
  {
    version: '1.312.8',
    date: '2026-12-29',
    entries: [
      'Adding framework controls can no longer create a control twice. If SharePoint was slow and Checkpoint was told a batch had failed when it had in fact saved, Checkpoint now looks at what is really there before adding anything. Nothing existing is changed or removed.',
      'Sending a policy to staff again after it stopped partway now asks only the people still missing. Anyone who already has an open request for that version is left out, so nobody gets a second email or a second record. The confirmation tells you how many were left out.',
      'Recording who determined the ISM controls now saves all three boxes or none. If one fails, the others are put back and the box reopens showing what is really saved.',
      'On the Dashboard, the next internal audit now follows the same framework as the lead card, instead of showing the earliest audit for any framework. An audit that covers every framework is still shown. With one framework nothing changes.',
      'The Statement of Applicability report and the Controls export show related controls only for the frameworks you hold. The all-registers Excel file no longer includes empty sheets for frameworks you do not hold. Your stored records are not changed.',
      'The Incident Response Plan now names the severity scale the Incidents register uses: Critical, High, Medium or Low. Policies already approved keep their wording until you create them again.'
    ]
  },
  {
    version: '1.312.6',
    date: '2026-12-28',
    entries: [
      'The Dashboard keeps its layout, with plainer words. The 100-point score from your posture scan is now called "Microsoft 365 score", so it is no longer confused with "Programme health". The lead card, the road to certification and the path card no longer each repeat the same next step.',
      'Clearer names on the working screens: "Due for a re-check" instead of "Verification overdue", "Left out with no reason given", "Backed by", "Evidence file" and "Related controls".',
      'On the Management system clauses screen, each group of steps shows the first three and keeps the rest under "Show more". Nothing is removed.',
      'Start here, Guided build, My tasks and the next-step bar now count progress the same way: "Part 2 of 10 · 50% built". Before, Start here said "Step", and My tasks counted a different set of steps and showed a different percentage.',
      'Staff see their tasks without record codes, "Coming up" instead of "Later", and "Email settings" on the small settings button.'
    ]
  },
  {
    version: '1.312.5',
    date: '2026-12-29',
    entries: [
      'Supplier risk table: the Questionnaire column no longer offers "Send questionnaire" to a big provider such as Microsoft, AWS or GitHub. Each supplier now shows its kind under its name (with "Suggested:" until you confirm it) and an action that matches. A large provider shows "Assess", which opens its provider page. If the kind is only suggested, "Assess" first opens the supplier so you can confirm the kind. A supplier that holds your data or reaches your systems still shows "Send questionnaire". A suggested Low-risk supplier shows "Add reason", and a confirmed one shows "No assessment needed". This changes only what the screen shows and where the buttons lead. Nothing is saved when you look, and nothing about how suppliers are saved has changed.',
      'Mark reviewed no longer skips the sign-off for big providers. For a large provider, "Mark reviewed" is replaced by "Sign off" (or, if its kind is only suggested, by the step that confirms the kind first). The bulk "Mark reviewed today" leaves out large providers and suppliers confirmed as Low risk, and the box names which ones were left out and why, then marks the rest as before. In the annual register review a large provider shows "Assess and sign off" in place of "Keep", and a Low-risk supplier is not marked reviewed. Every other supplier is marked reviewed exactly as before, and nothing already recorded changes.',
      'The leadership meeting no longer counts an event you ruled out as "Not an incident". Before, a Critical event marked Not an incident showed as "serious and open" and turned the Incidents tile red.',
      'Courses for named roles (Managers, IT administrators, Suppliers, AI owners, Privacy requests) no longer pull down the staff awareness figure. Before, asking two managers to take their course changed "4 of 4 staff trained" to "4 of 6" and turned the training check red. Their records are unchanged and still show on the Training page.',
      'The Dashboard road to certification, the Stage 1 and booking checklists, the mock audit and the audit radar now agree with the Internal audit and Management review pages. An internal audit marked Completed with no result and no summary, and a management review with only a date and decisions, no longer show as done. Anything already recorded is unchanged: older free-text reviews and audits with a summary or a result still count.',
    ]
  },
  {
    version: '1.312.4',
    date: '2026-12-29',
    entries: [
      'Three documents no longer promise limits that Checkpoint does not apply: the Risk Management Framework no longer says a Critical risk can be retained "for up to 3 months" (it is revisited at the next review of that risk), the Competence and Awareness Plan no longer fixes "two weeks of return" for training, and the Management Review Procedure no longer limits a rescheduled review to once and three months. Approved copies are not changed and do not show Out of date.'
    ]
  },
  {
    version: '1.312.2',
    date: '2026-12-29',
    entries: [
      'A management review that agrees several actions now creates every one of them, even when another person raised an action at the same moment. Before, an action could be left out while the review said it had been added.',
      'The Incident Response Plan, Vulnerability and Patch Management Policy and Risk Management Framework now say only what Checkpoint does: the regulator line applies only where a regulator requires it, an exploited-vulnerability fix is never later than the Critical timeframe, a risk acceptance is revisited at the next review of that risk, and the effect of a treatment action is judged by re-rating the risk. Policies you have already approved are not changed and are not marked out of date.',
      'New documents and Word exports list only the control codes and related documents of the frameworks you hold.',
      'The Stage 1 documentation list now says how many staff have finished training (for example 3 of 8) and shows it as partly in place until everyone asked has finished.',
      'The Objectives report now shows which of confidentiality, integrity and availability each objective protects, and the internal audit pack points to the right clause (9.3.2 d) for audit results.',
      'Approved Secure Development, Internal Audit and Management Review documents no longer show Out of date only because a new statement was added that does not apply to you.',
    ]
  },
  {
    version: '1.312.1',
    date: '2026-12-27',
    entries: [
      'If two people raise a new record at the same moment (a risk, action, supplier, incident, objective, calendar item, audit, AI system, processing activity, privacy request or management review) and both pick the same number, the second one is now saved under the next free number straight away. Before, it was refused, kept waiting, and the "not saved" warning never went away. A change to an existing record never changes its number.',
      'Raising a finding from an internal audit result with a number that was just taken now saves your typed finding under the next free number and links it to the audit result.',
      'The tour that opens the first time someone signs in now waits until any open dialog is closed, so it no longer covers a box you are filling in.',
      'The weekly owner reminders no longer record themselves as sent when the email could not be sent; Checkpoint tells you and tries again.',
      'The calendar invites for internal audit interviews now wrap long lines correctly so Outlook and Google Calendar read them in full.',
      'An Essential Eight rating given on 29 February now falls due on 28 February the next year, not a day later.'
    ]
  },
  {
    version: '1.312.0',
    date: '2026-12-27',
    entries: [
      'Big suppliers such as Microsoft, AWS and GitHub now have their own page, because they will never fill in a questionnaire. It shows what they publish (ISO 27001, SOC 2, with a link to the proof and the date we checked it) beside your own settings from the posture scan. You read it, tick two boxes and sign off. The page says "Not yet signed off" until a person does, and a certificate on its own never marks a supplier as approved.',
      'Suppliers that hold your data or can reach your systems still get a questionnaire. Their own certificate or report can stand in once you have read it and confirmed it covers what they do for you. A supplier that holds no data and has no access needs only a one-line reason. Low risk is refused for any Critical or High supplier, and for any supplier recorded as holding data or reaching your systems, and the screen says why.',
      'A new "Suppliers to sort" box on the Supplier risk page suggests which kind each supplier is. Nothing is saved until you press Confirm (for a Low-risk supplier you type your own reason), and confirming never changes a review date you have already recorded (a Low-risk supplier is recorded as \"no assessment needed\" with your name, the date and your reason, and its Reviewed status, Last reviewed and Next review stay exactly as they were).',
      'The supplier risk map is unchanged. A confirmed kind can only keep a supplier\'s position or move it up, never down.',
      'The list of big providers (Microsoft, AWS, GitHub, Google and Xero to start) holds only what we read on their own public pages, with the date. If a list entry is more than four months old, the page says so and asks you to look again.'
    ]
  },
  {
    version: '1.311.0',
    date: '2026-12-26',
    entries: [
      'Opening a result on the Posture scan page is now simpler. It says the problem in plain words, with the real number, and gives one main button for the next step: the supplier register, the right screen in Checkpoint, or the right Microsoft, AWS or GitHub admin site. The steps are numbered, the control numbers sit at the bottom, and the full scan detail is one click away. Nothing about how a check is scored has changed.',
      'The Supplier security assessments check now names the suppliers that need a review, with a Review button on each one. It lists Critical and High suppliers first.',
      'The Microsoft 365 Copilot setting now says who can read the briefing: it is a Word file in your Checkpoint SharePoint site, so anyone who can open that site can read it, including your top risks.',
      'New "Already assessed?" on each supplier that needs a review. Use it when the supplier was already checked somewhere else: another system, an auditor, or their own ISO 27001 certificate or SOC 2 report. You record who assessed it, the date it was really done and a link to the evidence, and you confirm you read it. It counts as the review from that date and falls due again after your usual interval. A certificate on its own does not count.'
    ]
  },
  {
    version: '1.310.5',
    date: '2026-12-26',
    entries: [
      'The "Explain this" button on posture scan checks, the "AI insight" button on proposed risks and the "AI draft" row on a new risk now show only when the AI assistant is set up. Before, pressing them on a tenant without it opened a message that sent you to a setup file.',
      'Plain links, such as a help-file link in a message, now use the page\'s link colour. They were dark blue on the dark theme and hard to read.'
    ]
  },
  {
    version: '1.310.4',
    date: '2026-12-26',
    entries: [
      'The "Next for you" line on My tasks no longer tells staff about the leadership security meeting, because staff are not asked to it. A meeting date that has already passed is no longer called "the next thing" for anyone.',
      'Importing actions or suppliers from a spreadsheet now refuses a date that does not exist (for example 31/02/2027) and lists that row as skipped, instead of saving it and showing "Invalid Date" later.',
      'The README inside every backup zip, the Backups text in Settings and the security answer on backups now say plainly that a backup is a copy to keep and read, not a restore point. A lost record is recovered from your SharePoint Recycle Bin or version history, and Compliance365 can put most other register records back with you using a restore tool (not files, the privacy register, audit requests, policy drafts, the activity log or check history).'
    ]
  },
  {
    version: '1.310.3',
    date: '2026-12-26',
    entries: [
      'Assigning training or a policy now always goes to the group you have picked when you press the button. Before, a slow answer for an earlier group, or a group changed without pressing Preview, could send it to the wrong people. The confirmation box now names the group and the first six people, and the activity log records which group it was.',
      'Deleting an answer from your questionnaire answer library now also takes it off any questionnaire you have open, so a deleted answer cannot go out in the reply. It goes back to "read it before you approve".'
    ]
  },
  {
    version: '1.310.2',
    date: '2026-12-26',
    entries: [
      'A new incident, supplier, training assignment or policy assignment now saves even when the person saving cannot add columns to the SharePoint lists. Until a SharePoint site owner opens this version once, the newer columns (Contained, Supplier involved, exit plan, account ID) may not exist yet; blank values for them are no longer sent. Anything you fill in is still saved, and clearing a saved value is still saved.'
    ]
  },
  {
    version: '1.310.1',
    date: '2026-12-26',
    entries: [
      'Security questionnaires: answers in the completed Excel file now show in Outlook, Mac previews and other viewers that could not read them before. The customer\'s own questions, formatting and sheets are still unchanged.',
      'Before you press Send, the screen now says how many questions are written and how many are still blank (the customer sees those blank). The size shown is the real size of the file that goes out.',
      'A brand-new answer in your library no longer says "used 1x" the first time you approve it. The count starts when you reuse it.',
      'After a reload, your questionnaire in progress comes back even while sign-in is still settling, and says so while a saved Excel file is read back in, so waiting is not mistaken for lost work.'
    ]
  },
  {
    version: '1.310.0',
    date: '2026-12-25',
    entries: [
      'Security questionnaires: load your customer\'s own Excel file. Checkpoint finds their questions, question numbers, Yes/No drop-down and comment column on every sheet, and answers what your records can prove. Rows the customer already answered are left alone.',
      'The completed file is their own workbook with only your approved answers written in. Their questions, formatting, merged cells, drop-downs and other sheets are unchanged. A drop-down gets Yes, No or NA only when your answer starts with that word and it is in their list.',
      'Simpler screen: each question is marked Ready to send, Check this or Only you can say, with one reason. One button approves the ready answers. It also fits a phone.',
      'Pasting from Excel, semicolon CSV files and cells with line breaks now work, and the customer\'s question numbers are kept in the answers you export.',
      'Send the reply: Checkpoint prepares the email with the completed file attached. You read the recipient, message and file, then press Send. It goes from your own mailbox, using the same permission as the status update email. Nothing is sent without you, a failed send is never recorded as sent, and a copy of exactly what was sent is kept in Documents, Questionnaires sent. Large files, or if you prefer, use Copy the reply text.',
      'The answer you are working on, and the customer\'s file, are kept in this browser tab if you reload the page.',
    ]
  },
  {
    version: '1.309.17',
    date: '2026-12-25',
    entries: [
      'Management review: a review now counts only for what it recorded. Before, saving any review, even one with just a date, ticked every part of Clause 9.3 green. Now each input and the conclusion are ticked only if that review recorded them. A review with no conclusion shows as Incomplete, says what is missing, and has a button to hold a new review that follows it. Reviews already recorded are not changed in any way.',
      'Management review: the review is saved first and its actions after. If a save fails part-way, nothing is left pointing nowhere, and \u201cAdd them now\u201d finishes the job without making a second copy of an action.',
      'Management review held at the leadership meeting: if the review record does not save, you are told so plainly, and you can record it again from the meeting. Before, it said the minutes were saved and said nothing more.',
      'Dates: a review cannot be dated in the future. A review entered long after the meeting is allowed, but the record shows the date it was entered. Older reviews have no entered date, so nothing is shown for them.',
      'Management review page, simpler: one sentence says where the review stands (last held, complete, incomplete or waiting for sign-off, and when the next is due, using the interval you set) with one button, Hold a review. Then one list of reviews with a status for each. The leadership security meeting, the Clause 9.3 coverage and the reports are all still there, lower down.',
      'Management review, more done for you: the form now opens with a draft summary of what changed since the last review (and says so when a figure is not held), a draft agenda you can copy, and last review\u2019s open actions carried forward. Step 3 suggests decisions and actions from your records (overdue actions, risks above appetite, objectives at risk, open findings and serious incidents), each with a suggested owner and date. Nothing is added until you accept it, and you still hold the review, choose the conclusion and sign off. The conclusion is never filled in for you.',
      'Wording: ISO 42001 and ISO 27701 clients see AIMS and PIMS instead of ISMS on the review form and minutes. Documents say the review is held at the interval you have set, not \u201cquarterly\u201d. Performance now includes objectives, and feedback from interested parties no longer repeats the incident and audit counts.',
      'Management review, tidier: counts read \u201c8 actions\u201d and \u201c1 action\u201d, text boxes grow to show everything written in them, the top five suggestions show first with the rest under \u201cShow more\u201d, only one button stands out on each step, and the reviews list becomes cards on a phone. An older review that has no per-heading record now says \u201cThis review doesn\u2019t show what was covered under each heading.\u201d',
    ]
  },
  {
    version: '1.309.16',
    date: '2026-12-25',
    entries: [
      'Internal audit: if the save that links a finding to its audit fails, trying again in the same window no longer raises a second copy of the finding. The finding already in Actions is linked instead. Nothing is guessed from other findings, so after a reload a new finding is raised and the message says to check the first.',
      'Internal audit: choosing Complete now stops if the save fails. Before, the audit report was still filed as Clause 9.2 evidence and a closing summary was offered for an audit that was not recorded as complete.',
      'Internal audit: an audit marked complete with no results and no summary no longer counts as proof an audit took place for Clause 9.2 and the independent review check. It shows as needing a result or summary. Audits that hold either are counted as before and nothing stored is changed.',
      'Actions: completing a nonconformity now asks what was done, or for an evidence link or file. The note used to arrive pre-filled with \u201cConfiguration export captured\u201d, which was recorded even when nothing was captured.',
      'Statement of Applicability: an approval cannot be dated in the future, and an approval entered more than a month after its date shows when it was entered. Earlier approvals have no entered date, so nothing is shown for them.',
      'Documents: marking a document Approved from Document details now runs the same checks as the Approve button. A document Checkpoint made opens its normal approval; an uploaded one needs the second reviewer and own-work checks, and its approval date cannot be in the future.'
    ]
  },
  {
    version: '1.309.15',
    date: '2026-12-25',
    entries: [
      'New: a short narrated video for the three original courses, Security Awareness, Privacy & Personal Information and Using AI Safely and Responsibly. Each tells one short story in pictures, with captions under the picture. They carry a "Video" label in the course list.',
      'The seven videos from 1.309.8 are replaced with the same story style, one different short story for each, so every course now has a video. The old files are replaced, not kept beside the new ones.',
      'Nothing about the courses themselves changed. The lessons, the questions and the course versions are exactly as before, so completion records already saved stay valid. Watching a video records nothing.'
    ]
  },
  {
    version: '1.309.14',
    date: '2026-12-25',
    entries: [
      'Fixed: five ISO 27001 to NIST CSF "Related controls" links that NIST does not list are corrected. A.5.1 no longer points at GV.OC or GV.RM. A.5.30 and A.5.27 no longer point at RC.CO. A.5.27 now points at ID.IM, and A.8.1 now points at PR.PS.',
      'Your records are protected: Checkpoint changes a link only if the text is exactly what Checkpoint wrote itself. If anyone has edited a control\'s Related controls, it is left alone. No status, owner, note or evidence is ever changed.',
      'Every correction is written to the audit log with the exact text before and after, so it can be put back.'
    ]
  },
  {
    version: '1.309.13',
    date: '2026-12-25',
    entries: [
      'Fixed: "Back up now" could not save to SharePoint when the backup was over about 4 MB. The browser refused the upload address, the copy still downloaded to your computer, but nothing reached the "Checkpoint backups" folder. It now saves there. The same fix covers the Microsoft 365 Copilot briefing.',
      'If a file cannot be sent to SharePoint, the message now says so in plain words and that nothing was saved there. A backup or briefing is only recorded as saved when SharePoint confirms the file, and a half-finished upload is cleared away.',
      'Security: Checkpoint\'s page policy now allows the SharePoint upload address and nothing wider. Only the upload path (/_api/v2.0/drives/) on a sharepoint.com address is open, and only over https. SharePoint pages and every other site stay blocked.',
      'Security questionnaires: a similar question in your answer library is no longer used as the answer. "Encrypt data at rest" and "encrypt data in transit" were being treated as the same question. Only the identical question is reused. A similar one is shown as a suggestion, and you choose "Use as a starting point".',
      'Security questionnaires: an answer already in your library is never replaced. If you change the wording, it is saved as a new answer beside the old one. To change an old answer on purpose, use Edit in the Answer library. If a save fails, nothing changes.',
      'Security questionnaires: a "Yes" now needs something behind it. A control marked Implemented with no evidence linked, no passing scan and no record is shown as Partial. A scan older than twice your scan interval is not used, and the question says so.',
      'Security questionnaires: nothing is drafted for independent penetration testing, SOC 2 or certification questions. Only you can say, and the screen says so. A question about TLS certificates is no longer treated as a certification question.',
      'Security questionnaires: a reused answer is flagged when it was approved while the evidence only said Partial or No, or before your document review interval.',
      'Security questionnaires: what you type is kept when you leave the page and come back, and after a reload, until you press Clear or close the tab. It is kept in your browser only, not in SharePoint. An approved answer is now locked, with a note that it is changed in the Answer library.',
      'Security questionnaires: the exported CSV can no longer run as a formula in Excel when a question starts with = + - or @.',
      'Training videos: the captions now sit in a strip under the picture instead of over it, so they no longer cover the words on a slide.',
      'Training videos: the second, greyed-out full screen button in the player bar is gone. The full screen button on the picture is the one to use.',
      'My training and Policy attestation now find your own courses and policies even when you sign in under a different name from the one you were assigned under. When a course or policy is assigned, Checkpoint now keeps the person\'s Microsoft account ID with the record. Records assigned earlier are not changed; they are still matched on your own sign-in and email addresses, as before.',
      'When nothing has been assigned to you, My training now says which sign-in name it checked.',
      'Board view: if your organisation holds more than one framework, there is now a row of framework buttons at the top. Choose ISO 42001 (or any other) and the readiness figure, the roadmap, the next internal audit, the Present slides and the status email all switch to that framework. Before this, the Board view always showed ISO 27001, whatever you had picked.',
      'The parts that belong to the whole organisation (posture score, risks, overdue actions, management reviews and the compliance calendar) are marked "all frameworks", so a board can see what is specific to the framework and what is not.',
      'The Board view no longer shows an audit planned for another framework (for example an AI audit under ISO 27001 readiness).',
      'The Dashboard\'s framework buttons now work the same way: the certification journey under them follows the framework you pick, and your pick carries to the Board view, the Statement of Applicability and the reports.',
      'If your organisation holds only ISO 27001, nothing on the Board view changes.',
    ],
  },
  {
    version: '1.309.8',
    date: '2026-12-25',
    entries: [
      'Each of the seven new staff courses now opens on a short narrated video of about two minutes, with captions and a moving picture for every point. The written lessons are still there: choose "Read it instead", or "Watch the video" from any lesson. The questions come after the video or the reading.',
      'The videos are in Compliance365 colours. Your organisation\'s name and logo (the ones you already set for your documents) appear on the opening and closing cards as "Prepared for ...".',
      'The narration is an AI voice, and each video says so. The video player has a full screen button that keeps the frame and logo on screen.',
      'Watching a video is not recorded. A completion is still recorded only when someone passes the questions, so no existing record changes. The 5-minute version is read, not watched.',
      'Threat intel: an advisory you have assessed stays on the screen when it drops off the feed. "Affecting us" now counts your saved assessments, and an advisory marked "No longer on the feed" shows its decision, who made it and a link to its action, with a note when that action is open or closed.',
      'Threat intel: changing the "Your technology" tick boxes is now written to the activity log with the old and new list. If the save fails, the box goes back and nothing is logged.',
      'Threat intel: the app asks for the wider list of vendors and the newest 80 advisories. Older versions of Checkpoint keep getting the list they always had.',
      'Each new assessment now keeps the product name, so it can still be read after the advisory leaves the feed.',
      'Threat intel: saved assessments are no longer cut to the newest 300. None is ever dropped; they are kept across several rows, and if the space ever ran out the save would be refused with a message rather than lose one. Older versions of Checkpoint still read the first row.',
      'Cross-framework mapping is simpler. One table: your ISO 27001 controls down the side, each other framework you hold across the top, and the controls directly linked to each one. The ranked list, filter buttons and counts are gone. The page and its Dashboard card only appear when you hold two or more frameworks.',
      'Links are now described as related, not the same. "Also satisfies" is now "Related controls" in the Statement of Applicability, its exports and the control panel, because a link tells you where to look and does not prove a control in another framework is met. Links that NIST lists for ISO 27001 carry a mark.',
    ],
  },
  {
    version: '1.309.1',
    date: '2026-12-25',
    entries: [
      'Risks raised from an AI impact assessment now start with a sensible confidentiality, integrity or availability tick for the area of harm (for example privacy starts as confidentiality, fairness as integrity). It is only a starting point: open the risk and change it if it does not fit. Environmental harm is not a confidentiality, integrity or availability matter, so it starts blank.',
      'On the Risk register list, the C, I and A letters now sit one above the next in a narrow column, which gives the Risk column more room, so risk titles wrap over fewer lines. On a phone they sit side by side. Display only.',
      'Add risk now asks you once to tick what the risk threatens if you have ticked nothing. Press Add risk again to save it without.',
      'Importing risks from a CSV file can now include a CIA column (for example C/I or CIA). A file without the column imports exactly as before. Risks already in the register are not changed.',
      'Training and policy emails now take people straight to what they were sent. The link in "Training assigned" opens that course, and the one in a policy email opens Policy attestation, including after the Microsoft sign-in. It works from either Checkpoint address.',
      'Due dates in these emails read as 24 January 2027, not 2027-01-24.',
      'Staff who only have Training and Policy attestation can now use those links. A link can only open their own assigned course or the policy page; any other link, or a course that is not theirs, leaves them on My tasks.',
      'A person who signs in with one address but was assigned training under another (for example the .onmicrosoft.com name) now sees their own training and policies, and their completions count. Nobody else can see them.',
      'When nothing has been assigned to you, My training and Policy attestation now say so, instead of saying you have completed everything.',
      'Fixed: cross-framework links were followed as a chain, so one control could suggest a long list of unrelated controls in other frameworks. For example, marking Segregation of duties (A.5.3) as Implemented offered SOC 2 malware protection and NIST continuous monitoring. Links are now followed one step only, in either direction. Only affects organisations that hold more than one framework; ISO 27001-only organisations were not affected.',
      'Changed: until each link has been checked against the published standards, every cross-framework link is treated as related, not the same control. The "Same control in another framework, apply there too?" question will not appear, and no status is copied from one framework to another. Nothing already recorded was changed.',
      'Shared evidence: the button now shows exactly what will change before anything is saved. It only adds a link to a control that has none. A link a control already holds is never replaced, and no control is marked as verified for you.',
      'Fixed: "Find changes with no audit entry" reported every ISO 42001 and ISO 27701 clause change as having no audit entry, even when one was written. It now matches a clause to its audit entry by framework and clause. ISO 27001 clauses and controls were never affected.',
      'A change is still listed when the only audit entry is for the same clause number in a different framework, or for a different clause.',
      'The audit entry written when a scan finding is approved into a risk now names each action it created and the risk they are linked to, instead of only a count. The actions themselves are saved exactly as before.',
      'Fixed: an action added by hand, a treatment action added to a risk, or a finding raised from an internal audit is now written to the audit log as soon as the action is saved. Before, the entry came last, so if linking the action to its risk then failed (a dropped connection, or another window changing the risk), the action was saved but never logged. You are still told when the risk link did not save. How the actions are saved has not changed.',
      'Fixed: if a save failed part-way through approving a scan finding, adding a risk by hand, or raising an action from an ASD Essentials rating, the audit log could miss a risk or action that had saved. It now records what was saved.',
      'Fixed: approving a group of scan findings used to log the new business risk before its actions were saved, so if an action failed the log named actions that did not exist. It now logs afterwards and names only the actions that saved.',
      'Fixed: when adding a risk by hand failed part-way, the message said "Could not add the risk" even though the risk had saved, so people added it again. It now says which risk saved, how many of its actions saved, which did not, and not to add it again. The form closes and empties so pressing Add again cannot make a second copy. If nothing saved, it says so and keeps the form open.',
      'The same plain wording now appears when an action saved but could not be linked to its risk, its audit, or its ASD Essentials rating: it says the action is already in the Actions register and not to add it again.',
      'Nothing stored changed in any register. Only what is shown, what is logged and what messages say. Outside the app: error alert emails for errors from outside scripts (for example a browser extension) are now marked low priority, and test runs no longer report to the live error service.',
    ],
  },
  {
    version: '1.309.0',
    date: '2026-12-24',
    entries: [
      'New Incident picture above the Incident register. It shows the last 12 months on a timeline (zoomed to the last 3 or 6 months when that is all there is), with the serious ones shaded, open incidents ringed and any that involve personal information marked. Beside it, each incident is checked for follow-through: contained, root cause, lessons, an action raised, a risk linked and, only where it applies, the privacy breach assessment. Anything open and serious, open for more than 30 days or past its privacy assessment date is flagged to look at first.',
      'The Incident picture is honest about small numbers. With only a few incidents it shows counts and the actual days each took to close, and says so. A typical time to close appears once three have closed, and a repeat is only pointed out once the same kind of incident has happened twice among at least three. It never draws a trend from a handful.',
      'New AI systems at a glance on the AI systems page, replacing the Impact assessment status by risk tier bars. It uses the same map as Supplier risk: how risky each AI system is across, how well its impact assessment stands up (assessed, documented, people, society, in date, human oversight) up, and a short list of what to do next, highest risk first. It reads well with one system or twenty. On a phone each system becomes a small card.',
      'Both pictures only read your registers. They never change an incident or an AI system. The Supplier risk map is unchanged. The AI systems page is only shown to clients who hold ISO 42001.'
    ]
  },
  {
    version: '1.308.3',
    date: '2026-12-24',
    entries: [
      'Suppliers: you can now end a relationship with a supplier (ISO 27001 A.5.19 to A.5.22). Open the supplier and press End relationship. Record the date, whether their access was removed, what happened to your data, a reason and an evidence link if you have one. Nothing is deleted. The record and its history stay, and Reopen puts it back. An ended supplier comes off the supplier risk map, the overdue reviews, the review reminders and the public sub-processor list. A new Ended filter on the supplier list shows them.',
      'Suppliers: a Critical or High cloud supplier with no exit plan is now flagged on its record (ISO 27001 A.5.23). Use Exit plan to say how you would leave them: how your data comes back, what replaces them and how long it takes. The supplier risk map itself is unchanged.',
      'Suppliers: review intervals are now settings (Critical 12, High 12, Medium 24, Low 36 months to start with) instead of fixed in the app. Change them under Settings. Existing review dates are not changed; the new interval applies to the next review you record.',
      'Incidents: you can link an incident to the supplier involved (Update, then Supplier involved). The supplier record lists its incidents and the incident links back to the supplier.',
      'The Incidents export now includes the Contained date and the supplier involved, as two new columns at the end. The existing columns keep their order.',
      'For monitor users: reminders and checks for ended suppliers stop once the monitor package is updated to this version.',
    ]
  },
  {
    version: '1.308.2',
    date: '2026-12-24',
    entries: [
      'Threat intel: you can now assess several advisories together when they do not apply to you (ISO 27001 A.5.7). Tick the advisories, press Assess selected, choose "we do not run these" or "already patched", and write what you checked. The advisories are listed for you to review, you must tick a box to confirm you checked each one, and your reason is saved on every advisory and logged once for each. Anything that affects you is still assessed one at a time, so it gets its own remediation action. A batch is limited to 25.',
      'Threat intel: the list of vendors the feed covers is wider, and the feed now holds up to 80 advisories instead of 40. Before, most recent entries on CISA\'s own list were hidden, including remote-support, IT-management, backup and phone-system products that small organisations and their IT providers run. The wider list takes effect once Compliance365 updates the feed service.',
      'Fixed: if two people had Checkpoint open and each assessed a different threat advisory for the first time, one assessment could be lost. Both are now kept.',
    ],
  },
  {
    version: '1.308.1',
    date: '2026-12-24',
    entries: [
      'Incidents can now be corrected after they are logged. Update details now lets you change the title, category, severity, date occurred, what happened and whether it is a possible privacy breach, as well as the status and the write-up. Every change is written to the activity log with the old and the new value. Marking an incident as a possible privacy breach later starts its 30-day assessment from the date it was detected. Once an assessment has been recorded, the flag cannot be taken off, so a record is never lost.',
      'New status "Not an incident", for an event you assessed and ruled out (ISO 27001 A.5.25). You must give a reason, and the decision and reason stay in the activity log. It counts as finished, so it leaves the open counts, and it does not need a root cause or lessons.',
      'Incidents now record when they were first contained (A.5.26). It is set the first time the status becomes Contained and shows on the incident. Incidents logged before this have no contained date, and nothing is added to them.',
      'Closing a High or Critical incident with no root cause or no lessons learned now asks you to confirm first (A.5.27). It does not stop you. Closing an incident from the Update details window now records the closed date, as the Close incident button already did.',
    ],
  },
  {
    version: '1.308.0',
    date: '2026-12-24',
    entries: [
      'Seven new staff training courses. Your Part in the Security Programme covers the three things ISO 27001 Clause 7.3 asks staff to know: the security policy, their own part in it, and what happens if the rules are not followed. Security for Managers and Leaders, Buying and Managing Suppliers, Reporting an Incident and What to Do First, and IT Administrators and Privileged Access are the others for everyone.',
      'Two more for clients who hold the framework: Adopting and Overseeing AI Systems (ISO 42001 clients only) and Privacy: New Projects, Requests and Breaches (ISO 27701 or Privacy Act clients only, with the Australian rules in a module that is marked so it can be swapped).',
      'Each course has the same three ways to deliver it as the existing ones: lessons one at a time with a scenario, a 5-minute quick version, and a printable toolbox talk with a sign-on sheet. Each is mapped to the controls it supports, and none of them sets a review interval for you.',
      'Nothing existing changed. The three original courses, their questions and every training record are exactly as they were. The new courses start with no records until you assign them.'
    ],
  },
  {
    version: '1.307.8',
    date: '2026-12-24',
    entries: [
      'Fixed: a decision or record saved in one window could be lost if a second window saved the same kind of record at the same time. This happened when the setting had never been saved before and both windows were open: the second window\'s change was dropped without any message. Examples are a threat advisory assessment, a security review, an evidence request or an auditor\'s access. Both changes are now kept.',
      'If two windows change the very same entry in different ways, Checkpoint now refuses the second save and tells you to reload, instead of letting one overwrite the other. An entry removed in one window stays removed, and is not brought back by the other window. A plain single value that is a preference (a switch or a number) still takes whatever was saved last. A single value that records a decision or approval (the top management approver, the risk appetite and when it was agreed, the regulatory review record) is refused if another window changed it since yours opened, so one person cannot overwrite another\'s decision.',
      'A save that fails (for example when the connection drops) no longer makes the next attempt treat the other window\'s entries as ones you removed.',
    ],
  },
  {
    version: '1.307.7',
    date: '2026-12-24',
    entries: [
      'Incident titles now stay saved. The short title you typed when you logged an incident was only kept until the page was reloaded, then every incident was listed by its number (for example INC-0003). New incidents now keep their title. For incidents logged earlier, Checkpoint reads the title back from the activity log and shows it. Nothing is changed in your register just by opening it: the title is saved the next time you update that incident, and the activity log records when it was. If the activity log has no title for an incident, or has two different ones, Checkpoint keeps showing the number rather than guess. The title box now stops at 255 characters, the most the register can hold. Use the description for more.',
      'A risk added with the Add risk form now keeps the target rating you chose on it. The form told you the target was set, and the activity log said so, but the target was only saved if you edited the risk afterwards. Risks already added without a saved target are not changed: open the risk, choose Edit and set the target again.',
    ],
  },
  {
    version: '1.307.6',
    date: '2026-12-24',
    entries: [
      'The CIA column on the Risk register was showing blank for every risk. The risks already held their confidentiality, integrity and availability, and it also showed in the risk\u2019s own panel and in the exports. The register simply was not drawing it. It now shows the letters, or a dash where a risk has genuinely not been classified. Nothing saved was changed. The Objectives screen is unaffected.',
    ],
  },
  {
    version: '1.307.5',
    date: '2026-12-24',
    entries: [
      'Checks for a framework you do not hold no longer appear for you. The Statement of Applicability (and its export) no longer lists the Essential Eight administrator checks or the ISO 42001 AI checks as monitoring your controls, and the Integrations page no longer counts them. Nothing about your scan, scores, risks or saved records changes.',
    ],
  },
  {
    version: '1.307.4',
    date: '2026-12-24',
    entries: [
      'An action made from the Add risk form, then deleted or edited before the page was reloaded, was logged as \u201cundefined: its title\u201d. It now reads \u201cAction: its title\u201d. Only the wording of the audit line was wrong; the action itself was always saved as an Action. Lines already written stay as they are, because the audit log is never rewritten.',
    ],
  },
  {
    version: '1.307.3',
    date: '2026-12-24',
    entries: [
      'IS18 annual return readiness report: controls that are not yet fully in place are now called gaps, not departures. In IS18 a departure is something the accountable officer has approved after a risk assessment, so a new agency no longer sees every unfinished control listed as a departure. The report explains the difference.',
      'The same report now says that the Queensland data breach notification line (IS18.5.4) comes from the Information Privacy Act, not from the IS18 policy, and that the control codes are Checkpoint\u2019s own references. It also says the percentages count Checkpoint\u2019s controls and are not how the Cyber Security Unit rates the return.',
      'The report\u2019s "days to 30 September" now counts whole calendar days in your own time zone. It used to read one day short, and on 30 September itself it jumped to next year\u2019s return; it now says the return is due today.',
      'Only clients who hold IS18 see any change. No register or saved record is changed.'
    ]
  },
  {
    version: '1.307.2',
    date: '2026-12-24',
    entries: [
      'A number is never handed out twice. Before, deleting the newest action (say ACT-011) meant the next action you added was also called ACT-011, so the audit log held lines about two different actions under one ID. The same happened in every register (risks, suppliers, assets, incidents, audits and the rest). Now a deleted record\u2019s number is kept, so the next one carries on after it. Nothing is renumbered and no existing record changes.',
      'Progress notes of a deleted action stay as history, and can no longer show up under a different action that would have reused its number.',
    ],
  },
  {
    version: '1.307.1',
    date: '2026-12-24',
    entries: [
      'Sixteen screens still opened with a paragraph of three to seven lines (Board view, Cross-framework mapping, Financial risk analysis, AI systems, Threat intel, Outside view, Frameworks, Auditor guide, Shared evidence, Privacy registers, Security questionnaires, Audit log, Self-test, Trust Center, Auditor pack and AI tools). Each now has one line under its heading, with the rest behind "About this page". A warning or limit stays on the page itself, for example that the financial figures are an estimate, that publishing the Trust Center is your decision, and that the Outside view never means "secure" when it finds nothing. A test now checks every screen in the menu.',
      'Outside view now says clearly when the add-on is not switched on for your organisation, instead of showing a Check now button that did nothing.',
      'ISM: Record who determined the controls. A partly filled record now names every box that is missing, not only the first.',
      'Actions register: on a 1280px laptop screen the table no longer scrolls sideways, a full name such as "Matt Nicholas" reads in the Owner box, and the Complete button is on screen. Priority sits under the type, and the evidence link and Complete share one column. A completed or closed action now has a Reopen button (it saves exactly as changing the status in Edit does, and nothing is deleted).',
    ],
  },
  {
    version: '1.307.0',
    date: '2026-12-24',
    entries: [
      'Outside view now also reads your Azure subscriptions, using the same read-only Azure connection as the Posture scan (no new permission). It flags network rules that let the internet reach remote-access, database or file-sharing ports, SQL servers open to every address, storage accounts that allow public files, web apps that still accept plain HTTP, key vaults open to any network, and lists your public IP addresses so you can confirm each one is needed.',
      'Outside view also checks for old DNS records: a subdomain that still points at a cloud service that has been deleted, which someone else could claim.',
      'Anything Outside view cannot read shows as "Not checked", never as fine. Each finding names its ISO 27001 control and can be raised as an action. If Azure is not connected, Outside view says so and skips it.',
      'The Azure checks follow Microsoft\u2019s published examples but have not yet been run against a real Azure subscription. Treat their first results as unconfirmed.',
    ],
  },
  {
    version: '1.306.0',
    date: '2026-12-24',
    entries: [
      'Dashboard: the first card is now one larger card. It shows the share of applicable controls marked Implemented (the same count as the Statement of Applicability and the Audit ready? screen), says plainly that it is not a forecast of the audit, names the next milestone on your own plan with its date, and has buttons for the plan and for Audit ready?. The other three numbers sit beside it.',
      'Every screen now shows one line under its heading saying what the page is. What you do here, the how-to guides, the words used and the longer introduction are behind "About this page", one click away. Before, a first visit showed a boxed paragraph before any content.',
      'Actions register: on a normal laptop screen the Owner box and the Status list were squeezed to empty boxes, so you could not see who owned an action or its status without clicking. They now show their text and the table fits its card.',
      'Dialogs: when a box in a dialog needs fixing (for example an evidence link that does not start with https://), the message now sits beside that box, the box is marked, and the message scrolls into view. Before, it could appear below the edge of the window, so Save looked like it did nothing.',
      'ISM: Record who determined the controls. Clearing all three boxes now saves, so a mistake can be undone. A partly filled record says which box is missing. If saving fails, the message now says nothing was changed.',
      'Audit ready?: the percentage on the selected framework tab is easier to read.',
    ],
  },
  {
    version: '1.305.0',
    date: '2026-12-23',
    entries: [
      'The short "What this page is" help under each heading now puts each part on its own line, so it reads as three short lines instead of one run-on paragraph.',
      'On Start here and in the Guided build, the "Top management decides" tag is now a small tag beside the item instead of a long empty outline stretched across the row.',
    ],
  },
  {
    version: '1.304.0',
    date: '2026-12-23',
    entries: [
      'New screen, Audit ready?, under Audits & reviews. For each framework you hold it shows what the audit, assessment or review ends in, what it will ask for, what is done, what is missing and who has the work. ISO standards lead to a certificate, SOC 2 to an auditor\u2019s report, Essential Eight, DISP and IRAP to an assessment with no pass mark, and CPS 234 and the Privacy Act to a regulator\u2019s review.',
      'It reads the same records as the Statement of Applicability and the certification checks, so its numbers match theirs. It never says you are ready while anything an assessor would stop on is open, and it says plainly that it cannot judge whether your evidence would satisfy the auditor. Evidence that is a draft nobody has approved does not count as evidence.',
      'Road to certification: when steps show as late because the plan started long ago, "Re-plan from today" dates the remaining steps from today. It never moves your set-up date, a booked audit or the calendar, a Stage 1 target that has already passed is cleared, and the change is recorded in the audit log.',
      'The "Next step" bar is now one short line on most screens; click it to open it. Start here and the Dashboard still show the next step in full.',
      'Generating a policy now tells you first how many controls it will link the draft to and move to In progress, and asks you to confirm. What it does is unchanged.',
      'Privacy Act: a new question in the scope and context questions asks whether the Act is likely to apply to you, using the OAIC\u2019s published tests. It is a screening question, not legal advice, it suggests getting advice when the answer is unclear, and it never switches anything off. The answer shows as a banner on the Privacy Act register.',
      'SOC 2: new clients start with Security only and tick Availability, Confidentiality, Processing Integrity and Privacy in Settings when those are in their report. Existing clients keep their choice. Unticking every optional category is now remembered.',
      'Easier to read and use: the top bar keeps the client name on tablets, and small labels and charts are easier to read on the dark theme.',
      'DISP / IRAP: record who determined which ISM controls apply, when and why. The system security plan and assessor pack now show that record, the reason for each control determined not applicable, and the residual risks the authorising officer accepted, flagging any whose rating has changed since.',
      'IS18 and Right Fit For Risk now have documents to generate: five for IS18 and four for RFFR, offered only to organisations that hold that scheme. Each links to the controls it supports.',
      'One word for one idea: a control with the status Implemented is now called "Implemented" everywhere on the Dashboard and in the registers, instead of sometimes "in place". The public Trust Center keeps its own wording. Stored statuses and exports are unchanged.',
      'Scan suggestions: when every check behind a suggestion passed, Checkpoint no longer offers to move that control backwards. This now covers every framework, and ISO 27001 controls that mix full and partial checks, such as A.5.15 and A.8.7. A check that says Review or Fail still raises it.',
    ],
  },
  {
    version: '1.303.1',
    date: '2026-12-24',
    entries: [
      'Office and PDF reader attack surface reduction rules: when Microsoft Defender has no vulnerability management data for your tenant, the check now says so and where to look, instead of "could not be read". The result is still Manual.',
      'Book certification audit: the checklist in the booking window now shows the note beside a finished check, as the Certification page already did. When your scope answers are in but the ISMS scope document is not yet generated and approved, it says so next to "ISMS scope statement written".'
    ]
  },
  {
    version: '1.303.0',
    date: '2026-12-23',
    entries: [
      'New add-on, Outside view: what someone outside your organisation can see of your domains, from public information only. It checks the domains your Microsoft 365 tenant has verified (your proof they are yours), up to five. Only organisations that hold the add-on see it, under More.',
      'It looks at four things: whether fake email can be sent as you (SPF, DMARC and DKIM), your website certificate and HTTPS, registered names that look like yours (for example a swapped or missing letter, or a different ending), and public subdomains seen in certificate records that may be forgotten.',
      'Each finding says what was found, what to do, and the ISO 27001 control it belongs to. One press raises an action under an open risk you already hold (account takeover, data exposure or undetected attack), due before a certificate expires. Nothing is raised twice, and no new risks are added.',
      'Lookalike names and subdomains can be marked as known once you have looked at them, so they stop showing. A check that could not be completed says so and is never shown as a pass.',
      'It reads public records only. It logs in to nothing, probes nothing and tests no defences, and it is not a penetration test. Staff emails in known breaches and services open to the internet are not checked yet.',
      'ISO 27001-only organisations see no change: the add-on does not appear in the menu or on the Frameworks page unless it is held.'
    ]
  },
  {
    version: '1.302.0',
    date: '2026-12-23',
    entries: [
      'The "Getting to 100%" panel on the Statement of Applicability now counts the same controls as the tiles under it. Before, it also counted controls the register hides, such as Essential Eight levels above your target, so the two disagreed. ISO 27001 is unchanged.',
      'If a scan fails part way, the checks list now shows your last results again instead of staying as grey loading blocks, and a problem in the register steps after the scan can no longer stop the list from drawing.',
      'DISP / IRAP: the ISM controls ASD withdrew in December are marked withdrawn in the Statement of Applicability and no longer counted. One you have already linked evidence or notes to stays on screen with them kept; the rest are hidden. The assessor pack README explains why Checkpoint holds more ISM rows than the pack.',
      'ISO 27001: a scan result that covers a control only in part no longer offers to lower a control you have marked Implemented. A result that says Review or Fail still does, and says why.',
      'The Posture scan page trend now uses the same twelve scans as the Dashboard and says since when, so the two pages agree.',
      'Assets: the "Information unclassified" tile now says it counts information and information locations, and how many assets of any type have no classification, so it no longer looks at odds with the "information assets" line and the tidy-up box.',
      'The Stage 1 checklist now says, when the scope answers are in but the scope document is not yet generated, where that document is listed, so the two entries no longer look contradictory.',
      'Defender alerts: the scan asked Microsoft for alerts using a status name Microsoft rejects, so the alert check always fell back to Secure Score. It now reads untouched and in-progress alerts properly. It only affects tenants with Defender XDR; an unreadable queue is still never a pass.',
      'SOC 2, NIST CSF and IS18: generated documents now link as evidence to the controls they support and move them from Not started to In progress, as ISO 27001 documents already did. SOC 2 gets an Incident Response Plan and NIST CSF a Supplier Security Policy. Nothing is ever marked Implemented for you.',
      'SOC 2 criterion CC6.5 now correctly covers disposal of physical assets and media (it was described as leaver access) and CC6.6 points to network controls. The SOC 2 system description no longer shows \'.html\' in policy names.',
      'IS18, NIST CSF and RFFR: a passing scan check now suggests In progress, not Implemented, because one Microsoft 365 setting is only part of what a control asks for. The guest-account check no longer claims supplier-contract controls.',
      'Privacy Management Plan: access requests are answered within a reasonable period, measured against the OAIC\'s 30-day benchmark, instead of a flat 30-day promise.',
      'Statement of Applicability: controls from Essential Eight, SOC 2, IS18, DISP/IRAP, RFFR, NIST CSF, CPS 234 and the Privacy Act now name their own source instead of saying they were adopted from ISO/IEC 27002. ISM controls ASD withdrew are labelled as withdrawn in the SoA report and the controls export.',
      'ISO 27001 Information Security Objectives and Metrics document: adds one statement that each objective records which of confidentiality, integrity or availability it protects. It appears when the document is next generated; approved documents do not change.',
      'Saving: if SharePoint keeps a new record but the reply is lost, the retry now finds its own earlier row instead of reporting the number as already used, so a second try cannot create a duplicate.'
    ]
  },
  {
    version: '1.298.0',
    date: '2026-12-23',
    entries: [
      'Essential Eight: two new scan checks on administrator accounts, shown only to clients with Essential Eight. "Administrator accounts have no mailbox licence" (ISO A.8.2) looks for admins who can send and receive email. "No administrator account unused for 45 days" (ISO A.5.18) looks for admins who have not signed in for 45 days, which is ASD\'s limit.',
      'Essential Eight: each check covers its level in part. The mailbox check supports the first level of restricting administrative privileges, and the 45-day check supports the second. A pass suggests In progress and you confirm the rest. Neither proves that web browsing is blocked or that access is revalidated every 12 months.',
      'Both checks read only people who currently hold a role that can change something (Global Reader counts). Directory Readers and guest roles are ignored, as are applications. If a group holds an administrator role its members are not read, so the result shows Review and names the group. People who are eligible through PIM but have not activated are not seen. Emergency (break-glass) accounts often show as unused, so confirm each one before acting.',
      'The mailbox check counts only Exchange Online mailbox licences (Plan 1 and Plan 2). Other Exchange services that come with many licences are ignored, and one it does not recognise shows Review with its plan id. An administrator with no sign-in recorded for over 45 days is flagged, and says so.',
      'Clients without Essential Eight see no change: both checks write nothing and do not count towards their score.',
      'Calendar invites for audit interviews now handle semicolons in the audit scope and notes correctly. Before, a semicolon could make the text show oddly in some calendar apps.',
      'Small tidy-ups behind the scenes: screen names and audit line lookups are checked more strictly. Nothing changes on screen.',
      'DISP / IRAP: the scan now suggests a status for 38 of the 1,064 ISM controls. Two are full links (SPF is ISM-0574 and DKIM is ISM-0861). The other 36 are partial: a pass suggests In progress and never Implemented, because an ISM control asks for more than one setting shows. You confirm or dismiss each suggestion, one at a time or all at once.',
      'DISP / IRAP: the assessor pack uses the scan when it rates evidence. A passing full link is rated Fair, a part-covering link is Poor, and a failing scan is marked as contradicting the control. A scan never rates evidence above Fair.',
      'The other ISM controls stay self-reported: policy, people, physical and design controls have no live setting to read.'
    ]
  },
  {
    version: '1.297.0',
    date: '2026-12-23',
    entries: [
      'ISO 27701: fourteen documents the organisation already generates now carry privacy wording when the privacy module is held: context, risk (including risk to the people the information is about), competence, communication, document control, operational planning, nonconformities, change planning, roles, incident response (personal information breaches), suppliers, classification, secure development and backups. ISO 27001-only organisations see these documents exactly as before.',
      'ISO 27701: the PII Processor Obligations Policy now covers giving customers the information they need, helping with individuals\u2019 requests, temporary files and transmission. The rights procedure now covers identity checks, complaints and the obligations owed to individuals, and the record of processing procedure covers minimisation objectives.',
      'ISO 27701: the Stage 1 and Stage 2 booking checklist now asks for a privacy scope that names personal information and the PII role, privacy risks with an owner and treatment, the core privacy documents for the role (a processor is not asked for the controller\u2019s consent and rights documents), and a record of processing in use. Clause 9.1 reads the privacy registers (record of processing, requests from individuals) instead of the Microsoft scan. A privacy audit is filed on the ISO 27701 Clause 9.2, and a privacy audit counts towards the booking checklist.',
      'ISO 27701: the International PII Transfer Policy now leads with the Australian Privacy Principles (APP 8) before other transfer mechanisms. Privacy documents no longer point to AI documents the organisation was never given.',
      'DISP / IRAP: an assessor pack in one download (Settings, Frameworks, Assessor pack). It holds the system security plan annex as a spreadsheet in the layout ASD publishes for the current ISM (same columns, same order, same drop-down words), an evidence index, and the plan of action and milestones. A CSV copy of the annex is included too. A blank cell means nothing is recorded.',
      'DISP / IRAP: the evidence index rates each implemented control by ASD\u2019s four levels of evidence quality. A document or a written statement is rated Poor, because it shows a control exists and not that it works, and the index says what stronger evidence to add. Checkpoint never rates evidence Good or Excellent. The assessor decides.',
      'DISP / IRAP and RFFR: ISO 27001 and other frameworks no longer give an ISM control a suggested status, shared evidence or a head start. ISO 27001 does not meet the ISM, and a cross-reference is not evidence. Nothing changes for ISO 27001 clients.',
      'The pack is not an assessment. The IRAP assessor decides what is tested and must not have helped prepare the system.',
      'ISO 42001 Statement of Applicability: a new card, Controls beyond Annex A, where you record any control you apply that Annex A does not cover and the risk it treats, or that none were needed. It prints in the Statement of Applicability, and the certification booking checklist shows it as advice. Only ISO 42001 clients see it.',
      'ISO 42001: the AI scope questions ask where AI concerns are reported (a mailbox, a form or a named person), and the AI Concerns and Incidents Procedure now says so. Until it is answered the document shows a to-be-completed note. The AI Risk Management Framework and AI Objectives and Metrics documents now open with a short plain-English explanation and three examples.',
      'ISO 42001: the AI System Impact Assessment document now says, when you choose it in Documents, that it is the procedure and not the assessment form, and that each AI system\u2019s own assessment is completed under AI systems.',
      'Booking a certification audit: the checklist now wraps so you can read what to do, and for ISO 42001 and ISO 27701 the message reads \u201cNot ready to book Stage 1 yet. Do these first\u201d. A stray double full stop at the end is gone (ISO 27001 wording is otherwise unchanged).',
      'A client that does not hold ISO 27001 no longer reads about the 93 ISO 27001 controls at the top of its own Statement of Applicability and clauses pages. Regenerate and re-approve the AI documents you use; ISO 27001 clients are unchanged.'
    ]
  },
  {
    version: '1.294.0',
    date: '2026-12-23',
    entries: [
      'Essential Eight: a scan can no longer suggest that a maturity level is met. Every check now covers a level in part, so a pass suggests In progress and you confirm the rest. Before, passes on application control, macros, patching and MFA suggested Implemented, but none of those checks can see everything the level asks for (third-party services, user profile folders, scan frequency and so on).',
      'Essential Eight: the global administrator count is no longer used as evidence for restricting administrative privileges, because it does not speak to any requirement in the maturity model.',
      'Essential Eight: the unified audit log check now counts, in part, toward central logging of privileged activity and sign-ins (ML2).',
      'Essential Eight: the requirement wording and guidance for every maturity level is checked against ASD\'s Essential Eight maturity model (November 2023) and corrected where it was out of date. Examples: patch scanning and timeframes, macro levels 2 and 3, application control rule validation (an ML2 requirement, not ML1), privileged access (12 months, 45 days) and MFA.',
      'Essential Eight: levels you already hold show the corrected wording straight away. Their status, owner and evidence are not touched.',
      'Essential Eight: tenants with Essential Eight on see a notice in Regulatory updates saying the wording changed and asking them to recheck levels marked Implemented. No status is changed for them.',
      'Essential Eight: the "what the scan cannot see" list is rewritten against the maturity model for application control, administrative privileges and MFA.'
    ]
  },
  {
    version: '1.291.0',
    date: '2026-12-23',
    entries: [
      'DISP / IRAP: the system security plan is now written from your real system. Scope & context has a new last step for DISP / IRAP clients that asks for the system name, the highest classification it handles, what it is for, the boundary, the users and connected systems, the security architecture, how information moves through it, the system owner and the authorising officer. Nothing is made up for you. An unanswered question shows as \u201c[To be completed]\u201d in the plan.',
      'DISP / IRAP: four new documents the ISM expects, offered to DISP / IRAP clients only. A cyber security incident response plan for the system (covering each point ISM-0043 lists), a change and configuration management plan, a continuous monitoring plan and a cyber security strategy. Frequencies come from your settings, not from the document.',
      'DISP / IRAP: the assessor findings section of the system security plan is now headed Plan of action and milestones, and the plan notes that the IRAP assessor must be someone who did not help prepare the system.',
      'Nothing changes for ISO 27001 clients: these questions and documents appear only when DISP / IRAP is switched on.'
    ]
  },
  {
    version: '1.290.1',
    date: '2026-12-23',
    entries: [
      'ISO 42001: fixes from a full read of the AI documents as a Stage 1 auditor would. The AI System Lifecycle Policy and the AI Data Governance Policy each gain a statement on bought-in AI, so a client that only uses Copilot or ChatGPT is not promising testing it cannot do. The AI Acceptable Use Policy now names the AIMS manager like every other AI document. The supplier procedure and the acceptable use policy agree on when an unassessed tool may be tried. The AI Policy and impact assessment agree on trials. The concerns procedure now asks for a root cause and lessons learned, matching the AI incidents check. AI objectives must be communicated. The risk framework analyses consequences for individuals and society.',
      'ISO 42001 Statement of Applicability: an included control with no recorded risk now says it is adopted as part of the AI management system, not as ISO/IEC 27002 good practice. AI documents no longer list related documents the client does not hold, such as privacy procedures for a client without a privacy module. Controls that cite the EU AI Act now say these references are not legal advice. Generated documents do not change by themselves: regenerate and re-approve the ones you use. ISO 27001 is unchanged.'
    ]
  },
  {
    version: '1.290.0',
    date: '2026-12-23',
    entries: [
      'ISO 27701: scan results and ticked ISO 27001 controls no longer attach evidence to, or suggest a status for, the privacy process controls (Tables A.1 and A.2), such as records of disclosures or temporary files. The shared security controls (Table A.3) still follow their ISO 27001 twins.',
      'ISO 27701: the Statement of Applicability no longer gives "good practice (ISO/IEC 27002)" as the reason for a privacy control; it asks for the reason it applies to your PII role.',
      'ISO 27701: wrong cross-references corrected (lawful basis and transfers no longer point at Defence controls) and Privacy Act principles added to the privacy controls. Scan panels on privacy controls show only checks that bear on them.',
      'ISO 27701: guidance wording corrected (30-day access period, training refresh interval).'
    ]
  },
  {
    version: '1.286.0',
    date: '2026-12-23',
    entries: [
      'ISO 42001: two new checks, for tenants with the module. AI suppliers have a current assessment: every vendor named on an AI system, and every supplier that says it uses AI, needs a supplier record that has been reviewed and is not overdue. AI incidents are closed with a cause: AI-related incidents need a root cause and lessons learned when closed. Both read only your own Checkpoint registers, so they need no new Microsoft permission, and both show as Manual until there is something to measure.',
      'ISO 42001: the new incident form offers an AI system category. An incident also counts as an AI incident if it names a system from your AI systems register. ISO 27001 tenants do not see the new category or the new checks.'
    ]
  },
  {
    version: '1.285.0',
    date: '2026-12-23',
    entries: [
      'ISO 42001: the internal audit, management review, corrective action, competence, communication, document control, context, operational planning and change planning documents now include a paragraph on the AI management system when the ISO 42001 module is licensed. Without it they read as before. The risk framework and AI objectives now point to Annex B and Annex C of the standard.',
      'ISO 42001: the Stage 1 and Stage 2 booking checklist now asks for the things an AI management system auditor asks for first. An approved AI Policy, AI systems in the register, and a current impact assessment for each one. It counts only AI risks as the AI risk assessment, so risks from your ISO 27001 register no longer count for ISO 42001. The wording says AIMS instead of ISMS. ISO 27001 is unchanged.'
    ]
  },
  {
    version: '1.284.0',
    date: '2026-12-23',
    entries: [
      'ISO 42001: the AI Policy now covers everything Clause 5.2 asks for. It adds the framework for AI objectives, the commitment to meet applicable requirements, the commitment to continual improvement, and how the policy is communicated and made available to interested parties.',
      'ISO 42001: the AI Risk Management Framework now says the controls are compared with Annex A, a Statement of Applicability records each control with its justification, the treatment plan and residual risk are approved by management, and assessments are repeated at planned intervals and when something significant changes.',
      'ISO 42001: the impact assessment process now considers foreseeable misuse, the technical and societal setting and the jurisdictions that apply, and says when results are shared with interested parties. AI objectives now record the resources they need.',
      'Documents you have already generated do not change by themselves. Regenerate these four to pick up the new wording, and approve them again.'
    ]
  },
  {
    version: '1.283.0',
    date: '2026-12-23',
    entries: [
      'ISO 42001: every control now has guidance for organisations that only use bought-in AI tools such as Copilot, ChatGPT, Claude and Gemini, including the controls that may not apply and why. The Azure examples are marked as examples.',
      'ISO 42001: the impact assessment check now uses your document review interval (Settings) instead of a fixed twelve months.',
      'ISO 42001: two new documents you can generate, the AI Concerns & Incidents Procedure and the AI Supplier Assessment Procedure.',
      'ISO 42001: the link on AI controls now says "Open Microsoft reference" where it opens documentation rather than an admin portal.'
    ]
  },
  {
    version: '1.282.0',
    date: '2026-12-23',
    entries: [
      'ISO 42001: the "Latest scan signal" on an AI control now shows only scan results that speak to it. Before, the information security policy, business continuity, supplier and general training checks appeared under AI controls such as the AI policy, which could read as evidence the AI policy was in place.',
      'ISO 42001: three ISO 27001 controls now point to the right AI controls. Event reporting (A.6.8) points to AI.3.3 and AI.8.3, security testing (A.8.29) to AI.6.2.4, and secure development (A.8.25) to AI.6.1.3.',
      'ISO 42001: the AI policy review guidance (AI.2.4) no longer says "annually at minimum". It says to review at the interval your organisation has set.'
    ]
  },
  {
    version: '1.281.1',
    date: '2026-12-23',
    entries: [
      'A control or clause status change that SharePoint does not accept straight away now stays on screen and in the "not saved" banner until it saves. In 1.281.0 a control status went back to the old one, and the banner then cleared without saving the change.',
      'A status change you make by hand is written to the audit log when it saves, not before.'
    ]
  },
  {
    version: '1.281.0',
    date: '2026-12-22',
    entries: [
      'Fixed a "Sync issue" error that appeared when two changes to the same Statement of Applicability control or management system clause were saved at the same moment (for example an approved document and the automatic clause check, or a status change during a scan). Saves to one row now go one after another, and if SharePoint still says the row changed in that instant, Checkpoint checks it against your change and tries once more. Nothing is overwritten: if someone else changed the same field, you are told, as before.',
      'A control status change that fails to save is no longer written to the audit log, and the screen goes back to the saved status.'
    ]
  },
  {
    version: '1.280.0',
    date: '2026-12-22',
    entries: [
      'Four new checks, the last for this round, no new permissions. Ordinary users registering apps or creating tenants. The admin consent request workflow (on, with reviewers). Technical and security contacts set, on your own domains. Azure basics for tenants that connect Azure: Defender for Cloud plans, storage accounts open to the public, and network rules that expose SSH or RDP to the internet. With no Azure access the Azure check shows Not checked. None proposes a risk. Each maps to an ISO 27001 control (A.5.15, A.5.19, A.5.24, A.8.9, A.8.20) and, because each sees one setting only, a pass suggests In progress on the Statement of Applicability, never Implemented.',
      'The application patching, operating system patching and attack surface reduction checks now feed the ISO 27001 Statement of Applicability (A.8.8 and A.8.7). The attack surface reduction check covers Office and PDF rules only, so a pass suggests In progress.',
      'MFA registration now names the people who have not registered and counts them first ("2 of 5 users"). When MFA is already required of everyone, unregistered staff are a Review, not a Fail. An administrator who cannot complete MFA still fails.',
      'Self-service password reset is clear only when it is turned on for everyone. Turned on for some staff shows Review and says how many.',
      'Break-glass accounts under Security defaults show Not checked, because there are no Conditional Access policies to read.',
      'A Secure Score result found by name only now says so at the start of the note and explains why it cannot clear the check.',
      'Privileged role counting is fixed: Microsoft only says which roles are privileged on its preview (beta) service, so changes to ordinary roles (including the default User role) were counted. The role changes and PIM checks now read it there.'
    ]
  },
  {
    version: '1.279.0',
    date: '2026-12-22',
    entries: [
      'Posture scan accuracy fixes, no new permissions. One new check: cross-tenant access settings (Identity). It shows Review while the settings are still Microsoft defaults, and proposes no risk. A Secure Score control found only by name can no longer mark a check clear. At best it shows Review. This stops data loss prevention showing clear when the only policy is in test mode.',
      'With no devices enrolled, the device, check-in, compliance policy and Defender coverage checks show Not checked and propose no risk, instead of Review.',
      'Privileged role changes now count only roles Microsoft marks as privileged. The incident queue now includes incidents someone has picked up, and the overdue test applies only to ones nobody has picked up.',
      'Access reviews are clear only when a review is running or has completed. A review that is set up but never started shows Review.',
      'Plainer wording for break-glass accounts under Security defaults, password reset readiness, SharePoint sharing, and the note on checks that stopped answering after a Checkpoint update.'
    ]
  },
  {
    version: '1.278.0',
    date: '2026-12-22',
    entries: [
      'New check: privileged roles need MFA and a time limit to activate. It reads the Privileged Identity Management role settings for the main privileged Entra roles, which exist whether or not anyone holds an eligible assignment. It needs one new read-only permission, RoleManagementPolicy.Read.Directory, and shows Not checked until that is granted.',
      'Two new Intune checks. Windows update rings: whether an update ring or feature update profile manages Windows updates. Enrolment: whether enrolment is restricted or automated with Autopilot, not left on defaults. With no devices enrolled both show Not checked and propose no risk. The enrolment read needs one new read-only permission, DeviceManagementServiceConfig.Read.All, on the sign-in and the monitor app.',
      'Device configuration now also counts Settings Catalog policies. Microsoft only publishes those in preview, so if that read fails the check behaves as before.',
      'An app Microsoft publishes is recognised by its exact app ID when its owner tenant is one Microsoft does not document (Graph Explorer), without trusting everything that tenant owns.',
      'The leaver check and the incident queue check show Not checked, and propose no risk, when there is nothing to assess (no disabled accounts; an empty queue with no devices enrolled).',
      'The high-privilege app grants check now names Checkpoint itself separately. It is matched by the app ID the scan runs as, never by name. Its admin-consented grants are listed with their scopes and a plain statement that they are write access, and are not counted as third-party risk. A grant that one user consented to is still counted.'
    ]
  },
  {
    version: '1.277.0',
    date: '2026-12-22',
    entries: [
      'Apps owned by either of Microsoft\'s two tenants are now left out of the third-party OAuth counts. Before, only one was recognised, so some Microsoft apps still counted. An app is recognised by its owner tenant ID, never by its name, and an owner that cannot be read is still counted.',
      '"Departed accounts fully offboarded" now shows Review when there are no disabled accounts, because an empty list does not show how leavers are handled. It no longer suggests Return of assets (A.5.11) as Implemented.',
      '"Compliance policies configured for the device fleet" shows Review, not Fail, when no devices are enrolled yet.',
      'The information security policy check now says the policy itself is approved.',
      'An empty Defender incident queue shows Review, not Pass, when no devices are enrolled in Intune, because there is nothing for Defender to watch.',
      'Each area heading on the posture scan now always shows how many checks are clear.'
    ]
  },
  {
    version: '1.276.0',
    date: '2026-12-22',
    entries: [
      'Apps owned by Microsoft itself (such as Graph Explorer or SharePoint Online Web Client Extensibility) are no longer counted as risky third-party OAuth grants. They are mentioned in the note instead, so a Microsoft tool you tried does not turn the check into a Fail.',
      'A Secure Score match made by name (data loss prevention, email forwarding and similar) can now show Review at worst, never Fail, because a name match is a weak signal. A check that matches an exact Secure Score control can still Fail.',
      'The information security policy check only passes when the information security policy itself is approved, not just any one approved document.',
      'Guest access and app consent show Manual when Microsoft does not return the setting, and Review when any staff member can invite guests or a custom consent policy is in use.',
      'The scheduled Azure monitor no longer guesses patching, macros, application control, alerts and encryption from Secure Score. The signed-in scan answers those from Defender data, so the two no longer disagree and raise false drift alerts.',
      'The changed-since-last-scan card also says so when the earlier scan was made on a version that did not record one.'
    ]
  },
  {
    version: '1.275.0',
    date: '2026-12-22',
    entries: [
      'Conditional Access checks are stricter about what a policy covers. "MFA for all users" shows Review when the policy covers only some apps, some locations, some platforms, or lets another control replace MFA. "Legacy authentication blocked" now needs a block that covers all users and all apps. "Phishing-resistant MFA for privileged roles" only passes when the authentication strength is provably phishing-resistant (passkeys, Windows Hello or certificates).',
      'Fixed: users Microsoft marks as confirmed compromised are now counted, and fail the risky users check straight away. Before, only "at risk" users were counted.',
      'Fixed: dormant accounts no longer counts accounts created in the last 90 days, and uses the newest of the three sign-in times, so a recent mobile or token sign-in is not missed.',
      'Fixed: the privileged roles (PIM) check now counts only roles Microsoft marks as privileged, instead of every role assignment.',
      'Changed: a Purview DLP policy now shows Review, not Pass, because Microsoft returns only the policy name and not whether it is enforced or only simulating. The note asks you to confirm it is turned on.',
      'Defender for Identity now says plainly when the tenant has not been onboarded to it (open security.microsoft.com, Identities), or when Microsoft refused the read and the permission needs consent. An empty MFA registration report is described as Microsoft\'s report not having filled in yet, not as a fault.',
      'The "changed since the previous scan" card now says when Checkpoint itself changed between the two scans, because some moves can then come from an improved check rather than your tenant.',
      'A proposed risk built only from Review findings is rated one likelihood step lower than a Fail would be, so it is no longer Critical on a template\'s fixed numbers.'
    ]
  },
  {
    version: '1.274.0',
    date: '2026-12-21',
    entries: [
      'Fixed: the mobile app protection check passed when a policy existed but was assigned to nobody. It now counts only policies assigned to users or groups, and says so when none are.',
      'Fixed: Secure Score based checks (email forwarding, data loss prevention, encryption and others) always showed 0% and Fail, because Microsoft gives the points earned but not the maximum on the same record. Checkpoint now reads the maximum from the control profile, and shows Manual if it still cannot be worked out. The scheduled Azure monitor has the same fix.',
      'Fixed: a check that could not be measured (Manual) no longer proposes a risk. Before, a tenant with no devices was offered critical laptop and account risks. Training, backup, supplier, policy, audit review and incident lessons still propose when Checkpoint holds no records, because that is a real gap. Patch currency is Manual when Defender has no onboarded devices, instead of Pass.',
      'Fixed: checks Checkpoint could not answer (Manual) no longer count as Clear. The scan page now shows a separate Not checked count in the tiles, the filter and each area heading, so "Privacy: 2 clear" can no longer hide an unanswered check.',
      'Fixed: attack surface reduction rules show Manual, not Review, when Defender\'s configuration data could not be read. Endpoint protection shows Review, not Fail, when Defender has seen no devices at all (a new tenant, or another endpoint product in use), with wording that says what to do.',
      'Fixed: the retention labels note no longer says labels are "published". Microsoft does not tell us that, so it says how many labels were found and where to confirm publication. A label with no end-of-retention action still shows Review, with wording that says keeping records forever is fine if it is deliberate and recorded.'
    ]
  },
  {
    version: '1.273.0',
    date: '2026-12-21',
    entries: [
      'Five of the newer Microsoft checks now propose a risk and actions when they find a problem, in plain words: weak sign-in methods still allowed, staff able to approve apps themselves, wide-open guest invitations, no mobile app protection policies, and apps flagged as risky by Entra ID Protection. They join the existing business risks (staff accounts taken over, third-party apps, lost or insecure devices), so the register does not grow by five.',
      'Left as notes on purpose, with no proposed risk: Defender for Identity health, eDiscovery, DLP policies and Conditional Access locations. They show what is or is not set up for the signed-in account, which is not proof of a gap.',
      'Coverage notes no longer tell you to consent a permission when Microsoft says the Defender account is not provisioned yet. They say to open security.microsoft.com once as a Global Administrator.'
    ]
  },
  {
    version: '1.272.0',
    date: '2026-12-21',
    entries: [
      'Two new checks. Purview DLP policies: whether any Microsoft Purview data loss prevention policy applies to the signed-in account, read directly instead of guessed from Secure Score (Microsoft 365 E3 or E5). eDiscovery: whether eDiscovery cases are tracked and none has been left open for over a year, which can keep data on hold longer than needed (A.5.28, A.5.33). Both are Manual without the licence or permission. The monitor app needs one new read-only permission, eDiscovery.Read.All.',
      'When Microsoft refuses a read for a feature you are licensed for (a 401 or 403), the coverage note now says the permission has probably not been consented yet and how to fix it, instead of only suggesting the licence is still starting.',
      'Changed: a tenant with no retention labels now shows Review instead of Fail, the same as sensitivity labels. Records can be kept and deleted by other means, so having no labels does not on its own mean the control is unmet.'
    ]
  },
  {
    version: '1.271.0',
    date: '2026-12-21',
    entries: [
      'Two new checks. Mobile app protection: whether Intune has app protection policies for both iOS and Android, so company data in mobile apps is protected on unmanaged phones. Risky apps: whether Entra ID Protection (Entra ID P2, included in Microsoft 365 E5) flags any app or service principal as risky, with confirmed compromised or high risk shown as Fail. Both are Manual without the licence or permission. The monitor app needs two new read-only permissions, DeviceManagementApps.Read.All and IdentityRiskyServicePrincipal.Read.All.'
    ]
  },
  {
    version: '1.270.0',
    date: '2026-12-21',
    entries: [
      'New check: Defender for Identity sensor health (Microsoft 365 E5). Checkpoint reads the sensors on your domain controllers and any open health issues. An unhealthy sensor can stop detecting attacks, so open issues show as Review, and high-severity ones as Fail. A tenant with no sensors, no licence or no permission shows Manual. The monitor app needs one new read-only permission, SecurityIdentitiesHealth.Read.All.'
    ]
  },
  {
    version: '1.269.0',
    date: '2026-12-21',
    entries: [
      'Fixed: the retention labels and sensitivity labels checks asked Microsoft to return only some properties. Microsoft refuses any query options on both of those addresses (tested directly against your tenant), so both now use a plain request. A tenant where no label policy is published to the signed-in account shows Review with a plain note, not an error.',
      'When Microsoft answers with a web page instead of data (for example a 403), Checkpoint now says plainly that a permission or administrator consent is missing, instead of showing the page text.'
    ]
  },
  {
    version: '1.268.0',
    date: '2026-12-21',
    entries: [
      'Fixed: the sensitivity labels and retention labels checks asked Microsoft for properties that do not exist on those records (isEnabled and labelStatus), so Microsoft rejected the whole request. They now ask for the right ones (isActive and isInUse), so both checks can read your labels.',
      'Fixed: the app registration publisher list asked for a property Microsoft does not list on that record. It now uses the verified publisher only.',
      'A tenant with no sensitivity labels published now shows the encryption check as Manual, with a note to publish labels or confirm encryption another way. It no longer counts against you.',
      'New release gate: the Microsoft address check now also checks every property named in a query against Microsoft\'s own list, so a wrong property name fails before release.'
    ]
  },
  {
    version: '1.267.0',
    date: '2026-12-21',
    entries: [
      'Fixed: the retention labels check sent a query Microsoft does not allow on that address, so it always failed and was blamed on licence timing. The query is fixed, and a rejected query is now reported as a Checkpoint problem, never as a licence answer.',
      'Fixed: a tenant with sensitivity labels licensed but none published to the signed-in account was shown as "Licensed, not ready". It now reads as available and reports that no labels are published.',
      'The scan coverage line now separates data sources that need a licence or access from those that are licensed but not answering yet.'
    ]
  },
  {
    version: '1.266.0',
    date: '2026-12-21',
    entries: [
      'Four new Microsoft checks, with no new permission: strong sign-in methods (passkeys, Authenticator or certificates on, text and voice codes off), whether users can approve apps themselves, whether guest access and guest invitations are limited, and whether Conditional Access uses named or trusted locations. Each one says exactly where to change it in Entra ID. If the scan cannot read a setting, the check is Manual, never a failure.'
    ]
  },
  {
    version: '1.265.0',
    date: '2026-12-21',
    entries: [
      'Checkpoint now reads which Microsoft 365 licences the tenant holds, so it can say the right thing. A tenant with Microsoft 365 E5 is no longer told it "needs Entra ID P1", and a feature the tenant does hold is no longer shown as "Not licensed" when Microsoft simply has not returned data yet (a new licence can take up to a day). That case now shows "Licensed, not ready".',
      'A feature the tenant is not licensed for now says so plainly ("Not licensed: needs Microsoft 365 E5 ..."), is marked Manual, and no longer proposes a risk for a product the client has not bought.',
      'The break-glass account check no longer fails when Security defaults is on. It explains that Security defaults covers the accounts and cannot be used with Conditional Access.',
      'The insider risk check no longer proposes a risk of its own. It reports Not licensed, Manual, Review or Pass only.',
      'The "stopped answering" note on the Dashboard no longer blames a lost licence when checks only moved because Security defaults is on.'
    ]
  },
  {
    version: '1.264.0',
    date: '2026-12-21',
    entries: [
      'Fixed: a tenant that uses Security defaults but still has Conditional Access policies that are report-only or switched off (for example after trying them out) was shown as failing MFA and legacy authentication. Checkpoint now looks at which policies are actually On, so Security defaults is counted when nothing is enforcing.',
      'New check: insider risk. If you use Microsoft Purview Insider Risk Management with Adaptive Protection (Microsoft 365 E5 or E5 Compliance), Checkpoint now checks that a Conditional Access policy actually acts on insider risk levels. It counts only policies that are On, and tells you when the policy exists but is still report-only. It reads the Conditional Access policies Checkpoint already reads, so there is no new permission. It supports ISO 27001 Annex A 8.16 (monitoring activities) and 8.12 (data leakage prevention). Without a policy like that it shows Manual and is left out of your score, so it never counts against you; a policy that is still report-only shows as Review.'
    ]
  },
  {
    version: '1.263.0',
    date: '2026-12-21',
    entries: [
      'Fixed: on a tenant with no Conditional Access policies and Security defaults on, the scheduled monitor left \u201cRisk-based Conditional Access enforced\u201d with no answer at all. It now shows Manual, saying it needs Entra ID P1 and P2.'
    ]
  },
  {
    version: '1.262.0',
    date: '2026-12-20',
    entries: [
      'Fixed: a Microsoft 365 tenant without Entra ID P1 cannot create Conditional Access policies, and Checkpoint used to show every Conditional Access check as a failure. Checkpoint now also reads Security defaults, which is Microsoft\u2019s free MFA for all users and block on legacy sign-in. When there are no policies and Security defaults is on, \u201cMFA enforced for all users\u201d and \u201cLegacy authentication blocked\u201d pass, and the checks that need policies (managed device, sign-in frequency, Terms of Use, Defender session control) show Manual with \u201cNeeds Entra ID P1\u201d. When there are no policies and Security defaults is off, the two failures now say how to fix it: turn Security defaults on, or license P1 and create policies. No new Microsoft permission is needed.'
    ]
  },
  {
    version: '1.261.0',
    date: '2026-12-20',
    entries: [
      'Fixed: on a Microsoft 365 tenant that has never had Microsoft Priva, the scheduled monitor showed the subject rights requests check as a failure to read (Microsoft answers \u201chost not found\u201d). It now shows Manual, the same as the browser scan, and the pre-release Microsoft test treats it as a licence gap.'
    ]
  },
  {
    version: '1.260.0',
    date: '2026-12-20',
    entries: [
      'Fixed: on the Posture scan Coverage card, Privileged Identity Management, Intune and Purview retention labels were shown as \u201cCould not check\u201d with advice to contact Compliance365 support, when Microsoft was really saying the tenant does not have the licence. They now show as Not licensed, and the related checks are Manual, like the other licence gaps. A request Microsoft rejects for any other reason still shows as \u201cCould not check\u201d.'
    ]
  },
  {
    version: '1.259.0',
    date: '2026-12-20',
    entries: [
      'Fixed: four Microsoft checks were asking Microsoft for the wrong thing, found by testing against a real Microsoft 365 tenant. Access reviews asked for more rows than Microsoft allows, subject rights requests asked for a field that does not exist (the due date is now the internal due date Microsoft records), and Defender incidents asked for more rows than Microsoft allows. Each would have shown as \u201cnot readable\u201d on a tenant that has the licence.',
      'Fixed: the scheduled monitor could not read privileged role assignments (PIM) because of the language header it sent to Microsoft. It now sends a normal one. If the segregation-of-duties check cannot read role membership, it now says why.',
      'Fixed: on a tenant without Intune, Defender XDR or similar, the scheduled monitor now marks those checks Manual (as the browser scan already did) instead of Review.',
      'Changed: the monthly real-tenant test now ignores checks that need the client\u2019s own registers, treats licence gaps as expected, and flags any other Microsoft refusal as a fault.'
    ]
  },
  {
    version: '1.258.0',
    date: '2026-12-18',
    entries: [
      'New: the Regulatory updates card on the Dashboard now covers the December 2026 Information Security Manual (published 3 December). For DISP/IRAP and RFFR clients it explains the new fixed deadlines for fixing vulnerabilities, daily asset discovery, and the new controls for build pipelines, DNSSEC and AI, with actions you can raise. Nothing changes in your data or settings.'
    ]
  },
  {
    version: '1.257.0',
    date: '2026-12-16',
    entries: [
      'Fixed: when a Checkpoint update asks for one new Microsoft permission, Setup health no longer shows a red \u201cfailing\u201d result and no longer sends a \u201csetup needs attention\u201d alert. Checkpoint keeps working; it now shows an amber warning, and only the check that uses the new permission shows Manual until a Global Administrator grants admin consent (Settings, Setup health, Grant admin consent). Losing sign-in or the SharePoint lists permission is still a failure.'
    ]
  },
  {
    version: '1.256.0',
    date: '2026-12-16',
    entries: [
      'Fixed: \u201cCheck past self-approvals\u201d on the Audit log could miss approvals it should list. Approving a policy first asks the approver to confirm its practices, and that confirmation was counted as writing the policy. It now counts only when the approver removes a statement, so Raised by stays with the person who wrote the version or asked for the approval.'
    ]
  },
  {
    version: '1.255.0',
    date: '2026-12-16',
    entries: [
      'If Microsoft ever rejects how a posture scan asks for something (an address it does not serve, or a permission Checkpoint has not asked for), the scan now says so on screen and Compliance365 is sent the details automatically. Every release is also checked against Microsoft\u2019s published list of addresses and against a live Microsoft 365 tenant before it reaches you.'
    ]
  },
  {
    version: '1.254.0',
    date: '2026-12-16',
    entries: [
      'Fixed: \u201cRaised by\u201d (segregation of duties, ISO 27001 A.5.3) named whoever first created a policy or risk, not who wrote the version being approved. When one person generated the policy templates and a colleague later revised them and asked for approval, the independent approver was told \u201cYou are authorising your own work\u201d and the audit log recorded a self-approval. Raised by is now the person who made the current version or asked for the approval. The self-approval check itself is unchanged.',
      'New on the Audit log: \u201cCheck past self-approvals\u201d lists approvals recorded as self-approvals where someone else actually raised the version, and lets you record a correction for each. Corrections are new audit entries; the original entries are never changed.',
      'Fixed: the posture scan showed Microsoft Purview sensitivity labels as \u201cNot licensed\u201d even on plans that include them, such as Microsoft 365 Business Premium. Microsoft offers label listing on its beta Graph address only, and Checkpoint was using the standard one. The scan now uses the right address and asks for one more read-only permission, InformationProtectionPolicy.Read.',
      'When Microsoft 365 rejects a licence check outright, Checkpoint now shows \u201cCould not check\u201d instead of \u201cNot licensed\u201d, because a rejected request says nothing about your licences.'
    ]
  },
  {
    version: '1.253.0',
    date: '2026-12-12',
    entries: [
      'Owner and MSP console only; nothing changes in your own Checkpoint. The Clients tab now has search, filters for status and health, sorting and paging, so a long list of clients stays quick to use.',
      'New \u201cNeeds attention\u201d tab: one list of overdue payments, renewals coming up, failing or out-of-date syncs, clients who have gone quiet and unread error reports, with the most urgent first.',
      'A failed sync no longer looks like a fresh one. Each client now shows when it last succeeded and, separately, when it was last tried and what went wrong.',
      'Lists are read with a safety limit. If a list is ever too large to read in full, the console now says so instead of quietly showing part of it. Old acknowledged error reports can be tidied away from the Errors tab.'
    ]
  },
  {
    version: '1.252.0',
    date: '2026-12-12',
    entries: [
      'Fixed: the owner console showed the wrong day for a sync done in the Brisbane morning (a sync at 9:57am on the 12th showed \u201c11 Dec\u201d). Dates and times now show in your own time zone.'
    ]
  },
  {
    version: '1.251.0',
    date: '2026-12-11',
    entries: [
      'Fixed: uploading several documents at once, or double-clicking Upload, just as your Microsoft sign-in had run out could show \u201cSync issue: Interaction is currently in progress\u201d. Checkpoint now starts one sign-in only, and the other uploads wait for it. Nothing is half-saved: a file that had not started uploading is simply not uploaded, so add it again after signing in.',
      'If another Checkpoint window or tab is already signing in, you now see \u201cNot saved: Another Checkpoint window is signing in. Finish that sign-in, then try again.\u201d instead of a sync fault, and no error alert is sent.'
    ]
  },
  {
    version: '1.250.0',
    date: '2026-12-10',
    entries: [
      'Fixed: a script or browser assistant that called one of Checkpoint\u2019s buttons by name (for example \u201cAdd progress update\u201d) before your records had finished loading caused an error alert. Every button now does nothing until your records are in, then works as normal. No data was read, changed or lost.'
    ]
  },
  {
    version: '1.249.0',
    date: '2026-12-09',
    entries: [
      'Fixed: two windows importing a CSV file at the same moment could give two risks or actions the same ID, or report some rows as \u201cfailed to write\u201d. Each imported row now gets its own number; if another window takes a number first, the row takes the next free one.',
      'Fixed: linking evidence to a control or clause, generating or approving a policy, completing a calendar activity, and the automatic clause updates after a scan wrote their audit entries before the save. If another window had changed the record first and the save was refused, the audit log still said the status had changed. Entries are now written only once SharePoint has kept the change.',
      'Fixed: the scheduled monitor (Azure) used the UTC date as \u201ctoday\u201d, so before 10am in Brisbane it dated scan records, evidence and supplier reply-by dates a day early. It now uses your organisation\u2019s time zone. A monitor set up from Settings now records the time zone of the person setting it up; existing monitors use Brisbane time until updated.',
      'Behind the scenes: the saves nobody clicks (the posture scan, the evidence-folder sync and CSV imports) are now tested in two windows at once on every release, with the scan reading a realistic Microsoft 365 tenant, and checked for lost changes, duplicate IDs and changes with no audit entry.'
    ]
  },
  {
    version: '1.248.0',
    date: '2026-12-08',
    entries: [
      'Fixed: Audit log \u203a \u201cFind changes with no audit entry\u201d could stop straight away with \u201cCannot read properties of null (reading \u2018controls\u2019)\u201d. It now checks the controls and clauses this window has loaded.',
      'Fixed: the scheduled monitor\u2019s set-up steps listed the Microsoft Graph permissions to grant without AuditLog.Read.All. A monitor set up from those steps could not read sign-in or audit logs, so four checks showed \u201cManual\u201d after every scheduled scan. If your monitor was set up by hand, add the AuditLog.Read.All application permission to its app registration and grant admin consent.',
      'The scheduled monitor now marks a check for a feature your licences don\u2019t include (for example Entra ID P2 or Microsoft Purview) as Manual, the same as a scan from the browser, instead of Review. A check no longer flips between the two depending on which scan ran last.'
    ]
  },
  {
    version: '1.247.0',
    date: '2026-12-08',
    entries: [
      'Fixed: when a save was refused because another window had changed the same record first, the audit log still recorded the change as if it had been made, and the screen kept showing it. The refused change is no longer logged, and a banner says the window is out of date, with a Reload button, until you reload.',
      'Fixed: deleting a record from a window opened earlier could remove changes another window had just made to it (a status moved on, a treatment added). Checkpoint now checks first; if the record changed, nothing is deleted and you are asked to reload.',
      'Fixed: when a risk’s status moved with its treatment actions, or an action treating it was deleted or moved to another risk, only the action had an audit entry. The risk now gets its own entry too.',
      'Fixed: internal audit results and notes, and changes to risk appetite, the scan reminder and the automatic overdue scan, were saved without an audit entry. They are now logged.',
      'Fixed: a failed save in the asset register, legal register, answer library, reviews or audit requests showed only a short message that disappeared. It now stays in the “not saved” banner with Retry, like the other registers.',
      'Behind the scenes: every release is now tested by a “robot user” that works Checkpoint in three windows at once, clicking fast, before pages finish loading, pasting long text and accepting every prompt, then checks that nothing was duplicated, lost, changed without an audit entry or logged without being saved.'
    ]
  },
  {
    version: '1.246.0',
    date: '2026-12-08',
    entries: [
      'Fixed: a window opened earlier could still change a control on the strength of what it saw when it opened. For example, its evidence-folder sync could move a control you had just verified as Implemented back to In progress and swap its evidence link. Before every save, Checkpoint now checks whether someone else has changed that field since your window opened. If they have, nothing is saved and you are asked to reload. The posture scan and evidence-folder sync skip such records quietly and only write an audit entry once a change is saved.',
      'New: Audit log \u203a \u201cFind changes with no audit entry\u201d. It reads the versions SharePoint keeps of every control and clause and lists any change to status, owner, SoA note, exclusion justification, evidence link or verification with no matching audit entry, with who saved it and when. Download the list, or add each one to the audit log as a found change.',
      'Fixed: the posture scan wrote each check\u2019s result over a control\u2019s evidence link in turn, so only the last check was kept, and it logged a \u201cControl verified\u201d entry for every check. Each control is now linked once per scan to one record listing every check behind it, with one audit entry. View evidence shows each check and its data.',
      'Fixed: the email SPF and DMARC checks were mapped to A.8.20 Networks security. They now support A.5.14 Information transfer only.',
      'Scan suggestions now say which checks they rest on and each check\u2019s result. A suggestion to mark a control Implemented reminds you that the scan sees only those settings, not the whole control. The audit entry names the checks.',
      'New: objectives can be deleted (for duplicates or ones added by mistake), and the objectives table shows each objective\u2019s ID. The deleted record is kept in the audit log.',
      'The licence check now asks Microsoft 365 a second time when it is busy, instead of marking sign-in logs and reports unavailable for a day. When access is refused, the scan says the signed-in account probably lacks the role needed, or a time-limited role has ended.'
    ]
  },
  {
    version: '1.245.0',
    date: '2026-12-08',
    entries: [
      'Fixed: two Checkpoint windows open at the same time (two tabs, two browsers, or an AI agent\u2019s browser alongside yours) could give new records the same number, for example two ACT-041s. Checkpoint now checks which numbers are in use in SharePoint just before saving a record, so a number is never used twice. If another window took the number a moment earlier, nothing is saved and you are asked to try again, and the next try uses the next free number.',
      'New: if any records already share an ID, the Risk register and Actions pages show a \u201cReview and fix\u201d card. It gives each later record the next free number, moves its updates and links with it, and asks you to confirm which record any unclear update belongs to. Each change is recorded in the audit log.',
      'Fixed: saving a change in a window opened earlier no longer writes that window\u2019s older copy of the other fields back over changes made in another window. Only the fields you changed are saved, for every register (this was already the case for controls and clauses from 1.235.0).',
      'Fixed: a setting saved from a window opened earlier now keeps what another window added to it, for example a security review booked in the other window, instead of replacing it. A setting or policy draft saved in two windows stays as one record.'
    ]
  },
  {
    version: '1.244.0',
    date: '2026-12-08',
    entries: [
      'Fixed: when you unticked a policy statement on \u201cDo you do this?\u201d and asked for an action, the action was not raised if the statement was long. An action title can now be any length: a long one is shortened to fit SharePoint and the full wording is kept in the action\u2019s notes. The same applies to long audit findings you paste in.',
      'Pressing Ctrl+K (or Cmd+K) on the sign-in or set-up screen no longer causes an error. Search opens once your registers have loaded.',
      'Screens no longer try to draw before your registers have loaded, for example when your computer switches between light and dark mode while the sign-in screen is showing.'
    ]
  },
  {
    version: '1.243.0',
    date: '2026-12-07',
    entries: [
      'Clearer error alerts. When a browser extension or another outside script fails on a Checkpoint page, Safari and other browsers report only \u201cScript error.\u201d with no detail. Checkpoint now recognises these, and the alert email marks them low priority (likely a browser extension or outside script), with how long the tab had been open and any outside scripts that were on the page.',
      'The same error in one browser tab is now reported once, not once per repeat, so one problem is one alert email.',
      'Error alerts now say how long the browser tab had been open, which shows when someone is running an older version in a tab left open across an update. Errors without detail no longer show a misleading Checkpoint file and line.'
    ]
  },
  {
    version: '1.241.0',
    date: '2026-12-08',
    entries: [
      'Fixed: opening a register from the menu before Checkpoint had finished loading your records could raise an error alert (\u201cCannot read properties of null\u201d). The menu is hidden behind the sign-in and loading screens, so a person can\u2019t click it there, but a browser agent or script could. Checkpoint now ignores those clicks until your records have loaded, then opens normally. No records were read, changed or lost.'
    ]
  },
  {
    version: '1.239.0',
    date: '2026-12-07',
    entries: [
      'Long SharePoint and OneDrive links now save more often. SharePoint takes up to 255 characters in a link field. A link copied from the address bar carries extra viewer settings that can push it over. Checkpoint now drops those settings, which leaves a link to the same file that usually fits. If a link is still too long, Checkpoint asks you to use the file\u2019s Share menu and Copy link, as before.',
      'When something you entered can\u2019t be saved, such as an entry longer than SharePoint allows, Checkpoint now says \u201cNot saved\u201d and tells you what to change. It used to say \u201cSync issue\u201d and keep retrying in the background.'
    ]
  },
  {
    version: '1.238.0',
    date: '2026-12-07',
    entries: [
      'Fixed: Start here could say \u201cGenerate the policies and procedures, 0 of 14 generated\u201d when your documents were already generated and approved. Checkpoint reads the document library a moment after your other registers, and Start here counted the documents before they had arrived. It now shows \u201cLoading\u2026\u201d until they are in, then shows your real step. Your documents were never affected.',
      'The Guided build and the Next step bar wait for the document library in the same way, and the next step in the weekly email is only saved once your documents have been read.'
    ]
  },
  {
    version: '1.235.0',
    date: '2026-12-07',
    entries: [
      'Fixed: a posture scan could clear the Owner and SoA note on controls it attached evidence to, without an audit log entry. It happened when the scan ran in a Checkpoint window opened before those values were set (for example another tab or browser). Saving a control or clause now only changes the fields that were actually changed, so an older window can no longer write old values back.',
      'Every change the posture scan makes to a control is now in the audit log: the new evidence link (\u201cEvidence link changed\u201d) and the new Last verified date (\u201cControl verified\u201d). Clauses that Checkpoint re-verifies automatically are logged too.',
      'If owners or SoA notes were cleared this way, the Statement of Applicability shows \u201cto put back from the audit log\u201d. Choose Review and restore to see each value the audit log holds and put them back. Each restore is recorded in the audit log, and a value that is filled in now is never replaced.'
    ]
  },
  {
    version: '1.233.0',
    date: '2026-12-06',
    entries: [
      'Fixed: the \u201cChecking what your tenant can tell us\u201d step of setup could stop on \u201cChecking\u2026\u201d with Continue greyed out, so setup could not go on. This also caught an existing client whose Checkpoint site was not found straight away at sign-in. The step now finishes and Continue works. No data was affected.'
    ]
  },
  {
    version: '1.232.0',
    date: '2026-12-05',
    entries: [
      'The sign-in page now links to the Compliance365 Privacy Policy and Terms, and says plainly what Compliance365 receives from the app: licence checks and error and setup-health reports, never your registers, evidence or scan results.',
      'The Privacy Policy now has an automated decisions section (Privacy Act APP 1.7 to 1.9, from 10 December 2026). It explains that Checkpoint access starts and ends automatically with your subscription, and that a person will review it if you think it is wrong.'
    ]
  },
  {
    version: '1.231.0',
    date: '2026-12-05',
    entries: [
      'You can now write a Statement of Applicability note for a control that is in scope. Open the control and choose \u201cAdd SoA note\u201d beside \u201cWhy included\u201d. The note prints first in the SoA as the control\u2019s justification for inclusion, ahead of the reasons Checkpoint works out from your risks, legal register and checks. Use it for what an auditor should read, such as what a control does and does not cover yet. Changing it marks the SoA as changed since approval, so it is approved again, and the change is recorded in the audit log.',
      '\u201cCovered another way?\u201d on GitHub and AWS checks no longer talks about Microsoft. The dialog says the check is scored from GitHub or AWS, and a covered check now names the tool, for example \u201cCovered by Semgrep\u201d.'
    ]
  },
  {
    version: '1.230.0',
    date: '2026-12-04',
    entries: [
      'Policy documents are easier to read. Every clause in every policy, procedure and plan now has a short heading (\u201cPeople in scope\u201d, \u201cBackups\u201d, \u201cRemediation timeframes\u201d), with the rule beneath it in normal type instead of one long bold paragraph, so a reader can find what they need at a glance.',
      'The reason behind each clause now sits beneath it as a quiet \u201cWhy\u201d note. Drafts always show it. In Settings, Client branding, you can choose to leave it out of approved copies so staff and auditors read the rules alone.',
      'New Enterprise look, in the style of a professional proposal: a light cover page with a soft circle of your brand colour, the Bricolage Grotesque typeface, each section number in a coloured circle, a contents page of its own, and tables with header rows in your colour. It uses your own brand colour and logo.',
      'The ISMS Scope Document and AI Management System Scope now open with an \u201cAt a glance\u201d box: the scope statement, the organisation, and its services, locations or AI systems.',
      'Word export: the same clause headings, \u201cWhy\u201d notes and At a glance box, and a light title block in your colour on the cover.',
      'Policy editor: a statement line can start with a short label and a colon (\u201cBackups: ...\u201d), which becomes the clause heading.'
    ]
  },
  {
    version: '1.229.0',
    date: '2026-12-04',
    entries: [
      'Privacy Policy (Privacy Act clients): now covers everything APP 1.4 says a privacy policy must contain, and has a section for automated decisions (APP 1.7 to 1.9, which apply from 10 December 2026). Both are marked \u201cto be completed\u201d until you fill them in, so the policy cannot be approved with them blank. It no longer promises a right to have information deleted, which the Privacy Act does not give.',
      'Risk Management Framework: the \u201cResponse at each risk level\u201d table now states the remediation windows set in Settings, the same ones the Actions register uses. Before, it said 30 days for Critical and 90 for High while the register defaulted to 7 and 14, which an auditor would notice.',
      'Vulnerability & Patch Management Policy: now states the remediation window for each severity and the patch window for exploited vulnerabilities, taken from your settings.',
      'ISO 27701 clients: the Information Security Policy now also carries the privacy commitments Clause 5.2 asks for, and it is the evidence for Clause 5.2 (the published Privacy Policy is a notice to the public, not the management-system policy). The objectives, internal audit and management review documents now cover privacy as well. Clients without ISO 27701 see no change.',
      'PII Processor Obligations Policy: refers to ISO/IEC 27701:2025 Annex A Table A.2 instead of Clause 8, which was the 2019 numbering.',
      'Documents no longer say \u201cannual\u201d where the organisation sets the interval: internal audit, management review, supplier, cryptography, record of processing and international transfer documents now state your own setting.'
    ]
  },
  {
    version: '1.228.0',
    date: '2026-12-04',
    entries: [
      'Dates are now recorded in your own time zone. Before 10am in Brisbane (11am in Sydney or Melbourne during daylight saving), Checkpoint recorded yesterday\u2019s date: an action completed at 8am on 5 December was logged as 4 December, and the same went for approvals, reviews, evidence and progress notes. Records made from now on carry the right date. Records made before this release keep the date they were given.',
      'Documents now show when they are out of date. A document generated before you changed your scope & context answers, objectives, SoA exclusions or branding is marked \u201cout of date\u201d in Documents, and Policy vs practice says what changed, with one click to update it (or re-approve it, if it is already approved). Documents generated before this release are marked if they are older than your latest scope & context answers.',
      'Saving the scope & context questionnaire now offers to update the draft documents that use your answers, there and then. Approved documents are listed for re-approval rather than changed without an approval.',
      'Edit text no longer freezes a document. Parts you did not change keep following your answers, frequencies and settings, and statements that do not apply to you today are kept for when they do. Before, saving an edit fixed every answer and frequency in that document as they were on the day.',
      'Your scope statement is now shown on Start here and on the Settings row for Scope & context, so you can find it after answering the questionnaire.',
      'Trust Center: the live preview and printed copy now show your Trust Center in its proper fonts. They were falling back to the browser\u2019s default font, so the preview did not quite match the page your readers see.',
      'MSP console on a phone: the header, summary and dashboard now fit the screen. \u201cBack to client console\u201d was off the right-hand edge and every tab scrolled sideways.'
    ]
  },
  {
    version: '1.227.0',
    date: '2026-12-04',
    entries: [
      'Error reports and setup health reports that Checkpoint sends to Compliance365 are now deleted automatically. Error reports are deleted after 90 days. A client\u2019s setup health record is deleted 30 days after their licence ends (or access is revoked). A daily check does the deleting, and each run that deletes something is recorded in the Compliance365 audit log as counts only.'
    ]
  },
  {
    version: '1.225.0',
    date: '2026-12-04',
    entries: [
      'Scope & context questionnaire: \u201cProfessional services\u201d is now \u201cProfessional services / consulting\u201d and no longer pre-fills law-firm wording (trust accounts, legal professional privilege, registration bodies). That wording has moved to a new \u201cLegal services\u201d industry.',
      'Changing the industry now replaces any interested parties, obligations and external issues that are still exactly as a preset wrote them, including the old professional services wording, whatever industry was saved before. Choosing \u201cOther / general\u201d gives neutral text. Anything you have edited yourself is kept.',
      'Financial consequence thresholds: the example in the questionnaire is no longer a fixed dollar table. With annual revenue set on Financial risk, it shows thresholds sized to that revenue; without it, it explains the percentage-of-revenue scale. If saved amounts look out of proportion (Severe above a fifth of revenue, or above $250,000 for an organisation of fewer than 20 people), the questionnaire says so. Nothing is changed for you.'
    ]
  },
  {
    version: '1.224.0',
    date: '2026-12-04',
    entries: [
      'Security fixes from our December internal security test. The supplier questionnaire page now refuses question content that could run code, and both emailed-link pages (supplier questionnaire and record progress) carry a strict security policy of their own.',
      'Scheduled monitor: the keys that sign emailed evidence and supplier links now include a random value made when the monitor is deployed, so they cannot be worked out from your Azure details. If you run the scheduled monitor, redeploy it to pick this up. Links sent before the redeploy stop working; send fresh ones if needed.',
      'A self-serve or Microsoft Marketplace purchase can now only be activated in the Microsoft 365 tenant it was bought for.',
      'Checkpoint now talks only to its own named services in AWS Sydney, rather than to any service in that region.',
      'Policy and document links only open web addresses (http or https).'
    ]
  },
  {
    version: '1.223.0',
    date: '2026-12-04',
    entries: [
      'Client documents now look like the client\u2019s own. Every report (the Statement of Applicability, risk treatment plan, management review minutes, internal audit report, Stage 1 pack, board summary and the rest) opens with a cover carrying the client\u2019s logo and brand colour. The Compliance365 mark no longer appears on a client\u2019s document; a delivering firm set in Settings shows as a small \u201cPrepared by\u201d credit instead.',
      'Without a brand colour, documents use a neutral navy rather than Checkpoint\u2019s orange, and reports use the same plain corporate type as the Enterprise policy layout, so a client\u2019s policies and reports read as one set.',
      'A proper document control page on every report: document, version, status, document owner, approver, issue date, next review, classification and who prepared it, then the version history from the reports actually issued, how the copy is handled, and a numbered contents list.',
      'Living documents (the SoA, risk treatment plan, records of processing and similar) show their next review date from the document review interval you set in Settings. Records of a point in time (minutes, audit reports, board summaries) say a review does not apply, rather than leaving a blank.',
      'Section headings are numbered to match the contents, tables have header rows that repeat across pages, and a heading no longer sits alone at the foot of a page.',
      'The sign-off table now has Role, Name, Signature and Date for the person who prepared it, the document owner and the approver. Names Checkpoint already holds (your ISMS owner and top management approver) are printed; anything unknown is left as a line to fill in.',
      'The SoA shows its own approval on the cover and document control page (approved, or draft of the next version), and its approval history section is renamed so it no longer repeats \u201cDocument control\u201d.',
      'Management review minutes: the approval is the sign-off table at the end, filled from the review\u2019s own top management sign-off, instead of a second blank approval box. The scan methodology appendix is gone from minutes, where it did not belong.',
      'Internal audit report: once an audit is completed, the \u201cHow to use this workpack\u201d instructions are replaced by the audit\u2019s scope, criteria, auditor, dates and method. The auditor is the document owner.',
      'A report that is mainly a short note, such as minutes, opens with \u201cSummary\u201d instead of \u201cExecutive dashboard\u201d. The methodology appendix is in plainer words.',
      'Word exports of policies (Enterprise layout) now carry the client\u2019s logo on the cover (PNG or JPEG), a running header with the classification and title on every page, and roomier tables.',
      'Policy wording: exceptions and compensating controls are reviewed at the interval you set for risk reviews (currently quarterly, unless you have changed it) instead of a fixed \u201cannually\u201d. The Information Security Policy keeps its ISMS statement short and lists the current objectives in its explanation, instead of one long bold paragraph.'
    ]
  },
  {
    version: '1.222.0',
    date: '2026-12-04',
    entries: [
      'Supplier risk map: a new picture at the top of Supplier risk shows how much each supplier matters against how well you know it is secure. Critical and High suppliers with little assurance sit in a shaded \u201cFocus here\u201d box, named, so you know where to start. Click a supplier to open it.',
      'Beside the map, each supplier\u2019s five checks in one grid: review current, certificate current, questionnaire back with no gaps, contract with security terms, and a data processing agreement where they handle personal information. Checks that do not apply are left out, so a Low supplier is not asked for a certificate or questionnaire.',
      'Supplier dates in the year ahead: reviews falling due and certificates expiring on one line, with anything overdue on the left and the next 90 days listed underneath.',
      'Frameworks page redesigned: each framework you work to is now a tile with its controls in place, in progress and not started, in the same ring as the Dashboard. Click one to open its controls. Frameworks you have not added show their head start, the share of their controls your work already covers. The licence and per-framework settings sit side by side, and the long descriptions are folded away.',
      'Evidence freshness on the Statement of Applicability: every control in place as a tile, coloured by how long since it was last checked (30, 60, 90 days, older, never), oldest first, with the five longest listed. Tiles due under your own re-check interval (Settings, Thresholds) are outlined.',
      'The demo now has eight suppliers, so the supplier pictures have something to show.'
    ]
  },
  {
    version: '1.221.0',
    date: '2026-12-03',
    entries: [
      'New risk form: every risk you add by hand now leaves with a treatment plan. If you choose Treat, Transfer or Terminate, add at least one action; each one goes straight to the Actions register, linked to the risk. If you choose Tolerate, the owner\u2019s acceptance opens as soon as the risk is saved.',
      'New risk form: say which controls treat the risk (for example A.8.13, A.5.30), so a hand-entered risk now counts in the Statement of Applicability\u2019s \u201crisks it treats\u201d straight away. Start an action with its control (\u201cA.8.13: Run a restore test\u201d) to link that action to it; with only one control, every action takes it.',
      'New risk form: set the target rating after treatment when you add the risk, instead of editing it afterwards. It cannot be higher than the rating before treatment.',
      'Start from the risk library: + Add risk now offers the business risks that apply to you and are not in your register yet. Pick one and the form fills in the risk, threat, consequence, controls and starter actions for you to rate and tailor.',
      'The risk library now covers supplier and cloud outages, insiders, office break-ins and damage, and missed legal changes. Clients with ISO 27701 or the Privacy Act also see four privacy risks (use beyond what people were told, access and correction requests, overseas disclosure, keeping data too long); ISO 42001 clients see four AI risks (unfair outcomes, output relied on unchecked, AI agents misusing access, provider model changes); IS18, DISP and RFFR clients see a government-information risk. The office risk is left out when you have told us you have no premises.',
      'The attack risk now names ransomware and extortion, which boards and insurers look for.',
      'The risk register\u2019s Treatment column now says whether each risk\u2019s plan is complete or what it still needs: an owner, a treatment action, the owner\u2019s acceptance or linked controls.',
      'A short note above the register when it holds more than 20 open risks (consider grouping) or fewer than 10 (check the library). Nothing changes on its own.',
      'Incidents about a break-in, fire or flood, a deliberate insider, or a supplier outage now point to those risks instead of the device or general attack risk.'
    ]
  },
  {
    version: '1.220.0',
    date: '2026-12-03',
    entries: [
      'Financial risk analysis: the loss curve and the Figures table are back at the top, open, straight under the headline, instead of folded under Show details.'
    ]
  },
  {
    version: '1.219.0',
    date: '2026-12-03',
    entries: [
      'Financial risk analysis: show the figures in Australian dollars, US dollars or British pounds with the AUD / USD / GBP buttons at the top. Your choice is remembered on your computer and changes nothing for anyone else. Converted figures say the rate used and its date.',
      'Exchange rates are the European Central Bank\u2019s official daily reference rates, refreshed each weekday on Checkpoint\u2019s own website. Checkpoint never calls an outside service for them and sends no client data anywhere. If no rates are available, the figures stay in your organisation\u2019s own currency.',
      'Your organisation can also enter its revenue and thresholds in US dollars or British pounds instead of Australian dollars (Change, beside the organisation\u2019s size). The board report and the loss chart use the currency you are viewing in.'
    ]
  },
  {
    version: '1.218.0',
    date: '2026-12-03',
    entries: [
      'Financial risk analysis rebuilt to be plain and believable. It now leads with one sentence: what your open risks could cost in an average year, and in a bad year (1 in 10). All amounts are in Australian dollars.',
      'The figures are now sized to your organisation. Tell Checkpoint your annual revenue, or your own dollar thresholds for Minor, Moderate, Major and Severe, and the cost of an incident is worked out the same way your risk method rates impact (for example, Major is 2% to 5% of annual revenue). Until then the page asks for it instead of showing numbers. Previously every client got the same fixed US-dollar amounts, so a small business could see tens of millions a year.',
      'How often a risk happens now follows the likelihood scale in your risk method (Likely is about once a year, not twice), so the figures and your documented method agree.',
      'Adjusting a risk is now four simple questions instead of six raw numbers: how often could it happen, and what would a minor, typical and worst realistic incident cost. Type amounts as $250,000, 250000 or 250k. Leave a box blank to keep the rating\u2019s figure.',
      'The specialist figures (the loss curve, 1-in-100-year figure and expected shortfall) are still there under Show details. The board report section uses the same plain wording, and the change-over-time chart only compares figures worked out on the same scale.'
    ]
  },
  {
    version: '1.217.0',
    date: '2026-12-03',
    entries: [
      'Dashboard: a new Road to certification line across the top. It runs from when you started to your Stage 1 audit, marks each milestone (ISMS documented, ISMS operating, internal audit, management review) as done, late or coming up, and shows where today falls. Once you are certified it shows your three-year cycle of surveillance and recertification audits instead.',
      'Risk register: a new Risk journey picture under the heatmaps. Every open risk is drawn on one grid as a path from its rating before treatment, to its rating now, to its target, so you can see at a glance what treatment has achieved and what is left. Hover over a risk to see its scores and click it to open it. Beside the grid: the biggest moves so far and the risks furthest from their target.',
      'Statement of Applicability: a new Control map. Every control is a small coloured tile, grouped by theme (for ISO 27001, the four Annex A themes), so gaps stand out straight away. Green is in place, amber is in progress, an outlined tile is not started, and a dot marks a control that is in place but has no evidence linked yet. Click a tile to open the control.'
    ]
  },
  {
    version: '1.216.0',
    date: '2026-12-03',
    entries: [
      'Security: licence activation and renewal now send only your sign-in identity token to Compliance365. The Microsoft 365 access token is never sent, with no fallback, now that both activation services check the identity token.'
    ]
  },
  {
    version: '1.215.0',
    date: '2026-12-02',
    entries: [
      'Statement of Applicability: approve it as a numbered version. The top of the SoA now shows which version is approved, who approved it and when, and lists exactly what has changed since (controls now applicable or excluded, status changes, reworded justifications). Approve the next version in one step once the changes are settled. The SoA report opens with a document control section and the full version history, which is what a certification auditor asks for (Clause 6.1.3 d and 7.5).',
      'Security: activating or renewing a licence no longer sends your Microsoft 365 access token to Compliance365. Checkpoint now sends only your sign-in identity token, which proves who you are and which organisation you belong to but cannot read anything in your tenant.',
      'Phones: the Risk register and other registers no longer overlap the charts below them. The list of cards now grows to fit.',
      'Demo: the "price me" form now says Compliance365 will be in touch.',
      'Demo: the sample organisation has answered its scope and context questions and confirmed its legal register, so the Next step, Start here and the Dashboard all tell the same story: part 2 of 10, about half built, next step generate the documents.',
      'Dashboard: shorter and more direct. Do next now sits straight under the charts. The posture score shows once (on the trend card) instead of twice, and Regulatory updates fold to one line with the number still to review.',
      'New clients start on the Areas menu: eight areas in the sidebar, with each area\u2019s screens as tabs across the top. Existing clients keep the menu they have, including after re-running setup. Anyone can switch in Settings, Organisation, Menu layout.'
    ]
  },
  {
    version: '1.214.0',
    date: '2026-12-02',
    entries: [
      'Target rating after treatment: when you plan how to treat a risk, set where you expect treatment to take it (Edit risk, Target likelihood and Target impact). The risk panel shows it beside the inherent and residual scores.',
      'When the last treatment action for a risk is completed, Checkpoint offers its target as the new residual rating. The risk owner confirms it with one click, and Checkpoint records who confirmed it, when, and which actions were finished. Nothing changes until someone confirms. If treatment did not achieve the target, use Assess residual to record the rating it did achieve.',
      'Risk register heatmaps: the After treatment grid outlines the cells where risks are heading, so you can see planned movement before the actions are finished. A new Ready to re-rate count shows risks whose actions are all done but whose residual has not been confirmed. Click it to list them. If no risk has a target yet, the line under the heatmaps says so.',
      'Actions register: the charts under the table are now one compact panel, Actions at a glance, with four cards. When open actions fall due shows a single bar and lists only the time ranges that have actions in them. Open actions by owner is unchanged. Progress by priority shows done, in progress and open for each priority. Closed each month counts actions completed in each of the last six months, dated from the progress log. Click a time range or an owner to filter the table.'
    ]
  },
  {
    version: '1.213.0',
    date: '2026-12-02',
    entries: [
      'Trust Center: the public page now looks like Checkpoint itself. It uses the same fonts (Bricolage Grotesque headings, Manrope text), the same ink and paper colours, cards, chips, status colours and dashboard-style tiles, in light or dark to match the reader\u2019s device. Your logo and brand colour still lead. Both fonts are built into the file, so it looks the same on any website and makes no outside requests. Download the website files again to update your published page.'
    ]
  },
  {
    version: '1.211.0',
    date: '2026-12-02',
    entries: [
      'Trust Center: put it on your own website. Set the page address, download two files (the full page and a compact version for embedding), upload them to a folder on your site, then copy a ready-made badge for your footer. The badge names only the standards you are certified to. An embed code lets you place the page inside an existing Security page instead. Nothing is published by Checkpoint: you choose what goes on your site.',
      'Trust Center: a new premium design. A bold dark header with your logo, big headline type in Checkpoint\u2019s display font (built into the file), and a shield for each standard: solid with a tick when you hold a current certificate, outlined with your progress when you are working towards it. An \u201cAt a glance\u201d bar counts only what the page goes on to show. A side menu follows the reader down the page, practice areas get icons, documents show which are public and which are on request with a pre-filled request email, and the page ends with a clear \u201cQuestions about our security?\u201d contact. Gentle motion, switched off for readers who prefer reduced motion.',
      'Trust Center: a live preview that updates as you switch sections on and off. View it as a desktop, tablet or phone, in light or dark, as the full page or the embedded version, or open it in a new tab. Download the page, or save it as a PDF for a customer\u2019s procurement team.'
    ]
  },
  {
    version: '1.210.0',
    date: '2026-12-02',
    entries: [
      'Risk register: the heatmap now shows your open risks before treatment (inherent) beside after treatment (residual), so you can see where treatment has moved them. A line underneath says how many risks treatment has reduced, or says plainly when it has not reduced any yet. Click a cell in either heatmap to filter the table. Under both, four counts: Critical now, High now, overdue treatment actions and risks never reviewed.',
      'Actions register: a new chart, Open actions by owner, shows who holds each open action and when it falls due (overdue, within 30 days, later, or no due date), with the owners holding the most overdue at the top. Click an owner to see only their open actions in the table. It sits above the due runway in the charts under the table.',
      'Financial risk analysis has moved from More to Risks & actions, next to the Risk register it is worked out from. In the Areas menu it now appears as a tab beside the Risk register and Actions register. As before, it shows with the Full menu. Links and searches to it work as they did.'
    ]
  },
  {
    version: '1.208.0',
    date: '2026-12-02',
    entries: [
      'ISO 27701: when you hold ISO 27701, the scope questions now draft one scope statement for both management systems that includes the processing of personal information and your PII role (controller, processor or both). An unanswered role shows as \u201cto be completed\u201d rather than a guess. A statement you have reworded is never replaced.',
      'ISO 27701: the scope document gains a privacy section naming your PII role, the people the information is about, and the two Statements of Applicability. It appears only when you hold ISO 27701.',
      'ISO 27701 Clause 4.3 is no longer ticked just because the scope document is approved. It now checks that the scope statement actually covers personal information and your role, and points you to the scope questions if it does not. If you hold ISO 27701, re-run the scope questions, then regenerate and re-approve the scope document.'
    ]
  },
  {
    version: '1.207.0',
    date: '2026-12-02',
    entries: [
      'Scheduled monitor: Set up the monitor (Integrations) does the whole setup for a Global Administrator with an Azure subscription. It creates the Function App, loads its code, gives it its own Azure identity with the read permissions it needs and this Checkpoint site, with no client secret to copy or renew.'
    ]
  },
  {
    version: '1.206.0',
    date: '2026-12-01',
    entries: [
      'Azure: connect it in Integrations and each posture scan reads the Microsoft Defender for Cloud secure score of your subscriptions, scored on the lowest. Off until someone connects it.',
      'The scheduled monitor now alerts, by email and in Teams or Slack, on a new Global Administrator since the last scan and on MFA coverage dropping 5 points or more, even when no check\u2019s result changes.'
    ]
  },
  {
    version: '1.205.0',
    date: '2026-12-01',
    entries: [
      'Posture scan: three new email checks read the public DNS of your verified domains. SPF must end in -all or ~all, DMARC must be set to quarantine or reject, and the two Microsoft 365 DKIM records must be published. Only the domain names are sent, to Cloudflare\u2019s public DNS service.',
      'Posture scan: a new check lists app registrations whose last secret or certificate expires within 30 days, before the integration stops working, and client secrets valid for more than two years.',
      'Posture scan: four more checks. Automatic forwarding of mail to outside addresses (from Secure Score), password expiry (Microsoft and NIST advise against forced changes when MFA is on), self-service password reset registration, and emergency access (break-glass) Global Administrator accounts excluded from the MFA policies.',
      'Setup health warns when the scheduled monitor has stopped recording scans, for example after its client secret expires.',
      'An overdue posture scan now runs by itself in the background when a practitioner opens Checkpoint, once per session. Turn it off next to the scan reminder in Settings.'
    ]
  },
  {
    version: '1.204.0',
    date: '2026-12-01',
    entries: [
      'New menu layout, Areas, in Settings, Organisation. The sidebar shows eight areas (Home, Risks and actions, Suppliers and assets, Controls, Documents, Audits and reviews, and so on) and the screens in the area you are in appear as tabs across the top of the page. Each area remembers the screen you last used. Nothing is removed: every screen, link and search result works as before.',
      'Your current menu does not change: List stays the layout until an administrator picks Areas. The demo can be opened in Areas with a link ending &menu=areas.'
    ]
  },
  {
    version: '1.203.0',
    date: '2026-12-01',
    entries: [
      'Asset register: Add common information assets offers the information an auditor expects in the inventory (customer records, staff records, source code, financial records, credentials and more), each with a suggested classification and criticality. The register prompts for it while it has no information assets.',
      'Syncing from Microsoft 365 now fills a blank owner from the app\u2019s owner in Entra, and a blank classification from the Purview sensitivity label on a team site. It never replaces an owner or classification someone has set.',
      'Synced apps that look like sign-in or admin tooling (PowerShell tools, sign-in connectors, integrations) are suggested for Not in scope, with the list ticked and a reason filled in for you to confirm.',
      'An asset now shows the supplier behind it, or that it has no supplier record, and the risks that name it.'
    ]
  },
  {
    version: '1.202.0',
    date: '2026-12-01',
    entries: [
      'Asset register: mark an asset Not in scope, with the reason, for anything the ISMS does not cover, such as sign-in apps, admin tools or personal apps found by the sync. It stays on the register under its own filter, drops out of the owner, classification and review counts, and a sync leaves it there. Bring into scope reverses it. Use Edit for one asset, or Mark not in scope (under More) for several at once.',
      'Asset register: Set owner for several gives one owner, and optionally a classification and criticality, to many assets at once. Assets without an owner are ticked to start.'
    ]
  },
  {
    version: '1.201.0',
    date: '2026-11-30',
    entries: [
      'The Dashboard opens with four charts under the headline: a ring showing how many of your main framework\u2019s controls are in place, in progress or not started (with bars for the other frameworks you are working towards); your posture score over time; where your open risks sit on the likelihood and impact grid; and what falls due in the next 30 days. Click a chart to open the screen behind it.',
      'MSP console: the Dashboard shows client health across the whole roster as one bar, where clients are on the path to certification, and the clients in the worst shape with their posture score and recent trend.'
    ]
  },
  {
    version: '1.200.0',
    date: '2026-11-30',
    entries: [
      'A cleaner, more consistent look on every screen. Buttons come in three clear weights, so the one thing to do stands out in orange and everything else steps back. Status and severity show as a coloured dot and a word, with a diamond for Critical. Filters are simple chips, and section titles read as titles instead of orange capitals.',
      'More of each page is your work: headings sit higher, page help is quieter, tables are more compact, and text sizes and corner shapes follow one consistent scale.',
      'Theme now has three choices in Settings, Organisation: Dark, Light, or Match my device, which follows each person\u2019s computer and switches with it. Checkpoint stays dark until someone changes it.'
    ]
  },
  {
    version: '1.199.0',
    date: '2026-11-30',
    entries: [
      'The Dashboard speaks plainer English: \u201cControls in place\u201d, \u201cSecurity programme health\u201d, \u201cControls due for a re-check\u201d and \u201cControls left out with no reason given\u201d replace the auditor terms, and Do next is simply your next steps, most important first.',
      'The guided build is counted in parts (\u201cPart 2 of 10\u201d) so it is no longer confused with the Stage 1 and Stage 2 certification audits, and the plan says when you will be ready for the Stage 1 audit.',
      'The \u201cAlready running a certified ISMS?\u201d question stops showing once you are clearly building from scratch (two parts of the build done, or a document approved), so it no longer takes up the Dashboard.'
    ]
  },
  {
    version: '1.198.0',
    date: '2026-11-29',
    entries: [
      'MSP console: a managed service provider with an MSP licence can open the console at /owner/ to see every client they look after on one screen: the roster with Sync all, where each client is on the path to certification, what needs attention, internal audits and client health. Compliance365\u2019s own revenue, prices, licence issuing and error reports are not shown.',
      'See the MSP console with sample clients: /owner/?demo=1 opens it on a portfolio of fictional companies, with no sign-in. A \u201cSample data\u201d marker stays on screen and on the monthly report, and nothing is read from or saved to Microsoft 365.'
    ]
  },
  {
    version: '1.197.0',
    date: '2026-11-27',
    entries: [
      'For managed service providers and consultants: \u201cSign in to a client\u2019s organisation\u201d on the sign-in screen lets someone added to a client\u2019s Microsoft 365 as a guest open that client\u2019s Checkpoint.',
      'Your firm on the reports: set the delivering firm\u2019s name and logo in Settings, Organisation, and they replace the Compliance365 mark on report covers and are added to \u201cPrepared by\u201d.',
      'New report: Monthly service report. The last 30 days for the client: posture score and its change, controls implemented, actions closed and raised, risks and incidents, readiness by framework, what needs attention and what is due next.',
      'Send an action to your ticketing system: set its email-to-ticket address in Integrations (ConnectWise, HaloPSA, Autotask and others) and use Send to ticketing on the action. Ticket links from ConnectWise, HaloPSA and Autotask are now recognised.',
      'Settings baseline: export a client\u2019s thresholds, cadences, framework targets, report marking, delivering firm and ticketing address, and import them into another client\u2019s Checkpoint after reviewing every change. Organisation details, recipients, webhooks and the licence are never included.'
    ]
  },
  {
    version: '1.196.0',
    date: '2026-11-27',
    entries: [
      'Settings has a Frameworks & licence tab: your licence, the frameworks switched on, and the way to each framework\u2019s settings, so they no longer have to be found on their own page.',
      'Management review has one button, Record a management review. It asks whether the review was held at the leadership security meeting or on its own, and opens the right form.',
      'Setup health shows who can use Checkpoint: whether the Checkpoint Practitioners and Checkpoint Viewers groups exist in Microsoft Entra and how many people are in each. \u201cHow to give access\u201d walks through adding someone, with direct links.',
      'Cross-framework mapping is hidden until there are two or more frameworks to map between.',
      'Adding a framework\u2019s controls to your register is several times faster: they are written to SharePoint 20 at a time. The ~1,000 ISM controls now take a fraction of the time.'
    ]
  },
  {
    version: '1.195.2',
    date: '2026-11-27',
    entries: [
      'The Statement of Applicability, and its report, now show which version of each framework your register follows (for example ISO/IEC 27001:2022 or IS18 v10.0.0) and when the content was last checked against its source. With IRAP preparation on, DISP/IRAP also shows the ISM release its controls come from.'
    ]
  },
  {
    version: '1.195.1',
    date: '2026-11-26',
    entries: [
      'Fixed: applying a new activation file in Frameworks, Licence switched the newly licensed frameworks on but left their Statement of Applicability empty until the page was reloaded. Their controls are now added straight away.'
    ]
  },
  {
    version: '1.195.0',
    date: '2026-11-25',
    entries: [
      'DISP/IRAP: switch on \u201cPrepare for an IRAP assessment\u201d (Settings, Frameworks) to add the Information Security Manual controls that apply at PROTECTED, from the ACSC\u2019s September 2026 release, to the Statement of Applicability, with a filter for each ISM guideline. DISP members not going through IRAP keep just the DISP controls.',
      'New report: System security plan (draft). The ISM controls with each one\u2019s status, owner, implementation statement and evidence, grouped by guideline, plus the open IRAP assessor findings, ready for the system owner to complete.',
      'Record IRAP assessor findings as actions, prioritised by the assessor\u2019s risk rating, and follow them to closure.',
      'SOC 2: choose which optional Trust Services categories (Availability, Confidentiality, Processing Integrity, Privacy) are in your report\u2019s scope, in Settings, Frameworks. Security is always included. Categories left out are hidden from the SOC 2 Statement of Applicability and readiness, and their status is kept.',
      'Fixed: framework controls longer than SharePoint\u2019s 255-character title limit (some ISM controls in the RFFR module) could stop new controls being added to a register. Long titles are now shortened in SharePoint and shown in full in Checkpoint.'
    ]
  },
  {
    version: '1.194.0',
    date: '2026-11-25',
    entries: [
      'The IS18 module follows version 10.0.0 of the policy (issued 17 June 2026), checked against the published text: its controls are grouped by the five policy requirements and the reporting requirements, with a filter for each on the Statement of Applicability. Nine controls are added (QGAF, operational technology, assurance by system criticality, a yearly incident simulation, reporting HIGH or MEDIUM impact information before it goes offshore, ICT profiling, departures sign-off, the published attestation and the maturity uplift plan) and others are reworded to match the policy. Your existing statuses and evidence are kept.',
      'New report: IS18 annual return readiness. Before the accountable officer endorses the return due 30 September, it shows readiness by requirement, the reporting obligations, every departure to review with its reason, the Essential Eight position and anything implemented without evidence.'
    ]
  },
  {
    version: '1.193.1',
    date: '2026-11-21',
    entries: [
      'Checkpoint’s text is set in Manrope again, with Bricolage Grotesque kept for headings, matching Compliance365’s client documents and website. Generated reports and charts follow it too.'
    ]
  },
  {
    version: '1.193.0',
    date: '2026-11-14',
    entries: [
      'The supplier questionnaire now says who is asking: your organisation\u2019s name, a reply-by date and who to contact, in the email and on the page. Suppliers can add a comment or link to any answer, their answers are kept as they type, last year\u2019s answers are filled in when you ask again, and they get a copy of what they sent.',
      'Unanswered questionnaires are chased: the scheduled monitor sends a reminder with a fresh link after 7 days and again a week later. The register shows \u201cNo reply\u201d after 14 days, and those suppliers are listed under Needs tidying.',
      'Supplier answers that need attention stand out. Gaps are marked in red, and answers worth checking (data held outside Australia, sub-processors not named, no plan for your data at contract end) in amber, with an email to the supplier asking about them. The register shows each supplier\u2019s gaps and checks without opening it.',
      'For everyday staff: Start on a training task opens the course straight away, My tasks shows what they have already done, and the certification progress, other people\u2019s quiz results and the course catalogue are kept for the people running the programme.'
    ]
  },
  {
    version: '1.192.0',
    date: '2026-11-13',
    entries: [
      'Guided AWS set-up (Integrations \u203a AWS): enter the app registration\u2019s client ID, pick a region and download the collector with your settings already in it. In AWS CloudShell one command sets up the read-only role, the function and a daily schedule, keeps the client secret in AWS Secrets Manager, and runs the first check.',
      'Slack (Settings \u203a Slack): paste a Slack incoming webhook and the scheduled monitor posts the same alerts and compliance digest it sends to Teams, with links back into Checkpoint.',
      'Checkpoint opens faster: its files now download together rather than one after another, about a quarter quicker on a slow mobile connection and twice as quick on a fast one. A loading screen shows straight away instead of a blank page, with a reload prompt if loading stalls.'
    ]
  },
  {
    version: '1.191.0',
    date: '2026-11-11',
    entries: [
      'Saved views: on any register, set the filters the way you like them and choose Save this view. One click brings them back, and you can pick one for the screen to open with. Saved for you, in the browser you are using.',
      'In-between states (In progress, In treatment, Medium) are now amber, so they no longer look like buttons and links. Orange is kept for things you can press.',
      'Owners in the registers show an initials badge with the name on one line.',
      'The summary tiles are the same compact size on every screen, so tables start higher up the page.',
      'On a wide screen the Dashboard\u2019s cards sit in two columns instead of one long stack.'
    ]
  },
  {
    version: '1.190.0',
    date: '2026-11-11',
    entries: [
      'The browser\u2019s Back and Forward buttons now move between Checkpoint\u2019s screens instead of leaving Checkpoint. With a side panel open, Back closes the panel first.',
      'On a phone: the framework tabs on the Statement of Applicability run as one row you swipe, Export and More menus open along the bottom of the screen, a row\u2019s buttons wrap instead of pushing the page sideways, and menu items and buttons are taller and easier to press.',
      'Easier to scan: Critical ratings carry a solid edge so they stand out from High, record references such as R-002 stay on one line, the small grey text under titles is set tighter and reads more easily, and table rows no longer show through above the column headings while scrolling.'
    ]
  },
  {
    version: '1.189.0',
    date: '2026-11-01',
    entries: [
      'Guided GitHub set-up (Integrations \u203a GitHub): enter your organisation name and Checkpoint opens GitHub\u2019s new-app form with the read-only permissions already filled in; the SharePoint grant request is written out with this site\u2019s ID (or reuse the nightly monitor\u2019s app, which already has access); and the collector downloads as a zip with your tenant\u2019s settings already in its workflow. What is left is two secrets and one run.',
      'The GitHub permission list in Checkpoint now matches the set-up guide exactly, including organisation Administration (read) for the two-factor check.'
    ]
  },
  {
    version: '1.188.0',
    date: '2026-10-31',
    entries: [
      'Regulatory updates on the Dashboard: changes from ASD, the OAIC and standards bodies that affect your frameworks, each with what changed, the controls it touches, what to do and its source. Raise any step as an action (due before an obligation starts), and mark the update reviewed: the review is recorded and audited.',
      'The first updates: the ASD Essentials (15 October 2026), the September 2026 ISM (app consent, AI agents, threat hunting), Privacy Act automated-decision transparency from 10 December 2026, and ISO/IEC 27701:2025.'
    ]
  },
  {
    version: '1.187.0',
    date: '2026-10-31',
    entries: [
      'Microsoft 365 Copilot (Settings \u203a Notifications): turn it on and Checkpoint keeps a dated briefing in your SharePoint site, covering overdue and upcoming actions, audits and certificates, approvals, recurring activities, top risks and attack paths, refreshed after each scan and daily. Download the Checkpoint agent for your Teams administrator to upload, and ask Copilot what is overdue, when the next audit is or what to fix first. Copilot only shows each person what they can already open.',
      'The Teams digest now links each overdue or upcoming action straight to it in Checkpoint, and each document waiting for approval to the Documents screen, with Open actions and Approve documents buttons.',
      'Links into Checkpoint (from Teams, email or anywhere) open the screen and item they point to, even when you need to sign in first.'
    ]
  },
  {
    version: '1.186.0',
    date: '2026-10-31',
    entries: [
      'How an attacker could get in: the Scan screen now reads your failing and partial checks as the routes they open. Six common routes into Microsoft 365 (password guessing to tenant takeover, phishing to ransomware, a malicious app consent, a stolen session, a leaver\u2019s account, files shared out), each shown only when every link in it is weak, with where to break it and its MITRE ATT&CK techniques.',
      'Fix first names the one check whose fix alone breaks the most of those paths. The paths also get their own board slide.'
    ]
  },
  {
    version: '1.185.0',
    date: '2026-10-31',
    entries: [
      'Import your existing Statement of Applicability from a spreadsheet (SoA, Export menu, Import SoA): applicability, reasons for inclusion and exclusion, status, owner and evidence link for each control. Codes are found however they are written, you see every change before it is made, and rows Checkpoint cannot place (such as 2013 codes) are listed rather than guessed.',
      'A written reason for including a control is now kept with it and leads its justification for inclusion in the SoA, separate from the exclusion reason.',
      'Already certified? The Dashboard asks once. Yes records your certificate, schedules the surveillance audits and replaces the path to certification with a checklist for bringing your ISMS across: SoA, risks, suppliers, actions and findings, policies and the first scan.'
    ]
  },
  {
    version: '1.184.0',
    date: '2026-10-31',
    entries: [
      'ISO 27701 and ISO 42001 now have their own recurring activities on the compliance calendar. Privacy: ROPA review, privacy impact assessment review, privacy requests and complaints, retention and disposal, and processors and overseas transfers. AI: AI systems register review, impact assessment review, AI policy review and AI system monitoring. Each is offered only while its module is licensed.',
      'Completing a recurring activity now verifies the matching controls in every framework it covers: the access review, log review, restore test, supplier review, awareness training, incident response exercise and legal review also verify their ISO 27701 Annex A.3 counterparts.',
      'Two new posture checks with the ISO 42001 module: AI apps connected to Microsoft 365 that are not in the AI systems register, and AI systems without a current, completed impact assessment (a fail for a high-risk system). Both update as the register changes, and suggest the status of the ISO 42001 controls they evidence.'
    ]
  },
  {
    version: '1.183.0',
    date: '2026-10-26',
    entries: [
      'ASD Essentials: rate an action once and apply it to the other domains it covers. Tick the domains where the same rating, reasoning and evidence hold; each one can still be changed on its own later.',
      'Raise an action from any rating: it goes to the Actions register with an owner, a due date (sooner for not effective) and a link back, and shows on the rating until it is done.',
      'Ratings now have a review date, every 6, 12 or 24 months. Ratings past it are flagged, Rate the next action moves on to them once everything is rated, and the yearly re-assessment can be put on the compliance calendar in one click.',
      'The principle heatmap, as in ASD\u2019s Assessment Workbook: every principle in every domain at a glance, in the app, in the report and on a new ASD Essentials board slide.',
      'An ASD Essentials card on the Dashboard shows % effective by domain, ratings due for review and open actions. Partners see each client\u2019s Essentials progress in the owner console and the monthly portfolio report.'
    ]
  },
  {
    version: '1.182.0',
    date: '2026-10-26',
    entries: [
      'ASD Essentials for enterprise IT, the successor to the Essential Eight, is a new module with its own screen: the eight domains in ASD\u2019s priority order, each of the 58 actions rated in the domains it applies to as not assessed, not effective, partially effective or fully effective.',
      'Scores follow ASD\u2019s Assessment Workbook: a principle takes the rating of its weakest action, and each domain shows its % effective, counting partially effective principles as half.',
      'Rating an action shows ASD\u2019s indicators of good practice for each rating. Tick what you observe and Checkpoint suggests a rating; you decide, and record your reasoning and evidence. Posture scan results that bear on the action are shown as evidence.',
      'Rate the next action takes you through the capability domains and phase 1 first, as ASD recommends. Export CSV gives the workbook\u2019s columns, and Open as a document gives the domain summary and every rating.',
      'ASD Essentials replaces the Essential Eight in the price list at the same price. The Essential Eight stays available where a contract or insurer still names it.'
    ]
  },
  {
    version: '1.181.0',
    date: '2026-10-25',
    entries: [
      'Content starts higher. On a page you have visited before, the introduction under the heading folds into one \u201cAbout this page\u201d line, and the next step shows as a thin strip.',
      'One next step on the Dashboard: the Next step bar no longer repeats there, and the path to certification card has a single Continue button. Do next is the list to work from.',
      'The Statement of Applicability starts with the framework switcher. The evidence check and exclusions sit side by side as one compact strip.',
      'Fewer buttons on the registers: Export CSV, Excel, Word and Import CSV are now in one Export menu, and where three or more other buttons were left, they are in a More menu.',
      'Buttons and status chips use sentence case, and risk review dates read like the rest of the app (5 Oct rather than 2026-10-05).',
      'On phones, the top bar is one row (menu, organisation, search and More, with Run posture scan inside More), and register rows show as cards with each field labelled.',
      'My tasks groups your tasks into Overdue, This week and Later. The demo\u2019s \u201cviewing as\u201d and the email preference are in a small settings menu.'
    ]
  },
  {
    version: '1.180.0',
    date: '2026-10-25',
    entries: [
      'Follow up a phishing simulation from Training: Checkpoint reads the latest Microsoft Defender attack simulation, shows who was compromised and who reported it, assigns the security awareness course to everyone compromised who does not already have it, tracks their completion, and files the result as A.6.3 evidence. Needs Defender for Office 365 Plan 2.',
      'Group access in the access review: choose the groups that grant access to sensitive information, and each membership becomes a line for the group\u2019s owner to confirm. Members whose accounts are unused are suggested for removal, and guests are flagged to check.',
      'Integrated audits: from an ISO 27001, ISO 42001 or ISO 27701 audit, plan the other standards you hold on the same day with the same auditor. Shared clauses (7.1 to 7.5, 9.2, 9.3, 10.1 and 10.2) are recorded once and carried across; each audit keeps its own Annex A lines and report.',
      'Partners: a monthly portfolio report in the owner console\u2019s Delivery tab, with headline counts, every client\u2019s status and what needs attention, and each client\u2019s status note ready to open as an email draft.'
    ]
  },
  {
    version: '1.179.0',
    date: '2026-10-25',
    entries: [
      'ISO 42001 Annex A controls now keep their own evidence. Marking an ISO 27001 control Implemented no longer offers to copy its status and evidence onto the related ISO 42001 control (for example, the information security policy onto the AI policy, A.2.2), and ISO 42001 controls no longer copy onto other frameworks. Other frameworks that share controls with ISO 27001 still do.',
      'If evidence was already copied across, the ISO 42001 Statement of Applicability lists the affected controls and removes the copied link in one click, putting each control back to its status before the copy so its own evidence can be linked.',
      'Shared clauses across ISO 27001, ISO 42001 and ISO 27701. When you hold more than one of these standards, marking clause 7.1 to 7.5 (resources, competence, awareness, communication, documented information), 9.2 (internal audit), 9.3 (management review) or 10.1 and 10.2 (improvement) Implemented offers to use the same evidence for that clause in the other standards. Each becomes Implemented only if its own requirements are met. Policy, risk, objectives and operation clauses stay separate: their numbers match but their subject does not.'
    ]
  },
  {
    version: '1.178.0',
    date: '2026-10-24',
    entries: [
      'Audit interviews fitted around people\u2019s calendars. Before the invites go, Checkpoint reads each person\u2019s free and busy times (and the auditor\u2019s) from Outlook and moves every interview to when both are free, keeping lunch clear. Anyone busy during the opening or closing meeting is named so you can move it. Free/busy only: Checkpoint cannot see what a meeting is or who is in it. Asks once for the Calendars.ReadBasic permission.',
      'Paste an interview\u2019s Teams recap or transcript into the audit, and your own Azure OpenAI drafts what was said and shown on each line it covers, with the result it supports. Each draft waits on its line: accept it, use it as the note, change it or dismiss it. Nothing is recorded until you do.',
      'Change management evidence from GitHub (A.8.32). The GitHub collector now draws the sample an auditor would: pull requests merged in the last 90 days, a reproducible random 25, each checked for an approval from someone other than its author, passing checks, and the ticket or issue behind it. A new check scores it, and Integrations, GitHub, Change sample shows the table and files it as A.8.32 evidence. The collector\u2019s GitHub App needs read access to pull requests, checks and commit statuses.'
    ]
  },
  {
    version: '1.177.0',
    date: '2026-10-24',
    entries: [
      'The quarterly access review, done in Checkpoint. It lists every account from Microsoft 365 with its last sign-in and admin roles, and suggests which to remove. Admins and guests come to the review owner; staff go to their manager. Email each reviewer their list, record their answers (or they answer under My tasks), and finishing raises an action for each account to remove, files the review as A.5.18 evidence and completes the calendar activity. Checkpoint reads the directory and never changes it.',
      'Account check: admin accounts not used in 90 days, disabled accounts still holding admin roles or licences, guests and staff accounts nobody uses. Checked weekly, shown on the audit radar, and mark an account as expected (an emergency access account, say) until a review date. Needs Microsoft Entra ID P1 for sign-in activity; without it, the role and licence checks still run.',
      'Backup restore tests on a proper record: pick the data set (Checkpoint suggests the one tested longest ago), record what was restored, from which backup and how long it took. It is checked against the data set\u2019s recovery time objective, a failed or slow restore raises an action, and the record is filed as A.8.13 evidence. Untested data sets and failed restores show on the audit radar.'
    ]
  },
  {
    version: '1.176.0',
    date: '2026-10-24',
    entries: [
      'Partners see every client\u2019s internal audit in the owner console. The Delivery tab gains an Internal audit column and an Internal audits section: the next audit and whether it is ready (evidence requested, invites sent, lines recorded), the last result, open audit findings and what the audit radar would raise, soonest and overdue first.',
      'New attention flags: an internal audit past its planned date, evidence not requested two weeks out, invites not sent a week out, open major nonconformities or past-due audit findings, major issues on the audit radar, and no internal audit scheduled. Clients share counts, dates and the radar\u2019s top headlines at Sync, never notes or evidence.'
    ]
  },
  {
    version: '1.175.0',
    date: '2026-10-24',
    entries: [
      'The audit day, planned for you. From any planned audit, the interview plan schedules who to see and when: an opening meeting, top management first, then each owner for 10 minutes plus 5 per item, lunch, 45 minutes for the auditor to confirm findings, and the closing meeting. Only lines that still need a person are scheduled; ones already recorded, unchanged or expected to conform are not. Each interview lists its questions, drawn from what Checkpoint found, the clause, the evidence the control needs and the sample.',
      'Send interview invites: each person gets an email with their questions and a calendar invite for their interview and the opening and closing meetings. The full schedule downloads as a calendar file for the auditor.',
      'Opening and closing meeting packs. The interview plan opens with the opening meeting (scope, criteria, method, how findings are graded, timetable). The closing meeting pack gives the conclusion, every finding with its owner and due date, what was shown to work and the next steps, with sign-off lines.',
      'One next step on every audit: request evidence, send invites, confirm the expected conforms, work through what needs you, then hold the closing meeting. Completing an audit now files the report and closing pack as Clause 9.2 evidence, and offers to send the closing summary to top management and the finding owners.'
    ]
  },
  {
    version: '1.174.0',
    date: '2026-10-24',
    entries: [
      'Unchanged lines carry forward. In a surveillance year, a line that conformed at the last audit, still points at the same evidence and fails nothing Checkpoint tests today is marked Unchanged, with the audit it carries from. Re-confirm it with one click, or all of them with the suggested Conforms. Checkpoint now remembers the evidence each result was based on, so next year it can tell when that changes.',
      'Ask owners for evidence before the audit. From a planned audit, one button emails each owner the lines the auditor will look at that have no current evidence, what to provide and where to put it, due a week before the audit. Each line shows who was asked and by when, and the requests reach the owners\u2019 weekly reminders.',
      'A clearer first visit to Internal audits: instead of four tiles reading 0, one step that plans the programme for you (a pre-certification audit, or a three-year programme once certified). You only name the auditor.'
    ]
  },
  {
    version: '1.173.0',
    date: '2026-10-24',
    entries: [
      'Audit radar, on the Internal audits page: what an auditor would raise if they looked today, found by cross-checking your registers rather than one record at a time. A control marked Implemented that fails its own posture check; a risk relying on a control that is excluded or not built; a policy promising an activity nobody has scheduled; objectives that cannot be measured; a management review with no decisions; nonconformities closed without a root cause or proof the fix worked. Each item says the clause or control it would be raised against and has the one button that fixes it. It marks what is new since the last audit and counts what has been resolved.',
      'The next audit starts with the radar: its findings flow into the matching workpack lines as tests.',
      'Findings are re-tested when their action closes. A nonconformity whose control now passes its posture check offers to record that as the effectiveness review; one that still fails says so when it is completed, and a closed finding whose control fails again shows on the radar.',
      'Conducting an audit is now a workspace: a wider panel with progress, the suggested results at a glance, and three piles: Needs you, Suggested conforms (confirm them in one click) and Recorded. Each line is one row with its result; open it to see what Checkpoint tested, the sample and your note.'
    ]
  },
  {
    version: '1.172.0',
    date: '2026-10-24',
    entries: [
      'Internal audits now arrive pre-tested. Before you open a workpack line, Checkpoint tests it against what it already holds: posture scan and collector results, evidence freshness, recurring activities and their records, the clause requirement checklists, policy vs practice, training and supplier reviews. Each line shows what passed and what failed, and a suggested result: conforms, opportunity for improvement, or minor or major nonconformity.',
      'Suggestions only: the auditor accepts, changes or ignores each one, as Clause 9.2 requires. Conforms is only suggested when an independent test passed, never because a control is marked Implemented. Accepting a nonconformity drafts the finding from the failed tests, with a short title and the full text kept in the action.',
      'Samples are drawn for you. Where a control is tested by sampling (leavers, new starters, incidents, documents, treated risks, corrective actions), Checkpoint picks the records at random from the last 12 months, seeded by the audit, so the same sample is drawn again on re-test, and the report says how it was chosen.',
      'The audit report records which results came from Checkpoint\'s tests, the sample used and who confirmed them. "Accept the suggested Conforms" records every passing line in one step.'
    ]
  },
  {
    version: '1.171.2',
    date: '2026-10-22',
    entries: [
      'A link longer than 255 characters (the most SharePoint accepts in a link field) is now caught before saving, with a plain message: use the file\'s Share menu and choose Copy link, which gives a short link. Previously the save failed with an unhelpful sync error. The same check is on the evidence link page owners use.'
    ]
  },
  {
    version: '1.171.1',
    date: '2026-10-22',
    entries: [
      'Fixed: "Add update" on an action failed with "Field \'Author\' is read-only". Updates now save, with the person who made them recorded. The first time someone who can manage the list opens Checkpoint, it adds the new column automatically.'
    ]
  },
  {
    version: '1.171.0',
    date: '2026-10-19',
    entries: [
      'Setup is clearer for a new client: every Microsoft permission now says what it is used for (eleven of them used to say only "Used by a posture check"), the permission list reads properly on a phone, the activation step is in plain English, and file pickers match the rest of the app.',
      'The sign-in screen says what Checkpoint does in plain words, and its two help links now look like links.',
      'Fixed the "Data residency" note on the first setup screen, which ran its heading into the text.',
      'On phones, the search box no longer shows a keyboard shortcut you cannot use.'
    ]
  },
  {
    version: '1.170.3',
    date: '2026-10-18',
    entries: [
      'Checkpoint now uses one typeface, Bricolage Grotesque, for all text, the same as the Compliance365 website. Generated reports and charts follow it too.'
    ]
  },
  {
    version: '1.170.2',
    date: '2026-10-18',
    entries: [
      'The last of the old gold is gone: in the light theme, "in progress" and warning states are now the dark brand orange, and the Start here progress bar and next-step outline fall back to orange as well.'
    ]
  },
  {
    version: '1.170.1',
    date: '2026-10-18',
    entries: [
      'The sign-in headline now reads "The compliance console that never leaves your tenant", matching the website.'
    ]
  },
  {
    version: '1.170.0',
    date: '2026-10-17',
    entries: [
      'The sign-in screen and the setup welcome now match the Compliance365 website and LinkedIn look: the second half of the headline is in the brand orange, with a soft orange glow and rings behind the sign-in screen.'
    ]
  },
  {
    version: '1.169.0',
    date: '2026-10-17',
    entries: [
      'The Compliance365 mark now has a brand-orange dot instead of the old gold, matching the orange "365" beside it: in the menu, the sign-in screen, report mastheads and the browser tab icon (which still turns red while you have an open Critical risk).'
    ]
  },
  {
    version: '1.168.0',
    date: '2026-10-17',
    entries: [
      'Menu badges now mean one thing everywhere: something needs your attention there. The Risk register badge counts risks above appetite or overdue for review, and the Actions register badge counts overdue actions, instead of every open one.',
      'Hover over any badge to see what it counts (for example, 17 clauses not started); a closed menu group lists everything that needs attention inside it. Screen readers read the same words.',
      'More room for the menu: the footer is now one compact block, and the rows are a little tighter, so the menu scrolls less on a laptop and fits on a larger screen.',
      'The menu fades at its top or bottom edge when there is more to scroll to.',
      'The Simple and Full menu choice is now a clear switch at the bottom of the menu.',
      'The first menu group is headed Home. Once your build is complete, Start here and Guided build leave the menu; they stay reachable from search.'
    ]
  },
  {
    version: '1.167.0',
    date: '2026-10-17',
    entries: [
      'Page help folds away once you have seen it: from your next visit, each page shows one About this page line (open it any time) instead of the full explanation, so the page starts with its content.',
      'Phones: Reset, Help and Settings sit behind a More button, so the top bar is one row shorter.',
      'The Next step bar now lines up on the left of the page help instead of floating to the right.',
      'Integrations on phones: the Reporting badge sits above each card\u2019s title instead of squeezing its description into a narrow column.',
      'Column headings stay on one line in every register, and the Actions register now fits inside its card on wide screens instead of running past the edge.'
    ]
  },
  {
    version: '1.166.1',
    date: '2026-10-17',
    entries: [
      'Fixed: an empty bar showed above the table on Actions, Suppliers, the Statement of Applicability and Documents. The bulk-action and focus bars now appear only when you select rows or filter.',
      'The search box in the top bar no longer shrinks to a sliver on laptop screens, and the top bar buttons stay on one line. The demo note next to the client name is left out below 1500 pixels wide to make room.'
    ]
  },
  {
    version: '1.166.0',
    date: '2026-10-17',
    entries: [
      'Fixed: saving the leadership meeting minutes on the day of the meeting made that same day the next meeting, so the next agenda could be prepared and sent for a meeting that had just finished. The next meeting now always comes after the slot of the last one held, whether it was held early, on the day or late.',
      'The next meeting is booked as soon as the minutes are saved. With the agenda set to send automatically, a calendar invite for the next meeting goes to the attendees straight away; otherwise the Send minutes prompt offers to send the minutes and the invite together. The agenda two working days before updates the same calendar entry instead of adding a second one.',
      'The leadership meeting card says whether the next meeting is in attendees\u2019 calendars yet, or whether its date changed after the invite went out, with a Send the invite button.',
      'Already in calendars: when someone has sent their own Outlook invite for the next meeting, record it as booked instead. Checkpoint sends nothing, and the agenda two working days before goes without a calendar attachment, so attendees keep one entry.'
    ]
  },
  {
    version: '1.165.0',
    date: '2026-10-15',
    entries: [
      'New Privacy registers (shown with ISO 27701 or the Privacy Act). Records of processing: for each activity, the purpose, lawful basis, whose information and what kinds, sources, the suppliers and others who receive it, countries it is sent to and the basis for that, retention, the systems it is held in, and how consent is obtained, recorded and withdrawn. Checkpoint lists what each record is still missing and the ISO 27701 controls it evidences, and prints the full records of processing as a report.',
      'Privacy impact assessments per processing activity. Checkpoint says when one is expected (sensitive information, an overseas transfer, automated decisions); work through collection, use, accuracy, security, access, overseas transfer and retention, rate each risk, record what reduces it and a decision. It prints as a report and evidences A.1.2.6.',
      'A log of requests from individuals: access, correction, deletion, objection, consent withdrawal and complaints, with a 30-day default due date, identity check and outcome. Overdue requests show on the nav. Record a reference only, never the person\'s details.',
      'SOC 2 report pack on the SOC 2 tab of the Statement of Applicability: evidence for each criterion in every month of the observation period, subservice organisations (carved out or inclusive) with the controls you rely on them for, complementary user entity controls (start from a typical list), a draft system description following the AICPA description criteria, and a bridge letter for the gap after your last report.',
      'More honest scan suggestions for SOC 2 and ISO 27701. A single Microsoft 365 setting no longer suggests a whole SOC 2 criterion is implemented: a pass suggests In progress. ISO 27701 no longer treats the audit log as a record of PII transfers or disclosures, sensitivity labels as processing records, or guest access as processor contracts. SOC 2 Type II operating-effectiveness evidence still counts every scan.'
    ]
  },
  {
    version: '1.164.0',
    date: '2026-10-15',
    entries: [
      'AI impact assessments are now a real assessment, not just a status. For each AI system, record who is affected (individuals, groups, society, the environment), the benefits and possible harms, how likely and how severe, what reduces them and what is left, then a decision and who made it. It follows ISO/IEC 42005:2025 and evidences ISO 42001 A.5.2 to A.5.5. Checkpoint works out the status and lists what is still missing, any medium or high harm can go straight into the risk register, and the assessment prints as a report for your auditor.',
      'Each assessment has a reassessment date and triggers (a model change, new data, a new use, an incident, a change in the law), and an overdue one reopens.',
      'The AI register now records each system\'s intended use (A.9.4), data provenance (A.7.5), your role (provider, deployer or both) and who does what between you and the provider (A.10.2).',
      'EU AI Act screening shows when each obligation applies for the system\'s tier, as amended by the 2026 Digital Omnibus: high-risk Annex III obligations from 2 December 2027, transparency duties since 2 August 2026. It also lists the AI literacy duty (Article 4) for every system.',
      'New card on the AI register: Australia\'s Guidance for AI Adoption (October 2025). It maps the six essential practices to ISO 42001 and shows how far your register evidences each one.',
      'ISO 42001 scan suggestions are more honest. Microsoft 365 security checks such as MFA and patching no longer suggest that AI controls about documenting resources (A.4.2, A.4.5) are implemented. Where a check still speaks to an AI control (audit logging for AI event logs, sensitivity labels for data resources), a pass suggests In progress, never Implemented.'
    ]
  },
  {
    version: '1.163.0',
    date: '2026-10-15',
    entries: [
      'Essential Eight now explains itself. The Statement of Applicability has a "How Essential Eight works here" panel: pick your target maturity, see which strategies the scan can suggest a status for in your tenant and what each check says now, and which strategies are yours to assess (user application hardening and backups always are).',
      'Each strategy lists what the scan cannot see, such as servers outside Intune, how often scans run, and how admin requests are approved, so a passing check is never read as the level being met. A strategy whose checks returned no reading on the last scan is flagged rather than shown as automated.',
      'More of Essential Eight is read from Defender, for tenants with Defender advanced hunting (Defender for Endpoint Plan 2 or Defender Vulnerability Management). Application control is read from device events (enforcing, or only auditing, which ML1 does not accept). Macro settings are read from Defender\'s per-device configuration assessment, and so are the Office and PDF reader attack surface reduction rules, so user application hardening (E8.4) gets a scan suggestion for the first time. Tenants without advanced hunting keep the Secure Score readings.',
      'Patching is now two checks, applications (E8.2) and operating systems (E8.6), and each also looks for end-of-support software, which both strategies\' ML1 requires removed or replaced.',
      'Suggestions now land on each maturity level a check speaks to, not just your target level, so ML1 rows get them too. Where a check covers only part of a level (for example, phishing-resistant MFA for admins at ML2), a pass suggests In progress, not Implemented.'
    ]
  },
  {
    version: '1.162.0',
    date: '2026-10-15',
    entries: [
      'Objectives library: choose from about 30 sample objectives instead of writing them from scratch. Each shows what it protects (confidentiality, integrity, availability: one, two or all three), with filters for each. Tick as many as fit, give them an owner and date, and add them in one go. Checkpoint measures the ones marked "Measured by Checkpoint"; you record progress on the rest.',
      'Write your own: the new objective form and the edit form now ask what the objective protects (tick C, I and/or A). The register shows the tags on every objective, and the policy\'s objectives statement includes them.',
      'A new tile shows how many objectives protect each of C, I and A, and points to the library when one of them has nothing.'
    ]
  },
  {
    version: '1.161.0',
    date: '2026-10-15',
    entries: [
      'Training is easier to take: each course now goes one lesson at a time, with an illustration, three things to remember and a "What would you do?" scenario. The full text sits behind More detail, and a progress bar shows how far through you are.',
      'Three formats per course: Full (about 15 minutes), Quick (5 minutes, for refreshers) and a printable Toolbox talk for teams away from a screen, with talking points, questions to ask the group and a sign-on sheet. Record a toolbox talk marks everyone who attended as complete, by toolbox talk.',
      'The check is no longer the same five questions every time. Each course has a bank of 12, each attempt draws a fresh mix, and the answers are shuffled, so a retake tests understanding rather than memory.',
      'Courses show your organisation\'s own details: who to report a security concern to, the privacy contact and the approved AI tools. Set them once on the Training page; anything left blank is left out.',
      'Is the training working? Checkpoint now records which questions each person got right or wrong, and shows the questions people miss most. It is your Clause 7.2 effectiveness evidence, and the leadership meeting\'s People item raises any question missed by 30% or more.',
      'A 3-minute refresher every month: twelve short topics in rotation (sign-in prompts, invoice fraud, QR codes, AI tools and more), each with one habit and one question, plus a line on your own recent incidents and any exploited flaw in software you use. Send it to everyone from the Training page.'
    ]
  },
  {
    version: '1.160.0',
    date: '2026-10-15',
    entries: [
      'The leadership meeting now runs facts first: Incidents, Security posture, Risks, then Actions and Needs a decision, so the risk discussion is informed by what happened and the actions follow from it. "At a glance" uses the same order. Any meeting can still move items.',
      'Since last meeting: before the meeting is held, the drawer shows the previous meeting\'s outcome and each decision it raised, marked Done, Open or Overdue, with a link to the action.',
      'Suggest the outcome: one click drafts the one-line outcome from what the meeting decided (actions closed or extended, risks accepted or treated, new actions). Left blank, the outcome is filled the same way when the minutes are saved. Edit it as you like.',
      'Paste the Teams recap: paste a Teams meeting recap, Copilot summary or transcript and your own Azure OpenAI drafts a minute and any decisions for each agenda item, from the recap only. The drafts appear in the boxes for you to check; nothing is saved until you save the minutes, and the record notes that AI helped draft them.'
    ]
  },
  {
    version: '1.159.0',
    date: '2026-10-14',
    entries: [
      'Leadership meeting minutes are quicker to take. Each agenda item now has one box: write what was said, and start a line with "Decision:" (what - owner - due date) to raise it as an action when the minutes are saved. The separate "+ Decision" form and second box are gone.',
      'Noted, no change: one click on any item records its figures as they stand and moves on to the next item.',
      'One item at a time: only the item being minuted is open, with Next to move on. The others fold to a single line showing whether they are done, and a progress line shows how many items are minuted.',
      'Attendance: tick who was there from the invite list (the chair, the ISMS owner, the facilitator and the attendees), add anyone else, and those not ticked are recorded as apologies in the minutes.',
      'Preview minutes shows the email exactly as attendees will receive it, with new decisions marked "New", before anything is saved or sent.'
    ]
  },
  {
    version: '1.158.1',
    date: '2026-10-10',
    entries: [
      'Demo: when you send the optional pricing request from the demo, it now also says how you first found the Compliance365 website (the first page, the site you came from, and any campaign), only if you accepted analytics cookies there. Nothing else changes.'
    ]
  },
  {
    version: '1.158.0',
    date: '2026-10-10',
    entries: [
      'Fixed: saving an edited policy or document in a live tenant failed with "savePolicyDraft is not a function". The SharePoint save had ended up inside the demo, so only the demo could save edits. Edits now save to the PolicyDrafts list in your SharePoint, and re-editing a document whose edits were reset reuses its existing record rather than adding a second one.',
      'Not a Microsoft 365 administrator? The sign-in screen and the "Before you sign in" step now offer "Ask your IT admin to approve it": a drafted email with the one-off approval link, what it grants and why, which opens in your email app (and is copied, for a ticket or chat). If Microsoft turns sign-in away because no administrator has approved Checkpoint yet, the sign-in screen now says so and offers the same email.',
      'The "Before you sign in" step now says plainly that the one approval also covers the two permissions that write (Sites.Manage.All for Checkpoint\'s own SharePoint lists, Mail.Send for email you choose to send), all delegated.',
      'After a self-serve purchase is confirmed, Checkpoint offers to book the free 30-minute setup call that comes with it.',
      'Demo: after a couple of minutes exploring, an optional corner card offers pricing for your size and a 15-minute walkthrough. Close it and it does not come back.'
    ]
  },
  {
    version: '1.157.0',
    date: '2026-10-10',
    entries: [
      'Demo: SOC 2, Essential Eight, ISO 42001, ISO 27701, NIST CSF and DISP/IRAP in the sample tenant are now part-way through, like ISO 27001, so their Statement of Applicability tabs show implemented, in-progress and not-started controls with owners and evidence rather than a page of Not started.',
      'A demo link can open the Statement of Applicability on a chosen framework (?demo=1&view=soa&fw=essential8). The website uses it to open the screen each screenshot shows.',
      'The status list in the Statement of Applicability is wide enough to show the whole status, so Implemented is no longer cut off.'
    ]
  },
  {
    version: '1.156.0',
    date: '2026-10-10',
    entries: [
      'Guided mode. Checkpoint opens on Start here, the Next step bar shows on every screen, and the menu lists only the screens for the steps reached so far (Show full menu still lists everything). It works out where you are from your own records, so an organisation part-way through picks up where it is. Switch it off in Settings → Features.',
      'A tenant setting Checkpoint up for the first time also gets a weekly compliance digest to the person who set it up. With guided mode on, the digest opens with the next step and a button straight to it. It is sent by the scheduled monitor where that is deployed, or with Send digest now.',
      'Help now has "Tell Compliance365": say what you were trying to do, and your email app opens a message to Compliance365 with the screen and step you were on.'
    ]
  },
  {
    version: '1.155.0',
    date: '2026-10-10',
    entries: [
      'New: Start here. Checkpoint now opens on a page that shows which of the ten steps you are on, the two or three things to do now (each with the button that does it), and what comes after. It is first in the menu, and Checkpoint opens on it until the management system is built.',
      'New: a Next step bar at the top of every screen, with the one thing to do next and a button that takes you there. Hide it if you do not want it; Start here can show it again.',
      'New: how-to guides. Help, at the top of every screen, lists short step-by-step guides for what you do in Checkpoint: linking evidence, approving a policy, running the posture scan, adding a risk, sending policies to staff, the internal audit and giving your auditor access. Each screen links the guides that apply to it, and Start here shows the ones for your current step.'
    ]
  },
  {
    version: '1.154.0',
    date: '2026-10-10',
    entries: [
      'Opening Checkpoint in a new tab or window no longer needs a click. If this browser has signed in before and you are still signed in to Microsoft, Checkpoint signs you in on its own; if not, you see the Sign in button as before. Signing out turns this off until you next click Sign in.',
      'Faster sign-in, fourth pass. Checkpoint remembers in this browser, for a day, which Microsoft 365 features your licences include, so sign-in no longer waits for that check. The check still runs in the background and replaces the remembered answer when it finishes, and a posture scan always uses the fresh answer.'
    ]
  },
  {
    version: '1.153.0',
    date: '2026-10-10',
    entries: [
      'Sign in with Microsoft now goes straight to Microsoft for everyone, every time, instead of opening the set-up welcome and the list of permissions first. The list is still one click away on the sign-in screen (See exactly what Checkpoint asks for), for an administrator who wants to read it before approving.'
    ]
  },
  {
    version: '1.152.0',
    date: '2026-10-10',
    entries: [
      'A cleaner sign-in. If you have used Checkpoint in this browser before, Sign in with Microsoft now goes straight through, without the set-up welcome or the permissions explanation, and without Microsoft\u2019s account picker. Use a different account is beneath the button when you need it.',
      'While it loads, you see three plain steps (checking your access, loading your registers, preparing your dashboard) instead of a spinner reading out each technical check. Messages about creating lists now appear only when Checkpoint is actually creating them.',
      'Faster sign-in, third pass. The check of which Microsoft 365 features your licences include now starts at the beginning of sign-in, asks about every feature at once, and no longer retries features your tenant is not licensed for. That check was most of the wait.'
    ]
  },
  {
    version: '1.151.0',
    date: '2026-10-10',
    entries: [
      'Faster sign-in, second pass. The access check, the licence check and your framework packs now run at the same time instead of one after another. Your SharePoint site and its lists are looked up once per sign-in instead of three times. The start-up checks on your lists run together. Long registers such as the audit log are read 999 rows at a time instead of 200.',
      'Settings \u2192 Setup health now shows how long this sign-in took and which step took the time, so a slow sign-in can be traced.'
    ]
  },
  {
    version: '1.150.0',
    date: '2026-10-10',
    entries: [
      'Faster sign-in. After you sign in, Checkpoint now reads your registers from SharePoint six at a time instead of one after another, and no longer reads the controls and clauses lists twice. On a typical connection the wait before the dashboard appears is a fraction of what it was.'
    ]
  },
  {
    version: '1.149.0',
    date: '2026-10-10',
    entries: [
      'Review before approval. In Settings \u2192 Approvals, choose which drafts a second person checks before they are approved: none, the information security policy, every policy or every generated document. The reviewer is asked through My tasks (and by email in your tenant) and records Reviewed or Changes requested with comments. The person who prepared a draft cannot review it, and the reviewer cannot approve it. Any edit after the review ends it. The review shows in the document history and on the sign-off table of the printed and Word copies.',
      'Risk acceptance by the person accountable. With the second Approvals setting on, accepting a residual risk sends a request to the person accepting it, who records the decision signed in as themselves. The audit log shows who asked and who accepted.',
      'Both settings are off by default, so a small team keeps a single approval step.',
      'Requests from the auditor. During an audit, log each request the certification auditor makes, with who will answer and when it is due, and answer it with a note and an evidence link. The auditor reads every request and its answer in the Auditor guide, and the person answering sees open ones in My tasks. Checkpoint creates a new Audit Requests list for this.',
      'Draft breach notices. A privacy-breach incident now drafts the statement to the OAIC and the notice to affected people, with the four things the Privacy Act requires: who you are and how to contact you, what happened, the information involved and what people should do. Checkpoint shows the three-part test for a notifiable breach first, and sends nothing.',
      'Faster start-up: the What\u2019s new list now loads only when you open it, taking about 70KB off every start.',
      'The demo can open on a particular screen, so the website\u2019s feature pages show the feature they describe.'
    ]
  },
  {
    version: '1.148.0',
    date: '2026-10-10',
    entries: [
      'Actions can be worked as tickets in Planner, Jira or ServiceNow. A Power Automate flow in your tenant opens the ticket and keeps its status in a new Ticket Links list (POWER-AUTOMATE.md, flows 5 and 6). Each action shows its ticket, and when a ticket is done Checkpoint offers to complete the action, recording it in the progress log and audit log with the ticket as the reference. Nonconformities are never closed from a ticket: they open their corrective action record. You can also link a ticket by hand from the action.',
      'Excel exports: every main register downloads as an Excel workbook with a frozen, filterable header, and Settings has one workbook with every register on its own sheet.',
      'Word exports of the Statement of Applicability, risk register and asset register, as controlled documents: landscape, document control, the header row repeated on every page, and Page X of Y.',
      'Every export is recorded in the audit log.'
    ]
  },
  {
    version: '1.147.0',
    date: '2026-10-10',
    entries: [
      'The approval table is signed from Checkpoint\u2019s own record. When the approver approves in Checkpoint (for example from My tasks), the signature cell reads \u201cApproved electronically in Checkpoint by \u2026 on \u2026\u201d. When someone records another person\u2019s approval, it says who recorded it, so the document never claims more than happened.',
      'Document history is real. The history table lists each draft, revision and approval of the document, with dates and names, from Checkpoint\u2019s audit log. Several edits between two approvals show as one row.',
      'Fixed: an approved policy printed or exported later showed that day as its approval and effective date. It now shows the date approval was given, in every layout and in Word.',
      'Standard, Formal and Minimal policies and the Auditor Pack now print with a running header and footer in the page margin, including Page X of Y, like the Enterprise layout and reports.'
    ]
  },
  {
    version: '1.146.0',
    date: '2026-10-10',
    entries: [
      'Policy documents have a new Enterprise layout, now the default. Each document opens with a cover page, then document control, version history and an approval table with a signature column, then a numbered contents page. Sections and policy clauses are numbered (5.1, 5.2 and so on), so people can cite a clause. Printed and PDF copies carry the classification, title, organisation, version and Page X of Y on every page.',
      'The Word export matches it: the same cover, tables, numbered contents and clauses, and a real Word footer with Page X of Y that stays correct as you edit.',
      'Reports (Statement of Applicability, board and audit reports) print with a running header and footer in the page margin on every page, including Page X of Y. Before, on a page a long table ran onto, the header could print over the content.',
      'Enterprise uses your brand colour when one is set in Settings, otherwise a dark navy. The Standard, Formal and Minimal layouts are unchanged and still available under Settings, Policy document layout. Documents already generated keep their look until you generate them again.'
    ]
  },
  {
    version: '1.145.0',
    date: '2026-10-09',
    entries: [
      'Everything feeds the leadership meeting. Threat intel is now under Security posture: how many exploited vulnerabilities affect you, how many remediation actions are open, and which relevant advisories have not been assessed or are past CISA\u2019s fix-by date. It also gets a traffic light in the at-a-glance figures.',
      'Incidents link to the risk they are evidence of. An incident\u2019s panel suggests the business risk it belongs to (for example a lost laptop goes to the device risk), preferring the risk already in your register, so you never get one new risk per incident. Linking can also ask the risk owner to reassess the likelihood. The risk\u2019s panel lists the incidents where it happened, and the meeting names each incident\u2019s risk and asks about any that have none.',
      'Supplier questionnaire gaps are treated. An answer of No or Unknown on certification, encryption, MFA or incident notification is listed as a gap on the supplier. One click raises one action against your supplier risk, links the supplier to that risk, and counts towards that risk\u2019s treatment. Recording answers with gaps offers this straight away, and the meeting lists suppliers whose gaps nobody is treating yet.',
      'One word: supplier. Every screen, email, document and guide now says supplier rather than vendor, matching ISO 27001. Your registers, imports and history are unchanged: CSV files with a Vendor column still import, and history recorded before the change still counts.',
      'The meeting is called the leadership security meeting everywhere, including the agenda, minutes and follow-up emails, and the calendar invite.',
      'Trust Center: with at least two meetings held in the last three months it shows that leadership reviews security monthly, and it shows the date of your latest supplier security review.',
      'Taking minutes is shorter: the actions and incidents shown with their buttons are no longer listed a second time above them.',
      'Fixed: an action raised with Treat in the meeting now counts towards the risk\u2019s treatment progress and residual rating.',
      'Fixed: an action closed in the meeting, or closed by accepting the risk, was saved with a status the Actions register does not use, so it kept counting as open and overdue. It is now Completed or Closed, and any saved before read as Closed.'
    ]
  },
  {
    version: '1.144.0',
    date: '2026-10-09',
    entries: [
      'One leadership security meeting. The monthly security review and the management review are now the same series of meetings, organised by business topic rather than by clause. Every meeting covers actions, risks, incidents and performance. The meeting you set as the management review (yearly by default, or every 3 or 6 months) also records the conclusion on the ISMS. The meeting now leads the Management review page.',
      'Decide in the meeting. While taking the minutes, each overdue or due-soon action has Close, Extend and Reassign buttons. Each risk above appetite has Accept (recorded on the risk with who and when, and a reminder to look at it again) and Treat (raises an action against the risk). Each incident has a button that turns a lesson learned into an action. Every decision is in the minutes.',
      'Yearly topics only when due. Interested parties and legal requirements, internal and external issues and scope, audit results, and resources join whichever meeting they fall due at: a year after leadership last covered them, or sooner when the register behind them changes. They come with their own time and their own figures, so monthly meetings stay short.',
      'Clause 9.3 coverage panel. It shows, for each 9.3.2 input (a to g), when a meeting last covered it in the past 12 months, and when the conclusion on the ISMS was last recorded. This is what an auditor asks for, without one long annual meeting.',
      'At the management review meeting, the chair answers whether the ISMS is still suitable, adequate and effective ("Partly" or "No" needs a reason), and records changes and resources. Saving creates the management review record with what was discussed against each input, the chair can sign off there or later from My tasks, the next review is booked on the calendar, and the minutes are filed as Clause 9.3 evidence as well as 9.1.',
      'A review held outside the meeting can still be recorded in four steps. Meetings and reviews recorded before this release still count towards the coverage.'
    ]
  },
  {
    version: '1.143.0',
    date: '2026-10-09',
    entries: [
      'Run a management review: the meeting in four steps. 1, who chairs and who attends, picked from your Microsoft 365 directory. 2, each Clause 9.3.2 input, already drafted from your records: mark it Noted or Action needed and note what was discussed. The actions from the previous review are listed with their current status. 3, the conclusion ISO 27001 Clause 9.3 exists for (is the ISMS still suitable, adequate and effective, with a reason for anything less than yes), then improvements, changes to the ISMS, resources, and the actions agreed, each with an owner and due date. 4, a check of anything still missing, and sign-off.',
      'Save a draft at any point (it also saves as you type) and pick it up later, on any device. Inputs marked Action needed become suggested actions in step 3.',
      'Saving raises the actions in the Actions register, files the minutes as Clause 9.3 evidence, and books the next review on the compliance calendar. The chair signs off the minutes, either in the meeting or afterwards from My tasks, and their name and date appear on the minutes.',
      'The reviews list now shows each review\u2019s chair, conclusion, actions raised and how many are still open, and whether the minutes are signed off. The minutes include what was discussed for each input and the suitability, adequacy and effectiveness conclusion. The management review now comes first on the page, above the monthly security review.',
      'Fixed: "next review due" on the summary tiles used the oldest review\u2019s date instead of the latest.'
    ]
  },
  {
    version: '1.142.0',
    date: '2026-10-09',
    entries: [
      'Threat intel redesigned as a triage workflow. Summary tiles at the top show how many actively exploited vulnerabilities there are, how many match your technology, how many have known ransomware use, how many are awaiting assessment and how many affect you. Each tile filters the list.',
      'Each advisory has a priority: Critical for known ransomware use, High when it matches your technology, otherwise Monitor. It shows the full date added, CISA\u2019s fix-by date (in red when it has passed for something relevant that is not assessed), CISA\u2019s required action, and a link to the full CVE.',
      'Assess each advisory: it affects us, it is already patched or mitigated, or we do not run it, with a note on what you checked. Who decided and when is recorded. "Affects us" raises a remediation action against A.8.8, due by CISA\u2019s fix-by date when that is still ahead.',
      'File as A.5.7 evidence: one click files the advisories and your assessments against control A.5.7 (threat intelligence). The technology picker is now a compact bar you can expand.'
    ]
  },
  {
    version: '1.141.0',
    date: '2026-10-09',
    entries: [
      'A new Trust Center page for your customers and prospects, designed to look like the trust centres of larger software companies: a branded header with your logo and colours, Request security documents and Contact buttons, and sections for compliance, security practices, programme activity, documents, sub-processors, privacy and an FAQ. It works on phones, prints cleanly and follows the reader\u2019s light or dark setting.',
      'Nothing on it is claimed that your records do not support. A standard shows as Certified only when a current certificate is recorded; otherwise it shows as in progress, with your Stage 1 target. Each security practice is shown only when your controls and posture checks evidence it, the same test a questionnaire answer gets, and gaps are never published.',
      'List the documents customers can see: public ones with a link, sensitive ones (policies, penetration test summary, SOC 2 report) available on request by email to your security contact. One click lists every approved policy.',
      'Preview shows exactly what readers will see, including in demo mode, before you generate the page and decide where to publish it.',
      'Vendor risk: a vendor that has not been sent a security questionnaire now has a Send questionnaire button in the register itself. Before, the button was only inside the vendor\u2019s side panel.'
    ]
  },
  {
    version: '1.140.2',
    date: '2026-10-09',
    entries: [
      'Integrations: "How to set it up" on the Scheduled monitor (Azure) card now opens the step-by-step setup guide in the card itself. Before, it only said the guide was further down the page, below the AWS and GitHub cards.'
    ]
  },
  {
    version: '1.140.1',
    date: '2026-10-09',
    entries: [
      'Fixed: on a tenant set up with an earlier version, saving a vendor could fail with "Field \u2018PublicListed\u2019 is not recognized". Checkpoint now checks every register against the current layout each time it loads and adds any field an older setup is missing, for every register rather than a fixed list.'
    ]
  },
  {
    version: '1.140.0',
    date: '2026-10-09',
    entries: [
      'No more permissions screen at sign-in. Checkpoint now asks Microsoft for whatever your administrator has already approved, in one go, instead of listing each permission. Once your administrator has granted consent, nobody sees the Microsoft permissions screen again, including when Checkpoint adds a new check. Before, Microsoft could show the full screen at every sign-in even though consent had been granted.',
      'Anything your administrator has not approved is listed in Settings \u203a Setup health, with the button to approve it, rather than a permissions screen part-way through your work.',
      'The Microsoft consent screen now shows Compliance365 as a verified publisher.'
    ]
  },
  {
    version: '1.139.0',
    date: '2026-10-09',
    entries: [
      'Guided build: the path to certification as ten stages in the order an ISMS is actually built. Scope and context, leadership, the risk framework, risk assessment, then risk treatment and Annex A together (the Statement of Applicability comes from the risk treatment, not after it), objectives, people and documents, running it, checking it, and improving and certifying.',
      'Each stage says in plain words what it is for and lists what is left, each item with the button that does it. Top management\u2019s decisions are marked, and the stage shows which ISO 27001 clauses it completes. Each clause opens Finish this clause.',
      'The dashboard path card now reads "Stage 4 of 10: Risk assessment", with Continue. Top management sees their decisions for the current stage in Next for you.',
      'New steps the old path did not have: name the ISMS owner and the top management sponsor; agree the risk appetite as a recorded top management decision, with who agreed it and when; approve the risk management framework; give every risk a treatment and an owner; have top management accept or reduce the risks above appetite; and send the approved policies to staff.'
    ]
  },
  {
    version: '1.138.0',
    date: '2026-10-09',
    entries: [
      'Next for you: a card at the top of the dashboard and of My tasks showing the one thing waiting on the person signed in. It says what it is, why it matters in plain words, roughly how long it takes, and has the button that does it. When nothing is waiting it says so, and names the next thing coming up, such as the monthly security review. People with restricted access now land on My tasks, which opens with this card, instead of the Policy attestation page.',
      'A short welcome the first time someone signs in: three screens covering what Checkpoint is, what is expected of them and where their things are. It is worded for top management, the person running the ISMS, view-only users or everyone else. For top management that means the four things ISO 27001 asks of them and roughly how much time a month. How this works, at the bottom of the menu, brings it back.',
      'Every main page now opens with a plain-English line: what the page is, and what you do there. The wording changes for top management and for people who only have their own tasks. The words used on the page (Statement of Applicability, residual risk, nonconformity and so on) are explained underneath.',
      'Who does what: a new page listing everyone with a part in the ISMS. It shows each person\u2019s role (top management, ISMS owner, who runs the security review) and what they are responsible for, taken from the owners recorded on every register. It also flags anything without an owner, and owners who are no longer in the directory. It can be filed as Clause 5.3 evidence in one click.'
    ]
  },
  {
    version: '1.137.0',
    date: '2026-10-08',
    entries: [
      'Set a target Stage 1 date and the path to certification works back from it. Five milestones each have a due date: the ISMS documented, the ISMS operating, internal audit, management review and ready for Stage 1. Each shows what is still to do and how many days it is late. The plan warns when the target has passed, when the work left will not fit, or when the timeline is too short for the records a certification body expects. The partner console shows the target and flags a client whose date is at risk. A Stage 1 already booked on the calendar is used when no target is set.',
      'The certification page shows the gate as a checklist: every check for Stage 1 and Stage 2, passed or not, each with the button that fixes it. Booking unlocks for each stage as soon as its checks pass. Advice the certification body will raise but that does not block booking, such as broken evidence links or under three months of records, is shown separately. The booking dialog shows the same list.',
      'Finish this clause: each clause\u2019s side panel lists what is left, in order, one button each. Checkpoint\u2019s own steps come first, then what only you can record, then naming the owner, linking the evidence and marking it Implemented. The panel updates as each step is done.',
      'Evidence is checked for being the right kind and current, not just linked. Each ISO 27001 clause states what an auditor expects. A policy linked where a record is needed (for example as management review minutes), a draft, a record over a year old or an empty evidence folder is flagged on the clause, in its side panel, as a step to fix and on the certification gate.',
      'Top management interview (Management review page): the eight questions a certification auditor asks top management, each shown beside what the records say, so an answer the register would contradict is caught first. For example, it flags "we accept nothing above medium" when risks above appetite have no recorded acceptance. Answers are saved, can be filed as Clause 5.1 evidence, and are included in the Stage 1 pack.'
    ]
  },
  {
    version: '1.136.0',
    date: '2026-10-08',
    entries: [
      'Weekly backup: the scheduled monitor saves a dated zip of every register, the settings and an index of the evidence into your own SharePoint (Documents › Checkpoint backups), and keeps the newest 13. Secrets such as webhook URLs and API keys are left out. Back up now (Settings › Data) saves one straight away and downloads a copy. The README in each zip says how to restore.',
      'ISMS change log: what changed in the management system since the last management review, in plain words. It covers scope, policies, risks, suppliers, people, assets, incidents, audits and objectives, and leaves housekeeping out. Open it from Management review or Reports. It also fills the "changes" input when the review inputs are drafted (Clause 9.3.2 b), and the month in brief tells the chair how much changed.',
      'Import CSV for vendors and assets as well as risks and actions. If the file\u2019s headings don\u2019t match, you pick which column is which, with a best guess filled in. Before anything is written you see a preview, and rows that are already in the register (or repeated in the file) are held back as possible duplicates unless you tick to include them.',
      'Policy acknowledgement nudges: when a policy is approved, Checkpoint offers to send it to everyone with a one-line "what changed" in the email. Policy attestation lists approved policies whose current version has not been sent, each one click from going out, and so does Do next on the dashboard. The scheduled monitor then emails anyone outstanding once a week, listing every policy they still owe, until everyone has acknowledged. A switch turns the weekly reminders off.',
      'Accessibility and phone use: wide tables that scroll sideways can now be reached and scrolled with the keyboard, and screen readers announce what each one is. On touch screens, links, row checkboxes and section toggles are at least 24 pixels. Every main view was checked at phone width for sideways scrolling and for controls without a name.'
    ]
  },
  {
    version: '1.135.0',
    date: '2026-10-08',
    entries: [
      'Dashboard: four numbers across the top. Readiness for the main certification, ISMS health, days to the next audit and what is waiting on you. Each opens its detail.',
      'Do next: one ranked list of at most five things replaces the separate lists. It covers lapsed requirements, approvals waiting for you, risks above appetite, the actions holding the posture back and the next step on the path. The rest are one click away. The risk appetite banner and the "What an auditor would find first" card are now part of it.',
      'Your path to certification is now one line: progress, the week of the plan, how far behind it is and the next step. The stepper, the dated plan and all the steps open on request.',
      'The readiness strip shows only the frameworks being worked towards (the main one, any with progress, and any set as a target). The others wait behind "Show all frameworks".',
      'The chair sees the month in brief at the top of the dashboard, and people with restricted access see their own tasks.',
      'Operations: the assurance pulse now says what it shows. It reports how many weeks had compliance work, flags a quiet spell and notes when no management review or internal audit happened in the period.',
      'Cross-framework mapping now counts frameworks rather than mapped controls (it showed +18 for 14 frameworks). It names the control, its status and which frameworks it also counts for.',
      'Governance offers the next step where a record is missing, for example planning the next 12 months of internal audits. The activity feed is grouped by day and shows the latest eight, with the rest in the audit log.',
      'New Integrations page under Settings, covering Microsoft 365, the scheduled Azure monitor, AWS and GitHub. Each shows whether it is reporting, when it last reported and how many checks it covers, with step-by-step setup. For AWS that means the read-only IAM policy to copy and the Lambda settings, with your tenant and SharePoint values filled in. The monitor\u2019s setup guide has moved here from the dashboard.'
    ]
  },
  {
    version: '1.134.0',
    date: '2026-10-08',
    entries: [
      'ISMS health: one score out of 100 for how well the security programme is running. It counts recurring requirements that have lapsed, out-of-date evidence, overdue actions and missed security reviews, and names the biggest drag. Each client sends it to the partner console, which shows it in its own column, can sort by it, and flags any client below 60.',
      'Plan the next 12 months of internal audits: the management-system clauses first, then each part of Annex A in order of how much risk and past trouble sits in it, so the riskiest areas are audited soonest. Each audit names the controls to focus on and why, and is booked in Internal audits and on the compliance calendar. Audits already planned are left as they are.',
      'Suppliers renew their own certificates. When a supplier\u2019s certificate or assurance report is due to expire within 30 days, the scheduled function emails their contact a link that needs no account, where they give the new expiry date and a link to the certificate. Their reply waits on the supplier record for you to check and accept; nothing changes until you do. They are asked at most once every 30 days.',
      'Stage 2 dry run: next to the mock audit, a run that samples what a Stage 2 auditor samples. That means leavers, new starters, incidents, document changes, recurring activities, treated risks and corrective actions, and it checks each has its record.',
      'The month in brief: a one-page summary for the chair in plain English, with no clause numbers. It covers what needs their decision, what is going well and the direction of travel. It is emailed to the chair once each month\u2019s meeting is prepared (from the app or the scheduled function), and you can open it or send it again from the review card.'
    ]
  },
  {
    version: '1.133.0',
    date: '2026-10-08',
    entries: [
      'Fewer emails for those who want them. In My tasks, each person can choose to hear about new tasks as they happen or only in the weekly email. On weekly, approval requests, evidence requests, follow-ups after the security review and overdue-action chases are not emailed one by one; they arrive together in the weekly email. Approval requests are now part of the weekly email for everyone. The choice applies only while the weekly email is switched on, so nothing goes missing.',
      'What an auditor would find first: a dashboard card listing the recurring requirements that have lapsed, each with the button that fixes it. It covers the internal audit (at the interval you set), the management review, risks not reviewed for a year, awareness training, posture scans and security reviews, the information security policy\u2019s approval and review, overdue nonconformities, and implemented clauses past their verification date.',
      'Evidence now expires with the activity that produces it. A control whose evidence comes from a recurring activity (for example the quarterly access review or the six-monthly backup restore test) stays current for that interval plus a quarter. The SoA shows "current until" against each evidence folder, the evidence check flags anything out of date, the mock audit raises it as a finding, and the control\u2019s owner is asked for new evidence in My tasks and the weekly email until it is added.',
      'Auditor questions and your answers: a new report with the questions a certification auditor usually asks for every clause from 4.1 to 10.2 and for 16 of the most sampled Annex A controls. Each question is answered from your own records, with what is still missing and whether it is ready. It is in Reports, in the auditor\u2019s guide and in the Stage 1 pack, so the people who will be interviewed can rehearse.',
      'Set up the security review in four steps: who (chair, ISMS owner, facilitator), when, who is invited, then the kick-off agenda prepared and, on SharePoint, sent with its calendar invite. Every new client starts the same way. All the settings remain one click away.'
    ]
  },
  {
    version: '1.132.0',
    date: '2026-10-08',
    entries: [
      'Attendance and quorum for the security review. The minutes record who was absent among the chair, the ISMS owner and the facilitator set in the review settings (a surname is enough). Saving the minutes of a meeting held without the chair or the ISMS owner asks first, then records it as such. The next agenda then asks the meeting to confirm those decisions, and names anyone who missed two meetings in a row. Attendance appears in the minutes email and in the management review inputs.',
      'A risk accepted in the meeting lands on the risk register. When the chair accepts the risk on an action that was overdue at two meetings in a row, the acceptance is recorded on the linked risk (or a risk you pick): who accepted it, the date, the basis and the residual score, exactly as the risk panel records it. A follow-up action to look at the acceptance again is raised for the date you set (six months by default).',
      'Top management record: one document covering the last 12 months. It lists each security review with whether the chair was there and its outcome, the decisions on overdue actions, the residual risks accepted, and the management reviews held. It shows top management taking part (Clauses 5.1 and 9.3), and it is included in the Stage 1 pack.',
      'The year of security reviews in one document: outcomes and attendance, the top management summary, then each meeting\u2019s minutes on its own page. Open it from the review card, print it to PDF for the auditor, or file it as Clause 9.3 evidence in one click.'
    ]
  },
  {
    version: '1.131.0',
    date: '2026-10-08',
    entries: [
      'Meeting outcome in one line. When you record the minutes of a security review, add one sentence on how it went, for example "On track; MFA rollout slipped two weeks". It opens the minutes email and the minutes document, shows against the meeting in the review history, and the year of outcomes is carried into the management review inputs.',
      'A decision becomes an action in one click. While minuting, "+ Decision" under any agenda item raises the action straight away, with an owner picked from the directory and a due date, and shows it under the item. Notes typed so far are kept. You can still type several decisions at once, one per line.',
      'The pre-read is in the calendar invite. The invite now carries the at-a-glance traffic lights and the agenda with its figures, as plain and formatted text, so Outlook and Teams show them without opening the email. This applies to invites sent by the app and by the scheduled function.',
      'Stuck actions go to the chair. An action that was already overdue at the last meeting and is still overdue comes up as "Needs a decision from <chair>". The chair can extend it to a new date, reassign it, or accept the risk and close it with a reason. The decision is recorded on the action, in the minutes and in the audit log, so overdue actions no longer roll on from month to month.',
      'The meeting length now always adds up to the length set (a quarterly meeting showed 46 minutes instead of 45).'
    ]
  },
  {
    version: '1.130.0',
    date: '2026-10-08',
    entries: [
      'A leaner monthly security review. The meeting now runs to 30 minutes and covers what matters: actions, risks, incidents and security posture, then decisions. An item with nothing new is not discussed: it becomes one line under "Nothing to report" (for example "No incidents since 8 Sep 2026"). Certification progress appears only until you are certified. Facts are cut to the top three (oldest overdue actions, top failing checks). Clause references are no longer on the agenda; one footer line on the agenda and minutes says which clauses the meeting evidences. You can set the meeting length (30, 45 or 60 minutes) in the review settings. Quarterly meetings run to 45 minutes and management review meetings to 60.',
      'At a glance: the agenda email, the review panel and the agenda document now start with a one-line red, amber or green status for actions, risks, incidents, posture and certification, so attendees can read it in a minute before the meeting.',
      'Follow-ups between meetings: a week after a meeting, each owner of a decision that is still Open gets one short email listing their actions and due dates. It is sent once per meeting, by the scheduled function or when the app is opened, and recorded in the audit log.'
    ]
  },
  {
    version: '1.129.0',
    date: '2026-10-08',
    entries: [
      'Quarterly management reviews. In the monthly security review settings, choose to hold the Clause 9.3 management review every 3, 6 or 12 months. That meeting carries the management review on its agenda, and recording its minutes also records the management review, with the 9.3.2 inputs pre-filled as they stood and the next one due at the chosen interval. The management review interval in your settings follows, so the Management Review Procedure says the same thing once regenerated.',
      'Editable agenda. Add your own standing items in the settings (for example AI model providers, or contractor access each quarter). For a single meeting, add an item such as any other business, remove one, or move items up and down; the timings follow.',
      'Minutes against each item. Record minutes opens the agenda with a notes box and a decisions box under every item; each decision becomes an action linked to its item. The minutes can be emailed to the attendees, with every action, its owner and due date.',
      'Agenda and minutes documents. Each meeting has an agenda document and, once held, a minutes document with an approval block. In a connected tenant the agenda is filed as Clause 9.1 evidence when it is sent, and the minutes when they are recorded (Clause 9.3 for a management review meeting).',
      'It runs without anyone logging in. When the Azure monitor is deployed it prepares the agenda two working days before, sends it with the calendar invite when set to, and reminds the ISMS owner the day after if the minutes are not recorded. Meeting times follow your time zone, daylight saving included.'
    ]
  },
  {
    version: '1.128.0',
    date: '2026-10-08',
    entries: [
      'Monthly security review, on the Management review page. Set the chair, the ISMS owner, the attendees and a regular slot (for example the second Tuesday at 10:00). Two working days before each meeting Checkpoint prepares a timed agenda, each item answered from live figures: actions from last meeting and what is overdue, the posture score and its change, incidents, risks above appetite, certification readiness, leavers and supplier changes. The kick-off adds terms of reference, roles, scope and a baseline; every third meeting adds access reviews, supplier reviews, objectives and policy acknowledgement; the twelfth adds the Clause 9.3 management review.',
      'The agenda is emailed to the attendees with a calendar invite and the Teams link, automatically if you choose, or from the ISMS owner\u2019s My tasks. Minutes record who was present, the discussion and the decisions; each decision becomes an action with an owner and a due date.',
      'Trends: the monthly review card charts posture score, overdue actions, risks above appetite and incidents meeting by meeting.',
      'The management review\u2019s pre-filled inputs now include what the monthly security reviews held since the last one decided, and how posture, overdue actions, incidents and risks moved across them.'
    ]
  },
  {
    version: '1.127.0',
    date: '2026-10-07',
    entries: [
      'Excluding a control from the Statement of Applicability is now one clear step. The Scope column says In scope or Excluded, and the Status list includes Not applicable. Either way, one dialog asks for the justification an auditor will read (Clause 6.1.3 d), suggests one where your scope answers support it, and warns if the control usually still applies or a risk relies on it. Bulk exclusion asks once for the reason the selected controls share, and now sets their status to N/A. Bringing a control back into scope clears its old justification; the audit log keeps it.',
      'Exclusions suggested from your scope. A new scope question asks whether the organisation has premises of its own. With no premises (or fully remote and unanswered), Checkpoint proposes excluding A.7.1, A.7.2, A.7.3, A.7.4, A.7.6, A.7.11 and A.7.12 with a ready-written justification; with an office but no secure area, A.7.6; with no software development, A.8.25, A.8.28, A.8.31 and A.8.30. Clear desk, off-premises assets, storage media, maintenance and secure disposal are never proposed: they apply to home working.',
      'Exclusion check on the Statement of Applicability: exclusions with no justification, excluded controls an open risk relies on or an open action is implementing, excluded controls with evidence linked, and remote-working controls excluded in a remote or hybrid organisation. The mock audit raises unjustified and relied-on exclusions as minor findings.',
      'Documents follow the exclusions. The ISMS scope lists the Annex A controls excluded and why, and the Physical & Environmental Security Policy drops the secured-area, visitor and tailgating statements once those controls are excluded. Documents written before an exclusion are listed with a Regenerate or Re-approve button.'
    ]
  },
  {
    version: '1.126.0',
    date: '2026-10-07',
    entries: [
      'Retiring an asset now records its disposal (ISO 27001 A.7.14 and A.5.11): the date, the reason, what happened to the data, a link to the wipe report or destruction certificate, and who signed it off. Retired assets have their own filter in the asset register, each with its record, and can be restored. A disposal record with something missing is flagged, and the mock audit samples recent disposals the way an auditor does. Asset disposal records export as a CSV with the other registers.',
      'Assets not found in the last sync are now a short review: confirm each is still in use, or retire it (one at a time or all together).',
      'Each asset opens in a side panel with its details, its disposal record once retired, and its history.',
      'Owners who have left. On the asset and risk registers, this finds owners whose Microsoft 365 account is disabled, across risks, actions, suppliers, assets, requirements, controls, clauses, objectives and activities, and hands everything they owned to someone else in one step. Variants of one name ("R. Morgan", an email address, the full name) are grouped as one person. Owners not in the directory at all are listed separately, since they may be a team. Every change is logged against the record.',
      'Review register. The asset, supplier, legal and risk registers step through every record not reviewed in the last 12 months, oldest first: Keep (records today as the review date), Change, Retire or Close, or Skip. Suppliers follow their own review schedule.',
      'History. Risks, actions, controls, clauses, suppliers, AI systems, incidents, assets and legal requirements now show who changed what and when, from the tamper-evident audit log, in their side panel.'
    ]
  },
  {
    version: '1.125.0',
    date: '2026-10-07',
    entries: [
      'Request approval. A draft document can be sent to the person who should approve it, chosen from Microsoft 365. For the information security policy that is top management (ISO 27001 Clause 5.2), and Checkpoint remembers who that is. The request appears in their My tasks and they are emailed a link; they approve it themselves, and their name, the date and the version are recorded on the document.',
      'Evidence check. On the Statement of Applicability and the management system clauses, Check evidence opens every SharePoint evidence link and reports any that no longer work, any not updated in over a year, and implemented controls or clauses with no evidence at all, each with a Fix button. It also runs automatically before you book a certification audit if it has not run in the last fortnight.',
      'Mock audit, on the Certification page. Checkpoint samples your records the way a certification auditor does (ten controls, three risks, three actions, plus the scope, the information security policy, the latest internal audit, management review and any open major nonconformity) and grades what it finds as major, minor or observation, with a readiness score and a fix for each finding. Run again re-tests the same sample after you fix things; Draw a new sample picks another. No AI add-on needed.',
      'Documents leads with the document control register. Generate a document, Generate full set and Upload are buttons above it, opening their panels below the register, and the policy-versus-practice check sits under the register too.'
    ]
  },
  {
    version: '1.124.0',
    date: '2026-10-07',
    entries: [
      'A simpler menu. The sidebar is now grouped by what people do: My tasks and Dashboard, Risks & actions, Suppliers & assets, Controls, Documents, Audits & reviews, and Settings. The specialist views (Board view, cross-framework mapping, financial risk analysis, threat intelligence, the audit log, reports, the Trust Center, questionnaires, the auditor pack and the AI assistant) sit under More, shown with the Full menu. Show full menu, at the foot of the sidebar, switches between the two and is remembered on this device; every view is still reachable from search.',
      'The Statement of Applicability is one line per control: code, title, applicable, status, frameworks it also satisfies, owner, assurance, verified and evidence. Why a control is included, who verified it, its evidence and evidence folder, and every framework it maps to are in the control\u2019s panel, opened from its code or title. Each theme folds, showing its progress and anything that needs attention, with Expand all and Collapse all; any filter opens every theme. An exclusion without a justification is still flagged on its row.',
      'Management system clauses are one line per clause, with the requirement count on the row. The clause\u2019s panel now also holds its owner, verification, evidence and evidence folder. With more than one management system, each folds.',
      'Settings is in sections (Setup health, Organisation, Automation, Notifications, Thresholds, Features and Advanced) with a search across all of them. A setup problem is pinned above the sections wherever you are.',
      'The Dashboard leads with your path to certification, the next actions and the readiness tiles. Position (fingerprint, journey, residual risk, posture trend) and Operations (automation, drift, assurance pulse, governance, activity) are folded underneath, one click away.'
    ]
  },
  {
    version: '1.123.0',
    date: '2026-10-06',
    entries: [
      'The registers lead with the register. Risks, actions, vendors, assets and legal requirements now open with a compact row of summary tiles and the table straight after; the heatmap and charts are folded underneath, one click away.',
      'Needs tidying, on every register: actions without a due date, risks with no controls or no treatment actions, risks whose treatment is finished and need reassessing, vendors with an expired certification or personal information but no data processing agreement, and records with no owner. Click one to see exactly those records.',
      'Owners come from Microsoft 365. Every owner field offers your directory as you type, and Match owners links existing free-text owners (for example K. Patel) to the right person in one reviewed step, so owner reminders and My tasks reach them.',
      'Risk register: each risk shows its treatment progress (for example 2 of 3 actions done, next due 14 Oct), prompts you to reassess the residual risk once its last action is completed, and can be marked Reviewed, no change in one click. The risk panel shows the findings, vendors and assets connected to it.',
      'Actions register: change the owner, due date and status from the row, group the list by owner or by risk, and upload the evidence file when you complete an action (it is saved to Documents, Evidence).',
      'Vendor register: Find vendors in Microsoft 365 proposes the suppliers behind the third-party applications connected to your tenant. Four tiering questions set a vendor\u2019s criticality; the next review date follows its criticality and is brought forward to its certification expiry; the contract and data processing agreement are recorded; and Critical and High vendors are linked to the third-party business risk.'
    ]
  },
  {
    version: '1.122.0',
    date: '2026-10-06',
    entries: [
      'The Posture scan page is simpler. The top shows your score and its trend, how many checks need attention, need review or are clear (click one to filter the list), how many risks are waiting for approval, and whether every data source is available. Fix these first lists the five most important findings, one click from their detail.',
      'Each check is now one line: its status, its name and the result in a few words. Open it for the full result, how to fix it, the business risk it feeds and the option to record that it is covered another way. Coverage and how the scan works are folded away until you want them.',
      'Business risks. Scan findings and the risks suggested from your scope answers now roll up into at most 14 business risks, written the way an auditor and a certification body expect to read a register: for example, staff accounts taken over through phishing or weak sign-in controls, rather than one risk per setting. Each carries the threat, the consequence, every finding as a vulnerability and every finding\u2019s fix as a treatment action. A full demo scan now proposes 12 risks instead of 36.',
      'The proposals are a short queue: one row per business risk with Approve and Dismiss, opening to show its findings and actions. A finding can still be dismissed on its own, critical risks can be approved in one go, and a finding about a business risk already in the register is added to it rather than creating a second one. A business risk is ready to close once every finding behind it passes.',
      'Risk register: Group into business risks. Risks already raised from scans and scope answers can be merged into their business risk after you review the grouping. Their actions move across, the originals close and show where they went, and the register shrinks to what matters. Risks you entered yourself are never touched.'
    ]
  },
  {
    version: '1.121.0',
    date: '2026-10-06',
    entries: [
      'Your consultant now sees where you are against plan. The progress Checkpoint shares at each sync also carries the week of your plan and any steps behind, the date you will be ready for Stage 1, booked Stage 1 and Stage 2 dates, certificate and next audit dates, how many objectives are at risk, how many people have overdue tasks, and when Checkpoint was last used. Counts and dates only: no records leave your tenant.',
      'Partner console: a new Delivery tab shows every client\u2019s stage, path, Clauses 4-10 and Annex A progress with a trend line across syncs, the plan, booked audits and what needs attention, sortable and filterable to the clients that need attention. The dashboard lists clients off track: stalled for over 14 days, behind plan, Stage 1 or Stage 2 booked but not ready, a certificate expiring without recertification booked, an overdue surveillance audit, or auditor access left open.',
      'Partner console: a status note for each client, in plain English with the next steps, ready to review, copy and send from your own mailbox. Clients certified to ISO 27001 that use AI are flagged as ready for an ISO 42001 conversation.'
    ]
  },
  {
    version: '1.120.0',
    date: '2026-10-06',
    entries: [
      'New: My tasks, at the top of the menu. One page for each person: the actions, scheduled activities, document reviews, objectives at risk, evidence requests, policies to acknowledge and training assigned to them, each with the one button that does it, plus a single progress bar towards certification. Client owners no longer need to learn the rest of Checkpoint, and staff with attestation-only access see it too.',
      'New: auditor access and the Auditor guide. Record the certification auditor’s access window, and Checkpoint explains exactly how to set it up: invite them as a guest and add them to Checkpoint Viewers for read-only access. It can email the auditor their link and puts a reminder to remove access on the calendar for the day the window ends. The auditor lands on the Auditor guide, which lists where each piece of Stage 1 and Stage 2 evidence is, and sees a notice once their window has ended.',
      'Booking the certification audit now checks readiness. Stage 1 can be booked once the scope, mandatory documents, risk assessment and Statement of Applicability are in place. Stage 2 can only be booked after a completed internal audit of Clauses 4-10, a management review held after it, no open major nonconformity and no applicable control still not started. Checkpoint also advises when the ISMS has run for less than about three months. Both bookings go on the compliance calendar.',
      'Actions now read Completed and Closed, matching the compliance calendar: a finished action shows as Completed, and one stopped without being done as Closed. The Actions register can be filtered by either.'
    ]
  },
  {
    version: '1.119.0',
    date: '2026-10-06',
    entries: [
      'New: Application form answers, on the Certification page. It fills in what a certification body’s application asks (BSI’s Certificate Information Form and its equivalents) from your ISMS: legal name, scope statement, people and locations in scope, outsourced suppliers with their certifications, applicable legal and regulatory requirements, how long the ISMS has run, when the audit can be booked, and the consultancy used. The application then matches what the auditor sees at Stage 1.',
      'The ISO/IEC 27006-1 complexity factors that set the audit time (process complexity, type of business, confidentiality, virtual organisation, IT complexity, availability, development, outsourcing and disaster recovery) are each rated from your own records, with the reason. Rating higher than the facts only adds audit days, and the body re-rates at Stage 1. Suppliers that are reviewed and certified are rated as managed outsourcing.',
      'Before you submit lists anything to fix first: unanswered questions, no legal requirement recorded, suppliers not yet reviewed, and Stage 2 booked before the internal audit and management review. Keeping the scope proportionate gives advice on the scope statement, people and locations.'
    ]
  },
  {
    version: '1.118.0',
    date: '2026-10-05',
    entries: [
      'A head start on objectives. Adopting the suggested objectives now ticks a balanced starter set of five, covering confidentiality, integrity and availability, all measured by Checkpoint: multi-factor authentication on every account, security awareness training, high and critical risks treated on time, backup restore tests on schedule, and incidents triaged within a business day. The others stay available to tick, and you can still add your own with + Add objective.',
      'Objectives now record their resources (people, time, budget and tools), as ISO 27001 Clause 6.2 asks. Suggested objectives arrive with theirs filled in; you can set them when adding an objective or change them with Edit. The register flags any objective without resources, and the objectives report and CSV export include them.',
      'Compliance calendar: click anywhere on an activity to open it. Activities can now be Completed or Closed as well as Active or Retired. Anything not Active drops out of what is due, overdue counts, owner reminders and the operating rhythm checks, and Show completed, closed and retired brings those items back into view.'
    ]
  },
  {
    version: '1.117.0',
    date: '2026-10-05',
    entries: [
      'Objectives now serve confidentiality, integrity and availability. The Information Security Policy states the ISMS aim (to protect the confidentiality, integrity and availability of information by identifying, analysing, evaluating and treating risk) and lists the current objectives from the Objectives register, with targets, dates and owners, each marked C, I or A. Regenerate the policy to pick up changed objectives. Suggested objectives now include multi-factor authentication coverage and backup restore tests (both measured by Checkpoint). Any objective aimed at one of your open risks is listed first and names the risk. The register shows what each objective protects.',
      'Owner reminders. Once a week, each person named as an owner is emailed their own list: actions due or overdue, scheduled activities, documents due for review, objectives at risk and evidence requested from them. Owners are matched to Microsoft 365 by exact name or email, and anyone who cannot be matched is reported, never guessed. Turn it on in Settings › Email digest. The scheduled monitor sends it when deployed, otherwise Checkpoint sends it when someone opens it, and nobody is emailed twice.',
      'Evidence requests. From Getting Annex A to 100%, Request from owners emails each control owner the controls waiting on their evidence, what to provide for each, and a link to its evidence folder. Requests show against the control and stay in the owner’s weekly reminder until the evidence arrives.',
      'After certification. Recording a certificate now puts the run-up to the next certification body audit on the compliance calendar: confirm the dates with the body (90 days before), a management review that considers the internal audit results (45 days before), and preparation with the surveillance pack, closed findings and fresh evidence snapshots (14 days before). These steps roll forward to the next audit when one is recorded. Recording a new certificate also offers the internal audit programme for the cycle.',
      'A dated plan for new clients. Your path to certification now shows which week of the plan you are in, what is due this week and what is behind. The first 30 days cover set-up, documents, risks and the Statement of Applicability; a typical organisation is ready for Stage 1 in about 90 days.'
    ]
  },
  {
    version: '1.116.0',
    date: '2026-10-05',
    entries: [
      'Objectives now measure themselves. Each objective Checkpoint suggested reads its own number from your records (posture score, training completion, policy acknowledgement, high-risk treatment, actions closed on time, incident handling, AI impact assessments). The register shows the reading, and the status follows it: On track or At risk, then Achieved or Missed once the date passes. Objectives you wrote yourself stay yours to update.',
      'New in the Statement of Applicability: Getting Annex A to 100%. Every applicable control that is not finished gets one next step, grouped. First come Checkpoint’s own steps: mark the controls the posture scan proves (evidence already captured), generate and approve the documents written for them, and schedule the activities that operate them. Then the scheduled activities to complete, and the controls that need you: failing checks, evidence to link, exclusions to justify and overdue re-verifications. Show lists the controls in each group, each opening its guidance.',
      'Internal audits are now conducted in Checkpoint. Conduct the audit lists every workpack line: open findings to follow up, then clauses, then controls, each with its evidence link and what to look at first. Record a result as you go (conforms, opportunity for improvement, minor or major nonconformity) with a note; each saves immediately. A nonconformity or opportunity raises its finding in the Actions register, linked to the audit and the line. Completing the audit drafts the summary and conclusion from the results, and the workpack becomes the internal audit report.',
      'Management review outputs. The review form has an Actions agreed field: one line per action (what; owner; due date), and each becomes an action in the Actions register, listed in the decisions. Each review now has Minutes (inputs considered, decisions and resources, actions agreed, and an approval block), which can be saved as Clause 9.3 evidence.',
      'Evidence for record-based clauses, filed for you. File register snapshots saves a dated copy of the register that proves each clause into its evidence folder and links it: the risk register (6.1.2, 8.2), the risk treatment plan and Statement of Applicability (6.1.3, 8.3), objectives and their measurement (6.2, 9.1), training records (7.2) and corrective actions (10.2). The internal audit report and management review minutes can be saved as Clause 9.2 and 9.3 evidence the same way.',
      'New: the Stage 1 pack, on the Management system clauses page. One document for the certification body before Stage 1: certification readiness and the mandatory documents, the Statement of Applicability, the risk treatment plan, objectives, the latest internal audit report and the latest management review minutes. It says what is still missing.'
    ]
  },
  {
    version: '1.115.0',
    date: '2026-10-05',
    entries: [
      'New: Getting the clauses to 100%. The Management system clauses page now lists every Clause 4-10 requirement not yet met, grouped by the one step that meets it. Checkpoint’s own steps come first, each with a Do it button: generate the missing documents, approve the drafts, adopt objectives, add opportunities, schedule the internal audit, assign training, send the policy for acknowledgement and schedule the operating rhythm. Next come the meetings Checkpoint prepares for you, then the few decisions only you can make. Each clause’s requirements drawer offers the same steps. The Annex A controls in the Statement of Applicability stay yours.',
      'New: suggested objectives. Checkpoint proposes measurable information security objectives that it can measure from its own records (posture score, training, policy acknowledgement, risk treatment, actions closed on time, incident handling), plus AI and privacy objectives where you hold those frameworks. Name an owner and a date, and Clause 6.2 is met.',
      'New: suggested opportunities. Clause 6.1.1 asks for opportunities as well as risks. Checkpoint now proposes them from your scope & context answers, for example certification opening tenders, reusing evidence for customer questionnaires, using security features already in your Microsoft 365 licence, and adopting AI safely.',
      'New: the pre-certification internal audit. Before you are certified, Schedule the internal audit plans the full audit that Stage 2 expects to see: the management-system clauses, then Annex A, far enough ahead for findings to be closed. Each audit comes with its workpack. After certification, the same step plans the three-year programme.',
      'The management review form now drafts all seven Clause 9.3.2 inputs from your records, not just three. Changes in issues and interested parties, feedback (incidents, audit and certification findings, policy acknowledgement) and improvement opportunities are now included. It also has a Resources field for top management’s decision on people, time, budget and tools (Clauses 5.1 and 7.1). The next review date follows your management review interval.',
      'Every clause requirement is now met by Checkpoint’s records. Clause 5.1 “built into business processes” is met by the approved HR security, supplier security, change management and operational planning documents. Clause 7.5.3 “document lifecycle” is met by the document control procedure and Checkpoint’s controlled, versioned document register.'
    ]
  },
  {
    version: '1.114.0',
    date: '2026-10-05',
    entries: [
      'Documents now state your frequencies, not ours. Policies no longer fix how often things happen (“at least quarterly”); they state the interval you have set, for example “at the interval the organisation has set (currently every six months)”. Recurring activities take their frequency from the compliance calendar, which you can now edit (frequency, owner, title, next date, or retire an activity). Risk review, document review, management review, internal audit and the inactive account period come from Settings → Thresholds and intervals. Change one, regenerate, and the documents follow. Statutory deadlines, such as the Privacy Act’s 30-day breach assessment, stay as the law sets them.',
      'Policies describe what you do. Statements that only apply to some organisations follow your scope & context answers: a fully remote organisation no longer gets office visitor and secure-area rules, outsourced-development rules appear only if you outsource development, and the Secure Development and Remote Working policies are only generated where they apply. Before an operational policy is approved, Checkpoint now asks “Do you do this?” for each statement: untick anything you do not do yet and it is taken out of the document, with an action raised to put it in place. Bulk approval asks you to confirm the documents describe what you do.',
      'New in Documents: Policy vs practice. It lists any document that no longer says what you do (generated before this release, or a frequency you have since changed) and any approved document committing to an activity that is not scheduled or is overdue, each with the button that fixes it: re-approve, regenerate, schedule, or open the calendar.',
      'Each framework now sees its own documents. An ISO 27001 client is offered information security documents only; AI documents belong to ISO 42001, and privacy documents to ISO 27701 or the Privacy Act. The ISO 27001 Legal & Regulatory policy now covers privacy obligations (A.5.34) itself. Documents already generated for a framework you do not hold are labelled in the register so you can mark them Superseded.',
      'Fixed: in a live tenant, editing or completing a compliance calendar item only saved its dates and status. Its notes, including the evidence link recorded when an operating-rhythm activity is completed, are now saved too.'
    ]
  },
  {
    version: '1.113.0',
    date: '2026-10-04',
    entries: [
      'New: the operating rhythm. The Compliance calendar can now schedule the recurring activities an auditor samples to see controls working: access reviews, log and alert reviews, vulnerability reviews, threat intelligence reviews, backup restore tests, asset and supplier reviews, awareness training, an incident response exercise, a continuity test and a legal register review. Each one says what evidence to keep. Complete it with a link to that evidence and the Annex A controls it covers are verified and marked Implemented (or kept In progress if only partly in place). It is also a step on the path to certification.',
      'New: suggested risks beyond Microsoft 365. Your scope & context answers now propose the risks a scan cannot see, such as reliance on an external development partner, source code access, untested backups, lost laptops for remote teams, SaaS suppliers, personal information and AI features, each with its controls and remediation actions. They appear with the scan findings in the Risk register to approve or dismiss, and a dismissal is remembered. The questionnaire now also asks whether software is developed by an external partner.',
      'Policies reviewed for sufficiency. Regenerate these to pick up the changes: Access Control (no longer requires Privileged Identity Management where your licence lacks it; adds joiner-mover-leaver, password and passkey rules, a break-glass account, source code and admin tool access, and segregation of duties; reviews are now quarterly), Secure Development (secure coding standard, repository access, security testing and penetration testing, outsourced development, test data and testing in production), Business Continuity (SaaS and source code backups, restore tests every six months, security during disruption, capacity), Logging (clock synchronisation and a monthly review), Supplier Security, Cloud Services (network security), Data Classification (data loss prevention and masking), Asset Management, Physical Security (organisations without premises), Change Management (security in projects), Control Testing (checking compliance with policies), Threat Intelligence (special interest groups) and Acceptable Use (AI tools). Documents now address 91 of the 93 Annex A controls.'
    ]
  },
  {
    version: '1.112.8',
    date: '2026-10-02',
    entries: [
      'Your own documents now count like Checkpoint’s. When you upload a policy or procedure you wrote yourself, choose which Checkpoint document it is your version of (or set it later under Details). Recording its approval then updates the ISO 27001 clauses and controls exactly as approving Checkpoint’s version would, and offers to mark Checkpoint’s generated copy Superseded, moving any evidence links to your document. Your file is never re-rendered or edited from template text.'
    ]
  },
  {
    version: '1.112.7',
    date: '2026-10-01',
    entries: [
      'The ISO 27001 clause checklist was re-checked line by line against the ISO/IEC 27001:2022 text, and its wording now carries every qualifier the standard states: supporting other managers’ leadership (5.1 h), criteria for performing risk assessments (6.1.2), objectives at relevant functions and levels kept as documented information (6.2), format and media (7.5.2), retrieval, use and legibility (7.5.3), audit planning requirements (9.2), the purpose of management review (9.3), and corrective action proportionate to its effects (10.2). The Objectives & Metrics document states the 6.2 additions too; regenerate it to pick them up.'
    ]
  },
  {
    version: '1.112.6',
    date: '2026-10-01',
    entries: [
      'A control’s detail panel (opened from its code or title in the Statement of Applicability) is now editable: switch Applicable on or off, set the implementation status, verify it, and link or change its evidence, without going back to the table. It also shows why the control is included, and asks for a justification as soon as a control is excluded.'
    ]
  },
  {
    version: '1.112.5',
    date: '2026-10-01',
    entries: [
      'Fixed: opening Checkpoint in the minutes after an update could briefly hide purchased modules (such as ISO 27701, NIST CSF or the AI add-on) until the next reload. The app now always checks for the current module files and retries once if one has just moved or the host has a brief outage.'
    ]
  },
  {
    version: '1.112.4',
    date: '2026-09-30',
    entries: [
      'Every ISO 27001 clause from 4.1 to 10.2 is now covered by a document written to its intent. The Information Security Policy states the Clause 5.2 commitments (a framework for objectives, meeting applicable requirements, continual improvement, communication and availability), top management’s Clause 5.1 leadership and Clause 7.1 resources. The roles register assigns conformity and performance reporting (5.3). The risk framework covers 6.1.1; objectives are communicated and monitored (6.2, 9.1); document control covers format, media, preservation and legibility (7.5); the audit programme, methods and responsibilities are defined (9.2); and continual improvement is stated (10.1).',
      'New document: the Operational Planning & Control Procedure (Clause 8.1): the ISMS processes and their criteria, the records that show they ran, control of planned and unintended changes, and control of externally provided services. It is part of the document set and the Clause 8.1 checklist.'
    ]
  },
  {
    version: '1.112.3',
    date: '2026-09-30',
    entries: [
      'Readiness is now two percentages for ISO 27001, ISO 42001 and ISO 27701: the management system clauses (4–10, the share of clause requirements met) and the Annex A controls (the share implemented). The Dashboard shows a tile for each, and so does your partner’s console.',
      'Approving a document now marks Implemented the controls where the approved document is the control itself: A.5.1 (information security policy), A.5.2 (roles and responsibilities), A.5.10 (acceptable use) and A.5.24 (incident management planning), plus their ISO 27701 and ISO 42001 counterparts. Documents approved before this update count too. Every other control a policy supports stays In progress until scan results or operating records show it working, because that is what an auditor tests.'
    ]
  },
  {
    version: '1.112.2',
    date: '2026-09-30',
    entries: [
      'Setup now offers your organisation’s logo on its last step, so the first policies and reports Checkpoint generates carry it. It can still be changed in Settings → Client branding.'
    ]
  },
  {
    version: '1.112.1',
    date: '2026-09-30',
    entries: [
      'The Risk Management Framework now covers ISO 31000 in full: its principles; the framework (leadership and commitment, integration into change, procurement and product work, and evaluating and improving the framework at management review); and the process, with the sources risks are identified from, what each treatment plan and register entry records, interim measures, and acceptances valid for no more than 12 months. It includes the criteria as tables: consequence by area (financial, legal and regulatory, reputation, customers, information, people), likelihood with indicative frequencies, the risk level matrix, and the response, reporting and approval required at each level. The questionnaire asks for your financial thresholds.',
      'The ISMS Scope Document now covers every Clause 4.3 requirement explicitly: the legal entity, products and services, business functions, people (including how contractors are treated), locations, technology, the Clause 4.1 issues and 4.2 requirements it was based on, the interfaces with other organisations, exclusions, and Clause 4.4. The scope questionnaire asks three new questions (legal name, people, technology; technology starts from your asset register), stray punctuation in answers is tidied, and approving the scope first checks for the contradictions an auditor picks up at stage 1.'
    ]
  },
  {
    version: '1.112.0',
    date: '2026-09-30',
    entries: [
      'Checkpoint now keeps a short progress summary in your own Settings list: steps done on the path to certification, clause requirements met, controls implemented, documents approved, register counts and your scope statement. Your Compliance365 partner sees it when they sync, so they can see where you are and help where you are stuck. It stays in your Microsoft 365 tenant.'
    ]
  },
  {
    version: '1.111.1',
    date: '2026-09-30',
    entries: [
      'Asset register: retiring a synced asset now sticks. Previously the next Sync from Microsoft 365 set any asset it still found back to Active, so retiring a synced app that is not really an asset (sign-in plumbing, for example) was undone.'
    ]
  },
  {
    version: '1.111.0',
    date: '2026-09-30',
    entries: [
      'ISO 27701 now uses the 2025 edition\u2019s Annex A exactly: 78 controls across Table A.1 (31 for PII controllers), Table A.2 (18 for PII processors) and the new Table A.3 (29 shared information security controls). Each A.3 control is mapped to its ISO 27001 counterpart, takes the same posture scan checks, and is linked from the same policy templates, so work done for ISO 27001 counts towards it.',
      'Risks linked to any ISO 27701 control are recognised as privacy risks, and the privacy awareness course now counts towards A.3.17.'
    ]
  },
  {
    version: '1.110.3',
    date: '2026-09-30',
    entries: [
      'Clause 5.1 (leadership communicates why the management system matters) is now checked automatically: it is met when the policy has been approved and at least 90% of staff have acknowledged it through a policy acknowledgement campaign. A leadership message can still be added as extra evidence.'
    ]
  },
  {
    version: '1.110.2',
    date: '2026-09-30',
    entries: [
      'Signing in on a new computer (or as a colleague) now finds your Checkpoint site on its own. Previously only the computer that ran setup remembered which SharePoint site holds your records, so any other computer was sent back through setup and asked for the licence again. Checkpoint now looks for your site in the tenant and opens it directly when there is exactly one.'
    ]
  },
  {
    version: '1.110.1',
    date: '2026-09-30',
    entries: [
      'Risks raised from a posture scan now arrive with the confidentiality, integrity and availability they threaten already set, and scan-raised risks created before this are filled in automatically (never overwriting a classification someone has already set). The AI risk draft also proposes C/I/A for review.'
    ]
  },
  {
    version: '1.110.0',
    date: '2026-09-30',
    entries: [
      'Opportunities: the risk register now has an Opportunities section for uncertainty that could help the organisation (ISO 31000), as ISO 27001 Clause 6.1.1 asks for risks and opportunities. Each is rated by likelihood and benefit, owned, reviewed, and given a response: pursue, share, retain or decline. Opportunities never count towards risk levels, the heatmap or the risk appetite, and they appear in the risk register report. Clause 6.1.1 now checks that opportunities are recorded, owned and reviewed.',
      'Confidentiality, integrity and availability are now three explicit choices when adding or editing a risk, instead of a free-text box. The register\u2019s CIA column shows which each risk threatens.'
    ]
  },
  {
    version: '1.109.0',
    date: '2026-09-30',
    entries: [
      'The risk register now records each risk as an ISO/IEC 27005 risk scenario: the assets affected (from the asset register), the threat or risk source, the vulnerability it exploits and the consequence if it happens, alongside the confidentiality, integrity or availability it threatens. The risk drawer shows the scenario and flags what is missing, and it appears in the risk register report and the risk treatment plan. Risks raised from a failed posture scan check record that check as their vulnerability automatically.',
      'Treatment decisions show their ISO/IEC 27005 names: Treat (risk modification), Tolerate (risk retention), Transfer (risk sharing) and Terminate (risk avoidance). Existing decisions are unchanged.',
      'The Risk Management Framework document now follows the ISO 31000 process step by step (communication and consultation, scope, context and criteria, assessment, treatment, monitoring and review, recording and reporting) and ISO/IEC 27005. It states the exact likelihood and consequence scales, the risk level bands, the acceptance criteria tied to your risk appetite, when assessments must be repeated, and both asset-based and event-based identification. Regenerate and re-approve it to pick up the new wording.'
    ]
  },
  {
    version: '1.108.0',
    date: '2026-09-30',
    entries: [
      'ISO 27701 now follows the 2025 edition: a standalone privacy information management system with its own Clauses 4\u201310, alongside ISO 27001 and ISO 42001 on the clause register. Each clause lists its requirements, including the privacy-specific ones: your role as PII controller or processor, the people the personal information is about, and a privacy risk assessment that considers the risks to them.',
      'Most ISO 27701 requirements tick themselves off from your records: privacy risks in the risk register, the privacy training course, Privacy Policy acknowledgements, privacy law in the legal register, the privacy documents (record of processing activities, rights procedure, DPIA process) and ISO 27701 audits. The Management System Evidence Pack covers ISO 27701 when it is the framework in view.',
      'The scope & context questionnaire asks ISO 27701 clients whether they act as a PII controller, a PII processor, or both. The Annex A privacy controls are unchanged in substance and keep their existing numbering, so nothing you have already recorded moves.'
    ]
  },
  {
    version: '1.107.0',
    date: '2026-09-30',
    entries: [
      'Clause requirements now tick themselves off from your registers. The risk register (owners, ratings, reviews, treatment, owner acceptance), built-in training completion, objectives and KPIs, policy acknowledgements, the legal register, internal audits (including whether an auditor audited a clause they own) and each management review input (9.3) are all read automatically. 65 of 68 ISO 27001 requirements are now checked from Checkpoint\u2019s own records.',
      'ISO 42001 clauses read the AI registers: AI risks in the risk register, the AI system register and its impact assessments, the AI use course, the AI Policy acknowledgement campaign, ISO 42001 audits and the ISO 42001 statement of applicability. 69 of 72 requirements are now checked automatically.',
      'New report: the Management System Evidence Pack (Reports, or Evidence pack on the clause register). Every clause, each requirement, how it is met and the evidence behind it, with everything still open listed first. Built for a Stage 1 audit.'
    ]
  },
  {
    version: '1.106.0',
    date: '2026-09-30',
    entries: [
      'Every management system clause now lists what it actually requires. Open "Requirements" on any clause (Clauses 4\u201310, ISO 27001 and ISO 42001) to see each requirement in plain English, the evidence an auditor expects for it, and whether it is met. Checkpoint ticks off what it can see in your documents, answers and registers; for the rest, you record where the evidence is.',
      'A clause can only be marked Implemented once every requirement is met and evidence is linked to it. The same rule applies when a document is approved, when Checkpoint updates clauses automatically, and when a clause is verified. Clauses already marked Implemented keep their status and show which requirements are still open.',
      'Clause 4 documents no longer fill unanswered questions with generic wording. Anything the organisation has not yet determined (its issues, interested parties, scope, climate change determination) shows as a highlighted "[To be completed]" in the draft, and the document cannot be approved until it is answered in Settings \u2192 Scope & context.',
      'Climate change (ISO/IEC 27001 and ISO/IEC 42001 Amendment 1, 2024): the scope & context questionnaire now also asks whether interested parties have climate-related requirements, and the AI Management System Scope records the climate change determination.'
    ]
  },
  {
    version: '1.105.1',
    date: '2026-09-27',
    entries: [
      'Fixed: setting up a new tenant could stop at the capability check, with Continue stuck on "Checking…". It now shows the summary and continues.'
    ]
  },
  {
    version: '1.105.0',
    date: '2026-09-25',
    entries: [
      'New Setup health (Settings → Setup health): every time someone signs in, Checkpoint checks its own setup. It checks the activation, Microsoft Graph permissions, every SharePoint list and column, the Documents library, framework content, evidence folders, the last scan and which Microsoft 365 capabilities your licensing includes. Each line says OK, Check or Fix.',
      'Problems come with a fix: Repair setup recreates any missing list, column or library, Grant admin consent opens the consent page for a missing permission, and Open licence goes straight to the activation. A banner tells anyone who can fix it when something is broken.',
      'Checkpoint now shares this setup status with Compliance365, so we can spot and fix a problem before you notice it. It sends only OK/Check/Fix per line, the app version and the date of your last scan, never anything from your registers, scan results or documents. Switch it off in Settings → Setup health.'
    ]
  },
  {
    version: '1.104.0',
    date: '2026-09-25',
    entries: [
      'Evidence folders: every applicable control and every clause, in every framework you hold, now has its own folder in the Checkpoint Documents library (Documents › Evidence › framework › control). Checkpoint creates them for you and adds new ones when you license a framework or mark a control applicable.',
      'Add files straight from a control\'s row in the Statement of Applicability, or a clause\'s row in Management system clauses. You can also drop files into the folder from SharePoint, Teams or a synced OneDrive folder. Each row shows how many files its folder holds and the date of the newest, flagged when that is older than your review cadence.',
      'Files in a folder link themselves: when Checkpoint loads and after each scan, a control or clause with files in its folder and no evidence linked is linked to the folder and moves from Not started to In progress. Nothing is ever marked Implemented automatically, and evidence you linked yourself is never replaced.'
    ]
  },
  {
    version: '1.103.0',
    date: '2026-09-25',
    entries: [
      'Internal audit workpack: Workpack on any internal audit builds its checklist for you — every clause and control the audit\'s scope covers, with its status, owner and the evidence already linked, audit prompts for each clause, and blank Result and Notes columns for the auditor. It flags what to look at first: anything not implemented, missing evidence, evidence not re-verified in 12 months, controls treating a high risk or with an open action, and items the auditor owns (clause 9.2.2 — auditors must not audit their own work). Open internal and certification body findings are listed for follow-up.',
      'If an audit\'s scope is free text Checkpoint can\'t map to clauses or controls, it asks once what the audit covers and adds that to the scope, so the Certification view\'s internal audit coverage counts it too.',
      'New Dashboard panel, What Checkpoint did in the last 12 months: posture scans and checks run, policies drafted, automated register updates, scan findings turned into risks and actions, questionnaire answers drafted, supplier questionnaires and reports generated, with a conservative estimate of the hours it replaced. Every assumption is shown, and Copy summary puts it on the clipboard for a renewal or quarterly review.',
      'New guide, POWER-AUTOMATE.md (linked from Settings → Microsoft Teams): four ready-to-build Power Automate flows that read Checkpoint\'s SharePoint lists — owner alerts for high-priority actions, same-day escalation of a suspected privacy breach, a weekly list of what\'s due, and new actions into Planner. No premium licence needed.'
    ]
  },
  {
    version: '1.102.0',
    date: '2026-09-24',
    entries: [
      'New Certification view (Assurance → Certification) for staying certified. Record the certificate — certification body, number, scope, issue and expiry dates — and Checkpoint lays out the three-year cycle: surveillance audits within 12 and 24 months, then recertification before expiry. The next audit and the expiry go on the compliance calendar automatically, and the Dashboard shows the next audit once you are certified.',
      'Record each certification body audit\'s outcome, and raise its findings straight into the Actions register, sourced to that certificate and run through the same corrective-action loop as internal findings.',
      'Internal audit coverage for the cycle: which management-system clauses and Annex A themes this cycle\'s completed internal audits have covered, and one click to schedule a three-year internal audit programme that covers them all before recertification.',
      'New Pre-audit pack report: the certificate and cycle, the certification body\'s findings and where they stand, what changed since the last visit, internal audit coverage, and everything overdue that the auditor will pick up — with recommendations.'
    ]
  },
  {
    version: '1.101.0',
    date: '2026-09-24',
    entries: [
      'Microsoft Teams notifications, set up from Checkpoint (Settings → Microsoft Teams): paste a Teams Workflows webhook URL and the scheduled monitor posts compliance alerts — posture drift, overdue actions, policies past review and the other governance findings — to the channel as they are raised, plus the compliance digest on its schedule. Each post is a card with an Open Checkpoint button. The monitor posts a confirmation when a channel is first connected, and Settings shows it, or the error if a post fails.',
      'Teams posts now use Teams Workflows webhooks. Microsoft retired Office 365 Connectors, including classic Incoming Webhooks, in May 2026, so a webhook.office.com URL no longer delivers — Checkpoint warns if one is pasted.',
      'The compliance digest now lists documents waiting for approval, and can go to Teams without any email set up.'
    ]
  },
  {
    version: '1.100.0',
    date: '2026-09-24',
    entries: [
      'New Asset register (Risk & posture → Asset register) for ISO 27001 A.5.9. Sync from Microsoft 365 brings in Intune devices with their primary user as owner, your Entra enterprise applications, SharePoint sites and the services in your vendor register, and keeps them current on every sync without overwriting the classification, criticality or notes you set. A device that disappears from Intune is flagged, never deleted. Add the information assets themselves — customer data, HR records, source code — by hand, because a device list alone is not an A.5.9 inventory.',
      'New Legal & regulatory register (Assurance) for ISO 27001 A.5.31 and Clause 4.2, with an Australian starting set — the Privacy Act and NDB scheme, ransomware payment reporting under the Cyber Security Act 2024, the Spam Act, record-keeping duties, SOCI and customer contracts — to confirm and assign owners. It is a prompt, not legal advice.',
      'The Statement of Applicability now gives every included control its justification for inclusion, as ISO 27001 6.1.3 d) requires: the risks it treats, the legal and contractual requirements it meets and the posture checks that monitor it. It appears in the SoA view, the SoA report and the CSV export.',
      'The Audit Readiness Report opens with a Stage 1 checklist of the mandatory documented information ISO 27001 requires — scope, policy, risk processes, SoA, risk treatment plan, objectives, competence, monitoring results, internal audit, management review, corrective action — plus the Annex A records an auditor samples first, each marked in place, incomplete or missing from your real data.',
      'Your path to certification gains three steps for ISO 27001 tenants: build the asset register, record legal and contractual requirements, and complete the mandatory documented information.',
      'New framework: Privacy Act (APPs). All 13 Australian Privacy Principles broken into their operative requirements, plus the Notifiable Data Breaches duties, as amended in 2024 — including the automated-decision transparency obligations that apply from 10 December 2026. Cross-mapped to ISO 27001, with scan suggestions from the subject rights, retention, MFA, encryption, DLP and incident checks. Comes with a new Privacy Management Plan template covering APP governance, access and correction timeframes and the 30-day breach assessment.'
    ]
  },
  {
    version: '1.99.0',
    date: '2026-09-24',
    entries: [
      'New Security questionnaires view (Reporting → Security questionnaires). Paste a customer\'s questionnaire or load it as CSV, and each question is matched to your Statement of Applicability, your latest posture scan and answers you have approved before. Every question gets an evidence verdict: Yes, Partial, No, Not applicable or Not evidenced, with the controls and checks behind it one click away. A draft answer is only written where the evidence says yes. Approved answers go into an answer library and are offered again next time, flagged if your evidence has changed since they were approved. Works on every tenant. With the AI add-on, Draft with AI writes the remaining answers from each question\'s own evidence.',
      'Defender depth: the patch check now reads Defender Vulnerability Management directly where advanced hunting is licensed. It fails on critical vulnerabilities with a known exploit that are older than your patch window (Settings → thresholds, default 14 days), in place of the Secure Score estimate. New Endpoint detection & response check: every device Defender knows about, including machines its discovery found that Intune never enrolled, must run a healthy sensor. New Phishing simulation check (Defender for Office 365 Plan 2) for ISO 27001 A.6.3. Both need a one-time consent prompt for two new read-only permissions. Without the licence they show as Manual.',
      'Purview: the encryption check now reads which sensitivity labels actually apply encryption, in place of a Secure Score name match.',
      'Secure development evidence from GitHub. The optional GitHub collector runs as a scheduled workflow in your own GitHub organisation and adds seven checks: reviewed pull requests, required status checks, secret scanning with push protection, open leaked secrets, Dependabot alerts, code scanning and organisation 2FA. These give ISO 27001 A.8.25, A.8.28, A.8.29 and A.8.32 automated evidence for the first time. They stay hidden until the collector first reports. See checkpoint/github/README.md.',
      'SOC 2 and NIST CSF 2.0 scan suggestions now include the new Defender and GitHub checks, for example CC8.1 change management from reviewed pull requests.'
    ]
  },
  {
    version: '1.98.0',
    date: '2026-09-24',
    entries: [
      'A change that fails to save to SharePoint is no longer silent. Every save is retried once if the failure looks temporary; one that still fails puts a standing banner at the top of the app — "N changes have not saved to SharePoint" — with Retry and Details, instead of a toast that disappears while the screen goes on showing the edit as saved. Checkpoint retries automatically every minute and when the connection returns, and warns before the page is closed with unsaved changes.',
      'The Dashboard\'s Getting started card is now "Your path to certification": every step from the scope & context questionnaire to booking the certification audit, in six phases — Set up, Document, Assess, Operate, Check, Certify. The next step is always shown with a button that does it (start the questionnaire, run the scan, generate or approve the document set) or opens where it is done, and each step ticks itself off as the work is recorded.'
    ]
  },
  {
    version: '1.97.0',
    date: '2026-09-24',
    entries: [
      'New Threat Intelligence Procedure in the policy generator (ISO 27001 A.5.7), built around Checkpoint\'s own Threat intel view: defined sources, weekly review, exposure assessment, and every relevant item turned into an action or a risk update.',
      '"Generate full document set" (Settings → Policy template library) generates every document the tenant\'s frameworks need that is not already in Documents, in one go — each saved as a draft and linked to its clauses and controls automatically. Existing documents are never regenerated.',
      '"Approve drafts" approves every generated draft in one sitting, for the meeting where management signs off the policy set: one approver, version and review date, the same per-document approval record as approving one at a time, and segregation of duties applied to each document.',
      'Management system clauses now complete themselves. When a clause\'s approved procedure is linked and its records exist — a completed internal audit in the last year (9.2), a management review with recorded decisions (9.3, 10.1), assessed and treated risks (6.1.2, 6.1.3), objectives on track (6.2), training complete (7.2, 7.3), a current document register (7.5), completed AI impact assessments (ISO 42001 6.1.4) — the clause is marked Implemented and re-verified automatically, and stays verified while those records stay current. When records lapse the clause is never downgraded; its verification simply turns overdue for a person to review.',
      'Generating a document now links it as evidence to the controls it was written for automatically, instead of asking. A control that already has other evidence keeps it.'
    ]
  },
  {
    version: '1.96.0',
    date: '2026-09-24',
    entries: [
      'The Audit Readiness Report now includes the management system clauses: every ISO 27001 clause for ISO 27001 and ISO 27701 reports, and every ISO 42001 clause for the ISO 42001 report, with status, owner, evidence and last verification. It flags clauses marked Implemented with no evidence, and the recommendations name each clause still to implement.',
      'Generating a management-system document now updates the clauses it is written for automatically. Saving the draft links it as evidence and moves the clause to In progress. Approving it marks the clause Implemented where the document itself is what the clause requires — context (4.1/4.2), scope (4.3), policy (5.2), roles (5.3) and communication (7.4). Procedures for processes that must also be carried out, such as internal audit, management review or risk assessment, stay In progress until their records exist. A clause already linked to different evidence, or already Implemented, is never changed.'
    ]
  },
  {
    version: '1.95.0',
    date: '2026-09-24',
    entries: [
      'The scope & context questionnaire now covers ISO 42001 too. For a tenant entitled to ISO 42001 it adds a sixth step that drafts the AI management system\'s Clause 4 content: the AI systems in scope (pre-filled from the AI system register), the organisation\'s role for AI (provider, user or both, from the AI-use answer), the AI-specific issues it faces, and an AIMS scope statement. The AI Management System Scope generates from them instead of asking for bracketed specifics to be filled in by hand.'
    ]
  },
  {
    version: '1.94.0',
    date: '2026-09-24',
    entries: [
      'The organisation profile is now a scope & context questionnaire (Settings → Scope & context). The client answers ten plain-English questions — size, ways of working, who runs their IT, which cloud services they use, what personal information they hold, what customers ask for, how they use AI, organisational change and climate exposure — then confirms what is in scope. Checkpoint drafts the ISO 27001 Clause 4 content from those answers for review: external and internal issues (4.1), what interested parties require (4.2), the climate change determination added by Amendment 1 (2024), interfaces and dependencies (4.3), and a one-sentence scope statement. The ISMS Scope Document and Organisational Context & Interested Parties generate from them.',
      'Re-running the questionnaire updates the drafted text only where nobody has edited it — a practitioner\'s own wording is never overwritten.',
      'Generated documents no longer show a doubled full stop where an answer ends with one and the template adds its own.'
    ]
  },
  {
    version: '1.93.0',
    date: '2026-09-24',
    entries: [
      'The Management system clauses register now covers ISO 42001 as well as ISO 27001. A tenant entitled to ISO 42001 sees its AI management system Clauses 4-10 as a second group, including 6.1.4 and 8.4 (AI system impact assessment), which have no ISO 27001 equivalent. Rows are added to existing tenants automatically and appear as soon as the entitlement is active. The CSV export gains a Framework column.'
    ]
  },
  {
    version: '1.92.0',
    date: '2026-09-24',
    entries: [
      'Eight new management-system procedures in the policy generator, covering the ISO 27001 clauses that an auditor expects to see as a written procedure: Organisational Context & Interested Parties (4.1/4.2), ISMS Change Planning Procedure (6.3), Competence, Training & Awareness Plan (7.2/7.3), Communication Plan (7.4), Document & Records Control Procedure (7.5), Internal Audit Procedure & Programme (9.2), Management Review Procedure (9.3), and Nonconformity & Corrective Action Procedure (10.1/10.2). Each one says how the matching register in Checkpoint is used, so the procedure and its evidence stay consistent.',
      'Four new Annex A policies: Legal, Regulatory & Contractual Requirements (A.5.31-A.5.33), Remote Working & Mobile Device (A.6.7, A.8.1, A.7.9), Information Transfer (A.5.14) and Cloud Services Security (A.5.23). Each can be linked as evidence to those controls once saved.'
    ]
  },
  {
    version: '1.91.0',
    date: '2026-09-24',
    entries: [
      'The Management system clauses register now covers Clause 10 as well: 10.1 Continual improvement and 10.2 Nonconformity and corrective action are rows like any other, added automatically to existing tenants. The 10.2 row shows how many nonconformities in the Actions register still have an open corrective-action loop, so the evidence an auditor asks for is one click away.',
      'Corrective-action references throughout the app now cite ISO 27001:2022 Clause 10.2, not 10.1. The 2022 edition swapped the two: 10.1 is Continual improvement, and 10.2 is Nonconformity and corrective action.'
    ]
  },
  {
    version: '1.90.1',
    date: '2026-09-24',
    entries: [
      'Fixed the "Management system clauses" sidebar badge going stale after changing a clause\'s status, verifying it, or linking evidence — it now updates immediately, matching the "Not started" count on the page itself.'
    ]
  },
  {
    version: '1.90.0',
    date: '2026-09-23',
    entries: [
      'New "Management system clauses" register (Frameworks → Management system clauses) tracking ISO 27001 Clauses 4-9 — the management-system requirements themselves, as distinct from the Annex A controls in the Statement of Applicability. Status, owner, verification and linked evidence per clause, the same actions the SoA offers per control, deliberately without an Applicable toggle: unlike a control, a clause can never be excluded, which is why this is its own register rather than more rows in the SoA.'
    ]
  },
  {
    version: '1.89.0',
    date: '2026-09-23',
    entries: [
      'New "Roles & Responsibilities" document in the policy generator (ISO 27001 Clause 5.3) — assembled automatically from the "Who is responsible" table of every other generated policy, procedure and plan, deduplicated by role name with each responsibility traced back to its source document. Regenerating it always reflects the current state of the policy set, so it never drifts the way a hand-maintained copy would. Limited to the frameworks the tenant is actually entitled to, the same as the generator\'s own template picker.'
    ]
  },
  {
    version: '1.88.0',
    date: '2026-09-23',
    entries: [
      'New Objectives register (Assurance → Objectives register) for ISO 27001 Clause 6.2 — set measurable information security objectives with a metric, a target, an owner and a due date, and track progress against them (Not started / On track / At risk / Achieved / Missed) with dated progress notes, closing the gap between restating policy intent and actually evidencing Clause 6.2/9.1. Summary tiles show what\'s at risk, overdue or achieved; exports to CSV alongside every other register.'
    ]
  },
  {
    version: '1.87.0',
    date: '2026-09-23',
    entries: [
      'Policy documents can now carry a leadership-commitment foreword -- a first-person statement from whoever leads the organisation, rendered as its own "A message from leadership" section right after the document-control block, signed with the SAME Approved by / approval date the document already captures once it\'s approved (no separate signature field to keep in sync). Directly addresses ISO 27001 Clause 5.1\'s expectation that top management demonstrate commitment. Off by default and editable per document -- the Information Security Policy ships with one, and any policy can add its own via the document editor\'s new "A message from leadership" field.'
    ]
  },
  {
    version: '1.86.0',
    date: '2026-09-21',
    entries: [
      'Policy documents now come in three visual layouts -- Standard (this app\'s own brand), Formal (white, serif, no icons -- for regulated or traditional industries), and Minimal (white, restrained, accent used once) -- chosen in Settings → Client branding → "Policy document layout". Applies consistently across the generated HTML view, PDF export, Word export and bulk export (HTML and Word both); already-generated documents keep the look they were generated with.'
    ]
  },
  {
    version: '1.85.0',
    date: '2026-09-21',
    entries: [
      'Vendor risk: "Request self-service link" queues a vendor for the opt-in automated questionnaire path -- if the scheduled monitor (SETUP.md § Continuous monitoring) is deployed with email configured, it emails the vendor contact a no-sign-in link to a short self-service form and their answers land in the register automatically, no transcription needed. Without the monitor deployed, nothing breaks -- the existing manual send/record pair keeps working exactly as before.'
    ]
  },
  {
    version: '1.84.0',
    date: '2026-09-21',
    entries: [
      'Vendor risk: "Send questionnaire" now asks a short, structured set of Security/Privacy/AI questions instead of a free-text paragraph -- and a new "Record answers" action lets you transcribe a vendor\'s reply into the register, so the answers live on the vendor record instead of only in an inbox. The AI section suggests an EU AI Act risk tier once a vendor confirms they use AI, reusing the same classifier the AI systems register already has. Questionnaire status now genuinely reaches "Received", not just "Sent".'
    ]
  },
  {
    version: '1.83.0',
    date: '2026-09-21',
    entries: [
      'Word export is now a real .docx (OOXML), not an HTML document wearing a .doc extension -- opens natively in Word with real styles, not through its compatibility importer. Both the single-document "Word" action and the bulk "Export all policies (ZIP)" produce .docx now; the bulk HTML option is unchanged. Same uncontrolled-copy banner, same content, same audit trail -- just a genuine Word document underneath.'
    ]
  },
  {
    version: '1.82.0',
    date: '2026-09-21',
    entries: [
      'Documents: approved policies now have a "PDF" action alongside "Word" -- opens the same print-ready preview already used when a policy is first generated, so getting a current PDF no longer means regenerating the document. Same uncontrolled-copy banner and audit trail as the Word export.'
    ]
  },
  {
    version: '1.81.1',
    date: '2026-09-20',
    entries: [
      'Clarified the Email digest copy (Settings, and the Dashboard\'s due banner): the scheduled PostureMonitor Azure Function can already send this digest unattended once deployed with NOTIFY_FROM/NOTIFY_TO configured -- both spots now point at azure/README.md\'s "The periodic digest" section directly, instead of vaguely gesturing at "the scheduled monitor". No behaviour change; the due-date arithmetic is now one digestIsDue() function instead of duplicated inline.'
    ]
  },
  {
    version: '1.81.0',
    date: '2026-09-20',
    entries: [
      'The AI tools group collapses from four nav items to one. AI assistant, Questionnaire assistant, Mock auditor and Evidence request simulator now share a single "AI tools" hub with one Azure OpenAI config card at the top and a tab picker beneath it, instead of four separate views each with their own not-configured message and no path back to the config form they all depended on. Configuring the connection once now unlocks all four immediately, wherever you are in the hub -- previously, landing on Questionnaire/Mock auditor/Evidence request simulator before configuring showed a dead-end "configure the AI assistant first" message with only a docs link, not the form itself. Nav item count drops from 29 to 26.'
    ]
  },
  {
    version: '1.80.1',
    date: '2026-09-20',
    entries: [
      'Closed a gap in the restricted Staff view (1.64.0): the Settings gear icon and "Run posture scan" button in the topbar reached the full admin console directly, bypassing the trimmed nav entirely, and Ctrl/Cmd-K opened the full command palette -- including "Run posture scan", every "Add X" command, and a live search index over real risk/action/vendor records -- regardless of whether its topbar trigger was even visible, since the keyboard shortcut is a global listener. Found testing the restricted view at phone width, where the crowded topbar made the leak obvious. All three are now hidden/disabled for a restricted session, same "UX only, not enforcement" posture as everything else that view already trims.'
    ]
  },
  {
    version: '1.80.0',
    date: '2026-09-19',
    entries: [
      'Audit findings are back on a 30-day default, and now have their own setting (auditFindingDueDays) rather than borrowing a severity band. 1.77.0 routed them through the remediation windows for consistency, which moved the default from 30 days to 14 -- tidier, but wrong: a nonconformity answers to the body that raised it, and a certification body typically wants a corrective action plan within 30 days for a major and closure by the next surveillance visit for a minor. Those terms are the CB\'s, not the standard\'s, and not a function of the finding\'s own priority, so a High audit finding and a High posture-scan action can legitimately carry different dates. Same validation as the other windows: a blank, non-numeric, zero or negative value falls back to 30.'
    ]
  },
  {
    version: '1.79.0',
    date: '2026-09-19',
    entries: [
      'Remediation windows are now yours to set. Critical/High/Medium/Low each have a setting (Settings -> thresholds), so an ISMS that commits to different figures says so once instead of overriding every action by hand; the shipped 7/14/30/60 are just the fallback, and a blank, non-numeric, zero or negative value falls back rather than producing an action due before it was raised. ISO prescribes no remediation timeframes at all -- what it asks is that the windows YOU documented are applied and met, which is exactly why these belong in Settings rather than in our source.',
      'Audited the 53 posture-scan finding templates against those bands. Each template carries its own timeframe on purpose -- publishing retention labels across an estate takes longer than switching on a Conditional Access policy -- but six had drifted far enough to invert the bands: two Critical findings given 21 days, and four High findings given 45, while Medium findings elsewhere got 21. A register that hands the more serious finding the later deadline argues against its own prioritisation. Each band now has a ceiling of the next milder band\'s window (Critical 14, High 30, Medium 60, Low 90); a finding may still be faster than its band, never slower than the ceiling, and a test enforces it so the same drift cannot return.'
    ]
  },
  {
    version: '1.78.0',
    date: '2026-09-19',
    entries: [
      'The risk register now does three things its own Risk Management Framework policy template already said it did. Each risk records which of confidentiality, integrity and availability it threatens (ISO 27001 6.1.2 c)1) asks for risks in those terms; Category was a different axis). Each risk records when it was last reviewed and by whom, with open risks past the tenant\'s cadence -- new setting, default 90 days to match the template\'s quarterly commitment -- flagged on the register and its summary tiles, and never-reviewed risks called out as such; clause 8.2 wants assessments at planned intervals and nothing evidenced that before. And residual risk can now be ASSESSED rather than only estimated: the arithmetic estimate (one point off likelihood per completed action) stays the default and is labelled as an estimate, but "Assess residual" records a practitioner\'s own re-evaluation with treatment in place, which is how ISO/IEC 27005 expects residual to be determined, and that takes precedence everywhere the residual is shown. An assessment can be worse than the estimate, which is the case the formula cannot produce. The seven new SharePoint columns self-heal onto already-provisioned tenants on next load -- no re-provisioning, and existing risks read as unclassified/never-reviewed/estimated rather than being back-filled with invented values.'
    ]
  },
  {
    version: '1.77.0',
    date: '2026-09-19',
    entries: [
      'Action due dates now follow the priority instead of a flat default. Every path that raises an action -- the manual add form, treatment actions created with a risk or added to one later, findings raised from an internal audit, and CSV rows imported without a date -- reads one table: Critical 7 days, High 14, Medium 30, Low 60. Changing the priority on the add form moves the date with it. Treatment actions also inherit the priority of the risk they treat, from that risk\'s own L x I band, so a 5 x 5 risk opens a Critical action due in a week rather than the Medium/30 everything used to get regardless of severity. Dates stay editable; posture-scan findings keep the specific timeframe their template carries. These windows are a documented default, not an ISO requirement -- ISO 27001 and 42001 prescribe no remediation timeframes at all, they require that you set your own proportionate to risk and can show you met them -- so override them where your ISMS says otherwise. SETUP.md covers the reasoning.'
    ]
  },
  {
    version: '1.76.1',
    date: '2026-09-15',
    entries: [
      'The CPS 234 demo now covers third parties. Its illustrative control slice took one control from each of the standard\'s nine categories, which left out the related-party and third-party obligations entirely -- a sixth of CPS 234, and one of the things that most distinguishes it. That also had a visible effect: the Supplier Security Policy was the one CPS 234 policy missing from the picker\'s CPS 234 group, because the group lists a document under a framework whose controls it cites and none of the three the policy cites were in the slice. Adding the foundational third-party control fixes both, and the demo register now carries it so the policy can link evidence to it rather than pointing at a row that does not exist.'
    ]
  },
  {
    version: '1.76.0',
    date: '2026-09-15',
    entries: [
      'The policy library now groups by CPS 234 as well as by ISO 27001. A document appears under its usual framework group and again under any framework whose own controls it cites, so the six policies that evidence CPS 234 paragraphs are findable under CPS 234 without disappearing from ISO 27001 -- which matters because a CPS 234 client is nearly always an ISO 27001 client too, and moving them would have emptied that list of its core policies. The same rule fixes two documents that were already in the wrong place: the AI Acceptable Use Policy cites AI controls but never appeared under ISO 42001, and the Privacy Policy cites PIMS controls but never appeared under ISO 27701.'
    ]
  },
  {
    version: '1.75.0',
    date: '2026-09-15',
    entries: [
      'A new Control Testing & Independent Assurance Policy. ISO 27001\'s A.5.35 -- independent review of information security -- had no template behind it, which is a gap in its own right for anyone heading into certification, and it also left six CPS 234 paragraphs with nothing to evidence them. The policy sets out how control effectiveness is tested, that testers must be functionally independent of the function owning the control (a separate reporting line, not a separate employer), how a supplier\'s own test report is assessed before it is relied on, and that a deficiency which cannot be fixed in time is escalated to the Board whatever its severity. Five of the six paragraphs are now covered.',
      'The Incident Response Plan now treats external notification as something you work out before an incident, not during one. It asks for every notification obligation to be listed in the plan in advance with its recipient, its trigger and its deadline, and states that a fixed deadline runs from the point of becoming aware -- not from confirmation or the end of an investigation. A second statement covers the obligation, separate from any incident, to report a material control weakness the organisation does not expect to fix in time; that one is triggered by the weakness rather than by an event, so a plan built entirely around incidents never fires it. The obligations render from your own declared regulatory context, so an APRA-regulated client sees APRA named while an ISO-only client is not made to commit to a prudential deadline that does not apply to it.'
    ]
  },
  {
    version: '1.74.0',
    date: '2026-09-15',
    entries: [
      'CPS 234 clients now get policy templates. Five of the ISO 27001 policies -- Information Security, Incident Response, Supplier Security, Data Classification and Asset Management -- are now offered under a CPS 234 group in the policy picker, and a document generated from one records the specific CPS 234 paragraphs it evidences rather than only the ISO controls. Fourteen of the standard\'s twenty-four paragraphs are covered this way. The rest are left deliberately unmapped: several ask for an activity performed by a named party -- internal audit forming a view, an independent specialist running a test -- and a policy document cannot evidence those. Claiming them would tell an APRA reviewer a paragraph was covered when nothing had been done.',
      'The "link as evidence" prompt no longer counts controls your tenant does not have. A policy template can name controls from several frameworks at once -- the Privacy Policy documents both ISO 27001 and ISO 27701 controls -- and it is offered to anyone holding any one of them. The linking itself was always correct and skipped the rest, but the numbers around it were not: the prompt offered to link six controls and the confirmation said six were linked when only three existed for that tenant. Both now count what will actually be linked.'
    ]
  },
  {
    version: '1.73.1',
    date: '2026-09-14',
    entries: [
      'Every field in Settings now announces its own name to a screen reader. The threshold fields each carried a visible label beside them but were not associated with it, so the browser fell back to the example value shown in the empty field -- which for these is a number. All fifteen announced as their own default: three separate fields called "95", two called "5", two called "30". Anyone working without sight of the screen had no way to tell the MFA coverage threshold from the device encryption one. The same fault, for the same reason, affected the client display name, classification marking, report footer, digest recipients, SOC 2 observation date, evidence URL, monitor Client ID and the copilot box, each of which announced an example rather than a name.'
    ]
  },
  {
    version: '1.73.0',
    date: '2026-09-14',
    entries: [
      'The Owner Console can sync the whole client roster from one button. Syncing was one client at a time, each through its own sign-in, so a partner with a dozen clients had to click Sync a dozen times -- which in practice meant the roster was only ever as current as the last time someone sat and did that. "Sync all" now walks it, reusing a cached sign-in wherever one exists so most clients need no window at all, and taking the least recently synced first so stopping part-way still leaves the roster better off than it was. If the browser blocks a sign-in window -- which it does for any window not opened by a click -- the run pauses and offers to continue rather than stamping the same failure against clients that are perfectly fine. A partial run always says how many were not attempted.',
      'Every link the app renders is now protocol-checked, including advisory links in Threat intel. That was the only one of thirty-three that was not, and while it could not actually carry a dangerous link (the feed builds it from a fixed prefix), a rule like "every rendered link is checked" is only worth having if it holds everywhere without someone having to trace each link back to find the exception.'
    ]
  },
  {
    version: '1.72.0',
    date: '2026-09-14',
    entries: [
      'The Financial risk analysis view no longer freezes on a large risk register. The simulation and its summaries ran synchronously, so opening the view, generating a board report or running a scan stalled the page for as long as they took -- around 400ms on a 40-risk register and over a second on a large one, with no spinner because nothing else could run. Most of that turned out to be not the simulation but the sorting done to summarise it, once per risk. That work is now roughly three times faster and the view is about twice as fast overall; the figures it produces are byte-for-byte identical to before.',
      'The Statement of Applicability now shows what is actually behind the implemented count: how many of those controls are demonstrated by passing scan observations, how many rest on linked evidence, how many on a person\'s verification alone, and how many on nothing at all. "68% implemented" says nothing about how much of it an assessor can inspect, and that breakdown is the first thing they ask for. Each count filters the table like every other number in the view, and the unsupported figure is shown even when it is zero -- a clean result is worth seeing, and hiding it would make it look like the feature was missing.'
    ]
  },
  {
    version: '1.71.0',
    date: '2026-09-14',
    entries: [
      'The Financial risk analysis view now gives the same answer twice. It used to re-seed its simulation from the clock on every render, so the figures moved a little each time you opened it -- and the board report, which seeded separately, disagreed with the screen for a register that had not changed at all. The simulation is now seeded from the risk register\'s own contents, so the numbers move when the risks move and not otherwise. The same register always produces the same board pack.',
      'Replaced the "Worst simulated year" tile with expected shortfall -- the average of the worst 1-in-100 years. The old tile showed the single worst trial, which is a fact about how many times the simulation rolled the dice rather than anything about your risk: it grew every time the trial count did, and moved by roughly a third between two page loads. Expected shortfall answers the same question, settles on a stable figure, and is the measure financial regulators moved to for the same reason.',
      'Each risk\'s loss and frequency assumptions can now be edited. Until now every figure in the view came from one generic table mapping likelihood and impact scores to illustrative dollar ranges -- fine as a starting point, but there was no way to enter a real number where you had one. Any of the six inputs can be set per risk, blank fields keep the default band, and the ranking table marks which risks are running on your own figures rather than the defaults.',
      'Exposure is now tracked over time. Every posture scan records the simulated annual loss alongside the score, and the view charts it -- so you can show a board that remediation moved the number, in money, rather than only that a control went green. This was only worth doing once the simulation stopped drifting between runs: trending a figure that wobbled on every render would have shown noise as progress. Scans from before this release are left out of the line rather than drawn as zero.',
      'Fixed a latent hang: a frequency above roughly 745 events per year would have locked the browser tab in the simulation loop. It was unreachable while the ranges were fixed, and reachable the moment you could type one in, so it is now capped -- with a note if you enter something above it.'
    ]
  },
  {
    version: '1.70.0',
    date: '2026-09-14',
    entries: [
      'Two new device checks read the security state of the endpoint itself, rather than whether a policy about it exists. "Disk encryption enforced across the fleet" reports the proportion of managed devices actually reporting an encrypted disk -- which Intune\'s own compliance figure does not tell you, because a tenant whose compliance policy never required encryption reports 100% compliant with an unencrypted fleet. Devices that do not report an encryption state at all are excluded and counted separately rather than held against you, and the note says how many, so the percentage is never mistaken for whole-fleet coverage. The target and review floor are both configurable in Settings and default to 100% and 95%.',
      '"No jailbroken or rooted mobile devices enrolled" flags enrolled iOS and Android devices reporting as compromised. A rooted phone that Intune reports as compliant is worse than an unmanaged one, because every control the compliance state is asserting can be defeated locally -- the tenant is being told the device is safe precisely when it is not. A fleet with no mobile devices shows as Manual rather than a permanent green tick for a question that does not apply. Neither check needs a new permission: both read fields on the device list the compliance check already fetches.',
      '"No dormant enabled accounts" is the other half of the existing leaver check. That one looks at accounts somebody already disabled and asks whether the rest of the offboarding finished; this finds the accounts nobody disabled at all -- an enabled credential unused for a quarter is an unfinished offboarding, an unowned service account, or a contractor whose engagement ended. Accounts that have never signed in are reported as their own number, because break-glass accounts legitimately sit there. A handful is a Review; dozens is a Fail, because that is not a tenant with many break-glass accounts. The window and threshold are configurable and default to 90 days and 5 accounts.',
      '"MFA registration coverage" reads who can actually complete MFA, as against what Conditional Access requires -- the same configuration-versus-reality pairing as the legacy authentication checks added last release. The two come apart constantly: a tenant with a flawless tenant-wide MFA policy and forty users who have never registered a method has not protected those accounts, it has arranged for them to be locked out, and what usually follows is an exclusion group that quietly undoes the policy. An administrator who cannot complete MFA fails the check outright whatever the overall percentage, because averaging a Global Administrator into a fleet-wide figure is how the most valuable account in the tenant gets rounded away.',
      'All four checks also run in the scheduled monitor, so a laptop enrolling unencrypted or a phone that gets rooted overnight raises a drift alert and an email. None of the four needs a new permission: the two device checks read fields already being fetched, and the two account checks spend the audit-log permission added in 1.69.0. Where a licence or role is genuinely missing they report Manual rather than dragging the score down for a question the tenant was never able to answer.'
    ]
  },
  {
    version: '1.69.0',
    date: '2026-09-13',
    entries: [
      'A posture scan now tells you what moved. Every scan has always recorded how each individual check answered, and the app never read it back -- so a re-scan showed you a score and left you to work out which controls were behind the change. The scan view now opens with what changed since the previous scan, grouped worst first: checks that went backwards, checks that stopped answering, and checks that improved. It covers any downgrade, not just outright failure, so a control slipping from Pass to Review is visible too -- which is exactly the kind of quiet degradation a quarterly review exists to catch. No new permission and no new scan: the evidence was already being recorded.',
      'The scheduled monitor now raises an alert on any control degradation, not only on a check going from Pass to Fail. Pass to Review and Review to Fail previously reached neither the alert queue nor anyone\'s inbox, so a control could walk Pass to Review to Fail across two nightly runs without raising a single alert on either step. Alerts are now coloured by where the check landed, so a slip to Review is not painted the same red as an outright failure. A check that stops answering -- a lapsed licence, a lost role -- is reported separately and never as a regression: it means the signal became unreadable, not that a control changed.',
      'Two new checks read the Entra audit logs rather than the configuration -- the first in Checkpoint to report what a tenant actually did rather than how it is set up. "No legacy authentication observed in sign-in logs" sits alongside the existing legacy-authentication check and answers the question that one cannot: whether any legacy sign-in actually succeeded despite the policy. A Conditional Access policy scoped past one service account still using IMAP leaves the configuration check passing while those sign-ins keep bypassing MFA entirely. Attempts that were blocked show as Review rather than Fail -- a blocked attempt is the control working.',
      '"Privileged role changes reviewed" lists every privileged role change in your review window, with who made it, who received it and when -- the answer to an auditor asking for exactly that, without anyone exporting a spreadsheet the week before. It never fails: somebody being granted a role is not a defect, and what the standards actually require is that the change was authorised, which no API can decide. Self-service PIM activations are excluded, since a user elevating into a role they are already eligible for is the control working as intended. Both checks need the AuditLog.Read.All permission and appear as Manual until it is consented; sign-in logs additionally need Entra ID P1. The review window is configurable in Settings and defaults to 30 days, matching Entra\'s own log retention.'
    ]
  },
  {
    version: '1.68.0',
    date: '2026-09-13',
    entries: [
      'Fixed an accessibility defect worth knowing about: after opening and closing any record\'s detail panel, the panel\'s buttons stayed reachable by keyboard even though it was off screen. Tabbing from the top of the page went through five invisible controls, the last of them Delete -- which would prompt to permanently remove a record the user could not see. The panel now leaves the keyboard order when it closes.',
      'Added a "Skip to content" link. The sidebar has 30 destinations, so anyone navigating by keyboard or screen reader had to tab through all of them to reach the content of the view they were already on, on every view.',
      'Internal audits, Incidents, Management review and the Compliance calendar now open with a summary strip, matching every other register -- audits past their planned date, incidents still open or with a privacy assessment outstanding, days since the last management review, and calendar activities overdue or due within 30 days. The Audit log deliberately has none: it is an append-only record with nothing to triage.',
      'Documents can now be bulk-edited -- tick any number and set their status or owner at once, the two fields ISO 27001 clause 7.5.2 expects every controlled document to carry. Training and Policy attestation deliberately do not offer this: those rows record what another person did (acknowledged a policy, passed a comprehension check), and editing them in bulk would mean marking colleagues as trained on their behalf. Chasing outstanding ones stays where it belongs, as a campaign reminder.'
    ]
  },
  {
    version: '1.67.0',
    date: '2026-09-13',
    entries: [
      'Bulk editing now covers the Actions register and Vendor risk as well as the Statement of Applicability. Tick any number of rows and set status, priority or owner across actions; criticality or owner across vendors; or mark a whole selection of vendors reviewed, which asks for the next review date once rather than once per vendor. Every row still gets its own audit-log entry, because that is what an auditor samples. Viewers see no checkboxes, as with every other editing control.',
      'Column headers now stay put on every screen size, not just on wide desktops. On a narrower screen the register scrolls within its own bounded pane -- the header pinned to the top of it -- rather than the page scrolling sideways; on a wide screen it behaves as before, pinned below the toolbar. The Statement of Applicability\'s control-family headings follow the same rule.',
      'Fixed: on the Actions and Vendor registers, where clicking a row opens its detail panel, ticking a row\'s selection box no longer also opens that panel over the table you are selecting in.'
    ]
  },
  {
    version: '1.66.0',
    date: '2026-09-13',
    entries: [
      'The Statement of Applicability can now be edited in bulk. Tick any number of controls and set their status, or mark them applicable or not applicable, in one go -- walking a framework after a gap analysis no longer means opening ninety dropdowns one at a time. The evidence warning that appears when you mark a control Implemented without linked evidence is asked once for the whole batch, naming how many it applies to, rather than once per control; each control still gets its own audit-log entry, because that is what an auditor samples. Marking controls not applicable reminds you that each one needs a justification (ISO 27001 clause 6.1.3(d)). Viewers see no checkboxes, as with every other editing control.',
      'The accent colour now follows the same rules as the Compliance 365 website. Deep orange remains the brand fill on every button, active filter and rule, but text that used to be painted in it -- card headings, section labels -- now uses the legible end of the orange ramp for whichever background it sits on. As text on the dark theme the old value measured 3.41:1, under the 4.5:1 accessibility minimum, and button labels sat at 4.03:1; both now pass, and a sweep across twelve views finds no remaining text below the minimum in either theme.',
      'The Risk register opens with a summary strip -- open risks, high/critical residual, above risk appetite, and risks with no owner -- matching every other register in the app, and sitting beside the heatmap rather than leaving that half of the page empty. Each tile filters the table below it, and the "above risk appetite" count is now computed in one place shared with the Dashboard banner, so the two can never report different numbers.',
      'Fixed: every view now redraws when you navigate to it. Eight views, the Dashboard and Risk register among them, were never refreshed on navigation and could show figures computed some time earlier -- most visibly, switching to the light theme left the risk heatmap\'s counts nearly invisible until something else happened to redraw them.',
      'Fixed: keyboard focus is visible again on the status dropdowns and other compact inputs, which had lost their focus ring; the on/off switches now have a large enough tap target on touch; and the status dropdowns, framework target-level selects and Settings inputs now announce what they control to a screen reader instead of only their current value.'
    ]
  },
  {
    version: '1.65.0',
    date: '2026-09-13',
    entries: [
      'Column headers now stay put while you scroll a register, and so do the Statement of Applicability\'s family headings -- so you can still tell which column you are reading, and which control family you are in, sixty rows down. Both were written to behave this way and neither ever did: the card wrapping each table was silently acting as a scroll container, which pins a sticky header to something that never moves. Applies on screens 1400px and wider, where no register needs to scroll sideways; narrower screens keep the horizontal scroll they have today.',
      'The Posture scan\'s check list can now be filtered by status -- All, Need attention, To review, Clear -- with a count on each. Triaging 40+ checks across eight categories previously meant opening each category and reading past its passing checks to find the failures. Filtering opens whatever matches, and categories with nothing in them drop out rather than leaving empty sections to click through.',
      'Every summary tile whose figure is a share of something -- framework readiness, implemented-of-applicable, and the register filters on the Statement of Applicability, Vendor risk and AI systems -- now carries a small bar showing that share, so a strip of tiles can be compared at a glance instead of by reading each number. Tiles that are a plain count, with no total to measure against, deliberately do not get one.',
      'The Dashboard\'s posture score now shows the same ring the Posture scan draws, so the headline number reads as a position on a scale rather than a bare figure, and the Dashboard\'s tile strip is split into "Audit readiness" and "Risk & obligations" with the label carried once above each rather than repeated on every tile.'
    ]
  },
  {
    version: '1.64.0',
    date: '2026-09-09',
    entries: [
      'Added a third, automatic role: an employee who signs in but holds no Entra directory role and isn\'t in either of the two existing Checkpoint Practitioners/Viewers groups now sees a trimmed "Staff" view -- just their own outstanding policy acknowledgements and training assignments, nothing else -- instead of the full practitioner console. Before this, every signed-in employee saw the same risk register, vendor list and every other colleague\'s attestation status as the person actually running the compliance programme. No setup required: it needs no new Entra group and no new permission grant, since it reuses the Directory.Read.All scope already consented at sign-in. A tenant that has already set up the Checkpoint Practitioners/Viewers groups keeps exactly today\'s behaviour, unaffected. Previewable in demo mode via ?role=restricted, same as the existing ?role=viewer.'
    ]
  },
  {
    version: '1.63.6',
    date: '2026-09-09',
    entries: [
      'Fixed a live defect: launching a Policy attestation campaign or assigning Training against an Entra group could email -- and create a register row for -- the same person more than once. Microsoft Graph\'s transitiveMembers endpoint (what a group-scoped audience resolves through) can return one person twice when they\'re reachable via more than one nested-group path, and nothing downstream ever checked for that. The audience is now de-duplicated by UPN in the one place both flows share, before any row is written or any email sent.'
    ]
  },
  {
    version: '1.63.5',
    date: '2026-09-09',
    entries: [
      'Policy attestation now opens with a summary strip -- Outstanding / Acknowledged / Exempt -- matching the Statement of Applicability, Training, Documents, Vendors and AI systems registers, which all got one already. Every other register answered "what needs my attention" before the practitioner scrolled to the table; this one didn\'t. Clicking a tile filters the records table below it, using the same definition of each slice as the existing filter pills, so the number on a tile and the rows it opens can never disagree.'
    ]
  },
  {
    version: '1.63.4',
    date: '2026-09-08',
    entries: [
      'Client-side error reporting is now live. A genuine JS crash in the Checkpoint app -- across any client tenant -- now reaches the owner console\'s Errors tab, the only visibility into a bug hitting a signed-in practitioner\'s browser that this app has ever had. Never sends anything from a client\'s own posture, risk or compliance data, only the error itself and the app\'s own state.',
      'Fixed a live defect surfaced while deploying it: the Lambda\'s 3-second default timeout was not enough for its four sequential Graph calls and killed the invocation mid-flight -- the same class of mistake as 1.63.3\'s threat-intel timeout, in a different Lambda. Worse here, since the SharePoint write could still land just after the kill, turning a saved report into a 500 for the caller instead of the graceful drop this endpoint is built around.'
    ]
  },
  {
    version: '1.63.3',
    date: '2026-09-08',
    entries: [
      'Fixed: a partner list added to the owner console after a tenant was already provisioned never got created for that tenant. The console has always self-healed a MISSING COLUMN on an existing list (reconcilePartnerColumns, on every load), but nothing did the equivalent for a whole missing LIST — that only ever happened once, behind the one-time first-run setup gate. Checkpoint Partner ErrorReports was added to the list definitions well after most owner consoles, this one included, had already been provisioned, so lambda/report-error.js had nowhere to write and every report silently failed with {ok:false, dropped:"write failed"}. The owner console now re-runs the same idempotent create-if-missing pass on every load, the same way it already does for columns.'
    ]
  },
  {
    version: '1.63.2',
    date: '2026-09-07',
    entries: [
      'Threat intel (Risk & posture) now serves a live feed: threatIntelUrl points at the deployed lambda/threat-intel.js, so the view shows CISA\'s actively-exploited-vulnerability catalog instead of its "not configured" state. Deploying it surfaced a real bug in its own setup guide, also fixed here: the doc told you to leave the Lambda on AWS\'s 3-second default timeout, which is not enough to fetch and parse CISA\'s catalog from ap-southeast-2 on a cold start and made every cold invocation fail with a bare 500. Both the deploy doc and the Lambda\'s own header comment now call for 10 seconds.'
    ]
  },
  {
    version: '1.63.1',
    date: '2026-09-07',
    entries: [
      'Fixed: the Checkpoint tab icon was drawn rotated a quarter turn. The app redraws its own icon rather than serving the static file, so that the dot can turn red when you have an open Critical residual risk — and that redrawn copy had the gap in the ring pointing upwards instead of to the right, with the gold dot floating outside the ring rather than sitting in the gap, and the whole mark undersized in its square. It now matches the brand mark exactly, and a test keeps the two in step.'
    ]
  },
  {
    version: '1.63.0',
    date: '2026-09-07',
    entries: [
      'Every framework is now switched on in the website demo. SOC 2, Essential Eight, IS18, ISO 42001, ISO 27701, DISP / IRAP, NIST CSF, RFFR and CPS 234 all sit alongside ISO 27001, so anyone trying Checkpoint can see how each one is organised, how the Statement of Applicability handles it, and how controls cross-map between them — instead of being shown a single framework and a list of names. The demo has always carried a small illustrative slice of each of these (roughly ten real controls apiece, never the full published set); they were simply switched off, so nobody could see them.',
      'Essential Eight\'s maturity model now actually demonstrates. Three strategies carry a complete ML1-ML3 ladder rather than a scattered single level each, so the per-strategy assessment — and changing your target level in Frameworks — visibly does something. CPS 234 gained a demo slice covering each of its nine categories; it was the one framework with none, so switching it on would have shown an empty register.',
      'Fixed: switching between frameworks on the Statement of Applicability left the previous framework\'s category filters on screen. SOC 2 is the only framework with categories, so its Common Criteria / Availability / Privacy pills stayed above an Essential Eight or NIST table and filtered it by a category none of those controls carry. Introduced in 1.60.0 and reachable by any tenant holding SOC 2 alongside another framework.'
    ]
  },
  {
    version: '1.62.0',
    date: '2026-09-06',
    entries: [
      'Every summary tile in the app now behaves the same way. Five registers had grown their own copy of the same tile, so tiles that looked identical filtered on one page, highlighted but did nothing on another, and sat completely dead on a third — the Documents register\'s six tiles were inert, and two more on Vendors and AI systems did nothing despite looking exactly like the filters beside them. There is one tile now, built in one place, with one hover.',
      'You can also tell which tiles are clickable without hovering over them. A tile that filters carries a small chevron; a total, or a count of zero, does not — so the difference is visible at a glance instead of being something you find by moving the mouse around. A tile showing zero is drawn as an empty state rather than as a filter that would open an empty table.',
      'The Documents register\'s tiles are now filters, like the Statement of Applicability\'s and Training\'s: click "Review overdue" to see exactly those documents. Vendors gained an "Unclassified" filter so its "Data access not classified" tile — whose own caption says an auditor checks it first — can finally be opened.'
    ]
  },
  {
    version: '1.61.0',
    date: '2026-09-06',
    entries: [
      'Section headings now look the same everywhere. Training, Documents and Policy attestation divided themselves with headings that nothing in the stylesheet actually styled, so they fell back to the browser default — a bold sans-serif, against the serif the Dashboard uses. Same size, different typeface, which reads as a mistake rather than a decision. All eight section headings across the app now share one treatment: a rule, a serif heading, and a line of explanation beside it.',
      'Training now opens like every other register. It has the summary strip the Statement of Applicability, Actions, Vendors, AI systems and Documents all lead with — completed, outstanding, and overdue — where before it opened with the course catalogue, answering "what courses exist" ahead of "who still owes me one". The tiles filter the records table, the same way the Statement of Applicability\'s do, and "Overdue" joins the filter row so the tiles and pills always agree. The assign/export buttons moved up under the introduction, where every other register keeps them.',
      'The course catalogue was laid out on the grid built for numeric summary tiles, whose 175px columns wrapped each course into a column of fragments. It now uses a grid sized for cards.'
    ]
  },
  {
    version: '1.60.0',
    date: '2026-09-06',
    entries: [
      'The Statement of Applicability\'s summary tiles are now its filters. Click "7 overdue for review" and the table below shows exactly those seven controls, with a bar naming what you are looking at and a way back. The same applies to "Implemented", "Exclusions missing justification", and the in progress / not started / excluded counts beside them — so a number you want to act on is one click from the list behind it, instead of something to go hunting for. Clicking the same tile again clears it, and switching framework clears it too.',
      'The number on a tile and the rows it opens now come from one definition rather than being counted separately, so they cannot drift apart. A tile with nothing behind it stays a plain figure rather than a filter that opens an empty table.'
    ]
  },
  {
    version: '1.59.0',
    date: '2026-09-06',
    entries: [
      'The depth introduced in the last release was too subtle to read on most screens, so it is turned up. The gap between the page and a card is 58% larger, shadows are three layers deep instead of two, corners are rounder, and a tile lifts further when you hover it. Cards now read as objects sitting on the page rather than as outlines drawn on it. This is as far as the palette goes: the brand gold is the darkest colour the app uses as text, and one more step of lightness on the card would take it under the 4.5:1 accessibility minimum, so the ceiling is measured rather than chosen.',
      'Fixed: in the light theme, the surface used for toasts and tooltips was darker than the cards it floats above — backwards for something meant to sit closer to you — and dark enough that every status colour on it measured about 4.15:1, under the 4.5:1 minimum for text. Those colours had been tuned against the page background and never re-checked against this one. It is now the same white as a card and separates by its shadow instead, which is how the dark theme already handled it. Worst pair on that surface is now 4.84:1.'
    ]
  },
  {
    version: '1.58.0',
    date: '2026-09-06',
    entries: [
      'Checkpoint now has depth. Cards, tiles and panels sit on the page as objects — a light-catch along the top edge, a soft shadow beneath, and a surface that is genuinely lighter than the ground behind them — rather than being outlined in a hairline and left flat. The three planes were re-cut by perceptual lightness rather than by contrast ratio (the usual measure says almost nothing this close to black): the step from page to card roughly doubled, so cards stop disappearing on a laptop screen under office light. Clickable tiles now lift under the cursor, corners are softer, and the toolbar is frosted glass over the page instead of a near-solid slab. Every text and background pair was re-measured with the app\'s own contrast maths — the tightest is 4.55:1, still clear of the 4.5:1 AA floor — and the light theme gets its own inverted set of shadows rather than the dark theme\'s.',
      'Fixed: charts drawn inside the app were using the report\'s printed-page palette. Those colours are chosen to sit on white paper, and on Checkpoint\'s near-black background two things went wrong with them. Severity fills were too dark to meet the 3:1 minimum for a graphic that carries meaning — "Critical" measured 2.2:1. And "Not applicable", the category meant to recede furthest, is a near-white on paper, so on a dark card it rendered as the brightest band on the bar: the one segment nobody needs to read was the one the eye went to first. In-app charts now use a screen-tuned set built from Checkpoint\'s own status colours, so a bar and the KPI tile beside it finally name the same state in the same colour. Exported PDFs and printed reports are unchanged.'
    ]
  },
  {
    version: '1.57.0',
    date: '2026-09-06',
    entries: [
      'Faster to load: Checkpoint\'s JavaScript is now minified in the deployed build — 2,181 KB down to 1,194 KB, a 45% saving. Nothing about the app changes; it just arrives sooner, which matters most on the corporate networks and VPNs practitioners actually open it over.',
      'The Statement of Applicability\'s summary is three tiles instead of six. Implemented / in progress / not started / excluded are four slices of one distribution that this view already draws twice below — as the status-by-theme bars and, since the last release, on every control-family header — so restating it as four sibling tiles pushed the two figures that are NOT part of it, and that an auditor actually asks about, onto a second half-empty row. The mix now rides along as one quiet line under the implemented count.',
      'Linking evidence is a quiet in-row link rather than a bordered button. With most controls not yet evidenced, that button appeared on nearly every one of 93 rows and outweighed the control titles beside it; it behaves identically, it is simply no longer the loudest thing in the table.'
    ]
  },
  {
    version: '1.56.0',
    date: '2026-09-06',
    entries: [
      'The Statement of Applicability is now grouped by control family. It is the longest view in the app — ISO 27001 alone runs 93 rows — and unbroken they scrolled as one undifferentiated wall with no way to tell where you were. Each family (Organizational, People, Physical and Technological controls for ISO 27001; the category groups for SOC 2) now gets a sticky header carrying its own "8 of 37 implemented" count, so the structure the framework already publishes is visible while you scroll, and each section reports its own progress.',
      'Typography: tracked-out small-caps now marks one thing — a boundary. Nav groups, card titles, section eyebrows and buttons keep it; table headers, KPI captions, form field labels, chart legends and timestamps move to sentence case at a slightly larger size. Previously every label in the app carried the same treatment, which meant none of them ranked and the eye had nothing to sort by. Nothing moved, nothing was renamed — the same words are simply easier to read and now sit in a clear order.'
    ]
  },
  {
    version: '1.55.0',
    date: '2026-09-06',
    entries: [
      'Rebuilt: Cross-framework mapping now answers its own question instead of listing everything. With a single framework enabled nothing can cross-map, and the view used to draw all 93 controls anyway — every "Also satisfies" cell reading "—" under a caption that said "0 with cross-framework value". It now explains why there is nothing to map and points at the frameworks catalogue. With two or more frameworks it leads with just the controls that genuinely earn credit twice, ranked, with the remainder tucked behind a collapsed disclosure: on the demo tenant that is 17 rows to read instead of 93.',
      'The Framework column and the framework filter now appear only when more than one framework is in view — a column repeating a single value down every row is noise, so it is stated once in the caption instead. The "only cross-framework matches" toggle is gone: the view is now organised that way by default.',
      'Status in that table reads as a small coloured dot and a sentence-case label rather than a bordered upper-case chip on every row. A long table of chips turns into a stack of high-contrast boxes competing with the row content; chips stay where a status is the exception rather than the rule.',
      'Fixed: KPI strips across Statement of Applicability, Documents, Actions, Vendors, AI systems, Financial risk analysis and Training were laying six tiles out four-across, orphaning two on a half-empty second row. Six now fit on one row from 1440px up.'
    ]
  },
  {
    version: '1.54.0',
    date: '2026-09-05',
    entries: [
      'Redesigned: the Dashboard now has a hierarchy. It used to open with six equal-weight KPI tiles — the posture score rendered at exactly the same size as "exclusions missing justification" — followed by three screens of identically-styled cards with nothing marking one as more important than the next. The posture score is now a hero tile at the top, sitting beside "Next 3 actions", so the two questions this view is actually opened to answer are both above the fold; the remaining KPIs sit below it as a single compact strip.',
      'Everything below is grouped under two labelled sections: "Position" (compliance fingerprint, certification journey, residual risk, posture trend) and "Operations" (continuous monitoring, assurance pulse, cross-framework mapping, governance, activity). Three low-density full-width strips are now paired into two-column rows.',
      'Fixed: the "High / critical residual risks" tile stayed gold no matter how many were open, so the worst number on the strip read as the calmest one. It now uses the same alert colour the overdue-actions, overdue-reviews and missing-justification tiles already did.'
    ]
  },
  {
    version: '1.53.0',
    date: '2026-09-05',
    entries: [
      'Redesigned: "Control Constellation" is now "Cross-framework mapping" (Risk & posture). The old radial network graph looked distinctive but hid its entire point — which controls also satisfy another framework — behind hovering individual unlabeled dots one at a time, and showed zero visible links at all for a tenant with only one framework entitled. It\'s now a plain, ranked table: every control across your entitled frameworks, sorted so the highest-leverage not-yet-implemented work (controls that satisfy the most other frameworks) surfaces at the top with no interaction required, with an "Also satisfies" column naming exactly what else each one evidences. Click a control\'s title to open the same guidance drawer every other control view already uses.',
      'The Dashboard\'s Constellation preview is similarly replaced with a short list of the highest-leverage controls still to do, rather than a tiny inert copy of the old graph.'
    ]
  },
  {
    version: '1.52.0',
    date: '2026-09-05',
    entries: [
      'New: Threat intel (Risk & posture). A filtered, tagged slice of CISA\'s Known Exploited Vulnerabilities catalog — narrowed to vendors an ordinary Microsoft 365-centric IT estate is actually likely to run, so it stays a few-second scan rather than an unreadable feed of thousands of entries. Re-sorted in your browser against this organisation\'s declared industry and a short, self-ticked technology checklist, so the entries most likely to matter surface first. Off by default until the feed endpoint is deployed and configured (see lambda/DEPLOY-THREAT-INTEL.md); nothing about a tenant\'s industry or stack is ever sent anywhere — the re-sorting happens entirely client-side.',
      'Demo mode shows a small sample of real, historical advisories (clearly labelled) rather than a live feed, so the view previews meaningfully without a network call.'
    ]
  },
  {
    version: '1.51.0',
    date: '2026-09-03',
    entries: [
      'Reliability: every Microsoft Graph call — interactive scans, SharePoint writes, and the scheduled monitor\'s own unattended runs — now retries automatically when Graph throttles it (429) or is briefly unavailable (503/504), honouring the server\'s own Retry-After header. A busy posture scan on a large tenant used to be exactly the workload most likely to get throttled, which previously surfaced as checks silently degrading to "Manual" or the whole scan failing outright.',
      'New (internal): client-side error reporting. When something genuinely goes wrong in the browser app, a short, anonymised report — the error and its context, never any tenant posture/risk/compliance data — now reaches Compliance365, visible in the owner console\'s new Errors tab. Off by default until the reporting endpoint is deployed and configured (see lambda/DEPLOY-ERROR-REPORTING.md); nothing changes for a tenant that hasn\'t enabled it.'
    ]
  },
  {
    version: '1.50.0',
    date: '2026-09-03',
    entries: [
      'New: owner-driven evidence, for tenants running the optional scheduled monitor. When the monitor emails an overdue action\'s owner (Owner email field on the action), the email now carries a personal link that lets them record progress or attach evidence directly — no Checkpoint sign-in, no Microsoft 365 permission consent. Everyone in a tenant could technically sign into the full app via Entra, but that would mean handing out the same broad, sensitive Graph scopes this whole tool works hard to keep narrow, on top of a licensing model built around one practitioner seat. A short-lived, signed link scoped to exactly one action gets the same outcome — the owner reports on their own work directly — without any of that.',
      'The link is deliberately narrow: an owner can mark their action "In progress" or "Done" with a note and/or an evidence link, and nothing else — never reopen or cancel a finding, never touch its title, owner, priority, due date or control. A submission is recorded exactly like a practitioner\'s own "Complete action" flow, with its provenance clearly marked in the audit trail.',
      'Needs no new Microsoft Graph permission and no new admin consent — it reuses the monitor\'s existing SharePoint write access. Nothing to configure: the link-signing key generates itself at deployment.'
    ]
  },
  {
    version: '1.49.0',
    date: '2026-09-03',
    entries: [
      'New: the Posture scan view now proposes closing findings whose underlying check has since started passing, right below where it proposes new ones. A risk raised from an earlier scan — say, a failed backup-restore test — that now scores pass gets a "Ready to close" card naming the check and every still-open action it will mark done; approving closes both in one step, with the usual evidence-log entry against each action. Nothing closes on its own — this only surfaces the candidates, same as every other write in Checkpoint.',
      '"Not yet" dismisses a proposal without closing anything, and won\'t re-nag on the next scan — but only for as long as the check keeps passing. If it ever regresses back to fail or review, the dismissal is cleared automatically, since a "not yet" about the current pass state shouldn\'t silently cover some different, later pass state.'
    ]
  },
  {
    version: '1.48.0',
    date: '2026-09-03',
    entries: [
      'New: an in-app guided setup for the continuous-monitoring Azure Function, replacing the Dashboard\'s old "see SETUP.md" pointer. The panel fills in what Checkpoint already knows — tenant ID, SharePoint hostname, site path, list prefix, and the resolved Graph site ID — and builds the exact Sites.Selected grant request a tenant admin runs once from Graph Explorer, with a copy button on every value. The thirteen application permissions to add are listed with a copy-all button instead of a markdown table to retype by hand.',
      'The six deployment steps are tracked as a checklist that remembers your progress in this browser, so leaving and coming back doesn\'t lose your place. The last step — verify — ticks itself the moment an automated scan is actually recorded, since that\'s the one step Checkpoint can observe directly rather than take your word for.',
      'This does not add a true one-click deploy: the Azure Portal\'s "Deploy to Azure" button has no supported way to pre-fill individual parameter values from a URL, only a much heavier marketplace-style package could do that, and Checkpoint never sees the client secret you create in step 1 regardless. What changed is real friction removed, not a shortcut around Azure\'s own deployment form.'
    ]
  },
  {
    version: '1.47.0',
    date: '2026-09-03',
    entries: [
      'New: "Next 3 actions" card on the Dashboard. Every other view leaves the same question unanswered once your action register has a dozen open items — which ones actually matter right now. This ranks your open actions by whether they clear a check that is currently failing or flagged for review, ahead of priority label or due date alone, and says so in plain language rather than a projected score.'
    ]
  },
  {
    version: '1.46.0',
    date: '2026-09-02',
    entries: [
      'New: three more automated posture checks, all mining data the app already fetches for other checks — no new Graph scope, no licence gate. A.5.3 (segregation of duties) flags an Entra ID Privileged Role Administrator who also holds another directory role — the one conflict that is a risk regardless of how the rest of a tenant\'s roles are organised. A.5.23 (cloud service governance) reads whether a Conditional Access policy applies Defender for Cloud Apps session control.',
      'A.5.35 (independent review), A.5.27 (learning from incidents) and A.5.28 (evidence collection) are now scored for real from Checkpoint\'s own Audits and Incidents registers, joining backup/BCP/supplier/policy as checks that work on every tenant with no licence gate at all. A completed internal audit within cadence, and a closed incident with a recorded root cause and lessons learned, are exactly the evidence these controls ask for.',
      'The ten AWS posture checks (the optional collector a client deploys into their own AWS account) are now mapped to the ISO 27001 controls they demonstrate, so a tenant running it sees those checks count toward Statement of Applicability coverage instead of sitting unmapped.',
      'Risk treatment renamed to ISO 27005\'s four Ts — Treat, Tolerate, Transfer, Terminate — replacing Mitigate/Accept/Transfer/Avoid, each option with a short worked example (Transfer\'s covers handing risk to a third party). Existing risk records saved under the old names still display correctly; every new save uses the new terms.',
      'The Actions register\'s priority-breakdown chart is colour-coded by criticality, including the bar itself for a priority that is entirely still Open, not just its label.',
      'The Actions register table is trimmed to fit a normal screen without horizontal scrolling — each row keeps only the Complete action inline; Edit and Delete moved into the drawer, alongside everything else a row\'s buttons used to duplicate.'
    ]
  },
  {
    version: '1.45.0',
    date: '2026-08-30',
    entries: [
      'New: "Departed accounts fully offboarded" — the first automated signal for the joiner-mover-leaver controls (A.5.11, A.5.18, A.6.5), which were entirely self-reported before. Checkpoint has no HR feed and cannot know who left, but it can see the end state of an offboarding, and the two halves of that state say very different things.',
      'A disabled account still holding a privileged directory role fails. There is no legitimate reason to leave a departed administrator\'s role assignment in place — re-enabling the account restores that privilege instantly, and the assignment itself is what an auditor tests.',
      'A disabled account still holding a paid licence is flagged for review, never failed. Plenty of organisations deliberately keep a leaver licensed for a retention period — legal hold, or handing the mailbox to a manager — and that is good practice, not a gap. Microsoft does not record when an account was disabled, so a deliberate 30-day retention and a two-year-old forgotten offboarding look identical from the outside. Reporting either as a failure would be guessing, so you get the list to confirm instead.',
      'Needs no new permission and no premium licence — it reads plain directory data under scopes every tenant already granted, so unlike the Defender and Purview checks this one works at every licence level.'
    ]
  },
  {
    version: '1.44.0',
    date: '2026-08-29',
    entries: [
      'New: privacy checks. Subject rights requests (Microsoft Priva) and retention & disposal labels (Microsoft Purview) are now scanned. Every privacy obligation in Checkpoint was previously self-reported, so ISO 27701 and Privacy Act controls could only ever be asserted — these are the first automated privacy signals the tool has had.',
      'Subject rights requests is the one check here with a statutory clock: the Privacy Act gives 30 days to respond, GDPR gives a month. Priva records a due date per request, so the check scores against your own recorded deadline rather than assuming a jurisdiction. A request past its due date fails — that is a live breach, not housekeeping — and one due within seven days shows as a review, so the warning arrives before the deadline rather than after it.',
      'Retention is scored on whether labels are published and actually dispose of anything. Labels with no end-of-retention action show as a review: retention with no disposal keeps content forever, which fails the deletion half of A.8.10 and APP 11.2 just as surely as having no labels at all fails the retention half.',
      'The alerts check now reads the Defender XDR alert queue directly where Defender XDR is present, instead of matching names against Secure Score. It falls back to the old signal where it is not, so no tenant loses coverage. Alerts are scored on ones nobody has opened rather than on volume — a busy queue that is being worked is not a compliance failure.',
      'Both privacy checks need their own licence (Priva, and Purview records management), so most tenants will see Manual rather than a failure. Manual is excluded from your score, so a capability you do not hold never counts against you.',
      'New: "Managed devices checking in with Intune". A device that has not contacted Intune in a month is not receiving policy, configuration or updates, and its last reported compliance state is stale evidence rather than current evidence. Deliberately separate from the compliance percentage, because a fleet can read 100% compliant precisely because the non-compliant devices stopped checking in. Needs no new permission — it reads a field the device scan already returns.',
      'New: "Device configuration profiles deployed", covering ISO 27001 A.8.9 configuration management — a control that had no automated signal at all before. It uses a permission Checkpoint has always asked for at sign-in but never actually spent. It can pass or stay Manual but never fails on an empty result: modern tenants increasingly configure everything through the Settings Catalog, which Graph only exposes in beta, so no profiles means "cannot see" rather than "not configured".'
    ]
  },
  {
    version: '1.43.0',
    date: '2026-08-29',
    entries: [
      'Four checks that could never be anything but "Manual" now score for real: backup restore testing, business continuity, supplier assessments, and policy publication. They read your own Checkpoint registers — the calendar, the document register and the vendor register — rather than Microsoft Graph.',
      'That means no new permissions and no premium licence. Unlike the Defender and Purview checks, these work on every tenant, and they cover four ISO 27001 controls (A.8.13, A.5.29/A.5.30, A.5.19/A.5.20/A.5.22, A.5.1) that previously had no automated signal at all — so they could only ever be asserted, never demonstrated.',
      'Backup is scored on whether restore tests actually happen on schedule, not on whether backups are switched on. An untested backup is the most common finding in that control, and "configured" has never been the same thing as "recoverable". Continuity works the same way and needs both halves: an approved, in-date plan AND a completed failover test. A beautifully maintained plan nobody has ever rehearsed still fails.',
      'Suppliers are scored by criticality. An overdue review of a critical supplier holding production data fails; an overdue review of the stationery account is a review. A check that treats those identically just teaches people to ignore it.',
      'An empty register reads as Manual, never as a failure — and Manual is excluded from your score entirely. If you keep restore-test evidence or your policy set somewhere other than Checkpoint, nothing here counts against you, and you can say so explicitly with the "Not via Microsoft?" button.'
    ]
  },
  {
    version: '1.42.0',
    date: '2026-08-29',
    entries: [
      'New posture check: "Security incidents triaged within cadence", reading the Microsoft Defender XDR incident queue directly. Until now the closest thing was an alerts check inferred from Secure Score — a score about a product, not a record of what actually happened. This reads real incidents with real timestamps.',
      'It scores the age of unresolved high-severity incidents, never the incident count. A tenant with plenty of incidents is not less compliant than one with none — often the reverse, since it means detection is working and people are looking. What an auditor asks is whether the serious ones get worked within a timeframe you have committed to, so that is what is measured. An unassigned high-severity incident is flagged for review even inside the window, because nobody owning it is how it becomes overdue.',
      'The triage window is a setting (default 5 days) — set it to whatever your own incident response plan commits to rather than treating the default as a standard.',
      'Because it reads real records, this is the first check able to support "Demonstrated" assurance on ISO 27001 A.5.25 and A.5.26 rather than capping them at a practitioner\'s assertion. Tenants without a Defender XDR plan see it as Manual and lose nothing — an unmeasured check is excluded from the posture score entirely — and anyone handling incidents in another product can say so with the "Not via Microsoft?" button added last release.'
    ]
  },
  {
    version: '1.41.0',
    date: '2026-08-29',
    entries: [
      'New: record how a check is covered when it is not covered by Microsoft. Checkpoint scores the Microsoft stack, so a tenant running CrowdStrike instead of Defender, or OneTrust instead of Priva, used to fail those checks forever — the score punished a control they actually held, and the same risk was re-proposed on every scan until people learned to ignore the proposals. Every check on the Posture scan now has a "Not via Microsoft?" button.',
      'Mark a check as covered by another tool and it scores as a pass, named after the tool on the scan view so it never reads as something Checkpoint verified itself. Mark it not applicable and it drops out of the score entirely rather than counting against you. Either way the proposed risk stops coming back.',
      'Both require a justification and a review date, and the override expires on that date by itself — the real scan result comes back and the check starts failing again until someone confirms the alternative control is still in place. An override with no expiry is a permanent blind spot that nobody revisits, and an auditor will find it before you do.',
      'A check covered this way can never reach "Demonstrated" assurance on the controls it maps to. It is dropped from the observation set entirely — not counted as a passing observation, and not counted as an exception either, so a CrowdStrike tenant is not marked down for Defender signal they deliberately do not use. The control falls back to Evidenced or Asserted, depending on the evidence attached.'
    ]
  },
  {
    version: '1.40.0',
    date: '2026-07-27',
    entries: [
      'New: Incident register (ISO 27001 A.5.24–A.5.28). Log anything from a phishing click to a laptop left on a train — the incidents Microsoft Defender never sees. A Defender-detected incident can be logged here too, so this is the single record shown to an auditor. Track containment, root cause, lessons learned, and link straight to actions raised from it.',
      'Incidents involving personal information start a privacy-breach assessment, tracked against a default 30-day clock in line with the Privacy Act 1988 Notifiable Data Breaches scheme — check your own jurisdiction\'s actual deadline; this is a sane default, not legal advice. Recording an assessment note (even "assessed, no notification required") completes the assessment; it does not require notifying anyone.',
      'The Dashboard\'s Governance card and the Incidents nav badge both surface overdue assessments, and the register exports as its own CSV alongside the other registers.'
    ]
  },
  {
    version: '1.39.0',
    date: '2026-07-25',
    entries: [
      'The whole policy library rewritten. Every document now opens with "What this means for you" and "In practice" — plain language, addressed to the person who has to follow it — and closes with who is responsible, how to get an exception, what happens if it is not followed, and related documents. Average length went from about 230 words to about 800, and it is still a five-minute read, because the ordering means a reader who stops a third of the way down has already read the part that changes their behaviour.',
      'Every rule now carries its reason. A rule without one reads as arbitrary, gets followed literally, and gets abandoned the moment it is inconvenient. The reason renders beneath the rule in italics, so the rule still reads as the rule.',
      'Second person is confined to the two reader-facing sections; every policy statement stays declarative, because an auditor tests those as assertions. Two registers by design, kept visibly apart.',
      'New: Edit content. A generated policy is a rendering of structured content, so you now edit the content — opener, examples, each rule and its reason, roles, exceptions — and the document is re-rendered from it. Edits survive approval, a version bump, a re-brand, and any future improvement to the shipped template. Revert returns a document to the standard wording.',
      'Fixed: approving a policy used to re-render it from the original template, silently destroying any edit made to the draft since it was generated. Every render path now goes through the same content resolver, so that cannot happen.',
      'Word export added for anyone who insists, and labelled honestly: it is one-way, the exported file carries an "uncontrolled copy" banner, and changes made in Word will not survive regeneration.'
    ]
  },
  {
    version: '1.38.0',
    date: '2026-07-25',
    entries: [
      'New: Training. Three written courses — Security Awareness, Privacy & Personal Information, and Using AI Safely and Responsibly — each about fifteen minutes with a five-question comprehension check, filtered to the frameworks this tenant is licensed for. Completion is recorded per person against the course version, with the score and attempt count, and exports as one artefact for A.6.3.',
      'Completion means passing the check, not opening the page — clause 7.2/7.3 asks for competence to be demonstrated. Retries are unlimited and wrong answers explain themselves; the point is that it lands, not that anyone fails.',
      'The "Security awareness training completion" posture check is now real. It was previously unscored with no signal behind it at all; it now reads the training register at scan time. With no records it still reports as manual rather than failing, so a client running awareness training in a separate LMS is never scored down for it — and any overdue assignment caps the check at fail however high the completion percentage.',
      '"Catch up new starters" assigns every licensed course to anyone in the directory who has never held it. It is a gap sweep rather than a new-accounts query, so it is safe to run repeatedly and it also finds the person who has been here two years and was never assigned anything.',
      'Phishing simulation is deliberately not duplicated — Microsoft Defender\'s Attack Simulation Training does that job, and the A.6.3 guidance still points there. These courses cover the knowledge half, which simulation does not.'
    ]
  },
  {
    version: '1.37.0',
    date: '2026-07-25',
    entries: [
      'Documents is now a document control register (ISO 27001 clause 7.5.2/7.5.3). Every controlled document carries an owner, a version, an approval — who approved it, on what date — a classification and a next-review date, with due and overdue reviews flagged the same way the SoA flags a control that needs re-verifying. These are real SharePoint columns on the library, so the same register is visible, sortable and shareable in SharePoint without Checkpoint in the loop, and they are added to existing tenants\' libraries automatically on next load.',
      'Generating a policy now registers it as it saves — owner and review date from the generator, frameworks from the template, v0.1 Draft — and approving it is a named act by a named person on a dated version rather than a checkbox. The printed document carries the same document control block, so the file and the register can no longer disagree, and an approved policy\'s review date becomes a real dated entry on the Compliance calendar.',
      'New: Policy attestation (A.5.1, A.6.3, SOC 2 CC1.4/CC2.2). Assign an approved policy to everyone, or to an Entra group, and Checkpoint creates one record per person against that exact version — optionally emailing each of them a link. Employees see only their own outstanding policies and confirm they have read each one; their name, sign-in address and date are recorded. Campaign progress, a chase list, reminder emails and a per-person CSV export come with it. Guests, external and disabled accounts are excluded from every audience, since counting people who cannot respond would hold a campaign below 100% forever.',
      'The scheduled monitor (optional, §9) now sweeps governance as well as posture: policy reviews that are overdue, falling due within 30 days, or have no review date set at all, plus attestation campaigns still incomplete three weeks after launch. Findings land in the same alerts list the Dashboard already shows, deduplicated so a policy overdue for three weeks raises one alert rather than twenty-one, with optional email notification.',
      'The Dashboard\'s governance card gained two lines that were previously invisible until someone went looking: policy reviews overdue, and outstanding policy acknowledgements.'
    ]
  },
  {
    version: '1.36.0',
    date: '2026-07-19',
    entries: [
      'Client branding, end to end: Frameworks & Settings → Client branding now sets a display name (so every artifact reads "Acme Group Pty Ltd", not the raw tenant name), a logo, a report accent colour, the classification marking, and a printed footer line — applied across the console top bar, Boardroom Mode, report covers, and the running header of every printed report page. Charts keep their print-validated palette regardless of brand colour, so a light brand tone can never make one unreadable.',
      'Framework registries re-verified line-by-line against the published standards: ISO 27701 retitled to the 2019 numbering (and an invented control removed), ISO 42001 now matches Annex A\'s 38 controls exactly (including the previously missing event-log control), SOC 2 carries the complete 18-criteria Privacy series (61 total), Essential Eight wording aligned to the November 2023 model, and every cross-framework mapping — 354 of them — mechanically verified with zero broken links.',
      'Reports got deeper: the Executive Summary opens with a written narrative built from the same numbers the charts plot; Management Review recommendations are derived from this tenant\'s live registers instead of canned text; the Audit Readiness Report adds a per-check posture scan appendix; and the Risk Register Snapshot adds movement-since-last-snapshot analysis.',
      'The auditor pack now contains what auditors actually ask for: a consolidated exclusion-justification summary, a risk register extract, the latest scan\'s per-check results, and a policy inventory — plus the client\'s own branding and classification marking.',
      'Report plumbing fixes: column headers repeat when long tables cross printed pages, the misleading per-page number (which printed the same value on every page) is replaced with the document\'s title and version, version numbers no longer burn when a popup is blocked, and framework-agnostic reports no longer carry a framework tag on the cover.'
    ]
  },
  {
    version: '1.35.0',
    date: '2026-07-16',
    entries: [
      'New framework module: IS18 (QGEA) — the Queensland Government Information security policy (IS18:2018), built as what the policy actually is: an ISO 27001-aligned ISMS plus Essential Eight uplift, plus the Queensland-specific obligations neither of those carries on its own. 32 controls across governance/ISMS, risk, QGISCF information classification, the eight E8 strategies with annual maturity reporting, incident reporting to the Cyber Security Unit (including the Information Privacy Act\'s mandatory data-breach notification scheme), supplier/shared-service security, and the accountable officer\'s 30 September annual return. Every control ships with implementation guidance and evidence expectations, cross-mapped to ISO 27001 and Essential Eight so shared work is done once.',
      'IS18 gets the same scan-to-SoA suggestions Essential Eight has — 19 posture checks (MFA, application control, patching, macros, admin privileges, backups, sensitivity labels, DLP, external sharing, encryption, logging/alerting, access reviews, supplier and training signals) map to IS18 controls, each suggestion confirmed or dismissed by a practitioner before anything is written.',
      'An IS18 activation is issued as a bundle: the issuance CLI automatically includes ISO 27001 and Essential Eight in the signed file, so an agency opens a working register on day one rather than a wall of cross-references into unlicensed modules.',
      'Owner console: client sync now works for tenants whose Checkpoint lists live on a non-root SharePoint site — record the site path (e.g. /sites/compliance) on the client\'s roster row via Edit; blank still means the tenant root site.'
    ]
  },
  {
    version: '1.34.2',
    date: '2026-07-15',
    entries: [
      'The owner console\'s "could not save to the tenant\'s Settings list" failure (code: invalidRequest) traced to a real gap in its self-heal: it only widened the SettingKey/SettingValue columns if they existed but were too narrow, never if they were missing from that list entirely — which a Settings list provisioned by an older app version, or set up by hand, can genuinely have. It now creates either column outright if missing, matching the client app\'s own schema, before retrying the save once.'
    ]
  },
  {
    version: '1.34.1',
    date: '2026-07-15',
    entries: [
      'The "could not save to the tenant\'s Settings list" persistence banner now shows Microsoft\'s actual error code and request-id instead of just the generic top-level message (a bare "Invalid request" wasn\'t enough to diagnose on its own). Also fixed a related rough edge: a malformed response with a non-JSON error body used to surface as a confusing "Unexpected token" parse error instead of the real HTTP status.'
    ]
  },
  {
    version: '1.34.0',
    date: '2026-07-15',
    entries: [
      'Every Implemented control now has a re-verification cadence, not just an evidence link — the Statement of Applicability already flagged a stale "Verified" date, but the 90-day threshold was hardcoded and invisible outside that one column. It\'s now a configurable setting (Frameworks & Settings — "Control re-verification cadence"), a Dashboard KPI ("Controls overdue for review"), and a new Audit Readiness Report section listing exactly which controls need re-attention before an auditor asks.',
      'Automated posture checks now keep their own evidence current: a control whose evidence was auto-captured from a scan re-verifies itself on every subsequent scan that check still passes/reviews/fails on, instead of going stale 90 days after the first capture despite the underlying signal being re-confirmed on every run since. A check that comes back "Manual" (no real signal this run) no longer gets treated as if it verified anything. Net effect: the review-due list now surfaces almost entirely the genuinely manual controls — automated ones take care of themselves.'
    ]
  },
  {
    version: '1.33.0',
    date: '2026-07-15',
    entries: [
      'External sharing (ISO 27001 A.5.14/A.8.3) is now an automated posture check — it reads your tenant-wide SharePoint/OneDrive sharing setting directly and fails if links work for anyone without signing in. This was the last "Apps & Data" check that had no Graph signal at all. Requires a new Entra app permission (`SharePointTenantSettings.Read.All`) and the signed-in scan account to hold the SharePoint Administrator (or Global Administrator) role specifically — narrower than the Security Reader level every other check tolerates, so it\'s expected to show Manual for a lower-privileged scan account.'
    ]
  },
  {
    version: '1.32.0',
    date: '2026-07-15',
    entries: [
      'The posture scan grew four checks: classification/labelling now reads your published Microsoft Purview sensitivity labels directly, and a new check confirms Entra Access Reviews are configured for periodic access-rights review (ISO 27001 A.5.18/A.8.2). DLP policy coverage and content encryption also moved from always-manual to a best-effort read against Microsoft Secure Score — lower-confidence than the exact-match checks elsewhere (there\'s no direct Graph API for DLP policy configuration today), so treat a Pass there as a hint to verify in Purview, not a substitute for checking yourself. 25 checks now run in total, up from 22 — Setup requires two new Entra app permissions (`SensitivityLabels.Read.All`, `AccessReview.Read.All`) added to the app registration; see SETUP.md.'
    ]
  },
  {
    version: '1.31.0',
    date: '2026-07-15',
    entries: [
      'The client drawer\'s onboarding checklist gained a fifth stage: "Roles configured". Unlike the other stages (which the console works out for itself from a sync), this one can\'t be — the Practitioner/Viewer SharePoint groups it\'s tracking live inside the client\'s own tenant, which this console has no permission to read. "Mark roles configured" next to Send welcome pack records a plain, undoable confirmation once you\'ve actually checked, so onboarding a new client no longer has a step that\'s easy to forget just because nothing can verify it happened.'
    ]
  },
  {
    version: '1.30.0',
    date: '2026-07-14',
    entries: [
      'The owner console\'s Client costs view gained payment tracking: mark an entitlement "Invoiced" with a due date, and "Overdue" is worked out automatically from that date rather than being a separate status you have to remember to update — mark it "Paid" yourself once you see it land (there\'s no accounting-tool integration; this is a deliberate "mark it when you see it" workflow, same as everything else the owner console tracks by hand). A new "Overdue payments" total sits alongside the annual-cost KPI, and an overdue payment now turns a client red on the Client health strip.'
    ]
  },
  {
    version: '1.29.0',
    date: '2026-07-14',
    entries: [
      'The owner console gained a Client costs view: every client on the roster with the frameworks they\'re subscribed to, the annual cost that works out to, and the licensing scope on file for them (headcount, locations, and free-text scope notes for anything else relevant to what they\'re licensed for) — sorted by annual cost, highest first, with a total across all clients.',
      'Licensing scope (headcount, locations, scope notes) is now captured on every client — editable from "Edit client" in the roster or the client drawer — and shown in the drawer alongside the licence and health details already there.'
    ]
  },
  {
    version: '1.28.0',
    date: '2026-07-14',
    entries: [
      'You can now raise a finding straight from an internal audit — one "Raise finding" button creates the non-conformity or observation in the Actions register, sourced "Internal audit" and linked back to the audit, instead of the old two-step of creating it separately and typing in its ID. Nonconformities raised this way flow straight into the corrective-action loop.',
      'New Risk Treatment Plan report (ISO 27001 6.1.3): every risk mapped to its treatment decision, the controls and actions treating it, its residual score, and documented risk-owner acceptance — with a dedicated call-out of any Medium-or-above residual risk still lacking acceptance. It\'s the artifact an auditor cross-checks against the Statement of Applicability, and everything it needs became capturable once risk/action links, treatment decisions and acceptance sign-off were in place.'
    ]
  },
  {
    version: '1.27.0',
    date: '2026-07-14',
    entries: [
      'Corrective actions for nonconformities now follow the full ISO 27001 Clause 10.2 loop, not just a due date. A nonconformity in the Actions register carries a "Corrective action" record — the immediate correction, the root cause, and (once the corrective action is completed) a verified effectiveness review. Each nonconformity row shows the single next step it owes ("record the correction", "determine the root cause", "review effectiveness"…) until the loop is closed out.',
      'The Audit Readiness Report and Management Review Pack now include a nonconformities & corrective-actions section — each one with its root cause and where its CAPA stands — so an auditor sees the corrective-action loop, not just that a nonconformity was logged.',
      'The management review now captures its inputs structured against the seven Clause 9.3.2 sub-clauses (a–g) — prior-review actions, changes in issues, interested-party changes and feedback, security performance, risk-treatment status, and improvement opportunities — instead of one free-text box. The measurable ones (performance, risk status, prior actions) are pre-filled from live data; the qualitative ones are prompted for rather than invented. The Management Review Pack renders each input against its clause, and reviews recorded before this change still display correctly.'
    ]
  },
  {
    version: '1.26.0',
    date: '2026-07-14',
    entries: [
      'Risks and actions are now fully editable and closable by hand, not just create-then-auto-transition. Every risk has an Edit / Add treatment action / Accept residual / Close (or Reopen) / Delete drawer, and every action has Edit and Delete alongside Complete — so you can reassign an owner, fix a due date, re-score a risk, change a treatment decision or close something off at any time, with each change written to the audit log and versioned in SharePoint.',
      'Manually-added actions can now be linked to the risk they treat (a new field on the Add-action form, and editable afterwards). This was the missing piece that kept a hand-raised action from updating its risk: a linked action now recalculates that risk\'s residual score and moves it toward closure exactly like a scan-generated one.',
      'Residual-risk acceptance sign-off (ISO 27001 6.1.3 / 8.3): record who formally accepted a residual risk, when, and on what basis — the artifact an auditor asks for on any Medium-or-above risk left after treatment. The risk drawer now flags any Medium+ residual risk that has no acceptance on record yet.',
      'The Add-risk form now captures the treatment decision (Mitigate / Accept / Transfer / Avoid) explicitly, rather than defaulting silently to Mitigate.',
      'Under the hood: a tenant provisioned by an older version automatically gains any newly-added list columns on next load (the same self-healing approach as the recent Settings-column fix), so none of the above needs a re-provisioning step.'
    ]
  },
  {
    version: '1.25.1',
    date: '2026-07-13',
    entries: [
      'Fixed a persistence failure on tenants whose "Checkpoint Settings" list was provisioned by an older version of the app: its SettingValue column was still SharePoint\'s default single-line text (255-character cap), too small for a signed activation file with several modules\' keys embedded — most visibly a partner-type file granting every module. The app now detects this and widens the column automatically, then retries, the first time it happens; no manual SharePoint edit needed.'
    ]
  },
  {
    version: '1.25.0',
    date: '2026-07-13',
    entries: [
      'The owner console gained a "New client" flow: one form for post-purchase setup (client/contact details, a priced module checklist with a running total, term and client/trial type) that generates the exact issuance command to run — this app never holds the signing key, in this console or anywhere else — with an optional automatic-signing fast path for tenants that have set one up. Recording writes the client roster row and entitlement in one step, and "prepare renewal" now opens this same form, pre-filled, instead of a separate dialog.',
      '"Send welcome pack" composes an editable onboarding email — a report-styled quick-start guide attached, sent from the practitioner\'s own mailbox — and starts a four-stage progress checklist per client (pack sent, activated, first scan, synced) visible in their drawer; every stage past the first is derived from what a later sync actually finds, never hand-set.',
      'The onboarding wizard has a new, entirely optional last step: "Who can use Checkpoint?", explaining the Practitioner/Viewer roles and linking straight to this tenant\'s own SharePoint permissions page where both are set up — no new permission requested to build that link.'
    ]
  },
  {
    version: '1.24.0',
    date: '2026-07-13',
    entries: [
      'The owner console at /owner/ gained four insight views built entirely from the client roster and licensing data already recorded there: a Revenue board (active annualised revenue, revenue by module, committed-next-12-months vs. expiring-unrenewed, trial pipeline value), a Renewals runway (a 12-month expiry timeline with 90/60/30-day colour bands, a per-renewal status you set, an "expiring in 30 days" cash-flow figure, and a "prepare renewal" action that pre-fills the issuance command with the client\'s existing terms), a Module adoption matrix (licensed-and-active vs. licensed-but-dormant vs. not-licensed per client and module, plus a "next best module" upsell hint computed from that client\'s own last-scan cross-framework readiness), and a Client health strip (a worst-first R/A/G summary per client feeding a one-line "N clients red, N renewals due worth $X" card at the top of the console).',
      'Every figure on these views states its source and an "as at" time next to it, and a client that has never synced shows plainly as "never synced" rather than a fabricated health colour or score.',
      'A new owner-only Prices tab records each module\'s annual list price (used to compute the revenue and pipeline figures above) — this pricing data lives only in our own tenant and is never sent to or visible from a client tenant.'
    ]
  },
  {
    version: '1.23.0',
    date: '2026-07-13',
    entries: [
      'The Partner Console has moved out of this app entirely, into its own internal-only console at /owner/ — this bundle now ships zero owner/partner-console code, strings, or SharePoint list definitions. Nothing in the client experience changes: no nav item, no feature to lose, since it was never client-facing to begin with.',
      'The new owner console reuses the same sign-in, activation persistence and Licence panel design as this app (same dual-store, same reconciliation, same loud-failure behaviour).',
      'The Partner Console\'s old SharePoint lists ("Checkpoint Partner PartnerClients"/"PartnerEntitlements") are unaffected — the owner console reads and writes the exact same lists, so nothing needs migrating on the SharePoint side. A one-time local browser-storage migration (a "checkpoint-portfolio-v1" relic from long before the Partner Console existed) now runs from the owner console instead of here.'
    ]
  },
  {
    version: '1.22.0',
    date: '2026-07-13',
    entries: [
      'Activation persistence fixed: a verified licence file is now saved to this browser\'s local storage immediately on verification, in addition to the tenant\'s own Settings list — previously a failed (and silently swallowed) write to SharePoint could leave a "successfully applied" activation completely unsaved, only to vanish on the next reload. Both copies are now re-verified (signature, tenant, expiry) on every load and reconciled automatically, the newer one always winning.',
      'New Licence panel (Frameworks & Settings) shows exactly what\'s currently held — type, modules, issued date, expiry, the tenant it\'s bound to, verification status, and precisely WHERE it\'s stored (this browser / the tenant\'s Settings list / both) — plus a "remove licence from this browser" action.',
      'A failed save to either store now shows a specific, named warning and a standing banner in the Licence panel with a Retry button — never a generic "sync issue" toast that fades before anyone notices, and never a false "verified and applied" success message.',
      'Fixed a bootstrap edge case where a returning tenant whose cached activation couldn\'t be read (at the same moment a list needed recreating) could get stuck on the "not activated" screen even after pasting a genuinely valid file — the paste now sticks immediately.',
      'A transient failure to read this tenant\'s own identity from Microsoft Graph is no longer reported as "issued for a different tenant" — it now says so explicitly and suggests trying again, rather than pointing at the activation file itself.',
      'Every activation apply/renew/removal is now written to the audit log, including when a locally-verified copy has to be restored into a tenant\'s Settings list because the tenant\'s own copy was missing or stale.'
    ]
  },
  {
    version: '1.21.0',
    date: '2026-07-12',
    entries: [
      'New Financial risk analysis: every open risk\'s existing likelihood/impact score is now automatically run through a 10,000-trial Monte Carlo simulation — no separate financial data entry — producing a simulated annual loss distribution, a loss exceedance curve, and P90/P99 "1-in-10-year"/"1-in-100-year" figures. Runs fresh on every visit; nothing to configure or trigger by hand.',
      'The same risks are re-ranked by simulated financial exposure (P90 annual loss) alongside the register\'s usual ordinal ranking — the two don\'t always agree, and seeing where they diverge is often the more useful signal.',
      'The Risk register report now includes this as an additional section and figure, generated from the same engine as the in-app view.',
      'The loss-magnitude and event-frequency ranges behind the simulation are shown in full next to every result — illustrative planning assumptions, not measured data, and said so explicitly throughout.'
    ]
  },
  {
    version: '1.20.0',
    date: '2026-07-12',
    entries: [
      'Light "paper" theme, properly finished: a Settings toggle (Frameworks & Settings → Light theme) and the command palette both switch it, and the choice now persists to this tenant\'s Settings the same way every other preference does — demo mode already only ever saved that to this browser, so there\'s no separate code path needed.',
      'Every chart on the Dashboard (Compliance Fingerprint, Certification Journey, Assurance Pulse, Risk Landscape, the posture-score sparkline) now reads its colours from CSS custom properties instead of baked-in hex, so they re-theme instantly when the theme flips — no re-render needed. Audited and fixed every other hardcoded colour we could find in the live app\'s own markup along the way (the brand mark, the posture gauge, the light/dark toggle switch itself).',
      'Fixed a real contrast bug in the residual risk heatmap: its cell text used one fixed colour per severity, which measured as low as 1.96:1 for some risk-count/theme combinations — well under the WCAG AA minimum. Text colour is now computed from the cell\'s actual rendered colour, correct at every alpha level in both themes.',
      'Verified every status colour (pass/warn/fail, plus a new dedicated "critical" tone distinct from "high") against both theme backgrounds and retuned the ones that failed 4.5:1 on paper — same hue family, just legible. Reports keep their own fixed print palette regardless of which theme the app is in, as before.'
    ]
  },
  {
    version: '1.19.0',
    date: '2026-07-12',
    entries: [
      'Boardroom Mode, rebuilt: "Present" on the Board view (or the command palette) now opens a full-screen, auto-cycling six-slide deck for live QBRs — client fingerprint, posture trend, certification journey, top risks, action throughput and upcoming milestones — built from the exact same chart functions as the Dashboard and reports.',
      'Real fullscreen where the browser allows it, with an identical-looking maximised overlay as the fallback. 12-second auto-advance with a thin gold progress line; arrow keys, click, or the dot rail to navigate; Esc (or the exit button) to leave. Numbers count up fresh on every slide, and the cursor fades out after a couple of seconds of stillness — which also pauses the deck, since that\'s when a hand actually reaches for the mouse.',
      'Reduced-motion turns all of that off in favour of static slides and manual navigation only — no auto-advance, no count-ups.'
    ]
  },
  {
    version: '1.18.0',
    date: '2026-07-12',
    entries: [
      'New Assurance Pulse on the Dashboard: a 26-week activity strip — scans, evidence captured, attestations, reviews and audits — with a 4-step gold intensity ramp. Click any week to filter the Activity feed to it; the same chart now appears in the Management Review Pack.',
      'New Risk Landscape: an alternative view of the risk register — every open risk as a bubble on a likelihood × impact field, sized by residual score and coloured by band, with a thin gold trail showing how it\'s moved since roughly last quarter. Toggle between it and the classic 5×5 grid (the grid stays the default — auditors expect it). Click a bubble to open the same risk drawer as everywhere else.',
      'Both handle the edges honestly: 0 activity or 0 risks render a clean empty state, and a risk register over 50 open risks keeps the most severe ones as individual bubbles and rolls the rest into a single "+N" badge rather than drawing an unreadable pile.'
    ]
  },
  {
    version: '1.17.0',
    date: '2026-07-12',
    entries: [
      'New Compliance Fingerprint on the Dashboard: a radial gauge with one ring per control theme, arc length showing implementation %, an inner evidence-coverage ring, and a count-up centre readiness number. Switch frameworks with the tabs above it. The same visual now appears on report covers, and as a compact 60px glyph next to each client in the Partner Console.',
      'New Certification Journey, replacing the old static roadmap bar: a horizontal timeline built from your own real dates — engagement start, gap analysis, today\'s evidence coverage, next internal/external audit — plus a projected audit-ready date computed from your last 8 weeks of remediation velocity. If there isn\'t enough history yet, it says so honestly instead of guessing a date.',
      'The audit-ready projection is now recomputed and saved with every posture scan, so the Management Review Pack can chart whether it\'s trending closer or drifting out over time (new "Audit-ready projection drift" figure).',
      'Both new visuals share one tooltip on hover or keyboard focus, and follow your reduced-motion setting.'
    ]
  },
  {
    version: '1.16.0',
    date: '2026-07-12',
    entries: [
      'New Control Constellation: an interactive map of every applicable control across your entitled frameworks, arranged one arc per framework and grouped by theme, with the registry\'s own cross-framework mappings drawn as curved lines between them.',
      'Hover any control to see its whole mapped cluster light up across frameworks; click to pin it and open full detail (status, owner, evidence) in the same drawer used everywhere else. Filter by framework, or toggle "Size by evidence" to see at a glance which controls still need proof attached.',
      'A small live preview now sits on the Dashboard, linking straight through to the full view.'
    ]
  },
  {
    version: '1.15.0',
    date: '2026-07-12',
    entries: [
      'The topbar search is now a command palette (Ctrl/Cmd-K, or click the search box) — fuzzy-search risks, actions, controls, audits, reviews, calendar items and documents, or run a command: run a scan, generate any report, add a risk/action/audit/review/calendar item, jump to any view, export a register as CSV.',
      'Keyboard-first: arrow keys navigate, Enter runs the highlighted result, Esc closes, and matched characters are highlighted as you type. Recently-used commands appear first (remembered for this browser session only).',
      'New "Toggle light theme" and "Boardroom mode" commands — boardroom mode hides the sidebar/topbar and enlarges the Board view for presenting on a screen.'
    ]
  },
  {
    version: '1.14.0',
    date: '2026-07-12',
    entries: [
      'Design-system polish pass — same ink/charcoal/gold visual identity, tightened throughout: a canonical easing curve, a three-layer elevation scale, and a strict 11/13/15/20/26/34px type scale everywhere (with two documented exceptions: chip/label micro-type, and the posture-scan gauge/Board-view hero numbers).',
      'Every interactive element (buttons, nav items, filter pills, toggles, table rows, links, selects) now has a distinct hover, keyboard-focus, pressed and disabled state.',
      'KPI numbers count up on view entry, table rows reveal with a subtle stagger, and async lists (Documents, Partner Console sync, posture-scan checks) show a shimmer placeholder instead of plain "Loading…" text — all of it disabled for anyone with reduced-motion turned on.',
      'Empty tables (risks, actions, documents, audits, reviews, calendar, vendors, Partner Console) now show a small illustration, one sentence, and a button straight to the relevant "add" action instead of a bare line of text.',
      'Themed scrollbars, a consistent inline-icon set replacing the old text glyphs (flags, checkmarks, external-link arrows, trend arrows, close buttons), more breathing room in cards and section spacing, and a favicon that turns its gold dot red while this tenant has an open Critical residual risk.'
    ]
  },
  {
    version: '1.13.0',
    date: '2026-07-10',
    entries: [
      'New Compliance Copilot: a chat drawer grounded in your own scan results, SoA readiness, risks, actions, calendar and recent audits, with six starter questions. Chat history stays in the browser\'s memory only.',
      'New "Explain this" button on every posture check row — a plain-language explanation and remediation steps for that specific finding, cached per scan.',
      '"AI insight" on scan-proposed findings and a new "AI draft" button in the Risk register\'s Add-risk form draft a risk statement, likelihood/impact reasoning and treatment actions into the form for you to review and save — nothing is ever auto-saved.',
      '"Tailor with AI" in the template library drafts a client-context-tailored purpose/scope/policy text, which flows into the same DRAFT-watermarked document flow as any other generated policy.',
      'New Questionnaire assistant: paste questionnaire questions and get draft answers grounded in your SoA and latest scan, each with a confidence level and what to verify — exportable as its own AI-assisted report.',
      'New Mock auditor: generates 10 interview questions targeting your current gaps (unevidenced controls, failing checks, overdue actions) with honest model answers, including where the real answer is "we have a gap".',
      'Every AI-drafted risk/action/document that gets saved now records aiAssisted: true and who reviewed it. The AI assistant feature itself is registered in your AI Systems register, with a pre-drafted impact assessment, the first time it\'s enabled.'
    ]
  },
  {
    version: '1.12.0',
    date: '2026-07-10',
    entries: [
      'New AI assistant (purchasable add-on): a drafting aid — policy language, evidence descriptions, risk treatment notes, report commentary — grounded in your own registers. Runs against your own Azure OpenAI resource in your own tenant via Entra ID auth only; no API key ever touches the browser.',
      'Every response is labelled "AI-assisted draft — review before use", cites which register data it used, and is generated by a strictly text-in/text-out model with no Graph access and no tool/function calling.',
      'Only the register data you explicitly tick to include is ever sent, capped and truncated to a size budget with truncation always noted; every call is rate-limited to one at a time and audit-logged (who, feature, model deployment, when — never the prompt or response text).',
      'An optional "Enable AI" step in the onboarding wizard, and an "AI assistant not configured yet" card (never a broken button) until an endpoint, deployment and the entitlement are all in place — see AI-SETUP.md for provisioning the Azure OpenAI resource and the RBAC role assignment it needs.'
    ]
  },
  {
    version: '1.11.0',
    date: '2026-07-10',
    entries: [
      'New Partner Console: a client roster (status, licensed modules, colour-coded 30/60/90-day renewal flags, last-sync health), a licensed-vs-active module matrix, a renewals-next-90-days panel, and a per-client health drawer (last scan, posture score, readiness per framework, drift alerts) — all stored as SharePoint lists in our own tenant, gated on a \'partner\'-type activation.',
      'Syncing a client signs the practitioner into that client\'s own tenant separately (an isolated MSAL instance, never the shared session) and reads their live Checkpoint summary read-only — nothing is written back to their tenant.',
      'The old browser-local Portfolio view is folded into the Partner Console; any existing Portfolio client list is migrated in automatically on first load, then the app stops using localStorage for it.',
      'tools/issue-entitlement.mjs: an optional --record flag signs the practitioner in via device-code auth and appends the issuance to the Partner Console\'s register automatically; falls back to printing the row as JSON for manual entry if that fails.'
    ]
  },
  {
    version: '1.10.0',
    date: '2026-07-10',
    entries: [
      'Trial tenants now see a "Trial — N days remaining" banner while a sales-trial activation is active, then the same standard read-only behaviour as any other tenant once it lapses.'
    ]
  },
  {
    version: '1.9.1',
    date: '2026-07-10',
    entries: [
      'Fixed: the sidebar navigation was unusable on mobile — it now opens as a proper slide-in drawer (hamburger button, backdrop, Escape/tap-outside to close) below 860px wide, instead of collapsing into a broken, nearly full-screen-tall strip.',
      'Every register table now scrolls within its own card on a narrow screen rather than widening the whole page, and "+ Add" forms drop to a single column on mobile.'
    ]
  },
  {
    version: '1.9.0',
    date: '2026-07-10',
    entries: [
      'ACCEPTANCE.md: a scripted, click-by-click pre-pilot test plan covering onboarding through recertification, plus negative tests for a wrong-tenant or expired activation, the Viewer role, and under-licensed tenant coverage messaging.',
      'A hidden self-test diagnostics view (?selftest=1, demo mode only) regression-checks registry integrity, scoring math, entitlement verification and the report charts between releases — now wired into CI too.'
    ]
  },
  {
    version: '1.8.0',
    date: '2026-07-10',
    entries: [
      'Every report now opens with a visual dashboard page: a readiness donut, posture score trend, control status by theme/category, a residual-risk heatmap, an evidence-coverage gauge and a KPI strip — pure inline SVG, no charting library.',
      'The Audit Readiness Report shows all six charts; the Executive Summary gets a board-ready one-page KPI/donut/trend/heatmap view; Management Review adds an action-throughput-by-month chart.',
      'Charts degrade honestly with sparse data — an "insufficient history" placeholder instead of a broken axis for a brand-new tenant with no scans or risks yet.'
    ]
  },
  {
    version: '1.7.0',
    date: '2026-07-10',
    entries: [
      'Every audit report now runs through one shared report engine: a cover page, document control table, table of contents, executive dashboard, methodology appendix and sign-off block on all five report types.',
      'Cover pages carry a configurable classification marking (defaults to "Commercial in Confidence"; set it to "OFFICIAL: Sensitive" for a defence client) and an optional client logo, set from Frameworks & Settings.',
      'Reports now print correctly as multi-page PDFs — repeating header/footer with page numbers, tables that never split mid-row, and an "Export PDF" button that names the saved file after the client, report and date.',
      'Report versions auto-increment per report type per client, and every report generation is written to the audit log.'
    ]
  },
  {
    version: '1.6.0',
    date: '2026-07-09',
    entries: [
      'Every premium framework (SOC 2, ISO 27701, ISO 42001, Essential Eight, DISP/IRAP, NIST CSF) now ships as an encrypted content pack rather than in the app bundle — an unlicensed copy of Checkpoint has zero paid content, not just a disabled toggle.',
      'A licensed tenant\'s activation file carries the decryption key for exactly its purchased modules; packs are fetched, verified and decrypted entirely in the browser and never written to storage.',
      'Demo mode now shows a small illustrative slice of every premium framework\'s real controls, so a prospect can explore each framework\'s structure without the app ever shipping the full paid registry.'
    ]
  },
  {
    version: '1.5.0',
    date: '2026-07-09',
    entries: [
      'Signed entitlement files replace the old self-service framework toggle for real tenants — Compliance365 issues an Ed25519-signed file per client, verified entirely in the browser.',
      'CSV export on every register, plus a one-click "export all" zip — a portable flat-file copy alongside the client\'s own SharePoint lists.',
      'A lightweight Practitioner/Viewer role model: read-only sessions land on the Board view with every mutating control disabled, enforced by the client\'s own SharePoint permissions.',
      'Opt-in email digests — overdue actions, upcoming items, drift alerts and readiness, sent on demand or nudged from the Dashboard when one is due.',
      'A policy template library in Documents — ten starter policies, personalised and generated as a draft document with one-click evidence linking.',
      'An implementation guidance panel on every Statement of Applicability control — how to implement it, what an auditor expects, a link to the relevant admin portal.',
      'A capability detection pass so posture checks are honest about what\'s licensed in this tenant, instead of surfacing a raw permissions error.',
      'A first-run onboarding wizard replaces the old cold start for new tenants.'
    ]
  },
  {
    version: '1.4.0',
    date: '2026-07-09',
    entries: [
      'SOC 2 expanded to the full 2017 (2022) Trust Services Criteria, ISO 27701 to the full Annex A/B control set.',
      'Essential Eight rebuilt around the ACSC maturity-level model (ML1-ML3 per strategy).',
      'DISP/IRAP rebuilt as a membership-level model; NIST CSF gained an optional 106-subcategory depth on top of the default 22 categories.'
    ]
  },
  {
    version: '1.3.0',
    date: '2026-07-08',
    entries: [
      'Trust Center and Auditor Pack — both generated in-tenant, no backend.',
      'AI Governance module (ISO 42001), Vendor risk register, and Shared evidence view.',
      'Live scans now auto-capture timestamped, hashed evidence.',
      'Optional continuous posture monitoring via an Azure Function, for tenants that want scans to keep running unattended.',
      'Security hardening: fixed two stored-XSS issues, vendored MSAL locally, added a Content-Security-Policy, moved to sessionStorage + redirect auth, incremental consent so sign-in only ever asks for what a feature actually needs when it\'s first used.',
      'An append-only audit log.'
    ]
  },
  {
    version: '1.2.0',
    date: '2026-07-08',
    entries: [
      'Board view — a live, presentation-ready summary for stakeholders.',
      'Compliance calendar for recurring ISMS activities, global search across every register, and email status updates via Graph.'
    ]
  },
  {
    version: '1.1.0',
    date: '2026-07-07',
    entries: [
      'All seven frameworks now available (ISO 27001, ISO 42001, SOC 2, ISO 27701, Essential Eight, DISP/IRAP, NIST CSF), each with a full control set.',
      'Posture scan expanded from 10 to 22 checks spanning every framework area; audit readiness report expanded to match.',
      'Internal audit programme, management review register, a document library, and a scan-cadence reminder.',
      'Per-client configurable posture-check thresholds, and a Features panel to switch optional Dashboard/workflow additions on or off.'
    ]
  },
  {
    version: '1.0.0',
    date: '2026-07-06',
    entries: [
      'Checkpoint launches: a deployable compliance console that runs entirely inside a client\'s own Microsoft 365 tenant, no backend of its own.',
      'ISO 27001 and ISO 42001 (entitlement-gated) at launch.'
    ]
  }
];
