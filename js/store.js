// Saved land lives in this browser. On claude.ai it is also kept in the viewer's private store, so it follows them between devices.
const KEY = 'bhoomi-v1';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
export const state = Object.assign({ sites: [], weights: null, calc: {}, ratings: {}, compare: [] }, read());
let remote = null, onChange = () => {};
const pending = new Map(); let busy = false;
export const live = () => state.sites.filter(s => !s.deleted && !s.ad);
export const ads = () => state.sites.filter(s => !s.deleted && s.ad); // saved advertisements share the private store but are not parcels
export function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; } }
async function flush() {
  if (busy || !remote) return; busy = true;
  while (pending.size) { const [id, s] = pending.entries().next().value; pending.delete(id); try { await remote.doc(id).set(JSON.parse(JSON.stringify(s))); } catch { /* kept locally; retried on next change */ } }
  busy = false;
}
export function put(site) {
  site.updated = Date.now(); const i = state.sites.findIndex(s => s.id === site.id);
  if (i < 0) state.sites.push(site); else state.sites[i] = site;
  if (remote) { pending.set(site.id, site); setTimeout(flush, 500); }
  return save();
}
export const remove = id => { const s = state.sites.find(x => x.id === id); if (s) put({ id, deleted: true, name: s.name, lat: s.lat, lng: s.lng }); };
export async function connect(cb) {
  onChange = cb; if (!window.claude?.use) return;
  try {
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); const id = db && user && await user.id(); if (!id) return;
    remote = db.collection('data/users/' + id); const snap = await remote.get(); const seen = new Map(snap.docs.map(d => [d.id, d.data()])); let changed = false;
    for (const [k, r] of seen) { const i = state.sites.findIndex(s => s.id === k); if (i < 0) { state.sites.push(JSON.parse(JSON.stringify(r))); changed = true; } else if ((r.updated || 0) > (state.sites[i].updated || 0)) { state.sites[i] = JSON.parse(JSON.stringify(r)); changed = true; } }
    for (const s of state.sites) if ((s.updated || 0) > (seen.get(s.id)?.updated || 0)) pending.set(s.id, s);
    flush(); if (changed) { save(); onChange(); }
  } catch { remote = null; }
}
export async function download(filename, data, type = 'text/plain') {
  if (window.claude?.use) { const d = await window.claude.use('downloads'); if (d) { await d.save({ filename, data }); return; } throw new Error('Downloads are not available in this view.'); }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
