import test from 'node:test'; import assert from 'node:assert/strict';
import * as f from '../js/finance.js';
const near = (a, b, t = 1) => assert.ok(Math.abs(a - b) <= t, `${a} vs ${b}`);
test('rotation reproduces the worked example in the project brief (no tax)', () => {
  const r = f.rotation({ price: 2e6, growth1: 15, years1: 5, acquire: 8, selling: 2, growth2: 12, years2: 5, ltcg: 0, slab: 0 });
  near(r.invested, 2160000); near(r.value1, 4022714); near(r.net1, 3942260); near(r.profit1, 1782260); near(r.hold, 7929293); near(r.rotated, 6304312, 2); near(r.advantage, -1624981, 3);
});
test('break-even growth makes rotating equal to holding', () => {
  const i = { price: 2e6, growth1: 15, years1: 5, acquire: 8, selling: 2, growth2: 12, years2: 5, ltcg: 12.5, slab: 30 }, r = f.rotation(i);
  near(f.rotation({ ...i, growth2: r.breakEvenGrowth }).advantage, 0, 1);
});
test('irr and xirr', () => { near(f.irr([-100, 0, 121]), 10, 1e-6); near(f.xirr([{ amount: -100, date: new Date(2024, 0, 1) }, { amount: 110, date: new Date(2025, 0, 1) }]), 10, .05); });
const base = { price: 1e6, duty: 7.5, brokerage: 1, legal: 10000, survey: 5000, development: 0, annual: 0, loan: 0, rate: 0, years: 5, growth: 10, selling: 2, ltcg: 12.5, slab: 30, inflation: 5 };
test('land return adds up', () => { const r = f.landReturn(base); near(r.acquisition, 1100000); near(r.value, 1610510); near(r.net, 1578299.8); near(r.tax, (1578299.8 - 1100000) * .125); near(r.profit, r.net - r.tax - r.invested, 1e-6); near(r.irr, r.cagr, 1e-6); });
test('break-even sale price returns exactly what was spent', () => { const r = f.landReturn({ ...base, annual: 20000 }); const g = ((r.breakEven / 1e6) ** .2 - 1) * 100; near(f.landReturn({ ...base, annual: 20000, growth: g }).profit, 0, 1); });
test('a loan changes equity, not price', () => { const r = f.landReturn({ ...base, loan: 500000, rate: 9 }); near(r.equity, 600000); near(r.carry, 225000); near(r.flows.reduce((a, b) => a + b, 0), r.profit, 1e-6); });
test('short holding uses the slab rate', () => { assert.equal(f.gainsTax(200, 100, 2, 12.5, 30), 30); assert.equal(f.gainsTax(200, 100, 3, 12.5, 30), 12.5); assert.equal(f.gainsTax(50, 100, 3, 12.5, 30), 0); });
test('sale deed charges by state', () => {
  const t = (st, a, v = 1e6) => { const r = f.registration(v, st, a); near(r.rows.reduce((s, x) => s + x[1], 0), r.total, 1e-6); return r.total; };
  near(t('TG', 'urban'), 75000, .01); near(t('TG', 'gp'), 75000, .01); near(t('AP'), 75000, .01); near(t('KA', 'urban'), 76000, .01); near(t('KA', 'gp'), 76500, .01); near(t('TN'), 110000, .01);
  near(t('MH', 'mumbai', 1e7), 630000, .01); near(t('MH', 'metro', 1e7), 730000, .01); near(t('MH', 'metro', 1e6), 80000, .01);
  assert.equal(f.registration(1e6, 'TN', 'nonsense').area, 'all');
});
