// Customer security questionnaire helper (/security-questionnaire-help/).
// Rules pinned here: it never claims anything for the visitor, has nowhere
// to paste confidential text, promises no certificate or pass rate, and
// hard-codes no frequencies.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GROUPS, QUESTIONS, STATES, ASKED_OPTIONS, assess, pathway, summaryText, leadMessage, answerShape } from '../src/data/questionnaire-help.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const copy = JSON.stringify([QUESTIONS, STATES, ASKED_OPTIONS]) + ['yes', 'partly', 'no'].map(answerShape).join(' ') + ['questionnaire', 'iso27001', 'soc2', 'iso42001', 'unsure'].map((a) => pathway(a, { ai: 5 }).join(' ')).join(' ');
const alltext = copy;

test('every topic is complete, unique and in a known group', () => {
  const ids = new Set();
  for (const q of QUESTIONS) {
    assert.ok(!ids.has(q.id), `duplicate id ${q.id}`); ids.add(q.id);
    assert.ok(GROUPS.some((g) => g.id === q.group), q.id);
    for (const k of ['short', 'asked', 'means', 'fix', 'dont', 'refs']) assert.ok(q[k] && q[k].length > 5, `${q.id}.${k}`);
    assert.ok(q.evidence.length >= 1, q.id);
    assert.ok([1, 2, 3].includes(q.weight), q.id);
  }
  for (const g of GROUPS) assert.ok(QUESTIONS.some((q) => q.group === g.id), `empty group ${g.id}`);
});

test('no score, pass rate, guarantee or hard-coded frequency', () => {
  assert.doesNotMatch(alltext, /\b(guarantee|guaranteed|100%|pass rate|first time|first attempt)\b/i);
  assert.doesNotMatch(alltext, /\b(quarterly|annually|monthly|weekly|every (\d+|six|three|twelve) months)\b/i);
});

test('fix first is ordered by weight, then not-yet before partly', () => {
  const r = assess({ malware: 'no', mfa: 'partly', backup: 'no', policy: 'yes', logging: '' });
  assert.deepEqual(r.fixFirst.map((x) => x.q.id), ['backup', 'mfa', 'malware']);
  assert.deepEqual(r.counts, { yes: 1, partly: 1, no: 2, open: 1 });
  assert.equal(r.total, 5);
});

test('unknown ids are ignored and an empty pick gives an empty plan', () => {
  assert.equal(assess({ nope: 'no' }).total, 0);
  assert.equal(assess({}).total, 0);
});

test('answer shape never states a fact for the visitor', () => {
  for (const s of ['yes', 'partly', 'no']) assert.ok(answerShape(s).length > 40);
  assert.match(answerShape('no'), /\[date you control\]/);
  assert.match(answerShape('partly'), /\[gap\]/);
  assert.equal(answerShape(''), '');
});

test('certificate advice never promises a result and asks what the customer accepts', () => {
  for (const a of ['questionnaire', 'iso27001', 'soc2', 'iso42001', 'unsure', undefined]) {
    const t = pathway(a, assess({})).join(' ');
    assert.doesNotMatch(t, /you will (pass|be certified|get certified)/i);
  }
  assert.match(pathway('iso27001', assess({})).join(' '), /nobody can promise/);
  assert.match(pathway('unsure', assess({})).join(' '), /what the customer will accept/);
});

test('several AI topics point to ISO 42001 as an option, not a requirement', () => {
  const r = assess({ 'ai-use': 'no', 'ai-data': 'no', 'ai-risk': 'partly' });
  assert.equal(r.ai, 3);
  assert.match(pathway('questionnaire', r).join(' '), /ISO 42001 is a way to organise/);
  assert.equal(pathway('iso42001', r).length, 1);
});

test('copy text and lead message carry only topic names and the visitor\'s ticks', () => {
  const picked = { mfa: 'no', policy: 'yes' };
  const t = summaryText(picked, 'soc2');
  assert.match(t, /FIX FIRST/);
  assert.match(t, /GATHER THIS EVIDENCE/);
  const m = leadMessage(picked, 'soc2');
  assert.match(m, /Fix first \(1\): Multi-factor sign-in/);
  assert.match(m, /Can show it \(1\): Security policy/);
  assert.doesNotMatch(m, /TLS|restore test/, 'no guidance text is sent, only topic names');
});

test('page has no place to paste confidential text and says so', () => {
  const page = read('src/pages/security-questionnaire-help.astro');
  assert.doesNotMatch(page, /<textarea/i);
  assert.match(page, /do not paste your customer's questionnaire/i);
  // the only text inputs are the optional organisation field and the email
  const inputs = [...page.matchAll(/<input[^>]*type="(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(inputs)].sort(), ['checkbox', 'email', 'radio', 'text']);
  assert.equal(inputs.filter((t) => t === 'text').length, 1, 'only the optional organisation field takes typed text');
  assert.match(page, /Exactly what gets sent/);
  // the lead goes through the shared sender so GA4 counts it as a generate_lead
  assert.match(page, /c365SendLead/);
  assert.match(page, /leadType: 'questionnaire_help'/);
});

test('page is linked from the resources list and names no client', () => {
  assert.match(read('src/pages/resources/index.astro'), /security-questionnaire-help\//);
  assert.match(read('src/components/FreeResources.astro'), /security-questionnaire-help\//);
  assert.doesNotMatch(alltext + read('src/pages/security-questionnaire-help.astro'), /MineGuard|TLC|Landcom|RSHQ|Contrado|Redenlab/i);
});
