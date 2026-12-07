// SaaSFlow 2.0 audio tools: After Effects' own audio effects driven from the panel, fades and pan on a Stereo
// Mixer, the sound library, the tone generator, and rigs that listen to a sound (Convert Audio to Keyframes:
// the mock's fake sound pulses twice a second, loudest at 0.25 s, 0.75 s, ...).

// an imported sound file on its own layer (audio only: it takes audio effects only)
export function addSound(s, ae, name, dur, start) {
  const path = '/snd/' + name + '.wav';
  ae.fsys.files.set(path, { size: 1000, duration: dur });
  const item = ae.app.project.importFile(new ae.globals.ImportOptions(new ae.globals.File(path)));
  const L = s.c.layers.add(item);
  L.name = name;
  if (start) { L.startTime = start; }
  return L;
}

export function registerAudio(h) {
  const { test, check, toolTest, boot, scene, prop, fxOf, near, r2, asciiJSON } = h;
  const withMusic = (dur = 8) => (s, ae) => { s.music = addSound(s, ae, 'Music', dur); };
  const fxP = (L, fx, name) => fxOf(L, fx).property(name);
  const at = (L, fx, name, t) => fxP(L, fx, name)._post(t);

  // ---------------------------------------------------------------- native effects
  toolTest('audioReverb', {
    setup: withMusic(), sel: (s) => [s.music], animated: false,
    params: { time: 1500, wet: 40 }, update: { decay: 70 },
    after: ({ s }) => {
      const L = s.music;
      check(near(at(L, 'SaaSFlow | Reverb', 'Reverb Time (milliseconds)', 1), 1500), 'reverb time set');
      check(near(at(L, 'SaaSFlow | Reverb', 'Wet Out', 1), 40), 'wet out set');
      check(/var sfP = /.test(fxP(L, 'SaaSFlow | Reverb', 'Reverb Time (milliseconds)')._expr), 'settings line kept on the effect');
    }
  });
  toolTest('audioEcho', {
    setup: withMusic(), sel: (s) => [s.music], animated: false,
    params: { sync: 'bpm', bpm: 100, note: 'q' }, update: { sync: 'ms', time: 250 },
    after: ({ s }) => { check(near(at(s.music, 'SaaSFlow | Echo', 'Delay Time (milliseconds)', 0), 600), () => 'a quarter note at 100 BPM is 600 ms: ' + at(s.music, 'SaaSFlow | Echo', 'Delay Time (milliseconds)', 0)); },
    afterUpdate: ({ s }) => { check(near(at(s.music, 'SaaSFlow | Echo', 'Delay Time (milliseconds)', 0), 250), 'milliseconds again'); }
  });
  toolTest('audioRadio', {
    setup: withMusic(), sel: (s) => [s.music], animated: false,
    params: { low: 600, high: 3000 }, update: { mix: 50 },
    after: ({ s }) => {
      const L = s.music;
      check(at(L, 'SaaSFlow | Radio Voice', 'Filter Options', 0) === 1 && near(at(L, 'SaaSFlow | Radio Voice', 'Cutoff Frequency', 0), 600), 'high pass at the low cut');
      check(at(L, 'Radio - Lowpass FX', 'Filter Options', 0) === 2 && near(at(L, 'Radio - Lowpass FX', 'Cutoff Frequency', 0), 3000), 'low pass at the high cut');
    },
    afterUpdate: ({ s }) => {
      for (const fx of ['SaaSFlow | Radio Voice', 'Radio - Lowpass FX']) { check(near(at(s.music, fx, 'Dry Out', 0), 50) && near(at(s.music, fx, 'Wet Out', 0), 50), fx + ': mix 50/50'); }
    }
  });
  toolTest('audioMuffle', {
    setup: withMusic(), sel: (s) => [s.music],
    params: { move: 'open', moveTime: 1, cutoff: 400 }, update: { move: 'hold' },
    after: ({ s }) => {
      const L = s.music, f = (t) => at(L, 'SaaSFlow | Muffle', 'Cutoff Frequency', t);
      check(near(f(0), 400, 1), () => 'muffled at the start ' + f(0));
      check(near(f(2), 20000, 1), () => 'clear after the change ' + f(2));
      check(f(0.5) > 400 && f(0.5) < 20000, 'opening up in between');
      check(near(at(L, 'Muffle - Room FX', 'Wet Out', 0), 10.5, 0.6), 'room reverb mixed in');
    },
    afterUpdate: ({ s }) => {
      const P = fxP(s.music, 'SaaSFlow | Muffle', 'Cutoff Frequency');
      check(!P._expr && near(P._post(2), 400), 'hold: a plain cutoff');
    }
  });
  toolTest('audioEQ', {
    setup: withMusic(), sel: (s) => [s.music], animated: false,
    params: { bass: 30, rumble: true, hiss: true, hissHz: 9000 }, update: { rumble: false },
    after: ({ s }) => {
      check(near(at(s.music, 'SaaSFlow | EQ', 'Bass', 0), 30), 'bass');
      check(at(s.music, 'EQ - Rumble FX', 'Wet Out', 0) === 100 && at(s.music, 'EQ - Hiss FX', 'Filter Options', 0) === 2, 'filters on');
    },
    afterUpdate: ({ s }) => { check(at(s.music, 'EQ - Rumble FX', 'Wet Out', 0) === 0 && at(s.music, 'EQ - Rumble FX', 'Dry Out', 0) === 100, 'rumble filter passes the sound through'); }
  });
  toolTest('audioReverse', { setup: withMusic(), sel: (s) => [s.music], animated: false, params: { swap: true } });
  toolTest('audioChorus', { setup: withMusic(), sel: (s) => [s.music], animated: false, params: { voices: 4, stereo: false }, update: { wet: 80 } });
  toolTest('audioTremolo', {
    setup: withMusic(), sel: (s) => [s.music], animated: false,
    params: { sync: 'bpm', bpm: 120, note: 's' }, update: { sync: 'hz', rate: 3 },
    after: ({ s }) => { check(near(at(s.music, 'SaaSFlow | Tremolo', 'Modulation Rate', 0), 8, 0.01), 'sixteenths at 120 BPM wobble 8 times a second'); },
    afterUpdate: ({ s }) => { check(near(at(s.music, 'SaaSFlow | Tremolo', 'Modulation Rate', 0), 3, 0.01), 'back to hertz'); }
  });

  // ---------------------------------------------------------------- Stereo Mixer rigs
  toolTest('audioFade', {
    setup: withMusic(), sel: (s) => [s.music],
    params: { fin: 1, fout: 2, curve: 'linear' }, update: { depth: 50 },
    after: ({ s }) => {
      const g = (t) => at(s.music, 'SaaSFlow | Audio Fade', 'Left Level', t);
      check(near(g(0), 0) && near(g(0.5), 50) && near(g(1.5), 100) && near(g(7), 50), () => 'linear fades ' + r2([g(0), g(0.5), g(1.5), g(7)]));
      check(near(at(s.music, 'SaaSFlow | Audio Fade', 'Right Level', 7), 50), 'both channels');
    },
    afterUpdate: ({ s }) => { check(near(at(s.music, 'SaaSFlow | Audio Fade', 'Left Level', 0), 50), 'half depth stops at 50%'); }
  });
  test('crossfade: overlapping sounds hand over, gaps can be closed', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    const a = addSound(s, ae, 'Song A', 4), b = addSound(s, ae, 'Song B', 4, 3);
    c.select([b, a]);
    const r = call('apply', 'audioCrossfade', '{"mode":"use","curve":"power"}');
    check(r.ok && r.n === 1, () => JSON.stringify(r));
    const la = (t) => at(a, 'SaaSFlow | Audio Fade', 'Left Level', t), lb = (t) => at(b, 'SaaSFlow | Audio Fade', 'Left Level', t);
    check(near(la(3.5), 70.71, 0.05) && near(lb(3.5), 70.71, 0.05), () => 'equal power in the middle ' + r2([la(3.5), lb(3.5)]));
    check(near(la(2), 100) && near(lb(5), 100) && near(lb(3), 0), 'full outside the overlap, silent at the edge');
    // a gap: Make an Overlap moves the later sound
    const d = addSound(s, ae, 'Song D', 3, 9);
    c.select([b, d]);
    const r2_ = call('apply', 'audioCrossfade', '{"mode":"make","length":0.5,"curve":"linear"}');
    check(r2_.ok && near(d.inPoint, 6.5, 1e-6), () => 'moved to overlap ' + d.inPoint + ' ' + JSON.stringify(r2_));
    check(near(at(b, 'SaaSFlow | Audio Fade', 'Left Level', 3.5), 0, 0.5) === false && near(lb(6.75), 50), () => 'B keeps its fade in and gains a fade out ' + r2([lb(3.5), lb(6.75)]));
    const e = addSound(s, ae, 'Song E', 1, 20 - 1);
    c.select([a, e]);
    const r3 = call('apply', 'audioCrossfade', '{"mode":"use"}');
    check(!r3.ok && r3.code === 'noOverlap', () => JSON.stringify(r3));
    c.select([a]);
    check(call('apply', 'audioCrossfade', '{}').code === 'needTwoAudio', 'one sound is not enough');
  });
  toolTest('audioPan', {
    setup: withMusic(), sel: (s) => [s.music],
    params: { mode: 'auto', rate: 1, depth: 50, width: 100 },
    after: ({ s }) => {
      const lp = at(s.music, 'SaaSFlow | Audio Pan', 'Left Pan', 0.25), rp = at(s.music, 'SaaSFlow | Audio Pan', 'Right Pan', 0.25);
      check(near(lp, -50) && near(rp, 100), () => 'auto pan swings right ' + r2([lp, rp]));
    },
    afterUpdate: ({ s }) => {
      const lp = at(s.music, 'SaaSFlow | Audio Pan', 'Left Pan', 1), rp = at(s.music, 'SaaSFlow | Audio Pan', 'Right Pan', 1);
      check(near(lp, -100) && near(rp, 75), () => 'follows Card 1 on the left ' + r2([lp, rp]));
    },
    update: { mode: 'follow', follow: 6 }
  });
  test('audio speed: faster, slower, fitted to a length; the start stays', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c, L = addSound(s, ae, 'Whoosh', 8, 1);
    c.select([L]);
    let r = call('apply', 'audioSpeed', '{"mode":"speed","speed":200}');
    check(r.ok && near(L.stretch, 50) && near(L.inPoint, 1) && near(L.outPoint, 5), () => 'double speed ' + [L.stretch, L.inPoint, L.outPoint]);
    r = call('apply', 'audioSpeed', '{"mode":"length","length":2}');
    check(r.ok && near(L.outPoint - L.inPoint, 2, 1e-6) && near(L.inPoint, 1), () => 'fitted to 2 s ' + [L.stretch, L.inPoint, L.outPoint]);
    c.select([s.cards[0]]);
    check(call('apply', 'audioSpeed', '{}').code === 'needAudio', 'needs a sound');
  });
  test('audio rigs: say so without a sound, and keep audio-only layers free of expression controls', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    for (const id of ['audioReverb', 'audioFade', 'audioPan', 'autoDuck', 'beatMarkers']) {
      c.select([s.cards[0]]);
      const r = call('apply', id, '{}');
      check(!r.ok && r.code === 'needAudio', () => id + ': ' + JSON.stringify(r));
    }
    const L = addSound(s, ae, 'Music', 6);
    let threw = false;
    try { L.property('ADBE Effect Parade').addProperty('ADBE Slider Control'); } catch (e) { threw = true; }
    check(threw, 'mock: an audio-only layer refuses expression controls');
  });

  // ---------------------------------------------------------------- sound files
  test('sound library: lists a folder, imports once, places at the playhead, layers or markers', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    for (const f of ['/lib/Whoosh%20Big.wav', '/lib/hits/Impact.mp3', '/lib/readme.txt', '/lib/.hidden/x.wav']) { ae.fsys.files.set(f, { size: 10, duration: 1.2 }); }
    ae.fsys.dirs.add('/lib'); ae.fsys.dirs.add('/lib/hits'); ae.fsys.dirs.add('/lib/.hidden');
    const ls = call('query', 'soundLibrary', '{"op":"list","dir":"/lib"}');
    check(ls.ok && ls.files.length === 2, () => 'two sounds ' + JSON.stringify(ls));
    check(ls.files[0].n === 'Whoosh Big.wav' && ls.files[1].d === 'hits', () => 'names and sub-folders ' + JSON.stringify(ls.files));
    check(call('query', 'soundLibrary', '{"op":"list","dir":"/nope"}').code === 'folderMissing', 'missing folder');
    ae.fsys.pickDir = '/lib';
    check(call('query', 'soundLibrary', '{"op":"pick"}').dir === '/lib', 'folder picker');
    ae.fsys.pickDir = null;
    check(call('query', 'soundLibrary', '{"op":"pick"}').cancel === true, 'cancelled picker');
    c.time = 2;
    c.select([]);
    let r = call('apply', 'soundLibrary', asciiJSON({ file: '/lib/hits/Impact.mp3', at: 'playhead', level: -6 }));
    check(r.ok && r.n === 1, () => JSON.stringify(r));
    const L = c.layer(1);
    check(L.hasAudio && near(L.startTime, 2) && near(L.property('ADBE Audio Group').property('ADBE Audio Levels')._post(2), [-6, -6]), 'at the playhead, 6 dB down');
    const bin = ae.app.project.items.find((it) => it.__folder && it.name === 'SaaSFlow Sounds');
    check(bin && L.source.parentFolder === bin, 'kept in the SaaSFlow Sounds folder');
    s.cards[1].inPoint = 3;
    c.select([s.cards[0], s.cards[1]]);
    r = call('apply', 'soundLibrary', asciiJSON({ file: '/lib/hits/Impact.mp3', at: 'layers' }));
    check(r.ok && r.n === 2 && ae.log.imports.length === 1, () => 'one import, two layers ' + JSON.stringify(r) + ' ' + ae.log.imports.length);
    check(near(c.layer(1).startTime, 3) || near(c.layer(2).startTime, 3), 'one starts with Card 2');
    const M = s.cards[2].property('ADBE Marker');
    M.setValueAtTime(1, new ae.globals.MarkerValue('a')); M.setValueAtTime(4, new ae.globals.MarkerValue('b'));
    c.select([s.cards[2]]);
    r = call('apply', 'soundLibrary', asciiJSON({ file: '/lib/Whoosh%20Big.wav', at: 'markers', offset: -0.1 }));
    check(r.ok && r.n === 2 && near(c.layer(2).startTime, 0.9) && near(c.layer(1).startTime, 3.9), () => 'one per marker, nudged ' + [c.layer(1).startTime, c.layer(2).startTime]);
    check(call('apply', 'soundLibrary', '{"file":"/lib/gone.wav"}').code === 'fileMissing', 'missing file');
  });
  test('sound designer: writes the generated sound next to the project and places it', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    const d = call('query', 'soundDesigner', '{"op":"saveDir"}');
    check(d.ok && d.dir === '/docs/SaaSFlow Sounds', () => JSON.stringify(d));
    ae.app.project.file = new ae.globals.File('/work/Promo.aep');
    const d2 = call('query', 'soundDesigner', '{"op":"saveDir"}');
    check(d2.dir === '/work/SaaSFlow Sounds', () => 'next to the saved project ' + JSON.stringify(d2));
    const w = call('query', 'soundDesigner', asciiJSON({ op: 'write', name: 'Whoosh: fast?', b64: 'UklGRiQAAABXQVZF' }));
    check(w.ok && w.file === '/work/SaaSFlow Sounds/Whoosh fast.wav', () => JSON.stringify(w));
    const f = ae.fsys.files.get(w.file);
    check(f && f.text === 'RIFF$\u0000\u0000\u0000WAVE' && f.encoding === 'BINARY', () => 'base64 decoded to bytes ' + JSON.stringify(f));
    const w2 = call('query', 'soundDesigner', asciiJSON({ op: 'write', name: 'Whoosh: fast?', b64: 'AAAA' }));
    check(w2.file === '/work/SaaSFlow Sounds/Whoosh fast 2.wav', 'never overwrites');
    ae.fsys.files.get(w.file).duration = 0.8;
    c.select([]);
    const r = call('apply', 'soundDesigner', asciiJSON({ file: w.file }));
    check(r.ok && c.layer(1).hasAudio, () => JSON.stringify(r));
  });
  toolTest('toneGen', {
    sel: () => [], created: 1, readSel: (s, c) => [c.layer('SaaSFlow Tone')], removeSel: (s, c) => [c.layer('SaaSFlow Tone')],
    params: { freq: 800, chord: 'major', pattern: 'beep', rate: 2 }, update: { level: 50 },
    after: ({ c }) => {
      const D = c.layer('SaaSFlow Tone'), g = (n, t) => at(D, 'Tone - Generator', n, t);
      check(D.hasAudio && near(prop(D, 'ADBE Opacity')._post(0), 0), 'an invisible layer that sounds');
      check(near(g('Frequency 1', 0.1), 800) && near(g('Frequency 2', 0.1), 800 * 1.2599, 0.1), 'a major chord on 800 Hz');
      check(near(g('Level', 0.1), 30) && near(g('Level', 0.35), 0), () => 'beeps twice a second ' + r2([g('Level', 0.1), g('Level', 0.35)]));
      check(g('Waveform options', 0) === 1, 'sine');
    }
  });

  // ---------------------------------------------------------------- listening rigs
  toolTest('audioReact', {
    setup: withMusic(), sel: (s) => [s.cards[0], s.music], readSel: (s) => [s.cards[0]], removeSel: (s) => [s.cards[0]], created: 1,
    params: { drive: 'scale', amount: 50, threshold: 0, smooth: 0 }, t1: 0.05, t2: 0.25,
    update: { drive: 'opacity' },
    after: ({ s, c, ae }) => {
      const N = c.layer('SaaSFlow Amplitude - Music');
      check(N && N.shy && N.comment === 'saasflow:amp' && N.index === c.numLayers, 'a shy analysis null at the bottom');
      const run = ae.log.ampRuns[0];
      check(run && run.solo.join() === 'Music' && run.wa.join() === '0,8', () => 'analysed the music alone over its span ' + JSON.stringify(run));
      check(c.workAreaStart === 0 && c.workAreaDuration === 10 && !s.music.solo, 'work area and solo back');
      const sc = (t) => prop(s.cards[0], 'ADBE Scale')._post(t)[0];
      check(near(sc(0.25), 150, 0.6) && sc(0) < 110, () => 'scales with the loudness ' + r2([sc(0), sc(0.25)]));
    },
    afterUpdate: ({ s }) => {
      const o = (t) => prop(s.cards[0], 'ADBE Opacity')._post(t);
      check(near(o(0.25), 100, 0.6) && o(0) < 60, () => 'opacity follows ' + r2([o(0), o(0.25)]));
    }
  });
  test('audio react: picking another sound analyses it; removing the last listener removes the analysis', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    const m = addSound(s, ae, 'Music', 8), v = addSound(s, ae, 'Voice', 4);
    c.select([s.cards[0], s.cards[1], m]);
    check(call('apply', 'audioReact', '{}').ok, 'apply');
    check(c.layer('SaaSFlow Amplitude - Music') && ae.log.ampRuns.length === 1, 'one analysis for two layers');
    c.select([s.cards[0]]);
    const u = call('update', 'audioReact', asciiJSON({ source: v.index }));
    check(u.ok && c.layer('SaaSFlow Amplitude - Voice'), () => 'voice analysed ' + JSON.stringify(u));
    const amp = fxOf(s.cards[0], 'React - Amplitude').property(1)._ref;
    check(amp && amp._name === 'SaaSFlow Amplitude - Voice', 'card 1 listens to the voice');
    c.select([s.cards[1]]);
    call('remove', 'audioReact');
    check(c.layer('SaaSFlow Amplitude - Music') === null, 'music analysis gone with its last listener');
    check(c.layer('SaaSFlow Amplitude - Voice'), 'voice analysis still used');
  });
  toolTest('beatPulse', {
    setup: (s, ae) => {
      withMusic()(s, ae);
      for (const t of [1, 2, 3]) { s.music.property('ADBE Marker').setValueAtTime(t, new ae.globals.MarkerValue('Beat')); }
    },
    sel: (s) => [s.cards[0], s.music], readSel: (s) => [s.cards[0]], removeSel: (s) => [s.cards[0]],
    params: { amount: 50, decay: 0.5, shape: 'punch' }, t1: 0.05, t2: 1, update: { every: 2 },
    after: ({ s }) => {
      const sc = (t) => prop(s.cards[0], 'ADBE Scale')._post(t)[0];
      check(near(sc(0.5), 100) && near(sc(1), 150) && near(sc(1.25), 100 + 50 * Math.exp(-2.5), 0.1), () => 'a punch on each marker ' + r2([sc(0.5), sc(1), sc(1.25)]));
    },
    afterUpdate: ({ s }) => {
      const sc = (t) => prop(s.cards[0], 'ADBE Scale')._post(t)[0];
      check(near(sc(2), 100 + 50 * Math.exp(-10), 0.1) && near(sc(3), 150), () => 'every 2nd marker ' + r2([sc(2), sc(3)]));
    }
  });
  test('beat pulse: no markers anywhere says so', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c;
    addSound(s, ae, 'Music', 4);
    c.select([s.cards[0]]);
    check(call('apply', 'beatPulse', '{}').code === 'noBeats', 'noBeats');
  });
  test('beat markers: hears the beats, or lays a tempo grid; old beat markers go, yours stay', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c, m = addSound(s, ae, 'Music', 2);
    const M = m.property('ADBE Marker');
    M.setValueAtTime(1.9, new ae.globals.MarkerValue('Intro'));
    c.select([m]);
    let r = call('apply', 'beatMarkers', '{"mode":"detect","sens":60}');
    check(r.ok && r.count === 4, () => 'four beats ' + JSON.stringify(r));
    const times = M._keys.filter((k) => /^Beat/.test(k.v.comment)).map((k) => k.t);
    check(times.length === 4 && times.every((t, i) => Math.abs(t - (0.25 + 0.5 * i)) <= 1 / 30 + 1e-6), () => 'on the pulses ' + r2(times));
    check(c.numLayers === 8 && !c.layer('SaaSFlow Amplitude - Music'), () => 'the analysis it made is gone again ' + c.numLayers);
    r = call('apply', 'beatMarkers', '{"mode":"bpm","bpm":120,"every":"2","offset":0}');
    const after = M._keys.map((k) => k.v.comment);
    check(r.ok && r.count === 2 && after.join() === 'Beat 1,Beat 2,Intro', () => 'two bars replace the old beats ' + after.join());
    r = call('apply', 'beatMarkers', '{"mode":"bpm","bpm":60,"target":"comp"}');
    const cm = c.markerProperty._keys.map((k) => k.v.comment);
    check(r.ok && r.count === 2 && cm.join() === 'Beat 1,Beat 2', () => 'beats on the comp markers ' + cm.join());
    Object.defineProperty(c, 'markerProperty', { get: () => undefined });
    r = call('apply', 'beatMarkers', '{"mode":"bpm","target":"comp"}');
    check(!r.ok && r.code === 'noCompMarkers', 'an older After Effects has no comp markers to write');
  });
  toolTest('audioVisualizer', {
    setup: withMusic(), sel: (s) => [s.music], created: 1, animated: false,
    readSel: (s, c) => [c.layer('SaaSFlow Visualizer')], removeSel: (s, c) => [c.layer('SaaSFlow Visualizer')],
    params: { style: 'bars', bands: 32 }, update: { style: 'circle' },
    after: ({ s, c }) => {
      const D = c.layer('SaaSFlow Visualizer'), sp = (n, t = 1) => at(D, 'Visualizer - Spectrum', n, t);
      check(D.index === s.music.index - 1 && near(D.inPoint, 0) && near(D.outPoint, 8), 'above the music, as long as it');
      check(fxP(D, 'Visualizer - Spectrum', 'Audio Layer')._ref === s.music, 'listens to the music');
      check(sp('Frequency bands') === 32 && near(sp('Start Point'), [288, 540]) && sp('Display Options') === 1, () => 'bars ' + r2([sp('Frequency bands'), sp('Start Point')]));
    },
    afterUpdate: ({ c, ae }) => {
      const D = c.layer('SaaSFlow Visualizer'), m = D.property('ADBE Mask Parade').property('Visualizer Path');
      check(m && m.maskMode === ae.globals.MaskMode.NONE && fxP(D, 'Visualizer - Spectrum', 'Path')._value === 1, 'a circle path that does not cut the layer');
      const b = h.bbox(h.maskPath(D, 'Visualizer Path', 1));
      check(near(b.w, 756, 1), () => 'circle size ' + JSON.stringify(b));
    }
  });
  test('audio visualizer: the wave style swaps the effect, the sound comes from the comp', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c, m = addSound(s, ae, 'Music', 5);
    c.select([]);
    const r = call('apply', 'audioVisualizer', '{"style":"wave"}');
    check(r.ok, () => JSON.stringify(r));
    const D = c.layer('SaaSFlow Visualizer');
    check(D && fxOf(D, 'Visualizer - Waveform') && !fxOf(D, 'Visualizer - Spectrum') && near(D.outPoint, 5), 'a waveform over the sound');
    check(fxOf(D, 'Visualizer - Waveform').property('Audio Layer')._ref === m, 'found the sound on its own');
  });
  toolTest('autoDuck', {
    setup: (s, ae) => { withMusic()(s, ae); s.voice = addSound(s, ae, 'Voice', 4); },
    sel: (s) => [s.music], created: 1,
    params: { amount: 12, threshold: 50, attack: 0.1, release: 0.2 }, t1: 0, t2: 0.25, update: { amount: 6 },
    after: ({ s, c }) => {
      const g = (t) => at(s.music, 'SaaSFlow | Auto Duck', 'Left Level', t);
      check(c.layer('SaaSFlow Amplitude - Voice'), 'the voice was analysed');
      check(near(g(0), 100) && near(g(0.25), 100 * Math.pow(10, -12 / 20), 0.05), () => 'ducks 12 dB under the voice ' + r2([g(0), g(0.25)]));
      check(g(0.1) > g(0.25) && g(0.1) < 100, () => 'fades down ahead of it ' + r2(g(0.1)));
    },
    afterUpdate: ({ s }) => { check(near(at(s.music, 'SaaSFlow | Auto Duck', 'Left Level', 0.25), 100 * Math.pow(10, -6 / 20), 0.05), '6 dB'); }
  });
  test('auto duck: with several other sounds the voice has to be picked', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c, m = addSound(s, ae, 'Music', 8);
    addSound(s, ae, 'Voice', 4); addSound(s, ae, 'FX', 2);
    c.select([m]);
    check(call('apply', 'autoDuck', '{}').code === 'needVoice', 'needVoice');
    const r = call('apply', 'autoDuck', asciiJSON({ voice: c.layer('Voice').index }));
    check(r.ok && call('read', 'autoDuck').values.voice === c.layer('Voice').index, 'picked voice reads back');
  });
  test('previews: an audio tool tells the panel which sound file to play', () => {
    const { ae, call } = boot();
    const s = scene(ae), c = s.c, m = addSound(s, ae, 'Music', 8, 1);
    m.inPoint = 2;
    c.select([s.cards[0]]);
    check(call('query', 'audioReverb', '{"op":"src"}').none === true, 'nothing selected with sound');
    const any = call('query', 'audioReact', '{"op":"src","any":true}');
    check(any.path === '/snd/Music.wav' && any.name === 'Music', 'any: the sound of the comp');
    c.select([m]);
    const r = call('query', 'audioEcho', '{"op":"src"}');
    check(r.path === '/snd/Music.wav' && near(r.at, 1) && near(r.len, 7), 'selected sound, from its in point: ' + JSON.stringify(r));
    c.select([s.cards[0]]);
    check(call('query', 'audioVisualizer', asciiJSON({ op: 'src', pick: m.index })).name === 'Music', 'picked source');
  });
}

