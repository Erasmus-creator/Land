// Checks every bundled record. Run: node tools/check_data.mjs. The weekly link and wording check is tools/update_check.mjs.
import { MAPS, problems } from '../js/maps-data.js';
import * as T from '../js/content.js'; import { ASK, DEPOSIT } from '../js/nav-data.js'; import { GUIDE, BENCH, HISTORY } from '../js/radar-data.js'; import { AUCTIONS, EVENTS } from '../js/desk-data.js'; import { STAGES } from '../js/score.js'; import { audit } from '../js/desk.js';
const bad = audit(T, { ask: ASK, guide: GUIDE, auctions: AUCTIONS, stages: STAGES.map(s => s[0]) }).concat(problems(MAPS)); bad.forEach(b => console.error('BROKEN', b));
const urls = [...new Set([...T.PROJECTS.flatMap(p => p.src), ...T.PRICES.map(p => p.src), ...T.LAW.flatMap(l => l.src), ...[...ASK.values()].map(a => a.src), ...GUIDE.map(g => g.src), ...AUCTIONS.flatMap(a => a.src), ...EVENTS.map(e => e.src), DEPOSIT.src, ...BENCH.map(b => b.src), ...HISTORY.flatMap(h => h.src)].map(s => s.url).concat(T.PORTALS.map(p => p.url)))];
console.log(`${bad.length} broken records, ${urls.length} links`);
process.exit(bad.length ? 1 : 0);
