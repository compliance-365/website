/* 1.286.0: two ISO 42001 checks scored from Checkpoint's own registers:
   'ai-supplier' (AI.10.3) and 'ai-incidents' (AI.8.4). */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import Lib from '../public/checkpoint/lib.js';

const require = createRequire(import.meta.url);
global.window = global.window || {};
window.CHECKPOINT_CONFIG = window.CHECKPOINT_CONFIG || { scopesProvision: [] };
require('../public/checkpoint/store.js');
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
const today = '2026-12-23';

describe('ai-supplier', () => {
  const sys = (o) => Object.assign({ name: 'Copilot', vendor: 'Microsoft', riskTier: 'Limited' }, o);
  const ven = (o) => Object.assign({ id: 'VEN-1', name: 'Microsoft', criticality: 'Medium', lastReviewed: '2026-10-01', nextReviewDue: '2027-10-01' }, o);
  test('not measured with nothing bought in', () => {
    assert.equal(Lib.aiSupplierCheckResult([], [], today).result, 'manual');
    assert.equal(Lib.aiSupplierCheckResult([sys({ vendor: '' }), sys({ vendor: 'In-house' })], [ven()], today).result, 'manual');
  });
  test('passes when each AI supplier is recorded and reviewed in date, matching names loosely', () => {
    assert.equal(Lib.aiSupplierCheckResult([sys({ vendor: 'microsoft.' })], [ven()], today).result, 'pass');
  });
  test('a supplier named on an AI system but missing from the supplier register is a review', () => {
    const r = Lib.aiSupplierCheckResult([sys({ vendor: 'OpenAI' })], [ven()], today);
    assert.equal(r.result, 'review');
    assert.match(r.note, /not in the supplier register \(OpenAI\)/);
  });
  test('never reviewed or overdue is a review, and a fail when critical, high, or behind a high-risk system', () => {
    assert.equal(Lib.aiSupplierCheckResult([sys()], [ven({ lastReviewed: '' })], today).result, 'review');
    assert.equal(Lib.aiSupplierCheckResult([sys()], [ven({ nextReviewDue: '2026-12-01' })], today).result, 'review');
    assert.equal(Lib.aiSupplierCheckResult([sys()], [ven({ criticality: 'High', nextReviewDue: '2026-12-01' })], today).result, 'fail');
    assert.equal(Lib.aiSupplierCheckResult([sys({ riskTier: 'High' })], [ven({ lastReviewed: '' })], today).result, 'fail');
  });
  test('a supplier that says it uses AI counts even with no AI system naming it', () => {
    const v = ven({ name: 'Acme', questionnaireAnswers: { usesAi: 'Yes' }, lastReviewed: '' });
    assert.equal(Lib.aiSupplierCheckResult([], [v], today).result, 'review');
    assert.equal(Lib.aiSupplierCheckResult([], [ven({ name: 'Acme', questionnaireAnswers: { usesAi: 'No' } })], today).result, 'manual');
  });
  test('each supplier is counted once', () => {
    const r = Lib.aiSupplierCheckResult([sys(), sys({ name: 'Teams AI' })], [ven({ lastReviewed: '' })], today);
    assert.match(r.note, /^AI suppliers: 1 never reviewed/);
  });
});

describe('ai-incidents', () => {
  const sysList = [{ name: 'Clinical Triage Assistant' }, { name: 'AI' }];
  const inc = (o) => Object.assign({ title: 'x', category: 'Security', severity: 'Low', status: 'Closed', rootCause: 'a', lessonsLearned: 'b' }, o);
  test('not measured with no AI incident, and a non-AI incident is ignored', () => {
    assert.equal(Lib.aiIncidentCheckResult([], sysList).result, 'manual');
    assert.equal(Lib.aiIncidentCheckResult([inc({ rootCause: '' })], sysList).result, 'manual');
  });
  test('an incident is AI by category or by naming a register system, not by a short name inside another word', () => {
    assert.equal(Lib.aiIncidentCheckResult([inc({ category: 'AI system', rootCause: '' })], []).result, 'review');
    assert.equal(Lib.aiIncidentCheckResult([inc({ title: 'Clinical triage assistant gave a wrong priority', rootCause: '' })], sysList).result, 'review');
    assert.equal(Lib.aiIncidentCheckResult([inc({ title: 'Email failed to send', rootCause: '' })], sysList).result, 'manual');
  });
  test('open AI incidents alone are not scored; closed ones need a cause and lessons', () => {
    assert.equal(Lib.aiIncidentCheckResult([inc({ category: 'AI system', status: 'Open' })], []).result, 'manual');
    assert.equal(Lib.aiIncidentCheckResult([inc({ category: 'AI system' })], []).result, 'pass');
    assert.equal(Lib.aiIncidentCheckResult([inc({ category: 'AI system', severity: 'High', lessonsLearned: '' })], []).result, 'fail');
  });
});

describe('wiring', () => {
  test('both checks are ISO 42001 only and count in the scan', () => {
    const defs = window.CHECK_DEFS.filter((c) => /^ai-/.test(c.id));
    assert.deepEqual(defs.map((c) => c.id), ['ai-inventory', 'ai-impact', 'ai-supplier', 'ai-incidents']);
    assert.ok(defs.every((c) => c.requiresModule === 'iso42001' && c.tpl === null));
  });
  test('without the module both are Manual, and the AI incident category is offered only with it', () => {
    /* 1.298.0: without the module the two newer checks write nothing at all (no extra rows in the saved scan), so ISO 27001-only clients see no change. */
    assert.match(app, /out\['ai-supplier'\] = L\.aiSupplierCheckResult\(/);
    assert.match(app, /out\['ai-incidents'\] = L\.aiIncidentCheckResult\(/);
    assert.match(app, /\['ai-supplier', 'ai-incidents'\]\.forEach\(function \(k\) \{ delete S\.lastResults\[k\]/);
    assert.match(app, /if \(aiOn && incCat && /);
  });
});

describe('the ISO 42001 booking gate while documents are still loading', () => {
  const base = { fw: 'iso42001', scopeStatement: 'x', md: [], risks: [], soa: {}, audits: [], reviews: [], aiSystems: [] };
  const policy = (r) => r.checks.find((c) => c.label === 'AI Policy approved');
  test('says the documents are loading instead of claiming the policy is missing', () => {
    const r = Lib.certificationBookingReadiness(Object.assign({ docs: [], docsLoaded: false }, base), today);
    assert.equal(policy(r).ok, false);
    assert.match(policy(r).detail, /Checking your documents/);
    assert.ok(r.stage1.missing.some((m) => /still loading/.test(m)));
    assert.ok(!r.stage1.missing.some((m) => /an approved AI Policy/.test(m)));
  });
  test('once loaded it judges as before, and an approved policy passes whichever way the flag arrives', () => {
    assert.match(policy(Lib.certificationBookingReadiness(Object.assign({ docs: [], docsLoaded: true }, base), today)).detail, /Generate the AI Policy/);
    const ok = { docs: [{ tplId: 'ai-policy', status: 'Approved' }] };
    assert.equal(policy(Lib.certificationBookingReadiness(Object.assign({ docsLoaded: false }, ok, base), today)).ok, true);
    assert.equal(policy(Lib.certificationBookingReadiness(Object.assign({}, ok, base), today)).ok, true);
  });
  test('the booking action loads the register first, and the page passes the flag', () => {
    assert.match(app, /if \(fw === 'iso42001' && !window\._docs\) \{ try \{ window\._docs = await Store\.listDocuments\(\)/);
    assert.match(app, /docsLoaded: !!window\._docs,/);
  });
});
