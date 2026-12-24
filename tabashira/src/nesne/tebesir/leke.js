// İlk vuruşun tahtada bıraktığı un: ucun çevresinde ışınsal, seyrek bir halka. Yazıyla birlikte dökülür.
import * as THREE from 'three';
import * as G from '../../cekirdek/glsl.js';
import { Z, yum } from '../../cekirdek/plan.js';
import { hacimGLSL } from './hacim.js';
import { isikliGLSL } from './govde.js';
export function lekeKur(b, hac, isk, p, T0) {
  const R = 0.075, u = { ...b.isik.U, ...isk, hac: { value: hac }, mik: { value: 0 }, yer: { value: new THREE.Vector3(p.x, p.y, p.z + 0.00015) } }, o = new THREE.Mesh(new THREE.PlaneGeometry(2 * R, 2 * R), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: `uniform vec3 yer; out vec3 wp; void main(){ wp = yer + position; gl_Position = projectionMatrix*viewMatrix*vec4(wp,1.0); }`,
    fragmentShader: `precision highp float; precision highp int; in vec3 wp; out vec4 o; uniform vec3 yer; uniform float mik; ${isikliGLSL(b)} ${G.gurultu} ${G.tebesir} ${hacimGLSL}
    void main(){ vec2 q = (wp - yer).xy*1000.0; float r = length(q); vec2 y = q/max(r,0.01); y += 0.05*vec2(tbHc(vec3(q/60.0,0.2),0.0).r, tbHc(vec3(q/60.0,0.7),0.0).r); float n = tbHc(vec3(y*0.52 + 0.31, r/210.0), 0.0).r, n2 = tbHc(vec3(y*1.7 + 0.13, r/130.0 + 0.4), 0.0).r, n3 = tbHc(vec3(q/23.0, 0.5), 0.0).r;
      float on = max(5.0, 10.0 + 15.0*n + 8.0*n2), d = 0.42*exp(-pow(max(r-5.0,0.0)/on, 1.2)) + 0.20*exp(-pow((r-on)/6.0, 2.0)); d *= smoothstep(4.0, 7.5, r)*smoothstep(-0.30, 0.55, n2 + 0.9*n3 + 0.3*n)*smoothstep(62.0, 30.0, r); float a = tebesirOrt(wp.xy, d*0.62*mik)*0.75; if(a < 0.004) discard;
      vec3 N = vec3(0,0,1); o = vec4(vec3(0.86,0.85,0.80)*(tbGun(wp + N*0.002)*max(tbYon().z,0.0) + tbCevre(wp, N)), a*0.92); }` })); o.frustumCulled = false; o.renderOrder = 7;
  return { o, guncelle(T) { const m = T <= T0 || T > Z('arpa', 1.7) ? 0 : (1 - Math.exp(-(T - T0) * 15)) * (1 - yum(Z('arpa', 0.7), Z('arpa', 1.6), T)); u.mik.value = m; o.visible = m > 0.001; } };
}
