// Tebeşir tozu: ince taneler, yumuşak bulut, kırıntılar ve kırıntıların gölgesi. Hepsi doğum tablosundan (tablo.js), kapalı formda.
import * as THREE from 'three';
import * as G from '../../cekirdek/glsl.js';
import { hacimGLSL } from './hacim.js';
import { isikliGLSL } from './govde.js';
import { M } from './tablo.js';
import { TAHTA, OLUK } from '../../cekirdek/dunya.js';

/** Doğum + hareket. dogum(k) numaralı taneyi okur; yer(D, yas, ...) o yaştaki konumu verir. */
export const hareketGLSL = /* glsl */`
precision highp sampler2D;
uniform sampler2D dogT; uniform int uSon, uHalka; uniform float yT, yTa, yDt, yAra, yEk; uniform mat4 vpA, vpB; uniform vec2 uEkran; uniform vec3 uKam; uniform float uPiksel;
uniform vec3 kP2, kA2; uniform float kL2;                                                      // tebeşirin şimdiki yeri: gölgesi tozun üstüne de düşer
vec4 tbR4(int k, int s){ uvec3 v = pcg3(uvec3(uint(k), uint(s), 77u)), w = pcg3(v + 9u); return vec4(vec3(v), float(w.x))*(1.0/4294967295.0); }
vec4 tbSatir(int i, int j){ if(uHalka > 0) i = i % uHalka; int o = i*4 + j; return texelFetch(dogT, ivec2(o & 1023, o >> 10), 0); }
struct Dog { vec3 p; float T; vec3 n; float tur; vec3 v; vec3 a; float L; };
Dog tbDogum(int k){ int i = k/${M}; float f = (float(k - i*${M}) + 0.5)/${M}.0; vec4 a = tbSatir(i,0), b = tbSatir(i+1,0), n = tbSatir(i,1), v = tbSatir(i,2), e = tbSatir(i,3); Dog D;
  if(b.w - a.w < 0.02 && b.w >= a.w){ D.p = mix(a.xyz, b.xyz, f); D.T = mix(a.w, b.w, f); D.v = mix(v.xyz, tbSatir(i+1,2).xyz, f); } else { float d = f*${M}.0/v.w; D.T = a.w + d; D.p = a.xyz + v.xyz*d; D.v = v.xyz; }
  D.n = n.xyz; D.tur = n.w; D.a = e.xyz; D.L = e.w; return D; }
void tbTaban(vec3 n, out vec3 u, out vec3 v){ u = normalize(abs(n.y) < 0.9 ? cross(vec3(0,1,0), n) : cross(vec3(0,0,1), n)); v = cross(n, u); }
// durakta T donar, toz donmaz: önceki adımda doğanlara o durağın süresi eklenir
float tbYas(Dog D){ return yT - D.T + (D.T < yAra ? yEk : 0.0); }
// boy: çap (mm). iri: 0 un, 1 kırıntı
struct Ilk { vec3 p; vec3 v; float tau; float vt; float girdap; float omur; float kat; };   // kat: yüzeyden en az uzaklık (m), <0 ise yüzey yok
float tbLimit(float mm){ return mm < 0.1 ? 28.0*mm*mm : min(0.28 + 5.2*(mm-0.1), 6.0); }
Ilk tbIlk(Dog D, int k, float mm){
  vec4 a = tbR4(k, 1), b = tbR4(k, 2); vec3 U, W; tbTaban(D.n, U, W); Ilk I; float vt = tbLimit(mm), iri = smoothstep(0.10, 0.45, mm); I.vt = vt; I.tau = max(vt/9.81, 0.030 + 0.05*a.w); I.girdap = 1.0 - iri; I.kat = 0.0002 + mm*0.0005; float th = 6.28318*a.x; vec3 yon = U*cos(th) + W*sin(th); I.omur = mix(0.7 + 1.1*a.z*a.z, 1.8, iri);
  if(D.tur < 0.5 || D.tur > 4.5 && D.tur < 5.5){ // yazarken: ucun ağzından, iki yana ve aşağı
    float hz = length(D.v); I.p = D.p + yon*(0.0035 + 0.0035*sqrt(a.y)) + D.n*0.0006*b.x; I.v = D.v*(0.04 + 0.30*b.y*b.y) + yon*(0.03 + 0.20*b.z*b.z)*(0.5+0.5*hz) + D.n*(0.02 + 0.30*b.w*b.w*b.w); if(D.tur > 4.5) I.kat = -1.0; }
  else if(D.tur < 1.5){ I.p = D.p + D.a*(D.L*0.001*a.y) + yon*0.005; vec3 e1, e2; tbTaban(D.a, e1, e2); I.p = D.p + D.a*(D.L*0.001*a.y) + (e1*cos(th)+e2*sin(th))*0.0048; I.v = D.v*(0.25 + 0.65*b.x*b.x) + (b.yzw-0.5)*0.75; I.tau = max(I.tau, 0.05+0.07*b.w); I.omur = 1.0 + 1.3*a.z; }
  else if(D.tur < 2.5){ vec3 y = cross(D.n, D.a); I.p = D.p + D.a*(a.x-0.5)*D.L*0.001 + y*(b.x < 0.72 ? -0.0275 : 0.0275)*(0.96+0.1*b.y) + D.n*0.004*b.z; I.v = D.v*(0.10 + 0.30*b.w) + y*(-0.10*a.y) + D.n*(0.02 + 0.22*a.w*a.w) + (b.xyz-0.5)*0.12; I.vt = max(I.vt, 0.10 + 0.55*a.w); I.omur = 0.9 + 1.4*a.z; }
  else if(D.tur < 3.5){ float g = 0.35 + 0.65*a.y; I.p = D.p + yon*0.004; I.v = yon*(0.16 + 0.34*g*b.x) + D.n*(0.05 + 0.42*b.y*b.y); I.omur = 0.6 + 1.2*a.z; I.kat = 0.0005; }
  else if(D.tur < 4.5){ float hz = length(D.v); vec3 il = D.v/max(hz,1e-3), y = cross(D.n, il); float ya = (a.x+a.y+b.x-1.5)/1.5, yk = b.y*b.y; I.p = D.p + y*ya*0.012; I.v = D.v*(0.08 + 0.66*b.z*b.z) + y*ya*(0.3 + 0.105*hz) + D.n*(0.15 + 0.17*hz)*yk; I.tau = max(vt/9.81, 0.06 + 0.10*a.w); I.omur = 0.5 + 1.2*a.z;
    if(a.w > 0.86 || mm > 1.9){ I.v = D.v*(0.80 + 0.24*b.y) + y*ya*(1.1 + 0.030*hz) + D.n*(0.5 + 2.4*b.x*b.x + 0.012*hz); I.tau = 0.45 + 0.5*b.w; I.vt = 9.81*I.tau; I.omur = 0.55 + 0.4*a.z; I.girdap = 0.0; } }          // kopup tebeşirle birlikte seken parçalar
  else if(D.tur < 6.5){ I.p = D.p + D.a*(D.L*0.001*a.y*a.y); I.v = D.v*(0.10 + 0.4*b.x) + (b.yzw-0.5)*0.8; I.omur = 0.5 + 0.9*a.z; I.kat = -1.0; }
  else { // ilk vuruş: tahtaya yapışık açılan halka, önü kıvrılıp kalkar; dörtte biri ağırdan gelir
    vec3 cd = vec3(cos(th), sin(th), 0.0); float dal = tbHc(cd*0.21 + vec3(0.13,0.71,0.4), 0.0).r, ince = tbHc(cd*0.93 + vec3(0.3,0.1,0.8), 0.0).r, tel = tbHc(cd*3.1 + 0.2, 0.0).r, g = b.w < 0.28 ? 0.15 + 0.5*a.y : 0.72 + 0.28*a.y; I.p = D.p + yon*0.0060 + D.n*0.0005;
    float hz = 0.80*g*(1.0 + 1.0*dal + 0.9*ince + 0.7*tel)*mix(1.0, 1.45, iri*b.y); hz = max(hz, 0.06)*clamp(D.L/80.0, 0.2, 1.0); I.v = yon*hz + D.n*hz*(0.05 + 0.26*b.x*b.x + 0.24*iri*b.z); I.tau = max(vt/9.81, 0.040 + 0.045*a.w); I.omur = 0.45 + 1.7*a.z*a.z + 0.5*iri; }
  return I; }
vec3 tbGirdap(vec3 p, float t, float T){ return tbHc3(p*5.2 + vec3(0.0, -t*0.10, 0.0), 0.0)*0.026*(1.0-exp(-t*2.2)) + tbHc3(p*17.0 + vec3(0.2, -t*0.22, 0.6), 0.0)*0.0075*(1.0-exp(-t*3.5)) + tbHc3(p*1.55 + 0.4 + vec3(T*0.05), 0.0)*0.060*t*exp(-t*0.35); }
vec3 tbYer(Dog D, Ilk I, float t, out float yerde){
  float e = 1.0 - exp(-t/I.tau); vec3 p = I.p + I.v*I.tau*e - vec3(0,1,0)*I.vt*(t - I.tau*e); yerde = 0.0;
  if(I.girdap > 0.01){ p += I.girdap*tbGirdap(I.p + vec3(0.0, D.T*0.11, yTa*0.004), t, D.T); if(D.tur > 6.5) p += D.n*0.010*(D.L/80.0)*(1.0-exp(-t*7.0))*(0.3+0.7*fract(D.p.x*13.0 + I.omur*7.0))*I.girdap; }
  if(I.kat >= 0.0){ float h = dot(p - D.p, D.n); if(h < I.kat) p += D.n*((D.tur > 3.5 && D.tur < 4.5 && I.girdap < 0.5 ? min((I.kat - h)*0.42, 0.05*abs(sin((I.kat - h)*7.0))) + I.kat : I.kat) - h); }
  return p; }
float tbGolge(vec3 p, vec3 l){ vec3 w = p - kP2; float B = dot(kA2,l), D = dot(kA2,w), E = dot(l,w), den = max(1.0-B*B,1e-3), s = clamp((D-B*E)/den, 0.0, kL2), t = max(B*s-E, 0.0); return smoothstep(0.0042, 0.0062, length(w + l*t - kA2*s)); }
`;
const kare = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
const ONCARP = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

// Odak dışı bir noktanın obtüratör açıkken bıraktığı iz: R yarıçaplı mercek diskinin 2h boyunca gezdirilmişi (hepsi piksel)
const IZ = `float izPay(vec2 q, float R, float h){ float c = R*R - q.y*q.y; if(c <= 0.0) return 0.0; c = sqrt(c); return max(0.0, min(q.x + c, h) - max(q.x - c, -h))/(2.0*h); }`;

export function tozKur(b, hac, tablo, isk, az = 1) {
  const u = { ...b.isik.U, ...isk, hac: { value: hac }, dogT: { value: tablo.doku }, uSon: { value: 0 }, uHalka: { value: tablo.halka }, yT: { value: 0 }, yTa: { value: 0 }, yDt: { value: 0.008 }, yAra: { value: -1e9 }, yEk: { value: 0 }, vpA: { value: new THREE.Matrix4() }, vpB: { value: new THREE.Matrix4() }, uEkran: b.U.uEkran, uKam: b.U.uKam, uPiksel: b.U.uPiksel, kP2: { value: new THREE.Vector3() }, kA2: { value: new THREE.Vector3(0, 1, 0) }, kL2: { value: 0.08 }, odak: { value: 1 }, acik: { value: 0 }, bokeh: { value: 1 } }, L = [];
  const bas = `precision highp float; precision highp int; ${G.gurultu} ${hacimGLSL} ${isikliGLSL(b)} ${hareketGLSL} uniform float odak, acik, bokeh;
    const vec4 YOK = vec4(2.0,2.0,2.0,1.0);
#define KATI (bokeh > 0.8 ? 0.7 : 1.5)      // kırıntı bundan bulanıksa ağ değil yumuşak disk (canlıda ekran bulanıklığı küçük cisimde halka yapıyor)
`;
  const ekle = (n, g, vs, fs, ek, sira, dizi = L) => { g.instanceCount = Math.ceil(n * az); const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: bas + vs, fragmentShader: `precision highp float; precision highp int; out vec4 o; ` + fs, ...ek })); o.frustumCulled = false; o.renderOrder = sira; dizi.push(o); return o; };
  // --- ince taneler
  ekle(64000, kare(), `out vec2 q; flat out vec4 renk; flat out vec4 olc;
    void main(){ int k = uSon - 1 - gl_InstanceID; gl_Position = YOK; if(k < 0) return; Dog D = tbDogum(k); float yas = tbYas(D); if(yas < 0.0 || yas > 2.4) return;
      vec4 h = tbR4(k, 3); if(D.tur < 0.5 && tbHc(vec3(D.T*2.3, D.T*0.37, 0.5), 0.0).r*1.6 + 0.55 < h.w) return; float mm = 0.026 + 0.055*h.x + 0.17*pow(h.y, 5.0) + 0.42*pow(h.z, 24.0); Ilk I = tbIlk(D, k, mm); if(D.tur > 3.5 && D.tur < 4.5) mm = 0.28 + 1.4*h.x*h.x*h.x + 3.4*pow(h.y, 14.0); if(yas > I.omur) return;
      float yy; vec3 p = tbYer(D, I, yas, yy), p0 = tbYer(D, I, max(yas - yDt, 0.0), yy); if(D.n.z > 0.9 && I.kat >= 0.0 && p.y < ${OLUK.y.toFixed(3)} && p.z < 0.16) return;
      vec4 c = vpA*vec4(p,1.0), c0 = vpB*vec4(p0,1.0); if(c.w < 0.012 || c0.w < 0.01 || abs(c.x) > c.w*1.12 && abs(c0.x) > c0.w*1.12 || abs(c.y) > c.w*1.12 && abs(c0.y) > c0.w*1.12) return; vec2 s1 = c.xy/c.w*0.5*uEkran, s0 = c0.xy/c0.w*0.5*uEkran, dd = s1 - s0; float iz = length(dd); vec2 yn = iz > 0.01 ? dd/iz : vec2(1,0);
      float uz = c.w, pr = uPiksel*uz; if(D.tur < 3.5 || D.tur > 4.5) mm *= 1.0 + 0.75*min(uz, 3.6); float cap = mm*0.001/pr, coc = acik*abs(1.0/odak - 1.0/uz)/uPiksel*bokeh, r = 0.5*sqrt(max(cap*cap, 1.0) + coc*coc), alan = 0.785*cap*cap, ort = min(1.0, alan/(3.1416*r*r + 2.0*r*iz));
      float sol = smoothstep(I.omur, I.omur*0.45, yas)*smoothstep(0.03, 0.09, uz); ort *= sol; if(ort < 0.0006) return;
      vec3 l = tbYon(), v = normalize(uKam - p); float vis = tbGolge(p, l), cs = dot(l, -v);                                   // cs: +1 ışığa karşı bakış
      float kure = 0.20 + 0.52*(0.5 - 0.5*cs), ile = 0.9*pow(max(0.0, 0.5+0.5*cs), 6.0)*smoothstep(0.12, 0.03, mm);
      vec3 E = tbGunH(p)*vis*(kure + ile) + tbCevre(p, D.n)*0.85; float R = r + 0.35, hb = max(0.5*iz, 0.5); renk = vec4(vec3(0.86,0.85,0.80)*E*(0.50 + 1.0*fract(h.x*57.3 + h.y*13.7)), alan*sol*1.6/(3.1416*R*R));
      vec2 P = yn*position.x*(R + hb) + vec2(-yn.y,yn.x)*position.y*R; q = vec2(position.x*(R + hb), position.y*R); olc = vec4(R, hb, 0.0, 0.0);
      vec4 g = projectionMatrix*viewMatrix*vec4(p,1.0); gl_Position = vec4(g.xy + (P - 0.5*dd)/(0.5*uEkran)*g.w, g.zw); }`,
    `${IZ} in vec2 q; flat in vec4 renk; flat in vec4 olc; void main(){ float a = min(1.0, renk.a*izPay(q, olc.x, olc.y)); if(a < 0.0005) discard; o = vec4(min(max(renk.rgb,0.0),400.0)*a, a); }`, ONCARP, 23);
  // --- yumuşak bulut: her ~90 tanede bir, dünyaya bağlı gürültüyle yırtılmış yumak. Tebeşirin gölgesi içinden geçer.
  const isikDoku = `vec3 l = tbYon(); float cs = dot(l, normalize(wp - uKam)); float faz = 0.26 + 0.30*(0.5+0.5*cs) + 1.5*pow(max(0.0,0.5+0.5*cs), 7.0);`;
  const BL = []; ekle(700, kare(), `out vec3 wp; out vec2 q; flat out vec4 bil; flat out vec4 yuz; flat out vec3 isk; flat out vec4 mrk;
    void main(){ int kp = (uSon - 1)/150 - gl_InstanceID, k = kp*150 + 41; gl_Position = YOK; if(kp < 0 || k >= uSon) return; Dog D = tbDogum(k); float yas = tbYas(D); if(yas < 0.0 || yas > 2.6) return; vec4 h = tbR4(k, 6); Ilk I = tbIlk(D, k, 0.03); if(D.tur > 3.5 && D.tur < 4.5) return;
      I.omur = (D.tur > 6.5 ? 0.40 + 1.5*h.x*h.x : 0.9 + 0.9*h.x); if(yas > I.omur) return; I.girdap = 1.0; if(D.tur > 6.5) I.v *= 0.80; float yy; vec3 p = tbYer(D, I, yas, yy), p0 = tbYer(D, I, max(yas - yDt, 0.0), yy); if(D.n.z > 0.9 && I.kat >= 0.0 && p.y < ${(OLUK.y - 0.01).toFixed(3)}) return;
      float r = (D.tur > 6.5 ? 0.0055 : 0.0045) + (D.tur > 6.5 ? 0.034*clamp(D.L/80.0,0.3,1.0) : D.tur > 1.5 && D.tur < 2.5 ? 0.060 : 0.026)*(1.0 - exp(-yas*(D.tur > 6.5 ? 5.0 : 2.4)))*(0.6 + 0.8*h.y) + 0.010*yas; if(I.kat >= 0.0){ float hy = dot(p - D.p, D.n); p += D.n*max(0.0, 0.25*r - hy); }
      vec4 g = projectionMatrix*viewMatrix*vec4(p,1.0), c = vpA*vec4(p,1.0), c0 = vpB*vec4(p0,1.0); if(g.w < 0.03) return; vec2 dd = (c.xy/c.w - c0.xy/max(c0.w,1e-3))*0.5*uEkran; float iz = length(dd), rp = r/(uPiksel*g.w); vec2 yn = iz > 0.01 ? dd/iz : vec2(1,0);
      float a = (D.tur > 6.5 ? 0.066 : D.tur > 2.5 && D.tur < 3.5 ? 0.13 : D.tur > 1.5 && D.tur < 2.5 ? 0.42 : D.tur > 0.5 && D.tur < 1.5 ? 0.12 : D.tur > 4.5 ? 0.075 : 0.034)*(0.4 + 1.2*h.z)*pow(0.010/(0.006 + r), 0.85)*smoothstep(I.omur, I.omur*0.25, yas)*smoothstep(0.0, 0.012, yas)*rp/(rp + 0.5*iz)*smoothstep(0.04, 0.12, g.w); if(a < 0.0008) return;
      vec2 P = yn*position.x*(rp + 0.5*iz) + vec2(-yn.y,yn.x)*position.y*rp; q = position.xy; vec3 sag = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), yuk = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); wp = p + (sag*P.x + yuk*P.y)*uPiksel*g.w;
      mrk = vec4(D.p, D.tur > 6.5 ? 1.0 : 0.0); bil = vec4(a, h.w, r, yas); yuz = vec4(D.n, I.kat >= 0.0 ? dot(D.p, D.n) : -1e3); isk = tbCevre(p, D.n)*0.95; gl_Position = vec4(g.xy + (P - 0.5*dd)/(0.5*uEkran)*g.w, g.zw); }`,
    `${G.gurultu} ${hacimGLSL} ${isikliGLSL(b)} uniform vec3 kP2, kA2, uKam; uniform float kL2, yTa; in vec3 wp; in vec2 q; flat in vec4 bil; flat in vec4 yuz; flat in vec3 isk; flat in vec4 mrk;
    void main(){ float d2 = dot(q,q); if(d2 > 1.0) discard; vec3 y = wp - mrk.xyz; float ry = length(y); float isn = mrk.w*smoothstep(0.34, 0.05, bil.w); vec3 np = mix(wp*vec3(13.0, 3.4, 13.0), wp*9.0, mrk.w) + vec3(0.0, bil.w*0.30 - yTa*0.004, bil.y*0.30);
      vec3 bk = tbHc3(wp*7.0 + bil.y*0.1, 0.0); float n = tbHc(np + bk*0.10, 0.0).r, n2 = tbHc(np*3.3 + bk*0.22 + 0.3, 0.0).r, n3 = tbHc(np*9.1 + bk*0.3, 0.0).r; if(isn > 0.0){ vec2 yb = y.xy/max(ry,1e-4) + (bk.xy*0.10 + 0.05*n2)*min(ry*30.0,1.0); vec3 ni = vec3(yb*(0.85 + bil.y*0.10), ry*4.0 - bil.w*0.6) + 0.37; n = mix(n, 0.75*tbHc(ni, 0.0).r + 0.30*tbHc(wp*21.0 + 0.2, 0.0).r, isn); n2 = mix(n2, tbHc(ni*3.3 + bk*0.22, 0.0).r, isn); n3 = mix(n3, tbHc(ni*9.1 + bk*0.3, 0.0).r, isn); } float z = pow(1.0-d2, 1.4), g = clamp(mix(0.42, 0.16, mrk.w) + mix(1.05, 1.5, mrk.w)*n + 1.2*n2 + 0.95*n3, 0.0, 2.4)*z; float a = bil.x*g; a *= smoothstep(-0.0005, 0.30*bil.z, dot(wp, yuz.xyz) - yuz.w); if(a < 0.0004) discard;
      ${isikDoku} vec3 w = wp - kP2; float B = dot(kA2,l), D = dot(kA2,w), E = dot(l,w), den = max(1.0-B*B,1e-3), s = clamp((D-B*E)/den, 0.0, kL2), t = max(B*s-E, 0.0); float vis = smoothstep(0.003, 0.0075, length(w + l*t - kA2*s));
      { vec3 rd = normalize(wp - uKam); float zu = distance(wp, uKam); vec3 k0 = uKam - kP2; float b2 = dot(kA2,rd), d2b = dot(kA2,k0), e2 = dot(rd,k0), dn = max(1.0-b2*b2,1e-3), s2 = clamp((d2b-b2*e2)/dn, 0.0, kL2), t2 = max(b2*s2-e2, 0.0); if(t2 < zu) a *= smoothstep(0.0044, 0.0054, length(k0 + rd*t2 - kA2*s2)); }   // tebeşirin arkasında kalan pay
      o = vec4(vec3(0.86,0.85,0.80)*(tbGunH(wp)*faz*vis + isk)*a, a); }`, ONCARP, 22, BL);
  // --- kırıntılar: katı, dönerek düşen parçalar; oluğa çarpıp sekerler
  const SK = 137, kirVS = `
    // tahtanın dibi: alt pervazın üstü (y 0.860, z 0.040..0.060), sonra oluk (y 0.7995, z 0.062..0.1215)
    vec3 kirYer(Dog D, Ilk I, float yas, float r, out float dur){ float yy; vec3 p = tbYer(D, I, yas, yy); dur = 0.0; if(D.n.z < 0.9 || I.kat < 0.0 || abs(p.x) > 2.13 || D.p.z > 0.2) return p;
      float yp = ${(TAHTA.y0 + 0.0002).toFixed(4)} + r*0.6, yo = ${(OLUK.y - 0.0005).toFixed(4)} + r*0.6, h = I.p.y - yp, t1 = sqrt(max(2.0*h,0.0)/9.81); if(h < 0.0) return p; for(int i=0;i<4;i++){ float e = exp(-t1/I.tau), y = h + I.v.y*I.tau*(1.0-e) - I.vt*(t1 - I.tau*(1.0-e)), dy = I.v.y*e - I.vt*(1.0-e); t1 = max(t1 - y/min(dy, -0.05), 0.0); }
      if(yas < t1) return p; vec3 c = tbYer(D, I, t1, yy); float vy = abs(I.v.y*exp(-t1/I.tau) - I.vt*(1.0-exp(-t1/I.tau))), h1 = fract(D.T*917.3 + r*7e4), h2 = fract(D.T*431.7 + r*3e4), h3 = fract(D.T*1771.1 + r*9e4), s = yas - t1; float vx = (h1-0.5)*0.34, vz = 0.05 + 0.26*h2*h2; vec3 q = c;
      if(c.z < 0.0605){ // pervaza çarptı: kimi orada kalır, çoğu dışarı sekip oluğa iner
        float v2 = vy*(0.16 + 0.20*h3); if(h3 < 0.22){ float g = 1.0 - exp(-s*7.0), tb = 2.0*v2/9.81; dur = g; return vec3(c.x + vx*0.10*g, s < tb ? yp + v2*s - 4.905*s*s : yp, clamp(c.z + 0.012*g*h2, 0.0415, 0.0575)); }
        vz = max(vz, 0.10); float t2 = (v2 + sqrt(v2*v2 + 19.62*(yp-yo)))/9.81; q = vec3(c.x + vx*min(s,t2), yp + v2*s - 4.905*s*s, c.z + vz*min(s,t2)); if(s < t2) return vec3(q.xy, min(q.z, 0.1195)); q.z = max(q.z, 0.064); vy = 9.81*t2 - v2; s -= t2; q.y = yo; vx *= 0.55; vz *= 0.45; }
      else { float t2 = 0.0; for(int i=0;i<1;i++){ float hh = yp - yo; t2 = (-vy + sqrt(vy*vy + 19.62*hh))/9.81; } q = vec3(c.x + vx*0.3*min(s,t2), yp - vy*s - 4.905*s*s, c.z); if(s < t2) return q; s -= t2; vy += 9.81*t2; q.y = yo; }
      float sek = 0.24 + 0.14*h3, y = yo, s0 = s; for(int i=0;i<3;i++){ vy *= sek; float tb = 2.0*vy/9.81; if(s < tb){ y = yo + vy*s - 4.905*s*s; break; } s -= tb; }
      float g = (1.0 - exp(-s0*5.5))/5.5; dur = min(1.0, s0*6.0); return vec3(q.x + vx*g, y, clamp(q.z + vz*g, 0.0635, 0.1195)); }
    bool kirBul(out Dog D, out Ilk I, out float mm, out float yas, out int k, out vec4 h){ int kk = (uSon - 1)/${SK} - gl_InstanceID; k = kk*${SK} + 17; if(kk < 0 || k >= uSon) return false; D = tbDogum(k); yas = tbYas(D); if(yas < 0.0 || yas > 5.0) return false; h = tbR4(k, 7); mm = 0.30 + 0.75*h.x*h.x + 1.6*pow(h.y, 12.0); if(D.tur > 6.5) mm *= 1.25; if(D.tur > 3.5 && D.tur < 4.5) mm = 2.0 + 3.2*h.x*h.x; if(D.tur > 0.5 && D.tur < 1.5) mm *= 0.7; I = tbIlk(D, k, mm); if(D.tur < 0.5 && h.z > 0.8) I.v += D.n*0.22*h.w; I.omur = D.tur > 3.5 && D.tur < 4.5 ? 0.9 : 5.0; mm *= smoothstep(I.omur, I.omur*0.8, yas); return yas < I.omur; }`;
  const ig = new THREE.IcosahedronGeometry(1, 1), kg = new THREE.InstancedBufferGeometry(); kg.setAttribute('position', ig.attributes.position);
  ekle(460, kg, kirVS + `out vec3 wp; flat out vec4 olc; out vec3 yn;
    void main(){ Dog D; Ilk I; float mm, yas, dur; int k; vec4 h; gl_Position = YOK; if(!kirBul(D, I, mm, yas, k, h)) return; float r = mm*0.0005; vec3 p = kirYer(D, I, yas, r, dur); vec4 g = projectionMatrix*viewMatrix*vec4(p,1.0); if(g.w < 0.02) return; 
      vec3 n = normalize(position), e = normalize(h.xyz - 0.5 + 0.001); vec3 lp = n*(0.86 + 0.42*tbHc(n*0.21 + h.yzw, 0.0).a); for(int i=0;i<5;i++){ vec4 z = tbR4(k, 20+i); vec3 y = normalize(z.xyz - 0.5 + 1e-4); lp -= y*max(0.0, dot(lp,y) - (0.30 + 0.45*z.w)); } lp *= mix(vec3(1.25), vec3(1.55,0.80,1.15), h.w); float ac = (12.0 + 40.0*h.z)*(1.0 - exp(-yas*3.0))/3.0*(1.0 - 0.0*dur) + h.w*6.28, c = cos(ac), sn = sin(ac); lp = lp*c + cross(e, lp)*sn + e*dot(e,lp)*(1.0-c); yn = lp;
      if(acik*abs(1.0/odak - 1.0/g.w)*g.w > KATI*r) return; r = max(r, uPiksel*g.w*0.42); wp = p + lp*r; { float dur0; vec3 dp = p - kirYer(D, I, max(yas - yDt, 0.0), r, dur0); float dl = length(dp); if(bokeh < 0.5 && dl > r*0.15) wp += dp*0.5*clamp(dot(lp, dp/dl)*1.6, -1.0, 1.0); } olc = vec4(mm, h.x, tbGolge(p, tbYon()), 0.0); gl_Position = projectionMatrix*viewMatrix*vec4(wp, 1.0); }`,
    `${G.gurultu} ${isikliGLSL(b)} uniform vec3 uKam; in vec3 wp; in vec3 yn; flat in vec4 olc; void main(){ vec3 v = normalize(uKam - wp), n = cross(dFdx(wp)*1e3, dFdy(wp)*1e3); float nb = dot(n,n); n = nb > 1e-16 ? n/sqrt(nb) : v; if(dot(n,v) < 0.0) n = -n; n = normalize(n + 0.12*yn/max(length(yn),1e-4) + 1e-5); vec3 l = tbYon(); float nl = dot(n,l);
      vec3 c = vec3(0.85,0.84,0.795)*(0.90 + 0.15*olc.y); vec3 S = tbGunH(wp)*olc.z; o = vec4(c*(S*(max(nl,0.0)*0.95 + 0.07*max(0.0,1.0-abs(nl))) + tbCevre(wp, n)), 1.0); }`, {}, 19);
  // --- odak dışındaki kırıntılar: yumuşak disk (katı ağ olarak çizilse alt örneklerde boncuk boncuk ayrılır)
  ekle(460, kare(), kirVS + `out vec2 q; flat out vec4 renk; flat out vec4 olc; void main(){ Dog D; Ilk I; float mm, yas, dur; int k; vec4 h; gl_Position = YOK; if(!kirBul(D, I, mm, yas, k, h)) return; float r = mm*0.0005; vec3 p = kirYer(D, I, yas, r, dur), p0 = kirYer(D, I, max(yas - yDt, 0.0), r, dur); vec4 g = projectionMatrix*viewMatrix*vec4(p,1.0); if(g.w < 0.03 || acik*abs(1.0/odak - 1.0/g.w)*g.w <= KATI*r) return;
      vec4 c = vpA*vec4(p,1.0), c0 = vpB*vec4(p0,1.0); vec2 dd = (c.xy/c.w - c0.xy/max(c0.w,0.01))*0.5*uEkran; float iz = length(dd), pr = uPiksel*g.w, rp = r/pr, coc = acik*abs(1.0/odak - 1.0/g.w)/uPiksel*bokeh, R0 = sqrt(rp*rp + 0.25*coc*coc) + 0.4; vec2 yn = iz > 0.01 ? dd/iz : vec2(1,0);
      vec3 l = tbYon(), v = normalize(uKam - p); float cs = dot(l,-v); vec3 E = tbGunH(p)*tbGolge(p,l)*(0.20 + 0.52*(0.5-0.5*cs)) + tbCevre(p, D.n)*0.85; float R = R0 + 0.35, hb = max(0.5*iz, 0.5); renk = vec4(vec3(0.86,0.85,0.80)*E, 3.1416*rp*rp/(3.1416*R*R)*1.15*smoothstep(0.05,0.10,g.w));
      vec2 ls = vec2(dot(l, vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])), dot(l, vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])))*min(1.0, 1.6*rp/R0)*0.95; vec2 P = yn*position.x*(R + hb) + vec2(-yn.y,yn.x)*position.y*R; q = vec2(position.x*(R + hb), position.y*R); olc = vec4(R, hb, dot(ls, yn), dot(ls, vec2(-yn.y,yn.x))); gl_Position = vec4(g.xy + (P - 0.5*dd)/(0.5*uEkran)*g.w, g.zw); }`,
    `${IZ} in vec2 q; flat in vec4 renk; flat in vec4 olc; void main(){ float a = min(1.0, renk.a*izPay(q, olc.x, olc.y)); if(a < 0.0005) discard; vec2 y = vec2(sign(q.x)*max(abs(q.x) - olc.y, 0.0), q.y)/olc.x; o = vec4(min(max(renk.rgb*max(0.18, 1.0 + dot(y, olc.zw)),0.0),400.0)*a, a); }`, ONCARP, 23);
  // --- kırıntıların tahtaya ve oluğa düşen gölgesi
  ekle(460, kare(), kirVS + `out vec2 q; flat out vec4 f; void main(){ Dog D; Ilk I; float mm, yas, dur; int k; vec4 h; gl_Position = YOK; if(!kirBul(D, I, mm, yas, k, h) || I.kat < 0.0) return; float r = mm*0.0005; vec3 p = kirYer(D, I, yas, r, dur), l = tbYon(), n = D.n; vec3 o = D.p; if(dur > 0.0){ n = vec3(0,1,0); o = vec3(p.x, p.z < 0.0605 ? ${(TAHTA.y0 + 0.0004).toFixed(4)} : ${(OLUK.y - 0.0002).toFixed(4)}, p.z); }
      float nl = dot(n,l), hy = max(dot(p - o, n), 0.0); if(nl < 0.05) return; vec3 y = p - l*(hy/nl); if(dot(n, vec3(0,0,1)) > 0.9 && (y.y < ${TAHTA.y0.toFixed(2)} || abs(y.x) > ${TAHTA.x1.toFixed(2)})) return; vec3 U, W; tbTaban(n, U, W); vec3 lt = l - n*nl; float lk = length(lt); vec3 e1 = lk > 1e-3 ? lt/lk : U, e2 = cross(n, e1);
      float yu = r + hy*0.0055, R = yu*1.9; q = position.xy; vec3 S = tbGunH(y)*nl, A = tbCevre(y, n) + 0.004; float gu = 0.92*r*r/(yu*yu)*tbGolge(y, l); f = vec4(gu*S/(A+S), 1.0); gl_Position = projectionMatrix*viewMatrix*vec4(y + n*0.00025 + e1*position.x*R/max(nl,0.35) + e2*position.y*R, 1.0); }`,
    `in vec2 q; flat in vec4 f; void main(){ float a = 1.0 - smoothstep(0.35, 1.0, length(q)); o = vec4(1.0 - f.rgb*a, 1.0); }`, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide }, 11);
  return { L, BL, u };
}
