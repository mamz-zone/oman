#!/usr/bin/env node
// Filmi kaydeder: 1920x1080, 60 kare/sn. Parça parça ve kaldığı yerden sürer.
//   node kontrol/film.mjs [--bas 0 --son 189] [--alt 16] [--en 1920] [--parca 6] [--klasor _film/a] [--mbit 60]
// Sonra: node kontrol/film.mjs --birlestir --klasor _film/a --cikti final/film.mp4
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { derle, ac, arg, KOK } from './tarayici.mjs';
const { MODULLER } = await import('../src/moduller.js'), plan = await import('../src/cekirdek/plan.js');
const klasor = path.resolve(KOK, arg('klasor', '_film/a')), en = +arg('en', 1920), boy = en * 9 / 16, alt = +arg('alt', 16), parca = +arg('parca', 6), fps = +arg('fps', 60), bas = +arg('bas', 0), son = Math.min(+arg('son', plan.FILM_SURE), plan.FILM_SURE), mbit = +arg('mbit', 60);
fs.mkdirSync(klasor, { recursive: true });
if (arg('birlestir', false)) {
  const f = fs.readdirSync(klasor).filter(x => /^p\d+\.h264$/.test(x)).sort(), tum = path.join(klasor, 'tum.h264'); fs.writeFileSync(tum, ''); for (const x of f) fs.appendFileSync(tum, fs.readFileSync(path.join(klasor, x)));
  const cikti = path.resolve(KOK, arg('cikti', 'final/film.mp4')), ses = path.resolve(KOK, arg('ses', 'ses/film.wav')); fs.mkdirSync(path.dirname(cikti), { recursive: true });
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-r', String(fps), '-f', 'h264', '-i', tum, ...(fs.existsSync(ses) ? ['-i', ses] : []), '-map', '0:v', ...(fs.existsSync(ses) ? ['-map', '1:a', '-c:a', 'aac', '-b:a', '256k'] : []),
    ...(arg('kopya', false) ? ['-c:v', 'copy'] : ['-c:v', 'libx264', '-preset', 'slow', '-crf', String(arg('crf', 17)), '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-tune', 'grain', '-maxrate', '40M', '-bufsize', '80M']), '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-movflags', '+faststart', '-shortest', cikti], { stdio: 'inherit' });
  console.log(cikti, (fs.statSync(cikti).size / 1e6).toFixed(1), 'MB'); process.exit(0);
}
const adlar = Object.keys(MODULLER), giris = `import { uygulama } from './uygulama.js';\n${adlar.map((a, i) => `import * as m${i} from '${MODULLER[a]}';`).join('\n')}
window.TEB = uygulama({ ${adlar.map((a, i) => `${a}: m${i}`).join(', ')} }, { en: ${en}, boy: ${boy}, msaa: 4 });
window.parcaCek = async (k0, k1, alt, fps, mbit) => { const u = await window.TEB, P = u.plan, c = []; let hata = null;
  const e = new VideoEncoder({ output: x => { const b = new Uint8Array(x.byteLength); x.copyTo(b); c.push(b); }, error: h => hata = h });
  e.configure({ codec: 'avc1.640034', width: ${en}, height: ${boy}, bitrate: mbit * 1e6, framerate: fps, hardwareAcceleration: 'prefer-hardware', avc: { format: 'annexb' }, latencyMode: 'quality' });
  for (let k = k0; k < k1; k++) { const z = P.filmde(k / fps), a = P.ADIMLAR[z.adim], dur = z.bekleme > 0; u.kare(z, { ornek: alt, hizT: dur ? 0 : 60 / fps, ustT: a.T1, tohum: k });
    const f = new VideoFrame(u.tuval, { timestamp: Math.round(k * 1e6 / fps), duration: Math.round(1e6 / fps) }); e.encode(f, { keyFrame: (k - k0) % (fps * 2) === 0 }); f.close(); while (e.encodeQueueSize > 4) await new Promise(r => setTimeout(r, 1)); if (hata) throw hata; if (k % 4 === 0) await new Promise(r => setTimeout(r, 0)); }
  await e.flush(); e.close(); let n = 0; for (const x of c) n += x.length; const t = new Uint8Array(n); n = 0; for (const x of c) { t.set(x, n); n += x.length; } let s = ''; for (let i = 0; i < t.length; i += 32768) s += String.fromCharCode.apply(null, t.subarray(i, i + 32768)); return btoa(s); };`;
const js = await derle(giris, { kucult: true }); const { t, s } = await ac(js, { en, boy, sessiz: false }); const ok = await s.evaluate(() => window.TEB.then(() => true).catch(e => String(e.stack || e))); if (ok !== true) { console.error(ok); process.exit(3); }
const K0 = Math.round(bas * fps), K1 = Math.round(son * fps), boyut = Math.round(parca * fps); const t0 = Date.now(); let yapilan = 0;
for (let k = Math.floor(K0 / boyut) * boyut; k < K1; k += boyut) { const f = path.join(klasor, `p${String(k).padStart(6, '0')}.h264`); if (fs.existsSync(f) && !arg('yeniden', false)) continue; const b = Math.min(k + boyut, Math.round(plan.FILM_SURE * fps)); const v = await s.evaluate(([a, b, alt, fps, m]) => window.parcaCek(a, b, alt, fps, m), [k, b, alt, fps, mbit]); fs.writeFileSync(f + '.gecici', Buffer.from(v, 'base64')); fs.renameSync(f + '.gecici', f); yapilan += b - k; const sn = (Date.now() - t0) / 1000; console.log(`${path.basename(f)} ${(k / fps).toFixed(1)}-${(b / fps).toFixed(1)} sn | ${(sn / yapilan * 1000).toFixed(0)} ms/kare | kalan ~${((K1 - b) * sn / yapilan / 60).toFixed(1)} dk`); }
await t.close();
