// Only one sign-in redirect may start, however many calls need a token at once
// (MineGuard, 11 Dec 2026: "interaction_in_progress" shown as a Sync issue on upload).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import CheckpointLib from '../public/checkpoint/lib.js';

function loadGraph() {
  const src = readFileSync(new URL('../public/checkpoint/graph.js', import.meta.url), 'utf8');
  const sandbox = { window: { CHECKPOINT_CONFIG: { clientId: '', scopesReadOnly: [] }, CheckpointLib }, setTimeout, btoa: (s) => Buffer.from(s, 'binary').toString('base64'), unescape, encodeURIComponent, console };
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { filename: 'graph.js' });
  return sandbox.window.Graph.__test;
}
const pending = (p) => Promise.race([p.then(() => 'settled', () => 'settled'), new Promise((r) => setTimeout(() => r('waiting'), 30))]);

test('several calls at once start one redirect and the rest wait (no token-less request)', async () => {
  const T = loadGraph();
  let redirects = 0;
  T.setMsalForTest({
    acquireTokenSilent: async () => { throw new Error('login_required'); },
    acquireTokenRedirect: async () => { redirects++; }
  }, { username: 'a@b.c' });
  const calls = [T.token(), T.token(), T.token()];
  for (const c of calls) assert.equal(await pending(c), 'waiting');
  assert.equal(redirects, 1);
});

test('another tab already signing in: plain "Not saved" message, not a sync fault', async () => {
  const T = loadGraph();
  T.setMsalForTest({
    acquireTokenSilent: async () => { throw new Error('login_required'); },
    acquireTokenRedirect: async () => { const e = new Error('interaction_in_progress: Interaction is currently in progress.'); e.errorCode = 'interaction_in_progress'; throw e; }
  });
  await assert.rejects(T.token(), (e) => e.userFacing === true && /Another Checkpoint window is signing in/.test(e.message));
});

test('a different redirect failure is still raised, and a later call may try again', async () => {
  const T = loadGraph();
  let n = 0;
  T.setMsalForTest({
    acquireTokenSilent: async () => { throw new Error('login_required'); },
    acquireTokenRedirect: async () => { n++; throw new Error('network down'); }
  });
  await assert.rejects(T.token(), /network down/);
  await assert.rejects(T.token(), /network down/);
  assert.equal(n, 2);
});
