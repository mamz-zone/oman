// Tebeşirin, silginin ve oluktaki kırıkların gölgesi. Ortak gölge haritası 3 mm/teksel; makroda yetmez. Burada gölge, tebeşirin kendi uzaklık alanından çıkar:
// alıcı düzleme serilen ince bir örtü, altındaki rengi (ortam*kapanma + güneş*görünürlük)/(ortam + güneş) ile çarpar.
import * as THREE from 'three';
import { hacimGLSL } from './hacim.js';
import { sdfGLSL, isikliGLSL } from './govde.js';
const CARP = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 };
const kose = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0], 3)); return g; };
const VS = `uniform vec3 dO, dU, dV; uniform vec4 dK; out vec3 wp; void main(){ wp = dO + dU*mix(dK.x,dK.z,position.x) + dV*mix(dK.y,dK.w,position.y); gl_Position = projectionMatrix*viewMatrix*vec4(wp,1.0); }`;
/** Bir düzleme düşen tebeşir gölgesi. guncelle(govdeUniformlari, p, a, n, L): düzlem ucun değdiği yüzey */
export function tebesirGolgesi(b, gu, ortak) {
  const u = { ...b.isik.U, ...ortak, hac: gu.hac, kR: gu.kR, kP: gu.kP, kL: gu.kL, kN: gu.kN, kTem: gu.kTem, kUc: gu.kUc, kToh: gu.kToh, dO: { value: new THREE.Vector3() }, dU: { value: new THREE.Vector3() }, dV: { value: new THREE.Vector3() }, dN: { value: new THREE.Vector3() }, dK: { value: new THREE.Vector4() }, tbYari: { value: 0.0055 }, guc: { value: 1 } };
  const o = new THREE.Mesh(kose(), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, side: THREE.DoubleSide, ...CARP, vertexShader: VS,
    fragmentShader: `precision highp float; precision highp int; in vec3 wp; out vec4 o; uniform vec3 dN; uniform float tbYari, guc; ${isikliGLSL(b)} ${hacimGLSL} ${sdfGLSL}
    void main(){ vec3 l = tbYon(), p = (wp - kP)*kR*1000.0, d = l*kR, nq = dN*kR; float gol = 1.0;
      // ışın ile eksen parçasının en yakın yeri: uzaksa hiç yürüme
      vec3 u = vec3(0,1,0), w = p; float B = dot(u,d), D = dot(u,w), E = dot(d,w), den = max(1.0-B*B, 1e-4), sc = clamp((D - B*E)/den, -6.0, kL), tc = max(B*sc - E, 0.0); vec3 ya = w + d*tc - u*sc; float yk = length(ya);
      if(yk < 7.0 + tc*0.02){ float t = max(0.15, tc - 22.0), res = 1.0; for(int i=0;i<34;i++){ float h = tbKaba(p + d*t); res = min(res, h/(t*tbYari + 0.03)); if(res < -1.0) break; t += clamp(h, 0.12, 6.0); if(t > tc + 22.0) break; } res = clamp(res, -1.0, 1.0); gol = 0.25*(1.0+res)*(1.0+res)*(2.0-res); }
      // göğün kapanması: dipte keskin, uzakta yumuşak
      float ao = 0.0, wg = 0.42, k0 = tbKaba(p); if(k0 < 34.0) for(int i=0;i<5;i++){ float h = i==0?0.5:i==1?1.4:i==2?3.5:i==3?8.0:18.0; ao += wg*clamp(1.0 - tbKaba(p + nq*h)/h, 0.0, 1.0); wg *= 0.74; } ao = 1.0 - clamp(ao*0.80, 0.0, 0.92); if(ao > 0.996 && gol > 0.996 && k0 > 24.0) discard;
      vec3 S = tbGun(wp)*max(dot(dN,l),0.0), A = tbCevre(wp, dN) + 0.004, f = (A*ao + S*gol)/(A + S);
      // güneşli yanından tahtaya vuran ak yansıma
      vec3 yn = normalize(-ya + 1e-4); float yakin = exp(-max(k0,0.0)*0.22); f += S/(A+S)*yakin*0.10*gol;
      o = vec4(mix(vec3(1.0), f, guc), 1.0); }` })); o.frustumCulled = false; o.renderOrder = 10;
  const _e = new THREE.Vector3(), _s = new THREE.Vector3();
  /** duzlem: { o, u, v, n, x0, y0, x1, y1 } sınırları metre */
  function guncelle(d, dz, gunYon) {
    u.dO.value.copy(dz.o); u.dU.value.copy(dz.u); u.dV.value.copy(dz.v); u.dN.value.copy(dz.n); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const nl = Math.max(0.12, gunYon.dot(dz.n));
    for (let i = 0; i < 2; i++) { _e.copy(d.p).addScaledVector(d.a, i * d.L).sub(dz.o); const h = Math.max(0, _e.dot(dz.n)); for (const [s, r] of [[0, 0.026], [1, 0.012 + h * 0.02]]) { _s.copy(_e); if (s) _s.addScaledVector(gunYon, -h / nl); const x = _s.dot(dz.u), y = _s.dot(dz.v); x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); } }
    x0 = Math.max(x0, dz.x0); y0 = Math.max(y0, dz.y0); x1 = Math.min(x1, dz.x1); y1 = Math.min(y1, dz.y1); o.visible = x1 > x0 && y1 > y0; u.dK.value.set(x0, y0, x1, y1);
  }
  return { o, u, guncelle };
}
