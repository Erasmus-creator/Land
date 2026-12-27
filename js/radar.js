// Alpha Radar engine. Pure functions, tested in tests/radar.test.mjs. Weights and cut-offs are unvalidated research assumptions.
import { distToLine } from './geo.js';
import { STAGES, ESSENTIAL } from './score.js';
import { gainsTax, cagr } from './finance.js';
const clamp = (x, a = 0, b = 100) => Math.max(a, Math.min(b, x)), D2R = Math.PI / 180, ramp = (km, full, zero) => clamp((zero - km) / (zero - full), 0, 1);
export const fastKm = (la, ln, la2, ln2) => { const y = (la2 - la) * 111.195, x = (ln2 - ln) * 111.195 * Math.cos((la + la2) / 2 * D2R); return Math.sqrt(x * x + y * y); };
const stageW = Object.fromEntries(STAGES.map(s => [s[0], s[2]]));
export const FACTORS = [ // key, label, weight, how it is filled
  ['future', 'Future infrastructure', 20, 'Calculated'], ['value', 'Price against similar places', 15, 'Government values near Hyderabad; your rating elsewhere'], ['jobs', 'Access to jobs', 15, 'Calculated (proxy)'],
  ['expansion', 'Urban expansion', 10, 'Your rating'], ['exec', 'Project execution', 10, 'Calculated'], ['demand', 'People within reach', 10, 'Calculated'],
  ['connect', 'Connectivity', 5, 'Calculated'], ['liquidity', 'Ease of selling', 5, 'Your rating'], ['utilities', 'Utilities and readiness', 5, 'Your rating'], ['supply', 'Limited land supply', 5, 'Your rating']];
export const WEIGHTS = Object.fromEntries(FACTORS.map(f => [f[0], f[2]]));
export const CLASS = [[90, 'Exceptional research candidate', 'a'], [80, 'High-priority research', 'a'], [70, 'Promising', 'b'], [60, 'Watchlist', 'c'], [45, 'Speculative', 'd'], [0, 'Low priority', 'e']];
export const MIN_COVER = 55;
export const EXEC = { operational: ['Done', 4], construction: ['High', 3], tender: ['Moderate', 2], land: ['Moderate', 2], funded: ['Moderate', 2], approved: ['Fair', 1.5], feasibility: ['Low', 1], announced: ['Low', .5], speculative: ['None', 0], delayed: ['Cancelled or stalled', 0] };
const JOB = new Set(['Industrial', 'Data centre', 'Township', 'Airport', 'Port']);
const either = a => 1 - a.reduce((s, x) => s * (1 - x), 1);

// ---------- one point
export function prepare(geo, cities) {
  const seg = []; for (const f of geo.roads.features) { const c = f.geometry.coordinates; let a = 99, b = 199, x = -99, y = -199; for (const p of c) { a = Math.min(a, p[1]); x = Math.max(x, p[1]); b = Math.min(b, p[0]); y = Math.max(y, p[0]); } seg.push({ c, k: f.properties.kind, a, b, x, y }); }
  return { seg, stations: geo.stations, airports: geo.airports, cities, towns: geo.towns || [] };
}
const road = (P, la, ln, kinds) => { let best = Infinity; for (const s of P.seg) { if (!kinds.includes(s.k)) continue; const box = fastKm(la, ln, clamp(la, s.a, s.x), clamp(ln, s.b, s.y)); if (box < best) best = Math.min(best, distToLine([la, ln], s.c) / 1000); } return best; };
const nearest = (L, la, ln, i, j) => { let b = Infinity, n = ''; for (const x of L) { const k = fastKm(la, ln, x[i], x[j]); if (k < b) { b = k; n = x[0]; } } return { km: b, name: n }; };
export function reach(towns, la, ln) { let s = 0; for (const t of towns) { if (Math.abs(t[1] - la) > .95 || Math.abs(t[2] - ln) > 1) continue; const d = fastKm(la, ln, t[1], t[2]); s += t[3] / (1 + (d / 12) ** 2); } return s; }
export const demandScore = r => r > 0 ? clamp((Math.log10(r) - 4.6) / (6.7 - 4.6) * 100) : 0;
export function measure(lat, lng, P, projects) {
  const orr = road(P, lat, lng, ['orr']), ring = orr < 60, city = nearest(P.cities, lat, lng, 1, 2), rail = nearest(P.stations, lat, lng, 2, 3).km, air = nearest(P.airports, lat, lng, 2, 3).km, nh = road(P, lat, lng, ['nh', 'maj']);
  const cp = [ring ? ramp(orr, 2, 40) : ramp(city.km, 10, 100), !ring && nh > 10 ? null : ramp(nh, 1, 20), !ring && rail > 25 ? null : ramp(rail, 2, 20), ramp(air, 10, 80)].filter(x => x !== null);
  const hits = []; for (const p of projects) { if (p.skipIndex || !p.nodes?.length) continue; const km = Math.min(...p.nodes.map(n => fastKm(lat, lng, n[0], n[1]))); if (km > 30) continue; const near = ramp(km, 3, 30) * (p.size ?? 1) * (p.approx ? .5 : 1); if (near > .02) hits.push({ p, km, near }); }
  return { orr, ring, city, connect: Math.round(cp.reduce((a, b) => a + b, 0) / cp.length * 100), hits: hits.sort((a, b) => a.km - b.km), reach: reach(P.towns, lat, lng) };
}
export function factors(m, { value = null, ratings = {}, skip } = {}) {
  const H = m.hits.filter(h => h.p.id !== skip), next = H.filter(h => !['operational', 'delayed', 'speculative'].includes(h.p.stage)), promised = next.concat(H.filter(h => h.p.stage === 'delayed')).reduce((s, h) => s + h.near, 0);
  const n = k => ratings[k] === undefined || ratings[k] === '' || ratings[k] === null ? null : clamp(+ratings[k]);
  return {
    future: next.length ? Math.round(100 * either(next.map(h => h.near * stageW[h.p.stage]))) : null,
    exec: promised ? Math.round(100 * next.reduce((s, h) => s + h.near * stageW[h.p.stage], 0) / promised) : null,
    jobs: Math.round(100 * either([.7 * ramp(m.city.km, 12, 80), ...H.filter(h => JOB.has(h.p.type)).map(h => h.near * stageW[h.p.stage] * .8)])),
    demand: Math.round(demandScore(m.reach)), connect: m.connect, value: n('value') ?? value, expansion: n('expansion'), liquidity: n('liquidity'), utilities: n('utilities'), supply: n('supply')
  };
}
export function total(v, w = WEIGHTS) { let s = 0, k = 0, all = 0; for (const [f] of FACTORS) { const x = +w[f] || 0; all += x; if (v[f] !== null && v[f] !== undefined) { s += x * v[f]; k += x; } } return { score: k ? s / k : null, cover: all ? 100 * k / all : 0 }; }
export function classify(t) { if (t.score === null || t.cover < MIN_COVER) return { name: 'Insufficient data', c: 'x' }; const c = CLASS.find(c => t.score >= c[0]); return { name: c[1], c: c[2] }; }

// ---------- valuation: government value against mandals at a similar distance from Hyderabad
export function fitValues(rows) { // rows: {km, med}; ln(value) on ln(km)
  const X = rows.map(r => Math.log(r.km)), Y = rows.map(r => Math.log(r.med)), n = X.length, mx = X.reduce((a, b) => a + b, 0) / n, my = Y.reduce((a, b) => a + b, 0) / n;
  const b = X.reduce((s, x, i) => s + (x - mx) * (Y[i] - my), 0) / X.reduce((s, x) => s + (x - mx) ** 2, 0), a = my - b * mx, res = Y.map((y, i) => y - a - b * X[i]), sse = res.reduce((s, r) => s + r * r, 0);
  return { n, a, b, sd: Math.sqrt(sse / (n - 2)), r2: 1 - sse / Y.reduce((s, y) => s + (y - my) ** 2, 0), expect: km => Math.exp(a + b * Math.log(km)) };
}
export function valueGap(fit, km, med) { const e = fit.expect(km), gap = (med / e - 1) * 100, z = Math.log(med / e) / fit.sd; return { expected: e, gap, z, low: e * Math.exp(-fit.sd), high: e * Math.exp(fit.sd), score: Math.round(clamp(50 - 25 * z)) }; }

// ---------- stage and timing
export function lifecycle(m, gv) {
  const H = m.hits.filter(h => h.km <= 20), has = (...s) => H.filter(h => s.includes(h.p.stage)), nm = L => L.slice(0, 2).map(h => h.p.name).join(' and ');
  if (gv?.med >= 10000 || m.city.km < 8) return { n: 5, name: 'Maturity', why: gv?.med >= 10000 ? `The government value is already ₹${gv.med.toLocaleString('en-IN')} a sq yd.` : `It is ${Math.round(m.city.km)} km from the centre of ${m.city.name}.` };
  const c = has('construction'), o = has('operational'), a = has('land', 'tender', 'funded', 'approved'), d = has('feasibility', 'announced');
  if (m.city.km < 35 && (m.orr < 5 || o.length)) return { n: 4, name: 'Expansion', why: m.orr < 5 ? 'It is within 5 km of the open Outer Ring Road and close to the city.' : `${nm(o)} is open and the city is close.` };
  if (c.length) return { n: 3, name: 'Early development', why: `${nm(c)} is under construction within 20 km.` };
  if (a.length) return { n: 2, name: 'Accumulation', why: `${nm(a)} is approved or acquiring land within 20 km.` };
  if (o.length) return { n: 4, name: 'Expansion', why: `${nm(o)} is already open within 20 km.` };
  if (d.length) return { n: 1, name: 'Discovery', why: `${nm(d)} is only announced or being studied.` };
  return { n: null, name: 'No signal', why: H.length ? 'The only project nearby is cancelled or unverified.' : 'No project in our list is within 20 km.' };
}
export function entry(stage, v, gap) {
  if (stage.n === null) return ['Insufficient evidence', 'Nothing in our list supports a growth case here.'];
  if (stage.n === 1) return ['Too early and speculative', 'Wait until a project is approved and funded.'];
  if (gap && gap.z > 1) return ['Growth may already be priced in', `The government value is ${Math.round(gap.gap)}% above mandals at a similar distance.`];
  if (v.exec !== null && v.exec < 50) return ['Wait for project confirmation', 'Most of the nearby plans are at an early stage.'];
  if (gap && gap.z < -.6 && stage.n >= 2) return ['Attractive relative value', `The government value is ${Math.abs(Math.round(gap.gap))}% below mandals at a similar distance. Find out why before you act on it.`];
  if (!gap) return ['Early research opportunity', 'Projects are moving, but there is no price evidence here yet.'];
  return ['Early research opportunity', 'Projects are moving and the government value is in line with its distance.'];
}
// Signal for a place. Buying signals are never given to a place, only to a parcel whose legal checks are done.
export function placeSignal(t, stage, en) {
  if (t.cover < MIN_COVER || stage.n === null) return ['INSUFFICIENT DATA', 'x'];
  if (/priced in/.test(en[0])) return ['WAIT FOR BETTER PRICE', 'c'];
  if (/Too early|Wait for/.test(en[0])) return ['WATCHLIST', 'c'];
  if (t.score >= 60 && stage.n <= 3) return ['EARLY ACCUMULATION', t.score >= 70 ? 'a' : 'b'];
  return t.score >= 45 ? ['WATCHLIST', 'c'] : ['LOW PRIORITY', 'e'];
}
export function parcelSignal({ t, legal, env, price, ceiling }) {
  if (legal.blocked) return ['AVOID', 'e', 'A legal or planning problem is recorded. Growth cannot offset it.'];
  if (env) return ['AVOID', 'e', 'You marked a lake, buffer or flood problem.'];
  if (!legal.cleared) return ['LEGAL VERIFICATION REQUIRED', 'x', `${legal.open.length} of ${ESSENTIAL.length} essential checks are still open.`];
  if (t.score === null || t.cover < 70) return ['INSUFFICIENT DATA', 'x', `Only ${Math.round(t.cover)}% of the score has evidence. Add your ratings.`];
  if (!price || !ceiling) return ['INSUFFICIENT DATA', 'x', 'Add an asking price and set a price ceiling.'];
  if (price > ceiling * 1.3) return ['OVERVALUED', 'e', 'The asking price is far above your ceiling.'];
  if (price > ceiling) return ['WAIT FOR BETTER PRICE', 'c', 'The asking price is above your ceiling.'];
  if (t.score >= 80 && price <= ceiling * .85) return ['STRONG BUY CANDIDATE', 'a', 'Checks are done, the score is high and the price is well under your ceiling.'];
  if (t.score >= 65) return ['BUY CANDIDATE', 'b', 'Checks are done and the price is under your ceiling.'];
  return ['WATCHLIST', 'c', 'Checks are done, but the growth case is weak.'];
}

// ---------- scanner: hexagonal cells, one place per cell
export function hexKey(lat, lng, size, lat0) { // pointy-top axial cells; size = centre to corner, km
  const x = lng * 111.195 * Math.cos(lat0 * D2R), y = lat * 111.195, q = (Math.sqrt(3) / 3 * x - y / 3) / size, r = 2 / 3 * y / size; let a = Math.round(q), c = Math.round(r); const b = Math.round(-q - r), da = Math.abs(a - q), dc = Math.abs(c - r), db = Math.abs(b + q + r);
  if (da > db && da > dc) a = -b - c; else if (dc > db) c = -a - b; return [a, c];
}
export function hexShape([q, r], size, lat0) { const x = size * Math.sqrt(3) * (q + r / 2), y = size * 1.5 * r, k = 111.195 * Math.cos(lat0 * D2R); return { c: [y / 111.195, x / k], ring: [0, 1, 2, 3, 4, 5].map(i => { const a = Math.PI / 180 * (60 * i - 30); return [(y + size * Math.sin(a)) / 111.195, (x + size * Math.cos(a)) / k]; }) }; }
export function cells(places, [la, ln], min, max, size) {
  const M = new Map(); for (const p of places) { const d = fastKm(la, ln, p.lat, p.lng); if (d < min || d >= max) continue; const h = hexKey(p.lat, p.lng, size, la), k = h.join(); const s = M.get(k) || { h, list: [] }; s.list.push([p, d]); M.set(k, s); }
  return [...M.values()].map(s => { const g = hexShape(s.h, size, la); let best = s.list[0], bd = Infinity; for (const x of s.list) { const d = fastKm(...g.c, x[0].lat, x[0].lng) - (x[0].preset ? 100 : 0); if (d < bd) { bd = d; best = x; } } return { p: best[0], km: best[1], count: s.list.length, ring: g.ring }; });
}

// ---------- money
export function scenario({ capital, buyPct, growth, years, sellPct = 2, ltcg = 12.5, slab = 30, inflation = 5, annualPct = 0 }) {
  const land = capital / (1 + buyPct / 100), value = land * (1 + growth / 100) ** years, sale = value * (1 - sellPct / 100), tax = gainsTax(sale, capital, years, ltcg, slab), hold = land * annualPct / 100 * years, net = sale - tax - hold;
  return { land, value, gross: value - land, roi: (value / capital - 1) * 100, net, profit: net - capital, cagr: cagr(capital, net, years), real: net / (1 + inflation / 100) ** years };
}
export function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function simulate(o, { mean, vol, fail = 0, runs = 5000, seed = 7, alt = 6.5 }) { // yearly growth drawn at random; fail = chance the main project never comes, which removes the growth
  const r = rng(seed), out = [], g = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  for (let i = 0; i < runs; i++) { const bad = r() < fail / 100, m = Math.log(1 + (bad ? 0 : mean) / 100); let L = 0; for (let y = 0; y < o.years; y++) L += m - (vol / 100) ** 2 / 2 + vol / 100 * g(); out.push(scenario({ ...o, growth: (Math.exp(L / o.years) - 1) * 100 }).net); }
  out.sort((a, b) => a - b); const q = p => out[Math.min(runs - 1, Math.floor(p * runs))], beat = o.capital * (1 + alt / 100) ** o.years;
  return { p10: q(.1), p50: q(.5), p90: q(.9), loss: out.filter(x => x < o.capital).length / runs * 100, beat: out.filter(x => x > beat).length / runs * 100, alt: beat };
}
// Highest price today that still meets the target yearly return, if the land is worth `worth` now and grows at `growth`.
export function ceiling({ worth, growth, years, target, buyPct, sellPct = 2, ltcg = 12.5, slab = 30 }) {
  if (!(worth > 0) || !(years > 0)) return null; const sale = worth * (1 + growth / 100) ** years * (1 - sellPct / 100), f = p => { const c = p * (1 + buyPct / 100); return sale - gainsTax(sale, c, years, ltcg, slab) - c * (1 + target / 100) ** years; };
  let lo = 0, hi = sale; if (f(lo) <= 0) return null; for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; } return lo;
}
// Land already owned: keep it, or sell now and move the money.
export function rotateNow({ cost, held, value, years, growthHold, growthNew, cashRate, buyPct, sellPct = 2, ltcg = 12.5, slab = 30 }) {
  const out = (v, basis, n) => { const s = v * (1 - sellPct / 100); return s - gainsTax(s, basis, n, ltcg, slab); }, cash = out(value, cost, held), hold = out(value * (1 + growthHold / 100) ** years, cost, held + years);
  const rot = (g, c = cash) => out(c / (1 + buyPct / 100) * (1 + g / 100) ** years, c, years), rotated = rot(growthNew), idle = cash * (1 + cashRate / 100) ** years;
  let lo = -50, hi = 300; for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2; if (rot(m) > hold) hi = m; else lo = m; }
  return { cash, tax: value * (1 - sellPct / 100) - cash, newLand: cash / (1 + buyPct / 100), hold, rotated, idle, half: (hold + rotated) / 2, advantage: rotated - hold, needed: (lo + hi) / 2 };
}
export const holdSignal = r => { const best = Math.max(r.rotated, r.idle), edge = best / r.hold - 1; return edge > .15 ? r.rotated >= r.idle ? ['CONSIDER CAPITAL ROTATION', 'c'] : ['CONSIDER EXIT', 'c'] : ['HOLD', 'b']; };

// ---------- how much to trust the ranking
export function spearman(a, b) { const rk = x => { const o = x.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]), r = []; for (let i = 0; i < o.length;) { let j = i; while (j < o.length && o[j][0] === o[i][0]) j++; for (let k = i; k < j; k++) r[o[k][1]] = (i + j - 1) / 2; i = j; } return r; }, x = rk(a), y = rk(b), n = x.length, m = (n - 1) / 2; const c = x.reduce((s, v, i) => s + (v - m) * (y[i] - m), 0), d = Math.sqrt(x.reduce((s, v) => s + (v - m) ** 2, 0) * y.reduce((s, v) => s + (v - m) ** 2, 0)); return d ? c / d : 0; }
export function stability(rows, w = WEIGHTS, top = 10, runs = 300, seed = 11) { // rows: {id, v}; each weight is scaled by 0.5 to 1.5 at random
  const r = rng(seed), hit = new Map(), order = W => rows.map(x => [x.id, total(x.v, W).score]).sort((a, b) => b[1] - a[1]).slice(0, top).map(x => x[0]), base = order(w);
  for (let i = 0; i < runs; i++) for (const id of order(Object.fromEntries(Object.entries(w).map(([k, x]) => [k, x * (.5 + r())])))) hit.set(id, (hit.get(id) || 0) + 1);
  return base.map(id => ({ id, share: 100 * (hit.get(id) || 0) / runs }));
}
