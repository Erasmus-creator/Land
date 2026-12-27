import test from 'node:test'; import assert from 'node:assert/strict';
import * as g from '../js/geo.js';
const near = (a, b, t) => assert.ok(Math.abs(a - b) <= t, `${a} vs ${b}`);
test('units', () => { near(g.convert(1, 'acre', 'sqyd'), 4840, 1e-6); near(g.convert(1, 'acre', 'gunta'), 40, 1e-9); near(g.convert(1, 'gunta', 'sqyd'), 121, 1e-6); near(g.convert(1, 'acre', 'sqft'), 43560, 1e-6); near(g.convert(1, 'acre', 'cent'), 100, 1e-9); near(g.convert(1, 'ground', 'sqft'), 2400, 1e-6); });
test('one degree of latitude', () => near(g.haversine([17, 78], [18, 78]), 111195, 5));
test('area of a 100 m square near Hyderabad', () => { const dy = 100 / 111195, dx = 100 / (111195 * Math.cos(17.4 * Math.PI / 180)); near(g.area([[17.4, 78.3], [17.4 + dy, 78.3], [17.4 + dy, 78.3 + dx], [17.4, 78.3 + dx]]), 10000, 2); });
test('bow-tie is flagged', () => { assert.ok(g.selfIntersects([[0, 0], [1, 1], [0, 1], [1, 0]])); assert.ok(!g.selfIntersects([[0, 0], [0, 1], [1, 1], [1, 0]])); });
test('distance to a line', () => near(g.distToLine([17.4, 78.3], [[78.2, 17.5], [78.4, 17.5]]), 11119, 5));
test('location parsing', () => {
  assert.deepEqual(g.parseLocation('17.4367, 78.1745'), { lat: 17.4367, lng: 78.1745 });
  assert.deepEqual(g.parseLocation('https://www.google.com/maps/@17.38,78.32,15z'), { lat: 17.38, lng: 78.32 });
  assert.deepEqual(g.parseLocation('https://www.google.com/maps/place/X/@17.1,78.1,15z/data=!3d17.3847!4d78.3203'), { lat: 17.3847, lng: 78.3203 });
  assert.deepEqual(g.parseLocation('https://maps.google.com/?q=17.5,78.6'), { lat: 17.5, lng: 78.6 });
  assert.ok(g.parseLocation('https://maps.app.goo.gl/abc').error); assert.ok(g.parseLocation('95, 200').error); assert.equal(g.parseLocation('Mokila'), null);
});
test('share link round trip', () => { const v = g.decodeView('#' + g.encodeView(17.4367, 78.1745, 13)); assert.deepEqual(v, { lat: 17.4367, lng: 78.1745, z: 13 }); });
test('exports', () => { const s = [{ name: 'A & <B>', lat: 1, lng: 2, poly: [[0, 0], [0, 1], [1, 1]] }]; const r = g.toGeoJSON(s).features[0].geometry.coordinates[0]; assert.deepEqual(r[0], r.at(-1)); assert.match(g.toKML(s), /A &amp; &lt;B&gt;/); assert.equal(g.toCSV([['a,b', '=1+1', -5]]), `"a,b",'=1+1,-5`); });
