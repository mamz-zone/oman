// Gökteki dev çizimler: zaman, yer, hareket; önce tanıdıklarımız, sonra tanımadıklarımız; suya yansıma; toza dönüş.
import * as THREE from 'three';
import { Z, ADIM, yum, yum5, kis, kar, oran } from '../../cekirdek/plan.js';
import { KIYI, KARSI_X, DENIZ_Y } from '../../cekirdek/dunya.js';
import * as SE from './sekiller.js';
import * as BI from './bilinmez.js';
import * as UM from './umani.js';
import { AR } from '../../cekirdek/dil.js';
import { m4 } from './kit.js';
import { EKSEN, SAHNE, sahnede, OZ } from './yol.js';
import { PARCA, parcaGeo, yuzeyGeo, cizgiMal, ucMal, yuzeyMal, yansimaMal, tozMal } from './gl.js';
const S = t => Z('suru', t), { sin, cos, exp, min, max, PI } = Math;
// Tb: çizilmeye başladığı an (suru içi sn), D: çizilme süresi. Her biri bir öncekinden hızlı, ince ve ayrıntılı.
const UMANI = [
  { kur: UM.dalla, Tb: 1.84, D: 1.06, tane: 1.0, kal: 1.0, leke: .46, uc: 1.0, ucBoy: 11, yer: () => m4.zin(m4.tas(-205, 0, 390), m4.dy(.30)) },
  { kur: UM.ghanja, Tb: 2.62, D: 1.10, tane: .9, kal: 1.0, leke: .62, uc: .8, ucBoy: 9, yer: () => m4.tas(-78, 0, 90) },
  { kur: UM.qala, Tb: 3.46, D: 1.02, tane: .8, kal: 1.05, leke: .50, uc: .5, ucBoy: 9, yer: () => m4.zin(m4.tas(215, 0, -300), m4.dy(-.05), m4.olc(1.10)) },
  { kur: UM.khanjar, Tb: 4.22, D: .94, tane: .55, kal: .95, leke: .46, uc: .5, ucBoy: 8, yer: () => m4.zin(m4.tas(365, 330, 40), m4.dy(-.30), m4.dz(-.16), m4.olc(1.05)) },
  { kur: UM.majmar, Tb: 4.90, D: .80, tane: .35, kal: .95, leke: .60, uc: .7, ucBoy: 8, yer: () => m4.zin(m4.tas(-470, 0, -240), m4.olc(1.05)) },
  { kur: UM.sahwa, Tb: 5.50, D: .75, tane: .25, kal: .95, leke: .60, uc: .5, ucBoy: 8, yer: () => m4.zin(m4.tas(600, 0, -80), m4.dy(.3)) },
];
const TANIDIK = AR ? UMANI : [
  { kur: SE.tekerlek, Tb: 1.84, D: 1.06, tane: 1.0, kal: 1.0, leke: .46, uc: 1.0, ucBoy: 11, yer: s => m4.zin(m4.tas(-205, 0, 390), m4.dy(.46)) },
  { kur: SE.yelkenli, Tb: 2.62, D: 1.10, tane: .9, kal: 1.0, leke: .62, uc: .8, ucBoy: 9, yer: s => m4.tas(-78, 0, 90) },
  { kur: SE.kopru, Tb: 3.46, D: 1.02, tane: .8, kal: 1.05, leke: .50, uc: .5, ucBoy: 9, yer: s => m4.zin(m4.tas(175, 0, -330), m4.dy(-.05), m4.olc(1.14)) },
  { kur: SE.saat, Tb: 4.22, D: .94, tane: .55, kal: .95, leke: .46, uc: .5, ucBoy: 8, yer: s => m4.zin(m4.tas(372, 325, 40), m4.dy(-.40), m4.olc(1.0)) },
  { kur: SE.ucak, Tb: 4.90, D: .80, tane: .35, kal: .95, leke: .60, uc: .7, ucBoy: 8, yer: s => { const u = s * .9; return m4.zin(m4.tas(-520 + 150 * u + 34 * u * u, 330 + 34 * u + 9 * u * u, -120 + 120 * u + 26 * u * u), m4.dy(-.62 - .05 * u), m4.dz(.13), m4.dx(-.30 - .10 * u)); } },
  { kur: SE.roket, Tb: 5.50, D: .75, tane: .25, kal: .95, leke: .60, uc: .5, ucBoy: 8, yer: s => m4.zin(m4.tas(715, 0, -80), m4.dy(.3)) },
];
// tanımadıklarımızın ortak büyümesi: hızı sabit üstel, sonra durulur
const G0 = 6.9, G1 = 11.5, G2 = 13.5, HZ = 1.25; const lam = t => { t = max(t, G0); if (t < G1) return HZ * (t - G0); const w = G2 - G1, u = min(1, (t - G1) / w); return HZ * (G1 - G0) + HZ * w * (u - u * u * u + .5 * u * u * u * u); }, LAMS = lam(99);
const akis = t => { const a = 12.2, b = 13.8; if (t < a) return t; const u = min(1, (t - a) / (b - a)); return a + (b - a) * (u - u * u * u + .5 * u * u * u * u); };   // dönme zamanı: sözden önce durulur
const EGIM = Math.atan2(EKSEN[1], EKSEN[2]);                         // disk ekseni
const BILINMEZ = [
  { kur: () => BI.hucre120(), dog: 7.0, D: 1.3, son: 1.0, kal: 1.15, k: .95, d4: t => [.5 * t, .33 * t + .4, .21 * t + .5, .1 * t], don: t => [.35 + .1 * t, .3 * t] },
  { kur: () => BI.klein(), dog: 7.8, D: 1.3, son: 1.0, kal: 1.05, k: .85, d4: t => [.42 * t + .4, .36 * t + .3, .28 * t, .15 * t], don: t => [.5, .22 * t] },
  { kur: () => BI.calabi(), dog: 8.5, D: 1.2, son: 1.0, kal: 1.1, k: .8, o: 1.15, d4: t => [.55 * t, .37 * t + 1, .3 * t, .1 * t], don: t => [.4 + .1 * t, .3 * t] },
  { kur: () => BI.ceker({ ad: 'dequan', yol: 56, adim: 820 }), dog: 9.2, D: 1.4, son: 1.0, kal: 1.0, k: .62, o: 1.1, d4: t => [0, 0, 0, .35 * t], don: t => [1.15, .25 * t] },
  { kur: () => BI.hopf({ halkalar: [[92, 64, .8], [124, 36, .7]], bol: 170 }), dog: 9.7, D: 1.6, son: 1.0, kal: 1.0, k: .7, kalir: .16, buyuk: 1.6, toz: 1, d4: t => [.10 * (t - 13.8), .07 * (t - 13.8), 0, .30 * t], don: t => [-EGIM, 0] },
  { kur: () => BI.hopf({ halkalar: [[14, 44, 1], [32, 72, .85], [54, 96, .7]], bol: 160 }), dog: 9.7, D: 1.5, son: 1.0, kal: 1.1, k: .85, kalir: .5, buyuk: 1.95, toz: 4, d4: t => [.10 * (t - 13.8), .07 * (t - 13.8), 0, .30 * t], don: t => [-EGIM, 0] },
];
/** R4 döndürmesi (bilinmez.js don4 ile aynı sıra), sütun sıralı 4x4 */
const donMat = D => { const E = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]].map(e => BI.don4(e, D)); return E.flat(); };

export function devKur(b, suru) {
  const kok = new THREE.Group(), dev = new THREE.Group(); kok.add(dev); if (suru) dev.add(suru.uzakG);
  const O = { uBoy: { value: new THREE.Vector2() }, uPiksel: { value: .001 }, uKam: b.U.uKam, uAyna: { value: 0 }, uEnAz: { value: 1.5 }, uEnCok: { value: 14 }, uDeniz: { value: DENIZ_Y }, uTa: b.U.uTa, uAkis: { value: 0 }, uEks: { value: new THREE.Vector3(0, 1, 0) }, uYar: { value: 420 }, uPerde: { value: new THREE.Vector4(.5, .5, 1, 0) }, uIsikY: { value: new THREE.Vector3(.45, .75, -.5).normalize() }, uRenk: { value: new THREE.Vector3(.86, .85, .80) } };
  const Q = sahnede(...OZ), ortakD = () => ({ uTau: { value: 0 }, uSure: { value: 1 }, uSon: { value: 1 }, uDag: { value: 0 }, uQ: { value: new THREE.Vector4(Q.x, Q.y, Q.z, 0) } });
  const ekle = (g, m, sira) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = sira; dev.add(o); return o; };
  const L = TANIDIK.map((t, i) => { const o = t.kur(), M = new Float32Array(16 * PARCA), u = { ...O, ...ortakD(), uM: { value: M }, uKal: { value: t.kal }, uTane: { value: t.tane }, uParla: { value: .57 }, uOrt: { value: .5 }, uOpak: { value: .92 }, uKopya: { value: 0 }, uNabiz: { value: 0 }, uLeke: { value: t.leke }, uUcBoy: { value: t.ucBoy }, uUcOran: { value: t.uc }, uTozOran: { value: t.toz ?? .8 }, uTozOmur: { value: 2.6 }, uOrta: { value: new THREE.Vector4() } };
    const cg = parcaGeo(o.g), yg = yuzeyGeo(o.g), uc = { ...u, uSon: { value: 1 } }; return { ...t, o, u, uc, M, ag: [ekle(yg, yuzeyMal(u, true), 30 + i * .01), ekle(yg, yuzeyMal(u, false), 31 + i * .01), ekle(cg, cizgiMal(u), 32 + i * .01), ekle(cg, ucMal(uc), 33 + i * .01), ekle(cg, tozMal(u), 33.5 + i * .01)] }; });
  const B = BILINMEZ.map((t, i) => { const o = t.kur(), u = { ...O, ...ortakD(), uM: { value: new Float32Array(16) }, uD: { value: new Float32Array(16) }, uTip: { value: o.tip }, uKal: { value: t.kal }, uTane: { value: .25 }, uParla: { value: .95 }, uOpak: { value: .55 }, uKopya: { value: 0 }, uNabiz: { value: o.tip === 2 ? .12 : .16 }, uOrta: { value: new THREE.Vector4() } }, g = parcaGeo(o), ag = [ekle(g, cizgiMal(u, true), 34 + i * .01)]; if (t.toz) for (let k = 1; k <= t.toz; k++) ag.push(ekle(g, cizgiMal({ ...u, uKopya: { value: k } }, true), 34.5 + i * .01)); return { ...t, o, u, ag }; }); const ince = { value: 3 }; B.forEach(n => { n.u.uEnCok = ince; n.ag.forEach(a => { a.material.uniforms.uEnCok = ince; }); });
  // yansıma: çizimler aynalanıp yarım boy bir dokuya çizilir, dalgayla kırılıp su düzlemine eklenir
  const yu = { tYan: { value: null }, uKam: b.U.uKam, uBoy: O.uBoy, uPiksel: O.uPiksel, uTa: b.U.uTa, uGuc: { value: .82 } }, su = new THREE.Mesh(new THREE.PlaneGeometry(KIYI.x - KARSI_X, 9000, 48, 240).rotateX(-PI / 2), yansimaMal(yu)); su.position.set((KIYI.x + KARSI_X) / 2, DENIZ_Y + .1, 0); su.frustumCulled = false; su.renderOrder = 29; su.visible = false; kok.add(su); let rt = null;
  const M4 = new THREE.Matrix4(), v = new THREE.Vector3();

  function hazirla(T, ta) {
    const t = T - S(0), td = T - Z('delik', 0); O.uAkis.value = T; O.uPerde.value.set(.5, .575, .60, .90 * yum(12.6, 13.6, t) * (1 - yum(.2, 1.2, td)));
    { const a = EGIM - .20 * yum(0, 3.4, td); O.uEks.value.set(0, sin(a), -cos(a)); suru?.O.uEks.value.copy(O.uEks.value); suru?.O.uPerde.value.copy(O.uPerde.value); }                       // sahne ekseni -> dünya
    const em = t - 7.0;                                                       // tanıdıkların sökülüp Q'ya emilmesi
    for (const n of L) { const s = t - n.Tb, gor = s > 0 && em < 3.6; n.ag.forEach(a => { a.visible = gor; }); if (!gor) continue; const P = n.o.matris(s, ta), Y = m4.car(SAHNE, n.yer(s, ta)); P.forEach((p, i) => { n.M.set(m4.car(Y, p), i * 16); }); n.u.uTau.value = s / n.D; n.u.uSure.value = n.D; n.u.uDag.value = max(0, em); n.u.uSon.value = 1; n.ag[3].visible = s < n.D * 1.7; n.ag[1].visible = em < 1.2; n.ag[0].visible = em < 1.0; n.ag[4].visible = s < n.D + 2.8 && em < .4; }
    const sak = yum(12.4, 13.8, t);
    B.forEach((n, i) => { const s = t - n.dog, ol = 14 * exp(lam(t) - lam(n.dog)) * kar(1, n.buyuk || 1, yum(n.dog, 13, t)), a = akis(t), gor = s > 0 && ol < 3200 && td < 3.8; n.ag.forEach((a, k) => { a.visible = gor && (k === 0 || td > .02); }); if (!gor) return; const [ax, ay] = n.don(a), sal = .05 * sin(ta * .17 + i); const Y = m4.zin(SAHNE, m4.tas(...OZ), m4.dx(ax + sal * .5), m4.dy(ay + sal), m4.olc(ol)); n.u.uM.value.set(Y); const d = n.d4(a); n.u.uD.value.set(donMat([d[0] + sal * .4, d[1] + sal * .3, d[2], d[3] + (n.kalir ? .05 * ta % 6.283185 : sal)])); n.u.uTau.value = s / n.D; n.u.uSure.value = n.D; n.u.uDag.value = max(0, td); n.u.uQ.value.w = 1;
      const uzak = n.kalir ? 1 : (1 - yum(700, 1800, ol)) * kar(1, .5, yum(180, 900, ol)); const tom = yum(16, 240, ol); n.u.uKal.value = n.kal * kar(.42, 1, tom); n.u.uSon.value = n.k * uzak * kar(.62, 1, tom) * kar(1, n.kalir || 0, sak); n.u.uOrta.value.set(Q.x, Q.y, Q.z, ol * 1.6); });
  }
  const cizAyna = (r, kam, w, h) => { const by = O.uBoy.value.clone(), px = O.uPiksel.value; O.uBoy.value.set(w, h); O.uPiksel.value = px * b.motor.h / h; O.uAyna.value = 1; const e = O.uEnAz.value; O.uEnAz.value = 1.3; suru?.piksel(w, h, O.uPiksel.value); suru?.ayna(1); r.render(dev, kam); suru?.ayna(0); suru?.piksel(b.motor.w, b.motor.h, px); O.uAyna.value = 0; O.uBoy.value.copy(by); O.uPiksel.value = px; O.uEnAz.value = e; };
  const boyutla = () => { O.uBoy.value.set(b.motor.w, b.motor.h); O.uPiksel.value = b.U.uPiksel.value; O.uEnAz.value = 1.5 * max(b.motor.h / 1080, .62); O.uEnCok.value = 13 * b.motor.h / 1080; ince.value = 1.7 * b.motor.h / 1080; suru?.piksel(b.motor.w, b.motor.h, O.uPiksel.value); };
  const etkin = T => T > S(0) && T < Z('delik', 3.8);
  return { kok, guncelle(T, ta) { dev.visible = etkin(T); boyutla(); if (dev.visible) hazirla(T, ta); },
    once(r, kam, T, ta) { su.visible = false; if (!dev.visible) return; const w = b.motor.w >> 1, h = b.motor.h >> 1; if (!rt || rt.width !== w || rt.height !== h) { rt?.dispose(); rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); yu.tYan.value = rt.texture; } r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(true, true, false); cizAyna(r, kam, w, h); r.setRenderTarget(null); su.visible = true; } };
}
