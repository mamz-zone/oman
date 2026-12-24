// Filmdeki bütün tebeşir yazıları ve ölçekli çizginin zamanı: tek yerde. (Uzaydaki sözler galaksi.js içinde.)
import * as THREE from 'three';
import { Z, ADIM, oran, yum, yum5, cikis, kis, kar } from './plan.js';
import { TAHTA, SINIF, YOL, S_PENCERE, S_KIYI, S_KARSI } from './dunya.js';
import { ekranDuzlemi } from './kamera.js';
import { diz } from '../yazi/yazi.js';
import { DIL, AR, dilde } from './dil.js';
import { YAZI_EN, MASAL_EN } from './ingilizce.js';
import { YAZI_AR, MASAL_AR, EK_YAZI_AR } from './arapca.js';
import { camiCiz } from '../yazi/cami.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const DUZLEM = {
  tahta: { o: V(0, 0, TAHTA.z), u: V(1, 0, 0), v: V(0, 1, 0), n: V(0, 0, 1), H: 1 },
  pencereDuvari: { o: V(SINIF.x0 + 0.003, 0, 0), u: V(0, 0, -1), v: V(0, 1, 0), n: V(1, 0, 0), H: 1 },
  oda: { o: V(0, 0, 4.2), u: V(1, 0, 0), v: V(0, 1, 0), n: V(0, 0, 1), H: 1 },
  gokDere: ekranDuzlemi('dere'), gokKarsi: ekranDuzlemi('karsi'), gokKendi: ekranDuzlemi('kendi'), gokSuru: ekranDuzlemi('suru', 0.9),
};
const xb = YOL.xb;
// x,y,boy: düzlemin birimi cinsinden (H ile çarpılır). T: başlama. sure: yazma süresi. son: bu T'de düşer/silinir. kalin: çizgi kalınlığı (m)
const TABAN = [
  { id: 'soru', yer: 'tahta', metin: 'Yapay zeka nedir?', x: -1.60, y: 1.80, boy: 0.178, T: Z('soru', 1.5), sure: 6.0, son: Z('arpa', 1.2), kalin: 0.0155, hizlan: 1.55 },
  { id: 'varmis', yer: 'tahta', metin: 'Bir varmış, bir', x: -1.60, y: 1.33, boy: 0.155, T: Z('varmis', 0.5), sure: 3.1, son: Z('arpa', 1.2), kalin: 0.0142 },
  { id: 'yokmus', yer: 'tahta', metin: 'yokmuş.', x: 0.4, y: 1.33, boy: 0.155, T: Z('yokmus', 0.95), sure: 1.4, son: Z('arpa', 1.2), kalin: 0.0142, titreme: 0.9 },
  { id: 'tahmin', yer: 'tahta', metin: 'Sıradaki kelimeyi tahmin etti.', x: -1.60, y: 1.02, boy: 0.100, T: Z('yokmus', 3.3), sure: 2.9, son: Z('arpa', 1.2), kalin: 0.0102, titreme: 0.8 },
  { id: 'evvel', yer: 'tahta', metin: 'Evvel zaman içinde, kalbur saman içinde, develer tellal iken, pireler berber iken, ben anamın beşiğini tıngır mıngır sallar iken, az gittik uz gittik, dere tepe düz gittik, altı ay', x: -1.98, y: 0.905, boy: 0.040, T: Z('taskin', 0.5), sure: 4.4, hizlan: 2.2, son: Z('arpa', 1.2), kalin: 0.0048, titreme: 0.7 },
  { id: 'okudun', yer: 'oda', metin: 'Okuyabildin mi?', x: 0, y: 1.52, boy: 0.215, hizala: 'orta', T: Z('taskin', 12.2), sure: 2.0, son: Z('arpa', 1.0), kalin: 0.0195, titreme: 0.6 },
  { id: 'arpa', yer: 'tahta', metin: 'Bir arpa boyu.', x: xb - 0.005, y: 1.545, boy: 0.030, T: Z('arpa', 6.4), sure: 1.2, kalin: 0.0040, son: Z('suru', 0), titreme: 0.5 },
  { id: 'arpa2', yer: 'tahta', metin: '2019: 3 saniyelik iş', x: xb - 0.005, y: 1.432, boy: 0.0215, T: Z('arpa', 7.65), sure: 0.95, kalin: 0.0032, son: Z('suru', 0), titreme: 0.5 },
  { id: 'arpa3', yer: 'tahta', metin: '1 cm = insanın 3 saniyesi', x: xb - 0.005, y: 1.385, boy: 0.0165, T: Z('arpa', 8.65), sure: 0.75, kalin: 0.0026, son: Z('suru', 0), titreme: 0.5 },
  { id: 'az', yer: 'tahta', metin: 'Az gitti.', x: -1.24, y: 1.60, boy: 0.078, T: Z('az', 2.5), sure: 0.8, kalin: 0.0075, son: Z('suru', 0), titreme: 0.42 },
  { id: 'az2', yer: 'tahta', metin: '2023: 4 dakikalık iş', x: -1.24, y: 1.355, boy: 0.052, T: Z('az', 3.4), sure: 0.95, kalin: 0.0060, son: Z('suru', 0), titreme: 0.42 },
  { id: 'uz', yer: 'pencereDuvari', metin: 'Uz gitti.', x: -1.50, y: 1.565, boy: 0.100, T: Z('uz', 5.75), sure: 0.8, kalin: 0.0105, titreme: 0.34 },
  { id: 'uz2', yer: 'pencereDuvari', metin: '2025: 1 saatlik iş', x: -1.50, y: 1.36, boy: 0.066, T: Z('uz', 6.8), sure: 1.2, kalin: 0.0078, titreme: 0.34 },
  { id: 'dere', yer: 'gokDere', metin: 'Dere tepe düz gitti.', x: -0.78, y: 0.3, boy: 0.078, T: Z('dere', 8.9), sure: 1.1, kalin: 0.0135, son: Z('karsi', 0.9), titreme: 0.25 },
  { id: 'dere2', yer: 'gokDere', metin: '2026: yaklaşık 40 saatlik iş', x: -0.78, y: 0.138, boy: 0.054, T: Z('dere', 10.1), sure: 0.8, kalin: 0.0096, son: Z('karsi', 0.8), titreme: 0.25 },
  { id: 'dere3', yer: 'gokDere', metin: 'Pencereye 6 yıl, denize 18 ay.', x: -0.78, y: 0.021, boy: 0.040, T: Z('dere', 10.95), sure: 0.9, kalin: 0.0072, son: Z('karsi', 0.7), titreme: 0.25 },
  { id: 'karsi', yer: 'gokKarsi', metin: 'Karşı kıyı: tahmin.', x: -0.78, y: 0.335, boy: 0.074, T: Z('karsi', 5.6), sure: 1.2, kalin: 0.0135, son: Z('kendi', 0.8), titreme: 0.15 },
  { id: 'karsi2', yer: 'gokKarsi', metin: 'Eğilim sürerse 2027 yazı: 1 aylık iş', x: -0.78, y: 0.195, boy: 0.044, T: Z('karsi', 6.95), sure: 1.2, kalin: 0.0082, son: Z('kendi', 0.7), titreme: 0.15 },
  { id: 'kendi', yer: 'gokKendi', metin: 'Ya tebeşir,\nkendinden iyisini çizerse?', x: -0.80, y: 0.33, boy: 0.074, T: Z('kendi', 1.4), sure: 2.7, kalin: 0.013, son: Z('suru', -0.02), titreme: 0.06 },
  { id: 'tekillik', yer: 'gokSuru', metin: 'Tekillik.', x: 0, y: -0.06, boy: 0.165, hizala: 'orta', T: Z('suru', 13.2), sure: 1.9, kalin: 0.0115, son: Z('delik', 0.6), titreme: 0 },
  { id: 'silgi', yer: 'tahta', metin: 'Silgi\nhala\nsende.', x: 0.34, y: 1.659, boy: 0.072, satirAra: 2.2, hizala: 'orta', T: Z('silgi', 0.9), sure: 3.6, kalin: 0.0080, son: 1e9, titreme: 1 },
];
export const YAZILAR = DIL === 'tr' ? TABAN : TABAN.map(y => ({ ...y, ...(DIL === 'en' ? YAZI_EN : YAZI_AR)[y.id] })).concat(AR ? EK_YAZI_AR : []);
YAZILAR.forEach((y, i) => {
  const d = y.d = DUZLEM[y.yer], H = d.H; y.dizi = y.cizim ? camiCiz({ x: y.x * H, y: y.y * H, boy: y.boy * H, sure: y.sure }) : diz(y.metin, { x: y.x * H, y: y.y * H, boy: y.boy * H, hizala: y.hizala, sure: y.sure, tohum: 11 + i * 7, satirAra: y.satirAra, titreme: y.titreme });
  if (y.hizlan) { const s = y.sure, k = y.hizlan, f = t => s * (1 - Math.pow(1 - t / s, 1 / k)); void f; for (const v of y.dizi.vurus) for (let j = 0; j < v.t.length; j++) v.t[j] = s * Math.pow(v.t[j] / s, 1 / k); const eski = y.dizi.uc; y.dizi.uc = t => { const o = eski(s * Math.pow(kis(t / s), k)); o.hiz *= k * Math.pow(Math.max(1e-3, kis(t / s)), k - 1); return o; }; }
  y.T1 = y.T + y.sure; y.son ??= 1e9;
});
/** Uzaydaki anket sözleri (galaksi modülü yazar). Kaynak: KAYNAKLAR.md bölüm 5 */
export const MASAL = dilde({ baslik: 'Masal mı, gerçek mi?', kume: [{ n: 53, soz: 'yüksek ihtimal' }, { n: 44, soz: 'yarı yarıya' }, { n: 92, soz: 'düşük ihtimal' }], alt: '189 araştırmacı, 2024 anketi' }, MASAL_EN, MASAL_AR);
export const YAZI = Object.fromEntries(YAZILAR.map(y => [y.id, y]));

// ---- Ölçekli çizginin boyu (m), T'nin fonksiyonu ----
const HIZ = (() => { const n = 400, v = []; let t = 0; for (let i = 0; i <= n; i++) { const u = i / n; t += (0.012 + Math.pow(u, 1.7)) * (1 - 0.985 * yum(0.80, 1, u)); v.push(t); } return v.map(x => (x - v[0]) / (t - v[0])); })();
const hizli = u => { const x = kis(u) * (HIZ.length - 1), i = Math.min(HIZ.length - 2, Math.floor(x)); return HIZ[i] + (HIZ[i + 1] - HIZ[i]) * (x - i); };
export const CIZGI = { arpa: [Z('arpa', 5.75), Z('arpa', 6.15)], az: [Z('az', 0.55), Z('az', 2.3)], uz: [Z('uz', 0.5), Z('uz', 5.4)], dere: [Z('dere', 0.9), Z('dere', 8.4)], karsi: [Z('karsi', 0.7), Z('karsi', 5.0)] };
// الطريق العماني: سرعة مختلفة لكل معلم، وأبطؤها عند قرية الأبيض. [ثانية من بداية الخطوة، المسافة بالمتر]
const YOL_AR = [[1.1, 12.08], [2.9, 48], [8.2, 158], [10.6, 212], [12.9, 268], [15.0, 322], [20.6, 432], [22.4, 480]];
const yolAr = t => { const K = YOL_AR, n = K.length; if (t <= K[0][0]) return K[0][1]; if (t >= K[n - 1][0]) return K[n - 1][1]; let i = 0; while (K[i + 1][0] < t) i++; const h = j => (K[j + 1][1] - K[j][1]) / (K[j + 1][0] - K[j][0]), m = j => j === 0 || j === n - 1 ? 0 : 2 / (1 / h(j - 1) + 1 / h(j)), d = K[i + 1][0] - K[i][0], u = (t - K[i][0]) / d, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * K[i][1] + (u3 - 2 * u2 + u) * d * m(i) + (3 * u2 - 2 * u3) * K[i + 1][1] + (u3 - u2) * d * m(i + 1); };
export function cizgiS(T) {
  const C = CIZGI; if (T < C.arpa[0]) return 0;
  if (T < C.az[0]) return 0.0108 * yum(...C.arpa, T);
  if (T < C.uz[0]) return kar(0.0108, 0.7975, yum(...C.az, T));
  if (T < C.dere[0]) return kar(0.7975, S_PENCERE, yum(...C.uz, T));
  if (AR && T < C.karsi[0]) return yolAr(T - ADIM.dere.T0);
  if (T < C.karsi[0]) return kar(S_PENCERE, S_KIYI, hizli(oran(...C.dere, T)));
  return kar(S_KIYI, S_KARSI, yum(...C.karsi, T));
}
