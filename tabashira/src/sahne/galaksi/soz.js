// Uzaydaki sözler ve çetele. Ölçüler tahta metresi: çetele uzayda da tahtada da aynı vuruşlardır, yalnız durduğu yer değişir.
import { Z, kis, oran } from '../../cekirdek/plan.js';
import { MASAL } from '../../cekirdek/yazilar.js';
import { MERKEZ } from '../../cekirdek/desen.js';
import { diz, rastgele } from '../../yazi/yazi.js';
import { dilde, AR } from '../../cekirdek/dil.js';
import { rakamAr, UZAY_AR } from '../../cekirdek/arapca.js';

/** Metni istenen genişliği aşmayacak x-yüksekliğiyle dizer */
const sigdir = (metin, s, enCok) => { let d = diz(metin, s); if (d.en > enCok) d = diz(metin, { ...s, boy: s.boy * enCok / d.en }); return d; };
const par = (d, T0, kalin) => ({ vurus: d.vurus, kutu: d.kutu, T0, kalin, uc: d.uc, sure: d.sure });

// ---- delik: iki satır, kara deliğin solunda. Birim: kare yüksekliği = YUK metre, köken karenin ortası.
export const YUK = 0.96;
const px = (x, y) => [(x - 960) / 1080 * YUK, (540 - y) / 1080 * YUK], B = n => n / 1080 * YUK;
export const OTESI = (() => { const [x, y1] = px(112, 226), [, y2] = px(112, 378); const T1 = Z('delik', 8.9), T2 = Z('delik', dilde(9.95, 10.3));
  const sag = x + B(560), xs = AR ? sag : x, a = sigdir(dilde('Ötesini', "We can't see", UZAY_AR.otesi[0]), { x: xs, y: y1, boy: B(dilde(72, 76, 82)), sure: dilde(0.95, 1.25), tohum: 301 }, B(dilde(640, 800))), c = diz(dilde('göremiyoruz.', 'past it.', UZAY_AR.otesi[1]), { x: xs, y: y2, boy: a.boy, sure: dilde(1.45, 0.95), tohum: 302 }); return [par(a, T1, B(9.6)), par(c, T2, B(9.6))]; })();
export const OTESI_SON = [Z('masal', 0), Z('masal', 0.75)];

// ---- masal: çetele. Tahtadaki yeri x0..x1; satırlar yukarıdan aşağı.
const X0 = -1.445, X1 = dilde(-0.385, -0.385, -0.585), SUT = 0.226, ARA = 0.238, Y0 = 1.795, BOYU = 0.074, K = MASAL.kume, TOP = K.reduce((s, k) => s + k.n, 0);
const enBuyuk = Math.max(...K.map(k => k.n)), GRUP = (X1 - X0 - SUT) / (enBuyuk / 5 + 0.05), CIZ = GRUP * 0.172;
export const SATIR = K.map((_, i) => Y0 - i * ARA);
const BAS = Z('masal', 1.95), SURE = 5.15, US = 2.25, BOSLUK = 0.30;                   // çetelenin başlangıcı, süresi, hızlanması, kümeler arası es
/** 189 çizginin her biri: { kume, i, T0, T1, x, y (orta), egik } ; ses de bunu kullanabilir */
export const CETELE = (() => { const R = rastgele(909), o = []; let n = 0; K.forEach((k, s) => { for (let i = 0; i < k.n; i++, n++) { const T0 = BAS + SURE * Math.pow(n / TOP, 1 / US) + s * BOSLUK, T2 = BAS + SURE * Math.pow((n + 1) / TOP, 1 / US) + s * BOSLUK, d = kis((T2 - T0) * 0.62, 0.012, 0.13); o.push({ kume: s, i, T0, T1: T0 + d, R: [R(), R(), R(), R(), R(), R()] }); } }); return o; })();
const yansi = x => AR ? X0 + X1 - x : x;   // Arapçada çetele sağdan sola dizilir: rakam sağda, çizgiler sola doğru
const cizgi = c => { // tek çetele vuruşu: dört dik, beşinci çapraz
  const g = Math.floor(c.i / 5), j = c.i % 5, [a, b, d, e, f, h] = c.R.map(x => x - 0.5), x0 = X0 + SUT + g * GRUP + (Math.sin(g * 1.7 + c.kume) * 0.0012), y0 = SATIR[c.kume], n = 9, x = new Float32Array(n), y = new Float32Array(n), p = new Float32Array(n), t = new Float32Array(n); let A, C;
  if (j < 4) { const xx = x0 + j * CIZ + a * 0.0016; A = [xx + 0.0016 + b * 0.0022, y0 + BOYU + d * 0.0075]; C = [xx - 0.0010 + e * 0.0022, y0 + f * 0.0075]; } else { A = [x0 - CIZ * 0.78 + a * 0.003, y0 + BOYU * 0.20 + b * 0.008]; C = [x0 + CIZ * 3.80 + d * 0.003, y0 + BOYU * 0.82 + e * 0.008]; }
  A[0] = yansi(A[0]); C[0] = yansi(C[0]); for (let i = 0; i < n; i++) { const u = i / (n - 1), k = Math.sin(Math.PI * u) * h * 0.0026; x[i] = A[0] + (C[0] - A[0]) * u + (j < 4 ? k : 0); y[i] = A[1] + (C[1] - A[1]) * u + (j < 4 ? 0 : k * 1.6); p[i] = 0.98 - 0.16 * u + 0.10 * Math.sin(u * 7 + a * 9) - (u > 0.9 ? 0.12 : 0); t[i] = c.T0 + (c.T1 - c.T0) * (u * (1.5 - 0.5 * u)); }
  return { x, y, p, t };
};
const kutuBul = v => { const k = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }; for (const s of v) for (let i = 0; i < s.x.length; i++) { k.x0 = Math.min(k.x0, s.x[i]); k.x1 = Math.max(k.x1, s.x[i]); k.y0 = Math.min(k.y0, s.y[i]); k.y1 = Math.max(k.y1, s.y[i]); } return k; };
const V_CIZ = CETELE.map(cizgi), kumeSon = K.map((_, s) => Math.max(...CETELE.filter(c => c.kume === s).map(c => c.T1))), kumeBas = K.map((_, s) => CETELE.find(c => c.kume === s).T0);
const ETIKET = K.map((k, s) => par(sigdir(k.soz, { x: yansi(X0 + SUT - 0.004), y: SATIR[s] + BOYU + 0.036, boy: 0.0385, sure: [0.85, 0.55, 0.50][s] || 0.5, tohum: 321 + s }, 0.62), kumeBas[s] + (s ? -0.16 : 0.05), 0.0052));
const RAKAM = K.map((k, s) => { const d = sigdir(AR ? rakamAr(k.n) : String(k.n), { x: yansi(X0), y: SATIR[s] + 0.002, boy: 0.094, sure: [0.55, 0.42, 0.42][s] || 0.4, tohum: 331 + s }, SUT - 0.045); return par(d, kumeSon[s] - 0.10, 0.0112); });
export const CIZIKLER = { vurus: V_CIZ, kutu: kutuBul(V_CIZ), T0: 0, kalin: 0.0041 };
export const BASLIK = par(sigdir(MASAL.baslik, { satirAra: 2.35, x: yansi(X0), y: SATIR[0] + dilde(0.268, 0.268, 0.322), boy: dilde(0.0610, 0.0760, 0.0720), sure: 1.30, tohum: 311 }, dilde(1.12, 1.12, 0.86)), Z('masal', 0.55), 0.0082);
export const ALT = par(sigdir(MASAL.alt, { x: yansi(X0), y: SATIR[K.length - 1] - 0.118, boy: 0.0345, sure: 0.85, tohum: 341 }, dilde(1.02, 1.02, 0.86)), Z('masal', 8.25), 0.0050);
export const BASLIK_SON = [Z('donus', 0), Z('donus', 0.32)];
export const DONUP = par(sigdir(dilde('Dönüp arkamıza baktık.', 'Then we looked back.', UZAY_AR.donup), { x: yansi(X0), y: SATIR[0] + 0.268, boy: dilde(0.0610, 0.0650, 0.0720), sure: dilde(1.85, 1.75), tohum: 351 }, dilde(1.22, 1.22, 0.86)), Z('donus', 0.32), 0.0082);
export const DONUP_SON = [Z('donus', 3.7), Z('donus', 4.6)];
/** Uzayda duran çetele takımı (başlık ve alt satır ayrı, onlar tahtaya kalmaz) */
export const TAKIM = [CIZIKLER, ...ETIKET, ...RAKAM];
/** Tahtaya kalan vuruşlar: [{ vurus, kalin }] ; x, y tahta düzleminde metre, bütün zamanlar 'donus'tan önce */
export const tahtaCetele = TAKIM.map(({ vurus, kalin, T0 }) => ({ vurus: vurus.map(v => ({ x: v.x, y: v.y, p: v.p, t: Float32Array.from(v.t, t => t + T0) })), kalin }));
/** Takımın kendi düzleminde (tahta metresi) kareye göre yeri: masal durağında sol üst köşe */
export const TAKIM_KOSE = { x: X0, y: (BASLIK.kutu.y1 + ALT.kutu.y0) / 2, X1 };
export { MERKEZ };

// ---- tebeşirin uzaydaki yolu: hangi T'de hangi vuruşta. grup 0: OTESI düzlemi, 1: çetele düzlemi
const IS = [];
for (const s of OTESI) IS.push({ grup: 0, T0: s.T0, T1: s.T0 + s.sure, f: T => { const o = s.uc(T - s.T0); return [o.x, o.y, o.z * 0.05]; } });
{ const s = OTESI[1], o = s.uc(s.sure); IS.push({ grup: 0, T0: s.T0 + s.sure + 0.40, T1: Z('masal', 0.02), f: () => [o.x + dilde(0.040, 0.040, -0.095), o.y + 0.030, 0.030] }); }
const yazi = s => IS.push({ grup: 1, T0: s.T0, T1: s.T0 + s.sure, f: T => { const o = s.uc(T - s.T0); return [o.x, o.y, o.z * 0.05]; } });
yazi(BASLIK); CETELE.forEach((c, i) => { const v = V_CIZ[i]; IS.push({ grup: 1, T0: c.T0, T1: c.T1, f: T => { const u = oran(c.T0, c.T1, T) * 8, k = Math.min(7, Math.floor(u)), a = u - k; return [v.x[k] + (v.x[k + 1] - v.x[k]) * a, v.y[k] + (v.y[k + 1] - v.y[k]) * a, 0]; } }); });
yazi(ALT); { const o = ALT.uc(ALT.sure); IS.push({ grup: 1, T0: ALT.T0 + ALT.sure + 0.45, T1: Z('donus', 0.02), f: () => [o.x + dilde(0.055, 0.055, -0.110), o.y + 0.012, 0.022] }); } yazi(DONUP);
export const SON_YER = [0.95, 1.40, 0.10];                                             // dönüşten sonra dünyadaki tebeşirin beklediği yer
{ // yazıdan sonra galaksinin üstünden dolanıp yerine iner (boş yuvarlağın önünden geçmez)
  const o = DONUP.uc(DONUP.sure), A = Z('donus', 2.35), B1 = Z('donus', 4.5), P = [[o.x, o.y, 0.004], dilde([o.x + 0.42, o.y + 0.10, 0.10], [o.x + 0.42, o.y + 0.10, 0.10], [o.x + 0.25, o.y + 0.30, 0.16]), [1.20, 2.02, 0.16], SON_YER];
  IS.push({ grup: 1, T0: A, T1: B1, f: T => { const u = oran(A, B1, T), e = u * u * u * (u * (6 * u - 15) + 10), v = 1 - e, k = [v * v * v, 3 * v * v * e, 3 * v * e * e, e * e * e]; return [0, 1, 2].map(j => k[0] * P[0][j] + k[1] * P[1][j] + k[2] * P[2][j] + k[3] * P[3][j]); } }); }
IS.push({ grup: 1, T0: Z('donus', 4.5), T1: 1e9, f: () => SON_YER });
/** Tebeşirin ucu: { grup, x, y, z (yüzeyden), gor (0..1) } */
export function ucYeri(T) {
  if (T < IS[0].T0 - 0.5) return null; let i = 0; while (i < IS.length - 1 && IS[i + 1].T0 <= T) i++; const A = IS[i];
  if (T < IS[0].T0) { const a = IS[0].f(IS[0].T0), u = (T - IS[0].T0) / 0.5; return { grup: 0, x: a[0] - 0.10 * u * u, y: a[1] + 0.05 * u * u, z: 0.10 * u * u, gor: 1 + u }; }
  if (T <= A.T1) { const p = A.f(T); return { grup: A.grup, x: p[0], y: p[1], z: p[2], gor: 1 }; }
  const C = IS[i + 1], a = A.f(A.T1);
  if (C.grup !== A.grup) { const c = C.f(C.T0), u = (T - A.T1) / (C.T0 - A.T1), e = u * u * (3 - 2 * u); return { grup: A.grup, x: a[0], y: a[1], z: a[2], gor: 1, grup2: C.grup, x2: c[0], y2: c[1], z2: c[2], u: e, kalk: 0.10 * Math.sin(Math.PI * e) }; }   // bir düzlemden ötekine uçuş
  const c = C.f(C.T0), dt = C.T0 - A.T1, u = (T - A.T1) / dt, e = u * u * (3 - 2 * u), d = Math.hypot(c[0] - a[0], c[1] - a[1]); return { grup: A.grup, x: a[0] + (c[0] - a[0]) * e, y: a[1] + (c[1] - a[1]) * e, z: a[2] + (c[2] - a[2]) * e + Math.min(0.10, 0.006 + d * 0.16) * Math.sin(Math.PI * e), gor: 1 };
}
