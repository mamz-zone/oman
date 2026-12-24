// Dökülüş: her tane bir harfin üstünde durur, kopma dalgası geçince düşer. Hepsi kapalı form: (T) -> yer.
// Ayrıca: yazılırken uçuşan toz, doruktaki toz fırtınası, huzmede düşen hacimli perde.
import { AKC } from '../../cekirdek/tema.js';
import * as THREE from 'three';
import { SINIF as S, SIRA, SIRALAR, MASA } from '../../cekirdek/dunya.js';
import { YAZILAR } from '../../cekirdek/yazilar.js';
import { Z } from '../../cekirdek/plan.js';
import { YUZ, YUZ_ISARET as YI, satirda, DUR } from './satirlar.js';
export const DOK = Z('arpa', 0);
// Kopma anı (arpa içi saniye). JS ve GLSL aynı formül: tavan yama yama bırakır, duvarda dalga yukarıdan aşağı iner.
const dal = (a, c) => 0.5 + 0.25 * (Math.sin(a * 1.7 + c * 0.9 + 0.6) + Math.sin(c * 2.3 - a * 1.1 + 2.1));
export const kopma = (x, y, z, ny) => ny < -0.5 ? 0.32 + 0.045 * Math.hypot(x - 0.4, z - 1.2) + 0.62 * dal(x, z) : 0.50 + (3.3 - y) * 0.27 + 0.34 * dal((x + z) * 1.3, y * 0.8);
/** Satırın ve kelimenin kendi gecikmesi: kimi satır direnir, kimi hemen bırakır */
export const kopS = (faz, k) => 0.42 * (faz - 0.5) + 0.13 * Math.sin(k * 0.95 + faz * 50) * Math.sin(k * 0.37 + faz * 21);
export const kopmaGLSL = `const float DOK = ${DOK.toFixed(4)}; float kopS(float faz, float k){ return 0.42*(faz-0.5) + 0.13*sin(k*0.95 + faz*50.0)*sin(k*0.37 + faz*21.0); }
  float dalK(float a, float c){ return 0.5 + 0.25*(sin(a*1.7 + c*0.9 + 0.6) + sin(c*2.3 - a*1.1 + 2.1)); }
  float kopma(vec3 p, float ny){ return ny < -0.5 ? 0.32 + 0.045*length(p.xz - vec2(0.4,1.2)) + 0.62*dalK(p.x, p.z) : 0.50 + (3.3 - p.y)*0.27 + 0.34*dalK((p.x + p.z)*1.3, p.y*0.8); }`;
const G9 = 9.81;
const savur = (x, y, z, a, r1, r2, o) => { const g = 1 - Math.exp(-a * 1.1); o[0] = (0.060 * (Math.sin(x * 1.9 + z * 1.3 + a * 1.5 + 1) + 0.5 * Math.sin(z * 3.7 - a * 2.1 + y * 2)) + (r1 - 0.5) * 0.24 * a) * g; o[1] = (0.060 * (Math.sin(z * 1.7 - x * 1.1 + a * 1.3 + 4) + 0.5 * Math.sin(x * 3.1 + a * 2.3 + y * 2.3)) + (r2 - 0.5) * 0.24 * a) * g; return o; };
const savurGLSL = `vec2 savur(vec3 p, float a, vec2 r){ float g = 1.0 - exp(-a*1.1); return (0.060*vec2(sin(p.x*1.9+p.z*1.3+a*1.5+1.0) + 0.5*sin(p.z*3.7-a*2.1+p.y*2.0), sin(p.z*1.7-p.x*1.1+a*1.3+4.0) + 0.5*sin(p.x*3.1+a*2.3+p.y*2.3)) + (r-0.5)*0.24*a)*g; }`;

/** Dikine bakınca altta ne var: sıra, oturak, masa ya da zemin (m) */
const ayak = SIRALAR.map(s => ({ x: s.x, z: s.z, c: Math.cos(s.aci), n: Math.sin(s.aci) })), OZ = SIRA.boy + SIRA.oturakAra, YW = SIRA.en / 2;
export function altta(x, z, pay = 0) {
  if (Math.abs(x - MASA.x) < MASA.en / 2 + pay && Math.abs(z - MASA.z) < MASA.boy / 2 + pay) return MASA.yuk;
  for (const s of ayak) { const dx = x - s.x, dz = z - s.z; if (dx > 0.75 || dx < -0.75 || dz > 1 || dz < -0.15) continue; const lx = dx * s.c - dz * s.n, lz = dx * s.n + dz * s.c; if (Math.abs(lx) > YW + pay) continue; if (lz > -pay && lz < SIRA.boy + pay) return SIRA.yuk; if (lz > OZ - pay && lz < OZ + SIRA.oturakBoy + pay) return SIRA.oturakYuk; }
  return 0;
}
/** Zemine gökten toz düşer mi: sıraların altı temiz kalır (0..1), dokuda */
export function ayakIzi() {
  const w = 256, h = 300, a = new Float32Array(w * h), t = new Uint8Array(w * h), hx = (S.x1 - S.x0) / w, hz = S.z1 / h; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) a[j * w + i] = altta(S.x0 + (i + 0.5) * hx, (j + 0.5) * hz) > 0 ? 0 : 1;
  for (let tur = 0; tur < 2; tur++) { const c = a.slice(); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let s = 0, n = 0; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const x = i + p, y = j + q; if (x < 0 || y < 0 || x >= w || y >= h) continue; s += c[y * w + x]; n++; } a[j * w + i] = s / n; } }
  for (let i = 0; i < a.length; i++) t[i] = Math.round(a[i] * 255); const d = new THREE.DataTexture(t, w, h, THREE.RedFormat); d.minFilter = d.magFilter = THREE.LinearFilter; d.unpackAlignment = 1; d.needsUpdate = true; return d;
}
const HARMAN = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
// tanenin ekrandaki yeri, boyu ve payı: ufaksa payı azalır, odak dışındaysa yuvarlak bir bulanıklık olur. uMer: mercek çapı (m), odak (m).
// uKay: filmde alt örneğin mercek üstündeki kayması; tane bundan muaf tutulur (bulanıklığı kendi çizer), yoksa küme küme nokta görünür.
const TANE_VS = `flat out float yus; uniform float uPiksel; uniform vec2 uMer, uKay; float tane(vec3 p, float cap, out float pay){ vec4 c = viewMatrix*vec4(p, 1.0); gl_Position = projectionMatrix*c; float d = max(-c.z, 0.05), f = 1.0/d - 1.0/uMer.y; gl_Position.xy += vec2(projectionMatrix[0][0], projectionMatrix[1][1])*uKay*f*gl_Position.w;
  float px = cap/(d*uPiksel), yay = uMer.x*abs(f)/uPiksel, boy = max(length(vec2(px, yay)), 1.25); pay = min(1.0, px*px/(boy*boy))*smoothstep(0.25, 1.1, -c.z); yus = smoothstep(3.0, 9.0, boy); return min(boy, 240.0); }
  bool gorunmez(float pay){ vec2 c = abs(gl_Position.xy); return pay < 0.0015 || max(c.x, c.y) > gl_Position.w*1.12; }`;   // kadraj dışındaki tane ışık aramadan elenir
const TANE_FS = `precision highp float; flat in vec4 renk; flat in float yus; out vec4 o; void main(){ vec2 k = gl_PointCoord*2.0-1.0; float r = dot(k,k), a = mix(1.0 - smoothstep(0.62, 1.04, r), max(0.0, 1.0 - r)*(1.0 + 0.55*r), yus); if(a <= 0.0) discard; o = renk*a; }`;
const nokta = (A, boy, ozel, m, no) => { const g = new THREE.BufferGeometry(), ib = new THREE.InterleavedBuffer(A, boy); for (const [ad, n, k] of ozel) g.setAttribute(ad, new THREE.InterleavedBufferAttribute(ib, n, k)); const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = no; return o; };

/** Bir sayfa satırının (s) üstünde rastgele bir mürekkep noktası; x: satır boyunca m, y: tabandan m. Yoksa null */
function murekkep(R, sayfa, s, akma, uzun) { const sp = sayfa.satir[s.sat], nk = sp.nokta, j = Math.floor(R() * nk.length / 2), X0 = ((((nk[j * 2] - s.s0 - s.akis * akma / s.boy) % sp.per) + sp.per) % sp.per) * s.boy; if (X0 > uzun) return null; const tur = Math.floor((uzun - X0) / (sp.per * s.boy)) + 1; return [X0 + Math.floor(R() * tur) * sp.per * s.boy, nk[j * 2 + 1] * s.boy]; }

/** Dökülen taneler. akSon: durduktan sonraki toplam akış (m) */
export function tozKur(b, sayfa, L, { akSon, ISIK, U, sayi = 1100000 }) {
  const R = b.yazi.rastgele(7331), A = new Float32Array(sayi * 8), sv = [0, 0]; let n = 0;
  const koy = (x, y, z, ny, td, iriOlasi = 0.035) => {
    const vt = 0.75 + 1.55 * Math.pow(R(), 1.4) + (R() < 0.08 ? 0.9 : 0), tau = vt / G9, r1 = R(), r2 = R(); let yer = 0, a = 0;
    for (let i = 0; i < 2; i++) { a = Math.max(0.05, (y - yer) / vt + tau); savur(x, y, z, a, r1, r2, sv); const alt = altta(x + sv[0], z + sv[1]); if (alt < y - 0.02) yer = alt; } a = Math.max(0.05, (y - yer) / vt + tau);
    const q = R(), boy = q < iriOlasi ? 1.9 + 1.8 * R() * R() : q < 0.35 ? 1.1 + 0.7 * R() : 0.55 + 0.5 * R(); A.set([x, y, z, td, a, vt, boy, Math.floor(r1 * 255) + Math.floor(r2 * 255) * 256], n * 8); n++;
  };
  // satırların payı: yakın ve görünür olan daha çok tane bırakır
  const pt = [0, 0, 0], pay = L.map(s => { const m = satirda(s, s.len / 2, 0, [0, 0, 0]); let w = s.len * s.boy; if (s.yuz === YUZ.zemin || s.yuz === YUZ.tabla || s.yuz === YUZ.oturak || s.yuz === YUZ.cam) return 0; if (s.yuz === YUZ.tavan) w *= m[2] > 7.4 ? 0 : 1.7; if (s.yuz === YUZ.kenar) w *= 1.5; if (s.yuz === YUZ.arka) w *= 1.6; return w; });
  const top = pay.reduce((a, c) => a + c, 0), ana = Math.floor(sayi * 0.86);
  L.forEach((s, k) => { const kac = Math.round(pay[k] / top * ana), ny = s.yay ? -1 : YI * (s.u.z * s.v.x - s.u.x * s.v.z);
    for (let i = 0, dene = 0; i < kac && n < sayi && dene < kac * 40; dene++) { const m = murekkep(R, sayfa, s, akSon, s.len); if (!m) continue; i++; satirda(s, m[0], m[1], pt); const [px, py, pz] = pt; if (pz > 7.6 || pz < 0 || px < S.x0 || px > S.x1) continue; koy(px, py, pz, ny, Math.max(0.12, kopma(px, py, pz, ny) + kopS(s.faz, m[0] / s.boy)) + 0.05 + 0.30 * R() * R()); } });
  // ortadaki soru (tahtadaki sözlerin tozunu tahta modülü döker)
  const sozler = YAZILAR.filter(y => y.id === 'okudun'), kalan = sayi - n; const uz = sozler.map(y => { let l = 0; for (const v of y.dizi.vurus) for (let j = 1; j < v.x.length; j++) l += Math.hypot(v.x[j] - v.x[j - 1], v.y[j] - v.y[j - 1]); return l * y.kalin * (y.id === 'okudun' ? 3.6 : 1); }), ut = uz.reduce((a, c) => a + c, 0);
  sozler.forEach((y, k) => { const kac = Math.floor(kalan * uz[k] / ut), par = []; for (const v of y.dizi.vurus) for (let j = 1; j < v.x.length; j++) par.push([v.x[j - 1], v.y[j - 1], v.x[j], v.y[j], Math.hypot(v.x[j] - v.x[j - 1], v.y[j] - v.y[j - 1])]); let t = 0; const birik = par.map(p => t += p[4]), soru = y.id === 'okudun';
    for (let i = 0; i < kac && n < sayi; i++) { const h = R() * t; let a = 0, c = par.length - 1; while (a < c) { const m = (a + c) >> 1; birik[m] < h ? a = m + 1 : c = m; } const p = par[a], f = R(), w = (R() + R() - 1) * y.kalin * 0.52, dx = (p[2] - p[0]) / Math.max(1e-6, p[4]), dy = (p[3] - p[1]) / Math.max(1e-6, p[4]), x = p[0] + (p[2] - p[0]) * f - dy * w, yy = p[1] + (p[3] - p[1]) * f + dx * w; koy(x, yy, y.d.o.z + 0.001, 0, (soru ? Z('arpa', 1.02) + 0.80 * R() : Z('arpa', 0.95) + (2.3 - yy) * 0.2 + 0.35 * R()) - DOK, soru ? 0.02 : 0.05); } });
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, ...HARMAN, vertexShader: `precision highp float; precision highp int; in float td; in vec4 ek; uniform float uT, uSonum; ${b.isikGLSL} ${ISIK} ${kopmaGLSL} ${savurGLSL} ${TANE_VS} flat out vec4 renk;
      void main(){ float a = uT - DOK - td; if(a <= 0.0 || a > ek.x + 0.75){ gl_Position = vec4(2.0,2.0,2.0,1.0); gl_PointSize = 1.0; yus = 0.0; renk = vec4(0.0); return; }
        float inis = ek.x, vt = ek.y, tau = vt/9.81, al = min(a, inis); vec2 r = vec2(mod(ek.w, 256.0), floor(ek.w/256.0))/255.0; vec3 p = position; p.xz += savur(position, al, r); p.y -= vt*(al - tau*(1.0-exp(-al/tau)));
        float pay; gl_PointSize = tane(p, ek.z*0.001, pay); if(gorunmez(pay)){ gl_Position = vec4(2.0,2.0,2.0,1.0); renk = vec4(0.0); return; } float gn = gunesHizli(p);
        vec3 E = gRenk*gGun*gn*0.36 + ortam(p, vec3(0.62,0.18,0.76)) + uKar*vec3(0.86,1.0,0.95)*(0.10 + 0.55*gn); pay *= (1.0 - smoothstep(0.1, 0.7, a - inis))*uSonum; renk = vec4(${AKC}*E*pay, pay); }`, fragmentShader: TANE_FS });
  return { ag: nokta(A.subarray(0, n * 8), 8, [['position', 3, 0], ['td', 1, 3], ['ek', 4, 4]], m, 8), n };
}

/** Yazılırken uçuşan toz ve doruktaki fırtına: satır akarken yana savrulur, yazı durunca sessizlikte yere iner */
export function ucusanToz(b, sayfa, L, { akis, ISIK, U, yazan = 130000, firtina = 260000 }) {
  const R = b.yazi.rastgele(991), BOY = 12, A = new Float32Array((yazan + firtina) * BOY), pt = [0, 0, 0], p2 = [0, 0, 0]; let n = 0;
  const koy = (s, x, T0, itme, yakin) => { satirda(s, x, s.boy * (0.2 + R()), pt); satirda(s, x + 0.01, s.boy * 0.5, p2); let ux = p2[0] - pt[0], uy = 0, uz = p2[2] - pt[2]; const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l; const [px, py, pz] = pt; if (pz < 0 || pz > 8.6 || Math.abs(px) > 4) return; const nx = s.yay ? 0 : YI * (s.u.y * s.v.z - s.u.z * s.v.y), ny = s.yay ? -1 : YI * (s.u.z * s.v.x - s.u.x * s.v.z), nz = s.yay ? 0 : YI * (s.u.x * s.v.y - s.u.y * s.v.x);
    const h = itme * (0.4 + 1.2 * R()), c = 0.15 + 0.5 * R() * yakin, vx = ux * h + nx * c + (R() - 0.5) * 0.35, vy = ny * c + (R() - 0.35) * 0.5, vz = uz * h + nz * c + (R() - 0.5) * 0.35, vt = 0.35 + 0.95 * R() * R(), td = 0.38, ex = px + vx * td, ey = Math.min(3.28, py + vy * td), ez = pz + vz * td, alt = altta(ex, ez), yer = alt < ey ? alt : 0, inis = Math.max(0.2, (ey - yer) / vt + 0.1), q = R();
    A.set([px + nx * 0.004, py + ny * 0.004, pz + nz * 0.004, T0 - DOK, vx, vy, vz, inis, vt, q < 0.04 ? 1.7 + 1.2 * R() : 0.6 + 0.7 * R(), R(), R()], n * BOY); n++; };
  // yazım tozu: ucun geçtiği anda
  const gunduz = L.filter(s => s.t0 < Z('taskin', 9.3) && s.yuz !== YUZ.cam && !(s.yuz === YUZ.tavan && s.o.z > 9)), wt = gunduz.map(s => s.len * Math.pow(0.5, Math.max(0, s.t0 - Z('taskin', 5)) * 0.55)), W = wt.reduce((a, c) => a + c, 0);
  gunduz.forEach((s, k) => { const kac = Math.round(wt[k] / W * yazan); for (let i = 0; i < kac && n < yazan; i++) { const f = R(); koy(s, f * s.len, s.t0 + f * s.sure, 0.35, 0.5); } });
  // fırtına: akış hızlandıkça her satırdan
  const F0 = Z('taskin', 9.3), agir = L.filter(s => s.yuz !== YUZ.cam && s.yuz !== YUZ.tahta), wf = agir.map(s => s.len), WF = wf.reduce((a, c) => a + c, 0); let bir = 0, k = 0;
  for (let i = 0; i < firtina; i++) { const h = (i + R()) / firtina * WF; while (k < agir.length - 1 && bir + wf[k] < h) bir += wf[k++]; const s = agir[k], T0 = F0 + (DUR - F0) * Math.pow(R(), 0.55); koy(s, R() * s.len, T0, -Math.min(3.6, 0.30 * akis(T0)[1]), 1); }
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, ...HARMAN, vertexShader: `precision highp float; precision highp int; in float td; in vec4 hz, ek; uniform float uT; ${b.isikGLSL} ${ISIK} ${savurGLSL} ${TANE_VS} flat out vec4 renk;
      void main(){ float a = uT - ${DOK.toFixed(4)} - td, inis = hz.w; if(a <= 0.0 || a > inis + 0.6){ gl_Position = vec4(2.0,2.0,2.0,1.0); gl_PointSize = 1.0; yus = 0.0; renk = vec4(0.0); return; }
        float al = min(a, inis), s = 1.0 - exp(-al/0.38); vec3 p = position + hz.xyz*0.38*s; p.xz += savur(position, al, ek.zw)*0.8; p.y -= ek.x*(al - 0.12*(1.0-exp(-al/0.12)));
        float pay; gl_PointSize = tane(p, ek.y*0.001, pay); if(gorunmez(pay)){ gl_Position = vec4(2.0,2.0,2.0,1.0); renk = vec4(0.0); return; } float gn = gunesHizli(p);
        vec3 E = gRenk*gGun*gn*0.36 + ortam(p, vec3(0.62,0.18,0.76)) + uKar*vec3(0.90,1.0,0.95)*(0.50 + 2.4*gn)*mix(1.0, 0.40, uSoru); pay *= smoothstep(0.0, 0.05, a)*(1.0 - smoothstep(0.0, 0.6, a - inis)); renk = vec4(${AKC}*E*pay, pay); }`, fragmentShader: TANE_FS });
  return { ag: nokta(A.subarray(0, n * BOY), BOY, [['position', 3, 0], ['td', 1, 3], ['hz', 4, 4], ['ek', 4, 8]], m, 8), n };
}

/** Huzmenin içinde düşen perde: kameraya dik dilimler, her biri ışığı kendi derinliğinde arar. Taneden ince tozun kütlesi. */
export function perdeKur(b, { U, dilim = 26 }) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('kat', new THREE.InstancedBufferAttribute(Float32Array.from({ length: dilim }, (_, i) => dilim - 1 - i), 1)); g.instanceCount = dilim; const D0 = 0.8, D1 = 8.6, q = Math.pow(D1 / D0, 1 / dilim);
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `in float kat; out vec3 wp; flat out vec2 dk; void main(){ float d = ${D0.toFixed(3)}*pow(${q.toFixed(6)}, kat + 0.5); vec3 v = vec3(position.xy*vec2(1.0/projectionMatrix[0][0], 1.0/projectionMatrix[1][1])*1.12*d, -d); wp = (inverse(viewMatrix)*vec4(v,1.0)).xyz; dk = vec2(d, d*${(q - 1).toFixed(6)}); gl_Position = projectionMatrix*vec4(v,1.0); }`,
    fragmentShader: `precision highp float; precision highp int; in vec3 wp; flat in vec2 dk; out vec4 o; uniform sampler2D isDoku; uniform vec3 uKam; uniform float uT, uTa, uPerde; ${b.isikGLSL}
      float r1(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
      void main(){ float j = r1(gl_FragCoord.xy + vec2(dk.x*91.7, fract(uTa*7.31 + uT*3.17)*611.0)) - 0.5; vec3 p = uKam + (wp - uKam)*(1.0 + j*dk.y/dk.x); if(abs(p.x) > 3.99 || p.z < 0.02 || p.y < 0.0 || p.y > 3.29) discard;
        float t = uT - ${DOK.toFixed(4)}, alt = 3.3 - max(0.0, t - 0.35)*1.75, ust = 3.6 - max(0.0, t - 1.45)*0.85, z = smoothstep(alt - 0.25, alt + 0.65, p.y)*(1.0 - smoothstep(ust - 0.55, ust + 0.35, p.y)); if(z < 0.01) discard; float g = gunesHizli(p); if(g < 0.01) discard;
        float n1 = texture(isDoku, vec2(p.x*0.46 + p.z*0.27, p.y*0.075 + t*0.115)).g, n2 = texture(isDoku, vec2(p.z*0.39 - p.x*0.33 + 0.37, p.y*0.11 + t*0.19)).g, n3 = texture(isDoku, vec2(p.x*0.13 - p.z*0.09, p.y*0.05 + t*0.05)).r;
        float ip = smoothstep(0.44, 0.80, n1)*smoothstep(0.38, 0.74, n2)*3.2 + 0.02, y = ip*(0.25 + 1.2*n3)*z*g*uPerde; o = vec4(gRenk*gGun*y*dk.y*0.055, 0.0); }` });
  const ag = new THREE.Mesh(g, m); ag.frustumCulled = false; ag.renderOrder = 7; return { ag };
}

/** Karanlıkta, sessizlikte havada asılı zerreler: yalnız ortam zamanıyla süzülür (durakta kare yaşasın diye) */
export function zerreKur(b, { ISIK, U, sayi = 3600 }) {
  const R = b.yazi.rastgele(515), A = new Float32Array(sayi * 7); for (let i = 0; i < sayi * 7; i++) A[i] = R();
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, ...HARMAN, vertexShader: `precision highp float; precision highp int; in vec4 ek; uniform float uTa; ${b.isikGLSL} ${ISIK} ${TANE_VS} flat out vec4 renk;
      void main(){ const vec3 K0 = vec3(-3.9,0.1,0.4), K = vec3(7.8,3.0,7.6); vec3 h = vec3((ek.x-0.5)*0.05, -0.012-0.02*ek.y, (ek.z-0.5)*0.05), u = fract(position + h*uTa/K), p = K0 + u*K + vec3(sin(uTa*0.31+ek.x*40.0), 0.6*sin(uTa*0.23+ek.y*40.0), cos(uTa*0.27+ek.z*40.0))*0.05; vec3 ke = min(u, 1.0-u)*K;
        float pay; gl_PointSize = tane(p, 0.0005 + 0.0009*ek.w*ek.w, pay); float gn = gunesHizli(p), par = 0.5 + 0.9*pow(abs(sin(uTa*(0.4+ek.y)+ek.x*30.0)), 5.0); pay *= smoothstep(0.0, 0.15, min(ke.x, min(ke.y, ke.z)))*uKar; vec3 E = vec3(0.90,1.0,0.95)*(0.10 + 2.6*gn)*par; renk = vec4(${AKC}*E*pay, pay*0.5); }`, fragmentShader: TANE_FS });
  return { ag: nokta(A, 7, [['position', 3, 0], ['ek', 4, 3]], m, 8) };
}
