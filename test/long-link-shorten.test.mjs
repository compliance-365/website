// Long evidence links (Checkpoint 1.234.0). A client pasted a 257-character
// SharePoint link; SharePoint's one-line columns take 255, so the save was
// refused (with the Copy link advice) and Compliance365 got a "Sync issue"
// alert. Now a long Microsoft 365 link is first shortened by dropping its
// viewer and tracking settings, and a message written for the person shows
// as "Not saved", is not retried and is not sent as an error alert.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const L = require('../public/checkpoint/lib.js');
const store = readFileSync(new URL('../public/checkpoint/store.js', import.meta.url), 'utf8');
const app = readFileSync(new URL('../public/checkpoint/app.js', import.meta.url), 'utf8');

function balanced(at) {
  let i = store.indexOf('{', at), d = 0, j = i;
  for (; j < store.length; j++) { if (store[j] === '{') d++; else if (store[j] === '}') { d--; if (!d) break; } }
  return store.slice(i, j + 1);
}
const DEFS = Function('return ' + balanced(store.indexOf('var DEFS = {')))();
const checkTextLimits = Function('DEFS', 'window',
  store.slice(store.indexOf('  var TEXT_LIMIT = 255;'), store.indexOf('  async function addItem(')) + 'return checkTextLimits;')(DEFS, { CheckpointLib: L });

const base = 'https://mineguardai.sharepoint.com/:w:/r/sites/ISMS/_layouts/15/Doc.aspx?sourcedoc=%7B1234ABCD-1234-1234-1234-1234567890AB%7D&file=Information%20Security%20Policy.docx&action=default';
const noisy = base + '&mobileredirect=true&wdOrigin=TEAMS-MAGLEV.p2p_ns.rwc&wdExp=TEAMS-TREATMENT&wdhostclicktime=1733480000000';

test('a long SharePoint link loses its viewer and tracking settings, and keeps what names the file', () => {
  assert.ok(noisy.length > 255);
  assert.equal(L.shortenDocLink(noisy), base);
  assert.equal(L.shortenDocLink(base + '#page=2'), base + '#page=2');
  assert.equal(L.shortenDocLink('https://x.sharepoint.com/a.pdf?mobileredirect=true'), 'https://x.sharepoint.com/a.pdf');
});

test('only Microsoft 365 hosts are touched, and only the known settings', () => {
  const other = 'https://example.com/doc?mobileredirect=true&wdOrigin=x';
  assert.equal(L.shortenDocLink(other), other);
  const od = 'https://onedrive.live.com/?cid=ABC&id=ABC%21123&web=1&e=xyz&csf=1';
  assert.equal(L.shortenDocLink(od), od, 'cid, id, web, e and csf are kept');
  assert.equal(L.shortenDocLink('not a link'), 'not a link');
});

test('saving: a long link that shortens to fit is saved shortened; one that cannot is stopped with the advice', () => {
  const f = { EvidenceUrl: noisy };
  assert.doesNotThrow(() => checkTextLimits('ActionUpdates', f));
  assert.equal(f.EvidenceUrl, base);
  const stuck = 'https://contoso.sharepoint.com/:w:/r/sites/C/Doc.aspx?sourcedoc=%7B' + 'A'.repeat(220) + '%7D';
  assert.throws(() => checkTextLimits('ActionUpdates', { EvidenceUrl: stuck }),
    (e) => e.userFacing === true && /Copy link/.test(e.message) && /255/.test(e.message));
  assert.throws(() => checkTextLimits('Risks', { Title: 'x'.repeat(300) }), (e) => e.userFacing === true);
});

test('a link that already fits is saved exactly as pasted', () => {
  const f = { EvidenceUrl: 'https://x.sharepoint.com/a.pdf?mobileredirect=true' };
  checkTextLimits('ActionUpdates', f);
  assert.equal(f.EvidenceUrl, 'https://x.sharepoint.com/a.pdf?mobileredirect=true');
});

test('a message for the person shows as "Not saved" and is not sent as an error alert', () => {
  const warn = app.slice(app.indexOf('  function warn(e) {'), app.indexOf('/* ── Unsaved changes'));
  assert.match(warn, /if \(e && e\.userFacing\) \{ toastError\('<b>Not saved:<\/b> ' \+ esc\(e\.message\)\); return; \}/);
  assert.match(warn, /Sync issue[\s\S]*reportError\(e, 'warn'\)/);
});

test('the save guard does not retry a message for the person', async () => {
  let calls = 0;
  const fake = { addActionUpdate: async () => { calls++; const e = new Error('too long'); e.userFacing = true; throw e; } };
  L.createWriteGuard({ methods: ['addActionUpdate'], retryDelayMs: 0 }).wrap(fake);
  await assert.rejects(fake.addActionUpdate({ id: 'U1' }), /too long/);
  assert.equal(calls, 1);
});
