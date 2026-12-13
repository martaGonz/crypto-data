const assert = require('node:assert/strict');
const { snapshot, due } = require('./update-jpy');
const now = 1800000000;
const time = seconds => new Date(seconds * 1000).toISOString();
const rows = Array.from({ length: 250 }, (_, i) => ({
  id: ['bitcoin', 'ethereum'][i] || 'coin-' + i, name: 'Asset ' + i, symbol: 'c' + i,
  current_price: i + 1, last_updated: time(now - 40), price_change_percentage_24h: null
}));
rows[0].price_change_percentage_24h = -2.45;
rows[2].last_updated = time(now + 61);
rows[3].last_updated = time(now - 605);
rows[4].current_price = 0;
rows[5].id = 'bitcoin';
const result = snapshot(rows, now);
assert.equal(result.currency, 'jpy');
assert.equal(result.p.length, 246);
assert.deepEqual(result.p[0], ['bitcoin', 'C0', 'Asset 0', 1, now - 40, -2.45]);
assert.equal(result.p[1][5], null);
assert.throws(() => snapshot(rows.filter(row => row.id !== 'bitcoin'), now));
assert.throws(() => snapshot(rows.slice(0, 15), now));
assert.throws(() => snapshot(rows, now + 601));
assert.equal(due(result, now + 599), false);
assert.equal(due(result, now + 600), true);
console.log('JPY tests passed');
