// Koşunun izi: yolda ve denizde tebeşirin arkasından kabaran toz. Uca bağlı bir koni gibi durur, içinden dünya akar; hız buradan okunur.
// Işın yürütülür: karşıdan alçak güneş, sonra sokak lambaları, en sonda çizginin kendi aklığı aydınlatır. Yaş, yolun kendi zaman tablosundan (geri sarılır).
import * as THREE from 'three';
import * as G from '../../cekirdek/glsl.js';
import { hacimGLSL } from './hacim.js';
import { isikliGLSL, KUTU } from './govde.js';
import { CIZGI, cizgiS } from '../../cekirdek/yazilar.js';
import { yolda } from '../../cekirdek/dunya.js';
const N = 1600, tab = ad => { const [a, b] = CIZGI[ad], s = new Float64Array(N + 1); for (let i = 0; i <= N; i++) s[i] = cizgiS(a + (b - a) * i / N); return { a, b, s }; };
const TAB = [tab('dere'), tab('karsi')];
/** Çizginin s metreye vardığı an */
export function varis(s) { for (const t of TAB) { if (s > t.s[N]) continue; if (s <= t.s[0]) return t.a; let i = 0, j = N; while (j - i > 1) { const m = (i + j) >> 1; t.s[m] <= s ? i = m : j = m; } return t.a + (t.b - t.a) * (i + (s - t.s[i]) / Math.max(1e-9, t.s[j] - t.s[i])) / N; } return TAB[1].b; }
export function izKur(b, hac, isk) {
  const u = { ...b.isik.U, ...isk, hac: { value: hac }, uKam: b.U.uKam, izO: { value: new THREE.Vector3() }, izT: { value: new THREE.Vector3() }, izY: { value: new THREE.Vector3() }, izN: { value: new THREE.Vector3() }, izA: { value: new Float32Array(10) }, izP: { value: new THREE.Vector4() }, izB: { value: new THREE.Vector4() }, izG: { value: 0 }, izR: { value: new THREE.Vector3(1, 1, 1) }, izK: { value: 0 } };
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `uniform vec3 izO, izT, izY, izN; uniform vec4 izB; out vec3 wp; void main(){ vec3 k = vec3(mix(-izB.x, 0.06*izB.w, position.x+0.5), position.y*2.0*izB.y, mix(0.0, izB.z, position.z+0.5)); wp = izO + izT*k.x + izY*k.y + izN*k.z; gl_Position = projectionMatrix*viewMatrix*vec4(wp,1.0); }`,
    fragmentShader: `precision highp float; precision highp int; in vec3 wp; out vec4 o; uniform vec3 uKam, izO, izT, izY, izN; uniform float izA[10], izG, izK; uniform vec3 izR; uniform vec4 izP, izB; ${isikliGLSL(b)} ${G.gurultu} ${hacimGLSL}
    // izP: x ucun s'i (m), y akışta uzama, z güç, w ölçek ; izB: boy, yarı en, yükseklik, ölçek
    float yasi(float d){ float x = d < 0.5 ? d*2.0 : clamp(1.0 + log2(d*2.0), 0.0, 8.99); int i = int(x); return mix(izA[i], izA[i+1], x - float(i)); }
    void main(){ vec3 rd = normalize(wp - uKam), ro = uKam - izO, a = vec3(dot(ro,izT), dot(ro,izY), dot(ro,izN)), r = vec3(dot(rd,izT), dot(rd,izY), dot(rd,izN)); vec3 b0 = vec3(-izB.x, -izB.y, 0.0), b1 = vec3(0.06*izB.w, izB.y, izB.z), iv = 1.0/(r + 1e-7), p0 = (b0-a)*iv, p1 = (b1-a)*iv, mn = min(p0,p1), mx = max(p0,p1); float t0 = max(max(mn.x,mn.y),max(mn.z,0.02)), t1 = min(mx.x,min(mx.y,mx.z)); if(t1 <= t0) discard;
      float K = izP.w, dt = (t1-t0)/26.0, t = t0 + dt*fract(52.9829189*fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056,0.00583715))) + 0.6180340*float(int(izP.x*977.0) & 1023)), T = 1.0; vec3 L = vec3(0.0), l = tbYon(); float cs = dot(l, rd), faz = 0.16 + 0.24*(0.5+0.5*cs) + 2.3*pow(max(0.0,0.5+0.5*cs), 9.0); vec3 gun = (tbIc > 0.5 ? tbGunH(izO) : gunesIsigi()*0.318)*faz;
      for(int i=0;i<26;i++){ vec3 q = a + r*t; float dm = -q.x, d = max(dm,0.0)/K, ya = yasi(dm), y = (q.y - izK*dm*dm)/K, h = q.z/K; float W = 0.012 + 0.165*pow(d,0.72) + 0.12*min(ya,3.0), H = 0.010 + 0.155*pow(d,0.78) + 0.09*min(ya,4.0);
        float yy = y/W, hh = h/H, zarf = exp(-yy*yy*1.3)*exp(-hh*1.15)*(0.10*smoothstep(-0.01,0.03,dm/K) + 0.90*smoothstep(0.05,0.62,dm/K)); float yg = exp(-ya*0.85)*smoothstep(0.0, 0.5, izP.z);
        if(zarf*yg > 0.004){ vec3 np = vec3(yy*0.34*min(W*3.0,1.2) + 0.2, hh*0.20*min(H*4.0,1.2) - ya*0.05, (izP.x - dm)/K*0.33/izP.y); float n = tbHc(np, 0.0).r, n2 = tbHc(np*vec3(3.1,3.1,2.7) + 0.3, 0.0).r, n3 = tbHc(vec3(np.xy*7.0, np.z*3.0) + 0.6, 0.0).r;
          float ro2 = zarf*yg*max(0.0, 0.12 + 2.1*n + 1.6*n2 + 1.25*n3)*0.36*izP.z/(pow(W*H,0.80)*K); float al = 1.0 - exp(-ro2*dt); vec3 P = uKam + rd*t;
          vec3 E = gun*tbYolGun(izP.x - dm) + (tbCevre(P, izN)*(0.55 + 0.45*min(hh,1.0)) + tbLambalar(P, rd)) + izG*izR*0.26*exp(-(yy*yy*9.0 + hh*3.2)); L += T*al*vec3(0.86,0.85,0.80)*E; T *= 1.0 - al; if(T < 0.03) break; }
        t += dt; }
      float A = 1.0 - T; if(A < 0.002) discard; float yk = smoothstep(0.0, 1.0, t1); o = vec4(min(max(L,0.0),400.0), A)*yk; }` });
  const o = new THREE.Mesh(KUTU, m); o.frustumCulled = false; o.renderOrder = 24; const q0 = {}, q1 = {}, q2 = {};
  return { o, u, guncelle(T, kam, gece, bek = 0) {
    const D = CIZGI.dere, C = CIZGI.karsi; if (!(T > D[0] + 0.55 && T < C[1] + 1.6)) { o.visible = false; return; } const s = cizgiS(T), karsi = s > 480.5, v = (cizgiS(T + 0.004) - cizgiS(T - 0.004)) / 0.008; yolda(s, q0); if (q0.n.y < 0.8) { o.visible = false; return; }
    yolda(Math.max(12, s - 1.2), q1); yolda(Math.max(12, s - 5), q2); const uz = kam.position.distanceTo(q0.p), K = karsi ? Math.min(34, Math.max(1.6, uz / 11)) : Math.min(2.2, Math.max(1, uz / 14));
    u.izO.value.copy(q0.p); u.izT.value.copy(q0.t); u.izN.value.copy(q0.n); u.izY.value.crossVectors(q0.n, q0.t).normalize(); const w = q2.p.sub(q0.p), dx = -w.dot(q0.t), dy = w.dot(u.izY.value); u.izK.value = dx > 0.5 ? dy / (dx * dx) : 0;
    const A = u.izA.value; let guc = 0; for (let i = 0; i < 10; i++) { const d = (i ? 0.5 * Math.pow(2, i - 1) : 0) * 1; A[i] = Math.max(0, T + bek - varis(Math.max(12.2, s - d))); if (s - d < 16) A[i] += 3 * Math.min(1, (16 - s + d) / 3); }
    for (let i = 0; i < 5; i++) { const t = T - i * 0.05; guc = Math.max(guc, Math.min(1, (cizgiS(t) - cizgiS(t - 0.02)) / 0.02 / 26) * (1 - i * 0.12)); } const boy = Math.min(karsi ? 60 * K : 46, Math.max(3, v * 1.6 + 6)); u.izP.value.set(s, 1 + v * (b.film ? 1 / 120 / 14 : 1 / 130) * 1.2 / K, 0.18 + 0.82 * guc, K); const g = Math.min(1, boy / K / 20);
    u.izB.value.set(boy, K * (0.35 + 1.5 * g), K * (0.45 + 1.25 * g), K); u.izG.value = gece; o.visible = guc > 0.01;
  } };
}
