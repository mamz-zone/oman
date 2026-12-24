// Silginin işi. Yol, küçük kaymalara (birim) bölünür. Her birimde:
//   1) keçenin önündeki toz ölçülür ve keçenin yüküne eklenir (96 şerit; yük yol boyunca yavaşça boşalır),
//   2) keçenin altında geçen yol kadar tebeşir silinir, geride yükle orantılı ince, çizgili bir film kalır; iki yana ince sırt itilir.
// Silme, keçenin noktanın üstünden geçtiği yolun üssüdür: kare hızından bağımsızdır, birim sınırları görünmez.
// Yük satırları saklanır: baştan kurarken bütün birimler tek çizimde, aynı sırayla basılır.
import * as THREE from 'three';
import * as G from '../../cekirdek/glsl.js';
import { SILGI } from '../../cekirdek/kalem.js';
const N = 96, YR = 0.5 * Math.hypot(SILGI.en, SILGI.boy) + 0.003;
const ORTAK = /* glsl */`
const vec2 YARI = vec2(${(SILGI.en / 2).toFixed(4)}, ${(SILGI.boy / 2).toFixed(4)}); const float YR = ${YR.toFixed(5)};
// yerel başlangıç o ve yön d için dikdörtgenin içinde kalınan aralık
vec2 dilim(vec2 o, vec2 d){ vec2 iv = 1.0/(d + vec2(1e-7)*(step(0.0,d)*2.0-1.0)), a = (-YARI - o)*iv, b = (YARI - o)*iv; vec2 mn = min(a,b), mx = max(a,b); return vec2(max(mn.x,mn.y), min(mx.x,mx.y)); }
float temasGucu(float w, float s, float guc){ float a = dg2(vec2(w*520.0 + 7.0, s*1.3)), b = dg2(vec2(w*1350.0 + 31.0, s*2.1)), c = dg2(vec2(w*150.0 + 3.0, s*0.9)); return guc*(9.0 + 62.0*smoothstep(0.24, 0.62, 0.42*a + 0.26*b + 0.32*c)); }
// Keçe boyuna çekilirse aynı lifler aynı çizginin üstünden 5,5 değil 15 cm geçer; yine de aralarına giremedikleri yer dolu kalır. Bir geçişin silmesi bu yüzden duruştan bağımsız tutulur.
float gecis(vec2 k){ return min(1.0, ${SILGI.boy.toFixed(4)}/max(k.y - k.x, 1e-3)); }
`;
export class Silme {
  constructor(pen, { kap = 4096 } = {}) {
    this.kap = kap; this.n = 0; this.hazir = 0; this.pen = pen; this.C = new Float32Array(kap * 4); this.E = new Float32Array(kap * 4); this.S = 0; this.bos = new THREE.Camera();
    const rt = (w, h) => new THREE.WebGLRenderTarget(w, h, { format: THREE.RedFormat, type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.gecici = rt(N, 1); this.arsiv = rt(N, kap);
    const uP = { value: new THREE.Vector4(...pen) }; const tam = new THREE.BufferGeometry(); tam.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const gecis = (fs, u) => { const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, depthTest: false, depthWrite: false, vertexShader: `void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`, fragmentShader: fs }), o = new THREE.Mesh(tam, m), s = new THREE.Scene(); o.frustumCulled = false; s.add(o); return { s, u, m }; };
    this.gYuk = gecis(`precision highp float; precision highp int; out vec4 o; uniform sampler2D t, ars; uniform vec4 pen, c; uniform vec4 e; uniform int sat; ${G.gurultu} ${ORTAK}
      void main(){ int j = int(gl_FragCoord.x); float w = ((float(j) + 0.5)/${N}.0*2.0 - 1.0)*YR, once = sat > 0 ? texelFetch(ars, ivec2(j, sat-1), 0).r : 0.05; vec2 d = c.zw - c.xy; float ds = max(length(d), 1e-6); d /= ds; vec2 n = vec2(-d.y, d.x), ex = vec2(cos(e.x), sin(e.x)), ey = vec2(-ex.y, ex.x);
        vec2 k = dilim(vec2(dot(n*w,ex), dot(n*w,ey)), vec2(dot(d,ex), dot(d,ey))); float al = 0.0;
        if(k.y > k.x){ float lam = temasGucu(w, e.z, e.w)*gecis(k); for(int i=0;i<8;i++){ float x = mix(k.x, k.y + ds, (float(i)+0.5)/8.0); vec2 q = c.xy + n*w + d*x; vec2 v = textureLod(t, (q-pen.xy)/(pen.zw-pen.xy), 0.0).rg; al += (0.85*v.r + v.g); } al *= (k.y - k.x + ds)/8.0*(1.0 - exp(-lam*ds)); }
        const float LD = 0.26; o = vec4(once*exp(-ds/LD) + min(al, 0.05)/LD, 0.0, 0.0, 1.0); }`,
      { t: { value: null }, ars: { value: this.arsiv.texture }, pen: uP, c: { value: new THREE.Vector4() }, e: { value: new THREE.Vector4() }, sat: { value: 0 } });
    this.gKop = gecis(`precision highp float; out vec4 o; uniform sampler2D t; void main(){ o = texelFetch(t, ivec2(int(gl_FragCoord.x), 0), 0); }`, { t: { value: this.gecici.texture } });
    const g = new THREE.BufferGeometry(), P = new Float32Array(kap * 12), I = new Uint32Array(kap * 6); for (let i = 0; i < kap; i++) { P.set([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], i * 12); const a = i * 4; I.set([a, a + 1, a + 2, a, a + 2, a + 3], i * 6); }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); this.aC = new THREE.BufferAttribute(new Float32Array(kap * 16), 4); this.aE = new THREE.BufferAttribute(new Float32Array(kap * 16), 4); this.aC.setUsage(THREE.DynamicDrawUsage); this.aE.setUsage(THREE.DynamicDrawUsage); g.setAttribute('c', this.aC); g.setAttribute('e', this.aE); g.setIndex(new THREE.BufferAttribute(I, 1));
    const m = this.m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { pen: uP, ars: { value: this.arsiv.texture } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `in vec4 c, e; uniform vec4 pen; out vec2 m; flat out vec4 vc, ve; ${G.gurultu} ${ORTAK} void main(){ vec2 d = c.zw - c.xy; float L = max(length(d),1e-6); d /= L; vec2 n = vec2(-d.y,d.x), ex = vec2(cos(e.x), sin(e.x)), ey = vec2(-ex.y, ex.x); float rb = abs(YARI.x*dot(ex,d)) + abs(YARI.y*dot(ey,d)) + 0.002, re = abs(YARI.x*dot(ex,n)) + abs(YARI.y*dot(ey,n)) + 0.005; vec2 p = (position.x < 0.0 ? c.xy - d*rb : c.zw + d*rb) + n*position.y*re; m = p; vc = c; ve = e; gl_Position = vec4((p-pen.xy)/(pen.zw-pen.xy)*2.0-1.0, 0.0, 1.0); }`,
      fragmentShader: `precision highp float; precision highp int; in vec2 m; flat in vec4 vc, ve; out vec4 o; uniform sampler2D ars; ${G.gurultu} ${ORTAK}
      void main(){ vec2 d = vc.zw - vc.xy; float ds = max(length(d),1e-6); d /= ds; vec2 n = vec2(-d.y,d.x), ex = vec2(cos(ve.x), sin(ve.x)), ey = vec2(-ex.y, ex.x), q = m - vc.xy; float w = dot(q, n);
        float x = (w/YR*0.5+0.5)*${N}.0 - 0.5; int j = int(floor(x)), sat = int(ve.y + 0.5); float yuk = mix(texelFetch(ars, ivec2(clamp(j,0,${N - 1}),sat),0).r, texelFetch(ars, ivec2(clamp(j+1,0,${N - 1}),sat),0).r, fract(x));
        vec2 k = dilim(vec2(dot(q,ex), dot(q,ey)), -vec2(dot(d,ex), dot(d,ey))); float yol = max(0.0, min(k.y, ds) - max(k.x, 0.0));      // bu birimde keçenin noktanın üstünden geçtiği yol
        float wm = abs(YARI.x*dot(ex,n)) + abs(YARI.y*dot(ey,n)), kn = wm - abs(w), kir = dg2(m*vec2(31.0,43.0))*0.6 + dg2(m*vec2(140.0,190.0))*0.4;
        float lam = temasGucu(w, ve.z, ve.w)*gecis(k)*mix(0.10, 1.0, smoothstep(0.0, 0.0085, kn - 0.006*kir)), sil = 1.0 - exp(-lam*yol);
        float ince = 0.35 + 0.95*dg2(vec2(w*2300.0, ve.z*3.0))*1.1 + 0.35*dg2(vec2(w*700.0+5.0, ve.z*1.7)), film = (0.006 + 0.085*min(yuk, 1.0))*ince;
        float alt = 0.55 + 0.75*step(0.0, -sign(w)*n.y), sirt = exp(-pow((kn + 0.0006)/0.0013, 2.0))*alt*(0.15 + 2.1*smoothstep(0.38, 0.70, dg2(m*vec2(7.0,9.0) + 11.0)*0.5 + dg2(m*vec2(47.0,61.0))*0.5))*(0.006 + 0.17*min(yuk,1.0));
        float ic = step(abs(dot(q - d*ds*0.5, d)), 0.02 + ds); o = vec4(0.0, film*sil + sirt*min(1.0, ds*24.0)*ic, 0.0, sil); }` });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; this.sahne = new THREE.Scene(); this.sahne.add(o); this.g = g; this.yuklu = 0;
  }
  bastan() { this.n = 0; this.S = 0; }
  /** Listeyi n birimde kes (geri sarma) */
  kes(n) { if (n >= this.n) return; this.S = this.E[n * 4 + 2]; this.n = n; }
  /** Kayma ekle: (x0,y0)->(x1,y1), silginin açısı, basınç. Aynı sıra yeniden kuruluyorsa hesaplanmış yük satırı geçerli kalır. */
  ekle(x0, y0, x1, y1, aci, guc = 1) {
    const ds = Math.hypot(x1 - x0, y1 - y0); if (ds < 1e-5 || this.n >= this.kap) return; const i = this.n++, v = [x0, y0, x1, y1], e = [aci, i, this.S, guc]; this.S += ds; const f = Math.fround;
    let ayni = i < this.yuklu; for (let k = 0; k < 4 && ayni; k++) if (this.C[i * 4 + k] !== f(v[k]) || this.E[i * 4 + k] !== f(e[k])) ayni = false; if (ayni) return;
    this.C.set(v, i * 4); this.E.set(e, i * 4); for (let k = 0; k < 4; k++) { this.aC.array.set(v, (i * 4 + k) * 4); this.aE.array.set(e, (i * 4 + k) * 4); }
    this.hazir = Math.min(this.hazir, i); this.kA = Math.min(this.kA ?? i, i); this.kB = Math.max(this.kB ?? 0, i + 1); this.yuklu = Math.max(this.yuklu, i + 1);
  }
  _yukle() { if (this.kB === undefined) return; for (const a of [this.aC, this.aE]) { a.clearUpdateRanges(); a.addUpdateRange(this.kA * 16, (this.kB - this.kA) * 16); a.needsUpdate = true; } this.kA = this.kB = undefined; }
  /** [i0, i1) birimlerini uygula */
  ciz(r, rt, i0, i1) {
    this._yukle(); const bas = (a, c) => { this.g.setDrawRange(a * 6, (c - a) * 6); r.setRenderTarget(rt); r.render(this.sahne, this.bos); }; const j = Math.min(i1, this.hazir); if (j > i0) bas(i0, j);
    for (let i = Math.max(i0, j); i < i1; i++) { const u = this.gYuk.u; u.t.value = rt.texture; u.c.value.fromArray(this.C, i * 4); u.e.value.fromArray(this.E, i * 4); u.sat.value = i; r.setRenderTarget(this.gecici); r.render(this.gYuk.s, this.bos); this.arsiv.viewport.set(0, i, N, 1); r.setRenderTarget(this.arsiv); r.render(this.gKop.s, this.bos); bas(i, i + 1); this.hazir = i + 1; }
  }
}
