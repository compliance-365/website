#!/usr/bin/env python3
"""Builds public/resources/iso-27001-microsoft-365-checklist.pdf (the lead magnet).
   python3 scripts/build-m365-checklist.py
Content: ISO/IEC 27001:2022 (with Amendment 1:2024). Helvetica only, brand colours, no photos."""
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.units import mm
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.platypus import BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether

INK = colors.HexColor('#0B0B0C'); ORANGE = colors.HexColor('#BE4A1E'); CREAM = colors.HexColor('#FAF7F1')
MUTED = colors.HexColor('#5E5A52'); LINE = colors.HexColor('#DDD8CF')
OUT = 'public/resources/iso-27001-microsoft-365-checklist.pdf'
W, H = A4
S = lambda n, **k: ParagraphStyle(n, fontName=k.pop('font', 'Helvetica'), **k)
body = S('b', fontSize=9.5, leading=14, textColor=INK, spaceAfter=5)
small = S('s', fontSize=8, leading=11, textColor=MUTED)
cell = S('c', fontSize=8.2, leading=10.8, textColor=INK)
cellb = S('cb', fontSize=8.2, leading=10.8, textColor=INK, font='Helvetica-Bold')
h1 = S('h1', fontSize=24, leading=28, textColor=INK, font='Helvetica-Bold', spaceAfter=6)
h2 = S('h2', fontSize=14, leading=18, textColor=INK, font='Helvetica-Bold', spaceBefore=6, spaceAfter=4)
eyebrow = S('e', fontSize=8, leading=11, textColor=ORANGE, font='Helvetica-Bold', spaceAfter=6)
lead = S('l', fontSize=11, leading=16, textColor=MUTED, spaceAfter=8)

def page(c, d):
    c.saveState()
    c.setFillColor(INK); c.rect(0, H - 14*mm, W, 14*mm, stroke=0, fill=1)
    c.setFillColor(CREAM); c.setFont('Helvetica', 9); c.drawString(18*mm, H - 9*mm, 'COMPLIANCE')
    c.setFillColor(colors.HexColor('#F0A97F')); c.setFont('Helvetica-Bold', 9); c.drawString(18*mm + stringWidth('COMPLIANCE ', 'Helvetica', 9), H - 9*mm, '365')
    c.setFillColor(CREAM); c.setFont('Helvetica', 8); c.drawRightString(W - 18*mm, H - 9*mm, 'ISO 27001 in Microsoft 365: checklist')
    c.setFillColor(MUTED); c.setFont('Helvetica', 7.5)
    c.drawString(18*mm, 10*mm, 'Compliance365 Pty Ltd  |  compliance365.com.au  |  Version 1.0, December 2026. A guide, not certification or legal advice.')
    c.drawRightString(W - 18*mm, 10*mm, 'Page %d' % d.page)
    c.restoreState()

def box(boxed=True):
    return Table([[ '' ]], colWidths=[4*mm], rowHeights=[4*mm], style=[('BOX', (0,0), (-1,-1), 0.8, INK)])

def checklist(rows, widths, cols=None):
    hdr = [[Paragraph('<font color="white"><b>%s</b></font>' % c, S('th', fontSize=8, leading=10)) for c in cols]] if cols else []
    data = hdr + [[box(), Paragraph(r[0], cellb), Paragraph(r[1], cell)] + ([Paragraph(r[2], cell)] if len(r) > 2 else []) for r in rows]
    t = Table(data, colWidths=widths, repeatRows=1 if cols else 0)
    t.setStyle(TableStyle([('VALIGN', (0,0), (-1,-1), 'TOP'), ('LINEBELOW', (0,0), (-1,-1), 0.4, LINE),
        ('TOPPADDING', (0,0), (-1,-1), 5), ('BOTTOMPADDING', (0,0), (-1,-1), 5), ('LEFTPADDING', (0,0), (-1,-1), 3), ('RIGHTPADDING', (0,0), (-1,-1), 5)] + ([('BACKGROUND', (0,0), (-1,0), INK), ('LINEBELOW', (0,0), (-1,0), 0, INK)] if cols else [])))
    return t

def headed(title, cols, widths):
    t = Table([[Paragraph('<font color="white"><b>%s</b></font>' % c, S('th', fontSize=8, leading=10)) for c in cols]], colWidths=widths)
    t.setStyle(TableStyle([('BACKGROUND', (0,0), (-1,-1), INK), ('TOPPADDING', (0,0), (-1,-1), 4), ('BOTTOMPADDING', (0,0), (-1,-1), 4)]))
    return t

# --- Part A: the management system (Clauses 4 to 10) ---
CLAUSES = [
 ('4.1 Context', 'You have written down the issues that affect your information security, and decided whether climate change is relevant (added by Amendment 1:2024).', 'Context note, reviewed'),
 ('4.2 Interested parties', 'Customers, regulators, staff and suppliers, and what each needs from you (contracts, laws).', 'Register of requirements'),
 ('4.3 Scope', 'One clear scope statement: what you deliver, where, and what is out.', 'Approved scope statement'),
 ('5.2 Policy', 'An information security policy that top management has approved and staff can read.', 'Signed policy, version, date'),
 ('5.3 Roles', 'Someone owns the ISMS, and responsibilities are written down and accepted.', 'Roles and responsibilities'),
 ('6.1.2 Risk assessment', 'A method (how you rate likelihood and impact) and a register of business-level risks, each with an owner.', 'Method, risk register'),
 ('6.1.3 Treatment and SoA', 'A treatment decision for each risk, and a Statement of Applicability listing every Annex A control as in or out, with the reason.', 'Treatment plan, SoA'),
 ('6.2 Objectives', 'Measurable objectives that have an owner, a date and the resources to meet them.', 'Objectives with readings'),
 ('7.2 to 7.3 People', 'Staff are competent for their roles and know the policy and what is expected of them.', 'Training records'),
 ('7.5 Documents', 'Your policies and records are version-controlled, approved and easy to find.', 'Document register'),
 ('8.1 Operation', 'The processes you said you would run are running, and you can show it.', 'Records of the processes'),
 ('9.1 Measuring', 'You track the objectives and the controls that matter, and act on what you see.', 'Monitoring records'),
 ('9.2 Internal audit', 'An audit programme, done by someone independent of what they audit, with findings followed up.', 'Programme, reports'),
 ('9.3 Management review', 'Top management reviews the ISMS at planned intervals, covering the inputs the standard lists.', 'Minutes with decisions'),
 ('10.2 Corrective action', 'Problems are logged, fixed at the cause, and checked later.', 'Nonconformity log'),
]
# --- Part B: Microsoft 365 settings against Annex A ---
M365 = [
 ('A.5.16, A.5.15<br/>Identity and access', 'Every person has their own account. Leavers are disabled the same day. Guest accounts are known and reviewed. Shared mailboxes cannot be signed into.', 'Entra admin centre: Users, External identities'),
 ('A.5.18<br/>Access rights', 'Access to groups, Teams, sites and guests is reviewed on a schedule you have set, and the review is kept as evidence.', 'Entra access reviews need Entra ID P2 or ID Governance. Without it, export the lists and review by hand.'),
 ('A.8.5, A.5.17<br/>Authentication', 'Multi-factor authentication is on for everyone, admins included. Legacy sign-in methods are blocked.', 'Entra: Conditional Access (Entra ID P1, in Business Premium and E3) or free security defaults'),
 ('A.8.2<br/>Privileged access', 'Few admin accounts, separate from daily-use accounts. Break-glass accounts are documented and monitored. Just-in-time admin where licensed.', 'Entra roles; PIM needs Entra ID P2'),
 ('A.8.1, A.7.9, A.6.7<br/>Devices and remote work', 'Company and personal devices that reach company data are enrolled or restricted. Rules cover disk encryption, screen lock and updates.', 'Intune admin centre (in Business Premium and E3/E5 suites)'),
 ('A.8.7, A.8.8<br/>Malware and patching', 'Email and file protection is on. Devices get operating-system and app updates, and you can show what is out of date.', 'Defender portal; Exchange Online Protection is included. Safe Links and Safe Attachments need Defender for Office 365.'),
 ('A.5.14, A.8.20<br/>Email and transfer', 'SPF, DKIM and DMARC are set for every domain that sends mail. Automatic forwarding to outside addresses is controlled.', 'Your domain DNS and Exchange admin centre'),
 ('A.5.12, A.5.13<br/>Classification and labels', 'You have decided your classification levels. Sensitivity labels match them and people can apply them.', 'Purview portal. Auto-labelling needs higher licences, so check yours.'),
 ('A.8.12<br/>Data leakage', 'Rules exist for the data you classed as sensitive, in mail, SharePoint and OneDrive (and Teams where licensed).', 'Purview data loss prevention. Coverage depends on licence.'),
 ('A.8.3<br/>Information access', 'External sharing is limited. Anyone links are off or expire. Sensitive sites are restricted to named people.', 'SharePoint admin centre: Sharing'),
 ('A.8.10, A.5.33<br/>Retention and deletion', 'Retention follows a schedule you approved, and deletion actually happens when the schedule says.', 'Purview data lifecycle management'),
 ('A.8.15, A.8.16<br/>Logs and monitoring', 'The audit log is on and kept for the period your policy states. Someone reviews alerts such as new inbox rules, admin role changes and mass downloads, and you keep a record that they did.', 'Purview Audit; Defender alerts. Retention depends on licence, so check the current default.'),
 ('A.8.13, A.5.30<br/>Backup and recovery', 'You have decided what you need to recover and for how long, and you do not rely on recycle bins alone. Restores have been tested and the test recorded.', 'Microsoft 365 is shared responsibility: your data is your job. Use Microsoft 365 Backup or a third-party tool.'),
 ('A.5.23<br/>Cloud services', 'Your use of Microsoft 365 is documented, including where your tenant data is held. Microsoft\'s own certificates and audit reports are on file as supplier evidence. Third-party app consent is restricted.', 'Service Trust Portal; Entra: Enterprise applications'),
 ('A.8.9<br/>Configuration', 'You have a recorded baseline. Microsoft Secure Score is reviewed at a regular interval and changes go through your change process.', 'Defender portal: Secure Score'),
 ('A.8.24<br/>Cryptography', 'You know where Microsoft encrypts for you, BitLocker is on for devices, and your cryptography policy says so.', 'Intune; policy document'),
 ('A.5.24 to A.5.26<br/>Incidents', 'Alerts go to a named person. Your incident procedure covers a hijacked Microsoft 365 account: reset the password, revoke sessions, check inbox rules and forwarding.', 'Defender incidents; your procedure'),
 ('A.5.34<br/>Privacy requests', 'You can find a person\'s data across mail, SharePoint and Teams if they ask for it.', 'Purview eDiscovery'),
]

doc = BaseDocTemplate(OUT, pagesize=A4, leftMargin=18*mm, rightMargin=18*mm, topMargin=22*mm, bottomMargin=18*mm,
    title='ISO 27001 in Microsoft 365: checklist', author='Compliance365', subject='ISO/IEC 27001:2022 checklist for Microsoft 365 tenants')
doc.addPageTemplates([PageTemplate(id='p', frames=[Frame(18*mm, 18*mm, W - 36*mm, H - 40*mm, id='f', leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)], onPage=page)])
E = []
E += [Spacer(1, 6*mm), Paragraph('FREE CHECKLIST', eyebrow), Paragraph('ISO 27001 in Microsoft 365', h1),
      Paragraph('What to put in place, and what to check in your tenant, before you ask an auditor to look.', lead)]
E += [Paragraph('<b>How to use it.</b> Part A covers the management system the standard asks for (Clauses 4 to 10). Part B walks through the Microsoft 365 settings that auditors usually look at, mapped to ISO/IEC 27001:2022 Annex A. Tick a box only when you can show the evidence, not when you believe it is true. Where a box stays empty, that is your to-do list.', body),
      Paragraph('<b>What this is not.</b> This checklist helps you prepare. It does not certify you. Only an accredited certification body can do that. Microsoft 365 settings also cover only part of the standard: of the 93 Annex A controls, 34 are technological. The other 59 are organisational, people and physical controls (policies, suppliers, training, offices) that no tenant setting can satisfy. Part C lists what is left for you.', body),
      Paragraph('<b>Which version.</b> ISO/IEC 27001:2022, including Amendment 1:2024. The transition period for the older 2013 version ended on 31 October 2025, so new audits are against the 2022 version.', body),
      Paragraph('<b>Licences.</b> Several settings need particular Microsoft 365 or Entra licences. Where we know a setting is licence-dependent we say so, but Microsoft changes its plans, so check your own licences before you rely on a feature.', body), Spacer(1, 4*mm)]
E += [PageBreak(), Paragraph('Part A. The management system (Clauses 4 to 10)', h2), Paragraph('Your certification audit starts here. Most failed audits are management-system gaps, not missing tools.', small), Spacer(1, 3*mm)]
E += [checklist([(a, b, c) for a, b, c in CLAUSES], [7*mm, 32*mm, 90*mm, 45*mm], ['', 'Requirement', 'What it means in practice', 'Evidence to keep'])]
E += [Spacer(1, 8*mm), Paragraph('Part B. Microsoft 365 settings, mapped to Annex A', h2),
      Paragraph('For each row: look at the setting, decide whether it matches what your policy says, and keep a dated screenshot or export as evidence. Where the setting is off on purpose, record why in your Statement of Applicability.', small), Spacer(1, 3*mm)]
E += [checklist(M365, [7*mm, 30*mm, 83*mm, 54*mm], ['', 'Annex A control', 'What to check', 'Where, and licence notes'])]
E += [Spacer(1, 6*mm)]
E += [KeepTogether([Paragraph('Part C. What Microsoft 365 will not do for you', h2),
      Paragraph('A tenant that scores well in Secure Score can still fail an audit. These are the usual gaps:', body),
      Paragraph('&bull; <b>Policies that match what you do.</b> An auditor compares what is written with what is practised. Never write a commitment you are not meeting.', body),
      Paragraph('&bull; <b>Risk assessment and the Statement of Applicability.</b> Tenant settings are evidence for controls. They do not replace choosing which risks matter and why.', body),
      Paragraph('&bull; <b>People controls.</b> Screening, contracts, awareness training and a leaver process (Annex A.6).', body),
      Paragraph('&bull; <b>Suppliers.</b> Microsoft is one supplier. Your other suppliers need assessing too (A.5.19 to A.5.22).', body),
      Paragraph('&bull; <b>Physical controls.</b> Offices, clear desk, equipment off-site (Annex A.7). A fully remote company still has a position to record.', body),
      Paragraph('&bull; <b>Software development.</b> If you build software, Annex A.8.25 to A.8.34 apply and Microsoft 365 does not cover them.', body),
      Paragraph('&bull; <b>Internal audit and management review.</b> Someone independent audits your ISMS, and management reviews the result, before the certification audit.', body)])]
E += [Spacer(1, 5*mm), KeepTogether([Paragraph('What next', h2),
      Paragraph('1. Fill in Part A first and note what is missing.  2. Work through Part B with whoever administers your tenant.  3. Write down every gap with an owner and a date.  4. Book an internal audit before the certification audit so the auditor does not find the gaps first.', body),
      Paragraph('<b>Want to see where you stand?</b> Take our free ISO 27001 readiness checklist (15 questions, with a PDF report): compliance365.com.au/checklist/iso27001/. <b>Want a second pair of eyes?</b> Book a call: compliance365.com.au/book/. Checkpoint, our compliance platform, runs a read-only scan of your Microsoft 365 settings against many of the checks above. You can try it with sample data at compliance365.com.au/checkpoint/?demo=1.', body),
      Paragraph('This guide is general information, written in December 2026. It is not legal advice and does not guarantee certification. Microsoft product names, portals and licence inclusions change, so confirm details against Microsoft\'s current documentation. We will review it when ISO or Microsoft make material changes.', small)])]
doc.build(E)
print('wrote', OUT)
