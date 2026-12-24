// Modül listesi: ad -> dosya. Çizim sırası da budur.
import { AR } from './cekirdek/dil.js';
export const MODULLER = {
  gok: './sahne/gok.js',            // gök, güneş, sis, gece (dışarısı)
  sinif: './sahne/sinif.js',        // sınıf: oda, sıralar, huzme
  odayazi: './sahne/odayazi.js',    // yazının odayı kaplaması, toz olup düşmesi
  sokak: AR ? './sahne/oman.js' : './sahne/sokak.js',        // cephe, avlu, kapı, yokuş, rıhtım
  bogaz: './sahne/bogaz.js',        // deniz, karşı kıyı, köprü, tekneler
  tahta: './nesne/tahta.js',        // tahta yüzeyi, bütün tahta yazıları, silme
  olcu: './sahne/olcu.js',          // ölçekli çizgi: pencere, sokak, deniz; gökteki yazılar
  suru: './sahne/suru.js',          // tebeşir çizen tebeşir, sürü, şekiller
  tebesir: './nesne/tebesir.js',    // tebeşir, silgi, uçtan dökülen toz
  galaksi: './sahne/galaksi.js',    // uzay: toz, galaksi, kara delik, çetele, dönüş
};
