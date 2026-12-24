// Sokağın gölgelendiricileri. Ortak ışık: gerçek güneş (hareketli gölge), pişmiş gök/sekme/lamba/pencere ışığı, gökten okunan yansıma.
import * as THREE from 'three';
import { gokGLSL } from '../gok.js';
import * as G from '../../cekirdek/glsl.js';
import { KAT, KATB } from './doku.js';
import { M } from './ag.js';
const K = KAT, S3 = THREE.GLSL3;
// malzeme tablosu: [katman, pürüz, normal gücü, metal], [ton gücü, kir payı, -, -]
const TA = new Array(24).fill(0).map(() => new THREE.Vector4(K.SIVA, 0.8, 0, 0)), TB = new Array(24).fill(0).map(() => new THREE.Vector4(1, 1, 0, 0));
const tn = (m, k, p, n, me = 0, t = 1, d = 1) => { TA[m].set(k, p, n, me); TB[m].set(t, d, 0, 0); };
tn(M.ASFALT, K.ASFALT, 0.85, 1); tn(M.PARKE, K.PARKE, 0.7, 1); tn(M.KALDIRIM, K.KALDIRIM, 0.85, 1); tn(M.SIVA, K.SIVA, 0.92, 1.0, 0, 1.0, 1); tn(M.KAPLAMA, K.KAPLAMA, 0.80, 0.9, 0, 1.0, 1); tn(M.DOGRAMA, K.DOGRAMA, 0.60, 0.8, 0, 0.8, 0.8); tn(M.TUGLA, K.TUGLA, 0.9, 1); tn(M.TAS, K.TAS, 0.88, 0.8, 0, 0.8, 1); tn(M.KIREMIT, K.KIREMIT, 0.85, 0.85, 0, 1.1, 1.1); tn(M.KEPENK, K.KEPENK, 0.52, 1.0, 0, 1, 1); tn(M.METAL, K.METAL, 0.50, 0.7, 0, 1, 1); tn(M.BETON, K.BETON, 0.9, 1, 0, 1, 1); tn(M.RIHTIM, K.RIHTIM, 0.75, 1); tn(M.KUMAS, K.KUMAS, 0.95, 0.5, 0, 0.5, 0.3); tn(M.TOPRAK, K.TOPRAK, 0.95, 1); tn(M.KABUK, K.KABUK, 0.9, 1.0, 0, 1.2, 0.5); tn(M.CAMSI, K.DOGRAMA, 0.08, 0, 0, 0, 0.3); tn(M.ISIK, K.DOGRAMA, 0.5, 0, 0, 0, 0); tn(M.BOYA, K.DOGRAMA, 0.45, 0.4, 0, 0.6, 0.8); tn(M.LASTIK, K.KUMAS, 0.75, 0.2, 0, 0.3, 0.3); tn(M.KROM, K.DOGRAMA, 0.25, 0.1, 0.9, 0.3, 0.4); tn(M.YAPRAK, K.KUMAS, 0.6, 0); tn(M.MOZAIK, K.MOZAIK, 0.5, 1.0, 0, 1.0, 0.8); tn(M.SUS, K.DOGRAMA, 0.35, 0.2, 0, 0.3, 0);

/** Işık ve ortam: her sokak malzemesi bunu içerir */
export const ortakGLSL = /* glsl */`
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform vec3 uKam, uLambaR, uPencR; uniform float uTa, uIslak, uDalga, uPiksel, uTit;
uniform sampler2D uGokH, uTaban, uYol1, uLeke; uniform sampler2DShadow uGolA, uGolB; uniform highp sampler2D uGolAz, uGolBz; uniform mat4 uGolMA, uGolMB; uniform vec4 uGolD; uniform vec2 uGolO; uniform vec3 uGolX, uGolY; uniform float uGunVar; uniform vec4 uAynaP; uniform vec4 uLam[10];
${gokGLSL}
${G.isik}
#define TEBAN(i) texelFetch(uTaban, ivec2(i,0), 0).rgb
vec3 temiz(vec3 c){ return (any(isnan(c)) || any(isinf(c))) ? vec3(0.015) : max(c, vec3(0.0)); }
// sokakta eski sodyum lambalarla yeni beyaz lambalar karışık
vec3 lambaRenk(float x){ return uLambaR*mix(vec3(1.0), vec3(0.80,1.06,1.74), textureLod(uYol1, vec2(-x/480.0, 0.75), 0.0).x); }
vec3 gokOku(vec3 d, float lod){ return textureLod(uGokH, vec2(atan(d.z, d.x)*0.1591549+0.5, sqrt(max(d.y, 0.0))), lod).rgb; }
float gur1(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float gur2(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q, q.yzx + 33.33); return fract(gur1(p) + 0.35*fract((q.x + q.y)*q.z)); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
// güneş gölgesi: engelleyene uzaklıkla açılan yarı gölge (iki harita: yakın, uzak). uGolD: harita eni m (yakın, uzak), derinliği m
// eg: alıcı düzlemin ışık uzayındaki derinlik eğimi (m/m); alçak güneşte kendi kendini gölgelemeyi önler
float golge1(sampler2DShadow t, highp sampler2D z, vec3 c, float en, float der, float a, float or, vec2 eg){ float s = 0.0, zo = 0.0, zn = 0.0, ar = 0.42; for(int i=0;i<5;i++){ float k = sqrt((float(i)+0.5)/5.0)*ar, f = a + float(i)*2.39996; vec2 m = vec2(cos(f), sin(f))*k; float d = textureLod(z, c.xy + m*vec2(1.0,or)/en, 0.0).r, zr = c.z + min(dot(m, eg), 3.0)/der; if(d < zr - 0.0007){ zo += zr - d; zn += 1.0; } } if(zn < 0.5) return texture(t, c); float w = clamp(zo/zn*der*0.0125, 0.022, 0.55); for(int i=0;i<16;i++){ if(i == 5 && zn > 4.5 && s < 0.001) return 0.0; float k = sqrt((float(i)+0.5)/16.0)*w, f = a + 1.0 + float(i*7%16)*2.39996; k = sqrt((float(i*7%16)+0.5)/16.0)*w; vec2 m = vec2(cos(f), sin(f))*k; s += texture(t, vec3(c.xy + m*vec2(1.0,or)/en, c.z + clamp(dot(m, eg), -3.0, 3.0)/der)); } return s/16.0; }
float gunes(vec3 p, vec3 n){ if(uGunVar < 0.5) return 0.0; float ns = max(dot(n, uGunes), 0.045); vec2 eg = dot(n,n) < 0.5 ? vec2(0.0) : vec2(dot(n, uGolX), dot(n, uGolY))/ns; vec3 q = p + n*(0.02 + 0.02*(1.0-ns)) + uGunes*0.05; vec4 a = uGolMA*vec4(q,1.0); float f = gur2(gl_FragCoord.xy)*6.2832 + uTit; vec3 d = abs(a.xyz-0.5); if(max(d.x,d.y) < 0.492 && a.z < 1.0) return golge1(uGolA, uGolAz, a.xyz, uGolD.x, uGolD.z, f, uGolO.x, eg); a = uGolMB*vec4(q + n*0.06 + uGunes*0.10,1.0); d = abs(a.xyz-0.5); if(max(d.x,d.y) < 0.495 && a.z < 1.0) return golge1(uGolB, uGolBz, a.xyz, uGolD.y, uGolD.w, f, uGolO.y, eg); return 1.0; }
// sokağın kendisi çevre haritasıdır: ışın iki yandaki cephelere ya da göğe gider
vec3 cevre(vec3 p, vec3 r, float lod){
  vec4 y = textureLod(uYol1, vec2((-p.x)/480.0, 0.25), 0.0); float la = (p.z - y.x)*y.y, dl = r.z*y.y + r.x*y.z, da = r.x*y.y - r.z*y.z; dl = abs(dl) < 1e-3 ? 1e-3 : dl;
  bool ac = p.x > -39.0 || p.x < -425.0; float W = 5.4, H = 9.0 + 2.0*sin(p.x*0.11) + smoothstep(-90.0,-200.0,p.x)*3.0, t = (sign(dl)*W - la)/dl; float h0 = p.y - y.w, hy = h0 + r.y*max(t,0.0); float bl = 0.6 + lod*0.7;
  vec3 g = gokOku(vec3(r.x, max(r.y, 0.004), r.z), lod + 0.5); float dv = ac ? 0.0 : smoothstep(H + bl, H - bl, hy)*smoothstep(90.0, 45.0, t); vec3 or = (TEBAN(0) + TEBAN(1)*1.2 + TEBAN(2))*0.16;
  vec2 u = vec2((p.x + r.x*t)/2.7, (hy - 0.4)/2.9), f2 = fract(u) - 0.5; float bn = h21(vec2(floor(u.x/3.6), step(0.0, dl)*9.0)), e = 0.10 + lod*0.10, w = smoothstep(0.26 + e, 0.26 - e, abs(f2.x))*smoothstep(0.27 + e, 0.27 - e, abs(f2.y))*step(0.0, u.y), ks = smoothstep(4.0, 1.5, lod); dv *= smoothstep(H + bl + bn*4.0 - 2.0, H - bl + bn*4.0 - 2.0, hy);
  vec3 dc = mix(vec3(0.52,0.46,0.37), mix(vec3(0.30,0.22,0.16), vec3(0.46,0.47,0.42), step(0.5, fract(bn*7.0))), step(0.55, bn)); vec3 c = dc*or*(0.35 + 0.65*clamp(hy/H, 0.0, 1.0)); c += uGunVar*dc*gunesIsigi()*0.19*smoothstep(H*0.45, H*0.8, hy)*step(dl, 0.0); c *= 1.0 - 0.72*w*ks*(1.0 - uGece*0.6);
  { vec3 lr = lambaRenk(clamp(p.x + r.x*clamp(t, 0.0, 60.0), -470.0, -20.0)); float k = h21(floor(u) + step(0.0, dl)*37.0); c += uPencR*w*step(0.62, k)*(0.25 + 0.9*fract(k*13.0))*0.5; c = mix(c, uPencR*0.050 + dc*lr*0.0035*smoothstep(7.0, 1.0, hy), smoothstep(2.0, 5.0, lod)*0.7*step(0.4, uGece)); c += dc*lr*0.0035*smoothstep(8.0, 1.0, hy)*smoothstep(0.35, 0.6, uGece)*(1.0-0.6*w); }
  c = mix(g, c, dv); float ze = smoothstep(0.02, -0.06 - lod*0.03, r.y); vec3 zc = vec3(0.10,0.095,0.085)*or*0.9 + vec3(0.09)*lambaRenk(p.x)*0.010*smoothstep(0.3, 0.6, uGece); return mix(c, zc, ze); }
// gece lambalarının ayna payı
vec3 lambaSpek(vec3 p, vec3 n, vec3 v, float pz, vec3 f0){ vec3 s = vec3(0.0); if(uGece < 0.2) return s; for(int i=0;i<10;i++){ vec4 L = uLam[i]; if(L.w <= 0.0) continue; vec3 d = L.xyz - p; float r2 = dot(d,d); vec3 l = d*inversesqrt(r2); float nl = dot(n,l); if(nl <= 0.0) continue; float a = max(pz*pz, 0.0025), sr = clamp(a + 0.02, 0.0, 1.0); vec3 h = normalize(v+l); float nh = max(dot(n,h),0.0), nv = max(dot(n,v),1e-3), vh = max(dot(v,h),0.0); float sap = 0.05 + 0.95*smoothstep(0.0, 0.40, l.y); s += F_schlick(f0, vh)*D_ggx(min(nh, 0.99999), sr)*V_smith(nv, nl, sr)*(nl*L.w*sap/r2)*lambaRenk(L.x); } return s; }
mat3 teget(vec3 N, vec3 p, vec2 u){ vec3 a = dFdx(p), b = dFdy(p); vec2 c = dFdx(u), d = dFdy(u); vec3 e = cross(b, N), f = cross(N, a); vec3 T = e*c.x + f*d.x, B = e*c.y + f*d.y; float m = inversesqrt(max(max(dot(T,T), dot(B,B)), 1e-20)); return mat3(T*m, B*m, N); }
float yanma(float x){ float k = (x - uDalga)/2.2; if(k < 0.0) return 0.0; float t = min(k*0.16, 1.0); return mix(step(0.45, fract(sin(floor(k*3.0)*12.9898)*43758.5453))*0.75, 1.0, smoothstep(0.35, 0.8, t)); }   // lambalar yokuş aşağı sırayla yanar
`;
/** Köşe gölgelendiricisi: pişmiş ışığı çözer */
const VS = (ek = '', govde = '') => /* glsl */`
precision highp float; precision highp int;
in vec4 nor, renk, ek, is1, is2; in vec2 uvm; uniform highp sampler2D uTaban, uYol1; uniform vec3 uLambaR, uPencR; uniform float uDalga, uTa, uT, uCizX, uGece;
vec3 lambaRenk(float x){ return uLambaR*mix(vec3(1.0), vec3(0.80,1.06,1.74), textureLod(uYol1, vec2(-x/480.0, 0.75), 0.0).x); }
out vec3 wp, nn, rk, ort, gec; out vec4 ekv; out vec2 q; out float ao, lmb; flat out int mt; ${ek}
float yanma(float x){ float k = (x - uDalga)/2.2; if(k < 0.0) return 0.0; float t = min(k*0.16, 1.0); return mix(step(0.45, fract(sin(floor(k*3.0)*12.9898)*43758.5453))*0.75, 1.0, smoothstep(0.35, 0.8, t)); }
void pis(vec4 a, vec4 b, float x){ a = a*a; vec3 k = b.xyz*b.xyz*b.xyz; ort = a.x*texelFetch(uTaban, ivec2(0,0), 0).rgb + a.y*texelFetch(uTaban, ivec2(1,0), 0).rgb + a.z*texelFetch(uTaban, ivec2(2,0), 0).rgb + a.w*0.5*texelFetch(uTaban, ivec2(3,0), 0).rgb; gec = k.x*0.25*lambaRenk(x)*yanma(x) + k.y*0.5*uPencR; ao = b.w; lmb = k.x*0.25*yanma(x); }
void main(){ vec3 p = (modelMatrix*vec4(position,1.0)).xyz, n = mat3(modelMatrix)*nor.xyz; q = uvm; rk = pow(renk.rgb, vec3(2.2)); mt = int(renk.a*255.0 + 0.5); ekv = ek; ${govde || 'pis(is1, is2, p.x);'} wp = p; nn = n; gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.0); }`;
const FS0 = `in vec3 wp, nn, rk, ort, gec; in vec4 ekv; in vec2 q; in float ao, lmb; flat in int mt; out vec4 o;`;
const AYNAK = 'if(dot(wp, uAynaP.xyz) + uAynaP.w < 0.0) discard;';

export function malzemeler(U, dok, { ayna = false } = {}) {
  const tablo = { uTA: { value: TA }, uTB: { value: TB }, uDoku: { value: dok.malzeme }, uYap: { value: dok.yaprak } }, def = ayna ? { AYNA: 1 } : {}, u = { ...U, ...tablo }, mk = (vs, fs, ek = {}) => new THREE.ShaderMaterial({ glslVersion: S3, uniforms: u, defines: { ...def }, vertexShader: vs, fragmentShader: fs, ...ek });
  const olc = `const float OLC[18] = float[18](${KATB.map(x => (1 / x).toFixed(5)).join(',')});`;
  // ---- ana malzeme: duvar, ahşap, taş, kiremit, metal ----
  const ANA = `${ortakGLSL}
    #ifdef AYNA
    #define AYK 0.055
    #else
    #define AYK 1.0
    #endif
 uniform sampler2DArray uDoku; uniform vec4 uTA[24], uTB[24]; ${olc} ${FS0}
    void main(){
    #ifdef AYNA
      ${AYNAK}
    #endif
      vec4 A = uTA[mt], B = uTB[mt]; int kt = int(A.x); vec3 ng = normalize(nn + vec3(1e-5,2e-5,1e-5)); if(!gl_FrontFacing) ng = -ng; vec3 v = normalize(uKam - wp); vec2 qk = q + vec2(ekv.x*7.0, 0.0); vec3 alb = rk; float pz = A.y; vec3 n = ng;
      vec4 lk = texture(uLeke, q*vec2(0.085,0.10) + ekv.x*3.1);
      if(mt == ${M.ISIK}){ float y = ekv.z > 0.002 ? yanma(wp.x) : smoothstep(0.30, 0.45, uGece); vec3 c = ekv.z > 0.006 ? rk*mix(0.35, 3.6, ekv.w)*uGece + rk*0.35*(ort+gec) : rk*lambaRenk(wp.x)*mix(0.55, 6.0, ekv.w)*0.35*y*AYK + rk*0.25*(ort+0.05); o = vec4(temiz(sis(c, uKam, wp)), 1.0); return; }
      vec4 d = vec4(0.5,0.8,0.5,0.5);
    #ifndef AYNA
      d = texture(uDoku, vec3(qk*OLC[kt], A.x)); if(A.z > 0.0){ vec3 t = vec3((d.ba*2.0-1.0)*A.z, 0.0); t.z = sqrt(max(0.05, 1.0 - dot(t.xy,t.xy))); n = normalize(teget(ng, wp, q)*t); }
    #endif
      if(mt == ${M.LASTIK} && ekv.z > 0.002){
    #ifndef AYNA
      vec4 z = texture(uDoku, vec3(q*1.7 + ekv.x, ${K.TOPRAK}.0)), z2 = texture(uDoku, vec3(q.yx*0.7 + ekv.x, ${K.SIVA}.0)); vec3 t = vec3((z.ba*2.0-1.0)*0.55 + (z2.ba*2.0-1.0)*1.6, 1.0); n = normalize(teget(ng, wp, q)*t);
    #endif
      pz = 0.30; d = vec4(0.5,0.8,0.5,0.5); }
      float ton = mix(1.0, d.r*2.0, B.x); alb *= ton; pz = clamp(pz + (d.g - 0.8)*0.6, 0.05, 1.0);
      // kir: geniş leke, dikey akıntı, yere yakın sıçrama; metalde pas
      float kr = ekv.y*B.y; float ak = smoothstep(0.50, 0.80, texture(uLeke, vec2(q.x*0.16, q.y*0.05) + ekv.x).a)*smoothstep(0.35,0.75,lk.g); float ge = smoothstep(0.42, 0.72, lk.r);
      if(mt == ${M.METAL}){ float ps = smoothstep(0.75, 0.93, d.g)*kr; alb = mix(alb, vec3(0.105,0.056,0.030)*(0.6+0.8*lk.b), ps); pz = mix(pz, 0.95, ps); }
      else { float yk = (mt == ${M.SIVA} || mt == ${M.KAPLAMA}) ? smoothstep(0.9, -0.6, q.y + (lk.b-0.5)*0.9)*0.45 : 0.0; float K = clamp(kr*(0.55*ge + 0.55*ak) + yk*(0.4+kr), 0.0, 0.85); alb = mix(alb, alb*vec3(0.46,0.42,0.36) + vec3(0.004), K); alb *= 0.90 + 0.22*(lk.b - 0.5) + 0.16*(lk.r-0.5);
        if(mt == ${M.KAPLAMA} && ekv.y > 0.45){ float so = smoothstep(0.60 - 0.12*ekv.y, 0.66 - 0.10*ekv.y, lk.b*0.5 + lk.g*0.5 + (d.r-0.5)*0.35); alb = mix(alb, vec3(0.115,0.092,0.072)*ton*1.1, so*(rk.r > 0.32 ? 0.85 : 0.4)); }
        if(mt == ${M.SIVA} && ekv.y > 0.55){ float dk = smoothstep(0.66, 0.675, lk.b*0.55 + lk.r*0.35 + 0.10*d.r + smoothstep(1.4,-0.4,q.y)*0.05); alb = mix(alb, vec3(0.27,0.235,0.19)*ton, dk*0.8); } }
      if(mt == ${M.KIREMIT}){ float ys = smoothstep(0.50, 0.72, lk.g + 0.25*(d.r-0.5)); alb = mix(alb, vec3(0.055,0.058,0.030), ys*0.55*ekv.y); }
      float me = A.w; vec3 f0 = mix(vec3(0.04), alb, me); alb *= 1.0 - me; float gn = gunes(wp, ng); vec3 E = gunesIsigi();
      // pişmiş ışığa ince yön: normal haritası düz ışıkta da okunur
      float yn = 1.0 + 0.55*(dot(n, uGunes) - dot(ng, uGunes))*(1.0-uGece) + 0.35*(n.y - ng.y); vec3 c = alb*(ort + gec)*max(yn, 0.15);
      float nl = max(dot(n, uGunes), 0.0)*smoothstep(0.0, 0.05, dot(ng, uGunes)); c += alb*E*nl*gn*0.3183;
    #ifndef AYNA
      if(gn > 0.0) c += pbr(n, v, uGunes, vec3(0.0), 0.0, max(pz, 0.12), E*gn)*vec3(1.0);
      float nv = max(dot(n, v), 0.02); vec3 r = reflect(-v, n); vec3 es = ortamBRDF(f0, pz, nv); c += es*mix((ort + gec), cevre(wp, r, pz*6.0), smoothstep(0.75, 0.35, pz))*clamp(ao*1.6, 0.0, 1.0);
    #endif
      o = vec4(temiz(sis(c, uKam, wp)), 1.0); }`;
  const ana = mk(VS(), ANA), duz = ana;
  // ---- cam: perde, oda, yansıma ----
  const CAM = `${ortakGLSL} ${FS0}
    float ip(float x){ return h21(vec2(x, 7.31)); }
    void main(){
    #ifdef AYNA
      ${AYNAK}
    #endif
      vec4 R = vec4(rk, 0.0); int tur = int(ekv.z*255.0+0.5), pt = int(R.x*255.0+0.5); float lit = R.y, tn = R.z, th = float(mt); vec2 S = ekv.xy*5.0; vec3 n = normalize(nn), v = normalize(uKam - wp); mat3 F = teget(n, wp, q); vec3 T = normalize(F[0] + vec3(1e-6,0.0,2e-6)), Bt = normalize(F[1] + vec3(0.0,1e-6,0.0)); vec3 d = vec3(dot(-v,T), dot(-v,Bt), dot(-v,n)); d.z = min(d.z, -0.03);
      float ac = smoothstep(0.30 + 0.42*fract(th*0.0713), 0.33 + 0.42*fract(th*0.0713), uGece); if(tur == 1) ac = smoothstep(0.22,0.26,uGece); lit *= ac;
      vec3 iw = mix(vec3(1.0,0.50,0.17), vec3(1.0,0.74,0.42), tn); { float cs = fract(th*0.1931 + tn*3.7); if(tur == 0 && cs > 0.86) iw = vec3(0.84,0.92,0.80); else if(tur == 0 && cs < 0.09){ float tv = floor(uTa*5.0) + th; iw = mix(vec3(0.24,0.42,0.95), vec3(0.62,0.66,0.80), h21(vec2(tv, 3.0)))*(0.45 + 0.55*h21(vec2(floor(uTa*1.7) + th*3.0, 9.0))); } } float I = lit*lit*2.6 + lit*0.35;
      // oda: kutu
      vec3 oc = vec3(q.x - S.x*0.5, q.y + 0.9, 0.0), bo = vec3(S.x*0.5 + 0.7 + fract(th*0.37), 2.65, 3.2 + 1.5*fract(th*0.61)); vec3 ts = vec3((sign(d.x)*bo.x - oc.x)/(abs(d.x) < 1e-4 ? 1e-4 : d.x), ((d.y > 0.0 ? bo.y : 0.0) - oc.y)/(abs(d.y) < 1e-4 ? 1e-4 : d.y), -bo.z/d.z); float t = min(ts.x, min(ts.y, ts.z)); vec3 h = oc + d*t; vec3 lp = vec3((fract(th*0.17)-0.5)*bo.x*0.8, 2.15, -bo.z*0.5); vec3 yn = t == ts.x ? vec3(-sign(d.x),0,0) : t == ts.y ? vec3(0,-sign(d.y),0) : vec3(0,0,1); vec3 ld = lp - h; float r2 = dot(ld,ld); vec3 dv = mix(vec3(0.62,0.52,0.38), vec3(0.50,0.52,0.44), fract(th*0.29)); if(t == ts.y && d.y < 0.0) dv = vec3(0.20,0.12,0.07);
      if(t == ts.z){ vec2 a = h.xy; float cx = (fract(th*0.43)-0.5)*bo.x; vec2 e = abs(a - vec2(cx, 1.45)) - vec2(0.36,0.28); float rs = step(max(e.x,e.y),0.0); dv = mix(dv, vec3(0.10,0.09,0.07), rs*0.8); e = abs(a - vec2(-cx*1.2, 0.9)) - vec2(0.55,0.95); dv = mix(dv, vec3(0.16,0.10,0.06), step(max(e.x,e.y),0.0)); }
      vec3 ic = dv*(max(dot(yn, normalize(ld)),0.0)*1.9/(0.35+r2) + 0.16)*I; { vec3 w = lp - oc; float b = dot(w, d); vec3 a = oc + d*b - lp; float rr = dot(a,a); ic += I*3.2*exp(-rr*60.0)*step(b, t); } ic += (ort + gec)*0.035*exp(-t*0.35);
      if(tur == 1) ic = iw*0.0 + vec3(0.72,0.66,0.52)*I*0.75*(0.45 + 0.55*smoothstep(0.0,2.2,q.y))*(0.55+0.45*step(0.30,fract(q.y*2.4)))*(0.6+0.5*h21(floor(vec2(q.x*7.0,q.y*2.4))+th)); if(tur == 2) ic = vec3(0.60,0.50,0.36)*I*0.8*(0.3+0.7*smoothstep(-0.2,1.6,q.y));
      vec3 c = ic*iw; if(tur == 4){ o = vec4(0.0); discard; }
      // perde
      vec2 pq = q + d.xy/(-d.z)*0.09; float ic2 = step(0.0,pq.x)*step(pq.x,S.x); if(pt > 0 && tur == 0){ float ka = 0.0, sf = 0.55; vec3 pk = mix(vec3(0.80,0.77,0.69), vec3(0.62,0.52,0.40), step(0.55,fract(th*0.53))*fract(th*0.91)); float f = pq.x*(9.0+7.0*fract(th*0.21)) + 1.3*sin(pq.x*3.1+th) + 0.25*sin(pq.y*1.7+th); float kv = 0.5+0.5*sin(f*6.2832*0.5);
        if(pt == 1){ ka = 0.62+0.25*kv; sf = 0.75; } else if(pt == 2){ float ac2 = 0.16 + 0.30*fract(th*0.83); float e = min(pq.x, S.x-pq.x)/S.x - ac2*(0.75+0.25*pq.y/S.y); ka = smoothstep(0.006,-0.006,e); sf = 0.30; pk *= vec3(0.75,0.68,0.58); if(ka < 0.5){ ka = 0.5*step(0.4,fract(th*0.77)); sf = 0.8; } } else if(pt == 3){ float e = S.y*(0.25+0.65*fract(th*0.67)); ka = step(e, pq.y); kv = 0.75 + 0.08*sin(pq.y*90.0); sf = 0.35; } else { ka = 1.0; sf = 0.22; pk *= vec3(0.86,0.80,0.70); }
        vec3 pl = pk*(0.55+0.45*kv); vec3 pc = pl*((ort + gec)*0.55 + gunesIsigi()*max(dot(n,uGunes),0.0)*gunes(wp, n)*0.16) + pl*iw*I*sf*(0.55 + 0.45*exp(-dot(pq-S*vec2(0.5,0.75), pq-S*vec2(0.5,0.75))*0.9)); c = mix(c, pc, ka*ic2); }
    #ifndef AYNA
      // eski camın dalgası, yansıma, kir
      vec2 wa = (texture(uLeke, q*0.55 + th*0.37).rg - 0.5)*0.055 + (vec2(h21(vec2(th,1.0)), h21(vec2(th,2.0)))-0.5)*0.03; vec3 nm = normalize(n + T*wa.x + Bt*wa.y); float nv = max(dot(nm,v),0.0), fr = 0.06 + 0.94*pow(clamp(1.0-nv,0.0,1.0),5.0); vec3 r = reflect(-v,nm); vec3 rf = cevre(wp, r, 0.6); c = c*(1.0-fr)*0.92 + rf*fr; if(uGunVar > 0.5) c += pbr(nm, v, uGunes, vec3(0.0), 0.0, 0.10, gunesIsigi()*gunes(wp, n)*0.5); float kir = ekv.w*0.10*smoothstep(0.35,0.8,texture(uLeke, q*0.4+th).r); c = mix(c, (ort+gec)*vec3(0.42,0.39,0.33), kir);
    #endif
      o = vec4(temiz(sis(c, uKam, wp)), 1.0); }`;
  const VSC = VS().replace('rk = pow(renk.rgb, vec3(2.2));', 'rk = renk.rgb;'), cam = mk(VSC, CAM);
  // ---- yaprak kartları ----
  const SAL = `{ float a = uTa*1.7 + p.x*0.9 + p.z*0.7, w = 0.010*(sin(a) + 0.6*sin(a*2.3 + 1.0)); float d = p.x - uCizX, g = smoothstep(0.0, 2.0, d)*exp(-max(d,0.0)/22.0)*step(uCizX, -5.0)*step(-450.0, uCizX); p += vec3(1.0,0.25,0.6)*w*(1.0 + 1.5*h) + vec3(0.02,0.012,0.02)*g*sin(uT*31.0 + p.x*5.0 + p.y*3.0); }`;
  const YAP = `${ortakGLSL} uniform sampler2DArray uYap; ${FS0} void main(){
    #ifdef AYNA
      ${AYNAK}
    #endif
      vec4 y = texture(uYap, vec3(q, ekv.y*255.0)); float a = y.a; float lo = textureQueryLodY(q); a = (a - 0.5)/max(fwidth(a), 0.02) + 0.5 + lo*0.10; if(a < 0.02) discard;
      vec3 ng = normalize(nn + vec3(1e-5,2e-5,1e-5)), v = normalize(uKam - wp); vec3 n = ng; if(dot(n,v) < 0.0 && dot(n, uGunes) < 0.0) n = n; vec3 alb = rk*(0.55 + 0.9*y.r)*(1.0 + 0.25*y.g); alb = mix(alb, alb*vec3(1.25,0.95,0.6), step(0.86, h21(floor(q*4.0)+ekv.x*91.0))*0.6); float gn = gunes(wp, n); vec3 E = gunesIsigi(); float nl = dot(n, uGunes); float on = max(nl*0.75+0.25, 0.0), ar = max(-nl*0.6+0.4, 0.0)*pow(max(dot(-v, uGunes)*0.5+0.5,0.0), 3.0);
      vec3 c = alb*(ort*1.10 + gec*1.05) + alb*E*gn*0.3183*on*0.8 + alb*vec3(1.35,1.10,0.42)*E*gn*0.3183*ar*1.9; vec3 h = normalize(v+uGunes); c += E*gn*0.018*pow(max(dot(n,h),0.0), 24.0);
      o = vec4(temiz(sis(c, uKam, wp)), clamp(a, 0.0, 1.0)); }`.replace('textureQueryLodY(q)', 'max(0.0, log2(max(length(dFdx(q)), length(dFdy(q)))*512.0))');
  const yaprak = mk(VS('', `float h = 1.0; ${SAL} pis(is1, is2, p.x);`), YAP, { side: THREE.DoubleSide, alphaToCoverage: !ayna });
  // ---- kumaş: çamaşır ----
  const KUM = `${ortakGLSL} uniform sampler2DArray uDoku; ${FS0} void main(){
    #ifdef AYNA
      ${AYNAK}
    #endif
      vec3 n = normalize(cross(dFdx(wp), dFdy(wp))), v = normalize(uKam - wp); if(dot(n,v) < 0.0) n = -n; vec4 d = texture(uDoku, vec3(q*2.0, ${K.KUMAS}.0)); { float sd = ekv.x*50.0, y = q.y; vec2 g = vec2(cos(q.x*21.0 + sd + 1.5*sin(y*3.0+sd))*0.42 + cos(q.x*47.0 - y*6.0 + sd*2.0)*0.22, sin(y*13.0 + q.x*9.0 + sd)*0.16)*(0.35+0.65*ekv.z); vec4 z = texture(uDoku, vec3(q*0.55 + ekv.x*3.0, ${K.SIVA}.0)); g += (z.ba*2.0-1.0)*1.5; n = normalize(teget(n, wp, q)*vec3(-g, 1.0)); } vec3 alb = rk*(0.92+0.16*(d.r-0.5)); float gn = gunes(wp, vec3(0.0)); vec3 E = gunesIsigi(); float nl = dot(n,uGunes); vec3 c = alb*(ort + gec)*(0.85+0.15*n.y) + alb*E*gn*0.3183*(max(nl,0.0) + 0.45*max(-nl,0.0)); o = vec4(temiz(sis(c, uKam, wp)), 1.0); }`;
  const kumas = mk(VS('', `{ float h = ek.z; float a = uTa*1.25 + p.x*0.8 + ek.x*20.0; float d = p.x - uCizX, g = smoothstep(0.0, 1.5, d)*exp(-max(d,0.0)/26.0)*step(uCizX, -5.0)*step(-450.0, uCizX); vec3 y = normalize(n + vec3(0.0,0.0001,0.0)); p += y*h*(0.045*sin(a) + 0.03*sin(a*2.7+p.y*3.0) + g*0.30*sin(uT*17.0 + p.x*2.0 - h*2.0)) + vec3(0.0,1.0,0.0)*h*g*0.10; } pis(is1, is2, p.x);`), KUM, { side: THREE.DoubleSide });
  return { ana, duz, cam, yaprak, kumas, u };
}
export { VS, FS0, AYNAK, TA, TB };
