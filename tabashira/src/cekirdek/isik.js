// Sınıfın ışığı. Güneş: pencere kasası, kanat ve açık kanat analitik (uzaklıkla yumuşayan yarı gölge), eşya ve çerçeve gölge haritasıyla.
// Ortam: Cycles'ta pişmiş ışık sondaları (gök ve güneş sekmesi ayrı), altı yönlü. Tahta, tebeşir, toz, yazı: hepsi aynı ışığı alır.
import * as THREE from 'three';
import { GUNES, SINIF, PENCERE } from './dunya.js';
import sonda from '../../varlik/sonda.bin';
const F = x => (Math.abs(x) < 1e-9 ? 0 : x).toFixed(5), DM = new THREE.Vector3(12.4, 6.4, 28);   // gölge haritasının gerçek boyu (m)
// Doğramanın kesitleri (bake/model.py ile aynı): güneş eğik geldiği için her açıklık kalınlık kadar daralır.
export const DOGRAMA = (() => {
  const xr = -4.18, kz = GUNES.z / -GUNES.x, ky = GUNES.y / -GUNES.x, y0 = PENCERE.y0, y1 = PENCERE.y1, L = (v, xb) => v + kz * (xb - xr), H = (v, xa) => v - kz * (xr - xa), Ly = (v, xb) => v + ky * (xb - xr), Hy = (v, xa) => v - ky * (xr - xa);
  return { xr, a: [Math.max(L(0, -4), L(0.055, -4.155), L(0.113, -4.14)), Math.min(H(0.965, -4.25), H(0.907, -4.20))], b: [Math.max(L(1.035, -4.155), L(1.093, -4.14)), Math.min(H(2, -4.35), H(1.945, -4.25), H(1.887, -4.20))],
    c: [Math.max(Ly(y0, -3.955), Ly(y0 + 0.057, -4.14)), Math.min(Hy(2.15, -4.25), Hy(2.092, -4.20))], d: [Math.max(Ly(2.21, -4.155), Ly(2.258, -4.14)), Math.min(Hy(y1, -4.35), Hy(2.695, -4.25), Hy(2.647, -4.20))],
    ao: [Math.max(L(0, -4), L(0.055, -4.155)), H(0.965, -4.25)], co: [Ly(y0, -3.955), Hy(2.15, -4.25)] };
})();
/** Kirli cam: geçirgenlik (R) ve is (G). z 1.6..8.8, y 0.95..2.75. Eski camın dalgası, yağmur izi, silinmiş köşe. */
function camDoku() {
  const W = 1024, Y = 256, d = new Uint8Array(W * Y * 4), rn = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
  const g = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (rn(i, j) * (1 - u) + rn(i + 1, j) * u) * (1 - v) + (rn(i, j + 1) * (1 - u) + rn(i + 1, j + 1) * u) * v; };
  for (let j = 0; j < Y; j++) for (let i = 0; i < W; i++) {
    const z = i / W * 7.2, y = j / Y * 1.8, k = Math.floor(z / 2.6), bol = k * 4 + (z - k * 2.6 > 1 ? 1 : 0) + (y > 1.23 ? 2 : 0), o = rn(bol, 91) * 40;
    const dalga = (g(z * 1.1 + o, y * 17 + 2.2 * g(z * 0.9 + o, y * 1.5)) - 0.5) * 0.17 + (g(z * 3.1 + o, y * 36 + o) - 0.5) * 0.10 + (g(z * 14 + o, y * 2.0) - 0.5) * 0.05;
    const iz = Math.pow(g(z * 55 + o, y * 0.9 + 0.3 * g(z * 9, y * 3)), 6), bulut = g(z * 2.3 + o, y * 2.6 + 7) * 0.6 + g(z * 6.1 + o, y * 7.3 + 3) * 0.4, zy = z - k * 2.6 - (z - k * 2.6 > 1 ? 1 : 0), ky = Math.min(zy - 0.06, 0.94 - zy, y > 1.23 ? y - 1.27 : y, 1.76 - y), kose = Math.exp(-Math.max(0, ky) / 0.07);
    const is = Math.min(1, 0.20 + 0.55 * Math.pow(bulut, 2.2) + 0.40 * iz + 0.55 * kose * (0.4 + 0.6 * g(z * 11, y * 11))), t = (1 + dalga) * (0.93 + 0.05 * rn(bol, 5) - 0.20 * is);
    const q = (j * W + i) * 4; d[q] = Math.max(0, Math.min(255, t / 1.25 * 255)); d[q + 1] = is * 255; d[q + 2] = 0; d[q + 3] = 255;
  }
  const t = new THREE.DataTexture(d, W, Y, THREE.RGBAFormat, THREE.UnsignedByteType); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t;
}
/** Avludaki çıplak ağacın gölgesi: x=-13 düzleminde z 6..16, y 1.5..6.5. r kalın dallar, g ince dallar. Güneş diski kadar yumuşatılmış. */
function dalDoku() {
  const W = 1024, H = 512, px = W / 10, k = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.strokeStyle = '#fff'; g.lineCap = 'round'; return g; }); let t = 90210; const r = (a = 0, b = 1) => { t = (t * 16807) % 2147483647; return a + (b - a) * t / 2147483647; };
  const dal = (x, y, a, L, w, d) => { const n = 5; let px0 = x, py0 = y; for (let i = 0; i < n; i++) { a += r(-0.13, 0.13) + (Math.PI / 2 - a) * 0.03; const x2 = px0 + Math.cos(a) * L / n, y2 = py0 + Math.sin(a) * L / n, wi = w * (1 - 0.35 * i / n), g = k[wi > 0.022 ? 0 : 1]; g.lineWidth = Math.max(0.8, wi * px); g.beginPath(); g.moveTo((px0 - 6) * px, H - (py0 - 1.5) * px); g.lineTo((x2 - 6) * px, H - (y2 - 1.5) * px); g.stroke(); px0 = x2; py0 = y2; if (d > 0 && i > 0 && r() < 0.42) dal(px0, py0, a + (r() < 0.5 ? -1 : 1) * r(0.45, 0.95), L * r(0.42, 0.62), wi * r(0.38, 0.55), d - 1); } if (d > 0) { const e = r(0.22, 0.42); dal(px0, py0, a + e, L * r(0.66, 0.80), w * 0.66 * 0.82, d - 1); dal(px0, py0, a - e * r(0.8, 1.3), L * r(0.62, 0.76), w * 0.66 * 0.74, d - 1); } };
  dal(11.9, -0.6, 1.62, 1.7, 0.21, 7); dal(11.7, 0.7, 2.35, 1.9, 0.13, 6); const bl = document.createElement('canvas'); bl.width = W; bl.height = H; const g = bl.getContext('2d', { willReadFrequently: true }), al = (c, b) => { g.filter = `blur(${b}px)`; g.drawImage(c.canvas, 0, 0); g.filter = 'none'; return g.getImageData(0, 0, W, H).data; }, A = al(k[0], 5.5).slice(), B = al(k[1], 6.5).slice(), o = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = (y * W + x) * 4, e = ((H - 1 - y) * W + x) * 4, kn = Math.min(1, Math.min(x, W - 1 - x, y, H - 1 - y) / 24); o[e] = A[s] * kn; o[e + 1] = Math.min(255, B[s] * 1.5) * kn; o[e + 3] = 255; }
  const q = new THREE.DataTexture(o, W, H, THREE.RGBAFormat, THREE.UnsignedByteType); q.minFilter = q.magFilter = THREE.LinearFilter; q.wrapS = q.wrapT = THREE.ClampToEdgeWrapping; q.needsUpdate = true; return q;
}
export class Isik {
  constructor(r) {
    this.r = r; const n = 4096; this.n = n; const d = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
    this.rt = new THREE.WebGLRenderTarget(n, n, { depthTexture: d, format: THREE.RedFormat, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); this.kam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 40); this.sahne = new THREE.Scene(); this.sahne.matrixWorldAutoUpdate = false;
    this.m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: `void main(){ vec4 p = vec4(position,1.0);\n#ifdef USE_INSTANCING\n p = instanceMatrix*p;\n#endif\n gl_Position = projectionMatrix*viewMatrix*modelMatrix*p; }`, fragmentShader: `precision highp float; out vec4 o; void main(){ o = vec4(gl_FragCoord.z,0.0,0.0,1.0); }`, side: THREE.DoubleSide });
    const ab = sonda.buffer.slice(sonda.byteOffset, sonda.byteOffset + sonda.byteLength), s = new THREE.Data3DTexture(new Uint16Array(ab), 17, 96, 20); s.format = THREE.RGBAFormat; s.type = THREE.HalfFloatType; s.minFilter = s.magFilter = THREE.LinearFilter; s.wrapS = s.wrapT = s.wrapR = THREE.ClampToEdgeWrapping; s.generateMipmaps = false; s.unpackAlignment = 1; s.needsUpdate = true;
    this.U = { gGolge: { value: d }, gDerin: { value: this.rt.texture }, gSonda: { value: s }, gCam: { value: camDoku() }, gDal: { value: dalDoku() }, gSalin: { value: new THREE.Vector4() }, gMat: { value: new THREE.Matrix4() }, gYon: { value: GUNES.clone() }, gRenk: { value: new THREE.Vector3(9.5, 6.6, 3.9) }, gOrtam: { value: 1 }, gGun: { value: 1 }, gYum: { value: 2.0 }, gGok: { value: new THREE.Vector3(3.2, 4.0, 5.1) }, gSek: { value: new THREE.Vector3(2.0, 2.0, 2.0) } };
    // gOrtam: oda ışığı 0..1, gGun: güneş 0..1, gYum: 2 canlı (yarı gölge hesapla), 0.7 film (güneş alt örnekte titrer); gGok/gSek: pişmiş gök ve güneş sekmesinin kazancı
    this.golge = []; this.kirli = true; this._j = [0, 0];
  }
  /** Dalların salınımı: ta'nın saf fonksiyonu */
  salla(ta) { const s = Math.sin; this.U.gSalin.value.set(0.0022 * s(ta * 0.83) + 0.0015 * s(ta * 1.31 + 1), 0.0016 * s(ta * 0.71 + 2), 0.0046 * s(ta * 0.92 + 0.4) + 0.0030 * s(ta * 1.73 + 2) + 0.0012 * s(ta * 3.1), 0.0040 * s(ta * 1.07 + 1.3) + 0.0018 * s(ta * 2.3)); }
  /** Gölge veren ağ ekle (dünya matrisiyle). */
  golgeVer(o) { this.golge.push(o); this.kirli = true; }
  yon(j = [0, 0]) { // güneş diski içinde titreme (film): radyan
    const s = GUNES.clone(), a = new THREE.Vector3(0, 1, 0).cross(s).normalize(), b = s.clone().cross(a); s.addScaledVector(a, j[0]).addScaledVector(b, j[1]).normalize(); this.U.gYon.value.copy(s);
    const c = new THREE.Vector3((SINIF.x0 + SINIF.x1) / 2 - 1.2, 1.4, 4.4), k = this.kam; k.position.copy(c).addScaledVector(s, 18); k.up.set(0, 1, 0); k.lookAt(c); k.left = -DM.x / 2; k.right = DM.x / 2; k.top = DM.y / 2; k.bottom = -DM.y / 2; k.near = 4; k.far = 4 + DM.z; k.updateProjectionMatrix(); k.updateMatrixWorld();
    this.U.gMat.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(k.projectionMatrix).multiply(k.matrixWorldInverse); this.kirli = true;
  }
  once() { // gerekiyorsa gölge haritasını çiz (hepsi tek geçişte, sahneler yerinden oynamadan)
    if (!this.kirli || !this.golge.length) return; this.kirli = false; const r = this.r, s = this.sahne, eski = [];
    for (const o of this.golge) { o.updateWorldMatrix(true, false); eski.push([o.material, o.visible, o.matrixWorldAutoUpdate, o.children, o.renderOrder, o.layers.mask]); o.material = o.golgeMal || this.m; o.visible = true; o.matrixWorldAutoUpdate = false; o.children = []; }
    s.children = this.golge.slice(); r.setRenderTarget(this.rt); r.setClearColor(0xffffff, 1); r.clear(true, true, false); r.render(s, this.kam); s.children = [];
    this.golge.forEach((o, i) => { [o.material, o.visible, o.matrixWorldAutoUpdate, o.children, o.renderOrder, o.layers.mask] = eski[i]; }); r.setRenderTarget(null);
  }
}
const W = DOGRAMA;
/** GLSL: gunesGorur(p) 0..1, gunesGorurN(p,n,donme) normalle ve yumuşak gölgeyle, gunesHizli(p) toz ve huzme için, ortam(p,n), gelenIsik(p), pencereYansi(p,r,puruz). Köşe gölgelendiricisinde de çalışır. */
export const isikGLSL = /* glsl */`
precision highp sampler2DShadow; precision highp sampler3D;
uniform sampler2DShadow gGolge; uniform sampler2D gDerin, gCam, gDal; uniform vec4 gSalin; uniform sampler3D gSonda; uniform mat4 gMat; uniform vec3 gYon, gRenk, gGok, gSek; uniform float gOrtam, gGun, gYum;
float gAra(float x, float a, float b, float r){ return smoothstep(a-r, a+r, x) - smoothstep(b-r, b+r, x); }
// w: ışının cam düzlemini (x=${F(W.xr)}) kestiği yer (z,y); r: yarı gölge yarıçapı (m)
float gAciklik(vec2 w, float r){ float k = clamp(floor((w.x-1.3)/2.6), 0.0, 2.0), z = w.x - 1.6 - 2.6*k, A = gAra(z,${F(W.a[0])},${F(W.a[1])},r), B = gAra(z,${F(W.b[0])},${F(W.b[1])},r), C = gAra(w.y,${F(W.c[0])},${F(W.c[1])},r), D = gAra(w.y,${F(W.d[0])},${F(W.d[1])},r);
  float v = (A+B)*(C+D); if(k < 0.5) v += gAra(z,${F(W.ao[0])},${F(W.ao[1])},r)*gAra(w.y,${F(W.co[0])},${F(W.co[1])},r) - A*C; return v; }
float gCamGecir(vec2 w, float r){ float acik = step(w.x, 2.58)*step(w.y, 2.16); float t = textureLod(gCam, vec2((w.x-1.6)/7.2, (w.y-0.95)/1.8), log2(max(r*284.0, 1.0))).r*1.25; return mix(t, 1.02, acik); }
// açık kanat: menteşe (-4.144, 2.565), 98 derece içeri
float gKanat(vec3 p, float rk){ const vec2 H = vec2(-4.1404, 2.5389), D = vec2(0.99027, 0.13917), N = vec2(-0.13917, 0.99027); float t = dot(H - p.xz, N)/dot(gYon.xz, N); if(t <= 0.0) return 1.0; vec3 q = p + gYon*t; float u = dot(q.xz - H, D); if(u < -0.15 || u > 1.05 || q.y > 2.3) return 1.0; float r = 0.001 + t*rk;
  float dis = gAra(u, -0.032, 0.936, r)*gAra(q.y, 0.948, 2.155, r), ic = gAra(u, 0.087, 0.814, r)*gAra(q.y, 1.019, 2.084, r); return 1.0 - dis + ic*0.88; }
float gAgac(vec3 p){ vec2 u = (p.zy + gYon.zy*((-13.0 - p.x)/gYon.x) - vec2(6.0,1.5))/vec2(10.0,5.0); return (1.0 - 0.78*texture(gDal, u + gSalin.xy).r)*(1.0 - 0.50*texture(gDal, u + gSalin.zw).g); }
float gYari(){ return gYum < 1.0 ? 0.0020 : 0.0062; }
float gPencere(vec3 p, float rk){ if(p.x < ${F(W.xr)}) return 1.0; float t = (${F(W.xr)} - p.x)/gYon.x, r = 0.0015 + t*rk; vec2 w = p.zy + gYon.zy*t; float v = gAciklik(w, r); return v < 0.003 ? 0.0 : v*gCamGecir(w, r)*gKanat(p, rk)*gAgac(p); }
float gunesHizli(vec3 p){ if(p.x < ${F(W.xr)}) return 1.0; float t = (${F(W.xr)} - p.x)/gYon.x; vec2 w = p.zy + gYon.zy*t; float v = gAciklik(w, 0.004 + t*0.0062); if(v < 0.003) return 0.0; vec3 c = (gMat*vec4(p,1.0)).xyz; c.z -= 0.0005; return v*gKanat(p, 0.0062)*gAgac(p)*texture(gGolge, c); }
float gunesGorur(vec3 p){ float v = gPencere(p, gYari()); if(v <= 0.0) return 0.0; vec3 c = (gMat*vec4(p,1.0)).xyz; if(c.x<0.0||c.x>1.0||c.y<0.0||c.y>1.0) return v; c.z -= 0.0005; vec2 t = gYum*1.4/vec2(4096.0); float s = 0.0;
  s += texture(gGolge, c)*2.0; s += texture(gGolge, c+vec3(t.x,0,0)); s += texture(gGolge, c-vec3(t.x,0,0)); s += texture(gGolge, c+vec3(0,t.y*1.9,0)); s += texture(gGolge, c-vec3(0,t.y*1.9,0)); t *= vec2(0.7,1.33); s += texture(gGolge, c+vec3(t,0)); s += texture(gGolge, c-vec3(t,0)); s += texture(gGolge, c+vec3(t.x,-t.y,0)); s += texture(gGolge, c+vec3(-t.x,t.y,0)); return v*s*0.1; }
// normali bilinen yüzey: engelin uzaklığına göre yumuşayan gölge. donme: 0..1 gürültü (piksel başına)
float gunesGorurN(vec3 p, vec3 n, float donme){ float ns = dot(n, gYon); if(ns <= 0.0) return 0.0; float rk = gYari(), v = gPencere(p, rk); if(v <= 0.0) return 0.0; vec3 c = (gMat*vec4(p + n*0.0025,1.0)).xyz; if(c.x<0.0||c.x>1.0||c.y<0.0||c.y>1.0) return v;
  vec3 X = vec3(gMat[0].x,gMat[1].x,gMat[2].x)*${F(DM.x)}, Y = vec3(gMat[0].y,gMat[1].y,gMat[2].y)*${F(DM.y)}; vec2 eg = clamp(vec2(dot(n,X), dot(n,Y))/max(ns, 0.08), -9.0, 9.0)/${F(DM.z)}, ol = 1.0/vec2(${F(DM.x)}, ${F(DM.y)}); c.z -= 0.00012;
  float a0 = donme*6.2832; if(gYum < 1.0){ float s = 0.0; for(int i=0;i<4;i++){ float a = a0 + float(i)*1.5708; vec2 o = vec2(cos(a),sin(a))*0.0022; s += texture(gGolge, c + vec3(o*ol, dot(o,eg))); } return v*s*0.25; }
  float top = 0.0, say = 0.0; for(int i=0;i<12;i++){ float q = sqrt((float(i)+0.5)/12.0)*0.042, a = a0 + float(i)*2.39996; vec2 o = vec2(cos(a),sin(a))*q; float d = texture(gDerin, c.xy + o*ol).r, f = c.z + dot(o,eg) - d; if(f > 0.00035){ top += f; say += 1.0; } } if(say < 0.5) return v;
  float R = clamp(top/say*${F(DM.z)}*rk, 0.0018, 0.045), s = 0.0; for(int i=0;i<20;i++){ float q = sqrt((float(i)+0.5)/20.0)*R, a = a0 + 1.7 + float(i)*2.39996; vec2 o = vec2(cos(a),sin(a))*q; s += texture(gGolge, c + vec3(o*ol, dot(o,eg))); } return v*s/20.0; }
// en loş köşenin yeşil gri dolgusu; pencere duvarının tahtaya yakın ucunda (yazının olduğu yer) yumuşak ek dolgu
vec3 gEk(vec3 p, vec3 n){ return vec3(0.0150,0.0195,0.0185) + vec3(0.074,0.080,0.069)*max(n.x,0.0)*smoothstep(-2.4,-3.9,p.x)*smoothstep(3.4,0.9,p.z)*(0.45+0.55*smoothstep(0.1,1.3,p.y)) + vec3(0.040,0.045,0.040)*max(n.z,0.0)*smoothstep(-2.3,-3.8,p.x)*smoothstep(2.5,0.5,p.z); }
// gök ışığının rengi: pencere dibinde ılık, odanın derininde serin
vec3 gGokR(vec3 e){ e *= gGok; return e*mix(vec3(0.86,1.02,1.16), vec3(1.20,1.0,0.72), smoothstep(0.07,0.55,dot(e, vec3(0.2126,0.7152,0.0722)))); }
vec3 gOku(vec3 u, float s){ return texture(gSonda, vec3(u.x, (s*8.0 + u.y)/96.0, u.z)).rgb; }
// yüzeye gelen ortam ışığı / PI (renkle çarpılır): gök + güneşin sekmesi
vec3 ortam(vec3 p, vec3 n){ vec3 g = clamp((p - vec3(-3.92,0.06,0.07))/vec3(0.49,0.454286,0.487368), vec3(0.0), vec3(16.0,7.0,19.0)), u = vec3((g.x+0.5)/17.0, g.y+0.5, (g.z+0.5)/20.0), q = n*n/max(dot(n,n), 1e-6); vec3 a = vec3(n.x<0.0?1.0:0.0, n.y<0.0?3.0:2.0, n.z<0.0?5.0:4.0);
  vec3 L = gGokR(q.x*gOku(u,a.x) + q.y*gOku(u,a.y) + q.z*gOku(u,a.z)) + gGun*gSek*(q.x*gOku(u,a.x+6.0) + q.y*gOku(u,a.y+6.0) + q.z*gOku(u,a.z+6.0)); return gOrtam*mix(L + gEk(p, n), vec3(0.80,0.68,0.56), smoothstep(-4.02,-4.34,p.x)); }
// parlak yüzeyde pencerenin yansıması: p'den r yönüne bakınca görünen parlaklık (gök); puruz arttıkça yayılır
vec3 pencereYansi(vec3 p, vec3 r, float puruz){ if(r.x > -0.02 || p.x < -4.0) return vec3(0.0); float yk_ = smoothstep(-4.0, -3.90, p.x)*mix(1.0, smoothstep(0.915, 0.945, p.y), smoothstep(-3.55, -3.75, p.x)); float t = (-4.12 - p.x)/r.x, b = 0.006 + t*puruz*puruz*0.75; vec2 w = (p + r*t).zy; float k = clamp(floor((w.x-1.3)/2.6),0.0,2.0), z = w.x - 1.6 - 2.6*k, A = gAra(z,0.10,0.92,b) + gAra(z,1.08,1.90,b), C = gAra(w.y,1.005,2.10,b) + gAra(w.y,2.25,2.65,b);
  float h = clamp(r.y, 0.0, 1.0); vec3 g = mix(vec3(1.75,1.20,0.76), vec3(0.42,0.56,0.76), pow(h, 0.45)); g += vec3(3.4,2.0,0.9)*pow(max(dot(r,gYon),0.0), 14.0); g *= smoothstep(-0.10, 0.03, r.y)*0.75 + 0.25; return yk_*g*max(A,0.0)*max(C,0.0)*gOrtam*gGok*vec3(0.312,0.250,0.196); }
vec3 gelenIsik(vec3 p){ return (p.x < -3.97 && p.x > -4.01 ? 1.65 : 1.12)*ortam(p, p.x < -4.01 ? vec3(0.0,1.0,0.0) : p.x < -3.97 ? vec3(1.0,0.0,0.0) : vec3(0.0,0.0,1.0)) + gRenk*gGun*gunesGorur(p)*0.24; }
`;
