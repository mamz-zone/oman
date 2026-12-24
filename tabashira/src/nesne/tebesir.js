// Tebeşir, silgi ve toz: filmin tek nesnesi.
//   tebesir/hacim.js  döşenen 3B gürültü          tebesir/govde.js  gövdenin uzaklık alanı, ışığı
//   tebesir/golge.js  düştüğü yüzeydeki gölgesi   tebesir/tablo.js  her tanenin doğum anı (durumsuz)
//   tebesir/toz.js    tane, bulut, kırıntı        tebesir/iz.js     yoldaki toz izi
//   tebesir/silgi.js  silgi                       tebesir/oluk.js   oluktaki eski kırıklar
//   tebesir/leke.js   ilk vuruşun tahtadaki izi
import * as THREE from 'three';
import { Z, yum, karanlik, adimBul, ADIMLAR, filmSaniyesi } from '../cekirdek/plan.js';
import { TAHTA, SINIF, OLUK, yolda } from '../cekirdek/dunya.js';
import { dunyaKamerasi } from '../cekirdek/kamera.js';
import { cizgiS } from '../cekirdek/yazilar.js';
import { kalem as kalemT } from '../cekirdek/kalem.js';
import { geceT } from '../sahne/gok.js';
import { hacimKur } from './tebesir/hacim.js';
import { govdeMalzemesi, durusYaz, isikU, KUTU } from './tebesir/govde.js';
import { tebesirGolgesi } from './tebesir/golge.js';
import { tabloKur, VURUS_T, ElTablosu } from './tebesir/tablo.js';
import { tozKur } from './tebesir/toz.js';
import { silgiKur } from './tebesir/silgi.js';
import { olukKur } from './tebesir/oluk.js';
import { izKur } from './tebesir/iz.js';
import { lekeKur } from './tebesir/leke.js';
import { qalamKur } from './qalam.js';
import { AR } from '../cekirdek/dil.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// tebeşirin gölgesini alan düzlemler
const YUZ = {
  tahta: { o: V(0, 0, TAHTA.z + 0.0001), u: V(1, 0, 0), v: V(0, 1, 0), n: V(0, 0, 1), x0: TAHTA.x0, x1: TAHTA.x1, y0: TAHTA.y0, y1: TAHTA.y1 },
  duvar: { o: V(0, 0, 0.0008), u: V(1, 0, 0), v: V(0, 1, 0), n: V(0, 0, 1), x0: SINIF.x0, x1: TAHTA.x0 - TAHTA.cerceve, y0: 0, y1: SINIF.h },
  pencere: { o: V(SINIF.x0 + 0.0008, 0, 0), u: V(0, 0, -1), v: V(0, 1, 0), n: V(1, 0, 0), x0: -1.6, x1: 0, y0: 0, y1: SINIF.h },
  oluk: { o: V(0, OLUK.y - 0.0003, 0), u: V(1, 0, 0), v: V(0, 0, 1), n: V(0, 1, 0), x0: TAHTA.x0, x1: TAHTA.x1, y0: 0.0622, y1: 0.1215 },
  yer: { o: V(0, 0, 0), u: V(1, 0, 0), v: V(0, 0, 1), n: V(0, 1, 0), x0: -1.2, x1: 1.2, y0: -1.2, y1: 1.2 },
};
// Sokak lambaları: sokak modülü b.lambalar = [[x, y, z, güç, beyazlık 0..1], ...] verirse onlar; yoksa aynı dizilişin kopyası (sağda, 24,5 m'de bir). Tebeşir geçtikçe yanarlar.
const LAMBA = (() => { const o = []; for (let s = 66.5; s < 446; s += 24.5) { const q = yolda(s, {}), y = new THREE.Vector3().crossVectors(q.n, q.t).normalize(); o.push([q.p.x - y.x * 2.63, q.p.y + 5.45, q.p.z - y.z * 2.63, 1]); } return o; })();
const yanan = T => T < Z('dere', 4.1) ? 1e3 : -30 - 470 * Math.min(1, (T - Z('dere', 4.1)) / 1.8);

export async function kur(b) {
  const kok = new THREE.Group(); b.sahne.add(kok); const hac = hacimKur(b.r), isk = isikU(b), tablo = tabloKur();
  const m = govdeMalzemesi(b, hac, isk), o = new THREE.Mesh(KUTU, m); o.frustumCulled = false; o.renderOrder = 20; kok.add(o);
  const gol = tebesirGolgesi(b, m.uniforms, isk), toz = tozKur(b, hac, tablo, isk, b.kalite < 0.75 ? 0.4 : 1), sil = silgiKur(b, hac, isk), olk = olukKur(b, hac, isk), iz = izKur(b, hac, isk), leke = lekeKur(b, hac, isk, kalemT(VURUS_T, 0).p.setZ(TAHTA.z), VURUS_T); for (const x of [leke.o, gol.o, ...toz.L, ...sil.L, ...olk.L]) kok.add(x);
  const qalam = AR ? qalamKur(b) : null; if (qalam) kok.add(qalam.o, qalam.raf);
  // bulut ve iz: yumuşak oldukları için küçük hedefte çizilip sahneye tek örtüyle konur
  const elT = new ElTablosu(), elToz = tozKur(b, hac, elT, isk, 0.5); for (const x of elToz.L) kok.add(x);
  const kucuk = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), ayri = new THREE.Scene(); for (const x of [...toz.BL, ...elToz.BL, iz.o]) ayri.add(x);
  const ot = { t: { value: kucuk.texture }, zP: { value: new THREE.Vector2() }, perde: { value: 0 }, ters: { value: new THREE.Matrix4() }, uKam: b.U.uKam }, og = new THREE.BufferGeometry(); og.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const ortu = new THREE.Mesh(og, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: ot, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `uniform mat4 ters; uniform vec3 uKam; out vec2 k; out vec3 d; void main(){ k = position.xy*0.5 + 0.5; vec4 p = ters*vec4(position.xy, 0.5, 1.0); d = p.xyz/p.w - uKam; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    // perde: kamera sınıfın içinden dışarıdaki ize bakıyorsa örtü pencere duvarının hemen ardında durur (duvar ve pervaz onu keser)
    fragmentShader: `precision highp float; in vec2 k; in vec3 d; out vec4 o; uniform sampler2D t; uniform vec2 zP; uniform float perde; uniform vec3 uKam; void main(){ vec2 y = 0.5/vec2(textureSize(t, 0)); o = 0.25*(texture(t, k + y) + texture(t, k - y) + texture(t, k + vec2(y.x,-y.y)) + texture(t, k + vec2(-y.x,y.y))); if(o.a < 0.0008) discard; gl_FragDepth = 0.0; if(perde > 0.5){ float s = (-4.43 - uKam.x)/min(d.x, -1e-4); float zg = (viewMatrix*vec4(uKam + d*s, 1.0)).z; gl_FragDepth = clamp((zP.x*zg + zP.y)/(-zg)*0.5 + 0.5, 0.0, 1.0); } }` })); ortu.frustumCulled = false; ortu.renderOrder = 24; kok.add(ortu);
  const kA = new THREE.PerspectiveCamera(34, 16 / 9, 0.05, 9000), kB = kA.clone(), oA = {}, oB = {}, k = { p: V(0, 0, 0), a: V(0, 1, 0), n: V(0, 0, 1), L: 0.08 }, vp = (c, h) => h.copy(c.projectionMatrix).multiply(c.matrixWorldInverse), q = {};
  // Durakta geçen süre. Filmde plandan (ta = film saniyesi); canlıda T'nin durduğu andan beri akan ortam zamanı. Uygulama b.bekleme verirse o.
  const can = { T: NaN, ta: 0, bek: 0, once: 1.5 }, beklemeSn = (T, ta, A) => { if (b.bekleme !== undefined) return b.bekleme; if (b.film) return T >= A.T1 - 1e-6 ? Math.max(0, ta - filmSaniyesi(T)) : 0; if (T !== can.T) { if (can.bek > 0.2) can.once = can.bek; can.T = T; can.ta = ta; } return can.bek = Math.max(0, ta - can.ta); };
  return { ad: 'tebesir', kok, etkin: () => true, tablo, parca: { govde: [o], golge: [gol.o], tane: [toz.L[0]], kirinti: toz.L.slice(1), bulut: toz.BL, iz: [iz.o], silgi: sil.L, oluk: olk.L, ortu: [ortu] }, guncelle(T, ta, kam) {
    const K = b.kalem, e = kam.projectionMatrix.elements, u = toz.u, dt = b.film ? 1 / 120 / (b.ornek || 9) : 1 / 240, A = adimBul(T), bek = beklemeSn(T, ta, A), el = b.el && (b.el.w ?? 0) > 0.5;
    k.p.copy(K.p); k.a.copy(K.a); k.n.copy(K.n); k.L = K.L; if (T >= Z('silgi', 5) && !el) k.p.y -= 0.0014; if (T < VURUS_T && !el && !K.temas) k.p.addScaledVector(K.n, 0.030 * (1 - Math.exp(-(VURUS_T - T) * 8.5)));                 // ilk vuruş: tahtaya hızla gelir
    // ışık: sınıfın içi mi dışarısı mı, ne kadar karanlık
    const gece = geceT(T), kar = karanlik(T), ic = T > Z('donus', 0) || k.p.x > -5.6, kr = Math.max(kar, ic ? 0 : gece); isk.tbIc.value = ic ? 1 : 0; { const y = ic ? 0 : 1 - yum(Z('dere', 8.3), Z('dere', 9.2), T); isk.tbGece.value.set(0.62 + 0.20 * y, 0.70 - 0.06 * y, 0.66 - 0.24 * y).multiplyScalar(kr * (1 - 0.35 * y)); isk.tbDUc.value.set(0.95 + 0.05 * y, 1.00 - 0.10 * y, 0.93 - 0.25 * y).multiplyScalar(kr * (K.temas ? 1 : 0.55)); iz.u.izR.value.set(0.92 + 0.10 * y, 0.94 - 0.10 * y, 0.87 - 0.22 * y); }      // sokakta lambanın sıcağı, denizde göğün yeşil akı
    { const m = kam.matrixWorld.elements; isk.tbGeceYon.value.set(-0.62 * m[0] + 0.62 * m[4] + 0.48 * m[8], -0.62 * m[1] + 0.62 * m[5] + 0.48 * m[9], -0.62 * m[2] + 0.62 * m[6] + 0.48 * m[10]).normalize(); }          // karanlıkta ışık kameranın sol üstünden, yumuşak
    isk.tbDUcP.value.copy(k.p).addScaledVector(k.n, 0.004); const s = cizgiS(T); { const x = Math.sin(s * 0.23 + 0.7) + 0.7 * Math.sin(s * 0.081 + 2) + 0.4 * Math.sin(s * 0.61); isk.tbGolgeli.value = ic ? 1 : 1 + (0.22 + 0.78 * yum(-0.35, 0.45, x) - 1) * yum(34, 60, s); }
    { const L = b.lambalar && b.lambalar.length ? b.lambalar : LAMBA, g = 24 * yum(0.18, 0.50, gece); if (ic || g <= 0) for (const l of isk.tbLam.value) l.w = 0; else { const yk = L.map(l => [Math.hypot(l[0] - k.p.x + 1.5, l[2] - k.p.z), l]).sort((a, b) => a[0] - b[0]).slice(0, 4); yk.forEach(([, l], i) => { isk.tbLam.value[i].set(l[0], l[1], l[2], yanan(T) < l[0] ? g * (l[3] ?? 1) : 0); const y = l[4] || 0; isk.tbLamR.value[i].set(1 - 0.20 * y, 0.60 + 0.06 * y, 0.27 + 0.23 * y); }); } }
    // gövde ve gölgesi
    m.uniforms.zP.value.set(e[10], e[14]); const yuzde = K.n.y > 0.8 && !ic || k.p.z < 0.6 && ic || k.p.x < -3.4 && ic ? 1 : 0; durusYaz(m.uniforms, k, { yuvar: K.yuvar || 0, temas: K.temas && yuzde ? 1 : 0, yuz: yuzde });
    { let d = null; if (ic) { if (k.p.x < -3.5 && k.n.x > 0.5) d = YUZ.pencere; else if (k.p.y < TAHTA.y0 - 0.01) d = YUZ.oluk; else if (k.p.z < 0.7) d = k.p.x < TAHTA.x0 - TAHTA.cerceve ? YUZ.duvar : YUZ.tahta; } else if (K.n.y > 0.8 && K.temas && s < 481) { d = YUZ.yer; d.o.copy(k.p); d.n.copy(k.n); d.u.copy(yolda(s, q).t); d.v.crossVectors(d.u, d.n); } if (d) gol.guncelle(k, d, ic ? b.isik.U.gYon.value : isk.uGunes.value); else gol.o.visible = false; gol.u.tbYari.value = b.film ? 0.0022 : 0.0055; }
    for (const x of [...sil.L, ...olk.L]) x.visible = true; sil.guncelle(b.silgi, kam); olk.guncelle(kam); if (!ic) for (const x of [...sil.L, ...olk.L]) x.visible = false;
    iz.guncelle(T, kam, gece, bek); leke.guncelle(T);
    // tozun ekrandaki izi için bir adım önceki kamera
    dunyaKamerasi(T, ta, kA, oA); dunyaKamerasi(T - dt, ta - dt, kB, oB); if (kA.position.distanceTo(kam.position) > 0.03) { vp(kam, u.vpA.value); u.vpB.value.copy(u.vpA.value); } else { vp(kA, u.vpA.value); if (!b.film && ic) u.vpB.value.copy(u.vpA.value); else vp(kB, u.vpB.value); }      // canlıda oda kamerayla bulanıklaşmaz: toz da yalnız kendi hızıyla uzar
    u.uSon.value = Math.floor(tablo.say(T)); { const v = T + bek - tablo.son(T) < 5.2; for (const x of [...toz.L, ...toz.BL]) x.visible = v; } u.yT.value = T + bek; u.yAra.value = A.T0; u.yEk.value = A.i < 1 ? 0 : b.film ? ADIMLAR[A.i - 1].bekle : Math.max(1.5, can.once); u.yTa.value = ta; u.yDt.value = dt; u.kP2.value.copy(k.p); u.kA2.value.copy(k.a); u.kL2.value = k.L; u.odak.value = b.motor.bak.odak; u.acik.value = b.motor.bak.acik; u.bokeh.value = b.film ? 0.66 : 0.9;
    // sunanın eli: yalnız canlıda, kendi küçük tablosuyla
    if (!b.film && (b.el || ta - elT.sonTa < 5 && ta >= elT.sonTa)) { elT.guncelle(ta, b.el, k, b.silgi); const v = elToz.u; for (const n of ['vpA', 'vpB']) v[n].value = u[n].value; v.uSon.value = elT.son; v.yT.value = v.yTa.value = ta; for (const n of ['yDt', 'kL2', 'odak', 'acik', 'bokeh']) v[n].value = u[n].value; v.kP2.value.copy(k.p); v.kA2.value.copy(k.a); }
    { const g = !b.film && elT.son > 0 && ta - elT.sonTa < 5 && ta >= elT.sonTa; for (const x of [...elToz.L, ...elToz.BL]) x.visible = g; }
    if (qalam) { qalam.guncelle(k, ic, ic ? kar : gece); for (const x of [o, leke.o, iz.o, ...toz.L, ...toz.BL, ...olk.L, ...elToz.L, ...elToz.BL]) x.visible = false; }
    ot.zP.value.set(e[10], e[14]); ot.ters.value.multiplyMatrices(kam.matrixWorld, kam.projectionMatrixInverse); ot.perde.value = !ic && kam.position.x > -4.3 || iz.o.visible && kam.position.x > -4.3 ? 1 : 0;
  },
  once(r, kam) { ortu.visible = ayri.children.some(x => x.visible); if (!ortu.visible) return; const bol = b.film ? 2 : 3, w = Math.ceil(b.motor.w / bol), h = Math.ceil(b.motor.h / bol); if (kucuk.width !== w || kucuk.height !== h) kucuk.setSize(w, h); r.setRenderTarget(kucuk); r.setClearColor(0, 0); r.clear(true, false, false); r.render(ayri, kam); r.setRenderTarget(null); } };
}
