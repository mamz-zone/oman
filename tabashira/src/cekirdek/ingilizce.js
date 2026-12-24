// İngilizce sürümün bütün metinleri ve yerleşim farkları. Türkçenin üstüne yazılır; burada olmayan her değer Türkçedekiyle aynıdır.
// Düz çeviri değildir: her cümle İngiliz masal dilindeki karşılığıyla kuruldu (gerekçeler ve kaynaklar KAYNAKLAR.md, "İngilizce sürüm").
// Adım süreleri değişmez (plan.js ortak): iki dilin filmi aynı boyda, aynı kamera ve ışıkla akar.

/** Tekerleme: başı tahtadaki satırdır, tamamı odayı kaplar. 'yari': iki yarıya bölündüğü öbek. */
export const TEKERLEME_EN = 'When pigs spoke rhyme, and monkeys chewed tobacco, and hens took snuff to make them tough, and ducks went quack quack quack O, it went a little way, then a long way, over the hills and far away, and then we looked back, and the whole world was no bigger than a pea.';
export const TEKERLEME_YARI_EN = 4;

/** yazilar.js: kimlik -> değişen alanlar */
export const YAZI_EN = {
  soru: { metin: 'What is AI?', y: 1.795, boy: 0.205, sure: 5.7, kalin: 0.0168 },
  varmis: { metin: 'Once upon a', boy: 0.170, sure: 2.8, kalin: 0.0150 },
  yokmus: { metin: 'time.', x: 0.55, boy: 0.170, sure: 1.15, kalin: 0.0150 },
  tahmin: { metin: 'AI guessed the next word.', y: 1.012, boy: 0.106, sure: 2.7, kalin: 0.0107 },
  evvel: { metin: 'When pigs spoke rhyme, and monkeys chewed tobacco, and hens took snuff to make them tough, and ducks went quack quack quack O, it went a little way, then' },
  okudun: { metin: 'Did you catch that?', boy: 0.190, sure: 2.1, kalin: 0.0180 },
  arpa: { metin: 'No bigger than a pea.', boy: 0.0235, sure: 1.42, hizlan: 1.3, kalin: 0.0034 },
  arpa2: { metin: '2019: 3 seconds of work', T: 42.88, boy: 0.0190, sure: 0.80, kalin: 0.0029 },
  arpa3: { metin: '1 cm = 3 seconds of human work', T: 43.72, boy: 0.0146, sure: 0.64, kalin: 0.0024 },
  az: { metin: 'It went a little way,', boy: 0.063, sure: 0.98, hizlan: 1.12, kalin: 0.0068 },
  az2: { metin: '2023: 4 minutes of work', T: 48.01, boy: 0.046, sure: 0.90, kalin: 0.0055 },
  uz: { metin: 'then a long way,', boy: 0.080, sure: 0.95, kalin: 0.0090 },
  uz2: { metin: '2025: 1 hour of work', boy: 0.058, sure: 1.15, kalin: 0.0072 },
  dere: { metin: 'over the hills and far away.', boy: 0.062, sure: 1.15, kalin: 0.0112 },
  dere2: { metin: '2026: about 40 hours of work', boy: 0.050, sure: 0.8, kalin: 0.0090 },
  dere3: { metin: 'The window took 6 years. The sea, 18 months.', boy: 0.036, sure: 0.95, kalin: 0.0066 },
  karsi: { metin: 'The rest is guesswork.', y: 0.345, boy: 0.068, kalin: 0.0125 },
  karsi2: { metin: 'Summer 2027: 1 month of work, if the trend holds', y: 0.212, boy: 0.036, sure: 1.25, kalin: 0.0070 },
  kendi: { metin: 'What if the chalk\ndraws a better chalk?', y: 0.316, boy: 0.080 },
  tekillik: { metin: 'Singularity.', x: 0.03, y: -0.015, boy: 0.113, sure: 1.9, kalin: 0.0100 },
  silgi: { metin: 'The end\nis still up\nto you.', x: 0.354, y: 1.641, boy: 0.0592, satirAra: 2.1 },
};
/** Uzaydaki anket: kelimeler anketin kendi seçeneklerinden (likely / about even chance / unlikely) */
export const MASAL_EN = { baslik: 'A likely story?', kume: [{ n: 53, soz: 'likely' }, { n: 44, soz: 'about even' }, { n: 92, soz: 'unlikely' }], alt: '189 researchers, 2024 survey' };
/** Yolda çizginin yanına yazılan ölçüm tarihleri */
export const TARIH_EN = { 'Şubat 2019': 'February 2019', 'Mart 2023': 'March 2023', 'Şubat 2025': 'February 2025', 'Ağustos 2025': 'August 2025', 'Kasım 2025': 'November 2025', 'Şubat 2026': 'February 2026', 'Nisan 2026': 'April 2026', 'Haziran 2026': 'June 2026', 'Temmuz 2026': 'July 2026', 'Eylül 2026': 'September 2026' };
/** Tahtadaki silik eski dersler (nesne/tahta/yuzey.js) */
export const DERS_EN = { 'Ödev: sayfa 42': 'Homework: page 42', 'Çevre = 2 . 3 . 5 = 30': 'C = 2 × 3 × 5 = 30', 'Alan = a . h : 2': 'Area = a × h / 2', '12 . 5 : 2 = 30': '12 × 5 / 2 = 30', 'Konu: üçgenler': 'Today: triangles', 'Soru 3': 'Question 3', 'yağmur, bulut, deniz': 'rain, cloud, sea' };
