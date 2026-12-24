// Tek tam ekran geçişi: kara delik ışınları, toz diski (kalınlığı olan, taneli), arkadaki karanlık, dönüşte tahtadaki tebeşir.
import * as THREE from 'three';
import * as G from '../../cekirdek/glsl.js';
import { desenGLSL, MERKEZ } from '../../cekirdek/desen.js';
import { isinGLSL } from './isin.js';
import { LA, LB, IZ_YARI } from './doku.js';
import { TAHTA } from '../../cekirdek/dunya.js';

/** Tozun göğe dağılmışken henüz sarılmamış açısı (bakis.js ile ortak) */
export const SAR0 = 3.0;
/** Disk ile tanelerin paylaştığı dil: aynı hız, aynı parlaklık, aynı desen */
export const ortakGLSL = /* glsl */`
#ifndef TEB_UZAY
#define TEB_UZAY
uniform vec3 uC; uniform float uD, uRs, uAkis, uTeta, uSar, uBicim, uBulut, uKal, uDis, uUs, uX, uDop, uTahta, uSis, uAp, uDes, uIzT, uKap, uT0; uniform sampler2D tDesen, tIz, tIz2;
const float LA = ${LA.toFixed(6)}, LB = ${LB.toFixed(6)};
float hizW(float r){ return 0.36*pow(r/0.4, -1.5); }                                   // yörünge hızı (rad/sn)
float sarma(float r){ return min(3.2, pow(2.2/r, 0.9)); }
float disK(float r){ return smoothstep(0.283, 0.318, r)*(1.0 - smoothstep(uDis*0.40, uDis, r)); }
float isima(float r){ float q = min(1.0, 0.30/r); q *= q; return mix(pow(r/0.42, -uUs)*exp(-r*0.13)*(1.0 - 0.70*q*q*min(1.0, 0.30/r)), 0.85, uDes); }
// dönüşte yoğunluk tahtadaki izin kendisine döner (q: disk düzleminde metre, ay: ayak izi metre)
float izOku(vec2 q, float ay){ vec2 u = (q + vec2(${MERKEZ[0].toFixed(3)}, ${MERKEZ[1].toFixed(3)}) - vec2(${TAHTA.x0.toFixed(3)}, ${TAHTA.y0.toFixed(3)}))/vec2(${(TAHTA.x1 - TAHTA.x0).toFixed(3)}, ${(TAHTA.y1 - TAHTA.y0).toFixed(3)}), k = smoothstep(vec2(0.0), vec2(0.03, 0.09), u)*smoothstep(vec2(0.0), vec2(0.03, 0.09), 1.0 - u); vec2 w = q/${(2 * IZ_YARI).toFixed(3)} + 0.5;
  float a = textureLod(tIz2, w, max(0.0, log2(ay/${(2 * IZ_YARI / 2048).toFixed(6)}))).r; a *= step(max(abs(q.x), abs(q.y)), ${(IZ_YARI - 0.01).toFixed(3)}); return uIzT > 0.0 ? mix(a, textureLod(tIz, u, max(0.0, log2(ay/uIzT))).b, k.x*k.y) : a; }
vec2 duv(float r, float th){ return vec2((th - uTeta - uSar*sarma(r))*0.15915494, (log(r/0.30) - LA)/(LB - LA)); }
float yogunluk(vec4 k, float r){ float y = mix(0.10, k.r*k.r*3.0, uBicim); return mix(y, 0.34 + 0.72*y, 1.0 - smoothstep(0.34, 0.75, r)); }   // içeride kollar birleşir
// kaynağın Doppler ve kütleçekim çarpanı: h diskteki yön, fi yörünge düzleminde artan açının yönü
float dopler(float r, vec3 h, vec3 fi, float sa, float k1){ float u = min(uRs/r, 0.36), be = sqrt(0.5*u/(1.0 - u)), s = min(1.0, uD*sa*sqrt(max(1.0 - u, 0.0))/(r*k1)); return sqrt(max(1.0 - 1.5*u, 0.02))/(1.0 + be*s*dot(vec3(-h.y, h.x, 0.0), fi)); }
vec3 tozRengi(float r, float g){ vec3 a = mix(vec3(1.0, 0.955, 0.87), vec3(0.955, 0.985, 0.945), smoothstep(0.32, 1.4, r)); return a*mix(vec3(1.02, 0.985, 0.93), vec3(0.985, 1.0, 1.0), smoothstep(0.6, 1.3, g)); }
// Göğe dağılmış tozun kıvrımlı perdeleri. m: maddenin başlangıçtaki yeri; toz döndükçe perdeler sarılır, kollara dönüşür (taneler ve duman aynı perdeyi okur)
float perde(vec3 m){ vec3 k = m*0.20; k += (vec3(dg3(k*0.8 + 5.0), dg3(k*0.8 + 15.0), dg3(k*0.8 + 25.0)) - 0.5)*2.6; float n = dg3(k*1.1)*0.55 + dg3(k*2.3 + 7.0)*0.30 + dg3(k*4.9 + 3.0)*0.15, pe = smoothstep(0.42, 0.735, n), rg = 1.0 - abs(2.0*dg3(k*1.9 + 31.0) - 1.0); rg *= rg; return pe*pe*(0.28 + 1.25*rg*rg); }
float bulutIsik(float r){ return 0.42 + 2.1/(1.0 + r*r*0.055); }                          // merkezin parıltısı çevresindeki dumanı aydınlatır
#endif
`;

/** Işığın mercekte ve tozda dağılması: diskin küçük kopyasının bulanık katları */
export function parKur(U, tPar, tDuman) {
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { t: { value: tPar }, tD: { value: tDuman }, uDu: U.uDu, uPar: U.uPar, uGol: U.uGol }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `out vec2 vUv; void main(){ vUv = position.xy*0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t, tD; uniform float uPar, uDu; uniform vec4 uGol; vec3 k(float l){ vec2 p = exp2(l)/vec2(textureSize(t, 0)); vec3 s = textureLod(t, vUv, l).rgb*2.0; for(int i=0;i<6;i++){ float a = float(i)*1.0472 + l; s += textureLod(t, vUv + vec2(cos(a), sin(a))*p*0.95, l).rgb; } return s/8.0; }
      void main(){ o = vec4((k(2.0)*0.40 + k(3.3)*0.34 + k(4.6)*0.30 + k(5.9)*0.26)*uPar*mix(uGol.w, 1.0, smoothstep(0.80, 1.06, length((vUv - uGol.xy)*vec2(16.0/9.0, 1.0))/max(uGol.z, 1e-4))), 0.0); if(uDu > 0.0){ vec2 e = 0.75/vec2(textureSize(tD, 0)); o.rgb += uDu*0.25*(textureLod(tD, vUv + e, 0.0).rgb + textureLod(tD, vUv - e, 0.0).rgb + textureLod(tD, vUv + vec2(e.x, -e.y), 0.0).rgb + textureLod(tD, vUv - vec2(e.x, -e.y), 0.0).rgb); } }` });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5; return o;
}

/** Göğe dağılmış tozun dumanı: tanelerle aynı perdeler, küçük hedefte kısa bir yürüyüş (yalnız galaksi doğarken çizilir) */
export function dumanKur(U) {
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, depthTest: false, depthWrite: false, vertexShader: `out vec2 vN; void main(){ vN = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */`precision highp float; precision highp int; in vec2 vN; out vec4 o; uniform mat4 uPi; uniform mat3 uKd; ${G.gurultu} ${ortakGLSL}
void main(){ vec4 hh = uPi*vec4(vN, 1.0, 1.0); vec3 d = normalize(uKd*(hh.xyz/hh.w)), C = vec3(0.0); float b = dot(uC, d), q = b*b - dot(uC, uC) + 306.0, Tr = 1.0; o = vec4(0.0, 0.0, 0.0, 1.0); if(q <= 0.0) return; q = sqrt(q); float t0 = max(0.6, -b - q), t1 = -b + q, dt = (t1 - t0)/22.0;
  for(int i=0;i<22;i++){ vec3 p = uC + d*(t0 + (float(i) + 0.5)*dt); float r = length(p), a = uTeta + (uSar + ${SAR0.toFixed(2)})*sarma(r) + hizW(r)*uT0, ca = cos(a), sa = sin(a); vec3 m = vec3(ca*p.x + sa*p.y, ca*p.y - sa*p.x, p.z); float y = perde(m)*smoothstep(17.5, 8.0, r)*smoothstep(0.4, 1.6, r);
    vec3 l = m*(1.0 - 1.1/max(r, 1.2)); float g = clamp(0.62 + 1.5*(y - perde(l)), 0.22, 1.6); C += Tr*y*dt*bulutIsik(r)*g*mix(vec3(1.0, 0.965, 0.89), vec3(0.93, 1.0, 0.965), smoothstep(1.0, 8.0, r)); Tr *= exp(-y*dt*0.10); }
  o = vec4(C, 1.0); }` });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o;
}

export function diskKur(U) {
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `out vec2 vN; void main(){ vN = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */`precision highp float; precision highp int; in vec2 vN; out vec4 o; uniform mat4 uPi; uniform mat3 uKd; uniform sampler2D tSat; uniform sampler2D tTahta; uniform vec3 uLos; uniform float uTv, uGec, uAcik, uOdak, uIsikT, uTel, uYog, uCiz, uTane;
${G.gurultu} ${G.tebesir} ${desenGLSL} ${isinGLSL} ${ortakGLSL}
#define N0 4
#define N1 2
// Çizik satırları: her yarıçap halkası kendi Kepler hızıyla döner. Komşu halkalar birbirinden bağımsız olduğu için zamanla sarılıp bulanmaz.
// oct: satır kalınlığı 0.004*2^oct (log yarıçap); ekranda hep iki üç piksellik çizik kalsın diye ayak izine göre seçilir. Dönen 0..1 düzgün dağılımlı.
// x: uzun çizik, y: yuvarlak tane
vec2 satirOku(float k, float th, float dl, int n, float to, float yat, float mk){ float r = 0.30*exp((k + 0.5)*dl); int i = min(n, 5), im = max(i, 0); float kt = i < 0 ? exp2(float(-i)) : 1.0; vec4 h = vec4(rast2(ivec2(int(k) + 65536, int(to*7.0) + n*131 + 999)), rast2(ivec2(int(k) + 90001, int(to*7.0) + n*131 + 999))); float a = (th - uTeta - hizW(r)*uAkis)*0.15915494;
  vec3 v = textureLod(tSat, vec2(a*(i == 1 || i == 3 ? 2.0 : kt) + h.x, (floor(h.y*1024.0) + 0.5)/1024.0), 0.0).rgb, w = textureLod(tSat, vec2(a*(i <= 0 || i == 2 ? 3.0*kt : i == 1 || i == 3 ? 2.0 : 1.0)*exp2(clamp(floor(mk + fract(h.w*913.7)), 0.0, 3.0)) + h.z, (floor(h.w*1024.0) + 0.5)/1024.0), 0.0).rgb; return vec2(mix(i <= 0 ? v.r : i < 3 ? v.g : v.b, v.b, yat), i < 2 ? w.r : w.g); }
vec2 satir(float l, float th, int n, float to, float fl, float yat, float mk){ float dl = 0.004*exp2(float(n)), y = l/dl - 0.5, k = floor(y), w = clamp(0.8*fl/dl, 0.15, 0.5), f = smoothstep(0.5 - w, 0.5 + w, y - k); return mix(satirOku(k, th, dl, n, to, yat, mk), satirOku(k + 1.0, th, dl, n, to, yat, mk), f); }
// tn: yuvarlak tane payı, mk: eğik bakışta tanenin yuvarlak kalması için satır boyunca sıklaştırma (log2)
float cizik(float l, float th, float fl, float to, float yat, float tn, float mk){ float o = clamp(log2(max(fl, 1e-5)*uTel/0.004), -2.0, 5.0), a = floor(o), f = smoothstep(0.2, 0.8, o - a); vec2 u = satir(l, th, int(a), to, fl, yat, mk); if(f > 0.01) u = mix(u, satir(l, th, int(a) + 1, to, fl, yat, mk), f); float k = 0.16*tn; return smoothstep(k, 1.0 - k, mix(u.x, u.y, tn)); }
vec3 arka(vec3 d){ float a = fbm3(d*2.3 + 3.1, 5)*0.5 + 0.5, c = fbm3(d*vec3(3.0,3.0,9.0) + 11.0, 4)*0.5 + 0.5; float t = smoothstep(0.40, 0.95, a*0.7 + c*0.45); return vec3(0.0205,0.0255,0.0232)*(0.06 + (0.34 + 0.35*uBulut)*t); }
void main(){
  vec4 hh = uPi*vec4(vN, 1.0, 1.0); vec3 d = normalize(uKd*(hh.xyz/hh.w)), e1 = uC/uD; float ca = -dot(d, e1); vec3 e2 = d + ca*e1; float sa = max(length(e2), 1e-6); e2 /= sa; float al = atan(sa, ca);
  float uc = uRs/uD, k1 = sqrt(1.0 - uc), e = uc*k1/sa, fc = jFi(al, sa, ca, e), X = jKolon(e*e), son = jOku(X, 0.0).y, f0 = atan(-e1.z, e2.z); if(f0 < 0.0) f0 += J_PI;
  // ışının diski ilk iki kesişi (0: üstten görülen yüz ve arkanın kemeri, 1: alttan kıvrılan yüz)
  float R[2]; float Rp[2]; bool ok[2]; vec3 H[2]; vec3 P[2]; vec2 gx[2]; vec2 gy[2];
  for(int k=0;k<2;k++){ float df = f0 + float(k)*J_PI, fi = fc + df; float F = sin(fi) + jOku(X, fi).x, F2 = sin(fi + 0.02) + jOku(X, fi + 0.02).x; ok[k] = fi < son && F > 1e-4; F = max(F, 1e-4); float r = uD*sa/(k1*F); ok[k] = ok[k] && r > uRs*1.02; R[k] = r; Rp[k] = -r*(F2 - F)/(0.02*F);
    H[k] = cos(df)*e1 + sin(df)*e2; P[k] = -sin(df)*e1 + cos(df)*e2; float lr = log(max(r, 1e-3)/0.30); vec2 h = H[k].xy, hx = dFdx(h), hy = dFdy(h);
    gx[k] = vec2((h.x*hx.y - h.y*hx.x)*0.15915494, dFdx(lr)/(LB - LA)); gy[k] = vec2((h.x*hy.y - h.y*hy.x)*0.15915494, dFdy(lr)/(LB - LA)); }
  vec3 C = vec3(0.0); float Tr = 1.0; float bm = uD*sa/k1, bul = uSis*uX*0.034/pow(1.0 + bm*bm/0.42, 1.15); vec3 bulR = vec3(1.0, 0.955, 0.87)*bul;
  C += bulR*mix(0.008, 1.3, pow(uBulut, 3.4)); float gk = 1.0; if(ok[0]) Tr *= 1.0 - uKap*(1.0 - smoothstep(0.268, 0.290, R[0]));
  for(int k=0;k<2;k++){ if(!ok[k]) continue; float r = R[k]; vec3 h = H[k], fh = P[k]; if(r > max(uDis*1.15, step(0.001, uDes)*1.35) || r < 0.25) continue;
    vec3 yol = Rp[k]*h + r*fh; float dz = abs(yol.z) < 1e-5 ? 1e-5 : yol.z, L = min(length(yol)/abs(dz), 9.0), sg = sign(dz); vec2 S = yol.xy/dz; float Su = length(S); S *= min(1.0, 9.0/max(Su, 1e-4));
    float g = dopler(r, h, fh, sa, k1), gp = pow(g, uDop); gk = gp; float sig = uKal*r*0.0075, fl = max(length(vec2(gx[k].y, gy[k].y))*(LB - LA), 2e-4); int n = k == 0 ? N0 : N1; float fn = float(n), Le = pow(L, 0.30), mk = log2(clamp(fl/max(length(vec2(gx[k].x, gy[k].x))*6.2831853, 1e-6), 1.0, 8.0));
    vec2 ax = clamp(gx[k], vec2(-0.25), vec2(0.25)), ay = clamp(gy[k], vec2(-0.25), vec2(0.25));
    for(int i=0;i<N0;i++){ if(i >= n) break; float zi = (float(i) + 0.5)/fn*2.0 - 1.0; vec2 q = r*h.xy + S*(sg*zi*1.6*sig); float rr = length(q), zarf = disK(rr), iz = uDes > 0.0 ? izOku(q, fl*r*0.7) : 0.0; if(max(zarf, iz) < 0.002) continue;
      float th = atan(q.y, q.x), l = log(rr/0.30), to = float(i + k*5); vec4 K = textureGrad(tDesen, duv(rr, th), ax, ay); float yog = mix(yogunluk(K, rr)*zarf, iz*(0.62 + 0.46*iz), uDes);
      float yat = smoothstep(2.0, 4.5, L), uz = satir(l, th, 4, to + 20.0, fl, 0.0, 0.0).x, uz2 = satir(l, th, 5, to + 40.0, fl, 0.0, 0.0).x, ic = (1.0 - smoothstep(0.36, 0.62, rr))*(1.0 - uDes);
      float b = clamp(yog*mix(1.0, 0.25 + 1.3*uz, 0.85*uCiz)*uYog*(1.0 + 1.1*ic), 0.0, 1.15), ince = cizik(l, th, fl, to, yat, mix(max(uTane, 0.90), uTane, smoothstep(0.10, 0.50, b))*(1.0 - 0.8*yat), mk), blr = uAcik*abs(1.0/uOdak - 1.0/distance(vec3(q, 0.0), uC))*0.5/uAp, cz = uCiz*mix(1.0, 0.55, yat)*(1.0 - smoothstep(1.0, 4.0, blr)), gn = mix(0.14, 0.30, yat), a = mix(b, smoothstep(ince - gn, ince + gn, b)*smoothstep(0.0, 0.10, b), cz), t = 1.0 - min(a*Le*0.80, 0.985), td = exp(-1.7*K.g*uBicim*(1.0 - uDes)*L*0.5/fn*smoothstep(0.45, 1.0, rr)*smoothstep(0.0, 0.35, zarf));
      vec3 E = tozRengi(rr, g)*isima(rr)*uX*gp*mix(1.0, K.b*2.0, 0.80*uBicim*(1.0 - uDes))*(1.0 + 3.0*K.a*uBicim*(1.0 - uDes))*mix(1.0, 0.30 + 1.0*uz2 + 0.5*ince, cz); C += Tr*E*(1.0 - t)*uBicim*td; Tr *= mix(1.0, t*td, uBicim); }
  }
  // foton halkası: üçüncü ve sonraki kesişler bir pikselden ince, toplamı çizgi olarak
  { float bc = 2.598076*uRs, w0 = 0.0030*bc, w = max(w0, uAp*uD*0.62), x = (bm - bc*1.0022)/w; float on = f0 < 1.5 && ok[0] ? smoothstep(0.283, 0.305, R[0]) : 0.0; C += smoothstep(0.35, 0.95, Tr)*(1.0 - on)*(1.0 - uKap)*tozRengi(0.4, 1.0)*uX*0.55*gk*(w0/w)*exp(-x*x)*smoothstep(0.0, 0.02, uRs); }
  float kac = clamp((jColK(e))/1.0, 0.0, 1.0);
  vec3 ds = cos(son - fc)*e1 + sin(son - fc)*e2; C += Tr*kac*(bulR*0.35 + arka(ds)*uIsikT); float A = 1.0 - Tr*kac;
  if(uTahta > 0.0){ vec3 c; if(uTv > 0.5) { c = min(max(textureLod(tTahta, vN*0.5 + 0.5, 0.0).rgb, vec3(0.0)), vec3(50.0)); c = dot(c, vec3(0.3, 0.6, 0.1))*vec3(1.0, 1.0, 0.94); float lu = c.g; c *= mix(uLos.x*lu/(lu + uLos.z), uLos.y, uGec); } else { vec2 q = uC.xy - d.xy*(uC.z/d.z), m = q + vec2(${MERKEZ[0].toFixed(3)}, ${MERKEZ[1].toFixed(3)}); float a = tebesirOrt(m, galaksiDesen(q)*0.85); c = mix(vec3(0.0085,0.0200,0.0178)*(0.8 + 0.4*tahtaPuruz(m)), vec3(0.86,0.85,0.80), a)*0.34; }
    C = mix(C, c, uTahta); A = mix(A, 1.0, uTahta); }
  if(!(C.r + C.g + C.b < 1e4)) C = vec3(0.0); o = vec4(max(C, vec3(0.0)), A >= 0.0 && A <= 1.0 ? A : 1.0);
}`.replace('jColK(e)', '(0.38490018 - e)/max(fwidth(e), 1e-6) + 0.5') });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 1; return o;
}
