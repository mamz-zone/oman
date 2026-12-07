// SaaSFlow 2.0 data and 3D tools: Bar, Donut and Line charts (data.charts), Gauge, Steps, Pictogram (data.info),
// 3D Cube, Point Cloud (3d.objects), 3D Stage, Perspective Grid (3d.scene).

// creators: layers made per apply (labels and 3D helpers included)
export const CREATORS6 = { barChart: 6, donutChart: 2, lineChart: 1, gauge: 2, steps: 1, pictogram: 1, cube3d: 7, pointCloud: 1, stage3d: 4, perspectiveGrid: 1 };

export function registerData(h) {
  const { test, check, toolTest, boot, scene, prop, fxOf, near, r2, asciiJSON, evalAll, syntaxAll } = h;
  const root = (L) => L.property('ADBE Root Vectors Group');
  function G(L, path) { let g = null, c = root(L); for (const n of path) { g = c.property(n); c = g.property('ADBE Vectors Group'); } return g; }
  const XF = (L, path, mn, t) => G(L, path).property('ADBE Vector Transform Group').property(mn)._post(t);
  const IT = (L, path, name, mn, t) => G(L, path).property('ADBE Vectors Group').property(name).property(mn)._post(t);
  const TXT = (L, t) => { const v = L.property('ADBE Text Properties').property('ADBE Text Document')._post(t); return typeof v === 'string' ? v : v.text; };
  const P = (L, t) => prop(L, 'ADBE Position')._post(t);
  const named = (c, n) => c._layers.find((L) => L.name === n);
  const byName = (n) => (s, c) => [named(c, n)];
  function rig(id, sel, params) {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    c.select(sel(s));
    const r = call('apply', id, asciiJSON(params || {}));
    check(r.ok, () => id + ' apply ' + JSON.stringify(r));
    syntaxAll(c, id);
    evalAll(c, id);
    return { ae, call, s, c, r };
  }
  const creator = (id, name, spec) => toolTest(id, Object.assign({ sel: () => [], created: CREATORS6[id], readSel: byName(name), removeSel: byName(name) }, spec));
  const RPT = (L, path, name, mn, t) => G(L, path).property('ADBE Vectors Group').property(name).property('ADBE Vector Repeater Transform').property(mn)._post(t);
  const k6 = { POINT: 4414, AMBIENT: 4415 };
  const labels = (c, S) => c._layers.filter((L) => L.parent === S && L._kind === 'text');

  // ---------------------------------------------------------------- data.charts
  creator('barChart', 'SaaSFlow Bar Chart', {
    params: { bars: 5, width: 900, height: 440, gap: 30, easing: 'linear', duration: 1, stagger: 0.1, start: 0 }, update: { bars: 3, orient: 'h' }, t1: 0.2, t2: 2,
    after: ({ c }) => {
      const S = named(c, 'SaaSFlow Bar Chart'), L = labels(c, S);
      check(L.length === 5 && L.every((x) => x.index < S.index), 'five value labels, parented, above the chart');
      // bar 4 (90) is the tallest: the full height; bar 1 (42) in proportion; slot 180, bar 126 wide
      const sz = (i, t) => IT(S, ['Bar ' + i], 'Bar Shape', 'ADBE Vector Rect Size', t);
      check(near(sz(4, 2), [126, 440], 0.01) && near(sz(1, 2), [126, 440 * 42 / 90], 0.01), () => 'bars in proportion ' + r2([sz(4, 2), sz(1, 2)]));
      check(near(IT(S, ['Bar 1'], 'Bar Shape', 'ADBE Vector Rect Position', 2), [-360, 220 - 440 * 42 / 90 / 2], 0.01), 'standing on the baseline');
      check(near(sz(1, 0.5)[1], 440 * 42 / 90 * 0.5, 0.01) && near(sz(2, 0.5)[1], 440 * 68 / 90 * 0.4, 0.01), () => 'grow one after another ' + r2([sz(1, 0.5), sz(2, 0.5)]));
      check(XF(S, ['Bar 5'], 'ADBE Vector Group Opacity', 1) === 100 && XF(S, ['Bar 6'], 'ADBE Vector Group Opacity', 1) === 0, 'five bars');
      const lab = L.find((x) => x.name === 'SaaSFlow Bar Chart Label 4');
      check(TXT(lab, 2) === '90' && TXT(lab, 0.8) === '45', () => 'the label counts up ' + TXT(lab, 0.8) + ' ' + TXT(lab, 2));
      check(near(P(lab, 2)[0], 180, 0.01) && P(lab, 2)[1] < -220, () => 'over its bar ' + r2(P(lab, 2)));
      const col = (i) => IT(S, ['Bar ' + i], 'Bar Fill', 'ADBE Vector Fill Color', 1).slice(0, 3);
      check(near(col(1), [0.486, 0.227, 0.929], 0.002) && near(col(5), [0.941, 0.671, 0.988], 0.002), 'a colour ramp across the bars');
      check(IT(S, ['Grid'], 'Lines', 'ADBE Vector Repeater Copies', 0) === 4, 'four grid lines');
    },
    afterUpdate: ({ c }) => {
      const S = named(c, 'SaaSFlow Bar Chart');
      check(labels(c, S).length === 3, () => 'labels follow the bar count ' + labels(c, S).length);
      const sz = IT(S, ['Bar 2'], 'Bar Shape', 'ADBE Vector Rect Size', 2), ps = IT(S, ['Bar 2'], 'Bar Shape', 'ADBE Vector Rect Position', 2);
      check(near(sz, [900, 440 / 3 * 0.7], 0.01) && near(ps, [0, 0], 0.01), () => 'horizontal bars from the left ' + r2([sz, ps]));
    }
  });
  test('barChart: labels off removes them; a set Max scales the bars', () => {
    const k = rig('barChart', () => [], { labels: false, max: 180, easing: 'linear', start: 0 });
    const S = named(k.c, 'SaaSFlow Bar Chart');
    check(labels(k.c, S).length === 0, 'no label layers');
    check(near(IT(S, ['Bar 4'], 'Bar Shape', 'ADBE Vector Rect Size', 3)[1], 220, 0.01), '90 of 180 is half height');
    k.c.select([S]);
    k.call('update', 'barChart', asciiJSON({ labels: true }));
    check(labels(k.c, S).length === 5, 'labels back on');
  });
  creator('donutChart', 'SaaSFlow Donut Chart', {
    params: { slices: 4, gap: 0, easing: 'linear', duration: 1, start: 0 }, update: { grow: 'pop', style: 'pie', center: 'total' }, t1: 0.2, t2: 2,
    after: ({ c }) => {
      const S = named(c, 'SaaSFlow Donut Chart'), T = labels(c, S)[0];
      const tr = (i, t) => [IT(S, ['Slice ' + i], 'Slice Trim', 'ADBE Vector Trim Start', t), IT(S, ['Slice ' + i], 'Slice Trim', 'ADBE Vector Trim End', t)];
      check(near(tr(1, 2), [0, 40], 0.01) && near(tr(2, 2), [40, 65], 0.01) && near(tr(4, 2), [85, 100], 0.01), () => 'shares of 100 ' + r2([tr(1, 2), tr(2, 2), tr(4, 2)]));
      check(near(tr(2, 0.5), [40, 50], 0.01) && XF(S, ['Slice 3'], 'ADBE Vector Group Opacity', 0.5) === 0, () => 'sweeps round ' + r2(tr(2, 0.5)));
      check(near(IT(S, ['Slice 1'], 'Slice Path', 'ADBE Vector Ellipse Size', 0), [350, 350]) && IT(S, ['Slice 1'], 'Slice Stroke', 'ADBE Vector Stroke Width', 0) === 70, 'a ring 70 thick');
      check(TXT(T, 2) === '40%' && TXT(T, 0.5) === '20%', () => 'the middle shows the first share ' + TXT(T, 0.5) + ' ' + TXT(T, 2));
      check(XF(S, ['Slice 5'], 'ADBE Vector Group Opacity', 2) === 0, 'four slices');
    },
    afterUpdate: ({ c }) => {
      const S = named(c, 'SaaSFlow Donut Chart'), T = labels(c, S)[0];
      check(IT(S, ['Slice 1'], 'Slice Stroke', 'ADBE Vector Stroke Width', 0) === 210 && near(IT(S, ['Slice 1'], 'Slice Path', 'ADBE Vector Ellipse Size', 0), [210, 210]), 'a pie');
      check(near(XF(S, ['Slice 1'], 'ADBE Vector Scale', 2), [100, 100], 1e-6) && XF(S, ['Slice 4'], 'ADBE Vector Scale', 0.1)[0] < 50, 'slices pop in');
      check(TXT(T, 2) === '100', () => 'the total ' + TXT(T, 2));
    }
  });
  test('donutChart: gaps between slices, start angle, round ends', () => {
    const k = rig('donutChart', () => [], { slices: 2, gap: 30, rotation: 90, round: true, start: 0 });
    const S = named(k.c, 'SaaSFlow Donut Chart');
    const a = [IT(S, ['Slice 1'], 'Slice Trim', 'ADBE Vector Trim Start', 3), IT(S, ['Slice 1'], 'Slice Trim', 'ADBE Vector Trim End', 3)];
    check(near(a, [100 / 24, 6400 / 104 - 100 / 24], 0.01), () => 'a 15 degree gap each side ' + r2(a));
    check(IT(S, ['Slice 1'], 'Slice Trim', 'ADBE Vector Trim Offset', 0) === 90, 'turned to start at 3 o\'clock');
    check(G(S, ['Slice 1']).property('ADBE Vectors Group').property('Slice Stroke').property('ADBE Vector Stroke Line Cap')._value === 2, 'round ends');
  });
  creator('lineChart', 'SaaSFlow Line Chart', {
    params: { points: 7, width: 900, height: 400, easing: 'linear', duration: 1, start: 0 }, update: { smooth: false, points: 4, area: false }, t1: 0.2, t2: 2,
    after: ({ c }) => {
      const S = named(c, 'SaaSFlow Line Chart');
      const sh = (t) => IT(S, ['Line'], 'Line Path', 'ADBE Vector Shape', t);
      const full = sh(2);
      check(full.vertices.length === 7 && near(full.vertices[0], [-450, 200 - 400 * 20 / 70], 0.01) && near(full.vertices[5], [300, -200], 0.01), () => 'through the points, the top at the highest ' + r2([full.vertices[0], full.vertices[5]]));
      check(near(full.outTangents[1], [50, (200 - 400 * 28 / 70 - (200 - 400 * 20 / 70)) / 6], 0.01), () => 'smooth ' + r2(full.outTangents[1]));
      const half = sh(0.45);
      check(half.vertices.length === 4 && near(half.vertices[3][0], -45, 0.01), () => 'drawn to 45 % ' + r2(half.vertices.map((v) => v[0])));
      check(near(XF(S, ['Head'], 'ADBE Vector Position', 0.45), half.vertices[3], 1e-6) && XF(S, ['Head'], 'ADBE Vector Group Opacity', 0.45) === 100, 'a dot on the tip');
      const area = IT(S, ['Area'], 'Area Path', 'ADBE Vector Shape', 0.45);
      check(area.closed && near(area.vertices[area.vertices.length - 1], [-450, 200]) && near(area.vertices[area.vertices.length - 2], [-45, 200], 0.01), 'an area down to the base');
      check(near(XF(S, ['Dot 2'], 'ADBE Vector Scale', 0.45)[0], 100) && XF(S, ['Dot 6'], 'ADBE Vector Scale', 0.45)[0] === 0, 'dots pop as the line passes');
      check(XF(S, ['Dot 8'], 'ADBE Vector Group Opacity', 2) === 0, 'seven dots');
    },
    afterUpdate: ({ c }) => {
      const S = named(c, 'SaaSFlow Line Chart'), sh = IT(S, ['Line'], 'Line Path', 'ADBE Vector Shape', 2);
      check(sh.vertices.length === 4 && near(sh.outTangents[1], [0, 0]), 'four points, straight');
      check(XF(S, ['Area'], 'ADBE Vector Group Opacity', 2) === 0, 'no area');
    }
  });

  // ---------------------------------------------------------------- data.info
  creator('gauge', 'SaaSFlow Gauge', {
    params: { value: 72, arc: 240, easing: 'linear', duration: 1, start: 0 }, update: { value: 30, colorMode: 'single', arc: 180 }, t1: 0.2, t2: 2,
    after: ({ c }) => {
      const S = named(c, 'SaaSFlow Gauge'), T = labels(c, S)[0];
      check(near(IT(S, ['Track'], 'Track Trim', 'ADBE Vector Trim End', 0), 240 / 360 * 100, 1e-6) && IT(S, ['Track'], 'Track Trim', 'ADBE Vector Trim Offset', 0) === -120, 'a 240 degree dial centred on top');
      check(near(IT(S, ['Fill'], 'Fill Trim', 'ADBE Vector Trim End', 2), 72 * 240 / 360, 1e-6), 'filled to 72');
      check(near(XF(S, ['Needle'], 'ADBE Vector Rotation', 2), -120 + 240 * 0.72, 1e-6) && near(XF(S, ['Needle'], 'ADBE Vector Rotation', 0.5), -120 + 240 * 0.36, 1e-6), 'the needle sweeps');
      check(TXT(T, 2) === '72' && TXT(T, 0.5) === '36', () => 'readout ' + TXT(T, 0.5) + ' ' + TXT(T, 2));
      const col = IT(S, ['Fill'], 'Fill Stroke', 'ADBE Vector Stroke Color', 2);
      check(col[0] > 0.9 && col[1] < 0.6, () => '72 is in the red half ' + r2(col));
      check(IT(S, ['Ticks'], 'Every', 'ADBE Vector Repeater Copies', 0) === 11, 'ticks at both ends');
    },
    afterUpdate: ({ c }) => {
      const S = named(c, 'SaaSFlow Gauge');
      check(near(IT(S, ['Fill'], 'Fill Stroke', 'ADBE Vector Stroke Color', 2), [0.133, 0.773, 0.369, 1], 0.002), 'one colour');
      check(near(XF(S, ['Needle'], 'ADBE Vector Rotation', 2), -90 + 180 * 0.3, 1e-6), 'a half dial at 30');
    }
  });
  creator('steps', 'SaaSFlow Steps', {
    params: { steps: 5, active: 3, length: 800, stepTime: 1, easing: 'linear', start: 0 }, update: { orient: 'v', mark: 'dot' }, t1: 0.2, t2: 1.5,
    after: ({ c }) => {
      const S = named(c, 'SaaSFlow Steps');
      check(near(XF(S, ['Node 1'], 'ADBE Vector Position', 0), [-400, 0]) && near(XF(S, ['Node 5'], 'ADBE Vector Position', 0), [400, 0]) && XF(S, ['Node 6'], 'ADBE Vector Group Opacity', 0) === 0, 'five nodes along the line');
      const fl = (t) => IT(S, ['Line Fill'], 'Fill Bar', 'ADBE Vector Rect Size', t)[0];
      check(near(fl(0.5), 100, 0.01) && near(fl(1.5), 300, 0.01) && near(fl(5), 400, 0.01), () => 'fills step by step, stops at the third ' + r2([fl(0.5), fl(1.5), fl(5)]));
      const dn = (i, t) => XF(S, ['Node ' + i, 'Done'], 'ADBE Vector Scale', t)[0];
      check(near(dn(1, 1), 100) && near(dn(3, 5), 100) && dn(4, 5) === 0 && dn(2, 0.9) === 0, () => 'three nodes done ' + r2([dn(1, 1), dn(3, 5), dn(4, 5), dn(2, 0.9)]));
      check(near(IT(S, ['Node 1', 'Check'], 'Check Draw', 'ADBE Vector Trim End', 1), 100), 'checked');
      const pu = (t) => IT(S, ['Node 4', 'Pulse'], 'Pulse Stroke', 'ADBE Vector Stroke Opacity', t);
      check(pu(1.5) === 0 && pu(2.3) > 0, 'the next step pulses once the rest are done');
    },
    afterUpdate: ({ c }) => {
      const S = named(c, 'SaaSFlow Steps');
      check(near(XF(S, ['Node 5'], 'ADBE Vector Position', 0), [0, 400]), 'vertical');
      check(XF(S, ['Node 1', 'Dot'], 'ADBE Vector Group Opacity', 2) === 100 && XF(S, ['Node 1', 'Check'], 'ADBE Vector Group Opacity', 2) === 0, 'dots instead of checks');
    }
  });
  creator('pictogram', 'SaaSFlow Pictogram', {
    params: { columns: 10, rows: 5, highlight: 64, size: 40, spacing: 10, easing: 'linear', duration: 1, start: 0 }, update: { direction: 'rtl', icon: 'square' }, t1: 0.2, t2: 2,
    after: ({ c }) => {
      const S = named(c, 'SaaSFlow Pictogram');
      check(IT(S, ['Base'], 'Down', 'ADBE Vector Repeater Copies', 0) === 5 && IT(S, ['Base', 'Row'], 'Across', 'ADBE Vector Repeater Copies', 0) === 10, '10 x 5 base grid');
      check(IT(S, ['Lit Rows'], 'Down', 'ADBE Vector Repeater Copies', 2) === 3 && IT(S, ['Lit Part'], 'Across', 'ADBE Vector Repeater Copies', 2) === 2, '32 of 50: three rows and two');
      check(near(XF(S, ['Lit Part'], 'ADBE Vector Position', 2), [-225, -100 + 150], 1e-6), 'the part row starts under the full ones');
      check(IT(S, ['Lit Rows'], 'Down', 'ADBE Vector Repeater Copies', 0.5) === 1 && IT(S, ['Lit Part'], 'Across', 'ADBE Vector Repeater Copies', 0.5) === 6, 'counts up');
      check(near(IT(S, ['Base', 'Row', 'Icon'], 'Head', 'ADBE Vector Ellipse Size', 0), [16.8, 16.8], 1e-6), 'person icons');
    },
    afterUpdate: ({ c }) => {
      const S = named(c, 'SaaSFlow Pictogram');
      check(near(XF(S, ['Lit Rows', 'Row'], 'ADBE Vector Position', 2), [225, -100]) && near(RPT(S, ['Lit Rows', 'Row'], 'Across', 'ADBE Vector Repeater Position', 2), [-50, 0]), 'from the right');
      check(near(IT(S, ['Base', 'Row', 'Icon'], 'Body', 'ADBE Vector Rect Size', 0), [40, 40]) && near(IT(S, ['Base', 'Row', 'Icon'], 'Head', 'ADBE Vector Ellipse Size', 0), [0, 0]), 'squares');
    }
  });

  // ---------------------------------------------------------------- 3d
  const faces = (c, N) => c._layers.filter((L) => L.parent === N && L.name.indexOf('SaaSFlow Cube ') === 0);
  creator('cube3d', 'SaaSFlow Cube', {
    params: { size: 300, spin: 'none', tiltX: 0, tiltY: 0, popIn: false }, update: { spin: 'y', speed: 90 }, animated: false,
    after: ({ c, ae }) => {
      const N = named(c, 'SaaSFlow Cube'), F = faces(c, N);
      check(N.threeDLayer && F.length === 6 && F.every((L) => L.threeDLayer), 'a 3D null and six 3D faces');
      const w = (n) => ae.toWorld(F.find((L) => L.name === 'SaaSFlow Cube ' + n), [0, 0, 0], 1);
      check(near(w('Front'), [960, 540, -150], 0.01) && near(w('Top'), [960, 390, 0], 0.01) && near(w('Right'), [1110, 540, 0], 0.01), () => 'faces round the centre ' + r2([w('Front'), w('Top'), w('Right')]));
      const col = (n) => IT(F.find((L) => L.name === 'SaaSFlow Cube ' + n), ['Face'], 'Face Fill', 'ADBE Vector Fill Color', 1);
      check(col('Front')[2] > col('Back')[2] && col('Top')[2] > col('Bottom')[2], () => 'lit from the front and above ' + r2([col('Front'), col('Back'), col('Top'), col('Bottom')]));
      check(near(IT(F[0], ['Face'], 'Face Shape', 'ADBE Vector Rect Size', 0), [300, 300]), 'faces as big as the cube');
    },
    afterUpdate: ({ c }) => {
      const N = named(c, 'SaaSFlow Cube');
      check(near(prop(N, 'ADBE Rotate Y')._post(1.5), 90 * 1.2, 1e-6), 'turns');
    }
  });
  test('cube3d: tumbles and pops in on the selected layer', () => {
    const k = rig('cube3d', (s) => [s.cards[2]], { spin: 'tumble', speed: 40, tiltX: -20, tiltY: 30, start: 0, duration: 0.8 });
    const N = named(k.c, 'SaaSFlow Cube');
    check(near(P(N, 0), [1440, 760, 0]), 'on the card');
    check(near(prop(N, 'ADBE Rotate Y')._post(2), 30 + 80, 1e-6) && near(prop(N, 'ADBE Rotate X')._post(2), -20 + 56, 1e-6), 'tumbling');
    check(near(prop(N, 'ADBE Scale')._post(0), [0, 0, 0]) && near(prop(N, 'ADBE Scale')._post(2), [100, 100, 100]), 'pops in');
  });
  creator('pointCloud', 'SaaSFlow Point Cloud', {
    params: { form: 'sphere', points: 60, size: 400, spin: 30, tilt: 0, perspective: 0, popIn: false }, update: { form: 'ring', points: 12 }, t1: 0, t2: 1,
    after: ({ c }) => {
      const S = named(c, 'SaaSFlow Point Cloud'), p = (i, t) => XF(S, ['Dot ' + String(i).padStart(2, '0')], 'ADBE Vector Position', t);
      const rs = []; for (let i = 1; i <= 60; i++) { rs.push(Math.hypot(...p(i, 0))); }
      check(Math.max(...rs) <= 200.01 && Math.max(...rs) > 190, () => 'on a sphere 400 across ' + r2(Math.max(...rs)));
      check(near(p(1, 0)[1], 200 * (1 - 1 / 60), 0.01), 'from one pole');
      check(Math.abs(p(30, 1)[0] - p(30, 0)[0]) > 5, 'turning');
      check(XF(S, ['Dot 60'], 'ADBE Vector Group Opacity', 0) > 0 && XF(S, ['Dot 61'], 'ADBE Vector Group Opacity', 0) === 0, '60 dots');
    },
    afterUpdate: ({ c }) => {
      const S = named(c, 'SaaSFlow Point Cloud'), p = XF(S, ['Dot 01'], 'ADBE Vector Position', 0);
      check(near(p, [200, 0], 0.01), () => 'a ring ' + r2(p));
    }
  });
  test('pointCloud: perspective makes near dots bigger and brighter', () => {
    const k = rig('pointCloud', () => [], { form: 'ring', points: 8, spin: 0, tilt: 0, perspective: 100, depthFade: 100, popIn: false });
    const S = named(k.c, 'SaaSFlow Point Cloud');
    // dot 3 (angle 90) is at z = 1 (far), dot 7 (270) at z = -1 (near)
    const sc = (i) => XF(S, ['Dot 0' + i], 'ADBE Vector Scale', 1)[0], op = (i) => XF(S, ['Dot 0' + i], 'ADBE Vector Group Opacity', 1);
    check(sc(7) > 200 && sc(3) < 70 && near(op(7), 100) && near(op(3), 0), () => 'near and far ' + r2([sc(7), sc(3), op(7), op(3)]));
  });
  creator('stage3d', 'SaaSFlow 3D Stage', {
    params: { floorSize: 4000, angle: 0, height: 1000, distance: 800 }, update: { intensity: 60, floorOffset: 100 }, animated: false,
    after: ({ c, ae }) => {
      const N = named(c, 'SaaSFlow 3D Stage'), F = named(c, 'SaaSFlow 3D Stage Floor'), L = named(c, 'SaaSFlow Key Light'), A = named(c, 'SaaSFlow Ambient Light');
      check(N && F && L && A && [F, L, A].every((x) => x.parent === N), 'a floor and two lights round a null');
      check(near(P(N, 0), [960, 1080 * 0.78, 0]), 'low in the frame');
      check(near(prop(F, 'ADBE Scale')._post(0), [4000 / 1920 * 100, 4000 / 1080 * 100, 100], 1e-6) && near(prop(F, 'ADBE Orientation')._value, [90, 0, 0]), 'laid flat, 4000 wide');
      check(near(ae.toWorld(L, [0, 0, 0], 0), [960, 1080 * 0.78 - 1000, -800], 0.01), 'the key light above, in front');
      const lo = L.property('ADBE Light Options Group');
      check(lo.property('ADBE Casts Shadows')._value === 1 && near(lo.property('ADBE Light Shadow Darkness')._post(0), 60), 'casting shadows');
      check(A.lightType === k6.AMBIENT && L.lightType === k6.POINT, 'a point key light and an ambient fill');
      check(F.property('ADBE Mask Parade').property('SaaSFlow Floor Fade') && near(F.property('ADBE Mask Parade').property('SaaSFlow Floor Fade').property('ADBE Mask Feather')._post(0), [576, 324], 1e-6), 'the floor fades at its edge');
    },
    afterUpdate: ({ c }) => {
      const F = named(c, 'SaaSFlow 3D Stage Floor'), L = named(c, 'SaaSFlow Key Light');
      check(near(L.property('ADBE Light Options Group').property('ADBE Light Intensity')._post(0), 60) && near(P(F, 0), [0, 100, 0]), 'dimmer, floor lower');
    }
  });
  test('stage3d: the floor goes under the selected layers, which become 3D', () => {
    const k = rig('stage3d', (s) => [s.cards[0], s.cards[2]], {});
    const N = named(k.c, 'SaaSFlow 3D Stage');
    check(near(P(N, 0), [960, 870, 0], 0.01), () => 'under the cards ' + r2(P(N, 0)));
    check(k.s.cards[0].threeDLayer && k.s.cards[2].threeDLayer, '3D now');
  });
  creator('perspectiveGrid', 'SaaSFlow Perspective Grid', {
    params: { spacing: 140, extent: 7000, speed: 260, floorHeight: 260 }, update: { farFade: 0, speed: -100 }, t1: 0.1, t2: 0.3,
    after: ({ c }) => {
      const S = named(c, 'SaaSFlow Perspective Grid');
      check(S.threeDLayer && near(prop(S, 'ADBE Orientation')._value, [90, 0, 0]) && near(P(S, 0), [960, 800, 1700]), 'a 3D floor below the middle, running away');
      check(IT(S, ['Across'], 'Rows', 'ADBE Vector Repeater Copies', 0) === 51, 'rows to the far edge');
      check(near(XF(S, ['Across'], 'ADBE Vector Position', 0.5), [0, -130], 1e-6), 'scrolling towards the camera');
      check(near(RPT(S, ['Across'], 'Rows', 'ADBE Vector Repeater Opacity 2', 0), 10), 'fading into the distance');
      check(!!fxOf(S, 'Persp Grid - Glow FX'), 'glowing');
    },
    afterUpdate: ({ c }) => {
      const S = named(c, 'SaaSFlow Perspective Grid');
      check(near(XF(S, ['Across'], 'ADBE Vector Position', 0.5), [0, -90], 1e-6), 'backwards wraps the other way');
    }
  });
}
