// «مسقط الكبرى» ليلاً: تصور خيالي مستوحى من فكرة واجهة الخوير البحرية (أبراج انسيابية، مرسى، قناة، مركز ثقافي) وليس نقلاً عن مخططاتها.
// يُرسم مع المدينة فينعكس على الماء. الموقع: يسار المشهد من الرصيف، فلا يغطي الخط الأحمر ولا الكتابة.
import * as THREE from 'three';
import { KIYI, DENIZ_Y } from '../../cekirdek/dunya.js';
import { gokGLSL } from '../gok.js';
import { AYNA_VS, AYNA_FS, KENT_GLSL } from '../bogaz/kentag.js';
import { Ag, rast, kar, kis } from './ag.js';
import { kubbe } from './maalim.js';
const PI = Math.PI, { sin, cos, pow, abs, max, min } = Math;
export const YER = { x: KIYI.x - 1290, z: 285 };           // وسط الواجهة
const N = { DUZ: 0, CAM: 1, NEON: 2, KUSAK: 3, ALTIN: 4, BAYRAK: 5 };
export function kubraKur(b, ortak) {
  const k = new Ag(), R = rast(1970), yer = (u, d, a = 0) => k.yer(YER.x - d, DENIZ_Y, YER.z - u, PI / 2 + a);   // u يمين المشاهد، d عمقاً؛ الوجه نحو الرصيف
  const BEYAZ = [1.0, 0.90, 0.74], SOGUK = [0.72, 0.90, 1.0], ALT = [1.0, 0.62, 0.24], FIR = [0.18, 0.80, 0.76];
  /** برج بمقطع متغير: f(t) -> { w, d, x, z, a } عند الارتفاع النسبي t */
  const kule = (h, f, renk, neon, { n = 26, m = 20, us = 2.4 } = {}) => {
    const P = (t, i) => { const q = f(t), a = i / m * 2 * PI, c = cos(a), s = sin(a), e = 2 / us, X = q.w * Math.sign(c) * pow(abs(c), e), Zz = q.d * Math.sign(s) * pow(abs(s), e), ca = cos(q.a || 0), sa = sin(q.a || 0); return [(q.x || 0) + X * ca + Zz * sa, t * h, (q.z || 0) - X * sa + Zz * ca]; };
    k.boya(renk, N.CAM); let U = 0; for (let i = 0; i < m; i++) { const w = (() => { const A = P(0.2, i), B = P(0.2, i + 1); return Math.hypot(A[0] - B[0], A[2] - B[2]); })(); for (let j = 0; j < n; j++) { const a = j / n, c = (j + 1) / n; k.dort(P(a, i), P(a, i + 1), P(c, i + 1), P(c, i), { uv: [[U, a * h], [U + w, a * h], [U + w, c * h], [U, c * h]] }); } U += w; }
    k.boya(neon, N.NEON); for (const i of [0, m / 4, m / 2, m * 3 / 4]) for (let j = 0; j < n; j++) { const A = P(j / n, i), B = P((j + 1) / n, i), q = f(j / n), e = 0.9, o = [A[0] - (q.x || 0), A[2] - (q.z || 0)], l = Math.hypot(...o) || 1, nx = o[0] / l * 0.5, nz = o[1] / l * 0.5; k.dort([A[0] - e + nx, A[1], A[2] + nz + 0.4], [A[0] + e + nx, A[1], A[2] + nz + 0.4], [B[0] + e + nx, B[1], B[2] + nz + 0.4], [B[0] - e + nx, B[1], B[2] + nz + 0.4]); }
    const T = Array.from({ length: m + 1 }, (_, i) => P(1, i)), q = f(1); k.boya(neon, N.NEON); for (let i = 0; i < m; i++) k.dort([q.x || 0, h, q.z || 0], T[i], T[i + 1], T[i + 1]);
  };
  // المنصة والممشى البحري
  yer(0, 0); k.boya([0.30, 0.28, 0.25], N.DUZ); const kiyi = u => 26 * sin(u / 74) + 16 * sin(u / 31 + 1); for (let u = -250; u < 250; u += 10) { const a = kiyi(u), c = kiyi(u + 10); k.dort([u, -2, a + 70], [u + 10, -2, c + 70], [u + 10, 3.4, c + 68], [u, 3.4, a + 68]); k.dort([u, 3.4, a + 68], [u + 10, 3.4, c + 68], [u + 10, 3.4, -170], [u, 3.4, -170]); } k.boya(ALT, N.NEON); for (let u = -250; u < 250; u += 10) { const a = kiyi(u), c = kiyi(u + 10); k.dort([u, 2.2, a + 70], [u + 10, 2.2, c + 70], [u + 10, 3.6, c + 70], [u, 3.6, a + 70]); }
  // البرجان الشراعيان: شراعا سفينة عمانية
  for (const [u, d, h, w, y] of [[-150, 30, 292, 40, 1], [-92, 8, 236, 34, -1]]) { yer(u, d); kule(h, t => ({ w: w * (0.16 + 0.98 * pow(max(0, 1 - pow(t, 1.9)), 0.62)), d: 15 * (1 - 0.55 * t), x: y * w * (0.95 * pow(t, 1.7) - 0.10 * sin(t * PI)), z: 0 }), [0.030, 0.050, 0.070], BEYAZ, { us: 3.0 }); }
  // برج ملتف
  yer(-22, 40); kule(204, t => ({ w: 24 - 6 * t, d: 24 - 6 * t, a: t * 1.9, x: 0, z: 0 }), [0.036, 0.055, 0.066], SOGUK, { us: 5.0, m: 24, n: 34 });
  // برج المجمر: خصر ثم حوض ينفتح في الأعلى
  yer(44, 18); kule(158, t => { const w = 25 * (1 - 0.52 * sin(min(1, t * 1.35) * PI * 0.62) + 0.86 * pow(max(0, t - 0.58) / 0.42, 1.5)); return { w, d: w, a: PI / 4 * 0 }; }, [0.055, 0.045, 0.034], ALT, { us: 4.0, m: 24 }); k.boya(ALT, N.NEON); for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; k.kutu(cos(a) * 27 - 3.4, cos(a) * 27 + 3.4, 158, 176, sin(a) * 27 - 3.4, sin(a) * 27 + 3.4, { ust: 0.15 }); }
  yer(-200, 60); kule(168, t => ({ w: 20 * (1 - 0.25 * t), d: 17 * (1 - 0.25 * t), x: 8 * sin(t * 2.4) }), [0.034, 0.050, 0.062], FIR, { us: 2.0 }); yer(98, 70); kule(120, t => ({ w: 19 - 3 * sin(t * PI), d: 15, x: -7 * sin(t * PI) }), [0.036, 0.048, 0.058], BEYAZ, { us: 2.6 });
  // كتل انسيابية بطوابق مضيئة أفقية
  for (let i = 0; i < 30; i++) { const u = -238 + i * 16.4 + R() * 7, d = -26 + R() * 128, h = 14 + 40 * pow(R(), 1.5) + (d > 50 ? 22 : 0), w = 11 + R() * 9, e = R() * 6; yer(u, d); const kt = Math.round(h / 3.8); for (let j = 0; j < kt; j++) { const t = j / kt, a = w * (1 + 0.20 * sin(t * 3 + e)), c = 9 * (1 + 0.25 * cos(t * 2.6 + e)), x = 3 * sin(t * 2.2 + e); k.boya([0.05, 0.05, 0.05], N.CAM); k.don([[1, 3.4 + j * 3.8], [1, 3.4 + j * 3.8 + 2.7]].map(q => [a, q[1]]), 14, x, 0); k.boya(R() < 0.8 ? BEYAZ : FIR, N.KUSAK); k.don([[a + 0.7, 3.4 + j * 3.8 + 2.7], [a + 0.7, 3.4 + j * 3.8 + 3.8]], 14, x, 0); void c; } }
  // المركز الثقافي: كثبان بيضاء على الماء
  yer(150, -30); for (const [x, w, h, z] of [[0, 34, 25, 0], [27, 25, 17, 8], [-29, 23, 15, 6]]) { k.boya([0.86, 0.80, 0.68], N.ALTIN); k.don(kubbe(w, 3.4, h / w, 10, 0.05), 30, x, z); k.boya(BEYAZ, N.KUSAK); for (let j = 1; j < 5; j++) { const a = j / 5 * PI / 2; k.don([[w * cos(a) * 1.012, 3.4 + h * pow(sin(a), 0.92)], [w * cos(a) * 1.008, 4.3 + h * pow(sin(a), 0.92)]], 30, x, z); } }
  // جامع بقبة ذهبية وخمس منارات
  yer(214, 24); k.boya([0.78, 0.70, 0.56], N.DUZ); k.kutu(-28, 28, 3, 15, -20, 20); k.boya(ALT, N.ALTIN); k.don([[12.5, 15], [12.5, 19]], 24); k.don(kubbe(12.8, 19, 1.0, 10, 0.08), 28); k.boya([0.80, 0.73, 0.60], N.DUZ); for (const [x, z, h] of [[-24, 24, 45], [24, 24, 45], [-30, -20, 45], [30, -20, 45], [0, 34, 86]]) { k.don([[2.1, 3], [1.7, h * 0.62], [2.7, h * 0.63], [2.7, h * 0.67], [1.3, h * 0.68], [1.2, h * 0.86], [0, h]], 12, x, z); k.boya(ALT, N.NEON); k.don([[2.8, h * 0.64], [2.8, h * 0.66]], 12, x, z); k.boya([0.80, 0.73, 0.60], N.DUZ); }
  // سارية العلم والعلم العماني
  yer(66, -52); k.boya([0.7, 0.7, 0.7], N.NEON); k.don([[0.9, 3], [0.45, 128]], 8); k.boya([0.9, 0.88, 0.84], N.BAYRAK); k.dort([0.8, 100, 0], [40, 100, 0], [40, 126, 0], [0.8, 126, 0], { uv: [[0, 0], [1, 0], [1, 1], [0, 1]] });
  // جسر المشاة المقوس فوق القناة
  yer(12, -58); k.boya(FIR, N.NEON); for (let i = 0; i < 24; i++) { const f = i / 24 * PI, g = (i + 1) / 24 * PI, p = a => [-44 * cos(a), 5 + 21 * sin(a), 0]; const A = p(f), B = p(g); k.dort([A[0], A[1], 0], [B[0], B[1], 0], [B[0], B[1] + 1.3, 0], [A[0], A[1] + 1.3, 0]); if (i % 2) k.dort([A[0] - 0.14, 5, 0], [A[0] + 0.14, 5, 0], [A[0] + 0.14, A[1], 0], [A[0] - 0.14, A[1], 0]); } k.boya(BEYAZ, N.NEON); k.dort([-46, 4.4, 0.5], [46, 4.4, 0.5], [46, 5.6, 0.5], [-46, 5.6, 0.5]);
  // المرسى: يخوت مضيئة، ونخيل من ضوء
  for (let i = 0; i < 34; i++) { const u = -215 + i * 8.4 + R() * 3; yer(u, -78 - R() * 22, (R() - 0.5) * 0.6); k.boya([0.75, 0.75, 0.73], N.DUZ); k.kutu(-1.5, 1.5, 0, 2.2, -5.5, 5.5, { ust: 0.9 }); k.boya(BEYAZ, N.NEON); k.kutu(-1.1, 1.1, 2.3, 3.2, -3, 2); if (R() < 0.5) { k.boya([0.6, 0.6, 0.6], N.DUZ); k.kutu(-0.12, 0.12, 2, 13 + R() * 6, -0.1, 0.1); } }
  for (let u = -244; u < 246; u += 9.5) { yer(u, -kiyi(u) - 60); k.boya(ALT, N.NEON); k.don([[0.12, 3.4], [0.12, 8.2]], 5); k.boya([0.42, 0.95, 0.36], N.KUSAK); for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * PI; k.dort([0, 8.4, 0], [cos(a) * 1.6 - 0.3, 9.5, sin(a) * 1.6], [cos(a) * 3.1, 7.6, sin(a) * 3.1], [cos(a) * 1.6 + 0.3, 9.1, sin(a) * 1.6]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(k.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(k.N, 3)); g.setAttribute('renk', new THREE.Float32BufferAttribute(k.C, 4)); g.setAttribute('uvt', new THREE.Float32BufferAttribute(k.U, 3)); g.setIndex(k.I);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...ortak, uTa: b.U.uTa },
    vertexShader: `in vec4 renk; in vec3 uvt; uniform float uTa; ${AYNA_VS} out vec3 wp, nn, q; out vec4 rk; void main(){ vec3 p = position; if(uvt.z > 4.5) p.x += uvt.x*(2.2*sin(uTa*1.7 - uvt.x*5.0) + 1.1*sin(uTa*2.9 - uvt.x*9.0)); wp = p; nn = normal; q = uvt; rk = renk; gl_Position = perde(wp); }`,
    fragmentShader: `precision highp float; precision highp int; in vec3 wp, nn, q; in vec4 rk; out vec4 o; uniform float uPikselB; uniform highp sampler2D uBulut; ${gokGLSL} ${AYNA_FS} ${KENT_GLSL}
      float rs(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
      void main(){ sualti(wp.y); vec3 n = dot(nn,nn) > 1e-8 ? normalize(nn) : vec3(0.0,1.0,0.0), v = normalize(uGoz - wp); if(dot(n,v) < 0.0) n = -n; int t = int(q.z + 0.5); float y = smoothstep(0.30, 0.60, uGece); vec3 c = rk.rgb, e = vec3(0.0); vec3 L = gokOrtami(n) + gunesIsigi()*max(dot(n,uGunes),0.0)*0.26; vec3 rf = reflect(-v,n); rf.y = abs(rf.y);
        if(t == 1){ vec2 g = q.xy/vec2(3.1, 3.7), w = fwidth(g), f = fract(g); float s = rs(floor(g)), a = step(0.46, s)*smoothstep(0.0, 0.08 + w.x, f.x)*smoothstep(0.0, 0.08 + w.x, 1.0 - f.x)*smoothstep(0.10, 0.18 + w.y, f.y)*smoothstep(0.10, 0.18 + w.y, 1.0 - f.y); a = mix(a, 0.34, smoothstep(0.45, 1.1, max(w.x, w.y))); vec3 k = mix(vec3(1.0,0.72,0.40), vec3(0.72,0.86,1.0), step(0.80, s)); e = k*a*(0.20 + 0.42*rs(floor(g) + 7.0)); float dg = smoothstep(0.90, 1.0, sin((q.x + q.y*0.55)*0.42))+ smoothstep(0.90, 1.0, sin((q.x - q.y*0.55)*0.42)); e += vec3(0.80,0.88,1.0)*0.12*dg; c = mix(c, vec3(0.02,0.03,0.035), 0.5); L += gokRengi(rf)*(0.25 + 2.0*pow(1.0 - max(dot(n,v),0.0), 4.0)); }
        else if(t == 2){ e = c*1.05; c *= 0.4; }
        else if(t == 3){ e = c*0.52; c *= 0.5; }
        else if(t == 4){ float yk = clamp((wp.y - (${DENIZ_Y.toFixed(1)}))/34.0, 0.0, 1.0); e = c*(0.34*(1.0 - 0.6*yk) + 0.10)*(0.55 + 0.45*max(n.y, 0.0) + 0.3*texture(uBulut, wp.zy/17.0).b); }
        else if(t == 5){ vec3 F = q.y > 0.667 ? vec3(0.80,0.78,0.74) : q.y > 0.333 ? vec3(0.62,0.02,0.03) : vec3(0.02,0.30,0.09); if(q.x < 0.30) F = vec3(0.62,0.02,0.03); vec2 h = (q.xy - vec2(0.15,0.83))/vec2(0.075,0.115); F = mix(F, vec3(0.85), smoothstep(1.0,0.7,length(h))*step(0.35, abs(sin(atan(h.y,h.x)*2.0))+0.4*step(length(h),0.4))); e = F*0.62*(0.8 + 0.25*sin(q.x*9.0 - 2.0)); c = F; }
        else { float h = max(wp.y - (${DENIZ_Y.toFixed(1)}), 0.0); e = c*vec3(1.0,0.74,0.44)*(0.30*exp(-h/16.0) + 0.09); }
        o = vec4(sis(c*L*0.8 + e*y, uGoz, wp), 1.0); }` })); m.frustumCulled = false; return m;
}
