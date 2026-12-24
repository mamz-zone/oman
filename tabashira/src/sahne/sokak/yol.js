// Sokağın koordinatları. s: tebeşir çizgisi boyunca metre, y: çizgiden yana uzaklık (+ sol/+z, - sağ/-z, denize bakarken).
// Saf JS: hem tarayıcıda hem bake betiğinde (node) aynı sonucu verir.
import { YOL, zemin, KIYI, AVLU_Y, RIHTIM_Y, DENIZ_Y, SINIF, PENCERE } from '../../cekirdek/dunya.js';
export { zemin, KIYI, AVLU_Y, RIHTIM_Y, DENIZ_Y, SINIF, PENCERE };
export const rast = tohum => { let a = tohum >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
/** tam sayıdan 0..1 (sırasız erişim için) */
export const har = (n, k = 0) => { let x = Math.imul((n | 0) + 0x9E3779B9, 0x85EBCA6B) ^ Math.imul((k | 0) + 77, 0xC2B2AE35); x ^= x >>> 15; x = Math.imul(x, 0x2C1B3C6D); x ^= x >>> 12; x = Math.imul(x, 0x297A2D39); x ^= x >>> 15; return (x >>> 0) / 4294967296; };
export const kis = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, kar = (a, b, t) => a + (b - a) * t, yum = (a, b, x) => { const t = kis((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const ILK = YOL.S.findIndex((s, i) => i > 100 && YOL.P[i].y < AVLU_Y + 0.05 && YOL.N[i].y > 0.9), SI = YOL.S[ILK], SON = 480, D = 0.5;
const n = Math.ceil((SON - SI) / D) + 1, X = new Float64Array(n), Z = new Float64Array(n), TX = new Float64Array(n), TZ = new Float64Array(n);
{ let j = ILK; const { P, S } = YOL; for (let i = 0; i < n; i++) { const s = Math.min(SON, SI + i * D); while (j < P.length - 2 && S[j + 1] < s) j++; const t = kis((s - S[j]) / Math.max(1e-9, S[j + 1] - S[j])); X[i] = P[j].x + (P[j + 1].x - P[j].x) * t; Z[i] = P[j].z + (P[j + 1].z - P[j].z) * t; }
  const w = 5; for (let i = 0; i < n; i++) { let a = Math.max(0, i - w), b = Math.min(n - 1, i + w); const dx = X[b] - X[a], dz = Z[b] - Z[a], l = Math.hypot(dx, dz); TX[i] = dx / l; TZ[i] = dz / l; } }
export const S0 = SI, S1 = SON;
/** s metredeki yol noktası ve yönü. l: sola (+y) yatay birim vektör */
export function sok(s) { const f = kis((s - SI) / D, 0, n - 1.0001), i = Math.floor(f), t = f - i, tx = kar(TX[i], TX[i + 1], t), tz = kar(TZ[i], TZ[i + 1], t), m = Math.hypot(tx, tz), ek = s < SI ? s - SI : s > SON ? s - SON : 0;
  return { x: kar(X[i], X[i + 1], t) + tx / m * ek, z: kar(Z[i], Z[i + 1], t) + tz / m * ek, tx: tx / m, tz: tz / m, lx: tz / m, lz: -tx / m }; }
/** (s, yan) -> dünya; yükseklik araziden */
export function yer(s, y, h = 0) { const o = sok(s), x = o.x + o.lx * y, z = o.z + o.lz * y; return [x, zemin(x) + h, z]; }
/** x -> s (yol x'te tekdüze azalır) */
export function sX(x) { let a = 0, b = n - 1; if (x >= X[0]) return SI - (x - X[0]); if (x <= X[n - 1]) return SON + (X[n - 1] - x); while (b - a > 1) { const m = (a + b) >> 1; X[m] >= x ? a = m : b = m; } return SI + D * (a + (X[a] - x) / Math.max(1e-9, X[a] - X[b])); }
/** dünya -> (s, yan) */
export function ters(x, z) { let s = sX(x), y = 0; for (let i = 0; i < 6; i++) { const o = sok(s), dx = x - o.x, dz = z - o.z; y = dx * o.lx + dz * o.lz; const ds = dx * o.tx + dz * o.tz; s += ds * 0.85; if (Math.abs(ds) < 1e-4) break; } return [s, y]; }
export const yolX = X, yolZ = Z;
