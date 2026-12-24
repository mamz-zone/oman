#!/usr/bin/env node
// GPU kutusunda kayıt için tek dosyalık sayfa paketi: window.TEB ve window.parcaCek(k0, k1, altÖrnek, kare/sn, mbit) -> base64 H.264
//   node kontrol/kutu/paket.mjs [--dil en] --cikti /tmp/kayit/k.js      (kutuda kos.py bunu açar)
import fs from 'node:fs'; import path from 'node:path'; import { derle, arg } from '../tarayici.mjs'; const { MODULLER } = await import('../../src/moduller.js'); const adlar = Object.keys(MODULLER);
const giris = `import { uygulama } from './uygulama.js';\n${adlar.map((a, i) => `import * as m${i} from '${MODULLER[a]}';`).join('\n')}
window.TEB = uygulama({ ${adlar.map((a, i) => `${a}: m${i}`).join(', ')} }, { en: 1920, boy: 1080, msaa: 4 });
window.parcaCek = async (k0, k1, alt, fps, mbit) => { const u = await window.TEB, P = u.plan, c = []; let hata = null;
  const e = new VideoEncoder({ output: x => { const b = new Uint8Array(x.byteLength); x.copyTo(b); c.push(b); }, error: h => hata = h });
  e.configure({ codec: 'avc1.640033', width: 1920, height: 1080, bitrate: mbit * 1e6, framerate: fps, avc: { format: 'annexb' }, latencyMode: 'quality' });
  for (let k = k0; k < k1; k++) { const z = P.filmde(k / fps), a = P.ADIMLAR[z.adim], dur = z.bekleme > 0; u.kare(z, { ornek: alt, hizT: dur ? 0 : 60 / fps, ustT: a.T1, tohum: k });
    const f = new VideoFrame(u.tuval, { timestamp: Math.round(k * 1e6 / fps), duration: Math.round(1e6 / fps) }); e.encode(f, { keyFrame: (k - k0) % (fps * 2) === 0 }); f.close(); while (e.encodeQueueSize > 4) await new Promise(r => setTimeout(r, 1)); if (hata) throw hata; if (k % 4 === 0) await new Promise(r => setTimeout(r, 0)); }
  await e.flush(); e.close(); let n = 0; for (const x of c) n += x.length; const t = new Uint8Array(n); n = 0; for (const x of c) { t.set(x, n); n += x.length; } let s = ''; for (let i = 0; i < t.length; i += 32768) s += String.fromCharCode.apply(null, t.subarray(i, i + 32768)); return btoa(s); };`;
const f = path.resolve(arg('cikti', '/tmp/kayit/k.js')); fs.mkdirSync(path.dirname(f), { recursive: true }); const js = await derle(giris, { kucult: true }); fs.writeFileSync(f, js); console.log(f, (js.length / 1e6).toFixed(1), 'MB', process.env.TEB_DIL || 'tr'); process.exit(0);
