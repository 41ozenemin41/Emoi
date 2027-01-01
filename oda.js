'use strict';
// Oda: kim var, kim oynuyor, turnuva sırası, izleyici hareketleri ve menüdeki oda bölümü.
let kim = 'pc', haber = '', davetli = false;
const warn = (t) => { $('uyari').textContent = t; $('uyari').hidden = !t; clearTimeout(warn.t); warn.t = setTimeout(() => { $('uyari').hidden = true; }, 4000); };
const Oda = (() => {
  const clean = (t, n) => String(t ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').trim().slice(0, n), WAIT = { mesale: 120, bok: 4, yuh: 4, yazi: 1.5 };
  let list = [], game = null; // herkeste aynı liste; game: { t: turnuva ya da null, ids, jokers }, yalnız odayı kuranda
  let nextT = 0, last = new Map(), jokers = new Set(), tek = new Set(), bitti = {}, bahis = new Map(), iptal = false, ikili = '', giden = new Map(), kop = new Map(), secim = -1, tahT = 0, joker = true, hak = {}, live = null;
  const who = (id) => list.find((p) => p.id === id), ad = (id) => who(id)?.ad || 'Biri', players = () => list.filter((p) => p.rol === 'o');
  let uid = store.get('uid', ''); if (!uid) { uid = [...crypto.getRandomValues(new Uint8Array(8))].map((v) => v.toString(16).padStart(2, '0')).join(''); store.set('uid', uid); }
  const share = () => Net.all({ t: 'oda', k: list, oyun: !!game }), tell = (m) => Net.all({ t: 'haber', m });
  const playing = (id) => !!g && !g.done && g.ids.includes(id);

  // Turnuvada hava: üçü (açık, kar, yağmur) karışık gelir, arka arkaya aynısı gelmez
  function hava(t) { if (!t.hava?.length) { const p = [0, 1, 2]; for (let i = 2; i; i--) { const j = Math.random() * (i + 1) | 0; [p[i], p[j]] = [p[j], p[i]]; } if (p[0] === t.eski) p.push(p.shift()); t.hava = p; } return t.eski = t.hava.shift(); }
  const kit = (i, y) => (KIYAFET[i] && Number.isInteger(i) && (y | 0) >= KIYAFET[i].y ? i : 0);

  /* ---- Odayı kuran: istekler ---- */
  function enter(id, m) {
    const same = clean(m.ad, 12) || 'Oyuncu'; let n = same, i = 2; while (list.some((p) => p.ad === n)) n = same.slice(0, 10) + ' ' + i++;
    if (id === Net.id) { list = []; game = null; jokers = new Set(); last = new Map(); }
    const u = clean(m.u, 32), esk = u && id !== Net.id && list.find((p) => p.u === u); if (esk) leave(esk.id); // aynı telefon yeniden girdi, eski bağlantısı düşsün
    const gd = giden.get(u), don = gd && game && game === gd.oyun && !game.t?.champ; if (don) { const f = (x) => (x === gd.id ? id : x); if (game.t) Turnuva.swap(game.t, gd.id, id); game.ids = game.ids.map(f); if (live) live.ids = live.ids.map(f); if (g?.net && !g.done) g.ids = g.ids.map(f); giden.delete(u); } const sira = don || (!canli() && !game?.t); n = same; i = 2; while (list.some((p) => p.ad === n)) n = same.slice(0, 10) + ' ' + i++;
    list.push({ id, u, ad: n, kafa: Object.hasOwn(HEADS, m.c) ? m.c : 'emin', y: Math.max(0, Math.min(99999, m.y | 0)), g: kit(m.g, m.y), rol: don || (sira && players().length < 5) ? 'o' : 's', oto: !sira }); share();
    if (id !== Net.id) { tell(don ? `${n} geri döndü, kaldığı yerden devam ediyor` : sira ? `${n} odaya girdi` : `${n} odaya girdi, sıradaki oyunda oynar`); if (g?.net && live) Net.to(id, { ...live, ara: true }); if (g?.net && g.mola) Net.to(id, { t: 'mola', ad: 'Biri' }); if (don && kop.has(gd.id)) { clearTimeout(kop.get(gd.id)); kop.delete(gd.id); if (!kop.size) { const me = g; Net.all({ t: 'kopma', ad: n, geri: true }); setTimeout(() => { if (g === me && !kop.size) Net.all({ t: 'kopson' }); }, 3000); } } }
  }
  const canli = () => !!game && (!!live || (!!g?.net && !g.done)); // maç oynanıyor
  const katil = () => { for (const p of list) if (p.oto && p.rol === 's' && players().length < 5) { p.rol = 'o'; p.oto = false; } }; // maç sürerken gelenler sıradaki oyuna katılır
  function leave(id) {
    if (!who(id)) return; const n = ad(id); if (game && (game.t ? game.t.ids : game.ids).includes(id)) giden.set(who(id).u, { id, ad: n, oyun: game, at: Date.now() }); list = list.filter((p) => p.id !== id); share(); tell(`${n} odadan ayrıldı`); if (!game) return;
    if (game.t) Turnuva.leave(game.t, id); const i = g && !g.done ? g.ids.indexOf(id) : -1;
    if (i >= 0) { if (g.mola) Net.all({ t: 'devam' }); const me = g; Net.all({ t: 'kopma', ad: n }); kop.set(id, setTimeout(() => { kop.delete(id); if (g !== me || g.done) return; Net.all({ t: 'kopson' }); iptal = true; g.s.s[1 - i] = g.s.s[i] + 3; g.s.f = 3; g.s.t = 0; g.extra = ['bitti']; }, 45000)); } // maçtaki kişi koparsa oyun donar; 45 saniyede dönmezse rakibi kazanır
  }
  // Tahmin maçın ilk 15 saniyesine kadar ve gol olmadan yapılır
  const acikMi = () => !!g && !g.done && !(g.s.s[0] + g.s.s[1]) && (g.s.f === 0 || (g.s.h === 1 && g.s.c > g.s.half - 15));
  // Birebirde final maçı: aynı iki kişi bir maçı bitirdiyse, üst üste ikinci maçta seçenek olarak gelir
  const cift = (a, b) => (who(a) && who(b) ? [who(a).u, who(b).u].sort().join('|') : '-'), finalVar = (a, b) => !!ikili && ikili === cift(a, b);
  const kupaAdi = (t) => clean(t, 18).toLocaleUpperCase('tr');
  function begin(f) {
    if (game) return; const p = players(); if (p.length < 2) return warn('En az iki kişi "Oynayacağım" demeli.');
    jokers = new Set(); Net.all({ t: 'joker', v: true }); game = { t: p.length > 2 ? Turnuva.make(p.map((x) => x.id)) : null, ids: p.slice(0, 2).map((x) => x.id), n: 0, kupa: p.length > 2 ? kupaAdi($('kupa').value) : '' }; giden = new Map(); if (game.t) store.set('kupa', clean($('kupa').value, 18)); $('kupa').blur(); share(); if (!game.t) return play(f); Net.all({ t: 'fikstur', m: game.t.left.map(([a, b]) => [ad(a), ad(b)]), kupa: game.kupa }); clearTimeout(nextT); nextT = setTimeout(play, 12000);
  }
  function play(f) {
    clearTimeout(nextT); for (const x of kop.values()) clearTimeout(x); kop = new Map(); tek = new Set(); bahis = new Map(); iptal = false; if (!game) return; let m = { a: game.ids[0], b: game.ids[1], final: !!f && finalVar(game.ids[0], game.ids[1]) }; if (game.t) { if (bekliyor()) return; m = Turnuva.next(game.t); if (!m && game.t.champ) return Net.all(tablo({ t: 'sonuc', gec: true })); } if (!m || !who(m.a) || !who(m.b)) return lobby();
    live = { t: 'mac', ids: [m.a, m.b], h: [who(m.a).kafa, who(m.b).kafa], ad: [ad(m.a), ad(m.b)], g: [who(m.a).g, who(m.b).g], final: !!m.final, turnuva: !!game.t, hava: game.t && !m.final ? hava(game.t) : 0, kupa: game.kupa, kisa: game.n++ > 0 && !m.final }; Net.all(live);
  }
  // Sırası gelen kopmuşsa 45 saniye beklenir, dönmezse o maçları hükmen kaybeder
  function bekliyor() { const b = Turnuva.bekle(game.t).filter((id) => [...giden.values()].some((x) => x.id === id && Date.now() - x.at < 45000)); if (!b.length) return false; const n = [...giden.values()].filter((x) => b.includes(x.id)).map((x) => x.ad); Net.all({ t: 'bekleme', ad: n.join(', ') }); clearTimeout(nextT); nextT = setTimeout(play, 3000); return true; }
  function lobby() { clearTimeout(nextT); game = null; live = null; katil(); Net.all({ t: 'lobi' }); share(); }
  function tablo(o) {
      const t = game.t, yok = Turnuva.bekle(t).filter((id) => [...giden.values()].some((x) => x.id === id && Date.now() - x.at < 45000)), n = yok.length ? null : Turnuva.next(t); o.tablo = Turnuva.table(t).map((r) => [t.ids.includes(r.id) && who(r.id) ? ad(r.id) : 'Ayrıldı', r.o, r.g, r.a, r.y]); o.kisi = t.ids.length;
      o.kalan = t.left.filter((m) => m !== t.left[0] && m.every((x) => who(x))).map((m) => m.map(ad)); if (yok.length) { o.bekle = true; clearTimeout(nextT); nextT = setTimeout(play, 8000); } else if (n) { o.sira = [ad(n.a), ad(n.b), n.final]; o.sn = 12; clearTimeout(nextT); nextT = setTimeout(play, 12000); } else { o.sampiyon = t.champ ? ad(t.champ) : ''; const sec = t.son?.find((x, i) => i < 2 && x !== t.champ); o.odul = [t.champ || '', sec && !t.gone.includes(sec) ? sec : '']; o.ikinci = sec && who(sec) ? ad(sec) : ''; } // birinci 5, ikinci 2 yıldız
    return o;
  }
  function result(s) { // maç bitti: tabloyu yolla, sıradakini başlat
    if (!game) return; let o = { t: 'sonuc' }; if (game.t) { if (!game.t.now) return; Turnuva.done(game.t, s[0], s[1]); tablo(o);
    } else { katil(); ikili = iptal ? '' : cift(...game.ids); o.finalVar = !!ikili; setTimeout(share); } if (game.t) ikili = ''; live = null; Net.all(o);
    for (const p of list) if (bahis.has(p.u)) Net.to(p.id, { t: 'tahminS', v: iptal ? 0 : bahis.get(p.u) === (s[0] > s[1] ? 0 : 1) ? 1 : -1 }); bahis = new Map(); // tahminler: maç yarıda kaldıysa sayılmaz
  }
  function request(id, m) {
    const p = who(id); if (!p) return; const boss = id === Net.id, now = Date.now(), t = m.t;
    if (t === 'kafa' && Object.hasOwn(HEADS, m.c)) { p.kafa = m.c; share(); }
    if (t === 'kiyafet') { p.g = kit(m.g, p.y); share(); }
    if (t === 'yildiz' && Number.isInteger(m.v) && m.v >= 0 && m.v < 1e5) { p.y = m.v; share(); }
    if (t === 'rol' && (!game || (!game.t && !live)) && (m.r === 'o' || m.r === 's')) { if (m.r === 'o' && p.rol !== 'o' && players().length >= 5) return Net.to(id, { t: 'haber', m: 'En fazla 5 kişi oynayabilir.' }); p.rol = m.r; p.oto = false; share(); }
    if (t === 'konus') Net.all({ t, id, ad: p.ad, v: !!m.v });
    if (boss && t === 'baslat') begin(!!m.f); if (boss && t === 'yine') { if (game && !game.t && !live && players().length > 2) { game = null; begin(); } else play(!!m.f); } if (boss && t === 'lobi') lobby();
    if (g?.net && !g.done && (boss || playing(id))) { if (t === 'mola' && !g.mola) Net.all({ t, ad: p.ad }); if (t === 'devam' && g.mola) Net.all({ t }); if (t === 'gec' && g.s.f === 0) Net.all({ t }); }
    if (t === 'yazi') { const x = clean(m.m, 60); if (!x || now - (last.get(p.u + t) || 0) < WAIT.yazi * 1000) return; last.set(p.u + t, now); return Net.all({ t, ad: p.ad, m: x }); }
    if (t === 'sakat' && g?.net && !g.done && playing(id)) { if (g.mola || !Kafa.mola(g.s, g.ids.indexOf(id))) return Net.to(id, { t: 'haber', m: 'Mola oyun sürerken, maçta bir kere alınır.' }); (g.extra ||= []).push('sakat'); sounds(['sakat']); return tell(`${p.ad} mola aldı`); }
    if (!g?.net || g.done || playing(id)) return; // buradan sonrası yalnız izleyenlerin hareketleri
    if (t === 'joker') { if (p.rol !== 's' || jokers.has(p.u)) return; const w = m.w === 1 ? 1 : 0; if (g.mola || !Kafa.gift(g.s, w)) return Net.to(id, { t: 'haber', m: g.s.f === 1 ? 'Joker altın golde kullanılamaz.' : 'Joker oyun sürerken kullanılır.' }); jokers.add(p.u); (g.extra ||= []).push('gol'); sounds(['gol']); Net.to(id, { t: 'joker', v: false }); return tell(`${p.ad} jokerini kullandı: ${g.who[w].name} için gol!`); }
    if (t === 'tahmin') { if (bahis.has(p.u)) return; if (!acikMi()) return Net.to(id, { t: 'haber', m: 'Tahmin süresi bitti.' }); const w = m.w === 1 ? 1 : 0; bahis.set(p.u, w); Net.to(id, { t: 'tahmin', w }); return; }
    if (t === 'kagit' || t === 'konfeti') { Net.to(id, { t: 'tek', k: t }); if (tek.has(p.u + t)) return; tek.add(p.u + t); return Net.all({ t, ad: p.ad }); } // maçta birer kere
    if (t !== 'mesale' && t !== 'bok' && t !== 'yuh') return; const left = WAIT[t] - (now - (last.get(p.u + t) || 0)) / 1000; if (left > 0) return Net.to(id, { t: 'hak', k: t, sn: Math.ceil(left) });
    if (t === 'mesale' && (g.mola || !Kafa.torch(g.s))) return Net.to(id, { t: 'haber', m: 'Meşale oyun sürerken atılır.' });
    last.set(p.u + t, now); Net.to(id, { t: 'hak', k: t, sn: WAIT[t] }); if (t === 'mesale') tell(`${p.ad} sahaya meşale attı`); else Net.all({ t, ad: p.ad });
  }

  /* ---- Herkes: gelen haberler ---- */
  function message(m) {
    const t = m.t;
    if (t === 'oda' && Array.isArray(m.k)) { sonKod = Net.code; hakD = 0; list = m.k.slice(0, 10).filter((p) => p && typeof p.id === 'string' && Object.hasOwn(HEADS, p.kafa)).map((p) => ({ id: p.id, u: p.u, ad: clean(p.ad, 14), kafa: p.kafa, y: p.y | 0, g: p.g | 0, rol: p.rol === 'o' ? 'o' : 's' })); Net.Voice.ring(); if (!g) menu(); else if (g.done) cokla(); bar(); }
    if (t === 'mac' && [m.ids, m.h, m.ad].every((a) => Array.isArray(a) && a.length === 2 && a.every((x) => typeof x === 'string')) && m.h.every((c) => Object.hasOwn(HEADS, c))) { m.ad = m.ad.map((x) => clean(x, 14)); m.g = [0, 1].map((i) => (KIYAFET[m.g?.[i]] ? m.g[i] | 0 : 0)); m.kupa = kupaAdi(m.kupa); m.hava = [1, 2].includes(m.hava) ? m.hava : 0; start(m); if (m.hava) chat(m.hava === 1 ? 'Karlı maç! Top az sekiyor, koşu ağır.' : 'Yağmurlu maç! Çim kayıyor.'); if (m.final) chat('FİNAL! Kazanan kupayı alır.'); }
    if (t === 'lobi') { fikKapat(); if (g) $('menuye').onclick(null, true); menu(); }
    if (t === 'dolu') { Net.close(); haber = 'Oda dolu.'; menu(); }
    if (t === 'haber') { const x = clean(m.m, 90); g ? chat(x) : warn(x); }
    if (t === 'yazi') chat(clean(m.m, 60), clean(m.ad, 14));
    if (t === 'yuh') { boo(); chat('Yuuuh!', clean(m.ad, 14)); }
    if (t === 'bok') { if (g) g.junk = [...g.junk.slice(-12), ...Kafa.poop()]; }
    if (t === 'kagit' && g) { g.junk = [...g.junk.slice(-12), ...Kafa.roll()]; blip(500, 180, .3, .08); chat('sahaya tuvalet kağıdı attı', clean(m.ad, 14)); }
    if (t === 'konfeti' && g) { g.junk = [...g.junk.slice(-16), ...Kafa.party()]; for (let i = 0; i < 4; i++) { blip(190, 50, .16, .3, 'square', i * .22); blip(1500, 3200, .25, .04, 'triangle', i * .22 + .04); } chat('konfeti patlattı', clean(m.ad, 14)); }
    if (t === 'tek' && (m.k === 'kagit' || m.k === 'konfeti')) { bitti[m.k] = 1; bar(); }
    if (t === 'joker') { joker = !!m.v; bar(); }
    if (t === 'hak' && Object.hasOwn(WAIT, m.k)) { hak[m.k] = Date.now() + Math.min(120, +m.sn || 0) * 1000; bar(); }
    if (t === 'konus' && m.id !== Net.id) speak(m.id, clean(m.ad, 14), !!m.v);
    if (t === 'tahmin' && g) { secim = m.w === 1 ? 1 : 0; $('tahmin').hidden = true; chat(`Tahminin: ${g.who[secim].name} kazanır`); }
    if (t === 'tahminS') { const v = m.v === 1 ? 2 : m.v === -1 ? -1 : 0, eski = store.get('yildiz', 0); if (v) stars(v); $('sonYazi').textContent += v > 0 ? `\nBildin, +2 yıldız! Yıldızın: ${eski + 2}` : v ? `\nBilemedin${eski ? ', 1 yıldız gitti' : ''}. Yıldızın: ${Math.max(0, eski - 1)}` : '\nMaç yarıda kaldı, tahmin sayılmadı.'; }
    if (t === 'sonuc') board(m);
    if (t === 'fikstur' && Array.isArray(m.m)) fikstur(m);
    if (t === 'bekleme') { const x = `${clean(m.ad, 60) || 'Bir oyuncu'} bekleniyor. 45 saniyede dönmezse hükmen kaybeder.`, p = $('sonTablo').querySelector('p'); clearInterval(boardT); if (p) p.textContent = x; else warn(x); }
    if (!g?.net) return; if (t === 'kopma') donuk(m); if (t === 'kopson') { g.kop = false; g.at = performance.now(); clearInterval(kopT); $('kopma').hidden = true; } if (t === 'mola') pause(null, clean(m.ad, 14) || 'Biri'); if (t === 'devam') unpause(null, true); if (t === 'gec') skip(null, true);
    if (t === 'ses' && !g.sim && Array.isArray(m.e) && !g.done) { if (Array.isArray(m.sk) && m.sk.every(Number.isInteger)) g.s.s = m.sk.slice(0, 2); const n = Array.isArray(m.s) && Kafa.unpack(m.s); if (n) { n.st = g.s.st; n.hard = g.s.hard; n.half = g.s.half; n.wx = g.s.wx; n.cup = g.s.cup; n.host = false; g.s = n; } sounds(m.e.filter((x) => typeof x === 'string').slice(0, 40)); if (n) finish(); }
  }
  // Turnuva başlarken maç listesi
  let fikT = 0; function fikstur(m) {
    clearInterval(fikT); const ben = ad(Net.id); $('fikB').textContent = clean(m.kupa, 18) || 'Turnuva'; $('fikL').replaceChildren(...[...m.m.slice(0, 10), ['En iyi iki kişi', null]].map(([a, b], i) => { const li = document.createElement('li'), n = document.createElement('b'), y = document.createElement('span'); n.textContent = b === null ? 'FİNAL' : i + 1; y.textContent = b === null ? a : `${clean(a, 14)} - ${clean(b, 14)}`; li.append(n, y); li.className = b === null ? 'fin' : clean(a, 14) === ben || clean(b, 14) === ben ? 'ben' : ''; return li; }));
    const end = Date.now() + 12000, f = () => { const s = Math.max(0, Math.ceil((end - Date.now()) / 1000)); $('fikS').textContent = `İlk maç ${s} saniye sonra başlıyor. Senin maçların sarı.`; if (!s) clearInterval(fikT); }; f(); fikT = setInterval(f, 300); $('fikG').hidden = !Net.boss; $('fikstur').hidden = false;
  }
  // Bağlantısı kopan telefon odaya kendiliğinden geri girer
  let sonKod = '', hakD = 0, donT = 0;
  function geriDon(why) { clearTimeout(donT); if (why === 'Odayla bağlantı koptu.') hakD = 12; else if (!why) hakD = 0; donT = 0; if (hakD-- > 0 && sonKod) { const k = sonKod; donT = setTimeout(() => { if (!Net.on && !Net.busy && kim === 'ark') Net.join(k); }, why === 'Odayla bağlantı koptu.' ? 800 : 4000); } }
  let kopT = 0; function donuk(m) { const me = g, n = clean(m.ad, 14) || 'Oyuncu', son = Date.now() + (m.geri ? 3000 : 45000); g.kop = true; release(); clearInterval(kopT); const f = () => { if (g !== me) { clearInterval(kopT); $('kopma').hidden = true; return; } const s = Math.max(0, Math.ceil((son - Date.now()) / 1000)); $('kopmaY').textContent = m.geri ? `${n} geri döndü` : `${n}: bağlantı koptu`; $('kopmaS').textContent = m.geri ? `Maç kaldığı yerden başlıyor: ${s}` : `Geri dönmesi bekleniyor: ${s}`; }; f(); kopT = setInterval(f, 250); $('kopma').hidden = false; }
  const fikKapat = () => { clearInterval(fikT); $('fikstur').hidden = true; };
  // Birebir bittiğinde odada bekleyen varsa kuranın düğmesi turnuvaya döner
  let birebir = null; function cokla() { if (!birebir || !Net.boss) return; const n = players().length, c = n > 2; $('tekrar').textContent = c ? `${n} kişilik turnuva başlat` : birebir.finalVar ? 'Normal maç' : 'Yeniden oyna'; $('tekrarF').hidden = c || !birebir.finalVar; }
  let boardT = 0; function board(m) { birebir = m.tablo ? null : m;
    const box = $('sonTablo'); box.replaceChildren(); clearInterval(boardT); if (Array.isArray(m.tablo)) {
      const tb = document.createElement('table'), row = (cells, tag) => { const r = document.createElement('tr'); for (const c of cells) { const d = document.createElement(tag); d.textContent = c; r.append(d); } tb.append(r); }; row(['Turnuva', 'Maç', 'Galibiyet', 'Gol'], 'th'); for (const r of m.tablo.slice(0, 5)) row([clean(r[0], 14), r[1] | 0, r[2] | 0, `${r[3] | 0}-${r[4] | 0}`], 'td'); box.append(tb);
      const p = document.createElement('p'); box.append(p); if (Array.isArray(m.sira)) { const end = Date.now() + 12000, f = () => { p.textContent = `${m.sira[2] ? 'FİNAL' : 'Sıradaki maç'}: ${clean(m.sira[0], 14)} - ${clean(m.sira[1], 14)}, ${Math.max(0, Math.ceil((end - Date.now()) / 1000))} saniye`; }; f(); boardT = setInterval(f, 500); if (!m.sira[2]) { const k = document.createElement('small'); k.textContent = 'Sonra: ' + [...(Array.isArray(m.kalan) ? m.kalan : []).slice(0, 9).map((x) => `${clean(x[0], 14)} - ${clean(x[1], 14)}`), 'FİNAL'].join(', '); box.append(k); } } else if (m.bekle) p.textContent = 'Kopan oyuncu bekleniyor.'; else { p.textContent = `1. ${clean(m.sampiyon, 14)} +5 yıldız` + (m.ikinci ? `, 2. ${clean(m.ikinci, 14)} +2 yıldız` : ''); $('sonBaslik').textContent = `Şampiyon: ${clean(m.sampiyon, 14)}`; }
    }
    if (Array.isArray(m.odul)) { const i = m.odul.indexOf(Net.id), n = i === 0 ? 5 : i === 1 ? 2 : 0; if (n) { stars(n); $('sonYazi').textContent = `+${n} yıldız kazandın. Toplam yıldızın: ${store.get('yildiz', 0)}`; } }
    box.hidden = !m.tablo; $('tekrar').hidden = !Net.boss || !!m.sampiyon || !!m.bekle; $('tekrar').textContent = m.sira ? 'Hemen başlat' : m.finalVar ? 'Normal maç' : 'Yeniden oyna'; $('tekrarF').hidden = !Net.boss || !m.finalVar; $('tekrarF').onclick = () => Net.ask({ t: 'yine', f: 1 }); cokla(); $('tekrar').onclick = () => (g?.net || Net.on ? Net.ask({ t: 'yine' }) : start());
  }
  function chat(text, name) { if (!text) return; const li = document.createElement('li'); if (name) { const b = document.createElement('b'); b.textContent = name + ' '; li.append(b); } li.append(text); $('sohbet').append(li); while ($('sohbet').children.length > 4) $('sohbet').firstChild.remove(); setTimeout(() => li.remove(), 7000); }
  // biri konuşurken oyunun sesi kısılır
  let mine = false; const talk = new Map(), duck = () => { if (out) out.gain.setTargetAtTime(VOL(+$('vol').value) * (mine || talk.size ? .25 : 1), ctx.currentTime, .08); };
  function speak(id, n, v) { if (v) talk.set(id, n); else talk.delete(id); $('duyAd').textContent = [...talk.values()].join(', ') + ' konuşuyor'; $('duy').hidden = !talk.size; duck(); }
  const own = (v) => { mine = v; $('mik').classList.toggle('bas', v); duck(); };

  /* ---- Ekran ---- */
  function bar() { // izleyici düğmeleri
    const me = who(Net.id); for (const b of $('seyir').children) { const k = b.dataset.is, left = Math.ceil(((hak[k] || 0) - Date.now()) / 1000); if (k === 'joker') { b.hidden = me?.rol !== 's'; b.disabled = !joker; b.lastChild.textContent = ''; continue; } if (k === 'kagit' || k === 'konfeti') { b.disabled = !!bitti[k]; continue; } b.disabled = left > 0; b.lastChild.textContent = left > 0 ? (left > 59 ? `${left / 60 | 0}:${String(left % 60).padStart(2, '0')}` : left) : ''; }
  }
  setInterval(() => { if (g && !$('seyir').hidden) bar(); }, 500);
  function ciz() {
    const fr = kim === 'ark', ok = Net.on, me = who(Net.id), n = players().length; for (const [id, k] of [['kPc', 'pc'], ['kArk', 'ark']]) $(id).setAttribute('aria-pressed', kim === k);
    $('hesap').textContent = `★ ${store.get('yildiz', 0)} ${store.get('ad', '')}`; $('pcKutu').hidden = fr; $('oda').hidden = !fr; $('mik').hidden = !ok; $('odaGir').hidden = ok || Net.busy; $('odaKod').hidden = !ok; $('kod').textContent = Net.code === 'EMOI' ? 'Emoi' : Net.code; $('yeniOda').hidden = Net.code !== 'EMOI' || (Net.boss && list.length > 1); $('rol').hidden = !ok; $('kisiler').hidden = !ok; $('odaHaber').textContent = haber;
    $('kisiler').replaceChildren(...(ok ? list : []).map((p) => { const li = document.createElement('li'), i = document.createElement('img'), s = document.createElement('span'), y = document.createElement('small'); li.className = p.rol; i.src = `kafa/${p.kafa}-normal.webp`; i.alt = ''; s.textContent = p.ad; y.textContent = `★ ${p.y}` + (p.rol === 's' ? ' izleyici' : ''); li.append(i, s, y); return li; }));
    const ikiF = fr && Net.boss && n === 2 && finalVar(...players().map((p) => p.id)); $('rO').setAttribute('aria-pressed', me?.rol === 'o'); $('rS').setAttribute('aria-pressed', me?.rol === 's'); $('basla').hidden = fr && !Net.boss; $('kupa').hidden = !(fr && Net.boss && n > 2); if (!$('basla').disabled) $('basla').textContent = fr && n > 2 ? `${n}'lü turnuvayı başlat`.replace(/^([3-4])'lü/, "$1'lü").replace("5'lü", "5'li") : ikiF ? 'Normal maç' : 'Maça başla'; $('baslaF').hidden = !ikiF; $('git').classList.toggle('iki', ikiF);
    $('bekle').textContent = !fr || !ok ? 'Maç 3 dakika, çok gol atan kazanır.' : n < 2 ? 'Bir oyuncu daha bekleniyor.' : !Net.boss ? 'Oyunu odayı kuran başlatır.' : n > 2 ? '45 + 45 saniye. Birinci 5, ikinci 2 yıldız alır.' : 'Maç 3 dakika, çok gol atan kazanır.';
  }
  function maca() { fikKapat(); birebir = null; bitti = {}; secim = -1; clearInterval(tahT); $('tahmin').hidden = true;
    if (g.net && g.me < 0) {
      if (g.m.turnuva && who(Net.id)?.rol === 's' && !store.get('ilkIzle', 0)) { store.set('ilkIzle', 1); stars(3); chat('İlk turnuva izleyişin: 3 yıldız hediye!'); }
      $('tahminB').replaceChildren(...g.who.map((w, i) => { const b = document.createElement('button'), im = document.createElement('img'); b.type = 'button'; im.src = w.faces.normal.src; im.alt = ''; b.append(im, w.name); b.onclick = () => Net.ask({ t: 'tahmin', w: i }); return b; }));
      const bak = () => { $('tahmin').hidden = secim >= 0 || !acikMi() || g.mola || g.s.f > 3; if (!g || g.done || g.s.s[0] + g.s.s[1]) clearInterval(tahT); }; tahT = setInterval(bak, 300);
    }
    $('jokerSec').hidden = $('yaziF').hidden = true; clearInterval(boardT); bar(); }

  /* ---- Düğmeler ---- */
  $('fikG').onclick = () => Net.ask({ t: 'yine' }); $('fikC').onclick = () => (Net.boss ? Net.ask({ t: 'lobi' }) : Net.close());
  $('kPc').onclick = () => { kim = 'pc'; haber = ''; Net.close(); menu(); }; $('kArk').onclick = () => { if (kim === 'ark' && Net.busy) return; kim = 'ark'; if (!davetli) emoiGir(); else menu(); }; $('emoiGir').onclick = () => emoiGir();
  function emoiGir() { haber = ''; audio(); Net.emoi(); menu(); }
  $('odaKur').onclick = $('yeniOda').onclick = () => { haber = ''; audio(); Net.host(); }; $('odaCik').onclick = () => { haber = ''; Net.close(); };
  $('odaForm').onsubmit = (e) => { e.preventDefault(); $('odaYaz').blur(); haber = ''; audio(); Net.join($('odaYaz').value); };
  $('rO').onclick = () => Net.ask({ t: 'rol', r: 'o' }); $('rS').onclick = () => Net.ask({ t: 'rol', r: 's' });
  $('davet').onclick = async () => { const web = location.protocol === 'https:' && !window.Capacitor, d = { title: 'Emoi Kupa Turnuvası', text: `Emoi Kupa Turnuvası! Gel oynayalım. ${Net.code === 'EMOI' ? 'Emoi odasındayım.' : 'Oda kodu: ' + Net.code}` }; if (web) d.url = location.href.split('#')[0] + '#' + Net.code; try { if (navigator.share) await navigator.share(d); else { await navigator.clipboard.writeText(d.text + (d.url ? ' ' + d.url : '')); warn('Davet kopyalandı, arkadaşına yapıştır.'); } } catch (e) { if (e.name !== 'AbortError') warn('Paylaşılamadı. Kodu arkadaşına söyle.'); } };
  for (const b of $('seyir').children) b.onclick = () => { const k = b.dataset.is; if (k === 'yazi') { $('yaziF').hidden = !$('yaziF').hidden; if (!$('yaziF').hidden) $('yaziY').focus(); } else if (k === 'joker') { if (!g) return; $('jokerSec').replaceChildren(...g.who.map((w, i) => { const x = document.createElement('button'), im = document.createElement('img'); im.src = w.faces.normal.src; im.alt = ''; x.append(im, `${w.name} için gol`); x.onclick = () => { $('jokerSec').hidden = true; Net.ask({ t: 'joker', w: i }); }; return x; })); $('jokerSec').hidden = !$('jokerSec').hidden; } else Net.ask({ t: k }); };
  $('yaziF').onsubmit = (e) => { e.preventDefault(); const v = $('yaziY').value.trim(); if (v) Net.ask({ t: 'yazi', m: v }); $('yaziY').value = ''; $('yaziY').blur(); $('yaziF').hidden = true; };
  $('mik').onpointerdown = (e) => { e.preventDefault(); try { $('mik').setPointerCapture(e.pointerId); } catch {} Net.Voice.down(); }; $('mik').onpointerup = $('mik').onpointercancel = $('mik').onlostpointercapture = () => Net.Voice.up();
  document.addEventListener('keydown', (e) => { if (e.code === 'KeyT' && !e.repeat && e.target.tagName !== 'INPUT' && Net.on) Net.Voice.down(); }); document.addEventListener('keyup', (e) => { if (e.code === 'KeyT') Net.Voice.up(); }); window.addEventListener('blur', () => Net.Voice.up());
  // Ad bir kez sorulur ve değişmez; yıldızlar bu cihazda bu ada birikir
  $('isim').hidden = !!store.get('ad', ''); $('isim').onsubmit = (e) => { e.preventDefault(); const v = clean($('isimY').value, 12); if (v.length < 2) return warn('Adın en az 2 harf olmalı.'); store.set('ad', v); $('isimY').blur(); $('isim').hidden = true; menu(); };

  Object.assign(Net.cb, {
    durum: (t) => { haber = t === 'kapali' ? 'Arkadaşla oyun bu sayfada açılmıyor. Oyunun kendi internet adresi ya da telefon uygulaması gerekiyor.' : t; menu(); },
    kimlik: () => ({ t: 'gir', ad: store.get('ad', '') || 'Oyuncu', u: uid, c: pick.ben, g: acik(), y: store.get('yildiz', 0) }), tanidik: (id) => !!who(id), herkes: () => list.map((p) => p.id),
    girdi: enter, cikti: (id) => { speak(id, '', false); leave(id); }, istek: request, mesaj: message, uyari: warn, ben: own,
    koptu: (why) => { fikKapat(); geriDon(why); clearInterval(kopT); $('kopma').hidden = true; haber = hakD >= 0 && donT && why ? 'Bağlantı koptu, odaya geri giriliyor.' : why; clearTimeout(nextT); list = []; game = live = null; talk.clear(); $('duy').hidden = true; duck(); if (g?.net) { $('menuye').onclick(null, true); if (why) warn(why); } menu(); },
  });
  if (/^#(EMOI|[A-Z0-9]{5})$/i.test(location.hash)) { kim = 'ark'; davetli = !/^#EMOI$/i.test(location.hash); $('odaYaz').value = location.hash.slice(1).toUpperCase(); haber = davetli ? 'Davet geldi. Kafanı seç, sonra Katıl düğmesine dokun.' : 'Davet geldi. Emoi odasına gir düğmesine dokun.'; if (!davetli) $('odaYaz').value = ''; }
  return { ciz, maca, bitti: (s) => { $('tekrar').hidden = true; if (g.sim) { const x = [...s], me = g; setTimeout(() => { if (g === me) result(x); }, 1200); } }, get list() { return list; }, get game() { return game; } };
})();
$('kupa').value = store.get('kupa', ''); $('kupa').onkeydown = (e) => { if (e.key === 'Enter') $('kupa').blur(); };
menu();
