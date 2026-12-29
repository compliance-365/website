// Writes public/chat-facts.json (read live by lambda/chat.js) and refreshes the
// saved fallback copy inside lambda/chat.js. Run: node scripts/build-chat-facts.mjs
import { writeFileSync, readFileSync } from 'node:fs';
import { buildFacts } from '../src/data/chat-facts.js';
const facts = buildFacts();
writeFileSync(new URL('../public/chat-facts.json', import.meta.url), JSON.stringify({ facts }, null, 2) + '\n');
const p = new URL('../lambda/chat.js', import.meta.url);
let s = readFileSync(p, 'utf8');
const re = /\/\/ FACTS-START\n[\s\S]*?\/\/ FACTS-END/;
if (!re.test(s)) throw new Error('markers missing in lambda/chat.js');
s = s.replace(re, () => `// FACTS-START\nconst FALLBACK_FACTS = ${JSON.stringify(facts)};\n// FACTS-END`);
writeFileSync(p, s);
console.log('chat facts written');
