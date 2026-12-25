// Keeps every test browser away from Compliance365's live error
// reporting address. Loaded for every test file by `npm test`
// (node --import). Until 25 Dec 2026 only the robot user blocked that
// address, so any other test that opened the app and hit a warning sent
// a real report to the live Lambda: about 1,500 "Unknown tenant" reports
// from 127.0.0.1 in the owner console's Errors tab.
//
// Each context a test opens gets a default route that answers the
// reporting address (execute-api) with an empty 200 and counts it.
// A test's own page.route() still wins, because Playwright tries the
// page's routes before the context's.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let pw = null;
try { pw = require('playwright'); } catch (e) { /* no browser tests in this run */ }

export const blockedReports = [];
const LIVE = /execute-api\..*\.amazonaws\.com/;

async function guard(ctx) {
  await ctx.route(LIVE, (route) => {
    blockedReports.push(route.request().url());
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  return ctx;
}

if (pw && pw.chromium && !pw.chromium.__noLiveReports) {
  const launch = pw.chromium.launch.bind(pw.chromium);
  pw.chromium.launch = async function (...a) {
    const browser = await launch(...a);
    const newContext = browser.newContext.bind(browser);
    browser.newContext = async (...b) => guard(await newContext(...b));
    const newPage = browser.newPage.bind(browser);
    browser.newPage = async (...b) => {
      const page = await newPage(...b);
      await guard(page.context());
      return page;
    };
    return browser;
  };
  Object.defineProperty(pw.chromium, '__noLiveReports', { value: true });
}
