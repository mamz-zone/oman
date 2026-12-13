// SaaSFlow 2.0 keyframe tools: Curve Studio, maths curves, keyframe physics, timing tools and utilities.
// Curves are checked numerically: the mock evaluates After Effects temporal ease (createAE({ easeEval: true })).
import fs from 'node:fs';
import vm from 'node:vm';

// rigs that drive keyframed properties: a layer with keys on Position and Rotation (inside 4..9 s, so the
// mid-timeline tests can use the same layer)
function keyed(s) {
  const L = s.cards[0], T = L.property('ADBE Transform Group');
  const P = T.property('ADBE Position'), R = T.property('ADBE Rotate Z');
  P.setValueAtTime(4.2, [300, 600]); P.setValueAtTime(4.8, [1300, 600]); P.setValueAtTime(5.6, [1300, 300]);
  R.setValueAtTime(4.2, 0); R.setValueAtTime(5.0, 120);
}
export const TIMED_KEYS = {
  // they move where the keys are, not from the playhead: still for the two-probe check
  mathEase: { sel: (s) => [s.cards[0]], setup: keyed, still: true }, overshoot: { sel: (s) => [s.cards[0]], setup: keyed, still: true },
  bounceKeys: { sel: (s) => [s.cards[0]], setup: keyed, still: true }, elasticEnd: { sel: (s) => [s.cards[0]], setup: keyed, still: true },
  springKeys: { sel: (s) => [s.cards[0]], setup: keyed, still: true },
  squashStretch: { sel: (s) => [s.cards[0]], setup: keyed, still: true }, stopMotion: { sel: (s) => [s.cards[0]], setup: keyed, still: true }
};

// cubic-bezier as CSS defines it: y at x
function bez(x1, y1, x2, y2) {
  const bx = (s) => 3 * x1 * s * (1 - s) * (1 - s) + 3 * x2 * s * s * (1 - s) + s * s * s;
  const by = (s) => 3 * y1 * s * (1 - s) * (1 - s) + 3 * y2 * s * s * (1 - s) + s * s * s;
  return (x) => { let lo = 0, hi = 1, s = x; for (let i = 0; i < 80; i++) { const v = bx(s); if (v < x) { lo = s; } else { hi = s; } s = (lo + hi) / 2; } return by(s); };
}

export function registerKeys(h) {
  const { test, check, toolTest, boot, scene, prop, near, r2, asciiJSON, evalAll, syntaxAll } = h;
  const easeBoot = () => boot({ easeEval: true });
  const pick = (L, props, keys) => { props.forEach((P, i) => { P._selKeys = keys[i].slice(); }); L.selectedProperties = props.slice(); };

  // ---------------------------------------------------------------- Curve Studio
  test('curve studio: the curve lands exactly on numbers, vectors and motion paths', () => {
    const { ae, call } = easeBoot();
    const s = scene(ae), c = s.c, L = s.cards[0];
    const O = prop(L, 'ADBE Opacity'), S = prop(L, 'ADBE Scale'), P = prop(L, 'ADBE Position');
    O.setValueAtTime(0, 0); O.setValueAtTime(1, 100);
    S.setValueAtTime(0, [100, 50]); S.setValueAtTime(2, [40, 150]);
    P.setValueAtTime(0, [200, 700]); P.setValueAtTime(1, [800, 300]);
    P.setSpatialTangentsAtKey(1, [0, 0], [300, 250]); P.setSpatialTangentsAtKey(2, [-50, 300], [0, 0]);
    pick(L, [O, S, P], [[1, 2], [1, 2], [1, 2]]);
    c.select([L]);
    const cb = [0.25, 0.1, 0.25, 1], f = bez(...cb);
    const r = call('apply', 'smartEase', asciiJSON({ x1: cb[0], y1: cb[1], x2: cb[2], y2: cb[3] }));
    check(r.ok && r.n === 3 && r.props === 3, () => 'apply ' + JSON.stringify(r));
    for (const u of [0.1, 0.3, 0.5, 0.8]) {
      check(near(O._static(u), 100 * f(u), 0.05), () => `opacity at ${u}: ${O._static(u)} vs ${100 * f(u)}`);
      const sv = S._static(2 * u);
      check(near(sv, [100 - 60 * f(u), 50 + 100 * f(u)], 0.05), () => `scale at ${2 * u}: ${r2(sv)}`);
    }
    // the motion path: the share of its length covered follows the curve (arc length, not the straight line)
    const pts = [], N = 2000;
    const p0 = [200, 700], p1 = [500, 950], p2 = [750, 600], p3 = [800, 300];
    for (let i = 0; i <= N; i++) { const q = i / N; pts.push(p0.map((x, d) => x * (1 - q) ** 3 + 3 * p1[d] * q * (1 - q) ** 2 + 3 * p2[d] * q * q * (1 - q) + p3[d] * q ** 3)); }
    const cum = [0];
    for (let i = 1; i <= N; i++) { cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
    const len = cum[N];
    for (const u of [0.25, 0.5, 0.75]) {
      const want = len * f(u), v = P._static(u);
      let j = 0, best = Infinity;
      for (let i = 0; i <= N; i++) { const d = Math.hypot(pts[i][0] - v[0], pts[i][1] - v[1]); if (d < best) { best = d; j = i; } }
      check(best < 1.5 && Math.abs(cum[j] - want) < len * 0.004, () => `path at ${u}: covered ${r2(cum[j])} of ${r2(len)}, want ${r2(want)} (off path ${r2(best)})`);
    }
    // read back what was written
    pick(L, [P], [[1, 2]]);
    const rd = call('query', 'smartEase', asciiJSON({ op: 'read' }));
    check(rd.ok && rd.found && near(rd.curve, cb, 0.01), () => 'read ' + JSON.stringify(rd));
    check(rd.keys === 2 && rd.props === 1 && rd.prop === 'Position', () => 'info ' + JSON.stringify(rd));
    const info = call('query', 'smartEase', asciiJSON({ op: 'info' }));
    check(info.ok && info.keys === 2 && !info.curve, () => 'info ' + JSON.stringify(info));
  });

  test('curve studio: out or in handle only, lone keys, every key, hold segments', () => {
    const { ae, call } = easeBoot();
    const s = scene(ae), c = s.c, L = s.cards[0], O = prop(L, 'ADBE Opacity');
    O.setValueAtTime(0, 0); O.setValueAtTime(1, 100); O.setValueAtTime(2, 0); O.setValueAtTime(3, 100);
    c.select([L]);
    pick(L, [O], [[1, 2]]);
    check(call('apply', 'smartEase', asciiJSON({ x1: 0.8, y1: 0, x2: 0.2, y2: 1, side: 'out' })).ok, 'out only');
    check(near(O.keyOutTemporalEase(1)[0].influence, 80, 0.01) && O.keyInTemporalEase(2)[0].influence !== 80, 'only the leaving handle changed');
    check(O.keyInInterpolationType(2) === ae.globals.KeyframeInterpolationType.LINEAR, 'the far key keeps its interpolation');
    // a lone key: its arriving and leaving handles (the two segments around it)
    pick(L, [O], [[3]]);
    const r = call('apply', 'smartEase', asciiJSON({ x1: 0.6, y1: 0, x2: 0.4, y2: 1 }));
    check(r.ok && r.n === 2, () => 'lone key ' + JSON.stringify(r));
    check(near(O.keyInTemporalEase(3)[0].influence, 60, 0.01) && near(O.keyOutTemporalEase(3)[0].influence, 60, 0.01), 'lone key: both sides');
    // every key of the selected property
    pick(L, [O], [[]]);
    const ra = call('apply', 'smartEase', asciiJSON({ x1: 0.5, y1: 0, x2: 0.5, y2: 1, scope: 'all' }));
    check(ra.ok && ra.n === 3, () => 'scope all ' + JSON.stringify(ra));
    // a hold key is left alone
    O.setInterpolationTypeAtKey(2, ae.globals.KeyframeInterpolationType.LINEAR, ae.globals.KeyframeInterpolationType.HOLD);
    pick(L, [O], [[2, 3]]);
    const rh = call('apply', 'smartEase', asciiJSON({ x1: 0.5, y1: 0, x2: 0.5, y2: 1 }));
    check(rh.ok && rh.n === 0, () => 'hold segment ' + JSON.stringify(rh));
    L.selectedProperties = [];
    check(call('apply', 'smartEase', '{}').code === 'noKeys', 'nothing picked: noKeys');
  });

  test('curve studio: overshoot curves split Position into X/Y, or warn', () => {
    for (const split of ['auto', 'off']) {
      const { ae, call } = easeBoot();
      const s = scene(ae), c = s.c, L = s.cards[1], P = prop(L, 'ADBE Position');
      P.setValueAtTime(0, [200, 700]); P.setValueAtTime(1, [800, 500]);
      pick(L, [P], [[1, 2]]);
      c.select([L]);
      const r = call('apply', 'smartEase', asciiJSON({ x1: 0.34, y1: 1.56, x2: 0.64, y2: 1, split }));
      check(r.ok, () => split + ': ' + JSON.stringify(r));
      if (split === 'auto') {
        check(P.dimensionsSeparated && r.split === 1 && r.msgKey === 'curve.split', () => 'split ' + JSON.stringify(r));
        const X = prop(L, 'ADBE Position_0');
        let peak = -Infinity;
        for (let t = 0; t <= 1; t += 0.01) { peak = Math.max(peak, X._static(t)); }
        check(peak > 830, () => 'X overshoots its key: peak ' + r2(peak));
        check(near(X._static(1), 800, 0.01), 'and lands on it');
        check(X.keySelected(1) && X.keySelected(2), 'the eased keys stay selected');
      } else {
        check(!P.dimensionsSeparated && (r.warn || []).includes('spatialOvershoot'), () => 'off ' + JSON.stringify(r));
        check(P.keyOutTemporalEase(1)[0].speed >= 0, 'spatial speeds stay positive');
      }
    }
  });

  test('curve studio: presets file save and open', () => {
    const { ae, call } = boot();
    const data = JSON.stringify({ type: 'saasflow-curves', presets: [{ name: 'منحنى', curve: [0.2, 0, 0, 1] }] });
    ae.fsys.pick = '/docs/my-curves';
    const r = call('query', 'smartEase', asciiJSON({ op: 'save', data }));
    check(r.ok && r.path === '/docs/my-curves.json', () => 'save ' + JSON.stringify(r));
    check(ae.fsys.files.get('/docs/my-curves.json').text === data, 'file content');
    ae.fsys.pick = '/docs/my-curves.json';
    const o = call('query', 'smartEase', asciiJSON({ op: 'open' }));
    check(o.ok && o.data === data, () => 'open ' + JSON.stringify(o));
    ae.fsys.pick = null;
    check(call('query', 'smartEase', asciiJSON({ op: 'save', data })).code === 'cancelled', 'cancelled save');
    check(call('query', 'smartEase', asciiJSON({ op: 'open' })).code === 'cancelled', 'cancelled open');
  });

  // ---------------------------------------------------------------- rigs on keyframed properties
  function opacityKeys(s) { const O = s.cards[0].property('ADBE Transform Group').property('ADBE Opacity'); O.setValueAtTime(0, 0); O.setValueAtTime(1, 100); return O; }
  const pickOpacity = (s) => { const O = opacityKeys(s); s.cards[0].selectedProperties = [O]; };

  toolTest('mathEase', {
    sel: (s) => [s.cards[0]], setup: pickOpacity, params: { curve: 'bounceOut', amount: 50, count: 3 }, update: { curve: 'elasticOut' }, t1: 0.3, t2: 0.6,
    after: ({ s }) => {
      const O = prop(s.cards[0], 'ADBE Opacity');
      check(near(O._post(0), 0) && near(O._post(1), 100) && near(O._post(2), 100), 'ends on the keys');
      let hit = -1;
      for (let t = 0; t <= 1; t += 0.0005) { if (O._post(t) > 99.5) { hit = t; break; } }
      check(hit > 0 && hit < 0.5, () => 'first bounce lands at ' + hit);
      let dip = 100;
      for (let t = hit + 0.01; t < 1; t += 0.005) { dip = Math.min(dip, O._post(t)); }
      check(dip < 80, () => 'and bounces back up: low ' + r2(dip));
      check(prop(s.cards[0], 'ADBE Position').expression === '', 'only the selected property');
    },
    afterUpdate: ({ s }) => {
      const O = prop(s.cards[0], 'ADBE Opacity');
      let peak = 0;
      for (let t = 0; t <= 1; t += 0.005) { peak = Math.max(peak, O._post(t)); }
      check(peak > 110, () => 'elastic overshoots: peak ' + r2(peak));
    }
  });
  test('mathEase: steps, segments, every curve stays on its keys', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c, L = s.cards[0], R = prop(L, 'ADBE Rotate Z');
    R.setValueAtTime(0, 0); R.setValueAtTime(1, 100); R.setValueAtTime(2, 0);
    L.selectedProperties = [R];
    c.select([L]);
    check(call('apply', 'mathEase', asciiJSON({ curve: 'steps', count: 4 })).ok, 'apply steps');
    check(near(R._post(0.3), 25, 0.01) && near(R._post(0.74), 50, 0.01) && near(R._post(1.3), 75, 0.01), () => 'steps ' + r2([R._post(0.3), R._post(0.74), R._post(1.3)]));
    call('update', 'mathEase', asciiJSON({ segments: 'last' }));
    check(near(R._post(0.3), 30, 0.01) && near(R._post(1.3), 75, 0.01), () => 'last segment only ' + r2([R._post(0.3), R._post(1.3)]));
    for (const curve of ['elasticOut', 'elasticIn', 'elasticInOut', 'bounceOut', 'bounceIn', 'bounceInOut', 'backOut', 'backIn', 'backInOut', 'spring', 'steps', 'smoother']) {
      call('update', 'mathEase', asciiJSON({ curve, segments: 'all' }));
      check(near(R._post(0), 0, 0.01) && near(R._post(1), 100, 0.01) && near(R._post(2), 0, 0.01), () => curve + ': keys ' + r2([R._post(0), R._post(1), R._post(2)]));
      // elastic and steps jump on purpose; the rest start and end smoothly
      if (!/elastic|steps/.test(curve)) { check(near(R._post(0.02), 0, 12) && near(R._post(0.98), 100, 14), () => curve + ': continuous at the keys ' + r2([R._post(0.02), R._post(0.98)])); }
    }
  });

  toolTest('overshoot', {
    sel: (s) => [s.cards[0]], params: { amount: 60, freq: 3, decay: 5 }, update: { amount: 120 }, t1: 0.3, t2: 0.6,
    setup: (s) => { const P = s.cards[0].property('ADBE Transform Group').property('ADBE Position'); P.setValueAtTime(0, [200, 600]); P.setValueAtTime(0.5, [1200, 600]); },
    after: ({ s }) => {
      const P = prop(s.cards[0], 'ADBE Position');
      let peak = 0;
      for (let t = 0.5; t < 1.2; t += 0.01) { peak = Math.max(peak, P._post(t)[0]); }
      check(peak > 1230, () => 'rings past the key: ' + r2(peak));
      check(near(P._post(4)[0], 1200, 1), 'and settles');
      check(near(P._post(0.25)[0], 700, 0.01), 'nothing before the key');
    }
  });
  toolTest('bounceKeys', {
    sel: (s) => [s.cards[0]], params: { elasticity: 60, time: 0.3, bounces: 3 }, update: { bounces: 5 }, t1: 0.6, t2: 0.9,
    setup: (s) => { const P = s.cards[0].property('ADBE Transform Group').property('ADBE Position'); P.setValueAtTime(0, [600, 200]); P.setValueAtTime(0.5, [600, 900]); },
    after: ({ s }) => {
      const P = prop(s.cards[0], 'ADBE Position');
      const up = P._post(0.65)[1];
      check(up < 880, () => 'bounces back up off the key: y ' + r2(up));
      let low = Infinity;
      for (let t = 0.5; t < 3; t += 0.01) { low = Math.min(low, P._post(t)[1]); }
      check(low > 600, () => 'a rebound lower than the drop: ' + r2(low));
      check(near(P._post(4)[1], 900, 0.01), 'rests on the key');
      check(P._post(0.7)[1] <= 900 + 1e-6, 'never below the floor');
    }
  });
  // ---------------------------------------------------------------- Elastic End
  // how far past the end key the value is, along the move, as a share of it (0.2: a fifth of the move past it)
  const pastEnd = (P, A, B) => {
    const a = [].concat(A), b = [].concat(B), M = b.map((x, i) => x - a[i]), L = Math.hypot(...M), d = M.map((x) => x / L);
    return (t) => [].concat(P._post(t)).reduce((s, x, i) => s + (x - b[i]) * (d[i] || 0), 0) / L;
  };
  // the biggest jump of value and of speed from one 1/240 s step to the next
  const jolts = (f, a, b) => {
    const dt = 1 / 240;
    let dv = 0, dx = 0, pv = null;
    for (let t = a; t <= b; t += dt) { const d = f(t + dt) - f(t); dx = Math.max(dx, Math.abs(d)); if (pv !== null) { dv = Math.max(dv, Math.abs(d / dt - pv)); } pv = d / dt; }
    return { dv, dx };
  };
  // the top past the key, the deepest back after it, and the last moment it is off the key
  const settleOf = (f, a, b) => {
    let top = -Infinity, tTop = 0, low = Infinity, rest = a;
    for (let t = a; t <= b; t += 1 / 240) { const o = f(t); if (o > top) { top = o; tTop = t; } if (t > tTop && tTop > 0 && o < low) { low = o; } if (Math.abs(o) > 1e-5) { rest = t; } }
    return { top, tTop, low, rest };
  };
  const easeKeys = (ae, P) => {
    const K = ae.globals.KeyframeInterpolationType;
    for (let k = 1; k <= P.numKeys; k++) { P.setInterpolationTypeAtKey(k, K.BEZIER, K.BEZIER); P.setTemporalEaseAtKey(k, [new ae.globals.KeyframeEase(0, 33.33)], [new ae.globals.KeyframeEase(0, 33.33)]); }
  };
  toolTest('elasticEnd', {
    sel: (s) => [s.cards[0]], params: { strength: 30, swings: 2, duration: 0.8 }, update: { strength: 10, style: 'bounce' }, t1: 0.3, t2: 1.3,
    setup: (s) => { const P = s.cards[0].property('ADBE Transform Group').property('ADBE Position'); P.setValueAtTime(0, [200, 600]); P.setValueAtTime(1, [1200, 600]); },
    after: ({ s }) => {
      const P = prop(s.cards[0], 'ADBE Position'), f = pastEnd(P, [200, 600], [1200, 600]), st = settleOf(f, 0.2, 4);
      check(near(st.top, 0.3, 0.002), () => 'past the key by the strength: ' + r2(st.top * 100) + '% at ' + r2(st.tTop) + 's');
      check(near(st.low, -0.15, 0.002), () => 'swings back half as far (decay 50): ' + r2(st.low * 100) + '%');
      check(st.rest < 1 + 0.85, () => 'rests within the duration: ' + r2(st.rest));
      check(near(P._post(0.15), [350, 600], 1e-6) && near(P._post(4), [1200, 600], 1e-6), 'the start of the move is the keys\', and it rests on the key');
      check(near(P._post(1.5)[1], 600, 1e-6), 'along the move only');
    },
    afterUpdate: ({ s }) => {
      const P = prop(s.cards[0], 'ADBE Position'), st = settleOf(pastEnd(P, [200, 600], [1200, 600]), 0.2, 4);
      check(st.top < 1e-9 && near(st.low, -0.1, 0.002), () => 'bounce: never past the key, rebounds by the strength: ' + r2([st.top * 100, st.low * 100]));
    }
  });
  test('elastic end: eased keys pass the key with speed, swing past it by the strength and rest smoothly', () => {
    for (const style of ['elastic', 'bounce']) {
      for (const timing of ['after', 'on']) {
        const { ae, call } = easeBoot();
        const s = scene(ae), c = s.c, L = s.cards[0], P = prop(L, 'ADBE Position');
        P.setValueAtTime(0.5, [300, 700]); P.setValueAtTime(2, [1500, 700]);
        easeKeys(ae, P);
        c.select([L]);
        const tag = style + ' ' + timing;
        if (!check(call('apply', 'elasticEnd', asciiJSON({ style, timing, strength: 20, swings: 2, duration: 0.8, decay: 50 })).ok, tag + ' apply')) { continue; }
        evalAll(c, tag);
        const f = pastEnd(P, [300, 700], [1500, 700]), st = settleOf(f, 0.6, 4), x = (t) => P._post(t)[0];
        if (style === 'elastic') {
          check(near(st.top, 0.2, 0.002) && near(st.low, -0.1, 0.002), () => tag + ': 20% past the key, then 10% back: ' + r2([st.top * 100, st.low * 100]));
          // no jolt anywhere: the keys alone change speed by up to ~40 px/s a step here, the swings by ~100
          const j = jolts(x, 0.55, 4);
          check(j.dv < 250, () => tag + ': a jolt of ' + r2(j.dv) + ' px/s in 1/240 s');
        } else {
          check(st.top < 1e-9 && near(-st.low, 0.2, 0.002), () => tag + ': never past the key, the first rebound 20%: ' + r2([st.top * 100, st.low * 100]));
          check(jolts(x, 0.55, 4).dx < 25, tag + ': no jump');
        }
        // the move into the key is taken over: it reaches the key with speed (the keys alone arrive at none), at
        // most 60% faster than the keys at their fastest, so that it never lurches into the key
        if (timing === 'after') {
          // where it reaches the key: past it (elastic), or where it turns back off it (bounce)
          let cross = 0.6;
          while (cross < 4 && f(cross) < 0 && !(f(cross) > -0.05 && f(cross + 1 / 240) < f(cross))) { cross += 1 / 240; }
          const ramp = jolts(x, 0.55, cross - 1 / 240).dx / jolts((t) => P._static(t)[0], 0.55, 4).dx;
          check(cross < 2.1 && ramp > 1.3 && ramp < 1.62, () => tag + ': into the key at ' + r2(ramp) + ' times the keys\' fastest, reaching it at ' + r2(cross));
          check(st.rest < 2 + 0.85, () => tag + ': rests by ' + r2(st.rest));
          check(near(P._post(0.75)[0], P._static(0.75)[0], 1e-6), tag + ': the start of the move is the keys\'');
        } else {
          check(st.rest <= 2 + 1e-6 && near(P._post(2), [1500, 700], 1e-6), () => tag + ': rests on the key itself: ' + r2(st.rest));
          check(near(P._post(0.5), [300, 700], 1e-6) && P._post(0.9)[0] > P._static(0.9)[0] + 20, tag + ': starts on the first key, and moves sooner to make room');
        }
      }
    }
  });
  // a short settle on keys that ease in ends before the key's time: the value waits on the key, it does not go
  // back to where the keys alone still are. However short the duration or many the swings, nothing in the settle
  // moves faster than three times the move itself (it takes longer instead): no jump from one frame to the next
  test('elastic end: never faster than three times the move, and a settle that ends before the key waits on it', () => {
    const run = (params) => {
      const { ae, call } = easeBoot();
      const s = scene(ae), c = s.c, L = s.cards[0], P = prop(L, 'ADBE Position');
      P.setValueAtTime(0.5, [300, 700]); P.setValueAtTime(2, [1500, 700]);
      easeKeys(ae, P);
      c.select([L]);
      const r = call('apply', 'elasticEnd', asciiJSON(params));
      const fast = jolts((t) => P._post(t)[0], 0.55, 4.5).dx / jolts((t) => P._static(t)[0], 0.55, 4.5).dx;
      return { P, ok: check(r.ok, () => JSON.stringify(params) + ' apply'), fast, st: settleOf(pastEnd(P, [300, 700], [1500, 700]), 0.6, 4.5) };
    };
    for (const style of ['elastic', 'bounce']) {
      const { P, ok, fast, st } = run({ style, strength: 10, duration: 0.15 });
      if (!ok) { continue; }
      check(st.rest < 1.95, () => style + ': rests before the key ' + r2(st.rest));
      for (const t of [1.96, 1.99, 2, 2.5]) { check(near(P._post(t), [1500, 700], 1e-6), () => style + ': waits on the key at ' + t + ': ' + r2(P._post(t))); }
      check(fast < 3.05, () => style + ': no jump, ' + r2(fast) + ' times the keys\' fastest step');
      for (const timing of ['after', 'on']) {
        for (const more of [{ duration: 0.1 }, { swings: 10, decay: 0 }, { strength: 100, swings: 10, duration: 0.1 }]) {
          const p = Object.assign({ style, timing, strength: 20 }, more), tag = JSON.stringify(p), o = run(p);
          if (!o.ok) { continue; }
          // a full move past the key and back, all before the key's time, is three moves in the time of one: at
          // least about four times the keys' speed (before the limit, 19 to 40 times)
          const lim = (timing === 'on' && p.strength === 100) ? 4.5 : 3.4;
          check(o.fast < lim, () => tag + ': ' + r2(o.fast) + ' times the keys\' fastest step');
          if (style === 'elastic') { check(near(o.st.top, p.strength / 100, 0.003), () => tag + ': past the key by the strength ' + r2(o.st.top * 100)); }
          else { check(o.st.top < 1e-9 && near(-o.st.low, p.strength / 100, 0.003), () => tag + ': rebounds by the strength ' + r2([o.st.top * 100, o.st.low * 100])); }
          if (timing === 'on') { check(o.st.rest <= 2 + 1e-6, () => tag + ': rests on the key ' + r2(o.st.rest)); }
        }
      }
    }
  });
  test('elastic end: every key or the last one, curved paths, 3D, rotation and scale, holds, strength 0', () => {
    const run = (setup, params, opts) => {
      const { ae, call } = (opts && opts.ease) ? easeBoot() : boot();
      const s = scene(ae), c = s.c, L = s.cards[0];
      const P = setup(L, ae);
      c.select([L]);
      const r = call('apply', 'elasticEnd', asciiJSON(params || {}));
      check(r.ok, () => 'apply ' + JSON.stringify(r));
      evalAll(c, 'elastic end');
      return P;
    };
    const keysX = (L) => { const P = prop(L, 'ADBE Position'); P.setValueAtTime(0.5, [300, 540]); P.setValueAtTime(1.5, [1200, 540]); P.setValueAtTime(2.5, [600, 540]); return P; };
    // last key (the default): the middle key is the keys' own
    let P = run(keysX);
    for (const t of [0.9, 1.4, 1.5, 1.6, 2.0]) { check(near(P._post(t), P._static(t), 1e-6), () => 'last key: untouched at ' + t + ': ' + r2(P._post(t))); }
    let st = settleOf(pastEnd(P, [1200, 540], [600, 540]), 2.0, 5);
    check(near(st.top, 0.2, 0.002), () => 'last key: 20% past it ' + r2(st.top * 100));
    // every key: past the middle one too, on top of the next move
    P = run(keysX, { keys: 'every' });
    check(P._post(1.55)[0] > P._static(1.55)[0] + 60, () => 'every key: past the middle key ' + r2([P._post(1.55)[0], P._static(1.55)[0]]));
    check(jolts((t) => P._post(t)[0], 0.55, 5).dx < 12, () => 'every key: no jump ' + r2(jolts((t) => P._post(t)[0], 0.55, 5).dx));
    st = settleOf(pastEnd(P, [1200, 540], [600, 540]), 2.6, 5);
    check(near(P._post(5)[0], 600, 1e-6), 'every key: rests on the last');
    // a curved path: past the key along the way it arrives, and back on it
    P = run((L) => { const Q = prop(L, 'ADBE Position'); Q.setValueAtTime(0.5, [300, 800]); Q.setValueAtTime(2, [1500, 800]); Q.setValueAtTime(3.5, [960, 300]); Q.setSpatialTangentsAtKey(2, [-300, 0], [300, 0]); return Q; }, {}, { ease: true });
    // the farthest it goes past the key lies the way the path arrives (0 degrees off), not along the straight line
    // between the two keys (about 12 degrees off here)
    const unit = (v) => { const l = Math.hypot(v[0], v[1]); return [v[0] / l, v[1] / l]; };
    const deg = (a, b) => Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1])) * 180 / Math.PI;
    const arr = unit([960 - P._static(3.35)[0], 300 - P._static(3.35)[1]]), chord = unit([960 - 1500, 300 - 800]);
    let far = 0, pk = null;
    for (let t = 3.3; t < 5; t += 1 / 240) {
      const p = P._post(t), d = Math.hypot(p[0] - 960, p[1] - 300);
      if ((p[0] - 960) * arr[0] + (p[1] - 300) * arr[1] > 0 && d > far) { far = d; pk = p; }
    }
    check(deg(arr, chord) > 5, () => 'curved: the path arrives off the straight line ' + r2(deg(arr, chord)));
    check(pk && deg(unit([pk[0] - 960, pk[1] - 300]), arr) < 1, () => 'curved: past the key the way it arrives ' + (pk ? r2(deg(unit([pk[0] - 960, pk[1] - 300]), arr)) + ' degrees off' : 'never'));
    check(near(P._post(5), [960, 300], 1e-6), 'curved: rests on the key');
    check(jolts((t) => P._post(t)[0], 0.55, 5).dx < 12 && jolts((t) => P._post(t)[1], 0.55, 5).dx < 12, 'curved: no jump');
    // 3D position, rotation, scale
    P = run((L) => { L.threeDLayer = true; const Q = prop(L, 'ADBE Position'); Q.setValueAtTime(0.5, [300, 540, 0]); Q.setValueAtTime(1.5, [900, 540, -800]); return Q; });
    st = settleOf(pastEnd(P, [300, 540, 0], [900, 540, -800]), 0.6, 4);
    check(near(st.top, 0.2, 0.002) && near(P._post(4), [900, 540, -800], 1e-6), () => '3D: 20% past it, rests ' + r2(st.top * 100));
    P = run((L) => { const Q = prop(L, 'ADBE Rotate Z'); Q.setValueAtTime(0.5, 0); Q.setValueAtTime(1.5, 90); return Q; });
    st = settleOf(pastEnd(P, 0, 90), 0.6, 4);
    check(near(st.top, 0.2, 0.002) && near(P._post(4), 90, 1e-9), () => 'rotation: 18 degrees past 90 ' + r2(st.top * 90));
    P = run((L) => { const Q = prop(L, 'ADBE Scale'); Q.setValueAtTime(0.5, [0, 0]); Q.setValueAtTime(1.5, [100, 50]); return Q; }, { style: 'bounce' });
    st = settleOf(pastEnd(P, [0, 0], [100, 50]), 0.6, 4);
    check(st.top < 1e-9 && near(st.low, -0.2, 0.002) && near(P._post(4), [100, 50], 1e-9), () => 'scale bounce ' + r2([st.top, st.low]));
    // a hold into the key, and strength 0: the keys alone
    P = run((L, ae) => { const Q = keysX(L); Q.setInterpolationTypeAtKey(2, ae.globals.KeyframeInterpolationType.HOLD); return Q; });
    for (const t of [1.7, 2.3, 2.45, 2.5, 2.6, 3]) { check(near(P._post(t), P._static(t), 1e-6), () => 'a hold into the key is left alone at ' + t); }
    P = run(keysX, { strength: 0, keys: 'every' });
    for (let t = 0; t < 4; t += 0.05) { if (!check(near(P._post(t), P._static(t), 1e-9), () => 'strength 0 at ' + r2(t))) { break; } }
    // swings 1 and decay 100 never swing back; decay 0 swings back as far
    for (const [p, low] of [[{ swings: 1 }, 0], [{ decay: 100 }, 0], [{ decay: 0 }, -0.2], [{ swings: 3, decay: 50 }, -0.1]]) {
      P = run(keysX, p);
      st = settleOf(pastEnd(P, [1200, 540], [600, 540]), 2.0, 5);
      check(near(st.top, 0.2, 0.002) && near(Math.min(st.low, 0), low, 0.002), () => JSON.stringify(p) + ': ' + r2([st.top * 100, st.low * 100]));
    }
  });

  // the panel's preview runs the host's own numbers: After Effects' ease at speed 0 and influence 1/3 is the
  // smoothstep the preview eases its sample keys with, so the two must agree
  test('elastic end: the panel preview moves the way After Effects will', () => {
    const src = fs.readFileSync(new URL('../extension/js/preview/pv-keys.js', import.meta.url), 'utf8')
      .replace(/\}\)\(\);\s*$/, 'P.elasticEnd._value = eeVal; P.elasticEnd._keys = EK;\n})();\n');
    const win = { document: {}, console };
    win.window = win;
    vm.createContext(win);
    vm.runInContext(fs.readFileSync(new URL('../extension/js/preview/engine.js', import.meta.url), 'utf8'), win);
    win.SF.previews = {};
    vm.runInContext(src, win);
    const PV = win.SF.previews.elasticEnd;
    if (!check(PV && PV._value, 'preview hook')) { return; }
    for (const p of [{}, { style: 'bounce' }, { timing: 'on' }, { keys: 'every' }, { strength: 60, swings: 4, decay: 20, duration: 1.4 }, { style: 'bounce', timing: 'on', keys: 'every', swings: 3 }]) {
      const { ae, call } = easeBoot();
      const s = scene(ae), c = s.c, L = s.cards[0], R = prop(L, 'ADBE Rotate Z');
      for (const [t, v] of PV._keys) { R.setValueAtTime(t, v); }
      const K = ae.globals.KeyframeInterpolationType, E = () => [new ae.globals.KeyframeEase(0, 100 / 3)];
      for (let k = 1; k <= R.numKeys; k++) { R.setInterpolationTypeAtKey(k, K.BEZIER, K.BEZIER); R.setTemporalEaseAtKey(k, E(), E()); }
      c.select([L]);
      if (!check(call('apply', 'elasticEnd', asciiJSON(p)).ok, () => 'apply ' + JSON.stringify(p))) { continue; }
      let worst = 0, at = 0;
      for (let t = 0; t <= 3.6; t += 0.01) { const d = Math.abs(R._post(t) - PV._value(p, t)); if (d > worst) { worst = d; at = t; } }
      check(worst < 0.05, () => JSON.stringify(p) + ': the preview is ' + r2(worst) + ' off at ' + r2(at) + 's (' + r2([R._post(at), PV._value(p, at)]) + ')');
    }
  });
  toolTest('springKeys', {
    sel: (s) => [s.cards[0]], params: { freq: 2, bounce: 50 }, update: { bounce: 10 }, t1: 0.1, t2: 0.4,
    setup: (s) => { const P = s.cards[0].property('ADBE Transform Group').property('ADBE Position'); P.setValueAtTime(0, [200, 600]); P.setValueAtTime(0.2, [1200, 600]); },
    after: ({ s }) => {
      const P = prop(s.cards[0], 'ADBE Position');
      check(P._post(0.2)[0] < 1100, () => 'lags behind its keys: ' + r2(P._post(0.2)[0]));
      let peak = 0;
      for (let t = 0.2; t < 2; t += 0.02) { peak = Math.max(peak, P._post(t)[0]); }
      check(peak > 1250, () => 'overshoots: ' + r2(peak));
      check(near(P._post(6)[0], 1200, 2), () => 'settles: ' + r2(P._post(6)[0]));
    }
  });
  toolTest('squashStretch', {
    sel: (s) => [s.cards[0]], params: { stretch: 40, impact: 60, speed: 1500 }, update: { stretch: 10 }, t1: 0.25, t2: 1,
    setup: (s) => { const P = s.cards[0].property('ADBE Transform Group').property('ADBE Position'); P.setValueAtTime(0, [200, 600]); P.setValueAtTime(0.5, [1700, 600]); },
    after: ({ s }) => {
      const S = prop(s.cards[0], 'ADBE Scale'), m = S._post(0.25);
      check(m[0] > 112 && m[1] < 90, () => 'stretches along the move: ' + r2(m));
      check(near(m[0] * m[1], 10000, 30), () => 'keeps its area: ' + r2(m[0] * m[1]));
      const hit = S._post(0.55);
      check(hit[0] < 97 && hit[1] > 103, () => 'squashes when it stops: ' + r2(hit));
      check(near(S._post(3), [100, 100], 0.01), 'rests at its own scale');
    }
  });
  test('squashStretch: a layer that does not move gets a warning', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    c.select([s.cards[2]]);
    const r = call('apply', 'squashStretch', '{}');
    check(r.ok && (r.warn || []).includes('noMotion'), () => JSON.stringify(r));
  });
  toolTest('stopMotion', {
    sel: (s) => [s.cards[0]], params: { fps: 4, wobble: 0 }, update: { fps: 2 }, t1: 0.3, t2: 0.6,
    setup: (s) => { const R = s.cards[0].property('ADBE Transform Group').property('ADBE Rotate Z'); R.setValueAtTime(0, 0); R.setValueAtTime(1, 90); },
    after: ({ s }) => {
      const R = prop(s.cards[0], 'ADBE Rotate Z');
      check(near(R._post(0.3), 22.5, 0.01) && near(R._post(0.49), 22.5, 0.01) && near(R._post(0.5), 45, 0.01), () => 'steps of a quarter second ' + r2([R._post(0.3), R._post(0.49), R._post(0.5)]));
    },
    afterUpdate: ({ s, call }) => {
      const R = prop(s.cards[0], 'ADBE Rotate Z');
      check(near(R._post(0.3), 0, 0.01) && near(R._post(0.6), 45, 0.01), 'two per second');
      call('update', 'stopMotion', asciiJSON({ wobble: 50 }));
      const a = R._post(0.6), b = R._post(0.7);
      check(a === b && !near(a, 45, 0.001) && near(a, 45, 12), () => 'wobble: held, shifted a little ' + r2([a, b]));
    }
  });

  // ---------------------------------------------------------------- timing tools
  const KI = (ae) => ae.globals.KeyframeInterpolationType;
  function times(P) { const o = []; for (let k = 1; k <= P.numKeys; k++) { o.push(r2(P.keyTime(k))); } return o; }
  function vals(P) { const o = []; for (let k = 1; k <= P.numKeys; k++) { o.push(r2(P.keyValue(k))); } return o; }

  test('retime: stretch around a pivot, ripple later keys, eases keep their shape', () => {
    const { ae, call } = easeBoot();
    const s = scene(ae), c = s.c, L = s.cards[0], O = prop(L, 'ADBE Opacity');
    O.setValueAtTime(0, 0); O.setValueAtTime(1, 100); O.setValueAtTime(2, 40); O.setValueAtTime(3, 80);
    pick(L, [O], [[1, 2, 3]]);
    c.select([L]);
    call('apply', 'smartEase', asciiJSON({ x1: 0.7, y1: 0, x2: 0.3, y2: 1 }));
    const before = O._static(0.5);
    pick(L, [O], [[1, 2, 3]]);
    const r = call('apply', 'retime', asciiJSON({ amount: 50, pivot: 'first' }));
    check(r.ok && r.n === 3, () => 'apply ' + JSON.stringify(r));
    check(JSON.stringify(times(O)) === JSON.stringify([0, 0.5, 1, 2]), () => 'times ' + JSON.stringify(times(O)));
    check(JSON.stringify(vals(O)) === JSON.stringify([0, 100, 40, 80]), () => 'values ' + JSON.stringify(vals(O)));
    check(near(O._static(0.25), before, 0.05), () => `same curve, twice as fast: ${O._static(0.25)} vs ${before}`);
    check(O.keySelected(1) && O.keySelected(2) && O.keySelected(3) && !O.keySelected(4), 'selection kept');
    // playhead pivot, no ripple, snapped to frames
    c.time = 2;
    const r2b = call('apply', 'retime', asciiJSON({ amount: 133, pivot: 'playhead', ripple: false }));
    check(r2b.ok, 'retime around the playhead');
    const tt = [];
    for (let k = 1; k <= O.numKeys; k++) { tt.push(O.keyTime(k)); }
    check(tt.every((t) => Math.abs(t * 30 - Math.round(t * 30)) < 1e-6), () => 'snapped to frames ' + JSON.stringify(tt));
    check(tt[tt.length - 1] === 2, 'the unpicked key stays');
  });

  test('reverseKeys: values run backwards, eases and motion path flip', () => {
    const { ae, call } = easeBoot();
    const s = scene(ae), c = s.c, L = s.cards[0], O = prop(L, 'ADBE Opacity'), P = prop(L, 'ADBE Position');
    O.setValueAtTime(0, 0); O.setValueAtTime(1, 100); O.setValueAtTime(2, 40);
    P.setValueAtTime(0, [200, 700]); P.setValueAtTime(2, [800, 300]);
    P.setSpatialTangentsAtKey(1, [0, 0], [300, 0]); P.setSpatialTangentsAtKey(2, [0, 200], [0, 0]);
    pick(L, [O, P], [[1, 2, 3], [1, 2]]);
    c.select([L]);
    call('apply', 'smartEase', asciiJSON({ x1: 0.9, y1: 0, x2: 0.4, y2: 1 }));
    const fwd = [0.2, 0.7, 1.4].map((t) => O._static(t)), pfwd = [0.3, 1.1].map((t) => P._static(t));
    pick(L, [O, P], [[1, 2, 3], [1, 2]]);
    const r = call('apply', 'reverseKeys', '{}');
    check(r.ok && r.n === 5, () => 'apply ' + JSON.stringify(r));
    check(JSON.stringify(vals(O)) === JSON.stringify([40, 100, 0]), () => 'values ' + JSON.stringify(vals(O)));
    [0.2, 0.7, 1.4].forEach((t, i) => check(near(O._static(2 - t), fwd[i], 0.05), () => `opacity mirrored at ${t}: ${O._static(2 - t)} vs ${fwd[i]}`));
    [0.3, 1.1].forEach((t, i) => check(near(P._static(2 - t), pfwd[i], 0.6), () => `position mirrored at ${t}: ${r2(P._static(2 - t))} vs ${r2(pfwd[i])}`));
    check(near(P.keyOutSpatialTangent(1), [0, 200]) && near(P.keyInSpatialTangent(2), [300, 0]), 'tangents trade places');
  });

  test('mirrorKeys: go, hold, come back; later keys move out of the way', () => {
    const { ae, call } = easeBoot();
    const s = scene(ae), c = s.c, L = s.cards[0], O = prop(L, 'ADBE Opacity');
    O.setValueAtTime(0, 0); O.setValueAtTime(1, 100); O.setValueAtTime(3, 20);
    pick(L, [O], [[1, 2]]);
    c.select([L]);
    call('apply', 'smartEase', asciiJSON({ x1: 0.8, y1: 0, x2: 0.3, y2: 1 }));
    const go = [0.2, 0.6, 0.9].map((t) => O._static(t));
    pick(L, [O], [[1, 2]]);
    const r = call('apply', 'mirrorKeys', asciiJSON({ hold: 15 }));
    check(r.ok, () => 'apply ' + JSON.stringify(r));
    check(JSON.stringify(times(O)) === JSON.stringify([0, 1, 1.5, 2.5, 4.5]), () => 'times ' + JSON.stringify(times(O)));
    check(JSON.stringify(vals(O)) === JSON.stringify([0, 100, 100, 0, 20]), () => 'values ' + JSON.stringify(vals(O)));
    check(near(O._static(1.25), 100, 0.001), 'holds');
    [0.2, 0.6, 0.9].forEach((t, i) => check(near(O._static(2.5 - t), go[i], 0.05), () => `comes back the way it went at ${t}: ${O._static(2.5 - t)} vs ${go[i]}`));
    // no hold: the turn is the last key itself
    const { ae: ae2, call: call2 } = easeBoot();
    const s2 = scene(ae2), L2 = s2.cards[0], R = prop(L2, 'ADBE Rotate Z');
    R.setValueAtTime(0, 0); R.setValueAtTime(1, 90);
    pick(L2, [R], [[1, 2]]);
    s2.c.select([L2]);
    check(call2('apply', 'mirrorKeys', asciiJSON({ hold: 0 })).ok, 'no hold');
    check(JSON.stringify(times(R)) === JSON.stringify([0, 1, 2]) && near(R._static(1.5), 45, 0.01), () => 'no hold: ' + JSON.stringify(times(R)) + ' ' + R._static(1.5));
  });

  test('staggerKeys: layers, properties of one layer, orders and spacing', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    const Os = s.cards.map((L) => { const O = prop(L, 'ADBE Opacity'); O.setValueAtTime(0, 0); O.setValueAtTime(1, 100); return O; });
    c.select(s.cards);
    const r = call('apply', 'staggerKeys', asciiJSON({ offset: 6 }));
    check(r.ok && r.n === 3, () => 'apply ' + JSON.stringify(r));
    check(near(Os[0].keyTime(1), 0, 1e-6) && near(Os[1].keyTime(1), 0.2, 1e-6) && near(Os[2].keyTime(1), 0.4, 1e-6) && near(Os[2].keyTime(2), 1.4, 1e-6), () => 'offsets ' + JSON.stringify(Os.map(times)));
    // bottom to top: the lowest layer first (Card 1 was added first, so it sits lowest)
    check(s.cards[0].index > s.cards[1].index && s.cards[1].index > s.cards[2].index, 'scene order');
    call('apply', 'staggerKeys', asciiJSON({ offset: 6, order: 'bottom' }));
    check(near(Os[0].keyTime(1), 0, 1e-6) && near(Os[1].keyTime(1), 0.4, 1e-6) && near(Os[2].keyTime(1), 0.8, 1e-6), () => 'bottom to top ' + JSON.stringify(Os.map(times)));
    call('apply', 'staggerKeys', asciiJSON({ offset: 6, order: 'top' }));
    check(near(Os[0].keyTime(1), 0.4, 1e-6) && near(Os[1].keyTime(1), 0.6, 1e-6) && near(Os[2].keyTime(1), 0.8, 1e-6), () => 'top to bottom ' + JSON.stringify(Os.map(times)));
    // one layer: its picked properties take turns
    const L = s.cards[0], R = prop(L, 'ADBE Rotate Z'), P = prop(L, 'ADBE Position');
    R.setValueAtTime(0, 0); R.setValueAtTime(1, 90); P.setValueAtTime(0, [0, 0]); P.setValueAtTime(1, [100, 0]);
    pick(L, [R, P], [[1, 2], [1, 2]]);
    c.select([L]);
    check(call('apply', 'staggerKeys', asciiJSON({ offset: 3, what: 'sel' })).ok, 'properties of one layer');
    check(near(R.keyTime(1), 0, 1e-6) && near(P.keyTime(1), 0.1, 1e-6), () => 'properties ' + JSON.stringify([times(R), times(P)]));
    c.select([s.cards[2]]);
    check(call('apply', 'staggerKeys', '{}').code === 'needTwo', 'one layer, one property: needTwo');
  });

  test('alignKeys: to the playhead, the in point, together or each', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c, A = s.cards[0], B = s.cards[1];
    const OA = prop(A, 'ADBE Opacity'), RA = prop(A, 'ADBE Rotate Z'), OB = prop(B, 'ADBE Opacity');
    OA.setValueAtTime(1, 0); OA.setValueAtTime(2, 100); RA.setValueAtTime(1.5, 0); RA.setValueAtTime(2.5, 90);
    OB.setValueAtTime(3, 0); OB.setValueAtTime(4, 100);
    pick(A, [OA, RA], [[1, 2], [1, 2]]); pick(B, [OB], [[1, 2]]);
    c.select([A, B]);
    c.time = 0.5;
    const r = call('apply', 'alignKeys', asciiJSON({ to: 'playhead' }));
    check(r.ok && r.n === 6, () => 'apply ' + JSON.stringify(r));
    check(JSON.stringify([times(OA), times(RA), times(OB)]) === JSON.stringify([[0.5, 1.5], [1, 2], [0.5, 1.5]]), () => 'together ' + JSON.stringify([times(OA), times(RA), times(OB)]));
    call('apply', 'alignKeys', asciiJSON({ to: 'playhead', edge: 'last', together: false }));
    check(JSON.stringify([times(OA), times(RA)]) === JSON.stringify([[-0.5, 0.5], [-0.5, 0.5]]), () => 'each, last key ' + JSON.stringify([times(OA), times(RA)]));
    B.inPoint = 2;
    call('apply', 'alignKeys', asciiJSON({ to: 'in' }));
    check(near(OB.keyTime(1), 2, 1e-6), 'in point');
  });

  test('randomKeys: per layer offsets keep each layer intact, per key keeps the order', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    const Os = s.cards.map((L) => { const O = prop(L, 'ADBE Opacity'); O.setValueAtTime(1, 0); O.setValueAtTime(2, 100); O.setValueAtTime(3, 50); return O; });
    c.select(s.cards);
    const r = call('apply', 'randomKeys', asciiJSON({ time: 10, seed: 3 }));
    check(r.ok && r.n === 9, () => 'apply ' + JSON.stringify(r));
    const ts = Os.map(times);
    check(ts.every((t) => near(t[1] - t[0], 1, 1e-6) && near(t[2] - t[1], 1, 1e-6)), () => 'layers move as one ' + JSON.stringify(ts));
    check(ts.every((t) => Math.abs(t[0] - 1) <= 10 / 30 + 1e-6) && new Set(ts.map((t) => t[0])).size > 1, () => 'within the jitter, not all alike ' + JSON.stringify(ts));
    // the first numbers of a small seed were all near 0: every layer moved the same way, by the whole jitter
    // (self check 10, seed 7: -4, -4, -4 frames)
    for (const seed of [1, 2, 7, 11]) {
      const k = boot(), s2 = scene(k.ae), O2 = s2.cards.map((L) => { const O = prop(L, 'ADBE Opacity'); O.setValueAtTime(1, 0); O.setValueAtTime(2, 100); return O; });
      s2.c.select(s2.cards);
      k.call('apply', 'randomKeys', asciiJSON({ time: 10, seed }));
      const d = O2.map((O) => Math.round((times(O)[0] - 1) * 30));
      check(new Set(d).size === 3, () => `seed ${seed}: three different offsets ${JSON.stringify(d)}`);
    }
    call('apply', 'randomKeys', asciiJSON({ time: 30, mode: 'key', value: 20, seed: 5 }));
    const t2 = Os.map(times), v2 = Os.map(vals);
    check(t2.every((t) => t[0] < t[1] && t[1] < t[2]), () => 'order kept ' + JSON.stringify(t2));
    check(v2.some((v) => !near(v[1], 100, 0.01)) && v2.every((v) => Math.abs(v[1] - 100) <= 20 + 1e-6), () => 'values jitter within 20 % of their range ' + JSON.stringify(v2));
  });

  // ---------------------------------------------------------------- utilities
  test('bakeKeys: expressions become keys, every frame or every few, simplified', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c, L = s.cards[0], R = prop(L, 'ADBE Rotate Z'), O = prop(L, 'ADBE Opacity');
    R.expression = 'time * 90';
    O.expression = '50 + 50 * Math.sin(time)';
    c.workAreaStart = 1; c.workAreaDuration = 2;
    L.selectedProperties = [R];
    c.select([L]);
    const r = call('apply', 'bakeKeys', '{}');
    check(r.ok && r.n === 1, () => 'apply ' + JSON.stringify(r));
    check(R.numKeys === 60 && !R.expressionEnabled && near(R.keyTime(1), 1, 1e-6), () => `keys ${R.numKeys}, expression on ${R.expressionEnabled}`);
    check(near(R._post(1.5), 135, 1e-6), 'the keys carry the expression’s values');
    check(O.expressionEnabled, 'unpicked properties untouched');
    // nothing picked: every expression on the layer; every 3rd frame, simplified
    L.selectedProperties = [];
    R.expressionEnabled = true;
    const r2b = call('apply', 'bakeKeys', asciiJSON({ range: 'comp', step: 3, simplify: true, tolerance: 2 }));
    check(r2b.ok && r2b.n === 2, () => 'whole layer ' + JSON.stringify(r2b));
    check(R.numKeys === 2, () => 'a straight line needs two keys: ' + R.numKeys);
    check(O.numKeys > 4 && O.numKeys < 40, () => 'a sine needs a few: ' + O.numKeys);
    c.select([s.cards[2]]);
    check(call('apply', 'bakeKeys', '{}').code === 'noExpr', 'no expression: noExpr');
  });

  test('reduceKeys: fewer keys within the tolerance', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c, L = s.cards[0], O = prop(L, 'ADBE Opacity');
    const f = (t) => 50 + 40 * Math.sin(t * 2) + 10 * Math.sin(t * 7);
    for (let i = 0; i <= 90; i++) { O.setValueAtTime(i / 30, f(i / 30)); }
    L.selectedProperties = [O];
    c.select([L]);
    const r = call('apply', 'reduceKeys', asciiJSON({ tolerance: 1, smooth: false }));
    check(r.ok && r.n > 40 && O.numKeys < 50, () => `removed ${r.n}, left ${O.numKeys}`);
    let err = 0;
    for (let i = 0; i <= 90; i++) { err = Math.max(err, Math.abs(O._static(i / 30) - f(i / 30))); }
    check(err <= 1.05, () => 'max error ' + r2(err));
    check(near(O.keyTime(1), 0, 1e-9) && near(O.keyTime(O.numKeys), 3, 1e-9), 'the ends stay');
  });

  test('keyType: linear, hold, auto, roving and straight paths', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c, L = s.cards[0], O = prop(L, 'ADBE Opacity'), P = prop(L, 'ADBE Position'), K = KI(ae);
    O.setValueAtTime(0, 0); O.setValueAtTime(1, 100); O.setValueAtTime(2, 0);
    P.setValueAtTime(0, [0, 0]); P.setValueAtTime(1, [100, 50]); P.setValueAtTime(2, [300, 0]);
    P.setSpatialTangentsAtKey(2, [20, 30], [10, 10]);
    c.select([L]);
    pick(L, [O], [[2]]);
    check(call('apply', 'keyType', asciiJSON({ kind: 'hold' })).ok && O.keyOutInterpolationType(2) === K.HOLD && O.keyInInterpolationType(2) === K.LINEAR, 'hold: the out side');
    check(call('apply', 'keyType', asciiJSON({ kind: 'auto' })).ok && O.keyTemporalAutoBezier(2) && O.keyOutInterpolationType(2) === K.BEZIER, 'auto bezier');
    check(call('apply', 'keyType', asciiJSON({ kind: 'linear', side: 'in' })).ok && O.keyInInterpolationType(2) === K.LINEAR && O.keyOutInterpolationType(2) === K.BEZIER, 'linear in only');
    pick(L, [P], [[1, 2, 3]]);
    const rv = call('apply', 'keyType', asciiJSON({ kind: 'rove' }));
    check(rv.ok && rv.n === 1 && P.keyRoving(2) && (rv.warn || []).includes('keyTypeSkipped'), () => 'roving: only the middle key ' + JSON.stringify(rv));
    check(call('apply', 'keyType', asciiJSON({ kind: 'straight' })).ok && near(P.keyInSpatialTangent(2), [0, 0]) && near(P.keyOutSpatialTangent(2), [0, 0]), 'straight path');
    pick(L, [O], [[1]]);
    check(call('apply', 'keyType', asciiJSON({ kind: 'rove' })).code === 'keyTypeSkipped', 'roving a non-spatial key');
  });

  test('keyframe tools: nothing picked, one key only', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c, L = s.cards[0], O = prop(L, 'ADBE Opacity');
    c.select([L]);
    for (const id of ['retime', 'reverseKeys', 'mirrorKeys', 'alignKeys', 'keyType']) { check(call('apply', id, '{}').code === 'noKeys', id + ': noKeys'); }
    check(call('apply', 'reduceKeys', '{}').code === 'needThreeKeys', 'reduce: needThreeKeys');
    O.setValueAtTime(0, 0); O.setValueAtTime(1, 100);
    pick(L, [O], [[1]]);
    for (const id of ['retime', 'reverseKeys', 'mirrorKeys']) { check(call('apply', id, '{}').code === 'needTwoKeys', id + ': needTwoKeys'); }
    for (const id of ['mathEase', 'overshoot', 'bounceKeys', 'elasticEnd', 'springKeys', 'stopMotion']) {
      c.select([s.cards[2]]);
      s.cards[2].selectedProperties = [];
      check(call('apply', id, '{}').code === 'noKeys', id + ': no keyframed property, noKeys');
    }
  });

  test('keyframe rigs: ES3 and every curve on Position, Scale and colours', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c, L = s.cards[0];
    keyed(s);
    c.select([L]);
    for (const id of ['mathEase', 'overshoot', 'bounceKeys', 'elasticEnd', 'springKeys', 'stopMotion', 'squashStretch']) {
      check(call('apply', id, '{}').ok, id + ' apply');
    }
    syntaxAll(c, 'keyframe rigs');
    evalAll(c, 'keyframe rigs');
    const blocks = (prop(L, 'ADBE Position').expression.match(/\/\/<sf:[a-zA-Z]+ /g) || []).map((x) => x.slice(6, -1));
    check(JSON.stringify(blocks) === JSON.stringify(['mathEase', 'overshoot', 'bounceKeys', 'elasticEnd', 'springKeys', 'stopMotion']), () => 'composed in order ' + JSON.stringify(blocks));
    for (const id of ['mathEase', 'overshoot', 'bounceKeys', 'elasticEnd', 'springKeys', 'stopMotion', 'squashStretch']) { c.select([L]); check(call('remove', id).ok, id + ' remove'); }
    check(prop(L, 'ADBE Position').expression === '' && prop(L, 'ADBE Scale').expression === '', 'clean again');
  });
}
