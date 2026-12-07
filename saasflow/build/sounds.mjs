// Renders SaaSFlow's built-in sound library (original sounds made by extension/js/sound/synth.js) into
// extension/sounds/*.wav, plus extension/sounds/index.js (the list the panel loads, also from file://).
// usage: node build/sounds.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// the package is ESM, so run the browser script (UMD) in its own context
const box = {};
vm.runInNewContext(fs.readFileSync(path.join(root, 'extension/js/sound/synth.js'), 'utf8'), box);
const synth = box.SFSynth;
const out = path.join(root, 'extension/sounds');

// [id, type, params, English name, Arabic name, category, tags]
const LIB = [
  ['whoosh-soft', 'whoosh', { len: 1.2, pitch: -3, bright: 0.3, tail: 0.3 }, 'Soft Whoosh', 'ووش ناعم', 'whoosh', 'transition air'],
  ['whoosh-fast', 'whoosh', { len: 0.6, pitch: 2, bright: 0.6, tail: 0.2 }, 'Fast Whoosh', 'ووش سريع', 'whoosh', 'transition quick'],
  ['whoosh-deep', 'whoosh', { len: 1.6, pitch: -9, bright: 0.2, tail: 0.5 }, 'Deep Whoosh', 'ووش عميق', 'whoosh', 'transition low bass'],
  ['whoosh-air', 'whoosh', { len: 0.9, pitch: 5, bright: 0.9, tail: 0.3 }, 'Air Whoosh', 'ووش هوائي', 'whoosh', 'transition bright'],
  ['swoosh-short', 'swoosh', { len: 0.4 }, 'Short Swoosh', 'سووش قصير', 'whoosh', 'swipe quick'],
  ['swoosh-long', 'swoosh', { len: 0.9, pitch: -2, tail: 0.4 }, 'Long Swoosh', 'سووش طويل', 'whoosh', 'swipe'],
  ['riser', 'riser', { len: 3 }, 'Riser', 'تصاعد', 'trans', 'build up tension'],
  ['riser-short', 'riser', { len: 1.5, pitch: 3, bright: 0.7 }, 'Short Riser', 'تصاعد قصير', 'trans', 'build up'],
  ['riser-dark', 'riser', { len: 4, pitch: -5, bright: 0.2, tail: 0.6 }, 'Dark Riser', 'تصاعد داكن', 'trans', 'build up cinematic'],
  ['down-sweep', 'downer', { len: 2 }, 'Down Sweep', 'هبوط', 'trans', 'fall drop'],
  ['sub-drop', 'sub', { len: 2.2, punch: 0.5 }, 'Sub Drop', 'هبوط عميق', 'trans', 'bass boom drop'],
  ['sparkle', 'sparkle', { len: 1.6 }, 'Sparkle', 'لمعان', 'trans', 'magic shine twinkle'],
  ['magic', 'sparkle', { len: 2.4, pitch: 3, bright: 0.9, tail: 0.7 }, 'Magic Shimmer', 'سحر لامع', 'trans', 'magic shine reveal'],
  ['impact', 'impact', { len: 1.6, punch: 0.5 }, 'Impact', 'ارتطام', 'impact', 'hit boom logo'],
  ['impact-hard', 'impact', { len: 1.8, pitch: -3, punch: 0.9, bright: 0.7, tail: 0.5 }, 'Hard Impact', 'ارتطام قوي', 'impact', 'hit punch'],
  ['hit-cinematic', 'hit', { len: 3, pitch: -2, tail: 0.7 }, 'Cinematic Hit', 'ضربة سينمائية', 'impact', 'trailer logo'],
  ['thump', 'thump', { len: 0.6 }, 'Thump', 'دقة', 'impact', 'kick low'],
  ['boom-soft', 'impact', { len: 2.2, pitch: -7, punch: 0.2, bright: 0.2, tail: 0.6 }, 'Soft Boom', 'انفجار ناعم', 'impact', 'bass'],
  ['click', 'click', { len: 0.05 }, 'Click', 'نقرة', 'ui', 'button mouse'],
  ['click-soft', 'click', { len: 0.07, pitch: -7, bright: 0.2 }, 'Soft Click', 'نقرة ناعمة', 'ui', 'button'],
  ['tap', 'tap', { len: 0.08 }, 'Tap', 'لمسة', 'ui', 'touch phone'],
  ['tick', 'tick', { len: 0.05 }, 'Tick', 'تكة', 'ui', 'clock timer'],
  ['toggle', 'tap', { len: 0.1, pitch: 5, bright: 0.7 }, 'Toggle', 'تبديل', 'ui', 'switch'],
  ['swipe', 'swipe', { len: 0.35 }, 'Swipe', 'سحب', 'ui', 'slide scroll'],
  ['swipe-up', 'swipe', { len: 0.5, pitch: 4, bright: 0.8 }, 'Swipe Up', 'سحب للأعلى', 'ui', 'slide'],
  ['shutter', 'shutter', { len: 0.2 }, 'Camera Shutter', 'غالق الكاميرا', 'ui', 'photo screenshot'],
  ['typing', 'typing', { len: 1.6 }, 'Typing', 'كتابة', 'ui', 'keyboard text'],
  ['typing-fast', 'typing', { len: 1.2, punch: 0.9, pitch: 2 }, 'Fast Typing', 'كتابة سريعة', 'ui', 'keyboard text'],
  ['pop', 'pop', { len: 0.16 }, 'Pop', 'فرقعة', 'pop', 'bubble appear'],
  ['pop-high', 'pop', { len: 0.12, pitch: 7, bright: 0.8 }, 'High Pop', 'فرقعة حادة', 'pop', 'bubble appear'],
  ['pop-low', 'pop', { len: 0.2, pitch: -7, bright: 0.3 }, 'Low Pop', 'فرقعة منخفضة', 'pop', 'bubble'],
  ['bubbles', 'bubble', { len: 1, punch: 0.6 }, 'Bubbles', 'فقاعات', 'pop', 'water'],
  ['chime', 'chime', { len: 1.4 }, 'Chime', 'رنين', 'notify', 'bell message'],
  ['ding', 'ding', { len: 1.2 }, 'Ding', 'دينغ', 'notify', 'bell'],
  ['notification', 'notify', { len: 0.8 }, 'Notification', 'إشعار', 'notify', 'message alert'],
  ['success', 'success', { len: 0.9 }, 'Success', 'نجاح', 'notify', 'done complete win'],
  ['error', 'error', { len: 0.6 }, 'Error', 'خطأ', 'notify', 'wrong fail denied'],
  ['coin', 'ding', { len: 0.7, pitch: 7, bright: 0.9, tail: 0.2 }, 'Coin', 'عملة', 'notify', 'money reward'],
  ['glitch', 'glitch', { len: 0.7 }, 'Glitch', 'تشويش', 'fx', 'digital error'],
  ['glitch-data', 'glitch', { len: 1.4, bright: 0.3, seed: 4 }, 'Data Glitch', 'تشويش رقمي', 'fx', 'digital'],
  ['laser', 'laser', { len: 0.5 }, 'Laser', 'ليزر', 'fx', 'sci-fi shoot'],
  ['zap', 'laser', { len: 0.3, pitch: 7, tail: 0.5 }, 'Zap', 'صعقة', 'fx', 'electric'],
  ['scribble', 'scribble', { len: 1 }, 'Scribble', 'خربشة', 'fx', 'pen draw write'],
  ['heartbeat', 'thump', { len: 0.7, pitch: -3, punch: 0.6 }, 'Heartbeat', 'نبض', 'fx', 'pulse']
];

fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(out)) { if (f.endsWith('.wav')) { fs.unlinkSync(path.join(out, f)); } }
const list = [];
let bytes = 0;
for (const [id, type, params, en, ar, cat, tags] of LIB) {
  const r = synth.render(type, params);
  const w = synth.wav(r.data, r.sr);
  fs.writeFileSync(path.join(out, id + '.wav'), w);
  bytes += w.length;
  const pk = synth.peaks(r.data, 48).map((p) => Math.round(Math.max(-p[0], p[1]) * 99));
  list.push({ id, file: id + '.wav', en, ar, cat, tags, dur: Math.round(r.data.length / r.sr * 100) / 100, pk });
}
const js = '/* generated by build/sounds.mjs - the built-in sound library (original sounds made by js/sound/synth.js) */\n' +
  'window.SF_SOUNDS = ' + JSON.stringify(list).replace(/[\u007f-￿]/g, (c) => '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4)) + ';\n';
fs.writeFileSync(path.join(out, 'index.js'), js);
console.log(`${list.length} sounds, ${(bytes / 1024 / 1024).toFixed(2)} MB -> extension/sounds`);
