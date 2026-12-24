// Park etmiş arabalar: markasız dört tip. Gövde uzaklık alanından ağlanır, cam/dikiş/far ayrıntısı gölgelendiricide araba uzayından okunur.
import { Ag, M } from './ag.js';
import { cokgen, sm, agla, kutuD, elips } from './sdf.js';
import { kis, kar } from './yol.js';
// x ileri, y yukarı, z yan. Köken: zeminde, dingil ortasında
export const TIP = {
  sedan: { L: 4.18, en: 0.80, dingil: 1.21, r: 0.285, alt: [[-2.05, 0.30], [-2.09, 0.55], [-2.05, 0.93], [-1.98, 0.955], [-1.36, 0.99], [0.70, 0.965], [1.95, 0.80], [2.05, 0.74], [2.09, 0.52], [2.06, 0.28], [1.75, 0.20], [-1.75, 0.21]], ust: [[-1.50, 0.90], [-1.44, 0.985], [-0.98, 1.355], [-0.80, 1.385], [0.02, 1.40], [0.16, 1.375], [0.80, 0.965], [0.92, 0.88]], tav: 0.565, bel: 0.715, yv: 0.035, kx: 0.05 },
  hatch: { L: 3.64, en: 0.775, dingil: 1.15, r: 0.275, alt: [[-1.74, 0.32], [-1.79, 0.55], [-1.76, 0.92], [-1.66, 0.98], [0.74, 0.955], [1.66, 0.79], [1.79, 0.70], [1.82, 0.50], [1.78, 0.28], [1.5, 0.20], [-1.5, 0.21]], ust: [[-1.72, 0.90], [-1.66, 1.00], [-1.42, 1.34], [-1.20, 1.395], [-0.05, 1.41], [0.14, 1.375], [0.82, 0.955], [0.94, 0.88]], tav: 0.555, bel: 0.70, yv: 0.05, kx: 0.05 },
  van: { L: 4.30, en: 0.86, dingil: 1.32, r: 0.30, alt: [[-2.08, 0.34], [-2.13, 0.6], [-2.12, 1.02], [0.95, 1.02], [1.78, 0.90], [2.06, 0.80], [2.14, 0.55], [2.10, 0.32], [1.8, 0.23], [-1.8, 0.24]], ust: [[-2.11, 0.95], [-2.10, 1.70], [-2.00, 1.84], [-1.85, 1.86], [0.15, 1.85], [0.36, 1.79], [1.10, 1.01], [1.2, 0.93]], tav: 0.70, bel: 0.795, yv: 0.06, kx: 0.06 },
  yeni: { L: 4.06, en: 0.865, dingil: 1.27, r: 0.315, alt: [[-1.92, 0.36], [-1.99, 0.62], [-1.94, 0.98], [-1.80, 1.04], [0.55, 1.00], [1.60, 0.88], [1.90, 0.76], [2.04, 0.58], [2.02, 0.34], [1.7, 0.21], [-1.6, 0.22]], ust: [[-1.95, 0.92], [-1.78, 1.10], [-1.50, 1.38], [-1.10, 1.47], [-0.35, 1.49], [0.05, 1.45], [0.98, 0.98], [1.14, 0.88]], tav: 0.565, bel: 0.745, yv: 0.11, kx: 0.10 },
};
/** tipin uzaklık alanı */
export function govde(t) { const A = cokgen(t.alt), U = cokgen(t.ust), hw = y => { const k = y < 0.62 ? kar(0.905, 1, kis((y - 0.18) / 0.44)) : kar(1, 0.945, kis((y - 0.62) / 0.38)); return t.en * k; }, L2 = t.L / 2;
  return (x, y, z) => { const az = Math.abs(z), uc = Math.max(0, Math.abs(x) - (L2 - 0.55)), w = hw(y) - uc * uc * 0.20, r = t.yv, d1 = A(x, y), d2 = (az - w) * 0.97; let d = sm.max(d1 + r, d2 + r, r * 1.6) - r;
    const kose = Math.hypot(Math.max(0, Math.abs(x) - (L2 - 0.20)), Math.max(0, az - (t.en - 0.20))) - 0.215; if (Math.abs(x) > L2 - 0.3) d = sm.max(d, kose, 0.04);
    const s = (y - 0.97) / 0.42, gw = kar(t.bel, t.tav, kis(s, -0.3, 1.2)), rr = r * 1.3 + 0.02, g = sm.max(U(x, y) + rr, (az - gw) * 0.955 + rr, rr * 1.7) - rr; d = sm.min(d, g, 0.018);
    for (const e of [-1, 1]) { const q = Math.hypot(x - e * t.dingil, y - t.r) - (t.r + 0.052); d = sm.max(d, Math.min(-q, az - 0.50), 0.02); if (q > -0.03 && q < 0.09 && y > 0.2) d -= 0.010 * Math.exp(-Math.pow((q - 0.012) / 0.018, 2)) * kis((az - 0.6) * 12); }
    // tamponlar
    for (const e of [-1, 1]) d = sm.min(d, kutuD(x - e * (L2 - 0.075), y - 0.46, z, 0.115, 0.095, t.en - 0.02, 0.045), 0.012);
    // ayna
    const my = t.kx > 0.055 ? 1.06 : 1.02, mx = t.ust[t.ust.length - 2][0] - 0.10; d = Math.min(d, elips(x - mx, y - my, az - (t.bel + 0.135), 0.06, 0.068, 0.105)); d = Math.min(d, elips(x - mx + 0.0, y - my + 0.05, az - (t.bel + 0.05), 0.03, 0.02, 0.09)); return d; }; }
export function arabaAg(ad, h = 0.043) { const t = TIP[ad], A = new Ag('araba-' + ad, 20000), H = Math.max(...t.ust.map(p => p[1])), f = govde(t); agla(A, f, [-t.L / 2 - 0.14, 0.12, -t.en - 0.30], [t.L / 2 + 0.14, H + 0.09, t.en + 0.30], h, () => [M.BOYA, [255, 255, 255], [0, 0, 0, 0]]);
  // taban (karanlık) ve tekerlekler
  A.boya(M.LASTIK, [18, 18, 18], [0, 0, 0, 1]); A.lev([-t.L / 2 + 0.2, 0.20, -t.en + 0.12], [t.L / 2 - 0.2, 0.20, -t.en + 0.12], [t.L / 2 - 0.2, 0.20, t.en - 0.12], [-t.L / 2 + 0.2, 0.20, t.en - 0.12], { bol: 0 });
  for (const x of [-t.dingil, t.dingil]) for (const y of [-1, 1]) { const w0 = t.en - 0.20, w1 = t.en - 0.015, r = t.r; A.C = { o: [x, r, y * w0], U: [1, 0, 0], V: [0, 0, y], W: [0, -y, 0] }; const w = w1 - w0; A.boya(M.LASTIK, [26, 26, 27], [0, 0, 0, 1]); A.donel([0, 0, 0], [[r * 0.62, 0.0], [r * 0.93, 0.005], [r, 0.03], [r, w - 0.03], [r * 0.95, w - 0.008], [r * 0.90, w - 0.002], [r * 0.80, w + 0.003], [r * 0.66, w]], h < 0.08 ? 44 : 20); A.boya(M.KROM, [168, 170, 170], [0, 0, 0, 2]); A.donel([0, 0, 0], [[r * 0.66, w], [r * 0.645, w - 0.012], [r * 0.60, w - 0.05], [r * 0.42, w - 0.028], [r * 0.20, w - 0.022], [r * 0.16, w - 0.006], [0.001, w - 0.004]], h < 0.08 ? 44 : 20); A.C = null; }
  return A; }
