// قلم السبورة الأحمر بدل الطباشيرة: جسم أبيض، غطاء وحلقة حمراوان. أصله رأس القلم، ومحوره +y نحو الخلف.
import * as THREE from 'three';
import * as G from '../cekirdek/glsl.js';
import { gokGLSL } from '../sahne/gok.js';
import { OLUK } from '../cekirdek/dunya.js';
export const TUL = 0.128;
function shakl(renk = 0) {   // renk: 0 أحمر، 1 أسود، 2 أخضر
  const K = [[0.55, 0.012, 0.014], [0.012, 0.012, 0.014], [0.012, 0.22, 0.045]][renk], B = [0.80, 0.80, 0.78], P = [[0, 0.0009, K], [0.0012, 0.0017, K], [0.0052, 0.0023, K], [0.0053, 0.0033, B], [0.0115, 0.0044, B], [0.0135, 0.0060, B], [0.0165, 0.0067, B], [0.0800, 0.0068, B], [0.0801, 0.0069, K], [0.0835, 0.0069, K], [0.0836, 0.0068, B], [0.0935, 0.0068, B], [0.0937, 0.0076, K], [0.1240, 0.0074, K], [0.1270, 0.0064, K], [0.1280, 0.0030, K], [0.1280, 0, K]];
  const n = 28, p = [], q = [], c = [], ix = []; P.forEach(([y, r, k], i) => { const a = P[Math.max(0, i - 1)], d = P[Math.min(P.length - 1, i + 1)], dy = d[0] - a[0], dr = d[1] - a[1], l = Math.hypot(dy, dr) || 1; for (let j = 0; j <= n; j++) { const t = j / n * Math.PI * 2, x = Math.cos(t), z = Math.sin(t); p.push(x * r, y, z * r); q.push(x * dy / l, -dr / l, z * dy / l); c.push(...k, t); if (i < P.length - 1 && j < n) { const e = i * (n + 1) + j, f = e + n + 1; ix.push(e, f, e + 1, e + 1, f, f + 1); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3)); g.setAttribute('renk', new THREE.Float32BufferAttribute(c, 4)); g.setIndex(ix); return g;
}
export function qalamKur(b) {
  const u = { ...b.isik.U, ...b.gok, uKam: b.U.uKam, uIc: { value: 1 }, uDuw: { value: 0 } };
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: u, vertexShader: `in vec4 renk; out vec3 wp, nn, lp; out vec4 rk; void main(){ lp = position; vec4 w = modelMatrix*vec4(position,1.0); wp = w.xyz; nn = mat3(modelMatrix)*normal; rk = renk; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `precision highp float; precision highp int; in vec3 wp, nn, lp; in vec4 rk; out vec4 o; uniform vec3 uKam; uniform float uIc, uDuw; ${b.isikGLSL} ${G.gurultu} ${G.isik} ${gokGLSL}
      void main(){ vec3 n = normalize(nn), v = normalize(uKam - wp); if(dot(n,v) < 0.0) n = -n; vec3 c = rk.rgb; float t = rk.a;
        if(lp.y > 0.026 && lp.y < 0.072 && t > 0.6 && t < 2.6){ float x = (lp.y - 0.026)/0.046; c = mix(c, vec3(0.50,0.012,0.014), step(0.10,x)*step(x,0.62)*step(abs(t-1.35),0.16)*step(0.22, fract(x*19.0))); c = mix(c, vec3(0.10), step(0.10,x)*step(x,0.90)*step(abs(t-1.85),0.07)*step(0.35, fract(x*41.0))); }
        vec3 L; if(uIc > 0.5){ float g = gGun > 0.001 ? gunesHizli(wp + n*0.004) : 0.0; L = c*(ortam(wp, n) + gRenk*gGun*g*max(dot(n,gYon),0.0)*0.3183); L += pbr(n, v, gYon, vec3(0.04), 0.0, 0.28, gRenk*gGun*g)*0.8; }
        else { L = c*(gokOrtami(n) + gunesIsigi()*max(dot(n,uGunes),0.0)*0.28); }
        vec3 K = normalize(vec3(-0.35,0.75,0.35) + v*0.8); float d = max(dot(n,K),0.0); L += c*uDuw*(0.16 + 0.62*d) + uDuw*0.22*pow(max(dot(n, normalize(K+v)),0.0), 60.0); L += vec3(1.0,0.10,0.07)*uDuw*0.9*exp(-lp.y/0.004);
        o = vec4(L, 1.0); }` });
  const o = new THREE.Mesh(shakl(0), m); o.frustumCulled = false; o.renderOrder = 20; const raf = new THREE.Group(); [[1, -1.02], [0, -0.80], [2, -0.58]].forEach(([r, x], i) => { const q = new THREE.Mesh(shakl(r), m); q.position.set(x, OLUK.y + 0.0072, 0.098); q.rotation.z = -Math.PI / 2 + 0.01 * i; q.rotation.x = 0; q.updateMatrixWorld(); q.frustumCulled = false; raf.add(q); });
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Zz = new THREE.Vector3();
  return { o, raf, guncelle(k, ic, gece) { u.uIc.value = ic ? 1 : 0; u.uDuw.value = gece; raf.visible = ic; Y.copy(k.a).normalize(); X.copy(k.n).cross(Y); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); Zz.crossVectors(X, Y); o.matrixAutoUpdate = false; o.matrix.makeBasis(X, Y, Zz).scale(new THREE.Vector3().setScalar(k.L / TUL)).setPosition(k.p); o.matrixWorldNeedsUpdate = true; } };
}
