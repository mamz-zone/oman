// Çizim motoru: HDR hedef, biriktirme (film), alan derinliği (canlı), parıltı, ton eşleme, gren.
import * as THREE from 'three';
const TAM = new THREE.BufferGeometry();
TAM.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const TKAM = new THREE.Camera(), VS = /* glsl */`out vec2 vUv; void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export class Gecis {   // tam ekran geçiş
  constructor(fs, uniforms = {}, ek = {}) {
    this.m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, ...ek });
    this.s = new THREE.Scene(); const o = new THREE.Mesh(TAM, this.m); o.frustumCulled = false; this.s.add(o); this.u = uniforms;
  }
  ciz(r, hedef) { r.setRenderTarget(hedef); r.render(this.s, TKAM); }
}
const hedef = (w, h, ek = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false, ...ek });

export class Motor {
  constructor(tuval, { msaa = 4, en = 1920, boy = 1080 } = {}) {
    const r = this.r = new THREE.WebGLRenderer({ canvas: tuval, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: true, stencil: false });
    r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.autoClear = false; r.setPixelRatio(1);
    r.debug.checkShaderErrors = true; this.msaa = msaa; this.boyut(en, boy); this.gecisler();
    // bakış ayarları; her kare ana.js tarafından doldurulur
    this.bak = { poz: 0, odak: 5, acik: 0, parilti: 0.05, halo: 0.35, karartma: 0.28, gren: 0.035, ca: 0.2, doygun: 1.05, kontrast: 1.06, golgeRenk: [0, 0, 0], isikRenk: [1, 1, 1], solma: 0, solmaRenk: [0, 0, 0] };
  }
  boyut(w, h) {
    if (this.w === w && this.h === h) return; this.w = w; this.h = h; this.r.setSize(w, h, false);
    for (const k of ['ana', 'ikinci', 'birikim', 'son', 'dofA', 'dofB']) this[k]?.dispose(); this.pir?.forEach(x => x.dispose());
    const derin = () => { const d = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); d.format = THREE.DepthFormat; return d; };
    this.ana = hedef(w, h, { depthBuffer: true, depthTexture: derin(), samples: this.msaa });
    this.ikinci = hedef(w, h, { depthBuffer: true, samples: this.msaa });
    this.birikim = hedef(w, h, { type: THREE.FloatType }); this.son = hedef(w, h);
    this.dofA = hedef(w / 2, h / 2); this.dofB = hedef(w / 2, h / 2);
    this.pir = []; for (let i = 0, a = w, b = h; i < 7 && Math.min(a, b) > 6; i++) { a = a >> 1; b = b >> 1; this.pir.push(hedef(a, b)); }
  }
  gecisler() {
    const D = { value: null }, px = { value: new THREE.Vector2() };
    this.gTopla = new Gecis(`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; uniform float a; void main(){ vec3 c = texture(t, vUv).rgb; if(any(isnan(c))||any(isinf(c))) c = vec3(0.0); o = vec4(min(c, vec3(400.0))*a, a); }`,
      { t: { value: null }, a: { value: 1 } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
    this.gKopya = new Gecis(`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; void main(){ vec3 c = texture(t, vUv).rgb; if(any(isnan(c))||any(isinf(c))) c = vec3(0.0); o = vec4(min(c, vec3(400.0)), 1.0); }`, { t: { value: null } });
    this.gHarman = new Gecis(`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; uniform float a; void main(){ o = vec4(texture(t, vUv).rgb, a); }`, { t: { value: null }, a: { value: 1 } }, { transparent: true });
    // canlı mod için alan derinliği: yarım çözünürlükte, altın sarmal örnekleme
    const dof = { t: { value: null }, d: { value: null }, yk: { value: new THREE.Vector4() }, tx: { value: new THREE.Vector2() } };   // yk: yakın, uzak, odak, ölçek ; tx: tam çözünürlükte bir teksel
    const COC = `uniform vec4 yk; float gz(float z){ float n = yk.x, f = yk.y; return n*f/(f - z*(f-n)); } float coc(float z){ return clamp(yk.w*(1.0/yk.z - 1.0/gz(z)), -1.0, 1.0); }`;
    // yarıya indirme: odaktaki teksel bulanık katmana karışmaz (ince parlak çizgi arkaya saçılmasın)
    this.gDofHazir = new Gecis(`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t, d; uniform vec2 tx; ${COC}
      void main(){ vec4 s = vec4(0.0); float w = 0.0; for(int i=0;i<4;i++){ vec2 q = vUv + (vec2(i&1, i>>1) - 0.5)*tx; float c = coc(texture(d, q).r), k = abs(c) + 1e-3; s += vec4(min(texture(t, q).rgb, vec3(60.0)), c)*k; w += k; } o = s/w; }`, dof);
    this.gDof = new Gecis(`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float R;
      void main(){ vec4 m = texture(t, vUv); vec3 s = m.rgb*0.6; float w = 0.6; float ga = 2.39996, a0 = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))*6.2831, yakin = 0.0;
        for(int i=1;i<64;i++){ float r = sqrt((float(i) - 0.4)/63.0)*R, a = a0 + float(i)*ga; vec4 k = texture(t, vUv + vec2(cos(a),sin(a))*r*px); float c = abs(k.a)*R;
          float g = (k.a > m.a && k.a > 0.0) ? clamp(abs(m.a)*R - r + 1.0, 0.0, 1.0) : clamp(c - r + 1.0, 0.0, 1.0); s += k.rgb*g; w += g; if(k.a < 0.0) yakin += clamp(c - r + 1.0, 0.0, 1.0); }
        o = vec4(s/w, clamp(yakin/16.0, 0.0, 1.0)); }`, { t: { value: null }, px, R: { value: 14 } });
    this.gDofBirles = new Gecis(`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t, b, d; uniform float R; ${COC}
      void main(){ vec4 k = texture(b, vUv); float c = coc(texture(d, vUv).r)*R; o = vec4(mix(texture(t, vUv).rgb, k.rgb, max(smoothstep(0.35, 1.25, abs(c)), k.a)), 1.0); }`, { t: { value: null }, b: { value: null }, d: { value: null }, yk: dof.yk, R: { value: 14 } });
    // parıltı piramidi
    this.gIn = new Gecis(`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float ilk;
      vec3 k(vec2 a){ vec3 c = texture(t, vUv + a*px).rgb; return ilk > 0.5 ? c/(1.0 + max(c.r, max(c.g, c.b))*0.02) : c; }
      void main(){ vec3 a=k(vec2(-2,2)),b=k(vec2(0,2)),c=k(vec2(2,2)),d=k(vec2(-2,0)),e=k(vec2(0)),f=k(vec2(2,0)),g=k(vec2(-2,-2)),h=k(vec2(0,-2)),i=k(vec2(2,-2)),j=k(vec2(-1,1)),l=k(vec2(1,1)),m=k(vec2(-1,-1)),n=k(vec2(1,-1));
        o = vec4(e*0.125 + (a+c+g+i)*0.03125 + (b+d+f+h)*0.0625 + (j+l+m+n)*0.125, 1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, ilk: { value: 0 } });
    this.gCik = new Gecis(`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float g;
      void main(){ vec3 s = texture(t, vUv).rgb*4.0; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ if(x==0&&y==0) continue; s += texture(t, vUv+vec2(x,y)*px).rgb*((x==0||y==0)?2.0:1.0); } o = vec4(s/16.0*g, 1.0); }`,
      { t: { value: null }, px: { value: new THREE.Vector2() }, g: { value: 1 } }, { transparent: true, blending: THREE.AdditiveBlending });
    // son: pozlama, parıltı, halo, renk, AgX ton eğrisi, karartma, gren, sRGB
    this.gSon = new Gecis(`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t, p1, p2; uniform vec2 boy; uniform float poz, parilti, halo, karartma, gren, ca, doygun, kontrast, tohum, solma; uniform vec3 golgeRenk, isikRenk, solmaRenk;
      vec3 agxEgri(vec3 x){ vec3 a = x*x, b = a*a; return 15.5*b*a - 40.14*b*x + 31.96*b - 6.868*a*x + 0.4298*a + 0.1191*x - 0.00232; }
      vec3 agx(vec3 c){ const mat3 M = mat3(0.842479062253094,0.0423282422610123,0.0423756549057051,0.0784335999999992,0.878468636469772,0.0784336,0.0792237451477643,0.0791661274605434,0.879142973793104);
        const mat3 I = mat3(1.19687900512017,-0.0528968517574562,-0.0529716355144438,-0.0980208811401368,1.15190312990417,-0.0980434501171241,-0.0990297440797205,-0.0989611768448433,1.15107367264116);
        c = M*max(c, vec3(1e-10)); c = clamp((log2(c) + 12.47393)/(4.026069 + 12.47393), 0.0, 1.0); c = agxEgri(c);
        float l = dot(c, vec3(0.2126,0.7152,0.0722)); c = max(vec3(0.0), (c - 0.5)*kontrast + 0.5); c = l + doygun*1.18*(c - l); c = I*c; return pow(max(c, vec3(0.0)), vec3(2.2)); }
      float r1(vec2 p){ vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
      void main(){ vec2 d = vUv - 0.5; float r2 = dot(d*vec2(1.0, boy.y/boy.x)*2.0, d*vec2(1.0, boy.y/boy.x)*2.0); vec2 k = d*r2*ca*0.004;
        vec3 c = vec3(texture(t, vUv - k).r, texture(t, vUv).g, texture(t, vUv + k).b);
        vec3 b = texture(p1, vUv).rgb, h = texture(p2, vUv).rgb; c = mix(c, b, parilti) + h*halo*parilti*vec3(1.0, 0.42, 0.20);
        c *= exp2(poz); c *= 1.0 - karartma*smoothstep(0.15, 1.25, r2);
        c = agx(c); c = c*isikRenk + golgeRenk*(1.0 - c)*(1.0 - c);
        c = mix(c, solmaRenk, solma);
        c = mix(c*12.92, 1.055*pow(max(c, vec3(1e-6)), vec3(1.0/2.4)) - 0.055, step(0.0031308, c));
        vec2 g = gl_FragCoord.xy; float n = r1(g + tohum*61.7) + r1(g*0.71 + tohum*37.1 + 91.0) - 1.0; float l = dot(c, vec3(0.3,0.6,0.1)); c += n*gren*(0.35 + 0.65*(1.0 - l))*(1.0 - solma) + (r1(g + 7.7) - 0.5)/255.0;
        o = vec4(clamp(c, 0.0, 1.0), 1.0); }`,
      { t: { value: null }, p1: { value: null }, p2: { value: null }, boy: { value: new THREE.Vector2() }, poz: { value: 0 }, parilti: { value: .05 }, halo: { value: .3 }, karartma: { value: .3 }, gren: { value: .03 }, ca: { value: .3 }, doygun: { value: 1 }, kontrast: { value: 1 }, tohum: { value: 0 }, solma: { value: 0 }, golgeRenk: { value: new THREE.Vector3() }, isikRenk: { value: new THREE.Vector3(1, 1, 1) }, solmaRenk: { value: new THREE.Vector3() } });
  }
  temizle(rt, renk = 0x000000) { this.r.setRenderTarget(rt); this.r.setClearColor(renk, 1); this.r.clear(true, true, false); }
  biriktirBasla() { this.temizle(this.birikim); this.r.setRenderTarget(this.birikim); this.r.setClearColor(0, 0); this.r.clear(true, false, false); }
  /** Ana hedefi birikime ekle. kam ve acik verilirse önce küçük bir mercek yumuşatması: az örnekte bokeh noktalı görünmesin. */
  biriktir(agirlik, kam = null, acik = 0) { let k = this.ana; if (kam && acik > 0) { this.dof(kam, acik, Math.min(12, this.h / 1080 * 12)); k = this.son; } this.gTopla.u.t.value = k.texture; this.gTopla.u.a.value = agirlik; this.gTopla.ciz(this.r, this.birikim); }
  /** Alan derinliği: ana -> son. acik: mercek çapı (m), R: en büyük yarıçap (yarım çözünürlük pikseli) */
  dof(kam, acik, R) {
    const r = this.r, w = this.w, h = this.h, f = 0.5 * h / Math.tan(kam.fov * Math.PI / 360), olcek = acik * 0.5 * f * 0.5 / R;
    this.gDofHazir.u.t.value = this.ana.texture; this.gDofHazir.u.d.value = this.ana.depthTexture; this.gDofHazir.u.yk.value.set(kam.near, kam.far, this.bak.odak, olcek); this.gDofHazir.u.tx.value.set(1 / w, 1 / h); this.gDofHazir.ciz(r, this.dofA);
    this.gDof.u.t.value = this.dofA.texture; this.gDof.u.px.value.set(2 / w, 2 / h); this.gDof.u.R.value = R; this.gDof.ciz(r, this.dofB);
    this.gDofBirles.u.t.value = this.ana.texture; this.gDofBirles.u.b.value = this.dofB.texture; this.gDofBirles.u.d.value = this.ana.depthTexture; this.gDofBirles.u.R.value = R; this.gDofBirles.ciz(r, this.son);
  }
  /** Sonuçlandır: film ise birikim, canlı ise ana hedef üzerinden. kam: THREE.PerspectiveCamera (canlı DOF için) */
  sonuc({ film = false, kam = null, tohum = 0, cikti = null } = {}) {
    const r = this.r, b = this.bak, w = this.w, h = this.h; let kaynak = film ? this.birikim : this.ana;
    if (!film && kam && b.acik > 0) { this.dof(kam, b.acik, Math.min(22, h / 1080 * 22)); kaynak = this.son;
    } else if (!film) { this.gKopya.u.t.value = this.ana.texture; this.gKopya.ciz(r, this.son); kaynak = this.son; }
    let on = kaynak; this.pir.forEach((p, i) => { this.gIn.u.t.value = on.texture; this.gIn.u.px.value.set(1 / on.width, 1 / on.height); this.gIn.u.ilk.value = i ? 0 : 1; this.gIn.ciz(r, p); on = p; });
    for (let i = this.pir.length - 1; i > 0; i--) { this.gCik.u.t.value = this.pir[i].texture; this.gCik.u.px.value.set(1 / this.pir[i].width, 1 / this.pir[i].height); this.gCik.u.g.value = 1; this.gCik.ciz(r, this.pir[i - 1]); }
    const u = this.gSon.u; u.t.value = kaynak.texture; u.p1.value = this.pir[0].texture; u.p2.value = this.pir[Math.min(3, this.pir.length - 1)].texture; u.boy.value.set(w, h); u.tohum.value = tohum % 97.3;
    for (const k of ['poz', 'parilti', 'halo', 'karartma', 'gren', 'ca', 'doygun', 'kontrast', 'solma']) u[k].value = b[k];
    u.parilti.value = b.parilti / Math.max(1, this.pir.length) ; u.golgeRenk.value.fromArray(b.golgeRenk); u.isikRenk.value.fromArray(b.isikRenk); u.solmaRenk.value.fromArray(b.solmaRenk);
    this.gSon.ciz(r, cikti); r.setRenderTarget(null);
  }
}
