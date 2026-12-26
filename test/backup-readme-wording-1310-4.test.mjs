// 1.310.4: the README inside every backup zip (Back up now and the weekly
// Azure monitor) says plainly that the zip is a reference copy, not a restore
// point, and the two copies of the text are identical.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const block = (src) => { const a = src.indexOf("'About restoring:'"); const b = src.indexOf("'Record counts: '"); return a < 0 || b < 0 ? '' : src.slice(a, b); };
const app = read('public/checkpoint/lib.js'), monitor = read('public/checkpoint/azure/lib/backup.js');

test('both README texts say reference copy, not a restore point, and match each other', () => {
  assert.ok(block(app).length > 100, 'lib.js has the About restoring text');
  assert.equal(block(monitor), block(app));
  assert.match(block(app), /not a restore point/);
  assert.match(block(app), /Recycle Bin or your SharePoint version history|Recycle Bin or its version history/);
  assert.match(block(app), /restore tool with you; it never deletes anything\. It cannot restore SharePoint files, the privacy register and privacy requests, audit requests, policy drafts, the activity log or Microsoft 365 check history/);
});
test('nothing still promises a full restore from the zip', () => {
  for (const src of [app, monitor]) assert.doesNotMatch(src, /For a full restore of every register/);
  assert.doesNotMatch(read('public/checkpoint/azure/README.md'), /a README saying how to restore/);
});
test('Settings and the security answer call a backup a reference copy', () => {
  assert.match(read('public/checkpoint/index.html'), /not a restore point: a lost record is recovered from your SharePoint Recycle Bin/);
  assert.match(read('src/data/checkpoint-security-answers.json'), /A backup is a reference copy, not a restore point/);
  assert.match(read('src/data/checkpoint-security-answers.json'), /put most other register records back.*It cannot restore SharePoint files, the privacy register/);
  assert.match(read('public/checkpoint/index.html'), /put most other register records back with you using a restore tool \(not SharePoint files, the privacy register/);
});
