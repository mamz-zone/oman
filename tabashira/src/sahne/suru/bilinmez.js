// Tanımadığımız çizimler. Noktalar dört boyutludur; döndürme ve gölge (izdüşüm) gölgelendiricide yapılır.
// tip 0: S3 üstünde nokta, stereografik gölge (120 hücreli, Lawson'ın Klein şişesi, Hopf lifleri)
// tip 1: R4 içinde yüzey, doğrusal gölge (Calabi-Yau kesiti)      tip 2: üç boyutlu yörünge (garip çeker)
import { KOPUK, rastgele } from './kit.js';
const PI = Math.PI, TAU = 2 * PI, { sin, cos, abs, sqrt, floor, exp, pow, atan2, hypot, log, sinh, cosh } = Math;
class Yigin { constructor() { this.a = []; this.b = []; this.cizgi = 0; }
  // p: [[x,y,z,w]...]; t: u->zaman; kal, k: sayı ya da u->
  ekle(p, { t0 = 0, t1 = 1, kal = 1, k = 1, kf = null, ofs = 0 } = {}) { const n = p.length; this.a.push(...p[0]); this.b.push(KOPUK, 0, 0, 0); let s = 0; for (let i = 0; i < n; i++) { const u = i / (n - 1); if (i) s += hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2], p[i][3] - p[i - 1][3]); this.a.push(...p[i]); this.b.push(t0 + (t1 - t0) * u, kal, k * (kf ? kf(p[i], u) : 1), ofs + s); } this.cizgi++; }
  bitir(ek) { this.a.push(0, 0, 0, 0); this.b.push(KOPUK, 0, 0, 0); return { A: new Float32Array(this.a), B: new Float32Array(this.b), n: this.a.length / 4, sayi: this.cizgi, ...ek }; } }
const bir4 = a => { const l = hypot(...a); return a.map(x => x / l); }, nok4 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];

/** 600 hücrelinin 120 köşesi (ikili ikosahedral grup) */
function kose600() { const o = [], f = (1 + sqrt(5)) / 2; for (let i = 0; i < 4; i++) for (const s of [1, -1]) { const v = [0, 0, 0, 0]; v[i] = s; o.push(v); } for (let i = 0; i < 16; i++) o.push([0, 1, 2, 3].map(k => (i >> k) & 1 ? .5 : -.5));
  const cift = [[0, 1, 2, 3], [0, 2, 3, 1], [0, 3, 1, 2], [1, 0, 3, 2], [1, 2, 0, 3], [1, 3, 2, 0], [2, 0, 1, 3], [2, 1, 3, 0], [2, 3, 0, 1], [3, 0, 2, 1], [3, 1, 0, 2], [3, 2, 1, 0]]; for (const p of cift) for (let s = 0; s < 8; s++) { const b = [f / 2 * (s & 1 ? 1 : -1), .5 * (s & 2 ? 1 : -1), .5 / f * (s & 4 ? 1 : -1), 0], v = [0, 0, 0, 0]; p.forEach((q, i) => { v[q] = b[i]; }); o.push(v); } return o; }
/** 120 hücreli: 600 köşe, 1200 kenar. Kenarlar S3 üstünde büyük çember yayı olarak bölünür. */
export function hucre120({ bol = 14 } = {}) {
  const V = kose600(), n = V.length, kom = V.map((a, i) => V.map((b, j) => j).filter(j => j !== i && nok4(a, V[j]) > .80)), H = []; const ad = new Map();
  for (let i = 0; i < n; i++) for (const j of kom[i]) if (j > i) for (const k of kom[i]) if (k > j && kom[j].includes(k)) for (const l of kom[i]) if (l > k && kom[j].includes(l) && kom[k].includes(l)) { const m = H.length; H.push(bir4([0, 1, 2, 3].map(q => V[i][q] + V[j][q] + V[k][q] + V[l][q]))); for (const u of [[i, j, k], [i, j, l], [i, k, l], [j, k, l]]) { const s = u.join(); ad.has(s) ? ad.get(s).push(m) : ad.set(s, [m]); } }
  const Y = new Yigin(), R = rastgele(5); let c = 0; for (const e of ad.values()) if (e.length === 2) { let [a, b] = e.map(i => H[i]); if (R() < .5) [a, b] = [b, a]; const w = Math.acos(nok4(a, b)), p = []; for (let i = 0; i <= bol; i++) { const t = i / bol, s0 = sin((1 - t) * w) / sin(w), s1 = sin(t * w) / sin(w); p.push([0, 1, 2, 3].map(q => a[q] * s0 + b[q] * s1)); } const d = .5 + .5 * a[3]; Y.ekle(p, { t0: .75 * d + .1 * R(), t1: .75 * d + .2 + .05 * R(), kal: 1, k: 1, ofs: R() * 900 }); c++; }
  return Y.bitir({ ad: 'hucre120', tip: 0, kose: H.length, kenar: c });
}
/** Lawson'ın Klein şişesi (S3 içinde minimal, kendi içinden geçer): u ve v çizgileri */
export function klein({ nu = 72, nv = 30, bol = 120, m = 2 } = {}) {
  const Y = new Yigin(), R = rastgele(9), f = (u, v) => [cos(u) * cos(v), sin(u) * cos(v), cos(m * u) * sin(v), sin(m * u) * sin(v)];
  for (let i = 0; i < nu; i++) { const u = i / nu * TAU, p = []; for (let j = 0; j <= bol / 2; j++) p.push(f(u, -PI / 2 + j / (bol / 2) * PI)); const t = .55 * i / nu; Y.ekle(p, { t0: t, t1: t + .35, kal: i % 6 ? .8 : 1.5, k: i % 6 ? .75 : 1.1, ofs: R() * 900 }); }
  for (let i = 0; i < nv; i++) { const v = -PI / 2 + (i + .5) / nv * PI, p = []; for (let j = 0; j <= bol; j++) p.push(f(j / bol * TAU, v)); const t = .1 + .5 * abs(i / nv - .5); Y.ekle(p, { t0: t, t1: t + .5, kal: .8, k: .7, ofs: R() * 900 }); }
  return Y.bitir({ ad: 'klein', tip: 0 });
}
/** Hopf lifleri: her lif bir çember, hepsi birbirine geçer. halkalar: [kutup açısı (derece), lif sayısı, k] */
export function hopf({ halkalar = [[38, 30, .8], [62, 54, .9], [90, 90, 1], [118, 72, .9], [142, 36, .8]], bol = 150 } = {}) {
  const Y = new Yigin(), R = rastgele(17); for (const [d, n, k] of halkalar) { const e = d * PI / 360; for (let i = 0; i < n; i++) { const a = i / n * TAU + d, p = [], f0 = R() * TAU; for (let j = 0; j <= bol; j++) { const t = f0 + j / bol * TAU; p.push([cos(e) * cos(t + a), cos(e) * sin(t + a), sin(e) * cos(t), sin(e) * sin(t)]); } const t0 = .5 * abs(d - 90) / 55 + .25 * ((i * 7) % n) / n; Y.ekle(p, { t0, t1: t0 + .4, kal: i % 9 ? 1 : 1.7, k: k * (i % 9 ? .8 : 1.25), ofs: R() * 900 }); } } return Y.bitir({ ad: 'hopf', tip: 0 });
}
/** z1^n + z2^n = 1 (Calabi-Yau kesiti): n*n yama, her birinde u ve v çizgileri. R4: (Re z1, Re z2, Im z1, Im z2) */
export function calabi({ n = 5, m = 13, bol = 22, Ym = 1.0 } = {}) {
  const Y = new Yigin(), R = rastgele(21), cp = (a, b, e) => { const r = pow(hypot(a, b), e), t = atan2(b, a) * e; return [r * cos(t), r * sin(t)]; }, f = (k1, k2, x, y) => { const c = [cos(x) * cosh(y), -sin(x) * sinh(y)], s = [sin(x) * cosh(y), cos(x) * sinh(y)], a = cp(c[0], c[1], 2 / n), b = cp(s[0], s[1], 2 / n), p = TAU * k1 / n, q = TAU * k2 / n; const z1 = [a[0] * cos(p) - a[1] * sin(p), a[0] * sin(p) + a[1] * cos(p)], z2 = [b[0] * cos(q) - b[1] * sin(q), b[0] * sin(q) + b[1] * cos(q)]; return [z1[0], z2[0], z1[1], z2[1]]; };
  for (let k1 = 0; k1 < n; k1++) for (let k2 = 0; k2 < n; k2++) { const t = .55 * ((k1 * n + k2 * 3) % (n * n)) / (n * n); for (let i = 0; i < m; i++) { const u = i / (m - 1), kn = i === 0 || i === m - 1, p = [], q = []; for (let j = 0; j <= bol; j++) { const v = j / bol; p.push(f(k1, k2, u * PI / 2, (v * 2 - 1) * Ym)); q.push(f(k1, k2, v * PI / 2, (u * 2 - 1) * Ym)); } Y.ekle(p, { t0: t + .1 * u, t1: t + .3 + .1 * u, kal: kn ? 1.4 : .8, k: kn ? 1.1 : .62, ofs: R() * 900 }); Y.ekle(q, { t0: t + .1 * u, t1: t + .3 + .1 * u, kal: kn ? 1.6 : .8, k: kn ? 1.2 : .62, ofs: R() * 900 }); } }
  return Y.bitir({ ad: 'calabi', tip: 1 });
}
const CEKER = {
  aizawa: { f: ([x, y, z]) => [(z - .7) * x - 3.5 * y, 3.5 * x + (z - .7) * y, .6 + .95 * z - z * z * z / 3 - (x * x + y * y) * (1 + .25 * z) + .1 * z * x * x * x], h: .012, b: [.1, 0, 0], m: [0, 0, .65], o: 1 / 1.75 },
  halvorsen: { f: ([x, y, z]) => [-1.89 * x - 4 * y - 4 * z - y * y, -1.89 * y - 4 * z - 4 * x - z * z, -1.89 * z - 4 * x - 4 * y - x * x], h: .0045, b: [-1.48, -1.51, 2.04], m: [-2.5, -2.5, -2.5], o: 1 / 10 },
  dequan: { f: ([x, y, z]) => [40 * (y - x) + .16 * x * z, 55 * x + 20 * y - x * z, 1.833 * z + x * y - .65 * x * x], h: .00035, b: [.349, 0, -.16], m: [0, 0, 100], o: 1 / 140 },
  thomas: { f: ([x, y, z]) => [sin(y) - .208186 * x, sin(z) - .208186 * y, sin(x) - .208186 * z], h: .06, b: [1.1, 1.1, -.01], m: [0, 0, 0], o: 1 / 4.4 },
};
export function ceker({ ad = 'dequan', yol = 48, adim = 900, alt = 2, kal = 1 } = {}) {
  const { f, h, b, m, o } = CEKER[ad], Y = new Yigin(), R = rastgele(33); let p = b.slice(); const ek = (p, k, s) => [p[0] + k[0] * s, p[1] + k[1] * s, p[2] + k[2] * s], ileri = p => { const a = f(p), q = f(ek(p, a, h / 2)), c = f(ek(p, q, h / 2)), d = f(ek(p, c, h)); return [0, 1, 2].map(i => p[i] + h / 6 * (a[i] + 2 * q[i] + 2 * c[i] + d[i])); };
  for (let i = 0; i < 4000; i++) p = ileri(p);
  for (let j = 0; j < yol; j++) { const q = []; for (let i = 0; i < adim; i++) { q.push([(p[0] - m[0]) * o, (p[1] - m[1]) * o, (p[2] - m[2]) * o, 0]); for (let a = 0; a < alt; a++) p = ileri(p); } const t = .3 * R(); Y.ekle(q, { t0: t, t1: t + .7, kal: kal * (j % 7 ? .85 : 1.5), k: j % 7 ? .75 : 1.15, ofs: R() * 900 }); }
  return Y.bitir({ ad, tip: 2 });
}
// ---- 4B döndürme ve gölge: GLSL ile aynı formül (denetim ve JS tarafı için) ----
/** D: [xw, yw, zw, xy] açıları */
export const don4 = (p, D) => { let [x, y, z, w] = p; const c = (a, b, t) => [a * cos(t) - b * sin(t), a * sin(t) + b * cos(t)]; [x, w] = c(x, w, D[0]); [y, w] = c(y, w, D[1]); [z, w] = c(z, w, D[2]); [x, y] = c(x, y, D[3]); return [x, y, z, w]; };
export const golge = (p, tip) => tip === 0 ? [0, 1, 2].map(i => p[i] / (1.02 - p[3])) : tip === 1 ? [p[0] + .28 * p[3], p[1] - .28 * p[2], p[2] * .75 + p[3] * .66] : [p[0], p[1], p[2]];
