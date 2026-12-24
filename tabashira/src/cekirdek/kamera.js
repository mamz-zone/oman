// Dünya kamerası (sınıf, sokak, deniz). Yönetmenin defteri: anahtarlar burada.
import * as THREE from 'three';
import { Z, ADIM, kis, yum, yum5, oran, kar } from './plan.js';
import { yolda, KIYI, DENIZ_Y, YOL, SINIF, PENCERE } from './dunya.js';
import { AR, dilde, ayna } from './dil.js';
// anahtar: { T, p, h (bakılan), o (odak noktası, yoksa h), fov, a (mercek çapı m), e (pozlama EV), el (titreme), dur }
// p, h, o sabit [x,y,z] ya da (T) => [x,y,z] olabilir. Aradaki yol kübik; dur:1 olan anahtarda hız sıfır.
let uc = () => [0, 1.5, 0], cizgiS = () => 0; export const ucBagla = (f, s) => { uc = f; cizgiS = s; };
const _o = {};
const kos = (geri, yan, yuk) => T => { const o = yolda(Math.max(cizgiS(T) - geri, 0), _o); return [o.p.x + o.t.z * yan, o.p.y + yuk, o.p.z - o.t.x * yan]; };
const ileri = (on, yuk) => T => { const o = yolda(cizgiS(T) + on, _o); return [o.p.x, o.p.y + yuk, o.p.z]; };
const evvelX = T => { const s = -1.98 + 5.85 * Math.pow(kis((Math.min(T, Z('taskin', 4.35)) - Z('taskin', 0.5)) / 4.4), 2.2); return s < 0.9 ? s : 0.9 + 0.95 * (1 - Math.exp(-(s - 0.9) / 0.95)); };
const YZ = (x, y, z) => [ayna(x), y, z];   // tahtadaki yazıyı izleyen kareler: Arapçada sağ-sol yer değiştirir   // tahtanın alt satırındaki ucu yumuşak izler
const ucY = T => { let x = 0, y = 0, z = 0, w = 0; for (let i = -6; i <= 6; i++) { const k = Math.exp(-i * i / 14), u = uc(Math.max(T + i * 0.035, 1.5)); x += u[0] * k; y += u[1] * k; z += u[2] * k; w += k; } return [x / w, y / w, z / w]; };
const mak = (dx, dy, dz) => T => { const u = ucY(T); return [u[0] + ayna(dx), u[1] + dy, u[2] + dz]; };
export const DURAK = {   // adım sonu kareleri: yazılar buna göre yerleşir
  bos: { p: [0.95, 1.42, 6.3], h: [0.05, 1.42, 0], fov: 34, a: 0.012, e:0.35 },
  soru: { p: YZ(0.10, 1.50, 4.45), h: [0, 1.52, 0], fov: 34, a: 0.012, e:0.35 },
  varmis: { p: YZ(-0.25, 1.46, 3.9), h: YZ(-0.18, 1.50, 0), fov: 34, a: 0.012, e:0.35 },
  yokmus: { p: YZ(0.02, 1.46, 4.1), h: [0, 1.50, 0], fov: 34, a: 0.012, e:0.35 },
  taskin: { p: [0.10, 1.55, 7.6], h: [0, 1.62, 0], fov: 46, a: 0.010, e: 0.35 },
  arpa: { ...dilde({ p: [-1.52, 1.49, 0.66], h: [-1.56, 1.485, 0] }, { p: [-1.52, 1.49, 0.66], h: [-1.56, 1.485, 0] }, { p: [-1.30, 1.455, 1.18], h: [-1.335, 1.45, 0] }), fov: 32, a: 0.006, e:0.35 },
  az: { ...dilde({ p: [-0.86, 1.46, 1.95], h: [-0.94, 1.475, 0] }, { p: [-0.86, 1.46, 1.95], h: [-0.94, 1.475, 0] }, { p: [-0.98, 1.50, 1.72], h: [-1.06, 1.525, 0] }), fov: 34, a: 0.010, e:0.35 },
  uz: { p: [-1.55, 1.40, 1.72], h: [-4, 1.36, 1.42], fov: 36, a: 0.010, e: 0.45 },
  dere: { p: [KIYI.x + 8.6, KIYI.y + 1.62, KIYI.z + 1.9], h: [KIYI.x - 12, KIYI.y + 3.15, KIYI.z - 0.9], fov: 38, a: 0.008, e: 1.2, od: 2.7 },
  karsi: { p: [KIYI.x - 420, 175, -980], h: [KIYI.x - 520, 30, 0], fov: 40, a: 0.02, e: 1.4, od: 2.7 },
  kendi: { p: [KIYI.x - 470, 150, -860], h: [KIYI.x - 560, 330, 0], fov: 38, a: 0.0016, e: 1.35, od: 0.42 },
  suru: { p: [KIYI.x - 890, 60, -1155], h: [KIYI.x - 640, 342, 300], fov: 50, a: 0.0006, e: 1.2, od: 0.9 },
  donus: { p: [0.35, 1.55, 3.1], h: [0.10, 1.55, 0], fov: 34, a: 0.012, e:0.35 },
  ayet: { p: [-0.55, 1.55, 2.80], h: [-0.66, 1.55, 0], fov: 34, a: 0.012, e: 0.35 },
  silgi: { p: [0.40, 1.54, 2.05], h: [0.35, 1.55, 0], fov: 34, a: 0.012, e:0.35 },
  sil: { p: [0.02, 1.53, 3.55], h: [-0.02, 1.54, 0], fov: 34, a: 0.012, e:0.35 },
  zil: { p: [0.75, 1.42, 6.6], h: [0.05, 1.45, 0], fov: 36, a: 0.012, e:0.35 },
};
const D = (ad, ek = {}) => ({ T: ADIM[ad].T1, ...DURAK[ad], dur: 1, el: 1, ...ek });

// sürü sahnesi: SK(x sağ, y sudan yükseklik, z kameraya doğru) -> dünya; KN(ileri, sağ, yukarı): 'kendi' durağının kamerasına göre yakın çekim yeri
const SK = (x, y, z) => [KIYI.x - 640 - x, DENIZ_Y + y, -z];
const KN = (ileri, sag, yuk) => { const d = ekranDuzlemi('kendi', ileri); return d.o.addScaledVector(d.u, sag).addScaledVector(d.v, yuk).toArray(); };
let K = null;
/** نقطة نظر: على بعد on أماماً، yan يميناً، yuk ارتفاعاً */
const bak = (on, yan, yuk) => T => { const o = yolda(Math.min(479.5, cizgiS(T) + on), _o), l = Math.hypot(o.t.x, o.t.z) || 1; return [o.p.x - o.t.z / l * yan, o.p.y + yuk, o.p.z + o.t.x / l * yan]; };
const geriden = (geri, yan, yuk) => T => { const o = yolda(Math.max(cizgiS(T) - geri, 12.6), _o), l = Math.hypot(o.t.x, o.t.z) || 1; return [o.p.x - o.t.z / l * yan, o.p.y + yuk, o.p.z + o.t.x / l * yan]; };
function kur() {
  const ESKI_YOL = [
    { T: Z('dere', 3.2), p: kos(3.2, 0.5, 1.15), h: ileri(6, 0.3), o: ileri(0, 0), fov: 52, a: 0.008, e: 0.3, el: 1.6 },
    { T: Z('dere', 6.0), p: kos(2.6, 0.45, 0.62), h: ileri(9, 0.4), o: ileri(0, 0), fov: 58, a: 0.008, e: 0.9, el: 2.0 },
    { T: Z('dere', 6.75), p: kos(5.5, 0.4, 2.35), h: ileri(16, 0.1), o: ileri(6, 0), fov: 58, a: 0.006, e: 1.0, el: 1.8 },
    { T: Z('dere', 8.2), p: kos(3.2, 0.5, 0.95), h: ileri(10, 0.9), o: ileri(0, 0), fov: 52, a: 0.01, e: 1.1, el: 1.4 },
    D('dere'),
    { T: Z('karsi', 1.6), p: kos(9, 1.2, 2.6), h: ileri(60, 6), fov: 46, a: 0.01, e: 1.3, el: 1.2 },
    { T: Z('karsi', 4.4), p: [KIYI.x - 240, 60, -420], h: [KIYI.x - 520, -10, 0], fov: 44, a: 0.01, e: 1.4, el: 1 },
    D('karsi'),
  ];
  // الكاميرا تتبع القلم على الطريق العماني وتلتفت لكل معلم (الثواني من بداية الخطوة)
  const E0 = [0, 2.9, 7.0, 9.6, 12.2, 14.6, 20.6, 30], E1 = [0, 2.9, 8.2, 10.6, 12.9, 15.0, 20.6, 30], es = t => { let i = 0; while (E0[i + 1] < t) i++; return E1[i] + (E1[i + 1] - E1[i]) * (t - E0[i]) / (E0[i + 1] - E0[i]); };
  const u = (t, geri, yan, yuk, on, yb, h, fov = 58, e = 0.1) => ({ T: ADIM.dere.T0 + es(t), p: geriden(geri, yan, yuk), h: bak(on, yb, h), o: bak(4, 0, 0.5), fov, a: 0.004, e, el: 1.2 });
  const UMAN_YOL = [
    u(3.0, 6.0, 0, 2.3, 13, 0, 1.4, 56, -0.35), u(3.9, 7.5, -0.6, 2.6, 15, 4.5, 4.2, 60, -0.15), u(4.6, 8.0, -1.6, 2.6, 15, 8.0, 7.6, 62, -0.1), u(5.3, 8.5, 2.2, 2.6, 16, -9.0, 4.8, 62, -0.1), u(5.9, 8.5, 2.4, 2.6, 13, -9.5, 4.8, 62, -0.1), u(6.6, 7.5, 0.4, 2.4, 18, 1.5, 3.6, 60, -0.1), u(7.9, 7.0, -1.4, 2.2, 15, 6.0, 5.0, 62, -0.1), u(9.2, 5.5, 0, 1.9, 13, 0, 2.2, 60, -0.05),
    u(10.6, 4.4, 0.3, 1.55, 11, 0, 1.25, 62, 0.2), u(12.0, 4.4, -0.3, 1.5, 11, 0, 1.2, 61, 0.15), u(13.4, 4.4, -0.2, 1.45, 11, 0.3, 1.3, 60, 0), u(14.7, 5.0, 0, 1.7, 14, 0, 1.4, 60, -0.1),
    u(15.9, 10.0, -1.0, 5.6, 26, 3.5, 2.4, 62, -0.15), u(17.4, 12.0, 1.4, 7.0, 28, -5.0, 3.6, 62, -0.15), u(18.9, 12.0, -0.8, 6.2, 30, 3.0, 3.0, 62, -0.1), u(20.3, 8.0, 0, 3.4, 24, 0, 1.6, 59, 0.1), u(21.5, 5.2, 0.4, 2.0, 16, 0, 1.3, 55, 0.7),
    D('dere', { T: ADIM.dere.T0 + 23.3, el: 0.8 }), D('dere', { el: 0.8 }),
    { T: Z('karsi', 1.6), p: kos(9, 1.2, 2.6), h: ileri(60, 6), fov: 46, a: 0.01, e: 1.3, el: 1.2 }, { T: Z('karsi', 3.6), p: [KIYI.x - 240, 60, -420], h: [KIYI.x - 520, -10, 0], fov: 44, a: 0.01, e: 1.4, el: 1 }, D('karsi', { T: Z('karsi', 5.45), el: 0.35 }), D('karsi', { el: 0.35 }),
  ];
  K = [
    D('bos', { T: Z('soru', 0) }),
    { T: Z('soru', 1.35), p: mak(0.055, 0.012, 0.17), h: mak(0.004, -0.004, 0), o: mak(0, 0, 0), fov: 30, a: 0.006, e: 0.5, el: 0.25 },
    { T: Z('soru', 2.7), p: mak(0.09, 0.0, dilde(0.24, 0.40)), h: mak(0.008, -0.01, 0), o: mak(0, 0, 0), fov: 30, a: 0.006, e: 0.45, el: 0.25 },
    { T: Z('soru', 5.2), p: T => { const u = uc(T); return [u[0] * 0.75 + ayna(0.2), 1.62, 1.25]; }, h: T => { const u = uc(T); return [u[0] - ayna(0.25), 1.78, 0]; }, fov: 32, a: 0.010, e: 0.4, el: 0.6 },
    D('soru'),
    D('varmis'),
    { T: Z('yokmus', 0.75), p: dilde([0.62, 1.42, 1.9], [0.62, 1.42, 1.9], [0.42, 1.50, 1.9]), h: dilde([0.52, 1.42, 0], [0.52, 1.42, 0], [0.30, 1.50, 0]), fov: 30, a: 0.010, e: 0.35, el: 1 },
    { T: Z('yokmus', 2.6), p: dilde([0.70, 1.44, 2.15], [0.70, 1.44, 2.15], [-0.55, 1.50, 2.35]), h: dilde([0.66, 1.43, 0], [0.66, 1.43, 0], [-0.62, 1.50, 0]), fov: 30, a: 0.010, e: 0.35, el: 1 },
    D('yokmus'),
    { T: Z('taskin', 0.9), p: T => YZ(evvelX(T) + 0.05, 1.06, 1.30), h: T => YZ(evvelX(T) - 0.20, 0.96, 0), fov: 32, a: 0.008, e: 0.35, el: 0.7 },
    { T: Z('taskin', 4.35), p: T => YZ(evvelX(T) + 0.06, 1.12, 1.50), h: T => YZ(evvelX(T) + 0.18, 1.00, 0), fov: 34, a: 0.008, e: 0.35, el: 0.7 },
    { T: Z('taskin', 5.35), p: YZ(1.66, 1.18, 2.15), h: YZ(2.40, 1.02, 0), fov: 37, a: 0.008, e: 0.35, el: 0.8 },
    { T: Z('taskin', 6.7), p: YZ(1.05, 1.33, 4.1), h: YZ(1.15, 1.28, 0), fov: 41, a: 0.008, e: 0.35, el: 1 },
    { T: Z('taskin', 8.5), p: YZ(0.55, 1.36, 7.0), h: YZ(0.35, 1.45, 0), fov: 47, a: 0.008, e: 0.3, el: 1 },
    { T: Z('taskin', 10.9), p: YZ(0.36, 1.30, 8.85), h: YZ(0.04, 1.52, 0), o: [0, 1.4, 3.6], fov: 52, a: 0.008, e: 0.35, el: 1 },
    { T: Z('taskin', 12.0), p: YZ(0.32, 1.33, 8.70), h: YZ(0.03, 1.53, 0), o: [0, 1.5, 4.0], fov: 51, a: 0.010, e: 0.35, el: 0.6 },
    D('taskin', { p: [0.06, 1.52, 7.45], o: [0, 1.52, 4.2], a: 0.022 }),
    { T: Z('arpa', 3.0), p: [-0.10, 1.52, 5.6], h: [-0.35, 1.45, 0], fov: 38, a: 0.012, e: 0.35, el: 1 },
    { T: Z('arpa', 5.6), p: [-1.66, 1.485, 0.40], h: [-1.735, 1.492, 0], fov: 30, a: 0.006, e: 0.4, el: 0.4 },
    ...dilde([], [{ T: Z('arpa', 7.35), p: [-1.56, 1.489, 0.60], h: [-1.60, 1.487, 0], fov: 31.7, a: 0.006, e: 0.36, el: 0.45 }]),   // İngilizce satır uzun: kadraj ucun önünde açılır
    D('arpa', { el: 0.5 }),
    D('az', { el: 0.8 }),
    { T: Z('uz', 2.2), p: [0.9, 1.42, 1.7], h: [1.1, 1.36, 0], fov: 38, a: 0.010, e: 0.4, el: 1 },
    { T: Z('uz', 4.2), p: [-0.8, 1.40, 1.75], h: [-2.3, 1.24, 0], fov: 38, a: 0.010, e: 0.45, el: 1 },
    D('uz'),
    { T: Z('dere', 1.0), p: [-2.75, 1.36, 1.85], h: [-4.6, 0.95, 1.95], fov: 40, a: 0.008, e: -0.4, el: 1 },
    { T: Z('dere', 1.9), p: T => { const o = yolda(cizgiS(T), _o).p; return [-4.05 + Math.min(0, (o.x + 4.4) * 0.6), 1.9 + Math.min(0, (o.y - 0.95) * 0.15), 1.95]; }, h: T => { const o = yolda(cizgiS(T) + 4, _o).p; return [o.x - 5, o.y - 1.0, o.z]; }, fov: 46, a: 0.006, e: -0.7, el: 1.2 },
    ...dilde(ESKI_YOL, ESKI_YOL, UMAN_YOL),
    { T: Z('kendi', 1.25), ...DURAK.kendi, od: 2.7, a: 0.004, el: 0.6 },
    { T: Z('kendi', 4.05), ...DURAK.kendi, p: KN(0.008, 0, 0), od: 2.69, a: 0.004, el: 0.4 },
    { T: Z('kendi', 4.75), ...DURAK.kendi, p: KN(0.018, -0.002, -0.002), od: 0.236, a: 0.0017, el: 0.22 },
    { T: Z('kendi', 7.0), ...DURAK.kendi, p: KN(0.028, -0.003, -0.004), od: 0.222, a: 0.0017, el: 0.16 },
    { T: Z('kendi', 7.9), ...DURAK.kendi, p: KN(0.024, 0.004, -0.004), od: 0.228, a: 0.0017, el: 0.18 },
    { T: Z('kendi', 8.6), ...DURAK.kendi, p: KN(0.012, 0.003, -0.002), od: 0.27, a: 0.0016, el: 0.25 },
    D('kendi', { el: 0.35 }),
    { T: Z('suru', 0.75), ...DURAK.kendi, p: KN(-0.05, 0.004, 0.006), od: 0.50, a: 0.0012, el: 0.35 },
    { T: Z('suru', 1.15), ...DURAK.kendi, p: KN(-0.10, 0.008, 0.012), od: 1.2, a: 0.0012, el: 0.4 },
    { T: Z('suru', 1.45), ...DURAK.kendi, p: KN(-0.42, 0.04, 0.02), od: 12, a: 0.0012, el: 0.6 },
    { T: Z('suru', 2.20), p: SK(-160, 126, 905), h: SK(-187, 134, 380), od: 520, fov: 44, a: 0.002, e: 1.3, el: 1 },
    { T: Z('suru', 3.5), p: SK(-70, 104, 962), h: SK(-62, 165, 120), od: 800, fov: 46, a: 0.002, e: 1.3, el: 1 },
    { T: Z('suru', 4.6), p: SK(38, 92, 1010), h: SK(72, 184, -60), od: 900, fov: 47, a: 0.002, e: 1.3, el: 1 },
    { T: Z('suru', 5.6), p: SK(120, 86, 1050), h: SK(135, 248, -20), od: 900, fov: 49, a: 0.002, e: 1.3, el: 1 },
    { T: Z('suru', 6.8), p: SK(188, 84, 1085), h: SK(135, 322, -40), od: 900, fov: 51, a: 0.002, e: 1.3, el: 1 },
    { T: Z('suru', 9.0), p: SK(228, 88, 1112), h: SK(24, 385, -200), od: 900, fov: 53, a: 0.002, e: 1.25, el: 1 },
    { T: Z('suru', 12.2), p: SK(249, 97, 1151), h: SK(1, 380, -300), od: 30, fov: 51, a: 0.0012, e: 1.2, el: 1 },
    { T: Z('suru', 13.0), ...DURAK.suru, p: SK(250.007, 97.992, 1155.04), el: 0.4 },
    D('suru', { el: 0.4 }), { T: Z('delik', 3.8), ...DURAK.suru, p: SK(249.86, 98.16, 1154.18), dur: 1, el: 0.5 },
    { T: Z('donus', 0), p: [0.35, 1.555, 2.75], h: [0.10, 1.555, 0], fov: 34, a: 0.012, e: 0.35, el: 1, dur: 1 },   // uzaydan devralırken tahtanın önünde
    D('donus'), D('silgi'), D('sil'), ...(AR ? [{ T: Z('ayet', 1.5), ...DURAK.ayet, dur: 1 }, D('ayet', { p: [-0.55, 1.54, 2.62], dur: 1 })] : []), D('zil'),
  ];
  for (const k of K) { const f = v => typeof v === 'function' ? v : () => v; k.P = f(k.p); k.H = f(k.h); k.O = k.o ? f(k.o) : null; k.a ??= 0.01; k.e ??= 0; k.el ??= 1; }
}
const vek = (k, T) => { const p = k.P(T).slice(), h = k.H(T).slice(); let o; if (k.O) o = k.O(T).slice(); else if (k.od) { const d = Math.hypot(h[0] - p[0], h[1] - p[1], h[2] - p[2]); o = [0, 1, 2].map(i => p[i] + (h[i] - p[i]) / d * k.od); } else o = h; return [...p, ...h, ...o, k.fov, Math.log(k.a), k.e, k.el]; };
const gur = (x, t) => { const i = Math.floor(x), f = x - i, u = f * f * f * (f * (f * 6 - 15) + 10), r = n => { const s = Math.sin(n * 127.1 + t * 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; }; return r(i) + (r(i + 1) - r(i)) * u; };
export const titre = (ta, t) => gur(ta * 0.55, t) * 0.65 + gur(ta * 1.35, t + 5) * 0.28 + gur(ta * 3.1, t + 9) * 0.07;
/** out: { p, h, o (Vector3), fov, a, e } ; kam verilirse kamerayı da kurar */
export function dunyaKamerasi(T, ta, kam = null, out = {}) {
  if (!K) kur(); let i = 0; while (i < K.length - 2 && K[i + 1].T <= T) i++; const A = K[i], B = K[i + 1], dt = Math.max(1e-6, B.T - A.T), u = kis((T - A.T) / dt), u2 = u * u, u3 = u2 * u;
  const va = vek(A, T), vb = vek(B, T), v0 = i > 0 ? vek(K[i - 1], T) : va, v1 = i < K.length - 2 ? vek(K[i + 2], T) : vb, T0 = i > 0 ? K[i - 1].T : A.T, T3 = i < K.length - 2 ? K[i + 2].T : B.T;
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
  const eg = (a, b, c, h0, h1) => { const d0 = (b - a) / Math.max(1e-6, h0), d1 = (c - b) / Math.max(1e-6, h1); return d0 * d1 <= 0 ? 0 : 3 * (h0 + h1) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1); };   // taşma yapmayan eğim (PCHIP)
  const v = va.map((_, j) => { const ma = A.dur ? 0 : eg(v0[j], va[j], vb[j], A.T - T0, dt), mb = B.dur ? 0 : eg(va[j], vb[j], v1[j], dt, T3 - B.T); return h00 * va[j] + h10 * ma * dt + h01 * vb[j] + h11 * mb * dt; });
  out.p = (out.p || new THREE.Vector3()).set(v[0], v[1], v[2]); out.h = (out.h || new THREE.Vector3()).set(v[3], v[4], v[5]); out.o = (out.o || new THREE.Vector3()).set(v[6], v[7], v[8]); out.fov = v[9]; out.a = Math.exp(v[10]); out.e = v[11];
  const d = out.p.distanceTo(out.h), el = v[12], yakin = Math.min(1, d / 2.2);   // elde tutma: yakında küçük
  out.p.x += titre(ta, 1) * 0.012 * el * yakin; out.p.y += titre(ta, 2) * 0.010 * el * yakin; out.p.z += titre(ta, 3) * 0.010 * el * yakin;
  out.h.x += titre(ta * 0.8, 4) * 0.007 * el * Math.min(d, 60); out.h.y += titre(ta * 0.8, 5) * 0.005 * el * Math.min(d, 60); out.roll = titre(ta * 0.6, 6) * 0.004 * el;
  if (kam) kurKam(kam, out); return out;
}
export function kurKam(kam, o) { kam.position.copy(o.p); kam.up.set(0, 1, 0); kam.lookAt(o.h); if (o.roll) kam.rotateZ(o.roll); kam.fov = o.fov; const d = Math.max(0.05, o.o.clone().sub(o.p).dot(new THREE.Vector3(0, 0, -1).applyQuaternion(kam.quaternion))); o.odak = d; const uzak = o.p.distanceTo(o.h); kam.near = kis(Math.min(d, uzak) * 0.12, 0.01, 0.3); kam.far = 9000; kam.updateProjectionMatrix(); kam.updateMatrixWorld(); }
/** Duraktaki kareye göre ekran düzlemi: x sağ, y yukarı, birim = görünen yükseklik. d metre uzakta. */
export function ekranDuzlemi(ad, d = 2.7) {
  const c = DURAK[ad], p = new THREE.Vector3(...c.p), h = new THREE.Vector3(...c.h), f = h.clone().sub(p).normalize(), u = f.clone().cross(new THREE.Vector3(0, 1, 0)).normalize(), v = u.clone().cross(f), H = 2 * d * Math.tan(c.fov * Math.PI / 360);
  return { o: p.clone().addScaledVector(f, d), u, v, n: f.clone().negate(), H };
}
