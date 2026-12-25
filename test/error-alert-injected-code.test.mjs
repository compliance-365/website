// 25 Dec 2026: MineGuard's alert "Cannot read properties of undefined
// (reading 'value')" on the Statement of Applicability read "Probably a
// bug in Checkpoint", but its stack was one frame of code that is not in
// Checkpoint at all: "at window.__upd (<anonymous>:1:1055)", from a
// script run inside the page (an AI browser agent, an extension, or the
// console). Such an error is now emailed as low priority, "probably an
// outside script", with its stack shown. A Checkpoint error is not.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { shapeReport, errorAlertDue, errorAlertEmail, isInjectedCodeError, isOutsideScriptError, newAlertState } from '../lambda/report-error.js';

const T = '3a0e89b3-dfc5-414f-90e7-8bca1c504e38';
const rep = (o) => shapeReport(Object.assign({ tenantId: T, source: 'unhandledrejection', message: "Cannot read properties of undefined (reading 'value')", stack: "TypeError: Cannot read properties of undefined (reading 'value')\n    at window.__upd (<anonymous>:1:1055)", context: '{"view":"v-soa","tabOpenMinutes":81}', appVersion: '1.281.1' }, o));

describe('errors thrown by code that is not Checkpoint', () => {
  test('the MineGuard report of 25 Dec is recognised', () => {
    assert.equal(isInjectedCodeError(rep()), true);
    assert.equal(isOutsideScriptError(rep()), true);
  });
  test('a Checkpoint error is not: any frame naming a Checkpoint file keeps it a bug', () => {
    const ours = "TypeError: x\n    at renderSoa (https://www.compliance365.com.au/checkpoint/app.js:15731:22)";
    assert.equal(isInjectedCodeError(rep({ stack: ours })), false);
    const mixed = "TypeError: x\n    at window.__upd (<anonymous>:1:1055)\n    at App.setSt (https://www.compliance365.com.au/checkpoint/app.js:100:5)";
    assert.equal(isInjectedCodeError(rep({ stack: mixed })), false, 'our frame in the chain: could be ours');
    assert.equal(isInjectedCodeError(rep({ stack: mixed.replace('https://www.compliance365.com.au/checkpoint/app.js', 'app.js') })), false);
  });
  test('no stack, or a stack with no frames, is not called injected', () => {
    assert.equal(isInjectedCodeError(rep({ stack: '' })), false);
    assert.equal(isInjectedCodeError(rep({ stack: '@' })), false, 'Safari console error');
  });
  test('still emailed, once per 6 hours like any other error', () => {
    const s = newAlertState();
    assert.equal(errorAlertDue(rep(), 0, s), true);
    assert.equal(errorAlertDue(rep(), 1000, s), false);
  });
  test('the email is low priority, says outside script, and shows the stack', () => {
    const { subject, html } = errorAlertEmail(rep(), { name: 'mineguard-ai.com' });
    assert.match(subject, /^Low priority: /);
    assert.match(subject, /probably an outside script/);
    assert.match(html, /<b>Low<\/b>/);
    assert.match(html, /window\.__upd \(&lt;anonymous&gt;:1:1055\)/);
    assert.doesNotMatch(html, /Probably a bug in Checkpoint/);
    assert.match(html, /Probably an outside script/);
  });
  test('a Checkpoint error still says it is probably a bug, with no low-priority label', () => {
    const { subject, html } = errorAlertEmail(rep({ stack: 'TypeError: x\n    at renderSoa (https://www.compliance365.com.au/checkpoint/app.js:1:2)' }), { name: 'X' });
    assert.doesNotMatch(subject, /Low priority/);
    assert.doesNotMatch(html, /outside script/i);
  });
});
