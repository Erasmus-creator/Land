// Checks every bundled record, then tries every source link. Run: node tools/check_data.mjs [--links]
// With --links it writes data/status.json, which the Data status page shows. Exits with an error only when a record is broken.
import { writeFileSync } from 'node:fs';
import * as T from '../js/content.js'; import { ASK, DEPOSIT } from '../js/nav-data.js'; import { GUIDE, BENCH, HISTORY } from '../js/radar-data.js'; import { AUCTIONS, EVENTS } from '../js/desk-data.js'; import { STAGES } from '../js/score.js'; import { audit } from '../js/desk.js';
const bad = audit(T, { ask: ASK, guide: GUIDE, auctions: AUCTIONS, stages: STAGES.map(s => s[0]) }); bad.forEach(b => console.error('BROKEN', b));
const urls = [...new Set([...T.PROJECTS.flatMap(p => p.src), ...T.PRICES.map(p => p.src), ...T.LAW.flatMap(l => l.src), ...[...ASK.values()].map(a => a.src), ...GUIDE.map(g => g.src), ...AUCTIONS.flatMap(a => a.src), ...EVENTS.map(e => e.src), DEPOSIT.src, ...BENCH.map(b => b.src), ...HISTORY.flatMap(h => h.src)].map(s => s.url).concat(T.PORTALS.map(p => p.url)))];
console.log(`${bad.length} broken records, ${urls.length} links`);
if (process.argv.includes('--links')) {
  const failed = [], queue = [...urls];
  const one = async url => { try { const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'Mozilla/5.0 (link check for a land research site)' } }); if (r.status === 404 || r.status === 410 || r.status >= 500) failed.push({ url, why: String(r.status) }); } catch (e) { failed.push({ url, why: e.name }); } }; // 401, 403 and 429 mean the page exists but refuses robots, so they are not counted as failures
  await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) await one(queue.shift()); }));
  writeFileSync(new URL('../data/status.json', import.meta.url), JSON.stringify({ date: new Date().toISOString().slice(0, 10), checked: urls.length, failed }, null, 1)); console.log(`${failed.length} did not answer`);
}
process.exit(bad.length ? 1 : 0);
