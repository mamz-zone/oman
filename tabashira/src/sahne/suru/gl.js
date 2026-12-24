// Dev çizimlerin ekran kartı tarafı: örnekli çizgi parçaları (3B parçalı ve 4B gölgeli), sürülmüş yüzey, uçtaki tebeşirler, suya yansıma.
import * as THREE from 'three';
import * as G from '../../cekirdek/glsl.js';
export const PARCA = 16;                                                // bir çizimdeki en çok oynar parça
export const TEBESIR = 'vec3(0.86,0.85,0.80)';

export const HARMAN = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };

// ---- ortak: dağılma. Parça çizgiden kopar; kip 0: Q'ya sarmal çizerek emilir, kip 1: saatin tersine dönen toz diskine katılır
export const dagilGLSL = /* glsl */`
uniform vec4 uQ; uniform vec3 uEks; uniform float uDag, uYar;            // uQ.xyz merkez, w kip; uDag: dağılmanın başlamasından beri sn; uYar: ölçek yarıçapı (m)
vec3 dondur(vec3 v, vec3 k, float a){ float c = cos(a), s = sin(a); return v*c + cross(k,v)*s + k*dot(k,v)*(1.0-c); }
// p: parçanın yeri, h: rastgele. dönen xyz yer, w: 0 çizgi .. 1 toz tanesi. sol: görünürlük
vec4 dagil(vec3 p, vec3 h, out float sol){
  vec3 d = p - uQ.xyz; float r = length(d); sol = 1.0;
  if(uQ.w < 0.5){ float x = max(0.0, uDag - h.x*0.60 - 0.45*clamp(r/uYar-0.3,0.0,1.4)), e = x*x; float s = exp(-1.55*e*(0.75+0.5*h.z)), a = 1.25*e*(0.7+0.6*h.y);
    vec3 q = dondur(d, uEks, a)*s + (vec3(sin(p.y*0.031+h.x*6.3+x*2.1), sin(p.z*0.027+h.y*6.3+x*1.7), sin(p.x*0.029+h.z*6.3+x*1.9)))*min(x*1.4,1.0)*20.0*s; sol = smoothstep(0.02,0.14,s); return vec4(uQ.xyz + q, smoothstep(0.0,0.22,x)); }
  float x = max(0.0, uDag - h.x*0.55 - 0.25*h.y); float t = x < 2.2 ? x*x*0.5 : 2.2*x - 2.42;
  float yk = dot(d, uEks); vec3 dp = d - uEks*yk; float rr = length(dp)/uYar; float w = 0.42/(0.22 + rr);
  yk *= exp(-0.75*t); float cek = 1.0 - 0.16*(1.0-exp(-0.8*t)); dp *= cek; dp = dondur(dp, uEks, w*t);
  vec3 tur = vec3(sin(p.y*0.019+h.x*6.3+x*0.9)+0.6*sin(p.z*0.047+x*1.3), sin(p.z*0.017+h.y*6.3+x*0.8)+0.6*sin(p.x*0.043+x*1.1), sin(p.x*0.018+h.z*6.3+x*0.7)+0.6*sin(p.y*0.045+x*1.2))*(10.0+26.0*h.z)*min(x*0.8,1.0);
  tur -= uEks*dot(tur,uEks)*(0.55*(1.0-exp(-t)));
  return vec4(uQ.xyz + dp + uEks*yk + tur, smoothstep(0.0,0.35,x)); }
`;
const ORTAK = /* glsl */`precision highp float; precision highp int;
uniform vec2 uBoy; uniform float uPiksel, uTau, uSure, uAyna, uEnAz, uKal, uDeniz; uniform vec3 uKam;
in vec4 a0,a1,a2,a3,b0,b1,b2,b3;
vec3 ayna(vec3 p){ if(uAyna > 0.5) p.y = 2.0*uDeniz - p.y; return p; }
uvec3 pcgv(uvec3 v){ v = v*1664525u + 1013904223u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; v ^= v >> 16u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; return v; }
float onde(vec4 c, float e){ float z = -c.w*(1.0-e); return (projectionMatrix[2][2]*z + projectionMatrix[3][2])/(-z)*c.w; }   // e: kameraya doğru oransal kaydırma
vec3 rst(int i, int k){ return vec3(pcgv(uvec3(uint(i), uint(k), 77u)))*(1.0/4294967296.0); }
`;
// 3B: a = xyz,t ; b = kalınlık, parlaklık, parça, çizgi boyu     4B: a = xyzw ; b = t, kalınlık, parlaklık, boy
const UC3 = /* glsl */`uniform mat4 uM[${PARCA}];
float zaman(vec4 a, vec4 b){ return a.w; } float kalin(vec4 b){ return b.x; } float parlak(vec4 b){ return b.y; } float boyu(vec4 b){ return b.w; }
vec4 yer(vec4 a, vec4 b){ return vec4((uM[int(b.z+0.5)]*vec4(a.xyz,1.0)).xyz, 1.0); }`;
const DORT = /* glsl */`uniform mat4 uM[1], uD; uniform int uTip;
float zaman(vec4 a, vec4 b){ return b.x; } float kalin(vec4 b){ return b.y; } float parlak(vec4 b){ return b.z; } float boyu(vec4 b){ return b.w; }
vec4 yer(vec4 a, vec4 b){ vec4 q = uD*a; float s = 1.0; vec3 p; if(uTip == 0){ s = 1.0/(1.035 - q.w); p = q.xyz*s; } else if(uTip == 1) p = vec3(q.x+0.28*q.w, q.y-0.28*q.z, q.z*0.75+q.w*0.66); else p = q.xyz; return vec4((uM[0]*vec4(p,1.0)).xyz, s); }`;

const CIZGI_V = dort => /* glsl */`${ORTAK} ${dort ? DORT : UC3} ${dagilGLSL}
uniform float uTa, uEnCok; uniform int uKopya; uniform vec4 uOrta;                          // uOrta: şeklin merkezi ve yarıçapı (derinlik ipucu), w = 0 kapalı
out vec2 vq; out float vW, vK, vYas, vS, vMpx; flat out float vL, vToh;
void main(){
  gl_Position = vec4(2.0,2.0,2.0,1.0); vq = vec2(0.0); vW = vK = vYas = vS = 0.0; vMpx = 1.0; vL = 0.0; vToh = 0.0;
  float t1 = zaman(a1,b1), t2 = zaman(a2,b2); if(t1 > 1e8 || t2 > 1e8 || t1 > uTau) return;
  float f = t2 > uTau ? clamp((uTau-t1)/max(t2-t1,1e-6),0.0,1.0) : 1.0; vec3 h = rst(gl_InstanceID, 3 + uKopya*17);
  vec4 A = yer(a1,b1), B = yer(a2,b2), O = zaman(a0,b0) > 1e8 ? A : yer(a0,b0), S = zaman(a3,b3) > 1e8 ? B : yer(a3,b3); vec3 P1 = A.xyz, P2 = mix(A.xyz,B.xyz,f), P0 = O.xyz, P3 = S.xyz; float toz = 0.0, sol = 1.0;
  if(uDag > 0.0){ vec3 m = uKopya > 0 ? mix(P1,P2,h.z) + (rst(gl_InstanceID, 71+uKopya)-0.5)*9.0 : 0.5*(P1+P2); vec4 q = dagil(m, h, sol); if(uKopya > 0){ q.w = 1.0; sol *= smoothstep(0.05,0.7,uDag - h.x*0.55); } toz = q.w; vec3 y = (P2-P1)*0.5*(1.0-toz); P1 = q.xyz - y; P2 = q.xyz + y; P0 = P1; P3 = P2; if(sol <= 0.0) return; }
  mat4 VP = projectionMatrix*viewMatrix; vec4 c1 = VP*vec4(ayna(P1),1.0), c2 = VP*vec4(ayna(P2),1.0); const float NE = 0.6; if(c1.w < NE && c2.w < NE) return;
  float kes = position.x; if(c1.w < NE){ float k = (NE-c1.w)/(c2.w-c1.w); c1 = mix(c1,c2,k); } if(c2.w < NE){ float k = (NE-c2.w)/(c1.w-c2.w); c2 = mix(c2,c1,k); }
  vec2 yb = 0.5*uBoy, s1 = c1.xy/c1.w*yb, s2 = c2.xy/c2.w*yb, d = s2-s1; float L = length(d); d = L > 1e-4 ? d/L : vec2(1.0,0.0); vec2 n = vec2(-d.y,d.x);
  vec2 nn = n; if(uDag <= 0.0){ if(position.x < 0.5 && zaman(a0,b0) < 1e8){ vec4 c = VP*vec4(ayna(P0),1.0); if(c.w > NE){ vec2 e = s1 - c.xy/c.w*yb; float l = length(e); if(l > 1e-3){ e /= l; vec2 m = normalize(n + vec2(-e.y,e.x) + 1e-5); nn = m/max(dot(m,n),0.45); } } } if(position.x > 0.5 && f >= 1.0 && zaman(a3,b3) < 1e8){ vec4 c = VP*vec4(ayna(P3),1.0); if(c.w > NE){ vec2 e = c.xy/c.w*yb - s2; float l = length(e); if(l > 1e-3){ e /= l; vec2 m = normalize(n + vec2(-e.y,e.x) + 1e-5); nn = m/max(dot(m,n),0.45); } } } }
  float u = position.x; vec4 c = mix(c1,c2,u); float uz = c.w, kal = mix(kalin(b1),kalin(b2),u*f)*uKal, s4 = mix(A.w,B.w,u*f); ${dort ? 'kal *= clamp(sqrt(s4), 0.6, 3.0);' : ''}
  float hw = 0.5*kal/(uPiksel*uz), k = mix(parlak(b1),parlak(b2),u*f), az = 0.5*uEnAz; vMpx = uPiksel*uz;
  if(hw < az){ k *= pow(max(hw,0.02)/az, uAyna > 0.5 ? 1.0 : 0.62); hw = az; } if(hw > uEnCok){ k *= sqrt(uEnCok/hw); hw = uEnCok; }
  float ucp = toz*hw; if(toz > 0.0){ hw = mix(hw, max(az*1.05, hw*(0.55+0.7*h.y)), toz); k = mix(k, (0.35+0.75*h.z*h.z)*(uAyna > 0.5 ? 0.16 : 1.0), toz); ucp = toz*hw; }
  vec2 s = mix(s1,s2,u) + nn*position.y*(hw+1.0) + d*(u*2.0-1.0)*(ucp + step(0.001,toz));
  vq = vec2((u*2.0-1.0)*(L*0.5+ucp+step(0.001,toz)), position.y*(hw+1.0)); vL = L*0.5; vW = hw; vS = mix(boyu(b1),boyu(b2),u*f); vToh = h.x*61.0; vYas = max(0.0, (uTau - mix(t1,t2,u*f))*uSure);
  ${dort ? 'k *= 1.0/(1.0 + s4*s4*0.0028); if(uOrta.w > 0.0){ float g = clamp((distance(uKam,uOrta.xyz) - distance(uKam,mix(P1,P2,u)))/uOrta.w, -1.3, 1.3); k *= mix(0.26, 1.30, g*0.5+0.5); } k *= mix(smoothstep(-6.0, 150.0, mix(P1.y,P2.y,u) - uDeniz), 1.0, toz);' : ''}
  k *= sol*exp(-uz/5200.0)*smoothstep(${dort ? '160.0, 620.0' : '3.0, 60.0'}, uz); vK = k; c.xy = s/yb*c.w; c.z = onde(c, 0.0045*(1.0-toz)); gl_Position = c;
}`;
export const CIZGI_F = /* glsl */`precision highp float; precision highp int;
in vec2 vq; in float vW, vK, vYas, vS, vMpx; flat in float vL, vToh; out vec4 o;
uniform float uTane, uParla, uOpak, uTa, uSon, uAkis, uDag, uNabiz, uAyna, uKalM; uniform vec3 uRenk; uniform vec4 uPerde; uniform vec2 uBoy;
${G.gurultu}
void main(){
  float dx = max(abs(vq.x)-vL, 0.0), d = length(vec2(dx, vq.y)), a = clamp(vW + 0.5 - d, 0.0, 1.0); if(a <= 0.0) discard;
  float k = vK, ak = 1.0; if(k > 9.0){ k -= 10.0; ak = 0.25 + 1.2*pow(0.5+0.5*sin(vS*0.16 + vToh - uAkis*34.0), 2.0); k *= ak; }
  // tebeşir tanesi: çizgi kalınlığıyla orantılı; bir pikselin altına inince ortalamasına yumuşar
  float y = d/max(vW,0.01), kM = max(vW*2.0*vMpx, 0.2), ts = 0.24*kM; float tpx = ts/vMpx, net = smoothstep(0.55, 1.7, tpx)*uTane;
  float bas = k*(1.0 - 0.55*smoothstep(0.35,1.0,y)*uTane), ort = min(bas*0.90,1.0);
  if(net > 0.01){ vec2 q = vec2(vS, vq.y*vMpx)/ts + vToh*7.0; float g = dg2(q)*0.58 + dg2(q*2.17+9.0)*0.42, uzn = dg2(vec2(vS/(kM*7.0), vToh)); float b = bas*(0.52+0.62*uzn); ort = mix(ort, smoothstep(g-0.15, g+0.15, b*1.10-0.02), net); }
  a *= ort; float genc = exp(-vYas*7.0)*step(uDag,0.0); float nab = 0.0; if(uNabiz > 0.0){ float p = fract(vS*uNabiz + vToh*3.7 - uTa*(0.05 + 0.05*fract(vToh*1.7))); nab = exp((p-1.0)*26.0)*(1.0-smoothstep(0.985,1.0,p))*step(0.35,fract(vToh*5.3)); a *= 0.80 + 0.42*dg2(vec2(vS*3.1, vToh*3.0)); }
  vec2 e = (gl_FragCoord.xy/uBoy - uPerde.xy)*vec2(uBoy.x/uBoy.y,1.0); float per = 1.0 - uPerde.w*(1.0 - smoothstep(0.35, 1.0, length(e*vec2(0.62,1.55))/uPerde.z));   // söz için ortadaki karartı
  a *= uSon*per*(1.0 - 0.42*uAyna); vec3 c = uRenk*(uParla + genc*2.2 + nab*2.4); o = vec4(c*a, a*uOpak);
}`;

// ---- sürülmüş yüzey (tebeşirin yanıyla taranmış, parmakla yayılmış ton) + görünüş sınırı
const YUZEY_V = /* glsl */`precision highp float; precision highp int; in vec3 nrm, mu; in vec2 mt; uniform mat4 uM[${PARCA}]; uniform float uAyna, uDeniz; out vec3 vN, vP, vMu; out float vT;
void main(){ mat4 M = uM[int(mt.y+0.5)]; vec4 w = M*vec4(position,1.0); vP = w.xyz; vN = mat3(M)*nrm; vMu = mu; vT = mt.x; if(uAyna > 0.5) w.y = 2.0*uDeniz - w.y; gl_Position = projectionMatrix*viewMatrix*w; }`;
const YUZEY_F = derin => /* glsl */`precision highp float; precision highp int; in vec3 vN, vP, vMu; in float vT; out vec4 o; uniform vec3 uKam, uRenk, uIsikY; uniform float uTau, uAyna, uDeniz, uLeke, uSon, uParla, uDag, uOrt; ${G.gurultu}
void main(){ float r = dg2(vMu.xy*0.21); if(vT + 0.16*r > uTau) discard; ${derin ? 'if(uDag > 0.12 + r*0.5) discard; o = vec4(0.0);' : /* glsl */`
  vec3 k = uKam; if(uAyna > 0.5) k.y = 2.0*uDeniz - k.y; vec3 v = normalize(k - vP), n = normalize(vN); if(dot(n,v) < 0.0) n = -n; float nv = dot(n,v), fw = max(fwidth(nv),1e-5);
  float ton = pow(clamp(dot(n,uIsikY)*0.74+0.28,0.0,1.0),1.9)*vMu.z; float px = max(length(dFdx(vMu.xy)),length(dFdy(vMu.xy))), yk = clamp(px*0.9,0.0,1.0);
  float suru = dg2(vMu.xy*vec2(0.16,0.55)+3.0)*0.6 + dg2(vMu.xy*vec2(0.33,0.12))*0.4, tane = dg2(vMu.xy*1.35)*0.6 + dg2(vMu.xy*3.1+7.0)*0.4; float b = ton*(0.45+0.95*suru); float es = mix(tane,0.5,yk), g = mix(0.20,0.46,yk); float a = smoothstep(es-g, es+g, b)*uLeke;
  float kon = (1.0-smoothstep(0.9,2.1,nv/fw))*step(fw,0.25)*0.85; a = max(a, kon*smoothstep(tane-0.45,tane+0.25,0.8)); float gor = uSon*smoothstep(0.0,0.12,uTau-vT-0.16*r)*(1.0-smoothstep(0.0,0.5,uDag)); a *= gor; o = vec4(uRenk*uParla*a, max(a*0.9, uOrt*gor));`} }`;

// ---- çizginin ucundaki tebeşirler: aynı tamponlardan, yalnız o an çizilen parçada görünür
const UC_V = /* glsl */`${ORTAK} ${UC3} uniform float uUcBoy, uUcOran; out vec2 vq; flat out vec2 vL; out float vK;
void main(){ gl_Position = vec4(2.0,2.0,2.0,1.0); vq = vec2(0.0); vL = vec2(1.0); vK = 0.0; float t1 = zaman(a1,b1), t2 = zaman(a2,b2); if(t1 > 1e8 || t2 > 1e8 || t1 > uTau || t2 <= uTau) return; vec3 h = rst(int(boyu(b1)*0.0+float(gl_InstanceID/7)), 5); if(h.x > uUcOran) return;
  float f = (uTau-t1)/max(t2-t1,1e-6); vec3 A = yer(a1,b1).xyz, B = yer(a2,b2).xyz, p = mix(A,B,f), T = normalize(B-A+1e-6); vec3 g = normalize(uKam-p), sag = normalize(cross(vec3(0,1,0),g)); vec3 ek = normalize(sag*(0.55+0.3*h.y) - vec3(0,1,0)*(0.25-0.5*h.z) + g*0.55 - T*0.45);
  mat4 VP = projectionMatrix*viewMatrix; float uz = (VP*vec4(p,1.0)).w; if(uz < 1.0) return; float bo = max(uUcBoy, uz*uPiksel*7.0)*(0.75+0.5*h.y); vec4 c1 = VP*vec4(ayna(p),1.0), c2 = VP*vec4(ayna(p+ek*bo),1.0); vec2 yb = 0.5*uBoy, s1 = c1.xy/c1.w*yb, s2 = c2.xy/c2.w*yb, d = s2-s1; float L = max(length(d),0.01); d /= L; vec2 n = vec2(-d.y,d.x); float r = max(0.075*bo/(uPiksel*uz), 0.75*uEnAz);
  vec2 s = mix(s1,s2,position.x) + d*(position.x*2.0-1.0)*(1.0) + n*position.y*(r+1.0); vq = vec2(position.x*(L+2.0)-1.0, position.y*(r+1.0)); vL = vec2(L,r); vK = 1.0; vec4 c = mix(c1,c2,position.x); c.xy = s/yb*c.w; c.z = onde(c, 0.02); gl_Position = c; }`;
const UC_F = /* glsl */`precision highp float; in vec2 vq; flat in vec2 vL; in float vK; out vec4 o; uniform vec3 uRenk; uniform float uSon; void main(){ float a = clamp(vL.y+0.5-abs(vq.y),0.0,1.0)*clamp(vq.x+0.5,0.0,1.0)*clamp(vL.x-vq.x+0.5,0.0,1.0); float y = vq.y/vL.y, g = 0.55 + 0.6*sqrt(max(0.0,1.0-y*y)) + 0.35*y; float uc = exp(-vq.x/max(vL.y*1.3,1.0)); o = vec4(uRenk*(g*1.15 + uc*3.0)*a, a)*uSon; }`;

// ---- taze çizgiden dökülen toz: her parçadan bir tane, çizildiği andan başlayarak kapalı formda düşer
const TOZ_V = /* glsl */`${ORTAK} ${UC3} uniform float uTa, uTozOran, uTozOmur, uDag; out vec2 vq; out float vK; void main(){ gl_Position = vec4(2.0,2.0,2.0,1.0); vq = position.xy*vec2(2.0,1.0) - vec2(1.0,0.0); vK = 0.0; float t1 = zaman(a1,b1), t2 = zaman(a2,b2); if(t1 > 1e8 || t2 > 1e8 || t1 > uTau) return; vec3 h = rst(gl_InstanceID, 9), g = rst(gl_InstanceID, 21); if(h.x > uTozOran) return;
  float t = (uTau-t1)*uSure - 0.10*h.y; if(t <= 0.0 || t > uTozOmur) return; vec3 p = mix(yer(a1,b1).xyz, yer(a2,b2).xyz, h.z); float e = (1.0-exp(-2.6*t))/2.6, iri = g.x*g.x; p.y -= mix(7.0, 62.0, iri)*(t-e) + 3.0*e; p.xz += (g.yz-0.5)*34.0*e*(1.0+t); p += vec3(sin(p.y*0.07+g.y*6.3+t), 0.0, cos(p.y*0.06+g.z*6.3+t*1.2))*2.2*t; if(p.y < uDeniz + 0.5) return;
  vec4 c = projectionMatrix*viewMatrix*vec4(ayna(p),1.0); if(c.w < 2.0) return; float px = 0.42*(0.4+iri)/(uPiksel*c.w), r = max(px, 0.75*uEnAz*0.55); vK = 0.62*clamp(px/(uEnAz*0.45), 0.18, 1.0)*(1.0-pow(t/uTozOmur,1.3))*smoothstep(0.0,0.08,t); c.xy += vq*(r+0.5)/(0.5*uBoy)*c.w; c.z = onde(c, 0.004); gl_Position = c; }`;
const TOZ_F = /* glsl */`precision highp float; in vec2 vq; in float vK; out vec4 o; uniform vec3 uRenk; uniform float uSon; void main(){ float a = vK*uSon*(1.0-smoothstep(0.35,1.0,length(vq))); if(a < 0.004) discard; o = vec4(uRenk*0.62*a, a*0.9); }`;
export const tozMal = u => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: TOZ_V, fragmentShader: TOZ_F, side: THREE.DoubleSide, ...HARMAN });

const KOSE = new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3), SIRA = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1);
/** Nokta tamponlarından örnekli parça geometrisi (dört komşu nokta aynı tampondan kaydırılarak okunur) */
export function parcaGeo(o) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', KOSE); g.setIndex(SIRA); const A = new THREE.InstancedInterleavedBuffer(o.A, 4, 1), B = new THREE.InstancedInterleavedBuffer(o.B, 4, 1); for (let k = 0; k < 4; k++) { g.setAttribute('a' + k, new THREE.InterleavedBufferAttribute(A, 4, 4 * k)); g.setAttribute('b' + k, new THREE.InterleavedBufferAttribute(B, 4, 4 * k)); } g.instanceCount = Math.max(0, o.n - 3); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9); return g; }
export function yuzeyGeo(o) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(o.mp, 3)); g.setAttribute('nrm', new THREE.BufferAttribute(o.mn, 3)); g.setAttribute('mu', new THREE.BufferAttribute(o.mu, 3)); g.setAttribute('mt', new THREE.BufferAttribute(o.mt, 2)); g.setIndex(new THREE.BufferAttribute(o.idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9); return g; }
export const cizgiMal = (u, dort = false) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: CIZGI_V(dort), fragmentShader: CIZGI_F, side: THREE.DoubleSide, ...HARMAN });
export const ucMal = u => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: UC_V, fragmentShader: UC_F, side: THREE.DoubleSide, ...HARMAN });
export const yuzeyMal = (u, derin) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: YUZEY_V, fragmentShader: YUZEY_F(derin), side: THREE.DoubleSide, ...(derin ? { transparent: true, colorWrite: false, depthWrite: true } : { ...HARMAN, depthFunc: THREE.LessEqualDepth }) });

// ---- suya yansıma: aynalanmış çizimin dokusu, dalga eğimiyle dikeyde yayılarak su düzlemine eklenir
export const yansimaMal = (u, gokGLSL = '') => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  vertexShader: `out vec3 wp; void main(){ vec4 w = modelMatrix*vec4(position,1.0); wp = w.xyz; vec4 c = projectionMatrix*viewMatrix*w; float z = -c.w*0.997; c.z = (projectionMatrix[2][2]*z + projectionMatrix[3][2])/(-z)*c.w; gl_Position = c; }`,
  fragmentShader: /* glsl */`precision highp float; precision highp int; in vec3 wp; out vec4 o; uniform sampler2D tYan; uniform vec3 uKam; uniform vec2 uBoy; uniform float uPiksel, uTa, uGuc; ${G.gurultu}
  void main(){ vec3 v = wp - uKam; float L = length(v); vec3 d = v/L; float al = max(-d.y, 0.004), f = 1.0/uPiksel, ayak = L*uPiksel/al; vec2 ile = normalize(d.xz), yan = vec2(-ile.y,ile.x), e = vec2(0.0); float kalan = 0.00006;
    float lam = 62.0, amp = 0.0075; for(int i=0;i<6;i++){ float r = smoothstep(ayak*0.9, ayak*3.5, lam); if(r > 0.01){ vec2 q = wp.xz/lam + vec2(0.31,-0.23)*float(i) + uTa*vec2(0.55,0.35)*(i%2==0?1.0:-1.0)/sqrt(lam); e += r*amp*vec2(eg2(q), eg2(q.yx+31.7))*1.6; } kalan += (1.0-r)*amp*amp*0.5; lam *= 0.42; amp *= 1.35; }
    float sg = sqrt(kalan); vec2 uv = gl_FragCoord.xy/uBoy, k = vec2(2.0*dot(e,yan)*max(al,0.12), 2.0*dot(e,ile))*f/uBoy; vec3 c = vec3(0.0); float w = 0.0, bk = rast(ivec2(gl_FragCoord.xy))-0.5;
    for(int i=-5;i<=5;i++){ float x = (float(i)+bk)/5.0, g = exp(-2.2*x*x); vec2 q = uv + k + vec2(0.0, x*2.0*sg*2.2*f/uBoy.y); c += texture(tYan, q).rgb*g; w += g; }
    float F = 0.02 + 0.98*pow(1.0-al, 5.0); o = vec4(c/w*F*uGuc, 0.0); }` });
