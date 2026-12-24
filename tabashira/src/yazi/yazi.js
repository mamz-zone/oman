// El yazısı: metni vuruşlara dizer (diz), vuruşları çizer (VurusAgi), düzlem üstüne koyar (Levha).
// Harfler harfler.js, eğri ve harf arası hesabı egri.js içinde.
import * as THREE from 'three';
import { HARF, BAGLANIR } from './harfler.js';
import { rastgele, oku, egri, ornekle, yan, ara, RD, nrm, kis } from './egri.js';
import * as G from '../cekirdek/glsl.js';
import { DIL, dilde } from '../cekirdek/dil.js';
import { arapca, arapcaHam } from './arapca.js';
import { NAR, NAR_AC } from '../cekirdek/tema.js';
const AR = DIL === 'ar';
export { rastgele };

const ARA = 0.46, ARA_BAG = 0.52, ARA_KELIME = dilde(1.0, 1.24), EN_AZ = 0.21;          // optik boşluk hedefleri (x-yüksekliği)
const BAG = { d: 0.62, e: 0.64, u: 0.42 };                                   // bağlanma olasılığı
const IS = Object.fromEntries(['A', 'B', 'L', 'yon', 'hz', 'T'].map(a => [a, new Float64Array(4096)])), SECILEN = new Int32Array(65536);   // ortak iş tamponları
const SIKI = DIL === 'en' ? { It: 0.15, cm: 0.10, ' 1': 0.24 } : {};   // İngilizcede ikili düzeltmeler (x-yüksekliği)
const harfi = c => HARF[c] || (console.warn('harf yok:', c), HARF['-']);

/** Bir satırı harf seçimi + bağ + optik aralıkla yerleştirir: [{ c, h (harf çeşidi), x, sol/sag (bağlı mı), bas/bit (kelime başı/sonu) }], .en */
function yerlestir(s, R, tit, son = {}, cesit = null) {
  const o = [], hr = [...s], n = hr.length; let kosu = 1, x = 0, bosluk = 0, on = null;
  const bagli = hr.map((c, i) => { const r = R(), a = hr[i], b = hr[i + 1]; if (a === ' ' || b === undefined || b === ' ') { kosu = 1; return false; } const A = harfi(a).some(v => v.c), B = harfi(b)[0], olur = A && B.b && !(DIL === 'en' && a === 'c' && (B.b === 'u' || b === 'm')) && r < 0.995 - (0.995 - BAG[B.b] * (BAGLANIR[a] ?? 1)) * Math.min(1, tit * 1.1) && (kosu < 4 || tit < 0.3); kosu = olur ? kosu + 1 : 1; return !!olur; });
  hr.forEach((c, i) => {
    if (c === ' ') { bosluk++; return; }
    const sol = i > 0 && bagli[i - 1], sag = bagli[i], bas = i === 0 || hr[i - 1] === ' ', bit = i === n - 1 || hr[i + 1] === ' ' || !/[\p{L}\d]/u.test(hr[i + 1]);
    const L = harfi(c), uy = L.map((v, k) => k).filter(k => { const v = L[k]; return (!sol || (v.b && v.yer !== 'bas')) && (sag ? v.c && v.yer !== 'son' : v.yer !== 'ara') && (v.yer !== 'son' || bit) && (v.yer !== 'bas' || bas); }); let k = uy[0] ?? 0; const r1 = R(), r2 = R();
    if (uy.length > 1 && r1 < tit) { const ad = uy.filter(q => q !== son[c]), t = ad.reduce((q, z) => q + (L[z].w ?? 1), 0); let r = r2 * t; for (const q of ad) { r -= L[q].w ?? 1; if (r <= 0) { k = q; break; } } } if (cesit) k = cesit(c, i) ?? k; son[c] = k; const h = L[k];
    if (on) x += (h.sb || 0) + (on.h.sa || 0) + (SIKI[hr[i - 1] + c] || 0) + (DIL === 'en' && bosluk && hr[i - 2] === ',' ? 0.14 : 0) + ara(on.h, h, bosluk ? ARA_KELIME + (bosluk - 1) * 0.8 : sol ? ARA_BAG : ARA, bosluk ? 0.4 : sol ? 0.10 : EN_AZ, bosluk ? 0.72 : 0) * (1 + (R() - 0.5) * 0.05 * tit); else x = 0.03 - yan(h).x0;
    on = { c, h, x, sol, sag, bas, bit }; o.push(on); bosluk = 0;
  });
  o.en = on ? on.x + yan(on.h).x1 : 0; return o;
}

/**
 * Metni el yazısı vuruşlarına dizer. Ölçüler metre, süre saniye.
 * secenek: x, y (taban çizgisi), boy (x-yüksekliği), hizala 'sol|orta|sag', sure (toplam), hiz (harf/sn, sure yoksa), egim, titreme (1 insan eli, 0 kusursuz makine eli), tohum, satirAra (boy cinsinden), enCok (m)
 * döner: { vurus:[{ x, y, p (basınç), t (sn), k (kalınlık çarpanı) : Float32Array }], sure, en, kutu, uc(t) }
 */
export function diz(metin, { x = 0, y = 0, boy = 0.1, hizala = 'sol', sure = null, hiz = 4, egim = 0.11, titreme = 1, tohum = 1, satirAra = 2.6, enCok = Infinity, dugumVer = false, cesit = null, aynali = false } = {}) {
  const tit = kis(titreme, 0, 2), R = rastgele(tohum * 7919 + metin.length), CAN = 1.8 * Math.min(tit, 1) + 0.9 * Math.max(0, tit - 1), g = s => (R() + R() + R() - 1.5) / 1.5 * s * CAN, satirlar = [], sonCesit = {};
  const ar = arapca(metin); if (ar) egim = (aynali ? -1 : 1) * egim * 0.35;   // Arapça: harfler dik durur, sağdan sola dizilir (arapca.js)
  if (!ar) for (const parca of metin.split('\n')) { let s = ''; for (const k of parca.split(' ')) { const d = s ? s + ' ' + k : k; if (s && yerlestir(d, rastgele(1), 0).en * boy > enCok) { satirlar.push(s); s = k; } else s = d; } satirlar.push(s); }
  const dizi = satirlar.map(s => yerlestir(s, R, tit, sonCesit, cesit)), kayma = dizi.map(h => hizala === 'orta' ? -h.en / 2 : hizala === 'sag' ? -h.en : 0);
  // satırlar sıkışıksa üst satırın kuyruğu alttakinin uzun harfine binmesin: usta el alt satırı biraz kaydırır
  if (!ar && satirAra < 2.7) for (let si = 1; si < dizi.length; si++) {
    const uc = (h, k, a, b, dy) => h.flatMap(q => { const v = yan(q.h), o = []; for (let i = a; i < b; i++) if (v.sag[i] > -8) { const y0 = -0.75 + i * 0.1; const il = q.sol && q.h.b === 'u' && y0 > 1.1 ? 0.24 : 0; o.push([q.x + k + v.sol[i] + y0 * egim, q.x + k + v.sag[i] + il + y0 * egim, y0 + dy]); } return o; });
    const ust = uc(dizi[si - 1], kayma[si - 1], 0, 8, satirAra), alt = uc(dizi[si], kayma[si], 8, 27, 0), carp = k => { let t = 0; for (const p of ust) for (const q of alt) if (Math.abs(p[2] - q[2]) < 0.13) t += Math.max(0, 0.16 + Math.min(p[1], q[1] + k) - Math.max(p[0], q[0] + k)); return t; };
    const ol = hizala === 'orta' ? 10 : 4; let en = 1e9, iyi = 0; for (let i = -ol; i <= ol; i++) { const m = carp(i * 0.1) + Math.abs(i) * (hizala === 'orta' ? 0.03 : 0.07); if (m < en - 1e-9) { en = m; iyi = i * 0.1; } } if (si === 1 && hizala === 'orta') { kayma[0] -= iyi * 0.4; kayma[1] += iyi * 0.6; } else kayma[si] += iyi; }
  const ham = [], dugum = [];   // ham: { D (düğümler), z (kuyruğun başı), nokta, si (satır) ... }
  const dalga = (a, f0, f1) => { const q0 = R() * 6.283, q1 = R() * 6.283, c = CAN * a; return X => c * (Math.sin(X * f0 + q0) + 0.5 * Math.sin(X * f1 + q1)); };
  if (ar) ham.push(...arapcaHam(metin, { R, tit, g, dalga, hizala, aynali }));
  satirlar.forEach((s, si) => {
    const h = dizi[si], X0 = kayma[si], orta = h.en / 2, taban = dalga(0.022, 0.55, 1.7), boyu = dalga(0.020, 0.8, 2.3), yat = dalga(0.020, 0.7, 1.9), tirman = g(0.010) * Math.min(1, 14 / Math.max(1, h.en));   // uzun satırda toplam kayma sınırlı
    let acik = null, bekle = [];
    const yolla = v => ham.push({ ...v, si, taban, boyu, yat, tirman, X0, orta });
    h.forEach((q, i) => {
      const V = q.h.v.map(oku), E = (q.h.e || []).map(oku), y0 = yan(q.h), cx = (y0.x0 + y0.x1) / 2, sx = 1 + g(0.045), sy = 1 + g(0.028), dy = g(0.022), don = g(0.022);
      const yer = p => { const a = (p.x - cx) * sx + g(0.016), b = p.y * sy + g(0.014) * (p.y > 0.05 ? 1 : 0.7); return { ...p, x: q.x + cx + a + b * don, y: b + dy, g: p.g === null ? null : p.g + g(4), c: p.c === null ? null : p.c + g(4), t: p.t * (1 + g(0.05)) }; };
      V.forEach((v, k) => {
        let D = v.d.map(yer), z = v.z; const ilk = k === 0, sonu = k === V.length - 1;
        if (z < D.length) { if (sonu && q.sag) D = D.slice(0, z); else { const a = D[z - 1], o = q.bit ? 1.12 + g(0.2) : 0.82 + g(0.15); for (let j = z; j < D.length; j++) { D[j].x = a.x + (D[j].x - a.x) * o; D[j].y = a.y + (D[j].y - a.y) * o; } } } if (z > D.length) z = D.length;
        if (ilk && q.sol && acik) { // soldan bağ: kalem kalkmadan devam
          const a = acik.D[acik.D.length - 1], b = D[0]; let giris;
          if (q.h.b === 'd') { const yon = Math.atan2(b.y - a.y, b.x - a.x) / RD; giris = [{ ...b, g: Math.min(89, yon + 14), k: true }]; }
          else if (q.h.b === 'v') giris = []; else if (q.h.b === 'e') giris = [{ ...b, x: b.x + 0.03, y: b.y - 0.05, g: null, c: null, k: false }];
          else giris = [{ x: b.x - 0.02, y: 0.82, g: null, c: null, k: false, t: 1 }, { x: b.x + 0.225, y: b.y - 0.38, g: 86, c: 86, k: false, t: 1 }, { x: b.x + 0.125, y: b.y, g: 182, c: 182, k: false, t: 1 }, { x: b.x - 0.006, y: b.y - 0.46, g: -91, c: -91, k: false, t: 1 }];
          const n0 = acik.D.length; acik.D.push(...giris, ...D.slice(1)); acik.z = n0 + giris.length - 1 + z;
        } else { if (acik) { yolla(acik); acik = null; } acik = { D, z, nokta: v.nokta }; }
        if (!(sonu && q.sag)) { yolla(acik); acik = null; }
      });
      let e = E.map(v => ({ D: v.d.map(yer), z: v.d.length, nokta: v.nokta })); if (q.c === 't' && q.sol) e[0].D[0].x += 0.07;
      if (q.c === 't' && i > 0 && h[i - 1].c === 't' && !h[i].bas && bekle.tt) { const b = bekle.tt; b.D[b.D.length - 1] = e[0].D[e[0].D.length - 1]; e = []; } else bekle.tt = q.c === 't' ? e[0] : null;   // çift t: tek çizgi
      bekle.push(...e); const ttDevam = q.c === 't' && h[i + 1] && h[i + 1].c === 't' && !h[i + 1].bas;
      if (!q.sag && !ttDevam) { bekle.forEach(yolla); bekle = []; }
    });
  });
  // vuruşlar: sık örnek, el dalgası, köşe yumuşaması, eğim ve taban
  const vurus = [], kutu = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }, m = Math.min(1, tit), DS = boy > 0.5 ? 0.028 : 0.016, pay = boy > 0.5 ? 0.0012 : kis(0.0001 / boy, 0.0005, 0.002);   // pay: kırık çizginin eğriden en çok ne kadar ayrılacağı
  const sg = (0.003 + 0.013 * m) / DS, yr = Math.ceil(sg * 2.6), ag = Float64Array.from({ length: yr + 1 }, (_, i) => Math.exp(-i * i / (2 * sg * sg))), agT = ag.reduce((t, w, i) => t + (i ? 2 : 1) * w, 0);
  const yum = (Q, n, C) => { for (let i = 0; i < n; i++) { let t = Q[i] * ag[0]; for (let k = 1; k <= yr; k++) { const a = i - k, b = i + k; t += ag[k] * ((a < 0 ? 2 * Q[0] - Q[Math.min(n - 1, -a)] : Q[a]) + (b >= n ? 2 * Q[n - 1] - Q[Math.max(0, 2 * n - 2 - b)] : Q[b])); } C[i] = t / agT; } };
  const dolu = ad => { while (IS[ad].length < TN) IS[ad] = new Float64Array(TN * 2); return IS[ad]; }; let TN = 0;
  for (const v of ham) {
    const dx = dalga(0.0036, 4.1, 9.3), dy = dalga(0.0036, 4.7, 8.6), pn = dalga(0.024, 2.1, 5.3), { n, X, Y, S } = ornekle(egri(v.D), DS); if (n < 2) continue; TN = n;
    const A = dolu('A'), B = dolu('B'), L = dolu('L'), yon = dolu('yon'), hz = dolu('hz'), T = dolu('T');
    if (!v.nokta) { let s = 0, px = X[0], py = Y[0]; for (let i = 0; i < n; i++) { s += Math.hypot(X[i] - px, Y[i] - py); px = X[i]; py = Y[i]; X[i] += dx(s); Y[i] += dy(s); } }
    yum(X, n, A); yum(Y, n, B); const ty = y / boy - v.si * satirAra, x0 = x / boy + v.X0; for (let i = 0; i < n; i++) { const X1 = A[i], b = B[i] * (1 + v.boyu(X1)); A[i] = (x0 + X1 + b * (egim + v.yat(X1))) * boy; B[i] = (ty + b + v.taban(X1) + (X1 - v.orta) * v.tirman) * boy; }
    if (dugumVer) for (const p of v.D) dugum.push([v.X0 + p.x + p.y * egim, p.y - v.si * satirAra, p.k]);
    // hız: 2/3 güç yasası (eğrilikte yavaşlar), uçlarda sınırlı ivme. Uzunluklar boy = 1 ölçeğinde.
    L[0] = 0; for (let i = 1; i < n; i++) L[i] = L[i - 1] + Math.hypot(A[i] - A[i - 1], B[i] - B[i - 1]) / boy; const LL = L[n - 1];
    for (let i = 0; i < n; i++) { const a = i ? i - 1 : 0, b = i < n - 1 ? i + 1 : i; yon[i] = Math.atan2(B[b] - B[a], A[b] - A[a]); }
    const us = -0.38 * m, ks = m + (1 - m) * 0.9, iv = 2.6 + 20 * (1 - m); for (let i = 0; i < n; i++) { const j = kis(i, 1, Math.max(1, n - 2)), e = Math.abs(nrm(yon[Math.min(n - 1, j + 1)] - yon[j - 1])) / Math.max(1e-6, L[Math.min(n - 1, j + 1)] - L[j - 1]); hz[i] = Math.pow(0.30 + e, us) * ks; }
    hz[0] = Math.min(hz[0], 0.2); hz[n - 1] = Math.min(hz[n - 1], v.z < v.D.length ? 0.9 : 0.2); for (let i = 1; i < n; i++) hz[i] = Math.min(hz[i], Math.sqrt(hz[i - 1] * hz[i - 1] + 2 * iv * (L[i] - L[i - 1]))); for (let i = n - 2; i >= 0; i--) hz[i] = Math.min(hz[i], Math.sqrt(hz[i + 1] * hz[i + 1] + 2 * iv * (L[i + 1] - L[i])));
    const tk = v.nokta ? 1.2 : 1; T[0] = 0; for (let i = 1; i < n; i++) T[i] = T[i - 1] + tk * (L[i] - L[i - 1]) / Math.max(0.08, (hz[i] + hz[i - 1]) / 2);
    // seyreltme: eğriden sapma ya da uzunluk biriktikçe nokta bırak
    let ns = 1, da = 0, l0 = 0; SECILEN[0] = 0; for (let i = 1; i < n - 1; i++) { da += Math.abs(nrm(yon[i] - yon[i - 1])); if (da * (L[i] - l0) / 8 > pay || da > 0.35 || L[i] - l0 > 0.13) { SECILEN[ns++] = i; da = 0; l0 = L[i]; } } SECILEN[ns++] = n - 1;
    // basınç ve kalınlık: vuruş başı dolgun, aşağı çekiş ağır, hızlı yer ince ve kuru, kuyruk kalkarak biter; yassı uç yöne göre kalınlaşır
    const q = { x: new Float32Array(ns), y: new Float32Array(ns), p: new Float32Array(ns), t: new Float32Array(ns), k: new Float32Array(ns) }, kz = v.z - 1, kn = v.D.length - 1, FI = -32 * RD;
    for (let j = 0; j < ns; j++) { const i = SECILEN[j], kuy = kn > kz ? kis((S[i] - kz) / (kn - kz), 0, 1) : 0, asagi = -Math.sin(yon[i]), bas = Math.exp(-L[i] / 0.10), dur = kn > kz ? 0 : Math.exp(-(LL - L[i]) / 0.07), h01 = kis((hz[i] - 0.3) / 1.1, 0, 1), uc = Math.hypot(Math.sin(yon[i] - FI), 0.66 * Math.cos(yon[i] - FI));
      q.x[j] = A[i]; q.y[j] = B[i]; q.t[j] = T[i]; q.p[j] = v.nokta ? 1 : kis(0.87 + m * (0.07 * asagi - 0.15 * (h01 - 0.5) + 0.11 * bas + 0.06 * dur + pn(L[i]) - 0.24 * kuy * kuy), 0.3, 1.05); q.k[j] = v.nokta ? 1.18 : kis(0.10 + uc + m * (0.045 * asagi + 0.14 * bas + 0.10 * dur - 0.07 * (h01 - 0.5) - 0.40 * kuy * kuy), 0.5, 1.7);
      if (A[i] < kutu.x0) kutu.x0 = A[i]; if (A[i] > kutu.x1) kutu.x1 = A[i]; if (B[i] < kutu.y0) kutu.y0 = B[i]; if (B[i] > kutu.y1) kutu.y1 = B[i]; }
    vurus.push(q);
  }
  if (!vurus.length) Object.assign(kutu, { x0: x, x1: x, y0: y, y1: y });
  return bitir(vurus, { sure, hiz, metin, boy, kutu, x, y, tit, dugum });
}

/** Zaman: vuruşlar arasına kalkış yayları koyar, toplamı süreye oturtur, ucun yerini veren uc(t)'yi kurar. */
export function bitir(vurus, { sure, hiz, metin, boy, kutu, x, y, tit, dugum, kisa = 1 }) {
  const kalkis = []; let t = 0; const yonu = (v, i, j) => { const dx = v.x[j] - v.x[i], dy = v.y[j] - v.y[i], l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; };
  vurus.forEach((v, i) => { const n = v.x.length; if (i) { const o = vurus[i - 1], m = o.x.length - 1, d = Math.hypot(v.x[0] - o.x[m], v.y[0] - o.y[m]) / boy, s = (0.42 + 0.42 * Math.pow(d, 0.8) + (d > 0.95 ? 0.35 : 0)) * kisa, e = Math.min(0.9, 0.25 + 0.5 * d) * boy; kalkis.push({ a: t, b: t + s, p: [o.x[m], o.y[m]], q: [v.x[0], v.y[0]], u: yonu(o, Math.max(0, m - 2), m).map(c => c * e), w: yonu(v, 0, Math.min(2, n - 1)).map(c => c * e), h: Math.min(0.36, 0.09 + 0.13 * d) }); t += s; } for (let j = 0; j < n; j++) v.t[j] += t; t = v.t[n - 1]; });
  { const m = Math.min(1, tit), top = Math.max(1e-6, t), IS = 0.055, F = u => u + 0.9 * m * IS * (1 - Math.exp(-u / IS)); for (const v of vurus) for (let i = 0; i < v.t.length; i++) v.t[i] = F(v.t[i] / top) * top; for (const k of kalkis) { k.a = F(k.a / top) * top; k.b = F(k.b / top) * top; } t = F(1) * top; }   // ısınma: el cümleye yavaş girer
  const hedef = sure ?? [...metin.replace(/\s/g, '')].length / hiz, o = hedef / Math.max(1e-6, t); for (const v of vurus) for (let i = 0; i < v.t.length; i++) v.t[i] *= o; for (const k of kalkis) { k.a *= o; k.b *= o; }
  const Z = vurus.map(v => Float32Array.from(v.t)), kesik = Z.map(z => z[0]);   // uc() kendi zaman kopyasını kullanır: dışarıda v.t değiştirilse de tutarlı kalır
  const uc = tt => { // ucun yeri: { x, y, z: yüzeyden yükseklik/boy, temas, hiz (m/sn), yon }
    if (!vurus.length) return { x, y, z: 1, temas: 0, hiz: 0, yon: 0 }; tt = Math.min(Math.max(tt, 0), hedef);
    let a = 0, b = kesik.length - 1; while (a < b) { const m = (a + b + 1) >> 1; kesik[m] <= tt ? a = m : b = m - 1; } const v = vurus[a], z = Z[a], n = z.length;
    if (tt <= z[n - 1] || a === vurus.length - 1) { let l = 1, r = n - 1; while (l < r) { const m = (l + r) >> 1; z[m] < tt ? l = m + 1 : r = m; } const i = l, f = kis((tt - z[i - 1]) / Math.max(1e-6, z[i] - z[i - 1]), 0, 1), dx = v.x[i] - v.x[i - 1], dy = v.y[i] - v.y[i - 1]; return { x: v.x[i - 1] + dx * f, y: v.y[i - 1] + dy * f, z: 0, temas: 1, hiz: Math.hypot(dx, dy) / Math.max(1e-6, z[i] - z[i - 1]), yon: Math.atan2(dy, dx) }; }
    const k = kalkis[a], dt = Math.max(1e-6, k.b - k.a), f = kis((tt - k.a) / dt, 0, 1), f2 = f * f, f3 = f2 * f, h0 = 2 * f3 - 3 * f2 + 1, h1 = f3 - 2 * f2 + f, h2 = 3 * f2 - 2 * f3, h3 = f3 - f2, d0 = 6 * f2 - 6 * f, d1 = 3 * f2 - 4 * f + 1, d3 = 3 * f2 - 2 * f, vx = [0, 1].map(e => (d0 * (k.p[e] - k.q[e]) + d1 * k.u[e] + d3 * k.w[e]) / dt);
    return { x: h0 * k.p[0] + h1 * k.u[0] + h2 * k.q[0] + h3 * k.w[0], y: h0 * k.p[1] + h1 * k.u[1] + h2 * k.q[1] + h3 * k.w[1], z: k.h * Math.sin(Math.PI * f), temas: 0, hiz: Math.hypot(vx[0], vx[1]), yon: Math.atan2(vx[1], vx[0]) };
  };
  return { vurus, sure: hedef, en: kutu.x1 - kutu.x0, kutu, uc, boy, metin, dugum };
}

/** Vuruşları (düzlem koordinatında) tek çizimle basan örnekli ağ. Çıktı: r = birikim (basınç), MAX harmanı. */
export class VurusAgi {
  // liste: [{ vurus, T0 (vuruş zamanına eklenir), kalin (m) }] ; vuruşta k varsa kalınlığı onunla çarpılır. ek: sonradan eklenecek parçalar için boş yer
  constructor(liste, { ek = 0 } = {}) {
    let n = ek; for (const l of liste) for (const v of l.vurus) n += v.x.length - 1; this.kap = n;
    const a = this.a = new Float32Array(n * 4), z = this.z = new Float32Array(n * 4), k = this.k = new Float32Array(n), e = this.e = new Float32Array(n * 4); for (let i = 0; i < n; i++) e[i * 4] = e[i * 4 + 1] = 1; let i = 0, vi = 0;
    for (const l of liste) for (const v of l.vurus) { let s = 0; vi++; for (let j = 1; j < v.x.length; j++, i++) { const L = Math.hypot(v.x[j] - v.x[j - 1], v.y[j] - v.y[j - 1]); a.set([v.x[j - 1], v.y[j - 1], v.x[j], v.y[j]], i * 4); z.set([v.t[j - 1] + (l.T0 || 0), v.t[j] + (l.T0 || 0), v.p[j - 1], v.p[j]], i * 4); k[i] = l.kalin || 0.009; e.set([v.k ? v.k[j - 1] : 1, v.k ? v.k[j] : 1, s, (vi * 7.31) % 97], i * 4); s += L; } }
    this.n = i; const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    this.gA = new THREE.InstancedBufferAttribute(a, 4); this.gZ = new THREE.InstancedBufferAttribute(z, 4); this.gK = new THREE.InstancedBufferAttribute(k, 1); this.gE = new THREE.InstancedBufferAttribute(e, 4); g.setAttribute('ab', this.gA); g.setAttribute('zp', this.gZ); g.setAttribute('kal', this.gK); g.setAttribute('ek', this.gE); g.instanceCount = i;
    this.u = { uT: { value: 0 }, pen: { value: new THREE.Vector4(-1, -1, 1, 1) } };  // pen: düzlemde görünen dikdörtgen x0,y0,x1,y1
    this.m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.u, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: `in vec4 ab, zp, ek; in float kal; uniform vec4 pen; out vec2 q, m; flat out vec4 vz, ve; flat out vec4 vl; void main(){ vec2 d = ab.zw-ab.xy; float L = max(length(d),1e-6); d /= L; vec2 n = vec2(-d.y,d.x); float r = kal*0.72*max(ek.x,ek.y); vec2 p = mix(ab.xy,ab.zw,position.x*0.5+0.5) + d*position.x*r + n*position.y*r; q = vec2(position.x*(L*0.5+r)+L*0.5, position.y*r); m = p; vz = zp; ve = ek; vl = vec4(L,kal,n); gl_Position = vec4((p-pen.xy)/(pen.zw-pen.xy)*2.0-1.0, 0.0, 1.0); }`,
      // Tebeşir izi: yüzeyin dişine tutunan benek + vuruş boyunca sürtünme çizgileri; yatık uç bir yanda çok basar, kenar kırıktır, vuruş başında yığılır.
      // Desen yüzey ve (vuruş boyu, enine) koordinatındadır: komşu parçalar aynı deseni görür, ek yeri belli olmaz.
      fragmentShader: `precision highp float; precision highp int; in vec2 q, m; flat in vec4 vz, ve; flat in vec4 vl; uniform float uT; out vec4 o; ${G.gurultu}
        void main(){ float s = clamp(q.x/vl.x,0.0,1.0); if(mix(vz.x,vz.y,s) > uT) discard; float kal = vl.y, w = kal*0.5*mix(ve.x,ve.y,s), al = (ve.z+q.x)/kal, en = q.y/kal, t = ve.w, yan = en > 0.0 ? 3.5 : 9.5;
          float kenar = (dg2(vec2(al*1.6+t, yan))-0.5)*0.30 + (dg2(vec2(al*4.6-t, yan+10.0))-0.5)*0.22, d = length(vec2(q.x - s*vl.x, q.y))/w; if(d + kenar > 1.16) discard;
          float iz = dg2(vec2(al*0.40+t*3.0, en*5.5+t))*0.55 + dg2(vec2(al*1.10-t, en*12.0-t))*0.45, dis = dg2(m*210.0)*0.45 + dg2(m*470.0+17.0)*0.55, dalga = dg2(vec2(al*0.20, t));
          float govde = 1.0 - smoothstep(0.50, 1.12, d + kenar), basi = exp(-max(al,0.0)/0.55), egik = 1.0 + 0.34*en*dot(vl.zw, vec2(0.85,-0.53));
          float v = mix(vz.z,vz.w,s)*govde*egik*(0.36 + 0.46*iz + 0.46*dis + 0.14*dalga + 0.20*basi) - 0.26*smoothstep(0.62,0.90,dg2(vec2(al*0.8+t, en*8.0+t*2.0)))*(1.0-basi); v = clamp(v, 0.0, 1.0); o = vec4(v, v*0.5, 0.0, 1.0); }` });
    this.ag = new THREE.Mesh(g, this.m); this.ag.frustumCulled = false; this.sahne = new THREE.Scene(); this.sahne.add(this.ag);
  }
  ciz(r, rt, kam, T, pen) { this.u.uT.value = T; if (pen) this.u.pen.value.set(...pen); r.setRenderTarget(rt); r.render(this.sahne, kam); }
}
const BOSKAM = new THREE.Camera();

/** Dünyada bir düzlemin üstünde duran yazı. duzlem: { o, u, v } (Vector3; u sağ, v yukarı, birim).
 *  .o görünen yazı; onun çocuğu .d, bütün renkler çizildikten sonra harfin ve çevresindeki birkaç pikselin yalnız derinliğini yazar: alan derinliği geçişi havadaki yazının parlağını arkadaki uzaklıkla karıştırıp saçmasın. */
export class Levha {
  constructor(liste, duzlem, { pay = 0.04, pm = 1100, parlak = 1, isikli = null, enCok = 4096 } = {}) {
    const k = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }; for (const l of liste) { k.x0 = Math.min(k.x0, l.kutu.x0); k.y0 = Math.min(k.y0, l.kutu.y0); k.x1 = Math.max(k.x1, l.kutu.x1); k.y1 = Math.max(k.y1, l.kutu.y1); }
    pay = Math.max(pay, ...liste.map(l => (l.kalin || 0) * (AR ? 5 : 0.9))); k.x0 -= pay; k.y0 -= pay; k.x1 += pay; k.y1 += pay; const w = k.x1 - k.x0, h = k.y1 - k.y0, o = Math.min(pm, enCok / Math.max(w, h)); this.kutu = k; this.pen = [k.x0, k.y0, k.x1, k.y1]; this.son = NaN; this.t0 = 1e9; this.t1 = -1e9; for (const l of liste) for (const v of l.vurus) { this.t0 = Math.min(this.t0, (l.T0 || 0) + v.t[0]); this.t1 = Math.max(this.t1, (l.T0 || 0) + v.t[v.t.length - 1]); }
    this.rt = new THREE.WebGLRenderTarget(Math.ceil(w * o), Math.ceil(h * o), { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 }); this.ag = new VurusAgi(liste);
    const g = new THREE.BufferGeometry(), P = [], U = []; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const p = duzlem.o.clone().addScaledVector(duzlem.u, k.x0 + a * w).addScaledVector(duzlem.v, k.y0 + b * h); P.push(p.x, p.y, p.z); U.push(k.x0 + a * w, k.y0 + b * h, a, b); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('kd', new THREE.Float32BufferAttribute(U, 4));
    this.u = { t: { value: this.rt.texture }, sol: { value: 0 }, renk: { value: AR ? new THREE.Vector3(1, 1, 1).multiplyScalar(0.55 + 0.45 * Math.min(1, parlak)) : new THREE.Vector3(0.86, 0.85, 0.80).multiplyScalar(parlak) }, dus: { value: 0 }, ...(isikli?.U || {}) };   // sol: 0 görünür, 1 kayboldu
    this.o = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: `in vec4 kd; out vec4 k; out vec3 wp; void main(){ k = kd; vec4 w = modelMatrix*vec4(position,1.0); wp = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `precision highp float; precision highp int; in vec4 k; in vec3 wp; uniform sampler2D t; uniform vec3 renk; uniform float sol; ${isikli?.glsl || ''} out vec4 o; ${G.gurultu} ${G.tebesir}
        ${AR ? `vec4 yumOku(sampler2D t, vec2 u, float l){ vec2 b = vec2(textureSize(t, int(l))), p = u*b - 0.5, f = fract(p), q = floor(p); vec2 w0 = (1.0-f)*(1.0-f)*(1.0-f)/6.0, w1 = (4.0 - 6.0*f*f + 3.0*f*f*f)/6.0, w3 = f*f*f/6.0, w2 = 1.0 - w0 - w1 - w3, g0 = w0 + w1, g1 = w2 + w3, h0 = (q - 0.5 + w1/g0)/b, h1 = (q + 1.5 + w3/g1)/b; return g0.y*(g0.x*textureLod(t, h0, l) + g1.x*textureLod(t, vec2(h1.x,h0.y), l)) + g1.y*(g0.x*textureLod(t, vec2(h0.x,h1.y), l) + g1.x*textureLod(t, h1, l)); } float hale(vec2 u){ return 0.55*mix(yumOku(t,u,3.0).r, yumOku(t,u,4.0).r, 0.6) + 0.60*mix(yumOku(t,u,4.0).r, yumOku(t,u,5.0).r, 0.8) + 0.55*mix(yumOku(t,u,5.0).r, yumOku(t,u,6.0).r, 0.8); }` : ''}
        void main(){ float b = texture(t, k.zw).r, pk = max(length(dFdx(k.xy)), length(dFdy(k.xy))); ${AR ? `{ float g = max(pk*0.7, 1e-6), a = smoothstep(0.16, 0.46, b), h = hale(k.zw), s = 1.0 - smoothstep(sol*1.2 - 0.2, sol*1.2 + 0.001, 1.0 - 0.0*g); s = 1.0 - sol; vec2 kn = min(k.zw, 1.0 - k.zw)*vec2(textureSize(t,0)); float ha = clamp(h*0.42, 0.0, 0.62)*(1.0 - a)*smoothstep(0.0, 34.0, min(kn.x, kn.y)), A = (a + ha)*s; if(A < 0.004) discard; vec3 C = mix(${NAR}*1.25, ${NAR_AC}*1.55, smoothstep(0.55, 1.0, b)); o = vec4((C*a + ${NAR}*0.95*ha)/max(a + ha, 1e-4)*renk, A); return; }` : ''} if(b < 0.012) discard;
          float u = clamp(pk*900.0, 0.0, 1.0), esik = mix(tahtaPuruz(k.xy), 0.5, u), g = mix(0.10, 0.42, u), a = smoothstep(esik-g, esik+g, b*1.15-0.10)*smoothstep(0.0, 0.08, b);   // tebesirOrt ile aynı, piksel boyu dışarıdan
          if(sol > 0.0) a *= smoothstep(sol*1.3-0.3, sol*1.3, 0.001+dg2(k.xy*90.0)*0.5+dg2(k.xy*700.0)*0.5);
          if(a < 0.003) discard;
          float yk = 1.4 - pk*900.0, tn = 0.5; if(yk > 0.0) tn = mix(0.5, dg2(k.xy*2300.0)*0.45 + dg2(k.xy*950.0)*0.55, min(yk, 1.0));
          vec3 c = renk*(0.74 + 0.34*smoothstep(0.25, 0.95, b))*(0.80 + 0.40*tn); ${isikli ? 'c *= gelenIsik(wp);' : ''} o = vec4(c, a); }` })); this.o.frustumCulled = false;
    this.d = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.u, transparent: true, colorWrite: false, depthWrite: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: `in vec4 kd; out vec2 k; void main(){ k = kd.zw; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`, fragmentShader: `precision highp float; in vec2 k; uniform sampler2D t; uniform float sol; out vec4 o; void main(){ if(texture(t, k, 2.6).r < 0.006 + 0.5*sol) discard; o = vec4(0.0); }` })); this.d.frustumCulled = false; this.d.renderOrder = 1000; this.o.add(this.d);
  }
  /** T: yazının yerel zamanı (T0 dahil edilmişse film zamanı) */
  guncelle(r, T) { T = T < this.t0 ? this.t0 - 1 : Math.min(T, this.t1 + 1e-3); if (Math.abs(T - this.son) < 1e-6) return;   // yazılmamış ya da bitmiş yazı yeniden basılmaz
    this.son = T; r.setRenderTarget(this.rt); r.setClearColor(0, 0); r.clear(true, false, false); this.ag.ciz(r, this.rt, BOSKAM, T, this.pen); }
}
