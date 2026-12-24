#!/usr/bin/env node
// تصوير الفيلم إطاراً إطاراً على جهاز بلا كرت شاشة، ويكمل من حيث توقف.
//   node kontrol/taswir.mjs --dil ar --klasor _film/ar [--en 1280] [--fps 24] [--bas 0 --son 249] [--kalite 0.5] [--msaa 0] [--alt 1] [--durak 2]
// --durak n : في لحظات التوقف (المشهد ساكن) يُصوَّر إطار من كل n ويُكرر. يمكن تشغيل أكثر من نسخة معاً: كل نسخة تحجز مقطعها.
import fs from 'node:fs'; import path from 'node:path'; import { derle, ac, arg, KOK } from './tarayici.mjs';
const { MODULLER } = await import('../src/moduller.js'), plan = await import('../src/cekirdek/plan.js');
const klasor = path.resolve(KOK, arg('klasor', '_film/ar')), en = +arg('en', 1280), boy = Math.round(en * 9 / 16), fps = +arg('fps', 24), bas = +arg('bas', 0), son = Math.min(+arg('son', 1e9), plan.FILM_SURE), alt = +arg('alt', 1), durak = +arg('durak', 2), parca = +arg('parca', 48), kalite = +arg('kalite', 0.5), msaa = +arg('msaa', 0);
fs.mkdirSync(klasor, { recursive: true }); const N = Math.floor(plan.FILM_SURE * fps), K0 = Math.round(bas * fps), K1 = Math.min(N, Math.round(son * fps)), ad = k => path.join(klasor, `k${String(k).padStart(5, '0')}.jpg`);
const adlar = Object.keys(MODULLER), giris = `import { uygulama } from './uygulama.js';\n${adlar.map((a, i) => `import * as m${i} from '${MODULLER[a]}';`).join('\n')}\nwindow.TEB = uygulama({ ${adlar.map((a, i) => `${a}: m${i}`).join(', ')} }, { deneme: true, en: ${en}, boy: ${boy}, msaa: ${msaa}, kalite: ${kalite} });
window.cek = async (k, alt, fps) => { const u = await window.TEB, z = u.plan.filmde(k / fps), a = u.plan.ADIMLAR[z.adim]; u.kare(z, { ornek: alt, hizT: z.bekleme > 0 ? 0 : 60 / fps, ustT: a.T1, tohum: k }); const c = await new Promise(r => u.tuval.toBlob(r, 'image/jpeg', 0.95)); const t = new Uint8Array(await c.arrayBuffer()); let s = ''; for (let i = 0; i < t.length; i += 32768) s += String.fromCharCode.apply(null, t.subarray(i, i + 32768)); return btoa(s); };`;
const { t, s, hatalar } = await ac(await derle(giris, { kucult: true }), { en, boy, sessiz: true }); const ok = await s.evaluate(() => window.TEB.then(() => true).catch(e => String(e.stack || e))); if (ok !== true) { console.error('KURULUM HATASI', ok); process.exit(3); }
const t0 = Date.now(); let n = 0; const canli = p => { try { process.kill(p, 0); return true; } catch { return false; } };
for (let a = Math.floor(K0 / parca) * parca; a < K1; a += parca) {
  const b = Math.min(a + parca, K1), kilit = path.join(klasor, `.p${a}`), bitti = path.join(klasor, `.b${a}`); if (fs.existsSync(bitti)) continue;
  try { fs.writeFileSync(kilit, String(process.pid), { flag: 'wx' }); } catch { if (canli(+fs.readFileSync(kilit, 'utf8') || -1)) continue; fs.writeFileSync(kilit, String(process.pid)); }
  for (let k = Math.max(a, K0); k < b; k++) { if (fs.existsSync(ad(k))) continue; const z = plan.filmde(k / fps), onc = k > 0 ? plan.filmde((k - 1) / fps) : null; if (durak > 1 && z.bekleme > 0 && onc?.bekleme > 0 && k % durak && fs.existsSync(ad(k - 1))) { fs.copyFileSync(ad(k - 1), ad(k)); continue; }
    fs.writeFileSync(ad(k) + '.g', Buffer.from(await s.evaluate(([k, x, f]) => window.cek(k, x, f), [k, alt, fps]), 'base64')); fs.renameSync(ad(k) + '.g', ad(k)); n++; }
  if (b === Math.min(a + parca, N)) fs.writeFileSync(bitti, ''); fs.unlinkSync(kilit); console.log(`${a}-${b} / ${N} | ${((Date.now() - t0) / Math.max(1, n) / 1000).toFixed(2)} s/kare | hata ${hatalar.length}${hatalar.length ? ' ' + hatalar[0].slice(0, 160) : ''}`);
}
await t.close();
