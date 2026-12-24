// Yönetmene öneri: kamera.js'te 'dere' anahtarlarının denenmiş hali. cek.mjs --oneri ile yalnız önizlemede uygulanır, kamera.js'e dokunmaz.
export const ONERI = [
  // 1) rıhtım durağı: çizginin bittiği kenar taşı karede kalsın
  ["dere: { p: [KIYI.x + 3.4, KIYI.y + 1.55, KIYI.z + 0.9], h: [KIYI.x - 12, KIYI.y + 3.4, KIYI.z - 0.4], fov: 38, a: 0.02, e: 1.2, od: 2.7 }",
   "dere: { p: [KIYI.x + 8.6, KIYI.y + 1.62, KIYI.z + 1.9], h: [KIYI.x - 12, KIYI.y + 3.15, KIYI.z - 0.9], fov: 38, a: 0.008, e: 1.2, od: 2.7 }"],
  // 2) en hızlı yerde kamera iki metreye kalkar: YAVAŞ okunur
  ["{ T: Z('dere', 8.2), p: kos(3.2, 0.5, 0.95)",
   "{ T: Z('dere', 6.75), p: kos(5.5, 0.4, 2.35), h: ileri(16, 0.1), o: ileri(6, 0), fov: 58, a: 0.006, e: 1.0, el: 1.8 },\n    { T: Z('dere', 8.2), p: kos(3.2, 0.5, 0.95)"],
];
