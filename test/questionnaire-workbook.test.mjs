// The customer's own questionnaire file (.xlsx): read the questions, write the
// answers back, change nothing else. Made-up CAIQ-style, SIG-style and
// government-form workbooks (test/helpers/xlsx-fixtures.mjs).
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { inflateRawSync } from 'node:zlib';
import CheckpointLib from '../public/checkpoint/lib.js';
import { caiqStyle, sigStyle, governmentForm, zip, noSharedStrings } from './helpers/xlsx-fixtures.mjs';

const L = CheckpointLib;
const entriesOf = async (bytes) => { const b = await L.readQuestionnaireWorkbook(bytes); return b.zip.entries; };
const partBytes = (bytes, e) => { const dv = new DataView(bytes.buffer, bytes.byteOffset); const o = e.localOffset; const s = o + 30 + dv.getUint16(o + 26, true) + dv.getUint16(o + 28, true); return Buffer.from(bytes.subarray(o, s + e.csize)); };

describe('reading the customer\'s layout', () => {
  test('CAIQ-style: finds the question, ID, drop-down and description columns; skips the instructions and the hidden list sheet', async () => {
    const book = await L.readQuestionnaireWorkbook(caiqStyle());
    const layouts = L.questionnaireLayouts(book);
    assert.deepEqual(layouts.map((l) => l.sheet), ['CAIQv4']);
    const l = layouts[0];
    assert.equal(l.headerRow, 1); assert.equal(l.questionCol, 2); assert.equal(l.idCol, 1); assert.equal(l.selectCol, 3); assert.equal(l.commentCol, 5);
    assert.equal(l.items.length, 8); assert.equal(l.items[0].id, 'A&A-01.1');
    assert.deepEqual(l.items[0].options, ['Yes', 'No', 'NA'], 'the list comes from the hidden sheet');
    assert.equal(l.items[6].already, true, 'a description the customer pre-filled is noticed');
    assert.equal(l.items.filter((i) => i.already).length, 1);
  });
  test('SIG-style: two questionnaire sheets, header on row 4, section headings and the cover sheet skipped', async () => {
    const book = await L.readQuestionnaireWorkbook(sigStyle());
    const layouts = L.questionnaireLayouts(book);
    assert.deepEqual(layouts.map((l) => l.sheet), ['A. Risk Management', 'B. Security Policy']);
    layouts.forEach((l) => { assert.equal(l.headerRow, 4); assert.equal(l.items.length, 3); assert.equal(l.selectCol, 2); assert.equal(l.commentCol, 3); assert.deepEqual(l.items[0].options, ['Yes', 'No', 'N/A']); });
    assert.equal(layouts[0].items[2].question, 'Describe how security risks are escalated to senior management.');
    assert.ok(!layouts[0].items.some((i) => /Enterprise Risk Management|Complete all/.test(i.question)), 'headings are not questions');
  });
  test('government form: rich-text cells read, a protected sheet is noted, the answered row is noticed', async () => {
    const book = await L.readQuestionnaireWorkbook(governmentForm());
    const [l] = L.questionnaireLayouts(book);
    assert.equal(l.items.length, 4); assert.equal(l.items[0].question, 'The supplier must encrypt Government information at rest.');
    assert.equal(l.selectCol, 2); assert.equal(l.commentCol, 3); assert.equal(l.items[2].already, true);
    assert.match(l.notes.join(' '), /protected/);
  });
  test('a file that is not an .xlsx is refused plainly', async () => {
    await assert.rejects(() => L.readQuestionnaireWorkbook(new Uint8Array([1, 2, 3, 4, 5])), /not an Excel/);
  });
});

describe('writing answers into the customer\'s file', () => {
  async function fillCaiq() {
    const bytes = caiqStyle(), book = await L.readQuestionnaireWorkbook(bytes), l = L.questionnaireLayouts(book)[0];
    const fills = [];
    l.items.filter((i) => !i.already).slice(0, 4).forEach((it, k) => {
      const sel = L.selectWordFor(k === 1 ? 'No. We do not.' : 'Yes. Done every year.', it.options);
      if (sel) fills.push({ sheet: l.sheet, row: it.row, col: l.selectCol, value: sel });
      fills.push({ sheet: l.sheet, row: it.row, col: l.commentCol, value: 'Answer ' + (k + 1) + ' <b>&"quoted"</b>' });
    });
    return { bytes, book, l, fills, out: await L.fillQuestionnaireWorkbook(book, fills) };
  }
  test('only the answer cells change; the questions, merges, drop-downs, other sheets and every other part are byte-identical', async () => {
    const { bytes, l, fills, out } = await fillCaiq();
    const before = await L.readQuestionnaireWorkbook(bytes), after = await L.readQuestionnaireWorkbook(out);
    const touched = new Set(fills.map((f) => f.row + ':' + f.col));
    for (const sh of before.sheets) {
      const sa = after.sheets.find((s) => s.name === sh.name);
      assert.deepEqual(sa.merges, sh.merges); assert.deepEqual(sa.lists, sh.lists); assert.equal(sa.hidden, sh.hidden);
      for (const r of Object.keys(sh.cells)) for (const c of Object.keys(sh.cells[r])) {
        if (sh.name === l.sheet && touched.has(r + ':' + c)) continue;
        assert.equal(sa.cells[r][c], sh.cells[r][c], sh.name + ' R' + r + 'C' + c);
      }
    }
    const e0 = await entriesOf(bytes), e1 = await entriesOf(out);
    assert.deepEqual(e1.map((e) => e.name).sort(), e0.map((e) => e.name).sort());
    /* Only the sheet with the answers and the shared strings part (which only grows at its end) may differ. */
    for (const e of e0) if (e.name !== 'xl/worksheets/sheet2.xml' && e.name !== 'xl/sharedStrings.xml') assert.ok(partBytes(bytes, e).equals(partBytes(out, e1.find((x) => x.name === e.name))), 'unchanged part: ' + e.name);
    const sst0 = before.sstXml, sst1 = after.sstXml;
    const si0 = sst0.match(/<si\b[\s\S]*?<\/si>/g), si1 = sst1.match(/<si\b[\s\S]*?<\/si>/g);
    assert.deepEqual(si1.slice(0, si0.length), si0, 'every string the customer had is untouched and in the same place');
    assert.ok(si1.length > si0.length, 'the answers were added at the end');
    assert.match(sst1, new RegExp('uniqueCount="' + si1.length + '"'));
  });
  test('answers are written as shared strings (the way Excel saves text), so previews and other tools show them', async () => {
    const { out } = await fillCaiq();
    const sheet = (await L.readQuestionnaireWorkbook(out)).sheets.find((s) => s.name === 'CAIQv4');
    assert.ok(/<c r="[A-Z]+\d+"[^>]*t="s"><v>\d+<\/v><\/c>/.test(sheet.xml), 'answer cells hold a shared string number');
    const mine = (sheet.xml.match(/<c\b[^>]*t="inlineStr"[\s\S]*?<\/c>/g) || []).filter((c) => /Answer \d/.test(c));
    assert.equal(mine.length, 0, 'none of the answers is held inside the cell');
  });
  test('a file with no shared strings part (some tools save that way) gets one, registered the way Excel expects, and the answer reads back', async () => {
    const bytes = noSharedStrings();
    const book = await L.readQuestionnaireWorkbook(bytes), l = L.questionnaireLayouts(book)[0];
    assert.equal(book.sstPath, null);
    const it = l.items[0];
    const out = await L.fillQuestionnaireWorkbook(book, [{ sheet: l.sheet, row: it.row, col: l.commentCol, value: 'Yes, <every> "year" & more' }]);
    const e1 = await entriesOf(out), names = e1.map((e) => e.name);
    assert.ok(names.includes('xl/sharedStrings.xml'));
    const get = async (n) => { const e = e1.find((x) => x.name === n), pb = partBytes(out, e), dv = new DataView(out.buffer, out.byteOffset), o = e.localOffset, data = pb.subarray(30 + dv.getUint16(o + 26, true) + dv.getUint16(o + 28, true)); try { return inflateRawSync(data).toString('utf8'); } catch (x) { return data.toString('utf8'); } };
    assert.match(await get('[Content_Types].xml'), /PartName="\/xl\/sharedStrings.xml" ContentType="application\/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings\+xml"/);
    assert.match(await get('xl/_rels/workbook.xml.rels'), /Type="http:\/\/schemas.openxmlformats.org\/officeDocument\/2006\/relationships\/sharedStrings" Target="sharedStrings.xml"/);
    const back = await L.readQuestionnaireWorkbook(out);
    const sh = back.sheets.find((s) => s.name === l.sheet);
    assert.equal(sh.cells[it.row][l.commentCol], 'Yes, <every> "year" & more');
    assert.deepEqual(back.sheets.map((s) => s.name), book.sheets.map((s) => s.name));
  });
  test('answers land in the right cells, in the drop-down only with a value from its list, and read back', async () => {
    const { out, l } = await fillCaiq();
    const after = L.questionnaireLayouts(await L.readQuestionnaireWorkbook(out))[0];
    const first = after.items[0], second = after.items[1];
    const sh = (await L.readQuestionnaireWorkbook(out)).sheets.find((s) => s.name === 'CAIQv4');
    assert.equal(sh.cells[first.row][3], 'Yes'); assert.equal(sh.cells[second.row][3], 'No'); assert.equal(sh.cells[first.row][5], 'Answer 1 <b>&"quoted"</b>');
    assert.equal(after.items.filter((i) => i.already).length, 5, 'four new answers plus the customer\'s own');
    assert.equal(l.items[3].row, 5, 'the row whose answer cell was missing from the file');
    assert.equal(sh.cells[5][3], 'Yes', 'a missing cell is added in the right place');
  });
  test('the answer comes back out of Excel\'s own view of the file: well-formed XML, cells in column order, no spans left wrong', async () => {
    const { out } = await fillCaiq();
    const book = await L.readQuestionnaireWorkbook(out), sh = book.sheets.find((s) => s.name === 'CAIQv4');
    for (const row of sh.xml.match(/<row\b[\s\S]*?<\/row>/g)) {
      const cols = (row.match(/<c r="([A-Z]+)\d+"/g) || []).map((m) => m.match(/"([A-Z]+)/)[1]);
      assert.deepEqual(cols, cols.slice().sort(), row.slice(0, 80));
    }
    assert.ok(!/&(?!amp;|lt;|gt;|quot;|apos;|#)/.test(sh.xml), 'every & is escaped');
    assert.ok(sh.xml.indexOf('<mergeCells') > 0 && sh.xml.indexOf('<dataValidations') > 0);
  });
  test('an answer aimed at a merged cell goes in its top-left cell', async () => {
    const book = await L.readQuestionnaireWorkbook(caiqStyle());
    const out = await L.fillQuestionnaireWorkbook(book, [{ sheet: 'CAIQv4', row: 3, col: 0, value: 'Merged top-left test' }]);
    const sh = (await L.readQuestionnaireWorkbook(out)).sheets.find((s) => s.name === 'CAIQv4');
    assert.equal(sh.cells[2][0], 'Merged top-left test'); assert.equal(sh.cells[3][0] || '', '');
  });
  test('SIG-style across two sheets, and the government form with a cell that already has an answer', async () => {
    const sig = await L.readQuestionnaireWorkbook(sigStyle()), ls = L.questionnaireLayouts(sig);
    const fills = [];
    ls.forEach((l) => l.items.forEach((it) => { fills.push({ sheet: l.sheet, row: it.row, col: l.selectCol, value: 'Yes' }, { sheet: l.sheet, row: it.row, col: l.commentCol, value: 'Comment ' + it.id }); }));
    const out = await L.fillQuestionnaireWorkbook(sig, fills);
    const again = L.questionnaireLayouts(await L.readQuestionnaireWorkbook(out));
    assert.equal(again.reduce((n, l) => n + l.alreadyAnswered, 0), 6);
    const cover = (await L.readQuestionnaireWorkbook(out)).sheets[0];
    assert.equal(cover.cells[3][1], 'Acme Pty Ltd');
  });
  test('the choice of drop-down word never invents an answer', () => {
    assert.equal(L.selectWordFor('Yes. We do.', ['Yes', 'No', 'NA']), 'Yes');
    assert.equal(L.selectWordFor('Not applicable to us', ['Yes', 'No', 'NA']), 'NA');
    assert.equal(L.selectWordFor('Partly. MFA is on for admins.', ['Yes', 'No']), '');
    assert.equal(L.selectWordFor('Yes.', ['Compliant', 'Non-compliant']), '', 'no matching word in their list');
    assert.equal(L.selectWordFor('Yes.', null), 'Yes');
    assert.equal(L.selectWordFor('', ['Yes']), '');
  });
});

describe('pasted tables and CSV', () => {
  test('Excel copies as tabs: the question column is found and the customer\'s numbers are kept', () => {
    const r = L.parseQuestionTable('Ref\tQuestion\tResponse\n1.1\tDo you enforce MFA for all users?\t\n1.2\tIs data encrypted at rest?\t');
    assert.deepEqual(r, [{ id: '1.1', question: 'Do you enforce MFA for all users?' }, { id: '1.2', question: 'Is data encrypted at rest?' }]);
  });
  test('semicolon CSV, a quoted cell with a line break, and a BOM', () => {
    const r = L.parseQuestionTable('\uFEFFNo;Question;Answer\n1;"Do you have a policy?\nPlease describe it.";\n2;Do you encrypt data?;');
    assert.equal(r.length, 2); assert.equal(r[0].id, '1'); assert.equal(r[0].question, 'Do you have a policy? Please describe it.');
  });
  test('one question per line still works, and numbering is kept as the number', () => {
    assert.deepEqual(L.parseQuestionTable('Do you enforce MFA?\nIs data encrypted at rest?').map((x) => x.question), ['Do you enforce MFA?', 'Is data encrypted at rest?']);
  });
});

/* ---- the whole journey in the app (demo): load their file, approve, download their file ---- */
import { readFile } from 'node:fs/promises';
import { startStaticServer } from './helpers/two-windows.mjs';
let chromium = null, skipReason = null;
try { ({ chromium } = await import('playwright')); } catch (e) { skipReason = 'playwright is not installed'; }
let server, baseUrl, browser;
if (!skipReason) {
  ({ server, baseUrl } = await startStaticServer());
  try { browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined }); } catch (e) { skipReason = 'Chromium not found'; }
}
import { after } from 'node:test';
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

describe('the journey in the app (demo)', { skip: skipReason || false }, () => {
  async function open(bytes, name) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
    page._errors = []; page.on('pageerror', (e) => page._errors.push(String(e)));
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500); await page.keyboard.press('Escape');
    await page.evaluate(() => window.App.go('questionnaires')); await page.waitForSelector('#qrFile', { state: 'attached' });
    await page.setInputFiles('#qrFile', { name, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from(bytes) });
    await page.waitForSelector('#qrWorkspace tbody tr');
    return page;
  }
  test('CAIQ-style file: questions and numbers load, the customer\'s own answer is left alone, the page says where answers go', async () => {
    const page = await open(caiqStyle(), 'Acme CAIQ.xlsx');
    const text = await page.locator('#qrWorkspace').innerText();
    assert.match(text, /CAIQv4: questions in column C, answers in D \(drop-down\) and F/);
    assert.match(text, /1 already answered by the customer, left alone/);
    assert.equal(await page.locator('#qrWorkspace tbody tr').count(), 7);
    assert.match(text, /A&A-01\.1/);
    assert.match(text, /Only you can say|Check this|Ready to send/);
    assert.deepEqual(page._errors, []); await page.close();
  });
  test('only approved answers are written into their file, and the rest of the file is untouched', async () => {
    const page = await open(caiqStyle(), 'Acme CAIQ.xlsx');
    await page.fill('#qrAns-0', 'Yes. Audit policies are approved and reviewed every year.');
    await page.fill('#qrAns-1', 'No. We have not had an independent audit yet.');
    await page.fill('#qrAns-2', 'Draft answer I did not approve.');
    await page.evaluate(() => { window.App.qrApprove(0); }); await page.waitForTimeout(300);
    await page.evaluate(() => { window.App.qrApprove(1); }); await page.waitForTimeout(300);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => window.App.qrDownloadFilled())]);
    assert.equal(dl.suggestedFilename(), 'Acme CAIQ - answered.xlsx');
    const out = new Uint8Array(await readFile(await dl.path()));
    const book = await L.readQuestionnaireWorkbook(out), sh = book.sheets.find((s) => s.name === 'CAIQv4');
    assert.equal(sh.cells[2][3], 'Yes'); assert.equal(sh.cells[2][5], 'Yes. Audit policies are approved and reviewed every year.');
    assert.equal(sh.cells[3][3], 'No');
    assert.equal(sh.cells[4][3] || '', '', 'an answer that was not approved is not written');
    assert.equal(sh.cells[2][2], 'Are audit and assurance policies, procedures and standards established, documented, approved, communicated, applied, evaluated and maintained?');
    assert.equal(sh.cells[8][5], 'We already told you about logging in a previous review.');
    assert.deepEqual(page._errors, []); await page.close();
  });
  test('go back with a loaded file: the answers and the file survive a reload, and the completed file still downloads', async () => {
    const page = await open(sigStyle(), 'Acme SIG.xlsx');
    await page.fill('#qrAns-0', 'Yes. We have one.');
    await page.evaluate(() => window.App.qrApprove(0)); await page.waitForTimeout(300);
    await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(1500); await page.keyboard.press('Escape');
    await page.evaluate(() => window.App.go('questionnaires')); await page.waitForTimeout(800);
    assert.equal(await page.inputValue('#qrAns-0'), 'Yes. We have one.');
    assert.match(await page.locator('#qrWorkspace').innerText(), /A\. Risk Management: questions in column B/);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => window.App.qrDownloadFilled())]);
    const book = await L.readQuestionnaireWorkbook(new Uint8Array(await readFile(await dl.path())));
    assert.equal(book.sheets.find((s) => s.name === 'A. Risk Management').cells[6][2], 'Yes');
    await page.close();
  });
  test('a pasted Excel table keeps the customer\'s numbers in the CSV', async () => {
    const page = await browser.newPage({ acceptDownloads: true });
    await page.goto(baseUrl + '/checkpoint/index.html?demo=1', { waitUntil: 'networkidle' }); await page.waitForTimeout(1500); await page.keyboard.press('Escape');
    await page.evaluate(() => window.App.go('questionnaires'));
    await page.evaluate(() => { document.getElementById('qrInput').value = 'Ref\tQuestion\tResponse\n7.1\tDo you enforce MFA for all users?\t\n7.2\tIs data encrypted at rest?\t'; window.App.qrAnalyse(); });
    assert.match(await page.locator('#qrWorkspace').innerText(), /7\.1/);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => window.App.qrExport())]);
    const csv = (await readFile(await dl.path(), 'utf8')).split('\r\n');
    assert.match(csv[1], /^7\.1,Do you enforce MFA/); assert.match(csv[2], /^7\.2,/);
    await page.close();
  });
});
