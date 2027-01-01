'use strict';
// Telefon sürümü, tek başına oynanır: menü, tuşlar, bilgisayar rakip ve sesler. Oyunun kuralları ve çizimi kafa.js'te.
const $ = (id) => document.getElementById(id), store = { get(k, d) { try { return JSON.parse(localStorage.getItem('kafatopu.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('kafatopu.' + k, JSON.stringify(v)); } catch {} } };
const HEADS = { emin: 'Emoi', ramazan: 'Rambo', hamza: 'HMZ', omer: 'Omar', fatih: 'Fati', safa: 'Safa', samed: 'SaMeD' }, LEVEL = { Kolay: .35, Normal: .7, Zor: .95 }, imgs = {};
const pick = { ben: store.get('ben', 'emin'), rakip: store.get('rakip', 'hamza'), zor: store.get('zor', 'Normal') };
if (!Object.hasOwn(HEADS, pick.ben)) pick.ben = 'emin'; if (!Object.hasOwn(HEADS, pick.rakip)) pick.rakip = 'hamza'; if (!Object.hasOwn(LEVEL, pick.zor)) pick.zor = 'Normal';
const faces = (c) => imgs[c] ||= Object.fromEntries(['normal', 'sevinc', 'kizgin'].map((m) => { const i = new Image(); i.src = `kafa/${c}-${m}.webp`; return [m, i]; }));

/* ---------- Kıyafetler: yıldızla açılır ---------- */
const KIYAFET = [
  { ad: 'Normal', y: 0 },
  { ad: 'Turuncu', y: 10, a: '#ff9430', b: '#c4560a', boot: '#ff7a00' },
  { ad: 'Kırmızı', y: 20, a: '#f04848', b: '#96161c', boot: '#e02828' },
  { ad: 'Mor', y: 35, a: '#a46bf0', b: '#55259c', boot: '#8a45e6' },
  { ad: 'Altın', y: 50, a: '#ffd23f', b: '#b07a08', boot: '#ffc21a', sh: '#fff3b0' }];
let giy = store.get('kiyafet', 0); if (!KIYAFET[giy]) giy = 0;
const acik = () => (store.get('yildiz', 0) >= KIYAFET[giy].y ? giy : 0); // odada yalnız açılmış kıyafet giyilir
// Rakip turuncu giydiyse sağdakinin normal turuncusu maviye döner, karışmasın
const kits = (a, b) => [a ? KIYAFET[a] : null, b ? KIYAFET[b] : a === 1 || a === 2 ? { a: '#4a8df0', b: '#1d4a9c' } : null];
function dolap() { const box = $('raf'), y = store.get('yildiz', 0); box.replaceChildren(...KIYAFET.map((k, i) => { const b = document.createElement('button'), c = document.createElement('canvas'), n = document.createElement('span'), s = document.createElement('small'); b.type = 'button'; b.setAttribute('aria-pressed', i === giy); c.width = 220; c.height = 256; n.textContent = k.ad; s.textContent = y >= k.y ? 'Açık' : `${k.y} yıldız`; b.append(c, n, s); b.onclick = () => { giy = i; store.set('kiyafet', i); Net.ask({ t: 'kiyafet', g: acik() }); dolap(); menu(); }; const f = faces(pick.ben), d = () => Kafa.look(c, { name: '', faces: f, kit: i ? k : null }); d(); if (!f.normal.complete) f.normal.addEventListener('load', d, { once: true }); return b; })); $('dolapY').textContent = y >= KIYAFET[giy].y ? 'Bu kıyafet senin, her maçta giyersin.' : `${KIYAFET[giy].y - y} yıldız daha lazım. Şimdilik bilgisayara karşı deneyebilirsin.`; $('dolap').hidden = false; }

/* ---------- Menü ---------- */
function choice(box, key, label, img) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', pick[box] === key); if (img) { const i = document.createElement('img'); i.src = img; i.alt = ''; b.append(i); } b.append(label); b.onclick = () => { pick[box] = key; store.set(box, key); if (box === 'ben') Net.ask({ t: 'kafa', c: key }); menu(); }; $(box).append(b); }
function menu() {
  for (const box of ['ben', 'rakip']) { $(box).replaceChildren(); for (const [k, n] of Object.entries(HEADS)) choice(box, k, n, `kafa/${k}-normal.webp`); }
  $('zor').replaceChildren(); for (const k in LEVEL) choice('zor', k, k);
  Oda.ciz(); $('giyin').textContent = `Kıyafet: ${KIYAFET[giy].ad}`; $('stats').replaceChildren(...['Hız', 'Zıplama', 'Şut', 'Kafa'].map((n, i) => { const s = document.createElement('span'), b = document.createElement('i'); b.style.setProperty('--w', Kafa.STAT[pick.ben][i] * 10 + '%'); s.append(n, b); return s; }));
}

/* ---------- Sesler ---------- */
let ctx = null, out = null, crowd = null, buf = {}, ready = null, noise = null;
// Ses dosyaları sayfa açılırken inmeye başlar, ilk dokunuşta çözülür
const SESLER = Object.fromEntries(['ah', 'final3', 'giris', 'gol', 'kazan', 'macortasi', 'macsonu'].map((k) => { const p = fetch(`kafa/${k}.mp3`).then((r) => r.arrayBuffer()); p.catch(() => {}); return [k, p]; }));
const VOL = (v) => (v / 100) ** 1.5;
function audio() { // ilk dokunuşta açılır, yoksa telefon sesi engeller
  if (ctx) { ctx.resume(); return ready; } ctx = new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); out = ctx.createGain(); out.gain.value = VOL(+$('vol').value); out.connect(ctx.destination); crowd = ctx.createGain(); crowd.gain.value = VOL(+$('volT').value); crowd.connect(out);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ready = Promise.all(Object.entries(SESLER).map(async ([k, b]) => { try { buf[k] = await ctx.decodeAudioData(await b); } catch (e) { console.warn(k, e); } }));
}
const playing = new Set();
function clip(k, vol, { at = 0, rise = 0, loop = false, bus = out } = {}) { if (!buf[k]) return null; const s = ctx.createBufferSource(), v = ctx.createGain(), n = ctx.currentTime + at; s.buffer = buf[k]; s.loop = loop; v.gain.setValueAtTime(rise ? .0001 : vol, n); if (rise) v.gain.linearRampToValueAtTime(vol, n + rise); s.connect(v).connect(bus); s.start(n); const c = { s, v, end: n + buf[k].duration, off(t = .3) { try { v.gain.cancelScheduledValues(0); v.gain.setTargetAtTime(0, ctx.currentTime, t); s.stop(ctx.currentTime + t * 6); } catch {} } }; playing.add(c); s.onended = () => playing.delete(c); return c; }
const curve = (up) => Float32Array.from({ length: 33 }, (_, i) => Math.max(.0001, up ? Math.sin(i / 32 * Math.PI / 2) : Math.cos(i / 32 * Math.PI / 2)));
function blip(f, to, len, v, type = 'sine', at = 0) { const o = ctx.createOscillator(), a = ctx.createGain(), n = ctx.currentTime + .005 + at; o.type = type; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(to, n + len); a.gain.setValueAtTime(v, n); a.gain.exponentialRampToValueAtTime(.0005, n + len); o.connect(a).connect(out); o.start(n); o.stop(n + len + .02); }
// Maç ortası kaydı maç boyunca döner; her tekrar bir öncekinin sonuna 3 saniye biner
let stand = null; function fans(on, rise = 1) {
  if (stand) { const s = stand; stand = null; clearTimeout(s.t); s.v.gain.cancelScheduledValues(0); s.v.gain.setTargetAtTime(0, ctx.currentTime, .15); setTimeout(() => { s.now.forEach((x) => { try { x.stop(); } catch {} }); s.v.disconnect(); }, 900); } if (!on || !buf.macortasi) return;
  const v = ctx.createGain(), X = 3, len = buf.macortasi.duration, st = stand = { v, now: [], at: ctx.currentTime + .05, t: 0 }; v.gain.setValueAtTime(.0001, ctx.currentTime); v.gain.linearRampToValueAtTime(.4, ctx.currentTime + rise); v.connect(crowd);
  const next = () => { if (stand !== st) return; while (st.at < ctx.currentTime + 5) { const at = Math.max(st.at, ctx.currentTime), s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf.macortasi; s.connect(g).connect(v); g.gain.setValueCurveAtTime(curve(true), at, X); g.gain.setValueCurveAtTime(curve(false), at + len - X - .05, X); s.start(at); st.now = [...st.now.slice(-1), s]; st.at = at + len - X; } st.t = setTimeout(next, 1000); }; next();
}
let hiss = null; function burn(on) { if (hiss) { const h = hiss; hiss = null; h.v.gain.setTargetAtTime(0, ctx.currentTime, .3); h.s.stop(ctx.currentTime + 1.5); } if (!on) return; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain(), n = ctx.currentTime; s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 3400; f.Q.value = .6; v.gain.setValueAtTime(.0001, n); v.gain.linearRampToValueAtTime(.13, n + 1.3); s.connect(f).connect(v).connect(out); s.start(); hiss = { s, v }; }
// Yuhalama: kalabalık bir ağızdan "yuuuh"
function boo() { if (!ctx) return; const n = ctx.currentTime + .02, a = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(900, n); f.frequency.exponentialRampToValueAtTime(380, n + .35); f.Q.value = 3; a.gain.setValueAtTime(.0001, n); a.gain.linearRampToValueAtTime(.2, n + .15); a.gain.setValueAtTime(.2, n + 1); a.gain.exponentialRampToValueAtTime(.0005, n + 1.7); f.connect(a).connect(crowd); for (let i = 0; i < 9; i++) { const o = ctx.createOscillator(), b = 105 + Math.random() * 75, d = Math.random() * .12; o.type = 'sawtooth'; o.frequency.setValueAtTime(b * 1.15, n + d); o.frequency.linearRampToValueAtTime(b, n + .4 + d); o.frequency.linearRampToValueAtTime(b * .8, n + 1.7); const g1 = ctx.createGain(); g1.gain.value = .22; o.connect(g1).connect(f); o.start(n + d); o.stop(n + 1.75); } }
const quiet = () => { fans(false); burn(false); for (const c of playing) c.off(.12); };

/* ---------- Maç ---------- */
let g = null; const key = { l: false, r: false, j: false, k: false, d: false, w: 0 };
async function start(m) { // m: odadaki maç { ids, h: kafalar, ad: adlar, final, kisa, ara }; yoksa bilgisayara karşı
  const net = !!m, heads = net ? m.h : [pick.ben, pick.rakip], names = net ? m.ad : heads.map((c) => HEADS[c]); if (net) start.last = m;
  if (!net && $('basla').disabled) return; $('basla').disabled = true; $('basla').textContent = 'Hazırlanıyor'; await audio(); $('basla').disabled = false; $('basla').textContent = 'Maça başla'; if (net && (!Net.on || start.last !== m)) return; if (!net && Net.on) return; if (g) stop(); if (net) Net.reset(); for (const k in key) key[k] = false; key.w = 0;
  const kt = net ? kits(...(m.g || [0, 0])) : kits(giy, 0), w = (c, n, i) => ({ name: n, tag: n, faces: faces(c), img: null, kit: kt[i] });
  g = { net, m, ids: m?.ids || [], me: net ? m.ids.indexOf(Net.id) : 0, sim: !net || Net.boss, s: Kafa.create(...heads), who: heads.map((c, i) => w(c, names[i], i)), at: performance.now(), acc: 0, bits: null, junk: [], miss: 0, missAt: 0, said: {}, done: false, raf: 0, timers: [] };
  const fin = m?.final || (!net && location.hash === '#dene-final'); // #dene-final: finali bilgisayara karşı dene
  g.s.host = g.sim; g.s.hard = fin ? 1 : 0; if (m?.turnuva) g.s.c = g.s.half = 45; /* turnuvada yarılar 45 saniye */ g.s.wx = m?.hava | 0; g.s.cup = m?.kupa || ''; if (fin && !m?.ara) g.s.t = Kafa.INTRO + Kafa.KOREO; if (m?.kisa) g.s.t = 3; g.intro = m?.kisa || m?.ara ? null : clip('giris', fin ? .2 : .8, { at: fin ? Kafa.KOREO - .3 : 0 }); if (fin && !m?.ara) { g.mars = mars(.26); if (!m?.kisa) g.anons = clip('final3', .7); g.intro?.v.gain.setTargetAtTime(.8, (g.anons?.end || ctx.currentTime + 1) - .7, .5); } /* finalde anlatım önde, ötekiler kısık; anlatım bitince normale döner */ $('menu').hidden = true; $('son').hidden = $('mola').hidden = true; $('dur').hidden = false; $('oyun').hidden = false; yon(); tamSor = !dolu(); $('gec').hidden = !!(m?.kisa || m?.ara) || (net && g.me < 0 && !g.sim); $('oyun').classList.toggle('seyirci', g.me < 0); $('seyir').hidden = g.me >= 0; $('sonTablo').hidden = true; Oda.maca(); document.activeElement?.blur();
  const loop = () => { if (!g) return; tick(); if (!g) return; Kafa.draw($('pic'), g.sim ? g.s : Net.shown(g.s, g.dt || 0), g.who, g.bits, g.junk); g.raf = requestAnimationFrame(loop); }; loop();
}
function stop() { if (!g) return; g.mars?.off(.1); cancelAnimationFrame(g.raf); g.timers.forEach(clearTimeout); g = null; yon(); quiet(); }
// Mola: ses saati de durur, böylece giriş müziği ile maç kaymaz
function pause(e, far) { if (!g || g.done || g.mola) return; if (g.net && !far) { if (g.me < 0 && !g.sim) return e === 'gizli' ? 0 : settings(); return Net.ask({ t: 'mola' }); } g.mola = true; $('molaB').textContent = far ? `${far} oyunu durdurdu` : 'Oyun durdu'; $('devam').hidden = g.net && g.me < 0 && !g.sim; $('cik').hidden = false; $('cik').textContent = !g.net ? 'Menüye dön' : g.sim ? 'Maçı bitir, odaya dön' : 'Odadan çık'; release(); ctx.suspend(); $('mola').hidden = false; sakatBak(); $('dur').hidden = true; }
// Menüden ya da izlerken: oyun durmadan yalnız ayarlar
// Ayarlardaki 10 saniyelik mola: oyun devam eder, adamın sakatlanır, sedye gelir
function sakatBak() { const p = g?.s.p[g.me], b = $('sakat'); b.hidden = !p || g.done; if (p) { b.disabled = !!(p.u & 32); b.textContent = b.disabled ? 'Mola hakkın bitti' : 'Mola al, 10 saniye'; } }
function sakatlan() { if (!g) return; if (g.net) { Net.ask({ t: 'devam' }); return Net.ask({ t: 'sakat' }); } unpause(); if (Kafa.mola(g.s, 0)) sounds(['sakat']); else warn('Mola oyun sürerken alınır.'); }
function settings() { $('sakat').hidden = true; $('molaB').textContent = 'Ayarlar'; $('devam').hidden = false; $('cik').hidden = !g; $('cik').textContent = 'Odadan çık'; $('mola').hidden = false; }
function unpause(e, far) { if (!g?.mola) { $('mola').hidden = true; return; } if (g.net && !far) return Net.ask({ t: 'devam' }); g.mola = false; g.at = performance.now(); ctx.resume(); $('mola').hidden = true; $('dur').hidden = false; }
// Final marşı: bu oyun için yazıldı (koro, yaylı, trompet, timpani); koreografi boyunca sürer
const nota = (m) => 440 * 2 ** ((m - 69) / 12);
function mars(ses0 = .75) {
  const bus = ctx.createGain(), wet = ctx.createDelay(1), fb = ctx.createGain(), n0 = ctx.currentTime + .05, B = 1.65; bus.gain.value = ses0; wet.delayTime.value = .19; fb.gain.value = .38; bus.connect(out); bus.connect(wet); wet.connect(fb).connect(wet); fb.connect(out);
  const ses = (m, at, len, v, type, cut, atk = .12, det = 0) => { const o = ctx.createOscillator(), a = ctx.createGain(), f = ctx.createBiquadFilter(), n = n0 + at; o.type = type; o.frequency.value = nota(m); o.detune.value = det; f.type = 'lowpass'; f.frequency.setValueAtTime(cut * .5, n); f.frequency.linearRampToValueAtTime(cut, n + atk * 1.5); a.gain.setValueAtTime(.0001, n); a.gain.linearRampToValueAtTime(v, n + atk); a.gain.setValueAtTime(v, n + Math.max(atk, len - .15)); a.gain.exponentialRampToValueAtTime(.0005, n + len + .35); o.connect(f).connect(a).connect(bus); o.start(n); o.stop(n + len + .4); };
  const davul = (at, v) => { const o = ctx.createOscillator(), a = ctx.createGain(), n = n0 + at; o.frequency.setValueAtTime(110, n); o.frequency.exponentialRampToValueAtTime(52, n + .3); a.gain.setValueAtTime(v, n); a.gain.exponentialRampToValueAtTime(.0005, n + .9); o.connect(a).connect(bus); o.start(n); o.stop(n + 1); };
  [[45, 57, 60, 64], [41, 57, 60, 65], [43, 55, 59, 62], [40, 55, 59, 64], [41, 57, 60, 65], [38, 57, 62, 65], [40, 56, 59, 64], [45, 57, 61, 64]].forEach((c, i) => { const v = .03 + i * .005, len = i === 7 ? 1.9 : B; c.forEach((m, k) => { for (const d of [-7, 7]) { ses(m, i * B, len, v * (k ? .8 : 1.3), 'sawtooth', 700 + i * 170, .18, d); if (k && i > 1) ses(m + 12, i * B, len, v * .5, 'triangle', 1800, .22, d * 1.6); } }); davul(i * B, .22 + i * .025); if (i % 2 || i > 4) davul((i + .75) * B, .16); });
  for (const [m, at, len] of [[69, 2, .5], [72, 2.5, .5], [76, 3, .95], [74, 4, .7], [72, 4.75, .25], [77, 5, .95], [74, 6, .45], [76, 6.5, .45], [80, 7, .4], [81, 7.45, 1.7]]) { const n = at * B; ses(m, n, len * B, .055, 'sawtooth', 2600, .05, -4); ses(m, n, len * B, .045, 'square', 1700, .05, 5); }
  return { off(t = .3) { bus.gain.setTargetAtTime(0, ctx.currentTime, t); fb.gain.setTargetAtTime(0, ctx.currentTime, t); setTimeout(() => { bus.disconnect(); fb.disconnect(); }, 3000); } };
}
// iPhone hızlı basışı "çift dokun, yakınlaştır" sanmasın
const sert = { passive: false }; let sonDok = 0;
for (const id of ['pad', 'guc', 'saha']) $(id).addEventListener('touchstart', (e) => { if (e.cancelable && !e.target.closest('.perde')) e.preventDefault(); }, sert); // bu düğmeler pointerdown ile çalışır
document.addEventListener('touchend', (e) => { const n = e.timeStamp, hizli = n - sonDok < 350; sonDok = n; const h = e.target; if (!hizli || e.defaultPrevented || !e.cancelable || !h.closest || h.closest('input,#pad,#guc')) return; e.preventDefault(); const b = h.closest('button'); if (b && !b.disabled && b.id !== 'mik') b.click(); }, sert);
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, sert);
for (const t of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(t, (e) => e.preventDefault(), sert);
// Yine de yakın kaldıysa eski boyuna döndür
const gorus = document.querySelector('meta[name=viewport]'), olcu = gorus?.content; let duzT = 0;
function duzelt() { clearTimeout(duzT); duzT = setTimeout(() => { if (!gorus || !(visualViewport.scale > 1.01) || document.activeElement?.tagName === 'INPUT') return; gorus.content = olcu.replace('initial-scale=1', 'initial-scale=1.0001,minimum-scale=1'); setTimeout(() => { gorus.content = olcu; scrollTo(0, 0); }, 60); }, 250); }
window.visualViewport?.addEventListener('resize', duzelt);
// Tam ekran ve yatay oyun. iPhone'da Safari buna izin vermez; orada ana ekrana ekleme anlatılır
const el = document.documentElement, istek = el.requestFullscreen || el.webkitRequestFullscreen, dolu = () => document.fullscreenElement || document.webkitFullscreenElement;
const tamVar = !!istek && !!(document.fullscreenEnabled || document.webkitFullscreenEnabled), app = !!navigator.standalone || matchMedia('(display-mode:fullscreen),(display-mode:standalone)').matches || !!window.Capacitor?.isNativePlatform?.();
const elde = matchMedia('(pointer:coarse)'), dik = matchMedia('(orientation:portrait)'), iphone = /iPhone|iPod/.test(navigator.userAgent);
async function tamAc() { if (!tamVar || app || dolu()) return; try { await istek.call(el, { navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch {} }
function tamDugme() { if (tamVar) { if (dolu()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else tamAc(); } else $('ekle').hidden = false; }
const medya = [];
function yon() {
  const on = !!g && elde.matches && dik.matches; if (on === el.classList.contains('don')) return;
  if (!medya.length) for (const sh of document.styleSheets) try { for (const r of sh.cssRules) if (r.media && /orientation|max-/.test(r.media.mediaText)) medya.push([r, r.media.mediaText]); } catch {}
  const ters = { landscape: 'portrait', portrait: 'landscape', 'max-height': 'max-width', 'max-width': 'max-height' };
  for (const [r, t] of medya) r.media.mediaText = on ? t.replace(/landscape|portrait|max-height|max-width/g, (k) => ters[k]) : t; el.classList.toggle('don', on);
}
dik.addEventListener('change', yon); elde.addEventListener('change', yon);
function later(fn, ms) { const x = g; g.timers.push(setTimeout(() => { if (g === x) fn(); }, ms)); }
function tick() {
  const now = performance.now(), dt = Math.min(.25, (now - g.at) / 1000); g.at = now; g.dt = dt; if (g.done || g.mola || g.kop || document.hidden) return; g.acc += dt;
  if (!g.sim) { let n = 0; while (g.acc >= Kafa.DT) { g.acc -= Kafa.DT; n++; } g.s = Net.guest(g.s, key, n, g.me); if (g.me >= 0) Net.push(null, key); if (g.over && g.s.f === 3) return finish(); }
  else { const all = g.extra || []; g.extra = null; let end = g.s.f === 3; const inp = g.net ? g.ids.map((id, i) => (i === g.me ? key : Net.keysOf(id))) : null; while (g.acc >= Kafa.DT && !end) { g.acc -= Kafa.DT; const ev = Kafa.step(g.s, inp || [key, Kafa.bot(g.s, 1, LEVEL[pick.zor])]); sounds(ev); all.push(...ev); end = g.s.f === 3; } if (g.net) { if (all.length) Net.cast({ t: 'ses', e: all, s: end ? Kafa.pack(g.s) : null, sk: g.s.s }); Net.push(g.s, inp); } if (end) return finish(); }
  const e = g.s.p[g.me]?.e || 0, on = g.s.f === 1 && e >= 100; $('guc').style.setProperty('--e', Math.min(100, e) + '%'); if (on !== g.on) { g.on = on; if (on) blip(660, 990, .16, .07, 'triangle'); }
  { const sev = g.s.f === 2 && !!g.s.p[g.me]?.sv; if (sev !== g.sev) { g.sev = sev; $('guc').classList.toggle('sev', sev); [...$('guc').children].forEach((b, i) => { b.lastChild.textContent = sev ? SEVINC[i] : Kafa.POWER[i + 1]; }); }
    const u = sev ? 0 : g.s.p[g.me]?.u || 0; [...$('guc').children].forEach((b, i) => { const bit = !sev && (!!(u & 2 << i) || (i === 1 && g.s.h === 3)); b.classList.toggle('sec', sev && g.s.p[g.me].sv === i + 1); if (b.disabled !== bit) b.disabled = bit; b.classList.toggle('on', on && !bit); }); }
  if (g.s.f && !g.said.son && (g.s.h === 3 || g.s.h === 2 && g.s.c < g.s.half / 3)) { g.said.son = 1; g.final = clip('macsonu', .75, { rise: 1.5, loop: true }); }
  if (g.s.f === 0 && g.s.t > Kafa.INTRO) { const k = Kafa.INTRO + Kafa.KOREO - g.s.t, one = (n, at, f) => { if (k >= at && !g.said[n]) { g.said[n] = 1; f(); } }; one('k1', 1.7, () => clip('gol', .13, { bus: crowd })); one('k4', 11.2, () => blip(90, 40, .5, .45)); one('k3', 8, () => { blip(120, 38, .4, .4); clip('gol', .16, { bus: crowd }); }); }
  if (g.s.f === 0) { const t = Kafa.INTRO - g.s.t; Kafa.ENTER.forEach((x, i) => { if (!g.said[i] && t >= x + .4) { g.said[i] = 1; if (t < x + 1.5) { blip(120, 38, .5, .5); blip(240, 60, .2, .2); } } }); const n = Math.ceil(g.s.t); if (n <= 3 && g.said.n !== n) { g.said.n = n; blip(620, 600, .2, .13, 'square'); blip(75, 40, .3, .4); } }
  else { // giriş kaydı kısılır, bitmesine 6 saniye kala maç ortası üstüne biner
    if (!g.said.low) { g.said.low = 1; $('gec').hidden = true; g.intro?.v.gain.setTargetAtTime(.36, ctx.currentTime, 1.2); }
    if (!stand && (!g.intro || ctx.currentTime > g.intro.end - 7)) { fans(true, g.intro ? 6 : 1); if (g.intro) { const v = g.intro.v.gain, n = ctx.currentTime; v.cancelScheduledValues(n); v.setValueAtTime(.36, n); v.linearRampToValueAtTime(.0001, n + 6); } }
  }
}
function stars(n) { store.set('yildiz', Math.max(0, store.get('yildiz', 0) + n)); if (Net.on) Net.ask({ t: 'yildiz', v: store.get('yildiz', 0) }); }
function finish() {
  g.done = true; const [a, b] = g.me === 1 ? [...g.s.s].reverse() : g.s.s, seyir = g.me < 0, won = seyir || a > b; burn(false); g.intro?.off(); if (stand) stand.v.gain.setTargetAtTime(.12, ctx.currentTime, .2);
  if (won) { g.final?.off(.12); clip('kazan', .8); g.bits = Kafa.confetti(); if (!seyir && !g.m?.turnuva) stars(1); /* turnuvada yıldız sonunda verilir */ } else if (g.final) g.final.v.gain.setTargetAtTime(.95, ctx.currentTime, .2); else clip('macsonu', .9, { loop: true });
  $('sonBaslik').textContent = seyir ? `${g.who[a > b ? 0 : 1].name} kazandı!` : won ? 'Kazandın!' : 'Kaybettin'; $('sonYazi').textContent = seyir ? `${g.who[0].name} ${a} - ${b} ${g.who[1].name}` : g.m?.turnuva ? `${a} - ${b}` : `${a} - ${b}. ${won ? '+1 yıldız. ' : ''}Toplam yıldızın: ${store.get('yildiz', 0)}`; $('tekrar').hidden = g.net; $('tekrarF').hidden = true; $('menuye').textContent = !g.net ? 'Menüye dön' : g.sim ? 'Odaya dön' : 'Odadan çık'; if (g.net) Oda.bitti(g.s.s); $('son').hidden = false; $('dur').hidden = true; release();
}
// Titreşim: Android'de tarayıcı, App Store uygulamasında telefonun kendi titreşimi (iPhone Safari izin vermez, orada ekran titrer)
const calm = matchMedia('(prefers-reduced-motion:reduce)');
function buzz(ms, pow) { if (!calm.matches) Kafa.shake(pow); const h = window.Capacitor?.Plugins?.Haptics; try { if (h) h.impact({ style: ms > 60 ? 'HEAVY' : 'MEDIUM' }).catch(() => {}); else navigator.vibrate?.(ms); } catch {} }
let lastN = {}; function sounds(ev) {
  const n = ctx.currentTime; for (const e of ev) {
    if (n - (lastN[e] ?? -1) < .07) continue; lastN[e] = n;
    if (e === 'sert') { blip(95, 38, .22, .45); blip(420, 130, .09, .14, 'square'); } if (e === 'kafa') blip(210, 120, .1, .2); if (e === 'vur') blip(150, 60, .14, .34); if (e === 'sek') blip(120, 80, .07, .12); if (e === 'direk') blip(880, 700, .16, .1, 'triangle'); if (e === 'zipla') blip(300, 480, .08, .05); if (e === 'tugla') blip(170, 90, .1, .22);
    if (e === 'sakat') { blip(520, 150, .5, .14, 'sawtooth'); for (const t of [.35, .8]) blip(2300, 2200, .3, .06, 'square', t); for (let i = 0; i < 6; i++) blip(i % 2 ? 660 : 880, i % 2 ? 650 : 870, .26, .045, 'triangle', 1.3 + i * .28); } if (e === 'sevin') [523, 659, 784].forEach((f, i) => blip(f, f * 1.02, .13, .09, 'triangle', i * .08)); if (e === 'direk') buzz(35, 6); if (e.startsWith('catlak')) { blip(2400, 1100, .08, .16, 'square'); blip(900, 300, .1, .14, 'triangle'); if (+e[6] === g.me) buzz(30, 3); } if (e.startsWith('coz')) { for (const t of [0, .05, .11]) blip(3000 - t * 9000, 900, .16, .1, 'triangle', t); blip(300, 80, .18, .2); if (+e[3] === g.me) buzz(80, 8); }
    if (e === 'duduk') for (const t of [0, .16]) { blip(2300, 2250, .13, .06, 'square', t); blip(2380, 2340, .13, .05, 'square', t); } if (e === 'sure') for (const t of [0, .28]) blip(2300, 2200, .24, .06, 'square', t);
    if (e === 'buz') { blip(1900, 700, .35, .09, 'triangle'); blip(2600, 1500, .25, .05, 'sine', .05); } if (e === 'ek') { blip(420, 840, .3, .1, 'triangle'); blip(560, 1120, .35, .09, 'triangle', .28); } if (e === 'dev') [160, 220, 300].forEach((f, i) => blip(f, f * 1.2, .14, .16, 'square', i * .09)); if (e === 'duvar') blip(90, 45, .3, .4);
    if (e === 'gol') { g.miss = 0; if (!ev.includes('bitti')) clip('gol', .95, { bus: crowd }); }
    if (e === 'mesale') { burn(true); blip(1400, 200, 1.1, .1, 'sawtooth'); for (const t of [1.2, 1.7]) blip(2300, 2200, .35, .06, 'square', t); } if (e === 'devam') { burn(false); blip(2300, 2250, .3, .06, 'square'); }
    if (e === 'kacti' && Date.now() - g.missAt > 1300) { g.missAt = Date.now(); clip('ah', .7, { bus: crowd }); if (++g.miss >= 2) { g.miss = 0; g.junk = [...g.junk.slice(-12), ...Kafa.throwIn()]; } } // iki kere kaçınca tribün bir şeyler atar
  }
}

/* ---------- Tuşlar ve düğmeler ---------- */
const KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'j', KeyW: 'j', Space: 'k', ArrowDown: 'd', KeyS: 'd' };
const SEVINC = ['Takla', 'Dans', 'Kayma', 'Uçak'];
let pwT = 0; function cast(w) { key.w = w; clearTimeout(pwT); pwT = setTimeout(() => { key.w = 0; }, 160); }
document.addEventListener('keydown', (e) => { if (!g || g.done || e.target.tagName === 'INPUT' || e.ctrlKey || e.altKey || e.metaKey) return; const k = KEY[e.code], w = /^(?:Digit|Numpad)([1-4])$/.exec(e.code); if (w && !e.repeat) cast(+w[1]); if (k) { key[k] = true; e.preventDefault(); } });
document.addEventListener('keyup', (e) => { const k = KEY[e.code]; if (k) key[k] = false; }); window.addEventListener('blur', () => release());
// Dokunmatik düğmeler: her parmak ayrı izlenir; sol parmağı kaldırmadan sola sağa kaydırmak yeter
const pads = [...document.querySelectorAll('[data-k]')], fingers = new Map();
const tut = {}; // çok kısa dokunuş da sayılsın: tuş en az 60 ms basılı kalır
function apply() { const on = new Set(fingers.values()), n = performance.now(); for (const k in tut) if (tut[k] > n) on.add(k); for (const b of pads) { key[b.dataset.k] = on.has(b.dataset.k); b.classList.toggle('bas', on.has(b.dataset.k)); } }
function release() { fingers.clear(); for (const k in tut) delete tut[k]; for (const k in key) key[k] = false; key.w = 0; apply(); }
for (const b of pads) b.onpointerdown = (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} fingers.set(e.pointerId, b.dataset.k); if ('jkd'.includes(b.dataset.k)) tut[b.dataset.k] = performance.now() + 60; apply(); };
$('pad').addEventListener('pointermove', (e) => { const k = fingers.get(e.pointerId); if (k !== 'l' && k !== 'r') return; const a = pads[0].getBoundingClientRect(), b = pads[1].getBoundingClientRect(), n = (el.classList.contains('don') ? e.clientY < (a.bottom + b.top) / 2 : e.clientX < (a.right + b.left) / 2) ? 'l' : 'r'; if (n !== k) { fingers.set(e.pointerId, n); apply(); } });
for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, (e) => { if (fingers.delete(e.pointerId)) { apply(); setTimeout(apply, 65); } });
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('pointerdown', () => { if (ctx && ctx.state !== 'running' && !g?.mola) ctx.resume(); }); // telefon araması gibi kesintiden sonra ses geri gelsin
for (const [w, n] of Object.entries(Kafa.POWER)) { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<kbd>${w}</kbd><span>${n}</span>`; b.onpointerdown = (e) => { e.preventDefault(); cast(+w); }; $('guc').append(b); }
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) { pause('gizli'); ctx.suspend(); } else if (!g?.mola) ctx.resume(); });
$('vol').value = store.get('ses', 100); $('vol').oninput = () => { store.set('ses', +$('vol').value); if (out) out.gain.setTargetAtTime(VOL(+$('vol').value), ctx.currentTime, .03); }; $('vol').onchange = () => $('vol').blur();
$('volT').value = store.get('taraftar', 100); $('volT').oninput = () => { store.set('taraftar', +$('volT').value); if (crowd) crowd.gain.setTargetAtTime(VOL(+$('volT').value), ctx.currentTime, .03); }; $('volT').onchange = () => $('volT').blur(); $('ayarla').onclick = settings; $('giyin').onclick = dolap; $('dolapK').onclick = () => { $('dolap').hidden = true; };
$('volK').value = store.get('konusma', 100); $('volK').oninput = () => { store.set('konusma', +$('volK').value); Net.Voice.volume(VOL(+$('volK').value)); }; $('volK').oninput(); $('volK').onchange = () => $('volK').blur();
$('tam').onclick = $('tamO').onclick = tamDugme; $('ekleK').onclick = () => { $('ekle').hidden = true; }; $('tam').hidden = app || (!tamVar && !iphone) || (!tamVar && !!window.claude); $('tamO').hidden = app || !tamVar;
if (iphone && !app && !window.claude && !store.get('ekle', 0)) { store.set('ekle', 1); $('ekle').hidden = false; }
// Maç başlayınca ilk dokunuşta tam ekrana geçer (tarayıcı dokunuş ister)
let tamSor = false; document.addEventListener('pointerup', () => { if (tamSor && g && elde.matches) { tamSor = false; tamAc(); } });
$('basla').onclick = () => { if (elde.matches) tamAc(); return kim === 'ark' ? Net.ask({ t: 'baslat' }) : start(); }; $('baslaF').onclick = () => { if (elde.matches) tamAc(); Net.ask({ t: 'baslat', f: 1 }); }; $('tekrar').onclick = () => start(); $('dur').onclick = pause; $('devam').onclick = unpause; $('sakat').onclick = sakatlan; document.addEventListener('keydown', (e) => { if (e.key === 'Escape') g?.mola ? unpause() : pause(); });
$('menuye').onclick = $('cik').onclick = (e, far) => { ctx?.resume(); $('mola').hidden = true; if (Net.on && !far) return Net.boss ? Net.ask({ t: 'lobi' }) : Net.close(); stop(); $('oyun').hidden = true; $('menu').hidden = false; menu(); };
const skip = (e, far) => { if (g?.s.f === 0) { if (g.net && !far) return Net.ask({ t: 'gec' }); g.s.t = Math.min(g.s.t, 3); g.intro?.off(.2); g.intro = null; g.mars?.off(.15); g.mars = null; g.anons?.off(.2); g.anons = null; } $('gec').blur(); }; $('gec').onclick = skip;

