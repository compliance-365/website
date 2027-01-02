// The website "Ask AI" chat (lambda/chat.js) must know our current offers and
// must not promise things we can't back up. Facts come from public/chat-facts.json,
// built from the same data the pages use, so a website change reaches the chat.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildFacts } from '../src/data/chat-facts.js';
import { AI_READINESS_REVIEW as R, ISO27001_GAP_REVIEW as G } from '../src/data/offers.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const chat = read('lambda/chat.js');

test('published chat-facts.json is up to date (run: node scripts/build-chat-facts.mjs)', () => {
  assert.equal(JSON.parse(read('public/chat-facts.json')).facts, buildFacts());
});

test('saved fallback copy in lambda/chat.js is up to date (run: node scripts/build-chat-facts.mjs)', () => {
  assert.ok(chat.includes('const FALLBACK_FACTS = ' + JSON.stringify(buildFacts()) + ';'));
});

test('facts agree with the pages', () => {
  const page = read('src/pages/services/iso42001.astro');
  assert.ok(page.includes(`$${R.exGst.toLocaleString('en-US')} plus GST ($${R.incGst.toLocaleString('en-US')} including GST)`));
  assert.ok(page.includes(`up to ${R.upToPeople} people in scope`));
  const p27 = read('src/pages/services/iso27001.astro');
  assert.ok(p27.includes(`$${G.exGst.toLocaleString('en-US')} plus GST ($${G.incGst.toLocaleString('en-US')} including GST)`));
  assert.ok(p27.includes(`up to ${G.upToPeople} people in scope`));
  const f = buildFacts();
  assert.match(f, /ISO 27001 Gap Review/);
  assert.match(f, /AI Readiness Review/);
  assert.match(f, /Checkpoint is Compliance365's own compliance platform/);
  assert.match(f, /\$25k–\$40k under 50 staff/);
});

test('prompt keeps its safety rules and holds no hard-coded prices', () => {
  assert.match(chat, /Never say Compliance365 can share client references/);
  assert.match(chat, /__FACTS__/);
  assert.doesNotMatch(chat.split('// FACTS-START')[0], /\$25k–\$130k/);
});

test('handler reads facts from the live site, and falls back if it cannot', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'chat-'));
  const file = join(dir, 'chat.mjs');
  writeFileSync(file, chat);
  process.env.ANTHROPIC_API_KEY = 'test';
  const realFetch = globalThis.fetch;
  const run = async (factsOk, tag) => {
    let system = '';
    globalThis.fetch = async (url, opts) => {
      if (String(url).includes('chat-facts.json')) {
        if (!factsOk) throw new Error('down');
        return { ok: true, json: async () => ({ facts: '## Pricing signals LIVE-' + tag }) };
      }
      if (String(url).includes('anthropic')) { system = JSON.parse(opts.body).system; return { ok: true, json: async () => ({ content: [{ text: 'hi' }] }) }; }
      return { ok: true };
    };
    const { handler } = await import(file + '?' + tag);
    await handler({ headers: {}, body: JSON.stringify({ message: 'hello', history: [{ role: 'user', content: 'x' }] }), requestContext: { http: { sourceIp: tag } } });
    return system;
  };
  try {
    assert.match(await run(true, 'a'), /LIVE-a/);
    const fb = await run(false, 'b');
    assert.ok(fb.includes(buildFacts()));
  } finally { globalThis.fetch = realFetch; }
});
