// Tebeşir vuruşları: nokta dizilerinden tahta dokusuna. Her parça bir dörtgendir; hepsi zamana göre sıralıdır, böylece
// yalnız (Ta, Tb] arasında çizilen parça dokuya eklenir. Harman en büyüğü alır: aynı parçayı iki kez basmak sonucu değiştirmez.
//  r: birikim (basınç x temas; 0..1)   g: çizginin çevresine saçılan ince toz
import * as THREE from 'three';
import * as G from '../../cekirdek/glsl.js';
import { AR } from '../../cekirdek/dil.js';

export const izGLSL = /* glsl */`
// Tebeşirin bıraktığı iz. sx: vuruş boyunca (m), dy: enine (m), dist: eksene uzaklık, tek: teksel boyu (m)
const vec2 YATIK = vec2(0.8497,-0.5273);                                   // elde tutulan tebeşirin tahtadaki izdüşümü
float bant(float tek, float dalga){ return 1.0 - smoothstep(0.30, 0.85, tek/dalga); }
float tebesirIzi(vec2 m, vec2 t, float s, float dy, float dist, float kal, float p, float toh, float tek){
  ${AR ? 'return (1.0 - smoothstep(0.84, 1.0, dist/(0.5*kal*(0.90 + 0.10*p) + 0.0002*(dg2(m*900.0) - 0.5))))*0.9;' : ''}
  vec2 n = vec2(-t.y, t.x); float c = dot(t, YATIK), yan = dot(n, YATIK), taraf = dy > 0.0 ? 3.7 : 19.3;
  float w = 0.5*kal*mix(1.08, 0.80, c*c)*(0.86 + 0.20*p);                  // eğik aşınmış uç: kalınlık yöne göre değişir
  float k1 = dg2(vec2(s*70.0/(kal*90.0+0.1), toh*31.7+taraf)), k2 = dg2(vec2(s*310.0, toh*11.3+taraf)), k3 = dg2(vec2(s*1100.0, toh*5.1+taraf));
  float r = dist/(w*(0.80 + 0.22*k1 + 0.13*k2*bant(tek,0.0032) + 0.08*k3*bant(tek,0.0009)));
  float e = clamp(dy/w, -1.2, 1.2), prof = (1.0 - smoothstep(0.46, 1.12, r))*(1.0 + 0.30*yan*e);     // yatık yanda daha çok bastırır
  // boyuna keçe gibi çizgiler: ucun kendi pürüzü tahtada iz sürer
  float d = dy + 0.0006*(dg2(vec2(s*60.0, toh*3.0))-0.5);
  float a = dg2(vec2(d*640.0+toh*3.3, s*27.0)), b = dg2(vec2(d*1500.0+toh*13.1, s*70.0)), c2 = dg2(vec2(d*3600.0+toh*5.7, s*210.0));
  float cz = 0.42*a + 0.34*mix(0.5,b,bant(tek,0.00066)) + 0.24*mix(0.5,c2,bant(tek,0.00028));
  float ol = smoothstep(0.76, 0.93, dg2(vec2(d*1050.0+toh*7.7, s*21.0)))*(0.35 + 0.65*dg2(vec2(s*190.0, toh*2.3+d*300.0)))*bant(tek,0.0009);           // sert tanenin açtığı boş çizgi
  float yer = dg2(m*145.0)*0.6 + dg2(m*61.0+9.1)*0.4;                       // tahtanın dalgası: kimi yerde uç havada kalır
  float B = prof*p*(0.44 + 0.62*cz + 0.46*(yer-0.5))*(1.0 - 0.55*ol);
  B += prof*0.30*exp(-max(s,0.0)/0.0022)*p;                                // ilk değiş: küçük yığın
  return clamp(B*1.06, 0.0, 1.0); }
`;

const VS = /* glsl */`in vec4 ab, zp, ek; in float kut; uniform float uT; uniform vec4 pen; out vec2 m; flat out vec4 vab, vzp, vek; flat out vec3 vk;
void main(){ vec2 a = ab.xy, d = ab.zw - a; float L = max(length(d), 1e-6), u = clamp((uT - zp.x)/max(zp.y - zp.x, 1e-6), 0.0, 1.0); vec2 t = d/L, n = vec2(-t.y, t.x);
  float ef = 0.0008 + 0.15*ek.x, R = ek.x*0.60 + 3.2*ef; vec2 of = (position.x < 0.0 ? -t*R : t*(L*u + R)) + n*position.y*R, p = a + of; if(position.x*t.y*R + n.y*position.y*R < 0.0) p.y -= 1.8*3.2*ef;   // toz aşağı uzar: yalnız alt köşeler iner
  m = p; vab = vec4(a, t); vzp = zp; vek = ek; vk = vec3(L, L*u, kut);
  gl_Position = uT < zp.x ? vec4(2.0,2.0,2.0,1.0) : vec4((p - pen.xy)/(pen.zw - pen.xy)*2.0 - 1.0, 0.0, 1.0); }`;
const FS = /* glsl */`precision highp float; precision highp int; in vec2 m; flat in vec4 vab, vzp, vek; flat in vec3 vk; uniform float uTek, uLeke; uniform vec4 uAg; out vec4 o;
${G.gurultu} ${izGLSL}
void main(){ vec2 w = m - vab.xy, t = vab.zw, n = vec2(-t.y, t.x); float sx = dot(w,t), dy = dot(w,n), sc = clamp(sx, 0.0, vk.y), kal = vek.x; vec2 h = w - t*sc; float dist = length(h), p = mix(vzp.z, vzp.w, sc/vk.x);
  if(vk.z > 0.5){ float e = -1.0; if(vk.z < 1.5 || vk.z > 2.5) e = -sx; if(vk.z > 1.5) e = max(e, sx - vk.y + (vk.y < vk.x - 1e-6 ? 0.0018 : 0.0));   // çizilirken uç biraz geriden gelir: ara hal bitmiş çizginin dışına taşmaz
    // ölçekli çizginin uçları küttür: boyu tam ölçüdür. Uç pürüzü parçanın tam boyundan (vk.x) okunur ki yarım çizilmiş hali iz bırakmasın
    e += 0.0011*(dg2(vec2(dy*420.0, vek.w*3.0 + step(0.0, sx - vk.x*0.5)*7.0))-0.5) + 0.0005*(dg2(vec2(dy*1700.0, vek.w*5.0))-0.5); if(e > -0.0022){ float w = kal*0.46, rc = 0.0021; vec2 k = vec2(e + rc, abs(dy) - w + rc); dist = max(abs(dy), w + min(max(k.x, k.y), 0.0) + length(max(k, 0.0)) - rc); } }
  float B = dist < kal*0.70 ? tebesirIzi(m, t, vek.y + sx, dy, dist, kal, p, vek.w, uTek) : 0.0; B = min(1.0, B*vek.z);
  vec2 g = h; if(g.y < 0.0) g.y *= 0.36;                                     // dökülen toz aşağıda birikir
  float hd = max(length(g) - kal*0.38, 0.0), toz = p*(0.010 + 0.75*kal)*max(0.0, exp(-hd/(0.0008 + 0.15*kal)) - 0.0408)*(0.25 + 3.0*dg2(m*95.0)*dg2(m*vec2(410.0,300.0)+5.0));
  if(uLeke > 0.5){ float l = dg2(m*vec2(4.1,5.3)+3.0)*0.55 + dg2(m*vec2(13.0,17.0))*0.45; B *= 0.15 + 2.2*smoothstep(0.35, 0.78, l); }
  o = vec4(B*uAg.x + toz*uAg.z, toz*uAg.w + B*uAg.y, 0.0, 1.0); }`;

export class Vuruslar {
  constructor() { this.D = []; this.n = 0; this.kap = 0; this.sirali = true; this.sonT0 = -1e9;
    this.u = { uT: { value: 0 }, uTek: { value: 0.0005 }, uLeke: { value: 0 }, pen: { value: new THREE.Vector4(-1, -1, 1, 1) }, uAg: { value: new THREE.Vector4(1, 0, 0, 1) } };   // uAg: birikim->r, birikim->g, toz->r, toz->g
    this.m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.u, vertexShader: VS, fragmentShader: FS, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.ag = new THREE.Mesh(new THREE.BufferGeometry(), this.m); this.ag.frustumCulled = false; this.sahne = new THREE.Scene(); this.sahne.add(this.ag); this.kirliA = 0; }
  /** Tek parça: x0,y0,x1,y1, t0,t1, p0,p1, kal, s0, bastırma (1), tohum, küt (0 yok, 1 başta, 2 sonda, 3 ikisinde) */
  parca(...d) { this.D.push(d); if (d[4] < this.sonT0 - 1e-9) this.sirali = false; else this.sonT0 = d[4]; this.n++; }
  /** Bir vuruş (yazı motorunun biçimi: {x,y,p,t} ve varsa k: kalınlık çarpanı). Köşeler korunur, eğriler sıklaştırılır. */
  vurus(v, { kal, T0 = 0, tohum = 1, kut = 0, kat = 1, dx = 0, dy = 0 } = {}) {
    const n = v.x.length, X = v.x, Y = v.y; if (n < 2) return; const ad = Math.max(0.0011, kal * 0.30); let s = 0;
    const kose = i => { if (i <= 0 || i >= n - 1) return true; const a = X[i] - X[i - 1], b = Y[i] - Y[i - 1], c = X[i + 1] - X[i], d = Y[i + 1] - Y[i]; return (a * c + b * d) < 0.80 * Math.hypot(a, b) * Math.hypot(c, d); };
    let px = X[0], py = Y[0], ko = true;
    for (let i = 0; i < n - 1; i++) {
      const L = Math.hypot(X[i + 1] - X[i], Y[i + 1] - Y[i]), k = Math.max(1, Math.ceil(L / ad)), k1 = kose(i + 1), a0 = ko ? i : i - 1, a3 = k1 ? i + 1 : i + 2;
      const m = (A, u) => { const a = A[a0], b = A[i], c = A[i + 1], d = A[a3], t1 = ko ? c - b : (c - a) / 2, t2 = k1 ? c - b : (d - b) / 2, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * b + (u3 - 2 * u2 + u) * t1 + (3 * u2 - 2 * u3) * c + (u3 - u2) * t2; };
      for (let j = 1; j <= k; j++) { const u = j / k, u0 = (j - 1) / k, x = m(X, u), y = m(Y, u), l = Math.hypot(x - px, y - py); this.parca(px + dx, py + dy, x + dx, y + dy, T0 + v.t[i] + (v.t[i + 1] - v.t[i]) * u0, T0 + v.t[i] + (v.t[i + 1] - v.t[i]) * u, (v.p[i] + (v.p[i + 1] - v.p[i]) * u0) * kat, (v.p[i] + (v.p[i + 1] - v.p[i]) * u) * kat, kal * (v.k ? v.k[i] + (v.k[i + 1] - v.k[i]) * (u0 + u) / 2 : 1), s, 1, tohum, kut); s += l; px = x; py = y; }
      ko = k1;
    }
  }
  /** Eklenenleri ekran kartına yaz. Yalnız sona ekleme varsa yalnız yeni parça yüklenir. */
  yukle() {
    if (!this.sirali) { this.D.sort((a, b) => a[4] - b[4]); this.sirali = true; this.kirliA = 0; } const g = this.ag.geometry, N = this.n;
    if (N > this.kap) { const k = this.kap = Math.max(1024, Math.ceil(N * 1.5)), P = new Float32Array(k * 12), I = new Uint32Array(k * 6); for (let i = 0; i < k; i++) { P.set([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], i * 12); const a = i * 4; I.set([a, a + 1, a + 2, a, a + 2, a + 3], i * 6); }
      const y = new THREE.BufferGeometry(); y.setAttribute('position', new THREE.BufferAttribute(P, 3)); for (const [ad, b] of [['ab', 4], ['zp', 4], ['ek', 4], ['kut', 1]]) { const a = new THREE.BufferAttribute(new Float32Array(k * 4 * b), b); a.setUsage(THREE.DynamicDrawUsage); y.setAttribute(ad, a); } y.setIndex(new THREE.BufferAttribute(I, 1)); g.dispose(); this.ag.geometry = y; this.kirliA = 0; }
    const y = this.ag.geometry, A = y.attributes, i0 = this.kirliA; if (i0 >= N) return; this.t0 = this.t0 && this.t0.length >= this.kap ? this.t0 : Float64Array.from({ length: this.kap }, (_, i) => this.t0?.[i] ?? 0); this.t1 = this.t1 && this.t1.length >= this.kap ? this.t1 : Float64Array.from({ length: this.kap }, (_, i) => this.t1?.[i] ?? 0);
    for (let i = i0; i < N; i++) { const d = this.D[i]; this.t0[i] = d[4]; this.t1[i] = d[5]; for (let k = 0; k < 4; k++) { const j = i * 4 + k; A.ab.array.set([d[0], d[1], d[2], d[3]], j * 4); A.zp.array.set([d[4], d[5], d[6], d[7]], j * 4); A.ek.array.set([d[8], d[9], d[10], d[11]], j * 4); A.kut.array[j] = d[12] || 0; } }
    for (const [ad, b] of [['ab', 4], ['zp', 4], ['ek', 4], ['kut', 1]]) { A[ad].clearUpdateRanges(); if (i0 > 0) A[ad].addUpdateRange(i0 * 4 * b, (N - i0) * 4 * b); A[ad].needsUpdate = true; } this.kirliA = N;
  }
  _ara(A, T) { let a = 0, b = this.n; while (a < b) { const m = (a + b) >> 1; A[m] <= T ? a = m + 1 : b = m; } return a; }   // A[i] <= T olanların sayısı
  /** (Ta, Tb] arasında çizilen parçaları basar. Dönen: çizilen parça sayısı */
  ciz(r, rt, kam, pen, tek, Ta, Tb, ag = null, i0 = null, i1 = null) {
    this.yukle(); let a = i0 ?? Math.max(0, this._ara(this.t1, Ta) - 0), b = i1 ?? this._ara(this.t0, Tb); if (b <= a) return 0;
    const g = this.ag.geometry; g.setDrawRange(a * 6, (b - a) * 6); this.u.uT.value = Tb; this.u.uTek.value = tek; this.u.pen.value.set(...pen); this.u.uAg.value.set(...(ag || [1, 0, 0, 1])); r.setRenderTarget(rt); r.render(this.sahne, kam); return b - a;
  }
  /** (Ta, Tb] arasında çizilmiş parçaların kapladığı dikdörtgen (m), yoksa null */
  kutu(Ta, Tb) { this.yukle(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = this._ara(this.t1, Ta), n = this._ara(this.t0, Tb); i < n; i++) { const d = this.D[i], ef = 0.0008 + 0.15 * d[8], R = d[8] * 0.6 + 3.2 * ef + 0.002; x0 = Math.min(x0, d[0] - R, d[2] - R); x1 = Math.max(x1, d[0] + R, d[2] + R); y0 = Math.min(y0, d[1] - R - 5.8 * ef, d[3] - R - 5.8 * ef); y1 = Math.max(y1, d[1] + R, d[3] + R); } return x1 > x0 ? [x0, y0, x1, y1] : null; }
  bosalt() { this.D.length = 0; this.n = 0; this.kirliA = 0; this.sonT0 = -1e9; this.sirali = true; }
}
