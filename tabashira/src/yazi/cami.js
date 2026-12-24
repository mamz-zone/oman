// رسم جامع السلطان قابوس الأكبر بخط القلم: القبة المذهبة، المنارة الرئيسية وأربع منارات، والأروقة.
import { bitir } from './yazi.js';
const TAU = Math.PI * 2;
/** الوحدة: ارتفاع المنارة الرئيسية = 1، الأصل وسط القاعدة. من اليمين إلى اليسار */
export function camiCiz({ x, y, boy, sure }) {
  const V = [], st = P => V.push(P), L = (...p) => st(p), E = (f, n, a = 0, b = 1) => st(Array.from({ length: n + 1 }, (_, i) => f(a + (b - a) * i / n)));
  const minare = (cx, h, w) => { L([cx + w, 0], [cx + w, h * 0.46]); L([cx - w, 0], [cx - w, h * 0.46]); L([cx + w * 1.7, h * 0.46], [cx - w * 1.7, h * 0.46]); L([cx + w * 1.7, h * 0.46], [cx + w * 1.7, h * 0.50], [cx - w * 1.7, h * 0.50], [cx - w * 1.7, h * 0.46]); L([cx + w * 0.78, h * 0.50], [cx + w * 0.70, h * 0.76]); L([cx - w * 0.78, h * 0.50], [cx - w * 0.70, h * 0.76]); L([cx + w * 1.3, h * 0.76], [cx - w * 1.3, h * 0.76], [cx - w * 1.3, h * 0.79], [cx + w * 1.3, h * 0.79], [cx + w * 1.3, h * 0.76]); L([cx + w * 0.5, h * 0.79], [cx + w * 0.5, h * 0.87]); L([cx - w * 0.5, h * 0.79], [cx - w * 0.5, h * 0.87]); E(u => { const a = u * Math.PI; return [cx + Math.cos(a) * w * 0.62, h * 0.87 + Math.pow(Math.sin(a), 0.85) * w * 0.95]; }, 14); L([cx, h * 0.87 + w * 0.95], [cx, h]); };
  const kemer = (a, b, y0, h) => { const m = (a + b) / 2, r = Math.abs(b - a) / 2; st([[b, y0], [b, y0 + h - r * 1.15], ...Array.from({ length: 11 }, (_, i) => { const u = i / 10, s = u < 0.5 ? 1 : -1, t = Math.abs(u - 0.5) * 2; return [m + s * r * Math.pow(t, 0.9), y0 + h - r * 1.15 + r * 1.15 * Math.sqrt(Math.max(0, 1 - t * t))]; }), [a, y0]]); };
  // القاعدة والأروقة
  L([2.55, 0], [-2.55, 0]); minare(2.30, 0.62, 0.035); L([2.22, 0.20], [1.02, 0.20]); for (let i = 0; i < 6; i++) kemer(2.02 - i * 0.18, 2.16 - i * 0.18, 0, 0.155); L([2.22, 0.245], [1.02, 0.245]);
  // قاعة الصلاة
  L([1.00, 0], [1.00, 0.42], [-1.00, 0.42], [-1.00, 0]); for (let i = 0; i < 15; i++) L([0.97 - i * 0.1386, 0.42], [0.97 - i * 0.1386, 0.455], [0.90 - i * 0.1386, 0.455], [0.90 - i * 0.1386, 0.42]);
  for (let i = 0; i < 3; i++) kemer(0.42 + i * 0.185, 0.555 + i * 0.185, 0.05, 0.27); kemer(-0.17, 0.17, 0, 0.36); kemer(-0.11, 0.11, 0, 0.27); for (let i = 0; i < 3; i++) kemer(-0.555 - i * 0.185, -0.42 - i * 0.185, 0.05, 0.27);
  // القبة: عنق بنوافذ، ثم الشبكة المذهبة
  L([0.40, 0.42], [0.40, 0.55], [-0.40, 0.55], [-0.40, 0.42]); for (let i = 0; i < 7; i++) kemer(0.27 - i * 0.105, 0.33 - i * 0.105, 0.445, 0.085);
  const kub = (u, k = 1) => { const a = u * Math.PI, c = Math.cos(a), s = Math.sin(a); return [0.41 * c * k * (1 + 0.07 * Math.sin(2 * Math.min(a, Math.PI - a))), 0.55 + 0.40 * Math.pow(s, 0.88)]; }; E(u => kub(u), 40); for (const k of [0.62, 0.22, -0.22, -0.62]) E(u => { const p = kub(u * 0.5, 1); return [p[0] * k, p[1]]; }, 16); for (const h of [0.30, 0.58, 0.82]) { const a = Math.asin(Math.pow(h, 1 / 0.88)), X = kub(a / Math.PI)[0]; E(u => [X * (1 - 2 * u), 0.55 + 0.40 * h - 0.022 * Math.sin(u * Math.PI)], 12); }
  L([0, 0.95], [0, 1.08]); E(u => { const a = u * TAU * 0.78 + 0.9; return [0.030 * Math.cos(a), 1.105 + 0.030 * Math.sin(a)]; }, 12);
  minare(-1.18, 1.18, 0.052); L([-1.30, 0.20], [-2.22, 0.20]); for (let i = 0; i < 5; i++) kemer(-1.48 - i * 0.18, -1.34 - i * 0.18, 0, 0.155); L([-1.30, 0.245], [-2.22, 0.245]); minare(-2.30, 0.62, 0.035);
  const D = V.map((P, vi) => { const Q = []; for (let i = 0; i < P.length - 1; i++) { const [a, b] = [P[i], P[i + 1]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05)); for (let j = i ? 1 : 0; j <= n; j++) Q.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); }
    const n = Q.length, o = { x: new Float32Array(n), y: new Float32Array(n), p: new Float32Array(n).fill(0.95), t: new Float32Array(n), k: new Float32Array(n).fill(1) }; Q.forEach(([a, b], i) => { o.x[i] = x + boy * (a + 0.0035 * Math.sin(b * 9 + vi)); o.y[i] = y + boy * (b + 0.0035 * Math.sin(a * 8 + vi * 1.7)); o.t[i] = i ? o.t[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]) / 0.55 + 0.004 : 0; }); return o; });
  const kutu = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }; for (const v of D) for (let i = 0; i < v.x.length; i++) { kutu.x0 = Math.min(kutu.x0, v.x[i]); kutu.x1 = Math.max(kutu.x1, v.x[i]); kutu.y0 = Math.min(kutu.y0, v.y[i]); kutu.y1 = Math.max(kutu.y1, v.y[i]); }
  return bitir(D, { sure, hiz: 4, metin: '', boy, kutu, x, y, tit: 0.3, dugum: [], kisa: 0.12 });
}
