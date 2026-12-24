// Su: dört ölçekli dalga (kapalı form, her karede küçük döşenebilir dokulara toplanır), ayna geçişinin dikey bulanık piramidi, güneş pulları.
// Dokuda eğimin kendisi ve karesinin ortalaması birlikte durur: uzakta mipmap eğimi ortalarken kaybolan pürüz geri hesaplanır; su kaynamaz.
import * as THREE from 'three';
import { Gecis } from '../../cekirdek/motor.js';
import { DENIZ_Y } from '../../cekirdek/dunya.js';
import { gokGLSL } from '../gok.js';
import { rast } from './arazi.js';
export const SU_Y = DENIZ_Y - 0.03;
const KD = [ // L (m), dalga boyu aralığı, toplam eğim karesi, yön dağılımı, sayı
  { L: 181, a: 11, b: 52, m: 0.00016, s: 3.0, n: 24 }, { L: 41, a: 3.0, b: 11, m: 0.0015, s: 1.8, n: 30 }, { L: 8.3, a: 0.75, b: 3.2, m: 0.0070, s: 1.1, n: 32 }, { L: 1.83, a: 0.17, b: 0.75, m: 0.0076, s: 0.6, n: 30 }];
const RUZGAR = Math.atan2(-0.92, 0.38);

/** سطح الماء: حلقات متدرجة حول الكاميرا بدل مربع واحد عرضه 26 كم.
 *  المربع الواحد يجعل العمق والموضع يتأرجحان من إطار لآخر فيبدو الماء مهتزاً؛ الحلقات تثبّتهما. */
export function suGeo(ic = 0.25, dis = 19000, halka = 96, dilim = 96) {
  const P = [0, 0, 0], I = []; for (let i = 0; i < halka; i++) { const r = ic * Math.pow(dis / ic, i / (halka - 1)); for (let j = 0; j < dilim; j++) { const a = j / dilim * Math.PI * 2; P.push(r * Math.cos(a), 0, r * Math.sin(a)); } }
  const v = (i, j) => 1 + i * dilim + j % dilim; for (let j = 0; j < dilim; j++) I.push(0, v(0, j + 1), v(0, j)); for (let i = 0; i < halka - 1; i++) for (let j = 0; j < dilim; j++) I.push(v(i, j), v(i, j + 1), v(i + 1, j), v(i, j + 1), v(i + 1, j + 1), v(i + 1, j));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g;
}
export class Dalga {
  constructor(r) {
    this.r = r; const R = rast(515); this.rt = []; this.k = KD.map(c => {
      const W = [], k0 = Math.PI * 2 / c.L; let top = 0; for (let i = 0; i < c.n; i++) { let kx, kz, K, w, dene = 0; do { const lam = c.a * Math.pow(c.b / c.a, (i + R()) / c.n), a = RUZGAR + (R() + R() + R() - 1.5) * 2.1 / Math.max(0.5, c.s) * 1.2; K = Math.PI * 2 / lam; kx = Math.round(K * Math.cos(a) / k0); kz = Math.round(K * Math.sin(a) / k0); w = Math.pow(0.5 + 0.5 * Math.cos(a - RUZGAR), c.s) + 0.06; dene++; } while (!kx && !kz && dene < 9); K = Math.hypot(kx, kz) * k0; W.push({ kx, kz, K, w, f: R() * Math.PI * 2, om: Math.sqrt(9.81 * K + 0.000074 * K * K * K) }); top += w; }
      for (const d of W) d.a = Math.sqrt(2 * c.m * d.w / top) / d.K; const hr = Math.sqrt(W.reduce((s, d) => s + d.a * d.a / 2, 0));
      const u = { d: { value: W.map(d => new THREE.Vector4(d.kx * Math.PI * 2, d.kz * Math.PI * 2, d.a, 0)) }, L: { value: c.L }, hr: { value: hr } };
      const g = new Gecis(/* glsl */`precision highp float; in vec2 vUv; out vec4 o; uniform vec4 d[${c.n}]; uniform float L, hr; void main(){ float h = 0.0; vec2 s = vec2(0.0); for(int i=0;i<${c.n};i++){ float f = dot(d[i].xy, vUv) + d[i].w; h += d[i].z*cos(f); s -= d[i].z*sin(f)*d[i].xy/L; } s *= 1.0 + 0.42*clamp(h/hr, -1.6, 2.2); o = vec4(s, h, 0.5*dot(s,s)); }`, u);   // tepeler sivri, çukurlar yayvan
      this.rt.push(new THREE.WebGLRenderTarget(256, 256, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 16 })); return { W, u, g }; }); this.son = NaN;
  }
  ciz(ta) { if (ta === this.son) return; this.son = ta; const P2 = Math.PI * 2; this.k.forEach((c, i) => { c.W.forEach((d, j) => { c.u.d.value[j].w = (d.f - d.om * ta) % P2; }); c.g.ciz(this.r, this.rt[i]); }); }
}
const C = KD.map(c => (1 / c.L).toFixed(6)), DON = [0.0, 0.61, 1.37, 2.31].map(a => `vec2(${Math.cos(a).toFixed(5)},${Math.sin(a).toFixed(5)})`);

/** Ayna geçişi: RT + dikey bulanık piramit */
export class Ayna {
  constructor(r) { this.r = r; this.w = this.h = 0; this.sev = []; this.g = new Gecis(/* glsl */`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; uniform float py, px, yan; void main(){ vec4 s = vec4(0.0); float w = 0.0; for(int i=-5;i<=5;i++){ float f = float(i), a = exp(-f*f/5.4); vec2 u = vUv + vec2(0.0, f*py); vec4 k = min(texture(t, u), vec4(4000.0)); if(any(isnan(k))) k = vec4(0.0); if(yan > 0.5) k = k*0.5 + 0.25*(texture(t, u + vec2(px, 0.0)) + texture(t, u - vec2(px, 0.0))); s += k*a; w += a; } o = s/w; }`, { t: { value: null }, py: { value: 0 }, px: { value: 0 }, yan: { value: 0 } }); }
  boyut(w, h) { if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.rt?.dispose(); this.sev.forEach(x => x.dispose()); const T = (a, b, d) => new THREE.WebGLRenderTarget(Math.max(2, a | 0), Math.max(3, b | 0), { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: d, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.rt = T(w, h, true); this.sev = [T(w, h / 3), T(w, h / 9), T(w / 2, h / 27), T(w / 2, h / 64)]; }
  bulandir() { let on = this.rt; this.sev.forEach((s, i) => { const u = this.g.u; u.t.value = on.texture; u.py.value = 1 / on.height; u.px.value = 1.2 / on.width; u.yan.value = i > 1 ? 1 : 0; this.g.ciz(this.r, s); on = s; }); }
}

/** Su yüzeyi malzemesi. ortak: bogaz.js'in ortak uniformları; tekne: iz için [x, z, yön, hız] */
export function suMalzemesi(b, ortak, dalga, ayna, sdf) {
  const u = { ...ortak, d0: { value: dalga.rt[0].texture }, d1: { value: dalga.rt[1].texture }, d2: { value: dalga.rt[2].texture }, d3: { value: dalga.rt[3].texture }, a0: { value: null }, a1: { value: null }, a2: { value: null }, a3: { value: null }, a4: { value: null }, uSdf: { value: sdf.doku }, uSdfK: { value: sdf.k }, uEkran: b.U.uEkran, uAynaVar: { value: 1 }, uIz: { value: Array.from({ length: 4 }, () => new THREE.Vector4(1e6, 1e6, 0, 0)) }, uIzB: { value: Array.from({ length: 4 }, () => new THREE.Vector4(10, 60, 0, 0)) } };
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: `out vec3 wp; void main(){ vec4 w = modelMatrix*vec4(position, 1.0); wp = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`precision highp float; precision highp int; in vec3 wp; out vec4 o; uniform vec3 uKam; uniform float uTa, uPiksel, uAynaVar; uniform vec2 uEkran; uniform mat4 projectionMatrix; uniform highp sampler2D d0, d1, d2, d3, a0, a1, a2, a3, a4, uSdf, uBulut; uniform vec4 uSdfK, uIz[4], uIzB[4]; ${gokGLSL}
      const float DY = ${SU_Y.toFixed(3)};
      vec2 don(vec2 p, vec2 c){ return vec2(c.x*p.x - c.y*p.y, c.y*p.x + c.x*p.y); } vec2 ger(vec2 p, vec2 c){ return vec2(c.x*p.x + c.y*p.y, -c.y*p.x + c.x*p.y); }
      float h1(vec2 p){ uvec2 q = uvec2(ivec2(floor(p)) + 1048576); q = q*1664525u + 1013904223u; q.x += q.y*1664525u; q.y += q.x*1664525u; q ^= q >> 16u; q.x += q.y*1664525u; q ^= q >> 16u; return float(q.x)*(1.0/4294967295.0); }
      float yuk(vec2 p){ return textureLod(d0, don(p, ${DON[0]})*${C[0]}, 0.0).z + textureLod(d1, don(p, ${DON[1]})*${C[1]}, 0.0).z + textureLod(d2, don(p, ${DON[2]})*${C[2]}, 1.0).z; }
      float kiyiUz(vec2 p){ return -texture(uSdf, (p - uSdfK.xy)*uSdfK.zw).r; }
      vec4 ayna(vec2 uv, float l){ uv = clamp(uv, vec2(0.002), vec2(0.998)); if(l < 1.0){ vec4 k = texture(a0, uv); if(any(isnan(k))) k = vec4(0.0); return mix(k, texture(a1, uv), l); } if(l < 2.0) return mix(texture(a1, uv), texture(a2, uv), l - 1.0); if(l < 3.0) return mix(texture(a2, uv), texture(a3, uv), l - 2.0); return mix(texture(a3, uv), texture(a4, uv), min(l - 3.0, 1.0)); }
      void main(){
        vec3 g = wp - uKam; float d = length(g); vec3 e = g/d; vec2 p = wp.xz, tx = dFdx(wp.xz), ty = dFdy(wp.xz);   // türev düz yüzeyden: tepelerde sıçrama çizgisi olmasın
        // yakında dalganın kendisi: bakış ışını yükseklik alanına yürütülür (tepeler çukuru örter)
        if(d < 110.0 && -e.y > 0.004){ float H = 0.22, t = d - H/(-e.y), dt = 2.0*H/(-e.y)/10.0; dt = min(dt, 3.0); t = max(t, 0.5); float on = uKam.y + e.y*t - DY - yuk(uKam.xz + e.xz*t); for(int i=0;i<12;i++){ float t2 = t + dt, f = uKam.y + e.y*t2 - DY - yuk(uKam.xz + e.xz*t2); if(f < 0.0){ t += dt*on/max(on - f, 1e-4); break; } on = f; t = t2; } vec2 q = uKam.xz + e.xz*t; p = mix(q, p, smoothstep(70.0, 110.0, d)); }
        // rüzgar yamaları ve akıntı şeritleri: kimi yer pürüzlü, kimi yer ayna
        float y1 = textureGrad(uBulut, p/1250.0 + vec2(0.0004, -0.0011)*uTa, tx/1250.0, ty/1250.0).b, y2 = textureGrad(uBulut, vec2(p.x/210.0 + 0.25*sin(p.y/330.0), p.y/1700.0) + vec2(0.0, 0.0006*uTa), tx/vec2(210.0, 1700.0), ty/vec2(210.0, 1700.0)).g, y3 = textureGrad(uBulut, p/160.0 + 0.4, tx/160.0, ty/160.0).b;
        float ru = clamp(0.95 + 1.5*(y1 - 0.5) + 0.75*(y3 - 0.5), 0.25, 1.6)*mix(0.42, 1.0, smoothstep(0.30, 0.58, y2)), k2 = ru, k3 = ru*ru*0.9 + 0.1;
        vec4 A = textureGrad(d0, don(p, ${DON[0]})*${C[0]}, don(tx, ${DON[0]})*${C[0]}, don(ty, ${DON[0]})*${C[0]}), B = textureGrad(d1, don(p, ${DON[1]})*${C[1]}, don(tx, ${DON[1]})*${C[1]}, don(ty, ${DON[1]})*${C[1]}), D = textureGrad(d2, don(p, ${DON[2]})*${C[2]}, don(tx, ${DON[2]})*${C[2]}, don(ty, ${DON[2]})*${C[2]}), E = textureGrad(d3, don(p, ${DON[3]})*${C[3]}, don(tx, ${DON[3]})*${C[3]}, don(ty, ${DON[3]})*${C[3]});
        vec2 s = ger(A.xy, ${DON[0]}) + ger(B.xy, ${DON[1]})*(0.55 + 0.45*ru) + ger(D.xy, ${DON[2]})*k2 + ger(E.xy, ${DON[3]})*k3*0.55;
        float vr = max(0.0, A.w - 0.5*dot(A.xy, A.xy)) + max(0.0, B.w - 0.5*dot(B.xy, B.xy))*(0.55 + 0.45*ru)*(0.55 + 0.45*ru) + max(0.0, D.w - 0.5*dot(D.xy, D.xy))*k2*k2 + max(0.0, E.w - 0.3025*0.5*dot(E.xy, E.xy))*k3*k3 + 0.00045;
        // teknelerin izi: köpük ve V dalgası
        float kop = 0.0; for(int i=0;i<4;i++){ vec4 T = uIz[i], Q = uIzB[i]; if(T.w <= 0.01) continue; vec2 r = p - T.xy, yn = vec2(cos(T.z), sin(T.z)); float ar = -dot(r, yn), yq = dot(r, vec2(-yn.y, yn.x)); if(ar < -Q.y*0.6 || ar > 900.0 || abs(yq) > 0.42*ar + 40.0) continue; float ge = Q.x*0.5 + 0.055*max(ar, 0.0) + 0.6*sqrt(max(ar, 0.0)), ya = abs(yq);
          float iz = (1.0 - smoothstep(ge*0.45, ge, ya))*smoothstep(-Q.y*0.42, 6.0 - Q.y*0.30, ar)*exp(-max(ar, 0.0)/(46.0*T.w)), n1 = texture(uBulut, r/19.0).a, n2 = texture(uBulut, vec2(ar/60.0, yq/9.0)).r; kop += iz*smoothstep(0.38 + 0.35*smoothstep(0.0, 260.0, ar), 0.86, 0.55*n1 + 0.55*n2 + 0.25*exp(-max(ar, 0.0)/30.0));
          float kv = abs(ya - 0.33*(ar + Q.y*0.45)), wv = exp(-kv*kv/(2.0 + 0.012*max(ar, 0.0)*4.0))*exp(-max(ar, 0.0)/330.0)*step(-Q.y*0.45, ar); s += vec2(-yn.y, yn.x)*sign(yq)*wv*0.17*sin((ya - 0.33*ar)*1.1 + 0.6); float sl = (1.0 - smoothstep(ge*0.7, ge*1.25, ya))*step(0.0, ar)*exp(-max(ar, 0.0)/420.0); s *= 1.0 - 0.55*sl; vr *= 1.0 - 0.70*sl; }
        float sg = sqrt(vr); vec3 v = -e, n = normalize(vec3(-s.x, 1.0, -s.y)); float al = max(v.y, 0.0005), nv = max(dot(n, v), 0.012);
        vec3 r = reflect(-v, n); r.y = abs(r.y);
        // sıyıran bakışta yalnız bize dönük yüzler görünür: yansıyan yön yukarı kayar
        float kay = 1.25*sg*exp(-al/(1.6*sg + 1e-4)); vec3 rg = normalize(vec3(r.x, r.y + 2.0*kay, r.z)); float sgT = sqrt(vr + 0.0001);
        float F = 0.02 + 0.98*pow(clamp(1.0 - nv, 0.0, 1.0), 5.0*exp(-2.69*sgT))/(1.0 + 22.7*pow(sgT, 1.5));
        vec3 gk = gokRengi(rg); vec3 yans = gk;
        if(uAynaVar > 0.5){ // kıyının ve ışıkların yansıması
          vec2 az = normalize(e.xz); float t = 0.0; for(int i=0;i<6;i++) t += max(kiyiUz(p + az*t), 5.0); float k = clamp(t/(d + t), 0.0, 1.0);
          vec2 uv0 = gl_FragCoord.xy/uEkran; vec4 q = projectionMatrix*viewMatrix*vec4(uKam + vec3(r.x, -r.y, r.z)*1000.0, 1.0); vec2 uv1 = q.w > 0.0 ? q.xy/q.w*0.5 + 0.5 : uv0; vec2 dv = clamp((uv1 - uv0)*k, vec2(-0.35), vec2(0.6)); vec4 nd = projectionMatrix*viewMatrix*vec4(uKam + vec3(e.x, -1e3, e.z), 1.0); vec2 yn = vec2(0.0, 1.0); { vec2 a = nd.xy/nd.w*0.5 + 0.5; if(nd.w > 0.0){ yn = normalize((uv0 - a)*vec2(uEkran.x/uEkran.y, 1.0)); yn.x *= uEkran.y/uEkran.x; } }
          float sv = sg*k*projectionMatrix[1][1]; // yüksekliğe oranla dikey yayılma
          vec4 top = vec4(0.0); float wt = 0.0, ara = 0.56*sv, px = ara*uEkran.y*0.5, l = clamp(log(max(px*0.62, 1.0)/1.0)/log(3.0), 0.0, 4.0); vec2 uvb = uv0 + dv;
          for(int i=-3;i<=5;i++){ float x = float(i)*0.56, w = exp(-0.5*x*x)*max(al + 0.5*x*sg*2.0*0.5 + 0.35*sg, 0.0); top += ayna(uvb + yn*x*sv, l)*w; wt += w; }
          top /= max(wt, 1e-6); yans = top.rgb + gk*(1.0 - clamp(top.a, 0.0, 1.0)); }
        vec3 ort = gokOrtami(vec3(0.0, 1.0, 0.0)), dip = vec3(0.010, 0.034, 0.031)*(ort*1.6 + gunesIsigi()*max(uGunes.y, 0.0)*0.12) + smoothstep(0.7, 1.0, uGece)*vec3(0.0022, 0.0036, 0.0030);
        vec3 c = mix(dip, yans, F);
        // güneş pulları: ortalama parlaklık eğim dağılımından gelir; pul gürültüsü onu koruyarak tek tek parlayan yüzlere böler
        if(uGece < 0.6){ vec3 L = gunesIsigi(); vec3 hv = normalize(v + uGunes); vec2 sh = -hv.xz/max(hv.y, 1e-3), dl = sh - s; float vt = vr*0.80 + 0.0010, q2 = dot(dl, dl)/(2.0*vt), P = exp(-q2)/(6.2832*vt), P2 = 0.020/(pow(1.0 + q2/3.4, 2.1)*vt*6.2832);
          float uzk = smoothstep(25.0, 260.0, d); vec2 hu = vec2(atan(g.x, -g.z)/(uPiksel*1.5), al/(uPiksel*1.15)); float pul = 0.0; for(int j=0;j<2;j++){ vec2 h0 = hu/(1.0 + 1.3*float(j)) + float(j)*37.0, c0 = floor(h0); float z = uTa*(5.0 + 2.0*float(j)) + h1(c0 + 17.0)*13.0, i0 = floor(z), w0 = z - i0, r0 = mix(h1(c0 + i0*vec2(131.0, 57.0)), h1(c0 + (i0 + 1.0)*vec2(131.0, 57.0)), smoothstep(0.15, 0.85, w0)); vec2 f0 = fract(h0) - 0.5; pul += pow(r0, 11.0)*(1.0 - smoothstep(0.15, 0.62, length(f0)))*(j == 0 ? 17.0 : 10.0); }
          float Pt = P*mix(1.0, 0.22 + 0.80*pul, uzk*0.92) + P2*mix(0.12, pul*1.15, uzk), vh = max(dot(v, hv), 0.0), Fh = 0.02 + 0.98*pow(clamp(1.0 - vh, 0.0, 1.0), 5.0); float hy = max(hv.y, 0.05); hy *= hy;
          vec3 gp = L*vec3(1.0, 0.86, 0.66)*Fh*Pt/(4.0*hy*hy*max(al + 0.42*sqrt(vt), 0.035))*0.16*step(-0.02, uGunes.y); c += gp/(1.0 + 0.030*max(gp.r, gp.g)); }
        // köpük
        kop = clamp(kop, 0.0, 1.0); c = mix(c, vec3(0.62)*(ort*1.1 + gunesIsigi()*max(uGunes.y, 0.02)*0.32) + 0.10*yans + smoothstep(0.6, 0.9, uGece)*vec3(0.030, 0.030, 0.026), kop*0.85);
        o = vec4(sis(c, uKam, wp), 1.0);
      }` });
  return { m, u };
}
