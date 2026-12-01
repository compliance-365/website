// Monthly ISM release check (scripts/check-ism-release.mjs and
// .github/workflows/ism-release.yml).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { latestIsmTag, ismBehind } from '../scripts/check-ism-release.mjs';

test('the newest tag wins by version, not by listing order', () => {
  const tags = 'a\trefs/tags/v2026.09.4\nb\trefs/tags/v2025.12.9\nc\trefs/tags/v2026.10.2^{}\nd\trefs/tags/not-a-release\n';
  assert.equal(latestIsmTag(tags), '2026.10.2');
  assert.equal(latestIsmTag(''), null);
});

test('behind only when a later year or month is out', () => {
  assert.equal(ismBehind('2026.09.4', '2026.09.30'), false);
  assert.equal(ismBehind('2026.09.4', '2026.12.1'), true);
  assert.equal(ismBehind('2026.09.4', '2027.03.1'), true);
  assert.equal(ismBehind(null, '2026.12.1'), false);
});

test('the workflow runs monthly, reads the content repo and opens one issue', () => {
  const wf = readFileSync(new URL('../.github/workflows/ism-release.yml', import.meta.url), 'utf8');
  assert.match(wf, /cron: "23 22 3 \* \*"/);
  assert.match(wf, /repository: compliance-365\/Checkpoint-Content/);
  assert.match(wf, /issues: write/);
  assert.match(wf, /gh issue list[^\n]*--state open/);
});
