#!/usr/bin/env node
// Filmin hareketini sese döker: adımlar, bütün vuruşlar (nokta nokta, dünya koordinatında), 200 Hz tebeşir ve kamera izi,
// ölçekli çizgi, silginin yolu, düşen parçanın sekme anları. Çıktı: ses/_ara/dok.json + ses/_ara/iz.f32
//   node ses/dok.mjs
// Uzay sahnesinin zamanları (çetele, uzaydaki sözler) galaksi.js / suru.js dışarı veriyorsa oradan okunur; vermiyorsa ses/zaman.json kullanılır.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import * as esbuild from 'esbuild';
const BU = path.dirname(fileURLToPath(import.meta.url)), KOK = path.resolve(BU, '..'), ARA = path.join(BU, ({ en: '_ara-en', ar: '_ara-ar' })[process.env.TEB_DIL] || '_ara'); fs.mkdirSync(ARA, { recursive: true });
// Sınama: TEB_PLAN='dere=14,suru=18' adım sürelerini yalnız bu döküm için değiştirir (kaynak dosyaya dokunmaz)
const degis = Object.fromEntries((process.env.TEB_PLAN || '').split(',').filter(Boolean).map(a => a.split('='))), eklenti = { name: 'plan', setup(b) { b.onLoad({ filter: /cekirdek\/plan\.js$/ }, a => { let k = fs.readFileSync(a.path, 'utf8'); for (const [ad, v] of Object.entries(degis)) k = k.replace(new RegExp(`(ad: '${ad}',\\s*sure: )[\\d.]+`), `$1${v}`); return { contents: k, loader: 'js' }; }); } };
/** Kaynak modülü node için derleyip yükler (ikili varlık içe aktarmaları dahil). */
async function yukle(dosya, ad) {
  const s = await esbuild.build({ entryPoints: [path.join(KOK, dosya)], bundle: true, write: false, format: 'esm', platform: 'node', target: 'es2022', logLevel: 'silent', plugins: [eklenti], loader: { '.bin': 'binary', '.webp': 'binary', '.jpg': 'binary', '.png': 'binary', '.m4a': 'binary', '.glsl': 'text', '.json': 'json' } });
  const f = path.join(ARA, `_${ad}.mjs`); fs.writeFileSync(f, s.outputFiles[0].contents); try { return await import(pathToFileURL(f).href + '?' + Date.now()); } finally { fs.unlinkSync(f); }
}
fs.writeFileSync(path.join(ARA, '_giris.js'), ['plan', 'dunya', 'yazilar', 'kalem', 'kamera'].map(a => `export * as ${a} from '../../src/cekirdek/${a}.js';`).join('\n'));
const { plan, dunya, yazilar, kalem: K, kamera } = await yukle(path.relative(KOK, path.join(ARA, '_giris.js')), 'cekirdek'); fs.unlinkSync(path.join(ARA, '_giris.js'));
const { ADIMLAR, Z, TSON, FILM_BAS, FILM_SURE } = plan, y3 = x => Math.round(x * 1e5) / 1e5, D = {};
kamera.ucBagla(T => { const o = K.kalem(T, 0); return [o.p.x, o.p.y, o.p.z]; }, yazilar.cizgiS);
D.adimlar = ADIMLAR.map(a => ({ ad: a.ad, sure: a.sure, bekle: a.bekle, T0: a.T0, T1: a.T1 })); D.TSON = TSON; D.FILM_BAS = FILM_BAS; D.FILM_SURE = FILM_SURE;

// 1) Yazılar: her vuruş nokta nokta, T zamanında ve dünya koordinatında
const vurusla = (dizi, d, T0) => dizi.vurus.map(v => { const n = v.x.length, o = { t: [], p: [], b: [] }; for (let i = 0; i < n; i++) { o.t.push(y3(T0 + v.t[i])); o.p.push([0, 1, 2].map(k => { const c = 'xyz'[k]; return y3(d.o[c] + d.u[c] * v.x[i] + d.v[c] * v.y[i]); })); o.b.push(y3(v.p[i])); } return o; });
D.yazilar = yazilar.YAZILAR.map(y => ({ id: y.id, yer: y.yer, metin: y.metin, T: y.T, sure: y.sure, boy: y.dizi.boy, H: y.d.H, son: Math.min(y.son, 1e6), vurus: vurusla(y.dizi, y.d, y.T) }));

// 2) 200 Hz iz: T, uç(3), temas, hız, boy, kamera(3), bakılan(3), silgi(3), silgi temas, çizgi boyu
const HZ = 200, n = Math.ceil(TSON * HZ) + 1, S = 17, iz = new Float32Array(n * S), kam = {};
for (let i = 0; i < n; i++) {
  const T = i / HZ, o = K.kalem(T, 0), g = K.silgi(T, 0); kamera.dunyaKamerasi(T, 0, null, kam);
  iz.set([T, o.p.x, o.p.y, o.p.z, o.temas, o.hiz, o.L, kam.p.x, kam.p.y, kam.p.z, kam.h.x, kam.h.y, kam.h.z, g.p.x, g.p.y, g.temas, yazilar.cizgiS(T)], i * S);
}
fs.writeFileSync(path.join(ARA, 'iz.f32'), Buffer.from(iz.buffer)); D.iz = { hz: HZ, n, s: S };

// 3) Ölçekli çizgi: zaman pencereleri ve yüzeyin değiştiği yerler (tahta, çerçeve, sıva, denizlik, cephe, asfalt, su)
D.cizgi = yazilar.CIZGI; { const { YOL, TAHTA, SINIF } = dunya, yuz = []; let on = null; for (let i = 0; i < YOL.P.length; i++) { const p = YOL.P[i], m = YOL.N[i], s = YOL.S[i]; let a = 'tahta'; if (s > dunya.S_KIYI) a = 'su'; else if (p.x < SINIF.x0 - SINIF.duvar - 0.2) a = 'asfalt'; else if (p.x < SINIF.x0 && m.y > 0.6) a = 'denizlik'; else if (p.x < SINIF.x0) a = 'cephe'; else if (p.x < TAHTA.x0 - TAHTA.cerceve - 0.001) a = 'siva'; else if (p.x < TAHTA.x0 - 0.001) a = 'cerceve'; if (a !== on) { yuz.push([y3(s), a]); on = a; } } D.yuzey = yuz; }
{ const varis = s => { let [a, b] = [yazilar.CIZGI.arpa[0], yazilar.CIZGI.karsi[1]]; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; yazilar.cizgiS(m) < s ? a = m : b = m; } return y3((a + b) / 2); }; D.olcum = dunya.OLCUM.map(o => ({ s: o.s, T: varis(o.s) })); const k = D.sahne?.olcu?.KESIK || 40; D.kesik = []; for (let x = dunya.S_KIYI; x < dunya.S_KARSI - 1; x += k) D.kesik.push(varis(x)); }
D.kiyi = [dunya.KIYI.x, dunya.KIYI.y, dunya.KIYI.z];

// 4) Silgi: film içindeki silme izi
D.sil = K.SIL_IZI.map(a => [y3(a.T), y3(a.x), y3(a.y)]);

// 5) Düşen parça: kalem.js'in kendisinden okunur (dikey hızın aniden kırıldığı anlar)
{ const T0 = K.ISLER.find(i => i.ad === 'dusus')?.T0; D.dusus = { T0, vur: [] }; if (T0 !== undefined) { const dt = 0.0005, Y = []; for (let i = 0; i < 6000; i++) Y.push(K.kalem(T0 + i * dt, 0).p.y); const v = Y.slice(1).map((y, i) => (y - Y[i]) / dt); for (let i = 2; i < v.length - 2; i++) if (v[i + 1] - v[i - 1] > 0.10 && v[i - 1] < -0.10 && !(D.dusus.vur.length && T0 + i * dt - D.dusus.vur.at(-1)[0] < 0.01)) D.dusus.vur.push([y3(T0 + i * dt), y3(-v[i - 1])]); D.dusus.yuvar = [0, 0.5, 1, 1.5, 2, 3].map(t => K.kalem(T0 + t, 0).yuvar ?? 0); } }

// 6) Uzaydaki sözler ve çetele: galaksi/soz.js'in kendi vuruşları
D.uzay = {}; try {
  const m = await yukle('src/sahne/galaksi/soz.js', 'soz'), cev = (y, id) => ({ id, yer: 'uzay', T: y.T0, sure: y.sure ?? 0, boy: 0.06, H: 1, vurus: y.vurus.map(v => ({ t: Array.from(v.t, t => y3(t + y.T0)), p: Array.from(v.x, (x, i) => [y3(x), y3(v.y[i]), 0]), b: Array.from(v.p, y3) })) });
  if (m.OTESI) D.uzay.otesi = m.OTESI.map((y, i) => cev(y, 'otesi' + i)); if (m.BASLIK) D.uzay.baslik = [cev(m.BASLIK, 'baslik')]; if (m.ALT) D.uzay.alt = [cev(m.ALT, 'alt')]; if (m.DONUP) D.uzay.donup = [cev(m.DONUP, 'donup')];
  if (m.TAKIM) D.uzay.takim = m.TAKIM.slice(1).map((y, i) => cev(y, 'takim' + i)); if (m.CETELE) D.uzay.cetele = m.CETELE.map((c, i) => { const v = m.CIZIKLER?.vurus[i]; return { kume: c.kume, i: c.i, T0: y3(c.T0), T1: y3(c.T1), x: v ? y3(v.x[4]) : 0, y: v ? y3(v.y[4]) : 0 }; });
} catch (e) { D.uzay.hata = String(e.message || e).slice(0, 300); }

// 7) Sürüdeki çizimlerin doğum anları (suru/dev.js içinde yazılı; dışarı verilmediği için metinden okunur)
D.suru = {}; try { const k = fs.readFileSync(path.join(KOK, 'src/sahne/suru/dev.js'), 'utf8'), al = re => [...k.matchAll(re)].map(m => +m[1]); D.suru = { nesne: al(process.env.TEB_DIL === 'ar' ? /kur: UM\.\w+, Tb: ([\d.]+)/g : /kur: SE\.\w+, Tb: ([\d.]+)/g), nesneAd: [...k.matchAll(/kur: SE\.(\w+), Tb:/g)].map(m => m[1]), bilinmez: al(/dog: ([\d.]+)/g) }; } catch { }
// 7b) kendi: tebeşirin tebeşir çizişi (suru/cizim.js): birincinin vuruşları, ikincinin tek çizgisi ve sarmalı, canlanma anları
try {
  const m = await yukle('src/sahne/suru/cizim.js', 'cizim'), K = {}, mt = t => y3(m.mutlak(t)), v2 = v => ({ t: Array.from(v.t, mt), p: Array.from(v.x, (x, i) => [y3(x), y3(v.y[i]), 0]), b: Array.from(v.b || v.p || v.x, q => 0.9) });
  if (m.DIS2) K.dis2 = m.DIS2.map(v2); if (m.TARA2) K.tara2 = m.TARA2.map(a => [mt(a[3]), mt(a[4]), y3(a[6])]); if (m.DIS3) K.dis3 = m.DIS3.map(v2); if (m.T3) K.sarmal = [mt(m.T3.dis), mt(m.T3.son), m.SARIM || 24]; for (const k of ['CAN2', 'CAN3']) if (m[k]) K[k.toLowerCase()] = Object.fromEntries(Object.entries(m[k]).map(([a, b]) => [a, b.map(mt)])); D.kendi = K;
} catch (e) { D.kendi = { hata: String(e.message || e).slice(0, 200) }; }
// 7c) sürünün katlanma anları: 2, 4, 8 ... (suru/cogalma.js)
try { const m = await yukle('src/sahne/suru/cogalma.js', 'cogalma'); if (m.siraT) { const L = Math.ceil(Math.log2(m.SAYI || 12288)); D.suru.kat = Array.from({ length: L }, (_, g) => y3(m.siraT(g + 1))); D.suru.kalkis = m.KALKIS; } } catch (e) { D.suru.katHata = String(e.message || e).slice(0, 200); }
// 7d) sokak lambaları: direkler (24,5 m arayla) ve duvar fenerleri; geceye doğru sırayla yanışları
try { const m = await yukle('src/sahne/sokak/yol.js', 'yol'), k = fs.readFileSync(path.join(KOK, 'src/sahne/sokak/kurulum.js'), 'utf8'), a = k.match(/let s = ([\d.]+); s < (\d+); s \+= ([\d.]+), i\+\+\) \{ const o = yer\(s, -\(YG/), b = k.match(/for \(let s = ([\d.]+); s < (\d+); s \+= ([\d.]+)\) \{ const b = sira/), L = []; if (a) for (let s = +a[1]; s < +a[2]; s += +a[3]) { const p = m.yer(s, -3.0, 5.7); L.push([...p.map(y3), 1]); } if (b) for (let s = +b[1]; s < +b[2]; s += +b[3]) { const p = m.yer(s, 4.6, 3.4); L.push([...p.map(y3), 0.5]); } D.lamba = L;
  let y = ''; for (const f of ['sokak.js', '_sokak_dev.js']) { try { const q = fs.readFileSync(path.join(KOK, 'src/sahne', f), 'utf8'); if (/uDalga\.value/.test(q)) { y = q; break; } } catch { } } const d = y.match(/uDalga\.value = T < Z\('dere', ([\d.]+)\)[^:]*: (-?[\d.]+) - ([\d.]+) \* Math\.min\(1, \(T - Z\('dere', [\d.]+\)\) \/ ([\d.]+)\)/); if (d) D.lambaDalga = { t0: +d[1], x0: +d[2], yol: +d[3], sure: +d[4] };
} catch (e) { D.lambaHata = String(e.message || e).slice(0, 200); }
if (process.env.TEB_DIL === 'ar') { D.lamba = []; delete D.lambaDalga; }   // الطريق العماني له مصابيحه الخاصة
// 7e) duvar saati: filmde zil çalarken tam 16.00 (sinif.js); tık anlarının ta içindeki kesri
{ let z = 0.2; try { const m = fs.readFileSync(path.join(KOK, 'src/sahne/sinif.js'), 'utf8').match(/filmSaniyesi\(Z\('zil', ([\d.]+)\)\)/); if (m) z = +m[1]; } catch { } D.zil = z; D.saatFaz = y3(((plan.filmSaniyesi(Z('zil', z)) % 1) + 1) % 1); D.zilFilm = y3(plan.filmSaniyesi(Z('zil', z))); }

// 8) Diğer sahne modüllerinin dışarı verdiği zamanlar (varsa)
D.sahne = {}; for (const ad of ['suru', 'odayazi', 'sokak', 'sinif', 'olcu']) { try { const m = await yukle(`src/sahne/${ad}.js`, ad), o = {}; for (const [k, v] of Object.entries(m)) { if (typeof v === 'function') continue; try { const s = JSON.stringify(v, (_, q) => q && q.isVector3 ? [q.x, q.y, q.z] : ArrayBuffer.isView(q) ? Array.from(q).slice(0, 4000) : q); if (s && s.length < 200000 && !/gl_Position|precision highp|uniform /.test(s)) o[k] = JSON.parse(s); } catch { } } D.sahne[ad] = o; } catch (e) { D.sahne[ad] = { hata: String(e.message || e).slice(0, 200) }; } }
fs.writeFileSync(path.join(ARA, 'dok.json'), JSON.stringify(D));
// başka bir modül yarım kaydedilmişken üretildiyse sessizce geçme: hangi zamanlar okunamadı, söyle (yerine taban değerler kullanılır)
const uy = [D.uzay?.hata && 'uzay yazıları (galaksi/soz.js): ' + D.uzay.hata, D.kendi?.hata && 'kendi çizimi (suru/cizim.js): ' + D.kendi.hata, D.kendi && !D.kendi.hata && !D.kendi.can2 && 'kendi: CAN2 bulunamadı', D.suru?.katHata && 'sürü katlanması (suru/cogalma.js): ' + D.suru.katHata, !D.suru?.nesne?.length && 'sürü şekilleri (suru/dev.js)', D.lambaHata && 'sokak lambaları: ' + D.lambaHata, !D.lambaDalga && 'lambaların yanış anı (sokak.js uDalga)', !D.dusus?.vur?.length && 'düşen parçanın sekmeleri (kalem.js)'].filter(Boolean); for (const u of uy) console.error('[ses UYARI] okunamadı: ' + u);
console.log(`dok: ${D.yazilar.length} yazi, ${D.yazilar.reduce((s, y) => s + y.vurus.length, 0)} vurus; uzay ${Object.entries(D.uzay).map(([k, v]) => k + ':' + v.length).join(' ')}; dusus ${JSON.stringify(D.dusus.vur)}; suru ${JSON.stringify(D.suru)}; kendi ${Object.keys(D.kendi).join('/')} ${JSON.stringify(D.kendi.can2?.kop)}; lamba ${D.lamba?.length} ${JSON.stringify(D.lambaDalga)}; saat fazi ${D.saatFaz} zil ${D.zil}@${D.zilFilm}; sahne ${Object.entries(D.sahne).map(([a, o]) => a + ':' + Object.keys(o).join('/')).join(' ')}`);
