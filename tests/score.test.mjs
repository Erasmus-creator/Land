import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as s from '../js/score.js'; import { CHECKLIST, PROJECTS, LOCATIONS, PORTALS, LAW, PRICES, canBuy } from '../js/content.js';
const full = { infra: 85, connect: 80, jobs: 75, value: 70, legal: 80, momentum: 65, exit: 60, env: 80 };
const ok = { blocked: false, cleared: true };
test('reproduces the 76.3 example in the brief', () => { const r = s.score(full, s.DEFAULT_WEIGHTS, ok); assert.equal(r.total, 76.25); assert.equal(r.verdict, 'Promising research candidate'); });
test('weights sum to 100', () => assert.equal(Object.values(s.DEFAULT_WEIGHTS).reduce((a, b) => a + b), 100));
test('a legal issue vetoes any score', () => { const l = s.legalState({ court: 'litigation' }, CHECKLIST); assert.ok(l.blocked); assert.match(s.score({ ...full, infra: 100 }, s.DEFAULT_WEIGHTS, l).verdict, /^Vetoed/); });
test('open essential checks hold back a favourable class', () => { const l = s.legalState({ deed: 'verified' }, CHECKLIST); assert.match(s.score(full, s.DEFAULT_WEIGHTS, l).verdict, /^Held/); });
test('thin data gives no class', () => assert.equal(s.score({ infra: 99, connect: 99 }, s.DEFAULT_WEIGHTS, ok).verdict, 'Insufficient evidence'));
test('all checks verified clears', () => assert.ok(s.legalState(Object.fromEntries(CHECKLIST.map(c => [c[0], 'verified'])), CHECKLIST).cleared));
test('a speculative project adds nothing; an operational one beats an approved one', () => { const at = stage => s.infraIndex([17, 78], [{ stage, nodes: [[17, 78]] }]).value; assert.equal(at('speculative'), 0); assert.ok(at('operational') > at('approved')); });
const J = f => JSON.parse(fs.readFileSync(new URL('../data/' + f, import.meta.url)));
test('distances are sane', () => { const d = s.distances([17.4367, 78.1745], { roads: J('roads.json'), stations: J('stations.json') }); assert.ok(d.orr.km > 3 && d.orr.km < 15, d.orr.km); assert.ok(d.airport.km > 25 && d.airport.km < 45); });
test('content integrity', () => {
  const keys = new Set(CHECKLIST.map(c => c[0])); assert.equal(CHECKLIST.length, 20); s.ESSENTIAL.forEach(k => assert.ok(keys.has(k), k));
  const st = new Set(s.STAGES.map(x => x[0])); PROJECTS.forEach(p => { assert.ok(st.has(p.stage)); assert.ok(p.src.length && p.src.every(x => /^https:/.test(x.url))); });
  LOCATIONS.forEach(l => assert.ok(l.lat > 16.8 && l.lat < 18 && l.lng > 77.9 && l.lng < 79)); PRICES.forEach(p => assert.ok(p.src.url && p.rate > 0)); PORTALS.forEach(p => assert.match(p.url, /^https?:/)); LAW.forEach(l => assert.ok(l.src.length && l.lawyer));
  assert.match(LAW[canBuy('nri', 'farm')[2]].q, /NRI/); assert.match(LAW[canBuy('resident', 'assigned')[2]].q, /assigned/); assert.match(LAW[canBuy('resident', 'listed')[2]].q, /prohibited/); assert.match(LAW[canBuy('resident', 'plot')[2]].q, /advance/);
});
