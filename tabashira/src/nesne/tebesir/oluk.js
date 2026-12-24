// Oluğun üstünde duranlar: eski tebeşir kırıkları. Aynı gövde, başka tohum; iki ucu da kırık.
import * as THREE from 'three';
import { govdeMalzemesi, isikliGLSL, KUTU } from './govde.js';
import { OLUK } from '../../cekirdek/dunya.js';
//            x       z      boy(mm) yön(derece) yuvar  tohum
export const KIRIK = [[-1.735, 0.0985, 23, 12, 0.6, 1], [-1.688, 0.0800, 9.5, 71, 2.1, 2], [-1.205, 0.0925, 34, -5, 1.7, 3], [-0.520, 0.1040, 13, 158, 0.2, 4], [-0.497, 0.0850, 7.5, 40, 3.0, 5], [0.212, 0.0940, 27, 176, 4.1, 6], [0.262, 0.1090, 8.5, 100, 5.2, 7], [1.395, 0.0890, 19, 24, 2.6, 8], [1.722, 0.1010, 41, 183, 3.6, 9]];
export function olukKur(b, hac, isk) {
  const L = [], M = [], Y = new THREE.Vector3(0, 1, 0), bas = []; KIRIK.forEach(([x, z, boy, yon, yuvar, t]) => {
    const m = govdeMalzemesi(b, hac, isk), u = m.uniforms, r = 0.00498, f = yon * Math.PI / 180, a = new THREE.Vector3(Math.cos(f), 0.0, Math.sin(f)).normalize(), p = new THREE.Vector3(x, OLUK.y - 0.0005 + r, z).addScaledVector(a, -boy * 0.0005);
    const zz = Y.clone(), xx = new THREE.Vector3().crossVectors(a, zz), c = Math.cos(yuvar), s = Math.sin(yuvar), X = xx.clone().multiplyScalar(c).addScaledVector(zz, s), Z = zz.clone().multiplyScalar(c).addScaledVector(xx, -s);
    u.kR.value.set(X.x, a.x, Z.x, X.y, a.y, Z.y, X.z, a.z, Z.z); u.kP.value.copy(p); u.kL.value = boy; u.kN.value.set(0.93, 0.367); u.kUc.value = 1; u.kToh.value.set(t * 7.3, t * 11.9, t * 5.1); u.kYN.value.copy(Y); u.kYuz.value = 1;
    const o = new THREE.Mesh(KUTU, m); o.frustumCulled = false; o.renderOrder = 17; L.push(o); M.push(u); bas.push(new THREE.Vector4(p.x, p.y, p.z, boy * 0.001), new THREE.Vector4(a.x, a.y, a.z, r)); });
  // hepsinin oluğa düşen gölgesi tek örtüde (kapsül)
  const g = new THREE.BufferGeometry(), P = []; for (const [x, z, boy] of KIRIK) { const q = [x - boy * 0.0006 - 0.012, 0.063, x + boy * 0.0006 + 0.075, 0.1215]; void z; for (const [a, c] of [[0, 1], [2, 1], [2, 3], [0, 1], [2, 3], [0, 3]]) P.push(q[a], OLUK.y - 0.0003, q[c]); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); const no = []; KIRIK.forEach((_, i) => { for (let k = 0; k < 6; k++) no.push(i); }); g.setAttribute('no', new THREE.Float32BufferAttribute(no, 1));
  const gu = { ...b.isik.U, ...isk, kap: { value: bas } }, s = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: gu, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    vertexShader: `in float no; out vec3 wp; flat out int kn; void main(){ wp = position; kn = int(no + 0.5); gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }`,
    fragmentShader: `precision highp float; precision highp int; in vec3 wp; flat in int kn; out vec4 o; uniform vec4 kap[${KIRIK.length * 2}]; ${isikliGLSL(b)} void main(){ vec4 A = kap[kn*2], D = kap[kn*2+1]; vec3 l = tbYon(), w = wp - A.xyz; float B = dot(D.xyz,l), d = dot(D.xyz,w), e = dot(l,w), s = clamp((d - B*e)/max(1.0-B*B,1e-3), 0.0, A.w), t = max(B*s - e, 0.0), y = length(w + l*t - D.xyz*s); float gol = smoothstep(D.w - 0.0004, D.w + 0.0004 + t*0.012, y);
      float s2 = clamp(d, 0.0, A.w), yk = length(w - D.xyz*s2); float ao = 1.0 - 0.88*pow(clamp(D.w/yk, 0.0, 1.0), 3.0); vec3 S = tbGun(wp)*max(l.y,0.0), C = tbCevre(wp, vec3(0,1,0)) + 0.004; o = vec4((C*ao + S*gol)/(C+S), 1.0); }` })); s.frustumCulled = false; s.renderOrder = 8; L.push(s);
  return { L, guncelle(kam) { const e = kam.projectionMatrix.elements; for (const u of M) u.zP.value.set(e[10], e[14]); } };
}
