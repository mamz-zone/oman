// Tekerlemenin el yazısı sayfası. Her satır bir turdur: sonu başına bağlanır, yüzeye istediği kadar döşenir.
// Kanallar: r = kaplama (basınç, kırık kenar), g = r * gecikme (kalem o noktaya geldiğinde satırın neresindeydi; harfler vuruş vuruş açılsın diye).
import * as THREE from 'three';
import * as G from '../../cekirdek/glsl.js';
import { DIL, AR, dilde } from '../../cekirdek/dil.js';
import { TEKERLEME_AR, TEKERLEME_YARI_AR } from '../../cekirdek/arapca.js';
import { TEKERLEME_EN, TEKERLEME_YARI_EN } from '../../cekirdek/ingilizce.js';
export const TEKERLEME = dilde('Evvel zaman içinde, kalbur saman içinde, develer tellal iken, pireler berber iken, ben anamın beşiğini tıngır mıngır sallar iken, az gittik uz gittik, dere tepe düz gittik, altı ay bir güz gittik, dönüp arkamıza baktık ki bir arpa boyu yol gitmişiz.', TEKERLEME_EN, TEKERLEME_AR), YARI = dilde(5, TEKERLEME_YARI_EN, TEKERLEME_YARI_AR), VIRGUL = AR ? '، ' : ', ';
export const ALT = 0.86, UST = 2.02, GEC = 8;                 // satır payı (x-yüksekliği birimi): tabandan aşağı, yukarı; gecikme aralığı
const EN = 8192;

/** Vuruşlardaki her nokta için: kalemin o andaki (yumuşatılmış, hep ilerleyen) yeri eksi noktanın x'i */
function gecikme(vurus, per, harf) {
  const N = 8192, X = new Float32Array(N), son = vurus[vurus.length - 1], T1 = son.t[son.t.length - 1] || 1; let i = 0, ot = 0, ox = vurus[0].x[0];
  for (const v of vurus) for (let j = 0; j < v.x.length; j++) { const t = v.t[j] / T1 * (N - 1); for (; i < N && i <= t; i++) X[i] = t > ot ? ox + (v.x[j] - ox) * (i - ot) / (t - ot) : v.x[j]; ot = t; ox = v.x[j]; }
  for (; i < N; i++) X[i] = ox;
  const w = Math.max(3, Math.round(N * 1.1 / harf)), Y = new Float32Array(N);
  for (let tur = 0; tur < 2; tur++) { let s = 0, n = 0; for (let k = -w; k < N; k++) { const a = k + w, c = k - w - 1; if (a < N) { s += X[a]; n++; } if (c >= 0) { s -= X[c]; n--; } if (k >= 0) Y[k] = s / n; } X.set(Y); }
  let m = -0.4; for (let k = 0; k < N; k++) { m = Math.max(m + 0.6 * per / N * 0.2, X[k]); X[k] = m; }
  return vurus.map(v => Float32Array.from(v.x, (x, j) => X[Math.min(N - 1, Math.round(v.t[j] / T1 * (N - 1)))] - x));
}

/** Uzun satırda elin tırmanışı birikir; sayfada satır düz dursun diye genel eğim çıkarılır (dalga satırın dünyadaki yerinde verilir) */
function duzelt(vurus) {
  let w = 0, x = 0, y = 0, xx = 0, xy = 0; for (const v of vurus) for (let i = 1; i < v.x.length; i++) { const l = Math.hypot(v.x[i] - v.x[i - 1], v.y[i] - v.y[i - 1]), a = v.x[i], b = v.y[i]; w += l; x += l * a; y += l * b; xx += l * a * a; xy += l * a * b; }
  const mx = x / w, k = (xy / w - mx * y / w) / (xx / w - mx * mx); for (const v of vurus) for (let i = 0; i < v.x.length; i++) v.y[i] -= k * (v.x[i] - mx);
}

/** b.yazi ile sayfayı basar. Dönen: { doku, satir: [{ v0, v1, per, iri }], iri: [..], orta: [..] } (per: turun boyu, x-yüksekliği) */
export function sayfaBas(b, { ortaSayi = 18, iriSayi = 4 } = {}) {
  const R = b.yazi.rastgele(90210), satir = [], parca = TEKERLEME.split(VIRGUL), yari = [parca.slice(0, YARI).join(VIRGUL) + VIRGUL.trim(), parca.slice(YARI).join(VIRGUL)];   // Arapça sayfa yazma yönünde (aynalı) basılır; satirlar.js satırları sağdan sola koyunca düz okunur
  if (DIL === 'en') { yari[0] = yari[0][0].toLowerCase() + yari[0].slice(1); yari[1] = yari[1][0].toUpperCase() + yari[1].slice(1); }   // yarım turlar kendi başına bağlanır: '... quack O, when pigs', '... a pea. It went'
  for (let i = 0; i < iriSayi; i++) satir.push({ iri: true, metin: yari[i % 2], kal: 0.108 + 0.02 * R(), tohum: 301 + i * 17, tit: 1.05 });
  for (let i = 0; i < ortaSayi; i++) satir.push({ iri: false, metin: TEKERLEME, kal: 0.118 + 0.045 * R(), tohum: 501 + i * 13, tit: 0.9 + 0.7 * R() });
  let y = 4, n = 0;
  for (const s of satir) {
    const d = b.yazi.diz(s.metin, { x: 0, y: 0, boy: 1, sure: 1, tohum: s.tohum, egim: 0.05 + 0.09 * R(), titreme: s.tit, aynali: AR }); duzelt(d.vurus); s.x0 = d.kutu.x0; s.per = d.kutu.x1 - d.kutu.x0 + 0.95; s.vurus = d.vurus;
    { const a = d.vurus.map(v => [Math.min(...v.x), Math.max(...v.x)]).sort((p, q) => p[0] - q[0]); s.kelime = []; let u = -9; for (const [p, q] of a) { if (p - u > 0.42) s.kelime.push(p - s.x0 + 0.3 - 0.12); u = Math.max(u, q); } }   // kelime başları
    s.gec = gecikme(d.vurus, s.per, s.metin.length); s.olc = EN / s.per; s.y = y; y += Math.ceil((ALT + UST) * s.olc) + 3; for (const v of d.vurus) n += v.x.length - 1;
  }
  const BOY = Math.ceil(y / 64) * 64, ab = new Float32Array(n * 4), zp = new Float32Array(n * 4), ek = new Float32Array(n * 3); let i = 0;
  satir.forEach((s, si) => { const o = s.olc, ty = s.y + ALT * o; s.vurus.forEach((v, vi) => { let L = R() * 40; for (let j = 1; j < v.x.length; j++, i++) {
    const ax = (v.x[j - 1] - s.x0 + 0.3) * o, ay = ty + v.y[j - 1] * o, bx = (v.x[j] - s.x0 + 0.3) * o, by = ty + v.y[j] * o; ab.set([ax, ay, bx, by], i * 4); zp.set([s.gec[vi][j - 1], s.gec[vi][j], v.p[j - 1], v.p[j]], i * 4); ek.set([s.kal * o, L, si + vi * 0.37], i * 3); L += Math.hypot(bx - ax, by - ay) / (s.kal * o); } }); s.v0 = s.y / BOY; s.v1 = (s.y + (ALT + UST) * o) / BOY; 
    { const nk = []; for (const v of s.vurus) for (let j = 1; j < v.x.length; j++) { const dx = v.x[j] - v.x[j - 1], dy = v.y[j] - v.y[j - 1], l = Math.hypot(dx, dy), k = Math.max(1, Math.round(l / 0.09)); for (let q = 0; q < k; q++) { const f = (q + R()) / k, w = (R() + R() - 1) * s.kal * 0.5; nk.push(v.x[j - 1] + dx * f - s.x0 + 0.3 - dy / Math.max(l, 1e-6) * w, v.y[j - 1] + dy * f + dx / Math.max(l, 1e-6) * w); } } s.nokta = new Float32Array(nk); }
    delete s.vurus; delete s.gec; });
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setAttribute('ab', new THREE.InstancedBufferAttribute(ab, 4)); g.setAttribute('zp', new THREE.InstancedBufferAttribute(zp, 4)); g.setAttribute('ek', new THREE.InstancedBufferAttribute(ek, 3)); g.instanceCount = i;
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: `in vec4 ab, zp; in vec3 ek; out vec2 q; flat out vec4 vz; flat out vec4 vl; void main(){ vec2 d = ab.zw-ab.xy; float L = max(length(d),1e-6); d /= L; vec2 n = vec2(-d.y,d.x); float r = ek.x*0.85+1.0; vec2 p = mix(ab.xy,ab.zw,position.x*0.5+0.5) + d*position.x*r + n*position.y*r; q = vec2(position.x*(L*0.5+r)+L*0.5, position.y*r); vz = zp; vl = vec4(L,ek); gl_Position = vec4(p/vec2(${EN}.0,${BOY}.0)*2.0-1.0, 0.0, 1.0); }`,
    fragmentShader: `precision highp float; precision highp int; in vec2 q; flat in vec4 vz; flat in vec4 vl; out vec4 o; ${G.gurultu}
      void main(){ float s = clamp(q.x/vl.x,0.0,1.0), yc = vl.y*0.5, al = vl.z + s*vl.x/vl.y, y = q.y/yc;
        float kenar = (dg2(vec2(al*1.9, vl.w*7.0+(y>0.0?3.0:9.0)))-0.5)*0.42, d = length(vec2(q.x - s*vl.x, q.y))/yc + kenar;        // kırık kenar
        float iz = dg2(vec2(al*0.55, y*2.6+vl.w*5.0)), kabar = dg2(vec2(al*0.16, vl.w*3.0+17.0));                                       // sürtünme izi, basınç dalgası
        float b = mix(vz.z,vz.w,s)*(0.62+0.38*smoothstep(0.12,0.62,iz))*(0.74+0.42*kabar), v = clamp(b,0.0,1.0)*(1.0-smoothstep(0.74,1.08,d)); float e = clamp(0.5+mix(vz.x,vz.y,s)/${GEC.toFixed(1)},0.0,1.0); o = vec4(v, v*e, 0.0, 1.0); }` });
  const ag = new THREE.Mesh(g, m), sahne = new THREE.Scene(); ag.frustumCulled = false; sahne.add(ag);
  const rt = new THREE.WebGLRenderTarget(EN, BOY, { format: THREE.RGFormat, type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, anisotropy: 16 });
  const r = b.r, bos = new THREE.Camera(); r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(true, false, false); r.render(sahne, bos); g.dispose(); m.dispose();
  // hız izi sayfası: yatayda 16 kat süzülmüş; satırlar çok hızlı akarken bundan okunur
  const iz = new THREE.WebGLRenderTarget(EN / 16, BOY, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, anisotropy: 16 });
  const sm = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { t: { value: rt.texture } }, vertexShader: `out vec2 k; void main(){ k = position.xy*0.5+0.5; gl_Position = vec4(position.xy,0.0,1.0); }`, fragmentShader: `precision highp float; in vec2 k; uniform sampler2D t; out vec4 o; void main(){ float s = 0.0; for(int i=0;i<16;i++) s += textureLod(t, k + vec2((float(i)-7.5)/${EN}.0, 0.0), 0.0).r; o = vec4(s/16.0,0,0,1); }` });
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const sa = new THREE.Mesh(sg, sm), ss = new THREE.Scene(); sa.frustumCulled = false; ss.add(sa); r.setRenderTarget(iz); r.render(ss, bos); r.setRenderTarget(null); sm.dispose(); sg.dispose();
  return { doku: rt.texture, iz: iz.texture, rt, satir, en: EN, boy: BOY, iri: satir.map((s, k) => s.iri ? k : -1).filter(k => k >= 0), orta: satir.map((s, k) => s.iri ? -1 : k).filter(k => k >= 0) };
}

/** Tebeşir isi: silinmiş, elle dağılmış, üst üste binmiş bulanık izler. r: leke, g: ince toz. Kenarları birbirine bağlanır (döşenir). */
export function isBas(b) {
  const rt = new THREE.WebGLRenderTarget(1024, 1024, { format: THREE.RGFormat, type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 });
  const s = new THREE.Scene(), m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: `out vec2 k; void main(){ k = position.xy*0.5+0.5; gl_Position = vec4(position.xy,0.0,1.0); }`, fragmentShader: `precision highp float; precision highp int; in vec2 k; out vec4 o; ${G.gurultu}
    float pn(vec2 p, ivec2 per, int t){ vec2 i = floor(p), f = p - i; f = f*f*(3.0-2.0*f); ivec2 a = ((ivec2(i) % per) + per) % per, c = (a + 1) % per; float A = rast3(ivec3(a,t)).x, B = rast3(ivec3(c.x,a.y,t)).x, C = rast3(ivec3(a.x,c.y,t)).x, D = rast3(ivec3(c,t)).x; return mix(mix(A,B,f.x),mix(C,D,f.x),f.y); }
    float pf(vec2 k, int n, int t, int okt){ float s = 0.0, a = 0.5, w = 0.0; for(int i=0;i<okt;i++){ s += a*pn(k*float(n), ivec2(n), t+i); w += a; a *= 0.55; n *= 2; } return s/w; }
    void main(){ vec2 kv = k + 0.05*(vec2(pf(k,4,60,3), pf(k,4,70,3))-0.5); float sil = 0.0;
      for(int i=0;i<9;i++){ vec3 h = rast3(ivec3(i,3,8)); float an = (h.x-0.5)*2.2; vec2 d = vec2(cos(an),sin(an)); vec2 f = fract(kv - h.yz + 0.5) - 0.5, q = vec2(dot(f,d), dot(f,vec2(-d.y,d.x))); q.y += q.x*q.x*(h.y-0.5)*1.1; float en = 0.030+0.035*h.z, iz = smoothstep(en, en*0.45, abs(q.y))*smoothstep(0.42,0.16,abs(q.x)); iz *= 0.30+0.95*dg2(vec2(q.x*7.0 + h.z*50.0, q.y*260.0+h.x*30.0)); sil = max(sil, iz*0.8); }
      float bulut = pf(kv, 3, 11, 6), ince = pf(k, 96, 31, 3); float v = (sil*0.65 + smoothstep(0.40,0.80,bulut)*0.75)*(0.72+0.56*ince); o = vec4(clamp(v,0.0,1.0), clamp(0.5*pf(kv, 5, 41, 5)+0.5*ince,0.0,1.0),0,1); }` });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const a = new THREE.Mesh(g, m); a.frustumCulled = false; s.add(a); b.r.setRenderTarget(rt); b.r.render(s, new THREE.Camera()); b.r.setRenderTarget(null); m.dispose(); g.dispose(); return rt;
}
