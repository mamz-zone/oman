// Tebeşirin bütün film boyunca yolu: ucun yeri, ekseni, boyu, yüzeye değip değmediği. (T, ta)'nın saf fonksiyonu.
import * as THREE from 'three';
import { Z, ADIM, kis, oran, yum, yum5, kar } from './plan.js';
import { yolda, YOL, OLUK } from './dunya.js';
import { YAZILAR, YAZI, CIZGI, cizgiS, DUZLEM } from './yazilar.js';
import { titre, ekranDuzlemi, DURAK } from './kamera.js';
import { cizenTebesir, D2, mutlak } from '../sahne/suru/cizim.js';
import { suruTebesiri } from '../sahne/suru/yol.js';
import { dilde, ayna, AR } from './dil.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), _y = {};
const duz = (d, x, y, z = 0) => d.o.clone().addScaledVector(d.u, x).addScaledVector(d.v, y).addScaledVector(d.n, z);
const tut = d => d.u.clone().multiplyScalar(0.58).addScaledVector(d.v, -0.36).addScaledVector(d.n, 0.74).normalize();   // elde tutuluş ekseni
// işler: { T0, T1, f(T) -> { p, n, a, temas, hiz } }
const IS = [];
for (const y of YAZILAR) if (y.id !== 'belde') IS.push({ ad: y.id, T0: y.T, T1: y.T1, f: T => { const o = y.dizi.uc(T - y.T); return { p: duz(y.d, o.x, o.y, o.z * y.dizi.boy + 0.0004 + (y.id !== 'evvel' || ayna(o.x) < 2.1 ? 0 : ayna(o.x) < 2.16 ? 0.023 : -0.036)), n: y.d.n, a: tut(y.d), temas: o.temas, hiz: o.hiz }; } });
const cizgi = (ad) => { const [a, b] = CIZGI[ad]; IS.push({ ad: 'cizgi-' + ad, T0: a, T1: b, f: T => { const s = cizgiS(T), o = yolda(s, {}), v = (cizgiS(T + 0.01) - cizgiS(T - 0.01)) / 0.02; let u = o.t, su = V(0, 1, 0); if (o.n.y > 0.8) su = V(-1, 0, 0); const hizE = kis(v / 6), a = o.n.clone().multiplyScalar(0.72).addScaledVector(u, -0.35 - 0.5 * hizE).addScaledVector(su, o.n.y > 0.8 ? 0 : -0.28).normalize(); let temas = 1; if (s > 480.5) { const k = ((s - 480) % 40) / 40; temas = k < 0.55 ? 1 : 0; } return { p: o.p, n: o.n, a, temas, hiz: v }; } }); };
['arpa', 'az', 'uz', 'dere', 'karsi'].forEach(cizgi);
// taşkında tebeşir odada deli gibi dolaşır
IS.push({ ad: 'delir', T0: Z('taskin', 5.2), T1: Z('taskin', 11.4), f: T => { const t = T - Z('taskin', 5.2), w = 2.2 + t * 1.5, f = t * w; return { p: V(2.9 * Math.sin(f * 1.3), 1.65 + 1.3 * Math.sin(f * 2.1 + 1), 3.4 + 2.9 * Math.sin(f * 0.9 + 2)), n: V(0, 0, 1), a: V(Math.cos(f * 3), Math.sin(f * 2.3), 0.5).normalize(), temas: 0.6, hiz: 12 }; } });
// duraklarda bekleme yerleri (ucun yeri, düzlem, yükseklik)
const bek = (T, d, x, y, z) => IS.push({ ad: 'bekle', T0: T, T1: T + 0.02, f: () => ({ p: duz(d, x * d.H, y * d.H, z), n: d.n, a: tut(d), temas: 0, hiz: 0 }) });
const B = DUZLEM;
bek(-1, B.tahta, ayna(-0.25), 1.45, 0.05); bek(ADIM.soru.T1 - 0.3, B.tahta, dilde(1.35, 0.90, -1.05), dilde(1.62, 1.62, 1.66), 0.07); bek(ADIM.varmis.T1 - 0.2, B.tahta, dilde(0.44, 0.60, 0.34), dilde(1.47, 1.49, 1.60), 0.018); bek(ADIM.yokmus.T1 - 0.2, B.tahta, dilde(1.15, 1.15, -1.72), dilde(0.99, 0.99, 1.10), 0.08);
bek(ADIM.taskin.T1 - 0.2, B.oda, dilde(1.62, 1.76, -1.64), 1.50, 0.06); bek(ADIM.arpa.T1 - 0.1, B.tahta, dilde(YOL.xb + 0.34, YOL.xb + 0.395, -1.78), dilde(1.47, 1.478, 1.19), 0.03); bek(ADIM.az.T1 - 0.05, B.tahta, dilde(-0.28, -0.10, -1.56), dilde(1.44, 1.48, 1.21), 0.05); bek(ADIM.uz.T1 - 0.2, B.pencereDuvari, -1.70, 1.12, 0.06);
bek(ADIM.dere.T1 - 0.05, B.gokDere, dilde(0.40, 0.68, -0.44), dilde(0.05, 0.075, 0.06), 0.03); bek(ADIM.karsi.T1 - 0.2, B.gokKarsi, dilde(0.55, 0.70, -0.64), dilde(0.22, 0.30, 0.23), 0.03); { const d = ekranDuzlemi('kendi', D2); IS.push({ ad: 'cizim', T0: mutlak(4.42), T1: Z('suru', 1.1), f: T => cizenTebesir(T, d) }); const y = YAZI.tekillik, i = y.dizi.uc(0), son = duz(y.d, i.x, i.y, 0.01), kam = V(...DURAK.suru.p); IS.push({ ad: 'suru', T0: Z('suru', 1.1) + 1e-4, T1: Z('suru', 13.15), f: T => suruTebesiri(T, d, son, kam, tut(y.d)) }); } bek(ADIM.suru.T1 - 0.2, B.gokSuru, ayna(0.62), -0.10, 0.05);
bek(Z('donus', 4.4), B.tahta, 0.95, 1.40, 0.10); bek(ADIM.donus.T1 - 0.2, B.tahta, 0.95, 1.40, 0.10);
{ const T0 = Z('silgi', 5.0), T1 = Z('silgi', 6.6), a = duz(B.tahta, dilde(0.62, 0.62, 0.12), 1.36, 0.05); // son parça oluğa düşer, bir kez sekip yuvarlanır
  IS.push({ ad: 'dusus', T0, T1: 1e9, f: T => { const t = T - T0, g = 9.81, y0 = a.y, yt = OLUK.y + 0.006, t1 = Math.sqrt(2 * (y0 - yt) / g), v1 = g * t1 * 0.32, t2 = 2 * v1 / g, v2 = v1 * 0.35, t3 = 2 * v2 / g; let y; if (t < t1) y = y0 - 0.5 * g * t * t; else if (t < t1 + t2) { const s = t - t1; y = yt + v1 * s - 0.5 * g * s * s; } else if (t < t1 + t2 + t3) { const s = t - t1 - t2; y = yt + v2 * s - 0.5 * g * s * s; } else y = yt; const d = 1 - Math.exp(-Math.max(0, t - t1) * 2.2), dn = Math.min(1, t / t1); return { p: V(a.x + 0.10 * d, y, kar(a.z, 0.095, dn)), n: V(0, 1, 0), a: V(Math.cos(d * 1.1), 0.02 + 0.6 * (1 - Math.min(1, t / (t1 + t2))), Math.sin(d * 1.1) * 0.35).normalize(), temas: 0, hiz: 0, yuvar: d * 9 }; } }); }
IS.sort((a, b) => a.T0 - b.T0); export const ISLER = IS;
const BOY = [[0, 0.080], [Z('taskin', 0), 0.074], [Z('taskin', 11), 0.060], [ADIM.uz.T1, 0.055], [ADIM.dere.T1, 0.044], [ADIM.karsi.T1, 0.038], [ADIM.suru.T1, 0.030], [Z('silgi', 0), 0.018], [Z('silgi', 4.5), 0.012]];
export const boyT = T => { if (AR) return 0.128; let i = 0; while (i < BOY.length - 2 && BOY[i + 1][0] <= T) i++; return kar(BOY[i][1], BOY[i + 1][1], oran(BOY[i][0], BOY[i + 1][0], T)); };
/** Tebeşirin duruşu. el: sunanın fareyle verdiği yer varsa { p, bas } (yalnız elden kurtulana kadar). */
export function kalem(T, ta, el = null) {
  let i = 0; while (i < IS.length - 1 && IS[i + 1].T0 <= T) i++; const A = IS[i]; let o;
  if (T <= A.T1 || i === IS.length - 1) o = A.f(Math.min(Math.max(T, A.T0), A.T1));
  else { // iki iş arası uçuş: kübik, yüzeyden kalkarak
    const B = IS[i + 1], a = A.f(A.T1), b = B.f(B.T0), dt = B.T0 - A.T1, u = (T - A.T1) / dt, e = yum5(0, 1, u), d = a.p.distanceTo(b.p), kalk = Math.min(0.35, 0.03 + d * 0.16) * Math.sin(Math.PI * e);
    const n = a.n.clone().lerp(b.n, e).normalize(); o = { p: a.p.clone().lerp(b.p, e).addScaledVector(n, kalk), n, a: a.a.clone().lerp(b.a, e).normalize(), temas: 0, hiz: d / dt };
  }
  const serbest = T > Z('yokmus', 0.3) && T < Z('silgi', 5), hava = o.temas ? 0 : 1; o.L = boyT(T);
  if (T < Z('silgi', 5)) { const g = hava * (serbest ? 0.010 : 0.005); o.p.x += titre(ta * 1.1, 21) * g; o.p.y += titre(ta * 1.1, 22) * g; o.p.addScaledVector(o.n, Math.abs(titre(ta, 23)) * g * 0.6); o.a.x += titre(ta * 0.9, 24) * 0.10; o.a.y += titre(ta * 0.9, 25) * 0.10; o.a.normalize(); }
  // sunanın eli (canlı): tebeşir fareyi izler, basınca tahtaya değer
  if (el && !el.silgi && el.w > 0) { const d = DUZLEM.tahta, z = el.bas ? 0.0004 : 0.035 + 0.006 * titre(ta, 26); const p = duz(d, el.x, el.y, z), a = tut(d), k = kis((el.hizX || 0) * 0.12, -0.35, 0.35); a.x -= k; a.normalize(); o.p.lerp(p, el.w); o.a.lerp(a, el.w).normalize(); if (el.w > 0.5) { o.temas = el.bas ? 1 : 0; o.hiz = el.hiz || 0; o.n = d.n; if (T > Z('silgi', 5)) o.L = 0.045; } }
  // elden silkinme: yokmus 0..0.9
  { const t = T - Z('yokmus', 0); if (t > 0 && t < 0.95) { const s = Math.sin(t * 46) * Math.exp(-Math.pow((t - 0.35) / 0.24, 2)); o.p.x += s * 0.012; o.p.y += Math.cos(t * 39) * Math.exp(-Math.pow((t - 0.35) / 0.24, 2)) * 0.009; o.a.x += s * 0.35; o.a.normalize(); } }
  return o;
}

// ---- Silgi ----------------------------------------------------------------------------------
export const SILGI = { en: 0.15, boy: 0.055, yuk: 0.042 };                       // m (uzun kenar, kısa kenar, kalınlık)
export const SILGI_YERI = V(0.98, OLUK.y + SILGI.yuk / 2, 0.092);                // olukta durduğu yer (orta noktası)
// 'sil' adımında silginin tahtadaki izi: [t (adım içi sn), x, y] ; keçe yüzü tahtaya basık
// Galaksi nasıl döndüyse silgi de öyle döner: sözün çevresinde içten dışa sarmal, sonra soldaki çetele. Söz tahtada kalır.
const SIL_M = [0.35, 1.56], SIL_SARMAL = [0.75, 4.35], SIL_TUR = 2.75, SIL_AC0 = 1.15;       // merkez, sarmalın süresi (sn), tur, başlangıç açısı
const SIL_YAN = [[4.35, 0, 0], [4.58, -0.34, 1.95], [4.72, -0.62, 1.905], [4.98, -1.38, 1.88], [5.12, -1.47, 1.785], [5.40, -0.60, 1.765], [5.54, -0.50, 1.65], [5.82, -1.42, 1.62], [5.96, -1.48, 1.48], [6.28, -0.28, 1.44], [6.42, -0.25, 1.335], [6.72, -1.40, 1.32], [6.90, -1.52, 1.25]];
const sarmal = t => { const u = kis((t - SIL_SARMAL[0]) / (SIL_SARMAL[1] - SIL_SARMAL[0])), e = u + 0.10 * Math.sin(Math.PI * 2 * u) / (Math.PI * 2) * -1, th = SIL_AC0 - 6.28319 * SIL_TUR * e, r = 0.350 + 0.124 * SIL_TUR * e * 0.98 + 0.006 * Math.sin(th * 1.7); return [SIL_M[0] + r * Math.cos(th), SIL_M[1] + r * Math.sin(th) * 0.985, th]; };
{ const q = sarmal(SIL_SARMAL[1]); SIL_YAN[0][1] = q[0]; SIL_YAN[0][2] = q[1]; }
const SIL = [[SIL_SARMAL[0]], [SIL_YAN[SIL_YAN.length - 1][0]]];
const yolSil = t => { if (t <= SIL_SARMAL[1]) return sarmal(t).slice(0, 2); const Y = SIL_YAN; let i = 0; while (i < Y.length - 2 && Y[i + 1][0] <= t) i++; const a = Y[Math.max(0, i - 1)], b = Y[i], c = Y[i + 1], d = Y[Math.min(Y.length - 1, i + 2)], u = kis((t - b[0]) / (c[0] - b[0])), f = k => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u); return [f(1), f(2)]; };
/** Silginin tutuluş açısı: uzun kenar süpürme yönüne dik (sarmalda yarıçap boyunca), sonda yatay süpürmeye döner */
const aciSil = t => { const s = sarmal(Math.min(t, SIL_SARMAL[1]))[2]; if (t <= SIL_SARMAL[1]) return s; const hedef = Math.round((s - 1.42) / Math.PI) * Math.PI + 1.42; return s + (hedef - s) * yum(SIL_SARMAL[1], SIL_SARMAL[1] + 0.35, t) + 0.12 * Math.sin((t - SIL_SARMAL[1]) * 5) * yum(SIL_SARMAL[1] + 0.2, SIL_SARMAL[1] + 0.6, t); };
export const SIL_T = [Z('sil', SIL[0][0]), Z('sil', SIL[SIL.length - 1][0])];
/** Silmenin izi: [{ T, x, y }] sık örneklenmiş; tahta bunu T'ye kadar siler. */
export const SIL_IZI = (() => { const o = [], a = SIL[0][0], b = SIL[SIL.length - 1][0]; for (let i = 0; i <= 420; i++) { const t = a + (b - a) * i / 420, [x, y] = yolSil(t); o.push({ T: Z('sil', t), x, y }); } return o; })();
/** Silginin duruşu: { p (orta), q (dönme), temas }. Keçe yüzü yerel -z, uzun kenar yerel x. */
export function silgi(T, ta, el = null) {
  const yer = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + 0.05, 0, 0.12)), tahtada = (a) => new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, a)); let o = { p: SILGI_YERI.clone(), q: yer, temas: 0 };
  if (el && el.silgi && el.w > 0) { const e = el.w, q = V(el.x, el.y, 0.04 + SILGI.yuk / 2 + (el.bas ? 0 : 0.03)); o = { p: SILGI_YERI.clone().lerp(q, e), q: yer.clone().slerp(tahtada(el.aci || 0.2), e), temas: el.bas && e > 0.8 ? 1 : 0, hiz: el.hiz || 0 }; return o; }
  const t = T - Z('sil', 0), sur = ADIM.sil.sure; if (t <= 0 || t >= sur - 0.05) return o; const z = 0.04 + SILGI.yuk / 2, t0 = SIL[0][0], t1 = SIL[1][0], tutus = a => { const k = Math.round((0.3 - a) / Math.PI) * Math.PI; return tahtada(a + k); };
  if (t < t0) { const e = yum5(0.05, t0, t), [x, y] = yolSil(t0); o.p.lerp(V(x, y, z), e); o.p.z += 0.13 * Math.sin(Math.PI * e); o.q = yer.clone().slerp(tutus(aciSil(t0)), yum(0.08, t0 - 0.08, t)); }
  else if (t <= t1) { const [x, y] = yolSil(t); o.p.set(x, y, z); o.q = tahtada(aciSil(t)); o.temas = 1; const [x2, y2] = yolSil(Math.min(t1, t + 0.01)); o.hiz = Math.hypot(x2 - x, y2 - y) / 0.01; }
  else { const e = yum5(t1, sur - 0.08, t), [x, y] = yolSil(t1); o.p.copy(V(x, y, z).lerp(SILGI_YERI, e)); o.p.z += 0.12 * Math.sin(Math.PI * e); o.q = tutus(aciSil(t1)).slerp(yer, e); }
  return o;
}
