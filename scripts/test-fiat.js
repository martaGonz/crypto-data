const assert = require('node:assert/strict');
const { test } = require('node:test');
const { snapshot } = require('./update-fiat');

const now = new Date('2026-12-20T12:00:00Z');
const row = (quote, rate = 2, date = '2026-12-19', base = 'USD') => ({ quote, rate, date, base });
const codes = 'EUR GBP JPY AED AUD CAD CHF CLP CNY COP CZK DKK HKD HUF IDR ILS INR KRW MAD MXN'.split(' ');

test('filters the feed to fiat, keeps the newest USD quote and retains source dates', () => {
  const { base, rates } = snapshot([
    ...codes.map(code => row(code)),
    row('EUR', 0.8, '2026-12-20'),
    row('EUR', 0.5, '2026-12-18'),
    row('ZAR', 0),
    row('THB', 5, '2026-12-01'),
    row('PLN', 5, '2026-12-19', 'CAD'),
    row('BTC'),
    row('XAU'),
    row('XOF'),
  ], now);
  assert.equal(base, 'USD');
  assert.deepEqual(rates.USD, { rate: 1 });
  assert.deepEqual(rates.EUR, { rate: 0.8, date: '2026-12-20' });
  assert.equal(rates.XOF.rate, 2);
  for (const code of ['ZAR', 'THB', 'PLN', 'BTC', 'XAU']) assert.equal(rates[code], undefined);
});

test('rejects incomplete updates so the previous file stays available', () => {
  assert.throws(() => snapshot([row('USD'), row('EUR')], now), /Incomplete/);
});
