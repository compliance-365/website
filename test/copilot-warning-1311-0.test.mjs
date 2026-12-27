// 1.311.0: the Copilot setting says who can read the briefing. The briefing is
// a Word file in the Checkpoint SharePoint site, so anyone who can open the
// site can read it, including the top risks. Wording only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public', 'checkpoint');
const app = readFileSync(join(dir, 'app.js'), 'utf8');
const row = app.slice(app.indexOf('function renderCopilotRow()'), app.indexOf('"How an attacker could get in" (lib attackPaths)'));

test('Copilot setting warns who can read the briefing, whether the switch is on or off', () => {
  const warn = row.indexOf('Anyone who can open that site can read it, including your top risks.');
  assert.ok(warn > 0, 'warning present');
  assert.ok(warn < row.indexOf("(on ? '<p class=\"src\""), 'warning sits above the on-only part, so it shows before switching on');
  assert.match(row, /Word file in your Checkpoint SharePoint site/);
});
