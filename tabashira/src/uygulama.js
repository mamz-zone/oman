// Uygulama çekirdeği: bağlamı kurar, modülleri yükler, tek kare çizer. Sunum (ana.js) ve denetim araçları (kontrol/) bunu kullanır.
import * as THREE from 'three';
import { Motor } from './cekirdek/motor.js';
import * as plan from './cekirdek/plan.js';
import { Isik, isikGLSL } from './cekirdek/isik.js';
import { dunyaKamerasi, kurKam, ucBagla } from './cekirdek/kamera.js';
import { cizgiS } from './cekirdek/yazilar.js';
import { kalem, silgi } from './cekirdek/kalem.js';
import * as yazi from './yazi/yazi.js';
const { Z, yum } = plan;
/** Uzay sahnesinin payı: 0 dünya, 1 uzay */
export const uzayPayi = T => T < Z('donus', 0) ? yum(Z('delik', 0.6), Z('delik', 3.6), T) : 1 - yum(Z('donus', 5.0), Z('donus', 7.6), T);
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

export async function uygulama(moduller, { tuval = null, en = 1920, boy = 1080, msaa = 4, deneme = false, kalite = 1, ilerle = null } = {}) {
  tuval ||= document.body.appendChild(document.createElement('canvas'));
  const motor = new Motor(tuval, { msaa, en, boy }), r = motor.r, U = { uT: { value: 0 }, uTa: { value: 0 }, uKam: { value: new THREE.Vector3() }, uEkran: { value: new THREE.Vector2(en, boy) }, uPiksel: { value: 0.001 } };  // uPiksel: 1 m uzakta bir pikselin boyu (m)
  const b = { THREE, r, motor, U, plan, yazi, sahne: new THREE.Scene(), uzay: new THREE.Scene(), isik: new Isik(r), isikGLSL, film: false, el: null, kalem: null, kalite }, kam = new THREE.PerspectiveCamera(34, 16 / 9, 0.05, 9000), uKam = new THREE.PerspectiveCamera(40, 16 / 9, 0.01, 1e5);
  ucBagla(T => { const o = kalem(T, 0); return [o.p.x, o.p.y, o.p.z]; }, cizgiS); b.kam = kam; b.uKam = uKam; b.poz = {};
  const M = []; for (const [ad, m] of Object.entries(moduller)) { const t0 = performance.now(), x = await m.kur(b); x.ad ||= ad; M.push(x); if (deneme) console.log(`${ad} kuruldu ${(performance.now() - t0).toFixed(0)} ms`); await ilerle?.(M.length, Object.keys(moduller).length + 1); }
  b.moduller = Object.fromEntries(M.map(m => [m.ad, m])); b.isik.yon(); if (b.isik.rt) { r.setRenderTarget(b.isik.rt); r.setClearColor(0xffffff, 1); r.clear(true, true, false); r.setRenderTarget(null); }   // gölge haritası hiç çizilmese de tanımlı olsun
  // canlı açılış: gölgelendiriciler arka planda derlenir ki tarayıcı donmasın, sahne değişince takılmasın
  if (ilerle) { const bek = ms => new Promise(c => setTimeout(c, ms)); for (const s of [b.sahne, b.uzay]) try { r.setRenderTarget(motor.ana); const p = r.compileAsync(s, kam); r.setRenderTarget(null); await Promise.race([p, bek(90000)]); } catch (e) { console.warn('on derleme:', e.message); } await ilerle(M.length + 1, M.length + 1); }
  const uzayli = M.some(m => m.kamera);

  const bakVars = { ...motor.bak };   // bakış ayarları her karede varsayılana döner; modüller kamera()/guncelle() içinde değiştirebilir
  function kur(T, ta, { kamEl = null, odak = null, acik = null, poz = null } = {}) {
    Object.assign(motor.bak, bakVars); U.uT.value = T; U.uTa.value = ta; b.kalem = kalem(T, ta, b.el); b.silgi = silgi(T, ta, b.el); const o = b.poz; dunyaKamerasi(T, ta, kam, o);
    if (kamEl) { o.p.set(...kamEl.slice(0, 3)); o.h.set(...kamEl.slice(3, 6)); o.o.copy(o.h); o.fov = kamEl[6] || 34; o.roll = 0; kurKam(kam, o); }
    if (odak) o.odak = odak; if (acik !== null) o.a = acik; motor.bak.poz = poz ?? o.e; motor.bak.odak = o.odak; motor.bak.acik = o.a;
    let w = uzayli ? uzayPayi(T) : 0; if (kamEl) w = T > Z('delik', 2) && T < Z('donus', 6) && uzayli ? w : (w > 0.5 ? 1 : 0);
    if (w > 0) for (const m of M) m.kamera?.(T, ta, uKam, motor.bak); return w;
  }
  const mercek = (k, dx, dy, odak, jx, jy) => { // k kamerasını mercek üstünde kaydır, odak düzlemi sabit
    const e = k.projectionMatrix.elements, sag = new THREE.Vector3().setFromMatrixColumn(k.matrixWorld, 0), yuk = new THREE.Vector3().setFromMatrixColumn(k.matrixWorld, 1); k.position.addScaledVector(sag, dx).addScaledVector(yuk, dy); k.updateMatrixWorld();
    e[8] += -e[0] * dx / odak + jx * 2 / motor.w; e[9] += -e[5] * dy / odak + jy * 2 / motor.h; k.projectionMatrixInverse.copy(k.projectionMatrix).invert();
  };
  function sahneCiz(T, ta, w) {
    const katman = (sahne, k, uz) => { U.uKam.value.setFromMatrixPosition(k.matrixWorld); U.uPiksel.value = 2 * Math.tan(k.fov * Math.PI / 360) / motor.h; for (const m of M) if ((!!m.uzay) === uz) { const e = m.etkin ? m.etkin(T) : true; if (m.kok) m.kok.visible = e; if (e) { m.guncelle?.(T, ta, k); m.once?.(r, k, T, ta); } } if (!uz) b.isik.once(); };
    if (w < 1) { katman(b.sahne, kam, false); motor.temizle(motor.ana); r.setRenderTarget(motor.ana); r.render(b.sahne, kam); }
    if (w > 0) { katman(b.uzay, uKam, true); const h = w < 1 ? motor.ikinci : motor.ana; motor.temizle(h); r.setRenderTarget(h); r.render(b.uzay, uKam);
      if (w < 1) { motor.gHarman.u.t.value = motor.ikinci.texture; motor.gHarman.u.a.value = w; motor.gHarman.ciz(r, motor.ana); } }
  }
  /** Bir kare. z: { T, ta, adim } ; ornek > 1 ise biriktirir (hareket bulanıklığı + alan derinliği). hizT: T'nin akış hızı (durakta 0) */
  function kare(z, { ornek = 1, hizT = 1, tohum = 0, ustT = Infinity, ...ek } = {}) {
    const film = b.film = ornek > 1; b.isik.U.gYum.value = film ? 0.7 : 2.0;
    if (!film) { const w = kur(z.T, z.ta, ek); if (b._gj) { b.isik.yon(); b._gj = false; } sahneCiz(z.T, z.ta, w); motor.sonuc({ kam: w < 1 ? kam : null, tohum }); return; }
    motor.biriktirBasla(); const rot = (tohum * 0.61803) % 1 * 6.2832;
    for (let i = 0; i < ornek; i++) {
      const f = (i + 0.5) / ornek / 120, T = Math.min(z.T + f * hizT, ustT), w = kur(T, z.ta + f, ek), a = Math.sqrt((i + 0.5) / ornek) * motor.bak.acik * 0.5, q = i * 2.39996 + rot, jx = halton(i + 1, 2) - 0.5, jy = halton(i + 1, 3) - 0.5;
      if (w < 1) mercek(kam, Math.cos(q) * a, Math.sin(q) * a, motor.bak.odak, jx, jy); if (w > 0) { uKam.updateProjectionMatrix(); uKam.updateMatrixWorld(); mercek(uKam, 0, 0, 1, jx, jy); }
      if (w < 1 && T < Z('dere', 3) || T > Z('donus', 3)) { const g = Math.sqrt(halton(i + 1, 5)) * 0.0062, h = halton(i + 1, 7) * 6.2832; b.isik.yon([Math.cos(h) * g, Math.sin(h) * g]); b._gj = true; }
      sahneCiz(T, z.ta + f, w); motor.biriktir(1 / ornek, w < 1 ? kam : null, motor.bak.acik * 1.5 / Math.sqrt(ornek));
    }
    motor.sonuc({ film: true, tohum });
  }
  /** Denetim: tek kare ver (data url). film:true ise x film saniyesidir. */
  async function kareVer(x, s = {}) {
    const z = s.film ? plan.filmde(x) : { T: x, ta: s.ta ?? plan.filmSaniyesi(x) + 1.5, adim: plan.adimBul(x).i, bekleme: 0 }; if (s.ta !== null && s.ta !== undefined) z.ta = s.ta;
    const ek = { kamEl: s.kam, odak: s.odak, acik: s.acik, poz: s.poz }, a = plan.ADIMLAR[z.adim], hizT = z.bekleme > 0 || z.T >= a.T1 ? 0 : 1; kare(z, { ornek: s.alt || 1, hizT, ustT: a.T1, tohum: Math.round((s.film ? x : z.T) * 60), ...ek }); let ms = 0;
    if (s.hiz) { const p = new Uint8Array(4), gl = r.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); const t0 = performance.now(); for (let i = 0; i < 12; i++) { kare(z, { ornek: s.alt || 1, hizT, ustT: a.T1, ...ek }); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); } ms = (performance.now() - t0) / 12; }
    return { veri: tuval.toDataURL(s.tur || 'image/jpeg', 0.92), T: z.T, adim: a.ad, ms };
  }
  return { b, motor, kare, kareVer, plan, kam, uKam, tuval, M };
}
