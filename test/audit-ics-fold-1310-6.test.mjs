// 1.310.6: the audit interview calendar file folds long lines at 75 bytes
// (RFC 5545), not 74 characters, so accented names and emoji never push a
// line over the limit or get split in the middle of a character.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const L = createRequire(import.meta.url)('../public/checkpoint/lib.js');

test('every line of the audit invite is at most 75 bytes and no character is split', () => {
  const plan = { slots: [{ kind: 'interview', who: 'Zoë Ñandú', date: '2027-01-12', start: '09:00', end: '10:00', title: 'Interview Zoë Ñandú ' + 'é'.repeat(80) + ' 😀'.repeat(20),
    lines: [{ id: 'A.5.1', title: 'Politiques ' + 'ü'.repeat(60), questions: ['Qu’est-ce que ' + '✓'.repeat(50)] }] }] };
  const ics = L.auditInterviewIcs(plan, { id: 'IA-1', scope: 'Périmètre ' + 'ö'.repeat(70), stamp: '2027-01-01' });
  const lines = ics.split('\r\n');
  lines.forEach((l) => assert.ok(Buffer.byteLength(l, 'utf8') <= 75, 'line too long: ' + Buffer.byteLength(l, 'utf8')));
  const unfolded = ics.replace(/\r\n /g, '');
  assert.ok(unfolded.includes('😀'.repeat(1)) && !unfolded.includes('\ufffd'));
  assert.ok(unfolded.includes('é'.repeat(80)));
});
