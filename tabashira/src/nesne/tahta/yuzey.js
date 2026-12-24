// Tahtanın yılları: eski dersler yazılır, silgiyle silinir, üstüne yenisi yazılır. Kalan hayalet, keçe izleri, çizikler, damla lekeleri
// ve dönüşte görünen galaksi izi tek dokuda durur (açılışta bir kez, kodla).
//  r: eski toz (karekök, x TOZ_EN)   g: çizik ve aşınma (0,5 nötr, üstü açık, altı koyu/parlak)   b: galaksi izi   a: boyanın parlaklığı
import * as THREE from 'three';
import { Gecis } from '../../cekirdek/motor.js';
import * as G from '../../cekirdek/glsl.js';
import { TAHTA } from '../../cekirdek/dunya.js';
import { MERKEZ, desenGLSL } from '../../cekirdek/desen.js';
import { Vuruslar } from './vurus.js';
import { DIL } from '../../cekirdek/dil.js';
import { DERS_AR } from '../../cekirdek/arapca.js';
import { DERS_EN } from '../../cekirdek/ingilizce.js';
export const TOZ_EN = 0.36;
const W = TAHTA.x1 - TAHTA.x0, H = TAHTA.y1 - TAHTA.y0, PEN = [TAHTA.x0, TAHTA.y0, TAHTA.x1, TAHTA.y1];

/** Silgi süpürmeleri: her biri bir şerit; hepsi tek ağda, sırayla harmanlanır (dst*(1-sil) + bırakılan toz) */
class Supurme {
  constructor() { this.P = []; this.K = []; this.L = []; this.I = []; }
  serit(yol, yari, { guc = 0.9, yuk = 0.05, tohum = 1 } = {}) {
    let s = 0; const b0 = this.P.length / 3, n = yol.length; for (let i = 0; i < n; i++) { const a = yol[Math.max(0, i - 1)], c = yol[Math.min(n - 1, i + 1)], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, tx = (c[0] - a[0]) / L, ty = (c[1] - a[1]) / L; if (i) s += Math.hypot(yol[i][0] - yol[i - 1][0], yol[i][1] - yol[i - 1][1]); for (const w of [-1, 1]) { this.P.push(yol[i][0] - ty * w * yari * 1.04, yol[i][1] + tx * w * yari * 1.04, 0); this.K.push(s, w * 1.04, tohum, guc); this.L.push(yuk, yari); } if (i) { const k = b0 + i * 2; this.I.push(k - 2, k - 1, k, k - 1, k + 1, k); } }
    for (let i = b0; i < this.P.length / 3; i++) this.L[i * 2] = yuk; this.boylar = this.boylar || []; for (let i = 0; i < n * 2; i++) this.boylar.push(s);
  }
  /** ucBoy: silginin tahtaya inip kalktığı uzunluk (m); kısa ise uçta keskin kenar kalır */
  ciz(r, rt, ucBoy = 0.02) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(this.K, 4)); g.setAttribute('l', new THREE.Float32BufferAttribute(this.L, 2)); g.setAttribute('boy', new THREE.Float32BufferAttribute(this.boylar, 1)); g.setIndex(this.I);
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { pen: { value: new THREE.Vector4(...PEN) }, uUc: { value: ucBoy } },
      vertexShader: `in vec4 k; in vec2 l; in float boy; uniform vec4 pen; out vec4 vk; out vec3 vl; out vec2 m; void main(){ vk = k; vl = vec3(l, boy); m = position.xy; gl_Position = vec4((position.xy-pen.xy)/(pen.zw-pen.xy)*2.0-1.0, 0.0, 1.0); }`,
      fragmentShader: `precision highp float; precision highp int; in vec4 vk; in vec3 vl; in vec2 m; out vec4 o; uniform float uUc; ${G.gurultu}
      void main(){ float s = vk.x, w = vk.y, d = w*vl.y, th = vk.z; float a = dg2(vec2(d*210.0+th*17.0, s*3.1)), b = dg2(vec2(d*620.0+th*5.0, s*7.0)), c = dg2(vec2(d*1500.0+th*9.0, s*13.0)), e = dg2(vec2(d*46.0+th*3.0, s*1.6));
        float temas = smoothstep(0.16, 0.62, 0.30*a + 0.26*b + 0.18*c + 0.26*e);                       // keçenin tahtaya değdiği şeritler
        float kk = 1.0 + 0.03*(dg2(vec2(s*90.0, th))-0.5), kenar = 1.0 - smoothstep(0.955*kk, 0.99*kk, abs(w)), yu = step(0.03, uUc), ub = uUc*(1.0 + yu*0.9*(b - 0.5)*2.0), uc = smoothstep(0.0, ub*0.9, s)*smoothstep(0.0, ub*1.5, vl.z - s);
        float sil = vk.w*mix(0.55, 1.0, temas)*kenar*mix(0.75*(1.0 - yu), 1.0, uc), solma = exp(-s/0.9);
        float film = vl.x*(0.25 + 1.1*b*c + 0.55*a)*(0.55+0.75*solma)*(0.6 + 0.8*dg2(m*9.0));
        float sirt = exp(-pow((abs(w)-0.965*kk)/0.012, 2.0))*(0.35+0.9*dg2(vec2(s*40.0,th+w)))*0.55*mix(1.0, uc, yu) + (1.0-yu)*(1.0-uc)*0.55*kenar*step(0.02,s);   // iki yana ve sona itilen toz
        o = vec4(film*sil + vl.x*sirt, 0.0, 0.0, sil); }` });
    const o = new THREE.Mesh(g, m), s = new THREE.Scene(); o.frustumCulled = false; s.add(o); r.setRenderTarget(rt); r.render(s, new THREE.Camera()); g.dispose(); m.dispose();
  }
}
/** Çizikler: ince dörtgenler, toplanarak g kanalına */
function cizikler(r, rt, R) {
  const P = [], K = [], I = []; const ekle = (x0, y0, x1, y1, en, guc) => { const L = Math.hypot(x1 - x0, y1 - y0) || 1e-6, nx = -(y1 - y0) / L, ny = (x1 - x0) / L, b = P.length / 3; for (const [x, y, e] of [[x0, y0, -1], [x0, y0, 1], [x1, y1, 1], [x1, y1, -1]]) { P.push(x + nx * e * en, y + ny * e * en, 0); K.push(e, guc); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  const yay = (x, y, a, boy, egri, en, guc) => { const n = 10; let px = x, py = y; for (let i = 1; i <= n; i++) { a += egri / n; const qx = px + Math.cos(a) * boy / n, qy = py + Math.sin(a) * boy / n, k = Math.sin(Math.PI * (i - 0.5) / n); ekle(px, py, qx, qy, en, guc * k); px = qx; py = qy; } };
  for (let i = 0; i < 420; i++) yay(PEN[0] + R() * W, PEN[1] + R() * H, R() * 6.283, 0.02 + 0.30 * Math.pow(R(), 3), (R() - 0.5) * 1.2, 0.00035 + 0.0003 * R(), (R() < 0.72 ? 1 : -1) * (0.10 + 0.5 * Math.pow(R(), 2)));
  for (let i = 0; i < 9; i++) { const x = PEN[0] + R() * W, y = PEN[1] + 0.1 + R() * (H - 0.2), a = (R() - 0.5) * 0.5; for (let j = 0; j < 4; j++) yay(x + (R() - .5) * 0.02, y + j * 0.006 + R() * 0.004, a, 0.10 + 0.25 * R(), 0.2 * (R() - .5), 0.0005, 0.20 + 0.3 * R()); }   // sıra köşesi, cetvel ucu
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(K, 2)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { pen: { value: new THREE.Vector4(...PEN) } }, vertexShader: `in vec2 k; uniform vec4 pen; out vec2 vk; out vec2 m; void main(){ vk = k; m = position.xy; gl_Position = vec4((position.xy-pen.xy)/(pen.zw-pen.xy)*2.0-1.0, 0.0, 1.0); }`, fragmentShader: `precision highp float; precision highp int; in vec2 vk; in vec2 m; out vec4 o; ${G.gurultu} void main(){ o = vec4(0.0, (1.0-vk.x*vk.x)*vk.y*(0.4+0.9*dg2(m*300.0)), 0.0, 0.0); }` });
  const o = new THREE.Mesh(g, m), s = new THREE.Scene(); o.frustumCulled = false; s.add(o); r.setRenderTarget(rt); r.render(s, new THREE.Camera()); g.dispose(); m.dispose();
}

/** Eski dersler. Metinler yazı motorunun harfleriyle; geometri burada. */
function dersler(b, dil) {
  const D = (metin, x, y, boy, tohum, kal, kat = 0.8) => ({ v: b.yazi.diz(dil === 'en' ? DERS_EN[metin] ?? metin : dil === 'ar' ? DERS_AR[metin] ?? metin : metin, { x, y, boy, hizala: dil === 'ar' && DERS_AR[metin] ? 'sag' : 'sol', sure: 1, tohum, titreme: 1.25, egim: 0.05 + (tohum % 5) * 0.03 }).vurus, kal, kat });
  const C = (noktalar, kal, kat = 0.8) => { const x = [], y = []; for (let i = 0; i < noktalar.length - 1; i++) { const [a, c] = [noktalar[i], noktalar[i + 1]], n = Math.max(2, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 0.02)); for (let j = i ? 1 : 0; j <= n; j++) { x.push(a[0] + (c[0] - a[0]) * j / n); y.push(a[1] + (c[1] - a[1]) * j / n); } } return { v: [{ x: Float32Array.from(x), y: Float32Array.from(y), p: new Float32Array(x.length).fill(0.85), t: Float32Array.from(x, (_, i) => i / x.length) }], kal, kat }; };
  const O = (cx, cy, r, kal, a0 = 0.3, tur = 6.5) => { const p = []; for (let i = 0; i <= 60; i++) { const a = a0 + tur * i / 60, q = r * (1 + 0.012 * Math.sin(a * 2 + 1) + 0.0006 * i); p.push([cx + q * Math.cos(a), cy + q * Math.sin(a)]); } return C(p, kal); };
  const carpi = (x, y, b2, kal) => [C([[x, y + b2 * 0.12], [x + b2 * 0.62, y + b2 * 0.78]], kal), C([[x + b2 * 0.02, y + b2 * 0.80], [x + b2 * 0.60, y + b2 * 0.10]], kal)];
  const islem = (a, c, s, x, y, bo, t, kal) => [D(String(a), x, y, bo, t, kal), ...carpi(x + bo * 1.45, y + bo * 0.1, bo, kal), D(`${c} = ${s}`, x + bo * 2.7, y, bo, t + 3, kal)];
  return [
    [ ...[[6, 7, 42], [6, 8, 48], [6, 9, 54], [7, 7, 49], [7, 8, 56]].flatMap(([a, c, s], i) => islem(a, c, s, -1.93 + i * 0.012, 2.02 - i * 0.225, 0.082, 31 + i, 0.0105)), D('Ödev: sayfa 42', 0.72, 2.08, 0.066, 71, 0.0095), O(1.35, 1.42, 0.27, 0.010), C([[1.35, 1.42], [1.60, 1.53]], 0.009), D('r = 5', 1.40, 1.50, 0.05, 73, 0.008), D('Çevre = 2 . 3 . 5 = 30', 0.55, 0.98, 0.060, 75, 0.0090) ],
    [ C([[-1.15, 1.05], [-0.18, 1.05], [-0.86, 1.78], [-1.15, 1.05]], 0.0105), C([[-0.86, 1.78], [-0.86, 1.05]], 0.0085), C([[-0.86, 1.10], [-0.81, 1.10], [-0.81, 1.05]], 0.007), D('h', -0.83, 1.32, 0.060, 83, 0.008), D('a', -0.70, 0.965, 0.055, 84, 0.008), D('b', -0.42, 1.44, 0.060, 85, 0.008), D('Alan = a . h : 2', 0.12, 1.70, 0.075, 86, 0.0095), D('12 . 5 : 2 = 30', 0.12, 1.47, 0.075, 87, 0.0095), D('Konu: üçgenler', -1.85, 2.08, 0.066, 88, 0.0095) ],
    [ ...[[7, 9, 63], [8, 8, 64], [8, 9, 72], [9, 9, 81]].flatMap(([a, c, s], i) => islem(a, c, s, 0.98 - i * 0.01, 1.96 - i * 0.24, 0.088, 41 + i, 0.0105)), D('125 + 75 = 200', -1.75, 1.86, 0.080, 91, 0.0100), D('200 - 48 = 152', -1.72, 1.62, 0.080, 92, 0.0100), C([[-1.75, 1.55], [-0.80, 1.565]], 0.009), D('Soru 3', -1.80, 1.26, 0.066, 93, 0.0090), O(-0.12, 1.30, 0.17, 0.0095, 1.2), O(0.14, 1.30, 0.17, 0.0095, 2.0), D('yağmur, bulut, deniz', -0.55, 0.98, 0.058, 95, 0.0085) ],
  ];
}

export function yuzeyYap(b, px, py) {
  const r = b.r, R = b.yazi.rastgele(4711), g = (a, c) => a + (c - a) * R(), kam = new THREE.Camera(), tek = W / px;
  const ta = new THREE.WebGLRenderTarget(px, py, { format: THREE.RGFormat, type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); r.setRenderTarget(ta); r.setClearColor(0, 0); r.clear(true, false, false);
  // bir süpürme turu: omuzdan savrulan geniş yaylar, arada düşey ve yatay zikzaklar
  const tur = (n, guc, yuk, sec = () => R()) => { const S = new Supurme(); for (let i = 0; i < n; i++) { const t = sec(), yol = [], yari = g(0.052, 0.074);
      if (t < 0.62) { const cx = PEN[0] + g(-0.05, 1.05) * W, cy = PEN[1] + g(-0.25, 0.65) * H, q = g(0.38, 0.92), a0 = g(0.15, 1.5), a1 = a0 + g(0.7, 1.5) * (R() < 0.5 ? -1 : 1) + 0.4, k = g(-0.10, 0.10); for (let j = 0; j <= 44; j++) { const u = j / 44, a = a0 + (a1 - a0) * u; yol.push([cx + q * Math.cos(a) * 1.15, cy + (q + k * u) * Math.sin(a)]); } }
      else if (t < 0.84) { const x = PEN[0] + R() * W, y0 = PEN[1] + g(0.45, 0.97) * H, y1 = PEN[1] + g(-0.02, 0.35) * H, e = g(-0.16, 0.16); for (let j = 0; j <= 30; j++) { const u = j / 30; yol.push([x + e * u * u + 0.012 * Math.sin(u * 5 + i), y0 + (y1 - y0) * u]); } }
      else { const y = PEN[1] + g(0.04, 0.96) * H, x0 = PEN[0] + g(0, 0.75) * W, l = g(0.5, 1.4), e = g(-0.10, 0.10); for (let j = 0; j <= 36; j++) { const u = j / 36; yol.push([x0 + l * u, y + e * u + 0.03 * Math.sin(u * 3.1)]); } }
      S.serit(yol, yari, { guc: guc * g(0.85, 1), yuk: yuk * g(0.5, 1.5), tohum: g(0, 100) }); } S.ciz(r, ta); };
  const esas = dersler(b, 'tr'), ders = DIL === 'tr' ? esas : dersler(b, DIL), R2 = b.yazi.rastgele(4712), V = new Vuruslar();   // İngilizcede yalnız silik yazılar değişir: silgi izleri ve çizikler aynı kalsın diye ortak rastgele dizi Türkçedeki kadar ilerletilir
  V.m.blendEquation = THREE.MaxEquation;
  const yaz = (liste, dx, dy, tr) => { V.bosalt(); let t = 0; for (const { v, kal, kat } of liste) for (const q of v) { V.vurus(q, { kal, T0: t++, tohum: DIL === 'tr' ? g(0, 50) : R2() * 50, kat, dx, dy }); } if (DIL !== 'tr') for (const o of tr) for (const _ of o.v) R(); V.ciz(r, ta, kam, PEN, tek, -1, 1e9, [0.95, 0, 0.5, 0]); };
  const bulan = i => { const l = ders[i], tr = esas[i]; yaz(l, 0, 0, tr); for (let i = 0; i < 4; i++) { const a = g(0, 6.283), q = g(0.004, 0.022); yaz(l.map(o => ({ ...o, kat: o.kat * 0.30, kal: o.kal * 1.5 })), q * Math.cos(a), q * Math.sin(a), tr); } };   // yazı, silgiyle ezilip kayan kopyalarıyla
  tur(110, 0.90, 0.090); bulan(0); tur(90, 0.90, 0.085); bulan(1); tur(90, 0.88, 0.085); bulan(2); tur(100, 0.86, 0.080); tur(34, 0.86, 0.085, () => R() * 0.7);
  cizikler(r, ta, R);
  // galaksi: eşit serilmiş toz üstünde dönen silgi. El, merkezden dışa ve içe kayarak döner; en son göbek iki üç turda tertemiz silinir
  const tb = new THREE.WebGLRenderTarget(px, py, { format: THREE.RGFormat, type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); r.setRenderTarget(tb); r.setClearColor(0x808080, 1); r.clear(true, false, false);
  { const don = (S, r0, a0, ac, kay, yari, guc, yuk, ox = 0, oy = 0) => { const yol = [], n = Math.max(12, Math.ceil(Math.abs(ac) * 22)); for (let j = 0; j <= n; j++) { const u = j / n, a = a0 + ac * u, q = r0 * Math.exp(-kay * ac * u / 3.1) * (1 + 0.018 * Math.sin(a * 2 + r0 * 40)); yol.push([MERKEZ[0] + ox + q * Math.cos(a), MERKEZ[1] + oy + q * Math.sin(a)]); } S.serit(yol, yari, { guc, yuk, tohum: g(0, 100) }); };
    const tur2 = (n, uc, g0, g1) => { const S = new Supurme(); for (let i = 0; i < n; i++) { const q = 0.32 + 0.80 * Math.pow(R(), 0.85); don(S, q, g(0, 6.283), g(0.7, 2.9) * (R() < 0.8 ? 1 : -1), g(-0.1, 1.15), g(0.026, 0.060), g(g0, g1), g(0.20, 0.95), g(-0.02, 0.02), g(-0.02, 0.02)); } S.ciz(r, tb, uc); };
    tur2(40, 0.16, 0.45, 0.85); tur2(9, 0.02, 0.35, 0.6); tur2(44, 0.20, 0.40, 0.80);
    const S = new Supurme(); for (const [q, a, o] of [[0.330, 0.4, 0.006], [0.326, 3.3, -0.005]]) don(S, q, a, 5.2, 0.02, 0.030, 0.55, 0.75, o, -o * 0.6); S.ciz(r, tb, 0.18);
    const S2 = new Supurme(); for (const [q, a, o] of [[0.232, 1.0, 0.0], [0.236, 4.0, 0.004], [0.229, 2.2, -0.004]]) don(S2, q, a, 6.6, 0, 0.062, 0.97, 0.012, o, o * 0.7); S2.ciz(r, tb, 0.06); }
  // son birleştirme
  const y = new THREE.WebGLRenderTarget(px, py, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8 });
  const s = new Gecis(`precision highp float; precision highp int; in vec2 vUv; out vec4 o; uniform sampler2D h, don; ${G.gurultu} ${desenGLSL}
    // dönüşte görünen iz: desenin tozu, merkezin çevresinde dönen silginin şeritlerinden geçirilir (don.r: şeritlerin bıraktığı toz)
    float galaksiIz(vec2 m, float sr){ vec2 p = m - vec2(${MERKEZ[0].toFixed(3)}, ${MERKEZ[1].toFixed(3)}); float r = length(p); if(r > 1.35) return 0.0;
      float d = galaksiDesen(p), y = 1.0 - exp(-1.55*d), tn = 0.5*dg2(m*330.0) + 0.3*dg2(m*760.0) + 0.2*dg2(m*150.0), bu = fbm2(m*6.0, 4)*0.5 + 0.5;
      float k = pow(y, 1.25)*(0.22 + 1.55*sr)*(0.72 + 0.55*bu); k *= 0.55 + 0.90*smoothstep(0.18, 0.80, tn + 0.35*k);                     // tozun tanesi: ince yerde seyrek, kalın yerde kapalı
      return clamp(k*0.92, 0.0, 0.92); }
    void main(){ vec2 m = vec2(${PEN[0].toFixed(3)}, ${PEN[1].toFixed(3)}) + vUv*vec2(${W.toFixed(4)}, ${H.toFixed(4)}); vec2 k = texture(h, vUv).rg;
      float bu = fbm2(m*1.35 + 2.0, 5)*0.5 + 0.5, bu2 = fbm2(m*vec2(3.4, 4.2) + 11.0, 5)*0.5 + 0.5, ince = dg2(m*420.0)*0.5 + dg2(m*160.0)*0.5;
      float D = k.r*(0.25 + 0.60*bu)*(0.72 + 0.56*ince)*0.30;
      D += 0.0045*smoothstep(0.42, 0.85, bu2)*(0.4 + ince);
      float alt = m.y - ${PEN[1].toFixed(3)}, ust = ${PEN[3].toFixed(3)} - m.y, sol = m.x - ${PEN[0].toFixed(3)}, sag = ${PEN[2].toFixed(3)} - m.x, yan = min(sol, sag);
      D += (0.060*exp(-alt/0.010) + 0.020*exp(-alt/0.055))*(0.25 + 1.2*dg2(vec2(m.x*26.0, 2.0))*dg2(vec2(m.x*170.0, m.y*40.0)));                         // oluğa doğru biriken toz
      D += 0.028*exp(-yan/0.010)*dg2(vec2(m.y*31.0, sol < 1.0 ? 4.0 : 8.0)) + 0.018*exp(-ust/0.008)*dg2(vec2(m.x*23.0, 6.0));                            // silginin giremediği kenarlar
      { vec2 ko = vec2(yan, min(alt, ust)); D += 0.050*exp(-(ko.x*ko.x + ko.y*ko.y + 1.4*ko.x*ko.y)/0.0016)*(0.4 + 0.8*bu2); }
      for(int i=0;i<16;i++){ vec3 a = rast3(ivec3(i, 3, 41)), c = rast3(ivec3(i, 4, 42)); float x = ${PEN[0].toFixed(3)} + a.x*${W.toFixed(3)}, y0 = ${PEN[1].toFixed(3)} + (0.10 + 0.55*a.y*a.y)*${H.toFixed(3)}, en = 0.0022 + 0.0030*a.z; float dx = m.x - x - 0.004*(dg2(vec2(m.y*14.0, a.x*50.0)) - 0.5) - 0.02*(c.x-0.5)*(y0-m.y);
        if(m.y < y0){ float ic = exp(-pow(dx/en, 4.0)); D = D*(1.0 - 0.45*ic) + 0.014*exp(-pow((abs(dx)-en)/0.0009, 2.0))*smoothstep(0.0, 0.05, y0-m.y)*(0.5+c.y); } }                              // kurumuş su yolları: içi temiz, kenarı kireçli
      { float su = fbm2(m*vec2(1.9, 2.6) + 31.0, 4); D += 0.011*exp(-pow(su/0.0055, 2.0))*smoothstep(0.35, 0.7, bu); }                                      // ıslak bezin kuruyan sınırı
      D = clamp(D, 0.0, ${TOZ_EN.toFixed(2)});
      float as = 0.5 + 0.5*clamp(k.g, -1.0, 1.0); float pa = clamp(0.5 + 0.55*fbm2(m*vec2(1.1, 1.7) + 21.0, 4) + 0.25*fbm2(vec2(m.x*7.0 + m.y*2.0, m.y*22.0), 3), 0.0, 1.0);
      o = vec4(sqrt(D/${TOZ_EN.toFixed(2)}), as, galaksiIz(m, texture(don, vUv).r), pa) + (rast3(ivec3(gl_FragCoord.xy, 5)).x - 0.5)/255.0; }`, { h: { value: ta.texture }, don: { value: tb.texture } });
  s.ciz(r, y); r.setRenderTarget(null); ta.dispose(); tb.dispose(); s.m.dispose(); V.m.dispose(); V.ag.geometry.dispose(); return y;
}
