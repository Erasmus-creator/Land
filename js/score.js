// Explainable location score with legal vetoes. Weights and cut-offs are unvalidated research assumptions.
import { distToLine, haversine } from './geo.js';
import { CITIES } from './content.js';
export const FACTORS = [
  ['infra', 'Infrastructure development', 20, 'Computed'], ['connect', 'Location and connectivity', 15, 'Computed'],
  ['jobs', 'Employment and economic growth', 15, 'Your rating'], ['value', 'Valuation attractiveness', 15, 'Your rating'],
  ['legal', 'Legal and planning readiness', 15, 'From checklist'], ['momentum', 'Development momentum', 10, 'Your rating'],
  ['exit', 'Exit liquidity', 5, 'Your rating'], ['env', 'Environmental suitability', 5, 'Your rating']];
export const DEFAULT_WEIGHTS = Object.fromEntries(FACTORS.map(f => [f[0], f[2]]));
export const STAGES = [['speculative', 'Speculative or unverified', 0], ['announced', 'Announced', .1], ['feasibility', 'Feasibility or DPR', .2], ['approved', 'Approved', .45], ['funded', 'Funded', .55], ['tender', 'Tender awarded', .7], ['land', 'Land acquisition', .55], ['construction', 'Under construction', .85], ['operational', 'Operational', 1], ['delayed', 'Delayed or cancelled', 0]];
const stageW = Object.fromEntries(STAGES.map(s => [s[0], s[2]]));
export const ESSENTIAL = ['chain', 'ec', 'authority', 'access', 'prohibited', 'conversion', 'approval', 'zoning', 'ftl', 'court', 'acquisition'];
export const BAD = ['discrepancy', 'review', 'litigation'];
const ramp = (km, full, zero) => Math.max(0, Math.min(1, (zero - km) / (zero - full))) * 100;

export function distances(pt, geo) { // straight-line kilometres
  const roads = geo.roads.features, near = (...kinds) => { let b = { km: Infinity }; for (const f of roads) if (kinds.includes(f.properties.kind)) { const km = distToLine(pt, f.geometry.coordinates) / 1000; if (km < b.km) b = { km, name: f.properties.ref.replace(/[EW]$/, '') }; } return b; };
  let st = { km: Infinity }; for (const s of geo.stations) { const km = haversine(pt, [s[2], s[3]]) / 1000; if (km < st.km) st = { km, name: s[0] }; }
  const nearest = (list, la, ln) => list.reduce((b, x) => { const km = haversine(pt, [x[la], x[ln]]) / 1000; return km < b.km ? { km, name: x[0] } : b; }, { km: Infinity });
  const orr = near('orr'), ring = orr.km < 60, nh = near('nh', 'maj');
  // Away from Hyderabad the road and station data is coarse. A long gap there means missing data, not a remote place.
  if (!ring) { if (nh.km > 10) nh.km = null; if (st.km > 25) st = { km: null }; }
  return { orr, ring, nh, rail: st, airport: nearest(geo.airports, 2, 3), city: nearest(CITIES, 1, 2) };
}
export const projectKm = (pt, pr) => pr.nodes?.length ? Math.min(...pr.nodes.map(n => haversine(pt, n) / 1000)) : null;
export function infraIndex(pt, projects) {
  const hits = projects.map(pr => { const km = projectKm(pt, pr); return km === null || pr.skipIndex ? null : { pr, km, effect: stageW[pr.stage] * (pr.size ?? 1) * (pr.approx ? .5 : 1) * ramp(km, 3, 30) / 100 }; }).filter(h => h && h.effect > .02).sort((a, b) => b.effect - a.effect);
  if (!hits.length) return { value: null, hits };
  return { value: Math.round(100 * (1 - hits.reduce((s, h) => s * (1 - h.effect), 1))), hits };
}
export function connectIndex(d) {
  const parts = [d.ring ? ['Outer Ring Road', d.orr, 2, 40] : ['Nearest large city', d.city, 10, 100], [d.ring ? 'National highway' : 'Mapped main road', { ...d.nh, name: d.ring ? d.nh.name : '' }, 1, 20], ['Railway station', d.rail, 2, 20], ['Airport', d.airport, 10, 80]].map(([label, x, f, z]) => ({ label, km: x.km, name: x.name, value: x.km === null ? null : ramp(x.km, f, z) })), known = parts.filter(x => x.value !== null);
  return { value: Math.round(known.reduce((s, x) => s + x.value, 0) / known.length), parts };
}
export function legalState(checks = {}, items = []) {
  const vals = items.map(i => [i[0], checks[i[0]] || 'open']), verified = vals.filter(v => v[1] === 'verified').length;
  const issues = vals.filter(v => BAD.includes(v[1])).map(v => v[0]), open = ESSENTIAL.filter(k => !['verified', 'na'].includes(checks[k]));
  const na = vals.filter(v => v[1] === 'na').length, total = items.length - na;
  return { verified, total, issues, open, touched: vals.some(v => v[1] !== 'open'), value: total ? Math.round(100 * verified / total) : 0, blocked: issues.length > 0, cleared: !issues.length && !open.length };
}
export function score(values, weights, legal) { // values: factor -> 0..100 or null
  let sum = 0, known = 0, all = 0;
  for (const [k] of FACTORS) { const w = +weights[k] || 0; all += w; if (values[k] !== null && values[k] !== undefined) { sum += w * values[k]; known += w; } }
  const total = known ? sum / known : null, completeness = all ? 100 * known / all : 0;
  let verdict, tone;
  if (legal?.blocked) { verdict = 'Vetoed: unresolved legal or planning issue'; tone = 'bad'; }
  else if (completeness < 70) { verdict = 'Insufficient evidence'; tone = 'none'; }
  else {
    const c = total >= 85 ? 'High-priority research candidate' : total >= 70 ? 'Promising research candidate' : total >= 55 ? 'Watchlist' : total >= 40 ? 'Speculative' : 'Low priority';
    if (total >= 70 && !legal?.cleared) { verdict = 'Held at watchlist: essential legal checks are open'; tone = 'warn'; } else { verdict = c; tone = total >= 70 ? 'good' : total >= 55 ? 'warn' : 'none'; }
  }
  return { total, completeness, verdict, tone };
}
