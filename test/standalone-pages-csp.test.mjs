// evidence.html and vendor-questionnaire.html are opened from emailed links
// by people outside Checkpoint, and they render data from whichever
// *.azurewebsites.net host the link names. Each carries its own Content
// Security Policy that allows only its one inline script, by hash, so an
// injected handler or script cannot run even if a value slips past esc().
// Editing the inline script means updating the hash in the page's policy;
// this test prints the value to use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const PAGES = ['evidence.html', 'vendor-questionnaire.html'];
const read = (p) => readFileSync(new URL('../public/checkpoint/' + p, import.meta.url), 'utf8');
const policyOf = (html) => {
  const m = /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/.exec(html);
  return m ? m[1] : null;
};

for (const page of PAGES) {
  test(page + ': its policy allows exactly its own inline script, by hash', () => {
    const html = read(page);
    const policy = policyOf(html);
    assert.ok(policy, 'no Content-Security-Policy meta tag');
    const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)].map((m) => m[1]);
    assert.equal(scripts.length, 1, 'expected one inline script');
    assert.equal((html.match(/<script\b/gi) || []).length, 1, 'no other script tags');
    const hash = "'sha256-" + createHash('sha256').update(scripts[0], 'utf8').digest('base64') + "'";
    const scriptSrc = /script-src ([^;]*)/.exec(policy)[1].trim();
    assert.equal(scriptSrc, hash, 'update script-src in ' + page + ' to ' + hash);
  });

  test(page + ': the policy is strict and comes before the script', () => {
    const html = read(page);
    const policy = policyOf(html);
    assert.match(policy, /default-src 'none'/);
    assert.match(policy, /connect-src https:\/\/\*\.azurewebsites\.net(;|$)/);
    assert.match(policy, /base-uri 'none'/);
    assert.match(policy, /form-action 'none'/);
    assert.doesNotMatch(/script-src ([^;]*)/.exec(policy)[1], /unsafe|https?:|\*/);
    assert.ok(html.indexOf('Content-Security-Policy') < html.search(/<script\b/i));
  });
}

test('vendor-questionnaire.html drops question ids that are not plain identifiers', () => {
  const html = read('vendor-questionnaire.html');
  assert.match(html, /var SAFE_ID = \/\^\[A-Za-z0-9_-\]\{1,64\}\$\/;/);
  // every id written into markup is also escaped, as a second layer
  const raw = [...html.matchAll(/'[^']*="[^"']*' \+ q\.id \+/g)];
  assert.deepEqual(raw.map((m) => m[0]), []);
});
