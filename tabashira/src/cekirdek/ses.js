// Çalışma anı sesi. Bütün malzeme ses/uret.py ile kodla sentezlenir (varlik/ses/*.m4a); burada yalnız çalınır, geçilir, bir de sunanın eli gerçek zamanda seslendirilir.
//
//   const ses = new Ses({ gecis_soru: Uint8Array, yatak_soru: ..., saat, el }); ses.hazirla();     // beklemek şart değil: çağrılar tampon çözülünce yerini bulur
//   ses.uyandir()                her tuşta: tarayıcı sesi ancak kullanıcı hareketiyle açar; bekleyen son istek o anda çalar
//   ses.adim('soru', 0)          geçiş başladı (T ilerliyor); ikinci sayı adım içindeki saniye
//   T = T0 + ses.izle(T - T0)    her karede, ileri akarken: görüntü sese kilitlenir (kare takılınca yetişir)
//   ses.hizlan(4)                geçiş 4 kat hızlandı: perde değişmez, kısa dilimlerle sarar, sonunda kuyruğu doğal çınlar
//   ses.dur('soru')              durağa varıldı: yatak yumuşakça açılır, geçişin kuyruğu çınlamaya devam eder
//   ses.geri()                   geri sarma (hız: max 2,5 ve sure / 2,2): tersinden dilimler, kısık ve boğuk; varınca dur(önceki)
//   ses.sus()                    aç / kapa; ses.sus(true), ses.sus(false) kesin
//   ses.ciz(basinc, hiz, x)      sunan yazıyor: basinc 0..1, hiz m/sn, x tahtada yer (m) ya da true: yeni vuruş; ses.kaldir(): tebeşir kalktı
//   ses.sil(hiz, x, basinc)      sunan siliyor
//   ses.konum()                  çalan geçişin saniyesi (yoksa null)
//   ses.saat(ta)                 isteğe bağlı: tıkı sınıftaki saatin saniye ibresine kilitler
import BILGI_TR from '../../varlik/ses/bilgi.json';
import BILGI_AR from '../../varlik/ses-ar/bilgi.json';
import { AR as AR_ } from './dil.js';
const BILGI = AR_ ? BILGI_AR : BILGI_TR;   // لكل نسخة مدد أصواتها
const SR = 48000, kis = (x, a, b) => x < a ? a : x > b ? b : x, N = 33;
const ACIL = Float32Array.from({ length: N }, (_, i) => Math.sin(i / (N - 1) * Math.PI / 2)), KAPAN = Float32Array.from(ACIL).reverse(), DILIM = Float32Array.from({ length: 65 }, (_, i) => Math.sin(i / 64 * Math.PI));   // eşit güçlü eğriler
const rastgele = t => { let a = t >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let q = Math.imul(a ^ a >>> 15, 1 | a); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; }; };

export class Ses {
  constructor(varliklar = {}, { baglam = null, duzey = 1 } = {}) {
    this.v = varliklar; this.bilgi = BILGI; this.tampon = {}; this.is = {}; this.calan = null; this.yatak = null; this.sessiz = false; this.duzey = duzey; this.el = null; this.R = rastgele(7);
    try { this.c = baglam || new (globalThis.AudioContext || globalThis.webkitAudioContext)({ sampleRate: SR, latencyHint: 'interactive' }); } catch (e) { console.warn('ses kapali:', e?.message || e); this.c = null; return; }
    const c = this.c; this.ana = c.createGain(); this.ana.gain.value = duzey;                       // ana düzey -> emniyet sınırlayıcısı -> çıkış
    const s = c.createDynamicsCompressor(), g = c.createGain(); s.threshold.value = -1.5; s.knee.value = 0; s.ratio.value = 20; s.attack.value = 0.002; s.release.value = 0.12; g.gain.value = 10 ** (-0.86 / 20); this.ana.connect(s).connect(g).connect(c.destination);
    this.saatG = c.createGain(); this.saatG.gain.value = 0; this.saatG.connect(this.ana); if (!c.startRendering) c.onstatechange = () => this._uyandi();
  }
  get acik() { return !!this.c; }
  /** Tarayıcı sesi ancak bir tuş ya da tıkla açar; bağlam baştan kurulu olduğu için yalnız uyandırılır, bekleyen son istek o anda yapılır. */
  uyan() { const c = this.c; if (!c || !c.resume || c.startRendering || c.state === 'running' || c.state === 'closed') return Promise.resolve(); return c.resume().then(() => this._uyandi()).catch(() => { }); }
  _uyandi() { if (this.c?.state !== 'running') return; this._saatKur(); this._elBasla(); const f = this._bekleyen; this._bekleyen = null; f?.(); }
  get _yuruyor() { return !!this.c && (this.c.state === 'running' || !!this.c.startRendering); }
  uyandir() { return this.uyan(); }
  /** Bağlam askıdaysa işi saklar (yalnız sonuncusu geçerli) ve true döner. Kullanıcı daha hiçbir tuşa basmadıysa uyandırmayı denemez: tarayıcı reddeder. */
  _askida(f) { const c = this.c; if (c.state === 'running' || c.startRendering || !c.resume) { this._bekleyen = null; return false; } this._bekleyen = f; if (globalThis.navigator?.userActivation?.hasBeenActive !== false) this.uyan(); return true; }
  async _coz(ad) {
    if (this.tampon[ad]) return this.tampon[ad]; const d = this.v[ad]; if (!d || !this.c) return null;
    return this.is[ad] ||= (async () => { try { const u = d instanceof Uint8Array ? d : new Uint8Array(d); return this.tampon[ad] = await this.c.decodeAudioData(u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength)); } catch (e) { console.warn('ses cozulemedi:', ad, e?.message || e); return null; } })();
  }
  /** İlk adımların sesi hazır olunca döner; kalanlar sırayla arkada çözülür. */
  async hazirla(once = 3) {
    if (!this.c) return this; const G = Object.keys(this.v).filter(a => a.startsWith('gecis_')), Y = Object.keys(this.v).filter(a => a.startsWith('yatak_'));
    await Promise.all(['saat', 'el', ...Y.slice(0, once + 1), ...G.slice(0, once)].map(a => this._coz(a)));
    this._saatKur(); this._elKur(); this.tamam = (async () => { for (const a of Object.keys(this.v)) await this._coz(a); this._saatKur(); this._elKur(); return this; })(); return this;
  }

  // ---- geçiş ve yatak ----
  _kaynak(b, { ofs = 0, hiz = 1, dongu = null, t = 0 } = {}) { const s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = b; s.playbackRate.value = hiz; if (dongu) { s.loop = true; [s.loopStart, s.loopEnd] = dongu; } s.connect(g).connect(this.ana); s.start(t, Math.max(0, ofs)); return { s, g, t0: t, ofs, hiz }; }
  _kapat(k, sn, egri = KAPAN) { if (!k || k.bitti) return; k.bitti = true; const t = this.c.currentTime, p = k.g.gain, v = p.value; try { p.cancelScheduledValues(t); p.setValueAtTime(v, t); p.setValueCurveAtTime(egri.map(x => x * v), t, sn); } catch { p.value = 0; } for (const s of k.l || [k.s]) try { s.stop(t + sn + 0.02); } catch { } }
  _gecikme() { return kis((this.c.outputLatency || 0) + (this.c.baseLatency || 0), 0, 0.12); }
  _yer(k) { const d = this.c.currentTime - k.t0; return k.L !== undefined && d > k.L ? k.son + (k.yon > 0 ? d - k.L : 0) : k.ofs + d * k.hiz * k.yon; }
  /** Çalan geçişin adım içindeki saniyesi */
  konum() { const k = this.calan; if (!k || k.bitti || !this.c) return null; return kis(this._yer(k) - this._gecikme() * k.yon, 0, k.b.duration); }
  /** Geçiş sesi: baştan ya da ortadan. yon < 0: tersinden, |yon| katı hızla. */
  adim(ad, konumSn = 0, yon = 1) {
    if (!this.c) return; const k = this.calan;
    if (k && !k.bitti && k.ad === ad && k.yon === Math.sign(yon) && k.sira === this.sira) { const p = this.konum(); if (p !== null && Math.abs(p - konumSn) < 0.06 * Math.abs(yon)) return; }
    const i = globalThis.performance?.now() ?? 0; if (this._askida(() => this._adim(ad, konumSn + (performance.now() - i) / 1000 * yon, yon))) return; this._adim(ad, konumSn, yon);
  }
  _adim(ad, konumSn, yon) {
    const c = this.c, t = c.currentTime, k = this.calan; this.sira = (this.sira || 0) + 1; const no = this.sira; this.simdi = ad;
    if (k && !k.bitti) { const kuyrukta = k.ad !== ad && k.yon > 0 && this._yer(k) > (this.bilgi.gecis[k.ad]?.sure ?? 0) - 0.1; if (!kuyrukta) this._kapat(k, k.ad === ad ? (yon < 0 ? 0.16 : 0.04) : 0.45); }   // kuyruk çınlamaya devam eder; yarıda kesilen yumuşar
    if (this.yatak) { this._kapat(this.yatak, this.bilgi.gecisCik); this.yatak = null; } this.calan = null; this._saatEgri(ad, konumSn, yon);
    const cal = b => { if (!b || no !== this.sira) return; const geri = yon < 0, gec = c.currentTime - t, p = konumSn + gec * yon + (geri ? 0 : this._gecikme()); if (p >= b.duration || (geri && p <= 0)) return;
      if (geri) { this.calan = Object.assign(this._sar(ad, b, p, 0, -yon, 0.40, 3000), { sira: no }); return; }
      const n = this._kaynak(b, { ofs: p, t: c.currentTime }), g = n.g.gain, a = c.currentTime; Object.assign(n, { ad, b, yon: 1, sira: no, ofs: p }); if (p > 0.08) { g.setValueAtTime(0, a); g.linearRampToValueAtTime(1, a + 0.03); } else g.setValueAtTime(1, a); this.calan = n; };
    const b = this.tampon['gecis_' + ad]; b ? cal(b) : this._coz('gecis_' + ad).then(cal);
  }
  /** Sarma: p0'dan p1'e, hiz katı. Perde kaymasın diye 0,15 sn'lik dilimler eşit güçle birbirine geçer; dilim yerleri azıcık oynar ki vızıldamasın. */
  _sar(ad, b, p0, p1, hiz, duzey, fc) {
    const c = this.c, t0 = c.currentTime + 0.003, yon = p1 < p0 ? -1 : 1, kay = yon < 0 ? this._ters(ad, b) : b, D = b.duration, G = 0.15, H = G / 2, L = Math.abs(p1 - p0) / hiz, g = c.createGain(), f = c.createBiquadFilter(), l = [];
    f.type = 'lowpass'; f.frequency.value = fc; f.Q.value = 0.4; g.connect(f).connect(this.ana); g.gain.setValueAtTime(duzey, t0);
    for (let x = 0; x < L; x += H) { const p = p0 + yon * hiz * x + (this.R() - 0.5) * 0.03, s = c.createBufferSource(), k = c.createGain(); s.buffer = kay; k.gain.value = 0; k.gain.setValueCurveAtTime(DILIM, t0 + x, G); s.connect(k).connect(g); s.start(t0 + x, kis(yon < 0 ? D - p : p, 0, D - G - 0.02), G + 0.01); l.push(s); }
    return { ad, b, yon, ofs: p0, son: p1, hiz, L, t0, g, f, l };
  }
  /** Sunan bir kez daha ileri dedi: geçişin kalanı hiz katı hızla akar, son kuyruğu doğal çınlar. */
  hizlan(hiz = 4) {
    if (!this.c) return; const k = this.calan, S = this.bilgi.gecis[this.simdi]?.sure ?? 0, p = this.konum(); if (!k || k.bitti || k.yon < 0 || k.l || p === null || S - p < 0.2) return;
    this._kapat(k, 0.10); const n = Object.assign(this._sar(k.ad, k.b, p, S, hiz, 0.80, 9000), { sira: k.sira }), t = n.t0 + n.L, s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = k.b; g.gain.value = 0; g.gain.setValueCurveAtTime(ACIL, t, 0.12); s.connect(g).connect(this.ana); s.start(t, Math.min(S, k.b.duration - 0.05)); n.l.push(s); n.kuyruk = g; this.calan = n; this._saatEgri(k.ad, S, 1);
  }
  /** Görüntüyü sese bağlar: adım içi saniyeyi alır, düzeltilmişini döner. Kare takılınca görüntü sese yetişir, ses hiç kesilmez.
   *  Ses saati durursa (aygıt değişti, bağlam uyudu) görüntüyü asla dondurmaz; saat yeniden yürüyünce ses görüntünün yerine alınır. */
  izle(konumSn) {
    const simdi = globalThis.performance?.now() ?? 0, g = kis((simdi - (this._izT ?? simdi)) / 1000, 0.004, 1); this._izT = simdi;          // gerçek kare aralığı
    const k = this.calan; if (!this.c || !k || k.bitti || k.l || k.ad !== this.simdi) return konumSn; const t = this.c.currentTime, p = this.konum(), yuruyor = t !== this._sonT; this._sonT = t; if (p === null || p >= k.b.duration - 0.01) return konumSn;
    const f = p - konumSn; if (f > 0.25) return p; if (f < -0.25) { if (yuruyor && t - k.t0 > 0.5) this._adim(k.ad, konumSn, 1); return konumSn; } return konumSn + Math.max(f * (1 - Math.exp(-g / 0.10)), -g * 0.2);
  }
  _ters(ad, b) { const a = 'ters_' + ad; if (this.tampon[a]) return this.tampon[a]; const o = this.c.createBuffer(b.numberOfChannels, b.length, b.sampleRate); for (let i = 0; i < b.numberOfChannels; i++) { const x = o.getChannelData(i); x.set(b.getChannelData(i)); x.reverse(); } if (this._tersSon && this._tersSon !== a) delete this.tampon[this._tersSon]; this._tersSon = a; return this.tampon[a] = o; }
  /** Durağa varıldı: yatak açılır. Geçiş bitmeden gelindiyse (atlama, geri sarma) geçiş yumuşakça kesilir. */
  dur(ad) { if (!this.c || this._askida(() => this._dur(ad))) return; this._dur(ad); }
  _dur(ad) {
    const c = this.c, k = this.calan, S = this.bilgi.gecis[ad]?.sure ?? 0, acik = this.yatak && !this.yatak.bitti && this.yatak.ad === ad; if (acik && this.simdi === ad && !(k && k.yon < 0)) return; this.simdi = ad; this.sira = (this.sira || 0) + 1; const no = this.sira; let hizli = false;
    if (k && !k.bitti) { const p = this._yer(k); if (k.ad !== ad || k.yon < 0 || p < S - 0.25 * k.hiz) { this._kapat(k, 0.35); hizli = true; } } this._saatEgri(ad, S, 1); if (acik) return; if (this.yatak) this._kapat(this.yatak, 0.6); this.yatak = null; this._yatakAc(ad, no, hizli || !k ? 0.9 : this.bilgi.yatakGir);
  }
  _yatakAc(ad, no, sn) {
    const c = this.c, bi = this.bilgi.yatak[ad]; if (!bi) return; const cal = b => { if (!b || no !== this.sira) return; const P = this.bilgi.pay * 0.5, n = this._kaynak(b, { ofs: P, dongu: [P, P + bi.boy], t: c.currentTime }), g = n.g.gain; n.ad = ad; g.setValueCurveAtTime(ACIL, c.currentTime, sn); this.yatak = n; }; const b = this.tampon['yatak_' + ad]; b ? cal(b) : this._coz('yatak_' + ad).then(cal);
  }
  /** Geri sarma: içinde bulunulan adım (duraktaysa sonundan) başına döner. Sararken yeniden çağrılırsa sarmayı bozmaz. */
  geri(ad = this.simdi, konumSn = null, hiz = null) {
    if (!this.c || !ad) return; const S = this.bilgi.gecis[ad]?.sure ?? 0, k = this.calan; if (!S || (k && !k.bitti && k.yon < 0 && k.ad === ad)) return;
    const p = konumSn ?? (this.yatak && !this.yatak.bitti ? S : this.konum() ?? S); this.adim(ad, Math.min(p, S), -Math.abs(hiz ?? Math.max(2.5, S / 2.2)));
    const A = Object.keys(this.bilgi.saat.tur), on = A[A.indexOf(ad) - 1]; if (on && this.calan?.yon < 0) this._yatakAc(on, this.sira, 1.2);          // varılacak durağın yatağı geri sararken açılır, arada boşluk kalmaz
  }
  /** Aç / kapa; değer verilirse kesin. */
  sus(evet = !this.sessiz) { if (!this.c) return; this.sessiz = evet; const g = this.ana.gain, t = this.c.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(evet ? 0 : this.duzey, t + (evet ? 0.07 : 0.25)); }
  kapat() { try { this.c?.close?.(); } catch { } this.c = null; }

  // ---- duvar saati: adımlar arasında hiç atlamayan ayrı katman ----
  _saatKur() { const b = this.tampon.saat; if (!b || this.saatK || !this._yuruyor) return; const P = this.bilgi.pay * 0.5, s = this.c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = P; s.loopEnd = P + this.bilgi.saat.boy; s.connect(this.saatG); const t = this.c.currentTime, d = this.saatFaz ?? 0; s.start(t, P + (this.bilgi.pay * 0.5 + d) % this.bilgi.saat.boy); this.saatK = { s, t, d }; if (this._sonSaat) this._saatEgri(...this._sonSaat); else this._saatEgri('bos', 0, 1); }
  _saatEgri(ad, konumSn, yon) {
    this._sonSaat = [ad, konumSn, yon]; const e = this.bilgi.saat.tur[ad]; if (!e || !this.c) return; const g = this.saatG.gain, t = this.c.currentTime, v = x => { let i = 0; while (i < e.length - 1 && e[i + 1][0] <= x) i++; const [a, p] = e[i], [b, q] = e[Math.min(i + 1, e.length - 1)]; return b > a ? p + (q - p) * kis((x - a) / (b - a), 0, 1) : p; };
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(v(konumSn), t + (konumSn > 0.05 || yon < 0 ? 0.25 : 0.6)); if (yon > 0) for (const [x, q] of e) if (x > konumSn + 0.6) g.linearRampToValueAtTime(q, t + x - konumSn);
  }
  /** ta (ortam zamanı, sn): tık, sınıftaki saatin saniye ibresine kilitlenir (sinif.js uSaat = ZIL + ta). Kayma 40 ms'yi geçince sessizce yeniden hizalanır. */
  saat(ta) { const k = this.saatK; if (!k || !this.c) return; ta -= this.bilgi.saat.faz || 0; const B = this.bilgi.saat.boy, f = (((k.d + this.c.currentTime - k.t) % B) + B) % B, h = ((ta % B) + B) % B; let d = Math.abs(f - h); d = Math.min(d, B - d); if (d < 0.04 || (f % 1) < 0.25) return; k.s.stop(this.c.currentTime); this.saatK = null; this.saatFaz = h; this._saatKur(); }

  // ---- sunanın eli: gerçek zamanlı tebeşir ve silgi ----
  _elKur() {
    const b = this.tampon.el; if (!b || !this.c) return null; if (this.el) return this.el; const c = this.c, E = this.bilgi.el, R = rastgele(41);
    // küçük sınıf yankısı (0,8 sn): ilk yansımalar + yayık kuyruk
    const n = Math.floor(0.8 * SR), ir = c.createBuffer(2, n, SR); for (let k = 0; k < 2; k++) { const x = ir.getChannelData(k); let l = 0; for (let i = 0; i < n; i++) { const t = i / SR, a = 0.10 + 0.55 * Math.exp(-t / 0.22); l += a * ((R() * 2 - 1) - l); x[i] = l * Math.exp(-6.9 * t / 0.75) * (1 - Math.exp(-t / 0.012)) * 0.5; } for (const [t, g] of [[0.0052, 0.5], [0.0093, 0.42], [0.0131, 0.33], [0.0187, 0.28], [0.0263, 0.2]]) x[Math.floor((t + k * 0.0007 * (R() - 0.5)) * SR)] += g * (k ? 0.9 : 1); }
    const cik = c.createGain(), pan = c.createStereoPanner(), yk = c.createConvolver(), yg = c.createGain(); yk.buffer = ir; yg.gain.value = 0.55; cik.connect(pan).connect(this.ana); cik.connect(yk).connect(yg).connect(this.ana);
    const dongu = ([a, L]) => { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopStart = a; s.loopEnd = a + L; f.type = 'lowpass'; f.frequency.value = 3000; f.Q.value = 0.5; g.gain.value = 0; s.connect(f).connect(g).connect(cik); return { s, f, g, a }; };
    this.el = { b, cik, pan, surt: dongu(E.surt), kece: dongu(E.kece), bas: 0, ort: 0.6, dip: false, say: 0, sonSil: -9 }; this._elBasla(); return this.el;
  }
  _elBasla() { const e = this.el; if (!e || e.basladi || !this._yuruyor) return; e.basladi = true; for (const k of [e.surt, e.kece]) k.s.start(0, k.a + 0.1); }
  _tik(g, no = null, hiz = 1) { const e = this.el, [a, n, d] = this.bilgi.el.tik, i = no ?? Math.floor(this.R() * n), s = this.c.createBufferSource(), k = this.c.createGain(); s.buffer = e.b; s.playbackRate.value = hiz * (0.96 + 0.08 * this.R()); k.gain.value = g; s.connect(k).connect(e.cik); s.start(this.c.currentTime, a + i * d, d - 0.01); }
  /** Sunan yazıyor. Her karede (ya da imleç oynadıkça) çağrılır; çağrı kesilirse ses kendiliğinden söner. */
  ciz(basinc, hiz = 0, x = 0) {
    if (!this.c) return; this.uyan(); const e = this._elKur(); if (!e) return; const t = this.c.currentTime, p = kis(basinc, 0, 1), v = kis(hiz, 0, 9), S = e.surt; if (x === true) { x = 0; e.bas = 0; } e.pan.pan.setTargetAtTime(kis(x * 0.28, -0.6, 0.6), t, 0.05);
    if (p > 0.02 && e.bas <= 0.02) { this._tik(0.40 + 0.34 * p); e.say++; e.ort = 0.6; e.dip = false; this._gicir = e.say % 9 === 5 ? t + 0.12 : 0; } else if (p <= 0.02 && e.bas > 0.02) this._tik(0.07);
    e.bas = p; e.ort += (v - e.ort) * 0.12;
    if (p > 0.02) { if (v < 0.4 * e.ort && e.ort > 0.35 && !e.dip) { e.dip = true; } else if (e.dip && v > 0.7 * e.ort) { e.dip = false; this._tik(0.10 + 0.14 * this.R()); } }        // keskin dönüşte küçük takılma
    if (this._gicir && t > this._gicir && v > 0.9 && p > 0.3) { this._gicir = 0; const G = this.bilgi.el.gicir; if (G) { const s = this.c.createBufferSource(), k = this.c.createGain(); s.buffer = e.b; s.playbackRate.value = 0.94 + 0.12 * this.R(); k.gain.value = 0.35 * p; s.connect(k).connect(e.cik); s.start(t, G[0] + Math.floor(this.R() * G[1]) * G[2], G[2] - 0.01); } }
    const u = kis(v / 1.1, 0, 3.2), g = 1.25 * Math.tanh(p ** 0.8 * u ** 0.85 / 1.25), h = S.g.gain; S.s.playbackRate.setTargetAtTime(kis(0.35 + 0.65 * u ** 0.6, 0.35, 1.7), t, 0.02); S.f.frequency.setTargetAtTime(1300 + 6500 * Math.min(u, 2), t, 0.02);
    h.cancelScheduledValues(t); h.setTargetAtTime(p > 0.02 ? g : 0, t, p > 0.02 ? 0.012 : 0.008); h.setTargetAtTime(0, t + 0.28, 0.05);
  }
  /** Tebeşir ya da silgi tahtadan kalktı. */
  kaldir() { const e = this.el; if (!this.c || !e) return; if (e.bas > 0.02) { this._tik(0.07); e.bas = 0; } const t = this.c.currentTime; for (const k of [e.surt, e.kece]) { const h = k.g.gain; h.cancelScheduledValues(t); h.setTargetAtTime(0, t, 0.010); } }
  /** Sunan siliyor: keçe. */
  sil(hiz = 0, x = 0, basinc = 1) {
    if (!this.c) return; this.uyan(); const e = this._elKur(); if (!e) return; const t = this.c.currentTime, v = kis(hiz, 0, 8), p = kis(basinc, 0, 1), K = e.kece; e.pan.pan.setTargetAtTime(kis(x * 0.28, -0.6, 0.6), t, 0.05);
    if (p > 0.02 && t - e.sonSil > 0.25) this._tik(0.16, null, 0.42); if (p > 0.02) e.sonSil = t;                         // keçenin tahtaya basışı: ağır, boğuk
    const u = kis(v / 0.9, 0, 3), h = K.g.gain; K.s.playbackRate.setTargetAtTime(kis(0.55 + 0.45 * u ** 0.7, 0.5, 1.5), t, 0.03); K.f.frequency.setTargetAtTime(1100 + 3000 * Math.min(u, 2) ** 0.8, t, 0.03); h.cancelScheduledValues(t); h.setTargetAtTime(p * (v > 0.02 ? 2.6 * Math.tanh((2.1 * u ** 0.6) / 2.6) : 0), t, 0.02); h.setTargetAtTime(0, t + 0.28, 0.06);
  }
}
export default Ses;
