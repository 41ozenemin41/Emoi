'use strict';
// Oda bağlantısı: odayı kuran telefon bütün maçları yürütür ve durumu herkese yollar.
// Oynayanlar tuşlarını yollar; izleyenler yalnız seyreder. Bas konuş herkes arasında doğrudan gider.
const Net = (() => {
  const PRE = 'emoi-kafa-topu-', ABC = 'ABCDEFGHJKLMNPRSTUVYZ23456789', MSG = 1000 / 30, MAX = 10;
  let peer = null, boss = false, on = false, code = '', rtt = 80, timer = 0, beat = 0, seq = 0, seen = -1, sent = '', sentAt = 0, hist = [], lead = [[], []], fresh = null;
  const con = new Map(); // odayı kuranda herkes, katılanda yalnız odayı kuran: id -> { ana, hiz, heard, seen, key }
  const cb = {}; // durum, girdi, cikti, koptu, istek, mesaj, uyari, ben
  const test = new URLSearchParams(location.search).get('sunucu'), OPT = test && /^localhost:\d+$/.test(test) ? { host: 'localhost', port: +test.split(':')[1], path: '/' } : {}; // yalnız deneme için
  const say = (t) => cb.durum?.(t), put = (c, o) => { if (c?.ana?.open) c.ana.send(o); };
  // Katılan odayı kurana sorar; odayı kuranın kendi isteği de aynı yoldan geçer
  const ask = (o) => { if (!on) return; if (boss) cb.istek?.(peer.id, o); else put([...con.values()][0], o); };
  const cast = (o, but) => { for (const [id, c] of con) if (id !== but) put(c, o); };
  const all = (o) => { cast(o); cb.mesaj?.(o); };
  const to = (id, o) => { if (id === peer?.id) cb.mesaj?.(o); else put(con.get(id), o); };
  function close(why) { const was = !!peer; on = false; clearInterval(timer); Voice.stop(); const p = peer; peer = null; con.clear(); code = ''; boss = false; p?.destroy(); if (was) cb.koptu?.(why || ''); }
  const STALE = 'Emoi odası az önce kapandı, yenileniyor. Bir dakika sonra tekrar dene.';
  const FAIL = { 'peer-unavailable': 'Bu kodla açık bir oda yok. Kodu kontrol et.', network: 'İnternete bağlanılamadı.', 'server-error': 'Oda sunucusuna ulaşılamadı. Biraz sonra dene.', 'browser-incompatible': 'Bu tarayıcı arkadaşla oyunu desteklemiyor.' };
  function open(id) {
    return new Promise((ok, no) => {
      const p = peer = id ? new Peer(id, OPT) : new Peer(OPT); p.on('open', () => ok(p));
      p.on('error', (e) => { if (p !== peer) return; if (e.type === 'unavailable-id') { peer = null; p.destroy(); return no(e); } if (on) return; close(code === 'EMOI' && e.type === 'peer-unavailable' ? STALE : FAIL[e.type] || 'Bağlantı kurulamadı. Tekrar dene.'); no(e); });
      p.on('disconnected', () => { if (p === peer && on && !p.destroyed) setTimeout(() => { if (p === peer && p.disconnected && !p.destroyed) p.reconnect(); }, 1500); });
      p.on('call', (c) => { if (!cb.tanidik?.(c.peer)) return c.close(); c.answer(); c.on('stream', (st) => Voice.play(c.peer, st)); });
    });
  }
  function drop(id, why) { const c = con.get(id); if (!c) return; con.delete(id); try { c.ana?.close(); c.hiz?.close(); } catch {} Voice.gone(id); if (!boss) return close(why); if (c.in) cb.cikti?.(id); }
  function wire(k, id, slot) {
    k.on('data', (m) => { const c = con.get(id); if (!c || c[slot] !== k || !m || typeof m !== 'object') return; c.heard = performance.now(); if (slot === 'hiz') return fast(c, m); if (m.t === 'ping') put(c, { t: 'pong', z: +m.z }); else if (m.t === 'pong') rtt = rtt * .7 + Math.min(600, Math.max(0, performance.now() - m.z)) * .3 || 80; else if (!boss) cb.mesaj?.(m); else if (c.in) cb.istek?.(id, m); else if (m.t === 'gir') { c.in = true; cb.girdi?.(id, m); } });
    k.on('close', () => { if (con.get(id)?.[slot] === k) drop(id, 'Odayla bağlantı koptu.'); });
    k.on('open', () => { const c = con.get(id); if (!boss && c?.ana?.open && c.hiz?.open && !on) { on = true; beats(); put(c, cb.kimlik()); say(''); } });
  }
  function beats() { beat = performance.now(); clearInterval(timer); timer = setInterval(() => { const now = performance.now(), slept = now - beat > 3000; beat = now; for (const [id, c] of [...con]) { if (slept) c.heard = now; /* bu telefon uyumuşsa sayma */ else if (now - c.heard > 12000) { drop(id, 'Odayla bağlantı koptu.'); continue; } put(c, { t: 'ping', z: now }); } }, 1000); }
  function accept(k) {
    const id = k.peer; let c = con.get(id); if (!c) { if (con.size >= MAX - 1) return k.on('open', () => { k.send({ t: 'dolu' }); setTimeout(() => k.close(), 500); }); con.set(id, c = { heard: performance.now(), seen: -1, key: {} }); }
    const slot = k.label === 'hiz' ? 'hiz' : 'ana'; if (c[slot]) return k.on('open', () => k.close()); c[slot] = k; wire(k, id, slot);
  }
  const lead1 = (p, c) => { boss = true; code = c; on = true; beats(); p.on('connection', accept); cb.girdi?.(p.id, cb.kimlik()); say(''); };
  // Sabit Emoi odası: oda boşsa giren kurmuş sayılır, doluysa katılır
  async function emoi() {
    close(); if (window.claude) return say('kapali'); say('Emoi odasına giriliyor'); try { lead1(await open(PRE + 'EMOI'), 'EMOI'); } catch (e) { if (e.type === 'unavailable-id') return join('EMOI'); }
  }
  async function host() {
    close(); if (window.claude) return say('kapali'); boss = true; say('Oda kuruluyor');
    for (let i = 0; i < 3; i++) { const c = [...crypto.getRandomValues(new Uint8Array(5))].map((v) => ABC[v % ABC.length]).join(''); try { return lead1(await open(PRE + c), c); } catch (e) { if (e.type !== 'unavailable-id') return; } } close('Oda kurulamadı. Tekrar dene.');
  }
  async function join(c) {
    c = String(c).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c !== 'EMOI' && c.length !== 5) return say('Kod 5 harf ya da rakam olmalı.'); close(); if (window.claude) return say('kapali'); say('Odaya giriliyor');
    try { const p = await open(), id = PRE + c, k = { heard: performance.now(), seen: -1, key: {} }; code = c; con.set(id, k); for (const s of ['ana', 'hiz']) { k[s] = p.connect(id, { label: s, reliable: s === 'ana', serialization: 'json' }); wire(k[s], id, s); } setTimeout(() => { if (p === peer && !on) close('Bağlanılamadı. Aynı Wi-Fi ağındayken deneyin.'); }, 15000); } catch {}
  }
  const bits = (k) => [+!!k.l, +!!k.r, +!!k.j, +!!k.k, +!!k.d, k.w | 0], keys = (a) => ({ l: !!a?.[0], r: !!a?.[1], j: !!a?.[2], k: !!a?.[3], d: !!a?.[4], w: a?.[5] >= 1 && a[5] <= 4 ? a[5] | 0 : 0 });
  function fast(c, m) { if (!(m.n > c.seen)) return; c.seen = m.n; if (boss) { if (Array.isArray(m.k)) c.key = keys(m.k); } else if (Array.isArray(m.s)) { fresh = m.s; if (Array.isArray(m.k)) lead = m.k; } }
  function reset() { hist = []; fresh = null; lead = [[], []]; sent = ''; for (const c of con.values()) c.key = {}; }
  // Her karede: odayı kuran durumu herkese, oynayan tuşlarını odayı kurana yollar
  function push(s, inp) { const now = performance.now(), k = boss ? inp.map(bits) : bits(inp), t = k + ''; if (now - sentAt < MSG && t === sent) return; sentAt = now; sent = t; const m = { n: ++seq, k }; if (boss) m.s = Kafa.pack(s); for (const c of con.values()) if (c.hiz?.open && !(c.hiz.dataChannel?.bufferedAmount > 20000)) c.hiz.send(m); }
  function forward(s, me, k) { const h = s.h, c = s.c, f = s.f, sc = [...s.s], last = s.last, t = s.t; Kafa.step(s, [0, 1].map((i) => (i === me ? k : keys(lead[i])))); if (s.f !== f) { s.f = f; s.h = h; s.c = Math.max(c, .001); s.s = sc; s.last = last; s.t = Math.max(t, .001); } }
  // Gelen durum yol gecikmesi kadar ileri sarılır, böylece kendi kafan beklemeden yürür
  function guest(s, key, steps, me) {
    for (let i = 0; i < steps; i++) { hist.push(keys(bits(key))); forward(s, me, hist[hist.length - 1]); } if (hist.length > 90) hist.splice(0, hist.length - 90);
    if (!fresh) return s; const n = Kafa.unpack(fresh); fresh = null; if (!n) return s; n.st = s.st; n.hard = s.hard; n.half = s.half; n.wx = s.wx; n.cup = s.cup; n.host = false; n.p.forEach((p, i) => { p.hit = p.k > 0 && s.p[i].hit; p.jk = s.p[i].jk; p.held = !!(lead[i]?.[3] || lead[i]?.[4]); });
    if (n.f === 1 && me >= 0) { const back = Math.min(hist.length, 42, Math.round(rtt / 1000 / Kafa.DT)), from = hist.length - back, h = hist[from - 1]; n.p[me].held = !!(h && (h.k || h.d)); for (let i = from; i < hist.length; i++) forward(n, me, hist[i]); }
    const old = [...s.p, s.b], neu = [...n.p, n.b]; n.off = neu.map((q, i) => { const o = s.off?.[i] || [0, 0], x = old[i].x + o[0] - q.x, y = old[i].y + o[1] - q.y; return Math.hypot(x, y) < 140 ? [x, y] : [0, 0]; }); return n; // küçük düzeltmeleri yay
  }
  function shown(s, dt) { if (!s.off) return s; const k = Math.exp(-dt * 14); s.off = s.off.map(([x, y]) => [x * k, y * k]); const o = s.off; return { ...s, p: s.p.map((p, i) => ({ ...p, x: p.x + o[i][0], y: Math.min(412, p.y + o[i][1]) })), b: { ...s.b, x: s.b.x + o[2][0], y: s.b.y + o[2][1] } }; }

  /* Bas konuş: mikrofon ilk basışta istenir, yalnız basılıyken ses gider */
  const Voice = (() => {
    let stream = null, held = false, asking = false; const calls = new Map(), ear = new Map(); let vc = null, vg = null, level = 1;
    // Konuşma sesi ayrı kanaldan gider: iPhone'da da kısılabilsin ve oyun durunca kesilmesin
    function wake() { vc ||= new (window.AudioContext || window.webkitAudioContext)(); if (!vg) { vg = vc.createGain(); vg.gain.value = level; vg.connect(vc.destination); } if (vc.state !== 'running') vc.resume(); }
    document.addEventListener('pointerdown', () => { if (on) wake(); }); const volume = (v) => { level = v; if (vg) vg.gain.setTargetAtTime(v, vc.currentTime, .03); };
    function play(id, st) { let el = ear.get(id); if (!el) { el = new Audio(); el.autoplay = true; el.setAttribute('playsinline', ''); el.muted = true; ear.set(id, el); } el.srcObject = st; wake(); el.node?.disconnect(); el.node = vc.createMediaStreamSource(st); el.node.connect(vg); el.play().catch(() => document.addEventListener('pointerdown', () => el.play().catch(() => {}), { once: true })); }
    const ring = () => { if (stream && on) for (const id of cb.herkes?.() || []) if (id !== peer.id && !calls.has(id)) calls.set(id, peer.call(id, stream)); };
    const set = (v) => { stream?.getAudioTracks().forEach((t) => { t.enabled = v; }); if (stream) ask({ t: 'konus', v }); cb.ben?.(v && !!stream); };
    async function down() {
      held = true; if (!on) return; if (!stream && !asking) {
        asking = true; try { const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); if (!on) st.getTracks().forEach((t) => t.stop()); else { stream = st; st.getAudioTracks().forEach((t) => { t.enabled = false; }); } }
        catch { cb.uyari?.('Mikrofona izin verilmedi. Telefonun ayarlarından açabilirsin.'); } asking = false;
      } if (stream) { ring(); set(held); }
    }
    const up = () => { if (!held) return; held = false; set(false); };
    const gone = (id) => { calls.get(id)?.close(); calls.delete(id); const e = ear.get(id); if (e) { e.node?.disconnect(); e.srcObject = null; } ear.delete(id); };
    function stop() { held = false; stream?.getTracks().forEach((t) => t.stop()); stream = null; for (const id of new Set([...calls.keys(), ...ear.keys()])) gone(id); cb.ben?.(false); }
    return { down, up, stop, play, gone, ring, ear, volume, wake };
  })();
  return { cb, host, emoi, join, close, ask, cast, all, to, drop, push, guest, shown, reset, Voice, keysOf: (id) => con.get(id)?.key || {}, get on() { return on; }, get boss() { return on && boss; }, get id() { return peer?.id; }, get code() { return code; }, get rtt() { return rtt; }, get busy() { return !!peer; } };
})();
