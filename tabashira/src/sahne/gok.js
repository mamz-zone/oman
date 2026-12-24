// Gök, güneş, bulut, yıldız, sis ve gece. Dışarıyı gören her modül rengini buradan alır.
//   gokGLSL : gokRengi(d) bulutsuz gök ışıması, sis(c, kam, p) hava perspektifi, gunesIsigi() güneş ışınımı, gokOrtami(n) gölgede kalan yüzeye düşen gök ışığı
//   b.gok   : { uGece (0 altın saat .. 1 gece), uGunes (güneşe doğru birim yön; gece indikçe alçalır), uBulut (döşenebilir gürültü dokusu) }
import * as THREE from 'three';
import { Z, ADIM, yum } from '../cekirdek/plan.js';
import { AR } from '../cekirdek/dil.js';
import { GUNES, SINIF, PENCERE } from '../cekirdek/dunya.js';
import { Gecis } from '../cekirdek/motor.js';

/** 0 altın saat, 1 tam gece. Güneş sokakta koşarken batar; rıhtıma varınca ufukta son bir bakır çizgi kalır, yazı yazılırken o da söner. */
export const geceT = T => AR && T < Z('donus', 0) ? (t => 0.07 * yum(6, 14, t) + 0.10 * yum(14, 19.5, t) + 0.63 * yum(19.6, 23.0, t) + 0.20 * yum(22.8, 26.5, t))(T - ADIM.dere.T0) : T < Z('donus', 0) ? 0.80 * yum(Z('dere', 2.0), Z('dere', 7.8), T) + 0.20 * yum(Z('dere', 7.6), Z('dere', 11.6), T) : 0;
/** Güneşin yönü: g=0'da sınıfın ışığıyla aynı, sonra sağa kayarak batar. */
const _az0 = Math.atan2(GUNES.z, -GUNES.x), _yk0 = Math.asin(GUNES.y);
export const gunesYonu = (g, o = new THREE.Vector3()) => { const yk = _yk0 - g * 22.5 * Math.PI / 180, az = _az0 - g * 10 * Math.PI / 180; return o.set(-Math.cos(az) * Math.cos(yk), Math.sin(yk), Math.sin(az) * Math.cos(yk)); };

// ---- renk anahtarları (doğrusal): altın saat, bakır, gün batımı, alaca, gece --------------------------------
const kk = c => `vec3(${c.map(x => Math.cbrt(x).toFixed(4)).join(',')})`, an = L => `gk_an(${L.map(kk).join(',')})`;
const UG = [[2.60, 1.26, 0.40], [2.30, 0.84, 0.19], [1.45, 0.34, 0.070], [0.300, 0.088, 0.030], [0.0250, 0.0205, 0.0125]];   // ufuk, güneş tarafı
const UK = [[0.80, 0.58, 0.58], [0.56, 0.36, 0.40], [0.220, 0.145, 0.190], [0.045, 0.038, 0.043], [0.0205, 0.0178, 0.0115]];   // ufuk, karşısı
const OG = [[1.30, 0.80, 0.50], [0.98, 0.50, 0.32], [0.400, 0.175, 0.170], [0.062, 0.046, 0.048], [0.0076, 0.0092, 0.0070]];   // orta gök, güneş tarafı
const OK = [[0.33, 0.36, 0.50], [0.27, 0.27, 0.38], [0.100, 0.092, 0.145], [0.0220, 0.0245, 0.0295], [0.0068, 0.0086, 0.0067]];
const TE = [[0.095, 0.158, 0.265], [0.072, 0.110, 0.185], [0.0240, 0.0385, 0.0640], [0.0062, 0.0112, 0.0135], [0.0027, 0.0046, 0.0038]];   // tepe
const BG = [[2.30, 1.42, 0.72], [2.50, 0.98, 0.34], [1.45, 0.34, 0.150], [0.090, 0.032, 0.026], [0.0030, 0.0028, 0.0019]];   // buluta vuran güneş
const BO = [[0.40, 0.38, 0.49], [0.23, 0.18, 0.27], [0.082, 0.060, 0.094], [0.0150, 0.0142, 0.0175], [0.0050, 0.0058, 0.0046]];   // bulutun gölgesi
export const gokGLSL = /* glsl */`
#ifndef TEB_GOK
#define TEB_GOK
uniform float uGece; uniform vec3 uGunes;
// Beş anahtar arasında küpkök uzayında geçiş: üç onluk aralık göze eşit adım gelir.
vec3 gk_an(vec3 a, vec3 b, vec3 c, vec3 d, vec3 e){ float g = uGece; vec3 r = mix(a, b, clamp(g/0.26, 0.0, 1.0)); r = mix(r, c, clamp((g-0.26)/0.24, 0.0, 1.0)); r = mix(r, d, clamp((g-0.50)/0.25, 0.0, 1.0)); r = mix(r, e, clamp((g-0.75)/0.25, 0.0, 1.0)); return r*r*r; }
vec3 gk_ufukG(){ return ${an(UG)}; } vec3 gk_ufukK(){ return ${an(UK)}; } vec3 gk_ortaG(){ return ${an(OG)}; } vec3 gk_ortaK(){ return ${an(OK)}; } vec3 gk_tepe(){ return ${an(TE)}; }
/** Güneşin yüzeye dik ışınımı: alçaldıkça kızarır, ufkun altında söner. */
vec3 gunesIsigi(){ float e = asin(clamp(uGunes.y, -1.0, 1.0))*57.2958, m = 1.0/(max(uGunes.y, 0.0) + 0.15*pow(max(e, 0.0) + 3.885, -1.253)); return 13.5*exp(-m*vec3(0.055, 0.116, 0.262))*smoothstep(-0.6, 0.9, e); }
/** Bulutsuz göğün ışıması. d birim yön; ufkun altı ufuk rengidir. */
vec3 gokRengi(vec3 d){
  float h = max(d.y, 0.0); vec2 a = d.xz/max(length(d.xz), 1e-4), s = uGunes.xz/max(length(uGunes.xz), 1e-4); float ca = dot(a, s), w = pow(clamp(0.5 + 0.5*ca, 0.0, 1.0), 3.2);
  vec3 U = mix(gk_ufukK(), gk_ufukG(), w), O = mix(gk_ortaK(), gk_ortaG(), w), T = gk_tepe();
  float gc = smoothstep(0.75, 1.0, uGece); U *= 1.0 + gc*(0.26*a.x*a.y - 0.16*a.y + 0.10*a.x);   // kentin soluğu her yönde aynı değil
  vec3 c = T + (O - T)*exp(-h*2.35) + (U - O)*exp(-h*mix(9.5, 12.5, gc));
  float mu = clamp(dot(d, uGunes), 0.0, 1.0), A = 1.0 - smoothstep(0.30, 0.62, uGece); vec3 G = gk_ufukG();
  c += A*(G*(0.34*pow(mu, 9.0) + 0.75*pow(mu, 70.0)) + (G + 0.35)*(1.7*pow(mu, 700.0) + 3.6*pow(mu, 5200.0)));   // ayla
  return c;
}
/** Gölgedeki yüzeye düşen gök ışığı (ortalama ışıma). n yüzey normali. */
vec3 gokOrtami(vec3 n){
  vec2 s = uGunes.xz/max(length(uGunes.xz), 1e-4); vec3 G = gk_ortaG(), K = gk_ortaK(), T = gk_tepe(); float u = 0.5 + 0.5*n.y, y = dot(n.xz, s);
  return (T*0.62 + (G + K)*0.20)*u + mix(K, G, 0.5 + 0.5*y)*0.34*(1.0 - 0.55*abs(n.y)) + gunesIsigi()*0.010*(1.0 - u);
}
/** Sisin payı 0..1: denizin üstünde koyu, yükseldikçe seyrek (kapalı form). */
float sisPayi(vec3 kam, vec3 p){
  float L = distance(kam, p), a = max((kam.y + 38.0)/55.0, 0.0), b = max((p.y + 38.0)/55.0, 0.0), f = b - a, k = abs(f) < 0.01 ? exp(-a) : (exp(-a) - exp(-b))/f;
  return 1.0 - exp(-L*(mix(0.000115, 0.000070, uGece) + mix(0.00029, 0.000135, uGece)*k));
}
vec3 sisRengi(vec3 d){ d.y = max(d.y, 0.0) + 0.018; d = normalize(d); vec3 c = gokRengi(d); float w = 1.0 - smoothstep(0.35, 0.75, uGece); return c*mix(vec3(1.0), vec3(0.70, 0.60, 0.80), w); }   // gündüz sisi mor: tepeler altın göğün önünde siluet kalır
vec3 sis(vec3 c, vec3 kam, vec3 p){ return mix(c, sisRengi(normalize(p - kam)), sisPayi(kam, p)); }
#endif
`;

// ---- döşenebilir gürültü: r kabarık, g lif (rüzgarda taranmış), b yumuşak fbm, a ince ayrıntı -----------------
const GURULTU = /* glsl */`precision highp float; precision highp int; in vec2 vUv; out vec4 o;
uvec3 pcg(uvec3 v){ v = v*1664525u + 1013904223u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; v ^= v >> 16u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; return v; }
vec2 h2(ivec2 p, ivec2 T, int t){ p = ((p % T) + T) % T; return vec2(pcg(uvec3(p, t)).xy)*(1.0/4294967295.0); }
float pg(vec2 p, ivec2 T, int t){ vec2 i = floor(p), f = p - i, u = f*f*f*(f*(f*6.0-15.0)+10.0); ivec2 k = ivec2(i);
  #define G(a,b) dot(normalize(h2(k+ivec2(a,b),T,t)*2.0-1.0001), f - vec2(a,b))
  return 1.4*mix(mix(G(0,0),G(1,0),u.x), mix(G(0,1),G(1,1),u.x), u.y); }
float wo(vec2 p, ivec2 T, int t){ ivec2 k = ivec2(floor(p)); vec2 f = fract(p); float d = 9.0; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g = vec2(x,y), q = g + h2(k+ivec2(x,y),T,t) - f; d = min(d, dot(q,q)); } return sqrt(d); }
float fb(vec2 p, ivec2 T, int n, int t){ float a = 0.5, s = 0.0, w = 0.0; for(int i=0;i<n;i++){ s += a*pg(p,T,t+i); w += a; p *= 2.0; T *= 2; a *= 0.52; } return s/w; }
void main(){ vec2 u = vUv; vec2 e = vec2(fb(u*3.0, ivec2(3), 4, 50), fb(u*3.0, ivec2(3), 4, 60));
  float a = 0.5, s = 0.0, w = 0.0; vec2 p = u*5.0 + e*0.55; ivec2 T = ivec2(5); for(int i=0;i<6;i++){ s += a*(1.0 - 1.15*wo(p, T, 10+i)); w += a; p *= 2.0; T *= 2; a *= 0.5; } float kab = clamp(s/w*0.95 + 0.30*fb(u*5.0, ivec2(5), 5, 90) + 0.20, 0.0, 1.0);
  vec2 q = u + e*vec2(0.10, 0.045); float lif = 0.0, z = 0.0, b = 0.5; vec2 f = vec2(2.0, 11.0); for(int i=0;i<6;i++){ lif += b*(1.0 - abs(pg(q*f, ivec2(f), 30+i))*1.9); z += b; f *= 2.0; b *= 0.56; } lif = clamp(lif/z*0.75 + 0.35*fb(u*4.0, ivec2(4), 4, 70), 0.0, 1.0);
  o = vec4(kab, lif, 0.5 + 0.62*fb(u*4.0, ivec2(4), 7, 5), 0.5 + 0.62*fb(u*24.0, ivec2(24), 5, 20)); }`;

const PEN = PENCERE.goz.map(([a, c]) => new THREE.Box3(new THREE.Vector3(SINIF.x0 - SINIF.duvar, PENCERE.y0, a), new THREE.Vector3(SINIF.x0, PENCERE.y1, c)));
const _f = new THREE.Frustum(), _m = new THREE.Matrix4();
/** Kamera dışarıdaysa ya da pencerelerden biri karedeyse doğru: kapalı odada dışarının maliyeti sıfır olsun. */
export function disariGorunur(kam) { if (kam.matrixWorld.elements[12] < SINIF.x0 - 0.02) return true; _f.setFromProjectionMatrix(_m.multiplyMatrices(kam.projectionMatrix, kam.matrixWorldInverse)); return PEN.some(k => _f.intersectsBox(k)); }

export async function kur(b) {
  const kok = new THREE.Group(); b.sahne.add(kok);
  const N = 1024, rt = new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 12 });
  new Gecis(GURULTU).ciz(b.r, rt); b.r.setRenderTarget(null);
  const u = b.gok = { uGece: { value: 0 }, uGunes: { value: GUNES.clone() }, uBulut: { value: rt.texture } };
  const du = { ...u, uTa: b.U.uTa, uPiksel: b.U.uPiksel };
  const kubbe = new THREE.Mesh(new THREE.SphereGeometry(100, 24, 16), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, depthWrite: false, uniforms: du,
    vertexShader: `out vec3 d; void main(){ d = position; gl_Position = projectionMatrix*viewMatrix*vec4(position + cameraPosition, 1.0); gl_Position.z = gl_Position.w; }`,   // en uzak düzlemde: yalnız boş kalan pikselleri boyar
    fragmentShader: /* glsl */`precision highp float; in vec3 d; out vec4 o; uniform highp sampler2D uBulut; uniform float uTa, uPiksel; ${gokGLSL}
      vec2 kat(vec3 d, float H){ const float R = 520.0; float b = R*d.y; return d.xz*(sqrt(b*b + 2.0*R*H + H*H) - b); }          // H km yükseklikteki bulut tabakasına izdüşüm (km); ufukta katmanlar sıklaşır
      vec3 gun(){ return ${an(BG)}; } vec3 gol(){ return ${an(BO)}; }
      float yogun(vec2 p, float kap){ vec4 a = texture(uBulut, p/19.0 + 0.13), c = texture(uBulut, p.yx/6.1 + 0.4); return smoothstep(0.50, 1.02, a.r*0.66 + c.r*0.24 + (a.a - 0.5)*0.22 + kap); }
      void main(){
        vec3 y = normalize(d); vec3 c = gokRengi(y); float gc = smoothstep(0.55, 0.98, uGece), mu = clamp(dot(y, uGunes), 0.0, 1.0), h = y.y;
        if(h > -0.002){
          vec3 G = gun(), S = gol(), uf = sisRengi(y); vec2 s = normalize(uGunes.xz);
          // yüksek, taranmış ince bulut
          { vec2 p = kat(y, 8.5); float u = length(p); p += vec2(0.012, 0.004)*uTa + vec2(11.0, 3.6)*uGece; float k = texture(uBulut, p/170.0 + vec2(0.62, 0.17)).b, n = texture(uBulut, vec2(p.x*0.80 + p.y*0.60, -p.x*0.60 + p.y*0.80)/vec2(74.0, 60.0)).g, m = texture(uBulut, p/23.0).a;
            float q = smoothstep(0.42, 0.95, n*0.72 + (m - 0.5)*0.22 + (k - 0.5)*1.25)*exp(-u*0.010); float a = q*0.62; vec3 r = G*(0.42 + 0.75*pow(mu, 5.0) + 2.1*pow(mu, 48.0)) + S*0.35; c = mix(c, mix(uf, r, exp(-u*0.012)), a*mix(1.0, 0.55, gc)); }
          // alçak, kümeli bulut: kenarı güneşi geçirir, göbeği gölgede
          { vec2 p = kat(y, 2.1); float u = length(p); p += vec2(0.0105, 0.0045)*uTa + vec2(6.2, 2.4)*uGece; /* gece inerken bulutlar da hızlanır: zaman akar */ float k = texture(uBulut, p/118.0 + vec2(0.10, 0.55)).b; k = (k - 0.5)*1.5 - 0.02 - 0.16*smoothstep(0.25, 0.75, h);
            float q = yogun(p, k); if(q > 0.002){ float g1 = 0.4, g2 = 0.4; if(uGece < 0.92){ g1 = yogun(p + s*0.55, k); g2 = yogun(p + s*1.7, k); } float T = exp(-(q*0.55 + g1*1.25 + g2*0.9)*1.25), a = 1.0 - exp(-q*3.4);
              vec3 r = S*(0.72 + 0.55*(1.0 - q)) + G*T*(0.55 + 0.9*pow(mu, 4.0) + 3.4*pow(mu, 36.0)); c = mix(c, mix(uf, r, exp(-u*0.026)), a*mix(0.94, 0.42, gc)*smoothstep(-0.002, 0.03, h)); } }
        }
        // gece göğü tahtadır: silinmiş tebeşirin belli belirsiz sürme izleri
        if(gc > 0.0){ float az = atan(y.x - y.z, -y.x - y.z), yk = max(h, 0.0); vec2 q = vec2(az*0.30, yk*0.95); float e = texture(uBulut, vec2(q.x*0.90 + q.y*0.55, q.y*1.25 - q.x*0.42 + 0.10*sin(az*2.3))*vec2(0.62, 0.42) + 0.21).g, f = texture(uBulut, q*vec2(0.42, 0.55) + 0.7).b, i = texture(uBulut, q*vec2(2.3, 2.0)).a; c *= 1.0 + gc*((e - 0.5)*0.34 + (f - 0.5)*0.75 + (i - 0.5)*0.14)*smoothstep(0.0, 0.10, yk); }
        // güneş diski
        float r = acos(clamp(dot(y, uGunes), -1.0, 1.0)); c += gunesIsigi()*9.0*(1.0 - smoothstep(0.0046, 0.0050 + uPiksel, r))*(0.55 + 0.45*sqrt(max(0.0, 1.0 - r*r/2.3e-5)));
        o = vec4(max(c, vec3(0.0)), 1.0);
      }` }));
  kubbe.frustumCulled = false; kubbe.renderOrder = 90; kok.add(kubbe);

  // yıldızlar: çok az, tebeşir noktası gibi
  const R = b.yazi.rastgele(407), P = [], V = []; for (let i = 0; i < 230; i++) { const yk = Math.asin(0.05 + 0.95 * R()), az = R() * 6.2832, m = Math.pow(R(), 5.0); P.push(Math.cos(az) * Math.cos(yk), Math.sin(yk), Math.sin(az) * Math.cos(yk)); V.push(0.05 + m * 0.95, R(), R()); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('v', new THREE.Float32BufferAttribute(V, 3));
  const yildiz = new THREE.Points(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uGece: u.uGece, uTa: b.U.uTa, uEkran: b.U.uEkran },
    vertexShader: `in vec3 v; uniform float uGece, uTa; uniform vec2 uEkran; out vec3 k; void main(){ gl_Position = projectionMatrix*viewMatrix*vec4(position*100.0 + cameraPosition, 1.0); gl_Position.z = gl_Position.w; float o = uEkran.y/1080.0, r = (1.15 + 1.1*v.x)*max(o, 0.6);
      float ac = smoothstep(0.80 - 0.10*v.x, 0.98, uGece), kir = 1.0 + 0.30*sin(uTa*(3.0 + 4.0*v.y) + v.z*40.0)*sin(uTa*(1.3 + v.z) + v.y*30.0), sonum = smoothstep(0.05, 0.42, position.y); k = vec3(0.86, 0.85, 0.78)*(0.05 + 0.50*v.x)*ac*kir*sonum; gl_PointSize = r*3.2; }`,
    fragmentShader: `precision highp float; in vec3 k; out vec4 o; void main(){ vec2 q = gl_PointCoord*2.0 - 1.0; float d = dot(q, q); o = vec4(k*max(0.0, exp(-d*4.2) - 0.015), 0.0); }` }));
  yildiz.frustumCulled = false; yildiz.renderOrder = 1; kok.add(yildiz);

  return { ad: 'gok', kok, etkin: T => T < Z('delik', 3.7) || T > Z('donus', 4.8),
    guncelle(T, ta, kam) { const g = u.uGece.value = geceT(T); gunesYonu(g, u.uGunes.value); yildiz.visible = g > 0.7; kok.visible = disariGorunur(kam); } };
}
