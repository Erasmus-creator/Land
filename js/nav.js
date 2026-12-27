// Investment Navigator engine. Pure functions, tested in tests/nav.test.mjs. Weights and cut-offs are unvalidated research assumptions.
import { gainsTax, irr, cagr } from './finance.js';
import { convert } from './geo.js';
const clamp = (x, a = 0, b = 100) => Math.max(a, Math.min(b, x)), q = x => (+x || 0) / 100;
const solve = (f, lo, hi) => { let a = f(lo), b = f(hi); if (!isFinite(a) || !isFinite(b) || a * b > 0) return null; for (let i = 0; i < 120; i++) { const m = (lo + hi) / 2, v = f(m); if (a * v <= 0) hi = m; else { lo = m; a = v; } } return (lo + hi) / 2; };

// ---------- the money plan
export const emi = (loan, rate, years) => { if (!(loan > 0) || !(years > 0)) return 0; const r = q(rate) / 12, n = years * 12; return r ? loan * r / (1 - (1 + r) ** -n) : loan / n; };
export const owed = (loan, rate, years, after) => { if (!(loan > 0) || after >= years) return 0; const r = q(rate) / 12, e = emi(loan, rate, years), n = after * 12; return r ? loan * (1 + r) ** n - e * ((1 + r) ** n - 1) / r : loan - e * n; };
export const required = (from, to, years) => cagr(from, to, years);
export function plan(o) { // reserve is kept aside and left out of both sides; yearly savings earn the deposit rate until the end
  const years = Math.round(+o.years), own = (+o.capital || 0) - (+o.reserve || 0), loan = +o.loan || 0, fixed = +o.fixed || 0, land = Math.max(0, (own + loan - fixed) / (1 + q(o.buy)));
  const pay = emi(loan, o.loanRate, o.loanYears) * 12, hold = land * q(o.hold), save = +o.yearly || 0, left = owed(loan, o.loanRate, o.loanYears, years), base = own + loan, paid = t => t <= Math.floor(o.loanYears || 0) ? pay : 0;
  const pot = Array.from({ length: years }, (_, i) => save * (1 + q(o.cash)) ** (years - 1 - i)).reduce((a, b) => a + b, 0);
  const end = (g, taxed = true) => { const value = land * (1 + q(g)) ** years, sale = value * (1 - q(o.sell)), tax = taxed ? gainsTax(sale, base, years, o.ltcg, o.slab) : 0; return { value, sale, tax, net: sale - tax - left + pot }; };
  const put = [own, ...Array.from({ length: years }, (_, i) => save + hold + paid(i + 1))], fv = r => put.reduce((s, x, t) => s + x * (1 + q(r)) ** (years - t), 0);
  const rate = solve(r => fv(r) - o.target, -90, 1000), growth = land > 0 ? solve(g => end(g).net - o.target, -90, 1000) : null, growthPre = land > 0 ? solve(g => end(g, false).net - o.target, -90, 1000) : null;
  const at = end(o.growth), flows = put.map(x => -x); flows[years] += at.net; const spent = put.reduce((a, b) => a + b, 0);
  return { years, own, loan, land, acquire: base - land, base, emi: pay / 12, left, pot, put, spent, rate, growth, growthPre, multiple: o.target / spent, at, pre: end(o.growth, false).net, irr: irr(flows), profit: at.net - spent, gap: at.net - o.target, breakEven: land > 0 ? solve(g => end(g).net - spent, -90, 1000) : null, end };
}
// Cut-offs are ours. They compare the land growth you need with house price growth, deposits and one well-known winner.
export function feasible(g) {
  if (g === null || !isFinite(g)) return ['Not enough to assess', 'none', 0];
  return g <= 6.5 ? ['Relatively modest', 'good', 1] : g <= 9 ? ['Moderate', 'good', 2] : g <= 13 ? ['Ambitious', 'warn', 3] : g <= 18 ? ['Highly aggressive', 'bad', 4] : ['Speculative', 'bad', 5];
}
export function alternatives(o, g) { // what would have to change if land grew at g instead
  let years = null; for (let y = 1; y <= 40; y++) if (plan({ ...o, years: y }).end(g).net >= o.target) { years = y; break; }
  const f = k => x => plan({ ...o, [k]: x }).end(g).net - o.target, now = plan(o).end(g).net;
  return { reach: now, years, capital: now >= o.target ? null : solve(f('capital'), o.capital, o.target * 20), yearly: now >= o.target ? null : solve(f('yearly'), +o.yearly || 0, o.target) };
}

// ---------- matching places
export const WEIGHTS = { budget: 15, horizon: 10, future: 15, value: 15, jobs: 10, risk: 15, liquidity: 10, exec: 5, data: 5 };
export const FACTORS = [['budget', 'Fits your budget'], ['horizon', 'Fits your time'], ['future', 'Future infrastructure'], ['value', 'Price against similar places'], ['jobs', 'Access to jobs'], ['risk', 'Fits the risk you accept'], ['liquidity', 'Ease of selling'], ['exec', 'Project execution'], ['data', 'Evidence available']];
export const MIN_COVER = 60;
const WAIT = { 1: 12, 2: 8, 3: 5, 4: 3, 5: 3 }; // years each stage usually needs, an assumption
export const budgetFit = (land, size, ask) => !ask ? null : land < ask.lo * size ? 0 : ask.hi <= ask.lo || land >= ask.hi * size ? 100 : Math.round(50 + 50 * (land - ask.lo * size) / ((ask.hi - ask.lo) * size));
export function match({ land, size, years, risk, ask, a, weights = WEIGHTS }) { // a: Alpha Radar assessment
  const need = WAIT[a.stage.n], v = { budget: budgetFit(land, size, ask), horizon: need ? Math.round(clamp(100 * years / need)) : null, future: a.v.future, value: a.v.value, jobs: a.v.jobs, risk: a.v.exec === null ? null : clamp(a.v.exec + { low: 0, mid: 20, high: 40 }[risk]), liquidity: a.v.liquidity, exec: a.v.exec, data: Math.round(a.t.cover) };
  let s = 0, k = 0, all = 0; for (const [f] of FACTORS) { const w = +weights[f] || 0; all += w; if (v[f] !== null && v[f] !== undefined) { s += w * v[f]; k += w; } }
  return { v, score: k ? s / k : null, cover: all ? 100 * k / all : 0, over: v.budget === 0 };
}
export const FLOOR = { low: 75, mid: 35, high: 0 };
export function riskOf(a, ask) { // each risk kept separate
  const e = a.v.exec, top = a.stage.n;
  return [['Projects', e === null ? ['Unknown', 'none'] : e >= 75 ? ['Lower', 'good'] : e >= 45 ? ['Moderate', 'warn'] : ['High', 'bad'], e === null ? 'No unfinished project nearby to judge.' : `${e} of 100 of the promised work nearby is past planning.`],
    ['Price', !ask && !a.gap ? ['Unknown', 'none'] : a.gap && a.gap.z > 1 ? ['High', 'bad'] : ['Moderate', 'warn'], a.gap ? `Government value is ${Math.abs(Math.round(a.gap.gap))}% ${a.gap.gap < 0 ? 'below' : 'above'} places at a similar distance.` : ask ? 'Only asking prices are known, not sale prices.' : 'No price evidence loaded.'],
    ['Selling later', a.v.liquidity === null ? ['Unknown', 'none'] : a.v.liquidity >= 60 ? ['Lower', 'good'] : ['High', 'bad'], a.v.liquidity === null ? 'No open source counts land sales by village.' : 'From your own rating.'],
    ['Legal', a.lim ? ['High', 'bad'] : ['Not checked', 'none'], a.lim ? 'A building restriction is known here.' : 'Belongs to a parcel, not a place.'],
    ['Lake, flood and forest', a.lim ? ['High', 'bad'] : ['Not checked', 'none'], 'Official maps must be checked by survey number.'],
    ['Data', a.t.cover >= 80 ? ['Lower', 'good'] : a.t.cover >= 60 ? ['Moderate', 'warn'] : ['High', 'bad'], `${Math.round(a.t.cover)}% of the growth score has evidence.`]];
}
export const riskClass = a => a.lim ? ['Restricted', 'bad'] : a.v.exec === null ? ['Not enough data', 'none'] : a.v.exec >= 75 && a.stage.n >= 3 ? ['Moderate', 'warn'] : a.v.exec >= 45 ? ['Moderate to high', 'warn'] : ['High', 'bad'];

// ---------- advertisements
const NUM = '([\\d][\\d,]*(?:\\.\\d+)?)', val = s => +String(s).replace(/,/g, ''), CR = /cr/i;
const UNITS = [['sqyd', 'sq\\.?\\s*(?:yards?|yds?|yrds?)\\.?|square\\s*(?:yards?|yds?)|sqyds?|sqyrds?|gaj'], ['sqft', 'sq\\.?\\s*(?:ft|feet|foot)\\.?|square\\s*(?:feet|foot|ft)|sqft|sft'], ['sqm', 'sq\\.?\\s*(?:m|mt|mtrs?|met(?:er|re)s?)\\b\\.?|square\\s*met(?:er|re)s?|sqm'], ['acre', 'acres?'], ['gunta', 'gun(?:th?|t)as?'], ['cent', 'cents?'], ['hectare', 'hectares?'], ['ground', 'grounds?']];
export const safeUrl = u => { try { const x = new URL(String(u).trim()); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
export function parseAd(text) { // reads only what is written; anything not found stays empty
  const t = String(text).replace(/\u00a0/g, ' ').slice(0, 20000), o = {}, all = UNITS.map(u => u[1]).join('|'), unit = s => UNITS.find(u => new RegExp('^(?:' + u[1] + ')$', 'i').test(s.trim()))?.[0];
  const url = t.match(/https?:\/\/[^\s<>"']+/i); if (url) o.url = safeUrl(url[0].replace(/[).,]+$/, ''));
  const s = t.replace(/https?:\/\/\S+/gi, ' '), money = '(?:₹|rs\\.?|inr)?\\s*' + NUM + '\\s*(crores?|cr\\b\\.?|lakhs?|lacs?|lac\\b|l\\b|k\\b|thousand)?', mult = w => !w ? 1 : CR.test(w) ? 1e7 : /^l/i.test(w) ? 1e5 : 1e3;
  const rate = s.match(new RegExp(money + '\\s*(?:\\/-?)?\\s*(?:per|\\/|an?|each)\\s*(' + all + ')', 'i')); if (rate && unit(rate[3])) o.rate = { v: val(rate[1]) * mult(rate[2]), unit: unit(rate[3]) };
  const rest = rate ? s.replace(rate[0], ' ') : s, ext = [...rest.matchAll(new RegExp(NUM + '\\s*[-]?\\s*(' + all + ')(?![a-z])', 'gi'))].map(m => ({ v: val(m[1]), unit: unit(m[2]) })).filter(x => x.v > 0 && x.unit);
  if (ext[0]) { o.extent = ext[0].v; o.unit = ext[0].unit; const other = ext.find(e => e.unit !== o.unit); if (other) o.also = other; }
  const big = [...rest.matchAll(new RegExp('(?:₹|rs\\.?|inr)?\\s*' + NUM + '\\s*(crores?|cr\\b|lakhs?|lacs?|lac\\b|l\\b)', 'gi'))].map(m => val(m[1]) * mult(m[2])), sym = [...rest.matchAll(new RegExp('(?:₹|rs\\.?|inr)\\s*' + NUM, 'gi'))].map(m => val(m[1])).filter(v => v >= 1e5);
  const price = big[0] ?? sym[0]; if (price) o.price = price; else if (o.rate && o.extent) { o.price = Math.round(o.rate.v * convert(o.extent, o.unit, o.rate.unit)); o.worked = true; }
  if (/\b(?:hmda|dtcp|crda|vmrda|bmrda|biaapa|bda|cmda|pmrda|cidco|gp|panchayat)\b[^.\n]{0,24}\bapprov/i.test(s)) o.approval = s.match(/\b(hmda|dtcp|apcrda|crda|vmrda|bmrda|biaapa|bda|cmda|pmrda|cidco|gp|panchayat)\b[^.\n]{0,24}\bapprov/i)[1].toUpperCase();
  const rera = s.match(/\bP\d{11}\b|\bTN\/\d+\/[A-Za-z]+\/\d+\/\d{4}\b|\bPRM\/[A-Z]{2}\/RERA\/[\w/]+/i); if (rera) o.rera = rera[0]; o.reraSaid = /\brera\b/i.test(s);
  const sv = s.match(/survey\s*(?:no|number|nos)?\.?\s*:?\s*(\d+[\w/&, -]{0,20})/i); if (sv) o.survey = sv[1].trim().replace(/[,&\s-]+$/, '');
  const rd = s.match(/(\d{2,3})\s*[-]?\s*(?:ft|feet|foot)\.?\s*(?:wide\s*)?(?:road|rd)\b/i); if (rd) o.road = +rd[1];
  o.seller = /\bowner\b/i.test(s) ? 'owner' : /\b(?:agent|broker|dealer)\b/i.test(s) ? 'agent' : /\b(?:builder|developer)s?\b/i.test(s) ? 'developer' : '';
  return o;
}
export const words = s => new Set(String(s).toLowerCase().match(/[a-z]{4,}/g) || []);
export const alike = (a, b) => { const x = words(a), y = words(b); if (x.size < 8 || y.size < 8) return 0; let n = 0; for (const w of x) if (y.has(w)) n++; return n / (x.size + y.size - n); };
export const sqyd = ad => ad.extent > 0 ? convert(+ad.extent, ad.unit || 'sqyd', 'sqyd') : null;
export function flags(ad, { others = [], ask = null, gov = null, near = [], today }) { // things to clear up. None of them proves wrongdoing.
  const F = [], t = ad.text || '', y = sqyd(ad), r = y && ad.price ? ad.price / y : null, add = (l, m) => F.push([l, m]), days = d => d ? Math.round((new Date(today) - new Date(d)) / 864e5) : null;
  if (ad.rate && y && ad.price && !ad.worked) { const x = ad.rate.v * convert(ad.extent, ad.unit, ad.rate.unit); if (Math.abs(x / ad.price - 1) > .05) add('bad', `The rate times the size comes to ₹${Math.round(x).toLocaleString('en-IN')}, not the price shown.`); }
  if (ad.also && Math.abs(convert(ad.also.v, ad.also.unit, ad.unit) / ad.extent - 1) > .05) add('bad', 'The ad gives two sizes that do not match each other.');
  if (r && ask && r < ask.lo * .6) add('bad', 'The price is far below what others ask here. Find out why before anything else.'); else if (r && gov && r < gov) add('bad', 'The price is below the government value. Stamp duty is still charged on the government value.');
  if (r && ask && r > ask.hi * 1.3) add('warn', 'The price is well above the asking range for this place.');
  for (const o of others) { if (o.id === ad.id) continue; const oy = sqyd(o); if (ad.url && o.url === ad.url) add('warn', `Same link as “${o.name}”.`); else if (alike(t, o.text || '') > .8) add('warn', `The wording is almost the same as “${o.name}”.`); else if (y && oy && Math.abs(y / oy - 1) < .005 && o.near === ad.near && ad.near && Math.abs(ad.price / o.price - 1) > .03) add('warn', `Same size and place as “${o.name}”, at a different price. It may be one plot advertised twice.`); }
  if (!ad.survey) add('warn', 'No survey number. Without it, no record can be checked.');
  if (ad.approval && !/\b(?:lp|tlp|permit|no\.?|number)\b[\s.:]*[\w/]*\d/i.test(t)) add('warn', `Says ${ad.approval} approved but gives no approval number.`);
  if (ad.reraSaid && !ad.rera) add('warn', 'Mentions RERA without a registration number.');
  if (/guarante|assured\s+(?:return|appreciation|rent|income)|sure\s+shot|double\s+(?:your|in)|\brisk[- ]?free/i.test(t)) add('bad', 'Promises a return. Nobody can promise what land will do.');
  if (/today only|last few|hurry|limited (?:time|period)|token (?:advance|amount)|pay (?:an )?advance|spot (?:booking|registration)|book now/i.test(t)) add('warn', 'Pushes you to pay or book quickly. Pay nothing until the papers are checked.');
  for (const n of near) if (n.said.test(t)) add(n.km > 10 ? 'bad' : 'warn', n.km > 10 ? `Advertises ${n.name}, which is about ${Math.round(n.km)} km away in our records.` : `Advertises ${n.name}. Ask for the official alignment and check it is not taking this land.`);
  const age = days(ad.posted); if (age === null) add('warn', 'No date recorded for the ad, so it may be old.'); else if (age > 90) add('warn', `The ad is ${age} days old. Ask if it is still for sale.`);
  return F;
}
export function deal(ad, p) { // p: duty %, brokerage %, legal, survey, develop, budget, growths, years, target %, sell, ltcg, slab, goal
  const price = +ad.price || 0, y = sqyd(ad), duty = price * q(p.duty), broker = price * q(p.brokerage), fixed = (+p.legal || 0) + (+p.survey || 0) + (+p.develop || 0), all = price + duty + broker + fixed, out = (g, n, cut = 0) => { const sale = price * (1 + q(g)) ** n * (1 - q(cut)) * (1 - q(p.sell)), tax = gainsTax(sale, all, n, p.ltcg, p.slab); return { value: price * (1 + q(g)) ** n, sale, tax, net: sale - tax, rate: cagr(all, sale - tax, n), profit: sale - tax - all, real: (sale - tax) / (1 + q(p.inflation)) ** n }; };
  const yearsTo = g => { for (let n = 1; n <= 40; n++) if (out(g, n).net >= p.goal) return n; return null; };
  const maxFit = Math.max(0, (p.budget - fixed) / (1 + q(p.duty) + q(p.brokerage)));
  return { price, yards: y, perYard: y ? price / y : null, perAcre: y ? price / y * 4840 : null, perFoot: y ? price / y / 9 : null, duty, broker, fixed, all, left: p.budget - all, fits: all <= p.budget, maxFit, out, yearsTo, breakEven: solve(v => { const s = v * (1 - q(p.sell)); return s - gainsTax(s, all, p.years, p.ltcg, p.slab) - all; }, 0, all * 20) };
}
export const offer = (price, growth, p) => { // highest price that still earns the target, if this land is worth the asking price today
  const sale = price * (1 + q(growth)) ** p.years * (1 - q(p.sell)), fixed = (+p.legal || 0) + (+p.survey || 0) + (+p.develop || 0), c = 1 + q(p.duty) + q(p.brokerage);
  return solve(x => { const all = x * c + fixed; return sale - gainsTax(sale, all, p.years, p.ltcg, p.slab) - all * (1 + q(p.want)) ** p.years; }, 0, sale);
};

// ---------- splitting the money
export function splits(o) { // picks: [{name, lo, main}] cheapest first is not assumed; size in sq yd; fixed cost per purchase
  const n = o.years, out = [], net = (land, all, g, t = n) => { const s = land * (1 + q(g)) ** t * (1 - q(o.sell)); return s - gainsTax(s, all, t, o.ltcg, o.slab); }, cash = (x, t = n) => x * (1 + q(o.cash)) ** t, buy = x => Math.max(0, (x - o.fixed) / (1 + q(o.buy)));
  const add = (key, name, parts, keep, later = 0) => { // parts: [{pick, money, start}]
    const P = parts.map(p => ({ ...p, land: buy(p.money), t: n - (p.start || 0) })), short = P.filter(p => p.pick && p.land < p.pick.lo * o.size), worst = P.length ? P.reduce((a, b) => a.money > b.money ? a : b) : null;
    const total = (g, dead) => P.reduce((s, p) => s + net(p.land, p.money, dead && dead(p) ? 0 : g, p.t), 0) + cash(keep) + 0;
    out.push({ key, name, parts: P, keep, ok: !short.length && P.every(p => p.t > 0 && p.land > 0), short, spent: P.reduce((s, p) => s + p.money, 0), costs: P.reduce((s, p) => s + p.money - p.land, 0), biggest: o.capital ? P.reduce((m, p) => Math.max(m, p.money), 0) / o.capital * 100 : 0, low: total(o.low), mid: total(o.mid), fail: total(o.mid, p => worst && p.pick?.main && p.pick.main === worst.pick?.main || p === worst), shared: P.length > 1 && P.every(p => p.pick?.main && p.pick.main === P[0].pick.main) });
  };
  const [a, b, c] = o.picks, C = o.capital, w = Math.min(3, n - 1);
  if (a) { add('one', 'One property', [{ pick: a, money: C }], 0); add('cash', 'One property and 30% kept in deposits', [{ pick: a, money: C * .7 }], C * .3); }
  if (b) add('two', 'Two properties', [{ pick: a, money: C / 2 }, { pick: b, money: C / 2 }], 0);
  if (c) add('three', 'Three properties', [a, b, c].map(pick => ({ pick, money: C / 3 })), 0);
  if (b && w > 0) add('phase', `Half now, half after ${w} year${w > 1 ? 's' : ''}`, [{ pick: a, money: C / 2 }, { pick: b, money: C / 2 * (1 + q(o.cash)) ** w, start: w }], 0);
  return out;
}

// ---------- repeated buying and selling
export function cycles(o) { // legs: [{years, growth}]; wait = months between sale and next purchase, at the cash rate; cut = discount taken on each sale before the last
  let money = +o.capital, t = 0, costs = 0, tax = 0; const rows = [];
  o.legs.forEach((l, i) => { const land = money / (1 + q(o.buy)), last = i === o.legs.length - 1, value = land * (1 + q(l.growth)) ** l.years, gross = value * (1 - (last ? 0 : q(o.cut))), sale = gross * (1 - q(o.sell)), tx = gainsTax(sale, money, l.years, o.ltcg, o.slab), out = sale - tx; costs += money - land + value - sale; tax += tx; rows.push({ start: t, years: l.years, growth: l.growth, money, land, value, sale, tax: tx, out }); t += l.years; money = out; if (!last && o.wait) { money *= (1 + q(o.cash)) ** (o.wait / 12); t += o.wait / 12; } });
  const land = o.capital / (1 + q(o.buy)), hv = land * (1 + q(o.hold)) ** t, hs = hv * (1 - q(o.sell)), ht = gainsTax(hs, o.capital, t, o.ltcg, o.slab), hold = hs - ht;
  return { rows, end: money, years: t, costs, tax, hold, holdTax: ht, holdCosts: o.capital - land + hv - hs, edge: money - hold };
}
