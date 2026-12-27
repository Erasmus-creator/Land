// Investment arithmetic. Pure functions; tested in tests/finance.test.mjs. Percentages are passed as 15, not 0.15.
const p = x => (+x || 0) / 100, grow = (v, g, n) => v * (1 + p(g)) ** n;
const bisect = (f, lo, hi) => { let a = f(lo), b = f(hi); if (!isFinite(a) || !isFinite(b) || a * b > 0) return null; for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2, v = f(m); if (a * v <= 0) { hi = m; } else { lo = m; a = v; } } return (lo + hi) / 2; };
export const cagr = (from, to, years) => from > 0 && to > 0 && years > 0 ? (Math.pow(to / from, 1 / years) - 1) * 100 : null;
export const irr = flows => { const r = bisect(k => flows.reduce((s, c, t) => s + c / (1 + k) ** t, 0), -0.95, 10); return r === null ? null : r * 100; };
export const xirr = flows => { const t0 = flows[0].date.getTime(); const r = bisect(k => flows.reduce((s, f) => s + f.amount / (1 + k) ** ((f.date - t0) / 31557600000), 0), -0.95, 10); return r === null ? null : r * 100; };
// Long-term rate applies only when held for more than 24 months; otherwise the slab rate.
export const gainsTax = (net, cost, years, ltcg, slab) => Math.max(0, net - cost) * p(years > 2 ? ltcg : slab);

export function landReturn(i) {
  const price = +i.price || 0, years = Math.max(1, Math.round(+i.years || 1));
  const duty = price * p(i.duty), brokerage = price * p(i.brokerage), acquisition = price + duty + brokerage + (+i.legal || 0) + (+i.survey || 0);
  const dev = +i.development || 0, annual = +i.annual || 0, loan = Math.min(+i.loan || 0, price), interest = loan * p(i.rate);
  const value = grow(price, i.growth, years), net = value * (1 - p(i.selling)), base = acquisition + dev;
  const tax = gainsTax(net, base, years, i.ltcg, i.slab), carry = (annual + interest) * years;
  const invested = base + carry, gross = value - price, profit = net - tax - invested, equity = base - loan;
  const flows = [-equity, ...Array(years).fill(-(annual + interest))]; flows[years] += net - tax - loan;
  const d0 = i.start ? new Date(i.start + 'T00:00') : new Date(2026, 11, 26);
  const x = flows.map((amount, t) => ({ amount, date: new Date(d0.getFullYear() + t, d0.getMonth(), d0.getDate()) }));
  const money = irr(flows), own = equity + carry;
  return { duty, brokerage, acquisition, invested, value, net, tax, carry, gross, profit, equity, own, flows,
    roi: own > 0 ? profit / own * 100 : null, irr: money, xirr: xirr(x), cagr: cagr(invested, net - tax, years),
    real: money === null ? null : ((1 + money / 100) / (1 + p(i.inflation)) - 1) * 100,
    breakEven: breakEvenPrice(invested, base, years, i), years };
}
function breakEvenPrice(invested, base, years, i) { // sale price at which after-tax proceeds equal everything spent
  const s = 1 - p(i.selling); if (s <= 0) return null;
  const v = bisect(x => { const n = x * s; return n - gainsTax(n, base, years, i.ltcg, i.slab) - invested; }, 0, (invested + 1) * 20);
  return v;
}
// Same outlay in another asset: lump sum now, carrying costs added at each year end.
export const alternative = (r, ratePct) => r.flows.reduce((s, _, t) => s + (t === 0 ? r.equity : r.carry / r.years) * (1 + p(ratePct)) ** (r.years - t), 0);

export function rotation(i) {
  const price = +i.price || 0, a = p(i.acquire), s = 1 - p(i.selling), n1 = +i.years1 || 0, n2 = +i.years2 || 0;
  const invested = price * (1 + a), value1 = grow(price, i.growth1, n1), net1 = value1 * s;
  const tax1 = gainsTax(net1, invested, n1, i.ltcg, i.slab), cash1 = net1 - tax1, buy2 = cash1 / (1 + a);
  const rotate = g => { const net = grow(buy2, g, n2) * s; return net - gainsTax(net, cash1, n2, i.ltcg, i.slab); };
  const holdNet = grow(value1, i.growthHold ?? i.growth1, n2) * s, hold = holdNet - gainsTax(holdNet, invested, n1 + n2, i.ltcg, i.slab);
  const rotated = rotate(i.growth2), be = bisect(g => rotate(g) - hold, -50, 300);
  const line = (y, which) => y <= n1 ? grow(price, i.growth1, y) : which === 'hold' ? grow(value1, i.growthHold ?? i.growth1, y - n1) : grow(buy2, i.growth2, y - n1);
  return { invested, value1, net1, tax1, cash1, profit1: cash1 - invested, buy2, rotated, hold, advantage: rotated - hold, breakEvenGrowth: be, friction: value1 - buy2, line, years: n1 + n2 };
}
// Sale deed charges by state and area. Rows: [label, amount]. Rates as reported in 2026; see the law guide for sources.
export const DUTY_AREAS = { TG: [['urban', 'Town or city'], ['gp', 'Gram panchayat']], AP: [['all', 'All areas']], KA: [['urban', 'Bengaluru city'], ['gp', 'Gram panchayat']], TN: [['all', 'All areas']], MH: [['metro', 'Pune, Thane or Nagpur'], ['mumbai', 'Mumbai'], ['gp', 'Gram panchayat']], KL: [['all', 'All areas']], PY: [['all', 'Most buyers'], ['women', 'Woman living there permanently']] };
export function registration(v, st = 'TG', area) {
  const a = DUTY_AREAS[st].some(x => x[0] === area) ? area : DUTY_AREAS[st][0][0], r = [];
  if (st === 'TG') r.push(['Stamp duty, 5.5%', v * .055], ...(a === 'gp' ? [['Registration fee, 2%', v * .02]] : [['Transfer duty, 1.5%', v * .015], ['Registration fee, 0.5%', v * .005]]));
  if (st === 'AP') r.push(['Stamp duty, 5%', v * .05], ['Transfer duty, 1.5%', v * .015], ['Registration fee, 1%', v * .01]);
  if (st === 'KA') r.push(['Stamp duty, 5%', v * .05], ['Cess, 10% of the duty', v * .005], a === 'gp' ? ['Surcharge, 3% of the duty', v * .0015] : ['Surcharge, 2% of the duty', v * .001], ['Registration fee, 2%', v * .02]);
  if (st === 'TN') r.push(['Stamp duty, 7%', v * .07], ['Registration fee, 4%', v * .04]);
  if (st === 'KL') r.push(['Stamp duty, 8%', v * .08], ['Registration fee, 2%', v * .02]);
  if (st === 'PY') r.push(a === 'women' ? ['Stamp duty after the concession, 5%', v * .05] : ['Stamp duty, 10%', v * .1], ['Registration fee, 1.5% (guides differ)', v * .015]);
  if (st === 'MH') r.push(a === 'mumbai' ? ['Stamp duty and cess, 6%', v * .06] : a === 'gp' ? ['Stamp duty, about 4%', v * .04] : ['Stamp duty, cess and local tax, 7%', v * .07], ['Registration fee, 1% up to ₹30,000', Math.min(30000, v * .01)]);
  const total = r.reduce((s, x) => s + x[1], 0); return { rows: r, total, pct: v ? total / v * 100 : 0, area: a };
}
