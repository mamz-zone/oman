// Tebeşir çizen tebeşir, sürü ve gökteki dev çizimler. Filmin kalbi: tekillik burada görülür.
//   kendi : tebeşir bir tebeşir çizer, çizim canlanır, o da çizmeye başlar      (suru/dogus.js)
//   suru  : 2, 4, 8 .. binlerce; önce tanıdığımız şeyler, sonra tanımadıklarımız  (suru/dev.js)
//   delik : bütün çizimler ve tebeşirler toza döner, toz saatin tersine dönmeye başlar
import * as THREE from 'three';
import { Z, yum } from '../cekirdek/plan.js';
import { devKur } from './suru/dev.js';
import { dogusKur } from './suru/dogus.js';
import { cogalmaKur } from './suru/cogalma.js';
export async function kur(b) {
  const kok = new THREE.Group(); b.sahne.add(kok); const cog = cogalmaKur(b), dev = devKur(b, cog), dogus = dogusKur(b); kok.add(dev.kok, dogus.kok, cog.kok);
  return { ad: 'suru', kok, etkin: T => T > Z('kendi', 3.0) && T < Z('delik', 3.8),
    guncelle(T, ta, kam) { { const w = yum(Z('kendi', 4.2), Z('kendi', 5), T) * (1 - yum(Z('delik', .4), Z('delik', 2.4), T)); b.motor.bak.ca *= 1 - .85 * w; }   // ince beyaz çizgide renk saçağı mor okunuyor
      cog.piksel(b.motor.w, b.motor.h, b.U.uPiksel.value); cog.guncelle(T, ta); dev.guncelle(T, ta, kam); dogus.guncelle(T, ta, kam); },
    once(r, kam, T, ta) { dev.once(r, kam, T, ta); dogus.once(r, kam, T, ta); } };
}
