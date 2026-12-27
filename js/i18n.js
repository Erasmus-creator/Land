// Swaps interface wording after each page is drawn. English stays the source; anything without a translation is left in English, never guessed.
export const LANGS = { te: { name: 'తెలుగు', load: () => import('./te.js'), names: 'data/te-names.json', font: 'Anek+Telugu' } }; // Kannada, Tamil and Malayalam can be added here
export const clean = s => s.replace(/\s+/g, ' ').trim();
export function translator({ WORDS, RULES }, names = new Map()) { const t = s => { const k = clean(s); if (!k) return null; if (WORDS.has(k)) return WORDS.get(k); if (names.has(k)) return names.get(k); for (const [re, f] of RULES) { const m = k.match(re); if (m) return f(m, t) || null; } return null; }; return t; }
export async function startLang(code, places) {
  const L = LANGS[code]; if (!L) return null; const [mod, raw] = await Promise.all([L.load(), fetch(L.names).then(r => r.ok ? r.json() : {}).catch(() => ({}))]), names = new Map(places.filter(p => raw[p.id.slice(4)]).map(p => [p.name, raw[p.id.slice(4)]])), t = translator(mod, names);
  document.documentElement.lang = code; const f = document.createElement('link'); f.rel = 'stylesheet'; f.href = `https://fonts.googleapis.com/css2?family=${L.font}:wght@400;500;600;700&display=swap`; document.head.append(f);
  const skip = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE']), text = n => { if (!n.parentElement || skip.has(n.parentElement.tagName) || n.parentElement.closest('[data-keep]')) return; const s = n.nodeValue, r = t(s); if (r !== null && r !== clean(s)) n.nodeValue = s.match(/^\s*/)[0] + r + s.match(/\s*$/)[0]; }, attrs = e => { for (const a of ['placeholder', 'aria-label', 'title']) { const v = e.getAttribute?.(a), r = v && t(v); if (r) e.setAttribute(a, r); } if (e.dataset?.l) { const r = t(e.dataset.l); if (r) e.dataset.l = r; } };
  const walk = root => { if (root.nodeType === 3) return text(root); if (root.nodeType !== 1) return; attrs(root); root.querySelectorAll('[placeholder],[aria-label],[title],[data-l]').forEach(attrs); const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), A = []; while (w.nextNode()) A.push(w.currentNode); A.forEach(text); };
  walk(document.body); new MutationObserver(M => M.forEach(m => m.addedNodes.forEach(walk))).observe(document.body, { childList: true, subtree: true });
  return { note: mod.NOTE, names: new Map([...names].map(([en, te]) => [te, en])), t };
}
