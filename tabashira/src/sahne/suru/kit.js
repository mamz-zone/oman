// Tebeşir çizim takımı: gökteki dev çizimlerin çizgilerini ve "parmakla sürülmüş" yüzeylerini biriktirir.
// Saf JS (three.js'e bağlı değil); ölçüler metre, zaman nesnenin kendi 0..1 çizim zamanı.
export const KOPUK = 1e9;                                             // çizgiler arasındaki kopuş işareti
export const rastgele = tohum => { let a = tohum >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const mix = (a, b, t) => a + (b - a) * t;
export const v3 = { ek: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cik: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], nok: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cap: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], boy: a => Math.hypot(a[0], a[1], a[2]), bir: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, kar: (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)] };
/** Büyüyen Float32 dizisi */
class Dizi { constructor(n = 4096) { this.d = new Float32Array(n); this.n = 0; } it4(a, b, c, e) { if (this.n + 4 > this.d.length) { const y = new Float32Array(this.d.length * 2); y.set(this.d); this.d = y; } const d = this.d; let n = this.n; d[n++] = a; d[n++] = b; d[n++] = c; d[n++] = e; this.n = n; } al() { return this.d.slice(0, this.n); } }
export class Kit {
  constructor(tohum = 1) { this.a = new Dizi(1 << 16); this.b = new Dizi(1 << 16); this.mp = []; this.mn = []; this.mu = []; this.mt = []; this.ix = []; this.R = rastgele(tohum * 7919 + 13); this.o = { kal: 1, k: 1, t0: 0, t1: 1, parca: 0, titre: 0, dalga: 40, uc: 1 }; this.sayi = 0; }
  /** Varsayılanları değiştirir (sonraki çizgilerin hepsi için) */
  ayar(o) { Object.assign(this.o, o); return this; }
  r(a = 1, b = null) { return b === null ? this.R() * a : a + (b - a) * this.R(); }
  g(s = 1) { return (this.R() + this.R() + this.R() - 1.5) / 1.5 * s; }
  /** Çizgi. p: [[x,y,z],...]; kal m; k parlaklık; t0,t1 çizilme aralığı; titre el titremesi (m); uc: uçlarda basınç azalması; kf(nokta,u): nokta başına parlaklık çarpanı */
  cizgi(p, o = {}) {
    const { kal, k, t0, t1, parca, titre, dalga, uc, kf } = { ...this.o, ...o }, n = p.length; if (n < 2) return this; let S = 0; const s = new Float64Array(n); for (let i = 1; i < n; i++) { S += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2]); s[i] = S; } if (S < 1e-6) return this;
    const f = [0, 1, 2, 3, 4, 5].map(() => this.R() * 6.283), w = 6.283 / dalga, ofs = this.R() * 900; this.a.it4(p[0][0], p[0][1], p[0][2], KOPUK); this.b.it4(0, 0, parca, 0); this.sayi++;
    for (let i = 0; i < n; i++) { const u = s[i] / S, z = s[i] * w, e = titre; let x = p[i][0], y = p[i][1], q = p[i][2]; if (e) { x += e * (Math.sin(z + f[0]) * 0.6 + Math.sin(z * 2.7 + f[1]) * 0.4); y += e * (Math.sin(z * 1.13 + f[2]) * 0.6 + Math.sin(z * 2.3 + f[3]) * 0.4); q += e * 0.5 * Math.sin(z * 0.9 + f[4]); }
      const bas = uc ? 0.55 + 0.45 * Math.min(1, Math.min(u, 1 - u) * S / (kal * 5) + 0.15) : 1; this.a.it4(x, y, q, t0 + (t1 - t0) * u); this.b.it4(kal * (0.92 + 0.08 * Math.sin(z * 1.7 + f[5])) * (0.7 + 0.3 * bas), k * bas * (kf ? kf(p[i], u) : 1), parca, ofs + s[i]); }
    return this;
  }
  /** f(0..1) eğrisi */
  egri(f, n, o) { const p = []; for (let i = 0; i <= n; i++) p.push(f(i / n)); return this.cizgi(p, o); }
  /** a-b doğrusu; uzunsa titreme için bölünür */
  duz(a, b, o = {}) { const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), t = o.titre ?? this.o.titre, n = t ? Math.max(1, Math.min(24, Math.ceil(L / 14))) : (o.bol || 1); const p = []; for (let i = 0; i <= n; i++) p.push(v3.kar(a, b, i / n)); return this.cizgi(p, o); }
  /** Kapalı eğriyi "bol" parçaya ayırıp aynı anda çizdirir (her parçanın başında bir tebeşir var). tas: uçta taşma (radyan benzeri 0..1 payı) */
  halka(f, n, { bol = 1, tas = 0.02, bas = null, ...o } = {}) { const b0 = bas ?? this.R(); for (let j = 0; j < bol; j++) { const m = Math.max(3, Math.ceil(n / bol)), p = []; for (let i = 0; i <= m; i++) p.push(f(((b0 + (j + i / m * (1 + tas * bol)) / bol) % 1 + 1) % 1)); this.cizgi(p, o); } return this; }
  /** Yüzey ızgarası: f(u,v) -> nokta. t(u,v): belirme zamanı; mu,mv: doku ölçüsü (m); keskin normaller için ayrı yüzeyler kullan */
  yuzey(f, nu, nv, { parca = this.o.parca, t = 0, mu = 1, mv = 1, ton = 1 } = {}) {
    const b = this.mp.length / 3, T = typeof t === 'function' ? t : () => t, h = 1e-3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v), a = Math.min(1 - h, Math.max(h, u)), c = Math.min(1 - h, Math.max(h, v)), du = v3.cik(f(a + h, c), f(a - h, c)), dv = v3.cik(f(a, c + h), f(a, c - h)); const n = v3.bir(v3.cap(du, dv)); this.mp.push(p[0], p[1], p[2]); this.mn.push(n[0], n[1], n[2]); this.mu.push(u * mu, v * mv, typeof ton === 'function' ? ton(u, v, p) : ton); this.mt.push(T(u, v), parca); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const p = b + j * (nu + 1) + i, q = p + nu + 1; this.ix.push(p, p + 1, q, p + 1, q + 1, q); }
    return this;
  }
  /** Dörtgen yüz */
  dort(a, b, c, d, o = {}) { const n = o.n || 1; return this.yuzey((u, v) => v3.kar(v3.kar(a, b, u), v3.kar(d, c, u), v), n, n, { mu: v3.boy(v3.cik(b, a)), mv: v3.boy(v3.cik(d, a)), ...o }); }
  bitir() { this.a.it4(0, 0, 0, KOPUK); this.b.it4(0, 0, 0, 0); return { A: this.a.al(), B: this.b.al(), n: this.a.n / 4, mp: new Float32Array(this.mp), mn: new Float32Array(this.mn), mu: new Float32Array(this.mu), mt: new Float32Array(this.mt), idx: new Uint32Array(this.ix), nM: this.mp.length, sayi: this.sayi }; }
}
// ---- 4x4 matris (sütun sıralı, WebGL düzeni) ----
export const m4 = {
  bir: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  car: (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  tas: (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
  olc: (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1],
  dx: a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; },
  dy: a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; },
  dz: a => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; },
  zin: (...m) => m.reduce((a, b) => m4.car(a, b)),
};
