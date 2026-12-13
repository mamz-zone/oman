// SaaSFlow 2.0 tool tests. run.mjs imports the lists below into its shared tests (awkward layers, lone text and
// shape layers, mid-timeline layers) and calls register() with its helpers for the per-tool tests.

// layer rigs: every one must work on 3D, separated and parented layers and on a lone text or shape layer
export const LAYER2 = ['glow', 'lightRays', 'kenBurns', 'reflection', 'waterReflect', 'castShadow', 'longShadow', 'contactShadow', 'outline', 'dashedBorder',
  'liquidGlass', 'chrome', 'proGradient', 'gradientMap', 'hueCycle', 'colorPop', 'posterize', 'motionStreak', 'focusPull', 'ripple', 'waveWarp', 'bulge',
  'twirl', 'heatHaze', 'kaleido', 'mirror', 'fisheye', 'polarWarp'];
// rigs that only take text layers
export const TEXT2 = [];
// mid-timeline specs (layers trimmed or slid to 4-9 s)
export const TIMED2 = {
  glow: { sel: (s) => [s.en], still: true }, lightRays: { sel: (s) => [s.img], still: true }, kenBurns: { sel: (s) => [s.img] },
  reflection: { sel: (s) => [s.en, s.cards[0]], still: true }, waterReflect: { sel: (s) => [s.cards[1]], loop: true }, castShadow: { sel: (s) => [s.cards[2]], still: true },
  longShadow: { sel: (s) => [s.en], still: true }, contactShadow: { sel: (s) => [s.cards[0]], still: true }, outline: { sel: (s) => [s.en], still: true },
  dashedBorder: { sel: (s) => [s.cards[1]] },
  liquidGlass: { sel: (s) => [s.en, s.cards[1]], still: true }, chrome: { sel: (s) => [s.en], loop: true },
  proGradient: { sel: (s) => [s.en, s.cards[0]], still: true }, gradientMap: { sel: (s) => [s.img], still: true }, hueCycle: { sel: (s) => [s.cards[1]] },
  colorPop: { sel: (s) => [s.img], still: true }, posterize: { sel: (s) => [s.img], still: true }, motionStreak: { sel: (s) => [s.cards[0]], still: true },
  focusPull: { sel: (s) => [s.en] }, ripple: { sel: (s) => [s.img], still: true }, waveWarp: { sel: (s) => [s.en], loop: true },
  bulge: { sel: (s) => [s.img], still: true }, twirl: { sel: (s) => [s.cards[2]], still: true }, heatHaze: { sel: (s) => [s.img], loop: true },
  kaleido: { sel: (s) => [s.img], loop: true }, mirror: { sel: (s) => [s.img], still: true }, fisheye: { sel: (s) => [s.img], still: true },
  polarWarp: { sel: (s) => [s.cards[1]], still: true }
};
// rigs that make their own layer; layers = how many layers one apply makes
// looks that, with layers selected, make one rig per layer cut to it (track matte)
export const MATTE_LOOKS = ['filmGrain', 'vhs', 'crt'];
export const CREATORS2 = {
  bloom: 1, lensFlare: 1, camShake: 1, handheld: 1, earthquake: 1, impactShake: 1, shakeFlash: 1, shakeLens: 1, beatShake: 1,
  camRig: 2, orbitCam: 2, dollyZoom: 2, vignette: 1, letterbox: 1,
  colorGrade: 1, filmGrain: 1, vhs: 2, crt: 2, tiltShift: 1, zoomBurst: 1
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
        // Composite Original 2: the layer goes behind its glow, the light shows over it (self check 10)
        check(at(L, 'Glow - Pass 1', 'ADBE Glo2-0005', 0) === 2 && at(L, 'Glow - Pass 3', 'ADBE Glo2-0005', 0) === 2, `${L._name}: glow on top`);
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
  // Composite Original as self check 10 measured it: 1 keeps the layer on top (the glow only round it), 2 puts the
  // glow over the layer, 3 is the glow alone. Glow only keeps the layer under its wider passes
  test('glow: behind, on top, glow only', () => {
    for (const [mode, want] of [['behind', [1, 1, 1]], ['top', [2, 2, 2]], ['only', [3, 2, 2]]]) {
      const { ae, call } = boot();
      const s = scene(ae), c = s.c, L = s.cards[0];
      c.select([L]);
      check(call('apply', 'glow', asciiJSON({ composite: mode, passes: 3 })).ok, mode + ' apply');
      const got = [1, 2, 3].map((i) => at(L, 'Glow - Pass ' + i, 'ADBE Glo2-0005', 0.5));
      check(JSON.stringify(got) === JSON.stringify(want), () => `${mode}: ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
    }
  });
  test('glow: in your colours it comes from the shape, in the layer\'s own from its colours', () => {
    // Glow Based On: 1 alpha, 2 colour. A tinted glow taking its strength from the colours left a purple or blue
    // card almost without any (self check 11): Auto takes the shape for Tint and Two Colors
    for (const [p, want] of [[{}, 1], [{ colors: 'ab' }, 1], [{ colors: 'original' }, 2], [{ basedOn: 'color' }, 2], [{ basedOn: 'alpha', colors: 'original' }, 1]]) {
      const { ae, call } = boot();
      const s = scene(ae), c = s.c, L = s.cards[0];
      c.select([L]);
      check(call('apply', 'glow', asciiJSON(p)).ok, JSON.stringify(p) + ' apply');
      const got = [1, 2, 3].map((i) => at(L, 'Glow - Pass ' + i, 'ADBE Glo2-0001', 0.5));
      check(got.every((v) => v === want), () => `${JSON.stringify(p)}: ${JSON.stringify(got)}, want ${want}`);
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
    after: ({ s }) => {
      check(fxOf(s.img, 'Light Rays - Rays FX'), 'CC Light Rays added');
      // only what lies within the radius streams out, away from the centre: a small source in the layer makes
      // beams (2.1.0), one over the whole layer smears it (self checks 10 to 12). The source a third of the way
      // down the middle (1200 x 700 here: at [600, 210]), 20% of the short side across (140)
      check(near(at(s.img, 'Light Rays - Rays FX', 'CC Light Rays-0002', 0), [600, 210], 0.01), () => 'the source in the layer ' + r2(at(s.img, 'Light Rays - Rays FX', 'CC Light Rays-0002', 0)));
      check(near(at(s.img, 'Light Rays - Rays FX', 'CC Light Rays-0003', 0), 140, 0.01), () => 'a small source ' + r2(at(s.img, 'Light Rays - Rays FX', 'CC Light Rays-0003', 0)));
    }
  });
  test('light rays: on a text the source is a fifth of its height, scaled with the layer', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    s.en.property('ADBE Transform Group').property('ADBE Scale').setValue([200, 200]);
    c.select([s.en]);
    check(call('apply', 'lightRays', '{}').ok, 'applied');
    const rc = s.en.sourceRectAtTime(0), r = at(s.en, 'Light Rays - Rays FX', 'CC Light Rays-0003', 0);
    check(near(r, Math.min(rc.width, rc.height) * 0.2 * 2, 0.01), () => 'radius ' + r2(r) + ' for a box ' + r2([rc.width, rc.height]));
    check(near(at(s.en, 'Light Rays - Rays FX', 'CC Light Rays-0001', 0), 180, 0.01), 'beams across the frame (180%)');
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
      const f0 = at(A, 'Shake Flash - Flash FX', 'ADBE Tint-0003', 0.01), f1 = at(A, 'Shake Flash - Flash FX', 'ADBE Tint-0003', 1);
      check(f0 > f1 * 5 && f0 > 50, () => `the flash fades ${r2([f0, f1])}`);
      check(fxOf(A, 'Shake Flash - Flash FX').matchName === 'ADBE Tint', 'the flash is a Tint, not a Fill that fades the frame');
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
  const fxList = (X) => { const g = X.property('ADBE Effect Parade'), out = []; for (let i = 1; i <= g.numProperties; i++) { out.push(g.property(i).name); } return out; };
  const lastFx = (X) => { const n = fxList(X); return n[n.length - 1]; };
  // where a point of the layer's own space lands in the comp, through the copy's flip: its transform, then on
  // text and shape layers (effects in comp space) its Flip FX (Transform effect: scale about the anchor, skew,
  // turn, then to the position). The skew as After Effects 2027 draws it (self check 2.0.7): a point moves
  // across the Skew Axis by tan(Skew) times its distance along it, so at axis 0 it moves up and down
  const flipFx = (D) => D.property('ADBE Effect Parade')._kids.find((e) => /Flip FX$/.test(e._name));
  const skewed = (x, y, sk, ax) => {
    const k = Math.tan(sk * Math.PI / 180), b = ax * Math.PI / 180, u = x * Math.cos(b) + y * Math.sin(b);
    return [x - k * u * Math.sin(b), y + k * u * Math.cos(b)];
  };
  const viaCopy = (ae, D, p, t) => {
    const q = ae.toComp(D, p, t).slice(0, 2), fl = flipFx(D);
    if (!fl || D.threeDLayer) { return q; }
    const g = (k) => fl.property('ADBE Geometry2-' + k)._post(t);
    const A = g('0001'), P = g('0002'), sh = g('0003') / 100, sw = g('0004') / 100, a = g('0007') * Math.PI / 180;
    const [x, y] = skewed((q[0] - A[0]) * sw, (q[1] - A[1]) * sh, g('0005'), g('0006'));
    return [P[0] + x * Math.cos(a) - y * Math.sin(a), P[1] + x * Math.sin(a) + y * Math.cos(a)];
  };
  // footage and solids: the Skew FX in the layer's own space, then the copy's flipped transform
  const viaSkewFx = (ae, D, p, t) => {
    const e = D.property('ADBE Effect Parade')._kids.find((x) => /Skew FX$/.test(x._name));
    let v = p;
    if (e) {
      const g = (k) => e.property('ADBE Geometry2-' + k)._post(t), A = g('0001'), P = g('0002');
      const [x, y] = skewed(p[0] - A[0], p[1] - A[1], g('0005'), g('0006'));
      v = [P[0] + x, P[1] + y];
    }
    return ae.toComp(D, v, t).slice(0, 2);
  };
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
    check(near(fxOf(D, 'Reflection - Tint FX').property('ADBE Tint-0003')._post(0), 100, 0.01), 'shadow only: filled');
    const gr = fxOf(D, 'Glow - Radius');
    check(fxOf(D, 'Glow - Pass 1') && gr && /parent\.effect/.test(gr.property(1).expression), 'the glow is carried into the copy and follows the layer');
    // a shape layer: flipped by its Flip FX, not by a negative layer scale (After Effects drew nothing of that)
    const fl = flipFx(D);
    check(fl && fl.property('ADBE Geometry2-0003')._post(0) < 0 && prop(D, 'ADBE Scale')._post(0)[1] > 0, 'flipped by the Flip FX');
    // the flip is the copy's last effect: the glow, fill and blur work where the layer is, then it is flipped
    check(lastFx(D) === 'Reflection - Flip FX' && fxList(D).indexOf('Glow - Pass 1') < fxList(D).indexOf('Reflection - Tint FX'), () => 'the flip comes last: ' + fxList(D).join(', '));
    // a rig added after the reflection is carried into it too
    c.select([L]);
    check(call('apply', 'gradient', '{}').ok, 'gradient');
    const D2 = mirrorOf(c, L, 'reflect');
    check(D2 && D2 !== D, 'the reflection was rebuilt');
    check(D2 && lastFx(D2) === 'Reflection - Flip FX', () => 'rebuilt: the flip still comes last: ' + (D2 ? fxList(D2).join(', ') : ''));
    // selecting the copy links the panel to the layer's rig
    c.select([D2]);
    check(call('read', 'reflection').found, 'reading through the copy');
    c.select([L]);
    check(call('remove', 'reflection').ok && !mirrorOf(c, L, 'reflect'), 'removed');
  });
  // self check 2.0.6: Fill's Opacity was 0-1 to scripts and 0-100 to expressions, so 100% came out as 1%.
  // A percentage a rig writes must come out right whatever unit After Effects gives its expressions
  test('percentages come out right whatever unit expressions see them in', () => {
    // [name, units, a full Drop Shadow Opacity and a full Amount to Tint as scripts read them]
    const worlds = [
      ['as the mock keeps them', {}, 255, 100],
      ['0-1 to scripts, 0-100 to expressions', { 'ADBE Drop Shadow-0002': { max: 1, value: 0.5, escale: 100 }, 'ADBE Tint-0003': { max: 1, value: 1, escale: 100 } }, 1, 1],
      ['0-255 to scripts, 0-100 to expressions', { 'ADBE Drop Shadow-0002': { max: 255, value: 127.5, escale: 100 / 255 } }, 255, 100],
      ['0-100 to scripts, 0-1 to expressions', { 'ADBE Drop Shadow-0002': { max: 100, value: 50, escale: 0.01 }, 'ADBE Tint-0003': { max: 100, value: 100, escale: 0.01 } }, 100, 100]
    ];
    const anyFx = (c, name) => { for (const L of c._layers) { const e = !L._removed && L.property('ADBE Effect Parade').property(name); if (e) { return e; } } return null; };
    for (const [name, units, dsFull, tFull] of worlds) {
      const { ae, call } = boot({ units });
      const s = scene(ae), c = s.c;
      c.select([s.en]);
      check(call('apply', 'longShadow', '{}').ok, `${name}: long shadow`);
      const ds = [1, 8].map((i) => anyFx(c, 'Long Shadow - Step ' + i).property('ADBE Drop Shadow-0002')._post(0));
      check(near(ds[0], dsFull, dsFull * 1e-4) && near(ds[1], dsFull, dsFull * 1e-4), () => `${name}: each step at full opacity ${r2(ds)} vs ${dsFull}`);
      c.select([s.cards[0]]);
      check(call('apply', 'reflection', asciiJSON({ mode: 'tint', tint: 35 })).ok, `${name}: tinted reflection`);
      const D = mirrorOf(c, s.cards[0], 'reflect'), ti = D && fxOf(D, 'Reflection - Tint FX');
      check(ti && ti.matchName === 'ADBE Tint' && near(ti.property('ADBE Tint-0003')._post(0), 0.35 * tFull, tFull * 1e-4), () => `${name}: tinted 35% ${ti ? r2(ti.property('ADBE Tint-0003')._post(0)) : 'no tint'}`);
      check(call('update', 'reflection', asciiJSON({ mode: 'full' })).ok, `${name}: update`);
      const D2 = mirrorOf(c, s.cards[0], 'reflect'), t2 = D2 && fxOf(D2, 'Reflection - Tint FX');
      check(t2 && near(t2.property('ADBE Tint-0003')._post(0), 0, 1e-6), `${name}: a full reflection is not tinted`);
      c.select([s.cards[1]]);
      check(call('apply', 'liquidGlass', '{}').ok, `${name}: liquid glass`);
      const gt = anyFx(c, 'Liquid Glass - Tint FX');
      check(gt && gt.matchName === 'ADBE Tint' && near(gt.property('ADBE Tint-0003')._post(0), 0.18 * tFull, tFull * 1e-4), () => `${name}: the glass tinted 18% ${gt ? r2(gt.property('ADBE Tint-0003')._post(0)) : 'no tint'}`);
      check(!ae.log.exprSet.some((x) => x.prop.matchName === 'ADBE Fill-0005'), `${name}: no Fill Opacity wired`);
    }
  });
  test('a menu After Effects turned into a pseudo effect is still a control', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c, L = s.en;
    c.select([L]);
    check(call('apply', 'proGradient', '{}').ok, 'pro gradient');
    const dd = fxOf(L, 'Pro Gradient - Shape');
    check(dd && /^Pseudo\//.test(dd.matchName), () => 'the menu is a pseudo effect, as in After Effects 2027: ' + (dd && dd.matchName));
    c.select([L]);
    check(call('apply', 'reflection', '{}').ok, 'reflection');
    const D = mirrorOf(c, L, 'reflect'), dc = D && fxOf(D, 'Pro Gradient - Shape');
    check(dc && /parent\.effect\("Pro Gradient - Shape"\)/.test(dc.property(1).expression), "the copy's menu follows the layer's");
    c.select([L]);
    check(call('apply', 'liquidGlass', '{}').ok, 'glass');
    const E = mirrorOf(c, L, 'liquidGlass');
    check(E && fxOf(E, 'Pro Gradient - Shape') && !fxOf(E, 'Pro Gradient - Ramp FX'), 'the glass surface keeps the controls, not the looks');
  });
  toolTest('waterReflect', {
    sel: (s) => [s.en], params: { waveHeight: 8 }, update: { turbulence: 20 }, created: 1, t2: 1.3,
    after: ({ s, c }) => {
      const D = mirrorOf(c, s.en, 'waterReflect'), n = D ? fxList(D) : [];
      check(D && lastFx(D) === 'Water - Flip FX' && n.indexOf('Water - Waves FX') >= 0 && n.indexOf('Water - Ripple FX') >= 0, () => 'the flip after the waves: ' + n.join(', '));
    }
  });
  toolTest('castShadow', {
    sel: (s) => [s.cards[2]], params: { angle: 30, length: 50 }, update: { fade: 60 }, created: 1, animated: false,
    after: ({ s, c }) => {
      const D = mirrorOf(c, s.cards[2], 'castShadow');
      const F = fxOf(D, 'Cast Shadow - Flip FX');
      check(D && F && near(F.property('ADBE Geometry2-0005')._post(0), 30) && near(F.property('ADBE Geometry2-0006')._post(0), 90), 'skewed by the light, across a vertical axis');
      check(near(F.property('ADBE Geometry2-0003')._post(0), -50), 'flattened to half');
      check(lastFx(D) === 'Cast Shadow - Flip FX', () => 'the flip comes last: ' + fxList(D).join(', '));
    }
  });
  // self check 2.0.7: at Skew Axis 0 After Effects moved the shadow's columns up and down, so it stood on end
  // as a diagonal. It lies on the floor and leans: its far end (the layer's top) half the height below the
  // floor and tan(30) of that to the left, as the panel preview draws it, on shapes, text and footage alike
  test('cast shadow: lies on the floor and leans the way the preview does, on shapes, text and footage', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    for (const L of [s.cards[2], s.en, s.img]) {
      c.select([L]);
      const r = call('apply', 'castShadow', asciiJSON({ angle: 30, length: 50, gap: 0 }));
      if (!check(r.ok, () => `${L._name}: apply ${JSON.stringify(r)}`)) { continue; }
      const D = mirrorOf(c, L, 'castShadow'), R = L.sourceRectAtTime(0, false), mx = R.left + R.width / 2;
      const via = flipFx(D) ? viaCopy : viaSkewFx;
      const base = ae.toComp(L, [mx, R.top + R.height], 0).slice(0, 2), top = ae.toComp(L, [mx, R.top], 0).slice(0, 2);
      const h = Math.hypot(top[0] - base[0], top[1] - base[1]);
      const near0 = via(ae, D, [mx, R.top + R.height], 0), far0 = via(ae, D, [mx, R.top], 0);
      check(near(near0, base, 0.6), () => `${L._name}: the shadow starts at the layer's foot ${r2(near0)} vs ${r2(base)}`);
      const want = [base[0] - h * 0.5 * Math.tan(30 * Math.PI / 180), base[1] + h * 0.5];
      check(near(far0, want, 0.8), () => `${L._name}: its far end ${r2(far0)}, wanted ${r2(want)} (on the floor, leaning left)`);
      // a point beside the foot stays on the floor line: nothing stands on end
      const side = via(ae, D, [R.left, R.top + R.height], 0), sideB = ae.toComp(L, [R.left, R.top + R.height], 0).slice(0, 2);
      check(near(side, sideB, 0.6), () => `${L._name}: the foot's left end stays on the floor ${r2(side)} vs ${r2(sideB)}`);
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
      check(D && fxOf(D, 'Outline - Grow FX').property('ADBE Minimax-0003')._post(0) === 2, 'grows the alpha (Channel: Alpha and Color)');
    }
  });
  // every mirror copy sits exactly over its layer: a moved, scaled, rotated text layer that starts mid-timeline,
  // with the playhead far from the comp start (a copy parented with compensation landed in the comp's corner)
  test('mirror copies sit over a moved, scaled, rotated, trimmed text layer', () => {
    const SAME = { longShadow: 'longShadow', outline: 'outline', liquidGlass: 'liquidGlass' };
    const FLIP = { reflection: 'reflect', waterReflect: 'waterReflect', castShadow: 'castShadow' };
    for (const id of Object.keys(SAME).concat(Object.keys(FLIP))) {
      const { ae, call } = boot();
      const s = scene(ae), c = s.c, L = s.en, tg = L.property('ADBE Transform Group');
      tg.property('ADBE Position').setValue([700, 520]);
      tg.property('ADBE Scale').setValue([80, 80]);
      tg.property('ADBE Rotate Z').setValue(12);
      L.startTime = 3; L.inPoint = 4; L.outPoint = 8;
      c.time = 6;
      c.select([L]);
      const params = FLIP[id] ? { gap: 0, stretch: 100 } : {};
      if (id === 'castShadow') { params.angle = 0; params.length = 100; }
      const r = call('apply', id, asciiJSON(params));
      if (!check(r.ok, () => id + ' apply ' + JSON.stringify(r))) { continue; }
      const tag = SAME[id] || FLIP[id];
      const D = c._layers.find((H) => H.comment === 'saasflow:' + tag && H.parent === L);
      if (!check(D, id + ': a copy parented to the layer')) { continue; }
      const R = L.sourceRectAtTime(6), y = R.top + R.height;
      const pts = SAME[id] ? [[R.left, R.top], [R.left + R.width, y], [R.left + R.width / 2, R.top + R.height / 2]] : [[R.left, y], [R.left + R.width, y]];
      for (const t of [4.5, 6]) {
        for (const p of pts) {
          const a = ae.toComp(L, p, t), b = FLIP[id] ? viaCopy(ae, D, p, t) : ae.toComp(D, p, t);
          check(near(a.slice(0, 2), b.slice(0, 2), 0.6), () => id + ' at ' + t + ' s: ' + r2(p) + ' lands on ' + r2(b) + ', the layer shows it at ' + r2(a));
        }
      }
      if (FLIP[id]) {
        // the copy is flipped below: the top of the text lands under the bottom edge
        const a = ae.toComp(L, [R.left, R.top], 6), b = viaCopy(ae, D, [R.left, R.top], 6), e = ae.toComp(L, [R.left, y], 6);
        const e1 = ae.toComp(L, [R.left, y + 1], 6), down = [e1[0] - e[0], e1[1] - e[1]];
        check((b[0] - e[0]) * down[0] + (b[1] - e[1]) * down[1] > 10 && (a[0] - e[0]) * down[0] + (a[1] - e[1]) * down[1] < -10,
          () => id + ': flipped below the text ' + r2([a, e, b]));
      }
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
    sel: (s) => [s.en, s.cards[1]], params: { refraction: 60, frost: 14, edgeLight: 140 }, update: { tintAmount: 30, lens: 'concave' }, created: 6, animated: false,
    after: ({ s, c, ae, call }) => {
      for (const L of [s.en, s.cards[1]]) {
        const E = mirrorOf(c, L, 'liquidGlass'), A = linked(c, 'liquidGlassFx', L);
        if (!check(E && A, `${L._name}: a surface and a glass body`)) { continue; }
        check(E.blendingMode === BlendingMode.SCREEN && E.enabled, `${L._name}: the surface screens its rims`);
        const M = mirrorOf(c, L, 'liquidGlassMatte');
        check(M && !M.enabled && A.trackMatteLayer === M && A.adjustmentLayer, `${L._name}: the body is an adjustment layer matted by a hidden plain copy (not the surface, which keeps Screen)`);
        check(M && fxOf(M, 'Liquid Glass - Surface FX') === null || (M && !fxOf(M, 'Liquid Glass - Surface FX')), `${L._name}: the matte copy carries no looks`);
        check(c._layers.indexOf(E) < c._layers.indexOf(A) && c._layers.indexOf(A) < c._layers.indexOf(L), `${L._name}: surface, body, then the layer`);
        check(near(at(L, 'Liquid Glass - Hide FX', 'ADBE Geometry2-0008', 1), 30) && near(prop(L, 'ADBE Opacity')._post(1), 100), `${L._name}: the layer steps aside, its opacity untouched`);
        check(near(prop(E, 'ADBE Opacity')._post(1), 100) && near(prop(A, 'ADBE Opacity')._post(1), 100), `${L._name}: glass on`);
        const r = L.sourceRectAtTime(1), ctr = ae.toComp(L, [r.left + r.width / 2, r.top + r.height / 2], 1);
        check(near(at(A, 'Liquid Glass - Refract FX', 'ADBE Bulge-0003', 1), [ctr[0], ctr[1]], 0.6), () => `${L._name}: lens on the layer ${r2(at(A, 'Liquid Glass - Refract FX', 'ADBE Bulge-0003', 1))} vs ${r2(ctr)}`);
        // the gloss: on the surface (lit in Screen mode), not on the body; -30 % along the light from the centre
        const ga = -45 * Math.PI / 180, gw = ae.toComp(L, [r.left + r.width / 2 - 0.3 * Math.cos(ga) * r.width / 2, r.top + r.height / 2 - 0.3 * Math.sin(ga) * r.height / 2], 1);
        check(fxOf(E, 'Liquid Glass - Gloss FX') && !fxOf(A, 'Liquid Glass - Gloss FX'), `${L._name}: the gloss is on the surface`);
        check(fxOf(E, 'Liquid Glass - Gloss FX') && near(at(E, 'Liquid Glass - Gloss FX', 'CC Light Sweep-0001', 1), [gw[0], gw[1]], 0.6), () => `${L._name}: the gloss crosses the layer ${r2(at(E, 'Liquid Glass - Gloss FX', 'CC Light Sweep-0001', 1))} vs ${r2(gw)}`);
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
      const L = s.en, hi = at(L, 'Chrome - Metal FX', 'Highlights', 1), mid = at(L, 'Chrome - Metal FX', 'Midtones', 1);
      check(near(hi, [1, 233 / 255, 163 / 255, 1], 0.01) && near(mid, [122 / 255, 74 / 255, 6 / 255, 1], 0.01), () => 'gold palette ' + r2(hi) + ' ' + r2(mid));
      check(at(L, 'Chrome - Metal FX', 'Tones', 1) === 3, 'five tones');
      const a = at(L, 'Chrome - Shine FX', 'CC Light Sweep-0001', 0.5), b = at(L, 'Chrome - Shine FX', 'CC Light Sweep-0001', 1.5);
      check(Math.abs(a[0] - b[0]) > 5, 'the shine sweeps');
    },
    afterUpdate: ({ s }) => {
      check(near(at(s.en, 'Chrome - Metal FX', 'Midtones', 1), [0, 0, 0, 1], 0.01) && near(at(s.en, 'Chrome - Metal FX', 'Shadows', 1), [1, 1, 1, 1], 0.01), 'custom: light and dark');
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

  // ---------------------------------------------------------------- gradients & color
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).concat([1]);
  const TONES = ['Shadows', 'Darktones', 'Midtones', 'Brights', 'Highlights'];
  const tones = (L, px, t) => TONES.map((k) => at(L, px + 'Map FX', k, t));
  const rectMid = (L, t = 0) => { const r = L.sourceRectAtTime(t, false); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const tprop = (L, mn, t) => prop(L, mn)._post(t);
  toolTest('proGradient', {
    sel: (s) => [s.cards[0], s.en], params: { stops: '3', angle: 90 }, update: { shape: 'reflected' }, animated: false,
    after: ({ s }) => {
      const L = s.cards[0], r = L.sourceRectAtTime(0, false), C = rectMid(L);
      const a = at(L, 'Pro Gradient - Ramp FX', 'ADBE Ramp-0001', 0), b = at(L, 'Pro Gradient - Ramp FX', 'ADBE Ramp-0003', 0);
      // a shape layer's effects run in comp space: the card's layer point [x, y] shows at [480 + x, 760 + y]
      check(near(a, [480 + r.left, 760 + C[1]], 0.01) && near(b, [480 + r.left + r.width, 760 + C[1]], 0.01), () => `angle 90 runs left to right ${r2(a)} ${r2(b)}`);
      const sl = tones(L, 'Pro Gradient - ', 0);
      check(near(sl[0], rgb('#7c3aed'), 0.002) && near(sl[2], rgb('#ec4899'), 0.002) && near(sl[4], rgb('#fbbf24'), 0.002), () => 'three stops over the five tones ' + r2(sl));
      check(at(L, 'Pro Gradient - Ramp FX', 'ADBE Ramp-0007', 0) === 0 && !fxOf(L, 'Pro Gradient - Corners FX'), 'ramp on, no 4-Color Gradient (at Opacity 0 it emptied the layer)');
      check(near(at(L, 'Pro Gradient - Mix FX', 'CC Composite-0001', 0), 0), 'full mix hides the original colours');
    },
    afterUpdate: ({ s }) => {
      const sl = tones(s.cards[0], 'Pro Gradient - ', 0);
      check(near(sl[2], rgb('#7c3aed'), 0.002) && near(sl[0], rgb('#fbbf24'), 0.002) && near(sl[4], rgb('#fbbf24'), 0.002), () => 'reflected: the first stop in the middle ' + r2(sl));
    }
  });
  toolTest('proGradient', {
    label: 'radial, colour flow, four corners', sel: (s) => [s.img], params: { shape: 'radial', animate: 'flow', speed: 1, stops: '2' }, update: { shape: 'corners' },
    after: ({ s }) => {
      const L = s.img;
      check(at(L, 'Pro Gradient - Ramp FX', 'ADBE Ramp-0005', 0) === 2 && near(at(L, 'Pro Gradient - Ramp FX', 'ADBE Ramp-0001', 0), rectMid(L), 0.01), 'radial from the centre');
      const s0 = tones(L, 'Pro Gradient - ', 0), s1 = tones(L, 'Pro Gradient - ', 0.5);
      check(!near(s0[0], s1[0], 0.01), () => 'the colours flow ' + r2([s0[0], s1[0]]));
    },
    afterUpdate: ({ s }) => {
      const L = s.img, r = L.sourceRectAtTime(0, false), p1 = at(L, 'Pro Gradient - Corners FX', 'ADBE 4ColorGradient-0001', 0);
      check(at(L, 'Pro Gradient - Corners FX', 'ADBE 4ColorGradient-0011', 0) === 100 && at(L, 'Pro Gradient - Ramp FX', 'ADBE Ramp-0007', 0) === 100, 'corners on, ramp off');
      check(near(p1, [r.left, r.top], 0.5), () => 'point 1 at the top left ' + r2(p1));
    }
  });
  test('pro gradient: a 3D layer keeps its gradient in its own space', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c, L = s.cards[1];
    const cam = new (ae.globals.CameraLayer)(c, 'camera', 'Camera 1');
    c._layers.unshift(cam);
    L.threeDLayer = true;
    prop(L, 'ADBE Rotate Y').setValue(50);
    c.select([L]);
    check(call('apply', 'proGradient', asciiJSON({ angle: 90 })).ok, 'apply');
    evalAll(c, '3D');
    const r = L.sourceRectAtTime(0, false);
    check(near(at(L, 'Pro Gradient - Ramp FX', 'ADBE Ramp-0001', 0)[0], r.left, 0.01), 'the ramp is laid out on the layer, not on the screen');
  });
  toolTest('gradientMap', {
    sel: (s) => [s.img], params: { reverse: true, mix: 60 }, update: { cycle: 1 }, animated: false,
    after: ({ s }) => {
      const sl = tones(s.img, 'Gradient Map - ', 0);
      check(near(sl[0], rgb('#f472b6'), 0.002) && near(sl[4], rgb('#1e1b4b'), 0.002), () => 'reversed: the light stop on the shadows ' + r2(sl));
      check(near(at(s.img, 'Gradient Map - Mix FX', 'CC Composite-0001', 0), 40), 'the layer shows through at 40 %');
    },
    afterUpdate: ({ s }) => { check(!near(tones(s.img, 'Gradient Map - ', 0)[0], tones(s.img, 'Gradient Map - ', 0.4)[0], 0.01), 'the palette cycles'); }
  });
  toolTest('gradientMap', {
    label: 'one-colour text: the colours across it', sel: (s) => [s.en], params: { stops: '3' }, update: { mapBy: 'tone' }, animated: false,
    after: ({ s, ae }) => {
      const L = s.en, r = L.sourceRectAtTime(0, false), a = at(L, 'Gradient Map - Across FX', 'ADBE Ramp-0001', 0), b = at(L, 'Gradient Map - Across FX', 'ADBE Ramp-0003', 0);
      check(near(at(L, 'Gradient Map - Across FX', 'ADBE Ramp-0007', 0), 0), 'the ramp is on for text');
      // text effects run in comp space: the ramp runs from the left edge to the right edge of the text in the comp
      const l = ae.toComp(L, [r.left, r.top + r.height / 2], 0), rr = ae.toComp(L, [r.left + r.width, r.top + r.height / 2], 0);
      check(near(a, l.slice(0, 2), 0.01) && near(b, rr.slice(0, 2), 0.01), () => `left to right ${r2(a)} ${r2(b)} / ${r2(l)} ${r2(rr)}`);
      check(!fxOf(L, 'Gradient Map - Shape FX'), 'no Set Matte from the text itself (it made the text vanish)');
    },
    afterUpdate: ({ s }) => { check(near(at(s.en, 'Gradient Map - Across FX', 'ADBE Ramp-0007', 0), 100), 'brightness: the ramp is off'); }
  });
  test('gradient map on footage maps its brightness; hue cycle tints only one-colour layers', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    c.select([s.img]);
    check(call('apply', 'gradientMap', '{}').ok && near(at(s.img, 'Gradient Map - Across FX', 'ADBE Ramp-0007', 0), 100), 'footage: by brightness');
    c.select([s.img, s.en]);
    check(call('apply', 'hueCycle', '{}').ok, 'hue cycle');
    check(near(at(s.img, 'Hue Cycle - Colorize FX', 'ADBE Tint-0003', 0), 0) && near(at(s.en, 'Hue Cycle - Colorize FX', 'ADBE Tint-0003', 0), 100), 'tint on the text only');
    check(near(at(s.en, 'Hue Cycle - Colorize FX', 'ADBE Tint-0002', 0), rgb('#ef4444'), 0.002), 'white maps to the base colour');
    c.select([s.img]);
    check(call('update', 'hueCycle', asciiJSON({ colorize: 'on' })).ok && near(at(s.img, 'Hue Cycle - Colorize FX', 'ADBE Tint-0003', 0), 100), 'on: footage too');
  });
  creatorTest('colorGrade', {
    params: { look: 'tealOrange', strength: 50, temperature: 40, fade: 30 }, update: { look: 'noir' }, animated: false,
    after: ({ c }) => {
      const A = c.layer(1), px = 'Color Grade - ';
      check(A.adjustmentLayer && A.name === 'SaaSFlow Color Grade', 'an adjustment layer on top');
      check(near(at(A, px + 'Tone FX', 'Blend w. Original', 0), 100 - 38 * 0.5), 'teal & orange toning at half strength');
      check(near(at(A, px + 'Saturation FX', 'ADBE Color Balance (HLS)-0003', 0), 6), 'the look\'s saturation, scaled');
      const rr = at(A, px + 'Balance FX', 'ADBE CHANNEL MIXER-0001', 0), bb = at(A, px + 'Balance FX', 'ADBE CHANNEL MIXER-0011', 0);
      check(rr > 93.4 && bb < rr - 10, () => `warmer: red ${r2(rr)} over blue ${r2(bb)}`);
      check(near(at(A, px + 'Balance FX', 'ADBE CHANNEL MIXER-0004', 0), 30 * 0.22), 'fade lifts the blacks');
    },
    afterUpdate: ({ c }) => { check(near(at(c.layer(1), 'Color Grade - Saturation FX', 'ADBE Color Balance (HLS)-0003', 0), -50), 'noir drains the colour'); }
  });
  toolTest('hueCycle', {
    sel: (s) => [s.cards[1]], params: { speed: 90 }, update: { mode: 'steps', steps: 4 },
    after: ({ s }) => { check(near(at(s.cards[1], 'Hue Cycle - Hue FX', 'ADBE Color Balance (HLS)-0001', 1), 90), 'continuous: 90 degrees after a second'); },
    afterUpdate: ({ s }) => {
      const h = [0.5, 1.5, 2.5].map((t) => at(s.cards[1], 'Hue Cycle - Hue FX', 'ADBE Color Balance (HLS)-0001', t));
      check(near(h[0], 0) && near(h[1], 90) && near(h[2], 180), () => 'steps of 90 ' + r2(h));
    }
  });
  toolTest('colorPop', {
    sel: (s) => [s.img], params: { animate: 'in', duration: 1, match: 'rgb' },
    after: ({ s }) => {
      const a0 = at(s.img, 'Color Pop - Keep FX', 'ADBE Leave Color-0001', 0), a1 = at(s.img, 'Color Pop - Keep FX', 'ADBE Leave Color-0001', 1.2);
      check(near(a0, 0) && near(a1, 100), () => `drains in ${r2([a0, a1])}`);
      check(at(s.img, 'Color Pop - Keep FX', 'ADBE Leave Color-0005', 0) === 1, 'matched by RGB');
    }
  });

  // ---------------------------------------------------------------- stylize
  toolTest('posterize', {
    sel: (s) => [s.img], params: { levels: 5, rate: 8 }, animated: false,
    after: ({ s }) => { check(at(s.img, 'Posterize - Levels FX', 'ADBE Posterize-0001', 0) === 5 && at(s.img, 'Posterize - Stutter FX', 'ADBE Posterize Time-0001', 0) === 8, 'levels and stutter'); }
  });
  creatorTest('filmGrain', {
    params: { amount: 40, rate: 12, size: 150 }, update: { mode: 'screen' }, animated: false,
    after: ({ c, ae }) => {
      const G = c.layer(1);
      check(G.blendingMode === ae.globals.BlendingMode.OVERLAY, 'overlay');
      check(near(tprop(G, 'ADBE Opacity', 0), 40) && near(tprop(G, 'ADBE Scale', 0), [150, 150]), 'amount and grain size');
      check(at(G, 'Film Grain - Rate FX', 'ADBE Posterize Time-0001', 0) === 12, 'grain rate');
    },
    afterUpdate: ({ c, ae }) => { check(c.layer(1).blendingMode === ae.globals.BlendingMode.SCREEN, 'the blend follows the menu'); }
  });
  creatorTest('vhs', {
    params: { glitch: 100 },
    after: ({ c }) => {
      const A = c.layer(1), Ln = c.layer(2), px = 'VHS - ';
      check(A.adjustmentLayer && Ln.comment === 'saasflow:vhsLines', 'an adjustment layer with its scanlines under it');
      check(near(tprop(Ln, 'ADBE Opacity', 1), 25), 'scanlines at 25 %');
      const hs = [];
      for (let t = 0.01; t < 4; t += 0.25) { hs.push(at(A, px + 'Glitch FX', 'ADBE Wave Warp-0002', t)); }
      check(hs.some((h) => h > 5) && hs.some((h) => h === 0), () => 'tracking glitches come and go ' + r2(hs));
      check(near(at(A, px + 'Bleed FX', 'ADBE Channel Blur-0001', 0), 8), 'colour bleed');
    }
  });
  creatorTest('crt', {
    params: { curvature: 50 }, update: { amount: 50 },
    after: ({ c }) => {
      const A = c.layer(1);
      check(near(at(A, 'CRT - Curve FX', 'ADBE Optics Compensation-0001', 0), 30) && at(A, 'CRT - Curve FX', 'ADBE Optics Compensation-0002', 0) === 1, 'curved glass');
      check(c.layer(2).comment === 'saasflow:crtLines' && near(tprop(c.layer(2), 'ADBE Opacity', 0.5), 35), 'scanlines');
    },
    afterUpdate: ({ c }) => { check(near(at(c.layer(1), 'CRT - Curve FX', 'ADBE Optics Compensation-0001', 0), 15), 'amount scales every part'); }
  });

  // ---------------------------------------------------------------- blur & focus
  creatorTest('tiltShift', {
    params: { focus: 50, band: 20 }, update: { drift: 20 }, animated: false,
    after: ({ c }) => {
      const A = c.layer(1), m = A.property('ADBE Mask Parade').property('Focus Band');
      check(m && m.inverted === true, 'the blur is outside the band');
      const ys = m.property('ADBE Mask Shape')._post(0).vertices.map((v) => v[1]);
      check(near(Math.min(...ys), 540 - 108, 0.01) && near(Math.max(...ys), 540 + 108, 0.01), () => 'a level band around the middle ' + r2(ys));
      check(near(at(A, 'Tilt-Shift - Blur FX', 'ADBE Gaussian Blur 2-0001', 0), 26), 'blur');
    },
    afterUpdate: ({ c }) => {
      const m = c.layer(1).property('ADBE Mask Parade').property('Focus Band').property('ADBE Mask Shape');
      check(!near(m._post(0).vertices[0], m._post(1.5).vertices[0], 0.5), 'the focus band drifts');
    }
  });
  test('motion streak follows the layer\'s motion', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c, L = s.cards[0], P0 = prop(L, 'ADBE Position');
    P0.setValueAtTime(0, [480, 760]); P0.setValueAtTime(1, [1080, 760]);
    c.select([L]);
    check(call('apply', 'motionStreak', '{}').ok, 'apply');
    syntaxAll(c, 'streak');
    evalAll(c, 'streak');
    const dir = at(L, 'Motion Streak - Streak FX', 'ADBE Motion Blur-0001', 0.5), len = at(L, 'Motion Streak - Streak FX', 'ADBE Motion Blur-0002', 0.5);
    check(near(dir, 90, 0.01) && near(len, 10, 0.01), () => `moving right at 20 px a frame: a horizontal streak of 10 px (${r2(dir)}, ${r2(len)})`);
    check(near(at(L, 'Motion Streak - Streak FX', 'ADBE Motion Blur-0002', 3), 0, 0.01), 'no streak once it stops');
    c.select([L]);
    call('update', 'motionStreak', asciiJSON({ mode: 'fixed', length: 44, angle: 30 }));
    check(near(at(L, 'Motion Streak - Streak FX', 'ADBE Motion Blur-0002', 3), 44) && near(at(L, 'Motion Streak - Streak FX', 'ADBE Motion Blur-0001', 3), 30), 'fixed angle and length');
  });
  test('motion streak on a 3D layer under a camera', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c, L = s.cards[1];
    const cam = new (ae.globals.CameraLayer)(c, 'camera', 'Camera 1');
    c._layers.unshift(cam);
    L.threeDLayer = true;
    prop(L, 'ADBE Rotate Z').setValue(90);
    const P0 = prop(L, 'ADBE Position');
    P0.setValueAtTime(0, [960, 760, 0]); P0.setValueAtTime(1, [1560, 760, 0]);
    c.select([L]);
    check(call('apply', 'motionStreak', '{}').ok, 'apply');
    evalAll(c, 'streak 3D');
    const dir = at(L, 'Motion Streak - Streak FX', 'ADBE Motion Blur-0001', 0.5);
    // the layer is turned 90 degrees, so moving right on screen is moving along its own -y: a vertical blur in its space
    check(near(((dir % 180) + 180) % 180, 0, 0.5), () => 'the streak is laid along the layer\'s own axis ' + r2(dir));
  });
  creatorTest('zoomBurst', {
    params: { duration: 2, flash: 50 }, update: { type: 'spin' },
    after: ({ c }) => {
      const A = c.layer(1);
      check(near(A.outPoint - A.inPoint, 2, 0.01), () => `a 2 s layer (${A.inPoint}-${A.outPoint})`);
      const a = [0, 1, 1.99].map((t) => at(A, 'Zoom Burst - Blur FX', 'ADBE Radial Blur-0001', t));
      check(near(a[0], 0) && near(a[1], 45) && a[2] < 2, () => 'bursts in the middle ' + r2(a));
      check(at(A, 'Zoom Burst - Blur FX', 'ADBE Radial Blur-0003', 0) === 2, 'zoom');
    },
    afterUpdate: ({ c }) => { check(at(c.layer(1), 'Zoom Burst - Blur FX', 'ADBE Radial Blur-0003', 0) === 1, 'spin'); }
  });
  toolTest('focusPull', {
    sel: (s) => [s.en], params: { mode: 'in', blur: 40, duration: 1 }, update: { mode: 'out' },
    after: ({ s }) => {
      const b = [0, 0.5, 1.2].map((t) => at(s.en, 'Focus Pull - Blur FX', 'ADBE Gaussian Blur 2-0001', t));
      check(near(b[0], 40) && b[1] < 40 && b[1] > 0 && near(b[2], 0), () => 'comes into focus ' + r2(b));
    },
    afterUpdate: ({ s }) => { check(near(at(s.en, 'Focus Pull - Blur FX', 'ADBE Gaussian Blur 2-0001', 0), 0) && near(at(s.en, 'Focus Pull - Blur FX', 'ADBE Gaussian Blur 2-0001', 1.5), 40), 'goes out of focus'); }
  });

  // ---------------------------------------------------------------- warp
  toolTest('ripple', {
    sel: (s) => [s.img], params: { grow: 1, centerX: 50 },
    after: ({ s }) => {
      const r = s.img.sourceRectAtTime(0, false);
      check(near(at(s.img, 'Ripple - Ripple FX', 'ADBE Ripple-0001', 0), 0) && near(at(s.img, 'Ripple - Ripple FX', 'ADBE Ripple-0001', 1.5), 60), 'the rings grow out');
      check(near(at(s.img, 'Ripple - Ripple FX', 'ADBE Ripple-0002', 0), [r.left + r.width * 0.75, r.top + r.height / 2]), 'centre offset by half the half width');
    }
  });
  toolTest('waveWarp', {
    sel: (s) => [s.en], params: { type: 'smooth', height: 22 }, update: { type: 'saw' },
    after: ({ s }) => { check(at(s.en, 'Waves - Wave FX', 'ADBE Wave Warp-0001', 0) === 9 && near(at(s.en, 'Waves - Wave FX', 'ADBE Wave Warp-0002', 0), 22), 'smooth noise waves'); },
    afterUpdate: ({ s }) => { check(at(s.en, 'Waves - Wave FX', 'ADBE Wave Warp-0001', 0) === 4, 'sawtooth'); }
  });
  test('bulge follows another layer, 2D and 3D', () => {
    for (const z of [false, true]) {
      const { ae, call } = boot();
      const s = scene(ae), c = s.c, L = s.img, F = s.cards[1];
      if (z) { const cam = new (ae.globals.CameraLayer)(c, 'camera', 'Camera 1'); c._layers.unshift(cam); L.threeDLayer = true; prop(L, 'ADBE Rotate Y').setValue(30); }
      c.select([L]);
      check(call('apply', 'bulge', asciiJSON({ follow: F.index })).ok, 'apply');
      syntaxAll(c, 'bulge');
      evalAll(c, 'bulge');
      const ctr = at(L, 'Bulge - Bulge FX', 'ADBE Bulge-0003', 0);
      const seen = L.threeDLayer ? null : ae.fromComp(L, [960, 760], 0);
      if (seen) { check(near(ctr, [seen[0], seen[1]], 0.5), () => 'centre on the followed card ' + r2(ctr)); }
      else {
        const back = ae.toComp(L, [ctr[0], ctr[1], 0], 0);
        check(near([back[0], back[1]], [960, 760], 0.5), () => '3D: the centre shows over the followed card ' + r2(back));
      }
    }
  });
  toolTest('twirl', {
    sel: (s) => [s.cards[2]], params: { mode: 'in', duration: 1 }, update: { mode: 'spin', speed: 100 },
    after: ({ s }) => {
      const a = [0, 1.2].map((t) => at(s.cards[2], 'Twirl - Twirl FX', 'ADBE Twirl-0001', t));
      check(near(a[0], 180) && near(a[1], 0), () => 'twists into place ' + r2(a));
    },
    afterUpdate: ({ s }) => { check(near(at(s.cards[2], 'Twirl - Twirl FX', 'ADBE Twirl-0001', 1), 280), 'spins on'); }
  });
  toolTest('heatHaze', {
    sel: (s) => [s.img], params: { rise: 100 },
    after: ({ s }) => {
      const o0 = at(s.img, 'Heat Haze - Haze FX', 'ADBE Turbulent Displace-0004', 0), o1 = at(s.img, 'Heat Haze - Haze FX', 'ADBE Turbulent Displace-0004', 1);
      check(near(o1[1] - o0[1], 100), 'the haze pattern travels with Rise');
    }
  });

  // ---------------------------------------------------------------- mirrors & optics
  toolTest('kaleido', {
    sel: (s) => [s.img], params: { spin: 30 }, update: { size: 60 },
    after: ({ s }) => { check(near(at(s.img, 'Kaleidoscope - Kaleida FX', 'CC Kaleida-0004', 2), 60), 'spins 30 degrees a second'); }
  });
  test('kaleidoscope and mirror switch off through their fx switches', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c, L = s.img;
    c.select([L]);
    check(call('apply', 'kaleido', '{}').ok && call('apply', 'mirror', '{}').ok, 'apply');
    const k = fxOf(L, 'Kaleidoscope - Kaleida FX'), m1 = fxOf(L, 'Mirror - Mirror FX'), m2 = fxOf(L, 'Mirror - Quarter FX');
    check(k.enabled !== false && m1.enabled !== false && m2.enabled === false, 'on: the second mirror only works in Four Quarters');
    call('update', 'mirror', '{"mode": "quad"}');
    check(fxOf(L, 'Mirror - Quarter FX').enabled === true, 'four quarters');
    call('update', 'kaleido', '{"enabled": false}');
    call('update', 'mirror', '{"enabled": false}');
    check(fxOf(L, 'Kaleidoscope - Kaleida FX').enabled === false && fxOf(L, 'Mirror - Mirror FX').enabled === false && fxOf(L, 'Mirror - Quarter FX').enabled === false, 'off');
    call('update', 'mirror', '{"enabled": true}');
    check(fxOf(L, 'Mirror - Mirror FX').enabled === true && fxOf(L, 'Mirror - Quarter FX').enabled === true, 'back on, still in quarters');
  });
  toolTest('mirror', {
    sel: (s) => [s.img], params: { mode: 'v', flip: true }, animated: false,
    after: ({ s }) => {
      check(near(at(s.img, 'Mirror - Mirror FX', 'ADBE Mirror-0002', 0), 270) && near(at(s.img, 'Mirror - Mirror FX', 'ADBE Mirror-0001', 0), rectMid(s.img)), 'top to bottom, flipped, about the centre');
    }
  });
  toolTest('fisheye', {
    sel: (s) => [s.img], params: { amount: 50 }, update: { mode: 'pinch' }, animated: false,
    after: ({ s }) => { check(near(at(s.img, 'Fisheye - Lens FX', 'ADBE Optics Compensation-0001', 0), 60) && at(s.img, 'Fisheye - Lens FX', 'ADBE Optics Compensation-0002', 0) === 1, 'fisheye'); },
    afterUpdate: ({ s }) => { check(at(s.img, 'Fisheye - Lens FX', 'ADBE Optics Compensation-0002', 0) === 0, 'pinch'); }
  });
  // on text Optics Compensation bent the whole frame and the text in its middle barely moved (self check 10): a
  // Bulge over the layer's own box, in comp points
  toolTest('fisheye', {
    label: 'on text, a bulge over the text', sel: (s) => [s.en], params: { amount: 45 }, update: { mode: 'pinch', amount: 90 }, animated: false,
    after: ({ s, ae }) => {
      const L = s.en, r = L.sourceRectAtTime(0, false), mid = ae.toComp(L, rectMid(L), 0).slice(0, 2);
      const half = Math.hypot(r.width, r.height) / 2 * 1.05;
      check(fxOf(L, 'Fisheye - Lens FX') && fxOf(L, 'Fisheye - Lens FX').matchName === 'ADBE Bulge', 'a bulge');
      check(near(at(L, 'Fisheye - Lens FX', 'ADBE Bulge-0003', 0), mid, 0.01), () => 'centred on the text ' + r2([at(L, 'Fisheye - Lens FX', 'ADBE Bulge-0003', 0), mid]));
      check(near(at(L, 'Fisheye - Lens FX', 'ADBE Bulge-0001', 0), half, 0.01) && near(at(L, 'Fisheye - Lens FX', 'ADBE Bulge-0002', 0), half, 0.01), 'as wide as the text');
      check(near(at(L, 'Fisheye - Lens FX', 'ADBE Bulge-0004', 0), 1, 1e-6), 'outwards');
    },
    afterUpdate: ({ s }) => { check(near(at(s.en, 'Fisheye - Lens FX', 'ADBE Bulge-0004', 0), -2, 1e-6), 'pinch: inwards, twice as much'); }
  });
  toolTest('polarWarp', {
    sel: (s) => [s.cards[1]], params: { animate: 'in', duration: 1 }, update: { type: 'pr' },
    after: ({ s }) => {
      const v = [0, 1.2].map((t) => at(s.cards[1], 'Polar Warp - Polar FX', 'ADBE Polar Coordinates-0001', t));
      check(near(v[0], 0) && near(v[1], 100), () => 'wraps in ' + r2(v));
    },
    afterUpdate: ({ s }) => { check(at(s.cards[1], 'Polar Warp - Polar FX', 'ADBE Polar Coordinates-0002', 0) === 2, 'unwrap'); }
  });
  test('looks go neutral when switched off', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c, L = s.img;
    const ids = ['proGradient', 'gradientMap', 'hueCycle', 'colorPop', 'posterize', 'focusPull', 'ripple', 'waveWarp', 'bulge', 'twirl', 'heatHaze', 'fisheye', 'polarWarp'];
    for (const id of ids) { c.select([L]); check(call('apply', id, '{}').ok, id + ' apply'); }
    for (const id of ids) { c.select([L]); call('update', id, '{"enabled": false}'); }
    evalAll(c, 'off');
    const z = (fx, key, want, t = 0.5) => { const v = at(L, fx, key, t); check(near(v, want, 0.01), () => `${fx}: ${r2(v)} != ${want}`); };
    z('Pro Gradient - Ramp FX', 'ADBE Ramp-0007', 100); z('Pro Gradient - Map FX', 'Blend w. Original', 100); check(!fxOf(L, 'Pro Gradient - Corners FX'), 'no corners effect outside Four Corners');
    z('Pro Gradient - Mix FX', 'CC Composite-0001', 100); z('Pro Gradient - Radiance FX', 'ADBE Glo2-0004', 0);
    z('Gradient Map - Map FX', 'Blend w. Original', 100); z('Hue Cycle - Hue FX', 'ADBE Color Balance (HLS)-0001', 0); z('Color Pop - Keep FX', 'ADBE Leave Color-0001', 0);
    z('Posterize - Levels FX', 'ADBE Posterize-0001', 255); z('Posterize - Stutter FX', 'ADBE Posterize Time-0001', 30);
    z('Focus Pull - Blur FX', 'ADBE Gaussian Blur 2-0001', 0, 0); z('Ripple - Ripple FX', 'ADBE Ripple-0006', 0); z('Waves - Wave FX', 'ADBE Wave Warp-0002', 0);
    z('Bulge - Bulge FX', 'ADBE Bulge-0004', 0); z('Twirl - Twirl FX', 'ADBE Twirl-0001', 0); z('Heat Haze - Haze FX', 'ADBE Turbulent Displace-0002', 0);
    z('Fisheye - Lens FX', 'ADBE Optics Compensation-0001', 0); z('Polar Warp - Polar FX', 'ADBE Polar Coordinates-0001', 0);
  });

  // ---------------------------------------------------------------- creators in a 3D scene
  test('film grain, VHS and CRT stay on the selected layer (track matte)', () => {
    for (const id of MATTE_LOOKS) {
      const { ae, call } = boot();
      const s = scene(ae), c = s.c, T = s.en, n0 = c.numLayers;
      T.inPoint = 2; T.outPoint = 7;
      c.select([T]);
      const r = call('apply', id, '{}');
      if (!check(r.ok && r.n === 1, () => `${id}: apply ${JSON.stringify(r)}`)) { continue; }
      check(c.numLayers === n0 + CREATORS2[id], () => `${id}: made ${c.numLayers - n0} layers`);
      const rig = c._layers.filter((L) => L.index < T.index);
      const made = rig.filter((L) => L !== s.ar && L._name !== s.ar._name);
      for (const L of made) {
        check(L.index < T.index && T.index - L.index <= CREATORS2[id], () => `${id}: ${L._name} sits right above the layer`);
        check(L.trackMatteLayer === T && L.hasTrackMatte, () => `${id}: ${L._name} is cut to the layer`);
        check(near([L.inPoint, L.outPoint], [2, 7], 1e-6), () => `${id}: ${L._name} spans the layer ${r2([L.inPoint, L.outPoint])}`);
      }
      check(T.enabled, `${id}: the layer still shows`);
      // the layer stands for its rig: the panel links to it
      c.select([T]);
      check((call('state').sel[0].rigs || []).includes(id), () => `${id}: selecting the layer links the rig ` + JSON.stringify(call('state').sel[0]));
      // applying again, with the layer or with the rig selected, rebuilds that rig and keeps the matte
      check(call('apply', id, '{}').ok && c.numLayers === n0 + CREATORS2[id], () => `${id}: re-apply on the layer made ${c.numLayers - n0} layers`);
      const R = c._layers.find((L) => L.trackMatteLayer === T && /^SaaSFlow /.test(L._name));
      c.select([R]);
      check(call('apply', id, '{}').ok && c.numLayers === n0 + CREATORS2[id], () => `${id}: re-apply on the rig made ${c.numLayers - n0} layers`);
      check(c._layers.filter((L) => L.trackMatteLayer === T).length === CREATORS2[id], `${id}: still cut to the layer`);
      syntaxAll(c, id);
      evalAll(c, id);
      // nothing selected: one rig over the whole comp, no matte
      const { ae: ae2, call: call2 } = boot();
      const s2 = scene(ae2), c2 = s2.c;
      c2.select([]);
      check(call2('apply', id, '{}').ok && !c2.layer(1).hasTrackMatte && c2.layer(1).inPoint === 0, `${id}: whole comp without a selection`);
    }
  });
  test('creators: a 3D scene with a camera, a 3D selection, re-apply in place', () => {
    for (const id of Object.keys(CREATORS2)) {
      const { ae, call } = boot();
      const s = scene(ae), c = s.c;
      const cam = new (ae.globals.CameraLayer)(c, 'camera', 'Camera 1');
      c._layers.unshift(cam);
      for (const L of [...s.cards, s.en, s.img]) { L.threeDLayer = true; }
      const before = statics(c), n0 = c.numLayers, old = new Set(c._layers);
      // one of the layers the rig made (it may sit above the selection rather than on top)
      const made = () => c._layers.find((L) => !old.has(L));
      c.select([cam, s.cards[0], s.en]);
      const defs = call('defs');
      const r = call('apply', id, asciiJSON(defaultsOf(defs[id])));
      if (!check(r.ok, () => `${id}: apply ${JSON.stringify(r)}`)) { continue; }
      // looks cut to the selection make one rig per selected layer (the card and the title)
      const per = MATTE_LOOKS.includes(id) ? 2 : 1;
      check(c.numLayers === n0 + CREATORS2[id] * per, () => `${id}: made ${c.numLayers - n0} layers`);
      syntaxAll(c, id);
      evalAll(c, id);
      // applying again with the rig's layer selected rebuilds it in place
      c.select([made()]);
      const r2b = call('apply', id, '{}');
      check(r2b.ok && c.numLayers === n0 + CREATORS2[id] * per, () => `${id}: re-apply made ${c.numLayers - n0} layers ${JSON.stringify(r2b)}`);
      evalAll(c, id + ' again');
      c.select(c._layers.filter((L) => !old.has(L)));
      check(call('remove', id).ok, `${id}: remove`);
      check(c.numLayers === n0, () => `${id}: ${c.numLayers - n0} layers left`);
      const d = diffStatics(before, statics(c));
      check(d.length === 0, () => `${id}: not clean:\n      ` + d.slice(0, 6).join('\n      '));
    }
  });
}
