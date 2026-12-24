// Tahta: filmin ana sahnesi. Yıllanmış, yeşile çalan siyah boya; üstünde gerçek tebeşir.
//   mikro.js    0,1 mm'lik boya pürüzü (döşenir)            yuzey.js   yılların hayaleti: eski dersler, silgi izleri, çizikler, galaksi izi
//   vurus.js    tebeşir vuruşu -> birikim dokusu             silme.js   silgi: tozu alır, sürükler, ince film bırakır
//   cerceve.js  ahşap çerçeve ve oluk                        dokul.js   yazının toza dönüşüp dökülmesi
// Birikim dokusu (rt) yalnız yeni parçayla büyür; T geri giderse ya da bölüm değişirse baştan kurulur. İki yol aynı görüntüyü verir.
import * as THREE from 'three';
import { TAHTA, YOL, yolda } from '../cekirdek/dunya.js';
import { YAZILAR, cizgiS } from '../cekirdek/yazilar.js';
import { dilde, ayna, AR } from '../cekirdek/dil.js';
import { HIBR, NAR, NAR_AC } from '../cekirdek/tema.js';
import { BESMELE } from '../cekirdek/arapca.js';
import { SIL_T, silgi } from '../cekirdek/kalem.js';
import { MERKEZ } from '../cekirdek/desen.js';
import { Z, yum, kis, karanlik } from '../cekirdek/plan.js';
import { Gecis } from '../cekirdek/motor.js';
import * as G from '../cekirdek/glsl.js';
import { mikroYap, MIKRO_M } from './tahta/mikro.js';
import { Vuruslar } from './tahta/vurus.js';
import { yuzeyYap, TOZ_EN } from './tahta/yuzey.js';
import { Silme } from './tahta/silme.js';
import { cerceveKur } from './tahta/cerceve.js';
import { dokulKur, dokumGLSL, DOKUM } from './tahta/dokul.js';

const W = TAHTA.x1 - TAHTA.x0, H = TAHTA.y1 - TAHTA.y0, PEN = [TAHTA.x0, TAHTA.y0, TAHTA.x1, TAHTA.y1], F = (x, n = 4) => x.toFixed(n);
const SON = AR ? 3 : 2, FAZ = T => T < DOKUM[1] ? 0 : AR ? (T < Z('az', 0.6) ? 1 : T < Z('donus', 0) ? 2 : 3) : T < Z('donus', 0) ? 1 : 2;   // Arapça: arpa yazıları az adımında silinir
const BESK = [-0.80, 2.085, 0.80, 2.255];

const VS = /* glsl */`out vec3 wp; void main(){ wp = position; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.0); }`;
const FS = b => /* glsl */`precision highp float; precision highp int; precision highp sampler2D; in vec3 wp; out vec4 o;
uniform sampler2D rt, yak, yuz, mik, bes; uniform float uSolma, uTemiz, uSwirl; uniform vec4 yakP, uKalem; uniform vec3 kAy; uniform float yakVar, uT, uKar, uSoru, uFilm, gal, uDok; uniform vec3 uKam;
${b.isikGLSL} ${G.gurultu} ${G.isik} ${dokumGLSL}
const vec2 ORG = vec2(${F(PEN[0])}, ${F(PEN[1])}), BOY = vec2(${F(W)}, ${F(H)}); 
vec2 QX, QY; float px, K, kab;
vec2 izOku(vec2 m){ vec2 v = textureGrad(rt, (m - ORG)/BOY, QX, QY).rg; if(yakVar > 0.5){ vec2 k = (m - yakP.xy)*yakP.zw; if(k.x > 0.0 && k.y > 0.0 && k.x < 1.0 && k.y < 1.0){ vec2 y = textureLod(yak, k, 0.0).rg; v = vec2(y.r, max(v.g, y.g)); } } return v; }
vec4 mikOku(vec2 m){ return textureGrad(mik, m/${F(MIKRO_M)}, QX*BOY/${F(MIKRO_M)}, QY*BOY/${F(MIKRO_M)}); }
float ortme(float B, float h){ float g = mix(uFilm > 0.5 ? 0.105 : 0.17, 0.5, K);                               // canlıda tek örnek: tane kenarı biraz yumuşak
  return smoothstep(-g, g, B - (1.0 - h))*smoothstep(0.0, 0.10, B); }
// kabartı (metre): boyanın pürüzü + tepeciklere tutunmuş tebeşir
float kabarti(vec2 m){ vec4 k = mikOku(m); vec2 z = izOku(m); float t = ortme(z.r, k.r); return 0.000027*k.r + t*(0.000024 + 0.000150*k.b*(0.30 + 0.70*z.r)); }

// çerçevenin tahtadan taşan kenarı 2 cm'lik bir açıklık bırakır; gölgesi analitik (haritadan keskin)
float cerceveGolge(vec2 m, float f){ vec2 e = m + gYon.xy/gYon.z*${F(TAHTA.cerceveZ - TAHTA.z)}, c = min(e - ORG, ORG + BOY - e); return smoothstep(-f, f, c.x)*smoothstep(-f, f, c.y); }
vec4 yumOku(sampler2D t, vec2 u, float l){ vec2 b = vec2(textureSize(t, int(l))), p = u*b - 0.5, f = fract(p), q = floor(p); vec2 w0 = (1.0-f)*(1.0-f)*(1.0-f)/6.0, w1 = (4.0 - 6.0*f*f + 3.0*f*f*f)/6.0, w3 = f*f*f/6.0, w2 = 1.0 - w0 - w1 - w3, g0 = w0 + w1, g1 = w2 + w3, h0 = (q - 0.5 + w1/g0)/b, h1 = (q + 1.5 + w3/g1)/b; return g0.y*(g0.x*textureLod(t, h0, l) + g1.x*textureLod(t, vec2(h1.x,h0.y), l)) + g1.y*(g0.x*textureLod(t, vec2(h0.x,h1.y), l) + g1.x*textureLod(t, h1, l)); }
float eleman(){ return fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }

void main(){
  vec2 m = wp.xy, q = (m - ORG)/BOY; QX = dFdx(q); QY = dFdy(q); px = max(length(QX*BOY), length(QY*BOY)); vec3 v = normalize(uKam - wp);
  K = clamp((log2(px) + 12.9)/3.3, 0.0, 1.0); K = K*K*(3.0 - 2.0*K);                                       // 0: taneler seçilir (0,13 mm/piksel), 1: ortalamaları görünür (1,3 mm/piksel)
  kab = 1.0 - smoothstep(0.00016, 0.00062, px);
  vec4 yz = texture(yuz, q), mk = mikOku(m); vec2 iz = izOku(m); float eski = yz.r*yz.r*${F(TOZ_EN, 3)}, as = yz.g*2.0 - 1.0;
  vec2 gm = m - vec2(${F(MERKEZ[0], 3)}, ${F(MERKEZ[1], 3)}); if(gal > 0.5) eski *= mix(0.10, 1.0, smoothstep(0.262, 0.318, length(gm)));     // göbek tertemiz
  eski *= 0.42 + 14.0*eski;                                                                                    // ince film geri çekilir, izler kalır: güneşte boya koyu durur
  // yazı toza dönüşürken
  if(uDok > 0.5){ float td = dokumAni(m) + 0.22*(mix(mk.a*mk.a, 0.5, K) - 0.5), gon = smoothstep(td - mix(0.015, 0.11, K), td + mix(0.03, 0.12, K), uT); float perde = 0.0, kol = dg2(vec2(m.x*330.0, 1.0))*0.6 + dg2(vec2(m.x*90.0, 5.0))*0.4, ser = fract(eleman() + uT*613.7), hz = 1.6 + 5.0*kol; for(int i=0;i<16;i++){ float ge = (float(i) + ser)/16.0*0.62, de = 0.5*hz*ge*ge + 0.05*ge; vec2 m2 = m + vec2((dg2(vec2(m.x*120.0, m.y*3.0 + ge)) - 0.5)*0.03*ge, de); if(m2.y > ${F(PEN[3])}) break; float a = uT - ge - dokumAni(m2); perde += textureLod(rt, (m2 - ORG)/BOY, 1.0).r*smoothstep(0.0, 0.02, a)*exp(-max(a, 0.0)/0.05)*(1.0 - 0.9*ge); }   // ge sn önce kopan tane şimdi buradan geçiyor
    iz = vec2(iz.r*(1.0 - gon), mix(iz.g, iz.g*0.10 + iz.r*0.016*(0.15 + 2.2*smoothstep(0.35, 0.78, dg2(m*vec2(4.1,5.3)+3.0)*0.55 + dg2(m*vec2(13.0,17.0))*0.45)), gon) + perde*0.16*(0.15 + 1.7*smoothstep(0.3, 0.8, dg2(m*vec2(760.0, 90.0))))); }
  ${AR ? `if(uTemiz > 1.5) iz.r = 0.0; else if(uTemiz > 0.0 && m.x > -2.08 && m.x < -0.12 && m.y > 0.96 && m.y < 2.08) iz.r *= 1.0 - uTemiz; iz.r *= 1.0 - uSolma*(1.0 - step(abs(m.y - 1.50), 0.007)); { vec2 k = (m - vec2(${F(BESK[0])}, ${F(BESK[1])}))/vec2(${F(BESK[2] - BESK[0])}, ${F(BESK[3] - BESK[1])}); if(k.x > 0.0 && k.x < 1.0 && k.y > 0.0 && k.y < 1.0) iz.r = max(iz.r, texture(bes, k).r); }` : ''}
  // panel ek yeri: 1,4 metrede bir ince yarık
  float ek = min(abs(m.x + 0.70), abs(m.x - 0.70)), yarik = ${AR ? '0.0*' : ''}smoothstep(0.0010 + px*0.5, 0.0004, ek), dudak = exp(-pow((ek - 0.0018)/0.0009, 2.0)); ${AR ? '' : 'iz.r *= 1.0 - 0.9*smoothstep(0.0012, 0.0005, ek);'}
  float cB = ortme(iz.r, mk.r);
  // ince toz: çukurlarda ve saçılmış taneler halinde
  //   ince film (çukurlarda biraz koyulaşır) + az sayıda tane; ikisinin ortalaması D
  float D = clamp(eski + iz.g + 0.05*yarik + 0.02*dudak, 0.0, 1.0), sf = mix(0.16, 0.62, smoothstep(0.06, 0.45, D)), sA = sf*D, tane_ = mix(smoothstep(-0.045, 0.045, sqrt(sA) - mk.g), sA, K);
  float film = (D - sA)/(1.0 - sA)*mix(0.45 + 1.10*smoothstep(0.15, 0.95, 1.0 - mk.a*mk.a), 1.0, K), cD = clamp(tane_ + (1.0 - tane_)*film, 0.0, 1.0);
  // renkler
  vec3 boya = vec3(0.0094, 0.0172, 0.0152)*(0.74 + 0.52*yz.a)*(0.86 + 0.28*mk.r); boya += max(as, 0.0)*vec3(0.040, 0.047, 0.043)*0.8; boya *= 1.0 - 0.45*max(-as, 0.0); boya *= 1.0 - 0.72*yarik;
  vec3 tebR = vec3(0.86, 0.85, 0.80)*(0.93 + 0.12*mk.b), tozR = vec3(0.80, 0.80, 0.755);
  vec3 c = mix(mix(boya, tozR, cD), tebR, cB); float ort = 1.0 - (1.0 - cD)*(1.0 - cB);
  // normal ve taneciklerin birbirine düşürdüğü gölge (yalnız yakında)
  vec3 n = vec3(0.0, 0.0, 1.0); float kg = 1.0, cukur = 1.0;
  if(kab > 0.01){ float e = max(px*0.8, 0.00009), h0 = kabarti(m), hx = kabarti(m + vec2(e,0)), hy = kabarti(m + vec2(0,e)); n = normalize(vec3(-(hx - h0)/e*kab, -(hy - h0)/e*kab, 1.0));
    vec2 l2 = normalize(gYon.xy); float eg = gYon.z/length(gYon.xy), oc = 0.0; for(int i=0;i<4;i++){ float d = i==0 ? 0.00008 : i==1 ? 0.00018 : i==2 ? 0.00032 : 0.00052; float hk = kabarti(m + l2*d); oc = max(oc, (hk - h0 - d*eg)/(0.000012 + d*0.10)); } kg = 1.0 - clamp(oc, 0.0, 1.0)*kab*0.85; cukur = mix(1.0, clamp(0.66 + h0*2700.0, 0.52, 1.10), kab); }
  // ışık
  vec3 P = wp, nD = vec3(0.0, 0.0, 1.0); float gs = cerceveGolge(m, uFilm > 0.5 ? 0.0004 : 0.0012); if(gs > 0.0 && (gGun > 0.001 || uKar > 0.001)) gs *= gunesGorurN(P, nD, eleman()); vec2 ke = min(m - ORG, ORG + BOY - m); float koseAO = 1.0 - 0.38*exp(-min(ke.x, ke.y)/0.014);
  float nl = dot(n, gYon), nd = mix(max(nl, 0.0), max((nl + 0.10)/1.10, 0.0), ort); vec3 gi = gRenk*gGun*gs;
  vec3 oi = ortam(P, n)*koseAO; oi += cB*gOrtam*vec3(0.95,1.0,1.0)*0.80*max(0.0, 0.33 - dot(oi, vec3(0.3,0.6,0.1))); float kgs = mix(kg, 0.16 + 0.84*kg, cB); nd = mix(nd, 0.56*pow(max(nd, 0.0)/0.60, 1.75), kab*cB);   // tebeşirin iri taneleri ışıkta birbirinden ayrılır
  vec3 L = c*(oi*cukur*(1.0 + 0.45*cB) + gi*nd*kgs*0.3183);
  // boyanın hafif parıltısı
  { float mat_ = (1.0 - ort)*(1.0 - 0.6*yarik), pu = mix(0.58, 0.48, yz.a) - 0.10*max(-as, 0.0); vec3 n2 = normalize(n + vec3(0.010*(dg2(m*vec2(3.1,2.3)) - 0.5), 0.012*(dg2(m*vec2(2.7,3.3) + 5.0) - 0.5), 0.0));
    L += pbr(n2, v, gYon, vec3(0.0), 0.0, pu, gi*kg)*mat_*0.17; vec3 r = reflect(-v, normalize(vec3(n2.xy*0.5 + 0.0, 1.0))); float f = 0.030 + 0.97*pow(1.0 - max(dot(n2, v), 0.0), 5.0); vec3 oy = ortam(P, r); L += mat_*koseAO*(f*0.55*pencereYansi(P, r, pu + 0.12) + (f + 0.012)*mix(oy, vec3(dot(oy, vec3(0.3,0.6,0.1)))*vec3(0.92,1.02,0.96), 0.55)/(1.0 + 3.2*dot(oy, vec3(0.3,0.6,0.1)))); }
  // karanlıkta yalnız yazı görünür: odadaki yazılarla aynı ışık (odayazi.js, yaziIsik); pencerenin izi yazıda kalır
  if(uKar > 0.0){ vec3 d = vec3(0.0,1.8,3.7) - P; float dd = dot(d,d); d *= inversesqrt(dd); float y = (0.30 + 0.70*max(d.z, 0.0))/(1.0 + 0.085*dd); vec3 d2 = vec3(0.6,2.7,7.2) - P; float d3 = dot(d2,d2); y += 0.55*(0.25 + 0.75*max(d2.z*inversesqrt(d3), 0.0))/(1.0 + 0.30*d3); vec3 kl = uKalem.xyz - P; float kk = dot(kl,kl); kl *= inversesqrt(kk);
    vec3 E = uKar*(vec3(0.86,1.0,0.95)*y*kAy.x + vec3(0.95,1.0,0.97)*gs*max(gYon.z, 0.0)*kAy.y + vec3(1.0,0.97,0.90)*uKalem.w*kAy.z*(0.3 + 0.7*max(kl.z, 0.0))/(0.35 + kk*1.1));
    if(uSoru > 0.0){ vec3 s = P - uKam; float t = (4.2 - uKam.z)/s.z, ka = 1.0; if(t > 0.0 && t < 1.0){ vec2 e = ((uKam + s*t).xy - vec2(${ayna(0.02).toFixed(2)},1.64))/vec2(${dilde('1.72', '1.84', '1.72')},0.50); ka = mix(0.035, 1.0, smoothstep(0.5, 3.4, dot(e,e))); } E *= mix(1.0, ka*0.62, uSoru); }
    L += c*E*(cB*1.35 + 0.30*cD); }
  ${AR ? /* glsl */`{ // سبورة بيضاء وحبر أحمر يضيء ما حوله
    float hb = smoothstep(0.09, 0.30, iz.r), gg = uDok > 0.5 ? 0.0 : 1.0, hl = (0.55*mix(yumOku(rt, q, ${b.kalite < 0.75 ? '3.0' : '4.0'}).r, yumOku(rt, q, ${b.kalite < 0.75 ? '4.0' : '5.0'}).r, 0.6) + 0.75*mix(yumOku(rt, q, ${b.kalite < 0.75 ? '4.0' : '5.0'}).r, yumOku(rt, q, ${b.kalite < 0.75 ? '5.0' : '6.0'}).r, 0.8) + 0.80*mix(yumOku(rt, q, ${b.kalite < 0.75 ? '5.0' : '6.0'}).r, yumOku(rt, q, ${b.kalite < 0.75 ? '6.0' : '7.0'}).r, 0.9))*gg*(1.0 - uSolma)*(1.0 - 0.75*gal), ds = clamp(eski*0.35 + iz.g, 0.0, 1.0)*mix(0.10, 0.0, uKar);
    float gz = gal > 0.5 ? clamp(iz.g*1.35, 0.0, 0.80)*uSwirl : 0.0; if(gal > 0.5) ds *= uSwirl; vec3 w = vec3(0.690, 0.690, 0.668)*(0.985 + 0.03*yz.a); w = mix(w, vec3(0.62,0.34,0.33), ds); w = mix(w, ${HIBR}, gz); vec3 hr = ${HIBR}; vec3 k = mix(w, hr, hb);
    float isg = max(gYon.z, 0.0); vec3 Lw = k*(oi/(1.0 + 0.0) + gRenk*gGun*gs*isg*0.3183*0.86); Lw += (1.0 - hb)*koseAO*0.010*ortam(P, reflect(-v, vec3(0.0,0.0,1.0)));
    float ay = dot(oi + gRenk*gGun*gs*isg*0.3183, vec3(0.3,0.6,0.1)); Lw *= mix(vec3(1.0), vec3(1.0,0.60,0.56), clamp(hl*0.55, 0.0, 0.60)*(1.0 - hb)); Lw += ${NAR}*(hb*(0.10 + 0.10*ay) + (1.0 - hb)*hl*0.035);
    if(uKar > 0.0){ vec3 e = P - uKam; float ta = (4.2 - uKam.z)/e.z, ka = 1.0; if(uSoru > 0.0 && ta > 0.0 && ta < 1.0){ vec2 z = ((uKam + e*ta).xy - vec2(0.0,1.64))/vec2(1.72,0.50); ka = mix(1.0, mix(0.03, 0.55, smoothstep(0.5, 3.4, dot(z,z))), uSoru); } Lw += uKar*ka*(mix(${NAR}, ${NAR_AC}, 0.35)*hb*0.95 + ${NAR}*hl*(1.0 - hb)*0.16 + vec3(0.030,0.022,0.024)*w); }
    Lw *= 1.0 - 0.985*uSoru*step(0.001, uKar);
    o = vec4(min(Lw, vec3(60.0)), 1.0); }` : 'o = vec4(L, 1.0);'} }`;

export async function kur(b) {
  const r = b.r, kok = new THREE.Group(); b.sahne.add(kok); const bos = new THREE.Camera(), px = Math.min(b.kalite < 0.75 ? 4096 : 8192, r.capabilities.maxTextureSize), py = Math.round(px * H / W), tek = W / px, gl = r.getContext();
  const mikro = mikroYap(r), yuzey = yuzeyYap(b, px, py);
  const rt = new THREE.WebGLRenderTarget(px, py, { format: THREE.RGFormat, type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8 }); r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(true, false, false); rt.texture.generateMipmaps = false;
  const yx = 3072, yy = 1824, yak = new THREE.WebGLRenderTarget(yx, yy, { format: THREE.RGFormat, type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });

  // ---- vuruşlar: 0 baştaki yazılar, 1 ölçekli çizgi ve yazıları, 2 son söz
  const rs = b.yazi.rastgele(77), V = Array.from({ length: SON + 1 }, () => new Vuruslar()), tahtaY = YAZILAR.filter(y => y.yer === 'tahta');
  for (const y of tahtaY) { const f = FAZ(y.T); for (const v of y.dizi.vurus) V[f].vurus(v, { kal: y.kalin, T0: y.T, tohum: rs() * 60 }); }
  const besRT = AR ? new THREE.WebGLRenderTarget(2400, Math.round(2400 * (BESK[3] - BESK[1]) / (BESK[2] - BESK[0])), { format: THREE.RGFormat, type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8 }) : null;
  if (AR) { const B = new Vuruslar(), d = b.yazi.diz(BESMELE.metin, { ...BESMELE, sure: 1, tohum: 9, titreme: 0.6 }); for (const v of d.vurus) B.vurus(v, { kal: BESMELE.kalin, T0: 0, tohum: rs() * 60 }); r.setRenderTarget(besRT); r.setClearColor(0, 0); r.clear(true, false, false); B.ciz(r, besRT, bos, BESK, (BESK[2] - BESK[0]) / 2400, -1e9, 1e9); r.setRenderTarget(null); }
  { // ölçekli çizgi: her parça, çizginin oraya vardığı ve oradan kalktığı T ile. Duraklarda (1,08 cm; 79,75 cm) uç küttür: görünen boy = ölçülen boy
    const S = YOL.S, ara = (s, es) => { let a = Z('arpa', 5), c = Z('dere', 0); for (let i = 0; i < 48; i++) { const m = (a + c) / 2; (es ? cizgiS(m) <= s : cizgiS(m) < s) ? a = m : c = m; } return (a + c) / 2; };
    const son = S[YOL.P.findIndex(p => p.x <= TAHTA.x0 + 1e-6 && p.y < 1.3)], dur = [cizgiS(Z('arpa', 9)), cizgiS(Z('az', 4.4))], o = {}, V3 = new THREE.Vector3(); let s0 = 0, p0 = yolda(0, o).p.clone();
    while (s0 < son - 1e-6) { const d = dur.find(x => x > s0 + 1e-6) ?? son, kalan = d - s0; let s1 = kalan < 0.0105 ? (kalan > 0.0085 ? s0 + kalan / 2 : d) : Math.min(d, s0 + (s0 < 0.012 ? 0.0054 : 0.008)); if (son - s1 < 0.002) s1 = son; const p1 = yolda(s1, o).p.clone(); { const sn = Math.min(1, s1 / 0.05) * Math.max(0, Math.min(1, (son - 0.25 - s1) / 0.4)), w = 0.0011 * Math.sin(s1 * 7.1 + 1) + 0.0007 * Math.sin(s1 * 17.3 + 2) + 0.0004 * Math.sin(s1 * 41 + 4); p1.addScaledVector(V3.set(-o.t.y, o.t.x, 0), w * sn); }   // elin küçük salınımı
      const kut = (s0 === 0 ? 1 : 0) + (dur.some(x => Math.abs(x - s1) < 1e-6) ? 2 : 0), bs = s => s < 0.012 ? 0.97 : 0.90 + 0.07 * Math.sin(s * 9) + 0.07 * Math.sin(s * 23 + 1) + 0.05 * Math.sin(s * 57 + 2), b0 = bs(s0), b1 = bs(s1); for (const q of AR ? [V[1], V[2]] : [V[1]]) q.parca(p0.x, p0.y, p1.x, p1.y, ara(s0, true), ara(s1, false), b0, b1, AR ? 0.0085 : 0.0064, s0, 1.10, 21.7, kut); s0 = s1; p0 = p1; } }
  const cetele = new Vuruslar(); let ceteleVar = null; const elV = new Vuruslar(), silme = new Silme(PEN);
  const galGec = new Gecis(`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; void main(){ o = vec4(0.0, texture(t, vUv).b, 0.0, 1.0); }`, { t: { value: yuzey.texture } });

  const kalinti = new THREE.WebGLRenderTarget(px / 2, py >> 1, { format: THREE.RedFormat, type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); { r.setRenderTarget(kalinti); r.setClearColor(0, 0); r.clear(true, false, false); V[0].u.uLeke.value = 1; V[0].ciz(r, kalinti, bos, PEN, tek * 2, -1e9, 1e9, [0.016, 0, 0.10, 0]); V[0].u.uLeke.value = 0; r.setRenderTarget(null); }
  const kalGec = new Gecis(`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; void main(){ o = vec4(0.0, texture(t, vUv).r, 0.0, 1.0); }`, { t: { value: kalinti.texture } });

  // ---- film içindeki silme: silginin duruşundan
  const SB = (() => { const o = [], n = 520; let e = null; for (let i = 0; i <= n; i++) { const T = SIL_T[0] + (SIL_T[1] - SIL_T[0]) * i / n, s = silgi(T, 0), a = 2 * Math.atan2(s.q.z, s.q.w); if (e) o.push([T, e[0], e[1], s.p.x, s.p.y, a]); e = [s.p.x, s.p.y]; } return o; })();

  // ---- birikim dokusunun durumu
  const D = { faz: -1, T: -1e9, el: [], sildi: false }; let mipKirli = true;
  /** النسخة العربية: تبييض موضع الآيتين تماماً قبل كتابتهما */
  const temizle = () => { const x = Math.floor((-2.08 - PEN[0]) / tek), y = Math.floor((0.96 - PEN[1]) / tek), x1 = Math.ceil((-0.12 - PEN[0]) / tek), y1 = Math.min(py, Math.ceil((2.08 - PEN[1]) / tek)); rt.scissor.set(Math.max(0, x), Math.max(0, y), x1 - Math.max(0, x), y1 - Math.max(0, y)); rt.scissorTest = true; r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(true, false, false); rt.scissorTest = false; mipKirli = true; };
  const filmParca = (Ta, Tb) => { if (D.faz === SON && AR && Tb > SIL_T[1] && Ta < SIL_T[1]) { filmParca_(Ta, SIL_T[1]); Ta = SIL_T[1]; temizle(); } filmParca_(Ta, Tb); };
  const filmParca_ = (Ta, Tb) => { let n = V[D.faz].ciz(r, rt, bos, PEN, tek, Ta, Tb); if (D.faz === SON && !b.elSildi && Tb > SIL_T[0]) { const i0 = silme.n; for (const s of SB) if (s[0] > Ta && s[0] <= Tb) silme.ekle(s[1], s[2], s[3], s[4], s[5], 1); if (silme.n > i0) { silme.ciz(r, rt, i0, silme.n); n++; } } if (n) mipKirli = true; };
  /** Sunanın eliyle eklenen parça. d: { e, say, s, x, y, aci, bitti } */
  const elParca = (d, bitti) => {
    const N = d.e.n, n = N.length; if (d.e.tur === 'sil') { const i0 = silme.n; for (; d.say < n; d.say++) { const p = N[d.say]; if (d.say === 0) { d.x = p[0]; d.y = p[1]; d.aci = p[3] ?? d.e.aci ?? 0.2; continue; } const dx = p[0] - d.x, dy = p[1] - d.y, L = Math.hypot(dx, dy) || 1e-6; d.aci = p[3] ?? d.aci + (kis(dx / L * 0.25 + dy / L * 0.5, -0.6, 0.6) - d.aci) * (1 - Math.exp(-L / 0.09)); const k = Math.max(1, Math.ceil(L / 0.012)); for (let j = 1; j <= k; j++) silme.ekle(d.x + dx * (j - 1) / k, d.y + dy * (j - 1) / k, d.x + dx * j / k, d.y + dy * j / k, d.aci, p[2] ?? 1); d.x = p[0]; d.y = p[1]; } if (silme.n > i0) { silme.ciz(r, rt, i0, silme.n); mipKirli = true; } return; }
    const i0 = elV.n, kal = 0.0125, cek = (x, y, p) => { const l = Math.hypot(x - d.x, y - d.y); if (l < 1e-6) return; elV.parca(d.x, d.y, x, y, elV.n, elV.n + 0.5, d.p, p, kal * (0.62 + 0.42 * p), d.s, 1, d.toh, 0); d.s += l; d.x = x; d.y = y; d.p = p; }; const P = p => 0.62 + 0.36 * (p ?? 0.8);
    if (d.say === 0 && n) { d.x = N[0][0]; d.y = N[0][1]; d.p = P(N[0][2]); d.s = 0; d.toh = (N[0][0] * 71.3 + N[0][1] * 37.7 + d.sira * 5.1) % 47 + 50; d.say = 1; }
    for (; d.say < n - 1; d.say++) { const a = N[d.say], c = N[d.say + 1], mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2, x0 = d.x, y0 = d.y, k = Math.max(1, Math.ceil(Math.hypot(mx - x0, my - y0) / 0.0035)), p0 = d.p, p1 = P(a[2]); for (let j = 1; j <= k; j++) { const u = j / k, w = 1 - u; cek(w * w * x0 + 2 * u * w * a[0] + u * u * mx, w * w * y0 + 2 * u * w * a[1] + u * u * my, p0 + (p1 - p0) * u); } }
    if (bitti && !d.bitti && n) { d.bitti = true; const a = N[n - 1]; if (n === 1) { d.x -= 0.0004; } cek(a[0], a[1], P(a[2])); }
    if (elV.n > i0) { elV.ciz(r, rt, bos, PEN, tek, 0, 1e9, null, i0, elV.n); mipKirli = true; }
  };
  const taban = f => { r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(true, false, false); mipKirli = true; if (f === 1) kalGec.ciz(r, rt);
    if (f === SON) { galGec.ciz(r, rt); const l = b.moduller?.galaksi?.tahtaCetele; if (l && l !== ceteleVar) { ceteleVar = l; cetele.bosalt(); let i = 0; for (const o of l) for (const v of (o.vurus || [o])) cetele.vurus(v, { kal: o.kalin || v.kalin || 0.0062, T0: 0, tohum: 3.1 + (i++ * 7.7) % 41 }); } if (ceteleVar) cetele.ciz(r, rt, bos, PEN, tek, -1e9, 1e9, [1, 0, 0, 1], 0, cetele.n); } };
  /** T geri gitti: yalnız geri alınan parçaların çevresini temizle, oraya her şeyi aynı sırayla yeniden bas */
  const geriSar = T => {
    let k = V[D.faz].kutu(T, D.T); const say = D.faz === SON && !b.elSildi ? SB.reduce((n, s) => n + (s[0] <= T ? 1 : 0), 0) : 0; if (silme.n > say) { for (let i = say; i < silme.n; i++) { const c = silme.C, j = i * 4, R = 0.09; k = k || [1e9, 1e9, -1e9, -1e9]; k = [Math.min(k[0], c[j] - R, c[j + 2] - R), Math.min(k[1], c[j + 1] - R, c[j + 3] - R), Math.max(k[2], c[j] + R, c[j + 2] + R), Math.max(k[3], c[j + 1] + R, c[j + 3] + R)]; } }
    if (k) { const x = Math.max(0, Math.floor((k[0] - PEN[0]) / tek) - 1), y = Math.max(0, Math.floor((k[1] - PEN[1]) / tek) - 1), x1 = Math.min(px, Math.ceil((k[2] - PEN[0]) / tek) + 1), y1 = Math.min(py, Math.ceil((k[3] - PEN[1]) / tek) + 1);
      if (x1 > x && y1 > y) { rt.scissor.set(x, y, x1 - x, y1 - y); rt.scissorTest = true; taban(D.faz); V[D.faz].ciz(r, rt, bos, PEN, tek, -1e9, T); if (elV.n) elV.ciz(r, rt, bos, PEN, tek, 0, 1e9, null, 0, elV.n); silme.kes(say); if (say) silme.ciz(r, rt, 0, say); rt.scissorTest = false; } }
    D.T = T; };
  function dokuGuncelle(T) {
    const f = FAZ(T), E = b.elIz || []; let bas = f !== D.faz || !!b.elSildi !== D.sildi || E.length < D.el.length; for (let i = 0; i < D.el.length && !bas; i++) if (D.el[i].e !== E[i] || E[i].n.length < D.el[i].say) bas = true;
    if (!bas && T < D.T - 1e-7) { if (f === SON && (D.el.length || AR)) bas = true; else geriSar(T); }
    if (bas) { D.faz = f; D.T = -1e9; D.el = []; D.sildi = !!b.elSildi; elV.bosalt(); silme.bastan(); taban(f); }
    const basili = !!(b.el && b.el.bas); for (let i = Math.max(0, D.el.length - 1); i < E.length; i++) { const e = E[i], te = Math.min(T, e.T ?? T); if (te > D.T) { filmParca(D.T, te); D.T = te; } if (!D.el[i]) D.el[i] = { e, say: 0, sira: i }; elParca(D.el[i], i < E.length - 1 || !basili); }
    if (T > D.T) { filmParca(D.T, T); D.T = T; }
    if (mipKirli) { mipKirli = false; const w = r.properties.get(rt.texture).__webglTexture; r.setRenderTarget(null); r.state.activeTexture(gl.TEXTURE0); r.state.bindTexture(gl.TEXTURE_2D, w); gl.generateMipmap(gl.TEXTURE_2D); r.state.unbindTexture(); }
  }

  // ---- yakın pencere: kameranın gördüğü yerin vuruşları ekran sıklığında yeniden çizilir (makro kareler)
  const ivp = new THREE.Matrix4(), kA = new THREE.Vector4(), kB = new THREE.Vector4();
  function yakinGuncelle(kam, T) {
    u.yakVar.value = 0; if (D.faz === SON || u.uDok.value > 0.5) return; ivp.multiplyMatrices(kam.projectionMatrix, kam.matrixWorldInverse).invert(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { kA.set(a, c, -1, 1).applyMatrix4(ivp); kA.divideScalar(kA.w); kB.set(a, c, 0.9, 1).applyMatrix4(ivp); kB.divideScalar(kB.w); const dz = kB.z - kA.z; if (dz >= -1e-6) return; const k = (TAHTA.z - kA.z) / dz; if (k < 0) return; const x = kA.x + (kB.x - kA.x) * k, y = kA.y + (kB.y - kA.y) * k; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    x0 = Math.max(x0, PEN[0]); y0 = Math.max(y0, PEN[1]); x1 = Math.min(x1, PEN[2]); y1 = Math.min(y1, PEN[3]); const w = x1 - x0, h = y1 - y0; if (w <= 0 || h <= 0 || w > 1.05) return;
    let t = Math.max(w * 1.03 / yx, h * 1.03 / yy); t = 0.00005 * Math.pow(2, Math.ceil(Math.log2(t / 0.00005) * 4) / 4); if (t > tek * 0.9) return;
    const ox = Math.floor(((x0 + x1) / 2 - t * yx / 2) / t) * t, oy = Math.floor(((y0 + y1) / 2 - t * yy / 2) / t) * t, pen = [ox, oy, ox + t * yx, oy + t * yy];
    r.setRenderTarget(yak); r.setClearColor(0, 0); r.clear(true, false, false); V[D.faz].ciz(r, yak, bos, pen, t, -1e9, T); if (elV.n) elV.ciz(r, yak, bos, pen, t, 0, 1e9, null, 0, elV.n); r.setRenderTarget(null);
    u.yakVar.value = 1; u.yakP.value.set(ox, oy, 1 / (t * yx), 1 / (t * yy));
  }

  // ---- yüzey
  const u = { bes: { value: besRT?.texture ?? null }, uSolma: { value: 0 }, uTemiz: { value: 0 }, uSwirl: { value: 1 }, rt: { value: rt.texture }, yak: { value: yak.texture }, yuz: { value: yuzey.texture }, mik: { value: mikro.texture }, yakP: { value: new THREE.Vector4() }, yakVar: { value: 0 }, uT: b.U.uT, uKam: b.U.uKam, uKar: { value: 0 }, uSoru: { value: 0 }, uFilm: { value: 0 }, uYeni: { value: 0 }, uKalem: { value: new THREE.Vector4() }, kAy: { value: new THREE.Vector3(0.60, 3.4, 1.1) }, uDok: { value: 0 }, gal: { value: 0 }, ...b.isik.U };
  const pl = new THREE.PlaneGeometry(W, H); pl.translate((TAHTA.x0 + TAHTA.x1) / 2, (TAHTA.y0 + TAHTA.y1) / 2, TAHTA.z);
  const yuz = new THREE.Mesh(pl, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: VS, fragmentShader: FS(b) })); yuz.frustumCulled = false; kok.add(yuz);
  for (const o of cerceveKur(b, u)) kok.add(o);
  const dok = dokulKur(b, V[0], u); kok.add(dok);
  return { ad: 'tahta', kok, rt, yuzey, mikro, etkin: T => T < Z('dere', 3) || T > Z('donus', 3),
    guncelle(T) {
      u.uKar.value = karanlik(T); u.uSoru.value = T < Z('arpa', 3) ? yum(Z('taskin', 11.7), Z('taskin', 12.7), T) * (1 - yum(Z('arpa', 0.2), Z('arpa', 1.2), T)) : 0; if (AR) { u.uTemiz.value = T > Z('arpa', 0.05) && T < Z('arpa', 2.52) && FAZ(T) === 0 ? 2 : T < SIL_T[1] ? yum(SIL_T[1] - 1.1, SIL_T[1] - 0.02, T) : 0; u.uSwirl.value = 1 - yum(SIL_T[1] - 0.6, SIL_T[1] + 0.8, T); if (T > Z('arpa', 0) && T < Z('arpa', 3)) u.uSoru.value = 1 - yum(Z('arpa', 0.85), Z('arpa', 1.5), T); } u.uFilm.value = b.film ? 1 : 0; u.gal.value = FAZ(T) === SON ? 1 : 0; u.uSolma.value = AR ? yum(Z('az', 0.1), Z('az', 0.58), T) * (T < Z('az', 0.6) ? 1 : 0) : 0; u.uDok.value = T > DOKUM[0] - 0.4 && T < DOKUM[1] ? 1 : 0; dok.visible = T > DOKUM[0] - 0.2 && T < Z('arpa', 6.5);
      const oy = b.moduller?.odayazi, k = b.kalem; if (oy?.U?.aTaban) u.kAy.value.set(oy.U.aTaban.value, oy.U.aIz.value, oy.U.aKalem.value);   // karanlıkta yazının ışığı: oda ile aynı ayar
      if (k) u.uKalem.value.set(k.p.x, k.p.y, k.p.z, u.uKar.value);
      u.uYeni.value = T < Z('donus', 0) ? yum(Z('arpa', 1.0), Z('arpa', 2.6), T) : 0.4 + 0.6 * yum(Z('sil', 1.2), Z('sil', 4.0), T);
    },
    once(r, kam, T) { dokuGuncelle(T); yakinGuncelle(kam, T); },
    kapat() { for (const x of [rt, yak, yuzey, mikro, kalinti]) x.dispose(); } };
}
