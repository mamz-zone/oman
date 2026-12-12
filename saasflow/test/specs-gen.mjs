// SaaSFlow 2.0 generators: Gradient, Grid and Blob backgrounds (gen.bg), Arrow, Mark Around, Callout (gen.annot),
// Animated Shape, Wave Lines, Liquid Blob (gen.shapes). Backgrounds go to the bottom of the stack for the whole
// comp; Mark Around is a shape layer parented to the layer it marks.

// layer rigs for the shared tests (awkward layers, lone text and shape layers)
export const LAYER5 = ['markAround'];
// mid-timeline specs
export const TIMED5 = { markAround: { sel: (s) => [s.cards[1]] } };
// creators: layers made per apply
export const CREATORS5 = { gradientBg: 1, gridBg: 1, blobsBg: 1, arrowDraw: 1, callout: 2, shapeAnim: 1, waveLines: 1, liquidBlob: 1 };

export function registerGen(h) {
  const { test, check, toolTest, boot, scene, prop, fxOf, near, r2, asciiJSON, evalAll, syntaxAll } = h;
  const root = (L) => L.property('ADBE Root Vectors Group');
  function G(L, path) { let g = null, c = root(L); for (const n of path) { g = c.property(n); c = g.property('ADBE Vectors Group'); } return g; }
  const XF = (L, path, mn, t) => G(L, path).property('ADBE Vector Transform Group').property(mn)._post(t);
  const IT = (L, path, name, mn, t) => G(L, path).property('ADBE Vectors Group').property(name).property(mn)._post(t);
  const P = (L, t) => prop(L, 'ADBE Position')._post(t);
  const FX = (L, name, key, t) => fxOf(L, name).property(key)._post(t);
  const named = (c, n) => c._layers.find((L) => L.name === n);
  const byName = (n) => (s, c) => [named(c, n)];
  function rig(id, sel, params, time) {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    c.time = time || 0;
    c.select(sel(s));
    const r = call('apply', id, asciiJSON(params || {}));
    check(r.ok, () => id + ' apply ' + JSON.stringify(r));
    syntaxAll(c, id);
    evalAll(c, id);
    return { ae, call, s, c, r };
  }
  const creator = (id, name, spec) => toolTest(id, Object.assign({ sel: () => [], created: CREATORS5[id], readSel: byName(name), removeSel: byName(name) }, spec));
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  // ---------------------------------------------------------------- gen.bg
  creator('gradientBg', 'SaaSFlow Gradient BG', {
    params: { motion: 'drift', speed: 0.25, amount: 40 }, update: { style: 'radial', motion: 'rotate' }, t1: 0, t2: 1,
    after: ({ c }) => {
      const D = named(c, 'SaaSFlow Gradient BG');
      check(D.index === c.numLayers && near(D.inPoint, 0) && near(D.outPoint, c.duration), 'at the bottom, the whole comp long');
      const p1 = (t) => FX(D, 'Gradient BG - Gradient FX', 'ADBE 4ColorGradient-0001', t);
      check(dist(p1(0), p1(1)) > 50, () => 'the colours drift ' + r2([p1(0), p1(1)]));
      check(near(p1(0), [230.4, 1080 * (0.15 + 0.4 * 0.22)], 0.01), () => 'starting near the top left ' + r2(p1(0)));
      check(near(FX(D, 'Gradient BG - Gradient FX', 'ADBE 4ColorGradient-0002', 0), [0.486, 0.227, 0.929, 1], 0.002), 'color 1');
      check(near(FX(D, 'Gradient BG - Ramp FX', 'ADBE Ramp-0007', 0), 100, 1e-6), 'the ramp is blended away in the four-corner style');
      check(near(FX(D, 'Gradient BG - Grain FX', 'ADBE Noise-0001', 0), 4, 1e-6), 'a little grain');
    },
    afterUpdate: ({ c }) => {
      const D = named(c, 'SaaSFlow Gradient BG');
      check(near(FX(D, 'Gradient BG - Ramp FX', 'ADBE Ramp-0007', 0), 0, 1e-6) && FX(D, 'Gradient BG - Ramp FX', 'ADBE Ramp-0005', 0) === 2, 'a radial ramp shows');
      check(near(FX(D, 'Gradient BG - Ramp FX', 'ADBE Ramp-0001', 1), [960, 540], 1e-6), 'from the middle');
    }
  });
  creator('gridBg', 'SaaSFlow Grid BG', {
    params: { scroll: 'up', speed: 30, spacing: 80 }, update: { style: 'dots', scroll: 'diag' }, t1: 0, t2: 1,
    after: ({ c }) => {
      const S = named(c, 'SaaSFlow Grid BG');
      check(S.index === c.numLayers && near(P(S, 0), [960, 540]), 'at the bottom, in the middle');
      check(IT(S, ['Lines', 'Verticals'], 'Across', 'ADBE Vector Repeater Copies', 0) === 27 && IT(S, ['Lines', 'Horizontals'], 'Down', 'ADBE Vector Repeater Copies', 0) === 17, 'enough lines to fill the frame');
      check(near(XF(S, ['Lines'], 'ADBE Vector Position', 1), [0, -30], 1e-6) && near(XF(S, ['Lines'], 'ADBE Vector Position', 3), [0, -10], 1e-6), () => 'scrolls up and wraps ' + r2(XF(S, ['Lines'], 'ADBE Vector Position', 3)));
      check(XF(S, ['Lines'], 'ADBE Vector Group Opacity', 0) === 22 && XF(S, ['Dots'], 'ADBE Vector Group Opacity', 0) === 0, 'lines only');
      check(XF(S, ['Backdrop'], 'ADBE Vector Group Opacity', 0) === 100, 'on a backdrop');
    },
    afterUpdate: ({ c }) => {
      const S = named(c, 'SaaSFlow Grid BG');
      check(XF(S, ['Dots'], 'ADBE Vector Group Opacity', 0) === 22 && XF(S, ['Lines'], 'ADBE Vector Group Opacity', 0) === 0, 'dots only');
      check(near(XF(S, ['Dots'], 'ADBE Vector Position', 1), [30, -30], 1e-6), 'diagonal');
      check(IT(S, ['Dots'], 'Down', 'ADBE Vector Repeater Copies', 0) === 17, 'rows of dots');
    }
  });
  creator('blobsBg', 'SaaSFlow Blobs BG', {
    params: { count: 5, softness: 220 }, update: { count: 8, backdrop: false }, t1: 0, t2: 2,
    after: ({ c }) => {
      const S = named(c, 'SaaSFlow Blobs BG');
      check(S.index === c.numLayers, 'at the bottom');
      check(XF(S, ['Blob 5'], 'ADBE Vector Group Opacity', 0) === 85 && XF(S, ['Blob 6'], 'ADBE Vector Group Opacity', 0) === 0, 'five blobs');
      const p = (t) => XF(S, ['Blob 1'], 'ADBE Vector Position', t);
      check(dist(p(0), p(2)) > 20, () => 'drifting ' + r2([p(0), p(2)]));
      // Fast Box Blur, three passes (a Gaussian Blur this large left a dark rim round each blob)
      check(near(FX(S, 'Blobs BG - Soften FX', 'ADBE Box Blur2-0001', 0), 220 * 0.55, 1e-6) && FX(S, 'Blobs BG - Soften FX', 'ADBE Box Blur2-0002', 0) === 3 &&
        FX(S, 'Blobs BG - Soften FX', 'ADBE Box Blur2-0004', 0) === 1, 'soft, with edges repeated');
      const cols = [1, 2, 3].map((i) => IT(S, ['Blob ' + i], 'Blob Fill', 'ADBE Vector Fill Color', 0).slice(0, 3));
      check(dist(cols[0], cols[1]) > 0.1 && dist(cols[1], cols[2]) > 0.1, 'three colours');
    },
    afterUpdate: ({ c }) => {
      const S = named(c, 'SaaSFlow Blobs BG');
      check(XF(S, ['Blob 8'], 'ADBE Vector Group Opacity', 0) === 85 && XF(S, ['Backdrop'], 'ADBE Vector Group Opacity', 0) === 0, 'eight blobs, no backdrop');
    }
  });
  test('backgrounds stay at the bottom when layers are selected', () => {
    const k = rig('gridBg', (s) => [s.cards[0]], {});
    const S = named(k.c, 'SaaSFlow Grid BG');
    check(S.index === k.c.numLayers && near(S.inPoint, 0) && near(S.outPoint, k.c.duration), 'bottom, whole comp');
  });

  // ---------------------------------------------------------------- gen.annot
  const a25 = -25 * Math.PI / 180, v25 = [Math.cos(a25), Math.sin(a25)];
  creator('arrowDraw', 'SaaSFlow Arrow', {
    params: { length: 360, angle: -25, bend: 35, duration: 0.8, start: 0.2, easing: 'linear' }, update: { bend: 0, head: 'filled', dashed: true }, t1: 0.3, t2: 1.2,
    after: ({ c }) => {
      const S = named(c, 'SaaSFlow Arrow');
      check(near(P(S, 0), [960 - v25[0] * 180, 540 - v25[1] * 180], 0.01), () => 'centred on the comp ' + r2(P(S, 0)));
      const end = (t) => IT(S, ['Shaft'], 'Draw', 'ADBE Vector Trim End', t);
      check(near(end(0.2), 0, 1e-6) && near(end(0.6), 50, 0.01) && near(end(1.2), 100, 1e-6), () => 'draws on ' + r2([end(0.2), end(0.6), end(1.2)]));
      const hp = (t) => XF(S, ['Head'], 'ADBE Vector Position', t);
      check(near(hp(1.2), [v25[0] * 360, v25[1] * 360], 0.01), () => 'the head ends at the tip ' + r2(hp(1.2)));
      const d = dist(hp(0.6), [0, 0]);
      check(d > 100 && d < 300, () => 'the head rides the line ' + r2(hp(0.6)));
      check(XF(S, ['Head'], 'ADBE Vector Group Opacity', 0) === 0 && XF(S, ['Head'], 'ADBE Vector Group Opacity', 1.2) === 100, 'the head appears with the line');
      const rot = XF(S, ['Head'], 'ADBE Vector Rotation', 1.2);
      check(Math.abs(rot + 25) > 10, () => 'a bent line comes in at an angle ' + r2(rot));
      check(IT(S, ['Shaft'], 'Shaft Path', 'ADBE Vector Shape', 1).vertices.length === 25, '24 segments');
    },
    afterUpdate: ({ c }) => {
      const S = named(c, 'SaaSFlow Arrow');
      check(near(XF(S, ['Head'], 'ADBE Vector Rotation', 1.2), -25, 0.01), 'straight: the head points along it');
      check(near(IT(S, ['Head'], 'Head Fill', 'ADBE Vector Fill Opacity', 1), 100, 1e-6) && IT(S, ['Head'], 'Head Path', 'ADBE Vector Shape', 1).closed === true, 'a filled head');
      const ds = G(S, ['Shaft']).property('ADBE Vectors Group').property('Shaft Stroke').property('ADBE Vector Stroke Dashes');
      check(near(ds.property('ADBE Vector Stroke Dash 1')._post(1), 15.4, 1e-6), 'dashed');
    }
  });
  test('arrowDraw: points at the selected layer, wobbles when asked', () => {
    let k = rig('arrowDraw', (s) => [s.cards[1]], { length: 300, angle: -25, start: 0, duration: 0.5 });
    let S = named(k.c, 'SaaSFlow Arrow');
    const tip = XF(S, ['Head'], 'ADBE Vector Position', 2), p = P(S, 0);
    check(near([p[0] + tip[0], p[1] + tip[1]], [960 - v25[0] * 40, 760 - v25[1] * 40], 0.01), () => 'the tip stops just short of the card ' + r2([p, tip]));
    check(S.index === k.s.cards[1].index - 1, 'above the card');
    k = rig('arrowDraw', () => [], { wobble: 10, bend: 0 });
    S = named(k.c, 'SaaSFlow Arrow');
    const v = IT(S, ['Shaft'], 'Shaft Path', 'ADBE Vector Shape', 1).vertices;
    const off = v.map((q) => Math.abs(q[0] * v25[1] - q[1] * v25[0]));
    check(Math.max(...off) > 2 && near(off[0], 0) && near(off[24], 0, 1e-6), () => 'hand-drawn wobble, ends fixed ' + r2(off.slice(0, 5)));
  });
  const markOf = (c, L) => c._layers.find((H) => H.parent === L && H.name === L.name + ' Mark');
  toolTest('markAround', {
    sel: (s) => [s.cards[0]], created: 1, params: { style: 'circle', padding: 24, wobble: 0, duration: 0.8, start: 0, easing: 'linear' }, update: { style: 'cross' }, t1: 0.1, t2: 1,
    after: ({ s, c }) => {
      const S = markOf(c, s.cards[0]);
      check(S && S.index === s.cards[0].index - 1, 'a shape layer just above the card, parented to it');
      const end = (t) => IT(S, ['Mark'], 'Draw', 'ADBE Vector Trim End', t);
      check(near(end(0.4), 50, 0.01) && near(end(1), 100, 1e-6), () => 'draws round ' + r2([end(0.4), end(1)]));
      check(IT(S, ['Mark'], 'Draw', 'ADBE Vector Trim Type', 0) === 2, 'strokes one after the other');
      const v = IT(S, ['Mark'], 'Stroke 1', 'ADBE Vector Shape', 1).vertices, a = -100 * Math.PI / 180;
      check(near(v[0], [Math.cos(a) * 204, Math.sin(a) * 134], 0.01), () => 'an ellipse round the card with padding ' + r2(v[0]));
      check(v.length === 49 && dist(v[48], v[0]) > 10, 'overshoots its start');
      check(near(IT(S, ['Mark'], 'Ink', 'ADBE Vector Stroke Color', 0), [0.957, 0.247, 0.369, 1], 0.002), 'red ink');
    },
    afterUpdate: ({ s, c }) => {
      const S = markOf(c, s.cards[0]);
      const v1 = IT(S, ['Mark'], 'Stroke 1', 'ADBE Vector Shape', 1).vertices, v2 = IT(S, ['Mark'], 'Stroke 2', 'ADBE Vector Shape', 1).vertices;
      check(near(v1[0], [-204, -134], 0.01) && near(v1[2], [204, 134], 0.01) && near(v2[0], [204, -134], 0.01), () => 'a cross ' + r2([v1, v2]));
    }
  });
  test('markAround: underline, strike, box', () => {
    const k = rig('markAround', (s) => [s.en], { style: 'underline', wobble: 0, padding: 10 });
    const L = k.s.en, R = L.sourceRectAtTime(1), S = markOf(k.c, L);
    const v = IT(S, ['Mark'], 'Stroke 1', 'ADBE Vector Shape', 1).vertices;
    check(near(v[0], [R.left - 10, R.top + R.height + 5], 0.01), () => 'under the text ' + r2(v[0]));
    k.c.select([L]);
    k.call('update', 'markAround', asciiJSON({ style: 'box' }));
    const b = IT(S, ['Mark'], 'Stroke 1', 'ADBE Vector Shape', 1).vertices;
    check(b.length === 6 && near(b[2], [R.left + R.width + 10, R.top + R.height + 10], 0.01), () => 'a box ' + r2(b));
  });
  creator('callout', 'SaaSFlow Callout', {
    params: { direction: 'ur', rise: 140, run: 90, shelf: 220, start: 0.3, duration: 1, easing: 'linear' }, update: { direction: 'dl' }, t1: 0.35, t2: 1.5,
    after: ({ c }) => {
      const S = named(c, 'SaaSFlow Callout'), T = c.layer(S.index - 1);
      check(near(P(S, 0), [960, 540]) && T.parent === S && T.name === 'SaaSFlow Callout Text', 'a dot in the middle, its label parented to it');
      const v = IT(S, ['Leader'], 'Leader Path', 'ADBE Vector Shape', 2).vertices, shelf = 11 * 100 * 0.52 * 0.36 + 24;
      check(near(v[1], [90, -140]) && near(v[2], [90 + shelf, -140], 0.01), () => 'up and right, then a shelf as wide as the label ' + r2(v));
      check(near(IT(S, ['Leader'], 'Draw', 'ADBE Vector Trim End', 0.3), 0) && near(IT(S, ['Leader'], 'Draw', 'ADBE Vector Trim End', 2), 100), 'the line draws out');
      const op = (t) => prop(T, 'ADBE Opacity')._post(t);
      check(op(0.5) === 0 && near(op(2), 100), 'the label comes in last');
      const tp = P(T, 2);
      check(near(tp[0], 90 + shelf / 2, 0.01) && tp[1] < -140, () => 'over the shelf ' + r2(tp));
      check(near(prop(T, 'ADBE Scale')._post(0), [36, 36]), 'label size');
      check(near(IT(S, ['Dot'], 'Dot Shape', 'ADBE Vector Ellipse Size', 2), [16, 16]), 'the dot');
    },
    afterUpdate: ({ c }) => {
      const S = named(c, 'SaaSFlow Callout');
      const v = IT(S, ['Leader'], 'Leader Path', 'ADBE Vector Shape', 2).vertices;
      check(near(v[1], [-90, 140]) && v[2][0] < -300, () => 'down and left ' + r2(v));
    }
  });

  // ---------------------------------------------------------------- gen.shapes
  creator('shapeAnim', 'SaaSFlow Shape', {
    params: { shape: 'star', points: 5, size: 240, inner: 48, anim: 'pop', start: 0.3, duration: 0.8 }, update: { shape: 'circle', anim: 'draw', easing: 'linear' }, t1: 0.3, t2: 1.5,
    after: ({ c }) => {
      const S = named(c, 'SaaSFlow Shape');
      const sc = (t) => XF(S, ['Shape'], 'ADBE Vector Scale', t)[0];
      check(near(sc(0.3), 0, 1e-6) && near(sc(1.5), 100, 1e-6) && Math.max(sc(0.8), sc(0.9), sc(1)) > 100, () => 'pops in with an overshoot ' + r2([sc(0.3), sc(0.9), sc(1.5)]));
      check(near(IT(S, ['Shape'], 'Star Path', 'ADBE Vector Star Outer Radius', 1), 120) && near(IT(S, ['Shape'], 'Star Path', 'ADBE Vector Star Inner Radius', 1), 57.6, 1e-6), 'a star');
      check(IT(S, ['Shape'], 'Polygon Path', 'ADBE Vector Star Outer Radius', 1) === 0 && near(IT(S, ['Shape'], 'Circle Path', 'ADBE Vector Ellipse Size', 1), [0, 0]), 'nothing else');
      check(IT(S, ['Shape'], 'Polygon Path', 'ADBE Vector Star Type', 0) === 2, 'the polygon is a polygon');
      check(IT(S, ['Shape'], 'Outline', 'ADBE Vector Stroke Opacity', 1) === 0 && IT(S, ['Shape'], 'Fill', 'ADBE Vector Fill Opacity', 1) === 100, 'filled, no outline');
    },
    afterUpdate: ({ c }) => {
      const S = named(c, 'SaaSFlow Shape');
      check(near(IT(S, ['Shape'], 'Circle Path', 'ADBE Vector Ellipse Size', 1), [240, 240]) && IT(S, ['Shape'], 'Star Path', 'ADBE Vector Star Outer Radius', 1) === 0, 'a circle');
      const end = (t) => IT(S, ['Shape'], 'Draw', 'ADBE Vector Trim End', t);
      check(near(end(0.7), 50, 0.01) && near(end(2), 100), 'draws on');
      check(near(IT(S, ['Shape'], 'Outline', 'ADBE Vector Stroke Width', 0.7), 4.8, 1e-6) && IT(S, ['Shape'], 'Outline', 'ADBE Vector Stroke Opacity', 2) === 0, 'with a line only while drawing');
      check(near(IT(S, ['Shape'], 'Fill', 'ADBE Vector Fill Opacity', 0.7), 0) && near(IT(S, ['Shape'], 'Fill', 'ADBE Vector Fill Opacity', 2), 100), 'then fills');
    }
  });
  test('shapeAnim: points morph; loops pulse and spin', () => {
    let k = rig('shapeAnim', () => [], { shape: 'polygon', points: 8, anim: 'morph', easing: 'linear', start: 0, duration: 1 });
    let S = named(k.c, 'SaaSFlow Shape');
    const pts = (t) => IT(S, ['Shape'], 'Polygon Path', 'ADBE Vector Star Points', t);
    check(near(pts(0), 3) && near(pts(0.5), 5.5) && near(pts(2), 8), () => 'from a triangle to eight sides ' + r2([pts(0), pts(0.5), pts(2)]));
    k = rig('shapeAnim', () => [], { anim: 'loop', speed: 1, start: 0 });
    S = named(k.c, 'SaaSFlow Shape');
    check(near(XF(S, ['Shape'], 'ADBE Vector Rotation', 2), 180, 1e-6), 'spins');
  });
  creator('waveLines', 'SaaSFlow Waves', {
    params: { lines: 3, width: 1200, amplitude: 60, wavelength: 400, speed: 0.5, drawOn: 0.8 }, update: { lines: 6, style: 'pulse' }, t1: 1, t2: 2,
    after: ({ c }) => {
      const S = named(c, 'SaaSFlow Waves');
      check(XF(S, ['Wave 3'], 'ADBE Vector Group Opacity', 0) === 100 && XF(S, ['Wave 4'], 'ADBE Vector Group Opacity', 0) === 0, 'three lines');
      const v = (t) => IT(S, ['Wave 2'], 'Wave Path', 'ADBE Vector Shape', t).vertices;
      check(v(1).length === 81 && near(v(1)[0], [-600, 0], 1e-6) && near(v(1)[80][0], 600, 1e-6), 'across the width, tapered at the ends');
      const ys = v(1).map((q) => q[1]);
      check(Math.max(...ys) > 40 && Math.min(...ys) < -40 && Math.max(...ys) <= 60.01, () => 'a wave of the amplitude ' + r2([Math.min(...ys), Math.max(...ys)]));
      check(Math.abs(v(1)[40][1] - v(1.5)[40][1]) > 1, 'flowing');
      check(near(IT(S, ['Wave 1'], 'Draw', 'ADBE Vector Trim End', 0.4), 50, 1e-6), 'draws on');
      check(near(IT(S, ['Wave 1'], 'Wave Stroke', 'ADBE Vector Stroke Color', 0), [0.659, 0.333, 0.969, 1], 0.002) && near(IT(S, ['Wave 3'], 'Wave Stroke', 'ADBE Vector Stroke Color', 0), [0.133, 0.827, 0.933, 1], 0.002), 'colour ramp');
      const y0 = (n) => IT(S, [n], 'Wave Path', 'ADBE Vector Shape', 1).vertices[0][1];
      check(near(y0('Wave 1'), -26, 1e-6) && near(y0('Wave 3'), 26, 1e-6), 'stacked 26 px apart');
    },
    afterUpdate: ({ c }) => {
      const S = named(c, 'SaaSFlow Waves');
      check(XF(S, ['Wave 6'], 'ADBE Vector Group Opacity', 0) === 100, 'six lines');
    }
  });
  creator('liquidBlob', 'SaaSFlow Blob', {
    params: { size: 320, points: 8, wobble: 22, speed: 0.4 }, update: { points: 12, glow: 0 }, t1: 0, t2: 1.5,
    after: ({ c }) => {
      const S = named(c, 'SaaSFlow Blob');
      const sh = (t) => IT(S, ['Blob'], 'Blob Path', 'ADBE Vector Shape', t);
      const a = sh(0), b = sh(1.5);
      check(a.vertices.length === 8 && a.closed === true, 'a closed shape of 8 points');
      const rs = a.vertices.map((q) => Math.hypot(q[0], q[1]));
      check(Math.min(...rs) > 160 * 0.7 && Math.max(...rs) < 160 * 1.3, () => 'round-ish ' + r2(rs));
      check(dist(a.vertices[0], b.vertices[0]) > 1, 'it moves');
      check(Math.hypot(...a.outTangents[0]) > 20, 'smooth');
      check(near(FX(S, 'Blob - Glow FX', 'ADBE Glo2-0003', 0), 80, 1e-6), 'a glow');
    },
    afterUpdate: ({ c }) => {
      const S = named(c, 'SaaSFlow Blob');
      check(IT(S, ['Blob'], 'Blob Path', 'ADBE Vector Shape', 1).vertices.length === 12, '12 points');
    }
  });
}
