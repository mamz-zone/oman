// SaaSFlow 2.0 physics and transition tools: Gravity, Orbit, Wind, Magnet (anim.physics), Light Leak, Flash
// Transition, Blur Dissolve (trans.light), Flip 3D, Cube Turn, Page Curl (trans.3d). The scene's cards are
// 360 x 220 shape layers, content centred on their anchor, at [480 | 960 | 1440, 760].

// layer rigs for the shared tests (awkward layers, lone text and shape layers)
export const LAYER3 = ['gravity', 'orbit', 'wind', 'blurDissolve', 'flip3d', 'pageCurl'];
// mid-timeline specs (layers trimmed or slid to 4-9 s)
export const TIMED3 = {
  gravity: { sel: (s) => [s.cards[0]] }, orbit: { sel: (s) => [s.cards[1]] }, wind: { sel: (s) => [s.cards[2]] },
  blurDissolve: { sel: (s) => [s.en] }, flip3d: { sel: (s) => [s.cards[0]] }, pageCurl: { sel: (s) => [s.img], params: { mode: 'in' } }
};
// creators: layers made per apply
export const CREATORS3 = { lightLeak: 1, flashTrans: 1 };
// motion tools that take several layers (motion blur test)
export const MB3 = { magnet: { sel: (s) => s.cards }, cubeTurn: { sel: (s) => s.cards } };

export function registerPhysics(h) {
  const { test, check, toolTest, boot, scene, prop, fxOf, near, r2, asciiJSON, evalAll, syntaxAll, maxOver } = h;
  const P = (L, t) => prop(L, 'ADBE Position')._post(t);
  const S = (L, t) => prop(L, 'ADBE Scale')._post(t);
  const O = (L, t) => prop(L, 'ADBE Opacity')._post(t);
  const RZ = (L, t) => prop(L, 'ADBE Rotate Z')._post(t);
  const RY = (L, t) => prop(L, 'ADBE Rotate Y')._post(t);
  const FX = (L, name, key, t) => fxOf(L, name).property(key)._post(t);
  const xy = (v) => [v[0], v[1]];
  function rig(id, sel, params, setup) {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    if (setup) { setup(s, c, ae); }
    c.select(sel(s));
    const r = call('apply', id, asciiJSON(params || {}));
    check(r.ok, () => id + ' apply ' + JSON.stringify(r));
    syntaxAll(c, id);
    evalAll(c, id);
    return { ae, call, s, c, r };
  }
  // comp position of a point of the layer given as fractions of its content box (z = 0 on the layer)
  const spot = (ae, L, f, t, world) => {
    const rc = L.sourceRectAtTime(t), p = [rc.left + rc.width * f[0], rc.top + rc.height * f[1]];
    return world ? ae.toWorld(L, L.threeDLayer ? p.concat([0]) : p, t) : ae.toComp(L, L.threeDLayer ? p.concat([0]) : p, t).slice(0, 2);
  };

  // ---------------------------------------------------------------- gravity
  toolTest('gravity', {
    sel: (s) => [s.cards[0]], params: { height: 400, gravity: 3200, bounce: 50, squash: 20 }, update: { bounce: 30, spin: 90 },
    after: ({ s }) => {
      const L = s.cards[0], y = (t) => P(L, t)[1];
      // fall 400 px in 0.5 s, bounce 100 px at 0.75 s, 25 px at 1.125 s, rest by 3 s
      check(near(y(0), 360, 0.01) && near(y(0.25), 460, 0.01) && near(y(0.5), 760, 0.01), () => 'falls under gravity ' + r2([y(0), y(0.25), y(0.5)]));
      check(near(y(0.75), 660, 0.01) && near(y(1.125), 735, 0.01) && near(y(3), 760, 0.01), () => 'bounces lose half their speed ' + r2([y(0.75), y(1.125), y(3)]));
      check(near(P(L, 0.3)[0], 480, 0.01), 'a drop falls straight');
      const sq = S(L, 0.57);
      check(sq[0] > 105 && sq[1] < 95, () => 'squashes on impact ' + r2(sq));
      check(near(S(L, 0.3), [100, 100], 0.01), 'round in the air');
    }
  });
  test('gravity: toss, fall away, the floor stays put while squashing', () => {
    let k = rig('gravity', (s) => [s.cards[0]], { mode: 'toss', height: 400, gravity: 3200, side: 'left', distance: 300, spin: 180 });
    let L = k.s.cards[0];
    check(near(P(L, 0)[0], 180, 0.01) && near(P(L, 0.25)[0], 330, 0.01) && near(P(L, 0.5)[0], 480, 0.01), () => 'tossed in from the left ' + r2([P(L, 0)[0], P(L, 0.25)[0]]));
    check(near(RZ(L, 0), 180, 0.01) && near(RZ(L, 0.25), 90, 0.01) && near(RZ(L, 0.6), 0, 0.01), () => 'spins down to upright on landing ' + r2([RZ(L, 0), RZ(L, 0.25)]));
    k = rig('gravity', (s) => [s.cards[1]], { mode: 'toss', side: 'right', distance: 300 });
    check(P(k.s.cards[1], 0)[0] > 1200, 'from the right');
    k = rig('gravity', (s) => [s.cards[0]], { mode: 'fall', height: 400, gravity: 3200, distance: 100 });
    L = k.s.cards[0];
    check(near(P(L, 0.25)[1], 660, 0.01) && near(P(L, 1)[1], 1560, 0.01), () => 'hops then falls away ' + r2([P(L, 0.25)[1], P(L, 1)[1]]));
    check(near(P(L, 1)[0], 580, 0.01), 'drifts sideways');
    // the bottom edge sits on the floor while the layer squashes (pivot at the bottom on the ground)
    k = rig('gravity', (s) => [s.cards[2]], { height: 400, gravity: 3200, squash: 40, bounce: 0 });
    L = k.s.cards[2];
    const bottom = spot(k.ae, L, [0.5, 1], 0.57);
    check(S(L, 0.57)[1] < 90 && near(bottom, [1440, 870], 0.05), () => 'the floor stays put ' + r2(bottom));
    // hidden before its start
    k = rig('gravity', (s) => [s.cards[0]], {});
    k.c.select([k.s.cards[0]]);
    k.call('update', 'gravity', asciiJSON({ start: 1 }));
    check(O(k.s.cards[0], 0.5) === 0 && O(k.s.cards[0], 1.2) === 100, 'hidden until it drops');
  });

  // ---------------------------------------------------------------- orbit
  toolTest('orbit', {
    sel: (s) => [s.cards[0]], params: { radius: 100, period: 2, rampIn: 0, align: 'follow' }, update: { tilt: 60 },
    after: ({ s }) => {
      const L = s.cards[0];
      check(near(xy(P(L, 0)), [580, 760], 0.01) && near(xy(P(L, 0.5)), [480, 860], 0.01) && near(xy(P(L, 1)), [380, 760], 0.01),
        () => 'round its own spot ' + r2([P(L, 0), P(L, 0.5)]));
      check(near(RZ(L, 0.5), 90, 0.01), 'turns with the path');
    },
    afterUpdate: ({ s }) => {
      const L = s.cards[0];
      check(near(P(L, 0.5)[1], 810, 0.01), () => 'tilted: the circle flattens ' + r2(P(L, 0.5)));
      check(near(S(L, 0.5)[0], 100 * (1 - 0.3 * ((Math.sin(Math.PI / 3) + 1) / 2 - 0.5)), 0.01), () => '2D layer: smaller at the back ' + r2(S(L, 0.5)));
    }
  });
  test('orbit: ramp in, figure eight, spread phases, 3D depth', () => {
    let k = rig('orbit', (s) => [s.cards[0]], { radius: 100, period: 2, rampIn: 1 });
    check(near(xy(P(k.s.cards[0], 0)), [480, 760], 0.01) && near(P(k.s.cards[0], 1.5)[0], 480, 0.01) && near(P(k.s.cards[0], 1.5)[1], 660, 0.01),
      () => 'grows out of its spot ' + r2(P(k.s.cards[0], 1.5)));
    k = rig('orbit', (s) => [s.cards[0]], { radius: 100, period: 2, rampIn: 0, path: 'eight' });
    check(near(xy(P(k.s.cards[0], 0.25)), [480 + 100 * Math.SQRT1_2, 760 + 50], 0.01), () => 'figure eight ' + r2(P(k.s.cards[0], 0.25)));
    k = rig('orbit', (s) => s.cards, { radius: 100, rampIn: 0 });
    k.c.select([k.s.cards[1]]);
    const ph = k.call('read', 'orbit').values.phase;
    k.c.select([k.s.cards[2]]);
    check(near(ph, 120, 0.01) && near(k.call('read', 'orbit').values.phase, 240, 0.01), () => 'three layers spread a third apart ' + ph);
    k = rig('orbit', (s) => [s.cards[0]], { radius: 100, period: 2, rampIn: 0, tilt: 90 }, (s) => { s.cards[0].threeDLayer = true; });
    const p = P(k.s.cards[0], 0.5);
    check(near(p, [480, 760, 100], 0.01) && near(S(k.s.cards[0], 0.5), [100, 100, 100], 0.01), () => '3D layer: real depth, no fake scale ' + r2(p));
  });

  // ---------------------------------------------------------------- wind
  toolTest('wind', {
    sel: (s) => [s.cards[1]], params: { strength: 12, rampIn: 0.5 }, update: { gust: 20, from: 'right' },
    after: ({ s }) => {
      const L = s.cards[1];
      check(near(RZ(L, 0), 0, 0.01), 'still before the wind ramps in');
      let sum = 0;
      for (let t = 1; t < 9; t += 0.1) { sum += RZ(L, t); }
      check(sum / 80 > 3, () => 'leans away from the wind on average ' + r2(sum / 80));
    },
    afterUpdate: ({ s }) => {
      let sum = 0;
      for (let t = 1; t < 9; t += 0.1) { sum += RZ(s.cards[1], t); }
      check(sum / 80 < -3, 'wind from the right leans it left');
    }
  });
  test('wind: the pivot edge stays put, hanging layers swing the other way, drift', () => {
    for (const [pivot, f] of [['bottom', [0.5, 1]], ['top', [0.5, 0]], ['left', [0, 0.5]]]) {
      const k = rig('wind', (s) => [s.cards[1]], { pivot, strength: 20 }, (s) => { prop(s.cards[1], 'ADBE Anchor Point').setValue([90, -40]); });
      const L = k.s.cards[1], p0 = spot(k.ae, L, f, 0);
      const drift = maxOver((t) => { const p = spot(k.ae, L, f, t); return Math.hypot(p[0] - p0[0], p[1] - p0[1]); }, 0, 5, 0.1);
      const turn = maxOver((t) => Math.abs(RZ(L, t)), 0, 5, 0.1);
      check(turn.m > 5 && drift.m < 0.5, () => `${pivot}: turns ${r2(turn.m)} deg, the pivot drifts ${r2(drift.m)} px`);
      if (pivot === 'top') {
        let sum = 0;
        for (let t = 1; t < 9; t += 0.1) { sum += RZ(L, t); }
        check(sum < 0, 'a hanging layer swings the other way');
      }
    }
    const k = rig('wind', (s) => [s.cards[1]], { drift: 50 });
    check(maxOver((t) => P(k.s.cards[1], t)[0] - 960, 1, 9, 0.1).m > 20, 'drifts downwind');
  });

  // ---------------------------------------------------------------- magnet
  const MAG_F = Math.pow(1 - (220 / 380) * (220 / 380), 2) * 160;
  toolTest('magnet', {
    sel: (s) => s.cards, created: 1, params: { path: 'static', lag: 0 }, update: { mode: 'attract' }, animated: false,
    after: ({ s, ae, c }) => {
      const N = c.layer('SaaSFlow Magnet');
      check(N && near(xy(P(N, 0)), [960, 540], 0.01), 'the magnet is a null at the comp centre');
      check(near(spot(ae, s.cards[1], [0.5, 0.5], 0), [960, 760 + MAG_F], 0.01), () => 'pushed straight away ' + r2(spot(ae, s.cards[1], [0.5, 0.5], 0)));
      check(near(spot(ae, s.cards[0], [0.5, 0.5], 0), [480, 760], 0.01), 'out of reach: untouched');
      check(near(S(s.cards[1], 0)[0], 100 * (1 + 0.15 * MAG_F / 160), 0.01), () => 'scale boost near the magnet ' + r2(S(s.cards[1], 0)));
    },
    afterUpdate: ({ s, ae }) => {
      check(near(spot(ae, s.cards[1], [0.5, 0.5], 0), [960, 760 - MAG_F], 0.01), () => 'attract pulls it in ' + r2(spot(ae, s.cards[1], [0.5, 0.5], 0)));
    }
  });
  test('magnet: swirl, sweep, parented and separated members, lag', () => {
    let k = rig('magnet', (s) => s.cards, { path: 'static', lag: 0, mode: 'swirl' });
    check(near(spot(k.ae, k.s.cards[1], [0.5, 0.5], 0), [960 - MAG_F, 760], 0.01), 'swirl pushes sideways');
    // a parented, rotated, scaled member with separated position dimensions still moves the same way on screen
    k = rig('magnet', (s) => s.cards, { path: 'static', lag: 0 }, (s, c) => {
      const N = c.layers.addNull();
      prop(N, 'ADBE Rotate Z').setValue(-30); prop(N, 'ADBE Scale').setValue([70, 130]); prop(N, 'ADBE Position').setValue([800, 400]);
      prop(s.cards[1], 'ADBE Rotate Z').setValue(20); prop(s.cards[1], 'ADBE Scale').setValue([80, 120]);
      s.cards[1].parent = N; // stays where it is, as in After Effects
      prop(s.cards[1], 'ADBE Position').dimensionsSeparated = true;
    });
    const p = spot(k.ae, k.s.cards[1], [0.5, 0.5], 0);
    check(near(p, [960, 760 + MAG_F], 0.05), () => 'parented and separated ' + r2(p));
    // the default path sweeps the magnet across, the members react
    k = rig('magnet', (s) => s.cards, {});
    const N = k.c.layer('SaaSFlow Magnet');
    check(near(P(N, 0)[0], 460, 0.01) && near(P(N, 3)[0], 1460, 0.01), () => 'sweeps left to right ' + r2([P(N, 0)[0], P(N, 3)[0]]));
    check(maxOver((t) => Math.abs(spot(k.ae, k.s.cards[0], [0.5, 0.5], t)[0] - 480), 0, 3, 0.05).m > 20, 'the cards react as it passes');
    // lag: the members answer where the magnet was a moment ago
    k = rig('magnet', (s) => s.cards, { lag: 0.5 });
    const a = spot(k.ae, k.s.cards[1], [0.5, 0.5], 1.5), N2 = k.c.layer('SaaSFlow Magnet');
    check(Math.abs(P(N2, 1.5)[0] - 960) < 1 && Math.abs(a[0] - 960) > 5, () => 'lagging behind the magnet ' + r2(a));
    // one layer is not a field
    const { ae, call } = boot();
    const s1 = scene(ae);
    s1.c.select([s1.cards[0]]);
    check(call('apply', 'magnet', '{}').code === 'needTwo', 'needs two layers');
  });

  // ---------------------------------------------------------------- light leak and flash
  const top = (s, c) => [c.layer(1)];
  toolTest('lightLeak', {
    sel: () => [], created: 1, readSel: top, removeSel: top, params: { duration: 1.2, intensity: 80 }, update: { palette: 'cool', duration: 2 },
    after: ({ c, ae }) => {
      const D = c.layer(1);
      check(D.name === 'SaaSFlow Light Leak' && D.blendingMode === ae.globals.BlendingMode.ADD, 'an added light layer on top');
      check(near(D.inPoint, 0, 1e-6) && near(D.outPoint, 1.2, 1e-6), 'as long as the leak');
      check(near(O(D, 0), 0, 0.01) && near(O(D, 0.42), 80, 0.01) && O(D, 1.1) < 10, () => 'swells and fades ' + r2([O(D, 0), O(D, 0.42), O(D, 1.1)]));
      check(near(FX(D, 'Light Leak - Leak A FX', 'ADBE Ramp-0001', 0), [-480, 378], 0.01), 'starts off the left edge');
      check(FX(D, 'Light Leak - Leak A FX', 'ADBE Ramp-0001', 0.6)[0] > 800, 'sweeps right');
      check(FX(D, 'Light Leak - Leak A FX', 'ADBE Ramp-0005', 0) === 2 && FX(D, 'Light Leak - Leak B FX', 'ADBE Ramp-0007', 0) === 50, 'two radial blobs');
      check(near(FX(D, 'Light Leak - Leak A FX', 'ADBE Ramp-0002', 0), [1, 0.62, 0.25, 1], 0.001), 'warm palette');
      check(FX(D, 'Light Leak - Flash FX', 'ADBE Brightness & Contrast 2-0001', 0.42) > 30, 'flash at the peak');
    },
    afterUpdate: ({ c }) => {
      const D = c.layer(1);
      check(near(D.outPoint, 2, 1e-6), 'duration changes the layer length');
      check(near(FX(D, 'Light Leak - Leak A FX', 'ADBE Ramp-0002', 0), [0.3, 0.78, 1, 1], 0.001), 'cool palette');
    }
  });
  test('light leak: custom colours, sweep left, burst', () => {
    let k = rig('lightLeak', () => [], { palette: 'custom', colorA: '#00ff00', motion: 'rtl' });
    let D = k.c.layer(1);
    check(near(FX(D, 'Light Leak - Leak A FX', 'ADBE Ramp-0002', 0).slice(0, 3), [0, 1, 0], 0.01), 'custom colour');
    check(FX(D, 'Light Leak - Leak A FX', 'ADBE Ramp-0001', 0)[0] > 1920, 'right to left starts off the right edge');
    k = rig('lightLeak', () => [], { motion: 'burst' });
    D = k.c.layer(1);
    const r0 = FX(D, 'Light Leak - Leak A FX', 'ADBE Ramp-0003', 0)[0] - 960, r1 = FX(D, 'Light Leak - Leak A FX', 'ADBE Ramp-0003', 1)[0] - 960;
    check(r1 > r0 * 3, () => 'a burst grows from the centre ' + r2([r0, r1]));
  });
  toolTest('flashTrans', {
    sel: () => [], created: 1, readSel: top, removeSel: top, params: { duration: 0.8 }, update: { style: 'dip', color: '#000000' },
    after: ({ c }) => {
      const A = c.layer(1), F = (t) => FX(A, 'Flash - Tint FX', 'ADBE Tint-0003', t);
      check(A.adjustmentLayer === true && near(A.outPoint, 0.8, 1e-6), 'an adjustment layer over the cut');
      check(near(F(0), 0, 0.1) && near(F(0.28), 100, 0.1) && F(0.79) < 1, () => 'white at the peak, gone by the end ' + r2([F(0), F(0.28), F(0.79)]));
      check(F(0.14) < F(0.4) && F(0.4) < F(0.28), 'quick attack, slower fade');
      check(FX(A, 'Flash - Bloom FX', 'ADBE Glo2-0004', 0.28) > 0.9, 'bloom at the peak');
    },
    afterUpdate: ({ c }) => {
      const A = c.layer(1), F = (t) => FX(A, 'Flash - Tint FX', 'ADBE Tint-0003', t);
      check(near(F(0.24), 100, 0.1) && near(F(0.36), 100, 0.1), 'dip holds on the colour');
      check(near(FX(A, 'Flash - Tint FX', 'ADBE Tint-0001', 0).slice(0, 3), [0, 0, 0], 0.001) && near(FX(A, 'Flash - Tint FX', 'ADBE Tint-0002', 0).slice(0, 3), [0, 0, 0], 0.001), 'dip to black');
    }
  });
  test('flash: strobe and exposure burn', () => {
    let k = rig('flashTrans', () => [], { style: 'strobe', strobes: 4, duration: 1 });
    const A = k.c.layer(1);
    let flips = 0, prev = -1;
    for (let t = 0; t < 1; t += 0.01) { const on = FX(A, 'Flash - Tint FX', 'ADBE Tint-0003', t) > 20 ? 1 : 0; if (on !== prev) { flips++; prev = on; } }
    check(flips >= 8, () => 'four strobes ' + flips);
    k = rig('flashTrans', () => [], { style: 'burn' });
    const B = k.c.layer(1);
    check(FX(B, 'Flash - Exposure FX', 'ADBE Brightness & Contrast 2-0001', 0.28) > 140 && FX(B, 'Flash - Tint FX', 'ADBE Tint-0003', 0.28) < 20, 'burn: exposure, little fill');
  });

  // ---------------------------------------------------------------- blur dissolve
  toolTest('blurDissolve', {
    sel: (s) => [s.en], params: { amount: 60, scale: 108, duration: 0.7 }, update: { type: 'zoom' },
    after: ({ s }) => {
      const L = s.en, G = (t) => FX(L, 'Blur Dissolve - Soft FX', 'ADBE Gaussian Blur 2-0001', t);
      check(near(G(0), 60, 0.01) && near(G(1), 0, 0.01), () => 'blur clears ' + r2([G(0), G(1)]));
      check(near(O(L, 0), 0, 0.01) && near(O(L, 1), 100, 0.01), 'fades in');
      check(near(S(L, 0), [108, 108], 0.01) && near(S(L, 1), [100, 100], 0.01), 'settles from 108 %');
      check(FX(L, 'Blur Dissolve - Glow FX', 'ADBE Glo2-0004', 0) > 0.39 && FX(L, 'Blur Dissolve - Glow FX', 'ADBE Glo2-0004', 1) < 0.001, 'glow while blurred');
      check(near(FX(L, 'Blur Dissolve - Directional FX', 'ADBE Motion Blur-0002', 0), 0, 0.001), 'soft only');
    },
    afterUpdate: ({ s }) => {
      const L = s.en;
      check(near(FX(L, 'Blur Dissolve - Zoom FX', 'ADBE Radial Blur-0001', 0), 30, 0.01) && FX(L, 'Blur Dissolve - Zoom FX', 'ADBE Radial Blur-0003', 0) === 2, 'zoom blur');
      check(near(FX(L, 'Blur Dissolve - Soft FX', 'ADBE Gaussian Blur 2-0001', 0), 0, 0.001), 'no soft blur with zoom');
    }
  });
  test('blur dissolve: directional, out at the end, scale about the content centre', () => {
    let k = rig('blurDissolve', (s) => [s.cards[0]], { type: 'dir', angle: 0, mode: 'out', duration: 1 });
    const L = k.s.cards[0];
    check(near(FX(L, 'Blur Dissolve - Directional FX', 'ADBE Motion Blur-0002', 9.99), 90, 0.5) && near(FX(L, 'Blur Dissolve - Directional FX', 'ADBE Motion Blur-0001', 0), 90, 0.01),
      'horizontal streak at the end');
    check(near(O(L, 5), 100, 0.01) && O(L, 9.95) < 5, 'out at the layer end');
    k = rig('blurDissolve', (s) => [s.en], { scale: 150 });
    const c0 = spot(k.ae, k.s.en, [0.5, 0.5], 2), c1 = spot(k.ae, k.s.en, [0.5, 0.5], 0.1);
    check(near(c0, c1, 0.05), () => 'scales about the text centre ' + r2([c0, c1]));
  });

  // ---------------------------------------------------------------- flip 3D
  toolTest('flip3d', {
    sel: (s) => [s.cards[1]], params: { duration: 0.8 }, update: { style: 'doorL' },
    after: ({ s, ae }) => {
      const L = s.cards[1];
      check(L.threeDLayer === true, 'the layer turns 3D');
      check(near(RY(L, 0), 90, 0.01) && near(RY(L, 1), 0, 0.01), () => 'flips in from edge-on ' + r2([RY(L, 0), RY(L, 1)]));
      check(near(O(L, 0), 0, 0.01) && near(O(L, 1), 100, 0.01), 'fades in');
      const c0 = spot(ae, L, [0.5, 0.5], 1, true), c1 = spot(ae, L, [0.5, 0.5], 0.2, true);
      check(near(c0, c1, 0.05), () => 'turns round its centre ' + r2([c0, c1]));
    },
    afterUpdate: ({ s, ae }) => {
      const L = s.cards[1];
      const h0 = spot(ae, L, [0, 0.5], 1, true), h1 = spot(ae, L, [0, 0.5], 0.2, true), free = spot(ae, L, [1, 0.5], 0.2, true);
      check(near(h0, h1, 0.05), () => 'a door turns on its left edge ' + r2([h0, h1]));
      check(free[2] > 20, () => 'the free edge swings away from the viewer ' + r2(free));
    }
  });
  test('flip 3D: every hinge, push back, 2D layers come back flat', () => {
    for (const [style, f, far] of [['doorR', [1, 0.5], [0, 0.5]], ['foldT', [0.5, 0], [0.5, 1]], ['foldB', [0.5, 1], [0.5, 0]], ['flipX', [0.5, 0.5], null]]) {
      const k = rig('flip3d', (s) => [s.cards[0]], { style }, (s) => { prop(s.cards[0], 'ADBE Anchor Point').setValue([90, -40]); prop(s.cards[0], 'ADBE Rotate Z').setValue(15); });
      const L = k.s.cards[0];
      const a = spot(k.ae, L, f, 1, true), b = spot(k.ae, L, f, 0.15, true);
      check(near(a, b, 0.05), () => `${style}: the hinge stays put ${r2([a, b])}`);
      if (far) { check(spot(k.ae, L, far, 0.15, true)[2] > 20, `${style}: the free edge swings away`); }
      if (style === 'flipX') { check(Math.abs(prop(L, 'ADBE Rotate X')._post(0.1)) > 10 && near(RY(L, 0.1), 0, 0.001), 'flip vertical turns round X'); }
    }
    const k = rig('flip3d', (s) => [s.cards[0]], { push: 400 });
    check(near(P(k.s.cards[0], 0)[2], 400, 0.01) && near(P(k.s.cards[0], 1)[2], 0, 0.01), 'pushed back while turned');
    k.c.select([k.s.cards[0]]);
    k.call('remove', 'flip3d');
    check(k.s.cards[0].threeDLayer === false, 'a 2D layer comes back 2D');
    const k2 = rig('flip3d', (s) => [s.cards[0]], {}, (s) => { s.cards[0].threeDLayer = true; });
    k2.c.select([k2.s.cards[0]]);
    k2.call('remove', 'flip3d');
    check(k2.s.cards[0].threeDLayer === true, 'a 3D layer stays 3D');
  });

  // ---------------------------------------------------------------- cube turn
  // the faces sit on one spot, as cube faces do
  const stack = (s) => { for (const L of s.cards) { prop(L, 'ADBE Position').setValue([960, 540]); } };
  toolTest('cubeTurn', {
    setup: (s) => stack(s), sel: (s) => s.cards, created: 1, params: { order: 'selection', hold: 1.5, duration: 0.9 }, update: { loop: true },
    after: ({ s, ae }) => {
      const [A, B, C] = s.cards;
      check(A.threeDLayer && B.threeDLayer && C.threeDLayer, 'the faces turn 3D');
      check(near(O(A, 0), 100, 0.01) && near(O(B, 0), 0, 0.01) && near(O(C, 0), 0, 0.01), 'the first face shows first');
      const t = 2.4 - 0.45;
      check(near(RY(A, t), 45, 0.01) && near(RY(B, t), -45, 0.01), () => 'halfway through the first turn ' + r2([RY(A, t), RY(B, t)]));
      const ea = spot(ae, A, [1, 0.5], t, true), eb = spot(ae, B, [0, 0.5], t, true);
      check(near(ea, eb, 0.05), () => 'the faces meet at the cube edge ' + r2([ea, eb]));
      check(near(O(C, 4.8), 100, 0.01) && near(RY(C, 4.8), 0, 0.01) && near(O(A, 4.8), 0, 0.01), 'the third face at the front after two turns');
      check(near(O(C, 9), 100, 0.01), 'without a loop the last face stays');
      check(near(FX(A, 'Cube - Shade FX', 'ADBE Brightness & Contrast 2-0001', t), -40 * 1.2 * Math.SQRT1_2, 0.01), 'faces darken as they turn');
      const c0 = spot(ae, A, [0.5, 0.5], 0, true);
      check(near(c0, [960, 540, 0], 0.05), () => 'the front face sits where it was ' + r2(c0));
    },
    afterUpdate: ({ s }) => {
      const [A, , C] = s.cards, t = 7.2 - 0.45;
      check(near(RY(C, t), 45, 0.01) && near(RY(A, t), -45, 0.01) && O(A, t) > 99, () => 'the loop turns back to the first face ' + r2([RY(C, t), RY(A, t)]));
    }
  });
  test('cube turn: up and down turn round X, push back', () => {
    const k = rig('cubeTurn', (s) => s.cards, { order: 'selection', direction: 'up', push: 50 }, stack);
    const [A, B] = k.s.cards, t = 1.95, X = (L) => prop(L, 'ADBE Rotate X')._post(t);
    check(near(X(A), -45, 0.01) && near(X(B), 45, 0.01) && near(RY(A, t), 0, 0.001), () => 'up: round X ' + r2([X(A), X(B)]));
    const ea = spot(k.ae, A, [0.5, 1], t, true), eb = spot(k.ae, B, [0.5, 0], t, true);
    check(near(ea, eb, 0.05), () => 'the faces meet ' + r2([ea, eb]));
    check(P(A, t)[2] > 50, 'pushed back mid-turn');
  });

  // ---------------------------------------------------------------- page curl
  // CC Page Turn folds the effect's whole area (on a text or shape layer the comp's frame, 1920 x 1080 here) by
  // lifting one corner of it to the fold position. Page Curl lifts the frame's corner on the layer's side to that
  // corner's mirror image across the line half way between the layer's corner and where it goes, so the fold is
  // the layer's own and nothing has to move. Which Controls value lifts which corner After Effects shows once a
  // session (a page in a comp of its own, read with sampleImage); the mock has no pixels unless a test gives
  // some, so for the bottom right the tool takes the value a new CC Page Turn starts with (it curls that corner:
  // 6, in After Effects and the mock), and for the others its guess (top left 3, top right 4, bottom left 5)
  // mirror(B, C, F): B mirrored across the line half way between C and F
  const mirror = (B, C, F) => {
    const n = [F[0] - C[0], F[1] - C[1]], l = Math.hypot(n[0], n[1]);
    if (l < 0.01) { return B.slice(); }
    const u = [n[0] / l, n[1] / l], dd = (B[0] - (C[0] + F[0]) / 2) * u[0] + (B[1] - (C[1] + F[1]) / 2) * u[1];
    return [B[0] - 2 * dd * u[0], B[1] - 2 * dd * u[1]];
  };
  // where X lies from the fold CC Page Turn makes lifting B to P: > 0 on the side that turns over
  const side = (B, P, X) => {
    const u = [B[0] - P[0], B[1] - P[1]], l = Math.hypot(u[0], u[1]);
    return l < 0.01 ? -1 : ((X[0] - (B[0] + P[0]) / 2) * u[0] + (X[1] - (B[1] + P[1]) / 2) * u[1]) / l;
  };
  // xf(L, fx, X, t): the point X through one of the Transform effects a held page needs
  const xf = (L, name, X, t) => {
    const a = FX(L, name, 'ADBE Geometry2-0001', t), p = FX(L, name, 'ADBE Geometry2-0002', t), k = FX(L, name, 'ADBE Geometry2-0003', t) / 100;
    return [p[0] + (X[0] - a[0]) * k, p[1] + (X[1] - a[1]) * k];
  };
  const fxOrder = (L) => { const g = L.property('ADBE Effect Parade'), out = []; for (let i = 1; i <= g.numProperties; i++) { out.push(g.property(i)._name); } return out; };
  // a stand-in for After Effects' pixels of the measuring page: Controls v lifts corner LIFT[v] of the 64 px page
  // to the fold position, held on the page if held; alpha 0 where the page turned over. CLASSIC[v]: a value whose
  // fold turns with Fold Direction, 'half' the right half away at 0 and the left half half round (After Effects'
  // 1 and 2), 'corner' the bottom right at 0 and the top left half round. Any other value: no single corner
  const curlPixels = (LIFT, held, CLASSIC = { 1: 'half', 2: 'half' }) => (L, p) => {
    const src = L.source;
    if (!src || !/Curl Corners/.test(src.name || '')) { return [0, 0, 0, 0]; }
    // (by index: while the host runs, the mock finds nothing by the match names of an unverified effect)
    const e = src.layer(1).property('ADBE Effect Parade').property(1);
    const v = e.property(1).value, F0 = e.property(2).value, dir = ((e.property(3).value % 360) + 360) % 360, cl = CLASSIC[v];
    if (cl === 'half') { return [1, 1, 1, (dir < 1 ? p[0] > 32 : p[0] < 32) ? 0 : 1]; }
    const B = cl === 'corner' ? (dir < 1 ? [64, 64] : [0, 0]) : LIFT[v], F = held ? [Math.min(Math.max(F0[0], 0), 64), Math.min(Math.max(F0[1], 0), 64)] : F0;
    if (!B) { return [1, 1, 1, 0.5]; }
    return [1, 1, 1, side(B, F, p) > 0 ? 0 : 1];
  };
  const C1 = [660, 870], O1 = [300, 650];
  toolTest('pageCurl', {
    sel: (s) => [s.cards[0]], params: { mode: 'in', duration: 1.2, arc: 0 }, update: { corner: 'tl' },
    after: ({ s }) => {
      const L = s.cards[0], F = (t) => FX(L, 'Page Curl - Curl FX', 'CC Page Turn-0002', t), ctl = (t) => FX(L, 'Page Curl - Curl FX', 'CC Page Turn-0001', t);
      check(ctl(0.6) === 6 && ctl(1.3) === 6, () => 'the frame\'s bottom right corner, by the value a new one starts with (6): ' + ctl(0.6));
      // half way (0.6 s) the card's corner goes to its far corner: the frame's corner [1920, 1080] goes to its
      // mirror image across the line half way, off the frame to the top left (After Effects follows it there)
      const want = mirror([1920, 1080], C1, O1);
      check(near(F(0.6), want, 0.01) && near(want, [-461.7, -375.6], 0.5), () => 'half way ' + r2([F(0.6), want]));
      // all along the fold runs between the card's corner and its far corner, and goes in from the frame's corner
      for (const t of [0.05, 0.3, 0.6, 0.9, 1.15]) {
        const p = F(t), a = side([1920, 1080], p, C1), b = side([1920, 1080], p, O1);
        check(a >= -0.01 && b <= 0.01 && p[0] <= 1920 && p[1] <= 1080, () => 'the fold at ' + t + ': ' + r2([p, a, b]));
      }
      check(Math.abs(side([1920, 1080], F(1.15), C1)) < 25, () => 'starts at the corner ' + r2(F(1.15)));
      // flat (1.3 s) the fold position is the frame's own corner
      check(near(F(1.3), [1920, 1080], 0.01), () => 'flat ' + r2(F(1.3)));
      check(near(O(L, 0), 0, 0.01) && near(O(L, 1.3), 100, 0.01), 'hidden while fully turned');
      check(near(FX(L, 'Page Curl - Curl FX', 'CC Page Turn-0008', 0), 80, 0.01), 'back opacity');
      check(near(FX(L, 'Page Curl - Curl FX', 'CC Page Turn-0004', 0.6), 60, 0.01), () => 'curl radius ' + r2(FX(L, 'Page Curl - Curl FX', 'CC Page Turn-0004', 0.6)));
      // nothing moves: the back of the page is the layer's own picture where the layer is (2.1.3 moved it, and
      // the back showed the letters mirrored at their old place)
      check(!fxOrder(L).some((n) => /Move FX|Back FX/.test(n)), () => 'no moves: ' + fxOrder(L).join(', '));
    },
    afterUpdate: ({ s }) => {
      // top left: the frame's [0, 0] is lifted (3, the guess); half way the card's corner [300, 650] goes to [660, 870]
      const L = s.cards[0], F = FX(L, 'Page Curl - Curl FX', 'CC Page Turn-0002', 0.6), want = mirror([0, 0], O1, C1);
      check(FX(L, 'Page Curl - Curl FX', 'CC Page Turn-0001', 0.6) === 3 && near(F, want, 0.01), () => 'top left corner ' + r2([F, want]));
    }
  });
  test('page curl: peels away at the end', () => {
    const k = rig('pageCurl', (s) => [s.cards[0]], { duration: 1, arc: 0 });
    const L = k.s.cards[0], F = (t) => FX(L, 'Page Curl - Curl FX', 'CC Page Turn-0002', t);
    // half way (9.5 s) the corner goes to the card's far corner [300, 650]
    check(near(F(5), [1920, 1080], 0.01) && near(F(9.5), mirror([1920, 1080], C1, O1), 0.01) && O(L, 9.999) === 0, () => 'flat, then peeled ' + r2([F(5), F(9.5)]));
  });
  test('page curl: Arc bends the corner\'s way, never out of the frame\'s corner', () => {
    // a wide card (720 x 110 at 200 % by 50 %) with Arc -40%: bent towards the bottom, the corner would start
    // out of the frame, and a fold point pulled out from the page's corner folds nothing (self check 12)
    const k = rig('pageCurl', (s) => [s.cards[0]], { mode: 'in', duration: 1.2, arc: -40 }, (s) => { s.cards[0].property('ADBE Transform Group').property('ADBE Scale').setValue([200, 50]); });
    const L = k.s.cards[0], F = (t) => FX(L, 'Page Curl - Curl FX', 'CC Page Turn-0002', t);
    for (const t of [0.05, 0.2, 0.6, 1, 1.15]) {
      const p = F(t);
      check(p[0] <= 1920 + 0.01 && p[1] <= 1080 + 0.01, () => 'in from the corner at ' + t + ': ' + r2(p));
    }
  });
  test('page curl: the corners After Effects shows are the ones it lifts', () => {
    // as if After Effects' menu ran 1 the Classic control, 2 bottom right, 3 bottom left, 4 top left, 5 top right
    // (6, the value a new one starts with, no single corner)
    const LIFT = { 2: [64, 64], 3: [0, 64], 4: [0, 0], 5: [64, 0] };
    const k = rig('pageCurl', (s) => [s.cards[0]], { mode: 'in', duration: 1.2, arc: 0 }, (s, c, ae) => { ae.prefs.sampleImage = curlPixels(LIFT, false, { 1: 'half' }); });
    const L = k.s.cards[0], ctl = (t) => FX(L, 'Page Curl - Curl FX', 'CC Page Turn-0001', t);
    check(ctl(0.6) === 2, () => 'bottom right is 2 here: ' + ctl(0.6));
    check(!fxOrder(L).some((n) => /Move FX|Back FX/.test(n)), 'followed past the page: nothing moves');
    check(!k.ae.app.project.items.some((it) => it && /SaaSFlow Curl/.test(it.name || '')), 'the measuring comps are gone');
    const r = k.call('update', 'pageCurl', asciiJSON({ corner: 'tl' }));
    check(r.ok && ctl(0.6) === 4, () => 'top left is 4 here: ' + ctl(0.6));
  });
  test('page curl: the value a new CC Page Turn starts with is a corner, the Classic control never', () => {
    // as After Effects showed it (self check 14), but 1 lifting the bottom right at its Fold Direction: 1 and 2
    // follow Fold Direction, 3 top left, 4 top right, 5 bottom left, 6 bottom right (the value it starts with)
    const LIFT = { 3: [0, 0], 4: [64, 0], 5: [0, 64], 6: [64, 64] };
    const k = rig('pageCurl', (s) => [s.cards[0]], { mode: 'in', duration: 1.2, arc: 0 }, (s, c, ae) => { ae.prefs.sampleImage = curlPixels(LIFT, false, { 1: 'corner', 2: 'half' }); });
    const L = k.s.cards[0], ctl = (t) => FX(L, 'Page Curl - Curl FX', 'CC Page Turn-0001', t);
    check(ctl(0.6) === 6, () => 'bottom right is 6 here: ' + ctl(0.6));
    const r = k.call('update', 'pageCurl', asciiJSON({ corner: 'tl' }));
    check(r.ok && ctl(0.6) === 3, () => 'top left is 3 here: ' + ctl(0.6));
  });
  test('page curl: a page held at its edge moves a text or shape layer onto the frame\'s corner', () => {
    // as measured with a fold point that After Effects holds on the page (2.1.3's way, with the paper as the
    // back). The card at 400 %: 1440 x 880, its corner at [1200, 1200]. Twice across it is 2880 x 1760, more than
    // the frame: while it turns it is 1916 / 2880 = 0.665 and 1076 / 1760 = 0.611 of its size, the smaller
    const LIFT = { 2: [0, 0], 3: [64, 0], 4: [64, 64], 5: [0, 64] };
    const k = rig('pageCurl', (s) => [s.cards[0]], { mode: 'in', duration: 1.2, arc: 0 }, (s, c, ae) => {
      ae.prefs.sampleImage = curlPixels(LIFT, true, { 1: 'half' });
      s.cards[0].property('ADBE Transform Group').property('ADBE Scale').setValue([400, 400]);
    });
    const L = k.s.cards[0], F = (t) => FX(L, 'Page Curl - Curl FX', 'CC Page Turn-0002', t), sc = 1076 / 1760;
    const mv = (X, t) => xf(L, 'Page Curl - Move FX', X, t), bk = (X, t) => xf(L, 'Page Curl - Back FX', X, t);
    const o = fxOrder(L), a = o.indexOf('Page Curl - Move FX'), b = o.indexOf('Page Curl - Curl FX'), c = o.indexOf('Page Curl - Back FX');
    check(a >= 0 && a < b && b < c, () => 'move, curl, back: ' + o.join(', '));
    check(FX(L, 'Page Curl - Curl FX', 'CC Page Turn-0001', 0.6) === 4, 'bottom right as measured');
    check(fxOf(L, 'Page Curl - Curl FX').property('CC Page Turn-0007').value === 0, 'the back is the paper alone');
    check(near(FX(L, 'Page Curl - Move FX', 'ADBE Geometry2-0003', 0.6), 100 * sc, 0.01), () => 'scale ' + r2(FX(L, 'Page Curl - Move FX', 'ADBE Geometry2-0003', 0.6)));
    check(near(mv([1200, 1200], 0.6), [1920, 1080], 0.01) && near(bk(mv([100, 500], 0.6), 0.6), [100, 500], 0.01), () => 'to the frame\'s corner and back ' + r2(mv([1200, 1200], 0.6)));
    check(near(F(0.6), [1920 - 1440 * sc, 1080 - 880 * sc], 0.01), () => 'half way, smaller ' + r2(F(0.6)));
    check(near(FX(L, 'Page Curl - Curl FX', 'CC Page Turn-0004', 0.6), 60 * 4 * sc, 0.01), 'the curl as much smaller');
    for (const t of [0.01, 0.05, 0.2, 0.6, 1, 1.19]) {
      const p = F(t);
      check(p[0] >= 0 && p[0] <= 1920 && p[1] >= 0 && p[1] <= 1080, () => 'on the frame at ' + t + ': ' + r2(p));
    }
    // flat: nothing moves; the moves have no motion blur of their own
    check(near(mv([1200, 1200], 1.3), [1200, 1200], 0.01) && near(F(1.3), [1920, 1080], 0.01), 'flat');
    check(FX(L, 'Page Curl - Move FX', 'ADBE Geometry2-0009', 0) === 0 && FX(L, 'Page Curl - Back FX', 'ADBE Geometry2-0010', 0) === 0, 'no shutter');
  });
  test('page curl: on footage the fold position is the layer\'s own corner', () => {
    // footage runs its effects on its own pixels (1200 x 700): the page is the layer, so no mirror image
    const k = rig('pageCurl', (s) => [s.img], { mode: 'in', duration: 1, arc: 0 });
    const L = k.s.img, F = (t) => FX(L, 'Page Curl - Curl FX', 'CC Page Turn-0002', t);
    check(near(F(0), [-1200, -700], 0.01) && near(F(0.5), [0, 0], 0.01) && near(F(1.1), [1200, 700], 0.01), () => 'turned, half way, home ' + r2([F(0), F(0.5), F(1.1)]));
    check(!fxOrder(L).some((n) => /Move FX|Back FX/.test(n)), () => 'nothing moved on footage: ' + fxOrder(L).join(', '));
  });
}
