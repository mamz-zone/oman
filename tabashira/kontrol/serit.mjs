#!/usr/bin/env node
// Filmin dizim sayfası: düzenli aralıkla kareler, altında film saniyesi ve adım adı.
//   node kontrol/serit.mjs [--bas 0] [--son 189] [--adim 3] [--en 384] [--sutun 6] [--alt 4] --cikti _on/serit/a
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { kilitle, derle, ac, arg, KOK } from './tarayici.mjs';
const { MODULLER } = await import('../src/moduller.js'), plan = await import('../src/cekirdek/plan.js'); const bas = +arg('bas', 0), son = Math.min(+arg('son', plan.FILM_SURE), plan.FILM_SURE), adim = +arg('adim', 3), en = +arg('en', 384), boy = Math.round(en * 9 / 16), alt = +arg('alt', 4), st = +arg('sutun', 6), cikti = path.resolve(KOK, arg('cikti', '_on/serit/a')); fs.mkdirSync(path.dirname(cikti), { recursive: true });
const liste = arg('liste', null) ? String(arg('liste')).split(',').map(Number) : null, F = liste || []; if (!liste) for (let f = bas; f <= son + 1e-6; f += adim) F.push(+f.toFixed(3));
const adlar = Object.keys(MODULLER), giris = `import { uygulama } from './uygulama.js';\n${adlar.map((a, i) => `import * as m${i} from '${MODULLER[a]}';`).join('\n')}\nwindow.TEB = uygulama({ ${adlar.map((a, i) => `${a}: m${i}`).join(', ')} }, { en: ${en}, boy: ${boy}, msaa: 4 });`;
await kilitle('serit'); const { t, s } = await ac(await derle(giris), { en, boy }); const ok = await s.evaluate(() => window.TEB.then(() => true).catch(e => String(e.stack || e))); if (ok !== true) { console.error(ok); process.exit(3); }
const g = fs.mkdtempSync('/tmp/teb-serit-'), ad = []; for (let i = 0; i < F.length; i++) { const r = await s.evaluate(([x, alt]) => window.TEB.then(u => u.kareVer(x, { film: true, alt })), [F[i], alt]); const f = path.join(g, String(i).padStart(4, '0') + '.jpg'); fs.writeFileSync(f, Buffer.from(r.veri.split(',')[1], 'base64')); ad.push(`${F[i].toFixed(1)} sn  ${r.adim}  T=${r.T.toFixed(1)}`); } await t.close();
fs.writeFileSync(path.join(g, 'ad.json'), JSON.stringify(ad)); const satir = +arg('satir', 6);
execFileSync('python3', ['-c', `
import json,glob,sys
from PIL import Image,ImageDraw,ImageFont
g,cik,st,sat=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); ad=json.load(open(g+'/ad.json')); f=sorted(glob.glob(g+'/*.jpg')); w,h=Image.open(f[0]).size; y=18; fo=ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc',13); n=st*sat
for p in range(0,len(f),n):
    q=f[p:p+n]; r=(len(q)+st-1)//st; o=Image.new('RGB',(st*w,r*(h+y)),(18,18,18)); d=ImageDraw.Draw(o)
    for i,x in enumerate(q): o.paste(Image.open(x),((i%st)*w,(i//st)*(h+y))); d.text(((i%st)*w+4,(i//st)*(h+y)+h+2),ad[p+i],fill=(230,230,220),font=fo)
    o.save(f'{cik}_{p//n}.jpg',quality=88); print(f'{cik}_{p//n}.jpg',o.size)
`, g, cikti, String(st), String(satir)], { stdio: 'inherit' }); fs.rmSync(g, { recursive: true });
