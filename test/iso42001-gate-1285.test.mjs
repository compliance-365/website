// The ISO 42001 certification booking gate checks AI things (Checkpoint
// 1.285.0). The ISO 27001 gate must give exactly the answers it did.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const L = require('../public/checkpoint/lib.js');
const today = '2026-12-23';
const aiRisk = { id: 'R1', status: 'Open', cat: 'AI Governance', treat: 'Mitigate', owner: 'A' };
const isRisk = { id: 'R2', status: 'Open', cat: 'Cyber', treat: 'Mitigate', owner: 'A' };
const sys = { name: 'Copilot', riskTier: 'Minimal', impactAssessmentStatus: 'Completed', lastReviewed: '2026-10-01' };
const base = { fw: 'iso42001', today, scopeStatement: 'AI use', soa: { applicable: 10, notStarted: 0, unjustified: 0 }, risks: [aiRisk], docs: [{ tplId: 'ai-policy', status: 'Approved' }], aiSystems: [sys], audits: [], reviews: [], actions: [] };
const label = (r, t) => r.checks.find((c) => c.label.includes(t));

describe('ISO 42001 gate', () => {
  test('a ready AIMS passes Stage 1', () => {
    assert.equal(L.certificationBookingReadiness(base).stage1.ok, true);
  });
  test('ISMS risks alone do not count as an AI risk assessment', () => {
    const r = L.certificationBookingReadiness(Object.assign({}, base, { risks: [isRisk] }));
    assert.equal(r.stage1.ok, false);
    assert.match(r.stage1.missing.join(' '), /AI risk assessment/);
  });
  test('needs an approved AI policy, a register and current impact assessments', () => {
    assert.match(L.certificationBookingReadiness(Object.assign({}, base, { docs: [{ tplId: 'ai-policy', status: 'Draft' }] })).stage1.missing.join(' '), /approved AI Policy/);
    assert.match(L.certificationBookingReadiness(Object.assign({}, base, { aiSystems: [] })).stage1.missing.join(' '), /AI systems register/);
    const r = L.certificationBookingReadiness(Object.assign({}, base, { aiSystems: [Object.assign({}, sys, { impactAssessmentStatus: 'In progress' })] }));
    assert.match(r.stage1.missing.join(' '), /impact assessments/);
    assert.equal(label(r, 'impact assessment').ok, false);
  });
  test('the impact assessment interval follows the setting', () => {
    const old = Object.assign({}, sys, { lastReviewed: '2026-02-01' });
    assert.equal(L.certificationBookingReadiness(Object.assign({}, base, { aiSystems: [old], reviewMonths: 6 })).stage1.ok, false);
    assert.equal(L.certificationBookingReadiness(Object.assign({}, base, { aiSystems: [old], reviewMonths: 12 })).stage1.ok, true);
  });
  test('wording says AIMS', () => {
    const r = L.certificationBookingReadiness(Object.assign({}, base, { scopeStatement: '' }));
    assert.ok(r.checks.some((c) => /^AIMS scope/.test(c.label)));
  });
});

describe('the ISO 27001 gate is unchanged', () => {
  const b = { today, scopeStatement: 'x', soa: { applicable: 5, notStarted: 0, unjustified: 0 }, risks: [isRisk], md: [], audits: [], reviews: [], actions: [] };
  test('ISMS wording, ISMS risks, no AI checks', () => {
    const r = L.certificationBookingReadiness(b);
    assert.equal(r.stage1.ok, true);
    assert.ok(r.checks.some((c) => c.label === 'ISMS scope statement written'));
    assert.ok(!r.checks.some((c) => /AI/.test(c.label)));
    assert.equal(L.certificationBookingReadiness(Object.assign({}, b, { risks: [aiRisk] })).stage1.ok, true, 'an AI-categorised risk still counts for ISO 27001');
  });
});
