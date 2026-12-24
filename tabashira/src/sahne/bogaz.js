// Deniz, karşı kıyı, bizim yamacın geri kalanı, köprüler, tekneler, martılar. Parçalar bogaz/ klasöründe:
//   arazi.js kıyı çizgisi ve tepeler · kent.js sokak, yapı, ışık üreteci · kentag.js / simgeag.js ağlar ve malzemeler · yapilar.js cami, köprü, vapur · tekne.js hareketliler · su.js dalga, ayna, su
import * as THREE from 'three';
import { DENIZ_Y } from '../cekirdek/dunya.js';
import { Z } from '../cekirdek/plan.js';
import { disariGorunur } from './gok.js';
import { IZ, KIYI_IZ } from './bogaz/arazi.js';
import { kentKur } from './bogaz/kentag.js';
import { simgeKur } from './bogaz/simgeag.js';
import { tekneKur } from './bogaz/tekne.js';
import { kubraKur } from './oman/kubra.js';
import { AR } from '../cekirdek/dil.js';
import { Dalga, Ayna, suMalzemesi, SU_Y, suGeo } from './bogaz/su.js';

export async function kur(b) {
  const kok = new THREE.Group(); b.sahne.add(kok);
  const ortak = { ...b.gok, uKam: b.U.uKam, uTa: b.U.uTa, uPiksel: b.U.uPiksel, uAyna: { value: 0 }, uGoz: { value: new THREE.Vector3() }, uPikselB: { value: 0.001 }, uOlc: { value: 1 }, uKat: { value: 1 } }; Object.defineProperty(ortak, 'isikU', { value: ortak, enumerable: false });
  const yans = new THREE.Group(); kok.add(yans); const simge = simgeKur(b, ortak), kent = kentKur(b, ortak, simge.isik), tekne = tekneKur(b, ortak); yans.add(kent, simge.kok, tekne.kok); if (AR) yans.add(kubraKur(b, ortak));
  // kıyıya uzaklık dokusu (su için)
  const h = new Uint16Array(KIYI_IZ.length); for (let i = 0; i < h.length; i++) h[i] = THREE.DataUtils.toHalfFloat(Math.max(-4000, Math.min(4000, KIYI_IZ[i]))); const sd = new THREE.DataTexture(h, IZ.nx, IZ.nz, THREE.RedFormat, THREE.HalfFloatType); sd.minFilter = sd.magFilter = THREE.LinearFilter; sd.needsUpdate = true;
  const dalga = new Dalga(b.r), ayna = new Ayna(b.r), su = suMalzemesi(b, ortak, dalga, ayna, { doku: sd, k: new THREE.Vector4(IZ.x0 - IZ.a / 2, IZ.z0 - IZ.a / 2, 1 / (IZ.nx * IZ.a), 1 / (IZ.nz * IZ.a)) });
  const deniz = new THREE.Mesh(suGeo(), su.m); deniz.position.set(-1200, SU_Y, 1500); deniz.renderOrder = 20; deniz.frustumCulled = false; kok.add(deniz);
  const say = y => { kent.yapi.geometry.instanceCount = y ? kent.yapi.userData.yakin : kent.yapi.userData.hepsi; kent.isik.geometry.setDrawRange(0, y ? kent.isik.userData.yakin : kent.isik.userData.hepsi); simge.kok.agac.visible = tekne.marti.visible = kent.baca.visible = !y; kent.duman.visible = !y && b.gok.uGece.value < 0.95; };
  return { ad: 'bogaz', kok, etkin: T => T < Z('delik', 3.7) || T > Z('donus', 4.8),
    guncelle(T, ta, kam) { kok.visible = disariGorunur(kam); if (!kok.visible) return; const g = b.gok.uGece.value; kent.isik.visible = tekne.araba.visible = g > 0.3; tekne.guncelle(T, ta, su.u.uIz, su.u.uIzB); },
    once(r, kam, T, ta) { if (!kok.visible) return; dalga.ciz(ta); deniz.position.set(kam.position.x, SU_Y, kam.position.z); deniz.updateMatrixWorld();
      const w = b.motor.w, h = b.motor.h, p = b.U.uKam.value, bak = b.motor.bak, odakP = bak.acik * 0.5 * (0.5 * h / Math.tan(kam.fov * Math.PI / 360)) / Math.max(0.05, bak.odak); ayna.boyut(w / 2, h / 2);
      ortak.uAyna.value = 1; ortak.uGoz.value.set(p.x, 2 * DENIZ_Y - p.y, p.z); ortak.uPikselB.value = b.U.uPiksel.value * 2; ortak.uOlc.value = Math.max(0.62, h / 2160); ortak.uKat.value = 3.4; say(true);
      r.setRenderTarget(ayna.rt); r.setClearColor(0x000000, 0); r.clear(true, true, false); r.render(yans, kam); ayna.bulandir(); r.setRenderTarget(null);
      const a = su.u; a.a0.value = ayna.rt.texture; ayna.sev.forEach((s, i) => { a['a' + (i + 1)].value = s.texture; });
      // odak dışında kalan ışıklar: benek, örnekler arası boşluğu dolduracak kadar geniş çizilir
      ortak.uAyna.value = 0; ortak.uGoz.value.copy(p); ortak.uPikselB.value = b.U.uPiksel.value; ortak.uOlc.value = Math.max(0.62, 0.86 * h / 1080, odakP * (b.film ? 0.40 : 0.62)); ortak.uKat.value = 1; say(false); } };
}
