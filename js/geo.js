// Geodesy, parsing and export helpers. No dependencies; tested in tests/geo.test.mjs.
const R = 6371008.8, rad = d => d * Math.PI / 180;
export const SQM = { sqm: 1, sqyd: 0.83612736, sqft: 0.09290304, gunta: 101.17141056, acre: 4046.8564224, hectare: 10000, cent: 40.468564224, ground: 222.967296 };
export const UNIT = { sqyd: 'sq yd', sqft: 'sq ft', gunta: 'guntas', acre: 'acres', hectare: 'hectares', cent: 'cents', ground: 'grounds (Tamil Nadu)', sqm: 'sq m' };
export const convert = (v, from, to) => v * SQM[from] / SQM[to];

export function haversine(a, b) { // [lat,lng] -> metres
  const dy = rad(b[0] - a[0]), dx = rad(b[1] - a[1]);
  const h = Math.sin(dy / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dx / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
export const pathLength = pts => pts.slice(1).reduce((s, p, i) => s + haversine(pts[i], p), 0);

export function area(pts) { // spherical polygon area, square metres
  if (pts.length < 3) return 0;
  let s = 0;
  pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; s += rad(q[1] - p[1]) * (2 + Math.sin(rad(p[0])) + Math.sin(rad(q[0]))); });
  return Math.abs(s * R * R / 2);
}
export function selfIntersects(pts) {
  const n = pts.length, o = (a, b, c) => Math.sign((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]));
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    const a = pts[i], b = pts[(i + 1) % n], c = pts[j], d = pts[(j + 1) % n];
    if (o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b)) return true;
  }
  return false;
}
export function centroid(pts) {
  const n = pts.length; return [pts.reduce((s, p) => s + p[0], 0) / n, pts.reduce((s, p) => s + p[1], 0) / n];
}
export function distToLine(p, line) { // p [lat,lng]; line of [lng,lat] (GeoJSON order) -> metres
  const kx = Math.cos(rad(p[0])) * rad(1) * R, ky = rad(1) * R;
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const ax = (line[i - 1][0] - p[1]) * kx, ay = (line[i - 1][1] - p[0]) * ky, bx = (line[i][0] - p[1]) * kx, by = (line[i][1] - p[0]) * ky;
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}
const inRing = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
export function inGeometry([lat, lng], g) {
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  return polys.some(p => inRing(lng, lat, p[0]) && !p.slice(1).some(h => inRing(lng, lat, h)));
}
export function parseLocation(text) { // "17.4, 78.3" or a Google Maps link -> {lat,lng} | {error} | null
  const t = text.trim();
  if (/^https?:\/\/(maps\.app\.goo\.gl|goo\.gl)\//i.test(t)) return { error: 'Short Google Maps links hide the coordinates. Open the link, then copy the long address from the browser.' };
  let u = t; try { u = decodeURIComponent(t); } catch { /* keep raw */ }
  const N = '(-?\\d{1,3}(?:\\.\\d+)?)';
  const m = u.match(new RegExp(`!3d${N}!4d${N}`)) || (/^https?:/i.test(u) && (u.match(new RegExp(`[?&](?:q|query|ll|destination)=(?:loc:)?${N},\\s*\\+?${N}`)) || u.match(new RegExp(`@${N},${N}`)))) || u.match(new RegExp(`^${N}\\s*[, ]\\s*${N}$`));
  if (!m) return /^https?:/i.test(u) ? { error: 'No coordinates found in that link.' } : null;
  const lat = +m[1], lng = +m[2];
  return Math.abs(lat) > 90 || Math.abs(lng) > 180 ? { error: 'Those coordinates are out of range.' } : { lat, lng };
}
export const encodeView = (lat, lng, z) => `at-${lat.toFixed(5).replace('.', 'd')}-${lng.toFixed(5).replace('.', 'd')}-z${Math.round(z)}`;
export function decodeView(h) {
  const m = h.replace(/^#/, '').match(/^at-(\d+)d(\d+)-(\d+)d(\d+)-z(\d+)$/);
  return m && { lat: +`${m[1]}.${m[2]}`, lng: +`${m[3]}.${m[4]}`, z: +m[5] };
}
const xml = s => String(s ?? '').replace(/[<>&'"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]);
const NOTE = 'User-drawn boundary. Not an official land survey.';
export const toGeoJSON = sites => ({ type: 'FeatureCollection', features: sites.map(s => ({
  type: 'Feature', properties: { name: s.name, note: s.poly ? NOTE : '', area_sqm: s.poly ? Math.round(area(s.poly)) : null },
  geometry: s.poly ? { type: 'Polygon', coordinates: [[...s.poly, s.poly[0]].map(p => [p[1], p[0]])] } : { type: 'Point', coordinates: [s.lng, s.lat] } })) });
export const toKML = sites => `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>Bhoomi Intelligence</name>${sites.map(s =>
  `<Placemark><name>${xml(s.name)}</name><description>${s.poly ? NOTE : ''}</description>${s.poly ? `<Polygon><outerBoundaryIs><LinearRing><coordinates>${[...s.poly, s.poly[0]].map(p => `${p[1]},${p[0]},0`).join(' ')}</coordinates></LinearRing></outerBoundaryIs></Polygon>` : `<Point><coordinates>${s.lng},${s.lat},0</coordinates></Point>`}</Placemark>`).join('')}</Document></kml>`;
export const toCSV = rows => rows.map(r => r.map(c => { let s = String(c ?? ''); if (/^[=+@\t\r]|^-(?![\d.]+$)/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\n');
