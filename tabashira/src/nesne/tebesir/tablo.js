// Tozun doğum tablosu. Film boyunca uçtan kopan her taneciğin bir sıra numarası vardır; tablo sıra numarasını doğum anına ve o andaki duruşa çevirir.
// Böylece T anındaki toz, yalnız son N numaradan ibarettir: birikimli durum yok, geri sarınca aynı tanecikler aynı yoldan geri döner.
import * as THREE from 'three';
import { Z, kis } from '../../cekirdek/plan.js';
import { kalem, silgi, ISLER, SILGI, SIL_T } from '../../cekirdek/kalem.js';
import { OLUK, TAHTA } from '../../cekirdek/dunya.js';
export const M = 64;                                       // tablo satırı başına tanecik
// tür: 0 yüzeye yazarken uçtan, 1 gövdeden silkinen, 2 silginin keçesinden, 3 oluğa çarpınca, 4 yolda koşarken, 5 göğe yazarken, 6 odada uçarken, 7 vuruş halkası (L: şiddet, 80 = ilk vuruş)
export const VURUS_T = Z('soru', 1.5);
const V = (x, y, z) => new THREE.Vector3(x, y, z), _0 = V(0, 0, 0);
export function tabloKur() {
  const P = [];                                            // parça: { T0, T1, n (tane), a, b (duruş: p, n, a, v, L), tur }
  const kopya = (k, v, L) => ({ p: k.p.clone(), n: k.n.clone(), a: k.a.clone(), v, L: L ?? k.L * 1000 }), hizV = (f, T, h) => { const a = f(T - h), b = f(T + h); return b.p.clone().sub(a.p).multiplyScalar(0.5 / h); };
  const vur = (T, k, n, L, tur = 7) => { const d = kopya(k, _0, L); P.push({ T0: T, T1: T + 0.0035, n, a: d, b: d, tur }); };
  const surdur = (ornek, tur) => { for (let i = 1; i < ornek.length; i++) { const a = ornek[i - 1], b = ornek[i], n = 0.5 * (a.r + b.r) * (b.T - a.T); if (n > 0) P.push({ T0: a.T, T1: b.T, n, a: a.d, b: b.d, tur }); } };
  vur(VURUS_T, kalem(VURUS_T, 0), 26000, 80);                                                                  // ilk vuruş: TOK
  for (const is of ISLER) {
    if (is.ad === 'bekle' || is.ad === 'dusus' || is.ad === 'vurus') continue; const dere = is.ad === 'cizgi-dere', karsi = is.ad === 'cizgi-karsi', delir = is.ad === 'delir', gok = !dere && !karsi && !delir && is.T0 > Z('dere', 8.5) && is.T0 < Z('donus', 0) || is.ad === 'okudun', tur = dere || karsi ? 4 : delir ? 6 : gok ? 5 : 0;
    const n = Math.max(8, Math.ceil((is.T1 - is.T0) * (dere ? 720 : 400))), h = (is.T1 - is.T0) / n, S = []; let on = 0;
    for (let i = 0; i <= n; i++) {
      const T = is.T0 + i * h, k = kalem(T, 0), v = hizV(x => is.f(kis(x, is.T0, is.T1)), T, Math.min(h, 0.002)), hiz = v.length(), r = !k.temas ? 0 : dere ? 6000 * hiz + 3000 : karsi ? 60 * hiz : delir ? 16000 : 9000 + 11000 * Math.min(hiz, 2.6);
      if (k.temas && !on && tur === 0 && T > VURUS_T + 0.05) vur(T, k, 420, 26 + 10 * Math.sin(i)); on = k.temas; S.push({ T, r, d: kopya(k, v) });
    }
    surdur(S, tur);
  }
  // elden silkinme: gövdenin üstündeki un savrulur; hızın tepesinde kopar
  { const T0 = Z('yokmus', 0.02), T1 = Z('yokmus', 0.92), n = 420, h = (T1 - T0) / n, S = []; for (let i = 0; i <= n; i++) { const T = T0 + i * h, k = kalem(T, 0), v = hizV(x => kalem(x, 0), T, 0.0015), a = kalem(T - 0.004, 0).p.add(kalem(T + 0.004, 0).p).addScaledVector(k.p, -2).length() / 1.6e-5; S.push({ T, r: Math.min(70000, a * 620), d: kopya(k, v) }); } surdur(S, 1); }
  // silgi
  { const [T0, T1] = SIL_T, n = 1400, h = (T1 - T0) / n, S = []; for (let i = 0; i <= n; i++) { const T = T0 + i * h, g = silgi(T, 0), v = hizV(x => silgi(kis(x, T0, T1), 0), T, 0.004), hiz = v.length(); S.push({ T, r: 38000 * Math.min(1, hiz / 1.2) + 1500, d: { p: V(g.p.x, g.p.y, TAHTA.z + 0.0005), n: V(0, 0, 1), a: V(1, 0, 0).applyQuaternion(g.q), v, L: SILGI.en * 1000 } }); } surdur(S, 2); }
  // son parça oluğa çarpar: bir belirgin, iki küçük toz
  { const f = ISLER.find(i => i.ad === 'dusus').f, T0 = Z('silgi', 5), y0 = f(T0).p.y, yt = OLUK.y + 0.006, g = 9.81, t1 = Math.sqrt(2 * (y0 - yt) / g), v1 = g * t1 * 0.32, t2 = 2 * v1 / g, t3 = 2 * v1 * 0.35 / g; let t = 0; for (const [dt, N] of [[t1, 5200], [t2, 1500], [t3, 500]]) { t += dt; const k = f(T0 + t); k.p.y = OLUK.y + 0.0005; k.n = V(0, 1, 0); vur(T0 + t, k, N, 12, 3); } }
  P.sort((a, b) => a.T0 - b.T0); let E = 0; for (const p of P) { p.E = E; E += p.n; }
  const satir = Math.ceil(E / M) + 1, W = 1024, Hh = Math.ceil(satir * 4 / W), D = new Float32Array(W * Hh * 4), p = V(), n = V(), a = V(), v = V(); let j = 0;
  for (let i = 0; i < satir; i++) { const e = Math.min(i * M, E - 1e-3); while (j < P.length - 1 && P[j + 1].E <= e) j++; const q = P[j], u = kis((e - q.E) / q.n); p.lerpVectors(q.a.p, q.b.p, u); n.lerpVectors(q.a.n, q.b.n, u).normalize(); a.lerpVectors(q.a.a, q.b.a, u).normalize(); v.lerpVectors(q.a.v, q.b.v, u);
    D.set([p.x, p.y, p.z, q.T0 + (q.T1 - q.T0) * u, n.x, n.y, n.z, q.tur, v.x, v.y, v.z, Math.max(200, q.n / Math.max(1e-6, q.T1 - q.T0)), a.x, a.y, a.z, q.a.L + (q.b.L - q.a.L) * u], i * 16); }
  const t = new THREE.DataTexture(D, W, Hh, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; const T0 = Float64Array.from(P, q => q.T0), S1 = Float64Array.from(P, q => q.E + q.n), TS = new Float64Array(P.length); { let m = -1e9; P.forEach((q, i) => { m = Math.max(m, q.T1); TS[i] = m; }); } const bul = T => { let a = 0, b = T0.length; while (b - a > 1) { const m = (a + b) >> 1; T0[m] <= T ? a = m : b = m; } return a; };
  /** T'ye kadar doğmaya başlamış tane sayısı (henüz doğmamış olanları gölgelendirici yaşından eler) */
  return { doku: t, satir, toplam: E, halka: 0, say: T => T < T0[0] ? 0 : S1[bul(T)],
    /** T anında en son tanenin doğduğu an (toz yokken çizimi kapatmak için) */
    son: T => T < T0[0] ? -1e9 : Math.min(T, TS[bul(T)]) };
}

/** Sunanın eli (yalnız canlı): tebeşirin ya da silginin son hareketi küçük bir halka tabloda tutulur; saat ortam zamanıdır. Filmde hiç çalışmaz. */
export class ElTablosu {
  constructor(R = 1024) { this.halka = R; this.D = new Float32Array(1024 * Math.ceil(R * 4 / 1024) * 4); this.doku = new THREE.DataTexture(this.D, 1024, Math.ceil(R * 4 / 1024), THREE.RGBAFormat, THREE.FloatType); this.doku.needsUpdate = true; this.i = 0; this.artik = 0; this.on = null; this.sonTa = -1e9; }
  satir(p, T, n, tur, v, oran, a, L) { const o = (this.i % this.halka) * 16; this.D.set([p.x, p.y, p.z, T, n.x, n.y, n.z, tur, v.x, v.y, v.z, oran, a.x, a.y, a.z, L], o); this.i++; }
  /** k: tebeşirin duruşu, g: silginin duruşu */
  guncelle(ta, el, k, g) {
    if (!el || !((el.w ?? 1) > 0.5)) { this.on = null; return; } const sil = !!el.silgi, p = sil ? V(g.p.x, g.p.y, TAHTA.z + 0.0005) : k.p.clone(), a = sil ? V(1, 0, 0).applyQuaternion(g.q) : k.a, o = this.on, dt = o ? ta - o.ta : 0, n = V(0, 0, 1), bas = !!el.bas;
    if (o && dt > 0 && dt < 0.1 && o.sil === sil && bas) { const v = p.clone().sub(o.p).multiplyScalar(1 / dt), hiz = v.length(), r = sil ? 38000 * Math.min(1, hiz / 1.2) + (hiz > 0.02 ? 1500 : 0) : hiz > 0.01 ? 9000 + 11000 * Math.min(hiz, 2.6) : 0;
      if (!o.bas && !sil) for (let i = 0; i < 14; i++) this.satir(p, ta, n, 7, _0, 2e5, a, 34);                       // değer değmez küçük halka
      this.artik += r * dt / M; const m = Math.min(40, Math.floor(this.artik)); this.artik -= Math.floor(this.artik); for (let i = 0; i < m; i++) { const u = (i + 1) / m; this.satir(o.p.clone().lerp(p, u), o.ta + dt * u, n, sil ? 2 : 0, v, Math.max(200, r), a, sil ? SILGI.en * 1000 : k.L * 1000); } this.sonTa = ta; this.doku.needsUpdate = true; }
    this.on = { p, ta, bas, sil };
  }
  get son() { return this.i * M; }
}
