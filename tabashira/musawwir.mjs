#!/usr/bin/env node
// يبني tabashira-4k.html: صفحة واحدة تصوّر الفيلم 4K بكرت شاشة الجهاز.   node musawwir.mjs --dil ar --ses ses/film-ar.m4a
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; process.env.TEB_DIL ||= 'ar';
const { derle, arg, KOK } = await import('./kontrol/tarayici.mjs'), { MODULLER } = await import('./src/moduller.js'), adlar = Object.keys(MODULLER), ses = arg('ses', 'ses/film-ar.m4a');
const govde = `${adlar.map((a, i) => `import * as m${i} from '${MODULLER[a]}';`).join('\n')}\nimport SES from '../${ses}';\nglobalThis.MODULLER_ = { ${adlar.map((a, i) => `${a}: m${i}`).join(', ')} }; globalThis.SES_ = SES;`;
fs.writeFileSync(path.join(KOK, 'src/_moduller_4k.js'), govde); let js; try { js = await derle(`import './_moduller_4k.js';\nimport('./musawwir.js');`, { kucult: true, tur: 'esm' }); } finally { fs.unlinkSync(path.join(KOK, 'src/_moduller_4k.js')); }
const surum = crypto.createHash('sha1').update(js).digest('hex').slice(0, 10); js = `globalThis.SURUM_=${JSON.stringify(surum)};\n` + js.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const cikti = path.join(KOK, arg('cikti', 'tabashira-4k.html')); fs.writeFileSync(cikti, fs.readFileSync(path.join(KOK, 'src/musawwir.html'), 'utf8').replace('<!--KOD-->', () => `<script type="module">${js}</script>`)); console.log(path.relative(KOK, cikti), (fs.statSync(cikti).size / 1e6).toFixed(1), 'MB', surum);
