'use strict';
// Turnuva: 3-5 kişi. Herkes herkesle oynar, en iyi iki kişi finale kalır.
const Turnuva = (() => {
  function fixture(ids) { // daire yöntemi: aynı kişi olabildiğince üst üste oynamaz
    const a = [...ids]; if (a.length % 2) a.push(null); const n = a.length, out = [];
    for (let r = 0; r < n - 1; r++) { for (let i = 0; i < n / 2; i++) { const x = a[i], y = a[n - 1 - i]; if (x !== null && y !== null) out.push(r % 2 ? [y, x] : [x, y]); } a.splice(1, 0, a.pop()); } return out;
  }
  const make = (ids) => ({ ids: [...ids], left: fixture(ids), res: [], gone: [], now: null, champ: null });
  function table(t) {
    const row = Object.fromEntries(t.ids.map((id) => [id, { id, o: 0, g: 0, a: 0, y: 0 }]));
    for (const [a, b, x, y] of t.res) { const A = row[a], B = row[b]; A.o++; B.o++; A.a += x; A.y += y; B.a += y; B.y += x; (x > y ? A : B).g++; }
    const duel = (p, q) => { for (const [a, b, x, y] of t.res) { if (a === p && b === q) return y - x; if (a === q && b === p) return x - y; } return 0; };
    return Object.values(row).sort((p, q) => t.gone.includes(p.id) - t.gone.includes(q.id) || q.g - p.g || (q.a - q.y) - (p.a - p.y) || q.a - p.a || duel(p.id, q.id));
  }
  // Sıradaki maç: { a, b, final }; turnuva bittiyse null (t.champ dolu)
  function next(t) {
    if (t.champ) return null; if (t.now) { const ga = t.gone.includes(t.now.a), gb = t.gone.includes(t.now.b); if (!ga && !gb) return t.now; if (t.now.final) { t.champ = ga && gb ? null : ga ? t.now.b : t.now.a; t.son = [t.now.a, t.now.b, 0, 0]; t.now = null; return null; } t.now = null; }
    const i = t.left.findIndex(([a, b]) => !t.gone.includes(a) && !t.gone.includes(b)); if (i > 0) t.left.unshift(...t.left.splice(i, 1)); // kopan varsa onun maçı sona kalır
    while (t.left.length) { const [a, b] = t.left[0], ga = t.gone.includes(a), gb = t.gone.includes(b); if (!ga && !gb) return t.now = { a, b, final: false }; t.left.shift(); if (ga !== gb) t.res.push([a, b, ga ? 0 : 3, ga ? 3 : 0]); }
    const top = table(t).filter((r) => !t.gone.includes(r.id)); if (top.length < 2) { t.champ = top[0]?.id ?? null; return null; } return t.now = { a: top[0].id, b: top[1].id, final: true };
  }
  function done(t, x, y) { const m = t.now; if (!m) return; t.now = null; if (m.final) { t.champ = x > y ? m.a : m.b; t.son = [m.a, m.b, x, y]; } else { t.left.shift(); t.res.push([m.a, m.b, x, y]); } }
  function leave(t, id) { if (t.ids.includes(id) && !t.gone.includes(id)) t.gone.push(id); if (t.now?.final && !t.champ && t.gone.includes(id) && (t.now.a === id || t.now.b === id)) return; }
  // Oynanabilecek maç kalmadıysa dönmesi beklenen kopmuş kişiler
  function bekle(t) { if (t.champ) return []; const g = (l) => l.filter((x) => t.gone.includes(x)); if (t.now?.final) return g([t.now.a, t.now.b]); if (t.left.some((m) => !g(m).length)) return []; return [...new Set(t.left.flatMap(g))]; }
  // Kopan kişi yeni bağlantıyla döndü: her yerde eskisinin yerine geçer
  function swap(t, o, n) { const f = (x) => (x === o ? n : x); t.ids = t.ids.map(f); t.left = t.left.map((m) => m.map(f)); t.res = t.res.map(([a, b, x, y]) => [f(a), f(b), x, y]); t.gone = t.gone.filter((x) => x !== o); if (t.now) { t.now.a = f(t.now.a); t.now.b = f(t.now.b); } }
  return { bekle, swap, make, next, done, leave, table, fixture };
})();
if (typeof module !== 'undefined') module.exports = Turnuva;
