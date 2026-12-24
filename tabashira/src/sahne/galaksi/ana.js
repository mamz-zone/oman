// Uzay: tebeşir tozundan galaksi, kara delik, çetele, dönüş. Parçalar galaksi/ klasöründe:
//   isin.js  Schwarzschild ışın tabloları     doku.js  desen ve çizik dokuları     disk.js  kara delik + disk (tam ekran geçiş)
//   tane.js  tebeşir taneleri, yıldızlar      soz.js   sözler, çetele, tebeşirin yolu  bakis.js  kamera ve zaman eğrileri
import { AR } from '../../cekirdek/dil.js';
import * as THREE from 'three';
import { Z, yum, yum5 } from '../../cekirdek/plan.js';
import { dunyaKamerasi, titre } from '../../cekirdek/kamera.js';
import * as G from '../../cekirdek/glsl.js';
import { isinTablosu, TersTablo } from './isin.js';
import { desenDokusu, satirDokusu, izDokusu } from './doku.js';
import { diskKur, parKur, dumanKur } from './disk.js';
import { taneKur } from './tane.js';
import { poz, kendiPoz, durum, KAYMA } from './bakis.js';
import { TAHTA } from '../../cekirdek/dunya.js';
import * as S from './soz.js';
export const tahtaCetele = S.tahtaCetele, CETELE = S.CETELE;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), RAD = Math.PI / 180;

/** Uzayın o andaki payı (uygulama.js uzayPayi ile aynı); pozlama geçişte dünyanınkine karışır */
const pay = T => T < Z('donus', 0) ? yum(Z('delik', 0.6), Z('delik', 3.6), T) : 1 - yum(Z('donus', 5.0), Z('donus', 7.6), T);

export async function kur(b) {
  const kok = new THREE.Group(); b.uzay.add(kok); const r = b.r, tab = isinTablosu(), ters = new TersTablo(tab), v = x => ({ value: x });
  const U = { jTab: v(tab), tTers: v(ters.rt.texture), tDesen: v(b.kalite < 0.75 ? desenDokusu(r, 2048, 1024) : desenDokusu(r)), tSat: v(satirDokusu(b.yazi.rastgele)), uPi: v(new THREE.Matrix4()), uKd: v(new THREE.Matrix3()), uC: v(V3(0, -2, 0.3)), uD: v(2), uRs: v(0.1), uAkis: v(0), uTeta: v(0), uSar: v(0), uBicim: v(1), uBulut: v(0), uKal: v(1), uDis: v(14), uUs: v(1.9), uX: v(1), uDop: v(3), uTahta: v(0), uSis: v(0), uAp: v(0.001),
    uIsikT: v(1), uTel: v(1.25), uYog: v(0.6), uCiz: v(1), uTane: v(0.45), uPar: v(0.07), uGol: v(new THREE.Vector4(0.5, 0.5, 0.1, 0.3)), tTahta: v(null), uTv: v(0), uGec: v(0), uDes: v(0), uKap: v(0), tIz: v(null), tIz2: v(null), uIzT: v(0), uT0: v(0), uDu: v(0), uLos: v(V3(2.9, 1.2, 0.02)), uPxF: v(1000), uAcik: v(0.01), uOdak: v(1.6), uEk: v(new THREE.Vector2(1, 0)), uYil: v(1), uH: v(1080) };
  const P = { lx: 0, us: 0, dop: 3, acik: 1, dis: 1, yil: 1, tel: 1.25, yog: 0.60, ciz: null, tane: 1, par: 0.07, hava: 0.35, kir: 1, yazi: 0.80, yazK: 0.22, keb: 1.9, du: 0.0165 };
  U.tIz.value = U.tIz2.value = izDokusu(r);
  const disk = diskKur(U), t = taneKur(U, b.kalite < 0.75 ? 3 : 1); kok.add(disk, t.yildiz, t.ikinci, t.disk, t.hava, t.kirinti);
  // ışığın dağılması: diskin küçük kopyası
  const pr = new THREE.WebGLRenderTarget(480, 270, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }), ps = new THREE.Scene(), pd = new THREE.Mesh(disk.geometry, disk.material), du = new THREE.WebGLRenderTarget(480, 270, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), ds = new THREE.Scene(), par = parKur(U, pr.texture, du.texture); ds.add(dumanKur(U)); pd.frustumCulled = false; ps.add(pd); kok.add(par);

  // ---- sözler: kara deliğin ışığını alan tebeşir yazısı
  const uYaz = v(new THREE.Vector4(1, 0.2, 0, 0)), isikli = { U: { uYaz }, glsl: `uniform vec4 uYaz; vec3 gelenIsik(vec3 p){ return vec3(1.0, 0.99, 0.965)*uYaz.x + vec3(1.0, 0.95, 0.86)*uYaz.y/(0.22 + dot(p, p)); }` };
  const duz = { o: V3(0, 0, 0), u: V3(1, 0, 0), v: V3(0, 1, 0) }, gA = new THREE.Group(), gB = new THREE.Group(); gA.matrixAutoUpdate = gB.matrixAutoUpdate = false; kok.add(gA, gB); const L = [];
  const levha = (liste, grup, son, pm) => { const l = new b.yazi.Levha(liste, duz, { pay: 0.03, pm, isikli }); l.o.renderOrder = 10; l.o.material.depthTest = false; grup.add(l.o); L.push({ l, T0: Math.min(...liste.map(p => p.T0 || S.CETELE[0].T0)), T1: Math.max(...liste.map(p => (p.sure ? p.T0 + p.sure : S.CETELE[S.CETELE.length - 1].T1))) + 0.05, son }); return l; };
  const cTahta = [Z('donus', 4.4), Z('donus', 5.0)];   // takım tahtaya oturunca yerini tahtanın kendi çizimine bırakır
  levha(S.OTESI, gA, S.OTESI_SON, 1700); levha([S.BASLIK], gB, S.BASLIK_SON, 1700); levha([S.ALT], gB, S.BASLIK_SON, 1700); levha(S.TAKIM, gB, cTahta, 1700); levha([S.DONUP], gB, S.DONUP_SON, 1700);
  // yazan tebeşir
  const kal = new THREE.Mesh(new THREE.LatheGeometry((AR ? [[0, 0], [0.0010, 0.0], [0.0016, 0.03], [0.0028, 0.09], [0.0046, 0.13], [0.0050, 0.5], [0.0050, 0.73], [0.0055, 0.74], [0.0055, 0.97], [0.0044, 1.0], [0, 1.0]] : [[0, 0.004], [0.0021, 0.0], [0.0036, 0.022], [0.0045, 0.075], [0.0049, 0.16], [0.0050, 0.5], [0.0051, 0.95], [0.0047, 0.985], [0.0038, 1.0], [0, 1.0]]).map(p => new THREE.Vector2(...p)), 30), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uYaz, gor: v(1) }, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `out vec3 wp, nn, lp; void main(){ lp = position; vec4 w = modelMatrix*vec4(position,1.0); wp = w.xyz; vec3 n0 = normalize(vec3(normal.x, normal.y*0.05, normal.z)); if(abs(normal.y) > 0.92) n0 = vec3(0.0, sign(normal.y), 0.0); nn = normalize(mat3(modelMatrix)*n0); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `precision highp float; precision highp int; in vec3 wp, nn, lp; out vec4 o; uniform float gor; ${isikli.glsl} ${G.gurultu} void main(){ vec3 b = vec3(dg3(lp*vec3(620,18,620)), dg3(lp*vec3(620,18,620) + 9.0), 0.5) - 0.5, e = vec3(dg3(lp*vec3(1500,44,1500)), dg3(lp*vec3(1500,44,1500) + 9.0), 0.5) - 0.5, n = normalize(nn + b*0.75 + e*0.55), l = normalize(-wp), v = normalize(cameraPosition - wp); float w = 0.5 + 0.5*dot(n, l), cuk = smoothstep(0.30, 0.42, dg3(lp*vec3(760,22,760) + 21.0)), k = (0.07 + 0.20*max(dot(n, v), 0.0) + 0.80*pow(w, 2.3))*mix(0.55, 1.0, cuk); vec3 c = vec3(0.88,0.87,0.83)*(0.80 + 0.30*dg3(lp*vec3(1600,48,1600)))*mix(1.0, 1.10, smoothstep(0.10, 0.0, lp.y)); ${AR ? 'c = mix(vec3(0.88), vec3(0.70,0.03,0.03), max(step(lp.y, 0.045), max(step(0.735, lp.y), step(0.64, lp.y)*step(lp.y, 0.665)))); k = max(k, 0.30);' : ''} o = vec4(c*gelenIsik(wp)*k*1.45, gor); }` }));
  kal.renderOrder = 12; kal.frustumCulled = false; kok.add(kal);

  const durakD = kendiPoz(Z('delik', 12), null), durakM = kendiPoz(Z('masal', 10), null), M = (p, q, s = 1) => new THREE.Matrix4().compose(p, q, V3(s, s, s)), q0 = new THREE.Quaternion();
  gA.matrix.multiplyMatrices(M(durakD.p, durakD.q), M(V3(0, 0, -S.YUK / 2 / Math.tan(durakD.fov * RAD / 2)), q0));
  const YB = 1.10, dB = YB / 2 / Math.tan(durakM.fov * RAD / 2), yerB = V3(-(960 - 112) / 1080 * YB - S.TAKIM_KOSE.x, -S.TAKIM_KOSE.y - 0.006, -dB), tahtaM = new THREE.Matrix4().makeTranslation(-KAYMA.x, -KAYMA.y, 0);
  const eks = V3(), Y = V3(0, 1, 0), bh = V3(), p1 = V3(), q1 = new THREE.Quaternion(), s1 = V3(), K1 = new THREE.Matrix4(), P1 = new THREE.Matrix4();
  const kd = new THREE.PerspectiveCamera(), od = {}, p2 = V3(), q2 = new THREE.Quaternion(), P2 = new THREE.Matrix4();
  const takimYeri = (T, ta) => { // masalda kameranın önünde asılı (el titremesi yok, arkasında kara delik kayar); dönüşte ekranda kalarak tahtadaki yerine süzülür ve tahtanın düzlemine oturur
    if (T <= Z('donus', 0)) { const k = kendiPoz(Math.max(T, Z('masal', 0)), null); gB.matrix.multiplyMatrices(M(k.p, k.q), M(yerB, q0)); return; } const sa = yum(Z('donus', 1.2), Z('donus', 4.1), T), sb = yum(Z('donus', 3.2), Z('donus', 4.3), T); if (sb >= 1) { gB.matrix.copy(tahtaM); return; }
    const k = poz(b, T, null); K1.compose(k.p, k.q, V3(1, 1, 1)); dunyaKamerasi(Z('donus', 4.6), ta, kd, od); kd.position.sub(KAYMA); kd.updateMatrixWorld(); P1.copy(kd.matrixWorld).invert().multiply(tahtaM).decompose(p1, q1, s1);   // son karede tahtadaki yeri (kamera uzayında)
    eks.copy(yerB).setZ(-YB / 2 / Math.tan(k.fov * RAD / 2)); p1.lerpVectors(eks, p1, sa); q1.slerpQuaternions(q0, q1, sa); P2.copy(K1).invert().multiply(tahtaM).decompose(p2, q2, s1); p1.lerp(p2, sb); q1.slerp(q2, sb); gB.matrix.multiplyMatrices(K1, M(p1, q1));
  };

  // ---- dönüşün sonu: gerçek tahta, loş ışıkta, bizim kameramızla (dünya sahnesi devralırken yalnız ışık değişsin diye)
  let tr = null; const kb = new THREE.PerspectiveCamera();
  function tahtaCiz(T, ta, k) {
    const m = b.moduller?.tahta; if (!m || !m.kok) { U.uTv.value = 0; return; } const w = b.motor.w, h = b.motor.h; if (!tr || tr.width !== w || tr.height !== h) { tr?.dispose(); tr = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: true }); U.tTahta.value = tr.texture; }
    kb.copy(k); kb.position.add(KAYMA); kb.updateMatrixWorld(); kb.projectionMatrix.copy(k.projectionMatrix); kb.projectionMatrixInverse.copy(k.projectionMatrixInverse); const I = b.isik.U, g = I.gRenk.value.clone(), o = I.gOrtam.value, gg = I.gGun.value, e = b.U.uKam.value.clone(), gv = m.kok.visible;
    b.U.uKam.value.copy(kb.position); m.guncelle?.(T, ta, kb); m.once?.(r, kb, T, ta); I.gRenk.value.set(0, 0, 0); I.gGun.value = 1; I.gOrtam.value = 1; m.kok.visible = true; r.setRenderTarget(tr); r.setClearColor(0, 1); r.clear(true, true, false); r.render(m.kok, kb); r.setRenderTarget(null); I.gRenk.value.copy(g); I.gGun.value = gg; I.gOrtam.value = o; b.U.uKam.value.copy(e); m.kok.visible = gv; U.uTv.value = 1;
  }

  return { ad: 'galaksi', uzay: true, kok, P, U, tahtaCetele, etkin: T => T > Z('delik', 0) && T < Z('donus', 8),
    kamera(T, ta, k, bak) { const o = poz(b, T, ta); k.position.copy(o.p); k.quaternion.copy(o.q); k.fov = o.fov; k.near = 0.01; k.far = 400; k.updateProjectionMatrix(); k.updateMatrixWorld(); const w = pay(T); bak.poz += (o.poz - bak.poz) * w; bak.acik *= 1 - w; },
    once(r, k, T, ta) {
      const s = durum(T, ta), D = k.position.length(), f = 0.5 * b.motor.h / Math.tan(k.fov * RAD / 2); U.uC.value.copy(k.position); U.uD.value = D; U.uPi.value.copy(k.projectionMatrixInverse); U.uKd.value.setFromMatrix4(k.matrixWorld);
      U.uRs.value = s.rs; U.uAkis.value = s.akis; U.uT0.value = T - Z('delik', 1); U.uTeta.value = s.teta; U.uSar.value = s.sar; U.uBicim.value = s.bicim; U.uBulut.value = s.bulut; U.uKal.value = s.kal; U.uDis.value = s.dis * P.dis; U.uUs.value = s.us + P.us; U.uX.value = Math.pow(2, s.lx + P.lx); U.uDop.value = P.dop; U.uTahta.value = s.tahta; U.uSis.value = s.sis;
      U.uTel.value = P.tel; U.uYog.value = P.yog; U.uCiz.value = P.ciz ?? s.ciz; U.uTane.value = s.tane * P.tane; U.uDes.value = s.des; U.uKap.value = s.kap; U.uGec.value = yum(Z('donus', 5.0), Z('donus', 6.6), T); U.uEk.value.set(P.hava, s.kir * P.kir); U.uAp.value = 1 / f; U.uPxF.value = f; U.uAcik.value = s.acik * D * P.acik * (1 - s.tahta); U.uOdak.value = D * 0.84; U.uYil.value = P.yil * (1 - s.des); U.uH.value = b.motor.h;
      if (s.des > 0) { const y = b.moduller?.tahta?.yuzey?.texture; U.tIz.value = y || U.tIz2.value; U.uIzT.value = y ? (TAHTA.x1 - TAHTA.x0) / (y.image?.width || 8192) : 0; }
      ters.guncelle(r, D, s.rs); t.ikinci.visible = s.rs > 0.002 && s.bicim > 0.02 && s.tahta < 1; t.disk.visible = t.hava.visible = s.tahta < 1; t.kirinti.visible = s.kir > 0.01;
      bh.set(0, 0, 0).project(k); const uc = s.rs / D; U.uGol.value.set(bh.x * 0.5 + 0.5, bh.y * 0.5 + 0.5, Math.max(2.598 * s.rs * Math.sqrt(1 - uc), s.kap * 0.262) / D * f / b.motor.h, 0.08);
      if (s.tahta > 0) tahtaCiz(T, ta, k);
      U.uPar.value = P.par * (1 - s.tahta); par.visible = s.tahta < 1; if (par.visible) { r.setRenderTarget(pr); r.setClearColor(0, 0); r.clear(true, false, false); r.render(ps, k); r.setRenderTarget(null); }
      U.uDu.value = P.du * Math.pow(s.bulut, 1.5); if (U.uDu.value > 1e-5) { r.setRenderTarget(du); r.render(ds, k); r.setRenderTarget(null); }
      // sözler
      uYaz.value.set(P.yazi + (0.55 - P.yazi) * s.tahta, P.yazK * (1 - s.tahta), 0, 0); takimYeri(T, ta); gA.visible = T < S.OTESI_SON[1]; gB.visible = T > S.BASLIK.T0;
      for (const o of L) { o.l.o.visible = T > o.T0 && T < o.son[1]; o.l.u.sol.value = yum(o.son[0], o.son[1], T); if (o.l.o.visible) o.l.guncelle(r, Math.min(T, o.T1)); } r.setRenderTarget(null);
      const c = S.ucYeri(T); kal.visible = !!c && c.gor > 0.01 && T < Z('donus', 7.7);
      if (kal.visible) { // ucun yeri; bir düzlemden ötekine uçarken iki yer arasında
        const G1 = c.grup ? gB : gA, ta1 = ta * 0.9; kal.position.set(c.x, c.y, c.z + 0.0006).applyMatrix4(G1.matrix); eks.set(0.74, -0.50, 0.46).normalize().transformDirection(G1.matrix); kal.quaternion.setFromUnitVectors(Y, eks);
        if (c.grup2 !== undefined) { const G2 = c.grup2 ? gB : gA; p2.set(c.x2, c.y2, c.z2 + 0.0006 + c.kalk).applyMatrix4(G2.matrix); kal.position.lerp(p2, c.u); eks.set(0.74, -0.50, 0.46).normalize().transformDirection(G2.matrix); kal.quaternion.slerp(q2.setFromUnitVectors(Y, eks), c.u); }
        kal.rotateX(titre(ta1, 41) * 0.10); kal.rotateZ(titre(ta1, 42) * 0.10); const kb1 = P.keb + (1 - P.keb) * yum(Z('donus', 2.4), Z('donus', 4.6), T); kal.scale.set(kb1, (b.kalem?.L || 0.025) * kb1, kb1); kal.material.uniforms.gor.value = c.gor;   // tahtaya yaklaşırken dünyadaki tebeşirin gerçek boyuna iner
      }
    } };
}
