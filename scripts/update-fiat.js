const fs = require('node:fs');

const file = 'docs/fiat-usd.json';
const source = 'https://api.frankfurter.dev/v2/rates?base=USD';
const fiat = new Set(Intl.supportedValuesOf('currency').filter(code =>
  !code.startsWith('X') || ['XAF', 'XCD', 'XCG', 'XOF', 'XPF'].includes(code)
));

function snapshot(rows, now = new Date()) {
  if (!Array.isArray(rows)) throw new Error('Invalid list of fiat rates');
  const rates = { USD: { rate: 1 } };
  for (const row of rows) {
    if (row.base !== 'USD' || row.quote === 'USD' || !fiat.has(row.quote)) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date) || !Number.isFinite(row.rate) || row.rate <= 0) continue;
    const age = now.getTime() - Date.parse(row.date);
    if (!Number.isFinite(age) || age < -86400000 || age > 10 * 86400000) continue;
    if (!rates[row.quote] || rates[row.quote].date < row.date) {
      rates[row.quote] = { rate: row.rate, date: row.date };
    }
  }
  if (Object.keys(rates).length < 20 || !rates.EUR || !rates.GBP || !rates.JPY) {
    throw new Error('Incomplete fiat rates');
  }
  return {
    base: 'USD',
    updatedAt: Math.floor(now.getTime() / 1000),
    rates: Object.fromEntries(Object.entries(rates).sort(([a], [b]) => a.localeCompare(b, 'en'))),
  };
}

async function update() {
  const seed = process.argv[2];
  if (!seed && fs.existsSync(file)) {
    const previous = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (Date.now() / 1000 - previous.updatedAt < 6 * 3600) return;
  }
  const rows = seed ? JSON.parse(fs.readFileSync(seed, 'utf8')) : await request();
  const next = snapshot(rows);
  fs.writeFileSync(file + '.tmp', JSON.stringify(next) + '\n');
  fs.renameSync(file + '.tmp', file);
  console.log('USD reference rates:', Object.keys(next.rates).length);
}

async function request() {
  const response = await fetch(source, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error('Frankfurter HTTP ' + response.status);
  return response.json();
}

module.exports = { snapshot };
if (require.main === module) update().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
