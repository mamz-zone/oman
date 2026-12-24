// El yazısının geometrisi: vuruş dili, Hobby eğrisi, örnekleme, optik harf arası. Saf hesap; çizim yok.
export const rastgele = tohum => { let a = tohum >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
export const RD = Math.PI / 180, nrm = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }, kis = (x, a, b) => x < a ? a : x > b ? b : x;

// ---- vuruş dili -> düğümler ---------------------------------------------------------------------
const say = s => s === '' || s === undefined ? null : +s, bellek = new Map();
/** "x,y@a:b~t > ..." -> { d: [{ x, y, g (gelen yön), c (çıkan yön), k (köşe), t }], z: çıkış kuyruğunun başı, nokta } */
export function oku(s) {
  let o = bellek.get(s); if (o) return o; o = { d: [], z: -1, nokta: s[0] === '*' };
  for (const q of (o.nokta ? s.slice(1) : s).trim().split(/\s+/)) { if (q === '>') { o.z = o.d.length; continue; }
    const m = /^(-?[\d.]+),(-?[\d.]+)(?:@(-?[\d.]*)(:(-?[\d.]*))?)?(?:~([\d.]+))?$/.exec(q); if (!m) throw new Error('vuruş okunamadı: ' + q + ' | ' + s);
    o.d.push({ x: +m[1], y: +m[2], g: say(m[3]), c: m[4] ? say(m[5]) : say(m[3]), k: !!m[4], t: m[6] ? +m[6] : 1 }); }
  if (o.z < 0) o.z = o.d.length; bellek.set(s, o); return o;
}

// ---- Hobby eğrisi (METAFONT): az düğümden akıcı eğri --------------------------------------------
const hf = (a, b) => (2 + Math.SQRT2 * (Math.sin(a) - Math.sin(b) / 16) * (Math.sin(b) - Math.sin(a) / 16) * (Math.cos(a) - Math.cos(b))) / (3 * (1 + 0.6180339887 * Math.cos(a) + 0.3819660113 * Math.cos(b)));
function parca(P, y0, y1, cik) { // P: düğümler, y0/y1: uç yönleri (radyan ya da null = serbest); cik: kübik parçalar
  const n = P.length - 1, d = [], a = [], ps = new Array(n + 1).fill(0), T = P.map(p => 1 / p.t); for (let k = 0; k < n; k++) { const dx = P[k + 1].x - P[k].x, dy = P[k + 1].y - P[k].y; d.push(Math.max(1e-6, Math.hypot(dx, dy))); a.push(Math.atan2(dy, dx)); }
  for (let k = 1; k < n; k++) ps[k] = nrm(a[k] - a[k - 1]); let th = new Array(n + 1).fill(0);
  if (n === 1 && y0 === null && y1 === null) { /* düz */ } else {
    const A = [], B = [], C = [], R = []; // üç köşegen
    if (y0 !== null) { A.push(0); B.push(1); C.push(0); R.push(nrm(y0 - a[0])); } else { const q = T[0], c = (3 - q) / (q * q) + 1 / q, e = 1 / q + (3 - q) / (q * q); A.push(0); B.push(c); C.push(e); R.push(-e * ps[1]); }
    for (let k = 1; k < n; k++) { const q = T[k - 1], w = T[k], Ak = q / (q * q * d[k - 1]), Bk = (3 - q) / (q * q * d[k - 1]), Ck = (3 - w) / (w * w * d[k]), Dk = w / (w * w * d[k]); A.push(Ak); B.push(Bk + Ck); C.push(Dk); R.push(-Bk * ps[k] - Dk * ps[k + 1]); }
    if (y1 !== null) { A.push(0); B.push(1); C.push(0); R.push(nrm(y1 - a[n - 1])); } else { const q = T[n - 1], e = 1 / q + (3 - q) / (q * q), c = (3 - q) / (q * q) + 1 / q; A.push(e); B.push(c); C.push(0); R.push(0); }
    for (let k = 1; k <= n; k++) { const m = A[k] / B[k - 1]; B[k] -= m * C[k - 1]; R[k] -= m * R[k - 1]; } th[n] = R[n] / B[n]; for (let k = n - 1; k >= 0; k--) th[k] = (R[k] - C[k] * th[k + 1]) / B[k];
  }
  for (let k = 0; k < n; k++) { const t = th[k], f = -ps[k + 1] - th[k + 1], r = Math.min(2.2, hf(t, f)) * d[k] * T[k], s = Math.min(2.2, hf(f, t)) * d[k] * T[k]; cik.push([P[k].x, P[k].y, P[k].x + r * Math.cos(a[k] + t), P[k].y + r * Math.sin(a[k] + t), P[k + 1].x - s * Math.cos(a[k] - f), P[k + 1].y - s * Math.sin(a[k] - f), P[k + 1].x, P[k + 1].y]); }
}
/** Düğüm zincirini kübiklere çevirir; yön verilmiş düğümler ve köşeler zinciri böler. */
export function egri(D) { const cik = []; let i = 0; const sabit = p => p.k || p.g !== null || p.c !== null; for (let j = 1; j < D.length; j++) if (j === D.length - 1 || sabit(D[j])) { parca(D.slice(i, j + 1), D[i].c === null ? null : D[i].c * RD, D[j].g === null ? null : D[j].g * RD, cik); i = j; } return cik; }
/** Kübikler -> sık noktalar. Ortak tampona yazar: { n, X, Y, S } ; S: noktanın düğüm sırası (kesirli). Bir sonraki çağrıya kadar geçerli. */
const TAMPON = { n: 0, X: new Float64Array(4096), Y: new Float64Array(4096), S: new Float64Array(4096) };
export function ornekle(K, ds) {
  let top = 1; const say = K.map(c => { const n = Math.max(2, Math.ceil((Math.hypot(c[2] - c[0], c[3] - c[1]) + Math.hypot(c[4] - c[2], c[5] - c[3]) + Math.hypot(c[6] - c[4], c[7] - c[5])) / ds)); top += n; return n; }), T = TAMPON;
  if (top > T.X.length) for (const a of ['X', 'Y', 'S']) T[a] = new Float64Array(top * 2); const { X, Y, S } = T; let j = 0;
  for (let k = 0; k < K.length; k++) { const c = K[k], n = say[k]; for (let i = k ? 1 : 0; i <= n; i++, j++) { const t = i / n, u = 1 - t, a = u * u * u, b = 3 * u * u * t, e = 3 * u * t * t, f = t * t * t; X[j] = a * c[0] + b * c[2] + e * c[4] + f * c[6]; Y[j] = a * c[1] + b * c[3] + e * c[5] + f * c[7]; S[j] = k + t; } }
  T.n = j; return T;
}

// ---- optik harf arası: iki harfin yan yüzleri arasındaki ortalama boşluk eşitlenir ---------------
const B0 = -0.8, BS = 27, BH = 0.1, DERIN = 0.30, agirlik = Float32Array.from({ length: BS }, (_, i) => { const y = B0 + (i + 0.5) * BH; return y > 0 && y < 1 ? 1 : y >= 1 ? 0.30 : 0.12; });
const yanlar = new Map();
export function yan(h) { // { sol, sag: bant uçları; kuy: çıkış kuyruğu dahil sağ; x0, x1 (x bölgesi) }
  let o = yanlar.get(h); if (o) return o; const sol = new Float32Array(BS).fill(9), sag = new Float32Array(BS).fill(-9), kuy = new Float32Array(BS).fill(-9);
  for (const v of [...h.v, ...(h.e || [])]) { const q = oku(v), { n, X, Y, S } = ornekle(egri(q.d), 0.03); for (let i = 0; i < n; i++) { const b = kis(Math.floor((Y[i] - B0) / BH), 0, BS - 1), govde = S[i] <= q.z - 1 + 1e-6; if (govde) { sol[b] = Math.min(sol[b], X[i]); sag[b] = Math.max(sag[b], X[i]); } kuy[b] = Math.max(kuy[b], X[i]); } }
  let x0 = 9, x1 = -9, X0 = 9, X1 = -9; for (let b = 0; b < BS; b++) { X0 = Math.min(X0, sol[b]); X1 = Math.max(X1, sag[b]); if (b >= 8 && b < 18) { x0 = Math.min(x0, sol[b]); x1 = Math.max(x1, sag[b]); } } if (x0 > 8) { x0 = X0; x1 = X1; } o = { sol, sag, kuy, x0, x1, X0, X1, K1: Math.max(...kuy) }; yanlar.set(h, o); return o;
}
/** A'nın kökeninden B'nin kökenine uzaklık. kelime: iki gövde arasında en az bu kadar boşluk (kelime arası) */
export function ara(A, B, hedef, enAz, kelime = 0) {
  const a = yan(A), b = yan(B); let t = 0, w = 0, m = -9; for (let i = 0; i < BS; i++) { const r = Math.max(a.sag[i], a.x1 - DERIN), l = Math.min(b.sol[i], b.x0 + DERIN); if (a.sag[i] < -8 && b.sol[i] > 8) continue; t += agirlik[i] * (Math.min(l, b.x0 + DERIN) - r); w += agirlik[i]; }
  let k = hedef - t / Math.max(1e-6, w); for (let i = 0; i < BS; i++) for (let j = Math.max(0, i - 1); j <= Math.min(BS - 1, i + 1); j++) { if (a.sag[i] > -8 && b.sol[j] < 8) m = Math.max(m, a.sag[i] - b.sol[j] + enAz); if (a.kuy[i] > -8 && b.sol[j] < 8) m = Math.max(m, a.kuy[i] - b.sol[j] + enAz * 0.45); }
  return Math.max(k, m, kelime ? Math.max(a.x1 - b.x0, a.X1 - b.X0 - 0.12, a.K1 - b.X0 - 0.26) + kelime : -9);
}

