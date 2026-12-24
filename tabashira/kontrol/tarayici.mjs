// Görünmez tarayıcı + derleme. Bütün önizleme ve film araçları bunu kullanır.
import { chromium } from 'playwright-core';
import * as esbuild from 'esbuild';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
export const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const KILIT = path.join(KOK, '_on', '.kilit');
const canli = p => { try { process.kill(p, 0); return true; } catch { return false; } };
/** Aynı anda tek önizleme: kilidi al, bitince bırak. */
export async function kilitle(ad = 'onizleme') {
  fs.mkdirSync(path.dirname(KILIT), { recursive: true }); let soyle = 0;
  for (;;) {
    try { const f = fs.openSync(KILIT, 'wx'); fs.writeSync(f, JSON.stringify({ pid: process.pid, ad })); fs.closeSync(f); break; }
    catch { let k = null; try { k = JSON.parse(fs.readFileSync(KILIT, 'utf8')); } catch { }
      const yas = (() => { try { return Date.now() - fs.statSync(KILIT).mtimeMs; } catch { return 0; } })();
      if ((k && !canli(k.pid)) || (!k && yas > 3000)) { try { fs.unlinkSync(KILIT); } catch { } continue; }
      if (!soyle++) console.error(`[sirada] simdi calisan: ${k?.ad || '?'}`); await new Promise(c => setTimeout(c, 400)); }
  }
  const birak = () => { try { if (JSON.parse(fs.readFileSync(KILIT, 'utf8')).pid === process.pid) fs.unlinkSync(KILIT); } catch { } };
  process.on('exit', birak); for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => { birak(); process.exit(1); }); return birak;
}
const yukleyici = { '.bin': 'binary', '.webp': 'binary', '.jpg': 'binary', '.png': 'binary', '.m4a': 'binary', '.mp3': 'binary', '.glsl': 'text', '.json': 'json' };
/** Girişi (kod metni) derler. */
export async function derle(giris, { kucult = false, tur = 'iife' } = {}) {
  const s = await esbuild.build({ stdin: { contents: giris, resolveDir: path.join(KOK, 'src'), sourcefile: 'giris.js' }, bundle: true, write: false, format: tur, target: 'es2022', loader: yukleyici, minify: kucult, legalComments: 'none', logLevel: 'silent', define: { 'process.env.NODE_ENV': '"production"', 'process.env.TEB_DIL': JSON.stringify(process.env.TEB_DIL || 'tr') } })
    .catch(e => { console.error('DERLEME HATASI\n' + (e.errors || []).map(x => `${x.location?.file}:${x.location?.line} ${x.text}`).join('\n')); process.exit(2); });
  return s.outputFiles[0].text;
}
export async function ac(js, { en = 1920, boy = 1080, sessiz = false, baslik = 'tebesir' } = {}) {
  const t = await chromium.launch({ executablePath: process.env.TEB_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
    args: ['--headless=new', ...(process.env.TEB_CHROME ? ['--no-sandbox', `--use-angle=${process.env.TEB_ANGLE || 'gl'}`] : ['--use-angle=metal']), '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--disable-gpu-vsync', '--disable-frame-rate-limit', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--js-flags=--max-old-space-size=8192', '--autoplay-policy=no-user-gesture-required'] });
  const s = await t.newPage({ viewport: { width: en, height: boy }, deviceScaleFactor: 1 }); s.setDefaultTimeout(0);
  const hatalar = [], gorulen = new Map();
  s.on('console', m => { const x = m.text(); if (m.type() === 'error' || m.type() === 'warning') { if (/GPU stall due to ReadPixels|willReadFrequently/.test(x)) return; hatalar.push(x); const kn = x.slice(0, 160), kac = (gorulen.get(kn) || 0) + 1; gorulen.set(kn, kac); if (kac > 2) { if (kac === 3) console.error('[...] ayni uyari yineleniyor, gerisi yazilmadi'); return; } if (!sessiz) console.error(`[${m.type()}] ${x.slice(0, 3000)}`); } else if (!sessiz) console.error('[sayfa] ' + x.slice(0, 600)); });
  s.on('pageerror', e => { hatalar.push(String(e)); console.error('[HATA] ' + (e.stack || e)); });
  await s.route('http://localhost/**', y => { const u = new URL(y.request().url()).pathname; if (u === '/') return y.fulfill({ contentType: 'text/html', body: `<!doctype html><meta charset="utf-8"><title>${baslik}</title><style>html,body{margin:0;background:#000;overflow:hidden}canvas{display:block}</style><body><script src="/k.js"></script>` }); if (u === '/k.js') return y.fulfill({ contentType: 'text/javascript', body: js }); return y.fulfill({ status: 404, body: '' }); });
  await s.goto('http://localhost/'); return { t, s, hatalar };
}
export const arg = (ad, v) => { const i = process.argv.indexOf('--' + ad); return i < 0 ? v : (process.argv[i + 1] === undefined || process.argv[i + 1].startsWith('--') ? true : process.argv[i + 1]); };
if (arg('dil')) process.env.TEB_DIL = arg('dil');   // --dil en : bütün araçlarda İngilizce sürüm
