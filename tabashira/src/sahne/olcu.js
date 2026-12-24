// Ölçekli çizgi: tahtadan sonra duvar, denizlik, cephe, avlu, sokak, rıhtım, deniz (kesik).
// Duvardaki ve gökteki yazılar; yolda ölçüm tarihleri (gerçek yerlerinde, 1 cm = 3 saniyelik iş).
import * as THREE from 'three';
import { YOL, S_KIYI, S_KARSI, OLCUM, yolda } from '../cekirdek/dunya.js';
import { YAZILAR, cizgiS, CIZGI } from '../cekirdek/yazilar.js';
import { Z, yum, oran } from '../cekirdek/plan.js';
import * as G from '../cekirdek/glsl.js';
import { DIL, AR } from '../cekirdek/dil.js';
import { TARIH_EN } from '../cekirdek/ingilizce.js';
import { NAR, NAR_AC } from '../cekirdek/tema.js';
export const KESIK = 40, KESIK_DOLU = 0.56;                         // m: kesik çizginin aralığı ve dolu oranı
/** Çizginin s metreye vardığı T */
export const varisT = s => { let [a, b] = CIZGI.dere; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; cizgiS(m) < s ? a = m : b = m; } return (a + b) / 2; };

export async function kur(b) {
  const kok = new THREE.Group(); b.sahne.add(kok); const { P, N, S } = YOL, i0 = S.findIndex(s => s > 7.5), pos = [], nor = [], tan = [], ds = [], idx = [];
  for (let i = i0; i < P.length; i++) { const t = P[Math.min(P.length - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize(); for (const y of [-1, 1]) { pos.push(P[i].x, P[i].y, P[i].z); nor.push(N[i].x, N[i].y, N[i].z); tan.push(t.x, t.y, t.z); ds.push(S[i], y); } const k = (i - i0) * 2; if (i > i0) idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('nor', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('tn', new THREE.Float32BufferAttribute(tan, 3)); g.setAttribute('sy', new THREE.Float32BufferAttribute(ds, 2)); g.setIndex(idx);
  const u = { uS: { value: 0 }, uKam: b.U.uKam, uPiksel: b.U.uPiksel, gece: { value: 0 }, uTa: b.U.uTa, ...b.isik.U };
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    vertexShader: `in vec3 nor, tn; in vec2 sy; uniform vec3 uKam; uniform float uPiksel, uTa; out vec3 wp; out vec2 q; out float kal, uz;
      void main(){ vec3 p = position; float d = distance(p, uKam); if(sy.x > ${S_KIYI.toFixed(1)}) p.y += 0.06*sin(p.x*0.55+uTa*1.1)+0.05*sin(p.x*0.23-uTa*0.8)+0.0006*d;
        float gercek = sy.x < 12.3 ? 0.0085 : sy.x < ${S_KIYI.toFixed(1)} ? 0.020 : 0.10, en = max(gercek, d*uPiksel*3.0)${AR ? '*3.4' : ''}; vec3 yan = normalize(cross(nor, tn)); p += yan*sy.y*en*0.5 + nor*(0.002 + d*0.0004); wp = p; q = vec2(sy.x, sy.y*en*0.5); kal = en; uz = d; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0); }`,
    fragmentShader: `precision highp float; precision highp int; in vec3 wp; in vec2 q; in float kal, uz; uniform float uS, gece, uTa; out vec4 o; ${b.isikGLSL} ${G.gurultu} ${G.tebesir}
      void main(){ if(q.x > uS) discard; float y = abs(q.y)/(kal*0.5), uc = 1.0, y0 = y; ${AR ? 'y *= 3.4;' : ''} float deniz = step(${S_KIYI.toFixed(1)}, q.x);
        if(deniz > 0.5){ float k = fract((q.x-${S_KIYI.toFixed(1)})/${KESIK.toFixed(1)}), pay = max(0.012, uz*0.0); uc = smoothstep(0.0,0.012,k)*(1.0-smoothstep(${(KESIK_DOLU - 0.012).toFixed(3)},${KESIK_DOLU.toFixed(3)},k)); if(uc < 0.01) discard; }
        float kir = 0.86 + 0.22*(dg2(vec2(q.x*7.0, 3.0))-0.5) + 0.25*(dg2(vec2(q.x*0.9, 9.0))-0.5);      // basınç dalgalanması
        float a = tebesirOrt(q, (1.0-smoothstep(0.50,1.0,y))*kir*uc); ${AR ? `{ float c = 1.0 - smoothstep(0.62, 1.05, y), h = pow(max(0.0, 1.0 - y0), 2.2)*0.55; float A = max(c, h)*uc; o = vec4(mix(${NAR}*0.9, mix(${NAR}*1.3, ${NAR_AC}*1.6, 1.0 - smoothstep(0.0, 0.55, y)), c), A); return; }` : ''} vec3 L = q.x < 12.2 ? gelenIsik(wp) : mix(vec3(1.10,0.86,0.60), vec3(1.10,1.09,1.00)*(1.0+0.25*deniz), gece); o = vec4(vec3(0.86,0.85,0.80)*L, a); }` });
  const cz = new THREE.Mesh(g, m); cz.frustumCulled = false; cz.renderOrder = 5; kok.add(cz);
  const isikli = { U: b.isik.U, glsl: b.isikGLSL };
  const L = YAZILAR.filter(y => y.yer !== 'tahta').map(y => { const ic = y.yer === 'pencereDuvari', l = new b.yazi.Levha([{ vurus: y.dizi.vurus, kutu: y.dizi.kutu, T0: y.T, kalin: y.kalin }], y.d, { pm: ic ? 1600 : 1400 / Math.max(0.5, y.d.H / 1.6), isikli: ic && !AR ? isikli : null, parlak: ic ? 1.35 : y.yer === 'oda' ? 0.95 : 0.62 }); l.o.renderOrder = 20; kok.add(l.o); return { y, l }; });
  // yolda ölçüm tarihleri: çizginin sağında, yol yazısı gibi boyuna uzatılmış; tebeşir geçerken bir anda yazılır
  const YOL_YAZI = OLCUM.filter(o => !AR && o.s > 13 && o.s < 470).map((o, i) => { const q = yolda(o.s, {}), sag = q.t.clone().cross(q.n).normalize(), T0 = varisT(o.s) - 0.06, boy = 0.40, dizi = b.yazi.diz(DIL === 'en' ? TARIH_EN[o.tarih] : o.tarih, { x: 0.62, y: 0.02, boy, hizala: AR ? 'sag' : 'sol', sure: 0.22, tohum: 401 + i }), cizik = { x: new Float32Array([-0.34, 0.40]), y: new Float32Array([0, 0]), p: new Float32Array([1, 1]), t: new Float32Array([0, 0.04]) }; dizi.kutu.x0 = Math.min(dizi.kutu.x0, -0.4);
    const l = new b.yazi.Levha([{ vurus: [...dizi.vurus, cizik], kutu: dizi.kutu, T0, kalin: 0.075 }], { o: q.p.clone().addScaledVector(q.n, 0.012), u: sag, v: q.t.clone().multiplyScalar(2.6) }, { pay: 0.12, pm: 260, parlak: 1.0 }); l.o.renderOrder = 4; kok.add(l.o); return { l, T0 }; });
  return { ad: 'olcu', kok, etkin: T => T > Z('taskin', 10) && T < Z('delik', 3), guncelle(T) { u.uS.value = cizgiS(T); u.gece.value = yum(Z('dere', 2.5), Z('dere', 7), T); cz.visible = u.uS.value > 7.5; for (const { y, l } of L) { l.o.visible = T > y.T && T < y.son + 1; l.u.sol.value = yum(y.son, y.son + 0.9, T); } for (const { l, T0 } of YOL_YAZI) l.o.visible = T > T0 && T < Z('karsi', 3); },
    once(r, kam, T) { for (const { y, l } of L) if (l.o.visible) l.guncelle(r, Math.min(T, y.T1 + 1)); for (const { l, T0 } of YOL_YAZI) if (l.o.visible) l.guncelle(r, Math.min(T, T0 + 1)); } };
}
