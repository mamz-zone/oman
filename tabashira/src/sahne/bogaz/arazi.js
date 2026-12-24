// Boğazın arazisi: iki kıyı çizgisi, kıyıya işaretli uzaklık, tepeler. Saf JS (node'da da çalışır), tek tohumdan hep aynı sonuç.
import { zemin, YOL, KIYI, KARSI_X, DENIZ_Y } from '../../cekirdek/dunya.js';
export const kis = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, kar = (a, b, t) => a + (b - a) * t, yum = (a, b, x) => { const t = kis((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const har = (n, k = 0) => { let x = Math.imul((n | 0) + 0x9E3779B9, 0x85EBCA6B) ^ Math.imul((k | 0) + 77, 0xC2B2AE35); x ^= x >>> 15; x = Math.imul(x, 0x2C1B3C6D); x ^= x >>> 12; x = Math.imul(x, 0x297A2D39); x ^= x >>> 15; return (x >>> 0) / 4294967296; };
export const rast = tohum => { let a = tohum >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
// eğim gürültüsü -1..1
const GX = new Float64Array(256), GZ = new Float64Array(256); for (let i = 0; i < 256; i++) { const a = i / 256 * Math.PI * 2; GX[i] = Math.cos(a); GZ[i] = Math.sin(a); }
const hs = (i, j, t) => { let x = Math.imul(i, 0x1F123BB5) ^ Math.imul(j, 0x5F356495) ^ Math.imul(t, 0x27D4EB2F); x ^= x >>> 15; x = Math.imul(x, 0x2C1B3C6D); x ^= x >>> 13; return (x >>> 8) & 255; };
export function eg(x, z, t = 0) { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * f * (f * (f * 6 - 15) + 10), v = g * g * g * (g * (g * 6 - 15) + 10), n = (a, b) => { const h = hs(i + a, j + b, t); return GX[h] * (f - a) + GZ[h] * (g - b); }; return 1.4 * kar(kar(n(0, 0), n(1, 0), u), kar(n(0, 1), n(1, 1), u), v); }
export const fbm = (x, z, n, t = 0) => { let a = 0.5, s = 0, w = 0; for (let i = 0; i < n; i++) { s += a * eg(x, z, t + i); w += a; const q = x * 1.62 - z * 1.22; z = x * 1.22 + z * 1.62 + 5.7; x = q + 3.1; a *= 0.5; } return s / w; };

// ---- kıyı çizgileri (x, z) ----
const KARSI = [[-7000, 6600], [-5200, 5250], [-4120, 4500], [-3180, 3820], [-2520, 3180], [-2060, 2620], [-1905, 2220], [-1772, 1880], [-1752, 1620], [-1812, 1390], [-1925, 1190], [-1968, 960], [-1902, 745], [-1908, 560], [-1996, 370], [-1985, 190], [KARSI_X, 60], [KARSI_X, -60], [-1950, -210], [-1972, -370], [-2042, -492], [-2160, -560], [-2420, -592], [-2800, -640], [-3300, -700], [-3800, -820], [-4150, -960], [-4260, -1060], [-4150, -1150], [-3850, -1190], [-3350, -1190], [-2900, -1180], [-2520, -1150], [-2260, -1165], [-2100, -1270], [-2020, -1480], [-1960, -1800], [-1930, -2800]];
const BIZIM = [[-540, -2800], [-430, -1700], [-400, -1250], [-432, -820], [-470, -480], [-458, -260], [KIYI.x, -120], [KIYI.x, 0], [KIYI.x, 120], [-438, 250], [-452, 390], [-540, 545], [-572, 660], [-528, 790], [-432, 930], [-424, 1090], [-486, 1270], [-590, 1470], [-640, 1650], [-628, 1860], [-688, 2180], [-930, 2660], [-1330, 3230], [-1950, 3880], [-2900, 4690], [-4300, 5650], [-6000, 6600]];
const egri = (P, adim) => { const o = [], n = P.length; for (let i = 0; i < n - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n - 1, i + 2)], L = Math.hypot(c[0] - b[0], c[1] - b[1]), k = Math.max(1, Math.round(L / adim)); for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t; o.push([0, 1].map(e => 0.5 * (2 * b[e] + (c[e] - a[e]) * t * 0.92 + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t2 + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t3))); } } o.push(P[n - 1]); return o; };
// küçük girinti çıkıntı: iskeleler, burunlar (yolun rıhtımında yok)
const pur = (E, t) => E.map(([x, z], i) => { const a = E[Math.max(0, i - 1)], b = E[Math.min(E.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, k = yum(110, 230, Math.abs(z)), h = (fbm(z / 95, x / 95, 3, t) * 20 + Math.max(0, eg(z / 190, x / 190, t + 9)) * 34) * k; return [x + dz / l * h, z - dx / l * h]; });
export const KIYI_K = pur(egri(KARSI, 22), 31), KIYI_B = pur(egri(BIZIM, 22), 47);

// ---- ızgara: kıyıya uzaklık (karada +, suda -) ----
export const IZ = { x0: -4700, z0: -2700, a: 16, nx: 388, nz: 560 };
{ IZ.x1 = IZ.x0 + IZ.a * (IZ.nx - 1); IZ.z1 = IZ.z0 + IZ.a * (IZ.nz - 1); }
const N = IZ.nx * IZ.nz, D = new Float32Array(N).fill(1e9), ID = new Int32Array(N).fill(-1); export const YAKA = new Uint8Array(N), YAKIN = new Uint8Array(N);   // 0 su, 1 karşı, 2 bizim
{ const S = [], ek = E => { for (let i = 1; i < E.length; i++) S.push(E[i - 1][0], E[i - 1][1], E[i][0], E[i][1]); }; ek(KIYI_K); ek(KIYI_B); const M = S.length / 4, { nx, nz, a, x0, z0 } = IZ;
  const uz = (k, x, z) => { const q = k * 4, ax = S[q], az = S[q + 1], dx = S[q + 2] - ax, dz = S[q + 3] - az, t = kis(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); const ex = ax + dx * t - x, ez = az + dz * t - z; return ex * ex + ez * ez; };
  for (let k = 0; k < M; k++) { const q = k * 4, L = Math.hypot(S[q + 2] - S[q], S[q + 3] - S[q + 1]), n = Math.ceil(L / a) + 1; for (let j = 0; j <= n; j++) { const x = S[q] + (S[q + 2] - S[q]) * j / n, z = S[q + 1] + (S[q + 3] - S[q + 1]) * j / n, i0 = Math.round((x - x0) / a), j0 = Math.round((z - z0) / a); for (let e = -1; e <= 1; e++) for (let f = -1; f <= 1; f++) { const i = i0 + e, m = j0 + f; if (i < 0 || m < 0 || i >= nx || m >= nz) continue; const p = m * nx + i, d = uz(k, x0 + i * a, z0 + m * a); if (d < D[p]) { D[p] = d; ID[p] = k; } } } }
  const gec = (i, j, di, dj) => { const e = i + di, f = j + dj; if (e < 0 || f < 0 || e >= nx || f >= nz) return; const k = ID[f * nx + e]; if (k < 0) return; const p = j * nx + i, d = uz(k, x0 + i * a, z0 + j * a); if (d < D[p]) { D[p] = d; ID[p] = k; } };
  for (let tur = 0; tur < 2; tur++) { for (let j = 0; j < nz; j++) { for (let i = 0; i < nx; i++) { gec(i, j, -1, 0); gec(i, j, 0, -1); gec(i, j, -1, -1); gec(i, j, 1, -1); } for (let i = nx - 1; i >= 0; i--) gec(i, j, 1, 0); } for (let j = nz - 1; j >= 0; j--) { for (let i = nx - 1; i >= 0; i--) { gec(i, j, 1, 0); gec(i, j, 0, 1); gec(i, j, 1, 1); gec(i, j, -1, 1); } for (let i = 0; i < nx; i++) gec(i, j, -1, 0); } }
  const boya = (E, kap, no) => { const P = [...E, ...kap]; for (let j = 0; j < nz; j++) { const z = z0 + j * a + 0.013, K = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; if ((p[1] > z) !== (q[1] > z)) K.push(p[0] + (q[0] - p[0]) * (z - p[1]) / (q[1] - p[1])); } K.sort((x, y) => x - y); for (let k = 0; k + 1 < K.length; k += 2) { const i0 = Math.max(0, Math.ceil((K[k] - x0) / a)), i1 = Math.min(nx - 1, Math.floor((K[k + 1] - x0) / a)); for (let i = i0; i <= i1; i++) YAKA[j * nx + i] = no; } } };
  boya(KIYI_K, [[-9000, -2800], [-9000, 6600]], 1); boya(KIYI_B, [[3000, 6600], [3000, -2800]], 2);
  for (let p = 0; p < N; p++) D[p] = Math.sqrt(D[p]) * (YAKA[p] ? 1 : -1);
  const YK = YAKA.slice(); for (let p = 0; p < N; p++) if (!YAKA[p] && D[p] > -40) YK[p] = ID[p] * 1 < KIYI_K.length - 1 ? 1 : 2; YAKIN.set(YK); }
const ikili = (A, x, z) => { const u = kis((x - IZ.x0) / IZ.a, 0, IZ.nx - 1.001), v = kis((z - IZ.z0) / IZ.a, 0, IZ.nz - 1.001), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, p = j * IZ.nx + i; return kar(kar(A[p], A[p + 1], f), kar(A[p + IZ.nx], A[p + IZ.nx + 1], f), g); };
/** kıyıya uzaklık (m): karada artı */
export const kiyi = (x, z) => ikili(D, x, z);
export const KIYI_IZ = D;
/** 0 su, 1 karşı yaka, 2 bizim yaka */
export const yaka = (x, z) => YAKIN[kis(Math.round((z - IZ.z0) / IZ.a), 0, IZ.nz - 1) * IZ.nx + kis(Math.round((x - IZ.x0) / IZ.a), 0, IZ.nx - 1)];

// ---- yolun yakını: sokak modülünün bandı ----
const YB = (() => { const a = []; for (const p of YOL.P) if (p.y < -4 && p.x > KIYI.x + 0.5 && (!a.length || a[a.length - 1][0] - p.x > 2)) a.push([p.x, p.z]); a.push([KIYI.x, KIYI.z]); return a; })();
/** yolun ortasına yaklaşık uzaklık (m) */
export function yolUzak(x, z) { if (x < KIYI.x - 60 || x > 30 || z > 420 || z < -420) return 1e3; let e = 1e9; for (let i = 0; i < YB.length; i += 1) { const dx = YB[i][0] - x, dz = YB[i][1] - z, d = dx * dx + dz * dz; if (d < e) e = d; } return Math.sqrt(e); }

// ---- yükseklik ----
const Y0 = DENIZ_Y;
export const TEPE = [ // elle konan tepeler: { x, z, r, h }  (h: eklenen yükseklik)
  { x: -2165, z: -385, r: 190, h: 40 }, { x: -2150, z: 345, r: 200, h: 60 }, { x: -2060, z: 1090, r: 230, h: 36 }, { x: -2420, z: 720, r: 380, h: 30 }, { x: -2500, z: 90, r: 330, h: 26 }, { x: -2300, z: 1900, r: 420, h: 40 }, { x: -2380, z: -1500, r: 330, h: 36 },
  { x: -330, z: 735, r: 190, h: 30 }, { x: -120, z: 1250, r: 330, h: 34 }, { x: -330, z: 2050, r: 360, h: 44 }, { x: -900, z: 3350, r: 460, h: 46 }, { x: -2000, z: 4700, r: 700, h: 40 }];
function genel(x, z, s, no) {   // denizden yükseklik (m)
  if (s < 0) return Math.max(-14, s * 0.35);
  const t = no * 100, n1 = fbm(x / 760 + 3.1, z / 760, 3, 200 + t), v = Math.abs(eg(x / 1250 + 0.2, z / 640 + 0.15 * n1, 240 + t)), vadi = 0.40 + 0.60 * yum(0.02, 0.30, v), n2 = fbm(x / 230, z / 230, 3, 270 + t);
  let h = 1.35 + 3.2 * yum(5, 46, s) + yum(26, 430, s) * vadi * (60 + 52 * n1) + yum(20, 200, s) * n2 * 8.5 + yum(480, 1500, s) * (46 + 36 * eg(x / 900, z / 900, 290 + t));
  h += yum(3900, 5700, z) * yum(60, 700, s) * (66 + 62 * eg(x / 1500, z / 900, 330 + t)); for (const q of TEPE) { const d = ((x - q.x) ** 2 + (z - q.z) ** 2) / (q.r * q.r); if (d < 7) h += q.h * Math.exp(-d) * yum(10, 130, s); } return Math.max(1.35, h);
}
/** arazinin dünya yüksekliği (y). Yolun bandında zemin(x) ile bire bir aynı. */
export function yer(x, z) {
  const s = kiyi(x, z); if (s < 0 || yaka(x, z) === 1) return Y0 + genel(x, z, s, 1);
  let h = Y0 + genel(x, z, s, 2); if (z > -420 && z < 640 && x > KIYI.x - 2) { const d = x > -40 ? Math.max(0, Math.abs(z) - 60) : yolUzak(x, z), sol = z > 0 && x < -30 ? yum(60, 100, z) * (1 - yum(430, 640, z)) : 0, w = Math.max(1 - yum(88, 330, d), sol); if (w > 0) h = kar(h, zemin(x) - 8.5 * sol * yum(80, 190, d) * yum(-36, -100, x) * (1 - yum(-330, -430, x)), w); } return h;   // solda küçük vadi: sınıftan deniz ve güneşin yolu görünsün
}
/** arazi ızgarası: her IZ düğümünde yükseklik (denizin altı dahil) */
export const YUK = (() => { const A = new Float32Array(N); for (let j = 0, p = 0; j < IZ.nz; j++) for (let i = 0; i < IZ.nx; i++, p++) A[p] = yer(IZ.x0 + i * IZ.a, IZ.z0 + j * IZ.a); return A; })();
/** ızgaradan hızlı yükseklik */
export const yerH = (x, z) => ikili(YUK, x, z);
