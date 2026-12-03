#!/usr/bin/env node
/* Refreshes public/checkpoint/fx-rates.json from the European Central
   Bank's free daily reference rates, before the site is built. Runs in
   the Deploy workflow (on every push to main and once each weekday), so
   Checkpoint reads the rates from its own site: the app never calls an
   outside service for them, and nothing about any client is sent
   anywhere. This script sends one plain GET to the ECB and nothing else.

   Never fails the build. If the fetch or the parse fails, the file that
   is already there (the last good rates, or the empty placeholder) is
   left as it is, and the app shows the date of whatever it has. */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Lib from '../public/checkpoint/lib.js';

const ECB_URL = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml';
const target = process.argv[2] || fileURLToPath(new URL('../public/checkpoint/fx-rates.json', import.meta.url));

try {
  const res = await fetch(ECB_URL, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const rates = Lib.ecbDailyXmlToRates(await res.text());
  if (!rates) throw new Error('the ECB file did not have every currency Checkpoint offers');
  writeFileSync(target, JSON.stringify(rates, null, 2) + '\n');
  console.log('fx-rates.json: ECB rates as at ' + rates.date, rates.rates);
} catch (e) {
  console.warn('fx-rates.json not refreshed (' + e.message + '); keeping the existing file.');
}
