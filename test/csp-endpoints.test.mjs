// Checkpoint's and the owner console's Content Security Policies name each
// AWS endpoint exactly, rather than allowing any API Gateway host in the
// region (security test, December 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const policy = (html) => /<meta http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(html)[1];
const connectSrc = (pol) => /connect-src ([^;]*)/.exec(pol)[1].split(/\s+/);

for (const page of ['public/checkpoint/index.html', 'public/owner/index.html']) {
  test(page + ': every AWS endpoint in config.js is allowed, by exact host, and no wildcard', () => {
    const allowed = connectSrc(policy(read(page)));
    assert.ok(!allowed.some((h) => /\*\.execute-api/.test(h)), 'wildcard execute-api host is back');
    const hosts = [...new Set([...read('public/checkpoint/config.js').matchAll(/https:\/\/[a-z0-9]+\.execute-api\.[a-z0-9-]+\.amazonaws\.com/g)].map((m) => m[0]))];
    assert.ok(hosts.length >= 5);
    for (const h of hosts) assert.ok(allowed.includes(h), h + ' missing from ' + page);
  });
}
