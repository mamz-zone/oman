// Premiere Pro: the panel's tool list there, and jsx/ppro.jsx on a stand-in Premiere Pro (test/mockppro.mjs)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createPP, Clip, TPS } from './mockppro.mjs';
import { registerPproMotion, PP_MOTION, PP_KEYS, PP_MOVE, PP_TEXT } from './specs-ppro-motion.mjs';
import { registerPproText } from './specs-ppro-text.mjs';

export function registerPpro({ test, check, root, panelTools }) {
  registerPproMotion({ test, check, root });
  registerPproText({ test, check });
  const EE = { style: 'elastic', strength: 20, swings: 2, duration: 0.8, decay: 50, timing: 'after', keys: 'last' };
  const pv = fs.readFileSync(path.join(root, 'extension', 'js', 'preview', 'pv-keys.js'), 'utf8');
  const PV = pv.slice(pv.indexOf('  function eeEnd('), pv.indexOf('  P.elasticEnd = {'));
  // the panel preview's own Elastic End (js/preview/pv-keys.js) on a copy of the keys, to hold the host script to it
  function preview(ref, p, fps) {
    const sb = { Math, EK: ref.table().map(([k, v]) => [k / TPS, v]), FD: 1 / fps,
      clamp: (v, a, b) => (v < a ? a : v > b ? b : v), num: (v, d) => (isFinite(Number(v)) ? Number(v) : d),
      keyN: (K, t) => K.reduce((n, k, i) => (k[0] <= t + 1e-9 ? i + 1 : n), 0),
      eeKey: (t) => ref.at(Math.round(t * TPS)) };
    vm.runInContext(PV, vm.createContext(sb));
    return (t) => sb.eeVal(p, t);
  }

  test('ppro: the Premiere Pro panel keeps only the tools that work there', () => {
    const pp = panelTools('PPRO'), ae = panelTools();
    const want = ['elasticEnd', 'soundLibrary', 'soundDesigner', 'selfCheck'].concat(PP_MOTION, PP_KEYS, PP_MOVE, PP_TEXT);
    check(pp.list.length === want.length && want.every((id) => pp.list.includes(id)), () => 'Premiere Pro tools: ' + pp.list.join(', '));
    check(PP_MOTION.concat(PP_KEYS, PP_MOVE).every((id) => pp.meta[id].action && pp.meta[id].ppUndo && !ae.meta[id].ppUndo), 'Premiere Pro tools write keys in one go and can be removed');
    // the text tools: drawn by the panel (prepare), added at the playhead; your text, size, colour, font, place and length
    const own = ['counter', 'timer', 'wordRotator'];
    PP_TEXT.forEach((id) => {
      const m = pp.meta[id], cs = pp.controlsOf(id).map((c) => c.id), csA = ae.controlsOf(id).map((c) => c.id);
      check(m.action === true && !m.ppUndo && m.need === 'comp' && typeof m.prepare === 'function' && /Add to Sequence/.test(m.runLabel[0]), () => id + ': ' + JSON.stringify(m));
      check(['ppSize', 'ppColor', 'ppWeight', 'ppFont', 'ppX', 'ppY', 'ppLen'].every((k) => cs.includes(k)) && cs.includes('ppText') === !own.includes(id), () => id + ' controls: ' + cs.join(','));
      check(!cs.includes('start') && !cs.includes('atPlayhead') && !cs.includes('blend') && !csA.some((k) => /^pp[A-Z]/.test(k)), () => id + ' hidden: ' + cs.join(',') + ' / ' + csA.join(','));
      check(/PNG/.test(m.desc[0]) && /PNG/.test(m.desc[1]) && !/new text (layer|clip)/.test(m.desc[0]), () => id + ' desc: ' + m.desc.join(' / '));
    });
    const words = want.filter((id) => /\b(layers?|comps?|compositions?|expressions?)\b/i.test(pp.meta[id].desc[0]) || /طبق|تركيب|تعبير/.test(pp.meta[id].desc[1]));
    check(!words.length, () => 'After Effects words in: ' + words.map((id) => id + ': ' + pp.meta[id].desc.join(' / ')).join('\n'));
    check(!pp.controlsOf('camShake').some((c) => c.id === 'blur') && ae.controlsOf('camShake').some((c) => c.id === 'blur'), 'motion blur of the shakes in Premiere Pro');
    check(ae.list.length >= 196 && ae.list.includes('pageCurl'), () => 'After Effects tools: ' + ae.list.length);
    check(pp.cats.length >= 3 && pp.cats.every((c) => pp.list.some((id) => pp.meta[id].cat === c)), () => 'groups: ' + pp.cats.join(', '));
    check(pp.meta.elasticEnd.action === true && !ae.meta.elasticEnd.action, 'Elastic End writes keys in one go in Premiere Pro');
    check(!pp.controlsOf('elasticEnd').some((c) => c.id === 'mb') && ae.controlsOf('elasticEnd').some((c) => c.id === 'mb'), 'motion blur in Premiere Pro');
    const at = pp.controlsOf('soundLibrary').find((c) => c.id === 'at'), at2 = ae.controlsOf('soundLibrary').find((c) => c.id === 'at');
    check(at && /Clips/.test(at.items[1][1]) && /المقاطع/.test(at.items[1][2]) && /Layers/.test(at2.items[1][1]), () => 'place labels: ' + JSON.stringify(at && at.items));
    check(PV.length > 1000, 'the preview code was not found');
  });

  test('ppro: elastic end writes the same settle as the preview, frame by frame', () => {
    for (const style of ['elastic', 'bounce']) {
      for (const timing of ['after', 'on']) {
        for (const keys of ['last', 'every']) {
          for (const ease of [false, true]) {
            const tag = JSON.stringify({ style, timing, keys, ease }), p = { ...EE, style, timing, keys };
            const P = createPP({ fps: 30 });
            const clip = P.video[0].add(new Clip({ name: 'Card', start: 0, dur: 8, selected: true }));
            const rot = clip.param('Rotation');
            rot.ease = ease;
            rot.key(0.5, 0).key(1.2, 60).key(2.0, 150);
            const ref = preview(rot.clone(), p, 30), before = rot.table();
            const r = P.call('apply', 'elasticEnd', JSON.stringify(p));
            if (!check(r.ok && r.n === 1 && r.msgKey === 'pp.baked', () => tag + ' ' + JSON.stringify(r))) { continue; }
            const after = rot.table();
            const worst = Math.max(...after.map(([k, v]) => Math.abs(v - ref(k / TPS))));
            check(worst < 1e-6, () => `${tag}: off the preview by ${worst}`);
            const from = (keys === 'every' ? 0.5 : 1.2) * TPS;
            check(before.filter(([k]) => k < from).every(([k, v]) => after.some(([k2, v2]) => k2 === k && v2 === v)), () => tag + ': keys before the settle changed');
            const fr = after.filter(([k]) => k >= from).map(([k]) => k);
            check(fr.length > 20 && fr.every((k, i) => i === 0 || k - fr[i - 1] === TPS / 30), () => tag + ': not one key a frame');
            check(Math.abs(after[after.length - 1][1] - 150) < 1e-9, () => tag + ': ends at ' + after[after.length - 1][1]);
            if (style === 'elastic' && timing === 'after' && keys === 'last' && !ease) {
              const top = Math.max(...after.map(([, v]) => v));
              check(top > 150 + 0.9 * 18 && top <= 150 + 18 + 1e-9, () => 'top ' + top + ' for 20% of a 90 degree move');
            }
          }
        }
      }
    }
  });

  test('ppro: a position settles along the way it arrives, by the strength', () => {
    const P = createPP({ fps: 30 });
    const clip = P.video[0].add(new Clip({ start: 0, dur: 8, selected: true }));
    const pos = clip.param('Position');
    pos.key(1, [0.2, 0.3]).key(1.6, [0.7, 0.6]);
    const r = P.call('apply', 'elasticEnd', JSON.stringify(EE));
    check(r.ok && r.keys > 20, () => JSON.stringify(r));
    const B = [0.7, 0.6], d = [0.5, 0.3], L = Math.hypot(...d);
    let far = [0, 0], fd = -1;
    for (const [, v] of pos.table()) { const o = [v[0] - B[0], v[1] - B[1]], s = (o[0] * d[0] + o[1] * d[1]) / L; if (s > fd) { fd = s; far = o; } }
    const ang = Math.abs(Math.atan2(far[1], far[0]) - Math.atan2(d[1], d[0])) * 180 / Math.PI;
    check(ang < 1, () => 'overshoot off the move by ' + ang.toFixed(2) + ' degrees');
    check(Math.abs(fd / L - 0.2) < 0.03, () => 'overshoot ' + (fd / L * 100).toFixed(1) + '% of the move');
    const last = pos.table().pop()[1];
    check(Math.abs(last[0] - 0.7) < 1e-12 && Math.abs(last[1] - 0.6) < 1e-12, () => 'rests at ' + last);
  });

  test('ppro: applying again starts from the original keys, and 0% takes the settle off', () => {
    const P = createPP({ fps: 25 });
    const clip = P.video[0].add(new Clip({ start: 0, dur: 6, selected: true }));
    const sc = clip.param('Scale');
    sc.key(0.4, 0).key(1.0, 100);
    const orig = JSON.stringify(sc.table());
    P.call('apply', 'elasticEnd', JSON.stringify(EE));
    const once = JSON.stringify(sc.table());
    P.call('apply', 'elasticEnd', JSON.stringify(EE));
    check(JSON.stringify(sc.table()) === once, 'the second apply piles on the first');
    P.call('apply', 'elasticEnd', JSON.stringify({ ...EE, style: 'bounce', strength: 30 }));
    check(JSON.stringify(sc.table()) !== once, 'new settings change nothing');
    const r = P.call('apply', 'elasticEnd', JSON.stringify({ ...EE, strength: 0 }));
    check(r.ok && r.msgKey === 'pp.cleared' && r.n === 1, () => JSON.stringify(r));
    check(JSON.stringify(sc.table()) === orig, 'strength 0 does not bring back the original keys');
    // keys changed after it wrote them are the new originals: nothing of theirs is thrown away
    P.call('apply', 'elasticEnd', JSON.stringify(EE));
    sc.key(3, 50);
    const edited = sc.table();
    P.call('apply', 'elasticEnd', JSON.stringify(EE));
    check(edited.every(([k]) => sc.keys.has(k)) && sc.table().length > edited.length, 'edited keys were lost');
  });

  test('ppro: keys are in the clip media time, on the sequence frames', () => {
    const P = createPP({ fps: 30 });
    const clip = P.video[1].add(new Clip({ start: 2, inPoint: 1.3, dur: 5, selected: true }));
    const rot = clip.param('Rotation');
    rot.key(1.5, 0).key(2.1, 45);
    const ref = preview(rot.clone(), EE, 30);
    P.call('apply', 'elasticEnd', JSON.stringify(EE));
    const sh = Math.round(1.3 * TPS) - 2 * TPS, FT = TPS / 30, all = rot.table();
    check(all.length > 20 && all.every(([k]) => (k - sh) % FT === 0), 'keys off the sequence frames');
    check(all.every(([k, v]) => Math.abs(v - ref(k / TPS)) < 1e-6), 'clip time mixed up');
    check(all[0][0] === Math.round(1.5 * TPS) && all.every(([k]) => k <= Math.round(6.3 * TPS)), 'keys outside the clip');
  });

  test('ppro: sounds go on a free audio track, at the playhead, the clips or the markers', () => {
    const snd = path.join(root, 'extension', 'sounds', 'pop.wav');
    const P = createPP({ fps: 30, playhead: 2, markers: [1, 4.5], durations: { 'pop.wav': 0.5 } });
    P.call('ext', path.join(root, 'extension'));
    P.audio[0].add(new Clip({ mediaType: 'Audio', start: 1.8, dur: 1 }));
    let r = P.call('apply', 'soundLibrary', JSON.stringify({ rel: 'sounds/pop.wav', at: 'playhead', level: -6, offset: 0.1 }));
    check(r.ok && r.n === 1 && r.msgKey === 'audio.added' && r.name === 'pop.wav', () => JSON.stringify(r));
    const c = P.audio[1].clips[0];
    check(c && Math.abs(c.start.seconds - 2.1) < 1e-9 && P.audio[0].clips.length === 1, () => 'placed at ' + (c && c.start.seconds) + ', not alone on A2');
    check(c && Math.abs(c.param('Level').getValue() - Math.pow(10, (-6 - 15) / 20)) < 1e-12, 'volume in dB');
    r = P.call('apply', 'soundLibrary', JSON.stringify({ file: snd, at: 'markers', level: 0, offset: 0 }));
    check(r.ok && r.n === 2 && P.imports.length === 1, () => JSON.stringify(r) + ', imports ' + P.imports.length);
    check(P.root.children.some((b) => b.type === 2 && b.name === 'SaaSFlow Sounds' && b.children.length === 1), 'no sounds bin');
    P.video[0].add(new Clip({ start: 6, dur: 2, selected: true }));
    r = P.call('apply', 'soundLibrary', JSON.stringify({ file: snd, at: 'layers' }));
    check(r.ok && r.n === 1 && P.audio.some((tr) => tr.clips.some((x) => Math.abs(x.start.seconds - 6) < 1e-9)), () => JSON.stringify(r));
    P.audio.forEach((tr) => tr.add(new Clip({ mediaType: 'Audio', start: 9, dur: 3 })));
    P.seq.setPlayhead(10);
    const before = P.audio.map((tr) => tr.clips.length).join();
    r = P.call('apply', 'soundLibrary', JSON.stringify({ file: snd, at: 'playhead' }));
    check(!r.ok && r.code === 'noFreeTrack' && P.audio.map((tr) => tr.clips.length).join() === before, () => JSON.stringify(r));
    check(P.call('apply', 'soundLibrary', JSON.stringify({ file: '/nowhere/x.wav' })).code === 'fileMissing', 'a missing file');
    // the Sound Designer's folder and its WAV, written by the host when the panel cannot
    const d = P.call('query', 'soundDesigner', JSON.stringify({ op: 'saveDir' }));
    check(d.ok && d.dir === '/mock/Documents/SaaSFlow Sounds', () => JSON.stringify(d));
    const w = P.call('query', 'soundDesigner', JSON.stringify({ op: 'write', name: 'Whoosh: 1', b64: Buffer.from('RIFF\u0000ÿwav', 'latin1').toString('base64') }));
    check(w.ok && P.files.get(w.file) === 'RIFF\u0000ÿwav' && /Whoosh 1\.wav$/.test(w.file), () => JSON.stringify(w));
  });

  test('ppro: state, names past ASCII and errors', () => {
    let P = createPP({ noSequence: true });
    let s = P.call('state');
    check(s.ok && s.app === 'PPRO' && s.comp === null, () => JSON.stringify(s));
    check(P.call('apply', 'elasticEnd', JSON.stringify(EE)).code === 'noComp', 'no sequence');
    P = createPP({ fps: 24 });
    check(P.call('apply', 'elasticEnd', JSON.stringify(EE)).code === 'noSel', 'nothing selected');
    const clip = P.video[0].add(new Clip({ name: 'شعار', start: 0, dur: 4, selected: true }));
    check(P.call('apply', 'elasticEnd', JSON.stringify(EE)).code === 'noKeys', 'no keys');
    clip.param('Scale').key(0.5, 50).key(1, 100);
    const rawState = P.raw('state');
    s = JSON.parse(rawState);
    check(/^[\x20-\x7e]*$/.test(rawState) && s.sel.length === 1 && s.sel[0].n === 'شعار' && s.sel[0].keys === 2, () => rawState);
    check(s.comp && s.comp.fps === 24 && s.comp.w === 1920 && s.comp.name === 'Sequence 01', () => JSON.stringify(s.comp));
    check(P.call('apply', 'pageCurl', '{}').code === 'unknownTool' && P.call('read', 'elasticEnd').found === false, 'an After Effects tool');
    const v = P.call('version');
    check(v.ok && v.app === 'PPRO' && /^\d+\.\d+\.\d+$/.test(v.v), () => JSON.stringify(v));
    check(P.call('apply', 'elasticEnd', 'not json').ok === true, 'settings that are not JSON');
  });
}
