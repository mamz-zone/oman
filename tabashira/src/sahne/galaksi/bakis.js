// Uzayın yönetmen defteri: kamera yolu ve bütün zaman eğrileri. Hepsi (T, ta)'nın saf fonksiyonu.
// Uzayın kökeni kara delik; 1 birim 1 metre. Disk xy düzleminde, normali +z: köken tahtadaki MERKEZ'e, disk tahtanın yüzüne denk gelir.
import * as THREE from 'three';
import { Z, ADIM, kis, oran, yum, yum5, kar } from '../../cekirdek/plan.js';
import { titre } from '../../cekirdek/kamera.js';
import { MERKEZ } from '../../cekirdek/desen.js';
import { TAHTA } from '../../cekirdek/dunya.js';
import { SAR0 } from './disk.js';
export const KAYMA = new THREE.Vector3(MERKEZ[0], MERKEZ[1], TAHTA.z), RS = 0.10;      // RS: Schwarzschild yarıçapı; en içteki kararlı yörünge 3 RS = 0.30 = silinmiş yuvarlak
const RAD = Math.PI / 180;
// D: uzaklık, el: diskin üstünden yükseklik (derece), az: çevrede dönme, sx sy: kara deliğin ekrandaki yeri (-1..1), rl: eğiklik (+: sol kanat aşağıda), poz: EV
const K = [
  { T: Z('delik', -0.5), D: 30, el: 33, az: -66, sx: -0.066, sy: 0.13, rl: 2, fov: 50, poz: 0.6 },
  { T: Z('delik', 3.8), D: 15.5, el: 45, az: -38, sx: 0.02, sy: 0.05, rl: 7, fov: 43, poz: 0.6 },
  { T: Z('delik', 6.8), D: 6.6, el: 33, az: -18, sx: 0.11, sy: 0.02, rl: 10, fov: 41, poz: 0.6 },
  { T: Z('delik', 9.4), D: 2.85, el: 16.5, az: -5, sx: 0.28, sy: -0.02, rl: 9.5, fov: 40, poz: 0.6 },
  { T: Z('delik', 12), D: 1.68, el: 7.6, az: 0, sx: 0.415, sy: -0.075, rl: 9, fov: 40, poz: 0.6, dur: 1 },
  { T: Z('masal', 3.2), D: 2.12, el: 8.4, az: 5, sx: 0.60, sy: -0.02, rl: 9, fov: 40, poz: 0.6 },
  { T: Z('masal', 10), D: 1.98, el: 9.0, az: 9, sx: 0.62, sy: 0.0, rl: 9, fov: 40, poz: 0.6, dur: 1 },
];
const AD = ['lD', 'el', 'az', 'sx', 'sy', 'rl', 'fov', 'poz']; for (const k of K) k.lD = Math.log(k.D);
const eg = (a, b, c, h0, h1) => { const d0 = (b - a) / h0, d1 = (c - b) / h1; return d0 * d1 <= 0 ? 0 : 3 * (h0 + h1) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1); };
// dönüş: disk yandan görünüşten tam karşıya açılır; tek yumuşak hareket, sonu tahtanın karşısı
const SON = { D: 2.885, el: 89.9, az: 0, sx: 0.158, sy: 0.006, rl: 0, fov: 34, poz: 0 }; SON.lD = Math.log(SON.D);
function anahtar(T) {
  if (T > K[K.length - 1].T) { const A = K[K.length - 1], u = yum(Z('donus', 0.15), Z('donus', 4.95), T), o = {}; for (const a of AD) o[a] = kar(A[a], SON[a], u); o.D = Math.exp(o.lD); return o; }
  let i = 0; while (i < K.length - 2 && K[i + 1].T <= T) i++; const A = K[i], B = K[i + 1], dt = B.T - A.T, u = kis((T - A.T) / dt), u2 = u * u, u3 = u2 * u, P = K[i - 1], S = K[i + 2], o = {};
  for (const a of AD) { const ma = A.dur || !P ? 0 : eg(P[a], A[a], B[a], A.T - P.T, dt), mb = B.dur || !S ? 0 : eg(A[a], B[a], S[a], dt, S.T - B.T); o[a] = (2 * u3 - 3 * u2 + 1) * A[a] + (u3 - 2 * u2 + u) * ma * dt + (-2 * u3 + 3 * u2) * B[a] + (u3 - u2) * mb * dt; }
  o.D = Math.exp(o.lD); return o;
}
const M4 = new THREE.Matrix4(), V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Kendi kameramızın duruşu: { p, q, fov, poz } ; ta null ise el titremesi yok (yazı düzlemleri buna göre dizilir) */
export function kendiPoz(T, ta = null) {
  const o = anahtar(T), t = ta === null ? () => 0 : titre, el = (o.el + t(ta * 0.7, 31) * 0.22) * RAD, az = (o.az + t(ta * 0.6, 32) * 0.35) * RAD, D = o.D * (1 + t(ta * 0.5, 33) * 0.004), ce = Math.cos(el), se = Math.sin(el), sa = Math.sin(az), ca = Math.cos(az);
  const p = V(sa * ce, -ca * ce, se).multiplyScalar(D), f = p.clone().normalize().negate(), yu = V(-sa * se, ca * se, ce), sg = f.clone().cross(yu), ro = -(o.rl + t(ta * 0.5, 34) * 0.25) * RAD, x = sg.clone().multiplyScalar(Math.cos(ro)).addScaledVector(yu, Math.sin(ro)), y = yu.clone().multiplyScalar(Math.cos(ro)).addScaledVector(sg, -Math.sin(ro));
  const q = new THREE.Quaternion().setFromRotationMatrix(M4.makeBasis(x, y, f.clone().negate())), th = Math.tan(o.fov * RAD / 2), v = V((o.sx + t(ta * 0.55, 35) * 0.006) * th * 16 / 9, (o.sy + t(ta * 0.55, 36) * 0.008) * th, -1).normalize();
  q.multiply(new THREE.Quaternion().setFromUnitVectors(V(0, 0, -1), v).invert()); return { p, q, fov: o.fov, poz: o.poz };
}
/** Son bölümde dünya kamerasına bağlanma payı */
export const dunyaPayi = T => yum(Z('donus', 4.6), Z('donus', 5.2), T);
/** Kameranın o andaki duruşu; dönüşte dünya kamerasına (b.kam, b.poz) birebir oturur. */
export function poz(b, T, ta) {
  const o = kendiPoz(T, ta), s = dunyaPayi(T); if (s <= 0) return o; const pw = b.kam.position.clone().sub(KAYMA); if (pw.z < 0.3) return o;
  o.p.lerp(pw, s); o.q.slerp(b.kam.quaternion, s); o.fov = kar(o.fov, b.kam.fov, s); o.poz = kar(o.poz, b.poz.e || 0, s); return o;
}

/** Zaman eğrileri */
export function durum(T, ta) {
  const d = t => Z('delik', t), n = t => Z('donus', t), o = {};
  o.bulut = 1 - yum5(d(0.9), d(6.0), T);                                 // 1: göğe dağılmış toz, 0: ince disk
  o.bicim = yum(d(2.6), d(6.4), T);                                      // sarmal kolların belirmesi
  o.sar = -SAR0 * (1 - yum5(d(-1.0), d(8.0), T));                         // henüz sarılmamış açı
  o.teta = -2.5 * (1 - yum5(d(-0.4), d(12), T));                         // bütün galaksinin dönmesi
  // tanelerin yörüngede akması: ta ile sürer, dönüşte yavaşlayıp donar
  { const a = 1.8, c = 4.5, e = T - n(0); if (e <= 0) o.akis = ta; else { const x = kis((e - a) / (c - a)), I = x * x * x * x * (x * x - 3 * x + 2.5); o.akis = ta - e + Math.min(e, a) + (x - I) * (c - a); } }
  o.rs = RS * (1 - yum5(n(1.5), n(4.1), T)); if (o.rs < 3e-5) o.rs = 0;     // bükülme (görünmeyecek kadar küçülünce tam sıfır: çok küçük sayılar gölgelendiricide taşıyor)
  o.kap = yum(n(1.6), n(2.7), T);                                        // boş yuvarlak: gölge çekilirken karanlık kalır, tahtada silinmiş göbek olur
  o.des = yum(n(1.9), n(3.7), T);                                        // yoğunluk: galaksinin geniş kolları -> tahtadaki izin kendisi
  o.kal = 1 - yum5(n(2.4), n(4.6), T);                                   // diskin kalınlığı
  o.tahta = yum5(n(3.9), n(4.98), T);                                    // ışıyan toz -> tahtadaki mat tebeşir
  o.dis = Math.exp(kar(Math.log(15), Math.log(1.35), yum(d(8.5), Z('masal', 1.5), T)) - 0.32 * yum(n(0), n(1.8), T));   // galaksinin görünen dış yarıçapı
  o.us = kar(1.15, 2.4, yum(d(5.0), d(10.5), T));                        // merkeze doğru parlamanın dikliği (göz yakında karanlığa alışır)
  o.lx = kar(kar(3.35, 1.0, yum(d(4.5), d(11.0), T)), -0.1, yum(n(1.6), n(3.6), T));      // disk parlaklığı (log2)
  o.sis = (1 - yum(d(5.5), d(10.5), T));                                 // merkezdeki yaygın ışık (uzaktan)
  o.acik = kar(0.0020, 0.0046, yum(d(7.0), d(11.5), T));                 // mercek çapı / uzaklık
  o.ciz = kar(kar(0.46, 0.84, yum(d(6.4), d(10.8), T)), 0.45, o.des);    // uzaktan bulut, yakından çizik çizik tebeşir
  o.tane = kar(0.85, 0.42, yum(d(6.4), d(10.8), T));                     // yuvarlak tane payı
  o.kir = yum(d(0.4), d(2.4), T) * kar(1, 0.45, yum(d(9), d(12), T)) * (1 - 0.7 * yum(Z('masal', 0), Z('masal', 2), T)) * (1 - yum(n(1.5), n(3.4), T));   // kameranın yanından geçen kırıntılar
  return o;
}
