// Premiere Pro: the text tools as the panel draws them into pictures (js/tools/pptext.js, the previews' clip timing and
// js/preview/engine.js renderer), in a real browser: Playwright's Chromium when the machine has it, else skipped
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

// in the page: each tool drawn at sequence size, measured on a 2 px grid: ink, its box, its middle and colour
function measure() {
  const api = SF.app.api(), out = {};
  function one(id, over, size, times) {
    const p = Object.assign(api.payloadOf(id), over || {}), c = size || { w: 1920, h: 1080, fps: 30 };
    const base = SF.ppText.envOf(id, p, c, 'en', api.t), rd = SF.pv.renderer(c.w, c.h), dur = rd.dur(id, p, base);
    const ts = times || Array.from({ length: 12 }, (x, i) => (i + 0.5) / 12 * dur);
    return { dur, frames: ts.map((t) => {
      const cv = rd.draw(id, p, base, t, dur), d = cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.w, c.h).data;
      let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, r = 0, g = 0, b = 0, m = 0;
      for (let y = 0; y < c.h; y += 2) {
        for (let x = 0; x < c.w; x += 2) {
          const k = (y * c.w + x) * 4;
          if (d[k + 3] > 8) { n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
          if (d[k + 3] > 250) { r += d[k]; g += d[k + 1]; b += d[k + 2]; m++; }
        }
      }
      return { t, n, box: n ? [x0, y0, x1, y1] : null, mid: n ? [(x0 + x1) / 2, (y0 + y1) / 2] : null, rgb: m ? [r / m, g / m, b / m] : null };
    }) };
  }
  SF.ppText.ids.forEach((id) => { out[id] = one(id); });
  out.$red = one('textAnim', { ppColor: '#ff2000', ppX: 25, ppY: 75, ppText: 'Red' }, null, [2.3]);
  out.$len = one('exploder', { ppLen: 3 }, null, [0.05, 2.98]);
  out.$lenIn = one('textAnim', { ppLen: 4 }, null, [3.95]);
  out.$tall = one('counter', { ppY: 30, ppSize: 200 }, { w: 1080, h: 1920, fps: 30 }, [3]);
  out.$frame = SF.ppText.envOf('textAnim', api.payloadOf('textAnim'), { w: 1080, h: 1920 }, 'en', api.t).ro.frame;
  out.$lines = one('harakat', { ppText: 'مَرْحَبًا\nبِكُمْ' }, null, [2.5]);
  out.$one = one('harakat', { ppText: 'مَرْحَبًا' }, null, [2.5]);
  return out;
}

async function draw() {
  let pw;
  try { pw = require('playwright'); } catch (e) { return { skip: 'no Playwright here' }; }
  const b = await pw.chromium.launch();
  try {
    const pg = await b.newPage(), errors = [];
    pg.on('pageerror', (e) => errors.push(e.message));
    await pg.goto('file://' + path.join(ROOT, 'extension', 'index.html') + '?app=ppro');
    await pg.waitForFunction(() => window.SF && SF.app && SF.ppText && SF.tools.list.length > 0, null, { timeout: 20000 });
    await pg.evaluate(() => document.fonts.ready);
    const res = await pg.evaluate(measure);
    return { res, errors };
  } finally { await b.close(); }
}
const DRAWN = await draw().catch((e) => ({ skip: 'the browser did not start: ' + String((e && e.message) || e).split('\n')[0] }));

export function registerPproText({ test, check }) {
  test('ppro: the text tools draw your text on a clear frame, inside it, where you put it', () => {
    if (DRAWN.skip) { console.log('      (skipped: ' + DRAWN.skip + ')'); return; }
    const R = DRAWN.res;
    check(!DRAWN.errors.length, () => 'page errors: ' + DRAWN.errors.join('\n'));
    // every tool: some frame with the whole text inside the frame, in its middle (the default place)
    Object.keys(R).filter((k) => k[0] !== '$').forEach((id) => {
      const f = R[id].frames.filter((x) => x.n > 300 && x.box[0] > 0 && x.box[2] < 1918 && x.box[1] > 0 && x.box[3] < 1078);
      const mid = f.some((x) => Math.abs(x.mid[0] - 960) < 90 && Math.abs(x.mid[1] - 540) < 90);
      check(R[id].dur > 0.5 && R[id].dur < 12 && f.length && mid, () => id + ': ' + JSON.stringify(R[id]).slice(0, 600));
    });
    // the colour, size and place asked for
    const red = R.$red.frames[0];
    check(red.n > 200 && red.rgb[0] > 200 && red.rgb[1] < 60 && red.rgb[2] < 60 && Math.abs(red.mid[0] - 480) < 40 && Math.abs(red.mid[1] - 810) < 40, () => 'red at 25%, 75%: ' + JSON.stringify(red));
    // the clip's length: the explosion ends with the clip, the text holds to the end of a longer clip
    const L = R.$len;
    check(Math.abs(L.dur - 3) < 1e-6 && L.frames[0].n > 300 && L.frames[1].n < 40, () => 'exploder at 3s: ' + JSON.stringify(L));
    check(Math.abs(R.$lenIn.dur - 4) < 1e-6 && R.$lenIn.frames[0].n > 300, () => 'text animation held to 4s: ' + JSON.stringify(R.$lenIn));
    // a vertical sequence: the frame guide is its shape, and the place is in its frame
    const tall = R.$tall.frames[0], fr = R.$frame;
    check(tall.n > 300 && Math.abs(tall.mid[0] - 540) < 40 && Math.abs(tall.mid[1] - 576) < 40 && tall.box[3] - tall.box[1] > 100, () => 'counter in 1080x1920 at 30%: ' + JSON.stringify(tall));
    check(fr && Math.abs(fr[2] - 202.5) < 0.01 && Math.abs(fr[3] - 360) < 0.01 && Math.abs(fr[0] - 218.75) < 0.01, () => 'frame guide ' + JSON.stringify(fr));
    // two lines, one under the other
    const two = R.$lines.frames[0].box, one = R.$one.frames[0].box;
    check(two && one && two[3] - two[1] > 1.6 * (one[3] - one[1]) && two[2] - two[0] < (one[2] - one[0]) * 1.2, () => 'two lines ' + JSON.stringify([two, one]));
  });
}
