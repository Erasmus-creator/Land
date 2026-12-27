// Price history and the test of past growth. Pure functions, tested in tests/lab.test.mjs.
import { spearman, rng } from './radar.js';
import { convert, UNIT } from './geo.js';
export const EVIDENCE = [['deed', 'Registered sale deed', 'A real sale'], ['told', 'Told by a buyer or neighbour', 'Kept, never counted'], ['auction', 'Government auction result', 'Serviced plots, far above village land'], ['guide', 'Government value', 'Sets stamp duty, not a market price'], ['ask', 'Asking price', 'What a seller wants']];
export const LAND = [['plot', 'Plot'], ['farm', 'Farm land'], ['com', 'Commercial'], ['ind', 'Industrial']];
const iso = d => /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(Date.parse(d)) && new Date(d + 'T00:00Z').toISOString().slice(0, 10) === d;
export function readCSV(text) { // quoted cells, commas inside quotes, either line ending
  const out = [[]]; let cell = '', q = false; const t = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; } else if (c === '"') q = true; else if (c === ',') { out.at(-1).push(cell); cell = ''; } else if (c === '\n') { out.at(-1).push(cell.replace(/\r$/, '')); cell = ''; out.push([]); } else cell += c; }
  out.at(-1).push(cell.replace(/\r$/, '')); return out.filter(r => r.some(c => c.trim()));
}
export const COLUMNS = ['place', 'land', 'evidence', 'price', 'size', 'unit', 'date', 'note'];
export function importPrices(text, places, now) { // -> {rows, errors}. A row with any problem is refused, never repaired
  const T = readCSV(text), head = (T.shift() || []).map(h => h.trim().toLowerCase()), miss = COLUMNS.slice(0, 7).filter(c => !head.includes(c)); if (miss.length) return { rows: [], errors: [`Missing column: ${miss.join(', ')}`] };
  const byName = new Map(places.map(p => [p.name.toLowerCase(), p.id])), code = (L, v) => L.find(x => x[0] === v || x[1].toLowerCase() === v)?.[0], unit = v => Object.entries(UNIT).find(([k, l]) => k === v || l.toLowerCase() === v)?.[0], rows = [], errors = [], seen = new Set();
  T.slice(0, 2000).forEach((r, i) => { const g = k => (r[head.indexOf(k)] || '').trim(), low = k => g(k).toLowerCase(), o = { place: byName.get(low('place')), kind: code(LAND, low('land')), type: code(EVIDENCE, low('evidence')), price: +g('price').replace(/[₹,\s]/g, ''), size: +g('size').replace(/[,\s]/g, ''), unit: unit(low('unit')), date: g('date'), ref: g('note').slice(0, 80) }, bad = [!o.place && 'place not in our list', !o.kind && 'land type', !o.type && 'evidence type', !(o.price > 0) && 'price', !(o.size > 0) && 'size', !o.unit && 'unit', !iso(o.date) ? 'date must be YYYY-MM-DD' : o.date > now && 'date is in the future'].filter(Boolean), key = JSON.stringify(o); if (bad.length) errors.push(`Row ${i + 2}: ${bad.join(', ')}`); else if (seen.has(key)) errors.push(`Row ${i + 2}: repeated`); else { seen.add(key); rows.push(o); } });
  return { rows, errors };
}
export const rateOf = r => r.price / convert(r.size, r.unit, 'sqyd');
export function series(rows, { place, kind, type }) { return rows.filter(r => r.place === place && r.kind === kind && r.type === type && rateOf(r) > 0).map(r => ({ date: r.date, rate: rateOf(r) })).sort((a, b) => a.date.localeCompare(b.date)); } // one evidence type at a time
export const asOf = (rows, date) => rows.filter(r => r.date <= date); // nothing from after the day being tested
export const MIN_PLACES = 20;
export function priceTest(rows, places, from, to) { // needs a registered-sale middle value at both ends for enough places
  const med = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; }, near = (id, d) => rows.filter(r => r.place === id && r.type === 'deed' && Math.abs(Date.parse(r.date) - Date.parse(d)) < 366 * 864e5);
  const ok = places.filter(p => ['plot', 'farm', 'com', 'ind'].some(k => near(p.id, from).filter(r => r.kind === k).length >= 3 && near(p.id, to).filter(r => r.kind === k).length >= 3)); return { ready: ok.length >= MIN_PLACES, have: ok.length, need: MIN_PLACES, med };
}

// ---------- did a score made of facts known at the start point to the places that later grew?
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
export function backtest(rows, { top = 1 / 3, runs = 2000, seed = 5 } = {}) { // rows: {id, group, x, y}. x known at the start, y measured afterwards. Ranked inside each group, so states are never compared with each other
  const R = rows.filter(r => isFinite(r.x) && isFinite(r.y) && r.x !== null && r.y !== null), G = new Map(); R.forEach(r => (G.get(r.group) || G.set(r.group, []).get(r.group)).push(r)); const use = [...G.values()].filter(g => g.length >= 6), n = use.reduce((s, g) => s + g.length, 0); if (n < MIN_PLACES) return { n, enough: false };
  const rank = (L, k) => { const o = [...L].sort((a, b) => a[k] - b[k]), m = new Map(); for (let i = 0; i < o.length;) { let j = i; while (j < o.length && o[j][k] === o[i][k]) j++; for (let q = i; q < j; q++) m.set(o[q], ((i + j - 1) / 2) / (o.length - 1)); i = j; } return m; };
  const P = []; for (const g of use) { const a = rank(g, 'x'), b = rank(g, 'y'); g.forEach(r => P.push({ r, a: a.get(r), b: b.get(r), g })); } const rho = L => spearman(L.map(p => p.a), L.map(p => p.b)), rand = rng(seed), real = rho(P);
  let beat = 0; for (let i = 0; i < runs; i++) { const S = []; for (const g of use) { const Q = P.filter(p => p.g === g), b = Q.map(p => p.b); for (let j = b.length - 1; j > 0; j--) { const k = Math.floor(rand() * (j + 1)); [b[j], b[k]] = [b[k], b[j]]; } Q.forEach((p, j) => S.push({ a: p.a, b: b[j] })); } if (Math.abs(rho(S)) >= Math.abs(real)) beat++; }
  const boot = []; for (let i = 0; i < 400; i++) boot.push(rho(Array.from({ length: P.length }, () => P[Math.floor(rand() * P.length)]))); boot.sort((a, b) => a - b); const hi = P.filter(p => p.a >= 1 - top).map(p => p.r), rest = P.filter(p => p.a < 1 - top).map(p => p.r);
  return { n, groups: use.length, enough: true, rho: real, chance: (beat + 1) / (runs + 1), low: boot[10], high: boot[389], top: mean(hi.map(r => r.y)), rest: mean(rest.map(r => r.y)), topN: hi.length, wrong: hi.filter(r => { const g = G.get(r.group), m = [...g].map(q => q.y).sort((a, b) => a - b); return r.y < m[Math.floor(m.length / 2)]; }).length };
}
export const verdict = t => !t.enough ? ['Too few places to say anything', 'none'] : t.chance > .05 ? ['No clear link. This could be luck', 'warn'] : t.rho < 0 ? ['It pointed the wrong way', 'bad'] : t.rho >= .5 ? ['A strong link', 'good'] : t.rho >= .3 ? ['A moderate link', 'good'] : ['A weak link', 'warn'];
