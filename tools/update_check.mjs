// Weekly check. Opens each source page, notes which ones carry new wording, and writes data/status.json and data/watch.json.
// It never edits a record. A person reads the listed pages and changes the data by hand.
// Run: node tools/update_check.mjs [--dry]
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as T from '../js/content.js'; import { ASK, DEPOSIT } from '../js/nav-data.js'; import { GUIDE, BENCH, HISTORY } from '../js/radar-data.js'; import { AUCTIONS, EVENTS } from '../js/desk-data.js'; import { STAGES } from '../js/score.js'; import { audit, register } from '../js/desk.js'; import { MAPS, problems } from '../js/maps-data.js';
import { lines, compare, allowed, summary } from './watch.mjs';
const at = f => new URL('../data/' + f, import.meta.url), read = (f, d) => { try { return JSON.parse(readFileSync(at(f), 'utf8')); } catch { return d; } }, dry = process.argv.includes('--dry');
const bad = [...audit(T, { ask: ASK, guide: GUIDE, auctions: AUCTIONS, stages: STAGES.map(s => s[0]) }), ...problems(MAPS)]; if (bad.length) { bad.forEach(b => console.error('BROKEN', b)); process.exit(1); } // stop before touching the last good files
const R = register([['Projects', T.PROJECTS.flatMap(p => p.src)], ['Auction prices', T.PRICES.map(p => p.src)], ['Law guide', T.LAW.flatMap(l => l.src)], ['Asking prices', [...ASK.values()].map(a => a.src)], ['Government values', GUIDE.map(g => g.src)], ['Auctions', AUCTIONS.flatMap(a => a.src)], ['Dates and benchmarks', [DEPOSIT.src, ...BENCH.map(b => b.src), ...HISTORY.flatMap(h => h.src), ...EVENTS.map(e => e.src)]], ['Official maps', MAPS.filter(m => m.url.startsWith('https')).map(m => ({ name: m.name, url: m.url, kind: 'Official' }))], ['Portals', T.PORTALS.map(p => ({ name: p.name, url: p.url, kind: 'Official' }))]]);
const old = read('watch.json', {}), next = {}, failed = [], changed = [], UA = 'BhoomiSourceCheck/1.0 (weekly check of cited pages; https://github.com/Erasmus-creator/Land)', nap = ms => new Promise(r => setTimeout(r, ms));
const get = async (url, tries = 3) => { let why = ''; for (let i = 0; i < tries; i++) { if (i) await nap(3000 * 2 ** (i - 1)); try { const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20000), headers: { 'user-agent': UA } }); if (r.status === 429 || r.status >= 500) { why = String(r.status); continue; } return { status: r.status, type: r.headers.get('content-type') || '', text: /html|text|xml/.test(r.headers.get('content-type') || '') ? (await r.text()).slice(0, 3e6) : '' }; } catch (e) { why = e.name; } } return { status: 0, why }; };
const robots = new Map(), mayRead = async url => { const o = new URL(url).origin; if (!robots.has(o)) robots.set(o, get(o + '/robots.txt', 1).then(r => r.status === 200 ? r.text : '')); return allowed(await robots.get(o), new URL(url).pathname); };
const hosts = new Map(); R.forEach(r => (hosts.get(r.host) || hosts.set(r.host, []).get(r.host)).push(r)); const queue = [...hosts.values()];
await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) for (const r of queue.shift()) { // one page at a time from any one site, with a pause
  if (old[r.url]) next[r.url] = old[r.url]; if (!await mayRead(r.url)) { next[r.url] = { ...next[r.url], skip: 'robots' }; continue; }
  const p = await get(r.url); await nap(1500); if ([404, 410].includes(p.status) || !p.status) { failed.push({ url: r.url, why: p.why || String(p.status) }); continue; } if (p.status !== 200 || !p.text) continue; // 401 and 403 mean the page is there but refuses robots
  const h = lines(p.text).map(l => createHash('sha256').update(l).digest('hex').slice(0, 12)), c = compare(old[r.url]?.h, h); next[r.url] = { h: [...new Set(h)].slice(0, 400), seen: new Date().toISOString().slice(0, 10) }; if (c > 0) changed.push({ url: r.url, name: r.name, used: r.uses.join(', '), lines: c });
} }));
const today = new Date().toISOString().slice(0, 10), status = { date: today, checked: R.length, failed, changed: changed.sort((a, b) => b.lines - a.lines) };
if (failed.length > R.length * .7) { console.error('Most pages did not answer. Keeping the last good result.'); process.exit(1); }
if (!dry) for (const [f, d] of [['status.json', status], ['watch.json', next]]) { writeFileSync(at(f + '.tmp'), JSON.stringify(d, null, 1)); renameSync(at(f + '.tmp'), at(f)); }
console.log(summary(status));
