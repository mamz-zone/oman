// Ağ kurucu: bütün sokak geometrisi bununla kurulur. Saf JS (node'da da çalışır).
// Köşe: konum, normal, doku koordinatı (m), renk+malzeme (4 bayt), ek (4 bayt: tohum, kir, salınım, özel)
export const M = { ASFALT: 0, PARKE: 1, KALDIRIM: 2, SIVA: 3, KAPLAMA: 4, DOGRAMA: 5, TUGLA: 6, TAS: 7, KIREMIT: 8, KEPENK: 9, METAL: 10, BETON: 11, RIHTIM: 12, KUMAS: 13, TOPRAK: 14, KABUK: 15, CAMSI: 16, ISIK: 17, BOYA: 18, LASTIK: 19, KROM: 20, YAPRAK: 21, MOZAIK: 22, SUS: 23 };
const v3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nr = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const vk = { cik: v3, cap: cr, bir: nr };
export class Ag {
  constructor(ad = '', kap = 4096) { this.ad = ad; this.n = 0; this.m = 0; this.k = 0; this._kap(kap); this.I = new Uint32Array(kap * 3); this.mat = 0; this.renk = [200, 200, 200]; this.ek = [0, 0, 0, 0]; this.C = null; this.bol = 0; this.it = 0.012; }
  _kap(k) { const b = (T, w, e) => { const y = new T(k * w); if (e) y.set(e); return y; }; this.P = b(Float32Array, 3, this.P); this.N = b(Int8Array, 4, this.N); this.U = b(Float32Array, 2, this.U); this.R = b(Uint8Array, 4, this.R); this.E = b(Uint8Array, 4, this.E); this.k = k; }
  /** yerel çerçeve: o köken, U (sağ), V (yukarı), W (dışarı) */
  cer(o, U = [1, 0, 0], V = [0, 1, 0], W = [0, 0, 1]) { this.C = o ? { o, U, V, W } : null; return this; }
  boya(mat, r, ek) { this.mat = mat; if (r) this.renk = r; if (ek) this.ek = ek; return this; }
  dun(p) { const c = this.C; if (!c) return p; const { o, U, V, W } = c; return [o[0] + U[0] * p[0] + V[0] * p[1] + W[0] * p[2], o[1] + U[1] * p[0] + V[1] * p[1] + W[1] * p[2], o[2] + U[2] * p[0] + V[2] * p[1] + W[2] * p[2]]; }
  don(p) { const c = this.C; if (!c) return p; const { U, V, W } = c; return [U[0] * p[0] + V[0] * p[1] + W[0] * p[2], U[1] * p[0] + V[1] * p[1] + W[1] * p[2], U[2] * p[0] + V[2] * p[1] + W[2] * p[2]]; }
  /** yerel köşe ekle */
  nok(p, n, u, v) { if (this.n >= this.k) this._kap(this.k * 2); const i = this.n++, q = this.dun(p), m = this.don(n), l = Math.hypot(m[0], m[1], m[2]) || 1, a = i * 3, b = i * 4;
    this.P[a] = q[0]; this.P[a + 1] = q[1]; this.P[a + 2] = q[2]; this.N[b] = Math.round(m[0] / l * 127); this.N[b + 1] = Math.round(m[1] / l * 127); this.N[b + 2] = Math.round(m[2] / l * 127); this.N[b + 3] = 0; this.U[i * 2] = u; this.U[i * 2 + 1] = v;
    const r = this.renk, e = this.ek; this.R[b] = r[0]; this.R[b + 1] = r[1]; this.R[b + 2] = r[2]; this.R[b + 3] = this.mat; this.E[b] = e[0]; this.E[b + 1] = e[1]; this.E[b + 2] = e[2]; this.E[b + 3] = e[3]; return i; }
  uc(a, b, c) { if (this.m + 3 > this.I.length) { const y = new Uint32Array(this.I.length * 2); y.set(this.I); this.I = y; } this.I[this.m++] = a; this.I[this.m++] = b; this.I[this.m++] = c; }
  dort(a, b, c, d) { this.uc(a, b, c); this.uc(a, c, d); }
  /** a,b,c,d saat yönü tersine dörtgen (yerel). Doku: ab boyunca u, ad boyunca v (metre). bol: en uzun kenar */
  lev(a, b, c, d, { u0 = 0, v0 = 0, bol = this.bol, n = null } = {}) {
    n ||= nr(cr(v3(b, a), v3(d, a))); const lu = Math.max(Math.hypot(...v3(b, a)), Math.hypot(...v3(c, d))), lv = Math.max(Math.hypot(...v3(d, a)), Math.hypot(...v3(c, b))), nu = bol > 0 ? Math.max(1, Math.ceil(lu / bol - 0.01)) : 1, nv = bol > 0 ? Math.max(1, Math.ceil(lv / bol - 0.01)) : 1, i0 = this.n;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const s = i / nu, t = j / nv, p = [0, 1, 2].map(k => (a[k] * (1 - s) + b[k] * s) * (1 - t) + (d[k] * (1 - s) + c[k] * s) * t); this.nok(p, n, u0 + s * lu, v0 + t * lv); }
    const w = nu + 1; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = i0 + j * w + i; this.dort(q, q + 1, q + w + 1, q + w); } }
  /** eksenlere dik kutu. y: çizilecek yüzler (1:+u 2:-u 4:+v 8:-v 16:+w 32:-w) */
  kutu(u0, u1, v0, v1, w0, w1, y = 63, bol = this.bol) { const o = { bol };
    if (y & 16) this.lev([u0, v0, w1], [u1, v0, w1], [u1, v1, w1], [u0, v1, w1], { ...o, u0, v0 });
    if (y & 32) this.lev([u1, v0, w0], [u0, v0, w0], [u0, v1, w0], [u1, v1, w0], { ...o, u0: -u1, v0 });
    if (y & 1) this.lev([u1, v0, w1], [u1, v0, w0], [u1, v1, w0], [u1, v1, w1], { ...o, u0: -w1, v0 });
    if (y & 2) this.lev([u0, v0, w0], [u0, v0, w1], [u0, v1, w1], [u0, v1, w0], { ...o, u0: w0, v0 });
    if (y & 4) this.lev([u0, v1, w1], [u1, v1, w1], [u1, v1, w0], [u0, v1, w0], { ...o, u0, v0: -w1 });
    if (y & 8) this.lev([u0, v0, w0], [u1, v0, w0], [u1, v0, w1], [u0, v0, w1], { ...o, u0, v0: w0 }); }
  /** iki nokta arası boru (kesik koni) */
  cub(p, q, r0, r1 = r0, k = 6, kapak = false) { const t = nr(v3(q, p)), a = nr(cr(Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], t)), b = cr(t, a), L = Math.hypot(...v3(q, p)), i0 = this.n;
    for (let i = 0; i <= k; i++) { const f = i / k * Math.PI * 2, c = Math.cos(f), s = Math.sin(f), n = [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s]; this.nok([p[0] + n[0] * r0, p[1] + n[1] * r0, p[2] + n[2] * r0], n, i / k * 6.283 * r0, 0); this.nok([q[0] + n[0] * r1, q[1] + n[1] * r1, q[2] + n[2] * r1], n, i / k * 6.283 * r0, L); }
    for (let i = 0; i < k; i++) { const g = i0 + i * 2; this.dort(g, g + 2, g + 3, g + 1); } if (kapak) for (const [c, r, y] of [[p, r0, -1], [q, r1, 1]]) if (r > 1e-4) { const m = this.n, nn = t.map(x => x * y); this.nok(c, nn, 0, 0); for (let i = 0; i <= k; i++) { const f = i / k * Math.PI * 2 * y, co = Math.cos(f), si = Math.sin(f); this.nok([c[0] + (a[0] * co + b[0] * si) * r, c[1] + (a[1] * co + b[1] * si) * r, c[2] + (a[2] * co + b[2] * si) * r], nn, co * r, si * r); if (i) this.uc(m, m + i, m + i + 1); } } }
  /** noktalardan geçen boru */
  boru(p, r, k = 6) { const n = p.length, i0 = this.n; let a = null, L = 0; for (let i = 0; i < n; i++) { const t = nr(v3(p[Math.min(n - 1, i + 1)], p[Math.max(0, i - 1)])); if (!a) a = nr(cr(Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], t)); else { const d = a[0] * t[0] + a[1] * t[1] + a[2] * t[2]; a = nr([a[0] - t[0] * d, a[1] - t[1] * d, a[2] - t[2] * d]); } const b = cr(t, a), rr = typeof r === 'function' ? r(i / (n - 1)) : r; if (i) L += Math.hypot(...v3(p[i], p[i - 1]));
      for (let j = 0; j <= k; j++) { const f = j / k * Math.PI * 2, c = Math.cos(f), s = Math.sin(f), m = [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s]; this.nok([p[i][0] + m[0] * rr, p[i][1] + m[1] * rr, p[i][2] + m[2] * rr], m, j / k * 6.283 * rr, L); } }
    const w = k + 1; for (let i = 0; i < n - 1; i++) for (let j = 0; j < k; j++) { const q = i0 + i * w + j; this.dort(q, q + 1, q + w + 1, q + w); } }
  /** dönel gövde: profil [[r, h], ...] (aşağıdan yukarı), merkez c, eksen yerel V */
  donel(c, prof, k = 12, { egik = 0 } = {}) { const n = prof.length, i0 = this.n; let L = 0; for (let i = 0; i < n; i++) { const a = prof[Math.max(0, i - 1)], b = prof[Math.min(n - 1, i + 1)]; let dr = b[0] - a[0], dh = b[1] - a[1]; const l = Math.hypot(dr, dh) || 1; dr /= l; dh /= l; if (i) L += Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]); void egik;
      for (let j = 0; j <= k; j++) { const f = j / k * Math.PI * 2, co = Math.cos(f), si = Math.sin(f); this.nok([c[0] + co * prof[i][0], c[1] + prof[i][1], c[2] - si * prof[i][0]], [co * dh, -dr, -si * dh], j / k * 6.283 * Math.max(0.02, prof[i][0]), L); } }
    const w = k + 1; for (let i = 0; i < n - 1; i++) for (let j = 0; j < k; j++) { const q = i0 + i * w + j; this.dort(q, q + 1, q + w + 1, q + w); } }
  /** keskin köşeli dönel gövde: her parça ayrı normal */
  donelK(c, prof, k = 12) { for (let i = 0; i < prof.length - 1; i++) this.donel(c, [prof[i], prof[i + 1]], k); }
  /** düzlem çokgeni (u,v) w0..w1 arası kalınlaştır. p saat yönü tersine; dışbükey değilse ucgen listesi verilir */
  cek(p, w0, w1, { on = true, arka = true, yan = true, ucg = null } = {}) { const n = p.length; ucg ||= ucgenle(p);
    if (on) { const i = this.n; for (const q of p) this.nok([q[0], q[1], w1], [0, 0, 1], q[0], q[1]); for (const [a, b, c] of ucg) this.uc(i + a, i + b, i + c); }
    if (arka) { const i = this.n; for (const q of p) this.nok([q[0], q[1], w0], [0, 0, -1], -q[0], q[1]); for (const [a, b, c] of ucg) this.uc(i + a, i + c, i + b); }
    if (yan) { let L = 0; for (let k = 0; k < n; k++) { const a = p[k], b = p[(k + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue; this.lev([a[0], a[1], w1], [a[0], a[1], w0], [b[0], b[1], w0], [b[0], b[1], w1], { u0: 0, v0: L, bol: 0, n: [(b[1] - a[1]) / l, -(b[0] - a[0]) / l, 0] }); L += l; } } }
  bitir() { return { ad: this.ad, n: this.n, m: this.m, P: this.P.slice(0, this.n * 3), N: this.N.slice(0, this.n * 4), U: this.U.slice(0, this.n * 2), R: this.R.slice(0, this.n * 4), E: this.E.slice(0, this.n * 4), I: this.I.slice(0, this.m) }; }
}
/** kulak kesme (küçük çokgenler için) */
export function ucgenle(p) { const n = p.length, V = [...Array(n).keys()], o = []; const alan = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); let g = 0; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; g += a[0] * b[1] - b[0] * a[1]; } if (g < 0) V.reverse(); let say = 0;
  while (V.length > 3 && say++ < 2000) { let kes = false; for (let i = 0; i < V.length; i++) { const a = V[(i + V.length - 1) % V.length], b = V[i], c = V[(i + 1) % V.length]; if (alan(p[a], p[b], p[c]) <= 1e-12) continue; let ic = false; for (const q of V) if (q !== a && q !== b && q !== c && alan(p[a], p[b], p[q]) >= 0 && alan(p[b], p[c], p[q]) >= 0 && alan(p[c], p[a], p[q]) >= 0) { ic = true; break; } if (ic) continue; o.push([a, b, c]); V.splice(i, 1); kes = true; break; } if (!kes) break; }
  if (V.length === 3) o.push(V); return g < 0 ? o.map(t => [t[0], t[2], t[1]].reverse()) : o; }
