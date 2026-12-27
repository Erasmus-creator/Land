// Dated satellite scenes and land-cover counts from open services. Address builders are pure and tested; the fetchers are thin.
// Landsat: USGS, public domain. Sentinel-2: Copernicus, free for any use with credit. Land cover: Impact Observatory, Microsoft and Esri, CC BY 4.0. Water: EC JRC/Google.
export const PC = 'https://planetarycomputer.microsoft.com/api/', OLD = [1990, 1995, 2000, 2005, 2010, 2015], NEW0 = 2016;
export const years = now => [...OLD, ...Array.from({ length: +now.slice(0, 4) - NEW0 }, (_, i) => NEW0 + i), 'latest'];
export const mission = y => y === 'latest' || y >= NEW0 ? 'sentinel-2-l2a' : 'landsat-c2-l2';
const shift = (d, days) => new Date(Date.parse(d + 'T00:00Z') + days * 864e5).toISOString().slice(0, 10);
export function span(y, now, wide) { // the dry season, when skies are clear. wide = second try
  if (y === 'latest') return [shift(now, wide ? -240 : -75), now];
  const a = mission(y) === 'landsat-c2-l2' ? (wide ? 2 : 1) : (wide ? 1 : 0); return a ? [`${y - a}-11-01`, `${y + a}-04-30`] : [`${y - 1}-12-01`, `${y}-04-30`];
}
export function searchBody(y, lat, lng, now, wide) {
  const col = mission(y), [a, b] = span(y, now, wide), ls = col === 'landsat-c2-l2', q = { 'eo:cloud_cover': { lt: wide ? 25 : 8 } };
  if (ls) q.platform = { in: y >= 2004 ? ['landsat-5', 'landsat-8'] : ['landsat-4', 'landsat-5', 'landsat-7'] }; // Landsat 7 has striped gaps after May 2003
  return { collections: [col], intersects: { type: 'Point', coordinates: [+lng.toFixed(4), +lat.toFixed(4)] }, datetime: `${a}/${b}`, limit: 60, query: q, fields: { include: ['id', 'properties.datetime', 'properties.eo:cloud_cover', 'properties.platform', 'properties.s2:nodata_pixel_percentage'], exclude: ['assets', 'links', 'geometry'] } };
}
export function pick(features, y, now) { // least cloud first, then nearest to the season asked for; scenes that are partly empty go last
  const mid = y === 'latest' ? Date.parse(now) : Date.UTC(y, 1, 1), F = (features || []).map(f => ({ id: f.id, col: mission(y), date: String(f.properties?.datetime || '').slice(0, 10), cloud: +(f.properties?.['eo:cloud_cover'] ?? 100), gap: +(f.properties?.['s2:nodata_pixel_percentage'] || 0), sat: f.properties?.platform || '' })).filter(f => /^\d{4}-\d\d-\d\d$/.test(f.date) && /^[\w.-]+$/.test(f.id));
  return F.sort((a, b) => (a.gap > 30) - (b.gap > 30) || Math.round(a.cloud / 2) - Math.round(b.cloud / 2) || Math.abs(Date.parse(a.date) - mid) - Math.abs(Date.parse(b.date) - mid))[0] || null;
}
export const dot = s => s.col === 'landsat-c2-l2' ? 30 : 10;
export const credit = s => s.col === 'landsat-c2-l2' ? `Landsat, ${s.date}, courtesy of the U.S. Geological Survey` : `Contains modified Copernicus Sentinel data ${s.date.slice(0, 4)}`;
export const HOST = 'served by <a href="https://planetarycomputer.microsoft.com" target="_blank" rel="noopener">Microsoft Planetary Computer</a>';

// One cropped picture for a view, not dozens of tiles: the service allows about 60 requests every few minutes.
export const cropURL = (s, [w, so, e, n], px = 1000) => { const ratio = (n - so) / ((e - w) * Math.cos((n + so) / 2 * Math.PI / 180)), h = Math.round(px * Math.min(1.6, Math.max(.4, ratio))); return `${PC}data/v1/item/bbox/${[w, so, e, n].map(v => +v.toFixed(5)).join()}/${px}x${h}.jpg?dst_crs=EPSG:3857&collection=${s.col}&item=${s.id}&` + (s.col === 'landsat-c2-l2' ? 'assets=red&assets=green&assets=blue&color_formula=gamma+RGB+2.7%2C+saturation+1.5%2C+sigmoidal+RGB+15+0.55' : 'assets=visual&asset_bidx=visual%7C1%2C2%2C3&nodata=0'); };
export const boxAt = (lat, lng, km) => { const y = km / 2 / 110.6, x = km / 2 / 111.32 / Math.cos(lat * Math.PI / 180); return [lng - x, lat - y, lng + x, lat + y]; };

// ---------- land cover counted inside an area, read straight from the public files. Same edition for every year
export const LC_YEARS = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025], LC = { 7: 'Built-up', 5: 'Crops', 2: 'Trees', 11: 'Grass and scrub', 8: 'Bare ground', 1: 'Water', 4: 'Flooded plants' };
export const zone = (lat, lng) => `${Math.floor((lng + 180) / 6) + 1}${lat < 8 ? 'N' : lat < 16 ? 'P' : 'Q'}`; // map sheet, for 0 to 24 degrees north
export const coverFile = (z, y) => `https://lulctimeseries.blob.core.windows.net/lulctimeseriesv003/lc${y}/${z}_${y}0101-${y < 2024 ? `${y + 1}0101` : `${y}1231`}.tif`;
export function utm(lat, lng, zn) { // WGS84 to UTM metres, northern half
  const a = 6378137, f = 1 / 298.257223563, k = .9996, e = f * (2 - f), r = Math.PI / 180, p = lat * r, l = (lng - (zn * 6 - 183)) * r, s = Math.sin(p), c = Math.cos(p), t = Math.tan(p), N = a / Math.sqrt(1 - e * s * s), q = e / (1 - e), T = t * t, C = q * c * c, A = c * l, M = a * ((1 - e / 4 - 3 * e * e / 64 - 5 * e ** 3 / 256) * p - (3 * e / 8 + 3 * e * e / 32 + 45 * e ** 3 / 1024) * Math.sin(2 * p) + (15 * e * e / 256 + 45 * e ** 3 / 1024) * Math.sin(4 * p) - (35 * e ** 3 / 3072) * Math.sin(6 * p));
  return [k * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * q) * A ** 5 / 120) + 500000, k * (M + N * t * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * q) * A ** 6 / 720))];
}
export function ring(lat, lng, km, n = 48) { const k = Math.cos(lat * Math.PI / 180); return Array.from({ length: n }, (_, i) => { const t = i / n * 2 * Math.PI; return [lat + km / 110.6 * Math.sin(t), lng + km / 111.32 / k * Math.cos(t)]; }); }
export function tally(data, w, poly) { // data: class numbers, row by row. w: {x0, y1, cols, rows, size} in metres. poly: corners in the same metres
  const n = {}; let all = 0; for (let r = 0; r < w.rows; r++) { const y = w.y1 - (r + .5) * w.size, X = []; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i][1] > y) !== (poly[j][1] > y)) X.push((poly[j][0] - poly[i][0]) * (y - poly[i][1]) / (poly[j][1] - poly[i][1]) + poly[i][0]); X.sort((a, b) => a - b);
    for (let k = 0; k + 1 < X.length; k += 2) for (let c = Math.max(0, Math.ceil((X[k] - w.x0) / w.size - .5)); c < w.cols && w.x0 + (c + .5) * w.size <= X[k + 1]; c++) { const v = data[r * w.cols + c]; if (v) { n[v] = (n[v] || 0) + 1; all++; } } } return { n, all };
}
export const shares = ({ n, all }) => all ? Object.fromEntries(Object.entries(n).map(([k, v]) => [k, v / all * 100])) : null;
export const builtShare = s => { const dry = s ? 100 - (s[1] || 0) : 0; return dry > .5 ? (s[7] || 0) / dry * 100 : null; }; // built-up as a share of dry land

// ---------- water seen from space, 1984 to 2024. Not a lake boundary
export const WATER = 'https://storage.googleapis.com/water-world/tiles2024/occurrence/{z}/{x}/{y}.png', WATER_CREDIT = 'Water 1984 to 2024: EC JRC/Google';
export const occurrence = p => p[3] ? Math.max(1, Math.round(p[3] / 2.55)) : 0; // the published tiles store how often water was seen, in percent, as opacity
export const HEIGHT = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
export const metres = ([r, g, b]) => r * 256 + g + b / 256 - 32768;
export function tileAt(lat, lng, z) { const n = 2 ** z, X = (lng + 180) / 360 * n, s = Math.sin(lat * Math.PI / 180), Y = (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n; return { x: Math.floor(X), y: Math.floor(Y), px: Math.min(255, Math.floor((X % 1) * 256)), py: Math.min(255, Math.floor((Y % 1) * 256)) }; }

// ---------- fetchers
const wait = ms => new Promise(r => setTimeout(r, ms));
export async function ask(url, body, tries = 3) { // the service limits how fast it can be asked, so back off and stay polite
  for (let i = 0; i < tries; i++) { if (i) await wait(2000 * 2 ** (i - 1)); try { const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(25000) }); if (r.ok) return await r.json(); if (r.status < 429 && r.status !== 403) break; } catch { /* try again */ } } throw new Error('No answer');
}
const memo = new Map();
export async function scene(y, lat, lng, now) { const k = [y, lat.toFixed(2), lng.toFixed(2)].join(); if (memo.has(k)) return memo.get(k); let s = null; for (const wide of [false, true]) { s = pick((await ask(PC + 'stac/v1/search', searchBody(y, lat, lng, now, wide))).features, y, now); if (s) break; } memo.set(k, s); return s; }
let lib; const reader = () => lib ||= new Promise((ok, no) => { if (window.GeoTIFF) return ok(window.GeoTIFF); const e = document.createElement('script'); e.src = 'vendor/geotiff.js'; e.onload = () => ok(window.GeoTIFF); e.onerror = () => { lib = null; no(new Error('No reader')); }; document.head.append(e); });
const files = new Map();
export async function cover(poly, year) { // poly: [[lat, lng], ...] -> {shares, cells, edge}
  const la = poly.map(p => p[0]), ln = poly.map(p => p[1]), mid = [(Math.min(...la) + Math.max(...la)) / 2, (Math.min(...ln) + Math.max(...ln)) / 2], z = zone(...mid), zn = parseInt(z, 10), P = poly.map(p => utm(p[0], p[1], zn)), xs = P.map(p => p[0]), ys = P.map(p => p[1]), u = coverFile(z, year), G = await reader();
  if (!files.has(u)) files.set(u, G.fromUrl(u).then(t => t.getImage(0)).catch(e => { files.delete(u); throw e; })); const im = await files.get(u), [x0, , , y1] = im.getBoundingBox(), s = 10, W = im.getWidth(), H = im.getHeight();
  const w = [Math.floor((Math.min(...xs) - x0) / s), Math.floor((y1 - Math.max(...ys)) / s), Math.ceil((Math.max(...xs) - x0) / s), Math.ceil((y1 - Math.min(...ys)) / s)], q = [Math.max(0, w[0]), Math.max(0, w[1]), Math.min(W, w[2]), Math.min(H, w[3])]; if (q[2] <= q[0] || q[3] <= q[1]) throw new Error('Outside the sheet');
  const d = (await im.readRasters({ window: q }))[0], t = tally(d, { x0: x0 + q[0] * s, y1: y1 - q[1] * s, cols: q[2] - q[0], rows: q[3] - q[1], size: s }, P); return { shares: shares(t), cells: t.all, edge: q.some((v, i) => v !== w[i]) };
}
const pix = new Map();
export function pixels(url) { if (!pix.has(url)) pix.set(url, new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); ok(x.getImageData(0, 0, i.width, i.height)); }; i.onerror = () => { pix.delete(url); no(new Error('No picture')); }; i.src = url; })); return pix.get(url); }
const px = (im, x, y) => im.data.slice((y * im.width + x) * 4, (y * im.width + x) * 4 + 4), fill = (u, z, t) => u.replace('{z}', z).replace('{x}', t.x).replace('{y}', t.y);
export async function sampler(tpl, z) { return async (lat, lng) => { const t = tileAt(lat, lng, z); return px(await pixels(fill(tpl, z, t)), t.px, t.py); }; }
export async function groundCheck(lat, lng) { // nearest water ever seen within 2 km, and how the spot sits against the land around it
  const W = await sampler(WATER, 13), H = await sampler(HEIGHT, 12), k = Math.cos(lat * Math.PI / 180), out = { water: null, share: 0, height: null }; let seen = 0, wet = 0;
  try { for (let r = 0; r <= 2000; r += 40) { const n = r ? Math.max(8, Math.round(2 * Math.PI * r / 60)) : 1; for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, o = occurrence(await W(lat + r * Math.sin(a) / 110600, lng + r * Math.cos(a) / 111320 / k)); if (r <= 500) { seen++; if (o) wet++; } if (o && !out.water) out.water = { m: r, often: o }; } if (out.water && r > 500) break; } out.share = wet / seen * 100; out.waterOK = true; } catch { out.waterOK = false; }
  try { const h0 = metres(await H(lat, lng)), ringH = []; for (const r of [300, 600, 1000]) for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * Math.PI; ringH.push(metres(await H(lat + r * Math.sin(a) / 110600, lng + r * Math.cos(a) / 111320 / k))); } ringH.sort((a, b) => a - b); out.height = { m: h0, lower: ringH.filter(h => h < h0 - 1).length / ringH.length * 100, mid: ringH[18], range: ringH.at(-1) - ringH[0] }; } catch { out.height = null; }
  return out;
}
