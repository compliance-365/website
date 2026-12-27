// Tells IndexNow (Bing and others) which pages are new or have changed, so
// they are re-read soon after a release. Run by .github/workflows/indexing.yml
// after each deploy and once a night.
//
// It reads the LIVE sitemap, so it only announces pages that can be opened,
// and compares each page's <lastmod> with the last list it sent (a small JSON
// file kept in the workflow's cache). Unchanged pages are not sent again.
// With no earlier list, it sends pages changed in the last seven days.
//
// Best effort: a failure is logged and never fails the workflow. The saved
// list only moves on after IndexNow accepts, so the next run tries again.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const HOST = 'www.compliance365.com.au';
const KEY = 'e3b2b2f8b1e94b2bb94a62d02ad6e8b7'; // public by design: served at /<KEY>.txt
const FIRST_RUN_DAYS = 7;

/** { url: lastmod } for every page in a sitemap. lastmod is '' when missing. */
export function parseSitemap(xml) {
  const pages = {};
  for (const [, block] of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const url = block.match(/<loc>([^<]+)<\/loc>/)?.[1];
    if (url) pages[url] = block.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1] ?? '';
  }
  return pages;
}

/** URLs that are new or changed since `previous` (null when there is no earlier list). */
export function changedPages(current, previous, now = new Date()) {
  const cutoff = now.getTime() - FIRST_RUN_DAYS * 86_400_000;
  return Object.entries(current)
    .filter(([url, lastmod]) => (previous
      ? !Object.hasOwn(previous, url) || previous[url] !== lastmod
      : Date.parse(lastmod) >= cutoff))
    .map(([url]) => url);
}

export async function main(stateFile, fetchFn = fetch) {
  // The query string avoids a cached copy from before the deploy.
  const page = await fetchFn(`https://${HOST}/sitemap-0.xml?t=${Date.now()}`);
  if (!page.ok) throw new Error(`sitemap returned ${page.status}`);
  const current = parseSitemap(await page.text());
  if (!Object.keys(current).length) throw new Error('sitemap contained no pages');

  const previous = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, 'utf8')) : null;
  const urlList = changedPages(current, previous);
  if (urlList.length) {
    console.log(`IndexNow: sending ${urlList.length} new or changed page(s)\n${urlList.join('\n')}`);
    const res = await fetchFn('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList }),
    });
    console.log(`IndexNow: response ${res.status}`);
    if (!res.ok) throw new Error(`IndexNow returned ${res.status}`);
  } else {
    console.log('IndexNow: no pages have changed, nothing to send');
  }
  writeFileSync(stateFile, JSON.stringify(current));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await main(process.argv[2] ?? '.indexnow-state.json');
  } catch (e) {
    console.log(`::warning::IndexNow: not sent, will try again next run: ${e?.message ?? e}`);
  }
}
