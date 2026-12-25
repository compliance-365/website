// Made-up customer questionnaire workbooks in the layouts buyers really send
// (CAIQ-style, SIG-style and a plain government/enterprise form). Built by
// hand as OOXML so the tests control every byte: shared strings, inline
// strings, merged cells, drop-downs (typed and from a hidden sheet), a
// protected sheet, cells left out of a row, and ZIP parts both stored and
// deflated. Not copies of any published questionnaire.
import { deflateRawSync } from 'node:zlib';

const X = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const col = (n) => { let s = ''; n++; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };

function crc32(buf) { let c, crc = 0xFFFFFFFF; for (let i = 0; i < buf.length; i++) { c = (crc ^ buf[i]) & 0xFF; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xFFFFFFFF) >>> 0; }
export function zip(files) { // files: [{ name, content, stored? }]
  const parts = [], cen = []; let off = 0;
  for (const f of files) {
    const data = Buffer.from(f.content), comp = f.stored ? data : deflateRawSync(data), method = f.stored ? 0 : 8, name = Buffer.from(f.name), crc = crc32(data);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0, 6); lh.writeUInt16LE(method, 8); lh.writeUInt16LE(0, 10); lh.writeUInt16LE(0x21, 12);
    lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(name.length, 26); lh.writeUInt16LE(0, 28);
    parts.push(lh, name, comp);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0, 8); ch.writeUInt16LE(method, 10); ch.writeUInt16LE(0, 12); ch.writeUInt16LE(0x21, 14);
    ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(name.length, 28); ch.writeUInt32LE(off, 42);
    cen.push(Buffer.concat([ch, name])); off += 30 + name.length + comp.length;
  }
  const cd = Buffer.concat(cen), eo = Buffer.alloc(22); eo.writeUInt32LE(0x06054b50, 0); eo.writeUInt16LE(files.length, 8); eo.writeUInt16LE(files.length, 10); eo.writeUInt32LE(cd.length, 12); eo.writeUInt32LE(off, 16);
  return new Uint8Array(Buffer.concat([...parts, cd, eo]));
}

/* sheet spec: { name, hidden, rows: { n: { col: value | { v, style, noStyle } } }, merges: [], lists: [{ sqref, formula }], protect, rowAttrs } */
export function workbook(sheets, opts) {
  opts = opts || {};
  const shared = []; const si = (t) => { let i = shared.indexOf(t); if (i < 0) { shared.push(t); i = shared.length - 1; } return i; };
  const sheetXml = sheets.map((sh) => {
    const rows = Object.keys(sh.rows || {}).map(Number).sort((a, b) => a - b).map((r) => {
      const cells = Object.keys(sh.rows[r]).map(Number).sort((a, b) => a - b).map((c) => {
        const spec = sh.rows[r][c], v = spec && typeof spec === 'object' ? spec.v : spec, s = spec && spec.style ? ' s="' + spec.style + '"' : '';
        if (v === '' || v == null) return '<c r="' + col(c) + r + '"' + s + '/>';
        if (spec && spec.inline) return '<c r="' + col(c) + r + '"' + s + ' t="inlineStr"><is><t>' + X(v) + '</t></is></c>';
        if (spec && spec.rich) return '<c r="' + col(c) + r + '"' + s + ' t="s"><v>' + si({ rich: v }) + '</v></c>';
        return '<c r="' + col(c) + r + '"' + s + ' t="s"><v>' + si(v) + '</v></c>';
      }).join('');
      return '<row r="' + r + '" spans="1:12"' + (sh.rowAttrs ? ' ' + sh.rowAttrs : '') + '>' + cells + '</row>';
    }).join('');
    const merges = (sh.merges || []).length ? '<mergeCells count="' + sh.merges.length + '">' + sh.merges.map((m) => '<mergeCell ref="' + m + '"/>').join('') + '</mergeCells>' : '';
    const dvs = (sh.lists || []).length ? '<dataValidations count="' + sh.lists.length + '">' + sh.lists.map((l) => '<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1" sqref="' + l.sqref + '"><formula1>' + X(l.formula) + '</formula1></dataValidation>').join('') + '</dataValidations>' : '';
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:L200"/><sheetViews><sheetView workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols><col min="1" max="12" width="24" customWidth="1"/></cols><sheetData>' + rows + '</sheetData>' + (sh.protect ? '<sheetProtection sheet="1" objects="1" scenarios="1"/>' : '') + merges + dvs + '<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/></worksheet>';
  });
  const sstXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="' + shared.length + '" uniqueCount="' + shared.length + '">' +
    shared.map((t) => typeof t === 'object' ? '<si><r><rPr><b/></rPr><t xml:space="preserve">' + X(t.rich.slice(0, 6)) + '</t></r><r><t xml:space="preserve">' + X(t.rich.slice(6)) + '</t></r></si>' : '<si><t xml:space="preserve">' + X(t) + '</t></si>').join('') + '</sst>';
  const files = [
    { name: '[Content_Types].xml', content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' + sheets.map((s, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>', stored: true },
    { name: '_rels/.rels', content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { name: 'xl/workbook.xml', content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + sheets.map((s, i) => '<sheet name="' + X(s.name) + '" sheetId="' + (i + 1) + '"' + (s.hidden ? ' state="hidden"' : '') + ' r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>' },
    { name: 'xl/_rels/workbook.xml.rels', content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map((s, i) => '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') + '<Relationship Id="rId90" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/><Relationship Id="rId91" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
    { name: 'xl/styles.xml', content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="8"><xf/><xf/><xf/><xf/><xf/><xf/><xf/><xf/></cellXfs></styleSheet>' },
    { name: 'xl/sharedStrings.xml', content: sstXml },
    ...sheets.map((s, i) => ({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', content: sheetXml[i] })),
    { name: 'docProps/app.xml', content: '<?xml version="1.0" encoding="UTF-8"?><Properties><Application>Customer</Application></Properties>', stored: true },
    ...(opts.extra || [])
  ];
  return zip(files);
}

const ROW = (cells) => Object.fromEntries(cells.map((v, i) => [i, v]));

export function caiqStyle(opts) {
  const qs = [
    ['A&A-01.1', 'Are audit and assurance policies, procedures and standards established, documented, approved, communicated, applied, evaluated and maintained?'],
    ['A&A-02.1', 'Are independent audit and assurance assessments conducted according to relevant standards at least annually?'],
    ['IAM-02.1', 'Are strong password policies and procedures established, documented, approved, communicated and implemented?'],
    ['IAM-14.1', 'Is multi-factor authentication required for all administrative access?'],
    ['CEK-03.1', 'Are data at-rest and in-transit cryptographically protected using cryptographic libraries certified to approved standards?'],
    ['BCR-08.1', 'Is cloud data periodically backed up?'],
    ['TVM-07.1', 'Are processes, procedures and technical measures defined, implemented and evaluated for vulnerability detection on organizationally managed assets at least monthly?'],
    ['LOG-01.1', 'Are logging and monitoring policies and procedures established, documented and approved?']
  ];
  const rows = { 1: ROW(['Control Domain', 'Question ID', 'Question', 'CAIQ Answer', 'SSRM Control Ownership', 'CSP Implementation Description (Optional/Complete)', 'CSC Responsibilities (Optional/Complete)']) };
  qs.forEach(([id, q], i) => {
    const r = i + 2;
    rows[r] = { 0: { v: i === 0 ? 'Audit & Assurance' : i === 2 ? 'Identity & Access Management' : '', style: 2 }, 1: id, 2: { v: q, style: 3 }, 4: { v: 'CSP-owned', style: 4 }, 5: { v: '', style: 5 } };
    if (i !== 3) rows[r][3] = { v: '', style: 6 };            // D is left out of row 5 on purpose
  });
  rows[8][5] = { v: 'We already told you about logging in a previous review.', style: 5 }; // an answer the customer pre-filled
  return workbook([
    { name: 'Instructions', rows: { 1: ROW(['Please complete the CAIQ. Select Yes, No or NA in column D.']) } },
    { name: 'CAIQv4', rows, merges: ['A2:A3', 'A4:A9'], lists: [{ sqref: 'D2:D9', formula: 'Lists!$A$1:$A$3' }] },
    { name: 'Lists', hidden: true, rows: { 1: ROW(['Yes']), 2: ROW(['No']), 3: ROW(['NA']) } }
  ], opts);
}

export function sigStyle() {
  const hdr = ROW(['Question Number', 'Question/Request', 'Response', 'Additional Information']);
  const a = { 1: ROW(['A. Risk Management']), 2: ROW(['Complete all questions.']), 4: hdr, 5: { 0: { v: 'A. Enterprise Risk Management', style: 2 } } };
  const a2 = [['A.1', 'Do you have a documented risk management program?'], ['A.2', 'Is the risk assessment reviewed at least annually?'], ['A.3', 'Describe how security risks are escalated to senior management.']];
  a2.forEach(([n, q], i) => { a[6 + i] = { 0: n, 1: q, 2: { v: '', style: 6 }, 3: { v: '', style: 7 } }; });
  const b = { 1: ROW(['B. Security Policy']), 4: hdr, 5: { 0: { v: 'B. Policies', style: 2 } } };
  const b2 = [['B.1', 'Is there an information security policy approved by management?'], ['B.2', 'Do you require staff to complete security awareness training?'], ['B.3', 'Do you perform annual penetration testing by an independent third party?']];
  b2.forEach(([n, q], i) => { b[6 + i] = { 0: n, 1: q, 2: { v: '', style: 6 }, 3: { v: '', style: 7 } }; });
  return workbook([
    { name: 'Cover', rows: { 1: ROW(['Standardised Information Gathering (made-up layout)']), 3: ROW(['Vendor name', 'Acme Pty Ltd']) } },
    { name: 'A. Risk Management', rows: a, merges: ['A5:D5'], lists: [{ sqref: 'C6:C20', formula: '"Yes,No,N/A"' }] },
    { name: 'B. Security Policy', rows: b, merges: ['A5:D5'], lists: [{ sqref: 'C6:C20', formula: '"Yes,No,N/A"' }] }
  ]);
}

export function governmentForm() {
  const reqs = [['1.1', 'The supplier must encrypt Government information at rest.'], ['1.2', 'The supplier must report security incidents within 24 hours.'], ['1.3', 'The supplier must hold ISO/IEC 27001 certification or equivalent.'], ['1.4', 'Personnel with access must be Australian citizens or hold an equivalent clearance.']];
  const rows = { 1: ROW(['Agency supplier security requirements']), 3: ROW(['Ref', 'Requirement', 'Compliant? (Yes/No/Partial)', 'Comments']) };
  reqs.forEach(([n, q], i) => { rows[4 + i] = { 0: n, 1: { v: q, rich: true }, 2: { v: '', style: 6 }, 3: { v: '', style: 7 } }; });
  rows[6][2] = { v: 'Yes', inline: true, style: 6 }; rows[6][3] = { v: 'Certificate on file.', inline: true, style: 7 };
  return workbook([{ name: 'Requirements', rows, lists: [{ sqref: 'C4:C20', formula: '"Yes,No,Partial"' }], protect: true }]);
}

/* The smallest workbook some tools save: every text held inside its cell, no shared strings part (like the test file Matt received). */
export function noSharedStrings() {
  const cell = (r, c, t) => '<c r="' + col(c) + r + '" t="inlineStr"><is><t>' + X(t) + '</t></is></c>';
  const qs = ['Do you enforce multi-factor authentication for all staff?', 'Do you have an incident response plan?', 'Do you encrypt data at rest?'];
  const rows = '<row r="1">' + cell(1, 0, 'Question') + cell(1, 1, 'Answer') + '</row>' + qs.map((q, i) => '<row r="' + (i + 2) + '">' + cell(i + 2, 0, q) + '</row>').join('');
  return zip([
    { name: '[Content_Types].xml', content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>' },
    { name: '_rels/.rels', content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { name: 'xl/workbook.xml', content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>' },
    { name: 'xl/_rels/workbook.xml.rels', content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>' },
    { name: 'xl/worksheets/sheet1.xml', content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + rows + '</sheetData></worksheet>' }
  ]);
}
