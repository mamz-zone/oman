// Ortak GLSL parçaları. Hepsi WebGL2 / GLSL ES 3.00. Kullanım: `${G.gurultu}` gibi gölgelendiriciye eklenir.
export const gurultu = /* glsl */`
#ifndef TEB_GURULTU
#define TEB_GURULTU
uvec3 pcg3(uvec3 v){ v = v*1664525u + 1013904223u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; v ^= v >> 16u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; return v; }
vec3 rast3(ivec3 p){ return vec3(pcg3(uvec3(p + 1048576))) * (1.0/4294967295.0); }
float rast(ivec2 p){ return rast3(ivec3(p, 7)).x; }
float rast1(float n){ return rast3(ivec3(floatBitsToInt(n), 11, 3)).x; }
vec2 rast2(ivec2 p){ return rast3(ivec3(p, 13)).xy; }
// değer gürültüsü 0..1
float dg2(vec2 p){ vec2 i = floor(p), f = p - i; f = f*f*f*(f*(f*6.0-15.0)+10.0); ivec2 k = ivec2(i);
  return mix(mix(rast(k), rast(k+ivec2(1,0)), f.x), mix(rast(k+ivec2(0,1)), rast(k+ivec2(1,1)), f.x), f.y); }
float dg3(vec3 p){ vec3 i = floor(p), f = p - i; f = f*f*(3.0-2.0*f); ivec3 k = ivec3(i);
  #define _H(a,b,c) rast3(k+ivec3(a,b,c)).x
  return mix(mix(mix(_H(0,0,0),_H(1,0,0),f.x), mix(_H(0,1,0),_H(1,1,0),f.x), f.y), mix(mix(_H(0,0,1),_H(1,0,1),f.x), mix(_H(0,1,1),_H(1,1,1),f.x), f.y), f.z);
  #undef _H
}
// eğim (gradyan) gürültüsü -1..1
float eg2(vec2 p){ vec2 i = floor(p), f = p - i, u = f*f*f*(f*(f*6.0-15.0)+10.0); ivec2 k = ivec2(i);
  #define _G(a,b) dot(normalize(rast2(k+ivec2(a,b))*2.0-1.0001), f - vec2(a,b))
  return 1.4*mix(mix(_G(0,0),_G(1,0),u.x), mix(_G(0,1),_G(1,1),u.x), u.y);
  #undef _G
}
float eg3(vec3 p){ vec3 i = floor(p), f = p - i, u = f*f*f*(f*(f*6.0-15.0)+10.0); ivec3 k = ivec3(i);
  #define _G(a,b,c) dot(normalize(rast3(k+ivec3(a,b,c))*2.0-1.0001), f - vec3(a,b,c))
  return 1.3*mix(mix(mix(_G(0,0,0),_G(1,0,0),u.x), mix(_G(0,1,0),_G(1,1,0),u.x), u.y), mix(mix(_G(0,0,1),_G(1,0,1),u.x), mix(_G(0,1,1),_G(1,1,1),u.x), u.y), u.z);
  #undef _G
}
float fbm2(vec2 p, int n){ float a = 0.5, s = 0.0, t = 0.0; mat2 m = mat2(0.8,0.6,-0.6,0.8); for(int i=0;i<n;i++){ s += a*eg2(p); t += a; p = m*p*2.03 + 17.3; a *= 0.5; } return s/t; }
float fbm3(vec3 p, int n){ float a = 0.5, s = 0.0, t = 0.0; for(int i=0;i<n;i++){ s += a*eg3(p); t += a; p = p.yzx*2.03 + 17.3; a *= 0.5; } return s/t; }
// hücre gürültüsü: x = en yakın uzaklık, y = ikinci uzaklık
vec2 hucre2(vec2 p){ ivec2 k = ivec2(floor(p)); vec2 f = fract(p); vec2 d = vec2(9.0); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g = vec2(x,y), o = rast2(k+ivec2(x,y)); float q = length(g+o-f); if(q<d.x) d = vec2(q,d.x); else if(q<d.y) d.y = q; } return d; }
#endif
`;

export const isik = /* glsl */`
#ifndef TEB_ISIK
#define TEB_ISIK
const float PI = 3.14159265359;
float D_ggx(float nh, float a){ float a2 = a*a, d = nh*nh*(a2-1.0)+1.0; return a2/(PI*d*d); }
float V_smith(float nv, float nl, float a){ float a2=a*a; return 0.5/max(1e-5, nl*sqrt(nv*nv*(1.0-a2)+a2)+nv*sqrt(nl*nl*(1.0-a2)+a2)); }
vec3 F_schlick(vec3 f0, float vh){ return f0 + (1.0-f0)*pow(clamp(1.0-vh,0.0,1.0),5.0); }
// yüzeyden göze giden ışık: n normal, v göze, l ışığa; renk = albedo; p = pürüz (0..1); isik = gelen ışınım
vec3 pbr(vec3 n, vec3 v, vec3 l, vec3 renk, float metal, float p, vec3 isik){
  float nl = max(dot(n,l),0.0); if(nl<=0.0) return vec3(0.0);
  vec3 h = normalize(v+l); float nv = max(dot(n,v),1e-3), nh = max(dot(n,h),0.0), vh = max(dot(v,h),0.0), a = max(p*p,0.002);
  vec3 f0 = mix(vec3(0.04), renk, metal), F = F_schlick(f0, vh);
  return (renk*(1.0-metal)*(1.0-F)/PI + F*D_ggx(nh,a)*V_smith(nv,nl,a)) * isik * nl;
}
// ortam yansıması için yaklaşık BRDF (Karis)
vec3 ortamBRDF(vec3 f0, float p, float nv){ vec4 c0=vec4(-1.0,-0.0275,-0.572,0.022), c1=vec4(1.0,0.0425,1.04,-0.04); vec4 r=p*c0+c1; float a=min(r.x*r.x,exp2(-9.28*nv))*r.x+r.y; vec2 ab=vec2(-1.04,1.04)*a+r.zw; return f0*ab.x+ab.y; }
#endif
`;

// Tebeşir dokusu: yüzeyin tepecikleri tozu tutar, çukurlar boş kalır. m = yüzey koordinatı (metre), birikim = 0..1 basınç x temas.
// Dönen: 0..1 örtme. Tane boyu gerçek (0,3 - 2 mm); yakında tane tane, uzakta ortalaması: parlaklık büyütmeyle değişmez, titreme olmaz.
export const tebesir = /* glsl */`
#ifndef TEB_TEBESIR
#define TEB_TEBESIR
float tahtaPuruz(vec2 m){ // yüzeyin mikro yüksekliği, dağılımı düzgün: 0..1 (r > 1-k olan yer yüzeyin k kadarı)
  vec2 p = m*2730.0, f = fract(p); ivec2 k = ivec2(floor(p)); float t = 0.0;                                   // 0,37 mm'lik yuvarlak tepecikler
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 h = rast3(ivec3(k + ivec2(x,y), 11)); vec2 d = vec2(x,y) + h.xy - f; t = max(t, (0.45 + 0.55*h.z)*max(0.0, 1.0 - dot(d,d)*1.6)); }
  return smoothstep(0.22, 0.76, 0.42*t + 0.30*dg2(m*1900.0 + 3.1) + 0.28*dg2(m*520.0 + 7.7)); }
// pk: metre / piksel (dFdx alınamayan yerde elle verilir)
float tebesirOrtP(vec2 m, float birikim, float pk){
  if(birikim < 0.004) return 0.0;
  float K = clamp((log2(max(pk, 1e-7)) + 12.9)/3.3, 0.0, 1.0); K = K*K*(3.0 - 2.0*K);                           // 0: taneler seçilir (0,13 mm/piksel), 1: ortalaması (1,3 mm/piksel)
  float h = K < 0.99 ? mix(tahtaPuruz(m), 0.5, K) : 0.5, g = mix(0.11, 0.5, K);
  return smoothstep(-g, g, birikim - (1.0 - h))*smoothstep(0.0, 0.10, birikim); }
float tebesirOrt(vec2 m, float birikim){ return tebesirOrtP(m, birikim, max(length(dFdx(m)), length(dFdy(m)))); }
#endif
`;
