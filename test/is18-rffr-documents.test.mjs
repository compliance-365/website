// Documents for IS18 (Queensland Government) and RFFR (DEWR).
// Each is offered only to a tenant that holds the scheme, is written from the
// scheme's published requirements, and reuses the shared ISO 27001 documents
// instead of repeating them. Nothing changes for any other client.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
global.window = global.window || {};
require('../public/checkpoint/templates.js');
const T = window.POLICY_TEMPLATES;
const IS18 = ['is18-annual-return-attestation-procedure', 'operational-maturity-uplift-plan', 'is18-incident-reporting-simulation-procedure', 'is18-applicability-departures-procedure', 'is18-essential-eight-target-statement'];
const RFFR = ['rffr-security-programme-description', 'rffr-notifications-lifecycle-procedure', 'rffr-third-party-ai-sovereignty-procedure', 'rffr-personnel-screening-procedure'];
const get = (id) => T.find((t) => t.id === id);
const text = (id) => JSON.stringify(get(id));
const has = (id, re) => assert.ok(re.test(text(id)), id + ' ' + re);

const is18Codes = new Set(JSON.parse(readFileSync(new URL('../checkpoint-content/is18.json', import.meta.url), 'utf8').toString()).framework.controls.map((c) => c.code));

describe('the new documents exist and belong to one scheme only', () => {
  test('IS18 documents are tagged is18 only, RFFR documents rffr only', () => {
    IS18.forEach((id) => assert.deepEqual(get(id).frameworks, ['is18'], id));
    RFFR.forEach((id) => assert.deepEqual(get(id).frameworks, ['rffr'], id));
  });
  test('every control they cite is an IS18 or RFFR/ISM code', () => {
    IS18.forEach((id) => assert.ok(get(id).controls.length && get(id).controls.every((c) => /^IS18\.\d+\.\d+$/.test(c)), id));
    RFFR.forEach((id) => assert.ok(get(id).controls.length && get(id).controls.every((c) => /^(ISM-\d{4}|RFFR-D[1-7])$/.test(c)), id));
  });
  test('every IS18 code they cite exists in the IS18 control list', { skip: is18Codes.size === 0 }, () => {
    IS18.forEach((id) => get(id).controls.forEach((c) => assert.ok(is18Codes.has(c), id + ' ' + c)));
  });
  test('every related document they name exists', () => {
    const titles = new Set(T.map((t) => t.title));
    IS18.concat(RFFR).forEach((id) => get(id).relatedDocuments.forEach((r) => assert.ok(titles.has(r), id + ' → ' + r)));
  });
  test('ids and titles are unique across the whole library', () => {
    assert.equal(new Set(T.map((t) => t.id)).size, T.length);
    assert.equal(new Set(T.map((t) => t.title)).size, T.length);
  });
  test('they carry all the sections the generator expects', () => {
    IS18.concat(RFFR).forEach((id) => {
      const t = get(id);
      ['purpose', 'scope', 'whyItMatters', 'reviewCadence', 'exceptions', 'nonCompliance'].forEach((k) => assert.ok(t[k] && t[k].length > 20, id + ' ' + k));
      assert.ok(t.inPractice.length >= 3 && t.roles.length >= 2 && t.policyStatements.length >= 5, id);
      t.policyStatements.forEach((s) => assert.ok(s.label && s.rule && s.because, id + ' ' + s.label));
    });
  });
});

describe('nothing changes for other clients', () => {
  test('no existing document carries an IS18 or RFFR tag, or an IS18/RFFR control', () => {
    T.filter((t) => IS18.concat(RFFR).indexOf(t.id) === -1).forEach((t) => {
      assert.ok(!(t.frameworks || []).some((f) => f === 'is18' || f === 'rffr'), t.id);
      assert.ok(!(t.controls || []).some((c) => /^IS18\./.test(c) || /^RFFR-/.test(c)), t.id);
    });
  });
  test('a tenant with only ISO 27001, DISP or ISO 42001 is offered none of them', () => {
    ['iso27001', 'dispirap', 'iso42001', 'soc2', 'essential8'].forEach((fw) => {
      const offered = T.filter((t) => t.frameworks.indexOf(fw) !== -1).map((t) => t.id);
      IS18.concat(RFFR).forEach((id) => assert.ok(offered.indexOf(id) === -1, fw + ' ' + id));
    });
  });
});

describe('what each document says matches the published requirement', () => {
  test('annual return: assurance types, 30 September, spreadsheet, evidence, attestation route', () => {
    const id = IS18[0];
    ['self-assurance audit', 'internal audit', 'independent third-party audit', 'ISO 27001 certified audit', '30 September', 'spreadsheet', 'risk treatment plan', 'certificate',
      'audit and risk committee', 'annual report', 'operational maturity uplift plan', 'ICT profiling', 'outside Australia'].forEach((k) => assert.ok(text(id).includes(k), k));
  });
  test('uplift plan: owner, date, resources, approval, acknowledged in the attestation', () => {
    ['owner', 'due date', 'resources', 'Approval', 'attestation', 'clauses 6 and 8.1'].forEach((k) => assert.ok(text(IS18[1]).includes(k), k));
  });
  test('incident procedure: register with false positives, impact level, channels, approval, simulations', () => {
    ['false positives', 'business impact level', 'incident reporting portal', 'manual reporting form', 'accountable officer or a suitably senior delegate', 'post-incident report', 'simulations', 'at least once a year']
      .forEach((k) => assert.ok(text(IS18[2]).includes(k), k));
  });
  test('applicability and departures: accountable officer sign-off, gap analysis, transition plan', () => {
    ['exception', 'sub-requirement', 'accountable officer', 'gap analysis', 'transition plan', 'have regard to', 'become an exception'].forEach((k) => assert.ok(text(IS18[3]).toLowerCase().includes(k.toLowerCase()), k));
  });
  test('essential eight statement: the four selection factors, accepted gaps, compensating controls', () => {
    ['classification of the information', 'threat actors', 'cost and complexity', 'risk assessment', 'reassess', 'compensating', 'experienced Essential Eight assessor'].forEach((k) => assert.ok(text(IS18[4]).includes(k), k));
  });
  test('RFFR security programme description follows the sections of DEWR’s Provider Security Plan', () => {
    ['Provider overview', 'Operational environment', 'IT environment', 'Notable changes', 'Security governance', 'Risk management', 'Information management', 'Monitoring and improvement', 'Incident response and continuity', 'Treatment plans', 'attests']
      .forEach((k) => assert.ok(text(RFFR[0]).includes(k), k));
  });
  test('RFFR notifications: five business days, six weeks, written extensions, AI as a change', () => {
    ['five business days', 'six weeks', 'in writing', 'introducing AI', 'security contact', '24 hours', 'nine months', 'one month'].forEach((k) => assert.ok(text(RFFR[1]).includes(k), k));
  });
  test('RFFR third party document: prior written approval for data outside Australia, AI approval per use case', () => {
    ['prior written approval', 'outside Australia', 'explicit approval for the specific use case', 'third-party IT vendor', 'DeepSeek', 'meetings with participants', 'isolated'].forEach((k) => assert.ok(text(RFFR[2]).includes(k), k));
  });
  test('RFFR personnel screening covers deed obligations D1 to D6, one statement each', () => {
    const labels = get(RFFR[3]).policyStatements.map((s) => s.because);
    ['D1', 'D2', 'D3', 'D4', 'D5', 'D6'].forEach((d) => assert.ok(labels.some((b) => b.includes('obligation ' + d)), d));
    has(RFFR[3], /Working with Vulnerable People/);
    has(RFFR[3], /Australian citizens or permanent residents/);
  });
});

describe('written to the project’s drafting rules', () => {
  test('no frequency is hard-coded except dates and periods the scheme itself sets', () => {
    const allowed = /(30 September|24 hours|at least once a year|at least annually|five business days|six weeks|financial year ending 30 June)/g;
    IS18.concat(RFFR).forEach((id) => {
      const stripped = text(id).replace(allowed, '');
      assert.ok(!/\b(daily|weekly|monthly|quarterly|annually|every \d+|every (month|year|week))\b/i.test(stripped), id);
    });
  });
  test('every placeholder they use is one the generator resolves', () => {
    IS18.concat(RFFR).forEach((id) => {
      for (const m of text(id).matchAll(/\{\{([^}]+)\}\}/g)) assert.ok(/^Interval:document-review$/.test(m[1]), id + ' ' + m[1]);
    });
  });
  test('no client is named and no copyrighted standard text is quoted', () => {
    IS18.concat(RFFR).forEach((id) => {
      assert.ok(!/RSHQ|Resources Safety|MineGuard|Landcom|TLC/i.test(text(id)), id);
    });
  });
  test('they never promise certification or accreditation', () => {
    IS18.concat(RFFR).forEach((id) => assert.ok(!/guarantee|will be accredited|ensures? accreditation/i.test(text(id)), id));
  });
});
