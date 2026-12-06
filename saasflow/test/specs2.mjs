// SaaSFlow 2.0 tool tests. run.mjs imports the lists below into its shared tests (awkward layers, lone text and
// shape layers, mid-timeline layers) and calls register() with its helpers for the per-tool tests.

// layer rigs: every one must work on 3D, separated and parented layers and on a lone text or shape layer
export const LAYER2 = ['glow', 'lightRays', 'kenBurns'];
// rigs that only take text layers
export const TEXT2 = [];
// mid-timeline specs (layers trimmed or slid to 4-9 s)
export const TIMED2 = {
  glow: { sel: (s) => [s.en], still: true }, lightRays: { sel: (s) => [s.img], still: true }, kenBurns: { sel: (s) => [s.img] }
};
// rigs that make their own layer; layers = how many layers one apply makes
export const CREATORS2 = {
  bloom: 1, lensFlare: 1, camShake: 1, handheld: 1, earthquake: 1, impactShake: 1, shakeFlash: 1, shakeLens: 1, beatShake: 1,
  camRig: 2, orbitCam: 2, dollyZoom: 2, vignette: 1, letterbox: 1
};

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
