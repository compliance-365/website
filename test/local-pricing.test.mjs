import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MODULES, FX, FX_RATE_DATE, localAmount, localPrice } from '../src/data/pricing.js';

test('local prices are the Australian prices converted and rounded to 100', () => {
  const m = MODULES.find((x) => x.id === 'iso27001');
  for (const code of Object.keys(FX)) {
    const n = localAmount(m.prices.micro, code);
    assert.equal(n % 100, 0);
    assert.ok(Math.abs(n - m.prices.micro * FX[code].rate) <= 50.0001, code);
  }
  assert.equal(localPrice(7000, 'USD'), 'US$4,500');
  assert.equal(localPrice(7000, 'GBP'), '£3,500');
  assert.equal(localPrice(7000, 'NZD'), 'NZ$8,400');
  assert.equal(localPrice(7000, 'SGD'), 'S$5,900');
  assert.match(FX_RATE_DATE, /2026/);
});

test('US, UK, NZ and SG pages show local prices with the rate date and a note on GST and AUD invoicing', () => {
  const site = readFileSync('src/data/site.js', 'utf8');
  for (const c of ['USD', 'GBP', 'NZD', 'SGD']) assert.match(site, new RegExp(`currency: '${c}'`));
  const page = readFileSync('src/pages/[region]/index.astro', 'utf8');
  assert.match(page, /FX_RATE_DATE/);
  assert.match(page, /No GST is added/);
  assert.match(page, /Invoices are issued in Australian dollars/);
});
