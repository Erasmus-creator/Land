// Leaflet map: open vector layers bundled with the app, plus online basemaps where the host allows them.
import * as K from './score.js';
import { tiles, credit } from './desk-data.js';
import { area, pathLength, convert, selfIntersects, centroid } from './geo.js';
export function initMap({ geo, T, esc, onPick, onSelect, onDone, toast }) {
  const L = window.L, m = L.map('canvas', { zoomSnap: .5, minZoom: 5, maxZoom: 19, attributionControl: true }), root = m.getContainer();
  m.setView([15.4, 77.6], innerWidth < 700 ? 5 : 6);
  m.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>').addAttribution('© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>, Natural Earth, DataMeet');
  ['base', 'lines', 'dots'].forEach((p, i) => m.createPane(p).style.zIndex = 390 + i * 10);
  const line = (gj, cls, tip) => L.geoJSON(gj, { pane: 'lines', style: f => ({ className: typeof cls === 'function' ? cls(f) : cls, color: null, fillColor: null }), onEachFeature: (f, l) => tip && l.bindTooltip(tip(f), { sticky: true }) });
  const poly = (gj, cls) => L.geoJSON(gj, { pane: 'base', interactive: false, style: () => ({ className: cls }) });
  const dot = (lat, lng, r, cls) => L.circleMarker([lat, lng], { pane: 'dots', radius: r, className: cls });
  const left = new Set(['Isnapur', 'Shankarpally', 'Sangareddy', 'Vijayawada', 'Uran', 'Palghar', 'Virar', 'Alibag', 'Oragadam', 'Mumbai', 'Pune']), stage = p => K.STAGES.find(s => s[0] === p.stage)[1].toLowerCase();
  const lab = (t, c = '') => [esc(t), { permanent: true, direction: left.has(t) ? 'left' : 'right', offset: [left.has(t) ? -8 : 8, 0], className: 'lab ' + c }];
  const roads = k => ({ type: 'FeatureCollection', features: geo.roads.features.filter(f => f.properties.kind === k) }), G = L.layerGroup;
  const proj = T.PROJECTS.filter(p => p.line), swatch = c => `<svg aria-hidden="true"><line x1="0" x2="34" y1="6" y2="6" class="${c}"/></svg>`, sdot = c => `<svg aria-hidden="true"><circle cx="17" cy="6" r="6" class="${c}"/></svg>`;
  const pins = new Map(); T.PROJECTS.filter(p => !p.line).forEach(p => (p.st[0] === 'TG' ? p.nodes.slice(0, 1) : p.nodes).forEach(n => { const k = n.map(x => x.toFixed(2)).join(); (pins.get(k) || pins.set(k, { n, ps: [] }).get(k)).ps.push(p); }));
  const places = new Map(); let tint = null; const wash = () => places.forEach((d, id) => { const e = d.getElement?.(); if (e) e.style.fill = tint ? tint.get(id) : ''; if (e) e.style.stroke = tint ? 'var(--ink)' : ''; });
  const saved = G(), layers = [
    ['Districts', G([poly(geo.districts, 'di')]), 1, ''], ['Outer Ring Road, open', line(roads('orr'), 'r-orr', () => 'Outer Ring Road (simplified)'), 1, swatch('r-orr')], ['National highways near Hyderabad, open', line(roads('nh'), 'r-nh', f => f.properties.ref.replace(/[EW]$/, '').replace('NH', 'NH ') + ' (simplified)'), 1, swatch('r-nh')], ['Main roads elsewhere, generalised', line(roads('maj'), 'r-maj', () => 'Main road (generalised, no number in the data)'), 1, swatch('r-maj')],
    ...proj.map(p => [`${p.name.replace(', northern section', ' north').replace(/ \(.*/, '')}, ${p.stage === 'construction' ? 'under construction' : 'land acquisition'}. Not the alignment`, L.polyline(p.line, { pane: 'lines', className: 'r-' + p.stage }).bindTooltip(`${esc(p.name)}<br>${p.lineNote}`, { sticky: true }), 1, swatch('r-' + p.stage)]),
    ['Railway lines', line(geo.rail, 'r-rail'), 1, swatch('r-rail')], ['Railway stations', G(geo.stations.map(s => dot(s[2], s[3], 4, 'c-st').bindTooltip(esc(s[0]) + ' station'))), 0, sdot('c-st')], ['Airports with flights', G(geo.airports.map(a => dot(a[2], a[3], 5, 'c-air').bindTooltip(esc(a[0]) + ' airport'))), 1, sdot('c-air')],
    ['Project points (hollow: cancelled)', G([...pins.values()].map(x => dot(...x.n, 6, x.ps.every(p => p.stage === 'delayed') ? 'c-off' : 'c-pr').bindTooltip(x.ps.map(p => `<b>${esc(p.name)}</b><br>${stage(p)}${p.approx ? ', pin at nearest town' : ''}`).join('<br>')))), 1, sdot('c-pr')], ['Auction prices', G(T.PRICES.filter(p => p.lat).map((p, i) => dot(p.lat + i * .002, p.lng, 6, 'c-price').bindTooltip(`${esc(p.place)}<br>${esc(p.said)}, ${esc(p.date)}`))), 0, sdot('c-price')],
    ['Research locations', G(T.LOCATIONS.map(l => (places.set(l.id, dot(l.lat, l.lng, 7, 'c-loc')), places.get(l.id)).bindTooltip(...lab(l.name, 'loc')).on('click', e => { if (mode) return; L.DomEvent.stop(e); onSelect(l.id); }))), 1, sdot('c-loc')], ['My land', saved, 1, sdot('c-mine')]];
  poly(geo.states, 'st').addTo(m); layers.forEach(l => l[2] && l[1].addTo(m)); L.geoJSON(geo.states, { filter: f => T.stateCode(f.properties.name), pane: 'lines', interactive: false, style: () => ({ className: 'sb' }) }).addTo(m); T.CITIES.forEach(c => dot(c[1], c[2], 2.5, 'c-city').bindTooltip(...lab(c[0], 'city')).addTo(m)); L.control.scale({ imperial: false }).addTo(m);
  const list = document.querySelector('#layerlist'); list.innerHTML = '<div id="bases"></div>' + layers.map((l, i) => `<label><input type="checkbox" id="ly${i}" ${l[2] ? 'checked' : ''}>${l[3]}<span>${l[0]}</span></label>`).join('');
  layers.forEach((l, i) => document.getElementById('ly' + i).onchange = e => { if (e.target.checked) l[1].addTo(m); else l[1].remove(); wash(); });
  // Online basemaps: offered only if a tile actually loads here.
  const bases = [['Plain', null], ['Streets', L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 })], ['Terrain', L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', { maxNativeZoom: 17, maxZoom: 19, attribution: 'Terrain: <a href="https://opentopomap.org" target="_blank" rel="noopener">OpenTopoMap</a> (CC BY-SA), SRTM' })], ...[2025, 2016].map(y => [`Satellite, ${y}`, L.tileLayer(tiles(y), { maxNativeZoom: 14, maxZoom: 19, attribution: credit(y) })])];
  const probe = new Image(); probe.onload = () => { document.getElementById('bases').innerHTML = bases.map((b, i) => `<label><input type="radio" name="base" value="${i}" ${i ? '' : 'checked'}><span>${b[0]}</span></label>`).join('') + '<hr>'; document.getElementById('bases').onchange = e => { bases.forEach(b => b[1]?.remove()); const b = bases[+e.target.value]; b[1]?.addTo(m); root.classList.toggle('sat', !!b[1]); root.classList.toggle('img', +e.target.value > 2); }; }; if (!window.claude) probe.src = 'https://tile.openstreetmap.org/9/367/230.png';

  let mode = null, pts = [], ghost = G().addTo(m), hl = G().addTo(m), temp = G().addTo(m);
  const bar = document.querySelector('#draw'), out = document.querySelector('#drawout');
  const size = a => a >= 1000 ? `${convert(a, 'sqm', 'acre').toFixed(2)} acres (${Math.round(convert(a, 'sqm', 'sqyd')).toLocaleString('en-IN')} sq yd)` : `${convert(a, 'sqm', 'sqyd').toFixed(0)} sq yd`;
  function sketch() {
    ghost.clearLayers(); if (pts.length > 1) (mode === 'area' ? L.polygon : L.polyline)(pts, { className: 'p-draw', interactive: false, fill: mode === 'area' }).addTo(ghost); pts.forEach(p => dot(...p, 5, 'c-pr').addTo(ghost));
    const len = pathLength(pts); out.textContent = mode === 'line' ? (pts.length < 2 ? 'Click points along the route.' : len >= 1000 ? (len / 1000).toFixed(2) + ' km' : Math.round(len) + ' m') : pts.length < 3 ? 'Click each corner of the land.' : selfIntersects(pts) ? 'Edges cross. Undo the last point.' : size(area(pts));
    document.querySelector('[data-act=finish]').hidden = mode === 'line';
  }
  function tool(k) { mode = mode === k ? null : k; pts = []; ghost.clearLayers(); document.querySelectorAll('#tools button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === mode)); bar.hidden = !mode || mode === 'pin'; root.style.cursor = mode ? 'crosshair' : ''; if (mode) m.doubleClickZoom.disable(); else m.doubleClickZoom.enable(); if (mode === 'pin') toast('Click the map to drop a pin.'); else if (mode) sketch(); }
  m.on('click', e => { const { lat, lng } = e.latlng; if (!mode) return onPick(lat, lng); if (mode === 'pin') { tool(null); temp.clearLayers(); dot(lat, lng, 7, 'c-mine').addTo(temp); return onDone({ lat, lng }); } pts.push([lat, lng]); sketch(); });
  const zoomed = () => root.classList.toggle('far', m.getZoom() < 9); m.on('zoomend', zoomed);
  zoomed();
  const cellPane = m.createPane('cells'); cellPane.style.zIndex = 395; cellPane.style.pointerEvents = 'none'; const canvas = L.canvas({ pane: 'cells' }), cellG = G().addTo(m), ringG = G().addTo(m), adG = G().addTo(m);
  return {
    cells(a) { cellG.clearLayers(); ringG.clearLayers(); (a || []).forEach(c => L.polygon(c.ring, { renderer: canvas, stroke: true, weight: .5, color: c.color, fillColor: c.color, fillOpacity: c.o, interactive: false }).addTo(cellG)); },
    rings(nodes, kms) { ringG.clearLayers(); kms.forEach(k => nodes.forEach(n => L.circle(n, { pane: 'lines', radius: k * 1000, className: 'p-ring', interactive: false }).addTo(ringG))); m.fitBounds(L.latLngBounds(nodes).pad(.1).extend(L.latLng(nodes[0]).toBounds(kms.at(-1) * 2000)), { animate: false }); },
    clearRings: () => ringG.clearLayers(),
    tool, undo() { pts.pop(); sketch(); }, zoom: () => m.getZoom(), clearTemp: () => temp.clearLayers(),
    finish() { if (pts.length < 3) return toast('A boundary needs at least three corners.'); if (selfIntersects(pts)) return toast('Edges cross. Undo the last point first.'); const p = pts, [lat, lng] = centroid(p); tool(null); temp.clearLayers(); L.polygon(p, { className: 'p-draw', interactive: false }).addTo(temp); onDone({ lat, lng, poly: p }); },
    highlight(p, fly) { hl.clearLayers(); if (!p) return; if (!p.poly) dot(p.lat, p.lng, 13, 'c-sel').addTo(hl); if (fly) p.poly ? m.fitBounds(p.poly, { padding: [60, 60], maxZoom: 18, animate: false }) : m.setView([p.lat, p.lng], p.zoom || Math.max(m.getZoom(), 12), { animate: false }); },
    mine(sites) { saved.clearLayers(); sites.forEach(s => { const o = e => { if (mode) return; L.DomEvent.stop(e); onSelect(s.id); }; if (s.poly) L.polygon(s.poly, { className: 'p-mine' }).on('click', o).addTo(saved); dot(s.lat, s.lng, 7, 'c-mine').bindTooltip(...lab(s.name)).on('click', o).addTo(saved); }); },
    paint(f) { tint = f && new Map(T.LOCATIONS.map(l => [l.id, f(l)])); wash(); },
    ads(list, open) { adG.clearLayers(); list.forEach(s => { const o = e => { if (mode) return; L.DomEvent.stop(e); open(s.id); }; if (!s.exact) L.circle([s.lat, s.lng], { pane: 'lines', radius: 1500, className: 'p-ad', interactive: false }).addTo(adG); dot(s.lat, s.lng, 7, 'c-ad').bindTooltip(`${esc(s.name)}<br>${s.exact ? 'Position from the seller' : 'Approximate: locality only'}`).on('click', o).addTo(adG); }); },
    view: v => m.setView([v[0], v[1]], innerWidth < 700 ? Math.max(5, v[2] - 1) : v[2], { animate: false }), fit: f => m.fitBounds(L.geoJSON(f).getBounds(), { animate: false }), fitPoints: n => m.fitBounds(L.latLngBounds(n).pad(.3), { maxZoom: 12, animate: false }), size: () => m.invalidateSize({ animate: false }), show: () => setTimeout(() => m.invalidateSize(), 0)
  };
}
