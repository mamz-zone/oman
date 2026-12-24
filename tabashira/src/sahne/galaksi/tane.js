// Tebeşir taneleri: diskin milyonlarca tanesi, havada asılı toz, yıldızlar. Yerleri gl_VertexID'den çıkar (bellek yok, hep aynı).
// Her tane kara deliğin merceğinden geçer: birinci görüntü ve (iç diskte) ikinci görüntü.
import * as THREE from 'three';
import * as G from '../../cekirdek/glsl.js';
import { ortakGLSL, SAR0 } from './disk.js';
import { MERKEZ } from '../../cekirdek/desen.js';
import { TAHTA } from '../../cekirdek/dunya.js';
export const SAYI = { ic: 760000, dis: 840000, hava: 120000, yildiz: 26000, kirinti: 46000 };

const VS = /* glsl */`precision highp float; precision highp int; uniform sampler2D tTers; uniform float uKatman, uGor, uPxF, uAcik, uOdak, uH; uniform vec2 uEk; out vec4 vR; flat out vec4 vS;
${G.gurultu} ${ortakGLSL}
const vec4 TAHTA_D = vec4(${[TAHTA.x0, TAHTA.y0, TAHTA.x1, TAHTA.y1].map(x => x.toFixed(3)).join(', ')}); const vec2 TAHTA_K = vec2(${MERKEZ.map(x => x.toFixed(3)).join(', ')});
vec3 R3(uint i, uint t){ return vec3(pcg3(uvec3(i, t, 7919u)))*(1.0/4294967295.0); }
void yok(){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vR = vec4(0.0); vS = vec4(0.0); }
float gauss(vec2 u){ return sqrt(-2.0*log(max(u.x, 1e-6)))*cos(6.2831853*u.y); }
// P noktasının görüntüsü: yön, büyütme
vec3 mercek(vec3 p, bool iki, out float mu, out vec3 h, out vec3 fi, out float sa){ vec3 e1 = uC/uD; float r = length(p), c = dot(p, e1)/r; h = p/r; vec3 e2 = h - c*e1; float s = length(e2); e2 /= max(s, 1e-6); float df = atan(s, c), af = atan(r*s, uD - r*c); vec4 t = textureLod(tTers, (vec2(r/(r + uD), df/3.14159265)*255.0 + 0.5)/256.0, 0.0);
  float a = iki ? t.y : af + t.x; mu = iki ? t.w : t.z; if(iki){ e2 = -e2; df = 6.2831853 - df; } fi = -sin(df)*e1 + cos(df)*e2; sa = sin(a); return -cos(a)*e1 + sa*e2; }
void main(){
  uint id = uint(gl_VertexID); vec3 a = R3(id, 1u), c = R3(id, 2u), q = R3(id, 3u); vec3 p, renk; float bo, ort = 1.0, dop = 0.0; float k1 = sqrt(1.0 - uRs/uD);
  float bulut = uBulut, bpx = 0.0, dag = 0.0;
  if(uKatman < 0.5){ // disk
    float l = id < ${SAYI.ic}u ? a.x*1.55 : 1.55 + a.x*2.30, r = 0.297*exp(l), rb = 17.0*pow(fract(a.x*37.31 + c.z), 0.40);      // rb: henüz göğe dağılmışken durduğu uzaklık
    float cek = clamp(bulut*1.55 - 0.55*c.z, 0.0, 1.0); cek = cek*cek*(3.0 - 2.0*cek); if(a.z*1.15 > mix(1.25, 0.62, smoothstep(0.0, 0.5, cek)) + 0.07){ yok(); return; } r = exp(mix(log(r), log(rb), cek)); float w = hizW(r), sb = (fract(c.x*91.7 + a.y)*2.0 - 1.0)*pow(cek, 1.4);
    float th = a.y*6.2831853 + uTeta + uSar*sarma(r) + w*uAkis, z = r*(gauss(c.xy)*0.017*max(uKal, 0.0) + sb), rd = r*sqrt(1.0 - sb*sb);
    vec2 yy = vec2(rd*cos(th), rd*sin(th)); vec4 k = textureLod(tDesen, duv(r, th), 1.0); float y = yogunluk(k, r)*disK(r), hr = a.z*1.15;
    if(bulut > 0.0){ // henüz gökteyken: duman gibi kıvrımlı perdeler; desen maddeye bağlı olduğu için bulut döndükçe sarılıp kollara dönüşür
      float s0 = fract(c.x*91.7 + a.y)*2.0 - 1.0, a0 = a.y*6.2831853 - ${SAR0.toFixed(2)}*sarma(rb) + hizW(rb)*(uAkis - uT0); y = mix(y, 0.004 + 0.80*perde(rb*vec3(sqrt(1.0 - s0*s0)*vec2(cos(a0), sin(a0)), s0)), smoothstep(0.0, 0.5, cek)); } if(uDes > 0.0) y = mix(y, izOku(yy, 0.004)*0.95, uDes); float var = smoothstep(hr - 0.05*min(1.0, y*8.0), hr + 0.07*min(1.0, y*8.0), y); if(var < 0.02){ yok(); return; }
    p = vec3(yy, z); float cls = min(pow(max(q.y, 1e-4), -0.33), 8.0); bo = r*0.00075*cls*(1.0 - 0.38*uDes); bpx = (0.24 + 0.36*cls)*uH/1080.0; ort = var;
    float parlak = 0.7 + 3.6*q.x*q.x*q.x, ku = (1.0 - uDes); renk = vec3(isima(r)*uX*parlak*mix(1.0, k.b*2.0, 0.7*uBicim*ku)*(1.0 + 4.0*k.a*uBicim*ku)); renk *= mix(1.0, 0.45*exp(-1.4*k.g*uBicim*ku), step(0.0, -z*uC.z)); renk = mix(renk, vec3((0.11 + 1.5*q.x*q.x*q.x*q.x)*bulutIsik(rb)), cek); dag = cek; dop = r; if(uTahta > 0.0){ vec2 m = yy + TAHTA_K.xy; float ic = step(TAHTA_D.x, m.x)*step(TAHTA_D.y, m.y)*step(m.x, TAHTA_D.z)*step(m.y, TAHTA_D.w); ort *= (1.0 - smoothstep(c.z*0.6, c.z*0.6 + 0.4, uTahta))*mix(1.0 - smoothstep(0.0, 0.30, uTahta), 1.0, ic); }
  } else if(uKatman > 1.5){ // yakın kırıntılar: log yarıçapta kendini tekrar eden sabit alan; kamera ne kadar dalarsa dalsın yanından hep taneler geçer
    const float LP = 1.3863; float lt = log(uD*1.30), n = floor((lt - a.x*LP)/LP), r = exp(a.x*LP + n*LP); vec3 b1 = R3(id + uint(int(n) + 64)*77777u, 9u); float u = b1.x*2.0 - 1.0, f = b1.y*6.2831853 + uTeta*0.35 + 0.006*uAkis, s = sqrt(1.0 - u*u), kr = r/uD; p = vec3(s*cos(f), s*sin(f), u)*r;
    ort = smoothstep(0.325, 0.50, kr)*(1.0 - smoothstep(1.05, 1.30, kr))*uEk.y; if(ort < 0.01){ yok(); return; } bo = r*0.00062*min(pow(max(q.y, 1e-4), -0.36), 7.0); renk = vec3(0.16 + 0.34*q.x); dop = -1.0;
  } else { // havada asılı toz
    float l = a.x*4.3, r = 0.45*exp(l), u = a.y*2.0 - 1.0, f = a.z*6.2831853 + uTeta*0.6 + uSar*0.7*sarma(r) + hizW(r)*0.5*uAkis; float s = sqrt(1.0 - u*u); p = vec3(s*cos(f), s*sin(f), u*(0.55 + 0.45*uBulut))*r; float cls = min(pow(max(q.y, 1e-4), -0.40), 10.0); bo = r*0.00052*cls;
    renk = vec3(isima(r)*uX*(0.5 + 1.4*q.x)*uEk.x*(1.0 - smoothstep(uDis*1.2, uDis*2.4, r))*(1.0 - uDes)); if(r < 0.45){ yok(); return; } dop = -1.0;
  }
  if(uGor > 0.5) ort *= 1.0 - uKap;
  float mu, sa; vec3 h, fi, d = mercek(p, uGor > 0.5, mu, h, fi, sa); float uz = distance(p, uC); if(uKatman > 1.5) ort *= 1.0 - smoothstep(0.22, 0.46, uz/uD); if(uGor > 0.5) uz = uD + length(p); float g = 1.0; if(dop > 0.0){ vec3 hd = normalize(vec3(h.xy, 0.0)); g = dopler(dop, hd, fi, sa, k1); renk *= pow(g, uDop); }
  renk *= tozRengi(length(p), g); vec4 v = viewMatrix*vec4(uC + d*uz, 1.0); if(v.z > -0.004*uD){ yok(); return; } gl_Position = projectionMatrix*v;
  float px = mix(bo*sqrt(mu)*uPxF/uz, bpx*clamp(uD*0.75/uz, 0.35, 6.0), dag), coc = uAcik*abs(1.0/uOdak - 1.0/uz)*uPxF*0.5, R = sqrt(px*px + coc*coc + 0.30); float al = ort*min(1.0, 2.1*px*px/(R*R)); if(!(al*max(renk.r, 0.02) >= 0.0015) || !(renk.r < 1e4) || any(greaterThan(abs(gl_Position.xy), vec2(gl_Position.w*1.08)))){ yok(); return; }
  gl_PointSize = min(2.0*R + 0.6, 220.0); vR = vec4(renk, al); vS = vec4(q.x*6.28, coc/max(R, 1e-3), R, uKatman); if(uKatman > 1.5){ vec2 n0 = gl_Position.xy/gl_Position.w; vec4 b0 = projectionMatrix*viewMatrix*vec4(0.0, 0.0, 0.0, 1.0); vec2 y0 = b0.xy/b0.w - n0; vS.x = atan(-y0.y, y0.x*1.7778); }
}`;
const FS = /* glsl */`precision highp float; in vec4 vR; flat in vec4 vS; out vec4 o;
void main(){ vec2 q = gl_PointCoord*2.0 - 1.0; float d = length(q), a, s = 1.0;
  if(vS.z < 2.2) a = 1.0 - smoothstep(0.25, 1.0, d);
  else { float an = atan(q.y, q.x), R = 0.76 + (1.0 - 0.55*vS.y)*(0.13*sin(an*2.0 + vS.x*7.0) + 0.09*sin(an*3.0 + vS.x*13.0) + 0.05*sin(an*7.0 + vS.x*5.0)), y = mix(0.10, 0.45, vS.y) + 0.8/vS.z; a = 1.0 - smoothstep(R - y, R + y*0.35, d); float k0 = dot(q, vec2(cos(vS.x), sin(vS.x))); s = vS.w > 1.5 ? mix(max(0.25, 0.55 + 1.9*k0*k0*sign(k0)), 1.0, vS.y*0.6) : mix(0.72 + 0.5*k0, 1.0, vS.y); }
  a *= vR.a; if(a < 0.001) discard; o = vec4(vR.rgb*s*a, vS.w > 0.5 && vS.w < 1.5 ? 0.0 : a); }`;

/** seyrek: n tanede bir çizilir, kalanlar aynı ışığı versin diye irileşir */
export function taneKur(U, seyrek = 1) {
  const vs = seyrek === 1 ? VS : VS.replace('uint id = uint(gl_VertexID);', `uint id = uint(gl_VertexID)*${seyrek}u;`).replace('float px = mix(', `float px = ${Math.sqrt(seyrek).toFixed(3)}*mix(`);
  const ortak = { glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
  const yap = (katman, gor, bas, n, sira) => { const g = new THREE.BufferGeometry(); g.setDrawRange(bas, Math.floor(n / seyrek)); const o = new THREE.Points(g, new THREE.ShaderMaterial({ ...ortak, uniforms: { ...U, uKatman: { value: katman }, uGor: { value: gor } }, vertexShader: vs, fragmentShader: FS })); o.frustumCulled = false; o.renderOrder = sira; return o; };
  const ikinci = yap(0, 1, 0, 420000, 2), disk = yap(0, 0, 0, SAYI.ic + SAYI.dis, 3), hava = yap(1, 0, 0, SAYI.hava, 4), kirinti = yap(2, 0, 0, SAYI.kirinti, 14);
  // yıldızlar: sonsuzdaki taneler
  const gy = new THREE.BufferGeometry(); gy.setDrawRange(0, SAYI.yildiz * 2);
  const yildiz = new THREE.Points(gy, new THREE.ShaderMaterial({ ...ortak, uniforms: U, vertexShader: /* glsl */`precision highp float; precision highp int; uniform sampler2D tTers; uniform float uPxF, uYil, uH; out vec4 vR; flat out vec4 vS; ${G.gurultu} ${ortakGLSL}
      void main(){ uint id = uint(gl_VertexID); bool iki = (id & 1u) == 1u; id = id >> 1; vec3 a = vec3(pcg3(uvec3(id, 41u, 5u)))/4294967295.0, c = vec3(pcg3(uvec3(id, 42u, 5u)))/4294967295.0; float u = a.x*2.0 - 1.0, f = a.y*6.2831853, s = sqrt(1.0 - u*u); vec3 h = vec3(s*cos(f), s*sin(f), u), e1 = uC/uD; float cc = dot(h, e1); vec3 e2 = h - cc*e1; float sl = max(length(e2), 1e-6); e2 /= sl;
        float df = atan(sl, cc), af = 3.14159265 - df; vec4 t = textureLod(tTers, (vec2(1.0, df/3.14159265)*255.0 + 0.5)/256.0, 0.0); float an = iki ? t.y : af + t.x, mu = iki ? t.w : t.z; if(iki) e2 = -e2; vec3 d = -cos(an)*e1 + sin(an)*e2; vec4 v = viewMatrix*vec4(uC + d*50.0, 1.0);
        float b = pow(max(c.x, 1e-4), -0.56), px = (0.30 + 0.085*min(b, 24.0))*uH/1080.0; float L = 0.085*b*mu*uYil; gl_Position = projectionMatrix*v; if(v.z > -0.1 || L < 0.01){ gl_Position = vec4(2.0,2.0,2.0,1.0); gl_PointSize = 0.0; return; } float R = max(px, 0.75); gl_PointSize = 2.0*R + 0.6; vR = vec4(tozRengi(1.0 + 2.0*c.y, 1.0)*min(L, 3.5), min(1.0, 2.0*px*px/(R*R))); vS = vec4(c.z*6.28, 0.0, R, 1.0); }`, fragmentShader: FS }));
  yildiz.frustumCulled = false; yildiz.renderOrder = 0;
  return { ikinci, disk, hava, yildiz, kirinti };
}
