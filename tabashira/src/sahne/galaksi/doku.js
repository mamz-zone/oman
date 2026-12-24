// Açılışta bir kez üretilen dokular: log-kutup galaksi deseni (yoğunluk, şerit, merkez ışığı, yumru) ve bağımsız satırlı çizik gürültüsü.
import * as THREE from 'three';
import { Gecis } from '../../cekirdek/motor.js';
import * as G from '../../cekirdek/glsl.js';
import { desenGLSL } from '../../cekirdek/desen.js';
export const LA = Math.log(0.20 / 0.30), LB = Math.log(17 / 0.30);          // dokunun log yarıçap aralığı

/** Log-kutup desen dokusu: x = açı/2pi (sarar), y = (l-LA)/(LB-LA). r: yoğunluk/1.7, g: karanlık şerit, b: merkezden gelen ışık (kabartı ve gölge), a: yumru */
export function desenDokusu(r, en = 4096, boy = 2048) {
  const rt = () => { const t = new THREE.WebGLRenderTarget(en, boy, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8 }); t.texture.wrapS = THREE.RepeatWrapping; return t; };
  const a = rt(), s = rt(), bas = `precision highp float; precision highp int; in vec2 vUv; out vec4 o; const float LA = ${LA.toFixed(6)}, LB = ${LB.toFixed(6)};`;
  new Gecis(`${bas} ${G.gurultu} ${desenGLSL}
    float fbK(vec2 p, int n, int ok, float g){ float s = 0.0, a = 0.5, t = 0.0; for(int i=0;i<ok;i++){ s += a*dgK(p, n); t += a; p = p*2.0 + vec2(0.0, 17.3); n *= 2; a *= g; } return s/t; }
    void main(){ const float T2 = 0.15915494; float l = mix(LA, LB, vUv.y), th = vUv.x*6.2831853; vec4 K = galaksiKolYeri(l, th); float s = K.w;
      // kollar tahtadakiyle aynı yerde; uzayda yakından bakılınca görünen ince yapı: kıvrılan bulutlar, kola yatık karanlık damarlar, mahmuzlar, parlak düğümler
      vec2 p = vec2(s*T2*18.0, l*2.9), w = vec2(fbK(p, 18, 5, 0.55), fbK(p + vec2(0.0, 57.0), 18, 5, 0.55)) - 0.5; vec2 p2 = p + w*vec2(1.5, 2.1);
      float c1 = fbK(p2 + vec2(0.0, 9.0), 18, 9, 0.68), c2 = fbK(vec2((th + 5.4*l)*T2*16.0, l*2.0 + 140.0) + w*1.8, 16, 9, 0.66), c3 = fbK(vec2((th + 1.0*l)*T2*26.0, l*4.2 + 200.0) + w*1.4, 26, 8, 0.66);
      float damar = pow(1.0 - abs(2.0*c2 - 1.0), 6.0), mahmuz = pow(1.0 - abs(2.0*c3 - 1.0), 8.0), kol = K.x, serit = exp(-pow((K.z + 0.38 + 1.3*(c1 - 0.5))/0.115, 2.0))*smoothstep(0.30, 0.52, c3 + 0.10);
      float dust = clamp(serit*1.1*(0.4 + 0.6*max(kol, K.y)) + 0.75*damar*(0.25 + 0.75*kol) + 0.60*mahmuz*smoothstep(0.1, 0.5, kol), 0.0, 1.0);
      float y = (0.014 + 1.35*pow(kol, 1.35) + 0.20*K.y)*exp(8.0*(c1 - 0.5))*(1.0 - 0.86*dust);
      float dg = dgK(p2*vec2(9.0, 9.0) + vec2(0.0, 3.0), 162), d3 = dgK(p2*vec2(24.0, 24.0) + vec2(0.0, 7.0), 432), dugum = (smoothstep(0.80, 0.97, dg)*0.75 + smoothstep(0.80, 0.97, d3)*0.65)*smoothstep(0.30, 0.85, kol)*smoothstep(0.46, 0.64, c1)*(1.0 - dust);
      o = vec4(sqrt(clamp(y/3.0, 0.0, 1.0)), dust, clamp(dugum, 0.0, 1.0), 1.0); }`).ciz(r, a);
  new Gecis(`${bas} uniform sampler2D t; void main(){ vec4 k = texture(t, vUv); float dl = 1.0/(LB - LA), tau = 0.0;
    for(int i=1;i<=34;i++){ float d = float(i)*0.026; tau += (textureLod(t, vUv - vec2(0.0, d*dl), 2.0).r*1.5 + textureLod(t, vUv - vec2(0.0, d*dl), 1.0).g*1.2)*0.026*exp(-d*1.4); }
    float e = 0.0045*dl, h1 = textureLod(t, vUv + vec2(0.0, e), 0.6).r, h2 = textureLod(t, vUv - vec2(0.0, e), 0.6).r, e2 = 0.030*dl, k1 = textureLod(t, vUv + vec2(0.0, e2), 2.6).r, k2 = textureLod(t, vUv - vec2(0.0, e2), 2.6).r;
    float isik = (0.22 + 0.78*exp(-2.1*tau))*max(0.12, 1.0 + 2.4*(h1 - h2) + 2.0*(k1 - k2)); o = vec4(k.r, k.g, clamp(isik*0.5, 0.0, 1.0), k.b); }`, { t: { value: a.texture } }).ciz(r, s);
  a.dispose(); r.setRenderTarget(null); return s.texture;
}

/** Tahtadaki galaksi izinin yoğunluğu, disk düzleminde -1.25..1.25 m karede (r kanalı). Tahtanın dışına taşan yer buradan, içi tahtanın kendi dokusundan okunur. */
export const IZ_YARI = 1.25;
export function izDokusu(r, n = 2048) {
  const t = new THREE.WebGLRenderTarget(n, n, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  new Gecis(`precision highp float; precision highp int; in vec2 vUv; out vec4 o; ${G.gurultu} ${desenGLSL} void main(){ o = vec4(galaksiDesen((vUv*2.0 - 1.0)*${IZ_YARI.toFixed(3)}), 0.0, 0.0, 1.0); }`).ciz(r, t); r.setRenderTarget(null); return t.texture;
}

/** 1024 bağımsız satır; her satır açı boyunca tek boyutlu gürültü. r: ince tane, g: orta çizik, b: uzun çizik. Dağılım düzdür (0..1): eşik = kaplama oranı. */
export function satirDokusu(rastgele, n = 1024) {
  const R = rastgele(77), d = new Uint8Array(n * n * 4), x = new Float32Array(n), y = new Float32Array(n), kutu = (a, b, w) => { let s = 0; for (let i = -w; i <= w; i++) s += a[(i + n) % n]; for (let i = 0; i < n; i++) { b[i] = s; s += a[(i + w + 1) % n] - a[(i - w + n) % n]; } };
  for (let s = 0; s < n; s++) [[1, 1], [2, 5], [2, 24], [1, 0]].forEach(([tur, w], c) => {
    for (let i = 0; i < n; i++) x[i] = R(); for (let k = 0; k < tur && w; k++) { kutu(x, y, w); x.set(y); }
    let o = 0, v = 0; for (let i = 0; i < n; i++) o += x[i]; o /= n; for (let i = 0; i < n; i++) v += (x[i] - o) ** 2; v = Math.sqrt(v / n);
    for (let i = 0; i < n; i++) d[(s * n + i) * 4 + c] = w ? 255 / (1 + Math.exp(-1.702 * (x[i] - o) / v)) : 255 * x[i];
  });
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
