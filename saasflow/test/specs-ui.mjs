// SaaSFlow 2.0 UI and generator tools: Toggle, Progress, Slider (ui.controls), Toast, Loader, Status Icon
// (ui.feedback), Line Burst, Confetti, Sparkles (gen.bursts). Each makes a shape layer drawn round its own
// [0, 0]; Progress, Slider and Toast add a text layer parented to it.

// creators: layers made per apply
export const CREATORS4 = { uiToggle: 1, uiProgress: 2, uiSlider: 2, uiToast: 2, uiLoader: 1, uiStatus: 1, lineBurst: 1, confetti: 1, sparkles: 1 };

export function registerUI(h) {
  const { test, check, toolTest, boot, scene, prop, near, r2, asciiJSON, evalAll, syntaxAll } = h;
  const top = (s, c) => [c.layer(1)];
  const root = (L) => L.property('ADBE Root Vectors Group');
  function G(L, path) { let g = null, c = root(L); for (const n of path) { g = c.property(n); c = g.property('ADBE Vectors Group'); } return g; }
  const XF = (L, path, mn, t) => G(L, path).property('ADBE Vector Transform Group').property(mn)._post(t);
  const IT = (L, path, name, mn, t) => G(L, path).property('ADBE Vectors Group').property(name).property(mn)._post(t);
  const TXT = (L, t) => { const v = L.property('ADBE Text Properties').property('ADBE Text Document')._post(t); return typeof v === 'string' ? v : v.text; };
  const P = (L, t) => prop(L, 'ADBE Position')._post(t);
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
  const shapeOf = (c) => (c.layer(1).comment && String(c.layer(1).comment).indexOf('saasflow:') === 0 ? c.layer(2) : c.layer(1));
  const creator = (id, spec) => toolTest(id, Object.assign({ sel: () => [], created: CREATORS4[id], readSel: top, removeSel: top }, spec));

  // ---------------------------------------------------------------- ui.controls
  creator('uiToggle', {
    params: { width: 160, start: 0.5, duration: 0.4, easing: 'smooth' }, update: { width: 200, state: 'off' }, t1: 0.2, t2: 1.2,
    after: ({ c }) => {
      const S = c.layer(1), KX = (t) => XF(S, ['Toggle', 'Knob'], 'ADBE Vector Position', t)[0];
      check(S.name === 'SaaSFlow Toggle' && near(P(S, 0), [960, 540]), 'a shape layer in the middle of the comp');
      check(near(KX(0.2), -35.2, 0.01) && near(KX(1.2), 35.2, 0.01), () => 'the knob goes from the off side to the on side ' + r2([KX(0.2), KX(1.2)]));
      check(near(IT(S, ['Toggle', 'Track'], 'Track Shape', 'ADBE Vector Rect Size', 0), [160, 89.6], 0.01), 'track 160 x 89.6');
      const col = (t) => IT(S, ['Toggle', 'Track'], 'Track Fill', 'ADBE Vector Fill Color', t).slice(0, 3);
      check(near(col(0), [0.231, 0.204, 0.314], 0.01) && near(col(1.2), [0.486, 0.227, 0.929], 0.01), () => 'off colour to on colour ' + r2([col(0), col(1.2)]));
      const kw = IT(S, ['Toggle', 'Knob'], 'Knob Shape', 'ADBE Vector Rect Size', 0.7)[0];
      check(kw > 71.68 + 10, () => 'the knob stretches while it moves ' + r2(kw));
      check(XF(S, ['Toggle'], 'ADBE Vector Scale', 0.7)[0] < 95 && near(XF(S, ['Toggle'], 'ADBE Vector Scale', 1.2), [100, 100], 1e-6), 'pressed while it moves');
    },
    afterUpdate: ({ c }) => {
      const S = c.layer(1), KX = (t) => XF(S, ['Toggle', 'Knob'], 'ADBE Vector Position', t)[0];
      check(near(KX(0.2), 44, 0.01) && near(KX(1.2), -44, 0.01), () => 'on to off, wider ' + r2([KX(0.2), KX(1.2)]));
    }
  });
  test('uiToggle: toggles back and forth; sits on the selected layer', () => {
    const k = rig('uiToggle', (s) => [s.cards[2]], { toggles: 3, every: 1, start: 0, duration: 0.3, easing: 'linear' });
    const S = k.c._layers.find((L) => L.name === 'SaaSFlow Toggle'), KX = (t) => XF(S, ['Toggle', 'Knob'], 'ADBE Vector Position', t)[0];
    check(near(P(S, 0), [1440, 760]) && S.index === k.s.cards[2].index - 1, () => 'on the card, just above it ' + r2(P(S, 0)));
    check(KX(0.5) > 30 && KX(1.5) < -30 && KX(2.5) > 30 && KX(4) > 30, () => 'on, off, on ' + r2([KX(0.5), KX(1.5), KX(2.5), KX(4)]));
  });
  creator('uiProgress', {
    params: { from: 0, to: 80, duration: 2, start: 0, easing: 'linear' }, update: { style: 'ring', size: 200 },
    after: ({ c }) => {
      const T = c.layer(1), S = c.layer(2);
      check(S.name === 'SaaSFlow Progress' && T.parent === S && T.index === S.index - 1, 'the label is a text layer above the bar, parented to it');
      check(near(IT(S, ['Bar Fill'], 'Fill Shape', 'ADBE Vector Rect Size', 1), [256, 16], 0.01), 'filled to 40 % at 1 s');
      check(near(IT(S, ['Bar Fill'], 'Fill Shape', 'ADBE Vector Rect Position', 1), [-192, 0], 0.01), 'filling from the left end');
      check(near(IT(S, ['Bar Fill'], 'Fill Shape', 'ADBE Vector Rect Size', 3), [512, 16], 0.01), 'stops at 80 %');
      check(TXT(T, 1) === '40%' && TXT(T, 3) === '80%', () => 'the label counts ' + TXT(T, 1) + ' ' + TXT(T, 3));
      check(near(P(T, 1), [-64, -22], 0.01), () => 'the label rides above the head ' + r2(P(T, 1)));
      check(XF(S, ['Ring Fill'], 'ADBE Vector Group Opacity', 1) === 0 && XF(S, ['Bar Track'], 'ADBE Vector Group Opacity', 1) === 100, 'only the bar shows');
    },
    afterUpdate: ({ c }) => {
      const T = c.layer(1), S = c.layer(2);
      check(near(IT(S, ['Ring Fill'], 'Ring Trim', 'ADBE Vector Trim End', 1), 40, 0.01), 'the ring is trimmed to 40 %');
      check(XF(S, ['Ring Fill'], 'ADBE Vector Group Opacity', 1) === 100 && XF(S, ['Bar Track'], 'ADBE Vector Group Opacity', 1) === 0, 'only the ring shows');
      check(near(prop(T, 'ADBE Scale')._post(1), [44, 44], 0.01) && near(P(T, 1)[0], 0, 0.01), 'a big label in the middle of the ring');
    }
  });
  test('uiProgress: segments light up whole; no label', () => {
    const k = rig('uiProgress', () => [], { style: 'seg', from: 0, to: 100, duration: 2, start: 0, easing: 'linear', segments: 10, segGap: 8, label: false });
    const S = k.c.layer(2), T = k.c.layer(1), E = (t) => IT(S, ['Seg Fill'], 'Seg Trim', 'ADBE Vector Trim End', t);
    check(near(E(0.85), (4 * 64.8 - 8) / 6.4, 0.01) && near(E(0.79), (3 * 64.8 - 8) / 6.4, 0.01), () => 'four whole segments at 42 % ' + r2([E(0.79), E(0.85)]));
    check(near(E(0.05), 0, 1e-6) && near(E(2), 100, 0.01), 'none, then all');
    check(prop(T, 'ADBE Opacity')._post(1) === 0, 'label off');
  });
  creator('uiSlider', {
    params: { from: 20, to: 75, start: 0.3, duration: 1.2 }, update: { ticks: 4, decimals: 1 },
    after: ({ c }) => {
      const T = c.layer(1), S = c.layer(2), KX = (t) => XF(S, ['Knob'], 'ADBE Vector Position', t)[0];
      check(near(KX(0), -168, 0.01) && near(KX(2), 140, 0.01), () => 'the knob is dragged from 20 to 75 ' + r2([KX(0), KX(2)]));
      check(near(IT(S, ['Fill'], 'Fill Shape', 'ADBE Vector Rect Size', 2), [420, 8], 0.01), 'the fill follows');
      check(TXT(T, 0) === '20' && TXT(T, 2) === '75', () => 'the bubble shows the value ' + TXT(T, 0) + ' ' + TXT(T, 2));
      check(near(XF(S, ['Bubble'], 'ADBE Vector Position', 2), [140, -61.2], 0.01), 'the bubble floats over the knob');
      check(IT(S, ['Halo'], 'Halo Fill', 'ADBE Vector Fill Opacity', 0.9) > 20 && IT(S, ['Halo'], 'Halo Fill', 'ADBE Vector Fill Opacity', 2) === 0, 'a halo while dragging');
      check(IT(S, ['Ticks'], 'Tick Repeat', 'ADBE Vector Repeater Copies', 0) === 0, 'no ticks');
    },
    afterUpdate: ({ c }) => {
      const T = c.layer(1), S = c.layer(2);
      check(IT(S, ['Ticks'], 'Tick Repeat', 'ADBE Vector Repeater Copies', 0) === 5, '5 ticks');
      check(TXT(T, 2) === '75.0', () => 'one decimal ' + TXT(T, 2));
    }
  });

  // ---------------------------------------------------------------- ui.feedback
  creator('uiToast', {
    params: { start: 0.3, duration: 0.5, hold: 2.5, distance: 140, easing: 'smooth' }, update: { type: 'error', from: 'right' }, t1: 0, t2: 1.2,
    after: ({ c }) => {
      const T = c.layer(1), S = c.layer(2), off = (t) => XF(S, ['Toast'], 'ADBE Vector Position', t), op = (t) => XF(S, ['Toast'], 'ADBE Vector Group Opacity', t);
      check(near(off(0), [0, -140], 0.01) && near(off(1.2), [0, 0], 0.01) && near(off(3.9), [0, -140], 0.01), () => 'drops in from above and leaves ' + r2([off(0), off(1.2), off(3.9)]));
      check(op(0) === 0 && near(op(1.2), 100, 0.01) && near(op(3.9), 0, 0.01), 'fades with it');
      check(near(IT(S, ['Toast', 'Card'], 'Card Shape', 'ADBE Vector Rect Size', 1), [480, 88], 0.01), 'a 480 px card');
      check(near(P(T, 1.2)[0], -156, 0.01) && near(prop(T, 'ADBE Opacity')._post(1.2), 100, 0.01), () => 'the message sits right of the icon ' + r2(P(T, 1.2)));
      check(near(P(T, 0)[1] - P(T, 1.2)[1], -140, 0.01), 'and slides with the card');
      check(XF(S, ['Toast', 'Glyph Success'], 'ADBE Vector Group Opacity', 1) === 100 && XF(S, ['Toast', 'Glyph Error'], 'ADBE Vector Group Opacity', 1) === 0, 'a check mark');
      const tw = (t) => IT(S, ['Toast', 'Timer'], 'Timer Bar', 'ADBE Vector Rect Size', t)[0];
      check(near(tw(0.8), 448, 0.01) && near(tw(2.05), 224, 0.01), () => 'the timer line runs down over the hold ' + r2([tw(0.8), tw(2.05)]));
    },
    afterUpdate: ({ c }) => {
      const S = c.layer(2);
      check(near(XF(S, ['Toast'], 'ADBE Vector Position', 0), [140, 0], 0.01), 'from the right');
      check(XF(S, ['Toast', 'Glyph Error'], 'ADBE Vector Group Opacity', 1) === 100, 'a cross');
      check(near(IT(S, ['Toast', 'Icon'], 'Icon Fill', 'ADBE Vector Fill Color', 1), [0.937, 0.267, 0.267, 1], 0.001), 'in red');
    }
  });
  test('uiToast: the card grows with a long message', () => {
    const k = rig('uiToast', () => [], { minWidth: 200 });
    const S = k.c.layer(2);
    check(near(IT(S, ['Toast', 'Card'], 'Card Shape', 'ADBE Vector Rect Size', 1)[0], 13 * 52 * 0.3 + 112, 0.01), () => 'text width + icon + padding ' + r2(IT(S, ['Toast', 'Card'], 'Card Shape', 'ADBE Vector Rect Size', 1)));
  });
  test('uiToast: on a 4K comp the whole card grows, not only its width', () => {
    // the panel sends sizes in px for the comp (Min Width 480 at 1080 is 960 at 2160); what the rig draws at a
    // fixed size grows with them: 2.1.2's card was twice as wide but no taller, its text half size (self check 11)
    const { ae, call } = boot();
    const c = ae.newComp('Tall', 2160, 3840, 10, 30);
    c.select([]);
    const r = call('apply', 'uiToast', asciiJSON({ minWidth: 960, start: 0, duration: 0.5 }));
    if (!check(r.ok, () => 'apply ' + JSON.stringify(r))) { return; }
    syntaxAll(c, 'toast 4K');
    evalAll(c, 'toast 4K');
    const T = c.layer(1), S = c.layer(2);
    check(near(IT(S, ['Toast', 'Card'], 'Card Shape', 'ADBE Vector Rect Size', 1), [960, 176], 0.01), () => 'a 960 x 176 card ' + r2(IT(S, ['Toast', 'Card'], 'Card Shape', 'ADBE Vector Rect Size', 1)));
    check(near(IT(S, ['Toast', 'Icon'], 'Icon Disc', 'ADBE Vector Ellipse Size', 1), [88, 88], 0.01), 'an 88 px icon');
    check(near(prop(T, 'ADBE Scale')._post(1), [60, 60], 0.01), () => '60 px type ' + r2(prop(T, 'ADBE Scale')._post(1)));
    check(near(XF(S, ['Toast', 'Glyph Success'], 'ADBE Vector Scale', 1), [200, 200], 0.01), 'the check mark twice as big');
    check(near(P(T, 1)[0], -480 + 168, 0.01), () => 'the message right of the icon ' + r2(P(T, 1)));
  });
  creator('uiLoader', {
    params: { style: 'ring', speed: 1 }, update: { style: 'dots', count: 3 },
    after: ({ c }) => {
      const S = c.layer(1), off = (t) => IT(S, ['Loader', 'Ring Arc'], 'Arc Trim', 'ADBE Vector Trim Offset', t);
      check(off(1) > off(0.5) && off(0.5) > off(0), 'the arc spins');
      const e = [0, 0.5, 1].map((t) => IT(S, ['Loader', 'Ring Arc'], 'Arc Trim', 'ADBE Vector Trim End', t));
      check(near(e[0], 14, 0.01) && near(e[2], 70, 0.01), () => 'and grows and shrinks ' + r2(e));
      check(XF(S, ['Loader'], 'ADBE Vector Group Opacity', 0) === 0 && near(XF(S, ['Loader'], 'ADBE Vector Group Opacity', 1), 100, 0.01), 'fades in');
      check(XF(S, ['Loader', 'Dot 1'], 'ADBE Vector Group Opacity', 1) === 0, 'no dots in ring style');
    },
    afterUpdate: ({ c }) => {
      const S = c.layer(1);
      check(XF(S, ['Loader', 'Dot 3'], 'ADBE Vector Group Opacity', 1) === 100 && XF(S, ['Loader', 'Dot 4'], 'ADBE Vector Group Opacity', 1) === 0, 'three dots');
      const ys = [0.1, 0.3, 0.6].map((t) => IT(S, ['Loader', 'Dot 1'], 'Dot Shape', 'ADBE Vector Ellipse Position', t)[1]);
      check(new Set(ys.map((y) => y.toFixed(2))).size > 1 && Math.min(...ys) < -5, () => 'they bounce ' + r2(ys));
      check(near(IT(S, ['Loader', 'Dot 1'], 'Dot Shape', 'ADBE Vector Ellipse Position', 0.5)[0], -32, 0.01), 'spaced across the size');
    }
  });
  creator('uiStatus', {
    params: { start: 0.3, duration: 1.1 }, update: { type: 'error', look: 'outline' },
    after: ({ c }) => {
      const S = c.layer(1), ring = (t) => IT(S, ['Status', 'Ring'], 'Ring Draw', 'ADBE Vector Trim End', t);
      check(near(ring(0.3), 0, 0.01) && near(ring(0.86), 100, 0.01), () => 'the ring draws ' + r2([ring(0.3), ring(0.86)]));
      const gl = (t) => IT(S, ['Status', 'Check'], 'Draw', 'ADBE Vector Trim End', t);
      check(near(gl(0.6), 0, 0.01) && near(gl(2), 100, 0.01), 'then the check');
      check(near(IT(S, ['Status', 'Disc'], 'Disc Fill', 'ADBE Vector Fill Opacity', 2), 100, 0.01), 'filled');
      check(near(IT(S, ['Status', 'Check'], 'Glyph Stroke', 'ADBE Vector Stroke Color', 2), [1, 1, 1, 1], 1e-6), 'a white check on green');
      check(near(IT(S, ['Status', 'Ring'], 'Ring Stroke', 'ADBE Vector Stroke Color', 2), [0.133, 0.773, 0.369, 1], 0.001), 'green');
      check(near(XF(S, ['Status'], 'ADBE Vector Scale', 2), [100, 100], 0.01) && XF(S, ['Status'], 'ADBE Vector Group Opacity', 0) === 0, 'pops in, then rests');
      check(XF(S, ['Status', 'Burst'], 'ADBE Vector Group Opacity', 1.2) === 100 && XF(S, ['Status', 'Burst'], 'ADBE Vector Group Opacity', 2) === 0, 'a burst at the end of the pop');
      check(near(XF(S, ['Status', 'Check'], 'ADBE Vector Scale', 1), [90, 90], 0.01), 'glyph scaled to the size');
    },
    afterUpdate: ({ c }) => {
      const S = c.layer(1);
      check(XF(S, ['Status', 'Cross'], 'ADBE Vector Group Opacity', 1) === 100 && XF(S, ['Status', 'Check'], 'ADBE Vector Group Opacity', 1) === 0, 'a cross');
      check(near(IT(S, ['Status', 'Disc'], 'Disc Fill', 'ADBE Vector Fill Opacity', 2), 0, 0.01), 'outline only');
      check(near(IT(S, ['Status', 'Cross'], 'Glyph Stroke', 'ADBE Vector Stroke Color', 2), [0.937, 0.267, 0.267, 1], 0.001), 'red cross');
    }
  });

  // ---------------------------------------------------------------- gen.bursts
  creator('lineBurst', {
    time: 2, params: { duration: 0.6, lines: 12, travel: 70 }, update: { lines: 8, alternate: false }, t1: 2.05, t2: 2.4,
    after: ({ c }) => {
      const S = c.layer(1);
      check(near(S.inPoint, 2, 1e-6) && near(S.outPoint, 2.6, 1e-6), 'starts at the playhead, as long as the burst');
      const end = (t) => IT(S, ['Rays A'], 'Ray Trim', 'ADBE Vector Trim End', t), st = (t) => IT(S, ['Rays A'], 'Ray Trim', 'ADBE Vector Trim Start', t);
      check(near(end(2), 0, 0.01) && near(end(2.33), 100, 0.01) && near(st(2.6), 100, 0.01), () => 'shoots out and vanishes ' + r2([end(2), end(2.33), st(2.6)]));
      check(st(2.3) < end(2.3), 'the tail follows the head');
      check(IT(S, ['Rays A'], 'Rays', 'ADBE Vector Repeater Copies', 2) === 12, '12 rays');
      check(near(XF(S, ['Rays B'], 'ADBE Vector Rotation', 2), 15, 1e-6), 'the short rays sit between');
      check(near(XF(S, ['Rays A', 'Ray'], 'ADBE Vector Position', 2.6), [0, -70], 0.01), 'and travel out');
    },
    afterUpdate: ({ c }) => {
      const S = c.layer(1);
      check(IT(S, ['Rays A'], 'Rays', 'ADBE Vector Repeater Copies', 2) === 8 && XF(S, ['Rays B'], 'ADBE Vector Group Opacity', 2) === 0, '8 rays, no short ones');
    }
  });
  creator('confetti', {
    params: { style: 'up', pieces: 40, duration: 2.5 }, update: { style: 'explode', pieces: 10 },
    after: ({ c }) => {
      const S = c.layer(1), pos = (i, t) => XF(S, ['Piece ' + String(i).padStart(2, '0')], 'ADBE Vector Position', t), op = (i, t) => XF(S, ['Piece ' + String(i).padStart(2, '0')], 'ADBE Vector Group Opacity', t);
      const ys = []; for (let i = 1; i <= 40; i++) { ys.push(pos(i, 0.3)[1]); }
      check(ys.filter((y) => y < -100).length > 35, () => 'fired up ' + r2(ys.slice(0, 6)));
      check(pos(1, 2.4)[1] > pos(1, 0.5)[1], 'then gravity pulls them down');
      check(op(40, 1) === 100 && op(41, 1) === 0 && near(op(1, 2.49), 0, 3), 'only 40 pieces, fading at the end');
      const xs = []; for (let i = 1; i <= 40; i++) { xs.push(pos(i, 0.6)[0]); }
      check(Math.max(...xs) - Math.min(...xs) > 200, 'spread out');
      const rot = (t) => XF(S, ['Piece 01'], 'ADBE Vector Rotation', t);
      check(rot(1) !== rot(0.5), 'spinning');
    },
    afterUpdate: ({ c }) => {
      const S = c.layer(1), ys = [];
      for (let i = 1; i <= 10; i++) { ys.push(XF(S, ['Piece ' + String(i).padStart(2, '0')], 'ADBE Vector Position', 0.15)[1]); }
      check(ys.some((y) => y > 20) && ys.some((y) => y < -20), () => 'an explosion goes every way ' + r2(ys));
    }
  });
  test('confetti: rain falls from above; cannons fire from the corners', () => {
    let k = rig('confetti', () => [], { style: 'rain' });
    let S = k.c.layer(1);
    const y0 = XF(S, ['Piece 01'], 'ADBE Vector Position', 0)[1];
    check(y0 < -540, () => 'starts above the frame ' + r2(y0));
    k = rig('confetti', () => [], { style: 'cannons', drag: 0 });
    S = k.c.layer(1);
    const a = XF(S, ['Piece 01'], 'ADBE Vector Position', 0.001), b = XF(S, ['Piece 02'], 'ADBE Vector Position', 0.001);
    check(near(Math.abs(a[0]), 921.6, 5) && near(Math.abs(b[0]), 921.6, 5) && Math.sign(a[0]) !== Math.sign(b[0]), () => 'from both corners ' + r2([a, b]));
  });
  creator('sparkles', {
    params: { count: 14, areaW: 640, areaH: 320 }, update: { mode: 'burst', count: 5 },
    after: ({ c }) => {
      const S = c.layer(1), sc = (i, t) => XF(S, ['Star ' + String(i).padStart(2, '0')], 'ADBE Vector Scale', t)[0];
      const vals = [0.1, 0.4, 0.7, 1, 1.3].map((t) => sc(1, t));
      check(Math.max(...vals) > 20 && Math.min(...vals) < 5, () => 'twinkles ' + r2(vals));
      check(XF(S, ['Star 14'], 'ADBE Vector Group Opacity', 0) === 100 && XF(S, ['Star 15'], 'ADBE Vector Group Opacity', 0) === 0, '14 stars');
      for (let i = 1; i <= 14; i++) {
        const p = XF(S, ['Star ' + String(i).padStart(2, '0')], 'ADBE Vector Position', 0.5);
        check(Math.abs(p[0]) <= 320 && Math.abs(p[1]) <= 160, () => `star ${i} inside the area ${r2(p)}`);
      }
      check(IT(S, ['Star 01'], 'Star Shape', 'ADBE Vector Star Points', 0) === 4, 'four points');
    },
    afterUpdate: ({ c }) => {
      const S = c.layer(1);
      check(near(XF(S, ['Star 01'], 'ADBE Vector Scale', 3)[0], 0, 0.01), 'a burst is over after a moment');
    }
  });
}
