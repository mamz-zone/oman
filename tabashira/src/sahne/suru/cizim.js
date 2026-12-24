// Tebeşirin tebeşir çizişi: çizgilerin yolu, zamanı ve üç tebeşirin duruşları. Saf hesap; kalem.js de buradan okur.
// Düzlem: ekranDuzlemi('kendi', D2). Birim metre, x sağ, y yukarı, z kameraya doğru; zaman 'kendi' adımının içindeki saniye (taban 9,5 sn; adım uzarsa 4,1'den sonrası esner).
import { Z, ADIM, kis, yum, yum5, oran, kar } from '../../cekirdek/plan.js';
export const D2 = 0.25, TABAN = 9.5, BAS = 4.1;                        // D2: çizimin kameraya uzaklığı; tebeşir sözden kopup bize yaklaşır, netlik onunla gelir
const { sin, cos, abs, min, max, sqrt, hypot, exp, floor, PI, acos } = Math, TAU = 2 * PI, DER = PI / 180;
const esn = () => (TABAN - BAS) / Math.max(1, ADIM.kendi.sure - BAS);
/** T -> adım içi taban zamanı ; ters: taban zamanı -> T */
export const yerel = T => { const t = T - ADIM.kendi.T0; return t <= BAS ? t : t <= ADIM.kendi.sure ? BAS + (t - BAS) * esn() : TABAN + (t - ADIM.kendi.sure); };
export const mutlak = t => ADIM.kendi.T0 + (t <= BAS ? t : BAS + (t - BAS) / esn());
const ek = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], bir = a => { const l = hypot(...a) || 1; return a.map(x => x / l); }, cap = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nok = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], ara = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
export const slerp = (a, b, t) => { const d = kis(nok(a, b), -1, 1), w = acos(d); if (w < 1e-4) return bir(ara(a, b, t)); const s = sin(w); return bir(a.map((x, i) => (x * sin((1 - t) * w) + b[i] * sin(t * w)) / s)); };
export const E0 = [-0.003, -0.004, 0.222];                              // çizimin perspektif merkezi: canlanma anındaki kameranın yeri

// ---- iki yeni tebeşir: doğdukları yer. e: s=0 ucundan s=1 ucuna eksen; w1 ekranda dik (yukarı), w2 kameraya bakan
const govde = (C, th, be, L, R) => { const e = [cos(th * DER) * cos(be * DER), sin(th * DER) * cos(be * DER), -sin(be * DER)], w1 = [-sin(th * DER), cos(th * DER), 0], w2 = cap(e, w1).map(x => -x); return { C, e, w1, w2: w2[2] < 0 ? w2.map(x => -x) : w2, L, R }; };
export const G2 = govde([-0.014, -0.022, 0], 12, 31, 0.094, 0.0061), G3 = govde([0.071, -0.027, 0], -7, -27, 0.102, 0.0055);
/** gövde yüzeyindeki nokta (s 0..1, f radyan: 0 üst kenar, 90 derece kameraya bakan, 180 alt kenar) */
export const yuzeyde = (G, s, f, r = 1) => ek(ek(ek(G.C, G.e, (s - .5) * G.L), G.w1, G.R * r * cos(f)), G.w2, G.R * r * sin(f));
/** noktanın E0'dan bakınca düzleme düşen izi */
export const duzle = p => { const t = E0[2] / (E0[2] - p[2]); return [E0[0] + (p[0] - E0[0]) * t, E0[1] + (p[1] - E0[1]) * t]; };
const iz = (G, s, f, r) => duzle(yuzeyde(G, s, f, r));
/** görünüş sınırı: üst ve alt kenarın açısı */
const sinir = (G, s) => { const f = a => { const p = yuzeyde(G, s, a), n = ek(G.w1.map(x => x * cos(a)), G.w2, sin(a)); return nok(n, ek(E0, p, -1)); }; const bul = (a, b) => { for (let i = 0; i < 40; i++) { const m = (a + b) / 2; (f(a) < 0) === (f(m) < 0) ? a = m : b = m; } return (a + b) / 2; }; return [bul(-60 * DER, 60 * DER), bul(120 * DER, 240 * DER)]; };
const R = (() => { let a = 90210; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })(), g = s => (R() + R() + R() - 1.5) / 1.5 * s;

// ---- vuruş: [x,y] noktaları, t0-t1 arası; hız uçlarda düşer. bas: basınç
const hizla = (u, k = .35) => { const e = u * u * (3 - 2 * u); return kar(u, e, k); };
const vur = (p, t0, t1, { bas = () => .95, titre = 0, k = .5 } = {}) => { const n = p.length, x = new Float32Array(n), y = new Float32Array(n), b = new Float32Array(n), t = new Float32Array(n), s = [0]; for (let i = 1; i < n; i++) s.push(s[i - 1] + hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const S = s[n - 1], f = [R() * 6, R() * 6, R() * 6, R() * 6]; for (let i = 0; i < n; i++) { const u = s[i] / S, w = s[i] * 210; x[i] = p[i][0] + titre * (sin(w + f[0]) * .6 + sin(w * 2.6 + f[1]) * .4); y[i] = p[i][1] + titre * (sin(w * 1.1 + f[2]) * .6 + sin(w * 2.3 + f[3]) * .4); b[i] = bas(u) + .05 * sin(w * 1.7); let a = 0, c = 1; for (let q = 0; q < 24; q++) { const m = (a + c) / 2; hizla(m, k) < u ? a = m : c = m; } t[i] = t0 + (t1 - t0) * (a + c) / 2; } return { x, y, p: b, t }; };

// ================================================================ ikinci tebeşir (birincinin çizdiği: el işi, kaba, sıcak)
const [u2, a2] = sinir(G2, 0), [u2s, a2s] = sinir(G2, 1);
export const DIS2 = (() => {
  const o = [], N = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  o.push(vur(N(46, u => iz(G2, 0, u2 + 1.05 - (TAU * 1.13) * u, 1 + .035 * sin(u * 5))), 4.42, 4.86, { titre: .00016, bas: u => .72 + .30 * sin(PI * min(1, u * 1.2)) }));                                   // ağzın elipsi, biraz taşarak kapanır
  const ust = N(26, u => iz(G2, kar(-.012, 1, u), kar(u2, u2s, u))), yay = N(16, u => iz(G2, 1, kar(u2s, a2s, u))), alt = N(26, u => iz(G2, kar(1, -.004, u), kar(a2s, a2, u)));
  o.push(vur([...ust, ...yay.slice(1), ...alt.slice(1)], 4.95, 5.56, { titre: .00022, bas: u => .98 - .22 * abs(sin(u * 7)), k: .45 })); return o;
})();
/** Gölge taramaları: gövdeyi saran eğik yaylar ve boyuna uzun vuruşlar. [s, f0, f1, t0, t1, kalınlık(m), basınç, eğiklik(s)] */
export const TARA2 = (() => { const o = []; let t = 5.62; const n = 21; for (let i = 0; i < n; i++) { const d = kar(.044, .024, Math.pow(i / n, .7)), u = i / (n - 1); o.push([kar(.05, .97, u) + g(.012), (5 + 7 * R()) * DER, (84 + 52 * R() + 12 * sin(i * 1.7)) * DER, t, t + d * .62, .00118 + .00035 * R(), .84 + .20 * R(), .050 + .030 * R()]); t += d; } for (let i = 0; i < 13; i++) { const d = .019, u = i / 12; o.push([kar(.98, .06, u) + g(.02), (2 + 4 * R()) * DER, (36 + 26 * R()) * DER, t, t + d * .62, .00115 + .0003 * R(), .86, -.050 - .02 * R()]); t += d; } return o; })();
export const TARA2_SON = TARA2[TARA2.length - 1][4];
const taraNokta = (G, T, u) => { const f = kar(T[1], T[2], u); return iz(G, T[0] + T[7] * (u - .35), f); };

// ================================================================ üçüncü tebeşir (ikincinin çizdiği: tek, kesintisiz, ışıklı çizgi)
const [u3, a3] = sinir(G3, 0), [u3s, a3s] = sinir(G3, 1);
export const SARIM = 24, T3 = { bas: 7.80, dis: 8.13, son: 8.42 };
export const DIS3 = (() => { const N = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n)); const alt = N(30, u => iz(G3, u, kar(a3, a3s, u))), agiz = N(56, u => iz(G3, 1, a3s + TAU * u)), ust = N(30, u => iz(G3, 1 - u, kar(a3s, a3s, 0) * 0 + kar(u3s, u3, u))), kap = N(12, u => iz(G3, 1, kar(a3s, u3s, u))), yay = N(18, u => iz(G3, 0, kar(u3, a3, u))); void agiz; void kap;
  return [vur([...alt, ...N(64, u => iz(G3, 1, a3s + (TAU + (TAU - (a3s - u3s))) * u)).slice(1), ...ust.slice(1), ...yay.slice(1)], T3.bas, T3.dis, { bas: () => .95, k: .8 })]; })();
/** sarmalın t anındaki payı 0..1 (hızlanarak) */
export const sarim = t => pow(oran(T3.dis, T3.son, t), 1.35); function pow(a, b) { return Math.pow(a, b); }

// ================================================================ yollar: ucun yeri, teması, hızı
const vurYeri = (V, t) => { for (let j = 0; j < V.length; j++) { const v = V[j], n = v.t.length; if (t <= v.t[n - 1] + 1e-5 || j === V.length - 1) { let i = 1; while (i < n - 1 && v.t[i] < t) i++; const f = kis((t - v.t[i - 1]) / max(1e-6, v.t[i] - v.t[i - 1])); return [kar(v.x[i - 1], v.x[i], f), kar(v.y[i - 1], v.y[i], f)]; } } };
/** birinci tebeşirin çizerken izlediği yol: [t, x, y, temas] düğümleri (kalem.js için; aradaki hareket doğrusal, temassız arada z yayı) */
export const YOL1 = (() => { const o = []; for (const v of DIS2) { const n = v.t.length; for (let i = 0; i < n; i += (i + 2 < n || i === n - 1) ? 2 : 1) { if (i >= n) break; o.push([v.t[i], v.x[i], v.y[i], 1]); } if (o[o.length - 1][0] < v.t[n - 1] - 1e-5) o.push([v.t[n - 1], v.x[n - 1], v.y[n - 1], 1]); o[o.length - 1][3] = 0; } for (const T of TARA2) for (let i = 0; i <= 3; i++) { const p = taraNokta(G2, T, i / 3); o.push([kar(T[3], T[4], i / 3), p[0], p[1], i < 3 ? 1 : 0]); } return o; })();
const yolda1 = t => { const Y = YOL1; if (t <= Y[0][0]) return { p: [Y[0][1], Y[0][2], 0], temas: 1, hiz: 0 }; if (t >= Y[Y.length - 1][0]) { const s = Y[Y.length - 1]; return { p: [s[1], s[2], 0], temas: 0, hiz: 0 }; } let a = 0, b = Y.length - 1; while (b - a > 1) { const m = (a + b) >> 1; Y[m][0] <= t ? a = m : b = m; } const A = Y[a], B = Y[b], u = (t - A[0]) / max(1e-6, B[0] - A[0]), d = hypot(B[1] - A[1], B[2] - A[2]); return { p: [kar(A[1], B[1], u), kar(A[2], B[2], u), A[3] ? 0 : min(.006, d * .35) * sin(PI * u)], temas: A[3], hiz: d / max(1e-6, B[0] - A[0]) }; };
const yolda3 = t => { if (t <= T3.dis) { const p = vurYeri(DIS3, kis(t, T3.bas, T3.dis)); return [p[0], p[1], 0]; } const s = sarim(t), q = iz(G3, s, 90 * DER); const a = min(1, (1 - s) * 8) * min(1, s * 8); return [q[0] + G3.w1[0] * G3.R * .8 * sin(s * SARIM * TAU) * a, q[1] + G3.w1[1] * G3.R * .8 * sin(s * SARIM * TAU) * a, .0035]; };

// ---- duruşlar: { p uç, a uçtan arkaya eksen, don kendi ekseninde dönme }
const dur = (p, a, don = 0) => ({ p, a: bir(a), don }), gec = (A, B, u, kalk = 0) => ({ p: ek(ara(A.p, B.p, u), [0, 0, 1], kalk * sin(PI * u)), a: slerp(A.a, B.a, u), don: kar(A.don, B.don, u) });
const CIZ1 = [0.34, -0.60, 0.72];                                       // birincinin çizerken tutuluşu: gövdesi aşağı ve kameraya
export const HF = 2 * Math.tan(19 * DER); const ekr = (x, y, z) => [x * HF * (D2 - z), y * HF * (D2 - z), z];   // ekranın yüksekliği cinsinden yer, z derinlikte
export const ZS = -0.13, ARA = 0.285, SOL = -0.36, SON1 = dur(ekr(SOL, -0.290, ZS), [0.10, 0.86, 0.50]), SON2 = dur(ekr(SOL + ARA, -0.300, ZS), [0.13, 0.905, 0.40], 7.4), SON3 = dur(ekr(SOL + 2 * ARA, -0.305, ZS), [-0.05, 0.925, 0.38], 4.0);
/** 1: asıl tebeşir. t: adım içi taban saniye */
export function durus1(t) {
  const b = YOL1[0], s = YOL1[YOL1.length - 1], ilk = dur([b[1], b[2], 0], CIZ1); if (t < 4.42) return { ...ilk, temas: 0, hiz: 0 };
  if (t <= s[0]) { const o = yolda1(t), u = yum(4.95, 5.6, t); return { p: o.p, a: bir([CIZ1[0] - .5 * u, CIZ1[1] + .06 * u, CIZ1[2]]), don: 0, temas: o.temas, hiz: o.hiz }; }
  const A = dur([s[1], s[2], 0], [CIZ1[0] - .5, CIZ1[1] + .06, CIZ1[2]]), B = dur([-0.082, -0.050, -0.010], [-0.42, 0.42, 0.80]), C = dur([-0.098, -0.058, -0.020], [-0.62, 0.52, 0.58]), D = dur([-0.106, -0.066, -0.050], [-0.16, 0.80, 0.58]);
  let o = gec(A, B, yum5(s[0], 6.98, t), .012); o = gec(o, C, yum5(7.16, 7.46, t)); o = gec(o, D, yum5(7.60, 8.20, t)); o = gec(o, SON1, yum5(8.55, 9.40, t), .010); return { ...o, temas: 0, hiz: 0 };
}
/** canlanmanın evreleri (0..1). G: 2 ya da 3 */
export const CAN2 = { kipir: [6.62, 6.92], don: [6.86, 7.52], dol: [7.02, 7.44], sis: [6.98, 7.20], kop: [7.18, 7.46], sert: [7.40, 7.66] };
export const CAN3 = { kipir: [8.40, 8.50], don: [8.40, 8.82], dol: [8.44, 8.72], sis: [8.42, 8.56], kop: [8.56, 8.74], sert: [8.68, 8.86] };
export function durus2(t) {
  const tb = yuzeyde(G2, 1, 0, 0), aB = G2.e.map(x => -x), A = dur(tb, aB), y = yolda3(T3.bas), CIZ2 = [-0.70, 0.20, 0.68];
  const soy = dur(ek(tb, [0.001, 0.001, 0.002]), [aB[0] * .86, aB[1] + .10, .86], .5), hop = dur(ek(tb, [0.004, 0.007, 0.022]), [-0.76, 0.22, 0.61], 1.7), C = dur(y, CIZ2, 2.4);
  if (t <= CAN2.kop[0]) return A; let u = oran(...CAN2.kop, t); u = u * u * (.35 + .65 * u); let o = gec(A, soy, u); const h = yum5(CAN2.kop[1] - .04, 7.62, t); o = gec(o, hop, h); const q = t - CAN2.kop[1]; if (q > 0) { const s = exp(-q * 11) * sin(q * 78); o.a = bir([o.a[0] + .10 * s, o.a[1] - .13 * s, o.a[2]]); o.don += .5 * s; }
  o = gec(o, C, yum5(7.60, T3.bas, t)); if (t > T3.bas) { const tt = min(t, T3.son); o.p = yolda3(tt); const s = sarim(tt); o.a = bir([CIZ2[0] + .10 * s, CIZ2[1] + .14 * s, CIZ2[2]]); o.don = 2.4 + 2.2 * s; }
  if (t > T3.son) { const K = dur(ek(yolda3(T3.son), [-0.034, 0.004, -0.030]), [-0.52, 0.66, 0.58], 5.2); o = gec(o, K, yum5(T3.son, 8.74, t)); o = gec(o, SON2, yum5(8.70, 9.42, t), .014); } return o;
}
export function durus3(t) {
  const tb = yuzeyde(G3, 0, 0, 0), A = dur(tb, G3.e); if (t <= CAN3.kop[0]) return A; let u = oran(...CAN3.kop, t); const soy = dur(ek(tb, [0, .002, .004]), [G3.e[0] * .8, G3.e[1] + .34, .70], .4); let o = gec(A, soy, u * u); o = gec(o, SON3, yum5(8.70, 9.44, t), .012); return o;
}
/** kalem.js için: asıl tebeşirin T'deki yeri, verilen düzlemde ({o,u,v,n}: ekranDuzlemi('kendi', D2)) */
export function cizenTebesir(T, d) { const o = durus1(yerel(T)), y = (v, taban) => [0, 1, 2].map(i => (taban ? d.o.getComponent(i) : 0) + d.u.getComponent(i) * v[0] + d.v.getComponent(i) * v[1] + d.n.getComponent(i) * v[2]); const p = y(o.p, 1), a = y(o.a, 0); return { p: d.o.clone().set(p[0], p[1], p[2]), n: d.n.clone(), a: d.n.clone().set(a[0], a[1], a[2]).normalize(), temas: o.temas, hiz: o.hiz }; }
export { taraNokta };
