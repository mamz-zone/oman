/* SaaSFlow panel - sound player. Loads sounds (the built-in library, your own folder, the file of a selected layer, a
 * designed sound), reads their real waves, and plays them through Web Audio with the audio tools' effects built from the
 * same settings, so a preview sounds like the rig. Also makes the original demo beat the effect previews play when no
 * sound layer is selected. */
(function () {
  'use strict';
  var SF = (window.SF = window.SF || {});
  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = null, master = null, analyser = null;
  function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
  function num(v, d) { v = Number(v); return isFinite(v) ? v : d; }

  function ac() {
    if (!ctx && AC) {
      try {
        ctx = new AC();
        master = ctx.createGain();
        analyser = ctx.createAnalyser();
        analyser.fftSize = 2048;
        analyser.smoothingTimeConstant = 0.6;
        master.connect(analyser);
        analyser.connect(ctx.destination);
      } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended' && ctx.resume) { try { ctx.resume(); } catch (e2) {} }
    return ctx;
  }

  // ------------------------------------------------------------------ loading
  function b64buf(s) {
    var bin = atob(s), n = bin.length, u = new Uint8Array(n);
    for (var i = 0; i < n; i++) { u[i] = bin.charCodeAt(i); }
    return u.buffer;
  }
  function bufB64(u8) {
    var s = '', CH = 0x8000;
    for (var i = 0; i < u8.length; i += CH) { s += String.fromCharCode.apply(null, u8.subarray(i, i + CH)); }
    return btoa(s);
  }
  function fileUrl(p) {
    p = String(p).replace(/\\/g, '/');
    if (p.charAt(0) !== '/') { p = '/' + p; }
    return 'file://' + p.split('/').map(function (s) { return encodeURIComponent(s); }).join('/').replace(/^file:\/\/\/([A-Za-z])%3A/, 'file:///$1:');
  }
  function xhr(url) {
    return new Promise(function (res, rej) {
      var x = new XMLHttpRequest();
      x.open('GET', url, true);
      x.responseType = 'arraybuffer';
      x.onload = function () { if ((x.status === 200 || x.status === 0) && x.response && x.response.byteLength) { res(x.response); } else { rej(new Error('load ' + x.status)); } };
      x.onerror = function () { rej(new Error('load')); };
      x.send();
    });
  }
  // a file on disk: as a file:// URL (the panel may read local files), else through CEP's own file API
  function readPath(path) {
    return xhr(fileUrl(path)).catch(function () {
      var cep = window.cep;
      if (cep && cep.fs && cep.fs.readFile) {
        var r = cep.fs.readFile(path, cep.encoding.Base64);
        if (r && r.err === 0 && r.data) { return b64buf(r.data); }
      }
      throw new Error('read');
    });
  }
  function str(v, o, n) { var s = ''; for (var i = 0; i < n; i++) { s += String.fromCharCode(v.getUint8(o + i)); } return s; }
  function ext80(v, o) { var e = v.getUint16(o) & 0x7fff, hi = v.getUint32(o + 2), lo = v.getUint32(o + 6); return (hi * Math.pow(2, -31) + lo * Math.pow(2, -63)) * Math.pow(2, e - 16383); }
  // AIFF / AIFC (uncompressed): Chromium cannot decode them, so they are read here
  function aiff(ab, c) {
    var v = new DataView(ab), n = ab.byteLength, form = str(v, 8, 4), off = 12, ch = 0, frames = 0, bits = 0, sr = 0, little = false, ss = -1;
    if (form !== 'AIFF' && form !== 'AIFC') { return null; }
    while (off + 8 <= n) {
      var id = str(v, off, 4), sz = v.getUint32(off + 4);
      if (id === 'COMM') {
        ch = v.getInt16(off + 8); frames = v.getUint32(off + 10); bits = v.getInt16(off + 14); sr = ext80(v, off + 16);
        if (form === 'AIFC') { var cm = str(v, off + 26, 4); if (cm === 'sowt') { little = true; } else if (cm !== 'NONE' && cm !== 'twos') { return null; } }
      } else if (id === 'SSND') { ss = off + 16 + v.getUint32(off + 8); }
      off += 8 + sz + (sz & 1);
    }
    var by = bits / 8;
    if (!ch || !frames || ss < 0 || !(sr >= 3000) || [1, 2, 3, 4].indexOf(by) < 0) { return null; }
    frames = Math.min(frames, Math.floor((n - ss) / (by * ch)));
    var B = c.createBuffer(ch, frames, Math.round(sr)), scale = Math.pow(2, bits - 1), k, i;
    for (k = 0; k < ch; k++) {
      var d = B.getChannelData(k);
      for (i = 0; i < frames; i++) {
        var o = ss + (i * ch + k) * by, x;
        if (by === 1) { x = v.getInt8(o); } else if (by === 2) { x = v.getInt16(o, little); } else if (by === 4) { x = v.getInt32(o, little); }
        else { x = little ? (v.getUint8(o) | (v.getUint8(o + 1) << 8) | (v.getInt8(o + 2) << 16)) : ((v.getInt8(o) << 16) | (v.getUint8(o + 1) << 8) | v.getUint8(o + 2)); }
        d[i] = x / scale;
      }
    }
    return B;
  }
  function decode(ab) {
    var c = ac();
    if (!c) { return Promise.reject(new Error('noAudio')); }
    if (ab.byteLength > 12 && str(new DataView(ab), 0, 4) === 'FORM') { var A = aiff(ab, c); if (A) { return Promise.resolve(A); } }
    return new Promise(function (res, rej) {
      var done = false;
      var ok = function (b) { if (!done) { done = true; res(b); } }, no = function (e) { if (!done) { done = true; rej(e || new Error('decode')); } };
      try { var pr = c.decodeAudioData(ab, ok, no); if (pr && pr.then) { pr.then(ok, no); } } catch (e) { no(e); }
    });
  }
  // a mono Float32Array -> an AudioBuffer
  function fromData(data, sr) {
    var c = ac();
    if (!c) { return null; }
    var B = c.createBuffer(1, Math.max(1, data.length), sr);
    B.getChannelData(0).set(data);
    return B;
  }

  // loaded sounds by key: { st: 'load' | 'ok' | 'err', buf, pk, wait }
  var lib = {};
  // src: { key, url } (relative to the panel) | { key, path } (a file on disk) | { key, data, sr }
  function load(src) {
    var e = lib[src.key];
    if (e) { return e.wait; }
    e = lib[src.key] = { st: 'load', buf: null, pk: null };
    var job;
    if (src.data) { job = Promise.resolve(fromData(src.data, src.sr || 22050)); }
    else { job = (src.url ? xhr(src.url) : readPath(src.path)).then(decode); }
    e.wait = job.then(function (b) { if (!b) { throw new Error('noAudio'); } e.st = 'ok'; e.buf = b; emit(); return b; },
      function (err) { e.st = 'err'; emit(); throw err; });
    e.wait.catch(function () {});
    return e.wait;
  }
  function state(key) { var e = lib[key]; return e ? e.st : 'none'; }
  function buffer(key) { var e = lib[key]; return e && e.st === 'ok' ? e.buf : null; }
  function forget(key) { delete lib[key]; }
  // the wave summary (1024 columns of [min, max], channels mixed), made once per sound
  var COLS = 1024;
  function peaksOf(B) {
    var n = B.length, ch = B.numberOfChannels, out = [], per = n / COLS, data = [], c, i;
    for (c = 0; c < ch; c++) { data.push(B.getChannelData(c)); }
    var step = Math.max(1, Math.floor(per / 64));
    for (var k = 0; k < COLS; k++) {
      var a = Math.floor(k * per), b = Math.min(n, Math.max(a + 1, Math.floor((k + 1) * per))), lo = 0, hi = 0;
      for (i = a; i < b; i += step) {
        var s = 0;
        for (c = 0; c < ch; c++) { s += data[c][i]; }
        s /= ch;
        if (s < lo) { lo = s; } if (s > hi) { hi = s; }
      }
      out.push([lo, hi]);
    }
    return out;
  }
  function peaks(key) {
    var e = lib[key];
    if (!e || e.st !== 'ok') { return null; }
    if (!e.pk) { e.pk = peaksOf(e.buf); }
    return e.pk;
  }
  // a reversed copy (Reverse Audio)
  var revs = {};
  function reversed(key) {
    if (revs[key]) { return revs[key]; }
    var B = buffer(key), c = ac();
    if (!B || !c) { return null; }
    var R = c.createBuffer(B.numberOfChannels, B.length, B.sampleRate);
    for (var k = 0; k < B.numberOfChannels; k++) { var s = B.getChannelData(k), d = R.getChannelData(k), n = s.length; for (var i = 0; i < n; i++) { d[i] = s[n - 1 - i]; } }
    revs[key] = R;
    return R;
  }

  // ------------------------------------------------------------------ playback
  var cur = null, subs = [];
  function on(fn) { subs.push(fn); return function () { subs = subs.filter(function (f) { return f !== fn; }); }; }
  function emit() { subs.forEach(function (f) { try { f(); } catch (e) {} }); }
  // job: { id, dur, off, rate, sig, build(c, out, when, off) -> { stop: fn } } ; plays it from off (seconds of its timeline)
  function start(job) {
    var c = ac();
    if (!c) { return false; }
    halt(true);
    var out = c.createGain(), when = c.currentTime + 0.02, off = clamp(num(job.off, 0), 0, Math.max(0, job.dur - 0.01));
    out.connect(master);
    var g = null;
    try { g = job.build(c, out, when, off) || {}; } catch (e) { if (window.console) { console.error('[SaaSFlow sound]', e); } out.disconnect(); return false; }
    cur = { id: job.id, sig: job.sig, dur: job.dur, off: off, rate: job.rate || 1, t0: when, out: out, g: g, tail: g.tail || job.tail || 0 };
    emit();
    return true;
  }
  // stops what plays (a short fade, no click); quiet = no notice to listeners
  function halt(quiet) {
    if (!cur) { return; }
    var c = ctx, k = cur;
    cur = null;
    try {
      k.out.gain.cancelScheduledValues(c.currentTime);
      k.out.gain.setValueAtTime(k.out.gain.value, c.currentTime);
      k.out.gain.linearRampToValueAtTime(0, c.currentTime + 0.04);
    } catch (e) {}
    setTimeout(function () { try { if (k.g.stop) { k.g.stop(); } } catch (e1) {} try { k.out.disconnect(); } catch (e2) {} }, 80);
    if (!quiet) { emit(); }
  }
  // where the playing job is on its timeline; null when nothing of id plays
  function pos(id) {
    if (!cur || (id && cur.id !== id)) { return null; }
    var t = cur.off + Math.max(0, ctx.currentTime - cur.t0) * cur.rate;
    if (t >= cur.dur + cur.tail) { var was = cur; cur = null; setTimeout(function () { try { if (was.g.stop) { was.g.stop(); } was.out.disconnect(); } catch (e) {} }, 50); emit(); return null; }
    return Math.min(t, cur.dur);
  }
  function playing(id) { return pos(id) !== null; }
  function sigOf(id) { return cur && cur.id === id ? cur.sig : null; }

  // ------------------------------------------------------------------ building blocks for the effects
  function biq(c, type, f, q, gain) {
    var b = c.createBiquadFilter();
    b.type = type; b.frequency.value = clamp(f, 10, c.sampleRate * 0.45);
    if (q !== undefined && q !== null) { b.Q.value = q; }
    if (gain !== undefined) { b.gain.value = gain; }
    return b;
  }
  function gain(c, v) { var g = c.createGain(); g.gain.value = v; return g; }
  function chain(nodes) { for (var i = 0; i < nodes.length - 1; i++) { nodes[i].connect(nodes[i + 1]); } return nodes[nodes.length - 1]; }
  var irs = {};
  // a room: decaying noise, darker with less brightness, grainier with less diffusion (cached per setting)
  function impulse(c, sec, decay, bright, diff) {
    sec = clamp(sec, 0.05, 6);
    var key = [sec.toFixed(2), decay.toFixed(2), bright.toFixed(2), diff.toFixed(2), c.sampleRate].join('|');
    if (irs[key]) { return irs[key]; }
    var sr = c.sampleRate, n = Math.round(sr * sec), B = c.createBuffer(2, n, sr), seed = 9;
    var rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647 * 2 - 1; };
    for (var ch = 0; ch < 2; ch++) {
      var d = B.getChannelData(ch), lp = 0, k = 0.08 + 0.85 * bright, pw = 1.2 + decay * 5;
      for (var i = 0; i < n; i++) {
        var u = i / n, r = rnd();
        if (diff < 0.98 && rnd() > diff * 0.92 + 0.06) { r *= 0.08; }
        lp += (r - lp) * k;
        d[i] = lp * Math.pow(1 - u, pw) * (i < sr * 0.004 ? i / (sr * 0.004) : 1);
      }
    }
    irs[key] = B;
    return B;
  }
  function convolver(c, B) { var v = c.createConvolver(); v.normalize = true; v.buffer = B; return v; }
  // tempo note lengths (Echo, Tremolo), like the host
  var NOTE = { q: 1, e: 0.5, ed: 0.75, s: 0.25, t: 1 / 3, h: 2, w: 4 };
  function beatSec(p) { return 60 / clamp(num(p.bpm, 120), 20, 400) * (NOTE[p.note] || 0.5); }
  // fade shapes (Audio Fade, Crossfade), 0..1 -> 0..1, like the host's sfC
  function fadeCurve(u, k) {
    u = clamp(u, 0, 1);
    if (k === 'linear') { return u; }
    if (k === 'slow') { return u * u; }
    if (k === 'fast') { return 1 - (1 - u) * (1 - u); }
    if (k === 's') { return u * u * (3 - 2 * u); }
    return Math.sin(u * Math.PI / 2);
  }
  // a value curve over [t0, t0 + len] sampled from f(u)
  function curveAt(param, f, t0, len, n) {
    n = n || 64;
    var a = new Float32Array(n);
    for (var i = 0; i < n; i++) { a[i] = f(i / (n - 1)); }
    try { param.setValueCurveAtTime(a, t0, Math.max(0.01, len)); } catch (e) { param.value = a[n - 1]; }
  }
  // stereo width 0..1 (mid / side)
  function widthNode(c, w) {
    var sp = c.createChannelSplitter(2), mg = c.createChannelMerger(2), a = (1 + w) / 2, b = (1 - w) / 2;
    var ll = gain(c, a), lr = gain(c, b), rl = gain(c, b), rr = gain(c, a);
    sp.connect(ll, 0); sp.connect(lr, 0); sp.connect(rl, 1); sp.connect(rr, 1);
    ll.connect(mg, 0, 0); rl.connect(mg, 0, 0); lr.connect(mg, 0, 1); rr.connect(mg, 0, 1);
    return { input: sp, output: mg };
  }
  function lfo(c, type, hz, depth, when) {
    var o = c.createOscillator(), g = gain(c, depth);
    o.type = type === 'tri' ? 'triangle' : (type || 'sine');
    o.frequency.value = Math.max(0.001, hz);
    o.connect(g);
    o.start(when);
    return { osc: o, out: g };
  }

  // each audio tool's sound, from its settings: fx[id](c, p, src, out, info) connects the source to out; info: { when, off, dur }.
  // It returns extra nodes to stop and an optional tail (seconds that ring on after the sound).
  var FX = {
    audioReverb: function (c, p, src, out) {
      var B = impulse(c, num(p.time, 900) / 1000 * 1.4, num(p.decay, 40) / 100, num(p.brightness, 30) / 100, num(p.diffusion, 70) / 100);
      src.connect(gain(c, num(p.dry, 85) / 100)).connect(out);
      chain([src, convolver(c, B), gain(c, num(p.wet, 25) / 100 * 1.6), out]);
      return { tail: B.duration };
    },
    audioEcho: function (c, p, src, out) {
      var t = p.sync === 'bpm' ? beatSec(p) : num(p.time, 320) / 1000;
      var d = c.createDelay(12), fb = gain(c, clamp(num(p.feedback, 35) / 100, 0, 0.95));
      d.delayTime.value = clamp(t, 0.001, 10);
      src.connect(gain(c, num(p.dry, 90) / 100)).connect(out);
      chain([src, gain(c, num(p.amount, 50) / 100), d, gain(c, num(p.wet, 45) / 100 * 1.4), out]);
      d.connect(fb); fb.connect(d);
      return { tail: Math.min(6, t * (1 + 6 * num(p.feedback, 35) / 100)) };
    },
    audioRadio: function (c, p, src, out) {
      var mix = clamp(num(p.mix, 100) / 100, 0, 1), sh = c.createWaveShaper(), cv = new Float32Array(256);
      for (var i = 0; i < 256; i++) { var x = i / 127.5 - 1; cv[i] = Math.tanh(x * 2.2) / Math.tanh(2.2); }
      sh.curve = cv;
      chain([src, biq(c, 'highpass', num(p.low, 450), 1.1), biq(c, 'lowpass', num(p.high, 3400), 1.1), biq(c, 'lowshelf', 260, null, num(p.body, -20) * 0.12),
        biq(c, 'highshelf', 2400, null, num(p.bite, 25) * 0.12), sh, gain(c, mix * 1.25), out]);
      src.connect(gain(c, 1 - mix)).connect(out);
    },
    audioMuffle: function (c, p, src, out, info) {
      var f0 = num(p.cutoff, 500), mv = p.move, mt = Math.max(0.05, num(p.moveTime, 1.5)), D = info.dur, lp = biq(c, 'lowpass', f0, 0.9);
      // Open Up: from the cutoff to fully open over Change Time from the start; Close Down: into the end (like the rig)
      var fr = function (T) {
        var u = mv === 'open' ? T / mt : 1 - (T - (D - mt)) / mt;
        u = clamp(u, 0, 1);
        return f0 * Math.pow(20000 / f0, u * u * (3 - 2 * u));
      };
      if (mv === 'open' || mv === 'close') { var rest = Math.max(0.05, D - info.off); curveAt(lp.frequency, function (u) { return fr(info.off + u * rest); }, info.when, rest, 128); }
      var room = num(p.room, 15) / 100, body = chain([src, lp, biq(c, 'lowshelf', 220, null, num(p.bass, 20) * 0.12)]);
      body.connect(gain(c, 1 - room * 0.3)).connect(out);
      chain([body, convolver(c, impulse(c, 0.7, 0.5, 0.25, 0.8)), gain(c, room * 0.9), out]);
      return { tail: 0.7 };
    },
    audioEQ: function (c, p, src, out) {
      var list = [src, biq(c, 'lowshelf', 200, null, num(p.bass, 0) * 0.12), biq(c, 'highshelf', 3200, null, num(p.treble, 0) * 0.12)];
      if (p.rumble !== false) { list.push(biq(c, 'highpass', num(p.rumbleHz, 80), 0.7)); }
      if (p.hiss) { list.push(biq(c, 'lowpass', num(p.hissHz, 12000), 0.7)); }
      list.push(out);
      chain(list);
    },
    audioReverse: function (c, p, src, out) {
      if (!p.swap) { src.connect(out); return; }
      var sp = c.createChannelSplitter(2), mg = c.createChannelMerger(2);
      src.connect(sp); sp.connect(mg, 0, 1); sp.connect(mg, 1, 0); mg.connect(out);
    },
    audioChorus: function (c, p, src, out, info) {
      var n = clamp(Math.round(num(p.voices, 3)), 1, 8), sep = num(p.sep, 18) / 1000, rate = num(p.rate, 0.8), depth = num(p.depth, 45) / 100;
      var wet = gain(c, num(p.wet, 50) / 100 * (p.invert ? -1 : 1) * 1.3 / Math.sqrt(n)), stop = [];
      for (var k = 0; k < n; k++) {
        var d = c.createDelay(0.2), base = sep * (k + 1) / n + 0.002;
        d.delayTime.value = base;
        var L = lfo(c, 'sine', rate * (1 + k * num(p.phase, 30) / 100 * 0.37), base * depth * 0.9, info.when);
        L.out.connect(d.delayTime);
        stop.push(L.osc);
        var pan = c.createStereoPanner ? c.createStereoPanner() : null;
        if (pan) { pan.pan.value = p.stereo === false ? 0 : (k % 2 ? -0.7 : 0.7) * (n > 1 ? 1 : 0); chain([src, d, pan, wet]); } else { chain([src, d, wet]); }
      }
      wet.connect(out);
      src.connect(gain(c, num(p.dry, 70) / 100)).connect(out);
      return { stop: stop };
    },
    audioTremolo: function (c, p, src, out, info) {
      var hz = p.sync === 'bpm' ? 1 / beatSec(p) : num(p.rate, 6), amp = num(p.amp, 70) / 100, stop = [];
      var G = gain(c, 1 - amp / 2), L = lfo(c, p.shape, hz, amp / 2, info.when);
      L.out.connect(G.gain); stop.push(L.osc);
      if (num(p.pitch, 0) > 0 && src.detune) { var D = lfo(c, p.shape, hz, num(p.pitch, 0) * 1.2, info.when); D.out.connect(src.detune); stop.push(D.osc); }
      chain([src, G, out]);
      return { stop: stop };
    },
    audioFade: function (c, p, src, out, info) {
      var G = gain(c, 1), fi = num(p.fin, 0.5), fo = num(p.fout, 1), dep = num(p.depth, 100) / 100, D = info.dur, k = p.curve;
      var g = function (t) { var a = fi > 0 ? fadeCurve(t / fi, k) : 1, b = fo > 0 ? fadeCurve((D - t) / fo, k) : 1; return 1 - dep * (1 - a * b); };
      var rest = D - info.off;
      if (rest > 0.02) { curveAt(G.gain, function (u) { return g(info.off + u * rest); }, info.when, rest, 256); }
      chain([src, G, out]);
    },
    audioPan: function (c, p, src, out, info) {
      var P = c.createStereoPanner ? c.createStereoPanner() : null, W = widthNode(c, num(p.width, 100) / 100), stop = [];
      src.connect(W.input);
      if (!P) { W.output.connect(out); return; }
      var v0 = clamp(num(p.pan, 0) / 100, -1, 1), rest = Math.max(0.05, info.dur - info.off);
      P.pan.value = v0;
      if (p.mode === 'auto') { var L = lfo(c, 'sine', num(p.rate, 0.5), num(p.depth, 80) / 100, info.when); L.out.connect(P.pan); stop.push(L.osc); }
      else if (p.mode === 'sweep') { var to = clamp(num(p.to, 100) / 100, -1, 1); curveAt(P.pan, function (u) { var x = (info.off + u * rest) / info.dur; return v0 + (to - v0) * x * x * (3 - 2 * x); }, info.when, rest); }
      else if (p.mode === 'follow') { curveAt(P.pan, function (u) { return 0.85 * Math.sin((info.off + u * rest) * 1.4); }, info.when, rest, 128); }
      chain([W.output, P, out]);
      return { stop: stop };
    }
  };

  // ------------------------------------------------------------------ the demo beat (original, made here with the synth)
  var demos = {};
  function demo(kind) {
    if (demos[kind]) { return demos[kind]; }
    var Y = window.SFSynth;
    if (!Y) { return null; }
    var SR = Y.SR, bpm = kind === 'pad' ? 92 : 100, beat = 60 / bpm, bars = 2, n = Math.round(bars * 4 * beat * SR), out = new Float32Array(n), cache = {};
    function one(type, prm) { var k = type + JSON.stringify(prm); if (!cache[k]) { cache[k] = Y.render(type, prm).data; } return cache[k]; }
    function put(d, at, g) { var o = Math.round(at * SR); for (var i = 0; i < d.length && o + i < n; i++) { out[o + i] += d[i] * g; } }
    var i, b, scale = [0, 3, 5, 7, 10, 12, 15];
    if (kind === 'pad') {
      for (b = 0; b < bars * 8; b++) {
        put(one('chime', { len: 1.2, pitch: scale[(b * 3) % 7] - 5, bright: 0.5, tail: 0.6 }), b * beat / 2, 0.32);
        if (b % 4 === 0) { put(one('sub', { len: 1.6, pitch: b % 8 ? -2 : 0, punch: 0.3 }), b * beat / 2, 0.5); }
      }
    } else {
      var kick = one('thump', { len: 0.4, pitch: -3, punch: 0.9 }), hat = one('tick', { len: 0.05, bright: 0.95 }), snare = one('impact', { len: 0.3, pitch: 6, punch: 0.7, bright: 0.8, tail: 0.15 });
      for (b = 0; b < bars; b++) {
        var t0 = b * 4 * beat;
        [0, 1.5, 2].forEach(function (k) { put(kick, t0 + k * beat, 0.9); });
        [1, 3].forEach(function (k) { put(snare, t0 + k * beat, 0.45); });
        for (i = 0; i < 8; i++) { put(hat, t0 + i * beat / 2, i % 2 ? 0.18 : 0.28); }
        [0, 2, 3, 5, 6].forEach(function (k, j) { put(one('ding', { len: 0.55, pitch: scale[(j + b * 2) % 7] - 3, bright: 0.45, tail: 0.25 }), t0 + k * beat / 2 + beat * 0.02, 0.3); });
      }
    }
    var pk = 0;
    for (i = 0; i < n; i++) { pk = Math.max(pk, Math.abs(out[i])); }
    if (pk > 0) { for (i = 0; i < n; i++) { out[i] *= 0.9 / pk; } }
    demos[kind] = { key: 'demo:' + kind, data: out, sr: SR, beat: beat, bpm: bpm, beats: bars * 4 };
    return demos[kind];
  }

  SF.snd = {
    ac: ac, load: load, state: state, buffer: buffer, forget: forget, peaks: peaks, reversed: reversed, fromData: fromData, readPath: readPath,
    b64: bufB64, start: start, stop: function () { halt(false); }, pos: pos, playing: playing, sig: sigOf, on: on,
    fx: FX, impulse: impulse, biq: biq, gain: gain, chain: chain, lfo: lfo, curveAt: curveAt, fadeCurve: fadeCurve, beatSec: beatSec, demo: demo,
    analyser: function () { return analyser; }, get current() { return cur ? cur.id : null; }
  };
})();
