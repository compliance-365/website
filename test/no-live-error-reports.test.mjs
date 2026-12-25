// A test browser can never reach the live error reporting address
// (test/helpers/no-live-reports.mjs, loaded by `npm test`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const pkg = JSON.parse(readFileSync(root + 'package.json', 'utf8'));

test('npm test and npm run test:robot both load the guard', () => {
  assert.match(pkg.scripts.test, /--import \.\/test\/helpers\/no-live-reports\.mjs/);
  assert.match(pkg.scripts['test:robot'], /--import \.\/test\/helpers\/no-live-reports\.mjs/);
});

test('a page that posts to the live reporting address is answered locally', { timeout: 60000 }, (t) => {
  const probe = `
    import { chromium } from 'playwright';
    import { blockedReports } from './test/helpers/no-live-reports.mjs';
    const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined });
    const p = await b.newPage();
    await p.setContent('<p>x</p>');
    const r = await p.evaluate(() => fetch('https://chlzljct24.execute-api.ap-southeast-2.amazonaws.com/default/Compliance365-Checkpoint-Error', { method: 'POST', body: '{}' }).then((x) => x.status).catch((e) => 'blocked ' + e));
    const c = await b.newContext(); const q = await c.newPage(); await q.setContent('<p>y</p>');
    const r2 = await q.evaluate(() => fetch('https://chlzljct24.execute-api.ap-southeast-2.amazonaws.com/default/Compliance365-Checkpoint-Error', { method: 'POST', body: '{}' }).then((x) => x.status).catch((e) => 'blocked ' + e));
    console.log(JSON.stringify({ r, r2, n: blockedReports.length }));
    await b.close();`;
  const run = spawnSync(process.execPath, ['--import', './test/helpers/no-live-reports.mjs', '--input-type=module', '-e', probe], { cwd: root, encoding: 'utf8' });
  if (/Executable doesn't exist|browserType\.launch|Cannot find package 'playwright'/.test(run.stderr || '')) return t.skip('no browser here');
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(JSON.parse(run.stdout.trim().split('\n').pop()), { r: 200, r2: 200, n: 2 });
});
