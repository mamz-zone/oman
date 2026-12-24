// Sürünün yolu ve sahnenin eksenleri: saf hesap, gölgelendirici yok. kalem.js de asıl tebeşirin kalkışını ve söze dönüşünü buradan okur.
import * as THREE from 'three';
import { Z, yum, yum5, kis, kar } from '../../cekirdek/plan.js';
import { KIYI, DENIZ_Y } from '../../cekirdek/dunya.js';
import { m4 } from './kit.js';
import { D2, SON1 } from './cizim.js';
const { sin, cos, min, max, PI } = Math, TAU = 2 * PI, pow = Math.pow;
/** Sürü sahnesinin ekseni: x sağ, y sudan yukarı, z kameraya doğru (m) -> dünya */
export const SAHNE = m4.zin(m4.tas(KIYI.x - 640, DENIZ_Y, 0), m4.dy(PI));
export const sahnede = (x, y, z) => new THREE.Vector3(KIYI.x - 640 - x, DENIZ_Y + y, -z);
export const OZ = [0, 492, -300];                                       // tanımadıklarımızın doğduğu nokta: "Tekillik." sözünün, sonra kara deliğin yeri

/** Sürü halkasının, son halkaların ve toz diskinin normali (sahne ekseni). Uzay sahnesinin açılışındaki 33 derecelik bakışla aynı eğim. */
export const EKSEN = [0, .688, .725];
export const L0 = 0.104, R0 = 0.0055, GEC = 3.0;      // GEC: sürünün boyu (yol zamanı, sn); kalkışta kısa ve sık, sonra açılır
export const gec = t => GEC * kar(.56, 1, yum(2.6, 5.2, t));
// Sıralar: her kuşak iki kat uzakta, iki kat kalabalık; ekranda yarı boyda ve bir öncekinin tam üstünde. Sonsuz sıra SONLU bir yüksekliğe (LIM) ve SONLU bir ana (SINIR) sığar: tekilliğin kendisi.
export const LIM = 0.435, TABAN_Y = -0.300, SINIR = .98, KALKIS = 1.02;
export const siraT = g => SINIR - 0.88 * Math.pow(0.775, g - 1);

// ---- sürünün yolu (sahne ekseni): [yol zamanı, x, y, z, yarıçap]
// Çizimlerin arasından değil arkasından ve üstünden dolanır; çizim hep okunur kalır.
const YOL = [[-2.1, 640, 260, -60, 60], [-1.6, 560, 330, 60, 60], [-1.1, 440, 330, 180, 58], [-.6, 330, 262, 300, 54], [-.1, 190, 190, 420, 50], [.4, -20, 105, 520, 48], [.9, -250, 44, 470, 50], [1.35, -390, 74, 350, 56], [1.8, -330, 200, 240, 62], [2.25, -150, 150, 190, 64], [2.75, 30, 62, 150, 64], [3.25, 170, 210, -10, 68], [3.75, 60, 380, -160, 74], [4.25, 210, 330, -420, 78], [4.75, 520, 210, -330, 78], [5.2, 590, 420, -120, 78], [5.7, 290, 600, -140, 82], [6.2, 60, 520, -260, 84], [6.7, 330, 640, -420, 88], [7.2, 560, 480, -480, 92], [7.7, 330, 330, -330, 92]];
const kub = (a, b, c, d, u) => .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
const yolda = p => { let i = 0; while (i < YOL.length - 2 && YOL[i + 1][0] <= p) i++; const u = kis((p - YOL[i][0]) / (YOL[i + 1][0] - YOL[i][0]), -1, 1), a = YOL[max(0, i - 1)], b = YOL[i], c = YOL[i + 1], d = YOL[min(YOL.length - 1, i + 2)]; return [1, 2, 3, 4].map(k => kub(a[k], b[k], c[k], d[k], u)); };
const E1 = [1, 0, 0], E2 = [0, EKSEN[2], -EKSEN[1]];
/** yol zamanı p, film zamanı t (suru içi): sürü merkezinin yeri + yarıçapı. 7'den sonra doğuş noktasının çevresinde halka; don: durakta da süren ağır dönme (ta'dan) */
export function merkez(p, t, don = 0) { const h = yum(6.7, 7.9, p), a = (p - 7.0) * TAU / GEC * .98 - .5 + don, R = 190 + 840 * yum(7.0, 13.4, t), q = [0, 1, 2].map(i => OZ[i] + R * (cos(a) * E1[i] + sin(a) * E2[i])), k = yolda(p); return [...[0, 1, 2].map(i => kar(k[i], q[i], h)), kar(k[3], 60 + 90 * yum(8, 13, t), h)]; }
/** yol zamanı: sözden önce durulur, durakta ta ile ağır ağır döner */
export const yolZamani = (t, ta) => { const a = 12.0, b = 13.9, T = max(t, 0); if (T < a) return T; const u = min(1, (T - a) / (b - a)); return a + (b - a) * (u - u * u * u + .5 * u * u * u * u); };

/** İlk tebeşirlerin (1: asıl, 2, 3) kalkışı: evdeki yerinden sürüye üstel uzaklaşma. d: ekranDuzlemi; p düzlem ekseninde uç. döner: { w, p (dünya), olc } */
export function kalkis(t, i, p, d) { const w0 = kis((t - KALKIS - [.105, .15, .19][i]) / 1.0), w = w0 * w0 * w0 * (w0 * (w0 * 6 - 15) + 10), k0 = d.o.clone().addScaledVector(d.n, D2), h = d.o.clone().addScaledVector(d.u, p[0]).addScaledVector(d.v, p[1]).addScaledVector(d.n, p[2]); if (w <= 0) return { w: 0, p: h, olc: 1 }; const m = merkez(yolZamani(t, 0) - gec(t) * [.33, .47, .60][i], t), F = sahnede(m[0], m[1], m[2]), a = h.clone().sub(k0), c = F.clone().sub(k0), l0 = a.length(), l1 = c.length(); a.divideScalar(l0).lerp(c.divideScalar(l1), w * w * (3 - 2 * w)).normalize(); return { w, p: k0.addScaledVector(a, l0 * Math.pow(l1 / l0, w)), olc: Math.pow(6 * max(.6, l1 / 900) / L0, w) }; }

/** kalem.js için: asıl tebeşirin sürü adımındaki duruşu. d: ekranDuzlemi('kendi', D2); son: sözün başlayacağı yer (dünya), kam: 'suru' durağının kamerası, a1: yazarken tutuluş ekseni */
export function suruTebesiri(T, d, son, kam, a1) {
  const t = T - Z('suru', 0), e0 = d.u.clone().multiplyScalar(SON1.a[0]).addScaledVector(d.v, SON1.a[1]).addScaledVector(d.n, SON1.a[2]);
  if (t < 12.1) { const k = kalkis(t, 0, SON1.p, d), y = k.p.clone().sub(d.o).normalize().negate(); return { p: k.p, n: d.n.clone(), a: e0.lerp(y, yum(.02, .4, k.w)).normalize(), temas: 0, hiz: 0 }; }
  // sürünün ortasından, doğuş noktasından bize doğru: üstel yaklaşır, sözün ilk harfinde durur
  const u = kis((t - 12.1) / 1.05), w = yum5(0, 1, u), Q = sahnede(...OZ).sub(kam), S = son.clone().sub(kam), l0 = Q.length(), l1 = S.length(), y = Q.clone().divideScalar(l0).lerp(S.clone().divideScalar(l1), pow(w, 1.4)).normalize(); return { p: kam.clone().addScaledVector(y, l0 * pow(l1 / l0, w)), n: a1.clone(), a: y.clone().lerp(a1, yum(.72, 1, w)).normalize(), temas: 0, hiz: 0 };
}
