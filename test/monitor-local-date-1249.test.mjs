// The scheduled monitor's "today" (1.249.0). Azure Functions run in UTC,
// so before 10am Brisbane the monitor dated records the day before. The
// monitor now works out today in the organisation's time zone, set when
// it is deployed (CHECKPOINT_TIME_ZONE). The function is copied exactly
// from lib.js; this test compares the two copies.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const L = require('../public/checkpoint/lib.js');
const D = require('../public/checkpoint/azure/lib/localDate.js');
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

function fnText(src, name) {
  const start = src.indexOf('function ' + name + '(');
  assert.ok(start >= 0, name + ' not found');
  let depth = 0, i = src.indexOf('{', start);
  for (; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') { depth--; if (depth === 0) break; }
  }
  return src.slice(start, i + 1).split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
}

test('the monitor copy of todayInZone matches lib.js exactly', () => {
  assert.equal(fnText(read('public/checkpoint/azure/lib/localDate.js'), 'todayInZone'), fnText(read('public/checkpoint/lib.js'), 'todayInZone'));
});

test('today is the organisation\'s date, not the UTC date', () => {
  const morning = new Date('2026-12-08T21:30:00Z'); // 7:30am 9 Dec in Brisbane
  for (const f of [L.todayInZone, D.todayInZone]) {
    assert.equal(f('Australia/Brisbane', morning), '2026-12-09');
    assert.equal(f('Australia/Perth', morning), '2026-12-09');
    assert.equal(f('Europe/London', morning), '2026-12-08');
    assert.equal(f('', morning), '2026-12-09', 'no zone means Brisbane');
    assert.equal(f('Not/AZone', morning), '2026-12-09', 'a bad zone falls back to Brisbane');
    assert.equal(f('Australia/Brisbane', new Date('x')), '');
  }
  const was = process.env.CHECKPOINT_TIME_ZONE;
  try {
    process.env.CHECKPOINT_TIME_ZONE = 'Australia/Sydney';
    assert.equal(D.today(new Date('2026-12-08T13:30:00Z')), '2026-12-09'); // 12:30am Sydney (daylight time)
    delete process.env.CHECKPOINT_TIME_ZONE;
    assert.equal(D.today(new Date('2026-12-08T13:30:00Z')), '2026-12-08'); // 11:30pm Brisbane
  } finally {
    if (was === undefined) delete process.env.CHECKPOINT_TIME_ZONE; else process.env.CHECKPOINT_TIME_ZONE = was;
  }
});

test('no monitor function takes today from the UTC clock any more', () => {
  for (const fn of ['PostureMonitor', 'EvidenceSubmit', 'VendorQuestionnaireSubmit']) {
    const src = read('public/checkpoint/azure/' + fn + '/index.js');
    assert.doesNotMatch(src, /new Date\(\)\.toISOString\(\)\.slice\(0,\s*10\)/, fn + ' still uses the UTC date');
    assert.match(src, /require\('\.\.\/lib\/localDate'\)/, fn + ' should use lib/localDate');
  }
});

test('deployment sets the organisation\'s time zone', () => {
  const bicep = read('public/checkpoint/azure/main.bicep');
  assert.match(bicep, /param timeZone string = 'Australia\/Brisbane'/);
  assert.match(bicep, /name: 'CHECKPOINT_TIME_ZONE', value: timeZone/);
  const arm = JSON.parse(read('public/checkpoint/azure/azuredeploy.json'));
  assert.equal(arm.parameters.timeZone.defaultValue, 'Australia/Brisbane');
  assert.match(JSON.stringify(arm.resources), /CHECKPOINT_TIME_ZONE/);
  const p = L.monitorDeployParameters({ name: 'n', region: 'australiaeast', tenantId: 't', packageUrl: 'u', spHostname: 'h', spSitePath: '', timeZone: 'Australia/Perth' });
  assert.equal(p.timeZone.value, 'Australia/Perth');
  assert.equal(L.monitorDeployParameters({ name: 'n', region: 'r', tenantId: 't', packageUrl: 'u', spHostname: 'h' }).timeZone.value, 'Australia/Brisbane');
  for (const k of Object.keys(p)) assert.ok(arm.parameters[k], 'template has no parameter ' + k);
  assert.match(read('public/checkpoint/app.js'), /timeZone: \(function \(\) \{ try \{ return Intl\.DateTimeFormat\(\)\.resolvedOptions\(\)\.timeZone/);
});
