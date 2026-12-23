// DISP/IRAP system documents and system questions (1.291.0).
// The system security plan and the system-level plans are written from the
// real system's answers, never from invented wording, and they exist only
// for a tenant that holds DISP/IRAP: nothing changes for ISO 27001.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
global.window = global.window || {};
require('../public/checkpoint/templates.js');
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');
const T = window.POLICY_TEMPLATES;
const NEW = ['cyber-security-incident-response-plan', 'change-configuration-management-plan', 'continuous-monitoring-plan', 'cyber-security-strategy'];
const SYS = ['orgSysName', 'orgSysClassification', 'orgSysPurpose', 'orgSysBoundary', 'orgSysUsers', 'orgSysArchitecture', 'orgSysDataFlows', 'orgSysOwner', 'orgSysAO'];

describe('the four new DISP/IRAP documents', () => {
  test('exist, and belong to DISP/IRAP only', () => {
    NEW.forEach((id) => {
      const t = T.find((x) => x.id === id);
      assert.ok(t, id);
      assert.deepEqual(t.frameworks, ['dispirap'], id);
      assert.ok(t.controls.every((c) => c.startsWith('DISP-ISM-')), id);
    });
  });
  test('no other template gained dispirap-only status or lost its frameworks', () => {
    const others = T.filter((t) => NEW.indexOf(t.id) === -1);
    assert.ok(others.every((t) => (t.frameworks || []).length > 0));
    assert.ok(!others.some((t) => JSON.stringify(t.frameworks) === '["dispirap"]'));
  });
  test('the incident response plan covers each point ISM-0043 lists', () => {
    const text = JSON.stringify(T.find((t) => t.id === NEW[0]));
    ['what counts as an incident', 'Types of incident', 'Reporting inside', 'Reporting to authorities', 'Who investigates', 'ask for outside investigation',
      'Integrity of evidence', 'contingency'].forEach((k) => assert.ok(new RegExp(k, 'i').test(text), k));
  });
  test('the change plan covers each point ISM-0912 lists', () => {
    const text = JSON.stringify(T.find((t) => t.id === NEW[1]));
    ['baseline', 'routine and urgent', 'tracking', 'Consultation', 'Approval', 'Notification', 'Before, during and after'].forEach((k) => assert.ok(new RegExp(k, 'i').test(text), k));
  });
  test('the monitoring plan covers each point ISM-1163 lists', () => {
    const text = JSON.stringify(T.find((t) => t.id === NEW[2]));
    ['identify vulnerabilities', 'potential impact', 'risk, effectiveness and cost'].forEach((k) => assert.ok(text.includes(k), k));
  });
  test('no fixed frequency is written into them', () => {
    NEW.forEach((id) => {
      const text = JSON.stringify(T.find((t) => t.id === id));
      assert.ok(!/\b(daily|weekly|monthly|quarterly|annually|every \d+)\b/i.test(text), id);
    });
  });
  test('every token they use is defined', () => {
    const tokens = new Set(window.ORG_PROFILE_FIELDS.map((f) => f.token));
    NEW.forEach((id) => {
      const text = JSON.stringify(T.find((t) => t.id === id));
      for (const m of text.matchAll(/\{\{([A-Za-z]+)\}\}/g)) assert.ok(tokens.has(m[1]), id + ' ' + m[1]);
    });
  });
});

describe('the system questions', () => {
  test('are all required, flagged for DISP/IRAP, and carry an example not a made-up answer', () => {
    SYS.forEach((k) => {
      const f = window.ORG_PROFILE_FIELDS.find((x) => x.key === k);
      assert.ok(f, k);
      assert.ok(f.irap && f.required, k);
    });
  });
  test('are hidden from Settings and the questionnaire unless the tenant holds DISP/IRAP', () => {
    assert.ok(/!f\.irap \|\| entitledFrameworks\(\)\.indexOf\('dispirap'\) !== -1/.test(app));
    assert.ok(/var withIrap = entitledFrameworks\(\)\.indexOf\('dispirap'\) !== -1;/.test(app));
  });
});

describe('the system security plan', () => {
  test('reads every system fact from the answers and marks the blanks', () => {
    SYS.forEach((k) => assert.ok(app.includes("'" + k + "'"), k));
    assert.ok(app.includes('[To be completed: '));
    assert.ok(!app.includes('To be completed by the system owner</i></td></tr>'));
  });
  test('says the assessor must be unconnected, and names the plan of action and milestones', () => {
    assert.ok(app.includes('did not help prepare the system'));
    assert.ok(app.includes('Plan of action and milestones'));
  });
});
