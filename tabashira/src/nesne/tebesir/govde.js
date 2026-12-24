// Tebeşirin gövdesi: uzaklık alanı (mm), ışın yürütme, ışık. Aynı alan tahtadaki gölgeyi de verir (golge.js).
// Yerel eksen: uç (0,0,0), +y arkaya, +z yüzeyden dışarı bakan yan. Malzeme arka uca bağlıdır: uç aşındıkça desen kaymaz, tükenir.
import * as THREE from 'three';
import * as G from '../../cekirdek/glsl.js';
import { hacimGLSL } from './hacim.js';
import { gokGLSL } from '../../sahne/gok.js';

export const sdfGLSL = /* glsl */`
uniform mat3 kR; uniform vec3 kP, kToh; uniform float kL, kTem, kUc; uniform vec2 kN;   // kN: aşınma yüzünün eğimi (cos, sin); kUc: 0 aşınmış uç (yüzeye paralel), 1 kırık uç
float tbMax(float a, float b, float k){ float h = max(k - abs(a-b), 0.0)/k; return max(a,b) + h*h*k*0.25; }
float tbCap(float s){ return 5.12 - 0.27*clamp(s/80.0, 0.0, 1.0); }
float tbKesim(vec3 q){ // yüzeye paralel aşınma + daha önce döndürülüp yazılmış iki eski yüz
  if(kUc > 0.5) return -q.y - 0.22*q.x + 0.16*q.z - 0.45*sin(q.x*0.9 + kToh.x) - 0.35*sin(q.z*1.3 + kToh.z);              // kırık ağız: eğri
  float c = kN.x, s = kN.y; float a = -dot(q.yz, kN);
  a = tbMax(a, -dot(q, vec3(0.62*s, c, -0.785*s)) - 4.3, 0.35);
  a = tbMax(a, -dot(q, vec3(-0.80*s, c, -0.60*s)) - 3.7, 0.35);
  return a; }
float tbKaba(vec3 q){
  float dr = length(q.xz) - tbCap(kL - q.y), dy = q.y - kL; vec2 w = vec2(dr,dy) + 0.55; float d = min(max(w.x,w.y),0.0) + length(max(w,0.0)) - 0.55;
  return tbMax(d, tbKesim(q), 0.3); }
`;
const haritaGLSL = /* glsl */`
// kopmuş kenarların alanı: >0 oyulmuş. B: 27 mm'lik karo, g1: 11 mm'lik karo
float tbOyuk(vec3 q, float dr, float dA, float lo, vec4 B, vec4 g1){
  float kO = length(vec2(min(dr,0.0), min(dA,0.0))), kA = length(vec2(min(dr,0.0), min(q.y - kL,0.0))), oy = 0.55*B.a + 0.45*g1.a + 0.13*g1.r;
  float bs = kUc > 0.5 ? 1.0 : smoothstep(11.0, 36.0, kL), ko = max(smoothstep(4.6, 0.0, kO)*(0.60 + 0.40*lo), smoothstep(3.0, 0.0, kA)*(0.40 + 0.55*lo))*mix(0.72, 1.0, bs) - oy;      // bs: boyu kısaldıkça kırıklar gövdeyi yutmasın
  { vec3 c = vec3(-4.3, kL + 0.3, 3.0); ko = max(ko, (1.0 - (length((q-c)*vec3(1.0,0.66,1.0)) + 0.5*g1.r - 0.4*g1.a)/2.5)*1.1 - 0.55*(1.0-bs)); }                 // arkadan kopmuş bir parça
  if(kUc < 0.5){ vec3 k = vec3(3.3, 2.6 - kN.y/kN.x*4.6, 4.3); ko = max(ko, 1.0 - (length((q-k)*vec3(0.9,0.62,1.0)) + 0.7*g1.r - 0.5*g1.a)/2.7 - 0.55*(1.0-bs)); }   // uçtan kopmuş parça, kameraya bakan yanda
  return ko; }
// lb: log2(piksel boyu mm * 128). kir: 0 kalıp yüzeyi, 1 kırık/aşınmış. top: 1 tahtadaki un yığını
float tbHarita(vec3 q, float lb, out float kir, out float top){
  float s = kL - q.y, dr = length(q.xz) - tbCap(s), dy = q.y - kL, dA = tbKesim(q); kir = 0.0; top = 0.0;
  vec2 w = vec2(dr,dy) + 0.55; float d = min(max(w.x,w.y),0.0) + length(max(w,0.0)) - 0.55; d = tbMax(d, dA, 0.3); if(d > 1.4) return d - 0.35;
  vec3 m = vec3(q.x, s, q.z) + kToh; vec4 A = tbHc(m/57.0 + 0.21, lb-5.83), B = tbHc(m/27.0 + 0.9, lb-4.75), g1 = tbHc(m/11.0, lb-3.46), g2 = tbHc(m/8.6 + 0.17, lb-3.10); float ince = tbHc(m/3.7 + 0.3, lb-1.89).b - 0.5, lo = A.r;
  d += 0.20*lo + 0.16*(A.a - 0.5);                                                                                                                 // elde yuvarlanıp ezilmiş gövde
  float ko = tbOyuk(q, dr, dA, lo, B, g1); d = tbMax(d, ko*2.3, 0.10); kir = smoothstep(-0.03, 0.03, ko);
  kir = max(kir, smoothstep(-0.35, -0.02, dA)*(kUc > 0.5 ? 1.0 : 0.55));
  // yüzey: unla kaplı kalıp derisi, yapışmış topaklar, kalıbın dikiş izi; kırıkta iri tane
  float unl = smoothstep(-0.16, 0.24, B.r + 0.35*g1.r), t1 = smoothstep(0.30, 0.10, g1.g + 0.10*ince), t2 = smoothstep(0.25, 0.07, g2.g), dik = exp(-pow(length(q.xz - vec2(-4.64, 2.40))/0.42, 2.0))*(0.6 + 1.6*lo);
  float deri = 0.050*g1.r + 0.120*(g2.b-0.5) + 0.080*ince + unl*(0.110*t1 + 0.060*t2) + 0.055*dik, kirik = 0.20*g1.r + 0.22*(g1.b-0.5) + 0.16*(g2.b-0.5) + 0.09*ince + 0.05*t2;
  // hava kabarcıkları: küçük, keskin kenarlı delikler; birkaç iri çukur
  float cu = smoothstep(0.155, 0.095, B.g + 0.07*g2.r)*smoothstep(-0.04, 0.05, lo) + 1.5*smoothstep(0.125, 0.075, A.g + 0.05*g1.r)*smoothstep(-0.10, 0.0, B.r);
  d += 0.30*cu*(1.0-kir) - mix(deri, kirik, kir);
  // tahtaya değerken ucun dibinde biriken un ve kırıntı
  if(kTem > 0.01){ float hp = dot(q.yz, kN); if(hp < 1.0){ vec3 z = q - vec3(0.0,kN)*hp; vec4 c1 = tbHc(z/7.0 + kToh.x, lb-2.8); float n2 = tbHc(z/3.6 + 0.3, lb-1.85).b, yan = tbHc(z/33.0 + 0.7, 0.0).r, dk = max(dr, 0.0);
    float un = smoothstep(1.5 + 2.4*yan, 0.0, dk), H = kTem*(un*(0.20 + 0.30*(n2-0.45)) + smoothstep(2.6 + 3.0*yan, 0.4, dk)*1.25*max(0.0, 0.30 + 0.34*yan - c1.g) - 0.045); if(H > 0.0){ float e = (hp - H)*0.42; if(e < d){ d = e; top = 1.0; kir = 1.0; } } } }
  return d;
}
// kapanma ve gölge için hafif sürüm
float tbHafif(vec3 q, float lb){
  float s = kL - q.y, dr = length(q.xz) - tbCap(s), dy = q.y - kL, dA = tbKesim(q); vec2 w = vec2(dr,dy) + 0.55; float d = min(max(w.x,w.y),0.0) + length(max(w,0.0)) - 0.55; d = tbMax(d, dA, 0.3); if(d > 0.7) return d - 0.05;
  vec3 m = vec3(q.x, s, q.z) + kToh; vec4 B = tbHc(m/27.0 + 0.9, lb-4.75), g1 = tbHc(m/11.0, lb-3.46); float ko = tbOyuk(q, dr, dA, B.r, B, g1); d = tbMax(d, ko*2.3, 0.10); float t1 = smoothstep(0.30, 0.10, g1.g); return d - 0.05*g1.r - 0.09*t1*smoothstep(-0.16, 0.24, B.r) + 0.25*smoothstep(0.155, 0.095, B.g); }
`;

/** Işık: sınıfta ortak güneş ve gök, dışarıda gün batımı, gecede tozun ve göğün yumuşak ışığı. Tebeşir, toz, kırıntı ve silgi aynı ışığı alır. */
export const isikliGLSL = b => /* glsl */`
uniform float tbIc, tbGolgeli; uniform vec3 tbGece, tbGeceYon, tbDUc, tbDUcP; uniform vec4 tbLam[4]; uniform vec3 tbLamR[4];      // tbIc: 1 sınıfın içi, 0 dışarı; tbGece: karanlıkta göğün ve tozun yumuşak ışığı; tbDUc: ucun yazdığı akın ışığı
${b.isikGLSL}
${b.gok ? gokGLSL : 'uniform vec3 uGunes; uniform float uGece; vec3 gunesIsigi(){ return vec3(9.5,6.6,3.9)*(1.0-uGece); } vec3 gokOrtami(vec3 n){ return mix(vec3(0.30,0.32,0.36), vec3(0.008), uGece)*(0.6+0.4*n.y); }'}
// yapıların arasından sızan güneş: iz bu şeritlerden geçerken parlar
float tbYolGun(float s){ float k = sin(s*0.23 + 0.7) + 0.7*sin(s*0.081 + 2.0) + 0.4*sin(s*0.61); return mix(1.0, 0.22 + 0.78*smoothstep(-0.35, 0.45, k), smoothstep(34.0, 60.0, s)); }
vec3 tbGun(vec3 p){ return tbIc > 0.5 ? gRenk*gGun*0.318*gunesGorur(p) : gunesIsigi()*0.318*tbGolgeli; }             // güneşe dik beyaz yüzeyin parlaklığı
vec3 tbGunH(vec3 p){ return tbIc > 0.5 ? gRenk*gGun*0.318*gunesHizli(p) : gunesIsigi()*0.318*tbGolgeli; }            // toz için hızlısı
vec3 tbYon(){ return tbIc > 0.5 ? gYon : uGunes; }
vec3 tbLambalar(vec3 p, vec3 bak){ vec3 s = vec3(0.0); if(tbIc > 0.5) return s; for(int i=0;i<4;i++){ vec3 d = tbLam[i].xyz - p; float r2 = dot(d,d), c = dot(d,bak)/sqrt(r2); s += tbLamR[i]*tbLam[i].w*(0.35 + 0.65*max(0.0,c)*max(0.0,c))/(1.2 + r2); } return s; }
vec3 tbCevre(vec3 p, vec3 n){ vec3 a = tbIc > 0.5 ? ortam(p, n) : gokOrtami(n); { float y = dot(n, tbGeceYon); a += tbGece*(0.045 + 0.03*n.y + 0.92*pow(0.5+0.5*y, 3.4) + vec3(1.30,0.62,0.24)*0.24*pow(max(0.0, 0.35-0.65*y), 2.0)); } if(tbIc < 0.5) for(int i=0;i<4;i++){ vec3 d = tbLam[i].xyz - p; float r2 = dot(d,d); a += tbLam[i].w*tbLamR[i]*max(0.0, dot(n,d)/sqrt(r2))/(1.2 + r2); }
  vec3 d = (tbDUcP - p)*46.0; float r2 = dot(d,d); return a + tbDUc*(0.30 + 0.70*max(0.0, dot(n, d)/sqrt(r2+1e-4)))/(0.55 + r2); }
`;
export const isikU = b => ({ tbIc: { value: 1 }, tbGolgeli: { value: 1 }, tbGece: { value: new THREE.Vector3() }, tbGeceYon: { value: new THREE.Vector3(0, 1, 0) }, tbDUc: { value: new THREE.Vector3() }, tbDUcP: { value: new THREE.Vector3() }, tbLam: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 1e4, 0, 0)) }, tbLamR: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(1, 0.60, 0.27)) }, ...(b.gok || { uGece: { value: 0 }, uGunes: { value: b.isik.U.gYon.value.clone() } }) });

export function govdeMalzemesi(b, hac, ortak) {
  const u = { ...b.isik.U, ...ortak, hac: { value: hac }, uKam: b.U.uKam, uPiksel: b.U.uPiksel, kR: { value: new THREE.Matrix3() }, kP: { value: new THREE.Vector3() }, kL: { value: 80 }, kN: { value: new THREE.Vector2(0.73, 0.68) }, kTem: { value: 0 }, kUc: { value: 0 }, kToh: { value: new THREE.Vector3(3.1, 0, 5.7) }, kYuz: { value: 1 }, kYN: { value: new THREE.Vector3(0, 0, 1) }, zP: { value: new THREE.Vector2() } };
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, side: THREE.BackSide, transparent: true, depthWrite: true,
    vertexShader: `uniform mat3 kR; uniform vec3 kP; uniform float kL; out vec3 yq; void main(){ yq = mix(vec3(-7.4,-7.6,-7.4), vec3(7.4, kL+0.9, 7.4), position + 0.5); gl_Position = projectionMatrix*viewMatrix*vec4(kP + kR*yq*0.001, 1.0); }`,
    fragmentShader: `precision highp float; precision highp int; in vec3 yq; out vec4 o; uniform vec3 uKam, kYN; uniform vec2 zP; uniform float uPiksel, kYuz;
    ${isikliGLSL(b)} ${G.gurultu} ${G.isik} ${hacimGLSL} ${sdfGLSL} ${haritaGLSL}
    void main(){
      vec3 ro = (uKam - kP)*kR*1000.0, rd = normalize(yq - ro), iv = 1.0/rd, a = (vec3(-7.4,-7.6,-7.4)-ro)*iv, c = (vec3(7.4,kL+0.9,7.4)-ro)*iv, mn = min(a,c), mx = max(a,c);
      float t = max(max(mn.x,mn.y),max(mn.z,0.0)), t1 = min(mx.x,min(mx.y,mx.z)), kir, top, en = 1e9, tE = t; if(t1 <= t) discard; bool vur = false, yakin = false;
      // önce pürüzsüz kabuğa kadar büyük adım, sonra gerçek yüzey
      for(int i=0;i<64;i++){ vec3 q = ro + rd*t; float pr = uPiksel*t, d; if(!yakin){ float k = tbKaba(q) - 0.30; if(kTem > 0.01) k = min(k, dot(q.yz,kN) - 0.95 + max(length(q.xz) - 8.6, 0.0)); if(k > 0.05 + 0.6*pr){ t += k; if(t > t1) break; continue; } yakin = true; }
        d = tbHarita(q, log2(pr*128.0), kir, top); if(d < max(0.25*pr, 0.005)){ vur = true; break; } if(d < en*pr){ en = d/pr; tE = t; } t += max(d*0.74, 0.14*pr); if(d > 0.9) yakin = false; if(t > t1) break; }
      float kap = 1.0; if(!vur){ kap = 1.0 - en; if(kap < 0.02) discard; t = tE; }
      vec3 q = ro + rd*t; float pr = uPiksel*t, lb = log2(pr*128.0), h = max(0.035, 0.55*pr), x1, x2; vec2 e = vec2(1,-1)*h; tbHarita(q, lb, kir, top);
      vec3 n = normalize(e.xyy*tbHarita(q+e.xyy,lb,x1,x2) + e.yyx*tbHarita(q+e.yyx,lb,x1,x2) + e.yxy*tbHarita(q+e.yxy,lb,x1,x2) + e.xxx*tbHarita(q+e.xxx,lb,x1,x2));
      vec3 wp = kP + kR*q*0.001, N = kR*n, v = -(kR*rd), l = tbYon(), lq = l*kR; float nl = dot(N,l), nv = max(dot(N,v), 1e-3); vec3 S = tbGun(wp + N*0.003); bool gunlu = max(S.r, S.g) > 1e-3;
      // oyuklarda kararma
      float ao = 1.0 - 0.72*(0.55*clamp(1.0 - tbHafif(q+n*0.18, lb)/0.18, 0.0, 1.0) + 0.34*clamp(1.0 - tbHafif(q+n*0.55, lb)/0.55, 0.0, 1.0) + 0.21*clamp(1.0 - tbKaba(q+n*1.5)/1.5, 0.0, 1.0) + 0.13*clamp(1.0 - tbKaba(q+n*3.6)/3.6, 0.0, 1.0)); ao = clamp(ao, 0.0, 1.0);
      // güneşe doğru kısa yürüyüş: pürüzün kendi gölgesi
      float go = 1.0; if(gunlu && nl > -0.1){ float s = 0.10 + 0.5*pr; vec3 p0 = q + n*(0.05 + 0.3*pr); for(int i=0;i<9;i++){ vec3 y = p0 + lq*s; float d = s < 3.0 ? tbHafif(y, lb+0.5) : tbKaba(y); go = min(go, 0.5 + 0.5*d/(s*0.055+0.02)); s += clamp(d*1.1, 0.10, 2.2); if(go < 0.0 || s > 12.0) break; } go = smoothstep(0.0, 1.0, clamp(go,0.0,1.0)); }
      // malzeme: un, elin sildiği yerler, sürtünme isi
      vec3 m = vec3(q.x, kL - q.y, q.z) + kToh; vec4 mA = tbHc(m/57.0+0.21, lb-5.83), mB = tbHc(m/27.0+0.9, lb-4.75), m1 = tbHc(m/11.0, lb-3.46), m2 = tbHc(m/8.6+0.17, lb-3.1); float tane = tbHc(m/3.1, lb-1.63).b, un = m1.r, un2 = tbHc(m/17.0+0.33, lb-4.1).r, leke = tbHc(m/34.0+0.5, lb-5.1).r;
      float el = smoothstep(0.02, 0.42, leke)*smoothstep(8.0, 20.0, q.y)*(1.0-kir);                                                                    // elin tuttuğu yer: unu silinmiş, biraz kirli, biraz parlak
      el *= 0.75 + 0.35*(0.5 + 0.5*sin((length(q.xy - vec2(1.0, 0.52*kL)) + 0.7*un)*12.0))*smoothstep(0.35, 0.12, pr);                                    // parmak izi (0,5 mm aralık)
      float unlu = smoothstep(-0.16, 0.24, mB.r + 0.35*m1.r);
      vec3 alb = mix(vec3(0.660,0.655,0.625), vec3(0.830,0.822,0.785), clamp(unlu*0.75 + 0.35*un2 + 0.9*un + 0.9*(tane-0.5) + 0.8*(m2.b-0.5), 0.0, 1.0));      // çıplak alçı derisi ve üstündeki un
      float is = smoothstep(0.12, 0.42, tbHc(vec3(m.x, m.y*0.16, m.z)/19.0+0.7, lb-4.2).r + 0.25*un + 0.2*(tane-0.5))*(1.0-kir), uk = exp(-max(-tbKesim(q),0.0)*0.45)*(1.0-kir); alb *= 1.0 - vec3(0.30,0.27,0.28)*max(is, uk*0.55*smoothstep(-0.1,0.25,un2+un));   // sürtünmeden kalan gri is
      { float iri = tbHc(vec3(m.x, m.y*0.45, m.z)/63.0 + 0.44, lb-6.0).r + 0.18*un2, cz = tbHc(vec3(m.x*0.9, m.y*0.045, m.z*0.9)/15.0 + 0.12, lb-3.9).r; alb *= 1.0 - (1.0-kir)*(vec3(0.20,0.18,0.18)*smoothstep(0.02, 0.36, iri) + vec3(0.26,0.24,0.25)*smoothstep(0.30, 0.44, cz + 0.05*un)); }                      // iri kir lekeleri ve boydan boya çizikler
      alb = mix(alb, alb*vec3(0.88,0.865,0.83), el*0.75); alb = mix(alb, vec3(0.865,0.855,0.815)*(0.92+0.16*tane), kir*0.8); alb *= mix(1.0, 0.80 + 0.20*ao, 0.9);
      float up = kYuz > 0.5 ? mix(0.5 + 0.5*dot(N, kYN), 1.0, 0.10) : 1.0;
      // toz yüzey (Oren-Nayar); gölge sınırında ışığın içine sızması
      float s2 = 0.34, A = 1.0 - 0.5*s2/(s2+0.33), B = 0.45*s2/(s2+0.09), sk = dot(l,v) - nl*nv, tk = sk > 0.0 ? max(max(nl,0.0), nv) : 1.0; vec3 sar = vec3(0.055,0.036,0.024), L = vec3(0.0);
      if(gunlu){ vec3 yay = max((vec3(nl) + sar)/(1.0 + sar), 0.0), gs = mix(vec3(go), vec3(1.0), sar*1.2); L = alb*S*yay*gs*(A + B*max(sk,0.0)/max(tk,1e-3))*1.08;
        if(nl < 0.3){ float kal = tbHafif(q + lq*0.9 - n*0.10, lb+1.0); L += alb*S*vec3(1.0,0.76,0.54)*0.11*smoothstep(-0.40, 0.20, kal)*smoothstep(0.30,-0.30,nl); }                                     // ince kenardan geçen ışık
        vec3 H = normalize(l+v); float pz = mix(0.62, 0.40, el), nh = max(dot(N,H),0.0); L += S*3.14159*D_ggx(nh, pz*pz)*V_smith(nv, max(nl,1e-3), pz*pz)*max(nl,0.0)*go*(0.10 + 0.90*el)*(0.04+0.96*pow(1.0-max(dot(v,H),0.0),5.0))*0.8; L += alb*S*0.022*up; }
      L += alb*tbCevre(wp, N)*ao*up;
      float zg = (viewMatrix*vec4(wp,1.0)).z; gl_FragDepth = clamp((zP.x*zg + zP.y)/(-zg)*0.5 + 0.5, 0.0, 1.0);
      o = vec4(min(max(L,0.0),400.0), kap);
    }` });
}
const _x = new THREE.Vector3(), _z = new THREE.Vector3();
/** Duruşu malzemeye yaz. d: { p, a, n, L } (metre), yuvar: kendi ekseninde dönme, facet: sabit aşınma eğimi [cos, sin] ya da null (yüzeye paralel) */
export function durusYaz(u, d, { yuvar = 0, temas = 0, facet = null, yuz = 1 } = {}) {
  const c = d.n.dot(d.a); _z.copy(d.n).addScaledVector(d.a, -c); if (_z.lengthSq() < 1e-6) _z.set(1, 0, 0).addScaledVector(d.a, -d.a.x); _z.normalize(); _x.crossVectors(d.a, _z).normalize();
  if (yuvar) { const x = _x.clone(), z = _z.clone(), cs = Math.cos(yuvar), sn = Math.sin(yuvar); _x.copy(x).multiplyScalar(cs).addScaledVector(z, sn); _z.copy(z).multiplyScalar(cs).addScaledVector(x, -sn); }
  u.kR.value.set(_x.x, d.a.x, _z.x, _x.y, d.a.y, _z.y, _x.z, d.a.z, _z.z); u.kP.value.copy(d.p); u.kL.value = d.L * 1000;
  const f = facet || [Math.min(0.97, Math.max(0.45, c)), 0]; f[1] = Math.sqrt(Math.max(0, 1 - f[0] * f[0])); u.kN.value.set(f[0], f[1]); u.kTem.value = temas; u.kYuz.value = yuz; u.kYN.value.copy(d.n);
}
export const KUTU = new THREE.BoxGeometry(1, 1, 1);
