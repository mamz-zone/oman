// Satırların odadaki yerleşimi. Her satır bir örnektir: yüzeydeki başlangıcı, yönü, boyu, ne zaman yazıldığı.
// Sıralama katlanarak büyür: 1, 2, 4, 8 ... her KAT saniyede satır sayısı ikiye katlanır.
import * as THREE from 'three';
import { SINIF as S, TAHTA as T, PENCERE as P, SIRA, SIRALAR, MASA } from '../../cekirdek/dunya.js';
import { YAZILAR, YAZI } from '../../cekirdek/yazilar.js';
import { Z } from '../../cekirdek/plan.js';
import { AR, ayna } from '../../cekirdek/dil.js';
/** Satırın yüz yönü u x v'dir; Arapçada satırlar sağdan sola gittiği için ters çevrilir */
export const YUZ_ISARET = AR ? -1 : 1;
export const YUZ = { on: 0, tahta: 1, sag: 2, sol: 3, tavan: 4, zemin: 5, tabla: 6, kenar: 7, oturak: 8, masa: 9, cam: 10, arka: 11 };
export const DOLU = Z('taskin', 9.6), DUR = Z('taskin', 11.4);
const V = (x, y, z) => new THREE.Vector3(x, y, z), kis1 = x => Math.min(1, Math.max(0, x)), E = 0.003, HY = 0.905;
/** Satırın dalgası (gölgelendiricideki ile aynı) */
export const kay = (s, x) => { const g = s.g0 + x; return s.gen * (Math.sin(g * 0.83 + s.y0 * 1.1) + 0.45 * Math.sin(g * 2.1 - s.y0 * 0.7 + 2)) + s.egik * (x - s.len * 0.5); };
/** Satırın x metresi, tabandan y yukarısı: dünyadaki nokta */
export function satirda(s, x, y, o) {
  y += kay(s, x); if (s.yay) { const r = s.yay.r + s.yay.k * x - y, t = s.yay.t + x / s.yay.r; o[0] = s.o.x + ayna(Math.cos(t) * r); o[1] = s.o.y; o[2] = s.o.z + Math.sin(t) * r; return o; }
  o[0] = s.o.x + s.u.x * x + s.v.x * y; o[1] = s.o.y + s.u.y * x + s.v.y * y; o[2] = s.o.z + s.u.z * x + s.v.z * y; return o;
}

/** tasma: { T: kahraman satırın çerçeveyi aştığı an, kose: köşeye vardığı an, metinKaldi: sayfadaki yeri } */
export function satirlar(b, sayfa, tasma) {
  const R = b.yazi.rastgele(20261), L = [], Y = [], ara = (a, c) => a + (c - a) * R(), sec = d => d[Math.floor(R() * d.length)], BAS = tasma.T;
  // y0..y1 arasını satırlarla doldurur. Boylar üç kuşaktan: çoğu ufak, arada orta, tek tük iri; komşular birbirine yakın.
  const dizi = (y0, y1, kucuk, orta, iri, sik = 2.5, pI = 0.09) => { const o = []; let y = y0, kalan = 0, boy = kucuk; while (y < y1) { if (kalan-- <= 0) { const z = R(); if (z < 0.55) { boy = kucuk * ara(0.85, 1.2); kalan = 1 + Math.floor(R() * 4); } else if (z < 1 - pI) { boy = orta * ara(0.8, 1.2); kalan = Math.floor(R() * 3); } else { boy = iri * ara(0.85, 1.15); kalan = 0; } } const k = boy * ara(0.94, 1.06); if (y + k * 2.3 > y1 + k * 0.6) { if (boy > kucuk * 1.3) { boy = kucuk; kalan = 1; continue; } break; } o.push([y + k * 0.72, k]); y += k * sik * ara(0.92, 1.12); } return o; };
  // komşu satırlarda aynı söz üst üste gelmesin: son dört satıra en uzak başlangıç
  const gecmis = {}, sozSec = (ad, sat, boy, len, x0 = 0) => { const sp = sayfa.satir[sat], G = gecmis[ad] ||= [], xs = [0.12, 0.5, 0.88].map(f => x0 + f * len), yer = c => xs.map(x => { const f = (((c + x / boy) / sp.per) % 1 + 1) % 1; return sp.iri ? (f + sat % 2) / 2 : f; }); let iyi = null, en = -1; for (let i = 0; i < 12; i++) { const c = sec(sp.kelime), f = yer(c); let d = 1; G.forEach((g, k) => g.forEach((h, q) => { const u = Math.abs(h - f[q]); d = Math.min(d, Math.min(u, 1 - u) * (1 + 0.35 * (G.length - 1 - k))); })); if (d > en) { en = d; iyi = [c, f]; } } G.push(iyi[1]); if (G.length > 4) G.shift(); return iyi[0]; };
  const parlak = () => 0.30 + 0.85 * Math.pow(R(), 1.7);
  const ekle = x => { x.iri ??= x.boy > 0.052; x.sat ??= sec(x.iri ? sayfa.iri : sayfa.orta); x.s0 ??= sozSec(x.grup ?? 'y' + x.yuz, x.sat, x.boy, x.len); x.faz = R(); x.g0 ??= R() * 50; x.y0 ??= R() * 20; x.gen ??= 0.010; x.egik ??= 0; x.akis ??= ara(0.55, 1.25); x.par ??= parlak(); x.D ??= 5; L.push(x); return x; };

  // --- Duvar kuşağı: sol duvar -> ön duvar -> sağ duvar. Satır köşeyi döner. g: kuşak boyunca yer (ön duvarda x)
  const GD = 0.040, solda = (y, k, z1, z0, ek) => ekle({ o: V(S.x0 + E, y, z1), u: V(0, 0, -1), v: V(0, 1, 0), len: z1 - z0, boy: k, g0: -4 - z1, y0: y, gen: GD, yuz: YUZ.sol, ...ek });
  const kusak = [...dizi(0.03, HY - 0.075, 0.030, 0.050, 0.085), ...dizi(HY + 0.055, S.h - 0.02, 0.032, 0.056, 0.100)];
  // Arapça: kuşak sağ duvarda başlar, ön duvardan geçip sol duvarda (pencerelerin arasından) biter
  if (AR) for (const [y, k] of kusak) {
    const sat = sec(k > 0.052 ? sayfa.iri : sayfa.orta), s0 = sozSec('kusak', sat, k, 8), uz = Math.abs(y - HY), pc = y + k * 1.6 > P.y0 && y - k * 0.5 < P.y1, tk = y + k * 1.7 > T.y0 - 0.10 && y - k * 0.6 < T.y1 + T.cerceve, ortak = { sat, akis: ara(0.6, 1.2), par: parlak(), v: V(0, 1, 0), boy: k, y0: y, gen: GD, rtl: true }, on = { ...ortak, u: V(-1, 0, 0), yuz: YUZ.on };
    ekle({ ...ortak, o: V(S.x1 - E, y, S.z1), u: V(0, 0, -1), len: S.z1, g0: -4 - S.z1, yuz: YUZ.sag, s0: s0 - 9.4 / k, D: 5.2 + uz * 0.8 + R() * 2.4 });
    let son; if (tk) { ekle({ ...on, o: V(S.x1, y, E), len: S.x1 - T.x1 - T.cerceve - 0.01, g0: -S.x1, s0, D: 3.6 + uz * 1.0 + R() * 1.4 }); const x = T.x0 - T.cerceve - 0.012; son = ekle({ ...on, o: V(x, y, E), len: x - S.x0, g0: -x, D: uz * 1.7 + R() * 0.35 }); }
    else son = ekle({ ...on, o: V(S.x1, y, E), len: S.x1 - S.x0, g0: -S.x1, s0, D: 2.0 + uz * 1.0 + R() * 1.2 });
    const b0 = son.s0 + son.len / k; let z = 0, once = son; for (const [a, c] of pc ? [...P.goz, [S.z1, S.z1]] : [[S.z1, S.z1]]) { if (a - z > 0.05) once = ekle({ ...ortak, o: V(S.x0 + E, y, z), u: V(0, 0, 1), len: a - z, g0: 4 + z, yuz: YUZ.sol, s0: b0 + z / k, ard: once }); z = c; }
  }
  else for (const [y, k] of kusak) {
    const sat = sec(k > 0.052 ? sayfa.iri : sayfa.orta), s0 = sozSec('kusak', sat, k, 8), ortak = { sat, akis: ara(0.6, 1.2), par: parlak() }, pc = y + k * 1.6 > P.y0 && y - k * 0.5 < P.y1, tk = y + k * 1.7 > T.y0 - 0.10 && y - k * 0.6 < T.y1 + T.cerceve, uz = Math.abs(y - HY);
    if (!pc) solda(y, k, S.z1, 0, { ...ortak, s0: s0 - 9.4 / k, D: 5.2 + uz * 0.8 + R() * 2.4 });
    else { let z = S.z1; for (const [a, c] of [...P.goz].reverse()) { if (z - c > 0.05) solda(y, k, z, c, { ...ortak, s0: s0 - z / k, D: 5.5 + R() * 2.5 }); z = a; } solda(y, k, z, 0, { ...ortak, s0: s0 - z / k, D: 4.6 + uz * 0.8 + R() * 1.6 }); }
    const on = { ...ortak, u: V(1, 0, 0), v: V(0, 1, 0), boy: k, y0: y, gen: GD, yuz: YUZ.on };
    let sag; if (tk) { ekle({ ...on, o: V(S.x0, y, E), len: T.x0 - T.cerceve - S.x0 - 0.01, g0: S.x0, s0, D: 3.6 + uz * 1.0 + R() * 1.4 }); const x = T.x1 + T.cerceve + 0.012; sag = ekle({ ...on, o: V(x, y, E), len: S.x1 - x, g0: x, D: uz * 1.7 + R() * 0.35 }); }
    else sag = ekle({ ...on, o: V(S.x0, y, E), len: S.x1 - S.x0, g0: S.x0, s0, D: 2.0 + uz * 1.0 + R() * 1.2 });
    ekle({ ...ortak, o: V(S.x1 - E, y, 0), u: V(0, 0, 1), v: V(0, 1, 0), len: S.z1, boy: k, g0: 4, y0: y, gen: GD, yuz: YUZ.sag, s0: sag.s0 + sag.len / k, ard: sag });
  }
  // kahraman satır sağ duvarda sürer; solda da aynı yükseklikte bir satır
  ekle({ o: V(ayna(S.x1 - E), HY, 0.01), u: V(0, 0, 1), v: V(0, 1, 0), len: S.z1, boy: 0.040, iri: true, g0: 4, y0: HY, gen: 0.02, yuz: AR ? YUZ.sol : YUZ.sag, akis: 0.9, par: 1.15, t0: tasma.kose, sure: 2.6, rtl: AR }); ekle({ o: V(AR ? T.x1 + T.cerceve + 0.01 : S.x0, HY, E), u: V(1, 0, 0), v: V(0, 1, 0), len: T.x0 - T.cerceve - S.x0 - 0.01, boy: 0.040, g0: S.x0, y0: HY, gen: 0.02, yuz: YUZ.on, D: 3.7 });

  // --- Tahtanın kendisi: büyük sözlerin çevresini sarar, üstlerine yazmaz
  { const kutu = YAZILAR.filter(y => y.yer === 'tahta' && y.T < Z('taskin', 2)).map(y => { const k = y.dizi.kutu, p = y.dizi.boy; return [k.x0 - 0.05, k.x1 + 0.05, k.y0 - 0.012, k.y1 - p * 0.10 + 0.012]; });
    for (const [y, k] of dizi(T.y0 + 0.015, T.y1 - 0.012, 0.0195, 0.027, 0.034, 2.45)) { let par = [[T.x0 + ara(0.015, 0.05), T.x1 - ara(0.015, 0.05)]]; for (const [a, c, d, u] of kutu) if (y + k * 1.25 > d && y - k * 0.3 < u) par = par.flatMap(([p, q]) => [[p, Math.min(q, a)], [Math.max(p, c), q]].filter(([p, q]) => q - p > 0.30)); const pr = parlak() * 0.9; for (let [x0, x1] of par) { if (x0 > T.x0 + 0.1) x0 += ara(0, 0.09); if (x1 < T.x1 - 0.1) x1 -= ara(0, 0.10); ekle({ o: V(x0, y, T.z + 0.0012), u: V(1, 0, 0), v: V(0, 1, 0), len: x1 - x0, boy: k, g0: x0, y0: y, gen: 0.008, yuz: YUZ.tahta, D: 2.4 + R() * 2.2, par: pr }); } } }

  // --- Tavan: gerçekten tek bir satır. Odanın ortasından sarmal olup açılır; boyu yavaş yavaş değişir, hiçbir yerde dikişi yoktur (tahtaya bakan okur).
  //     Akarken de dikişsiz: kayma harf boyuyla orantılı (akis ~ boy), yani söz sarmal boyunca tek parça yürür. g0: sarmal boyunca metre
  { const cz = 4.3, sat = sayfa.orta[2], dr = 2.45, son = Math.hypot(S.x1, Math.max(cz, S.z1 - cz)) + 0.2; let r = 0.24, t = 0.4, g = 0, s0 = sec(sayfa.satir[sat].kelime), once = null, kalan = 0; while (r < son) {
      const d = 0.5 + 0.32 * Math.sin(t * 0.33 + 0.7) + 0.24 * Math.sin(t * 0.137 + 2.2), k = 0.040 * Math.pow(2.55, kis1(d)) * Math.min(1, 0.52 + r * 0.34), dt = Math.min(1.05, 1.9 / r), a = dr * k / (2 * Math.PI * r), len = r * dt, orta = t + dt * 0.5, mx = r * Math.cos(orta), mz = cz + r * Math.sin(orta);
      if (Math.abs(mx) < S.x1 + 1.0 && mz > -1.0 && mz < S.z1 + 0.6) { if (kalan <= 0) { once = null; kalan = 4 + R() * 7; } once = ekle({ o: V(0, S.h - E, cz), u: V(0, 0, 0), v: V(0, 0, 0), yay: { r, k: a, t }, len, boy: k, sat, s0, g0: g, y0: 0, gen: 0, yuz: YUZ.tavan, akis: 11.5 * k, par: 0.56 + 0.60 * (0.5 + 0.5 * Math.sin(t * 0.61 + 1.3)) * (0.5 + 0.5 * Math.sin(t * 0.23)), D: 3.0 + r * 0.50 + R() * 0.5, ard: once }); kalan -= len; } else once = null;
      r += a * len; s0 += len / k; g += len; t += dt; } }

  // --- Zemin
  for (const [q, k] of dizi(0, S.z1 - 0.02, 0.044, 0.068, 0.110)) { const z = S.z1 - q; ekle({ o: V(S.x0, E, z), u: V(1, 0, 0), v: V(0, 0, -1), len: 8, boy: k, g0: z, y0: z, gen: GD, yuz: YUZ.zemin, D: 3.4 + z * 0.35 + R() * 1.6 }); }
  // --- Sıralar
  for (const s of SIRALAR) {
    const c = Math.cos(s.aci), n = Math.sin(s.aci), yer = (x, y, z) => V(s.x + x * c + z * n, y, s.z - x * n + z * c), ux = V(c, 0, -n), uz = V(-n, 0, -c), D = 2.8 + 0.45 * Math.hypot(s.x - ayna(2.1), s.z), w = SIRA.en / 2;
    const yat = (z0, z1, y, a, c, d, yuz) => { for (const [q, k] of dizi(0.004, z1 - z0 - 0.004, a, c, d, 2.35, 0.16)) ekle({ o: yer(-w + 0.012, y + 0.0025, z1 - q), u: ux, v: uz, len: SIRA.en - 0.024, boy: k, iri: k > 0.026, gen: 0.005, egik: ara(-0.012, 0.012), yuz, grup: 's' + s.x + s.z + yuz, D: D + R() * 1.3 }); };
    yat(0, SIRA.boy, SIRA.yuk, 0.018, 0.031, 0.052, YUZ.tabla); const oz = SIRA.boy + SIRA.oturakAra; yat(oz, oz + SIRA.oturakBoy, SIRA.oturakYuk, 0.019, 0.030, 0.042, YUZ.oturak);
    ekle({ o: yer(-w + 0.01, SIRA.yuk - 0.0185, SIRA.boy + 0.002), u: ux, v: V(0, 1, 0), len: SIRA.en - 0.02, boy: 0.0100, gen: 0, yuz: YUZ.kenar, D: D + R() });
    // arkalık: 9 derece yatık tahta, arkası kameraya bakar; iki satır, okunur
    { const t = 9 * Math.PI / 180, ct = Math.cos(t), st = Math.sin(t), zb = oz + SIRA.oturakBoy + 0.030, vk = V(n * st, ct, c * st), k = ara(0.0245, 0.0285), arka = q => { const p = yer(-w + 0.030, 0.735 + q * ct - 0.0105 * st, zb + q * st + 0.0105 * ct); return p; }; ekle({ o: arka(0.012), u: ux, v: vk, len: SIRA.en - 0.05, boy: k * ara(0.92, 1.06), iri: true, gen: 0.0012, egik: ara(-0.006, 0.006), yuz: YUZ.arka, grup: 'a' + s.x.toFixed(0), D: D + R() * 1.2 }); ekle({ o: arka(-0.036), u: ux, v: vk, len: SIRA.en - 0.05, boy: k * ara(0.86, 1.0), iri: true, gen: 0.0012, egik: ara(-0.006, 0.006), yuz: YUZ.arka, grup: 'a' + s.x.toFixed(0), D: D + 0.3 + R() * 1.2 }); }
  }
  // --- Öğretmen masası
  { const x0 = MASA.x - MASA.en / 2, z0 = MASA.z - MASA.boy / 2, z1 = MASA.z + MASA.boy / 2, D = 1.6;
    for (const [q, k] of dizi(0.01, MASA.boy - 0.01, 0.022, 0.036, 0.055)) ekle({ o: V(x0 + 0.015, MASA.yuk + E, z1 - q), u: V(1, 0, 0), v: V(0, 0, -1), len: MASA.en - 0.03, boy: k, gen: 0.004, yuz: YUZ.masa, D: D + R() * 1.5 });
    for (const [y, k] of dizi(0.205, MASA.yuk - 0.035, 0.022, 0.034, 0.050)) { ekle({ o: V(MASA.x - 0.545, y, z1 - 0.0435), u: V(1, 0, 0), v: V(0, 1, 0), len: 1.09, boy: k, gen: 0.002, yuz: YUZ.masa, grup: 'mo', D: D + R() * 1.5 }); ekle({ o: V(MASA.x - 0.5905, y, z0 + 0.075), u: V(0, 0, 1), v: V(0, 1, 0), len: MASA.boy - 0.15, boy: k, gen: 0.002, yuz: YUZ.masa, grup: 'my', D: D + R() * 1.5 }); } }

  // --- Yüzeyler: satırların arasını dolduran is ve hayalet yazı. o, u*en, v*boy
  const yuzey = (o, u, en, v, boy, yuz, D) => Y.push({ o, u, en, v, boy, yuz, D, faz: R() }), xy = [V(1, 0, 0), V(0, 1, 0)], e2 = 0.0016;
  const fx0 = T.x0 - T.cerceve, fx1 = T.x1 + T.cerceve, fy0 = T.y0 - 0.10, fy1 = T.y1 + T.cerceve;
  yuzey(V(S.x0, 0, e2), xy[0], 8, xy[1], fy0, YUZ.on, 2.5); yuzey(V(S.x0, fy1, e2), xy[0], 8, xy[1], S.h - fy1, YUZ.on, 3.0); yuzey(V(S.x0, fy0, e2), xy[0], fx0 - S.x0, xy[1], fy1 - fy0, YUZ.on, AR ? 1.6 : 4.0); yuzey(V(fx1, fy0, e2), xy[0], S.x1 - fx1, xy[1], fy1 - fy0, YUZ.on, AR ? 4.0 : 1.6);
  yuzey(V(T.x0, T.y0, T.z + 0.0008), xy[0], T.x1 - T.x0, xy[1], T.y1 - T.y0, YUZ.tahta, 3.5);
  yuzey(V(S.x1 - e2, 0, 0), V(0, 0, 1), S.z1, xy[1], S.h, YUZ.sag, 2.5); yuzey(V(S.x0, S.h - e2, 0), xy[0], 8, V(0, 0, 1), S.z1, YUZ.tavan, 4.5); yuzey(V(S.x0, e2, S.z1), xy[0], 8, V(0, 0, -1), S.z1, YUZ.zemin, 4.0);
  yuzey(V(S.x0 + e2, 0, S.z1), V(0, 0, -1), S.z1, xy[1], P.y0, YUZ.sol, 5.0); yuzey(V(S.x0 + e2, P.y1, S.z1), V(0, 0, -1), S.z1, xy[1], S.h - P.y1, YUZ.sol, 5.0); { let z = S.z1; for (const [a, c] of [...[...P.goz].reverse(), [0, 0]]) { yuzey(V(S.x0 + e2, P.y0, z), V(0, 0, -1), z - c, xy[1], P.y1 - P.y0, YUZ.sol, 5.0); z = a; } }
  for (const s of SIRALAR) { const c = Math.cos(s.aci), n = Math.sin(s.aci), yer = (x, y, z) => V(s.x + x * c + z * n, y, s.z - x * n + z * c), ux = V(c, 0, -n), uz = V(-n, 0, -c), w = SIRA.en / 2, D = 3.0 + 0.45 * Math.hypot(s.x - ayna(2.1), s.z), oz = SIRA.boy + SIRA.oturakAra + SIRA.oturakBoy; yuzey(yer(-w, SIRA.yuk + 0.0014, SIRA.boy), ux, SIRA.en, uz, SIRA.boy, YUZ.tabla, D); yuzey(yer(-w, SIRA.oturakYuk + 0.0014, oz), ux, SIRA.en, uz, SIRA.oturakBoy, YUZ.oturak, D); }
  { const x0 = MASA.x - MASA.en / 2, z0 = MASA.z - MASA.boy / 2, z1 = MASA.z + MASA.boy / 2; yuzey(V(x0, MASA.yuk + e2, z1), xy[0], MASA.en, V(0, 0, -1), MASA.boy, YUZ.masa, 2.5); yuzey(V(MASA.x - 0.551, 0.2, z1 - 0.0444), xy[0], 1.102, xy[1], MASA.yuk - 0.23, YUZ.masa, 2.5); yuzey(V(MASA.x - 0.5896, 0.2, z0 + 0.07), V(0, 0, 1), MASA.boy - 0.14, xy[1], MASA.yuk - 0.23, YUZ.masa, 2.5); }
  // pencere camları: karanlıkta dışarısı da kararır, cama da yazılır
  for (const [a, c] of P.goz) yuzey(V(S.x0 - 0.17, P.y0, c), V(0, 0, -1), c - a, xy[1], P.y1 - P.y0, YUZ.cam, 6.0);

  // Arapça: öteki satırlar ve yüzeyler sağ uçtan başlayıp sola yürür
  if (AR) { for (const x of L) if (!x.yay && !x.rtl) { x.o = x.o.clone().addScaledVector(x.u, x.len); x.u = x.u.clone().negate(); } for (const y of Y) { y.o = y.o.clone().addScaledVector(y.u, y.en); y.u = y.u.clone().negate(); } }

  // Zaman: kökler uzaklığa göre sıralanır, sayıları katlanır; köşeyi dönenler öncekinin bitişinde başlar
  const kok = L.filter(x => !x.ard && x.t0 === undefined).sort((a, c) => a.D - c.D), n = kok.length, KAT = (DOLU - BAS - 0.2) / Math.log2(n + 1), hiz = t => Math.min(15, 1.9 * Math.pow(2, (t - BAS) / 1.25));
  kok.forEach((x, i) => { x.t0 = BAS + 0.2 + KAT * Math.log2(1 + i) + (i > 3 ? ara(-0.12, 0.12) : 0); });
  const zamani = D => { let a = 0, c = kok.length - 1; while (a < c) { const m = (a + c) >> 1; kok[m].D < D ? a = m + 1 : c = m; } return kok[a].t0; };
  const kur = x => { if (x.sure) return; if (x.ard) { kur(x.ard); x.t0 = x.ard.t0 + x.ard.sure; } x.sure = Math.max(0.12, x.len / (hiz(x.t0) * ara(0.8, 1.2))); }; L.forEach(kur);
  // GPU'ya: satır 6 x vec4, yüzey 4 x vec4. Yay satırlarında a1 = (açı, yarıçap, açılma, uzunluk)
  const N = L.length, D = new Float32Array(N * 24); L.forEach((x, i) => D.set([x.o.x, x.o.y, x.o.z, x.boy, ...(x.yay ? [x.yay.t, x.yay.r, x.yay.k] : [x.u.x, x.u.y, x.u.z]), x.len, x.v.x, x.v.y, x.v.z, x.faz, x.t0, x.sure, x.s0, x.sat, x.akis, x.par, x.yay ? 1 : 0, x.yuz, x.g0, x.y0, x.gen, x.egik], i * 24));
  const YD = new Float32Array(Y.length * 16); Y.forEach((y, i) => YD.set([y.o.x, y.o.y, y.o.z, y.en, y.u.x, y.u.y, y.u.z, y.boy, y.v.x, y.v.y, y.v.z, y.faz, zamani(y.D), y.yuz, 0, 0], i * 16));
  return { L, N, D, Y, YN: Y.length, YD };
}

/** Kahraman satır: tahtadaki 'evvel' çerçeveyi aşar, duvarda sürer. Tahtada bitiyorsa kalan söz aynı hızla sürdürülür. */
export function tasanSatir(b, tekerleme) {
  if (AR) { // sola taşar: çerçevenin sol kenarı, sonra sol duvarın köşesi
    const e = YAZI.evvel, k = e.dizi.kutu, xk = S.x0 + 0.03, cer = T.x0 - T.cerceve, liste = [{ vurus: e.dizi.vurus, T0: e.T, kalin: e.kalin }], devamX = k.x0 - 0.4 * e.boy;
    if (k.x0 > xk + 0.10) { const v = Math.max(1.6, (k.x1 - k.x0) / e.sure * (e.hizlan || 1)), metin = (tekerleme.startsWith(e.metin) ? tekerleme.slice(e.metin.length).trim() + ' ' : '') + tekerleme, d = b.yazi.diz(metin.slice(0, Math.ceil((k.x0 - xk) / e.boy * 2)), { x: k.x0 - 0.6 * e.boy, y: e.y, boy: e.boy, sure: 1, tohum: 77 }), sure = (d.kutu.x1 - d.kutu.x0) / (v * 1.25); for (const v of d.vurus) for (let i = 0; i < v.t.length; i++) v.t[i] *= sure; liste.push({ vurus: d.vurus.filter(v => Math.min(...v.x) > S.x0 + 0.004), T0: e.T1, kalin: e.kalin }); }
    const varis = x => { let t = Infinity; for (const l of liste) for (const v of l.vurus) for (let i = 0; i < v.x.length; i++) if (v.x[i] <= x) t = Math.min(t, v.t[i] + (l.T0 || 0)); return t; }, son = Math.max(...liste.filter(l => l.vurus.length).map(l => l.T0 + Math.max(...l.vurus.map(v => v.t[v.t.length - 1])))), Tc = varis(cer), kose = varis(xk + 0.10);
    return { liste, devamX, T: isFinite(Tc) ? Tc : Z('taskin', 4.4), kose: isFinite(kose) ? kose : son, y: e.y, boy: e.boy, son };
  }
  const e = YAZI.evvel, k = e.dizi.kutu, xk = S.x1 - 0.03, cer = T.x1 + T.cerceve, liste = [{ vurus: e.dizi.vurus, T0: e.T, kalin: e.kalin }]; let devamX = k.x1 + 0.4 * e.boy;
  if (k.x1 < xk - 0.25) { const v = Math.max(1.6, (k.x1 - k.x0) / e.sure * (e.hizlan || 1)), metin = (tekerleme.startsWith(e.metin) ? tekerleme.slice(e.metin.length).trim() + ' ' : '') + tekerleme, d = b.yazi.diz(metin.slice(0, Math.ceil((xk - k.x1) / e.boy * 1.6)), { x: k.x1 + 0.6 * e.boy, y: e.y, boy: e.boy, sure: 1, tohum: 77 }), en = d.kutu.x1 - d.kutu.x0, sure = en / (v * 1.25); for (const v of d.vurus) for (let i = 0; i < v.t.length; i++) v.t[i] *= sure; liste.push({ vurus: d.vurus.filter(v => Math.max(...v.x) < S.x1 - 0.004), T0: e.T1, kalin: e.kalin }); }
  const varis = x => { let t = Infinity; for (const l of liste) for (const v of l.vurus) for (let i = 0; i < v.x.length; i++) if (v.x[i] >= x) t = Math.min(t, v.t[i] + (l.T0 || 0)); return t; };
  let kose = varis(xk - 0.02); if (!isFinite(kose)) { let xs = 0; for (const l of liste) for (const v of l.vurus) for (let i = 0; i < v.x.length; i++) if (v.x[i] > xs) { xs = v.x[i]; kose = v.t[i] + l.T0; } } const Tc = varis(cer);
  return { liste, devamX, T: isFinite(Tc) ? Tc : Z('taskin', 4.4), kose: isFinite(kose) ? kose : Z('taskin', 5.0), y: e.y, boy: e.boy, son: Math.max(...liste.map(l => (l.T0 || 0) + Math.max(...l.vurus.map(v => v.t[v.t.length - 1])))) };
}
