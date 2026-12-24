// Yazının toza dönüşüp dökülmesi. Çözülme anı tahtanın her noktası için aynı fonksiyondan gelir: gölgelendirici çizgiyi o anda siler,
// aynı noktadan doğan tanecik o anda düşmeye başlar. Kapalı formda: yerçekimi, sürtünme, hafif savrulma.
import { AKC } from '../../cekirdek/tema.js';
import * as THREE from 'three';
import * as G from '../../cekirdek/glsl.js';
import { TAHTA, OLUK } from '../../cekirdek/dunya.js';
import { Z } from '../../cekirdek/plan.js';
export const DOKUM = [Z('arpa', 0.50), Z('arpa', 2.50)];         // tahta yazısının çözüldüğü aralık
export const dokumGLSL = /* glsl */`
#ifndef TAH_DOKUM
#define TAH_DOKUM
// m noktasındaki tebeşirin tahtayı bıraktığı an (T). Yukarıda başlar, çığ gibi hızlanır; sınır taneli ve girintili.
float dokumAni(vec2 m){ float y = clamp((${TAHTA.y1.toFixed(3)} - m.y)/${(TAHTA.y1 - TAHTA.y0).toFixed(3)}, 0.0, 1.0);
  return ${Z('arpa', 0.78).toFixed(4)} + 1.12*pow(y, 0.70) + 0.34*(dg2(m*vec2(5.0,3.0)+3.0)-0.5) + 0.20*(dg2(m*vec2(37.0,21.0)+9.0)-0.5); }
#endif
`;
export function dokulKur(b, vuruslar, U, { n = 90000 } = {}) {
  const R = b.yazi.rastgele(909), D = vuruslar.D, B = [0]; for (const d of D) B.push(B[B.length - 1] + Math.hypot(d[2] - d[0], d[3] - d[1]) * Math.sqrt(d[8] / 0.012) + 1e-6); const top = B[B.length - 1], A = new Float32Array(n * 4), C = new Float32Array(n * 4);
  let j = 0; for (let i = 0; i < n; i++) { const h = (i + R()) / n * top; while (j < D.length - 1 && B[j + 1] < h) j++; const d = D[j], u = R(), g = (R() + R() - 1) * d[8] * 0.5, L = Math.hypot(d[2] - d[0], d[3] - d[1]) || 1; A.set([d[0] + (d[2] - d[0]) * u - (d[3] - d[1]) / L * g, d[1] + (d[3] - d[1]) * u + (d[2] - d[0]) / L * g, R(), R()], i * 4); C.set([R(), R(), R(), R()], i * 4); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setAttribute('a', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('c', new THREE.InstancedBufferAttribute(C, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { ...b.isik.U, uT: b.U.uT, uKam: b.U.uKam, uPiksel: b.U.uPiksel, uKar: U.uKar, uFilm: U.uFilm },
    vertexShader: `precision highp float; precision highp int; in vec4 a, c; uniform float uT, uPiksel, uKar, uFilm; uniform vec3 uKam; out vec2 q; out vec4 r; ${b.isikGLSL} ${G.gurultu} ${dokumGLSL}
    vec3 yer(float t, float k, float d){ float e = 1.0 - exp(-k*t), vt = 9.81/k; vec3 p = vec3(a.xy, ${(TAHTA.z + 0.001).toFixed(4)}); vec3 v0 = vec3((c.x-0.5)*0.30, 0.10*(c.y-0.6), 0.03 + 0.42*c.z*c.z); p += v0*e/k; p.y -= vt*(t - e/k);
      float w = 1.0 - exp(-t*1.4); p += w*(1.0-d)*vec3(0.10*(dg3(vec3(p.xy*2.3, uT*0.5))-0.5), 0.0, 0.16*(dg3(vec3(p.xy*1.9+7.0, uT*0.4))-0.2)); return p; }
    void main(){ q = position.xy; float t0 = dokumAni(a.xy) + 0.22*(a.z - 0.5) + 0.03, t = uT - t0; gl_Position = vec4(2.0,2.0,2.0,1.0); r = vec4(0.0); if(t <= 0.0) return;
      float iri = pow(a.w, 3.0), cap = mix(0.00035, 0.0021, iri), k = mix(9.0, 1.7, sqrt(iri));                                                  // ince toz ağır ağır iner, kırıntı düşer
      vec3 p = yer(t, k, iri), p1 = yer(max(0.0, t - (uFilm > 0.5 ? 0.0009 : 0.010)), k, iri); float bit = p.z < ${OLUK.z1.toFixed(3)} && a.y > ${OLUK.y.toFixed(3)} ? ${(OLUK.y + 0.002).toFixed(4)} : 0.004; if(p.y < bit) return;
      float d = distance(p, uKam), pk = uPiksel*d; vec4 s0 = projectionMatrix*viewMatrix*vec4(p,1.0), s1 = projectionMatrix*viewMatrix*vec4(p1,1.0); vec2 e0 = s0.xy/s0.w, e1 = s1.xy/s1.w; float oran = projectionMatrix[1][1]/projectionMatrix[0][0]; vec2 h = (e0 - e1)*vec2(oran, 1.0); float hb = length(h); vec2 u = hb > 1e-6 ? h/hb : vec2(0.0,1.0), v = vec2(-u.y,u.x);
      float yc = max(cap, pk*1.15)*0.5, ys = yc/pk*(uPiksel*projectionMatrix[1][1]);                                                              // ekranda yarıçap (ndc, y)
      vec2 o = v*position.x*ys + u*(position.y*(ys + hb*0.5)); vec2 or = (e0 + e1)*0.5; gl_Position = vec4((or + o/vec2(oran,1.0))*s0.w, s0.z, s0.w);
      float sol = exp(-max(t - 0.5, 0.0)*mix(0.9, 0.25, iri)), alf = min(1.0, cap*cap/(4.0*yc*yc))*ys/(ys + hb*0.5)*sol;
      vec3 E = ortam(p, vec3(0,0,1)) + gRenk*gGun*gunesGorur(p + vec3(0,0,0.004))*0.24; vec3 y = vec3(0.0,1.7,4.6) - p; float dd = dot(y,y); E += vec3(0.93,1.0,0.95)*uKar*0.55/(1.0+0.045*dd);
      r = vec4(${AKC}*E, alf*0.95); }`,
    fragmentShader: `precision highp float; in vec2 q; in vec4 r; out vec4 o; void main(){ float a = r.a*smoothstep(1.0, 0.45, length(q)); if(a < 0.002) discard; o = vec4(r.rgb, a); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 8; return o;
}
