// The Stage 1 checklist says the scope statement is written while the mandatory documents list the ISMS
// scope document as missing. Both are true (the answers are in; the document is not generated yet), so the
// checklist now says so instead of looking contradictory (1.302.0).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ctx = { window: {}, console }; ctx.window.window = ctx.window; vm.createContext(ctx);
vm.runInContext(readFileSync(new URL('../public/checkpoint/lib.js', import.meta.url), 'utf8'), ctx);
const L = ctx.window.CheckpointLib || ctx.CheckpointLib;
const base = { fw: 'iso27001', scopeStatement: 'We run an online booking service.', today: '2026-12-23', md: [], risks: [], soa: {}, audits: [], reviews: [], docs: [], docsLoaded: true };
const label = (r) => r.checks.find((c) => c.label === 'ISMS scope statement written');
test('statement answered but the scope document missing: the checklist says where the document is listed', () => {
  const r = L.certificationBookingReadiness(Object.assign({}, base, { md: [{ ref: '4.3', item: 'ISMS scope', status: 'missing' }] }));
  assert.equal(label(r).ok, true);
  assert.match(label(r).detail, /scope document that records them is still to be generated and approved/);
  assert.match(label(r).detail, /mandatory documented information/);
});
test('document done, or no statement: the wording does not change', () => {
  assert.equal(label(L.certificationBookingReadiness(Object.assign({}, base, { md: [{ ref: '4.3', item: 'ISMS scope', status: 'done' }] }))).detail, '');
  assert.equal(label(L.certificationBookingReadiness(Object.assign({}, base, { scopeStatement: '' }))).detail, 'Answer the scope & context questionnaire');
});
