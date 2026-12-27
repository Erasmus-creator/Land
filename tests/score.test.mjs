import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as s from '../js/score.js'; import { inGeometry } from '../js/geo.js'; import { CHECKLIST, PROJECTS, LOCATIONS, PORTALS, LAW, PRICES, STATES, stateCode, hint, canBuy } from '../js/content.js';
const full = { infra: 85, connect: 80, jobs: 75, value: 70, legal: 80, momentum: 65, exit: 60, env: 80 };
const ok = { blocked: false, cleared: true };
test('reproduces the 76.3 example in the brief', () => { const r = s.score(full, s.DEFAULT_WEIGHTS, ok); assert.equal(r.total, 76.25); assert.equal(r.verdict, 'Promising research candidate'); });
test('weights sum to 100', () => assert.equal(Object.values(s.DEFAULT_WEIGHTS).reduce((a, b) => a + b), 100));
test('a legal issue vetoes any score', () => { const l = s.legalState({ court: 'litigation' }, CHECKLIST); assert.ok(l.blocked); assert.match(s.score({ ...full, infra: 100 }, s.DEFAULT_WEIGHTS, l).verdict, /^Vetoed/); });
test('open essential checks hold back a favourable class', () => { const l = s.legalState({ deed: 'verified' }, CHECKLIST); assert.match(s.score(full, s.DEFAULT_WEIGHTS, l).verdict, /^Held/); });
test('thin data gives no class', () => assert.equal(s.score({ infra: 99, connect: 99 }, s.DEFAULT_WEIGHTS, ok).verdict, 'Insufficient evidence'));
test('all checks verified clears', () => assert.ok(s.legalState(Object.fromEntries(CHECKLIST.map(c => [c[0], 'verified'])), CHECKLIST).cleared));
test('a speculative project adds nothing; an operational one beats an approved one', () => { const at = stage => s.infraIndex([17, 78], [{ stage, nodes: [[17, 78]] }]).value; assert.equal(at('speculative'), null); assert.equal(at('delayed'), null); assert.ok(at('operational') > at('approved')); });
const J = f => JSON.parse(fs.readFileSync(new URL('../data/' + f, import.meta.url)));
test('distances are sane', () => { const d = s.distances([17.4367, 78.1745], { roads: J('roads.json'), stations: J('stations.json'), airports: J('airports.json') }); assert.ok(d.orr.km > 3 && d.orr.km < 15, d.orr.km); assert.ok(d.airport.km > 25 && d.airport.km < 45); assert.ok(d.ring); assert.equal(d.airport.name, 'Hyderabad'); });
const GEO = { roads: J('roads.json'), stations: J('stations.json'), airports: J('airports.json') };
test('missing data is left out, not scored as remote', () => {
  const w = LOCATIONS.find(l => l.name === 'Warangal'), d = s.distances([w.lat, w.lng], GEO), c = s.connectIndex(d); assert.equal(d.nh.km, null); assert.equal(c.parts.find(p => p.label === 'Mapped main road').value, null); assert.ok(Number.isFinite(c.value));
  for (const l of LOCATIONS) { const v = s.connectIndex(s.distances([l.lat, l.lng], GEO)).value; assert.ok(v >= 0 && v <= 100, l.name); }
});
test('nearest airport is the right one', () => { for (const [n, a] of [['Devanahalli', 'Bengaluru'], ['Panvel', 'Navi Mumbai'], ['Sriperumbudur', 'Chennai'], ['Mangalagiri', 'Vijayawada'], ['Saswad', 'Pune'], ['Bhogapuram', 'Visakhapatnam, Bhogapuram']]) { const l = LOCATIONS.find(x => x.name === n); assert.equal(s.distances([l.lat, l.lng], GEO).airport.name, a); } });
test('each location sits in its own state', () => {
  const F = J('districts.json').features, near = [];
  for (const l of LOCATIONS) { const f = F.find(f => inGeometry([l.lat, l.lng], f.geometry)); if (!f) near.push(l.name); else if (!['Mahe', 'Yanam'].includes(l.name)) assert.equal(stateCode(f.properties.state), l.st, l.name); }
  assert.ok(near.length < 6, near.join());
});
test('content integrity', () => {
  const keys = new Set(CHECKLIST.map(c => c[0])); assert.equal(CHECKLIST.length, 20); s.ESSENTIAL.forEach(k => assert.ok(keys.has(k), k));
  const st = new Set(s.STAGES.map(x => x[0])); PROJECTS.forEach(p => { assert.ok(st.has(p.stage)); assert.ok(p.src.length && p.src.every(x => /^https:/.test(x.url))); });
  assert.equal(new Set(LOCATIONS.map(l => l.id)).size, LOCATIONS.length); assert.equal(new Set(PROJECTS.map(p => p.id)).size, PROJECTS.length);
  for (const st of Object.keys(STATES)) { assert.ok(LOCATIONS.filter(l => l.st === st).length >= (st === 'PY' ? 6 : 15), st); assert.ok(PROJECTS.filter(p => p.st.includes(st)).length >= (st === 'PY' ? 4 : 5), st); assert.ok(PORTALS.filter(p => p.state === STATES[st].name).length >= 3, st); assert.ok(LAW.some(l => l.area === STATES[st].name), st); CHECKLIST.forEach(c => assert.ok(hint(c[0], st))); assert.match(LAW[canBuy('resident', 'farm', st)[2]].q, new RegExp(STATES[st].name)); }
  for (const st of ['AP', 'KA', 'TN', 'MH', 'KL', 'PY']) CHECKLIST.forEach(c => assert.doesNotMatch(hint(c[0], st), /Bhu Bharati|HMDA|TG RERA|RRR/, st + c[0]));
  assert.equal(canBuy('resident', 'farm', 'MH')[0], 'bad'); PRICES.forEach(p => assert.ok(p.src.url && p.rate > 0)); PORTALS.forEach(p => assert.match(p.url, /^https?:/)); LAW.forEach(l => assert.ok(l.src.length && l.lawyer));
  assert.match(LAW[canBuy('nri', 'farm')[2]].q, /NRI/); assert.match(LAW[canBuy('resident', 'assigned')[2]].q, /assigned/); assert.match(LAW[canBuy('resident', 'listed')[2]].q, /prohibited/); assert.match(LAW[canBuy('resident', 'plot')[2]].q, /advance/);
});
