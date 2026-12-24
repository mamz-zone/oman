// Filmin dili: 'tr' (varsayılan), 'en' ya da 'ar'. TEB_DIL ortam değişkeninden gelir; tarayıcı paketinde derleme anında sabitlenir (kontrol/tarayici.mjs).
// Türkçe yol olduğu gibi durur. İngilizcenin metinleri ingilizce.js, Arapçanınkiler arapca.js içindedir.
export const DIL = process.env.TEB_DIL === 'en' ? 'en' : process.env.TEB_DIL === 'ar' ? 'ar' : 'tr';
export const AR = DIL === 'ar';
/** Dile göre seçer: dilde(türkçesi, ingilizcesi, arapçası). Arapçası verilmezse Türkçedeki değer geçer. */
export const dilde = (tr, en, ar = tr) => DIL === 'en' ? en : AR ? ar : tr;
/** Arapçada sağ-sol yer değiştirir: yazı sağdan başlar, kamera ve tebeşir onu öyle izler */
export const ayna = x => AR ? -x : x;
