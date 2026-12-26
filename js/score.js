// Explainable location score with legal vetoes. Weights and cut-offs are unvalidated research assumptions.
import { distToLine, haversine } from './geo.js';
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
  const roads = geo.roads.features, near = kind => { let b = { km: Infinity }; for (const f of roads) if (f.properties.kind === kind) { const km = distToLine(pt, f.geometry.coordinates) / 1000; if (km < b.km) b = { km, name: f.properties.ref.replace(/[EW]$/, '') }; } return b; };
  let st = { km: Infinity }; for (const s of geo.stations) { const km = haversine(pt, [s[2], s[3]]) / 1000; if (km < st.km) st = { km, name: s[0] }; }
  return { orr: near('orr'), nh: near('nh'), rail: st, airport: { km: haversine(pt, [17.235983, 78.429536]) / 1000, name: 'RGIA' } };
}
export const projectKm = (pt, pr) => pr.nodes?.length ? Math.min(...pr.nodes.map(n => haversine(pt, n) / 1000)) : null;
export function infraIndex(pt, projects) {
  const hits = projects.map(pr => { const km = projectKm(pt, pr); return km === null || pr.skipIndex ? null : { pr, km, effect: stageW[pr.stage] * (pr.size ?? 1) * ramp(km, 3, 30) / 100 }; }).filter(h => h && h.effect > .02).sort((a, b) => b.effect - a.effect);
  return { value: Math.round(100 * (1 - hits.reduce((s, h) => s * (1 - h.effect), 1))), hits };
}
export function connectIndex(d) {
  const parts = [['Outer Ring Road', d.orr, 2, 40], ['National highway', d.nh, 1, 20], ['Railway station', d.rail, 2, 20], ['Airport', d.airport, 10, 80]].map(([label, x, f, z]) => ({ label, km: x.km, name: x.name, value: ramp(x.km, f, z) }));
  return { value: Math.round(parts.reduce((s, x) => s + x.value, 0) / parts.length), parts };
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
