// Tahtanın mikro yüzeyi: 20,48 cm'lik döşenen doku, 0,1 mm/teksel. Kodla, açılışta bir kez çizilir.
//  r: boyanın mikro yüksekliği (tepecikler)      g: ince tozun tutunma eşiği (karekökü; küçük değer = tozun ilk konduğu çukur)
//  b: tebeşir topağının kabarıklığı               a: ikinci, bağımsız tane eşiği (saçılmış toz)
// r, g², a ve b'nin dağılımı düzgündür (0..1): "r > 1-k" koşulu yüzeyin tam k kadarını örter. Makrodan uzağa parlaklık bu yüzden değişmez.
import * as THREE from 'three';
import { Gecis } from '../../cekirdek/motor.js';
import * as G from '../../cekirdek/glsl.js';
export const MIKRO_M = 0.2048;
const ALAN = /* glsl */`
ivec2 sar2(ivec2 k, int n){ return ((k % n) + n) % n; }
float pd(vec2 u, int n, int s){ vec2 p = u*float(n), i = floor(p), f = p - i; f = f*f*f*(f*(f*6.0-15.0)+10.0); ivec2 k = ivec2(i);
  #define _P(a,b) rast3(ivec3(sar2(k+ivec2(a,b),n), s)).x
  return mix(mix(_P(0,0),_P(1,0),f.x), mix(_P(0,1),_P(1,1),f.x), f.y); }
// yuvarlak tepecik: hücre merkezine yakınlık, boyu ve yüksekliği taneden taneye değişir
float tepe(vec2 u, int n, int s){ vec2 p = u*float(n), f = fract(p); ivec2 k = ivec2(floor(p)); float m = 0.0;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 c = sar2(k+ivec2(x,y),n); vec3 h = rast3(ivec3(c,s)), h2 = rast3(ivec3(c,s+1)); vec2 d = vec2(x,y)+h.xy-f; float a = h2.x*3.14159, e = 1.0+0.9*h2.y; d = vec2(d.x*cos(a)+d.y*sin(a), (d.y*cos(a)-d.x*sin(a))*e);
    m = max(m, (0.45+0.55*h.z)*max(0.0, 1.0-dot(d,d)*(1.25+0.8*h2.z))); } return m; }
// tane alanı: düşük değerler seyrek, küçük, yuvarlağa yakın tanelerdir; eşik yükseldikçe büyür ve birleşirler
float tane(vec2 u, int n, int s, float yay){ vec2 p = u*float(n), f = fract(p); ivec2 k = ivec2(floor(p)); float m = 9.0;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 c = sar2(k+ivec2(x,y),n); vec3 h = rast3(ivec3(c,s)), h2 = rast3(ivec3(c,s+1)); vec2 d = vec2(x,y)+h.xy-f; float a = h2.x*3.14159, e = 1.0+1.3*h2.y*h2.y; d = vec2(d.x*cos(a)+d.y*sin(a), (d.y*cos(a)-d.x*sin(a))*e);
    m = min(m, h.z*(0.55+0.45*h2.z) + yay*dot(d,d)); } return m; }
vec4 alan(vec2 u){
  float yuk = 0.40*tepe(u,560,11) + 0.20*pd(u,380,3) + 0.17*pd(u,900,5) + 0.14*pd(u,170,7) + 0.12*pd(u,74,9);
  float bz = 0.35*tepe(u,430,41) + 0.35*pd(u,700,43) + 0.30*pd(u,290,45);
  float t1 = tane(u,600,21,0.95) + 0.10*(yuk-0.5) + 0.22*pd(u,60,27), t2 = tane(u+0.37,470,31,1.10) + 0.15*pd(u,90,35);
  return vec4(yuk, t1, bz, t2); }
`;
/** Dönen: WebGLTexture taşıyan render hedefi (rgba8, mipli, döşenir) */
export function mikroYap(r, n = 2048) {
  // 1) dağılımı ölç: dokunun bir parçasını kayan noktalı oku, her kanal için birikimli dağılım tablosu kur
  const p = 384, olc = new THREE.WebGLRenderTarget(p, p, { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  const bas = `precision highp float; precision highp int; in vec2 vUv; out vec4 o; ${G.gurultu} ${ALAN}`;
  const g1 = new Gecis(`${bas} void main(){ ivec2 k = ivec2(gl_FragCoord.xy); vec2 q = (vec2(k*5 + ivec2(k.y%5, k.x%5)) + 0.5)/${n}.0; o = alan(q); }`); g1.ciz(r, olc);
  const v = new Float32Array(p * p * 4); r.readRenderTargetPixels(olc, 0, 0, p, p, v);
  const N = 1024, tab = new Float32Array(N * 4), alt = [], ust = [];
  for (let c = 0; c < 4; c++) { const a = new Float32Array(p * p); for (let i = 0; i < a.length; i++) a[i] = v[i * 4 + c]; a.sort(); alt[c] = a[0]; ust[c] = a[a.length - 1]; let j = 0; for (let i = 0; i < N; i++) { const x = alt[c] + (ust[c] - alt[c]) * (i + 0.5) / N; while (j < a.length && a[j] <= x) j++; tab[i * 4 + c] = j / a.length; } }
  const td = new THREE.DataTexture(tab, N, 1, THREE.RGBAFormat, THREE.FloatType); td.minFilter = td.magFilter = THREE.NearestFilter; td.needsUpdate = true;
  // 2) eşitlenmiş dokuyu çiz
  const rt = new THREE.WebGLRenderTarget(n, n, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 }); rt.texture.wrapS = rt.texture.wrapT = THREE.RepeatWrapping;
  const g2 = new Gecis(`${bas} uniform sampler2D tab; uniform vec4 alt, ust;
    float es(float x, int c){ float f = clamp((x-alt[c])/(ust[c]-alt[c]),0.0,1.0)*${N}.0 - 0.5; int i = int(floor(f)); return mix(texelFetch(tab, ivec2(clamp(i,0,${N - 1}),0),0)[c], texelFetch(tab, ivec2(clamp(i+1,0,${N - 1}),0),0)[c], fract(f)); }
    void main(){ vec4 a = alan(vUv); o = vec4(es(a.x,0), sqrt(es(a.y,1)), es(a.z,2), sqrt(es(a.w,3))) + (rast3(ivec3(gl_FragCoord.xy,91)).x-0.5)/255.0; }`, { tab: { value: td }, alt: { value: new THREE.Vector4(...alt) }, ust: { value: new THREE.Vector4(...ust) } }); g2.ciz(r, rt);
  r.setRenderTarget(null); olc.dispose(); td.dispose(); g1.m.dispose(); g2.m.dispose(); return rt;
}
