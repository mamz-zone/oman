#!/usr/bin/env node
// Önizleme karesi alır (görünmez tarayıcı, tek tek, kilitli).
//   node kontrol/cek.mjs --sahne tahta,tebesir --T 1.5,3 [--film] [--en 960] [--alt 1] [--ta 5] [--kam px,py,pz,hx,hy,hz,fov] [--odak 0.3 --acik 0.01] [--serit] --cikti _on/ad
//   --sahne hepsi : bütün modüller.  --film : --T değerleri film saniyesidir.  --hiz : karenin GPU süresini ölçer.
import fs from 'node:fs'; import path from 'node:path'; import { kilitle, derle, ac, arg, KOK } from './tarayici.mjs';
const sahne = arg('sahne', 'hepsi'), T = String(arg('T', '0')).split(',').map(Number), en = +arg('en', 960), boy = Math.round(en * 9 / 16), alt = +arg('alt', 1);
const cikti = path.resolve(KOK, arg('cikti', '_on/kare')); fs.mkdirSync(path.dirname(cikti), { recursive: true });
const { MODULLER } = await import('../src/moduller.js'); const adlar = sahne === 'hepsi' ? Object.keys(MODULLER) : sahne.split(',');
for (const a of adlar) if (!MODULLER[a]) { console.error('boyle modul yok:', a, '| var olanlar:', Object.keys(MODULLER).join(' ')); process.exit(2); }
const giris = `import { uygulama } from './uygulama.js';\n${adlar.map((a, i) => `import * as m${i} from '${MODULLER[a]}';`).join('\n')}\nwindow.TEB = uygulama({ ${adlar.map((a, i) => `${JSON.stringify(a)}: m${i}`).join(', ')} }, { deneme: true, en: ${en}, boy: ${boy}, msaa: ${+arg('kalite', 1) < 0.75 ? 0 : 4}, kalite: ${+arg('kalite', 1)} });`;
await kilitle('cek ' + sahne); const js = await derle(giris); const { t, s, hatalar } = await ac(js, { en, boy });
const t0 = Date.now(); const ok = await s.evaluate(() => window.TEB.then(() => true).catch(e => String(e.stack || e))); if (ok !== true) { console.error('KURULUM HATASI', ok); await t.close(); process.exit(3); }
console.log(`kurulum ${Date.now() - t0} ms, paket ${(js.length / 1e6).toFixed(1)} MB`);
const sec = { alt, film: !!arg('film', false), ta: arg('ta', null) === null ? null : +arg('ta'), kam: arg('kam', null) ? String(arg('kam')).split(',').map(Number) : null, odak: arg('odak', null) ? +arg('odak') : null, acik: arg('acik', null) === null ? null : +arg('acik'), poz: arg('poz', null) === null ? null : +arg('poz'), hiz: !!arg('hiz', false), tur: arg('png', false) ? 'image/png' : 'image/jpeg' };
const uz = sec.tur === 'image/png' ? '.png' : '.jpg', yollar = [];
for (const x of T) { const r = await s.evaluate(([x, sec]) => window.TEB.then(u => u.kareVer(x, sec)), [x, sec]); const f = `${cikti}_${String(x).replace('.', '_')}${uz}`; fs.writeFileSync(f, Buffer.from(r.veri.split(',')[1], 'base64')); yollar.push(f); console.log(path.relative(KOK, f), `T=${r.T.toFixed(3)} adim=${r.adim}${r.ms ? ` gpu~${r.ms.toFixed(1)} ms` : ''}`); }
if (arg('serit', false) && yollar.length > 1) { const { execFileSync } = await import('node:child_process'); const st = +arg('sutun', Math.min(3, yollar.length)), sat = Math.ceil(yollar.length / st); execFileSync('ffmpeg', ['-v', 'error', '-y', ...yollar.flatMap(f => ['-i', f]), '-filter_complex', `${yollar.map((_, i) => `[${i}:v]`).join('')}xstack=inputs=${yollar.length}:fill=black:layout=${yollar.map((_, i) => `${Array.from({ length: i % st }, (_, k) => 'w' + k).join('+') || 0}_${Array.from({ length: Math.floor(i / st) }, (_, k) => 'h' + k * st).join('+') || 0}`).join('|')}`, '-q:v', '3', `${cikti}_serit.jpg`]); console.log(path.relative(KOK, `${cikti}_serit.jpg`)); }
if (arg('js', null)) console.log(JSON.stringify(await s.evaluate(async k => { const u = await window.TEB; return await (new Function('u', 'return (async()=>{' + k + '})()'))(u); }, arg('js'))));
await t.close(); if (hatalar.length) { console.log(`UYARI: ${hatalar.length} hata/uyari var`); process.exitCode = 1; }
