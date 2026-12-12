// SaaSFlow 2.0 grid tools: Grid Builder (cells, focus camera, manual focus keys, 3D tilt and curve, builds),
// manual keys for the carousel, and the radial, scatter and deck layouts. Members are the scene's cards
// (360 x 220 shape layers, content centered on their anchor) plus two more; the controller sits at the comp
// center (960, 540).

export function registerGrid(h) {
  const { test, check, toolTest, boot, scene, prop, fxOf, fxVal, near, r2, asciiJSON, evalAll, syntaxAll } = h;
  const P = (L, t) => prop(L, 'ADBE Position')._post(t);
  const S = (L, t) => prop(L, 'ADBE Scale')._post(t);
  const O = (L, t) => prop(L, 'ADBE Opacity')._post(t);
  const xy = (v) => [v[0], v[1]];
  function addCard(ae, c, name, pos) {
    const L = c.layers.addShape();
    L.name = name;
    const g = L.property('ADBE Root Vectors Group').addProperty('ADBE Vector Group');
    g.name = 'Card';
    const r = L.property('ADBE Root Vectors Group').property('Card').property('ADBE Vectors Group').addProperty('ADBE Vector Shape - Rect');
    r.property('ADBE Vector Rect Size').setValue([360, 220]);
    L.property('ADBE Transform Group').property('ADBE Position').setValue(pos);
    return L;
  }
  function rig(id, params, nCards) {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    const cards = s.cards.slice();
    for (let i = cards.length; i < (nCards || 3); i++) { cards.push(addCard(ae, c, 'Card ' + (i + 1), [300 + i * 200, 300])); }
    c.select(cards);
    const r = call('apply', id, asciiJSON(Object.assign({ order: 'selection' }, params)));
    check(r.ok && r.n === cards.length, () => id + ' apply ' + JSON.stringify(r));
    syntaxAll(c, id);
    evalAll(c, id);
    const N = c._layers.find((L) => /^SaaSFlow /.test(L._name) && fxOf(L, 'SaaSFlow | ' + (TITLES[id] || id)));
    return { ae, call, s, c, cards, N, r };
  }
  const TITLES = { gridBuilder: 'Grid Builder', radialLayout: 'Radial Layout', scatterLayout: 'Scatter', deckLayout: 'Deck', carousel: 'Carousel' };

  // ---------------------------------------------------------------- Grid Builder
  toolTest('gridBuilder', {
    sel: (s) => s.cards, created: 1, params: { order: 'selection', columns: 3, gapX: 40, buildOrder: 'center' }, update: { columns: 2, gapY: 60 },
    after: ({ s }) => {
      const want = [[560, 540], [960, 540], [1360, 540]];
      s.cards.forEach((L, i) => check(near(xy(P(L, 5)), want[i], 0.01), () => `cell ${i + 1} at ${JSON.stringify(r2(P(L, 5)))}`));
      check(near(S(s.cards[0], 0), [0, 0], 0.01) && near(S(s.cards[0], 5), [100, 100], 0.01), () => 'scale build ' + JSON.stringify(S(s.cards[0], 0)));
      check(S(s.cards[1], 0.2)[0] > S(s.cards[0], 0.2)[0], 'from center: the middle cell builds first');
    },
    afterUpdate: ({ s }) => {
      const want = [[760, 400], [1160, 400], [760, 680]];
      s.cards.forEach((L, i) => check(near(xy(P(L, 5)), want[i], 0.01), () => `two columns: cell ${i + 1} at ${JSON.stringify(r2(P(L, 5)))}`));
    }
  });
  test('grid builder: cell size from the largest layer, flows, brick offset, fit cell', () => {
    let k = rig('gridBuilder', { build: 'none', columns: 2 }, 5);
    check(near(fxVal(k.N, 'Grid - Cell Width'), 360) && near(fxVal(k.N, 'Grid - Cell Height'), 220), 'cell measured');
    check(near(xy(P(k.cards[4], 0)), [760, 800], 0.01), () => 'fifth card: third row, first column ' + JSON.stringify(r2(P(k.cards[4], 0))));
    k = rig('gridBuilder', { build: 'none', columns: 2, flow: 'rtl' }, 5);
    check(near(xy(P(k.cards[0], 0)), [1160, 280], 0.01) && near(xy(P(k.cards[4], 0)), [1160, 800], 0.01), 'right to left starts on the right');
    k = rig('gridBuilder', { build: 'none', columns: 2, flow: 'cols' }, 5);
    check(near(xy(P(k.cards[1], 0)), [760, 540], 0.01) && near(xy(P(k.cards[3], 0)), [1160, 280], 0.01), () => 'columns fill down first ' + JSON.stringify(r2(P(k.cards[3], 0))));
    k = rig('gridBuilder', { build: 'none', columns: 2, flow: 'snake' }, 5);
    check(near(xy(P(k.cards[2], 0)), [1160, 540], 0.01) && near(xy(P(k.cards[3], 0)), [760, 540], 0.01), 'snake turns back on row 2');
    k = rig('gridBuilder', { build: 'none', columns: 2, brick: 50 }, 4);
    check(near(xy(P(k.cards[0], 0)), [660, 410], 0.01) && near(xy(P(k.cards[2], 0)), [860, 670], 0.01), () => 'brick rows shift by half a cell ' + JSON.stringify(r2(P(k.cards[2], 0))));
    k = rig('gridBuilder', { build: 'none', cellW: 180, cellH: 180, fit: 'fit' });
    check(near(S(k.cards[0], 0), [50, 50], 0.01), () => 'fit cell: 360 wide into 180 ' + JSON.stringify(S(k.cards[0], 0)));
    check(near(xy(P(k.cards[2], 0)), [1180, 540], 0.01), 'cells 220 apart');
    // a text layer: its content center goes on the cell, wherever its anchor is
    const { ae, call } = boot();
    const s = scene(ae);
    s.c.select([s.cards[0], s.en]);
    call('apply', 'gridBuilder', asciiJSON({ order: 'selection', build: 'none' }));
    const rc = s.en.sourceRectAtTime(0), p = P(s.en, 0);
    const cx = p[0] + rc.left + rc.width / 2, cy = p[1] + rc.top + rc.height / 2;
    const cw = fxVal(s.c.layer('SaaSFlow Grid Builder'), 'Grid - Cell Width');
    check(near([cx, cy], [960 + (cw + 40) / 2, 540], 0.5), () => 'text centered on its cell ' + JSON.stringify(r2([cx, cy])));
  });
  test('grid builder: focus camera, zoom, travel zoom, focus look and depth', () => {
    let k = rig('gridBuilder', { build: 'none', zoom: 100, focus: 2, travel: 0 });
    const z = Math.min(1920 / 360, 1080 / 220);
    check(near(xy(P(k.cards[1], 0)), [960, 540], 0.01) && near(S(k.cards[1], 0), [100 * z, 100 * z], 0.01), () => 'focus cell fills the frame ' + JSON.stringify(r2(S(k.cards[1], 0))));
    check(near(P(k.cards[0], 0)[0], 960 - 400 * z, 0.01), 'neighbours zoom with it');
    // part way zoomed in, the focus cell is already in the middle (self check 10: at 80% it sat well off it)
    k = rig('gridBuilder', { build: 'none', zoom: 80, focus: 3, travel: 0 });
    const f80 = xy(P(k.cards[2], 0));
    check(Math.hypot(f80[0] - 960, f80[1] - 540) < 12 && S(k.cards[2], 0)[0] > 200, () => 'zoom 80: the focus cell in the middle ' + JSON.stringify(r2([f80, S(k.cards[2], 0)])));
    k = rig('gridBuilder', { build: 'none', zoom: 0, focus: 3, focusScale: 120, dim: 30, blur: 12 });
    check(near(xy(P(k.cards[2], 0)), [1360, 540], 0.01), 'zoom 0: the grid stays put');
    check(near(S(k.cards[2], 0), [120, 120], 0.01) && near(O(k.cards[2], 0), 100) && near(O(k.cards[0], 0), 30), () => 'focus scale and dim ' + O(k.cards[0], 0));
    const bl = (L) => fxOf(L, 'Grid - Blur FX').property(1)._post(0);
    check(near(bl(k.cards[2]), 0) && near(bl(k.cards[0]), 12), 'others blur');
    // fit to frame: a small grid grows to 90% of the frame
    k = rig('gridBuilder', { build: 'none', fitFrame: true });
    const fz = Math.min(1920 * 0.9 / 1160, 1080 * 0.9 / 220);
    check(near(S(k.cards[0], 0), [100 * fz, 100 * fz], 0.01) && near(P(k.cards[0], 0)[0], 960 - 400 * fz, 0.01), 'fit to frame');
    // travel zoom pulls back half way between two cells
    k = rig('gridBuilder', { build: 'none', zoom: 100, travel: 50 });
    fxOf(k.N, 'Grid - Focus Cell').property(1).setValueAtTime(0, 1);
    fxOf(k.N, 'Grid - Focus Cell').property(1).setValueAtTime(1, 2);
    check(S(k.cards[0], 0.5)[0] < S(k.cards[0], 0)[0] * 0.75, () => 'travel zoom ' + S(k.cards[0], 0.5)[0]);
    check(near(xy(P(k.cards[1], 1)), [960, 540], 0.01), 'keyframed focus arrives');
    // 3D: focus depth pulls the focus cell toward the camera
    k = rig('gridBuilder', { build: 'none', threeD: true, focus: 1, depth: 300 });
    check(k.cards.every((L) => L.threeDLayer) && k.N.threeDLayer, '3D Layers turns the members 3D');
    check(near(P(k.cards[0], 0)[2], -300, 0.01) && near(P(k.cards[1], 0)[2], 0, 0.01), () => 'focus depth ' + JSON.stringify(r2(P(k.cards[0], 0))));
    k.c.select([k.N]);
    check(k.call('remove', 'gridBuilder').ok && k.cards.every((L) => !L.threeDLayer) && k.cards.every((L) => !/sfGrid2D/.test(L.comment)), 'remove turns them 2D again');
  });
  test('grid builder: step through and loop, tilt and curve in 3D, builds', () => {
    let k = rig('gridBuilder', { build: 'none', zoom: 100, travel: 0, motion: 'step', hold: 1.2, move: 0.8 });
    check(near(xy(P(k.cards[0], 1)), [960, 540], 0.01) && near(xy(P(k.cards[1], 2.5)), [960, 540], 0.01) && near(xy(P(k.cards[2], 4.5)), [960, 540], 0.01), 'steps cell by cell');
    check(near(xy(P(k.cards[2], 9.5)), [960, 540], 0.01), 'step stops on the last cell');
    k = rig('gridBuilder', { build: 'none', zoom: 100, travel: 0, motion: 'loop', hold: 1.2, move: 0.8 });
    check(near(xy(P(k.cards[0], 6.5)), [960, 540], 0.01), () => 'loop comes back to the first cell ' + JSON.stringify(r2(P(k.cards[0], 6.5))));
    k = rig('gridBuilder', { build: 'none', threeD: true, tiltY: 30 });
    const p0 = P(k.cards[0], 0), ry = prop(k.cards[0], 'ADBE Rotate Y')._post(0);
    check(near(p0, [960 - 400 * Math.cos(Math.PI / 6), 540, 400 * Math.sin(Math.PI / 6)], 0.01) && near(ry, 30), () => 'tilt Y turns the plane ' + JSON.stringify(r2(p0)));
    k = rig('gridBuilder', { build: 'none', threeD: true, curve: 90 });
    const R = 1160 / (Math.PI / 2), ph = -400 / R;
    const pc = P(k.cards[0], 0), rc = prop(k.cards[0], 'ADBE Rotate Y')._post(0);
    check(near(pc, [960 + R * Math.sin(ph), 540, -R * (1 - Math.cos(ph))], 0.01) && near(rc, ph * 180 / Math.PI, 0.01), () => 'curved wall ' + JSON.stringify(r2(pc)) + ' ' + rc);
    k = rig('gridBuilder', { build: 'rise', buildDist: 100, stagger: 0.1, buildDur: 0.5, buildEase: 'linear', buildOut: true });
    check(near(P(k.cards[0], 0)[1], 640, 0.01) && near(O(k.cards[0], 0), 0) && near(P(k.cards[0], 0.25)[1], 590, 0.01), 'rise builds up');
    check(near(O(k.cards[2], 0.1), 0) && O(k.cards[2], 0.4) > 0, 'stagger');
    check(near(O(k.cards[0], 9.85), 0, 0.01) && O(k.cards[2], 9.85) > 0 && O(k.cards[0], 9.25) > 99, () => 'build out at the end, in the same order ' + O(k.cards[0], 9.85));
    k = rig('gridBuilder', { build: 'flip', buildEase: 'linear', buildDur: 1, stagger: 0 });
    check(near(S(k.cards[0], 0.5), [100, 50], 0.01), () => '2D flip folds ' + JSON.stringify(S(k.cards[0], 0.5)));
    k = rig('gridBuilder', { build: 'flip', buildEase: 'linear', buildDur: 1, stagger: 0, threeD: true });
    check(near(prop(k.cards[0], 'ADBE Rotate X')._post(0.5), -45, 0.01), '3D flip turns');
  });

  // ---------------------------------------------------------------- manual focus keys
  test('grid focus keys: go to the selected cell, next and previous, hold and clear', () => {
    const k = rig('gridBuilder', { build: 'none', zoom: 100, travel: 0, motion: 'step' });
    const F = fxOf(k.N, 'Grid - Focus Cell').property(1);
    k.c.time = 0;
    k.c.select([k.cards[2]]);
    let r = k.call('apply', 'gridKey', asciiJSON({ op: 'go', move: 0.8, hold: 1, ease: 'linear' }));
    check(r.ok && r.value === 3 && F.numKeys === 2, () => 'two keys for the move ' + JSON.stringify(r));
    check(near(F._post(0), 1) && near(F._post(0.8), 3) && near(F._post(0.4), 2), 'linear move from cell 1 to 3');
    check(near(k.c.time, 1.8), () => 'playhead moved to the end of the hold ' + k.c.time);
    check(fxVal(k.N, 'Grid - Motion') === 1, 'motion switched to manual');
    evalAll(k.c, 'keys');
    check(near(xy(P(k.cards[2], 1)), [960, 540], 0.01), 'the camera follows the keys');
    r = k.call('apply', 'gridKey', asciiJSON({ op: 'prev', move: 0.5, ease: 'smooth' }));
    check(r.ok && r.value === 2 && near(F._post(2.3), 2) && F.numKeys === 4, () => 'previous: back to cell 2 ' + JSON.stringify(r));
    k.c.select([k.N]);
    r = k.call('apply', 'gridKey', asciiJSON({ op: 'next', move: 0, ease: 'hold', advance: false }));
    check(r.ok && r.value === 3 && F.numKeys === 5 && near(k.c.time, 2.8 + 0), () => 'next with no move: one hold key ' + JSON.stringify(r) + ' ' + k.c.time);
    r = k.call('apply', 'gridKey', asciiJSON({ op: 'clear' }));
    check(r.ok && F.numKeys === 0, 'clear');
    // a layer outside the grid (or the null not picked up): the comp's grid
    k.c.select([k.s.en]);
    r = k.call('apply', 'gridKey', asciiJSON({ op: 'next', move: 0, advance: false }));
    check(r.ok && F.numKeys === 1, () => 'the comp\'s grid when the selection is not part of it ' + JSON.stringify(r));
    const z = boot(), zs = scene(z.ae);
    zs.c.select([zs.en]);
    check(z.call('apply', 'gridKey', '{}').code === 'needGrid', 'needs a grid');
  });
  test('carousel keys: manual keyframes for the active item', () => {
    const k = rig('carousel', { motion: 'step', style: 'coverflow' }, 5);
    const A = fxOf(k.N, 'Carousel - Active Item').property(1);
    k.c.time = 1;
    k.c.select([k.cards[3]]);
    const r = k.call('apply', 'carouselKey', asciiJSON({ op: 'go', move: 1, ease: 'linear' }));
    check(r.ok && r.value === 4 && near(A._post(1), 1) && near(A._post(2), 4), () => 'keys from item 1 to 4 ' + JSON.stringify(r));
    check(fxVal(k.N, 'Carousel - Motion') === 3, 'carousel switched to static, the keys drive it');
    evalAll(k.c, 'carousel keys');
    check(near(xy(P(k.cards[3], 2.5)), [960, 540], 0.5), () => 'item 4 in front ' + JSON.stringify(r2(P(k.cards[3], 2.5))));
    const z = boot(), zs = scene(z.ae);
    zs.c.select([zs.en]);
    check(z.call('apply', 'carouselKey', '{}').code === 'needCarousel', 'needs a carousel');
  });

  // ---------------------------------------------------------------- layouts
  toolTest('radialLayout', {
    sel: (s) => s.cards, created: 1, params: { order: 'selection', radius: 300 }, update: { shape: 'arc', arc: 120 },
    after: ({ s }) => {
      check(near(xy(P(s.cards[0], 5)), [960, 240], 0.01), () => 'first item on top ' + JSON.stringify(r2(P(s.cards[0], 5))));
      const a = (-90 + 120) * Math.PI / 180;
      check(near(xy(P(s.cards[1], 5)), [960 + 300 * Math.cos(a), 540 + 300 * Math.sin(a)], 0.01), 'second a third of the way round');
      check(near(S(s.cards[0], 0), [0, 0], 0.01) || S(s.cards[0], 0)[0] < 5, 'burst out from nothing');
    },
    afterUpdate: ({ s }) => {
      const a = (-90 - 60) * Math.PI / 180;
      check(near(xy(P(s.cards[0], 5)), [960 + 300 * Math.cos(a), 540 + 300 * Math.sin(a)], 0.01), () => 'arc of 120 centered on the top ' + JSON.stringify(r2(P(s.cards[0], 5))));
    }
  });
  test('radial layout: spiral, sunflower, rotation, spin, tilt and depth, reveal', () => {
    let k = rig('radialLayout', { build: 'none', shape: 'spiral', radius: 100, growth: 50, arc: 360, startAngle: 0 });
    check(near(xy(P(k.cards[2], 0)), [960 + 200 * Math.cos(4 * Math.PI / 3), 540 + 200 * Math.sin(4 * Math.PI / 3)], 0.01), 'spiral grows');
    k = rig('radialLayout', { build: 'none', shape: 'sunflower', spacing: 60, startAngle: 0 });
    const a2 = 2 * 137.508 * Math.PI / 180;
    check(near(xy(P(k.cards[2], 0)), [960 + 60 * Math.sqrt(2.5) * Math.cos(a2), 540 + 60 * Math.sqrt(2.5) * Math.sin(a2)], 0.01), 'sunflower');
    k = rig('radialLayout', { build: 'none', align: 'out', spin: 90 });
    check(near(prop(k.cards[1], 'ADBE Rotate Z')._post(0), 120, 0.01) && near(prop(k.cards[0], 'ADBE Rotate Z')._post(1), 90, 0.01), 'face out and spin');
    k = rig('radialLayout', { build: 'none', tilt: 60, depthScale: 50, startAngle: 90 });
    const p0 = P(k.cards[0], 0);
    check(near(xy(p0), [960, 540 + 360 * 0.5], 0.01) && near(S(k.cards[0], 0), [50 + 50 * (1 - (Math.sin(Math.PI / 3) + 1) / 2), 50 + 50 * (1 - (Math.sin(Math.PI / 3) + 1) / 2)], 0.01), () => 'tilted ring, far items smaller ' + JSON.stringify(r2(S(k.cards[0], 0))));
    k = rig('radialLayout', { build: 'none', reveal: 50 });
    check(O(k.cards[0], 0) === 100 && near(O(k.cards[1], 0), 100) && near(O(k.cards[2], 0), 0), () => 'reveal 50%: one and a half items ' + [O(k.cards[0], 0), O(k.cards[1], 0), O(k.cards[2], 0)]);
  });
  toolTest('scatterLayout', {
    sel: (s) => s.cards, created: 1, params: { order: 'forward', duration: 1, stagger: 0 }, update: { motion: 'disperse' },
    after: ({ s }) => {
      check(!near(xy(P(s.cards[0], 0)), [480, 760], 5) && near(O(s.cards[0], 0), 0), 'scattered and hidden at the start');
      check(near(xy(P(s.cards[0], 1.5)), [480, 760], 0.01) && near(O(s.cards[0], 1.5), 100) && near(S(s.cards[0], 1.5), [100, 100], 0.01), 'assembled in place');
      const bl = fxOf(s.cards[0], 'Scatter - Blur FX').property(1);
      check(near(bl._post(0), 8) && near(bl._post(1.5), 0), 'blur while out');
    },
    afterUpdate: ({ s }) => {
      check(near(xy(P(s.cards[0], 0)), [480, 760], 0.01) && !near(xy(P(s.cards[0], 1.5)), [480, 760], 5), 'disperse: in place, then thrown out');
    }
  });
  test('scatter: manual amount, area, seed, separated dimensions', () => {
    let k = rig('scatterLayout', { motion: 'manual', amount: 100, width: 1000, height: 0, rotate: 0, scaleRange: 0, fade: 100, blur: 0 });
    const p = P(k.cards[0], 0);
    check(near(p[1], 540, 0.01) && Math.abs(p[0] - 960) <= 500, () => 'inside the area ' + JSON.stringify(r2(p)));
    const p1 = P(k.cards[1], 0);
    check(!near(p[0], p1[0], 1), 'each card its own spot');
    k.c.select([k.N]);
    k.call('update', 'scatterLayout', asciiJSON({ amount: 50 }));
    check(near(P(k.cards[0], 0)[1], (760 + 540) / 2, 0.01), 'half way back');
    const x0 = P(k.cards[0], 0)[0];
    k.call('update', 'scatterLayout', asciiJSON({ seed: 7 }));
    check(!near(P(k.cards[0], 0)[0], x0, 1), 'seed moves them');
    // separated dimensions
    const { ae, call } = boot();
    const s = scene(ae);
    for (const L of s.cards) { prop(L, 'ADBE Position').dimensionsSeparated = true; }
    s.c.select(s.cards);
    check(call('apply', 'scatterLayout', asciiJSON({ motion: 'manual', amount: 0 })).ok, 'apply');
    syntaxAll(s.c, 'scatter separated');
    evalAll(s.c, 'scatter separated');
    check(near(prop(s.cards[0], 'ADBE Position_0')._post(0), 480, 0.01) && near(prop(s.cards[0], 'ADBE Position_1')._post(0), 760, 0.01), 'separated: in place');
  });
  toolTest('deckLayout', {
    sel: (s) => s.cards, created: 1, params: { order: 'selection', style: 'cascade', offsetX: 60, offsetY: 40, messy: 0, duration: 1, stagger: 0, easing: 'linear' },
    update: { style: 'row', spacing: 400 },
    after: ({ s }) => {
      check(near(xy(P(s.cards[0], 0)), [960, 540], 0.01) && near(xy(P(s.cards[2], 0)), [960, 537], 0.01), 'stacked at the start');
      check(near(xy(P(s.cards[0], 2)), [900, 500], 0.01) && near(xy(P(s.cards[2], 2)), [1020, 580], 0.01), 'cascade after the spread');
    },
    afterUpdate: ({ s }) => {
      check(near(xy(P(s.cards[0], 2)), [560, 540], 0.01) && near(xy(P(s.cards[2], 2)), [1360, 540], 0.01), 'row');
    }
  });
  test('deck: fan, pile, lift a card, gather in, 3D depth', () => {
    let k = rig('deckLayout', { style: 'fan', motion: 'manual', angle: 10, radius: 900, messy: 0 });
    const ph = -10 * Math.PI / 180;
    check(near(xy(P(k.cards[0], 0)), [960 + 900 * Math.sin(ph), 540 + 900 * (1 - Math.cos(ph))], 0.01) && near(prop(k.cards[0], 'ADBE Rotate Z')._post(0), -10, 0.01), 'fan');
    k.c.select([k.N]);
    k.call('update', 'deckLayout', asciiJSON({ lift: 2, liftAmount: 100 }));
    check(near(xy(P(k.cards[1], 0)), [960, 440], 0.01) && near(S(k.cards[1], 0), [106, 106], 0.01), 'lift the second card');
    k = rig('deckLayout', { style: 'pile', motion: 'in', duration: 1, stagger: 0, messy: 20 });
    check(Math.abs(prop(k.cards[0], 'ADBE Rotate Z')._post(0)) > 0.01 && near(prop(k.cards[0], 'ADBE Rotate Z')._post(2), 0, 0.01), 'gather in: a pile, then a neat stack');
    const { ae, call } = boot();
    const s = scene(ae);
    for (const L of s.cards) { L.threeDLayer = true; }
    s.c.select(s.cards);
    call('apply', 'deckLayout', asciiJSON({ order: 'selection', depthStep: 10 }));
    evalAll(s.c, 'deck 3D');
    check(near(P(s.cards[2], 0)[2], 20, 0.01), '3D cards step back in depth');
  });
}
