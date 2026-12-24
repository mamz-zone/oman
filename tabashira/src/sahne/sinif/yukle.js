// varlik/sinif*.bin çözücüsü (bake/paketle.py yazar): deflate + fark süzgeci -> tipli diziler.
import * as THREE from 'three';
export async function ac(u8) {
  const b = new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()), n = new DataView(b.buffer).getUint32(0, true), j = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), t = 4 + n, d = {};
  for (const [ad, k] of Object.entries(j.d)) {
    const v = b.subarray(t + k.o, t + k.o + k.n);
    if (k.tur === 'f16') { const [m, c = 1] = k.boy, o = new Uint16Array(m * c), N = m * c; for (let q = 0; q < c; q++) { let s = 0; for (let i = 0, a = q * m, e = q; i < m; i++, a++, e += c) { const z = v[a] | v[N + a] << 8; s = (s + ((z >>> 1) ^ -(z & 1))) & 65535; o[e] = s; } } d[ad] = o; }
    else if (k.tur === 'h16') { const [Y, X, c] = k.boy, o = new Uint16Array(Y * X * c), N = Y * X; for (let q = 0; q < c; q++) for (let y = 0, a = q * N; y < Y; y++) for (let x = 0; x < X; x++, a++) { const z = v[a] | v[N * c + a] << 8, e = (y * X + x) * c + q, p = y ? (x ? o[e - X * c] + o[e - c] - o[e - X * c - c] : o[e - X * c]) : x ? o[e - c] : 0; o[e] = p + ((z >>> 1) ^ -(z & 1)); } d[ad] = o; }
    else if (k.tur === 'z32') { const m = k.boy[1], o = new Uint32Array(m); let s = 0; for (let i = 0; i < m; i++) { const z = v[i] | v[m + i] << 8 | v[2 * m + i] << 16; s += (z >>> 1) ^ -(z & 1); o[i] = s; } d[ad] = o; }
    else { const [c, m] = k.boy, o = new Uint8Array(m * c); for (let q = 0; q < c; q++) for (let i = 0; i < m; i++) o[i * c + q] = v[q * m + i]; d[ad] = o; }
  }
  return { ...j, d, k: j.d };
}
/** Geometri: position, nor (oktahedral), uv1 (metre) ya da uv2, mk (malzeme, tohum, kenar, ek) */
export function geo(v, ad) {
  const g = new THREE.BufferGeometry(), kP = v.k[ad + 'P'], kU = v.k[ad + 'U'], coz = (a, k) => { const c = k.boy[1], o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) { const q = i % c; o[i] = k.lo[q] + a[i] / 65535 * (k.hi[q] - k.lo[q]); } return o; };
  g.setAttribute('position', new THREE.BufferAttribute(coz(v.d[ad + 'P'], kP), 3)); g.setAttribute('nor', new THREE.BufferAttribute(v.d[ad + 'N'], 2, true)); g.setAttribute('uv1', new THREE.BufferAttribute(coz(v.d[ad + 'U'], kU), 2)); g.setAttribute('mk', new THREE.BufferAttribute(v.d[ad + 'K'], 4, true)); g.setIndex(new THREE.BufferAttribute(v.d[ad + 'F'], 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.6, 4.7), 8); return g;
}
const yarim = (() => { const f = new Float32Array(1), u = new Uint32Array(f.buffer); return x => { f[0] = x; const b = u[0], e = (b >>> 23 & 255) - 112, m = b & 0x7fffff; return e <= 0 ? (e < -10 ? 0 : ((m | 0x800000) >> (14 - e))) : e > 30 ? 0x7bff : e << 10 | m >> 13; }; })();
/** log2 kodlu ışığı yarım kayan sayıya çevirir (rgba) */
export function isikCoz(v, ad) { const a = v.d[ad], n = a.length / 3, o = new Uint16Array(n * 4), T = new Uint16Array(4096); for (let i = 0; i < 4096; i++) T[i] = yarim(i ? 2 ** (v.tab + i * v.adim) : 0); for (let i = 0; i < n; i++) { o[i * 4] = T[a[i * 3]]; o[i * 4 + 1] = T[a[i * 3 + 1]]; o[i * 4 + 2] = T[a[i * 3 + 2]]; o[i * 4 + 3] = 0x3c00; } return o; }
export function isikDoku(v, ad, en, boy, suz = THREE.LinearFilter) { let o = isikCoz(v, ad); if (o.length < en * boy * 4) { const b = new Uint16Array(en * boy * 4); b.set(o); o = b; } const t = new THREE.DataTexture(o, en, boy, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = suz; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t; }
