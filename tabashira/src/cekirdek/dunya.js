// Dünyanın ölçüleri (metre). Her modül yerini buradan alır.
// Köken: tahta duvarının dibinin ortası. +x sağ, +y yukarı, +z öğrencilere doğru.
import * as THREE from 'three';
export const SINIF = { x0: -4, x1: 4, z0: 0, z1: 9.4, h: 3.3, duvar: 0.35, boyaY: 1.9 };   // boyaY: yağlı boyanın üst sınırı
export const TAHTA = { x0: -2.1, x1: 2.1, y0: 0.86, y1: 2.26, z: 0.04, cerceve: 0.06, cerceveZ: 0.062 };  // yazı yüzeyi z=0.04
export const OLUK = { y: 0.80, z0: 0.04, z1: 0.14 };                                        // tebeşir oluğu (tahtanın altında)
export const PENCERE = { y0: 0.95, y1: 2.75, goz: [[1.6, 3.6], [4.2, 6.2], [6.8, 8.8]] };   // x=-4 duvarında, z aralıkları
export const KAPI = { z0: 0.55, z1: 1.5, h: 2.1 };                                          // x=+4 duvarında
export const SIRA = { en: 1.2, boy: 0.42, yuk: 0.75, oturakYuk: 0.44, oturakBoy: 0.28, oturakAra: 0.16, sutun: [-2.45, 0, 2.45], satir: [2.5, 3.65, 4.8, 5.95, 7.1] };
export const MASA = { x: 2.75, z: 1.35, en: 1.3, boy: 0.65, yuk: 0.76 };                    // öğretmen masası
export const SAAT = { x: 0, y: 2.82, r: 0.17 };                                             // duvar saati, tahtanın üstünde

// Sıraların tek tek yeri: hiçbiri tam hizada durmaz. x,z: tabla ortasının ön kenarı; aci: y ekseninde küçük dönme (radyan)
export const SIRALAR = (() => { const o = []; let k = 1; const r = () => { k = (k * 16807) % 2147483647; return k / 2147483647 - 0.5; }; for (const x of SIRA.sutun) for (const z of SIRA.satir) { r(); o.push({ x: x + r() * 0.09, z: z + r() * 0.10, aci: r() * 0.055 }); } return o; })();

// Güneşe doğru birim yön (sınıfın öğleden sonrası). Işık pencerelerden girer, tahtayı ve sıraları yalar.
const az = 35 * Math.PI / 180, yk = 10.5 * Math.PI / 180;
export const GUNES = new THREE.Vector3(-Math.cos(az) * Math.cos(yk), Math.sin(yk), Math.sin(az) * Math.cos(yk));

// Dışarısı
export const AVLU_Y = -4.2, DENIZ_Y = -38, RIHTIM_Y = -36.8;
const YOL_XZ = [[-4.36, 2.35], [-12, 3.4], [-24, 5.2], [-38, 5.6], [-62, 1.5], [-105, -14], [-160, -19], [-215, -2], [-270, 20], [-325, 22], [-372, 8], [-410, 0], [-460, 0], [-520, 0]];
/** Arazi yüksekliği: avlu düz, sonra kıyıya inen yokuş, sonra rıhtım. */
export function zemin(x) {
  const a = -40, b = -425; if (x >= a) return AVLU_Y; if (x <= b) return RIHTIM_Y;
  const t = (a - x) / (a - b), e = t * t * (3 - 2 * t); return AVLU_Y + (RIHTIM_Y - AVLU_Y) * (0.35 * e + 0.65 * t);
}

// ---- Ölçekli çizgi: 1 cm = 3 saniyelik iş ----------------------------------------------------
export const METRE = sn => sn / 3 * 0.01;                 // saniyelik iş -> metre
export const OLCUM = [                                     // METR ölçümleri; KAYNAKLAR.md
  { s: 0.0108, tarih: 'Şubat 2019', is: '3 saniye' },
  { s: 0.7975, tarih: 'Mart 2023', is: '4 dakika' },
  { s: 12.08, tarih: 'Şubat 2025', is: '1 saat' },
  { s: 36.1, tarih: 'Ağustos 2025', is: '3 saat' },
  { s: 55.1, tarih: 'Kasım 2025', is: '5 saat' },
  { s: 76.8, tarih: 'Şubat 2026', is: '6 saat' },
  { s: 132.9, tarih: 'Nisan 2026', is: '11 saat' },
  { s: 186.9, tarih: 'Haziran 2026', is: '16 saat' },
  { s: 239.0, tarih: 'Temmuz 2026', is: '20 saat' },
  { s: 480, tarih: 'Eylül 2026', is: '40 saat' },
];
export const S_PENCERE = 12.08, S_KIYI = 480, S_KARSI = 2000;

function yolKur() {
  const P = [], N = [];                                    // nokta, yüzey normali
  const ekle = (x, y, z, nx, ny, nz) => { P.push(new THREE.Vector3(x, y, z)); N.push(new THREE.Vector3(nx, ny, nz)); };
  const T = TAHTA, ust = 1.50, r = 0.15, alt = ust - 2 * r, xs = 1.80;
  const uzunluk = () => { let s = 0; for (let i = 1; i < P.length; i++) s += P[i].distanceTo(P[i - 1]); return s; };
  // Başlangıç x'i, pencere denizliğinin dış kenarı tam 12,08 m'ye gelsin diye ayarlanır.
  const kur = xb => {
    P.length = N.length = 0;
    for (let x = xb; x < xs; x += 0.02) ekle(x, ust, T.z, 0, 0, 1);
    for (let i = 0; i <= 24; i++) { const a = Math.PI / 2 - Math.PI * i / 24; ekle(xs + r * Math.cos(a), ust - r + r * Math.sin(a), T.z, 0, 0, 1); }
    for (let x = xs - 0.02; x > T.x0; x -= 0.02) ekle(x, alt, T.z, 0, 0, 1);
    ekle(T.x0, alt, T.z, 0, 0, 1); ekle(T.x0 - 0.004, alt, T.cerceveZ, 0, 0, 1); ekle(T.x0 - T.cerceve, alt, T.cerceveZ, 0, 0, 1); ekle(T.x0 - T.cerceve - 0.004, alt, 0.002, 0, 0, 1);
    for (let x = T.x0 - 0.10; x > SINIF.x0 + 0.04; x -= 0.04) ekle(x, alt, 0.002, 0, 0, 1);
    ekle(SINIF.x0 + 0.002, alt, 0.002, 0.707, 0, 0.707);
    const zc = PENCERE.goz[0][0], ys = PENCERE.y0;
    for (let z = 0.04; z < zc + 0.10; z += 0.04) { const t = Math.max(0, (z - 0.7) / (zc + 0.10 - 0.7)), e = t * t * (3 - 2 * t); ekle(SINIF.x0 + 0.002, alt + (ys + 0.002 - alt) * e, z, 1, 0, 0); }
    // denizliğin üstünden dışarı
    for (let i = 1; i <= 12; i++) { const t = i / 12; ekle(SINIF.x0 + 0.002 - t * (SINIF.duvar + 0.04), ys + 0.002, zc + 0.10 + 0.22 * t, 0, 1, 0); }
    return uzunluk();
  };
  let a = -2.0, b = 1.0; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; (kur(m) > S_PENCERE) ? a = m : b = m; }
  kur((a + b) / 2);
  const xb = (a + b) / 2, icSon = P.length - 1, dx = P[icSon].x, dz = P[icSon].z;
  // dış cephe aşağı
  for (let y = PENCERE.y0 - 0.05; y > AVLU_Y + 0.02; y -= 0.1) ekle(dx, y, dz, -1, 0, 0);
  ekle(dx, AVLU_Y + 0.004, dz, -0.707, 0.707, 0);
  // avlu, sokak, rıhtım
  const e = new THREE.CatmullRomCurve3([new THREE.Vector3(dx, 0, dz), ...YOL_XZ.slice(1).map(([x, z]) => new THREE.Vector3(x, 0, z))], false, 'centripetal');
  const n = 2600, p = e.getSpacedPoints(n); let s = uzunluk(), kiyi = null;
  for (let i = 1; i <= n; i++) {
    const q = p[i], y = zemin(q.x) + 0.004, o = P[P.length - 1], d = Math.hypot(q.x - o.x, y - o.y, q.z - o.z);
    if (s + d >= S_KIYI) { const t = (S_KIYI - s) / d; ekle(o.x + (q.x - o.x) * t, o.y + (y - o.y) * t, o.z + (q.z - o.z) * t, 0, 1, 0); break; }
    const eg = (zemin(q.x - 0.5) - zemin(q.x + 0.5)), m = Math.hypot(eg, 1); ekle(q.x, y, q.z, eg / m, 1 / m, 0); s += d;
  }
  kiyi = P[P.length - 1].clone();
  // deniz üstü: karşı kıyıya düz
  const son = S_KARSI - S_KIYI;
  for (let i = 1; i <= 400; i++) ekle(kiyi.x - son * i / 400, DENIZ_Y + 0.05, kiyi.z, 0, 1, 0);
  const S = new Float64Array(P.length); for (let i = 1; i < P.length; i++) S[i] = S[i - 1] + P[i].distanceTo(P[i - 1]);
  return { P, N, S, xb, ust, alt, kiyi };
}
export const YOL = yolKur();
export const KIYI = YOL.kiyi;                              // rıhtımın kenarı (çizginin ölçülen sonu)
export const KARSI_X = KIYI.x - (S_KARSI - S_KIYI);        // karşı kıyının x'i
/** s metredeki nokta, normal ve teğet */
export function yolda(s, o = {}) {
  const { P, N, S } = YOL; s = Math.min(Math.max(s, 0), S[S.length - 1] - 1e-6);
  let a = 0, b = S.length - 1; while (b - a > 1) { const m = (a + b) >> 1; S[m] <= s ? a = m : b = m; }
  const t = (s - S[a]) / Math.max(1e-9, S[b] - S[a]);
  o.p = (o.p || new THREE.Vector3()).lerpVectors(P[a], P[b], t);
  o.n = (o.n || new THREE.Vector3()).lerpVectors(N[a], N[b], t).normalize();
  o.t = (o.t || new THREE.Vector3()).subVectors(P[b], P[a]).normalize();
  return o;
}
