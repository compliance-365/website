// ISO 42001 content review (22 Dec 2026): the ISO 27001 -> 42001
// cross-maps agree with the 42001 pack both ways, and AI controls only
// show scan results that speak to them (not the information security
// policy check, the continuity plan check, and so on).
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
global.window = global.window || {};
window.CHECKPOINT_CONFIG = window.CHECKPOINT_CONFIG || { scopesProvision: [] };
require('../public/checkpoint/store.js');

const packUrl = new URL('../checkpoint-content/iso42001.json', import.meta.url);
const have = existsSync(packUrl);
const pack = have ? JSON.parse(readFileSync(packUrl, 'utf8')) : null;

// 42001 codes an ISO 27001 control's map names
const maps27001 = {};
window.FRAMEWORKS.iso27001.controls.forEach((c) => {
  const m = String(c.map || '').match(/ISO42001 ([\w.]+)(?: · ISO42001 ([\w.]+))?/);
  if (m) maps27001[c.code] = [m[1], m[2]].filter(Boolean);
});

describe('ISO 27001 controls name the right ISO 42001 controls', () => {
  test('event reporting, security testing and secure development', () => {
    assert.deepEqual(maps27001['A.6.8'], ['AI.3.3', 'AI.8.3']);
    assert.deepEqual(maps27001['A.8.29'], ['AI.6.2.4']);
    assert.deepEqual(maps27001['A.8.25'], ['AI.6.1.3']);
  });
  test('every 27001-side map is also on the 42001 control, and the codes exist', { skip: !have }, () => {
    const codes = new Map(pack.framework.controls.map((c) => [c.code, c.map || '']));
    Object.keys(maps27001).forEach((a) => maps27001[a].forEach((ai) => {
      assert.ok(codes.has(ai), a + ' maps to ' + ai + ', which is not an ISO 42001 control');
    }));
    // The pack's own 27001 references that store.js also holds
    ['A.6.8', 'A.8.29', 'A.8.25', 'A.5.2'].forEach((a) => {
      (maps27001[a] || []).forEach((ai) => {
        const m = codes.get(ai) || '';
        if (/ISO27001/.test(m)) assert.ok(m.includes(a), ai + ' should map back to ' + a + ' (has "' + m + '")');
      });
    });
  });
});

describe('AI controls show only scan results that speak to them', () => {
  test('no information security policy, continuity, supplier-wide or generic training check on AI guidance', { skip: !have }, () => {
    Object.keys(pack.guidance).forEach((code) => {
      (pack.guidance[code].checks || []).forEach((id) => {
        assert.ok(!['policy', 'bcp', 'training', 'riskyusers', 'sharing'].includes(id), code + ' shows "' + id + '", which does not evidence it');
        if (id === 'supplier') assert.equal(code, 'AI.10.3');
        if (id === 'alerts') assert.equal(code, 'AI.6.2.6');
      });
    });
  });
  test('AI.2.4 names no fixed review frequency', { skip: !have }, () => {
    assert.ok(!/annual|quarterly|monthly|every \d/i.test(pack.guidance['AI.2.4'].how));
  });
});
