// Monthly real-tenant scan test (scripts/real-tenant-scan.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { brokenChecks } from '../scripts/real-tenant-scan.mjs';

test('a missing result or an error note is broken; a licence gap is not', () => {
  const b = brokenChecks(
    { a: 'pass', b: 'manual', c: 'review' },
    { a: '', b: 'Requires Entra ID P2', c: 'Could not read directory roles: 403' },
    ['a', 'b', 'c', 'd']
  );
  assert.deepEqual(b.map((x) => x.id), ['c', 'd']);
});

test('the workflow is monthly, skips without secrets and opens one issue', () => {
  const wf = readFileSync(new URL('../.github/workflows/real-tenant-scan.yml', import.meta.url), 'utf8');
  assert.match(wf, /cron: "41 21 5 \* \*"/);
  assert.match(wf, /if: env\.TENANT_ID == ''/);
  assert.match(wf, /gh issue list[^\n]*--state open/);
  assert.doesNotMatch(wf, /method: 'POST'/);
});
