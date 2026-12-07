// SaaSFlow 2.0 text tools: Text Animator Pro, Text Wave, Cinematic Title, Mask Slide and Soft Wipe reveals,
// Scramble Text, Word Rotator, Kashida, Harakat, Arabic Digits, Timer, Text Highlight / Underline / Box and
// Word Emphasis. The scene's texts: 'Title EN' (left justified) and 'Title AR' (right justified), 80 px.

export function registerText2(h) {
  const { test, check, toolTest, boot, scene, prop, near, r2, asciiJSON, evalAll, evalLeaf, syntaxAll, statics, cleanCheck,
    selectorAmounts, animatorOf, textOfLayer, EN_TEXT, AR_TEXT, TXT_IGNORE } = h;
  const amounts = (L, anim, t) => selectorAmounts(L, anim, t);
  const aprop = (L, anim, mn) => animatorOf(L, anim).property('ADBE Text Animator Properties').property(mn);
  const setText = (L, s) => { const sp = L.property('ADBE Text Properties').property('ADBE Text Document'); const td = sp.value; td.text = s; sp.setValue(td); };
  const helperOf = (c, tag) => c._layers.find((L) => L.comment === 'saasflow:' + tag);
  const count = (s, ch) => s.split(ch).length - 1;
  const IGN = TXT_IGNORE;

  // ---------------------------------------------------------------- Text Animator Pro
  toolTest('textPro', {
    sel: (s) => [s.en], params: { offsetY: 80, rotation: 30, opacity: 0, blur: 6, colorMode: 'flash', order: 'forward' },
    update: { split: 'words', threeD: true, rotateY: 90 }, ignore: IGN,
    after: ({ s }) => {
      const a0 = amounts(s.en, 'SaaSFlow textPro Main', 0), a5 = amounts(s.en, 'SaaSFlow textPro Main', 5);
      check(a0.every((v) => near(v, 100)) && a5.every((v) => near(v, 0)), () => 'away at 0 s, home at 5 s ' + r2([a0[0], a5[0]]));
      const mid = amounts(s.en, 'SaaSFlow textPro Main', 0.3);
      check(mid[0] < mid[mid.length - 1], 'the first letter leads');
      check(near(aprop(s.en, 'SaaSFlow textPro Main', 'ADBE Text Position 3D')._post(0), [0, 80, 0]), 'offset');
      check(near(aprop(s.en, 'SaaSFlow textPro Main', 'ADBE Text Rotation')._post(0), 30), 'rotation');
      const fl = amounts(s.en, 'SaaSFlow textPro Color', 0.3);
      check(fl.some((v) => v > 20) && amounts(s.en, 'SaaSFlow textPro Color', 0).every((v) => near(v, 0)), () => 'flash peaks mid-move ' + r2(fl));
      check(s.en.threeDPerChar === false, '2D by default');
    },
    afterUpdate: ({ s }) => {
      check(s.en.threeDPerChar === true, 'per-character 3D switched on');
      check(near(aprop(s.en, 'SaaSFlow textPro Main', 'ADBE Text Rotation Y')._post(0), 90), 'Y rotation per letter');
      check(amounts(s.en, 'SaaSFlow textPro Main', 0).length === 4, 'animates words');
    }
  });
  test('text animator pro: removing turns per-character 3D back off; to-color mode', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    c.select([s.en]);
    check(call('apply', 'textPro', asciiJSON({ threeD: true, colorMode: 'to' })).ok, 'apply');
    check(s.en.threeDPerChar === true, '3D on');
    check(amounts(s.en, 'SaaSFlow textPro Color', 5).every((v) => near(v, 100)), 'to color: tinted at rest');
    call('update', 'textPro', '{"enabled": false}');
    check(amounts(s.en, 'SaaSFlow textPro Color', 5).every((v) => near(v, 0)), 'off: no tint');
    check(call('remove', 'textPro').ok && s.en.threeDPerChar === false && s.en.comment === '', 'removed: 3D off, no meta left');
    // a layer that was already per-character 3D keeps it
    s.ar.threeDPerChar = true;
    c.select([s.ar]);
    call('apply', 'textPro', asciiJSON({ threeD: true }));
    call('remove', 'textPro');
    check(s.ar.threeDPerChar === true, 'pre-existing 3D kept');
  });

  // ---------------------------------------------------------------- Text Wave
  toolTest('textWave', {
    sel: (s) => [s.en], params: { waveY: 24, rotation: 10, scale: 20, fade: 30, ramp: 0.5 }, update: { frequency: 2, direction: 'backward', shape: 'bounce' }, ignore: IGN,
    t1: 0.6, t2: 1.1,
    after: ({ s }) => {
      check(amounts(s.en, 'SaaSFlow textWave Y', 0).every((v) => near(v, 0)), 'ramp: still at 0 s');
      const y = amounts(s.en, 'SaaSFlow textWave Y', 1.3);
      check(y.some((v) => v > 10) && y.some((v) => v < -10), () => 'wave goes both ways ' + r2(y));
      const sc = amounts(s.en, 'SaaSFlow textWave Scale', 1.3);
      check(sc.every((v) => v >= -0.01 && v <= 100.01), 'scale and fade stay positive');
      check(near(aprop(s.en, 'SaaSFlow textWave Y', 'ADBE Text Position 3D')._post(0), [0, -24, 0]), 'rise up');
      check(near(aprop(s.en, 'SaaSFlow textWave Scale', 'ADBE Text Scale 3D')._post(0), [120, 120, 100]), 'scale');
    },
    afterUpdate: ({ s }) => {
      const y = amounts(s.en, 'SaaSFlow textWave Y', 1.3);
      check(y.every((v) => v >= -0.01), () => 'bounce only goes up ' + r2(y));
    }
  });

  // ---------------------------------------------------------------- Cinematic Title
  toolTest('cinematicTitle', {
    sel: (s) => [s.en], params: { trackFrom: 0, trackTo: 50, zoomFrom: 100, zoomTo: 110 }, ignore: IGN,
    after: ({ s }) => {
      const tk = aprop(s.en, 'SaaSFlow cinematicTitle Track', 'ADBE Text Tracking Amount');
      check(near(tk._post(0), 0) && near(tk._post(5), 25, 0.2), () => 'tracking drifts ' + r2([tk._post(0), tk._post(5)]));
      const sc = prop(s.en, 'ADBE Scale');
      check(near(sc._post(0), [100, 100]) && near(sc._post(5), [105, 105], 0.1), () => 'slow push ' + r2(sc._post(5)));
      check(amounts(s.en, 'SaaSFlow cinematicTitle Fade', 0).every((v) => near(v, 100)) && amounts(s.en, 'SaaSFlow cinematicTitle Fade', 5).every((v) => near(v, 0)), 'fades in');
      check(amounts(s.en, 'SaaSFlow cinematicTitle Fade', 9.99).every((v) => v > 90), 'and out');
      const mid = amounts(s.en, 'SaaSFlow cinematicTitle Fade', 0.6);
      check(mid[12] < mid[0], 'from the center');
    }
  });

  // ---------------------------------------------------------------- Mask Slide Reveal
  toolTest('textMaskSlide', {
    sel: (s) => [s.en], params: { direction: 'up', padding: 10, distance: 100 }, update: { direction: 'left', split: 'words' }, ignore: IGN,
    after: ({ s, c }) => {
      const m = s.en.property('ADBE Mask Parade').property('SaaSFlow Mask Slide');
      check(!!m, 'mask added');
      const pts = m.property('ADBE Mask Shape')._post(2).vertices, ys = pts.map((p) => p[1]);
      const R = s.en.sourceRectAtTime(5);
      check(near(Math.min(...ys), R.top - 10) && near(Math.max(...ys), R.top + R.height + 10), () => 'mask hugs the text vertically ' + r2(ys));
      check(near(aprop(s.en, 'SaaSFlow textMaskSlide Move', 'ADBE Text Position 3D')._post(0), [0, 130, 0]), 'enters from below (font size fallback 100)');
      check(amounts(s.en, 'SaaSFlow textMaskSlide Move', 0).every((v) => near(v, 100)) && amounts(s.en, 'SaaSFlow textMaskSlide Move', 5).every((v) => near(v, 0)), 'slides in');
      evalAll(c, 'mask');
    },
    afterUpdate: ({ s }) => {
      const xs = s.en.property('ADBE Mask Parade').property('SaaSFlow Mask Slide').property('ADBE Mask Shape')._post(2).vertices.map((p) => p[0]);
      const R = s.en.sourceRectAtTime(5);
      check(near(Math.min(...xs), R.left - 10) && near(Math.max(...xs), R.left + R.width + 10), 'left: the mask clips the sides');
      check(near(aprop(s.en, 'SaaSFlow textMaskSlide Move', 'ADBE Text Position 3D')._post(0), [260, 0, 0]), 'enters from the right');
    }
  });
  test('mask slide: out mode leaves on the other side; off removes the clip', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    c.select([s.en]);
    check(call('apply', 'textMaskSlide', asciiJSON({ mode: 'out' })).ok, 'apply');
    const end = amounts(s.en, 'SaaSFlow textMaskSlide Move', 9.99);
    check(end.every((v) => v <= -85), () => 'leaves upward ' + r2(end));
    check(amounts(s.en, 'SaaSFlow textMaskSlide Fade', 9.99).every((v) => v >= 85), 'fade/blur amount stays positive');
    call('update', 'textMaskSlide', '{"enabled": false}');
    const v = s.en.property('ADBE Mask Parade').property('SaaSFlow Mask Slide').property('ADBE Mask Shape')._post(1).vertices;
    check(v[0][0] <= -99999, 'off: the mask covers everything');
    check(call('remove', 'textMaskSlide').ok && !s.en.property('ADBE Mask Parade').property('SaaSFlow Mask Slide'), 'mask removed');
  });

  // ---------------------------------------------------------------- Soft Wipe Reveal
  toolTest('textSoftWipe', {
    sel: (s) => [s.ar], params: { feather: 5, edgeGlow: true, duration: 1.5 }, update: { order: 'backward', mode: 'inout' }, ignore: IGN,
    after: ({ s }) => {
      check(amounts(s.ar, 'SaaSFlow textSoftWipe Main', 0.35 - 0.36).every((v) => near(v, 100)), 'hidden at the start');
      check(amounts(s.ar, 'SaaSFlow textSoftWipe Main', 5).every((v) => near(v, 0)), 'shown at the end');
      const mid = amounts(s.ar, 'SaaSFlow textSoftWipe Main', 0.75);
      check(mid[0] < mid[mid.length - 1] && mid.some((v) => v > 1 && v < 99), () => 'a soft front sweeps ' + r2(mid));
      const ed = amounts(s.ar, 'SaaSFlow textSoftWipe Edge', 0.75);
      check(ed.some((v) => v > 30), 'edge color at the front');
    },
    afterUpdate: ({ s }) => {
      const mid = amounts(s.ar, 'SaaSFlow textSoftWipe Main', 0.75);
      check(mid[0] > mid[mid.length - 1], 'backward');
      check(amounts(s.ar, 'SaaSFlow textSoftWipe Main', 9.99).every((v) => v > 99), 'wipes out');
    }
  });

  // ---------------------------------------------------------------- Scramble Text
  toolTest('scrambleText', {
    sel: (s) => [s.en, s.ar], params: { duration: 1.5, window: 0.4, charset: 'auto' }, update: { style: 'wave', charset: 'binary' },
    after: ({ s }) => {
      const t0 = textOfLayer(s.en, 0), t5 = textOfLayer(s.en, 5);
      check(t0.length === EN_TEXT.length && t0 !== EN_TEXT, () => 'scrambled at 0 s: ' + JSON.stringify(t0));
      check(t0.split('').every((ch, i) => (EN_TEXT[i] === ' ') === (ch === ' ')), 'spaces kept');
      check(t5 === EN_TEXT, 'decoded at 5 s');
      const a0 = textOfLayer(s.ar, 0);
      check(/^[؀-ۿ ]+$/.test(a0) && a0 !== AR_TEXT, () => 'Arabic text scrambles with Arabic letters: ' + a0);
      check(textOfLayer(s.ar, 5) === AR_TEXT, 'Arabic decoded');
      const m = textOfLayer(s.en, 0.9);
      check(m.startsWith('Ship') && m !== EN_TEXT, () => 'forward: the start resolves first ' + JSON.stringify(m));
      check(textOfLayer(s.en, 0) !== textOfLayer(s.en, 0.1), 'characters change over time');
    },
    afterUpdate: ({ s }) => {
      const t0 = textOfLayer(s.en, 0);
      check(t0.replace(/ /g, '').length <= 1, () => 'wave: nothing before its window ' + JSON.stringify(t0));
      const m = textOfLayer(s.en, 0.8).replace(/ /g, '');
      check(/[01]/.test(m), () => 'binary characters in the window ' + JSON.stringify(m));
    }
  });
  test('scramble text: encode out, stacks with another source-text tool', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    c.select([s.en]);
    check(call('apply', 'scrambleText', asciiJSON({ mode: 'out', charset: 'symbols' })).ok, 'apply');
    check(textOfLayer(s.en, 5) === EN_TEXT && textOfLayer(s.en, 9.99) !== EN_TEXT, 'encodes at the end');
    check(call('apply', 'arabicDigits', asciiJSON({})).ok, 'second tool on the same text');
    const ex = s.en.property('ADBE Text Properties').property('ADBE Text Document').expression;
    check(ex.indexOf('<sf:scrambleText') >= 0 && ex.indexOf('<sf:arabicDigits') >= 0, 'both blocks live in one expression');
    check(call('remove', 'scrambleText').ok && textOfLayer(s.en, 9.99) === EN_TEXT, 'scramble removed, digits block stays');
    call('remove', 'arabicDigits');
    check(!s.en.property('ADBE Text Properties').property('ADBE Text Document').expression, 'clean');
  });

  // ---------------------------------------------------------------- Word Rotator
  toolTest('wordRotator', {
    sel: (s) => [s.en], params: { words: 'Design|Motion|Story', prefix: 'We ', suffix: '.', hold: 1.2, transition: 0.6, distance: 100 },
    update: { words: 'Apps|Sites|Games|Brands', style: 'type' }, ignore: IGN,
    after: ({ s }) => {
      check(textOfLayer(s.en, 0) === 'We Design.', () => 'first word ' + JSON.stringify(textOfLayer(s.en, 0)));
      check(textOfLayer(s.en, 2.0) === 'We Motion.', () => 'second word ' + JSON.stringify(textOfLayer(s.en, 2.0)));
      check(textOfLayer(s.en, 3.8) === 'We Story.', 'third word');
      check(textOfLayer(s.en, 5.6) === 'We Design.', 'loops');
      const mv = amounts(s.en, 'SaaSFlow wordRotator Move', 1.35);
      check(mv.slice(0, 3).every((v) => near(v, 0)) && mv[3] > 5, () => 'only the word moves ' + r2(mv));
      const arr = amounts(s.en, 'SaaSFlow wordRotator Move', 1.55);
      check(arr[3] < -1, () => 'the new word arrives from below ' + r2(arr));
      check(amounts(s.en, 'SaaSFlow wordRotator Fade', 1.55)[3] > 1 && textOfLayer(s.en, 1.55) === 'We Motion.', 'and fades in');
    },
    afterUpdate: ({ s }) => {
      check(textOfLayer(s.en, 0).indexOf('We Apps') === 0, () => 'new words ' + textOfLayer(s.en, 0));
      const mid = textOfLayer(s.en, 1.35);
      check(mid.length < 'We Apps|.'.length && mid.indexOf('We ') === 0, () => 'type: deleting ' + JSON.stringify(mid));
    }
  });
  test('word rotator: needs words, starts from nothing, scramble and cut styles', () => {
    let { ae, call } = boot();
    let s = scene(ae), c = s.c;
    c.select([s.en]);
    check(call('apply', 'wordRotator', asciiJSON({ words: '' })).code === 'needWords', 'one word only: asks for words');
    setText(s.en, 'Fast|Clean|Free');
    check(call('apply', 'wordRotator', asciiJSON({ words: '', style: 'cut' })).ok, 'words from the layer text');
    check(textOfLayer(s.en, 0) === 'Fast' && textOfLayer(s.en, 1.55) === 'Clean', () => 'cut ' + textOfLayer(s.en, 1.55));
    check(call('apply', 'wordRotator', asciiJSON({ words: '', style: 'scramble' })).ok, 're-apply keeps the words');
    const sc = textOfLayer(s.en, 1.5);
    check(sc !== 'Fast' && sc !== 'Clean' && sc.length >= 4, () => 'scramble between words ' + sc);
    ({ ae, call } = boot());
    s = scene(ae); c = s.c;
    c.select([]);
    const n0 = c.numLayers, r = call('apply', 'wordRotator', asciiJSON({ words: 'تصميم|حركة' }));
    check(r.ok && c.numLayers === n0 + 1 && r.created === 'SaaSFlow Words', () => 'new text layer ' + JSON.stringify(r));
    check(textOfLayer(c.layer('SaaSFlow Words'), 0) === 'تصميم', 'Arabic words');
    syntaxAll(c, 'rotator'); evalAll(c, 'rotator');
  });

  // ---------------------------------------------------------------- Kashida
  toolTest('kashida', {
    sel: (s) => [s.ar], params: { amount: 4, placement: 'best', motion: 'grow', duration: 1.2 }, update: { placement: 'all' },
    after: ({ s }) => {
      check(textOfLayer(s.ar, 0) === AR_TEXT, 'no stretch at the start');
      const t5 = textOfLayer(s.ar, 5);
      check(count(t5, 'ـ') === 16, () => 'one joint per word, 4 each: ' + count(t5, 'ـ'));
      check(t5.replace(/ـ/g, '') === AR_TEXT, 'only tatweel added');
      check(t5.indexOf('بــــد') >= 0, 'ابـــــدأ: after the beh');
      const mid = count(textOfLayer(s.ar, 0.6), 'ـ');
      check(mid > 0 && mid < 16, 'grows over time');
    },
    afterUpdate: ({ s }) => { check(count(textOfLayer(s.ar, 5), 'ـ') === 36, () => 'every joint: ' + count(textOfLayer(s.ar, 5), 'ـ')); }
  });
  test('kashida: lam-alef and non-joining letters are skipped, breathe loops, Latin untouched', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    setText(s.ar, 'سلام ود');
    c.select([s.ar, s.en]);
    check(call('apply', 'kashida', asciiJSON({ amount: 2, placement: 'all', motion: 'static' })).ok, 'apply');
    check(textOfLayer(s.ar, 1) === 'ســلام ود', () => 'only seen-lam: ' + JSON.stringify(textOfLayer(s.ar, 1)));
    check(textOfLayer(s.en, 1) === EN_TEXT, 'Latin text unchanged');
    call('update', 'kashida', asciiJSON({ motion: 'breathe', duration: 2 }));
    check(count(textOfLayer(s.ar, 0), 'ـ') === 0 && count(textOfLayer(s.ar, 1), 'ـ') === 2, 'breathes');
  });

  // ---------------------------------------------------------------- Harakat
  const VOWELED = 'مَرْحَبًا بِكُمْ';
  const BARE = VOWELED.replace(/[ً-ٟ]/g, '');
  toolTest('harakat', {
    setup: (s) => setText(s.ar, VOWELED), sel: (s) => [s.ar], params: { duration: 1.5, easing: 'linear' }, update: { style: 'hide' },
    after: ({ s }) => {
      check(textOfLayer(s.ar, 0) === BARE, () => 'bare letters first ' + JSON.stringify(textOfLayer(s.ar, 0)));
      check(textOfLayer(s.ar, 5) === VOWELED, 'all marks at the end');
      const m = textOfLayer(s.ar, 0.75);
      check(m.length > BARE.length && m.length < VOWELED.length && m.indexOf('مَ') === 0, () => 'reading order ' + JSON.stringify(m));
    },
    afterUpdate: ({ s }) => { check(textOfLayer(s.ar, 5) === BARE, 'hide all'); }
  });

  // ---------------------------------------------------------------- Arabic Digits
  toolTest('arabicDigits', {
    setup: (s) => setText(s.en, 'Price 1,250.50 USD? 20% off, now'), sel: (s) => [s.en], params: { digits: 'arabic' }, update: { digits: 'eastern', punctuation: false },
    animated: false,
    after: ({ s }) => {
      const t = textOfLayer(s.en, 1);
      check(t === 'Price ١٬٢٥٠٫٥٠ USD؟ ٢٠٪ off، now', () => 'arabic: ' + JSON.stringify(t));
    },
    afterUpdate: ({ s }) => {
      check(textOfLayer(s.en, 1) === 'Price ۱,۲۵۰.۵۰ USD? ۲۰% off, now', () => 'eastern, no punctuation: ' + JSON.stringify(textOfLayer(s.en, 1)));
    }
  });
  test('arabic digits: back to Western', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    setText(s.ar, '١٢٫٥٪ ؟');
    c.select([s.ar]);
    call('apply', 'arabicDigits', asciiJSON({ digits: 'western' }));
    check(textOfLayer(s.ar, 1) === '12.5% ?', () => JSON.stringify(textOfLayer(s.ar, 1)));
  });

  // ---------------------------------------------------------------- Timer
  toolTest('timer', {
    sel: (s) => [s.en], params: { from: 60, to: 0 }, update: { format: 'labels', digits: 'arabic' },
    after: ({ s }) => {
      check(textOfLayer(s.en, 0) === '01:00' && textOfLayer(s.en, 0.5) === '01:00' && textOfLayer(s.en, 5) === '00:55', () => 'countdown ' + [textOfLayer(s.en, 0.5), textOfLayer(s.en, 5)]);
    },
    afterUpdate: ({ s }) => { check(textOfLayer(s.en, 5) === '٠٠د ٥٥ث', () => 'labels ' + JSON.stringify(textOfLayer(s.en, 5))); }
  });
  test('timer: new layer, count up with centiseconds, clock 12-hour, hours format', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    c.select([]);
    const r = call('apply', 'timer', asciiJSON({ from: 0, to: 600, format: 'mmsscc', start: 0 }));
    const T = c.layer('SaaSFlow Timer');
    check(r.ok && T, 'timer layer created');
    check(textOfLayer(T, 0) === '00:00.00' && textOfLayer(T, 2.5) === '00:02.50', () => 'count up ' + textOfLayer(T, 2.5));
    c.select([T]);
    call('update', 'timer', asciiJSON({ mode: 'clock', hour: 13, minute: 5, hour12: true, format: 'auto' }));
    check(textOfLayer(T, 0) === '01:05:00 PM', () => 'clock ' + textOfLayer(T, 0));
    call('update', 'timer', asciiJSON({ mode: 'timer', from: 7200, to: 0, format: 'hhmmss', speed: 10 }));
    check(textOfLayer(T, 1) === '01:59:50', () => 'hours, 10x ' + textOfLayer(T, 1));
    call('update', 'timer', asciiJSON({ from: 5, to: 0, speed: 1, format: 'ss' }));
    check(textOfLayer(T, 9) === '0', 'stops at the end value');
    syntaxAll(c, 'timer'); evalAll(c, 'timer');
  });

  // ---------------------------------------------------------------- Text Highlight
  const rectOf = (S, grp, t) => {
    const g = S.property('ADBE Root Vectors Group').property(grp).property('ADBE Vectors Group');
    const rc = g.property(1);
    return { size: rc.property('ADBE Vector Rect Size')._post(t), pos: rc.property('ADBE Vector Rect Position')._post(t) };
  };
  toolTest('textHighlight', {
    sel: (s) => [s.en], created: 1, params: { padX: 10, padY: 4, height: 100, duration: 0.6 }, update: { blend: 'multiply', height: 50 },
    readSel: (s) => [s.en], removeSel: (s) => [s.en],
    after: ({ s, c }) => {
      const S = helperOf(c, 'textHighlight'), R = s.en.sourceRectAtTime(1);
      check(S && S.parent === s.en && c._layers.indexOf(S) > c._layers.indexOf(s.en), 'marker under the text, parented');
      const a = rectOf(S, 'Marker', 0), b = rectOf(S, 'Marker', 5);
      check(near(a.size[0], 0) && near(b.size, [R.width + 20, R.height + 8]), () => 'draws on ' + r2([a.size, b.size]));
      const m = rectOf(S, 'Marker', 0.3);
      check(near(m.pos[0] - m.size[0] / 2, R.left - 10, 0.01), () => 'left to right for English ' + r2(m));
    },
    afterUpdate: ({ s, c }) => {
      const S = helperOf(c, 'textHighlight'), R = s.en.sourceRectAtTime(1), b = rectOf(S, 'Marker', 5);
      check(S.blendingMode === 5215, 'multiply');
      check(near(b.size[1], (R.height + 8) / 2) && b.pos[1] > R.top + R.height / 2, () => 'half-height marker sits low ' + r2(b));
    }
  });
  test('text highlight: Arabic draws right to left', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    c.select([s.ar]);
    check(call('apply', 'textHighlight', asciiJSON({ padX: 0 })).ok, 'apply');
    const S = helperOf(c, 'textHighlight'), R = s.ar.sourceRectAtTime(1), m = rectOf(S, 'Marker', 0.3);
    check(near(m.pos[0] + m.size[0] / 2, R.left + R.width, 0.01), () => 'anchored on the right ' + r2(m));
  });

  // ---------------------------------------------------------------- Text Underline
  const trimOf = (S, grp, t) => {
    const tm = S.property('ADBE Root Vectors Group').property(grp).property('ADBE Vectors Group').property('Trim');
    return [tm.property('ADBE Vector Trim Start')._post(t), tm.property('ADBE Vector Trim End')._post(t)];
  };
  const pathOfGrp = (S, grp, t) => S.property('ADBE Root Vectors Group').property(grp).property('ADBE Vectors Group').property('Path').property('ADBE Vector Shape')._post(t);
  toolTest('textUnderline', {
    sel: (s) => [s.en], created: 1, params: { offset: 8, extend: 4, direction: 'center' }, update: { style: 'wavy', direction: 'ltr' },
    after: ({ s, c }) => {
      const S = helperOf(c, 'textUnderline'), R = s.en.sourceRectAtTime(1);
      check(c._layers.indexOf(S) < c._layers.indexOf(s.en), 'line above the text layer');
      check(near(trimOf(S, 'Line', 0), [50, 50]) && near(trimOf(S, 'Line', 5), [0, 100]), () => 'draws from the center ' + r2(trimOf(S, 'Line', 0)));
      const v = pathOfGrp(S, 'Line', 1).vertices;
      check(v.length === 2 && near(v[0], [R.left - 4, R.top + R.height + 8]), () => 'straight under the text ' + r2(v));
      const so = S.property('ADBE Root Vectors Group').property('Line 2').property('ADBE Vectors Group').property('Stroke').property('ADBE Vector Stroke Opacity')._post(1);
      check(near(so, 0), 'second line hidden');
    },
    afterUpdate: ({ c }) => {
      const S = helperOf(c, 'textUnderline');
      check(pathOfGrp(S, 'Line', 1).vertices.length > 20, 'wavy line');
      check(near(trimOf(S, 'Line', 0.3)[0], 0), 'left to right');
    }
  });
  test('text underline: strike, double, overline', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    c.select([s.en]);
    call('apply', 'textUnderline', asciiJSON({ style: 'double', width: 4 }));
    const S = helperOf(c, 'textUnderline'), R = s.en.sourceRectAtTime(1);
    const so = S.property('ADBE Root Vectors Group').property('Line 2').property('ADBE Vectors Group').property('Stroke').property('ADBE Vector Stroke Opacity')._post(1);
    const y1 = pathOfGrp(S, 'Line', 1).vertices[0][1], y2 = pathOfGrp(S, 'Line 2', 1).vertices[0][1];
    check(near(so, 100) && near(y2 - y1, 8.8), () => 'double ' + r2([so, y2 - y1]));
    call('update', 'textUnderline', asciiJSON({ style: 'strike', offset: 0 }));
    check(near(pathOfGrp(S, 'Line', 1).vertices[0][1], R.top + R.height * 0.55), 'strike through the middle');
    call('update', 'textUnderline', asciiJSON({ style: 'overline', offset: 5 }));
    check(near(pathOfGrp(S, 'Line', 1).vertices[0][1], R.top - 5), 'overline');
  });

  // ---------------------------------------------------------------- Text Box
  toolTest('textBox', {
    sel: (s) => [s.en], created: 1, params: { padX: 30, padY: 16, easing: 'smooth' }, update: { style: 'wipe' },
    after: ({ s, c }) => {
      const S = helperOf(c, 'textBox'), R = s.en.sourceRectAtTime(1);
      const xf = S.property('ADBE Root Vectors Group').property('Box').property('ADBE Vector Transform Group');
      check(near(xf.property('ADBE Vector Scale')._post(0), [0, 0]) && near(xf.property('ADBE Vector Scale')._post(5), [100, 100]), 'grows in');
      check(near(rectOf(S, 'Box', 5).size, [R.width + 60, R.height + 32]), 'padding');
      check(near(xf.property('ADBE Vector Anchor')._post(5), [R.left + R.width / 2, R.top + R.height / 2]), 'scales about the text center');
    },
    afterUpdate: ({ s, c }) => {
      const S = helperOf(c, 'textBox'), R = s.en.sourceRectAtTime(1), m = rectOf(S, 'Box', 0.3);
      check(m.size[0] > 1 && m.size[0] < R.width + 60 && near(m.pos[0] - m.size[0] / 2, R.left - 30, 0.01), () => 'wipes from the left ' + r2(m));
    }
  });

  // ---------------------------------------------------------------- Word Emphasis
  toolTest('wordColor', {
    sel: (s) => [s.en], params: { from: 2, to: 3, dim: 40, easing: 'smooth' }, update: { mode: 'pulse', rate: 1 }, ignore: IGN,
    after: ({ s }) => {
      check(amounts(s.en, 'SaaSFlow wordColor Hi', 0).every((v) => near(v, 0)), 'nothing at the start');
      check(near(amounts(s.en, 'SaaSFlow wordColor Hi', 5), [0, 100, 100, 0]), () => 'words 2-3 ' + r2(amounts(s.en, 'SaaSFlow wordColor Hi', 5)));
      check(near(amounts(s.en, 'SaaSFlow wordColor Dim', 5), [100, 0, 0, 100]), 'others dim');
      check(near(aprop(s.en, 'SaaSFlow wordColor Dim', 'ADBE Text Opacity')._post(0), 60), 'to 60%');
    },
    afterUpdate: ({ s }) => {
      const a = amounts(s.en, 'SaaSFlow wordColor Hi', 5)[1], b = amounts(s.en, 'SaaSFlow wordColor Hi', 5.5)[1];
      check(Math.abs(a - b) > 50, () => 'pulses ' + r2([a, b]));
    }
  });
}
