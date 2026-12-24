// Filmin planı. Tek kaynak burası: adımlar, süreler, metinler.
// T  : canlandırma zamanı (sn). Sadece geçişlerde akar, duraklarda donar, geri de sarabilir.
// ta : ortam zamanı (sn). Hep akar: toz, el titremesi, dalga, ışık kırpışması.
import { AR } from './dil.js';
export const ADIMLAR = [
  //  ad          sure   bekle (yalnız filmde ve kendi kendine oynatmada)
  { ad: 'bos',    sure: 0,    bekle: 0 },     // boş sınıf, tebeşir sunanın elinde
  { ad: 'soru',   sure: 9.0,  bekle: 1.6 },   // Yapay zeka nedir?
  { ad: 'varmis', sure: 4.0,  bekle: 2.2 },   // Bir varmış, bir
  { ad: 'yokmus', sure: 7.0,  bekle: 2.0 },   // yokmuş. (tebeşir elden kurtulur)
  { ad: 'taskin', sure: 15.0, bekle: 1.8 },   // tekerleme taşar, oda yazıdan ibaret kalır
  { ad: 'arpa',   sure: 9.5,  bekle: 2.8 },   // yazı toz olup düşer, 1 cm: 2019
  { ad: 'az',     sure: 4.5,  bekle: 2.2 },   // 80 cm: 2023
  { ad: 'uz',     sure: 8.5,  bekle: 2.4 },   // 12 m: 2025, pencere
  { ad: 'dere',   sure: 12.0, bekle: 3.0 },   // 480 m: 2026, deniz
  { ad: 'karsi',  sure: 8.5,  bekle: 3.0 },   // kesik çizgi, karşı kıyı
  { ad: 'kendi',  sure: 9.5,  bekle: 1.8 },   // tebeşir tebeşir çizer
  { ad: 'suru',   sure: 16.0, bekle: 2.4 },   // çoğalma, tanıdık ve tanımadık şekiller
  { ad: 'delik',  sure: 12.0, bekle: 2.8 },   // toz galaksi olur, ortası kara
  { ad: 'masal',  sure: 10.0, bekle: 3.6 },   // Masal mı, gerçek mi? 189 çetele
  { ad: 'donus',  sure: 10.0, bekle: 1.2 },   // Dönüp arkamıza baktık.
  { ad: 'silgi',  sure: 8.0,  bekle: 2.6 },   // Silgi hala sende.
  { ad: 'sil',    sure: 8.2,  bekle: 1.6 },   // silgi iş başında
  { ad: 'zil',    sure: 4.0,  bekle: 0.4 },   // zil çalar, ışık söner
];
// النسخة العمانية: جمل أطول وطريق أطول، وخطوة أخيرة للآيتين ورسم الجامع
if (AR) { const S = { varmis: [4.0, 2.0], yokmus: [8.6, 2.2], arpa: [12.5, 3.6], az: [6.6, 2.6], uz: [9.6, 2.6], dere: [28.0, 4.5], karsi: [8.8, 3.4], suru: [17.0, 2.4], masal: [11.5, 4.0], sil: [8.2, 0.9] }; for (const a of ADIMLAR) if (S[a.ad]) [a.sure, a.bekle] = S[a.ad]; ADIMLAR.splice(ADIMLAR.length - 1, 0, { ad: 'ayet', sure: 25.0, bekle: 5.0 }); }
{ let t = 0; ADIMLAR.forEach((a, i) => { a.i = i; a.T0 = t; t += a.sure; a.T1 = t; }); }
export const TSON = ADIMLAR[ADIMLAR.length - 1].T1;
export const ADIM = Object.fromEntries(ADIMLAR.map(a => [a.ad, a]));
/** Bir adımın içindeki yerel saniyeyi T'ye çevirir: Z('soru', 1.6) */
// dere adımı Arapçada uzar: yerel saniyeler bu eğriden geçer, kamera/ışık/ses anahtarlarının hepsi birlikte esner
const ES = [[0, 0], [1.9, 2.4], [8.4, 22.4], [8.9, 23.4], [12, 28]];
export const esnet = t => { if (t <= 0) return t; for (let i = 1; i < ES.length; i++) if (t <= ES[i][0]) { const [a, c] = ES[i - 1], [b, d] = ES[i]; return c + (d - c) * (t - a) / (b - a); } return 28 + t - 12; };
export const Z = (ad, t = 0) => ADIM[ad].T0 + (AR && ad === 'dere' ? esnet(t) : t);
/** T'deki adım (geçişi süren ya da bitmiş) */
export function adimBul(T) { for (let i = ADIMLAR.length - 1; i > 0; i--) if (T > ADIMLAR[i].T0 + 1e-6) return ADIMLAR[i]; return ADIMLAR[0]; }

// Film: doğrudan tebeşirin tahtaya değdiği anda açılır (dalış yalnız canlı sunumda görünür).
export const FILM_BAS = Z('soru', 1.45);
export const FILM_SURE = ADIMLAR.reduce((s, a) => s + a.sure + a.bekle, 0) - FILM_BAS;
/** film saniyesi -> { T, ta, adim, bekleme } */
export function filmde(f) {
  let kalan = f + FILM_BAS;
  for (const a of ADIMLAR) {
    if (kalan <= a.sure) return { T: a.T0 + Math.max(0, kalan), ta: f, adim: a.i, bekleme: 0 };
    kalan -= a.sure;
    if (kalan <= a.bekle) return { T: a.T1, ta: f, adim: a.i, bekleme: kalan };
    kalan -= a.bekle;
  }
  return { T: TSON, ta: f, adim: ADIMLAR.length - 1, bekleme: kalan };
}
/** T'nin filmdeki saniyesi (durağın başlangıcı) */
export function filmSaniyesi(T) { let f = -FILM_BAS; for (const a of ADIMLAR) { if (T <= a.T1 + 1e-9) return f + (T - a.T0); f += a.sure + a.bekle; } return f; }

// Geçiş yardımcıları
export const kis = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const oran = (a, b, x) => kis((x - a) / (b - a));
export const yum = (a, b, x) => { const t = oran(a, b, x); return t * t * (3 - 2 * t); };
export const yum5 = (a, b, x) => { const t = oran(a, b, x); return t * t * t * (t * (t * 6 - 15) + 10); };
export const kar = (a, b, t) => a + (b - a) * t;
export const cikis = (a, b, x, k = 3) => 1 - Math.pow(1 - oran(a, b, x), k);
export const giris = (a, b, x, k = 3) => Math.pow(oran(a, b, x), k);

/** Sınıfın karartısı: 0 öğleden sonra, 1 zifiri (yalnız yazı görünür). taşkında iner, tozla birlikte kalkar. */
export const karanlik = T => yum5(Z('taskin', 8.0), Z('taskin', 9.8), T) * (1 - yum(Z('arpa', 0.5), Z('arpa', 2.6), T));
/** Havadaki toz yoğunluğu (huzmeleri kalınlaştırır): sakin sınıf 0.25, yazı dökülünce 1, sonra yatışır */
export const havaToz = T => T > Z('donus', 0) ? 0.25 + 0.55 * yum(Z('sil', 0.8), Z('sil', 3.5), T) : 0.25 + 0.75 * yum(Z('arpa', 0.4), Z('arpa', 2.2), T) * (1 - 0.7 * yum(Z('arpa', 4.0), Z('az', 2.0), T));
