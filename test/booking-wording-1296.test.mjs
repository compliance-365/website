/* 1.296.0 usability fixes from testing ISO 42001 on the live build:
   the audit-booking message reads as "not ready yet, do these first" for
   the newer management systems (ISO 27001 keeps its wording), a full stop
   is never doubled, the checklist wraps instead of cutting text off, and
   the AI impact assessment document says it is the procedure and where the
   assessment itself is done. */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
global.window = global.window || {};
window.CHECKPOINT_CONFIG = window.CHECKPOINT_CONFIG || { scopesProvision: [] };
require('../public/checkpoint/store.js');
require('../public/checkpoint/templates.js');
const L = require('../public/checkpoint/lib.js');
const read = (p) => readFileSync(new URL('../public/checkpoint/' + p, import.meta.url), 'utf8');

describe('booking message', () => {
  test('ISO 27001 keeps its wording', () => {
    assert.equal(L.bookingBlockedMessage('iso27001', 1, ['a risk assessment', 'an approved policy']), 'Stage 1 cannot be booked yet: a risk assessment; an approved policy.');
    assert.equal(L.bookingBlockedMessage('iso27001', 2, ['an internal audit']), 'Stage 2 cannot be booked yet: an internal audit.');
  });
  test('other management systems read as not ready yet, with what to do first', () => {
    assert.equal(L.bookingBlockedMessage('iso42001', 1, ['an approved AI Policy', 'impact assessments']), 'Not ready to book Stage 1 yet. Do these first: an approved AI Policy; impact assessments.');
    assert.equal(L.bookingBlockedMessage('iso27701', 2, ['a management review']), 'Not ready to book Stage 2 yet. Do these first: a management review.');
  });
  test('a full stop on the last item is never doubled', () => {
    assert.equal(L.bookingBlockedMessage('iso42001', 1, ['one: Checkpoint AI Assistant.']), 'Not ready to book Stage 1 yet. Do these first: one: Checkpoint AI Assistant.');
    assert.equal(L.bookingBlockedMessage('iso27001', 1, ['x.']), 'Stage 1 cannot be booked yet: x.');
  });
  test('the checklist wraps instead of cutting the text that says what to do', () => {
    assert.match(read('app.js'), /table: \{ wrap: true, caption: 'Certification gate'/);
    assert.match(read('app.js'), /'m-table' \+ \(opts\.table\.wrap \? ' m-wrap' : ''\)/);
    assert.match(read('styles.css'), /\.m-table\.m-wrap td\{white-space:normal;max-width:none/);
  });
});

describe('AI impact assessment document', () => {
  test('says it is the procedure and points to AI systems, and keeps its id', () => {
    const t = window.POLICY_TEMPLATES.find((x) => x.id === 'ai-impact-assessment');
    assert.ok(t, 'the document key must not change');
    assert.match(t.readFirst, /not the assessment form/);
    assert.match(t.readFirst, /under AI systems/);
    assert.match(read('app.js'), /t\.readFirst \? '<div class="tpl-readfirst">/);
  });
  test('no other document carries the note', () => {
    assert.deepEqual(window.POLICY_TEMPLATES.filter((x) => x.readFirst).map((x) => x.id), ['ai-impact-assessment']);
  });
});
