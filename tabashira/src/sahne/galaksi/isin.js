// Schwarzschild ışınları. Her ışın bir düzlemde kalır; u = rs/r eğrisi yalnız e = rs/b değerine bağlıdır, onun için tek tablo bütün kameralara yeter.
// Tablo bir kez CPU'da çözülür: F'' = 1.5 e F^2 - F  (F = u/e, F(0)=0, F'(0)=1; düz uzayda F = sin fi).
import * as THREE from 'three';
import { Gecis } from '../../cekirdek/motor.js';
const MU = 4 / 27, L0 = 12, N = 512, M = 640, FM = 10;

export function isinTablosu() {
  const W = 2 * N, d = new Float32Array(W * M * 2), alt = 4, h = FM / (M - 1) / alt;
  for (let i = 0; i < W; i++) {
    const sac = i >= N, t = (i % N) / (N - 1), L = L0 * t * t, e = Math.sqrt(sac ? MU * (1 - Math.exp(-L)) : t === 0 ? 1e8 : MU / (1 - Math.exp(-L)));
    let F = 0, V = 1, son = 100, yut = false; const iv = f => 1.5 * e * f * f - f;
    for (let j = 0; j < M; j++) {
      const fi = j * FM / (M - 1), k = (j * W + i) * 2; d[k] = (yut ? 1.02 / e : F) - Math.sin(fi);
      for (let s = 0; s < alt && !yut; s++) {
        const a1 = iv(F), v2 = V + a1 * h / 2, a2 = iv(F + V * h / 2), v3 = V + a2 * h / 2, a3 = iv(F + v2 * h / 2), v4 = V + a3 * h, a4 = iv(F + v3 * h), F1 = F + h / 6 * (V + 2 * v2 + 2 * v3 + v4), V1 = V + h / 6 * (a1 + 2 * a2 + 2 * a3 + a4);
        if (son === 100 && F1 < 0 && fi > 0.5) son = fi + s * h + h * F / Math.max(1e-12, F - F1); F = F1; V = V1; if (e * F >= 1 || !isFinite(F)) yut = true;
      }
    }
    for (let j = 0; j < M; j++) d[(j * W + i) * 2 + 1] = son;
  }
  const x = new THREE.DataTexture(d, W, M, THREE.RGFormat, THREE.FloatType); x.minFilter = x.magFilter = THREE.LinearFilter; x.wrapS = x.wrapT = THREE.ClampToEdgeWrapping; x.generateMipmaps = false; x.needsUpdate = true; return x;
}

/** GLSL: jKolon(e2) -> tablo sütunu, jOku(sütun, fi) -> (F - sin fi, kaçış açısı), jFi(...) -> kameranın yörüngedeki açısı */
export const isinGLSL = /* glsl */`
#ifndef TEB_ISIN
#define TEB_ISIN
uniform highp sampler2D jTab;
const float J_MU = 0.14814814815, J_L = ${L0.toFixed(1)}, J_N = ${N.toFixed(1)}, J_M = ${M.toFixed(1)}, J_F = ${FM.toFixed(1)}, J_PI = 3.14159265359;
float jKolon(float e2){ float q, s; if(e2 > J_MU){ q = J_MU/e2; s = 0.5; } else { q = e2/J_MU; s = J_N + 0.5; }
  float L = q < 0.02 ? q*(1.0 + q*(0.5 + q*0.3333)) : -log(max(1.0 - q, 1e-9)); return (s + min(sqrt(L/J_L), 1.0)*(J_N - 1.0))/(2.0*J_N); }
vec2 jOku(float x, float fi){ return textureLod(jTab, vec2(x, (clamp(fi/J_F, 0.0, 1.0)*(J_M - 1.0) + 0.5)/J_M), 0.0).xy; }
// al: ışının kara deliğe yönle açısı (al < pi/2), kap = uc*sqrt(1-uc), uc = rs/D
float jFi(float al, float sa, float ca, float e){ return al + e*(1.0 - ca) + 0.9375*e*e*(al - sa*ca); }
// ışın df açı sonra hangi yarıçapta: 0 yutuldu, 1e9 kaçtı
float jYari(float al, float df, float D, float rs){ float sa = max(sin(al), 1e-6), ca = cos(al), uc = rs/D, k1 = sqrt(1.0 - uc), e = uc*k1/sa, fi = jFi(al, sa, ca, e) + df; vec2 t = jOku(jKolon(e*e), fi);
  if(fi >= t.y) return 1e9; float F = sin(fi) + t.x; if(F <= 1e-6) return 1e9; float r = D*sa/(k1*F); return r <= rs*1.001 ? 0.0 : r; }
#endif
`;

/** Tanecikler için ters tablo: (r/(r+D), kamera ile tane arasındaki açı) -> (birinci görüntünün sapması, ikinci görüntünün açısı, büyütmeleri) */
export class TersTablo {
  constructor(tab, n = 256) {
    this.n = n; this.rt = new THREE.WebGLRenderTarget(n, n, { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }); this.son = '';
    this.g = new Gecis(/* glsl */`precision highp float; in vec2 vUv; out vec4 o; uniform float uD, uRs; ${isinGLSL}
      float coz(float rp, float df){ float a = 0.0, b = 1.5707; for(int i=0;i<19;i++){ float m = 0.5*(a+b); if(jYari(m, df, uD, uRs) < rp) a = m; else b = m; } return 0.5*(a+b); }
      float duz(float rp, float df){ return atan(rp*sin(df), uD - rp*cos(df)); }
      void main(){ vec2 q = clamp((vUv*${n.toFixed(1)} - 0.5)/${(n - 1).toFixed(1)}, vec2(0.0004, 0.0015), vec2(0.9998, 0.9985)); float rp = uD*q.x/(1.0 - q.x), df = q.y*J_PI, h = 0.012;
        float a = coz(rp, df), f = duz(rp, df), a1 = coz(rp, df - h), a2 = coz(rp, df + h), f1 = duz(rp, df - h), f2 = duz(rp, df + h); float g = 1.0 - smoothstep(0.85, 1.30, f);
        float b = coz(rp, 2.0*J_PI - df), b1 = coz(rp, 2.0*J_PI - df - h), b2 = coz(rp, 2.0*J_PI - df + h); float pay = max(abs(sin(f)*(f1 - f2)), 1e-9);
        o = vec4((a - f)*g, b, mix(1.0, clamp(sin(a)*(a1 - a2)/pay, 0.02, 9.0), g), clamp(sin(b)*(b1 - b2)/pay, 0.0, 9.0)); }`, { jTab: { value: tab }, uD: { value: 1 }, uRs: { value: 0.1 } });
  }
  guncelle(r, D, rs) { const k = D.toFixed(5) + ' ' + rs.toFixed(6); if (k === this.son) return; this.son = k; this.g.u.uD.value = D; this.g.u.uRs.value = Math.max(rs, 1e-7); this.g.ciz(r, this.rt); r.setRenderTarget(null); }
}
