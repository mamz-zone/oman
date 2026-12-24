// نصوص النسخة العمانية ومواضعها. ما لا يُذكر هنا يبقى كما في الأصل. التوقيت في plan.js.
// x هو يمين السطر: الكتابة تبدأ منه وتمتد لليسار. مع hizala: 'sag' يصير x يسار السطر، ومع 'orta' وسطه.
// boy حجم الخط، kalin سماكة القلم، sure مدة الكتابة بالثواني.
import { Z } from './plan.js';

/** الحكاية التي تملأ الغرفة. تُقسم عند "، ". TEKERLEME_YARI_AR: عدد الأجزاء في نصفها الأول. */
export const TEKERLEME_AR = 'كان يا ما كان، في قديم زمان عمان، وسالف العصر والأوان، كلمة تجرّ كلمة، وحكاية تفتح حكاية، سارت قليلاً، ثم سارت طويلاً، فوق السهل والجبل، ثم التفتنا وراءنا، فإذا الطريق كلّه بطول حبّة شعير.';
export const TEKERLEME_YARI_AR = 5;

export const YAZI_AR = {
  soru: { metin: 'ما الذكاء الاصطناعي؟', x: 1.80, y: 1.835, boy: 0.160, kalin: 0.0200, sure: 5.2 },
  varmis: { metin: 'كان يا ما كان،', x: 1.80, y: 1.475, boy: 0.128, kalin: 0.0168, sure: 2.9 },
  yokmus: { metin: 'في قديم زمان عمان.', x: 0.375, y: 1.475, boy: 0.128, kalin: 0.0168, sure: 2.5, titreme: 0.9 },
  tahmin: { metin: 'كان الذكاء الاصطناعي يخمّن كلمات كوتش أيمون.', x: 1.80, y: 1.155, boy: 0.090, kalin: 0.0122, T: Z('yokmus', 4.4), sure: 3.6 },
  evvel: { metin: 'كان يا ما كان، في قديم زمان عمان، وسالف العصر والأوان، كلمة تجرّ كلمة، وحكاية تفتح حكاية، سارت قليلاً، ثم سارت طويلاً، فوق السهل والجبل، ثم التفتنا وراءنا، فإذا الطريق كلّه بطول حبّة', x: 1.98, y: 0.908, boy: 0.036, kalin: 0.0050 },
  okudun: { metin: 'لحقت تقرأ؟', y: 1.50, boy: 0.215, kalin: 0.0235 },
  arpa: { metin: 'بطول حبّة شعير.', x: -0.80, y: 1.575, boy: 0.042, kalin: 0.0060, sure: 1.3 },
  arpa2: { metin: '٢٠١٩: أنجزت الآلة أول مهمة غش بالكلية بـ ٣ ثوانٍ', x: -0.80, y: 1.375, boy: 0.0285, kalin: 0.0042, T: Z('arpa', 8.2), sure: 2.0 },
  arpa3: { metin: 'طول الخط = الوقت الذي تأخذه المهمة منّا', x: -0.80, y: 1.283, boy: 0.0285, kalin: 0.0042, T: Z('arpa', 10.4), sure: 1.6 },
  az: { metin: 'ثم سار قليلاً.', x: -0.36, y: 1.60, boy: 0.080, kalin: 0.0112, sure: 1.1 },
  az2: { metin: '٢٠٢٦: ظهور أنس كراتيه واختفاؤه فجأة', x: -0.36, y: 1.352, boy: 0.047, kalin: 0.0068, T: Z('az', 3.8), sure: 1.9 },
  uz: { metin: 'ثم مضى أبعد.', x: -0.40, y: 1.565, boy: 0.094, kalin: 0.0125 },
  uz2: { metin: '٢٠٢٧: بدأ انكماش مشاهير البرجر', x: -0.40, y: 1.365, boy: 0.047, kalin: 0.0072, sure: 1.7 },
  dere: { metin: 'ثم سار بعيداً بعيداً.', x: 0.80, y: 0.335, boy: 0.076, kalin: 0.0150, sure: 1.6, son: Z('karsi', 0.45) },
  dere2: { metin: '٢٠٢٦: مهمة تأخذ منّا نحو ٤٠ ساعة', x: 0.80, y: 0.192, boy: 0.046, kalin: 0.0100, T: Z('dere', 10.15), sure: 1.4, son: Z('karsi', 0.40) },
  dere3: { metin: 'المقياس: نجاح الآلة في نصف المحاولات', x: 0.80, y: 0.098, boy: 0.034, kalin: 0.0076, T: Z('dere', 11.2), sure: 1.1, son: Z('karsi', 0.35) },
  karsi: { metin: 'وما وراء البحر فتخمين.', x: 0.62, y: 0.362, boy: 0.074, kalin: 0.0148, sure: 1.4 },
  karsi2: { metin: 'إن استمرّ على هذه الوتيرة: مهمة شهر في صيف ٢٠٢٧', x: 0.62, y: 0.252, boy: 0.034, kalin: 0.0084, sure: 1.6 },
  kendi: { metin: 'ماذا لو رسم القلم\nقلماً أفضل منه؟', x: 0.80, y: 0.368, boy: 0.066, kalin: 0.0130 },
  tekillik: { metin: 'التفرّد.', x: 0, y: -0.015, boy: 0.175, kalin: 0.0140, T: Z('suru', 13.1), sure: 1.7 },
  silgi: { metin: 'والقلم\nما زال\nبيدك.', x: 0.35, y: 1.665, boy: 0.062, satirAra: 2.35, kalin: 0.0098 },
};
/** جمل لا مقابل لها في الأصل. sabit: مكتوبة من قبل، لا يكتبها القلم أمامنا */
export const EK_YAZI_AR = [
  { id: 'uc', yer: 'tahta', metin: '٣ ثوانٍ', x: -1.752, y: 1.545, boy: 0.0205, hizala: 'orta', T: Z('arpa', 6.3), sure: 0.45, kalin: 0.0034, son: Z('suru', 0), titreme: 0.4 },
  { id: 'belde', yer: 'gokDere', metin: 'مسقط الكبرى', x: -0.52, y: -0.235, boy: 0.052, hizala: 'orta', T: Z('dere', 8.45), sure: 0.9, kalin: 0.0105, son: Z('karsi', 0.35), titreme: 0.2 },
  { id: 'faraz', yer: 'gokSuru', metin: 'فرضيّة عن آلة تحسّن نفسها', x: 0, y: -0.255, boy: 0.048, hizala: 'orta', T: Z('suru', 14.95), sure: 1.3, kalin: 0.0060, son: Z('delik', 0.6), titreme: 0.1 },
  { id: 'ayet1', yer: 'tahta', metin: 'عَلَّمَ الْإِنسَانَ مَا لَمْ يَعْلَمْ', x: -0.17, y: 1.845, boy: 0.084, T: Z('ayet', 1.4), sure: 4.6, kalin: 0.0112, son: 1e9, titreme: 0.7 },
  { id: 'ayet1k', yer: 'tahta', metin: 'العلق ٥', x: -0.90, y: 1.655, boy: 0.034, hizala: 'orta', T: Z('ayet', 6.3), sure: 0.7, kalin: 0.0050, son: 1e9, titreme: 0.7 },
  { id: 'ayet2', yer: 'tahta', metin: 'وَمَا أُوتِيتُم مِّنَ الْعِلْمِ إِلَّا قَلِيلاً', x: -0.17, y: 1.430, boy: 0.080, T: Z('ayet', 7.5), sure: 5.2, kalin: 0.0108, son: 1e9, titreme: 0.7 },
  { id: 'ayet2k', yer: 'tahta', metin: 'الإسراء ٨٥', x: -0.90, y: 1.258, boy: 0.034, hizala: 'orta', T: Z('ayet', 13.0), sure: 0.8, kalin: 0.0050, son: 1e9, titreme: 0.7 },
  { id: 'cami', yer: 'tahta', cizim: 'cami', metin: '', x: -0.90, y: 0.890, boy: 0.272, T: Z('ayet', 14.2), sure: 9.8, kalin: 0.0062, son: 1e9, titreme: 0.5 },
];
export const BESMELE = { metin: 'بسم الله الرحمن الرحيم', x: 0, y: 2.150, boy: 0.046, hizala: 'orta', kalin: 0.0064 };
/** استطلاع الباحثين في مشهد الفضاء */
export const MASAL_AR = { baslik: 'لو تولّت الآلة البحث والتطوير،\nأيتسارع التقدّم عشرة أضعاف؟', kume: [{ n: 53, soz: 'محتمل' }, { n: 44, soz: 'مناصفة' }, { n: 92, soz: 'مستبعد' }], alt: 'خلال أقل من ٥ سنين. رأي ١٨٩ باحثاً، ٢٠٢٤' };
export const UZAY_AR = { otesi: ['لا نرى', 'ما بعده.'], donup: 'ثم التفتنا وراءنا.' };
/** الدروس القديمة الباهتة على السبورة */
export const DERS_AR = { 'Ödev: sayfa 42': 'الواجب: صفحة ٤٢', 'Çevre = 2 . 3 . 5 = 30': 'المحيط = ٢ × ٣ × ٥ = ٣٠', 'Alan = a . h : 2': 'مساحة المثلث', 'Konu: üçgenler': 'الدرس: المثلثات', 'Soru 3': 'السؤال ٣', 'yağmur, bulut, deniz': 'مطر، غيم، بحر' };
/** أرقام عربية: 53 -> ٥٣ */
export const rakamAr = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
