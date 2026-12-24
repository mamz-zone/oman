// Galaksinin deseni: uzaydaki toz diski ile tahtadaki silgi izi AYNI fonksiyondan çıkar; dönüşteki geçiş buna dayanır.
// p: merkezden uzaklık vektörü, tahta metresi cinsinden (tahtada merkez MERKEZ). Dönen: 0..1 yoğunluk.
export const MERKEZ = [0.35, 1.56], DELIK_R = 0.30, DISK_R = 0.68;
export const desenGLSL = /* glsl */`
#ifndef TEB_DESEN
#define TEB_DESEN
const float DELIK_R = 0.30, KOL_K = 3.1;
// x'te n hücrede bir kapanan değer gürültüsü (0..1): açıda dikiş izi kalmaz
float dgK(vec2 p, int n){ vec2 i = floor(p), f = p - i; f = f*f*(3.0-2.0*f); ivec2 k = ivec2(i); int a = k.x % n; if(a < 0) a += n; int b = a + 1 == n ? 0 : a + 1;
  return mix(mix(rast(ivec2(a,k.y)), rast(ivec2(b,k.y)), f.x), mix(rast(ivec2(a,k.y+1)), rast(ivec2(b,k.y+1)), f.x), f.y); }
// Sarmal kolların yeri; ölçekten bağımsız (log r), içeri doğru sonsuza kadar sürer. l = log(r/DELIK_R), th = açı.
// x: ana kollar, y: ara kollar, z: en yakın kolun sırtından uzaklık (rad, eksi: iç kenar), w: kolla dönen açı
vec4 galaksiKolYeri(float l, float th){
  const float T2 = 0.15915494; float s = th + KOL_K*l;
  float w = dgK(vec2(th*T2*3.0 + 0.4*l, l*1.15 + 3.7), 3) - 0.5, w2 = dgK(vec2(s*T2*13.0, l*3.3 + 1.3), 13) - 0.5;
  float q = s + 0.80*w + 0.34*w2, qm = q - 3.14159265*floor(q/3.14159265 + 0.5);
  return vec4(pow(0.5 + 0.5*cos(2.0*q), 2.3), pow(0.5 + 0.5*cos(2.0*q + 2.35 + 1.9*w), 4.0), qm + 0.16*w2, s);
}
// x: tozun yoğunluğu, y: kolun iç kenarındaki karanlık şerit
vec2 galaksiKol(float l, float th){
  const float T2 = 0.15915494; vec4 k = galaksiKolYeri(l, th);
  float kece = 0.58*dgK(vec2(k.w*T2*84.0, l*2.2 + 5.0), 84) + 0.42*dgK(vec2(k.w*T2*233.0, l*4.5), 233);      // keçenin çizikleri = kolun lifleri
  float tuy = dgK(vec2((th + 6.2*l)*T2*31.0, l*2.6 + 8.0), 31), bz = dgK(vec2(th*T2*17.0, l*2.7 + 21.0), 17);
  float serit = exp(-pow((k.z + 0.40)/(0.10 + 0.07*tuy), 2.0))*smoothstep(0.15, 0.60, bz + 0.25*tuy);
  return vec2((0.12 + 0.86*k.x + 0.24*k.y)*(0.58 + 0.84*kece)*(0.74 + 0.52*tuy)*(1.0 - 0.78*serit), serit*(0.35 + 0.65*max(k.x, k.y)));
}
float galaksiDesen(vec2 p){
  float r = length(p), th = atan(p.y, p.x), l = log(max(r, 0.02)/DELIK_R); if(r < 0.25 || r > 1.3) return 0.0;
  float ic = 0.292 + 0.016*(dgK(vec2(th*0.15915494*11.0, 2.0), 11) - 0.5);                                     // silginin döndüğü yuvarlağın kenarı
  float zarf = smoothstep(ic - 0.008, ic + 0.020, r)*exp(-pow(max(r - 0.35, 0.0)/0.27, 1.5)), sirt = 0.34*exp(-pow((r - ic - 0.024)/0.020, 2.0));
  return clamp(zarf*(galaksiKol(l, th).x + sirt), 0.0, 1.0);
}
#endif
`;
