// SaaSFlow 2.0 tracking tools: After Effects' trackers (point, 3D camera, warp stabilizer) and the rigs that use
// their data. The footage layer of the test scene ('dashboard.png', 1200x700, anchor [600, 350] at [960, 520])
// maps layer space to comp space by + [360, 170].

const TP1 = [[0, [400, 300]], [1, [460, 320]], [2, [700, 380]], [3, [720, 390]]];
const TP2 = [[0, [600, 300]], [1, [650, 330]], [2, [880, 480]], [3, [900, 500]]];
const TP3 = [[0, [400, 600]], [2, [700, 680]]];
const TP4 = [[0, [600, 600]], [2, [900, 700]]];
const LC = [360, 170];
const comp = (p) => [p[0] + LC[0], p[1] + LC[1]];

export function registerTrack(h) {
  const { test, check, toolTest, boot, scene, prop, fxOf, near, r2, asciiJSON, maskPath, bbox } = h;
  const tracked = (pts) => (s, ae) => { ae.addTracker(s.img, 'Tracker 1', pts); };

  // ---------------------------------------------------------------- Attach to Track
  toolTest('attachToTrack', {
    sel: (s) => [s.cards[0], s.img], readSel: (s) => [s.cards[0]], removeSel: (s) => [s.cards[0]],
    setup: tracked([TP1, TP2]), params: { rotate: true, scale: true },
    update: { strength: 50 },
    after: ({ s }) => {
      const L = s.cards[0], P = prop(L, 'ADBE Position');
      check(near(P._post(0), P._static(0)), () => 'stays put at the reference time ' + r2(P._post(0)));
      const d = [P._post(2)[0] - P._static(2)[0], P._post(2)[1] - P._static(2)[1]];
      check(near(d, [300, 80], 0.01), () => 'rides the track point ' + r2(d));
      const want = Math.atan2(100, 180) * 180 / Math.PI;
      check(near(prop(L, 'ADBE Rotate Z')._post(2), want, 0.01), () => 'follows the rotation ' + r2(prop(L, 'ADBE Rotate Z')._post(2)));
      const k = Math.hypot(180, 100) / 200;
      check(near(prop(L, 'ADBE Scale')._post(2), [100 * k, 100 * k], 0.01), () => 'follows the scale ' + r2(prop(L, 'ADBE Scale')._post(2)));
    },
    afterUpdate: ({ s }) => {
      const P = prop(s.cards[0], 'ADBE Position');
      check(near([P._post(2)[0] - P._static(2)[0], P._post(2)[1] - P._static(2)[1]], [150, 40], 0.01), 'strength 50% halves the motion');
    }
  });
  toolTest('attachToTrack', {
    label: 'parented layer, smoothing, reference at the playhead', time: 1,
    sel: (s) => [s.cards[1], s.img], readSel: (s) => [s.cards[1]], removeSel: (s) => [s.cards[1]],
    setup: (s, ae) => {
      ae.addTracker(s.img, 'Tracker 1', [TP1]);
      const N = s.c.layers.addNull(10);
      N.name = 'Holder';
      prop(N, 'ADBE Position').setValue([300, 200]);
      s.cards[1].setParentWithJump(N);
    },
    params: { smoothing: 2 },
    after: ({ s }) => {
      const P = prop(s.cards[1], 'ADBE Position');
      check(near(P._post(1), P._static(1), 0.001), () => 'no jump at the reference time ' + r2(P._post(1)));
      check(!near(P._post(2.5), P._static(2.5), 1), 'moves after it');
    }
  });
  test('attach to track: without tracking data the tools say so', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    for (const id of ['attachToTrack', 'trackNull', 'trackCornerPin', 'trackCensor', 'trackSmooth']) {
      c.select([s.cards[0], s.img]);
      const r = call('apply', id, '{}');
      check(!r.ok && r.code === 'noTrack', () => `${id}: ${JSON.stringify(r)}`);
    }
    c.select([s.img]);
    const r2x = call('apply', 'lockOn', '{}');
    check(!r2x.ok && r2x.code === 'noTrack', () => 'lockOn: ' + JSON.stringify(r2x));
    ae.addTracker(s.img, 'Tracker 1', [TP1]);
    c.select([s.img]);
    const r3 = call('apply', 'attachToTrack', '{}');
    check(!r3.ok && r3.code === 'needTarget', () => 'only the footage selected: ' + JSON.stringify(r3));
    const info = call('query', 'attachToTrack', '{}');
    check(info.ok && info.sources.length === 1 && info.sources[0].trackers[0].keys === 4 && info.sources[0].trackers[0].points.length === 1, () => 'info ' + JSON.stringify(info));
  });

  // ---------------------------------------------------------------- Track Null
  toolTest('trackNull', {
    sel: (s) => [s.cards[1], s.img], created: 1, readSel: (s, c) => [c.layer('SaaSFlow Track Null')], removeSel: (s, c) => [c.layer('SaaSFlow Track Null')],
    setup: tracked([TP1, TP2]), params: { rotate: true },
    after: ({ s, c, ae }) => {
      const N = c.layer('SaaSFlow Track Null');
      check(near(prop(N, 'ADBE Position')._post(2), comp([700, 380]), 0.01), () => 'null on the point ' + r2(prop(N, 'ADBE Position')._post(2)));
      check(s.cards[1].parent === N, 'the selected layer rides on the null');
      check(s.img.parent === null, 'the footage stays free');
      const a0 = ae.toComp(s.cards[1], prop(s.cards[1], 'ADBE Anchor Point')._post(0), 0);
      const a2 = ae.toComp(s.cards[1], prop(s.cards[1], 'ADBE Anchor Point')._post(2), 2);
      check(near([a0[0], a0[1]], [960, 760], 0.01), () => 'no jump when parenting ' + r2(a0));
      check(Math.hypot(a2[0] - a0[0], a2[1] - a0[1]) > 100, 'the parented layer moves with the track');
    }
  });

  // ---------------------------------------------------------------- Screen Replace
  toolTest('trackCornerPin', {
    sel: (s) => [s.cards[2], s.img], readSel: (s) => [s.cards[2]], removeSel: (s) => [s.cards[2]],
    setup: tracked([TP1, TP2, TP3, TP4]), params: { grow: 0 }, update: { order: 'cw' },
    after: ({ s }) => {
      const pin = fxOf(s.cards[2], 'Screen - Pin FX'), at = (i, t) => pin.property(i)._post(t);
      const off = prop(s.cards[2], 'ADBE Position')._static(2);
      check(near(prop(s.cards[2], 'ADBE Anchor Point')._static(2), [0, 0]), 'card layer space = comp space - position');
      check(near(at(1, 2), [comp([700, 380])[0] - off[0], comp([700, 380])[1] - off[1]], 0.01), () => 'upper left on point 1 ' + r2(at(1, 2)));
      check(near(at(4, 2), [comp([900, 700])[0] - off[0], comp([900, 700])[1] - off[1]], 0.01), () => 'lower right on point 4 ' + r2(at(4, 2)));
    },
    afterUpdate: ({ s }) => {
      const pin = fxOf(s.cards[2], 'Screen - Pin FX');
      const off = prop(s.cards[2], 'ADBE Position')._static(2);
      check(near(pin.property(3)._post(2), [comp([900, 700])[0] - off[0], comp([900, 700])[1] - off[1]], 0.01), 'clockwise order: lower left is point 4');
    }
  });

  // ---------------------------------------------------------------- Lock On
  toolTest('lockOn', {
    sel: (s) => [s.img], setup: tracked([TP1, TP2]), params: { zoom: 110, rotate: true, scale: true }, update: { center: true },
    after: ({ s, ae }) => {
      const A = prop(s.img, 'ADBE Anchor Point');
      check(near(A._post(2), [700, 380], 0.01), () => 'anchor on the point ' + r2(A._post(2)));
      check(near(prop(s.img, 'ADBE Position')._post(0), [760, 470], 0.01), () => 'position keeps the frame ' + r2(prop(s.img, 'ADBE Position')._post(0)));
      check(near(prop(s.img, 'ADBE Scale')._post(0), [110, 110], 0.01), 'zoom');
      const want = -Math.atan2(100, 180) * 180 / Math.PI;
      check(near(prop(s.img, 'ADBE Rotate Z')._post(2), want, 0.01), () => 'counter-rotates ' + r2(prop(s.img, 'ADBE Rotate Z')._post(2)));
      // the tracked point holds still on screen, where it was at the reference time
      const at = (t) => { const v = TP1.find((k) => k[0] === t)[1]; const w = ae.toComp(s.img, v, t); return [w[0], w[1]]; };
      check(near(at(0), [760, 470], 0.01) && near(at(2), [760, 470], 0.01), () => 'point on screen ' + r2([at(0), at(2)]));
    },
    afterUpdate: ({ s, call }) => {
      const v = call('read', 'lockOn').values;
      check(near([v.shiftX, v.shiftY], [0, 20], 0.01), () => 'centre shift ' + r2([v.shiftX, v.shiftY]));
      check(near(prop(s.img, 'ADBE Position')._post(0), [960, 540], 0.01), () => 'centred ' + r2(prop(s.img, 'ADBE Position')._post(0)));
    }
  });

  // ---------------------------------------------------------------- Tracked Blur
  toolTest('trackCensor', {
    sel: (s) => [s.img], created: 1, readSel: (s, c) => [c.layer('SaaSFlow Tracked Blur')], removeSel: (s, c) => [c.layer('SaaSFlow Tracked Blur')],
    setup: tracked([TP1]), params: { width: 200, height: 100, shape: 'rect' }, update: { style: 'pixelate', shape: 'ellipse' },
    after: ({ c }) => {
      const A = c.layer('SaaSFlow Tracked Blur'), b = bbox(maskPath(A, 'Tracked Area', 2));
      check(near([(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2], comp([700, 380]), 0.01) && near([b.w, b.h], [200, 100], 0.01), () => 'mask on the point ' + JSON.stringify(b));
      check(near(fxOf(A, 'Tracked Blur - Blur FX').property(1)._post(2), 30), 'blurred');
      check(near(fxOf(A, 'Tracked Blur - Pixel FX').property(1)._post(2), 1920), 'no pixelation while blurring');
      check(A.adjustmentLayer === true, 'adjustment layer');
    },
    afterUpdate: ({ c }) => {
      const A = c.layer('SaaSFlow Tracked Blur');
      check(near(fxOf(A, 'Tracked Blur - Blur FX').property(1)._post(2), 0), 'blur off when pixelating');
      check(near(fxOf(A, 'Tracked Blur - Pixel FX').property(1)._post(2), 64), () => 'pixel blocks ' + fxOf(A, 'Tracked Blur - Pixel FX').property(1)._post(2));
      const sh = maskPath(A, 'Tracked Area', 2);
      check(sh.vertices.length === 4 && sh.inTangents.some((v) => Math.abs(v[0]) + Math.abs(v[1]) > 1), 'ellipse has curved sides');
    }
  });

  // ---------------------------------------------------------------- Stabilizer (Warp Stabilizer)
  toolTest('stabilize', {
    sel: (s) => [s.img], params: { smoothness: 30, method: 'psr', maxScale: 120 }, update: { result: 'still', framing: 'edges', detailed: true }, animated: false,
    after: ({ s }) => {
      const e = fxOf(s.img, 'Stabilize - Warp');
      check(e && e.matchName === 'ADBE SubspaceStabilizer', 'warp stabilizer added');
      check(e.property('Stabilization').property('Method')._value === 2 && e.property('Stabilization').property('Smoothness')._value === 30, 'settings written');
      check(e.property('Borders').property('Auto-scale').property('Maximum Scale')._value === 120, 'nested setting written');
    },
    afterUpdate: ({ s }) => {
      const e = fxOf(s.img, 'Stabilize - Warp');
      check(e.property('Stabilization').property('Result')._value === 2 && e.property('Borders').property('Framing')._value === 4, 'update written');
    }
  });
  test('stabilizer: only footage, off switch disables the effect', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    c.select([s.en]);
    const r = call('apply', 'stabilize', '{}');
    check(!r.ok && r.code === 'needFootage', () => 'text layer: ' + JSON.stringify(r));
    c.select([s.img]);
    check(call('apply', 'stabilize', '{}').ok, 'apply');
    call('update', 'stabilize', '{"enabled": false}');
    check(fxOf(s.img, 'Stabilize - Warp').enabled === false, 'effect switched off with the rig');
  });

  // ---------------------------------------------------------------- Camera Tracker, Point Tracker, Smooth Track
  test('camera tracker: runs After Effects\' camera tracker with the chosen settings', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    c.select([s.en]);
    check(call('apply', 'cameraTrack', '{}').code === 'needFootage', 'text layers are refused');
    c.select([s.img, s.cards[0]]);
    const r = call('apply', 'cameraTrack', asciiJSON({ shot: 'zoom', method: 'tripod', detailed: true, pointSize: 150 }));
    check(r.ok && r.msgKey === 'track.cameraStarted', () => JSON.stringify(r));
    check(ae.log.commands.includes('Track Camera'), 'menu command used');
    const e = fxOf(s.img, '3D Camera Tracker');
    check(e && e.property('Shot Type')._value === 2 && e.property('Track Point Size')._value === 150, 'shot type and point size');
    check(e.property('Advanced').property('Solve Method')._value === 4 && e.property('Advanced').property('Detailed Analysis')._value === 1, 'advanced settings');
    check(!(r.warn || []).length, () => 'warnings ' + JSON.stringify(r.warn));
    // a second run reuses the tracker
    c.select([s.img]);
    call('apply', 'cameraTrack', '{"shot": "fixed"}');
    check(s.img.property('ADBE Effect Parade').numProperties === 1, 'one tracker');
  });
  test('point tracker: trackers with 1, 2 and 4 points, placed and sized', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    c.select([s.cards[0]]);
    check(call('apply', 'motionTrack', '{}').code === 'needFootage', 'shape layers are refused');
    c.select([s.img]);
    const r = call('apply', 'motionTrack', asciiJSON({ kind: 'corners', size: 50, spread: 20 }));
    check(r.ok && r.points === 4 && r.tracker === 'SaaSFlow Track 1' && r.msgKey === 'track.analyze', () => JSON.stringify(r));
    const tk = s.img.property('ADBE MTrackers').property(1);
    check(tk.name === 'SaaSFlow Track 1' && tk.numProperties === 4, 'four points');
    const fc = (n) => tk.property(n).property('ADBE MTracker Pt Feature Center')._value;
    check(near(fc(1), [360, 210]) && near(fc(4), [840, 490]), () => 'placed ' + r2([fc(1), fc(4)]));
    check(near(tk.property(1).property('ADBE MTracker Pt Feature Size')._value, [50, 50]), 'sized');
    check(ae.log.commands.includes('Track Motion'), 'menu command used');
    call('apply', 'motionTrack', asciiJSON({ kind: 'rotscale' }));
    check(s.img.property('ADBE MTrackers').numProperties === 2 && s.img.property('ADBE MTrackers').property(2).numProperties === 2, 'second tracker, two points');
  });
  test('smooth track: removes jitter, keeps the ends', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    const keys = [];
    for (let f = 0; f <= 60; f++) { keys.push([f / 30, [400 + f * 5 + (f % 2 ? 6 : -6), 300 + (f % 3 ? 4 : -8)]]); }
    ae.addTracker(s.img, 'Tracker 1', [keys]);
    const pt = s.img.property('ADBE MTrackers').property(1).property(1);
    const A = pt.property('ADBE MTracker Pt Attach Pt'), F = pt.property('ADBE MTracker Pt Feature Center');
    const rough = (P) => { let m = 0; for (let k = 2; k < P.numKeys; k++) { const a = P.keyValue(k - 1), b = P.keyValue(k), d = P.keyValue(k + 1); m += Math.abs(a[0] - 2 * b[0] + d[0]) + Math.abs(a[1] - 2 * b[1] + d[1]); } return m; };
    const r0 = rough(A), f0 = rough(F), first = A.keyValue(1), last = A.keyValue(61);
    c.select([s.img]);
    const r = call('apply', 'trackSmooth', asciiJSON({ amount: 3, which: 'attach' }));
    check(r.ok && r.n === 1, () => JSON.stringify(r));
    check(rough(A) < r0 * 0.3, () => `jitter ${r2(rough(A))} vs ${r2(r0)}`);
    check(near(rough(F), f0), 'feature centres untouched');
    check(near(A.keyValue(1), first) && near(A.keyValue(61), last), 'ends kept');
    check(A.numKeys === 61, 'same keys');
  });
}
