// Crypton Japan. One optional request in the existing scheduled run.
// Never use the international feed's API key or write any of its files.
const fs = require('node:fs');
const { gzipSync } = require('node:zlib');
const file = 'docs/jpy.json';
const source = 'https://api.coingecko.com/api/v3/coins/markets?vs_currency=jpy&order=market_cap_desc&per_page=250&page=1&sparkline=false';

function snapshot(rows, now) {
  if (!Array.isArray(rows)) throw new Error('Missing market list');
  const seen = new Set();
  const p = [];
  for (const row of rows) {
    if (!row) continue;
    const { id, symbol, name, current_price: price, last_updated, price_change_percentage_24h: change } = row;
    const stamp = Math.floor(Date.parse(last_updated) / 1000);
    if (typeof id !== 'string' || !/^[a-z0-9_-]+$/i.test(id) || seen.has(id) ||
        typeof symbol !== 'string' || !symbol || typeof name !== 'string' || !name ||
        !Number.isFinite(price) || price <= 0 || !Number.isFinite(stamp) ||
        stamp > now + 60 || now - stamp > 600) continue;
    seen.add(id);
    p.push([id, symbol.toUpperCase(), name, price, stamp,
      Number.isFinite(change) ? Number(change.toFixed(5)) : null]);
    if (p.length === 250) break;
  }
  if (p.length < 200 || !seen.has('bitcoin') || !seen.has('ethereum')) {
    throw new Error('Incomplete or stale JPY list');
  }
  return { currency: 'jpy', t: now, p };
}

function due(previous, now) {
  return !previous || Math.floor(previous.t / 600) !== Math.floor(now / 600);
}

async function update() {
  const time = () => Math.floor(Date.now() / 1000);
  const previous = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  if (!due(previous, time())) return;
  const res = await fetch(source, { signal: AbortSignal.timeout(12000), redirect: 'error' });
  if (!res.ok) throw new Error('JPY HTTP ' + res.status);
  const data = snapshot(await res.json(), time());
  const encoded = JSON.stringify(data);
  const bytes = gzipSync(encoded).length;
  if (bytes > 14000) throw new Error('Oversized JPY feed');
  fs.writeFileSync(file + '.tmp', encoded);
  fs.renameSync(file + '.tmp', file);
  console.log('JPY', data.p.length, 'assets, gzip bytes:', bytes);
}

if (require.main === module) {
  update().catch(err => {
    fs.rmSync(file + '.tmp', { force: true });
    console.warn('::warning::Keeping previous JPY snapshot. ' + err.message);
    process.exitCode = 1;
  });
}
module.exports = { snapshot, due };
