// SaaSFlow 2.0 tool tests. run.mjs imports the lists below into its shared tests (awkward layers, lone text and
// shape layers, mid-timeline layers) and calls register() with its helpers for the per-tool tests.

// layer rigs: every one must work on 3D, separated and parented layers and on a lone text or shape layer
export const LAYER2 = ['glow', 'lightRays', 'kenBurns', 'reflection', 'waterReflect', 'castShadow', 'longShadow', 'contactShadow', 'outline', 'dashedBorder',
  'liquidGlass', 'chrome'];
// rigs that only take text layers
export const TEXT2 = [];
// mid-timeline specs (layers trimmed or slid to 4-9 s)
export const TIMED2 = {
  glow: { sel: (s) => [s.en], still: true }, lightRays: { sel: (s) => [s.img], still: true }, kenBurns: { sel: (s) => [s.img] },
  reflection: { sel: (s) => [s.en, s.cards[0]], still: true }, waterReflect: { sel: (s) => [s.cards[1]], loop: true }, castShadow: { sel: (s) => [s.cards[2]], still: true },
  longShadow: { sel: (s) => [s.en], still: true }, contactShadow: { sel: (s) => [s.cards[0]], still: true }, outline: { sel: (s) => [s.en], still: true },
  dashedBorder: { sel: (s) => [s.cards[1]] },
  liquidGlass: { sel: (s) => [s.en, s.cards[1]], still: true }, chrome: { sel: (s) => [s.en], loop: true }
};
// rigs that make their own layer; layers = how many layers one apply makes
export const CREATORS2 = {
  bloom: 1, lensFlare: 1, camShake: 1, handheld: 1, earthquake: 1, impactShake: 1, shakeFlash: 1, shakeLens: 1, beatShake: 1,
  camRig: 2, orbitCam: 2, dollyZoom: 2, vignette: 1, letterbox: 1
};

import { BlendingMode } from './mockae.mjs';

export function register(h) {
  const { test, check, toolTest, boot, scene, prop, fxOf, near, r2, asciiJSON, evalAll, syntaxAll, statics, diffStatics, defaultsOf } = h;
  const top = (s, c) => [c.layer(1)];
  const P = (L, fxName, key) => fxOf(L, fxName).property(key);
  const at = (L, fxName, key, t) => P(L, fxName, key)._post(t);

  // a creator: nothing selected, read and remove through the layer it made (on top)
  function creatorTest(id, spec) {
    toolTest(id, Object.assign({ sel: () => [], created: CREATORS2[id], readSel: top, removeSel: top }, spec));
  }

  // ---------------------------------------------------------------- glow & light
  toolTest('glow', {
    sel: (s) => [s.en, s.cards[0]], params: { radius: 60, colors: 'ab', composite: 'top', passes: 4 }, update: { intensity: 200, dims: 'h' }, animated: false,
    after: ({ s }) => {
      for (const L of [s.en, s.cards[0]]) {
        const radii = [1, 2, 3, 4].map((i) => at(L, 'Glow - Pass ' + i, 'ADBE Glo2-0003', 0));
        check(near(radii[0], 60) && near(radii[1], 132) && near(radii[3], 60 * Math.pow(2.2, 3), 1), () => `${L._name}: radii ${r2(radii)}`);
        check(at(L, 'Glow - Pass 1', 'ADBE Glo2-0005', 0) === 1, `${L._name}: glow on top`);
        check(at(L, 'Glow - Pass 2', 'ADBE Glo2-0007', 0) === 2, `${L._name}: A & B colors`);
        const ints = [1, 2, 3, 4].map((i) => at(L, 'Glow - Pass ' + i, 'ADBE Glo2-0004', 0));
        check(ints[0] > ints[1] && ints[1] > ints[2] && ints[3] > 0, () => `${L._name}: each wider pass is fainter ${r2(ints)}`);
      }
    },
    afterUpdate: ({ s }) => {
      check(at(s.en, 'Glow - Pass 1', 'ADBE Glo2-0014', 0) === 2, 'horizontal glow');
      check(near(at(s.en, 'Glow - Pass 1', 'ADBE Glo2-0004', 0), 2), 'intensity 200 %');
    }
  });
  toolTest('glow', {
    label: 'layers, pulse and flicker', sel: (s) => [s.cards[1]], params: { passes: 2, pulse: 60, pulseSpeed: 2, flicker: 30 },
    after: ({ s }) => {
      const L = s.cards[1];
      check(at(L, 'Glow - Pass 3', 'ADBE Glo2-0004', 0.3) === 0 && at(L, 'Glow - Pass 3', 'ADBE Glo2-0003', 0.3) === 0, 'pass 3 is off with 2 layers');
      const vals = [0.1, 0.2, 0.3, 0.4].map((t) => at(L, 'Glow - Pass 1', 'ADBE Glo2-0004', t));
      check(new Set(vals.map((v) => v.toFixed(3))).size > 2, () => 'pulse changes the intensity ' + r2(vals));
    }
  });
  creatorTest('bloom', {
    params: { threshold: 60, streak: 40, tintOn: true }, update: { intensity: 90 }, animated: false,
    after: ({ c }) => {
      const B = c.layer(1);
      check(B.adjustmentLayer === true && B.name === 'SaaSFlow Bloom', 'bloom is an adjustment layer on top');
      check(near(at(B, 'Bloom - Wide FX', 'ADBE Glo2-0003', 0), 140) && near(at(B, 'Bloom - Streak FX', 'ADBE Glo2-0003', 0), 364), 'wide and streak radii');
      check(at(B, 'Bloom - Streak FX', 'ADBE Glo2-0014', 0) === 2, 'the streak is horizontal');
      check(at(B, 'Bloom - Core FX', 'ADBE Glo2-0007', 0) === 2, 'tint uses A & B colors');
    }
  });
  toolTest('lightRays', {
    sel: (s) => [s.img], params: { intensity: 150, sweep: 30, sweepSpeed: 1 }, update: { intensity: 220 },
    after: ({ s }) => { check(fxOf(s.img, 'Light Rays - Rays FX'), 'CC Light Rays added'); }
  });
  creatorTest('lensFlare', {
    params: { brightness: 130, path: 'drift', flicker: 0 },
    after: ({ c, ae }) => {
      const F = c.layer(1);
      check(F.blendingMode === ae.globals.BlendingMode.ADD, 'the flare is added onto the comp');
      check(near(at(F, 'Lens Flare - Flare FX', 'ADBE Lens Flare-0002', 0.5), 130), 'brightness');
    }
  });
  test('lens flare follows the selected layer', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    c.select([s.cards[0]]);
    const r = call('apply', 'lensFlare', '{}');
    if (!check(r.ok, () => 'apply ' + JSON.stringify(r))) { return; }
    const F = c.layer(1);
    syntaxAll(c, 'follow');
    evalAll(c, 'follow');
    const ctr = at(F, 'Lens Flare - Flare FX', 'ADBE Lens Flare-0001', 1);
    check(near(ctr, [480, 760], 2), () => 'flare centre on the card ' + r2(ctr));
    prop(s.cards[0], 'ADBE Position').setValue([700, 300]);
    check(near(at(F, 'Lens Flare - Flare FX', 'ADBE Lens Flare-0001', 1), [700, 300], 2), 'the flare follows the card when it moves');
    c.select([F]);
    check(call('remove', 'lensFlare').ok && c.layer(1) !== F, 'remove deletes the flare layer');
  });

  // ---------------------------------------------------------------- camera shakes
  const SHAKES = {
    camShake: 'Camera Shake - ', handheld: 'Handheld - ', earthquake: 'Earthquake - ', impactShake: 'Impact - ',
    shakeFlash: 'Shake Flash - ', shakeLens: 'Lens Shake - ', beatShake: 'Beat Shake - '
  };
  const offsetAt = (A, px, t) => { const p = at(A, px + 'Shake FX', 'ADBE Geometry2-0002', t); return Math.hypot(p[0] - 960, p[1] - 540); };
  const peak = (A, px, t0, t1) => { let m = 0; for (let t = t0; t <= t1 + 1e-9; t += 1 / 30) { m = Math.max(m, offsetAt(A, px, t)); } return m; };
  creatorTest('camShake', {
    params: { amount: 60, shape: 'swell', edges: 'mirror' }, update: { frequency: 14, shape: 'constant' }, t2: 1,
    after: ({ c }) => {
      const A = c.layer(1), px = SHAKES.camShake;
      check(A.adjustmentLayer && near(A.outPoint - A.inPoint, 2, 0.01), () => `a 2 s adjustment layer (${A.inPoint}-${A.outPoint})`);
      const p0 = peak(A, px, 0, 0.15), pm = peak(A, px, 0.8, 1.2), p1 = peak(A, px, 1.85, 1.99);
      check(pm > 12 && p0 < pm * 0.5 && p1 < pm * 0.5, () => `swell: weak at the ends, strongest in the middle (${r2([p0, pm, p1])})`);
      check(at(A, px + 'Edges FX', 'ADBE Tile-0004', 1) === 160, 'mirrored edges');
    },
    afterUpdate: ({ c }) => {
      const A = c.layer(1), px = SHAKES.camShake;
      const p0 = peak(A, px, 0, 0.3), pm = peak(A, px, 0.8, 1.1);
      check(p0 > pm * 0.3, () => `constant: as strong at the start (${r2([p0, pm])})`);
    }
  });
  creatorTest('camShake', {
    label: 'zoom edges, horizontal only', params: { edges: 'zoom', axis: 'x', shape: 'constant' }, t2: 1,
    after: ({ c }) => {
      const A = c.layer(1), px = SHAKES.camShake;
      let zoomed = 0, vertical = 0;
      for (let t = 0.1; t < 1.9; t += 0.1) {
        if (at(A, px + 'Shake FX', 'ADBE Geometry2-0003', t) > 100.5) { zoomed++; }
        vertical = Math.max(vertical, Math.abs(at(A, px + 'Shake FX', 'ADBE Geometry2-0002', t)[1] - 540));
      }
      check(zoomed > 10, 'zoom edges scale up to hide the borders');
      check(vertical < 1e-6, () => 'horizontal only ' + vertical);
      check(at(A, px + 'Edges FX', 'ADBE Tile-0004', 1) === 100, 'no mirror tiling');
    }
  });
  creatorTest('handheld', { params: { walk: 20 }, update: { amount: 30 }, t2: 1.5 });
  creatorTest('earthquake', {
    params: { magnitude: 80 }, update: { aftershocks: 80 }, t2: 1.5,
    after: ({ c }) => { check(fxOf(c.layer(1), 'Earthquake - Tremor Blur FX'), 'directional blur'); }
  });
  creatorTest('impactShake', {
    params: { strength: 90, direction: 0 }, update: { decay: 9 }, t2: 0.3,
    after: ({ c }) => {
      const A = c.layer(1), px = SHAKES.impactShake;
      const early = peak(A, px, 0, 0.2), late = peak(A, px, 1.1, 1.45);
      check(early > 20 && late < early * 0.15, () => `the hit dies away ${r2([early, late])}`);
    }
  });
  creatorTest('shakeFlash', {
    params: { flash: 90 }, update: { flashLength: 0.6 }, t2: 0.6,
    after: ({ c }) => {
      const A = c.layer(1);
      const f0 = at(A, 'Shake Flash - Flash FX', 'ADBE Fill-0005', 0.01), f1 = at(A, 'Shake Flash - Flash FX', 'ADBE Fill-0005', 1);
      check(f0 > f1 * 5 && f0 > 0.5, () => `the flash fades ${r2([f0, f1])}`);
    }
  });
  creatorTest('shakeLens', {
    params: { distortion: 50 }, update: { chroma: 20 }, t2: 1,
    after: ({ c }) => {
      const A = c.layer(1);
      check(['Distortion FX', 'Fringe FX', 'Zoom Blur FX'].every((n) => fxOf(A, 'Lens Shake - ' + n)), 'lens effects');
      check(at(A, 'Lens Shake - Distortion FX', 'ADBE Optics Compensation-0001', 1) > 5, 'distortion while shaking');
    }
  });
  creatorTest('beatShake', {
    params: { bpm: 120 }, update: { strength: 40 }, t2: 0.53,
    after: ({ c }) => {
      const A = c.layer(1), px = SHAKES.beatShake;
      check(near(A.outPoint - A.inPoint, 10, 0.01), 'covers the comp');
      const hit = peak(A, px, 0.51, 0.62), rest = peak(A, px, 0.9, 0.99);
      check(hit > rest * 3, () => `strong right after each beat ${r2([hit, rest])}`);
    }
  });
  test('beat shake hits on the markers of a layer', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    const M = s.bg.property('ADBE Marker');
    M.setValueAtTime(1.5, new ae.globals.MarkerValue('hit'));
    M.setValueAtTime(3.2, new ae.globals.MarkerValue('hit'));
    c.select([]);
    const r = call('apply', 'beatShake', asciiJSON({ markers: s.bg.index + 1, bpm: 60 }));
    if (!check(r.ok, () => 'apply ' + JSON.stringify(r))) { return; }
    const A = c.layer(1), px = SHAKES.beatShake;
    evalAll(c, 'markers');
    const before = peak(A, px, 1.3, 1.49), hit = peak(A, px, 1.52, 1.65), hit2 = peak(A, px, 3.22, 3.35);
    check(hit > before * 3 && hit2 > before * 3, () => `hits at 1.5 s and 3.2 s, not on the BPM grid ${r2([before, hit, hit2])}`);
  });

  // ---------------------------------------------------------------- camera rigs
  const camOf = (c) => c._layers.find((L) => L.comment === 'saasflow:camRig' || L.comment === 'saasflow:orbitCam' || L.comment === 'saasflow:dollyZoom');
  creatorTest('camRig', {
    params: { dolly: 400, orbit: 30, lens: 35 }, update: { tilt: 10, lens: 85 }, animated: false,
    after: ({ c }) => {
      const N = c.layer(1), C = camOf(c);
      check(C && C.parent === N && N.threeDLayer, 'a camera parented to a 3D controller null');
      check(near(prop(N, 'ADBE Position')._post(0)[2], 400), 'dolly in moves the rig towards the layers');
      check(near(prop(N, 'ADBE Rotate Y')._post(0), 30), 'orbit');
      const zoom = C.property('ADBE Camera Options Group').property('ADBE Camera Zoom')._post(0);
      check(near(zoom, 1920 * 35 / 36, 1), () => 'a 35 mm lens ' + zoom);
    },
    afterUpdate: ({ c }) => {
      const C = camOf(c);
      check(near(C.property('ADBE Camera Options Group').property('ADBE Camera Zoom')._post(0), 1920 * 85 / 36, 1), '85 mm after update');
    }
  });
  creatorTest('orbitCam', {
    params: { speed: 20, tilt: 15 }, update: { distance: 150 },
    after: ({ c }) => {
      const N = c.layer(1);
      check(prop(N, 'ADBE Rotate Y')._post(3) > prop(N, 'ADBE Rotate Y')._post(1), 'the camera keeps orbiting');
    }
  });
  test('orbit camera circles the selected layer', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    c.select([s.cards[2]]);
    const r = call('apply', 'orbitCam', '{}');
    if (!check(r.ok, () => 'apply ' + JSON.stringify(r))) { return; }
    evalAll(c, 'orbit');
    const p = prop(c.layer(1), 'ADBE Position')._post(0);
    check(near(p.slice(0, 2), [1440, 760], 2), () => 'pivot on the card ' + r2(p));
  });
  creatorTest('dollyZoom', {
    params: { strength: 100 }, update: { strength: 60 },
    after: ({ c }) => {
      const C = camOf(c), o = C.property('ADBE Camera Options Group').property('ADBE Camera Zoom');
      const z0 = o._post(0.01), z1 = o._post(2.99), d0 = prop(C, 'ADBE Position')._post(0.01)[2], d1 = prop(C, 'ADBE Position')._post(2.99)[2];
      check(z1 > z0 * 1.8, () => `the lens zooms in ${r2([z0, z1])}`);
      check(near(-d0 / z0, 1, 0.01) && near(-d1 / z1, 1, 0.01), 'the subject keeps its size while the camera pulls back');
    }
  });
  toolTest('kenBurns', {
    sel: (s) => [s.img], params: { from: 100, to: 130, panX: -80 }, update: { to: 150 },
    after: ({ s }) => {
      const sc0 = prop(s.img, 'ADBE Scale')._post(0), sc1 = prop(s.img, 'ADBE Scale')._post(9.99);
      check(near(sc0, [100, 100]) && near(sc1, [130, 130], 0.5), () => 'scale ' + r2([sc0, sc1]));
      check(near(prop(s.img, 'ADBE Position')._post(9.99)[0], 960 - 80, 0.5), 'pan');
    }
  });
  creatorTest('vignette', {
    params: { amount: 70 }, update: { softness: 300 }, animated: false,
    after: ({ c }) => {
      const V = c.layer(1), m = V.property('ADBE Mask Parade').property(1);
      check(m && m.inverted === true, 'an inverted, feathered mask');
      check(near(prop(V, 'ADBE Opacity')._post(0), 70), 'amount is the opacity');
    }
  });
  creatorTest('letterbox', {
    params: { ratio: '239', mode: 'in', duration: 1 }, update: { color: '#1a1a1a' }, t2: 1.5,
    after: ({ c }) => {
      const S = c.layer(1);
      const bar = (t) => S.property('ADBE Root Vectors Group').property('Top').property('ADBE Vectors Group').property('Bar').property('ADBE Vector Rect Size')._post(t);
      check(near(bar(0)[1], 0) && near(bar(2)[1], (1080 - 1920 / 2.39) / 2, 0.5), () => 'bars slide in to 2.39:1 ' + r2([bar(0), bar(2)]));
    }
  });

  // ---------------------------------------------------------------- depth: reflections, shadows, outlines
  const mirrorOf = (c, L, tag) => c._layers.find((H) => H.comment === 'saasflow:' + tag && H.parent === L);
  // where a point of the layer's own space lands in the comp, through the copy's flip (2D, no rotation)
  const viaCopy = (ae, D, p, t) => ae.toComp(D, p, t);
  toolTest('reflection', {
    sel: (s) => [s.cards[0], s.en], params: { opacity: 50, gap: 10 }, update: { side: 'top', stretch: 80 }, animated: false, created: 2,
    after: ({ s, c, ae }) => {
      const L = s.cards[0], D = mirrorOf(c, L, 'reflect');
      if (!check(D, 'a reflection copy parented to the card')) { return; }
      check(D.index === L.index + 1, 'the copy sits right under its layer');
      // the card's bottom edge (layer y = 110) maps 10 px below itself; the top edge (y = -110) lands 220 px further down
      const bot = viaCopy(ae, D, [0, 110], 0), top = viaCopy(ae, D, [0, -110], 0);
      check(near(bot, [480, 760 + 110 + 10], 0.6) && near(top, [480, 760 + 110 + 10 + 220], 0.6), () => 'flipped below ' + r2([bot, top]));
      check(near(prop(D, 'ADBE Opacity')._post(0), 50), 'opacity');
      const fade = D.property('ADBE Mask Parade').property('Reflection - Fade');
      check(fade && near(fade.property('ADBE Mask Feather')._post(0)[1], 220 * 0.6, 0.6), 'the fade covers 60 % of the height');
    },
    afterUpdate: ({ s, c, ae }) => {
      const D = mirrorOf(c, s.cards[0], 'reflect');
      const top = viaCopy(ae, D, [0, -110], 0), bot = viaCopy(ae, D, [0, 110], 0);
      check(near(top, [480, 760 - 110 - 10], 0.6) && near(bot, [480, 760 - 110 - 10 - 220 * 0.8], 0.6), () => 'flipped above, stretched ' + r2([top, bot]));
    }
  });
  test('reflection: shadow only, on a 3D layer, follows the layer and its glow', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c, L = s.cards[1];
    L.threeDLayer = true;
    c.select([L]);
    check(call('apply', 'glow', '{}').ok, 'glow');
    const r = call('apply', 'reflection', asciiJSON({ mode: 'shadow', skew: 20 }));
    if (!check(r.ok, () => 'apply ' + JSON.stringify(r))) { return; }
    const D = mirrorOf(c, L, 'reflect');
    syntaxAll(c, 'shadow');
    evalAll(c, 'shadow');
    check(D && D.threeDLayer, 'the copy is 3D too');
    check(near(fxOf(D, 'Reflection - Fill FX').property('ADBE Fill-0005')._post(0), 1, 0.001), 'shadow only: filled');
    const gr = fxOf(D, 'Glow - Radius');
    check(fxOf(D, 'Glow - Pass 1') && gr && /parent\.effect/.test(gr.property(1).expression), 'the glow is carried into the copy and follows the layer');
    const scl = prop(D, 'ADBE Scale')._post(0);
    check(scl.length === 3 && scl[1] < 0, () => '3D scale ' + r2(scl));
    // a rig added after the reflection is carried into it too
    c.select([L]);
    check(call('apply', 'gradient', '{}').ok, 'gradient');
    const D2 = mirrorOf(c, L, 'reflect');
    check(D2 && D2 !== D, 'the reflection was rebuilt');
    // selecting the copy links the panel to the layer's rig
    c.select([D2]);
    check(call('read', 'reflection').found, 'reading through the copy');
    c.select([L]);
    check(call('remove', 'reflection').ok && !mirrorOf(c, L, 'reflect'), 'removed');
  });
  toolTest('waterReflect', { sel: (s) => [s.en], params: { waveHeight: 8 }, update: { turbulence: 20 }, created: 1, t2: 1.3 });
  toolTest('castShadow', {
    sel: (s) => [s.cards[2]], params: { angle: 30, length: 50 }, update: { fade: 60 }, created: 1, animated: false,
    after: ({ s, c }) => {
      const D = mirrorOf(c, s.cards[2], 'castShadow');
      check(D && near(fxOf(D, 'Cast Shadow - Skew FX').property('ADBE Geometry2-0005')._post(0), 30), 'skewed by the light');
      check(near(prop(D, 'ADBE Scale')._post(0)[1], -50), 'flattened to half');
    }
  });
  toolTest('longShadow', {
    sel: (s) => [s.en], params: { length: 510 }, update: { angle: 90 }, created: 1, animated: false,
    after: ({ s, c }) => {
      const D = mirrorOf(c, s.en, 'longShadow');
      check(D && near(fxOf(D, 'Long Shadow - Step 8').property('ADBE Drop Shadow-0004')._post(0), 256), 'the last step is half the length');
    }
  });
  toolTest('contactShadow', {
    sel: (s) => [s.cards[0]], params: { floor: 30, opacity: 60 }, update: { width: 120 }, created: 1, animated: false,
    after: ({ s, c }) => {
      const H = c._layers.find((x) => x.comment === 'saasflow:contactShadow');
      if (!check(H, 'a contact shadow layer')) { return; }
      const pos = prop(H, 'ADBE Position')._post(0), op0 = prop(H, 'ADBE Opacity')._post(0);
      check(near(pos, [480, 900], 0.6), () => 'under the card, 30 px below its bottom ' + r2(pos));
      // the card lifts: the shadow stays on the floor, smaller and fainter
      prop(s.cards[0], 'ADBE Position').setValue([480, 500]);
      check(near(prop(H, 'ADBE Position')._post(0)[1], 900) && prop(H, 'ADBE Opacity')._post(0) < op0 * 0.8, 'fainter as the card lifts');
      prop(s.cards[0], 'ADBE Position').setValue([480, 760]);
    }
  });
  toolTest('outline', {
    sel: (s) => [s.en, s.cards[1]], params: { width: 8, glow: 60 }, update: { color: '#22d3ee' }, created: 2, animated: false,
    after: ({ s, c }) => {
      const D = mirrorOf(c, s.en, 'outline');
      check(D && near(fxOf(D, 'Outline - Grow FX').property('ADBE Minimax-0002')._post(0), 8), 'grown by the width');
    }
  });
  toolTest('dashedBorder', {
    sel: (s) => [s.cards[1]], params: { padding: 20, dash: 12 }, update: { speed: 80 }, created: 1,
    after: ({ s, c }) => {
      const H = c._layers.find((x) => x.comment === 'saasflow:dashedBorder');
      const box = H.property('ADBE Root Vectors Group').property('Border').property('ADBE Vectors Group').property('Box');
      check(near(box.property('ADBE Vector Rect Size')._post(0), [400, 260]), 'card plus padding');
      const trim = H.property('ADBE Root Vectors Group').property('Border').property('ADBE Vectors Group').property('Trim').property('ADBE Vector Trim End');
      check(trim._post(0) < 1 && near(trim._post(2), 100), 'draws itself on');
    }
  });

  // ---------------------------------------------------------------- glass & materials
  const linked = (c, tag, L) => c._layers.find((H) => H.comment === 'saasflow:' + tag && fxOf(H, 'SaaSFlow Link').property(1)._ref === L);
  toolTest('liquidGlass', {
    sel: (s) => [s.en, s.cards[1]], params: { refraction: 60, frost: 14, edgeLight: 140 }, update: { tintAmount: 30, lens: 'concave' }, created: 4, animated: false,
    after: ({ s, c, ae, call }) => {
      for (const L of [s.en, s.cards[1]]) {
        const E = mirrorOf(c, L, 'liquidGlass'), A = linked(c, 'liquidGlassFx', L);
        if (!check(E && A, `${L._name}: a surface and a glass body`)) { continue; }
        check(E.blendingMode === BlendingMode.SCREEN && E.enabled, `${L._name}: the surface screens its rims`);
        check(A.trackMatteLayer === E && A.adjustmentLayer, `${L._name}: the body is an adjustment layer matted by the surface`);
        check(c._layers.indexOf(E) < c._layers.indexOf(A) && c._layers.indexOf(A) < c._layers.indexOf(L), `${L._name}: surface, body, then the layer`);
        check(near(at(L, 'Liquid Glass - Hide FX', 'ADBE Geometry2-0008', 1), 0) && near(prop(L, 'ADBE Opacity')._post(1), 100), `${L._name}: the layer steps aside, its opacity untouched`);
        check(near(prop(E, 'ADBE Opacity')._post(1), 100) && near(prop(A, 'ADBE Opacity')._post(1), 100), `${L._name}: glass on`);
        const r = L.sourceRectAtTime(1), ctr = ae.toComp(L, [r.left + r.width / 2, r.top + r.height / 2], 1);
        check(near(at(A, 'Liquid Glass - Refract FX', 'ADBE Bulge-0003', 1), [ctr[0], ctr[1]], 0.6), () => `${L._name}: lens on the layer ${r2(at(A, 'Liquid Glass - Refract FX', 'ADBE Bulge-0003', 1))} vs ${r2(ctr)}`);
        check(near(at(A, 'Liquid Glass - Refract FX', 'ADBE Bulge-0001', 1), r.width / 2 * 1.1, 0.6), `${L._name}: lens as wide as the layer`);
        check(near(at(A, 'Liquid Glass - Frost FX', 'ADBE Gaussian Blur 2-0001', 1), 14), `${L._name}: frost`);
        check(at(A, 'Liquid Glass - Refract FX', 'ADBE Bulge-0004', 1) > 1, `${L._name}: convex lens`);
      }
      // switched off: the layer comes back, the glass goes
      c.select([s.cards[1]]);
      call('update', 'liquidGlass', '{"enabled": false}');
      const L = s.cards[1], E = mirrorOf(c, L, 'liquidGlass'), A = linked(c, 'liquidGlassFx', L);
      check(near(at(L, 'Liquid Glass - Hide FX', 'ADBE Geometry2-0008', 1), 100) && near(prop(E, 'ADBE Opacity')._post(1), 0) && near(prop(A, 'ADBE Opacity')._post(1), 0), 'off: the layer as it was');
      call('update', 'liquidGlass', '{"enabled": true}');
      c.select([s.en, s.cards[1]]);
    },
    afterUpdate: ({ s, c }) => {
      const A = linked(c, 'liquidGlassFx', s.en);
      check(at(A, 'Liquid Glass - Refract FX', 'ADBE Bulge-0004', 1) < -1, 'concave lens after update');
    }
  });
  test('liquid glass: a 3D layer seen through a turned camera', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c, L = s.cards[1];
    const cam = new (ae.globals.CameraLayer)(c, 'camera', 'Camera 1');
    c._layers.unshift(cam);
    L.threeDLayer = true;
    prop(L, 'ADBE Rotate Y').setValue(35);
    prop(L, 'ADBE Position').setValue([960, 600, 300]);
    c.select([L]);
    check(call('apply', 'liquidGlass', '{}').ok, 'applied');
    evalAll(c, '3D glass');
    const A = linked(c, 'liquidGlassFx', L), E = mirrorOf(c, L, 'liquidGlass');
    check(E && E.threeDLayer, 'the surface is 3D like the layer');
    const r = L.sourceRectAtTime(1), ctr = ae.toComp(L, [r.left + r.width / 2, r.top + r.height / 2], 1);
    check(near(at(A, 'Liquid Glass - Refract FX', 'ADBE Bulge-0003', 1), [ctr[0], ctr[1]], 0.6), 'the lens sits where the camera sees the layer');
    const rx = at(A, 'Liquid Glass - Refract FX', 'ADBE Bulge-0001', 1), w2 = ae.toComp(L, [r.left, r.top + r.height / 2], 1), w3 = ae.toComp(L, [r.left + r.width, r.top + r.height / 2], 1);
    check(rx < r.width / 2 * 1.1 - 5, () => `turned away: the lens narrows with it (radius ${r2(rx)}, flat ${r.width / 2 * 1.1}, edges ${r2(w2)} ${r2(w3)})`);
  });
  toolTest('chrome', {
    sel: (s) => [s.en, s.cards[0]], params: { metal: 'gold', bevel: 8 }, update: { metal: 'custom', colorA: '#ffffff', colorB: '#000000' },
    after: ({ s }) => {
      const L = s.en, hi = at(L, 'Chrome - Metal FX', 'CC Toner-0002', 1), mid = at(L, 'Chrome - Metal FX', 'CC Toner-0004', 1);
      check(near(hi, [1, 233 / 255, 163 / 255, 1], 0.01) && near(mid, [122 / 255, 74 / 255, 6 / 255, 1], 0.01), () => 'gold palette ' + r2(hi) + ' ' + r2(mid));
      check(at(L, 'Chrome - Metal FX', 'CC Toner-0001', 1) === 3, 'five tones');
      const a = at(L, 'Chrome - Shine FX', 'CC Light Sweep-0001', 0.5), b = at(L, 'Chrome - Shine FX', 'CC Light Sweep-0001', 1.5);
      check(Math.abs(a[0] - b[0]) > 5, 'the shine sweeps');
    },
    afterUpdate: ({ s }) => {
      check(near(at(s.en, 'Chrome - Metal FX', 'CC Toner-0004', 1), [0, 0, 0, 1], 0.01) && near(at(s.en, 'Chrome - Metal FX', 'CC Toner-0006', 1), [1, 1, 1, 1], 0.01), 'custom: light and dark');
    }
  });

  // ---------------------------------------------------------------- effect stack
  const fxNames = (L) => { const g = L.property('ADBE Effect Parade'), out = []; for (let i = 1; i <= g.numProperties; i++) { out.push(g.property(i).name); } return out; };
  const firstOf = (names, re) => names.findIndex((n) => re.test(n));
  test('effect order: shadow then glow, reordered so the glow lights the text only', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c, L = s.en;
    c.select([L]);
    check(call('apply', 'shadow', '{}').ok && call('apply', 'glow', '{}').ok, 'shadow + glow');
    const g = L.property('ADBE Effect Parade');
    const user = g.addProperty('ADBE Gaussian Blur 2');
    user.name = 'My Blur';
    let names = fxNames(L);
    check(firstOf(names, /^Shadow - /) < firstOf(names, /^Glow - Pass/), 'applied in that order');
    const q = call('query', 'effectOrder', '{}');
    if (!check(q.ok && q.blocks, () => 'query ' + JSON.stringify(q))) { return; }
    check(q.blocks.map((b) => b.key).join() === 'rig:shadow,rig:glow,fx:' + names.indexOf('My Blur') + 1 || q.blocks.length === 3, () => 'blocks ' + JSON.stringify(q.blocks));
    check(q.blocks.some((b) => b.rig === 'glow' && b.n === 4) && q.blocks.some((b) => b.title === 'My Blur'), () => 'rig blocks count their effects ' + JSON.stringify(q.blocks));
    // the panel's order: glow first, then the shadow, then the user's blur
    const order = ['rig:glow', 'rig:shadow', q.blocks.find((b) => b.title === 'My Blur').key];
    const r = call('apply', 'effectOrder', asciiJSON({ op: 'move', order }));
    check(r.ok && r.n === 1, () => 'moved ' + JSON.stringify(r));
    names = fxNames(L);
    check(firstOf(names, /^Glow - Pass/) < firstOf(names, /^Shadow - /) && names.indexOf('My Blur') === names.length - 1, () => 'new order ' + names.join(' | '));
    // each rig moves as one block: its header and controls stay above its own effects, and the rigs still work
    check(names.indexOf('SaaSFlow | Glow') < firstOf(names, /^Glow - Pass/) && names.indexOf('SaaSFlow | Shadow') < firstOf(names, /^Shadow - (?!.*(Opacity|Angle|Distance|Softness|Color|Ambient))/), () => 'blocks ' + names.join(' | '));
    syntaxAll(c, 'reordered');
    evalAll(c, 'reordered');
    c.select([L]);
    check(call('read', 'glow').found && call('read', 'shadow').found, 'both rigs still found');
    // auto: glow (40) before blur (50) before shadow (60)
    call('apply', 'effectOrder', asciiJSON({ op: 'move', order: [order[2], 'rig:shadow', 'rig:glow'] }));
    check(call('apply', 'effectOrder', '{"op": "auto"}').ok, 'auto');
    names = fxNames(L);
    check(firstOf(names, /^Glow - Pass/) < names.indexOf('My Blur') && names.indexOf('My Blur') < firstOf(names, /^Shadow - /), () => 'natural order ' + names.join(' | '));
    check(call('apply', 'effectOrder', '{"op": "auto"}').msgKey === 'stack.same', 'nothing to move the second time');
  });
  test('copy rigs and clean up', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    c.select([s.cards[0]]);
    call('apply', 'glow', asciiJSON({ radius: 77 }));
    call('apply', 'float', '{}');
    call('apply', 'reflection', '{}');
    const n0 = c.numLayers;
    c.select([s.cards[0], s.cards[1], s.cards[2]]);
    const r = call('apply', 'copyRig', '{}');
    check(r.ok && r.n === 2, () => 'copied ' + JSON.stringify(r));
    c.select([s.cards[2]]);
    check(call('read', 'glow').values.radius === 77 && call('read', 'float').found && call('read', 'reflection').found, 'same rigs with the same values');
    check(c.numLayers === n0 + 2, 'each copy got its own reflection');
    syntaxAll(c, 'copied');
    evalAll(c, 'copied');
    c.select([s.cards[0], s.cards[1], s.cards[2]]);
    const cl = call('apply', 'cleanup', '{}');
    check(cl.ok && cl.n === 3 && c.numLayers === n0 - 1, () => 'cleaned ' + JSON.stringify(cl) + ' layers ' + c.numLayers);
    c.select([s.cards[1]]);
    check(!call('read', 'glow').found && !call('read', 'float').found, 'nothing left');
  });

  // ---------------------------------------------------------------- creators in a 3D scene
  test('creators: a 3D scene with a camera, a 3D selection, re-apply in place', () => {
    for (const id of Object.keys(CREATORS2)) {
      const { ae, call } = boot();
      const s = scene(ae), c = s.c;
      const cam = new (ae.globals.CameraLayer)(c, 'camera', 'Camera 1');
      c._layers.unshift(cam);
      for (const L of [...s.cards, s.en, s.img]) { L.threeDLayer = true; }
      const before = statics(c), n0 = c.numLayers;
      c.select([cam, s.cards[0], s.en]);
      const defs = call('defs');
      const r = call('apply', id, asciiJSON(defaultsOf(defs[id])));
      if (!check(r.ok, () => `${id}: apply ${JSON.stringify(r)}`)) { continue; }
      check(c.numLayers === n0 + CREATORS2[id], () => `${id}: made ${c.numLayers - n0} layers`);
      syntaxAll(c, id);
      evalAll(c, id);
      // applying again with the rig's layer selected rebuilds it in place
      c.select([c.layer(1)]);
      const r2b = call('apply', id, '{}');
      check(r2b.ok && c.numLayers === n0 + CREATORS2[id], () => `${id}: re-apply made ${c.numLayers - n0} layers ${JSON.stringify(r2b)}`);
      evalAll(c, id + ' again');
      c.select([c.layer(1)]);
      check(call('remove', id).ok, `${id}: remove`);
      check(c.numLayers === n0, () => `${id}: ${c.numLayers - n0} layers left`);
      const d = diffStatics(before, statics(c));
      check(d.length === 0, () => `${id}: not clean:\n      ` + d.slice(0, 6).join('\n      '));
    }
  });
}
