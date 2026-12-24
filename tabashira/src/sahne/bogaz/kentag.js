// Kentin ağları ve malzemeleri: arazi, yapılar, ağaçlar, ışık noktaları. Hepsi aynada da çizilir (uAyna = 1 ise y deniz düzleminde ters çevrilir).
import * as THREE from 'three';
import { DENIZ_Y } from '../../cekirdek/dunya.js';
import * as G from '../../cekirdek/glsl.js';
import { gokGLSL } from '../gok.js';
import { IZ, YUK, KIYI_IZ, yolUzak, rast } from './arazi.js';
import { YAPI, ISIK, ISIK_YAKIN, harita } from './kent.js';
import { AR } from '../../cekirdek/dil.js';

export const AYNA_VS = /* glsl */`uniform float uAyna; vec4 perde(vec3 w){ if(uAyna > 0.5) w.y = ${(2 * DENIZ_Y).toFixed(1)} - w.y; return projectionMatrix*viewMatrix*vec4(w, 1.0); }`;
export const AYNA_FS = /* glsl */`uniform float uAyna; void sualti(float y){ if(uAyna > 0.5 && y < ${(DENIZ_Y + 0.05).toFixed(2)}) discard; }`;
/** Kentin ışık haritası + ortak kent ışığı */
export const KENT_GLSL = /* glsl */`
uniform highp sampler2D uH1, uH2; uniform vec4 uH1k, uH2k; uniform vec3 uGoz;
vec4 kentH(vec2 p, float l){ vec2 u = (p - uH1k.xy)*uH1k.zw; vec2 v = (p - uH2k.xy)*uH2k.zw; bool a = u.x < 1.0 && u.x > 0.0 && u.y > 0.0 && u.y < 1.0; vec4 r = a ? textureLod(uH1, u, l) : textureLod(uH2, v, l); if(!a && (v.x < 0.0 || v.x > 1.0 || v.y < 0.0 || v.y > 1.0)) r = vec4(0.0, 0.0, 0.4, 0.0); return r; }
float isikH(float r){ return r*r*3.6; }
float yanik(){ return smoothstep(0.42, 0.62, uGece); }                       // sokak ışıkları alacada yanar
const vec3 SODYUM = vec3(1.0, 0.50, 0.155);
float bn(vec2 p){ return texture(uBulut, p).b; }
`;

export function kentKur(b, ortak, simgeIsik) {
  const kok = new THREE.Group();
  // ---- haritalar ----
  const H = [harita(1), harita(2)].map(h => { const t = new THREE.DataTexture(h.V, h.nx, h.nz, THREE.RGBAFormat, THREE.UnsignedByteType); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return { t, k: new THREE.Vector4(h.x0, h.z0, 1 / h.en, 1 / h.boy) }; });
  Object.assign(ortak, { uH1: { value: H[0].t }, uH2: { value: H[1].t }, uH1k: { value: H[0].k }, uH2k: { value: H[1].k } });

  // ---- arazi ----
  { const { nx, nz, a, x0, z0 } = IZ, no = new Int32Array(nx * nz).fill(-1), P = [], Nn = [], I = []; const d = (i, j) => { const p = j * nx + i; if (no[p] < 0) { no[p] = P.length / 3; const x = x0 + i * a, z = z0 + j * a; let y = YUK[p]; const e = (q, r) => YUK[Math.min(nz - 1, Math.max(0, r)) * nx + Math.min(nx - 1, Math.max(0, q))]; const u = -(e(i + 1, j) - e(i - 1, j)) / (2 * a), v = -(e(i, j + 1) - e(i, j - 1)) / (2 * a), l = Math.hypot(u, 1, v); if (x > -470 && x < 20 && z > -110 && z < 130 && yolUzak(x, z) < 74) y -= 3.5; P.push(x, y, z); Nn.push(u / l, 1 / l, v / l); } return no[p]; };
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const p = j * nx + i; if (Math.max(KIYI_IZ[p], KIYI_IZ[p + 1], KIYI_IZ[p + nx], KIYI_IZ[p + nx + 1]) < -20) continue; const q = d(i, j), r = d(i + 1, j), s = d(i, j + 1), t = d(i + 1, j + 1); if ((i + j) & 1) I.push(q, s, r, r, s, t); else I.push(q, s, t, q, t, r); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setIndex(I);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: ortak, vertexShader: `${AYNA_VS} out vec3 wp, nn; void main(){ wp = position; nn = normal; gl_Position = perde(wp); }`,
      fragmentShader: /* glsl */`precision highp float; precision highp int; in vec3 wp, nn; out vec4 o; uniform vec3 uKam; uniform highp sampler2D uBulut; ${gokGLSL} ${AYNA_FS} ${KENT_GLSL}
        void main(){ sualti(wp.y); vec3 n = normalize(nn); vec4 h = kentH(wp.xz, 0.0), h4 = kentH(wp.xz, 4.0); float n1 = bn(wp.xz/210.0), n2 = texture(uBulut, wp.xz/37.0).a; n = normalize(n + vec3(n1 - 0.5, 0.0, n2 - 0.5)*0.5);
          vec3 c = ${AR ? 'mix(vec3(0.24, 0.175, 0.12), vec3(0.17, 0.12, 0.085), smoothstep(0.35, 0.65, n1))' : 'mix(vec3(0.115, 0.098, 0.066), vec3(0.070, 0.075, 0.040), smoothstep(0.35, 0.65, n1))'}; c = mix(c, vec3(0.030, 0.038, 0.020)*(0.6 + 0.9*n2), h.b); c = mix(c, vec3(0.085, 0.080, 0.075), h.g); c *= 1.0 - 0.55*h.a; float kiyi = 1.0 - smoothstep(0.6, 1.6, wp.y - ${DENIZ_Y.toFixed(1)}); c = mix(c, vec3(0.10, 0.095, 0.085), kiyi);
          float gol = mix(0.55, 0.10, smoothstep(0.05, 0.5, h4.a + h4.b*0.8)); vec3 L = gokOrtami(n)*(1.0 - 0.45*h4.a) + gunesIsigi()*max(dot(n, uGunes), 0.0)*gol*0.32;
          vec3 e = SODYUM*isikH(h.r)*yanik()*(0.034 + 0.120*h.g)*(0.65 + 0.7*n2) + SODYUM*isikH(h4.r)*yanik()*0.014;
          o = vec4(sis(c*L + e, uGoz, wp), 1.0); }` })); m.frustumCulled = false; kok.add(m); }

  // ---- yapılar: tek kutu + kırma çatı kalıbı, örnekli ----
  { const P = [], F = []; const y4 = (a, b, c, d, f) => { for (const q of [a, b, c, a, c, d]) { P.push(...q); F.push(f); } };   // x,z: ±0.5 ; y: 0 taban 1 duvar üstü 2 saçak 3 mahya
    y4([-.5, 0, .5], [.5, 0, .5], [.5, 1, .5], [-.5, 1, .5], 0); y4([.5, 0, -.5], [-.5, 0, -.5], [-.5, 1, -.5], [.5, 1, -.5], 1); y4([.5, 0, .5], [.5, 0, -.5], [.5, 1, -.5], [.5, 1, .5], 2); y4([-.5, 0, -.5], [-.5, 0, .5], [-.5, 1, .5], [-.5, 1, -.5], 3);
    y4([-.5, 2, .5], [.5, 2, .5], [.5, 3, 0], [-.5, 3, 0], 4); y4([.5, 2, -.5], [-.5, 2, -.5], [-.5, 3, 0], [.5, 3, 0], 5); y4([.5, 2, .5], [.5, 2, -.5], [.5, 3, 0], [.5, 3, 0], 6); y4([-.5, 2, -.5], [-.5, 2, .5], [-.5, 3, 0], [-.5, 3, 0], 7);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('yz', new THREE.Float32BufferAttribute(F, 1));
    const S = YAPI.slice().sort((a, c) => a.u - c.u), A = new Float32Array(S.length * 4), B = new Float32Array(S.length * 4), C = new Float32Array(S.length * 4); let yakin = 0; S.forEach((y, i) => { A.set([y.x, y.y, y.z, y.a], i * 4); B.set([y.w, y.h, y.d, y.cati], i * 4); C.set([y.r, y.tur, y.kat, y.u], i * 4); if (y.u < 240) yakin = i + 1; });
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 4)); g.instanceCount = S.length;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: ortak,
      vertexShader: /* glsl */`in float yz; in vec4 iA, iB, iC; ${AYNA_VS} out vec3 wp, nn; out vec2 fc; flat out vec4 ek; flat out vec4 bo; void main(){ float w = iB.x, h = iB.y, d = iB.z, r = iB.w, sac = r > 0.0 ? 0.42 : 0.0; vec3 p = position, q; vec3 n; float ix = r > 0.0 ? max(w*0.5 - d*0.46, 0.12) : w*0.5;
          if(p.y < 1.5) q = vec3(p.x*w, p.y*h, p.z*d); else if(p.y < 2.5) q = vec3(p.x*(w + 2.0*sac), h - sac*0.35, p.z*(d + 2.0*sac)); else q = vec3(sign(p.x)*ix, h + r, 0.0);
          int f = int(yz + 0.5); if(f == 0) n = vec3(0,0,1); else if(f == 1) n = vec3(0,0,-1); else if(f == 2) n = vec3(1,0,0); else if(f == 3) n = vec3(-1,0,0); else if(f == 4) n = normalize(vec3(0.0, d*0.5 + sac, r)); else if(f == 5) n = normalize(vec3(0.0, d*0.5 + sac, -r)); else { float g = w*0.5 + sac - ix; n = r > 0.0 ? normalize(vec3(f == 6 ? r : -r, g, 0.0)) : vec3(0,1,0); }
          fc = f < 2 ? vec2(p.x*w + w*0.5, q.y) : f < 4 ? vec2(p.z*d + d*0.5, q.y) : f < 6 ? vec2(q.x, abs(q.z)) : vec2(q.z, abs(q.x)); float c = cos(iA.w), s = sin(iA.w); wp = vec3(c*q.x - s*q.z, q.y, s*q.x + c*q.z) + iA.xyz; nn = vec3(c*n.x - s*n.z, n.y, s*n.x + c*n.z); ek = iC; bo = vec4(f < 2 ? w : d, h, r, yz); gl_Position = perde(wp); }`,
      fragmentShader: /* glsl */`precision highp float; precision highp int; in vec3 wp, nn; in vec2 fc; flat in vec4 ek; flat in vec4 bo; out vec4 o; uniform vec3 uKam; uniform highp sampler2D uBulut; ${gokGLSL} ${AYNA_FS} ${KENT_GLSL} ${G.gurultu}
        float tren(float x, float d, float w){ w = max(w, 1e-3); float a = x - 0.5*w, c = x + 0.5*w; return clamp(((floor(c)*d + min(fract(c), d)) - (floor(a)*d + min(fract(a), d)))/w, 0.0, 1.0); }   // kutu süzgeçli darbe dizisi
        void main(){ sualti(wp.y); vec3 n = normalize(nn), v = normalize(uGoz - wp); bool cati = bo.w > 3.5; float r = ek.x; vec3 c; float cam = 0.0;
          float k = fract(r*7.13); vec3 dv = k < 0.22 ? vec3(0.56, 0.49, 0.39) : k < 0.40 ? vec3(0.60, 0.55, 0.47) : k < 0.55 ? vec3(0.50, 0.36, 0.26) : k < 0.70 ? vec3(0.43, 0.41, 0.38) : k < 0.84 ? vec3(0.58, 0.45, 0.31) : vec3(0.36, 0.30, 0.26); dv *= 0.72 + 0.5*fract(r*31.7); ${AR ? 'dv = mix(vec3(0.80,0.77,0.70), vec3(0.66,0.55,0.41), step(0.7, k))*(0.85 + 0.2*fract(r*31.7));' : ''}
          if(cati){ c = bo.z > 0.0 ? mix(vec3(0.27, 0.105, 0.056), vec3(0.21, 0.115, 0.075), fract(r*13.1))*(0.75 + 0.5*fract(r*5.3)) : vec3(${AR ? '0.42, 0.37, 0.30' : '0.17, 0.165, 0.155'})*(0.7 + 0.6*fract(r*17.0)); float w = fwidth(fc.y); c *= mix(1.0, 0.72 + 0.42*tren(fc.y/0.34, 0.7, w/0.34), step(0.001, bo.z)); c *= 0.80 + 0.45*texture(uBulut, wp.xz/9.0).b; }
          else { c = dv*(0.80 + 0.40*texture(uBulut, vec2(fc.x/14.0 + r*9.0, fc.y/8.0)).b); float ak = max(2.0, floor((bo.x - 1.0)/2.7)), ge = (bo.x - 1.0)/ak, tab = bo.y - ek.z*3.05; vec2 q = vec2((fc.x - 0.5)/ge, (fc.y - tab)/3.05); vec2 w = fwidth(q); float ic = step(0.5, fc.x)*step(fc.x, bo.x - 0.5)*step(tab, fc.y);
            float dis = tren(q.x + 0.255, 0.51, w.x)*tren(q.y - 0.255, 0.56, w.y)*ic; cam = tren(q.x + 0.205, 0.41, w.x)*tren(q.y - 0.29, 0.49, w.y)*ic; float ks = tren(q.x + 0.016, 0.032, w.x) + tren(q.y - 0.60, 0.030, w.y); cam *= 1.0 - 0.85*min(ks, 1.0);
            c = mix(c, vec3(0.60, 0.57, 0.50)*(0.6 + 0.5*fract(r*23.0)), clamp(dis - cam, 0.0, 1.0)*0.75); c *= 1.0 - 0.30*tren(q.y + 0.02, 0.035, w.y)*step(0.5, fract(r*41.0));      // çerçeve, kayıt, kat silmesi
            c *= 0.62 + 0.38*smoothstep(0.0, 2.4, fc.y - tab + 0.6); c *= mix(1.0, 0.55, smoothstep(bo.y - 1.1, bo.y - 0.25, fc.y)*step(0.001, bo.z)); }   // dipte kir, saçak altında gölge
          vec4 h4 = kentH(wp.xz, 3.0); float ust = smoothstep(bo.y - 5.0, bo.y + 1.0, fc.y + (cati ? bo.y : 0.0)); float gol = cati ? 0.95 : mix(0.30, 0.95, ust);   // alçak güneşte komşular alt katları gölgeler
          vec3 L = gokOrtami(n)*(cati ? 1.0 : mix(0.46, 0.95, ust)) + gunesIsigi()*max(dot(n, uGunes), 0.0)*gol*0.32; vec3 ce = vec3(0.018, 0.021, 0.022); vec3 rf = reflect(-v, n); rf.y = abs(rf.y); vec3 yn = gokRengi(rf)*(0.05 + 0.6*pow(clamp(1.0 - dot(n, v), 0.0, 1.0), 4.0));
          vec3 cc = mix(c*L, ce*L + yn, cam);
          vec2 di = wp.xz + n.xz*5.5; float g0 = isikH(kentH(di, 1.0).r), g4 = isikH(h4.r); vec3 al = cati ? c : mix(c, ce, cam); vec3 e = al*SODYUM*yanik()*(cati ? g4*0.085 : g0*0.80*exp(-max(fc.y - 1.0, 0.0)/5.2) + g4*0.125);
          o = vec4(sis(cc + e, uGoz, wp), 1.0); }` })); m.frustumCulled = false; m.userData.yakin = yakin; m.userData.hepsi = S.length; kok.add(m); kok.yapi = m; }

  // ---- bizim yamacın bacaları ve dumanı (yakından yalnız burası görülür) ----
  { const R = rast(233), Q = [], D = []; for (const y of YAPI) { if (y.x < -462 || y.z > 660 || y.z < -420 || !y.cati) continue; const c = Math.cos(y.a), t = Math.sin(y.a), n = R() < 0.4 ? 2 : 1; for (let i = 0; i < n; i++) { const u = (i ? -1 : 1) * (0.10 + 0.22 * R()) * y.w, v = (R() - 0.5) * 0.35 * y.d, x = y.x + c * u - t * v, z = y.z + t * u + c * v; Q.push(x, y.y + y.h + y.cati * 0.45, z, y.a, 0.42 + 0.25 * R(), y.cati * 0.55 + 0.45 + 0.5 * R(), 0.30 + 0.12 * R(), R()); if (R() < 0.10 && D.length < 16 * 4) D.push(x, y.y + y.h + y.cati + 1.0, z, R()); } }
    const g = new THREE.InstancedBufferGeometry(), bx = new THREE.BoxGeometry(2, 1, 2).translate(0, 0.5, 0).toNonIndexed(), bs = new THREE.BoxGeometry(2.6, 0.12, 2.6).translate(0, 1.0, 0).toNonIndexed(); const P = [...bx.attributes.position.array, ...bs.attributes.position.array], N = [...bx.attributes.normal.array, ...bs.attributes.normal.array]; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); const ib = new THREE.InstancedInterleavedBuffer(new Float32Array(Q), 8); g.setAttribute('iA', new THREE.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('iB', new THREE.InterleavedBufferAttribute(ib, 4, 4)); g.instanceCount = Q.length / 8;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: ortak, vertexShader: `in vec4 iA, iB; ${AYNA_VS} out vec3 wp, nn; out float r; void main(){ vec3 q = position*vec3(iB.x, iB.y, iB.z), n = normal; float c = cos(iA.w), s = sin(iA.w); wp = vec3(c*q.x - s*q.z, q.y, s*q.x + c*q.z) + iA.xyz; nn = vec3(c*n.x - s*n.z, n.y, s*n.x + c*n.z); r = iB.w; gl_Position = perde(wp); }`,
      fragmentShader: `precision highp float; in vec3 wp, nn; in float r; out vec4 o; uniform vec3 uGoz; ${gokGLSL} void main(){ vec3 n = normalize(nn), c = mix(vec3(0.34, 0.17, 0.11), vec3(0.42, 0.38, 0.32), step(0.5, r)); o = vec4(sis(c*(gokOrtami(n) + gunesIsigi()*max(dot(n, uGunes), 0.0)*0.30), uGoz, wp), 1.0); }` })); m.frustumCulled = false; kok.add(m); kok.baca = m;
    const dg = new THREE.InstancedBufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); dg.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(D), 4)); dg.instanceCount = D.length / 4;
    const d = new THREE.Mesh(dg, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: ortak, vertexShader: `in vec4 iA; uniform vec3 uKam; uniform float uTa; out vec2 q; out vec3 wp; flat out float r; void main(){ float h = position.y; vec3 y = uKam - iA.xyz; vec3 s = normalize(vec3(y.z, 0.0, -y.x)); vec3 w = iA.xyz + vec3(3.0*h + 5.5*h*h, 17.0*h, -(2.0*h + 6.5*h*h)); w.x += 0.8*h*sin(uTa*0.5 + iA.w*20.0 + h*3.0); w += s*position.x*(0.35 + 3.4*h); q = vec2(position.x, h); wp = w; r = iA.w; gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.0); }`,
      fragmentShader: `precision highp float; in vec2 q; in vec3 wp; flat in float r; out vec4 o; uniform vec3 uKam; uniform float uTa; uniform highp sampler2D uBulut; ${gokGLSL} void main(){ float a = texture(uBulut, vec2(q.x*0.055 + r*7.0, q.y*0.30 - uTa*0.017)).b, b = texture(uBulut, vec2(q.x*0.16 - r*3.0, q.y*0.75 - uTa*0.050)).a; float k = smoothstep(0.42, 0.80, a*0.72 + b*0.42 - abs(q.x)*0.16)*max(1.0 - q.x*q.x, 0.0)*smoothstep(0.0, 0.05, q.y)*pow(clamp(1.0 - q.y, 0.0, 1.0), 1.4); vec3 v = normalize(uKam - wp); float mu = clamp(dot(-v, uGunes), 0.0, 1.0); vec3 c = vec3(0.62, 0.61, 0.62)*(gokOrtami(vec3(0.0, 1.0, 0.0))*1.1 + gunesIsigi()*(0.045 + 0.26*pow(mu, 9.0))); o = vec4(sis(c, uKam, wp), k*0.50); }` })); d.frustumCulled = false; d.renderOrder = 3; kok.add(d); kok.duman = d; }

  // ---- ışık noktaları: enerjisi korunan noktacıklar; uzakta da kaynamaz ----
  { const hep = new Float32Array(simgeIsik.length + ISIK.length); hep.set(simgeIsik); hep.set(ISIK, simgeIsik.length); const n = hep.length / 8, g = new THREE.BufferGeometry(), ib = new THREE.InterleavedBuffer(hep, 8); g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('v1', new THREE.InterleavedBufferAttribute(ib, 4, 3)); g.setAttribute('v2', new THREE.InterleavedBufferAttribute(ib, 1, 7));
    const u = ortak.isikU; const m = new THREE.Points(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: u, vertexShader: ISIK_VS, fragmentShader: ISIK_FS })); m.frustumCulled = false; m.renderOrder = 2; m.userData = { hepsi: n, yakin: ISIK_YAKIN + simgeIsik.length / 8 }; kok.add(m); kok.isik = m; }
  return kok;
}
export const ISIK_VS = /* glsl */`in vec4 v1; in float v2; uniform vec3 uKam, uGoz; uniform float uPikselB, uTa, uKat, uOlc; ${AYNA_VS} ${gokGLSL} out vec3 k;
  void main(){ vec3 w = (modelMatrix*vec4(position, 1.0)).xyz; vec3 g = uGoz - w; float L = length(g); vec3 y = g/L; float I = v1.x; vec3 nn = vec3(cos(v1.z), 0.0, sin(v1.z)); bool pen = v1.z < 8.0; float yon = pen ? smoothstep(0.0, 0.22, dot(nn, y)) : 1.0; if(v1.z > 11.0){ float f = fract(uTa/5.5) - 0.5; yon = 0.06 + exp(-f*f*900.0)*1.6; }
    float ac = smoothstep(v1.w - 0.012, v1.w + 0.012, uGece); if(pen){ float s = sin(uTa*(0.010 + 0.035*fract(v2*17.0)) + v2*80.0); ac *= 0.22 + 0.78*smoothstep(-0.62, -0.60, s); }
    float kir = 1.0 + 0.16*sin(uTa*(5.0 + 5.0*fract(v2*7.0)) + v2*90.0)*sin(uTa*(2.0 + 3.0*fract(v2*3.0)) + v2*50.0);
    float px = L*uPikselB, r = max(pen ? 0.62 : 0.30, px*1.05*max(uOlc, 0.62)); float rp = r/px; I *= 4.6*yon*ac*kir*uKat/(rp*rp*px*px);
    vec3 a = vec3(1.0, 0.47, 0.13), c = vec3(1.0, 0.66, 0.33), d = vec3(1.0, 0.83, 0.60); vec3 re = v1.y < 0.5 ? mix(a, c, v1.y*2.0) : mix(c, d, v1.y*2.0 - 1.0); k = re*I*(1.0 - sisPayi(uGoz, w));
    w += y*(1.0 + L*0.0016); gl_Position = perde(w); gl_PointSize = rp*3.7; if(I < 0.0008) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; } }`;
export const ISIK_FS = /* glsl */`precision highp float; in vec3 k; out vec4 o; void main(){ vec2 q = (gl_PointCoord*2.0 - 1.0)*1.85; float d = dot(q, q); o = vec4(k*max(exp(-d*1.25) - 0.0138, 0.0), 1.0); }`;
