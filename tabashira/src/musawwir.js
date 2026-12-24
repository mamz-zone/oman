// مصوّر الفيلم داخل المتصفح: يرسم كل إطار بكرت شاشة الجهاز، يرمّزه بمرمّز الكرت، ويحفظ MP4 على القرص.
// يُحفظ كل مقطع (4 ثوانٍ) في ذاكرة المتصفح فور انتهائه، فلو توقف العمل يكمل من حيث وقف.
import { uygulama } from './uygulama.js';
import { Output, Mp4OutputFormat, StreamTarget, EncodedVideoPacketSource, EncodedAudioPacketSource, EncodedPacket, EncodedPacketSink, Input, BlobSource, ALL_FORMATS } from 'mediabunny';
const $ = id => document.getElementById(id), P = new URLSearchParams(location.hash.slice(1)), say = (k, v) => P.has(k) ? +P.get(k) : v;
const EN = say('en', 3840), BOY = Math.round(EN * 9 / 16), FPS = say('fps', 60), MBIT = say('mbit', EN >= 3840 ? 60 : 24), PARCA = say('parca', FPS * 4);
const rakam = x => Math.round(x).toLocaleString('ar-EG'), hal = x => { $('hal').textContent = x; };
const mudda = s => s < 90 ? 'أقل من دقيقتين' : s < 5400 ? rakam(s / 60) + ' دقيقة' : (s / 3600).toLocaleString('ar-EG', { maximumFractionDigits: 1 }) + ' ساعة';

// ---- ذاكرة المقاطع
const db = await new Promise((t, k) => { const r = indexedDB.open('tabashira-taswir', 1); r.onupgradeneeded = () => r.result.createObjectStore('m'); r.onsuccess = () => t(r.result); r.onerror = () => k(r.error); });
const dbIs = (tur, f) => new Promise((t, k) => { const i = db.transaction('m', tur), r = f(i.objectStore('m')); i.oncomplete = () => t(r?.result); i.onabort = i.onerror = () => k(i.error || new Error('تعذر الحفظ المؤقت')); });
const oku = a => dbIs('readonly', s => s.get(a)), yazD = (a, v) => dbIs('readwrite', s => s.put(v, a)), anahtarlar = () => dbIs('readonly', s => s.getAllKeys()), silHepsi = () => dbIs('readwrite', s => s.clear());

// ---- كرت الشاشة
const kart = (() => { const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' }); if (!gl) return ''; const e = gl.getExtension('WEBGL_debug_renderer_info'), a = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); gl.getExtension('WEBGL_lose_context')?.loseContext(); return a; })();
const barmaji = !kart || /swiftshader|llvmpipe|basic render|software/i.test(kart), dakhili = /intel|radeon\(tm\) graphics|vega \d+ graphics|uhd|iris/i.test(kart) && !/arc/i.test(kart);
$('kart').textContent = kart.replace(/^ANGLE \(([^,]*), ?/, '').replace(/ (Direct3D|OpenGL|Vulkan|\(0x).*$/, '') || 'غير معروف';
if (barmaji && !P.has('ijbar')) { $('tanbih').hidden = false; $('tanbih').innerHTML = 'كروم لا يستخدم كرت الشاشة الآن. افتح <b>إعدادات كروم ← النظام</b>، شغّل <b>«استخدام تسريع الرسومات عند توفّره»</b>، أعد تشغيل كروم، ثم افتح هذا الملف من جديد.'; $('ibda').disabled = $('jarrib').disabled = true; }
else if (dakhili) { $('tanbih').hidden = false; $('tanbih').innerHTML = 'هذا الكرت المدمج، وهو بطيء. إن كان في جهازك كرت قوي: <b>إعدادات ويندوز ← النظام ← الشاشة ← الرسومات</b>، أضف كروم واختر <b>«أداء عالٍ»</b>، ثم أعد تشغيل كروم.'; }
if (typeof VideoEncoder === 'undefined' || (typeof showSaveFilePicker === 'undefined' && !P.has('ijbar'))) { $('tanbih').hidden = false; $('tanbih').textContent = 'افتح هذا الملف في كروم أو إيدج على الكمبيوتر.'; $('ibda').disabled = $('jarrib').disabled = true; }

async function mushaffir() {   // أول ترميز يدعمه الجهاز؛ مرمّز الكرت أولاً
  for (const [codec, tur] of [['avc1.640034', 'avc'], ['avc1.640033', 'avc'], ['hvc1.1.6.L153.B0', 'hevc'], ['av01.0.13M.08', 'av1'], ['vp09.00.52.08', 'vp9']]) for (const hw of ['prefer-hardware', 'no-preference']) { const c = { codec, width: EN, height: BOY, bitrate: MBIT * 1e6, framerate: FPS, hardwareAcceleration: hw, latencyMode: 'quality', bitrateMode: 'variable', ...(tur === 'avc' ? { avc: { format: 'avc' } } : tur === 'hevc' ? { hevc: { format: 'hevc' } } : {}) }; try { if ((await VideoEncoder.isConfigSupported(c)).supported) return { c, tur, hw }; } catch { } }
  throw new Error('المتصفح لا يدعم ترميز فيديو بهذه الدقة. حدّث كروم ثم أعد المحاولة.');
}
const nefes = (() => { const k = new MessageChannel(); let q = []; k.port1.onmessage = () => { const a = q; q = []; a.forEach(f => f()); }; return () => new Promise(t => { q.push(t); k.port2.postMessage(0); }); })();   // لا يتباطأ إن غُطيت النافذة

let u = null, dur = false;
async function sahne() { if (u) return u; hal('جارٍ بناء المشاهد. قد تأخذ دقيقة أو دقيقتين...'); await new Promise(t => setTimeout(t, 60)); const tuval = $('tuval'); tuval.addEventListener('webglcontextlost', e => { e.preventDefault(); dur = true; hata(new Error('توقف كرت الشاشة. أغلق البرامج الثقيلة، حدّث الصفحة، واضغط «ابدأ»: يكمل من حيث وقف.')); });
  u = await uygulama(globalThis.MODULLER_, { tuval, en: EN, boy: BOY, msaa: say('msaa', 4), kalite: say('kalite', 1) }); return u; }
const bekleGpu = () => { const gl = u.b.r.getContext(); u.b.r.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); };
const ciz = (k, ornek) => { const z = u.plan.filmde(k / FPS), a = u.plan.ADIMLAR[z.adim]; u.kare(z, { ornek, hizT: z.bekleme > 0 ? 0 : 60 / FPS, ustT: a.T1, tohum: k }); };
/** يقيس سرعة الكرت على مشاهد خفيفة وثقيلة ويختار عدد العينات لكل إطار */
async function qis(N) { const sn = [6, 37, 60, 86, 97, 108, 142, 165, 180, 232]; let top = 0; for (const s of sn) { hal('أقيس سرعة كرت الشاشة...'); ciz(Math.round(s * FPS), 1); bekleGpu(); const t0 = performance.now(); ciz(Math.round(s * FPS) + 1, 1); bekleGpu(); top += performance.now() - t0; await nefes(); }
  const ms = top / sn.length; for (const n of [8, 4]) if (ms * n * N / 1000 < say('saat', 3) * 3600 && ms * n < 1500) return { ornek: n, ms: ms * n }; return { ornek: 1, ms }; }

function hata(e) { console.error(e); hal('توقف العمل: ' + (e?.message || e)); $('ibda').disabled = $('jarrib').disabled = false; $('ibda').textContent = 'كمّل'; }

async function sawwir(bas, son, ad) {
  $('ibda').disabled = $('jarrib').disabled = true; dur = false; $('tanbih').hidden = true; let dosya = null;
  if (typeof showSaveFilePicker !== 'undefined' && !P.has('ijbar')) dosya = await showSaveFilePicker({ suggestedName: ad, types: [{ description: 'فيديو', accept: { 'video/mp4': ['.mp4'] } }] });
  let uyan = null; const uyandir = async () => { try { uyan = await navigator.wakeLock?.request('screen'); } catch { } }; await uyandir(); document.addEventListener('visibilitychange', () => { if (!document.hidden) uyandir(); }); navigator.storage?.persist?.();
  const M = await mushaffir(); await sahne(); const K0 = Math.round(bas * FPS), K1 = Math.min(Math.floor(u.plan.FILM_SURE * FPS), Math.round(son * FPS)), N = K1 - K0;
  const imza = [globalThis.SURUM_, EN, FPS, MBIT, PARCA, K0, K1, M.c.codec].join('|'); if ((await oku('imza')) !== imza) { await silHepsi(); await yazD('imza', imza); }
  let O = P.has('ornek') ? { ornek: say('ornek'), ms: 0 } : await oku('ornek'); if (!O) { O = await qis(N); } await yazD('ornek', O); const var_ = new Set(await anahtarlar()), ta0 = performance.now(); let yapilan = 0, kalan = 0; for (let k = K0; k < K1; k += PARCA) if (!var_.has('p' + k)) kalan += Math.min(PARCA, K1 - k);
  $('ornek').textContent = O.ornek === 1 ? 'سريعة' : O.ornek === 4 ? 'عالية' : 'الأعلى'; const toplam = kalan;
  for (let k0 = K0; k0 < K1; k0 += PARCA) { if (var_.has('p' + k0)) continue; const k1 = Math.min(k0 + PARCA, K1), veri = [], bilgi = []; let kafa = null, yanlis = null;
    const e = new VideoEncoder({ output: (c, m) => { const b = new Uint8Array(c.byteLength); c.copyTo(b); veri.push(b); bilgi.push([c.type, c.timestamp, b.length]); if (m?.decoderConfig) { const d = m.decoderConfig; kafa = { ...d, description: d.description ? new Uint8Array(ArrayBuffer.isView(d.description) ? d.description.buffer.slice(d.description.byteOffset, d.description.byteOffset + d.description.byteLength) : d.description.slice(0)) : undefined }; } }, error: h => { yanlis = h; } }); e.configure(M.c);
    for (let k = k0; k < k1; k++) { if (dur) return; ciz(k, O.ornek); const f = new VideoFrame(u.tuval, { timestamp: Math.round((k - K0) * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); e.encode(f, { keyFrame: k === k0 || (k - k0) % (FPS * 2) === 0 }); f.close(); while (e.encodeQueueSize > 3 && !yanlis) await nefes(); if (yanlis) throw yanlis; await nefes(); yapilan++;
      if (yapilan % 5 === 0 || k === k1 - 1) { const g = (performance.now() - ta0) / 1000, y = (N - toplam + yapilan) / N; $('dolu').style.width = (y * 100).toFixed(2) + '%'; $('yuzde').textContent = (y * 100).toLocaleString('ar-EG', { maximumFractionDigits: 1 }) + '٪'; hal(`إطار ${rakam(N - toplam + yapilan)} من ${rakam(N)}. الباقي تقريباً ${mudda(g / yapilan * (toplam - yapilan))}`); } }
    await e.flush(); e.close(); if (yanlis) throw yanlis; await yazD('p' + k0, { bilgi, kafa, blob: new Blob(veri) }); }
  hal('أجمع الفيديو مع الصوت...'); await birlestir(dosya, ad, M.tur, K0, K1, bas); await silHepsi(); uyan?.release?.(); $('dolu').style.width = '100%'; $('yuzde').textContent = '١٠٠٪'; hal('تم. الفيديو محفوظ في المكان الذي اخترته.'); $('ibda').disabled = $('jarrib').disabled = false; globalThis.BITTI = true;
}
async function birlestir(dosya, ad, tur, K0, K1, bas) {
  const parcalar = [], w = dosya ? await dosya.createWritable() : new WritableStream({ write(c) { parcalar.push(c); } });
  const cikti = new Output({ format: new Mp4OutputFormat({ fastStart: false }), target: new StreamTarget(w, { chunked: true }) }), v = new EncodedVideoPacketSource(tur), s = new EncodedAudioPacketSource('aac'); cikti.addVideoTrack(v, { frameRate: FPS }); cikti.addAudioTrack(s); await cikti.start();
  const giris = new Input({ source: new BlobSource(new Blob([globalThis.SES_])), formats: ALL_FORMATS }), iz = await giris.getPrimaryAudioTrack(), sc = await iz.getDecoderConfig(), sink = new EncodedPacketSink(iz), son = (K1 - K0) / FPS; let p = await sink.getPacket(bas) || await sink.getFirstPacket(), ilk = p.timestamp, ilkS = true, ilkV = true;
  const sesYaz = async t => { while (p && p.timestamp - ilk < Math.min(t, son)) { await s.add(p.clone({ timestamp: p.timestamp - ilk }), ilkS ? { decoderConfig: sc } : undefined); ilkS = false; p = await sink.getNextPacket(p); } };
  for (let k = K0; k < K1; k += PARCA) { const d = await oku('p' + k), b = new Uint8Array(await d.blob.arrayBuffer()); let o = 0; for (const [t, ts, n] of d.bilgi) { await v.add(new EncodedPacket(b.subarray(o, o + n), t, ts / 1e6, 1 / FPS), ilkV ? { decoderConfig: d.kafa } : undefined); ilkV = false; o += n; } await sesYaz((Math.min(k + PARCA, K1) - K0) / FPS); hal(`أجمع الفيديو مع الصوت... ${rakam((k - K0) / (K1 - K0) * 100)}٪`); }
  v.close(); s.close(); await cikti.finalize(); if (!dosya) { const top = parcalar.reduce((a, c) => Math.max(a, c.position + c.data.length), 0), h = new Uint8Array(top); for (const c of parcalar) h.set(c.data, c.position); globalThis.CIKTI = h; }
}
const calis = (...a) => sawwir(...a).catch(e => { if (e?.name === 'AbortError') { $('ibda').disabled = $('jarrib').disabled = false; return; } hata(e); });
$('ibda').onclick = () => calis(say('bas', 0), say('son', 1e9), 'tabashira-oman-4k60.mp4'); $('jarrib').onclick = () => calis(106, 114, 'tajriba-bahar-4k60.mp4');
if (typeof await oku('imza') === 'string' && (await anahtarlar()).some(k => /^p/.test(k))) $('ibda').textContent = 'كمّل من حيث وقفت';
globalThis.HAZIR = true;

// ---- يُدار من برنامج خارجي (taswir-4k.mjs): يعيد كل مقطع كفيديو H.264 خام
globalThis.JAHHIZ_ = async () => { await sahne(); return { kare: Math.floor(u.plan.FILM_SURE * FPS), fps: FPS, en: EN, kart }; };
globalThis.QIS_ = n => qis(n);
globalThis.LAQTA_ = async (sn, ornek) => { ciz(Math.round(sn * FPS), ornek); const b = await new Promise(r => u.tuval.toBlob(r, 'image/jpeg', 0.94)); return b64(new Uint8Array(await b.arrayBuffer())); };
const b64 = t => { let s = ''; for (let i = 0; i < t.length; i += 32768) s += String.fromCharCode.apply(null, t.subarray(i, i + 32768)); return btoa(s); };
// كروم لا يعلن دعم مرمّز الكرت إلا حتى 30 إطاراً في 4K؛ نصرّح بـ 30 ونصف المعدل، فيبقى نصيب كل إطار كما هو والتوقيت الحقيقي يأتي من الدمج
const kharajAyar = async () => { const t = { codec: 'avc1.640034', width: EN, height: BOY, latencyMode: 'quality', bitrateMode: 'variable', avc: { format: 'annexb' } }; for (const [hw, f] of [['prefer-hardware', FPS], ['prefer-hardware', 30], ['no-preference', FPS]]) { const c = { ...t, hardwareAcceleration: hw, framerate: f, bitrate: Math.round(MBIT * 1e6 * f / FPS) }; if ((await VideoEncoder.isConfigSupported(c)).supported) return [c, hw === 'prefer-hardware' ? 'مرمّز الكرت' : 'مرمّز المعالج']; } throw new Error('لا يوجد مرمّز 4K'); };
globalThis.MAQTA_ = async (k0, k1, ornek) => { const c = []; let yanlis = null; const [ayar, hw] = await kharajAyar(), adim = 1e6 / ayar.framerate;
  const e = new VideoEncoder({ output: x => { const b = new Uint8Array(x.byteLength); x.copyTo(b); c.push(b); }, error: h => { yanlis = h; } }); e.configure(ayar);
  for (let k = k0; k < k1; k++) { if (dur) throw new Error('توقف كرت الشاشة'); ciz(k, ornek); const f = new VideoFrame(u.tuval, { timestamp: Math.round((k - k0) * adim), duration: Math.round(adim) }); e.encode(f, { keyFrame: k === k0 }); f.close(); while (e.encodeQueueSize > 3 && !yanlis) await nefes(); if (yanlis) throw yanlis; if (k % 2 === 0) await nefes(); }
  await e.flush(); e.close(); if (yanlis) throw yanlis; let n = 0; for (const x of c) n += x.length; const t = new Uint8Array(n); n = 0; for (const x of c) { t.set(x, n); n += x.length; } return { hw, adet: c.length, veri: b64(t) }; };
