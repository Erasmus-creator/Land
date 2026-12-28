// Home, prices, portfolio and data-quality arithmetic. Pure functions, tested in tests/desk.test.mjs.
import { cagr, xirr } from './finance.js';
import { convert } from './geo.js';
const YEAR = 31557600000, sorted = a => [...a].sort((x, y) => x - y), quant = (s, p) => { const i = (s.length - 1) * p, l = Math.floor(i); return s[l] + (s[Math.min(l + 1, s.length - 1)] - s[l]) * (i - l); };
export const ageDays = (d, now) => { const a = Date.parse(d + 'T00:00Z'), b = Date.parse(now + 'T00:00Z'); return isFinite(a) && isFinite(b) ? Math.round((b - a) / 864e5) : null; };
export const freshness = (d, now) => { const a = ageDays(d, now); return a === null ? ['No date', 'none'] : a < 0 ? ['Date is in the future', 'bad'] : a <= 45 ? ['Fresh', 'good'] : a <= 180 ? ['Ageing', 'warn'] : ['Stale', 'bad']; };

// ---------- comparable sales the user collected. rows: {place, kind, price, size, unit, date, type}
export const MIN_COMPS = 3, MIN_TREND = 5;
export const perYard = c => +c.price > 0 && +c.size > 0 ? c.price / convert(+c.size, c.unit || 'sqyd', 'sqyd') : null;
export function comps(rows, { place, kind = 'plot', type = 'deed', now }) { // one land type and one evidence type at a time, never mixed
  const R = rows.filter(c => c.place === place && c.kind === kind && c.type === type && perYard(c)).map(c => ({ ...c, rate: perYard(c) })), n = R.length; if (!n) return { n };
  const recent = R.filter(c => { const a = ageDays(c.date, now); return a !== null && a >= 0 && a <= 730; }), v = sorted(recent.map(c => c.rate)); if (v.length < MIN_COMPS) return { n, recent: v.length, enough: false };
  const med = quant(v, .5), spread = (quant(v, .75) - quant(v, .25)) / med * 100, out = { n, recent: v.length, enough: true, median: med, lo: v[0], hi: v.at(-1), spread, confidence: v.length >= 8 && spread < 25 ? 'Good' : v.length >= 5 && spread < 40 ? 'Fair' : 'Low' };
  const T = R.map(c => [Date.parse(c.date + 'T00:00Z') / YEAR, Math.log(c.rate)]).filter(p => isFinite(p[0])), t = T.map(p => p[0]), span = Math.max(...t) - Math.min(...t);
  if (T.length >= MIN_TREND && span >= 2) { const mt = t.reduce((a, b) => a + b, 0) / T.length, my = T.reduce((a, p) => a + p[1], 0) / T.length, b = T.reduce((a, p) => a + (p[0] - mt) * (p[1] - my), 0) / T.reduce((a, p) => a + (p[0] - mt) ** 2, 0); out.trend = (Math.exp(b) - 1) * 100; out.span = span; }
  return out;
}

// ---------- growth evidence against price
export function matrix(a, weights) { // growth leaves price out, so the two sides are independent
  const g = Object.entries(weights).filter(([k]) => k !== 'value' && a.v[k] !== null && a.v[k] !== undefined), w = g.reduce((s, x) => s + x[1], 0), growth = w ? g.reduce((s, [k, x]) => s + x * a.v[k], 0) / w : null, value = a.v.value ?? null;
  if (a.lim) return { growth, value, cell: 'Restricted', c: 'r' }; if (growth === null || value === null || a.v.future === null) return { growth, value, cell: 'Not enough evidence', c: 'x' };
  return growth >= 50 ? value >= 50 ? { growth, value, cell: 'Research first', c: 'a' } : { growth, value, cell: 'Wait for a better price', c: 'c' } : value >= 50 ? { growth, value, cell: 'Low price, weak case', c: 'd' } : { growth, value, cell: 'Low priority', c: 'e' };
}

// ---------- what if a project slips. Factors are assumptions, shown on the page.
export const STRESS = [['cancel', 'It is cancelled', 0], ['d5', 'It opens five years late', .5], ['d2', 'It opens two years late', .8], ['half', 'Only half of it is built', .5]];
// ---------- what if the evidence itself is wrong. Each test changes one input and leaves the rest
export const DOUBTS = [['jobs', 'Fewer jobs come than hoped', v => ({ ...v, jobs: v.jobs === null ? null : v.jobs * .5 })], ['liquidity', 'Buyers are hard to find', v => ({ ...v, liquidity: v.liquidity === null ? null : v.liquidity * .5 })], ['value', 'Land costs 30% more than the record', v => ({ ...v, value: v.value === null ? null : Math.max(0, v.value - 30) })], ['noprice', 'The price evidence is taken away', v => ({ ...v, value: null })], ['nofuture', 'No planned project is ever built', v => ({ ...v, future: 0, exec: v.exec === null ? null : 0 })]];
export function stressed(m, id, key) { const f = STRESS.find(s => s[0] === key)?.[2] ?? 1; return { ...m, hits: f ? m.hits.map(h => h.p.id === id ? { ...h, near: h.near * f } : h) : m.hits.filter(h => h.p.id !== id) }; }

// ---------- land the user owns
export function portfolio(sites, now) {
  const O = sites.map(s => ({ s, paid: +s.fields?.paid || 0, worth: +s.fields?.worth || 0, bought: s.fields?.bought, loan: +s.fields?.owed || 0, yearly: +s.fields?.yearly || 0 })).filter(x => x.paid > 0), V = O.filter(x => x.worth > 0), sum = (a, k) => a.reduce((s, x) => s + x[k], 0);
  const rows = O.map(x => { const y = x.bought ? ageDays(x.bought, now) / 365.25 : null; return { ...x, years: y, gain: x.worth ? x.worth - x.paid : null, rate: x.worth && y >= 1 ? cagr(x.paid, x.worth, y) : null }; }), dated = V.filter(x => x.bought && ageDays(x.bought, now) > 30);
  const total = sum(V, 'worth'), big = V.reduce((m, x) => Math.max(m, x.worth), 0), flows = dated.map(x => ({ date: new Date(x.bought + 'T00:00Z'), amount: -x.paid })).sort((a, b) => a.date - b.date);
  return { rows, count: O.length, valued: V.length, paid: sum(V, 'paid'), allPaid: sum(O, 'paid'), worth: total, gain: total - sum(V, 'paid'), loan: sum(O, 'loan'), yearly: sum(O, 'yearly'), share: total ? big / total * 100 : null, rate: dated.length === V.length && flows.length ? xirr([...flows, { date: new Date(now + 'T00:00Z'), amount: total }]) : null };
}

// ---------- checks every data file must pass. Used by the Data status page, the tests and the weekly job
export function audit(T, { ask, guide = [], auctions = [], stages = [] }) {
  const bad = [], ids = new Set(), box = (la, ln) => la > 6 && la < 24 && ln > 70 && ln < 86, http = u => /^https?:\/\/[^\s]+\.[^\s]+/.test(u || ''), src = (l, w) => { if (!l?.length) bad.push(`${w}: no source`); (l || []).forEach(s => { if (!http(s.url) || !s.name || !s.kind) bad.push(`${w}: broken source`); }); };
  for (const l of T.LOCATIONS) { if (ids.has(l.id)) bad.push(`${l.id}: repeated`); ids.add(l.id); if (!box(l.lat, l.lng)) bad.push(`${l.id}: outside the region`); if (!T.STATES[l.st]) bad.push(`${l.id}: unknown state`); }
  const pid = new Set(); for (const p of T.PROJECTS) { if (pid.has(p.id)) bad.push(`${p.id}: repeated`); pid.add(p.id); if (!stages.includes(p.stage)) bad.push(`${p.id}: unknown stage`); if (!p.status || !p.caution || !p.next) bad.push(`${p.id}: incomplete`); if ((p.nodes || []).some(n => !box(...n))) bad.push(`${p.id}: point outside the region`); src(p.src, p.id); }
  T.PRICES.forEach(p => { if (!(p.rate > 0)) bad.push(`${p.place}: no rate`); if (!/^\d{4}-\d\d-\d\d$/.test(p.date)) bad.push(`${p.place}: bad date`); src([p.src], p.place); }); T.LAW.forEach(l => src(l.src, l.q));
  for (const [id, a] of ask) { if (!ids.has(id)) bad.push(`${id}: price for an unknown place`); if (!(a.lo > 0 && a.hi >= a.lo)) bad.push(`${id}: bad range`); src([a.src], id); }
  guide.forEach(g => { if (!ids.has(g.id)) bad.push(`${g.id}: value for an unknown place`); if (!(g.med > 0 && g.max >= g.med)) bad.push(`${g.id}: bad government value`); }); auctions.forEach(a => { if (!T.STATES[a.st] || !/^\d{4}-\d\d-\d\d$/.test(a.date)) bad.push(`${a.place}: bad auction record`); src(a.src, a.place); });
  return bad;
}
export function register(groups) { // [[label, [source, ...]], ...] -> one row per web address
  const M = new Map(); for (const [label, L] of groups) for (const s of L) { const r = M.get(s.url) || { ...s, uses: new Set(), n: 0, host: s.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] }; r.uses.add(label); r.n++; M.set(s.url, r); }
  return [...M.values()].map(r => ({ ...r, uses: [...r.uses], gov: /\.(gov|nic)\.in$|(^|\.)rbi\.org\.in$/.test(r.host) })).sort((a, b) => b.gov - a.gov || b.n - a.n || a.host.localeCompare(b.host));
}
export function readKML(text) { // Placemarks with a Point or Polygon -> GeoJSON features
  const un = t => t.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim(), co = t => t.trim().split(/\s+/).map(c => c.split(',').slice(0, 2).map(Number)), F = [];
  for (const [, m] of text.matchAll(/<(?:\w+:)?Placemark\b[^>]*>([\s\S]*?)<\/(?:\w+:)?Placemark>/g)) { const name = un(m.match(/<(?:\w+:)?name>([\s\S]*?)<\/(?:\w+:)?name>/)?.[1] || ''), pg = [...m.matchAll(/<(?:\w+:)?outerBoundaryIs>[\s\S]*?<(?:\w+:)?coordinates>([\s\S]*?)<\/(?:\w+:)?coordinates>/g)].map(x => [co(x[1])]), pt = m.match(/<(?:\w+:)?Point\b[\s\S]*?<(?:\w+:)?coordinates>([\s\S]*?)<\/(?:\w+:)?coordinates>/); if (pg.length) F.push({ type: 'Feature', properties: { name }, geometry: { type: 'MultiPolygon', coordinates: pg } }); else if (pt) F.push({ type: 'Feature', properties: { name }, geometry: { type: 'Point', coordinates: co(pt[1])[0] } }); }
  return { type: 'FeatureCollection', features: F };
}
export function importGeo(text) { // GeoJSON or KML points and polygons -> [{name, lat, lng, poly}]
  if (/^\s*(<\?xml|<kml)/.test(text)) text = JSON.stringify(readKML(text));
  const g = JSON.parse(text), F = g.type === 'FeatureCollection' ? g.features : g.type === 'Feature' ? [g] : [{ geometry: g, properties: {} }], ok = p => Array.isArray(p) && isFinite(p[0]) && isFinite(p[1]) && Math.abs(p[1]) <= 90 && Math.abs(p[0]) <= 180;
  return (F || []).slice(0, 100).flatMap((f, i) => { const G = f?.geometry, name = String(f?.properties?.name || `Imported ${i + 1}`).slice(0, 80); if (G?.type === 'Point' && ok(G.coordinates)) return [{ name, lat: +G.coordinates[1], lng: +G.coordinates[0] }]; const rings = G?.type === 'Polygon' ? [G.coordinates?.[0]] : G?.type === 'MultiPolygon' ? G.coordinates?.map(c => c[0]) : [];
    return (rings || []).filter(r => Array.isArray(r) && r.length >= 4 && r.length < 2000 && r.every(ok)).map((r, k, all) => { const q = r.slice(0, -1).map(p => [+p[1], +p[0]]); return { name: all.length > 1 ? `${name} (${k + 1})` : name, lat: q.reduce((s, p) => s + p[0], 0) / q.length, lng: q.reduce((s, p) => s + p[1], 0) / q.length, poly: q }; }); });
}
// What the weekly check could not open. Only a page the site says is gone counts as broken. Anything else may just be shut to GitHub's computers.
const WHY = { 404: 'Page removed', 410: 'Page removed', 429: 'Limited our visits', TypeError: 'Could not connect', TimeoutError: 'Took too long' };
export function faults(failed, cited = null) { const L = (failed || []).filter(f => !cited || cited(f.url)).map(f => ({ url: f.url, gone: ['404', '410'].includes(String(f.why)), why: WHY[f.why] || (/^5/.test(f.why) ? 'Site error' : 'No answer') })); return { broken: L.filter(f => f.gone), unsure: L.filter(f => !f.gone) }; }
