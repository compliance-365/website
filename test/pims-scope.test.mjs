// ISO 27001 + ISO 27701 together: when a tenant is licensed for ISO
// 27701, the one-sentence scope statement covers both management systems
// and names the PII role (ISO/IEC 27701 Clause 4.3), the scope document
// gains its privacy paragraphs, and the Clause 4.3 checklist only counts
// a scope that actually says so. A tenant without ISO 27701 sees none of it.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
global.window = global.window || {};
window.CHECKPOINT_CONFIG = window.CHECKPOINT_CONFIG || { scopesProvision: [] };
const Lib = require('../public/checkpoint/lib.js');
window.CheckpointLib = Lib;
require('../public/checkpoint/store.js');
require('../public/checkpoint/templates.js');
const { buildOrgContextDraft, piiRoleText, pimsScopeGaps, clauseChecklist, statementApplies, pendingMarker } = Lib;
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');

const answers = { services: 'residential aged care and home care services', businessUnits: 'all teams', locations: 'the Melbourne head office' };

describe('scope statement with ISO 27701', () => {
  test('without ISO 27701 the statement is unchanged', () => {
    const d = buildOrgContextDraft(Object.assign({ piiRole: 'controller' }, answers), {}, 'Acme Care');
    assert.equal(d.scopeStatement, 'The information security management system of Acme Care covering residential aged care and home care services, provided by all teams from the Melbourne head office, in accordance with the current Statement of Applicability.');
  });

  test('a PII controller gets one sentence covering both management systems and the role', () => {
    const d = buildOrgContextDraft(Object.assign({ piiRole: 'controller' }, answers), {}, 'Acme Care', { pims: true });
    assert.equal(d.scopeStatement, 'The information security and privacy information management system of Acme Care covering residential aged care and home care services and the processing of personal information as a PII controller, provided by all teams from the Melbourne head office, in accordance with the current Statements of Applicability.');
    assert.equal(d.scopeStatement.split('. ').length, 1, 'still one sentence');
  });

  test('processor and both roles are worded for who the processing is for', () => {
    assert.match(buildOrgContextDraft(Object.assign({ piiRole: 'processor' }, answers), {}, 'X', { pims: true }).scopeStatement, /on behalf of its customers as a PII processor/);
    const both = buildOrgContextDraft(Object.assign({ piiRole: 'both' }, answers), {}, 'X', { pims: true }).scopeStatement;
    assert.match(both, /as a PII controller and, on behalf of its customers, as a PII processor/);
  });

  test('an unanswered role is a to-be-completed marker, never a guessed role', () => {
    const d = buildOrgContextDraft(answers, {}, 'X', { pims: true });
    assert.ok(d.scopeStatement.includes(pendingMarker('PII controller, PII processor or both')));
    assert.doesNotMatch(d.scopeStatement.replace(pendingMarker('PII controller, PII processor or both'), ''), /controller|processor/);
  });

  test('a services answer ending in a full stop does not break the sentence', () => {
    const d = buildOrgContextDraft(Object.assign({}, answers, { services: 'home care.', piiRole: 'controller' }), {}, 'X', { pims: true });
    assert.match(d.scopeStatement, /covering home care and the processing/);
  });

  test('piiRoleText covers every questionnaire option', () => {
    const q = window.ORG_CONTEXT_QUESTIONS.find((x) => x.key === 'orgPiiRole');
    assert.ok(q && q.fw === 'iso27701', 'the role question is ISO 27701 only');
    q.options.forEach((o) => assert.doesNotMatch(piiRoleText(o.value), /To be completed/, o.value));
  });

  test('the questionnaire passes the ISO 27701 licence to the draft, and redrafts an untouched statement when ISO 27701 is added or removed', () => {
    assert.match(app, /var draftOpts = \{ pims: entitledFrameworks\(\)\.indexOf\('iso27701'\) !== -1 \};/);
    // 1.225.0: the unedited check lives in Lib.isUneditedOrgDraft, which
    // tries the previous answers' draft with and without ISO 27701.
    assert.match(app, /isUneditedOrgDraft\(existing, prop, answersPrev, prevPresets, orgName\)/);
    const prevOff = buildOrgContextDraft(answers, {}, 'X').scopeStatement;
    const prevOn = buildOrgContextDraft(answers, {}, 'X', { pims: true }).scopeStatement;
    assert.equal(Lib.isUneditedOrgDraft(prevOff, 'scopeStatement', answers, [], 'X'), true);
    assert.equal(Lib.isUneditedOrgDraft(prevOn, 'scopeStatement', answers, [], 'X'), true);
    assert.equal(Lib.isUneditedOrgDraft(prevOn + ' Edited.', 'scopeStatement', answers, [], 'X'), false);
  });

  test('only the ISO 27701 option changes the ISMS draft: every other part of Clause 4 is identical', () => {
    const a = Object.assign({ piiRole: 'both', itModel: 'msp', cloud: 'm365', climate: 'relevant', personalData: 'sensitive' }, answers);
    const off = buildOrgContextDraft(a, {}, 'X'), on = buildOrgContextDraft(a, {}, 'X', { pims: true });
    Object.keys(off).filter((k) => k !== 'scopeStatement').forEach((k) => assert.equal(on[k], off[k], k));
  });
});

describe('other frameworks held alongside', () => {
  test('ISO 42001 keeps its own AI management system scope, unchanged by ISO 27701', () => {
    const a = Object.assign({ piiRole: 'controller', ai: 'builds' }, answers);
    const aims = Lib.buildAimsContextDraft(a, [], 'X').aimsScopeStatement;
    assert.match(aims, /^The AI management system of X/);
    assert.doesNotMatch(aims, /PII|privacy information/);
    assert.doesNotMatch(buildOrgContextDraft(a, {}, 'X', { pims: true }).scopeStatement, /\bAI\b/);
  });

  test('the three ISO management systems are the only certifiable frameworks; the rest never change the scope statement', () => {
    assert.match(app, /var CERT_FRAMEWORKS = \['iso27001', 'iso27701', 'iso42001'\];/);
    const onlyPims = buildOrgContextDraft(answers, {}, 'X', { pims: true, soc2: true, essential8: true }).scopeStatement;
    assert.equal(onlyPims, buildOrgContextDraft(answers, {}, 'X', { pims: true }).scopeStatement);
  });
});

describe('pimsScopeGaps()', () => {
  test('an ISMS-only statement is missing the personal information and the role', () => {
    assert.deepEqual(pimsScopeGaps('The information security management system of X covering Y', 'controller'),
      ['the processing of personal information', 'the PII controller role']);
  });
  test('a drafted ISO 27701 statement has no gaps for any role', () => {
    ['controller', 'processor', 'both'].forEach((r) => {
      const st = buildOrgContextDraft(Object.assign({ piiRole: r }, answers), {}, 'X', { pims: true }).scopeStatement;
      assert.deepEqual(pimsScopeGaps(st, r), [], r);
    });
  });
  test('a statement that names the wrong role is caught', () => {
    assert.deepEqual(pimsScopeGaps('… the processing of personal information as a PII controller', 'both'), ['the PII processor role']);
  });
  test('no role answer is a gap even when the statement mentions personal information', () => {
    assert.deepEqual(pimsScopeGaps('… processing of personal information', ''), ['an answer to the PII controller or processor question']);
  });
});

describe('ISO 27701 Clause 4.3 checklist', () => {
  const docs = [{ tplId: 'isms-scope', status: 'Approved' }, { tplId: 'ropa-data-handling-procedure', status: 'Approved' }];
  const item = (settings) => clauseChecklist({ fw: 'iso27701', code: '4.3', docs, settings, md: [] }).items.find((i) => i.id === 'pii-scope');

  test('approved documents and a role answer are not enough while the scope statement is ISMS-only', () => {
    const i = item({ orgPiiRole: 'controller', orgScopeStatement: 'The information security management system of X covering Y.' });
    assert.notEqual(i.status, 'met');
    assert.match(i.note, /does not yet state/);
  });

  test('a scope statement naming the processing and the role meets it', () => {
    const st = buildOrgContextDraft(Object.assign({ piiRole: 'controller' }, answers), {}, 'X', { pims: true }).scopeStatement;
    assert.equal(item({ orgPiiRole: 'controller', orgScopeStatement: st }).status, 'met');
  });

  test('the gap points at the scope questions', () => {
    const f = Lib.clauseRequirementFixes({ status: 'open', gaps: [{ kind: 'record', id: 'pimsScope' }] }, {});
    assert.equal(f[0].action, 'App.orgProfileWizard');
  });

  test('ISO 27001 Clause 4.3 is unaffected', () => {
    assert.ok(!Lib.clauseRequirementsFor('iso27001', '4.3').some((r) => r.id === 'pii-scope'));
  });
});

describe('scope document privacy paragraphs', () => {
  const scope = window.POLICY_TEMPLATES.find((t) => t.id === 'isms-scope');
  const pims = scope.policyStatements.filter((s) => s.requiresFw === 'iso27701');

  test('the scope document carries the ISO 27701 paragraphs, gated on the licence', () => {
    assert.equal(pims.length, 3);
    assert.ok(pims.some((s) => s.rule.includes('{{register:piiRole}}')));
  });

  test('they appear only for a tenant licensed for ISO 27701', () => {
    pims.forEach((s) => {
      assert.equal(statementApplies(s, { __fws: ['iso27001'] }), false);
      assert.equal(statementApplies(s, {}), false, 'no framework list means not licensed');
      assert.equal(statementApplies(s, { __fws: ['iso27001', 'iso27701'] }), true);
    });
  });

  test('every other scope statement is unaffected by the framework list', () => {
    scope.policyStatements.filter((s) => !s.requiresFw).forEach((s) => assert.equal(statementApplies(s, { __fws: ['iso27001'] }), statementApplies(s, {})));
  });

  test('the app resolves the role token and gives documents the licensed frameworks', () => {
    assert.ok(app.includes("'{{register:piiRole}}'"));
    assert.match(app, /__fws: entitledFrameworks\(\)/);
  });
});
